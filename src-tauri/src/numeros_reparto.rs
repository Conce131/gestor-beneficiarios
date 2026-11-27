use std::{
    fs::{self, File, OpenOptions},
    io::{self, Write},
    path::{Path, PathBuf},
};
use tauri::{AppHandle, Manager};

fn ruta(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map(|dir| dir.join("numeros-reparto.json"))
        .map_err(|error| error.to_string())
}

fn leer(path: &Path) -> io::Result<Option<String>> {
    match fs::read_to_string(path) {
        Ok(contenido) => Ok(Some(contenido)),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error),
    }
}

#[tauri::command]
pub fn leer_numeros_reparto(app: AppHandle) -> Result<Option<String>, String> {
    leer(&ruta(&app)?).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn guardar_numeros_reparto(
    app: AppHandle,
    anterior: Option<String>,
    contenido: String,
) -> Result<bool, String> {
    let path = ruta(&app)?;
    guardar(&path, anterior, &contenido).map_err(|error| error.to_string())
}

fn guardar(path: &Path, anterior: Option<String>, contenido: &str) -> io::Result<bool> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    let lock = OpenOptions::new()
        .read(true)
        .write(true)
        .create(true)
        .truncate(false)
        .open(path.with_extension("lock"))?;
    lock.lock()?;
    if leer(path)? != anterior {
        return Ok(false);
    }

    // Se conserva el registro anterior hasta que la nueva escritura está lista.
    let temporal = path.with_extension("tmp");
    {
        let mut archivo = File::create(&temporal)?;
        archivo.write_all(contenido.as_bytes())?;
        archivo.sync_all()?;
    }
    fs::rename(temporal, path)?;
    Ok(true)
}
