//! Shows a file in the system's file manager (the confirmation of "Export for delivery…").
//!
//! Only a file the author chose in a dialog or opened (inside the fs scope, like
//! `write_file_atomic`) is shown, and only when it exists, so a page script cannot use the command
//! to start anything else. The path goes to the opener as one argument, never through a shell.

use std::{
    path::{Path, PathBuf},
    process::{Command, Stdio},
};

use tauri::{AppHandle, Runtime};
use tauri_plugin_fs::FsExt;

/// Whether `path` may be shown: absolute, one line, no control characters, and not a name that
/// starts with a dash (it would read as an option of the opener).
fn well_formed(path: &Path) -> bool {
    let Some(text) = path.to_str() else {
        return false;
    };
    path.is_absolute() && !text.starts_with('-') && text.chars().all(|c| !c.is_control())
}

#[tauri::command]
pub fn show_in_folder<R: Runtime>(app: AppHandle<R>, path: String) -> Result<(), String> {
    let path = PathBuf::from(path);
    if !well_formed(&path) {
        return Err("This path may not be shown".into());
    }
    if !app.fs_scope().is_allowed(&path) || !path.exists() {
        return Err("This file may not be shown".into());
    }
    #[cfg(target_os = "windows")]
    let mut command = {
        let mut c = Command::new("explorer");
        // `/select,<path>` is one argument for explorer, which does not take quotes.
        c.arg(format!("/select,{}", path.display()));
        c
    };
    #[cfg(target_os = "macos")]
    let mut command = {
        let mut c = Command::new("open");
        c.arg("-R").arg(&path);
        c
    };
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    let mut command = {
        // No file manager has a common "select this file": the folder is opened.
        let mut c = Command::new("xdg-open");
        c.arg(path.parent().unwrap_or(&path));
        c
    };
    command
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Could not show the file: {e}"))
}

#[cfg(test)]
mod tests {
    use super::well_formed;
    use std::path::Path;

    #[test]
    fn accepts_an_absolute_path_only() {
        #[cfg(unix)]
        assert!(well_formed(Path::new("/home/a/Documents/exam.zip")));
        assert!(!well_formed(Path::new("exam.zip")));
        assert!(!well_formed(Path::new("-R")));
        assert!(!well_formed(Path::new("/a/b\nc")));
    }
}
