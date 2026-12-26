// Prevents an extra console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod app_menu;
mod atomic_write;
mod exit_app;
mod granted_paths;
mod navigation;
mod open_external;
mod pci_frame;
mod read_beside;
mod save_extension;
mod show_in_folder;
mod updater;

use tauri::Manager;

fn main() {
    let builder = tauri::Builder::default()
        // The dialog plugin adds each path the user picks to the fs scope. `granted_paths`
        // keeps the ones the app still needs across restarts (ADR 0004).
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init());
    // Off by default: only a build with `--features updater` has it (docs/release.md).
    #[cfg(feature = "updater")]
    let builder = builder.plugin(updater::plugin()).plugin(updater::flag());
    builder
        .plugin(navigation::guard())
        // The frame of a custom question (PCI): a page of its own, without IPC (ADR 0071).
        .register_uri_scheme_protocol(pci_frame::SCHEME, |_ctx, request| {
            pci_frame::respond(&request)
        })
        .setup(|app| {
            // Temporary files of an atomic write that a crash cut off, in the app-data folder.
            atomic_write::sweep_app_data(app.handle());
            granted_paths::init(app.handle())
        })
        .on_menu_event(|app, event| {
            app_menu::on_menu(app, event.id().as_ref());
        })
        .invoke_handler(tauri::generate_handler![
            granted_paths::release_granted_path,
            atomic_write::write_file_atomic,
            open_external::open_external,
            show_in_folder::show_in_folder,
            save_extension::allow_with_extension,
            exit_app::exit_app,
            read_beside::read_beside,
            updater::update_check,
            updater::update_download,
            updater::update_install
        ])
        .build(tauri::generate_context!())
        .expect("error while running QTI 3 Editor")
        // The second net, on every platform: an exit the system asks for goes through the windows too.
        .run(|app, event| {
            if let tauri::RunEvent::ExitRequested { code, api, .. } = event
                && app_menu::holds_exit(code, app.webview_windows().len())
            {
                api.prevent_exit();
                app_menu::ask_to_exit(app);
            }
        });
}

