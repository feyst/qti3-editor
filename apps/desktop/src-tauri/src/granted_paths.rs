//! Keeps the fs scope across restarts for exactly the paths the app still needs (ADR 0004,
//! "Aanvulling 2026-11-26"), instead of persisting everything that was ever chosen.
//!
//! - Records every path the dialog plugin allows (`Event::PathAllowed`) in
//!   `granted-paths.json` in the app-data folder: newest first, at most 20.
//! - That file is itself `forbid_file`d, so the webview cannot read or write it.
//! - On start, the recorded paths are allowed again.
//! - `release_granted_path` only removes a path. Tauri cannot take a path out of the scope
//!   during the session, so a release takes effect from the next start.

mod model;

use model::{GrantedPaths, Kind};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, Ordering},
    },
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Manager, Runtime, State, scope::fs::Event};
use tauri_plugin_fs::FsExt;

const FILE_NAME: &str = "granted-paths.json";

pub struct Store {
    file: PathBuf,
    list: Mutex<GrantedPaths>,
    /// Set while the saved paths are allowed again at start, so those events are not recorded
    /// a second time (which would reorder the list).
    restoring: AtomicBool,
}

impl Store {
    fn load(file: PathBuf) -> Self {
        let list = fs::read_to_string(&file)
            .map(|text| GrantedPaths::from_json(&text))
            .unwrap_or_default();
        Self {
            file,
            list: Mutex::new(list),
            restoring: AtomicBool::new(false),
        }
    }

    fn persist(&self, list: &GrantedPaths) {
        if let Some(parent) = self.file.parent() {
            let _ = fs::create_dir_all(parent);
        }
        // Write next to the target and rename, so a crash never leaves a half-written list.
        let tmp = self.file.with_extension("json.tmp");
        if fs::write(&tmp, list.to_json()).is_ok() {
            let _ = fs::rename(&tmp, &self.file);
        }
    }

    fn on_allowed(&self, path: &Path) {
        if self.restoring.load(Ordering::SeqCst) {
            return;
        }
        let kind = if path.is_dir() {
            Kind::Directory
        } else {
            Kind::File
        };
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);
        let mut list = self.list.lock().unwrap();
        list.record(path.to_path_buf(), kind, now);
        self.persist(&list);
    }

    pub(crate) fn release(&self, path: &Path) {
        let mut list = self.list.lock().unwrap();
        if list.release(path) {
            self.persist(&list);
        }
    }
}

/// Call from `setup`, after the fs plugin is registered.
pub fn init<R: Runtime>(app: &AppHandle<R>) -> Result<(), Box<dyn std::error::Error>> {
    let file = app.path().app_data_dir()?.join(FILE_NAME);
    let scope = app.fs_scope();
    // Forbidden always wins over allowed: the webview can never touch the list.
    scope.forbid_file(&file)?;

    let store = Arc::new(Store::load(file));
    store.restoring.store(true, Ordering::SeqCst);
    let saved: Vec<_> = store.list.lock().unwrap().entries().to_vec();
    for entry in saved {
        let result = match entry.kind {
            Kind::File => scope.allow_file(&entry.path),
            Kind::Directory => scope.allow_directory(&entry.path, true),
        };
        if let Err(error) = result {
            // One bad path must not stop the app from starting.
            eprintln!("could not restore access to {:?}: {error}", entry.path);
        }
    }
    store.restoring.store(false, Ordering::SeqCst);

    let listener_store = Arc::clone(&store);
    scope.listen(move |event| {
        if let Event::PathAllowed(path) = event {
            listener_store.on_allowed(path);
        }
    });
    app.manage(store);
    Ok(())
}

/// Removes a path from the saved list. It cannot add paths.
#[tauri::command]
pub fn release_granted_path(path: String, store: State<'_, Arc<Store>>) {
    store.release(Path::new(&path));
}
