//! Opens a web address in the system browser (Help > QTI 3 specification). The webview itself
//! does not open links outside the app, and the shell plugin would give the page far more than this.
//!
//! Only addresses on the 1EdTech site over `https` are opened, so a page script cannot use the
//! command to start anything else. The address goes to the system opener as one argument, never
//! through a shell.

use std::process::{Command, Stdio};

const ALLOWED_PREFIX: &str = "https://www.imsglobal.org/";

/// Whether `url` may be opened: the 1EdTech site over https, one line, no spaces or control characters.
fn allowed(url: &str) -> bool {
    url.starts_with(ALLOWED_PREFIX) && url.chars().all(|c| !c.is_whitespace() && !c.is_control())
}

#[tauri::command]
pub fn open_external(url: String) -> Result<(), String> {
    if !allowed(&url) {
        return Err("This address may not be opened".into());
    }
    #[cfg(target_os = "windows")]
    let mut command = {
        let mut c = Command::new("rundll32");
        c.arg("url.dll,FileProtocolHandler").arg(&url);
        c
    };
    #[cfg(target_os = "macos")]
    let mut command = {
        let mut c = Command::new("open");
        c.arg(&url);
        c
    };
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    let mut command = {
        let mut c = Command::new("xdg-open");
        c.arg(&url);
        c
    };
    command
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Could not open the address: {e}"))
}

#[cfg(test)]
mod tests {
    use super::allowed;

    #[test]
    fn allows_the_spec_pages_only() {
        assert!(allowed("https://www.imsglobal.org/spec/qti/v3p0/info"));
        assert!(!allowed("http://www.imsglobal.org/spec/qti/v3p0/info"));
        assert!(!allowed("https://www.imsglobal.org.evil.example/"));
        assert!(!allowed("https://evil.example/https://www.imsglobal.org/"));
        assert!(!allowed("file:///etc/passwd"));
        // reviewed (security review, desktop): the address after the prefix cannot change the host
        assert!(!allowed("https://www.imsglobal.org@evil.example/"));
        assert!(!allowed("https://www.imsglobal.org:444/"));
        assert!(!allowed("https://www.imsglobal.org./"));
        assert!(!allowed("-https://www.imsglobal.org/"));
        assert!(!allowed("https://www.imsglobal.org/a\u{a0}b"));
        assert!(!allowed("https://www.imsglobal.org/a b"));
        assert!(!allowed("https://www.imsglobal.org/a\nb"));
    }
}
