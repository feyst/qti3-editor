fn main() {
    // Registering the command makes it a permission (`allow-release-granted-path`) that the
    // capability has to grant explicitly.
    tauri_build::try_build(
        tauri_build::Attributes::new().app_manifest(
            tauri_build::AppManifest::new().commands(&["release_granted_path"]),
        ),
    )
    .expect("failed to run tauri-build");
}
