//! The frame in which the module of a custom question (PCI) runs on desktop (ADR 0071, step 2).
//!
//! On the web the player writes the frame as `srcdoc`. In the app such a frame takes over the CSP of
//! the window (`default-src 'self'`), which blocks the inline scripts of the player, and that CSP
//! cannot be widened: the window has IPC. So the frame loads from a scheme of its own,
//! `qti-pci://localhost/` (`http://qti-pci.localhost/` on Windows), with its own CSP as a header.
//! No capability names this scheme, so a page from it has no IPC; the frame is also sandboxed
//! (`allow-scripts` only), so its origin is opaque.
//!
//! The scheme serves one fixed page. It waits for the document of the player from the window that
//! holds it (a message), writes it, and says so; `pciSandbox.ts` then lets the player go on.

use tauri::http::{Request, Response, StatusCode, header};

/// The scheme of the frame. Also in `tauri.conf.json` (`frame-src`) and in `pciSandbox.ts`.
pub const SCHEME: &str = "qti-pci";

/// The CSP of the frame: the same as `PCI_FRAME_CSP` in `packages/preview-citolab` (a test there
/// reads this file). Nothing is fetched: not from the internet, not from the app.
pub const CSP: &str = "default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline' data:; img-src data:; font-src data:; media-src data:; connect-src 'none'; form-action 'none'";

/// The page of the frame. Only a message from the window that holds the frame, once, is written.
pub const PAGE: &str = r#"<!doctype html>
<meta charset="utf-8">
<title>Custom question</title>
<script>
(function () {
  var done = false;
  addEventListener('message', function (event) {
    var data = event.data;
    if (done || event.source !== parent || !data || data.source !== 'qti-pci-host' || typeof data.html !== 'string') return;
    done = true;
    document.open();
    document.write(data.html);
    document.close();
    parent.postMessage({ source: 'qti-pci-frame', written: true }, '*');
  });
  parent.postMessage({ source: 'qti-pci-frame', ready: true }, '*');
})();
</script>
"#;

/// Answers a request for the scheme: the page for `/`, nothing else.
pub fn respond(request: &Request<Vec<u8>>) -> Response<Vec<u8>> {
    let builder = Response::builder()
        .header(header::CONTENT_SECURITY_POLICY, CSP)
        .header(header::X_CONTENT_TYPE_OPTIONS, "nosniff")
        .header(header::CACHE_CONTROL, "no-store");
    let path = request.uri().path();
    let response = if request.method() == "GET" && (path == "/" || path.is_empty()) {
        builder
            .status(StatusCode::OK)
            .header(header::CONTENT_TYPE, "text/html; charset=utf-8")
            .body(PAGE.as_bytes().to_vec())
    } else {
        builder.status(StatusCode::NOT_FOUND).body(Vec::new())
    };
    response.unwrap_or_else(|_| Response::new(Vec::new()))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn get(uri: &str) -> Response<Vec<u8>> {
        respond(&Request::builder().uri(uri).body(Vec::new()).unwrap())
    }

    #[test]
    fn the_page_comes_with_its_own_csp() {
        for uri in ["qti-pci://localhost/", "http://qti-pci.localhost/"] {
            let response = get(uri);
            assert_eq!(response.status(), StatusCode::OK, "{uri}");
            assert_eq!(response.headers()[header::CONTENT_SECURITY_POLICY], CSP);
            assert!(String::from_utf8_lossy(response.body()).contains("qti-pci-host"));
        }
    }

    #[test]
    fn nothing_else_is_served() {
        for uri in [
            "qti-pci://localhost/index.html",
            "qti-pci://localhost/../imsmanifest.xml",
            "http://qti-pci.localhost/items/q1.xml",
        ] {
            let response = get(uri);
            assert_eq!(response.status(), StatusCode::NOT_FOUND, "{uri}");
            assert!(response.body().is_empty());
            assert_eq!(response.headers()[header::CONTENT_SECURITY_POLICY], CSP);
        }
    }

    #[test]
    fn the_csp_fetches_nothing() {
        assert!(CSP.starts_with("default-src 'none'"));
        assert!(CSP.contains("connect-src 'none'"));
        assert!(!CSP.contains("'self'"));
    }

    #[test]
    fn no_capability_reaches_the_frame() {
        // A capability without `remote` holds for the app's own pages only (Origin::Local).
        let capability: serde_json::Value =
            serde_json::from_str(include_str!("../capabilities/default.json")).expect("valid JSON");
        assert!(
            capability.get("remote").is_none(),
            "the frame must not get IPC"
        );
        assert!(!capability.to_string().contains(SCHEME));
    }
}
