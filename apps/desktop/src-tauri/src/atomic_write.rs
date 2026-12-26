//! Writing a file so that it is either the old one or the whole new one, never half of it
//! (ADR 0051 §5, "Opslaan"). The webview calls `write_file_atomic` with the bytes as the raw body
//! and the path in the `path` header (percent-encoded).
//!
//! - With the header `base: appData` the path is relative to the app-data folder (recent list,
//!   recovery copies, XML drafts): it may not leave that folder, and the folders on the way are
//!   created. The command builds that path itself, so it is not checked against the allowed part
//!   of the fs scope: `fs_scope()` holds only what was granted at run time (dialog picks, granted
//!   paths), never the capability's `fs:scope-appdata-recursive`, and would refuse every app-data
//!   file. A forbidden file in it (the granted-paths list) is still refused.
//! - Any other path must be absolute, without `..` (the fs scope matches a path that does not exist yet by its text,
//!   so `/folder/../x` would pass for `/folder/**`), and inside the fs scope: the file the user chose in the save
//!   dialog, or a file in a folder the user picked. It does not widen the scope; a path that is not
//!   allowed (or is forbidden, like the granted-paths list) is refused.
//! - The bytes go to a temporary file in the same folder (so the rename stays on one volume), are
//!   flushed to disk, and then replace the target by a rename. The temporary file is removed when
//!   anything fails. A target that is a folder, or a path that is not absolute, is refused.

use std::{
    fs,
    io::{self, Write},
    path::{Component, Path, PathBuf},
    sync::atomic::{AtomicU64, Ordering},
    time::{Duration, SystemTime},
};
use tauri::{
    AppHandle, Manager, Runtime,
    ipc::{InvokeBody, Request},
};
use tauri_plugin_fs::FsExt;

static COUNTER: AtomicU64 = AtomicU64::new(0);

/// The most bytes of the target's name that the temporary name repeats. File systems allow 255
/// bytes in a name; the temporary name adds a dot, the process id, a counter and `.tmp`.
const TEMP_NAME_BYTES: usize = 100;

/// A name next to `target` that no other file of the folder is likely to have. It stays short
/// whatever the target is called, so a name near the limit of the file system can be written too.
fn temp_sibling(target: &Path) -> PathBuf {
    let name = target
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    let mut end = name.len().min(TEMP_NAME_BYTES);
    while !name.is_char_boundary(end) {
        end -= 1;
    }
    let n = COUNTER.fetch_add(1, Ordering::Relaxed);
    target.with_file_name(format!(".{}.{}-{n}.tmp", &name[..end], std::process::id()))
}

/// Replaces `target` with `bytes` in one step; see the module comment.
pub fn write_atomic(target: &Path, bytes: &[u8]) -> io::Result<()> {
    if !target.is_absolute() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "the path is not absolute",
        ));
    }
    if target
        .components()
        .any(|c| matches!(c, Component::ParentDir))
    {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "the path leaves its folder with ..",
        ));
    }
    if target.is_dir() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "the target is a folder",
        ));
    }
    let written = write_through(&temp_sibling(target), target, bytes);
    match (written, sandbox_temp_dir()) {
        (Err(error), Some(dir)) if error.kind() == io::ErrorKind::PermissionDenied => {
            write_from_elsewhere(&dir, target, bytes)
        }
        (result, _) => result,
    }
}

/// Writes `bytes` to `tmp`, flushes them and renames `tmp` over `target`; `tmp` is gone afterwards.
fn write_through(tmp: &Path, target: &Path, bytes: &[u8]) -> io::Result<()> {
    let result = (|| {
        let mut file = fs::File::create(tmp)?;
        file.write_all(bytes)?;
        // Flushed before the rename: after a crash the new name never points at an empty file.
        file.sync_all()?;
        drop(file);
        fs::rename(tmp, target)
    })();
    if result.is_err() {
        let _ = fs::remove_file(tmp);
    }
    result
}

/// The app's own temporary folder when it runs in the App Sandbox of macOS (the Mac App Store build,
/// ADR 0074), else `None`. There the file the user picked is granted, but no new name next to it.
fn sandbox_temp_dir() -> Option<PathBuf> {
    (cfg!(target_os = "macos") && std::env::var_os("APP_SANDBOX_CONTAINER_ID").is_some())
        .then(std::env::temp_dir)
}

