//! The Tauri updater: off unless the app is built with the Cargo feature `updater` and the config in
//! `tauri.updater.conf.json` (public key and endpoint; see docs/release.md and ADR 0004). The commands
//! exist in every build, so the webview asks the same way; without the feature there is no update.

use serde::Serialize;

/// A newer version the endpoint offers (`UpdateInfo` in @qti3-editor/platform).
#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct UpdateInfo {
    pub version: String,
    pub notes: String,
}

/// What the webview checks to show *Help › Check for updates…*: set before the page's own scripts,
/// in the main frame only, and only in a build with the feature (`platform.updates`).
#[cfg_attr(not(feature = "updater"), allow(dead_code))]
pub const FLAG_SCRIPT: &str = "window.__QTI3_UPDATER__ = true;";

#[cfg(feature = "updater")]
pub fn plugin<R: tauri::Runtime>() -> tauri::plugin::TauriPlugin<R, tauri_plugin_updater::Config> {
    tauri_plugin_updater::Builder::new().build()
}

/// Tells the webview that this build has the updater (see [`FLAG_SCRIPT`]).
#[cfg(feature = "updater")]
pub fn flag<R: tauri::Runtime>() -> tauri::plugin::TauriPlugin<R> {
    tauri::plugin::Builder::new("qti3-updater-flag")
        .js_init_script(FLAG_SCRIPT)
        .setup(|app, _| {
            use tauri::Manager;
            app.manage(Downloaded::default());
            Ok(())
        })
        .build()
}

/// Asks the endpoint for a newer version; `None` when there is none.
#[cfg(feature = "updater")]
#[tauri::command]
pub async fn update_check(app: tauri::AppHandle) -> Result<Option<UpdateInfo>, String> {
    use tauri_plugin_updater::UpdaterExt;
    let update = app
        .updater()
        .map_err(|e| e.to_string())?
        .check()
        .await
        .map_err(|e| e.to_string())?;
    Ok(update.map(|u| UpdateInfo {
        version: u.version,
        notes: u.body.unwrap_or_default(),
    }))
}

/// The update that `update_download` fetched, until `update_install` takes it.
#[cfg(feature = "updater")]
#[derive(Default)]
pub struct Downloaded(std::sync::Mutex<Option<(tauri_plugin_updater::Update, Vec<u8>)>>);

/// Downloads the update and checks its signature against the public key. Apart from the install, which
/// ends the app: the windows ask about unsaved work in between, when nothing can go wrong any more
/// with the connection.
#[cfg(feature = "updater")]
#[tauri::command]
pub async fn update_download(
    app: tauri::AppHandle,
    downloaded: tauri::State<'_, Downloaded>,
) -> Result<(), String> {
    use tauri_plugin_updater::UpdaterExt;
    let update = app
        .updater()
        .map_err(|e| e.to_string())?
        .check()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "no update".to_string())?;
    let bytes = update
        .download(|_, _| {}, || {})
        .await
        .map_err(|e| e.to_string())?;
    *downloaded.0.lock().map_err(|e| e.to_string())? = Some((update, bytes));
    Ok(())
}

/// Installs the downloaded update and restarts. On Windows the installer ends the app and starts it.
#[cfg(feature = "updater")]
#[tauri::command]
pub async fn update_install(
    app: tauri::AppHandle,
    downloaded: tauri::State<'_, Downloaded>,
) -> Result<(), String> {
    let (update, bytes) = downloaded
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .take()
        .ok_or_else(|| "nothing downloaded".to_string())?;
    update.install(bytes).map_err(|e| e.to_string())?;
    app.restart()
}

#[cfg(not(feature = "updater"))]
#[tauri::command]
pub fn update_check() -> Option<UpdateInfo> {
    None
}

#[cfg(not(feature = "updater"))]
#[tauri::command]
pub fn update_download() -> Result<(), String> {
    Err("this build has no updater".to_string())
}

#[cfg(not(feature = "updater"))]
#[tauri::command]
pub fn update_install() -> Result<(), String> {
    Err("this build has no updater".to_string())
}

#[cfg(test)]
mod tests {
    #[test]
    fn the_update_shape_is_what_the_webview_reads() {
        let info = super::UpdateInfo {
            version: "0.2.0".into(),
            notes: String::new(),
        };
        assert_eq!(
            serde_json::to_value(&info).unwrap(),
            serde_json::json!({ "version": "0.2.0", "notes": "" })
        );
    }

    #[cfg(not(feature = "updater"))]
    #[test]
    fn without_the_feature_there_is_no_update() {
        assert_eq!(super::update_check(), None);
        assert!(super::update_download().is_err());
        assert!(super::update_install().is_err());
    }

    // The placeholder config must not turn the updater on by itself: the main config has no
    // updater section and makes no updater artifacts.
    #[test]
    fn the_main_config_leaves_the_updater_off() {
        let main: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).expect("valid JSON");
        assert!(main["plugins"].get("updater").is_none());
        assert_ne!(
            main["bundle"]["createUpdaterArtifacts"],
            serde_json::Value::Bool(true)
        );
        let overlay: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.updater.conf.json")).expect("valid JSON");
        assert_eq!(
            overlay["bundle"]["createUpdaterArtifacts"],
            serde_json::Value::Bool(true)
        );
        assert!(overlay["plugins"]["updater"]["pubkey"].is_string());
        assert!(
            overlay["plugins"]["updater"]["endpoints"][0]
                .as_str()
                .unwrap()
                .starts_with("https://")
        );
    }
}
