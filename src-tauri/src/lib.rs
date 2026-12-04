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
            numeros_reparto::guardar_numeros_reparto,
            adjuntos_derivacion::listar_adjuntos_derivacion,
            adjuntos_derivacion::resumir_adjuntos_derivacion,
            adjuntos_derivacion::anadir_adjunto_derivacion,
            adjuntos_derivacion::abrir_adjunto_derivacion,
            adjuntos_derivacion::quitar_adjunto_derivacion,
            adjuntos_derivacion::borrar_adjuntos_derivacion,
            adjuntos_derivacion::depurar_adjuntos_derivacion
        ])
        .run(tauri::generate_context!())
        .expect("No se pudo iniciar el Gestor de beneficiarios");
}
mod adjuntos_derivacion;
mod correo;
mod numeros_reparto;
