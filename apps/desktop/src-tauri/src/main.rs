// Prevents an extra console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod atomic_write;
mod granted_paths;
mod open_external;
mod save_extension;
mod show_in_folder;

fn main() {
    tauri::Builder::default()
        // The dialog plugin adds each path the user picks to the fs scope. `granted_paths`
        // keeps the ones the app still needs across restarts (ADR 0004).
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Temporary files of an atomic write that a crash cut off, in the app-data folder.
            atomic_write::sweep_app_data(app.handle());
            granted_paths::init(app.handle())
        })
        .invoke_handler(tauri::generate_handler![
            granted_paths::release_granted_path,
            atomic_write::write_file_atomic,
            open_external::open_external,
            show_in_folder::show_in_folder,
            save_extension::allow_with_extension
        ])
        .run(tauri::generate_context!())
        .expect("error while running QTI 3 Editor");
}

#[cfg(test)]
mod tests {
    #[test]
    fn tauri_config_is_valid_json() {
        let config: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).expect("valid JSON");
        assert_eq!(config["productName"], "QTI 3 Editor");
    }
}
