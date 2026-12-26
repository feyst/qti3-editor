//! The files next to a loose item (ADR 0004, addendum 2026-12-25; desktop walkthrough step 28).
//!
//! An item opened as one `.xml` names its pictures by a path next to it (`images/cat.png`). The
//! dialog plugin allowed only the `.xml` the user chose, so the webview cannot read them.
//!
//! `read_beside` reads one such file, and only when:
//! - the item itself is allowed on the fs scope (the user chose it) and the file is not forbidden;
//! - the path is relative, without `..`, without hidden parts (`.git`), below the folder of the
//!   item, also after following links;
//! - it has an extension of a file an item loads (pictures, sound, film, subtitles, style, a PCI
//!   module); and it is a file of at most 64 MiB.
//!
//! It does not widen the scope: a webview that is taken over can read media below the folder of
//! an item the user opened, nothing else. Nothing is written and nothing is remembered.

use std::path::{Component, Path, PathBuf};
use tauri::{AppHandle, Runtime, ipc::Response};
use tauri_plugin_fs::FsExt;

/// The extensions of the files an item loads (media.ts `MIME`, plus style and PCI modules).
const EXTENSIONS: &[&str] = &[
    "png", "jpg", "jpeg", "gif", "svg", "webp", "mp3", "mp4", "webm", "ogg", "wav", "m4a", "vtt",
    "css", "js",
];
const MAX_BYTES: u64 = 64 * 1024 * 1024;

/// Why a file next to an item is not read. The app tells the two apart: only `Missing` may say
/// "not next to this file".
#[derive(Debug, PartialEq, Eq)]
pub enum Refusal {
    /// Allowed, but there is no such file.
    Missing,
    /// Not a path this command reads.
    Refused,
}

impl Refusal {
    fn code(&self) -> String {
        match self {
            Refusal::Missing => "missing".into(),
            Refusal::Refused => "refused".into(),
        }
    }
}

/// The path of `relative` next to `item`, by its text: `None` when it may not be read.
pub fn beside_path(item: &Path, relative: &str) -> Option<PathBuf> {
    let folder = item.parent()?;
    if !item.is_absolute() || relative.is_empty() || relative.ends_with(['/', '\\']) {
        return None;
    }
    let mut path = folder.to_path_buf();
    // A path in an item uses `/`. A `\` (a separator on Windows) and a `:` (a drive, or a stream of a
    // file on Windows) are refused on every system, so the rule is the same everywhere.
    for part in relative.split('/') {
        let mut parts = Path::new(part).components();
        match (parts.next(), parts.next()) {
            (Some(Component::Normal(name)), None)
                if !name.to_string_lossy().starts_with('.') && !part.contains(['\\', ':']) =>
            {
                path.push(name)
            }
            (Some(Component::CurDir), None) => {}
            _ => return None,
        }
    }
    let extension = path.extension()?.to_str()?.to_ascii_lowercase();
    (path != folder && EXTENSIONS.contains(&extension.as_str())).then_some(path)
}

/// Reads `path` when it is below the folder of `item`, also after following links.
pub fn read_checked(item: &Path, path: &Path) -> Result<Vec<u8>, Refusal> {
    let folder = item
        .parent()
        .and_then(|f| f.canonicalize().ok())
        .ok_or(Refusal::Refused)?;
    let real = match path.canonicalize() {
        Ok(real) => real,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            return Err(Refusal::Missing);
        }
        Err(_) => return Err(Refusal::Refused),
    };
    if !real.starts_with(&folder) {
        return Err(Refusal::Refused);
    }
    let meta = std::fs::metadata(&real).map_err(|_| Refusal::Refused)?;
    if !meta.is_file() || meta.len() > MAX_BYTES {
        return Err(Refusal::Refused);
    }
    std::fs::read(&real).map_err(|_| Refusal::Refused)
}

/// Reads the file `path` (relative, as in the item) next to the item file `item` (absolute).
#[tauri::command]
pub fn read_beside<R: Runtime>(
    app: AppHandle<R>,
    item: String,
    path: String,
) -> Result<Response, String> {
    let item = PathBuf::from(item);
    let scope = app.fs_scope();
    if !scope.is_allowed(&item) {
        return Err(Refusal::Refused.code());
    }
    let target = beside_path(&item, &path).ok_or_else(|| Refusal::Refused.code())?;
    if scope.is_forbidden(&target) {
        return Err(Refusal::Refused.code());
    }
    read_checked(&item, &target)
        .map(Response::new)
        .map_err(|refusal| refusal.code())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    /// A fresh folder of its own for each test (a shared one made tests flaky before).
    fn folder(name: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("qti3-read-beside-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(dir.join("items/images")).unwrap();
        dir
    }

    fn abs(text: &str) -> PathBuf {
        if cfg!(windows) {
            PathBuf::from(format!("C:\\{}", text.replace('/', "\\")))
        } else {
            PathBuf::from(format!("/{text}"))
        }
    }

    #[test]
    fn a_picture_in_a_folder_next_to_the_item() {
        let item = abs("docs/items/loose.xml");
        assert_eq!(
            beside_path(&item, "images/cat.png"),
            Some(abs("docs/items/images/cat.png"))
        );
        assert_eq!(
            beside_path(&item, "./cat.PNG"),
            Some(abs("docs/items/cat.PNG"))
        );
        assert_eq!(beside_path(Path::new("loose.xml"), "cat.png"), None);
    }

    #[test]
    fn refuses_what_is_not_below_the_folder_or_not_media() {
        let item = &abs("docs/items/loose.xml");
        for path in [
            "../secret.png",
            "images/../../secret.png",
            "/etc/passwd.png",
            ".git/config.png",
            "images/.hidden.png",
            "notes.txt",
            "other.xml",
            "images/",
            "",
            "./",
            "images\\..\\..\\secret.png",
            "C:/secret.png",
            "cat.png:stream",
        ] {
            assert_eq!(beside_path(item, path), None, "{path}");
        }
    }

    #[test]
    fn reads_the_file_and_tells_missing_from_refused() {
        let dir = folder("read");
        let item = dir.join("items/loose.xml");
        fs::write(&item, "<x/>").unwrap();
        fs::write(dir.join("items/images/cat.png"), [1u8, 2, 3]).unwrap();
        let cat = beside_path(&item, "images/cat.png").unwrap();
        assert_eq!(read_checked(&item, &cat), Ok(vec![1, 2, 3]));
        let gone = beside_path(&item, "images/gone.png").unwrap();
        assert_eq!(read_checked(&item, &gone), Err(Refusal::Missing));
        // A folder with a media name is not a file.
        fs::create_dir_all(dir.join("items/images/dir.png")).unwrap();
        let dir_png = beside_path(&item, "images/dir.png").unwrap();
        assert_eq!(read_checked(&item, &dir_png), Err(Refusal::Refused));
        let _ = fs::remove_dir_all(&dir);
    }

    #[cfg(unix)]
    #[test]
    fn refuses_a_link_that_leads_out_of_the_folder() {
        let dir = folder("link");
        let item = dir.join("items/loose.xml");
        fs::write(&item, "<x/>").unwrap();
        fs::write(dir.join("secret.png"), [9u8]).unwrap();
        std::os::unix::fs::symlink(dir.join("secret.png"), dir.join("items/images/out.png"))
            .unwrap();
        let out = beside_path(&item, "images/out.png").unwrap();
        assert_eq!(read_checked(&item, &out), Err(Refusal::Refused));
        let _ = fs::remove_dir_all(&dir);
    }
}