/// For a target without room for a temporary file next to it: the temporary file goes in `dir`. If
/// it cannot be renamed over the target (another volume), the target is overwritten in place.
fn write_from_elsewhere(dir: &Path, target: &Path, bytes: &[u8]) -> io::Result<()> {
    let sibling = temp_sibling(target);
    let tmp = dir.join(sibling.file_name().unwrap_or_default());
    write_through(&tmp, target, bytes).or_else(|_| write_in_place(target, bytes))
}

/// Not atomic: a crash halfway leaves a broken file (the recovery copy in app-data still has the
/// work). When the write itself fails, the old bytes are put back.
fn write_in_place(target: &Path, bytes: &[u8]) -> io::Result<()> {
    let old = match fs::read(target) {
        Ok(old) => Some(old),
        Err(error) if error.kind() == io::ErrorKind::NotFound => None,
        // An existing file that cannot be read cannot be put back: leave it alone.
        Err(error) => return Err(error),
    };
    let write = |content: &[u8]| {
        let mut file = fs::File::create(target)?;
        file.write_all(content)?;
        file.sync_all()
    };
    write(bytes).inspect_err(|_| {
        let _ = match &old {
            Some(old) => write(old),
            None => fs::remove_file(target),
        };
    })
}

/// The process id in a name made by {@link temp_sibling}: `.<name>.<pid>-<counter>.tmp`.
fn temp_owner(file_name: &str) -> Option<u32> {
    let inner = file_name.strip_prefix('.')?.strip_suffix(".tmp")?;
    let (name, tail) = inner.rsplit_once('.')?;
    let (pid, counter) = tail.split_once('-')?;
    if name.is_empty() || counter.is_empty() || !counter.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    pid.parse().ok()
}

/// How long a temporary file must have been there before it counts as left by a crash. A write
/// takes seconds at most; another instance of the app may be writing at this moment.
const STALE_AFTER: Duration = Duration::from_secs(60 * 60);

/// Removes the temporary files of earlier runs under `dir` (recursively): only names that match
/// the pattern of {@link temp_sibling}, of another process than this one, and older than
/// `max_age`. Anything else is left alone. Returns how many files went.
pub fn sweep_stale_temp(dir: &Path, own_pid: u32, max_age: Duration, now: SystemTime) -> usize {
    let Ok(entries) = fs::read_dir(dir) else {
        return 0;
    };
    let mut removed = 0;
    for entry in entries.flatten() {
        let path = entry.path();
        let Ok(kind) = entry.file_type() else {
            continue;
        };
        if kind.is_dir() {
            removed += sweep_stale_temp(&path, own_pid, max_age, now);
        } else if kind.is_file() {
            let name = entry.file_name().to_string_lossy().into_owned();
            let Some(pid) = temp_owner(&name) else {
                continue;
            };
            let old = entry
                .metadata()
                .and_then(|m| m.modified())
                .ok()
                .and_then(|t| now.duration_since(t).ok())
                .is_some_and(|age| age >= max_age);
            if pid != own_pid && old && fs::remove_file(&path).is_ok() {
                removed += 1;
            }
        }
    }
    removed
}

