#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            correo::abrir_correo_con_imagen,
            numeros_reparto::leer_numeros_reparto,
            numeros_reparto::guardar_numeros_reparto
        ])
        .run(tauri::generate_context!())
        .expect("No se pudo iniciar el Gestor de beneficiarios");
}
mod correo;
mod numeros_reparto;
