//! A name typed in the save dialog without its extension (ADR 0004, addendum 2026-12-19).
//!
//! The dialog plugin allows exactly the path the user chose. GTK and some other dialogs do not add
//! the extension of the chosen filter, so `report` comes back where `report.json` was meant. The
//! app then writes `report.json`, which is not in the fs scope, and the write is refused.
//!
//! `allow_with_extension` allows that one sibling: the chosen path with one extension from a short
//! list added, in the same folder. Only when the chosen path itself is allowed (the user picked it)
//! and the sibling is not forbidden. It widens the scope by one file the user named. The name as
//! typed is taken off the saved list again (it stays allowed until the app closes): nothing is
//! written there, and it would only take a place among the 20 paths `granted_paths` keeps.

use crate::granted_paths::Store;
use std::{
    path::{Path, PathBuf},
    sync::Arc,
};
use tauri::{AppHandle, Runtime, State};
use tauri_plugin_fs::FsExt;

/// The extensions the app writes from a save dialog.
const EXTENSIONS: &[&str] = &["zip", "xml", "txt", "json"];

/// `path` with `.extension` added, in the same folder; `None` for an extension not on the list, a
/// relative path, or a path without a file name.
pub fn with_extension(path: &Path, extension: &str) -> Option<PathBuf> {
    // The fs scope matches a path that does not exist yet by its text, `..` included.
    if !EXTENSIONS.contains(&extension)
        || !path.is_absolute()
        || path
            .components()
            .any(|c| matches!(c, std::path::Component::ParentDir))
    {
        return None;
    }
    let name = path.file_name()?.to_str()?;
    if name.is_empty() || name == "." || name == ".." {
        return None;
    }
    Some(path.with_file_name(format!("{name}.{extension}")))
}

/// Allows the chosen `path` with `extension` added, and returns that path.
#[tauri::command]
pub fn allow_with_extension<R: Runtime>(
    app: AppHandle<R>,
    store: State<'_, Arc<Store>>,
    path: String,
    extension: String,
) -> Result<String, String> {
    let chosen = PathBuf::from(&path);
    let target = with_extension(&chosen, &extension)
        .ok_or_else(|| format!("cannot add .{extension} to {path}"))?;
    let scope = app.fs_scope();
    if !scope.is_allowed(&chosen) {
        return Err(format!("not allowed on the configured scope: {path}"));
    }
    if scope.is_forbidden(&target) {
        return Err(format!(
            "forbidden on the configured scope: {}",
            target.display()
        ));
    }
    scope.allow_file(&target).map_err(|e| e.to_string())?;
    store.release(&chosen);
    target
        .into_os_string()
        .into_string()
        .map_err(|_| "the path is not valid text".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn abs(text: &str) -> PathBuf {
        if cfg!(windows) {
            PathBuf::from(format!("C:\\{}", text.replace('/', "\\")))
        } else {
            PathBuf::from(format!("/{text}"))
        }
    }

    #[test]
    fn adds_the_extension_in_the_same_folder() {
        let chosen = abs("home/ann/report");
        let target = with_extension(&chosen, "json").unwrap();
        assert_eq!(target.parent(), chosen.parent());
        assert_eq!(target.file_name().unwrap(), "report.json");
    }

    #[test]
    fn keeps_a_name_with_dots_and_spaces() {
        let target = with_extension(&abs("docs/Toets v1.2 é"), "zip").unwrap();
        assert_eq!(target.file_name().unwrap(), "Toets v1.2 é.zip");
    }

    #[test]
    fn refuses_other_extensions_and_relative_paths() {
        assert!(with_extension(&abs("docs/report"), "exe").is_none());
        assert!(with_extension(&abs("docs/report"), "json/../x").is_none());
        assert!(with_extension(&abs("docs/report"), "").is_none());
        assert!(with_extension(Path::new("report"), "json").is_none());
    }

    #[test]
    fn refuses_a_path_that_climbs_with_dot_dot() {
        // The scope matches a path that does not exist yet by its text, `..` included.
        assert!(with_extension(&abs("docs/pick/../../other/report"), "json").is_none());
        assert!(with_extension(&abs("docs/pick/../report"), "zip").is_none());
    }

    #[test]
    fn refuses_a_path_without_a_file_name() {
        assert!(with_extension(&abs(""), "json").is_none());
        assert!(with_extension(&abs("docs/.."), "json").is_none());
    }
}
