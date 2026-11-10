// ChordCraft desktop shell.
// The app itself is the web build in ../dist; this file only registers the
// plugins the platform/tauri.ts adapter uses (native file dialogs + file access).

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("error while running ChordCraft");
}
