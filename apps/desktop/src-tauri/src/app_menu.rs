//! How "quit" from outside the page reaches the app's own Exit.
//!
//! Tauri's default macOS menu ends the process with the system's Quit: no window is asked about
//! unsaved work. The frontend replaces it (`appMenu.ts`, the app's own menus) by one with its own
//! Quit item. No item has a handler in the page: the menu is one for all windows, so the events are
//! handled here and go to the window in front.

use tauri::{AppHandle, Emitter, Manager, Runtime, WebviewWindow};

/// The id of our Quit item (`QUIT_ITEM_ID` in `appMenu.ts`).
pub const QUIT_ID: &str = "quit";
/// An item of the app's own menus is this prefix and the command id (`COMMAND_PREFIX`).
pub const COMMAND_PREFIX: &str = "cmd:";
/// What a window hears when a command was chosen in the menu; the payload is the command id.
pub const MENU_COMMAND: &str = "qti3-menu-command";
/// What a window hears when it has to run Exit (the frontend calls `requestExit`).
pub const EXIT_REQUEST: &str = "qti3-exit-request";

/// The window in front, else the first one, else any.
fn front_window<R: Runtime>(app: &AppHandle<R>) -> Option<WebviewWindow<R>> {
    let windows = app.webview_windows();
    windows
        .values()
        .find(|w| w.is_focused().unwrap_or(false))
        .or_else(|| windows.get("main"))
        .or_else(|| windows.values().next())
        .cloned()
}

/// An item of the menu was chosen.
pub fn on_menu<R: Runtime>(app: &AppHandle<R>, id: &str) {
    if id == QUIT_ID {
        ask_to_exit(app);
    } else if let (Some(command), Some(window)) =
        (id.strip_prefix(COMMAND_PREFIX), front_window(app))
    {
        let _ = app.emit_to(window.label(), MENU_COMMAND, command);
    }
}

/// Lets the window in front run Exit: it asks every window.
pub fn ask_to_exit<R: Runtime>(app: &AppHandle<R>) {
    if let Some(window) = front_window(app) {
        // A window that cannot be reached leaves the app running: nothing is lost by that.
        let _ = app.emit_to(window.label(), EXIT_REQUEST, ());
    }
}

/// Whether an exit the system asks for has to wait for the windows. An exit with a code comes from
/// the app itself (`exit_app`, after every window agreed). One without a code and without a window
/// left is the last window having closed, after its own question: holding that one would leave a
/// process with nothing on screen.
pub fn holds_exit(code: Option<i32>, windows: usize) -> bool {
    code.is_none() && windows > 0
}

#[cfg(test)]
mod tests {
    use super::{EXIT_REQUEST, MENU_COMMAND, ask_to_exit, holds_exit, on_menu};
    use std::sync::{Arc, Mutex};
    use tauri::{Listener, WebviewWindowBuilder, test::mock_app};

    #[test]
    fn a_quit_is_heard_by_one_window() {
        let app = mock_app();
        let heard = Arc::new(Mutex::new(Vec::new()));
        for label in ["window-2", "main"] {
            let window = WebviewWindowBuilder::new(&app, label, Default::default())
                .build()
                .unwrap();
            let heard = heard.clone();
            window.listen(EXIT_REQUEST, move |_| heard.lock().unwrap().push(label));
        }
        ask_to_exit(app.handle());
        // neither has the focus here: the main window
        assert_eq!(*heard.lock().unwrap(), ["main"]);
    }

    #[test]
    fn a_menu_command_reaches_the_front_window_without_its_prefix() {
        let app = mock_app();
        let heard = Arc::new(Mutex::new(Vec::new()));
        for label in ["window-2", "main"] {
            let window = WebviewWindowBuilder::new(&app, label, Default::default())
                .build()
                .unwrap();
            let heard = heard.clone();
            window.listen(MENU_COMMAND, move |event| {
                heard
                    .lock()
                    .unwrap()
                    .push((label, event.payload().to_string()));
            });
        }
        on_menu(app.handle(), "cmd:insert.table");
        // an item of the system's own is not for a window
        on_menu(app.handle(), "7");
        assert_eq!(
            *heard.lock().unwrap(),
            [("main", "\"insert.table\"".to_string())]
        );
    }

    #[test]
    fn only_an_exit_from_outside_with_a_window_left_is_held() {
        assert!(holds_exit(None, 1));
        assert!(holds_exit(None, 3));
        // the last window closed
        assert!(!holds_exit(None, 0));
        // the app's own exit, after every window agreed
        assert!(!holds_exit(Some(0), 2));
    }
}
