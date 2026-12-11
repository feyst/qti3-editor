//! The list of paths the user granted access to, without any Tauri types, so it can be unit
//! tested without a webview (ADR 0004, "Aanvulling 2026-11-26").

use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

/// 10 for "Recent" plus a margin for open and recovered tabs.
pub const MAX_PATHS: usize = 20;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    File,
    Directory,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct GrantedPath {
    pub path: PathBuf,
    pub kind: Kind,
    /// Seconds since the Unix epoch.
    pub granted_at: u64,
}

/// Newest first, at most `MAX_PATHS` entries.
#[derive(Debug, Default, PartialEq, Eq)]
pub struct GrantedPaths {
    entries: Vec<GrantedPath>,
}

impl GrantedPaths {
    pub fn entries(&self) -> &[GrantedPath] {
        &self.entries
    }

    /// Adds a path (or moves it to the front) and drops the oldest beyond `MAX_PATHS`.
    pub fn record(&mut self, path: PathBuf, kind: Kind, granted_at: u64) {
        self.entries.retain(|entry| entry.path != path);
        self.entries.insert(
            0,
            GrantedPath {
                path,
                kind,
                granted_at,
            },
        );
        self.entries.truncate(MAX_PATHS);
    }

    /// Removes a path. Returns whether it was in the list. Never adds anything.
    pub fn release(&mut self, path: &Path) -> bool {
        let before = self.entries.len();
        self.entries.retain(|entry| entry.path != path);
        self.entries.len() != before
    }

    /// A damaged or unreadable file gives an empty list: the app must still start.
    pub fn from_json(text: &str) -> Self {
        let mut entries: Vec<GrantedPath> = serde_json::from_str(text).unwrap_or_default();
        entries.truncate(MAX_PATHS);
        Self { entries }
    }

    pub fn to_json(&self) -> String {
        serde_json::to_string_pretty(&self.entries).unwrap_or_else(|_| "[]".to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn p(n: usize) -> PathBuf {
        PathBuf::from(format!("/home/me/exam-{n}.zip"))
    }

    #[test]
    fn newest_first_and_capped_at_twenty() {
        let mut list = GrantedPaths::default();
        for n in 0..25 {
            list.record(p(n), Kind::File, n as u64);
        }
        assert_eq!(list.entries().len(), MAX_PATHS);
        assert_eq!(list.entries()[0].path, p(24));
        // The five oldest fell off.
        assert!(list.entries().iter().all(|e| e.granted_at >= 5));
    }

    #[test]
    fn recording_a_known_path_moves_it_to_the_front_without_duplicates() {
        let mut list = GrantedPaths::default();
        list.record(p(1), Kind::File, 1);
        list.record(p(2), Kind::Directory, 2);
        list.record(p(1), Kind::File, 3);
        let paths: Vec<_> = list.entries().iter().map(|e| e.path.clone()).collect();
        assert_eq!(paths, vec![p(1), p(2)]);
        assert_eq!(list.entries()[0].granted_at, 3);
    }

    #[test]
    fn release_only_removes() {
        let mut list = GrantedPaths::default();
        list.record(p(1), Kind::File, 1);
        list.record(p(2), Kind::File, 2);
        assert!(list.release(&p(1)));
        assert!(!list.release(&p(1)));
        // A path that was never granted cannot be added through release.
        assert!(!list.release(&p(99)));
        assert_eq!(list.entries().len(), 1);
        assert_eq!(list.entries()[0].path, p(2));
    }

    #[test]
    fn survives_a_json_round_trip_with_kind() {
        let mut list = GrantedPaths::default();
        list.record(p(1), Kind::File, 10);
        list.record(PathBuf::from("/pkgs/folder"), Kind::Directory, 20);
        let json = list.to_json();
        assert!(json.contains("\"directory\""));
        assert_eq!(GrantedPaths::from_json(&json), list);
    }

    #[test]
    fn damaged_json_gives_an_empty_list() {
        assert!(GrantedPaths::from_json("not json").entries().is_empty());
        assert!(GrantedPaths::from_json("{\"a\":1}").entries().is_empty());
        assert!(GrantedPaths::from_json("").entries().is_empty());
    }

    #[test]
    fn a_hand_edited_file_with_too_many_entries_is_truncated() {
        let mut list = GrantedPaths::default();
        for n in 0..MAX_PATHS {
            list.record(p(n), Kind::File, n as u64);
        }
        let mut many: Vec<GrantedPath> = list.entries().to_vec();
        many.extend(list.entries().iter().cloned());
        let json = serde_json::to_string(&many).unwrap();
        assert_eq!(GrantedPaths::from_json(&json).entries().len(), MAX_PATHS);
    }

    #[test]
    fn paths_with_spaces_non_ascii_characters_and_windows_separators_survive_the_json() {
        let mut list = GrantedPaths::default();
        for (n, path) in [
            "/home/me/Mijn toetsen/Rekenen – ééntje.zip",
            "/home/me/試験/問題.zip",
            "C:\\Users\\me\\My Exam é.zip",
            "\\\\server\\share\\Exam.zip",
        ]
        .into_iter()
        .enumerate()
        {
            list.record(PathBuf::from(path), Kind::File, n as u64);
        }
        let back = GrantedPaths::from_json(&list.to_json());
        assert_eq!(back, list);
        assert_eq!(back.entries().len(), 4);
        let mut back = back;
        assert!(back.release(Path::new("/home/me/試験/問題.zip")));
        assert_eq!(back.entries().len(), 3);
    }
}
