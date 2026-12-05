//! Writing a file so that it is either the old one or the whole new one, never half of it
//! (ADR 0051 §5, "Opslaan"). The webview calls `write_file_atomic` with the bytes as the raw body
//! and the path in the `path` header (percent-encoded).
//!
//! - With the header `base: appData` the path is relative to the app-data folder (recent list,
//!   recovery copies): it may not leave that folder, and the folders on the way are created.
//! - The command writes only paths that are inside the fs scope: the file the user chose in the
//!   save dialog, or a file in a folder the user picked. It does not widen the scope; a path that is
//!   not allowed (or is forbidden, like the granted-paths list) is refused.
//! - The bytes go to a temporary file in the same folder (so the rename stays on one volume), are
//!   flushed to disk, and then replace the target by a rename. The temporary file is removed when
//!   anything fails. A target that is a folder, or a path that is not absolute, is refused.

use std::{
    fs,
    io::{self, Write},
    path::{Component, Path, PathBuf},
    sync::atomic::{AtomicU64, Ordering},
};
use tauri::{
    AppHandle, Manager, Runtime,
    ipc::{InvokeBody, Request},
};
use tauri_plugin_fs::FsExt;

static COUNTER: AtomicU64 = AtomicU64::new(0);

/// A name next to `target` that no other file of the folder is likely to have.
fn temp_sibling(target: &Path) -> PathBuf {
    let name = target
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    let n = COUNTER.fetch_add(1, Ordering::Relaxed);
    target.with_file_name(format!(".{name}.{}-{n}.tmp", std::process::id()))
}

/// Replaces `target` with `bytes` in one step; see the module comment.
pub fn write_atomic(target: &Path, bytes: &[u8]) -> io::Result<()> {
    if !target.is_absolute() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "the path is not absolute",
        ));
    }
    if target.is_dir() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "the target is a folder",
        ));
    }
    let tmp = temp_sibling(target);
    let result = (|| {
        let mut file = fs::File::create(&tmp)?;
        file.write_all(bytes)?;
        // Flushed before the rename: after a crash the new name never points at an empty file.
        file.sync_all()?;
        drop(file);
        fs::rename(&tmp, target)
    })();
    if result.is_err() {
        let _ = fs::remove_file(&tmp);
    }
    result
}

/// Decodes `%XX` (as `encodeURIComponent` writes it); other bytes stay.
fn percent_decode(text: &str) -> Option<String> {
    let bytes = text.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' {
            let hex = text.get(i + 1..i + 3)?;
            out.push(u8::from_str_radix(hex, 16).ok()?);
            i += 3;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8(out).ok()
}

/// A path relative to the app-data folder: only plain names, no `..`, no root, no drive.
fn app_data_relative(text: &str) -> Option<PathBuf> {
    let path = Path::new(text);
    if text.is_empty() || !path.components().all(|c| matches!(c, Component::Normal(_))) {
        return None;
    }
    Some(path.to_path_buf())
}

#[tauri::command]
pub fn write_file_atomic<R: Runtime>(
    app: AppHandle<R>,
    request: Request<'_>,
) -> Result<(), String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("expected the bytes as the raw body".into());
    };
    let path = request
        .headers()
        .get("path")
        .and_then(|v| v.to_str().ok())
        .and_then(percent_decode)
        .ok_or("missing or unreadable path header")?;
    let from_app_data = request
        .headers()
        .get("base")
        .and_then(|v| v.to_str().ok())
        == Some("appData");
    let path = if from_app_data {
        let relative = app_data_relative(&path).ok_or("the path leaves the app-data folder")?;
        let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
        let full = dir.join(relative);
        if let Some(parent) = full.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        full
    } else {
        PathBuf::from(path)
    };
    if !app.fs_scope().is_allowed(&path) {
        return Err(format!(
            "not allowed on the configured scope: {}",
            path.display()
        ));
    }
    write_atomic(&path, bytes).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scratch(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "qti3-atomic-{name}-{}-{}",
            std::process::id(),
            COUNTER.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn names(dir: &Path) -> Vec<String> {
        let mut v: Vec<String> = fs::read_dir(dir)
            .unwrap()
            .map(|e| e.unwrap().file_name().to_string_lossy().into_owned())
            .collect();
        v.sort();
        v
    }

    #[test]
    fn creates_and_replaces_a_file_and_leaves_no_temporary_file() {
        let dir = scratch("replace");
        let target = dir.join("Exam.zip");
        write_atomic(&target, b"one").unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"one");
        write_atomic(&target, b"two two").unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"two two");
        assert_eq!(names(&dir), vec!["Exam.zip"]);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_failure_leaves_the_old_file_and_no_temporary_file() {
        let dir = scratch("fail");
        let target = dir.join("Exam.zip");
        write_atomic(&target, b"old").unwrap();
        // the target is a folder now: the rename fails
        let blocked = dir.join("blocked");
        fs::create_dir(&blocked).unwrap();
        assert!(write_atomic(&blocked, b"new").is_err());
        assert_eq!(fs::read(&target).unwrap(), b"old");
        assert_eq!(names(&dir), vec!["Exam.zip", "blocked"]);
        // a folder that is not there: nothing is created
        assert!(write_atomic(&dir.join("missing/Exam.zip"), b"x").is_err());
        assert_eq!(names(&dir), vec!["Exam.zip", "blocked"]);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn refuses_a_relative_path() {
        assert!(write_atomic(Path::new("Exam.zip"), b"x").is_err());
    }

    #[test]
    fn decodes_percent_encoded_paths_and_refuses_broken_ones() {
        assert_eq!(
            percent_decode("%2Fhome%2Fme%2FMy%20Exam%20%C3%A9.zip").as_deref(),
            Some("/home/me/My Exam é.zip")
        );
        assert_eq!(percent_decode("%2"), None);
        assert_eq!(percent_decode("%ZZ"), None);
        assert_eq!(percent_decode("%FF"), None);
    }

    #[test]
    fn an_app_data_path_stays_inside_the_folder() {
        assert_eq!(
            app_data_relative("recovery/a/data.zip"),
            Some(PathBuf::from("recovery/a/data.zip"))
        );
        for bad in ["", "../x", "a/../../x", "/etc/passwd", "a/./b/../../.."] {
            assert_eq!(app_data_relative(bad), None, "{bad}");
        }
        #[cfg(windows)]
        assert_eq!(app_data_relative("C:\\x"), None);
    }

    #[test]
    fn temporary_names_are_unique_and_hidden() {
        let a = temp_sibling(Path::new("/x/Exam.zip"));
        let b = temp_sibling(Path::new("/x/Exam.zip"));
        assert_ne!(a, b);
        assert!(
            a.file_name()
                .unwrap()
                .to_string_lossy()
                .starts_with(".Exam.zip.")
        );
    }
}