/// Called at start: clears the temporary files that earlier crashes left in the app-data folder.
pub fn sweep_app_data<R: Runtime>(app: &AppHandle<R>) {
    if let Ok(dir) = app.path().app_data_dir() {
        let _ = sweep_stale_temp(&dir, std::process::id(), STALE_AFTER, SystemTime::now());
    }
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

/// The first parts of the app-data folder that the app uses (`recent.json`, `recovery/`, `recovery-live/`,
/// `recovery-drafts/`). Everything else in it, the granted-paths list above all, is out of reach of the webview.
const APP_DATA_NAMES: &[&str] = &[
    "recent.json",
    "recovery",
    "recovery-live",
    "recovery-drafts",
];

/// Whether the webview may use `relative` (already plain names): it starts with one of `APP_DATA_NAMES`, spelled
/// exactly so (a case-insensitive file system treats `Granted-Paths.json` as the list, so an allow-list by exact
/// name is stronger than a forbidden path), and no part can name something else on Windows (`:` for a stream like
/// `x::$DATA`, a trailing dot or space that Windows drops, a backslash).
fn app_data_allowed(relative: &Path) -> bool {
    let mut parts = relative.components().filter_map(|c| match c {
        Component::Normal(name) => name.to_str(),
        _ => None,
    });
    let Some(first) = parts.next() else {
        return false;
    };
    if !APP_DATA_NAMES.contains(&first) {
        return false;
    }
    std::iter::once(first).chain(parts).all(|name| {
        !name.is_empty() && !name.ends_with(['.', ' ']) && !name.contains([':', '\\', '\0'])
    })
}

/// The file `relative` names inside the app-data folder `dir`, or `None` if it would leave it.
fn in_app_data(dir: &Path, relative: &str) -> Option<PathBuf> {
    app_data_relative(relative)
        .filter(|r| app_data_allowed(r))
        .map(|r| dir.join(r))
}

/// The path the OS operates on: the canonical path if it exists, otherwise the canonical path of the nearest
/// existing folder joined with the rest. The fs scope matches a path that does not exist yet by its text, so a new
/// file in a folder that is a link to somewhere else would pass for a file in the granted folder.
fn real_path(path: &Path) -> io::Result<PathBuf> {
    if path.components().any(|c| matches!(c, Component::ParentDir)) {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "the path leaves its folder with ..",
        ));
    }
    // The last part may be a link that the write replaces (it never writes through it), so only the folder is
    // resolved when the path is not itself a plain existing file or folder.
    if let Ok(canonical) = fs::canonicalize(path) {
        return Ok(canonical);
    }
    let name = path
        .file_name()
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "no file name"))?;
    let parent = path.parent().unwrap_or(Path::new("/"));
    let mut missing = vec![name.to_os_string()];
    let mut ancestor = parent;
    let base = loop {
        if let Ok(canonical) = fs::canonicalize(ancestor) {
            break canonical;
        }
        let Some(up) = ancestor.parent() else {
            return Err(io::Error::new(
                io::ErrorKind::NotFound,
                "no existing folder on the way",
            ));
        };
        let Some(part) = ancestor.file_name() else {
            return Err(io::Error::new(io::ErrorKind::InvalidInput, "odd path"));
        };
        missing.push(part.to_os_string());
        ancestor = up;
    };
    Ok(missing.iter().rev().fold(base, |acc, part| acc.join(part)))
}

/// The back-ups and the journal of a save to a folder (ADR 0013): `.qti-editor-old-N` and `.qti-editor-journal.json`.
/// The same names as `isSaveLeftover` in the platform package.
pub(crate) fn is_save_leftover_name(name: &str) -> bool {
    name == ".qti-editor-journal.json"
        || name
            .strip_prefix(".qti-editor-old-")
            .is_some_and(|n| !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit()))
}