#[cfg(test)]
mod tests {
    #[test]
    fn tauri_config_is_valid_json() {
        let config: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).expect("valid JSON");
        assert_eq!(config["productName"], "QTI 3 Editor");
    }

    // Hidden names stay out of the fs scope on every platform (the default is off on Windows), so `<folder>/.git/hooks`
    // cannot be written by the webview; see the tests below for the names that are let through.
    #[test]
    fn the_fs_scope_keeps_hidden_names_out_on_every_platform() {
        let config: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).expect("valid JSON");
        assert_eq!(
            config["plugins"]["fs"]["requireLiteralLeadingDot"],
            serde_json::Value::Bool(true)
        );
    }

    // ADR 0013: a save to a folder keeps its backups and its journal next to the package, in files that start with a
    // dot. The fs scope does not match such names on Linux and macOS, and must not (`<folder>/.git/hooks` is a way to
    // code execution), so the back-ups and the journal are allowed by name: for writing in `write_file_atomic`
    // (`allowed_for_write`), for reading, looking up and removing by the scoped permissions in capabilities/default.json.
    fn picked_folder() -> (
        std::path::PathBuf,
        tauri::scope::fs::Scope,
        tauri::App<tauri::test::MockRuntime>,
    ) {
        // One folder per call: the tests run in parallel and each removes its folder afterwards.
        static NEXT: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
        let n = NEXT.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        let dir = std::env::temp_dir().join(format!("qti3-scope-{}-{n}", std::process::id()));
        std::fs::create_dir_all(dir.join("items")).unwrap();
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
        // what the dialog plugin does with a folder the user picks
        scope.allow_directory(&dir, true).unwrap();
        (dir, scope, app)
    }

    /// The scope the plugin builds per command from the scoped permissions of the capability file.
    fn capability_scope(
        app: &tauri::App<tauri::test::MockRuntime>,
        permission: &str,
    ) -> tauri::scope::fs::Scope {
        let caps: serde_json::Value =
            serde_json::from_str(include_str!("../capabilities/default.json")).unwrap();
        let allow: Vec<std::path::PathBuf> = caps["permissions"]
            .as_array()
            .unwrap()
            .iter()
            .filter(|p| p["identifier"] == permission)
            .flat_map(|p| p["allow"].as_array().unwrap().clone())
            .map(|e| std::path::PathBuf::from(e["path"].as_str().unwrap()))
            .collect();
        assert!(!allow.is_empty(), "{permission} has no scoped allow list");
        tauri::scope::fs::Scope::new(
            app,
            &tauri::utils::config::FsScope::Scope {
                allow,
                deny: Vec::new(),
                require_literal_leading_dot: Some(true),
            },
        )
        .unwrap()
    }

    #[test]
    fn writes_of_the_backups_and_the_journal_are_allowed_and_nothing_else_that_is_hidden() {
        use crate::atomic_write::allowed_for_write;
        let (dir, scope, _app) = picked_folder();
        assert!(allowed_for_write(
            &scope,
            &dir.join(".qti-editor-journal.json")
        ));
        assert!(allowed_for_write(&scope, &dir.join(".qti-editor-old-0")));
        assert!(allowed_for_write(&scope, &dir.join(".qti-editor-old-123")));
        assert!(allowed_for_write(&scope, &dir.join("items").join("a.xml")));
        // other hidden names stay out, also the ones that are code execution waiting to happen
        assert!(!allowed_for_write(&scope, &dir.join(".git").join("config")));
        assert!(!allowed_for_write(
            &scope,
            &dir.join(".git").join("hooks").join("pre-commit")
        ));
        assert!(!allowed_for_write(&scope, &dir.join(".hidden")));
        assert!(!allowed_for_write(&scope, &dir.join(".qti-editor-old-")));
        assert!(!allowed_for_write(&scope, &dir.join(".qti-editor-old-x")));
        assert!(!allowed_for_write(
            &scope,
            &dir.join(".qti-editor-journal.json.bak")
        ));
        assert!(!allowed_for_write(&scope, &dir.join(".qti-editor-other")));
        // nothing outside the folder, not even with the right name
        assert!(!allowed_for_write(
            &scope,
            &dir.parent().unwrap().join(".qti-editor-old-0")
        ));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_path_with_dot_dot_stays_refused() {
        let (dir, _scope, _app) = picked_folder();
        let sneaky = dir.join("items").join("..").join("..").join("outside.txt");
        assert!(crate::atomic_write::write_atomic(&sneaky, b"x").is_err());
        let leftover = dir
            .join("items")
            .join("..")
            .join("..")
            .join(".qti-editor-old-0");
        assert!(crate::atomic_write::write_atomic(&leftover, b"x").is_err());
        assert!(!dir.parent().unwrap().join(".qti-editor-old-0").exists());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn reading_looking_up_and_removing_allow_the_backups_and_the_journal_only() {
        let (dir, _scope, app) = picked_folder();
        for permission in ["fs:allow-read-file", "fs:allow-exists", "fs:allow-remove"] {
            let scope = capability_scope(&app, permission);
            assert!(
                scope.is_allowed(dir.join(".qti-editor-journal.json")),
                "{permission}"
            );
            assert!(
                scope.is_allowed(dir.join(".qti-editor-old-0")),
                "{permission}"
            );
            assert!(
                !scope.is_allowed(dir.join(".git").join("config")),
                "{permission}"
            );
            assert!(
                !scope.is_allowed(dir.join(".git").join("hooks").join(".qti-editor-old-0")),
                "{permission}"
            );
            assert!(!scope.is_allowed(dir.join(".hidden")), "{permission}");
            assert!(
                !scope.is_allowed(dir.join(".ssh").join("authorized_keys")),
                "{permission}"
            );
        }
        // writing and listing get no such entry: writes are checked by `allowed_for_write`
        let caps: serde_json::Value =
            serde_json::from_str(include_str!("../capabilities/default.json")).unwrap();
        let plain = |name: &str| {
            caps["permissions"]
                .as_array()
                .unwrap()
                .iter()
                .any(|p| p == name)
        };
        assert!(plain("fs:allow-write-file") && plain("fs:allow-read-dir"));
        let _ = std::fs::remove_dir_all(&dir);
    }

    // ---- Security review of the desktop side ----

    fn caps() -> serde_json::Value {
        serde_json::from_str(include_str!("../capabilities/default.json")).unwrap()
    }

    fn conf() -> serde_json::Value {
        serde_json::from_str(include_str!("../tauri.conf.json")).unwrap()
    }

    #[test]
    fn the_capability_is_for_the_app_windows_only_and_opens_nothing_that_runs_programs() {
        let caps = caps();
        // no `remote`: a page from another origin never gets the commands
        assert!(caps.get("remote").is_none());
        let windows: Vec<&str> = caps["windows"]
            .as_array()
            .unwrap()
            .iter()
            .map(|w| w.as_str().unwrap())
            .collect();
        assert_eq!(windows, ["main", "window-*"]);
        let names: Vec<String> = caps["permissions"]
            .as_array()
            .unwrap()
            .iter()
            .map(|p| {
                p.as_str()
                    .unwrap_or_else(|| p["identifier"].as_str().unwrap())
                    .to_string()
            })
            .collect();
        for name in &names {
            let known = name.starts_with("core:")
                || name.starts_with("dialog:")
                || name.starts_with("fs:")
                || name.starts_with("allow-");
            assert!(known, "{name}: a plugin that is new to the review");
            for risky in [
                "shell",
                "opener",
                "http",
                "process",
                "updater",
                "global-shortcut",
                "clipboard-manager",
            ] {
                assert!(!name.contains(risky), "{name}");
            }
        }
        // the fs plugin gets no scope that reaches the user's folders or the whole disk
        assert!(
            !names.iter().any(|n| n == "fs:scope-appdata-recursive"
                || n == "fs:default"
                || n.contains("home"))
        );
    }

    /// The scope the webview has up front: the paths of every scoped fs permission, `$APPDATA` read as `appdata`.
    fn fs_scope_from_capability(appdata: &std::path::Path) -> tauri::scope::fs::Scope {
        let allow: Vec<std::path::PathBuf> = caps()["permissions"]
            .as_array()
            .unwrap()
            .iter()
            .filter(|p| {
                p["identifier"]
                    .as_str()
                    .is_some_and(|i| i.starts_with("fs:"))
            })
            .flat_map(|p| p["allow"].as_array().cloned().unwrap_or_default())
            .map(|e| {
                let text = e["path"].as_str().unwrap();
                match text.strip_prefix("$APPDATA") {
                    Some(rest) => std::path::PathBuf::from(format!("{}{rest}", appdata.display())),
                    None => std::path::PathBuf::from(text),
                }
            })
            .collect();
        let app = tauri::test::mock_app();
        tauri::scope::fs::Scope::new(
            &app,
            &tauri::utils::config::FsScope::Scope {
                allow,
                deny: Vec::new(),
                require_literal_leading_dot: Some(true),
            },
        )
        .unwrap()
    }

    #[test]
    fn the_app_data_scope_is_the_four_names_the_app_uses_and_not_the_list_of_granted_folders() {
        let dir = std::env::temp_dir().join(format!("qti3-appdata-{}", std::process::id()));
        std::fs::create_dir_all(dir.join("recovery").join("a")).unwrap();
        std::fs::write(dir.join("granted-paths.json"), "[]").unwrap();
        let scope = fs_scope_from_capability(&dir);
        for ok in [
            "recent.json",
            "recovery/a/meta.json",
            "recovery-drafts/x.json",
            "recovery-live/o",
        ] {
            assert!(scope.is_allowed(dir.join(ok)), "{ok}");
        }
        for bad in [
            "granted-paths.json",
            "Granted-Paths.json",
            "granted-paths.json.tmp",
            "granted-paths.json.",
            "other.json",
            "granted-paths.json::$DATA",
            "recent.json:stream",
        ] {
            assert!(!scope.is_allowed(dir.join(bad)), "{bad}");
        }
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn the_csp_names_every_directive_that_matters_and_allows_no_scripts_but_the_apps_own() {
        let conf = conf();
        let csp = conf["app"]["security"]["csp"].as_str().unwrap();
        let directive = |name: &str| -> Option<Vec<&str>> {
            csp.split(';')
                .map(str::trim)
                .find_map(|d| {
                    d.strip_prefix(name)
                        .filter(|r| r.is_empty() || r.starts_with(' '))
                })
                .map(|r| r.split_whitespace().collect())
        };
        assert_eq!(directive("default-src"), Some(vec!["'self'"]));
        // scripts fall back to default-src: no inline, no eval, no other origin
        assert!(directive("script-src").is_none_or(|v| v == ["'self'"]));
        // the directives that do not fall back to default-src
        assert_eq!(directive("base-uri"), Some(vec!["'self'"]));
        // no `object` at all: as a blob: address it would get the origin of the app; the preview
        // shows a picture as object as an img (ADR 0071)
        assert_eq!(directive("object-src"), Some(vec!["'none'"]));
        assert_eq!(directive("frame-ancestors"), Some(vec!["'none'"]));
        assert_eq!(directive("form-action"), Some(vec!["'self'"]));
        // the asset protocol is not switched on and nothing uses it
        assert!(!csp.contains("asset:"));
        assert!(conf["app"]["security"].get("assetProtocol").is_none());
        assert!(!csp.contains("unsafe-eval") && !csp.contains('*'));
        // the page connects to the command channel only, and reads the blob: addresses it made
        // itself (Try the test fetches its items from them, H1); nothing on the network
        assert_eq!(
            directive("connect-src"),
            Some(vec!["ipc:", "http://ipc.localhost", "blob:"])
        );
    }

    // Tauri then runs `Object.freeze(Object.prototype)` before any page script, so a script that got into the page
    // cannot change what every object inherits (and so cannot reroute the command calls). The web e2e
    // `frozen-prototype.spec.ts` runs the same line and walks through the editor and the Citolab preview.
    #[test]
    fn the_prototype_is_frozen_before_the_page_runs() {
        assert_eq!(
            conf()["app"]["security"]["freezePrototype"],
            serde_json::Value::Bool(true)
        );
    }
}
