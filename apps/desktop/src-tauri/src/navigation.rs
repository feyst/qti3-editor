//! Keeps every webview of the app on the app's own pages. A link in an imported question, or a script that got into
//! the page, could otherwise take the window to a web page that looks like the editor, or open a new window on one
//! (`core:webview:allow-create-webview-window` is granted so the editor can open a second window). Pages of other
//! origins get no access to the commands, but the author would not see the difference. Spec pages open in the
//! system browser through `open_external`.

use tauri::{Runtime, Url, plugin::TauriPlugin};

/// The pages of the app itself: `tauri://localhost` (macOS, Linux), `http(s)://tauri.localhost` (Windows), blank
/// documents and `blob:` pages made by the app, and the dev server in a debug build. Also the frame page of a custom
/// question (PCI, ADR 0071): `qti-pci://localhost/`, on Windows `http://qti-pci.localhost/`. WKWebView and WebKitGTK
/// ask this for the navigation of a frame too, not only of the window; that page has no IPC.
pub(crate) fn allowed(url: &Url, dev: bool) -> bool {
    match url.scheme() {
        "tauri" | "about" | "blob" => true,
        "qti-pci" => url.host_str() == Some("localhost"),
        "http" | "https" => {
            url.host_str() == Some("tauri.localhost")
                || url.host_str() == Some("qti-pci.localhost")
                || (dev && url.host_str() == Some("localhost"))
        }
        _ => false,
    }
}

pub fn guard<R: Runtime>() -> TauriPlugin<R> {
    tauri::plugin::Builder::<R>::new("navigation-guard")
        .on_navigation(|_webview, url| allowed(url, cfg!(debug_assertions)))
        .build()
}

#[cfg(test)]
mod tests {
    use super::allowed;
    use tauri::Url;

    fn url(text: &str) -> Url {
        Url::parse(text).unwrap()
    }

    #[test]
    fn the_app_pages_are_allowed() {
        for ok in [
            "tauri://localhost/index.html",
            "http://tauri.localhost/",
            "https://tauri.localhost/index.html",
            "about:blank",
            "blob:tauri://localhost/5b1f",
            "qti-pci://localhost/",
            "http://qti-pci.localhost/",
        ] {
            assert!(allowed(&url(ok), false), "{ok}");
        }
    }

    #[test]
    fn other_pages_are_not() {
        for bad in [
            "https://evil.example/",
            "https://www.imsglobal.org/spec/qti/v3p0/info",
            "http://tauri.localhost.evil.example/",
            "https://evil.example/tauri.localhost",
            "https://user@evil.example/",
            "http://localhost:5173/",
            "file:///etc/passwd",
            "ftp://tauri.localhost/",
            "data:text/html,<script>1</script>",
            "javascript:alert(1)",
            "qti-pci://evil.example/",
            "http://qti-pci.localhost.evil.example/",
        ] {
            assert!(!allowed(&url(bad), false), "{bad}");
        }
        // only a debug build may talk to the dev server
        assert!(allowed(&url("http://localhost:5173/"), true));
        assert!(!allowed(&url("http://localhost.evil.example/"), true));
    }
}