/// Whether a write to `path` is inside the granted part of the fs scope. The fs scope does not match names that
/// start with a dot (`.git`, `.hidden`; that is what keeps `<folder>/.git/hooks` out of reach), so the back-ups and
/// the journal of a save are allowed by name instead, and only in a folder that is itself granted.
pub(crate) fn allowed_for_write(scope: &tauri::scope::fs::Scope, path: &Path) -> bool {
    let Ok(path) = real_path(path) else {
        return false;
    };
    let path = path.as_path();
    if scope.is_allowed(path) {
        return true;
    }
    let leftover = path
        .file_name()
        .and_then(|n| n.to_str())
        .is_some_and(is_save_leftover_name);
    leftover && path.parent().is_some_and(|folder| scope.is_allowed(folder))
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
    let from_app_data =
        request.headers().get("base").and_then(|v| v.to_str().ok()) == Some("appData");
    if from_app_data {
        let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
        let full = in_app_data(&dir, &path).ok_or("the path leaves the app-data folder")?;
        // Files the app keeps from the webview, like the granted-paths list, stay refused.
        if app.fs_scope().is_forbidden(&full) {
            return Err(format!(
                "forbidden on the configured scope: {}",
                full.display()
            ));
        }
        if let Some(parent) = full.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        return write_atomic(&full, bytes).map_err(|e| e.to_string());
    }
    let path = PathBuf::from(path);
    if !allowed_for_write(&app.fs_scope(), &path) {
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

    // ---- Security review of the desktop side (ADR 0004): what a compromised webview can reach ----

    #[test]
    fn the_webview_reaches_only_the_files_the_app_keeps_in_the_app_data_folder() {
        for ok in [
            "recent.json",
            "recovery/a/meta.json",
            "recovery-drafts/6e-65.json",
            "recovery-live/owner-1",
        ] {
            assert!(in_app_data(Path::new("/d"), ok).is_some(), "{ok}");
        }
        for bad in [
            // the list of granted folders, also in the spellings that name it on another file system
            "granted-paths.json",
            "Granted-Paths.json",
            "GRANTED-PATHS.JSON",
            "granted-paths.json.",
            "granted-paths.json ",
            "granted-paths.json::$DATA",
            "granted-paths.json:stream",
            "granted-paths.json.tmp",
            // not one of the app's names, or not spelled exactly
            "Recent.json",
            "recent.json:evil",
            "recent.json.",
            "RECOVERY/a",
            "recovery /a",
            "recovery/a:b",
            "recovery/a.",
            "recovery/a ",
            "other/x",
            "x",
        ] {
            assert!(in_app_data(Path::new("/d"), bad).is_none(), "{bad}");
        }
    }

    // Only the link tests use it, and links are made the Unix way (Windows: clippy dead_code).
    #[cfg(unix)]
    fn picked(
        dir: &Path,
    ) -> (
        tauri::scope::fs::Scope,
        tauri::App<tauri::test::MockRuntime>,
    ) {
        let app = tauri::test::mock_app();
        let scope = tauri::scope::fs::Scope::new(
            &app,
            &tauri::utils::config::FsScope::Scope {
                allow: Vec::new(),
                deny: Vec::new(),
                require_literal_leading_dot: Some(true),
            },
        )
        .unwrap();
        scope.allow_directory(dir, true).unwrap();
        (scope, app)
    }

    #[cfg(unix)]
    #[test]
    fn a_new_file_in_a_folder_that_links_out_of_the_granted_folder_is_refused() {
        let root = scratch("link-out");
        let granted = root.join("granted");
        let outside = root.join("outside");
        fs::create_dir_all(granted.join("items")).unwrap();
        fs::create_dir_all(&outside).unwrap();
        std::os::unix::fs::symlink(&outside, granted.join("out")).unwrap();
        let (scope, _app) = picked(&granted);
        // the text of the path is inside the granted folder; the place it writes is not
        assert!(!allowed_for_write(
            &scope,
            &granted.join("out").join("new.txt")
        ));
        assert!(!allowed_for_write(
            &scope,
            &granted.join("out").join("sub").join("new.txt")
        ));
        assert!(!allowed_for_write(
            &scope,
            &granted.join("out").join(".qti-editor-old-0")
        ));
        // a link to a place inside the granted folder stays fine, and so do plain new files
        std::os::unix::fs::symlink(granted.join("items"), granted.join("again")).unwrap();
        assert!(allowed_for_write(
            &scope,
            &granted.join("again").join("new.xml")
        ));
        assert!(allowed_for_write(
            &scope,
            &granted.join("items").join("sub").join("new.xml")
        ));
        assert!(allowed_for_write(&scope, &granted.join("new.xml")));
        let _ = fs::remove_dir_all(&root);
    }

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

    // The fs scope matches a path that does not exist yet by its text, `..` included: `/picked/dir/../x` matches
    // `/picked/dir/**` and then names a file outside the folder. The command refuses every path with a `..`.
    // The Mac App Store build (ADR 0074): the sandbox allows no temporary file next to the target.
    #[test]
    fn the_sandbox_way_creates_and_replaces_a_file_and_leaves_nothing_behind() {
        let dir = scratch("sandbox-target");
        let temp = scratch("sandbox-temp");
        let target = dir.join("exam.zip");
        write_from_elsewhere(&temp, &target, b"one").unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"one");
        write_from_elsewhere(&temp, &target, b"two").unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"two");
        // no temporary folder to write in: overwritten in place
        write_from_elsewhere(&temp.join("missing"), &target, b"3").unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"3");
        assert_eq!(names(&dir), ["exam.zip"]);
        assert!(names(&temp).is_empty());
        let _ = fs::remove_dir_all(&dir);
        let _ = fs::remove_dir_all(&temp);
    }

    #[test]
    fn refuses_a_path_that_climbs_out_with_dot_dot() {
        let dir = scratch("dotdot");
        let inner = dir.join("inner");
        fs::create_dir_all(&inner).unwrap();
        let sneaky = inner.join("..").join("outside.txt");
        let err = write_atomic(&sneaky, b"x").unwrap_err();
        assert_eq!(err.kind(), io::ErrorKind::InvalidInput);
        assert!(!dir.join("outside.txt").exists());
        assert!(names(&inner).is_empty());
        let deeper = inner
            .join("a")
            .join("..")
            .join("..")
            .join("..")
            .join("outside2.txt");
        assert!(write_atomic(&deeper, b"x").is_err());
        assert!(names(&dir).iter().all(|n| n == "inner"));
        let _ = fs::remove_dir_all(&dir);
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
    fn an_app_data_file_is_written_inside_the_folder_and_nowhere_else() {
        let dir = scratch("app-data");
        let full = in_app_data(&dir, "recovery-drafts/6e-65-77.json").unwrap();
        assert!(full.starts_with(&dir));
        fs::create_dir_all(full.parent().unwrap()).unwrap();
        write_atomic(&full, b"{}").unwrap();
        assert_eq!(fs::read(&full).unwrap(), b"{}");
        for bad in ["../outside.json", "/etc/passwd", ""] {
            assert_eq!(in_app_data(&dir, bad), None, "{bad}");
        }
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

    #[test]
    fn a_name_near_the_limit_of_the_file_system_can_be_written() {
        // The temporary name adds a dot, the process id and a counter; with the full name it
        // would be longer than the 255 bytes a file name may have on most file systems.
        let dir = scratch("long");
        let target = dir.join(format!("{}.zip", "a".repeat(250)));
        write_atomic(&target, b"x").unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"x");
        assert_eq!(names(&dir).len(), 1);
        let multibyte = dir.join(format!("{}.zip", "é".repeat(125)));
        write_atomic(&multibyte, b"y").unwrap();
        assert_eq!(fs::read(&multibyte).unwrap(), b"y");
        assert_eq!(names(&dir).len(), 2);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn spaces_and_non_ascii_characters_in_the_folder_and_the_name() {
        let dir = scratch("unicode").join("Mijn toetsen 試験");
        fs::create_dir_all(&dir).unwrap();
        let target = dir.join("Rekenen groep 6 – ééntje.zip");
        write_atomic(&target, b"one").unwrap();
        write_atomic(&target, b"two").unwrap();
        assert_eq!(fs::read(&target).unwrap(), b"two");
        assert_eq!(names(&dir), vec!["Rekenen groep 6 – ééntje.zip"]);
        fs::remove_dir_all(dir.parent().unwrap()).unwrap();
    }

    #[test]
    fn a_failure_while_creating_the_temporary_file_leaves_the_old_file() {
        // A folder the process may not write to (`cargo test` as root ignores this: skipped there).
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let dir = scratch("readonly");
            let target = dir.join("Exam.zip");
            write_atomic(&target, b"old").unwrap();
            fs::set_permissions(&dir, fs::Permissions::from_mode(0o500)).unwrap();
            let can_write = fs::File::create(dir.join("probe")).is_ok();
            let result = write_atomic(&target, b"new");
            fs::set_permissions(&dir, fs::Permissions::from_mode(0o700)).unwrap();
            if !can_write {
                assert!(result.is_err());
                assert_eq!(fs::read(&target).unwrap(), b"old");
                assert_eq!(names(&dir), vec!["Exam.zip"]);
            }
            fs::remove_dir_all(dir).unwrap();
        }
    }

    #[test]
    fn a_path_with_a_nul_character_is_refused_and_leaves_nothing() {
        let dir = scratch("nul");
        assert!(write_atomic(&dir.join("a\0b.zip"), b"x").is_err());
        assert!(names(&dir).is_empty());
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn percent_decode_does_not_panic_on_a_percent_before_a_multibyte_character() {
        assert_eq!(percent_decode("%é"), None);
        assert_eq!(percent_decode("a%2"), None);
        assert_eq!(percent_decode("%"), None);
        assert_eq!(percent_decode("a b é").as_deref(), Some("a b é"));
    }

    #[cfg(windows)]
    #[test]
    fn windows_separators_and_drives_cannot_leave_the_app_data_folder() {
        assert_eq!(
            app_data_relative("recovery\\a\\data.zip"),
            Some(PathBuf::from("recovery\\a\\data.zip"))
        );
        for bad in [
            "..\\x",
            "a\\..\\..\\x",
            "\\\\server\\share\\x",
            "C:x",
            "C:\\x",
            "\\x",
        ] {
            assert_eq!(app_data_relative(bad), None, "{bad}");
        }
        assert_eq!(
            percent_decode("C%3A%5CUsers%5Cme%5CMy%20Exam.zip").as_deref(),
            Some("C:\\Users\\me\\My Exam.zip")
        );
    }

    #[test]
    fn reads_the_process_id_from_our_own_temporary_names_only() {
        let made = temp_sibling(Path::new("/x/Exam é.zip"));
        let name = made.file_name().unwrap().to_string_lossy().into_owned();
        assert_eq!(temp_owner(&name), Some(std::process::id()));
        assert_eq!(temp_owner(".recent.json.12-3.tmp"), Some(12));
        for other in [
            "recent.json",
            "notes.tmp",
            ".hidden",
            ".a.tmp",
            ".a.x-1.tmp",
            ".a.12-.tmp",
            "..12-1.tmp",
            ".a.12-1x.tmp",
            "granted-paths.json.tmp",
        ] {
            assert_eq!(temp_owner(other), None, "{other}");
        }
    }

    #[test]
    fn sweeps_old_temporary_files_of_other_processes_and_nothing_else() {
        let dir = scratch("sweep");
        let sub = dir.join("recovery").join("a b");
        fs::create_dir_all(&sub).unwrap();
        let old = SystemTime::now() - Duration::from_secs(3 * 3600);
        let set_old = |p: &Path| {
            let f = fs::OpenOptions::new().write(true).open(p).unwrap();
            f.set_modified(old).unwrap();
        };
        let me = std::process::id();
        let stale = sub.join(".meta.json.1-1.tmp");
        let stale_top = dir.join(".recent.json.1-2.tmp");
        let mine = dir.join(format!(".recent.json.{me}-3.tmp"));
        let fresh = dir.join(".recent.json.1-4.tmp");
        let user = dir.join("Exam.zip");
        let unrelated_old = dir.join("notes.tmp");
        for p in [&stale, &stale_top, &mine, &fresh, &user, &unrelated_old] {
            fs::write(p, b"x").unwrap();
        }
        for p in [&stale, &stale_top, &mine, &user, &unrelated_old] {
            set_old(p);
        }
        let removed = sweep_stale_temp(&dir, me, Duration::from_secs(3600), SystemTime::now());
        assert_eq!(removed, 2);
        assert!(!stale.exists() && !stale_top.exists());
        assert!(mine.exists() && fresh.exists() && user.exists() && unrelated_old.exists());
        assert_eq!(
            sweep_stale_temp(&dir.join("missing"), me, Duration::ZERO, SystemTime::now()),
            0
        );
        fs::remove_dir_all(dir).unwrap();
    }

    /// A link in a folder package is refused when the folder is opened (JS side); should one appear
    /// afterwards, a save replaces the link itself and never writes through it to a file outside.
    #[cfg(unix)]
    #[test]
    fn replaces_a_symbolic_link_without_writing_through_it() {
        let dir = scratch("link");
        let outside = dir.join("outside.txt");
        fs::write(&outside, b"keep").unwrap();
        let target = dir.join("linked.xml");
        std::os::unix::fs::symlink(&outside, &target).unwrap();
        write_atomic(&target, b"new").unwrap();
        assert_eq!(fs::read(&outside).unwrap(), b"keep");
        assert_eq!(fs::read(&target).unwrap(), b"new");
        assert!(
            !fs::symlink_metadata(&target)
                .unwrap()
                .file_type()
                .is_symlink()
        );
        fs::remove_dir_all(dir).unwrap();
    }
}
