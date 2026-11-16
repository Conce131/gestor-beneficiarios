use std::io::Write;
use std::path::Path;

#[tauri::command]
pub async fn abrir_correo_con_imagen(
    app: tauri::AppHandle,
    contenido: String,
) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        if !contenido.starts_with("To: ")
            || !contenido.contains("\r\nContent-Type: multipart/related;")
            || !contenido.contains("\r\nContent-Type: image/png;")
        {
            return Err("El borrador del correo no contiene la imagen del resumen.".into());
        }
        let instante = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_err(|e| e.to_string())?
            .as_nanos();
        let carpeta = std::env::temp_dir().join(format!(
            "gestor-correo-{}-{instante}",
            std::process::id()
        ));
        std::fs::create_dir(&carpeta).map_err(|e| e.to_string())?;
        let archivo = carpeta.join("Resumen-mensual.eml");
        // El archivo permanece disponible para que la aplicación elegida lo abra.
        let mut salida = std::fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&archivo)
            .map_err(|e| e.to_string())?;
        salida.write_all(contenido.as_bytes()).map_err(|e| e.to_string())?;
        drop(salida);
        elegir_aplicacion(&app, &archivo)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(target_os = "windows")]
fn elegir_aplicacion(_app: &tauri::AppHandle, archivo: &Path) -> Result<bool, String> {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_APARTMENTTHREADED};
    use windows_sys::Win32::UI::Shell::{SHOpenWithDialog, OAIF_EXEC, OPENASINFO};

    let ruta: Vec<u16> = archivo.as_os_str().encode_wide().chain(Some(0)).collect();
    // El selector se ejecuta en un hilo STA para las aplicaciones de correo de Windows.
    unsafe {
        let inicializado = CoInitializeEx(std::ptr::null(), COINIT_APARTMENTTHREADED as u32);
        if inicializado < 0 {
            return Err(format!("No se pudo abrir el selector de aplicaciones ({inicializado:#x})."));
        }
        let info = OPENASINFO {
            pcszFile: ruta.as_ptr(),
            pcszClass: std::ptr::null(),
            oaifInFlags: OAIF_EXEC,
        };
        let resultado = SHOpenWithDialog(std::ptr::null_mut(), &info);
        CoUninitialize();
        if resultado == 0x800704c7u32 as i32 {
            return Ok(false); // El usuario ha cancelado el selector.
        }
        if resultado < 0 {
            return Err(format!("No se pudo abrir el selector de aplicaciones ({resultado:#x})."));
        }
    }
    Ok(true)
}

#[cfg(target_os = "linux")]
fn elegir_aplicacion(app: &tauri::AppHandle, archivo: &Path) -> Result<bool, String> {
    use gtk::gio;
    use gtk::prelude::*;

    let archivo = archivo.to_path_buf();
    let (enviar, recibir) = std::sync::mpsc::channel();
    app.run_on_main_thread(move || {
        let fichero = gio::File::for_path(archivo);
        let selector = gtk::AppChooserDialog::new(
            None::<&gtk::Window>,
            gtk::DialogFlags::MODAL,
            &fichero,
        );
        selector.set_heading("Elige una aplicación para abrir el correo con la imagen del resumen");
        selector.connect_response(move |dialogo, respuesta| {
            let resultado = if respuesta == gtk::ResponseType::Ok {
                match dialogo.app_info() {
                    Some(aplicacion) => aplicacion
                        .launch(&[fichero.clone()], None::<&gio::AppLaunchContext>)
                        .map(|_| true)
                        .map_err(|e| e.to_string()),
                    None => Err("Selecciona una aplicación de correo.".into()),
                }
            } else {
                Ok(false)
            };
            let _ = enviar.send(resultado);
            dialogo.close();
        });
        selector.show_all();
    })
    .map_err(|e| e.to_string())?;
    recibir.recv().map_err(|e| e.to_string())?
}

#[cfg(not(any(target_os = "windows", target_os = "linux")))]
fn elegir_aplicacion(_app: &tauri::AppHandle, _archivo: &Path) -> Result<bool, String> {
    Err("El selector de aplicaciones está disponible en Windows y Linux.".into())
}
