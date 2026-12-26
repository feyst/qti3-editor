fn main() {
    // Registering a command makes it a permission (`allow-release-granted-path`,
    // `allow-write-file-atomic`) that the capability has to grant explicitly.
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "release_granted_path",
            "write_file_atomic",
            "open_external",
            "show_in_folder",
            "allow_with_extension",
            "read_beside",
            "exit_app",
            "update_check",
            "update_download",
            "update_install",
        ]),
    ))
    .expect("failed to run tauri-build");
}
