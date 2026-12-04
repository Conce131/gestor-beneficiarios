use serde::{Deserialize, Serialize};
use std::{
    collections::{HashMap, HashSet},
    fs::{self, File},
    io::{self, Read, Write},
    path::{Path, PathBuf},
};
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

const MAX_BYTES: u64 = 20 * 1024 * 1024;
const EXTENSIONES: [&str; 5] = ["pdf", "jpg", "jpeg", "png", "webp"];

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Adjunto {
    id: String,
    nombre: String,
    extension: String,
    fecha_derivacion: String,
    bytes: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConteoAdjuntos {
    total: usize,
    por_fecha: HashMap<String, usize>,
}

fn raiz(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map(|dir| dir.join("adjuntos-derivacion"))
        .map_err(|error| error.to_string())
}

fn id_valido(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 80
        && id
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || c == b'-' || c == b'_')
}

fn carpeta_familia(raiz: &Path, id: &str) -> Result<PathBuf, String> {
    if !id_valido(id) {
        return Err("No se ha podido identificar la ficha de familia.".into());
    }
    Ok(raiz.join(format!("familia-{id}")))
}

fn carpeta_adjunto(familia: &Path, id: &str) -> Result<PathBuf, String> {
    if !id_valido(id) {
        return Err("No se ha podido identificar el archivo adjunto.".into());
    }
    Ok(familia.join(format!("archivo-{id}")))
}

fn entradas(carpeta: &Path) -> io::Result<impl Iterator<Item = io::Result<fs::DirEntry>>> {
    match fs::read_dir(carpeta) {
        Ok(items) => Ok(Some(items).into_iter().flatten()),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(None.into_iter().flatten()),
        Err(error) => Err(error),
    }
}

fn retirar_carpeta(carpeta: &Path) -> io::Result<()> {
    match fs::remove_dir_all(carpeta) {
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(()),
        result => result,
    }
}

fn extension_contenido(extension: &str, datos: &[u8]) -> Option<&'static str> {
    match extension {
        "pdf" if datos.starts_with(b"%PDF-") => Some("pdf"),
        "jpg" | "jpeg" if datos.starts_with(&[0xff, 0xd8, 0xff]) => Some("jpg"),
        "png" if datos.starts_with(b"\x89PNG\r\n\x1a\n") => Some("png"),
        "webp" if datos.starts_with(b"RIFF") && datos.get(8..12) == Some(b"WEBP") => Some("webp"),
        _ => None,
    }
}

fn guardar(
    familia: &Path,
    id: String,
    fecha_derivacion: String,
    origen: &Path,
) -> Result<Adjunto, String> {
    let destino = carpeta_adjunto(familia, &id)?;
    let extension = origen
        .extension()
        .and_then(|ext| ext.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();
    let abrir_error = |error: io::Error| format!("No se pudo leer el archivo seleccionado. {error}");
    let metadata = fs::metadata(origen).map_err(abrir_error)?;
    if !metadata.is_file() || !EXTENSIONES.contains(&extension.as_str()) {
        return Err("Selecciona un PDF o una imagen JPG, PNG o WebP.".into());
    }
    if metadata.len() > MAX_BYTES {
        return Err("El archivo supera el límite de 20 MB.".into());
    }
    let mut datos = Vec::new();
    File::open(origen)
        .map_err(abrir_error)?
        .take(MAX_BYTES + 1)
        .read_to_end(&mut datos)
        .map_err(abrir_error)?;
    if datos.len() as u64 > MAX_BYTES {
        return Err("El archivo supera el límite de 20 MB.".into());
    }
    let extension = extension_contenido(&extension, &datos)
        .ok_or("El contenido no coincide con el tipo de archivo indicado.")?;
    let adjunto = Adjunto {
        id,
        nombre: origen
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned(),
        extension: extension.into(),
        fecha_derivacion,
        bytes: datos.len() as u64,
    };

    // Preparar la copia y su ficha juntas. La lista solo lee carpetas confirmadas.
    let temporal = familia.join(format!("pendiente-{}", adjunto.id));
    fs::create_dir_all(familia).map_err(|e| e.to_string())?;
    fs::create_dir(&temporal).map_err(|e| e.to_string())?;
    let resultado = (|| -> Result<(), Box<dyn std::error::Error>> {
        let mut copia = File::create(temporal.join(format!("derivacion.{extension}")))?;
        copia.write_all(&datos)?;
        copia.sync_all()?;
        let mut informacion = File::create(temporal.join("archivo.json"))?;
        serde_json::to_writer(&mut informacion, &adjunto)?;
        informacion.sync_all()?;
        drop((copia, informacion));
        fs::rename(&temporal, destino)?;
        Ok(())
    })();
    if let Err(error) = resultado {
        let _ = retirar_carpeta(&temporal);
        return Err(format!("No se pudo guardar la copia del archivo. {error}"));
    }
    Ok(adjunto)
}

fn informacion(carpeta: &Path) -> Result<Adjunto, String> {
    let archivo = File::open(carpeta.join("archivo.json")).map_err(|error| error.to_string())?;
    serde_json::from_reader(archivo).map_err(|error| error.to_string())
}

fn quitar(familia: &Path, id: &str) -> Result<(), String> {
    let archivo = carpeta_adjunto(familia, id)?;
    let retirado = familia.join(format!("retirado-{id}"));
    match fs::rename(&archivo, &retirado) {
        Ok(()) => {}
        Err(error) if error.kind() == io::ErrorKind::NotFound => {}
        Err(error) => {
            return Err(format!(
                "Cierra el archivo si sigue abierto y vuelve a intentarlo. {error}"
            ));
        }
    }
    // Apartar antes de borrar evita dejar una entrada parcialmente eliminada.
    retirar_carpeta(&retirado).map_err(|error| {
        format!("Se retiró el archivo de la ficha, pero su copia sigue bloqueada en el disco. {error}")
    })
}

fn listar(familia: &Path) -> Result<Vec<Adjunto>, String> {
    let mut adjuntos = Vec::new();
    for entrada in entradas(familia).map_err(|error| error.to_string())? {
        let entrada = entrada.map_err(|error| error.to_string())?;
        if entrada.file_type().map_err(|error| error.to_string())?.is_dir()
            && entrada.file_name().to_string_lossy().starts_with("archivo-")
        {
            adjuntos.push(informacion(&entrada.path())?);
        }
    }
    adjuntos.sort_by(|a, b| {
        b.fecha_derivacion
            .cmp(&a.fecha_derivacion)
            .then_with(|| a.nombre.cmp(&b.nombre))
            .then_with(|| a.id.cmp(&b.id))
    });
    Ok(adjuntos)
}

#[tauri::command]
pub async fn listar_adjuntos_derivacion(
    app: AppHandle,
    familia_id: String,
) -> Result<Vec<Adjunto>, String> {
    listar(&carpeta_familia(&raiz(&app)?, &familia_id)?)
}

fn contar_adjuntos(raiz: &Path, familias: &[String]) -> io::Result<HashMap<String, ConteoAdjuntos>> {
    let solicitadas: HashSet<_> = familias.iter().map(String::as_str).collect();
    let mut conteos = HashMap::new();
    for entrada in entradas(raiz)? {
        let entrada = entrada?;
        let nombre = entrada.file_name();
        let Some(id) = nombre.to_str().and_then(|nombre| nombre.strip_prefix("familia-")) else {
            continue;
        };
        if !solicitadas.contains(id) || !entrada.file_type()?.is_dir() {
            continue;
        }
        // Un expediente con archivos ilegibles no impide mostrar el resto del listado.
        let Ok(archivos) = listar(&entrada.path()) else {
            continue;
        };
        if archivos.is_empty() {
            continue;
        }
        let mut conteo = ConteoAdjuntos {
            total: archivos.len(),
            por_fecha: HashMap::new(),
        };
        for archivo in archivos {
            *conteo.por_fecha.entry(archivo.fecha_derivacion).or_default() += 1;
        }
        conteos.insert(id.into(), conteo);
    }
    Ok(conteos)
}

#[tauri::command]
pub async fn resumir_adjuntos_derivacion(
    app: AppHandle,
    familias: Vec<String>,
) -> Result<HashMap<String, ConteoAdjuntos>, String> {
    contar_adjuntos(&raiz(&app)?, &familias).map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn anadir_adjunto_derivacion(
    app: AppHandle,
    familia_id: String,
    id: String,
    fecha_derivacion: String,
) -> Result<Option<Adjunto>, String> {
    let familia = carpeta_familia(&raiz(&app)?, &familia_id)?;
    tauri::async_runtime::spawn_blocking(move || {
        let seleccionado = app
            .dialog()
            .file()
            .set_title("Adjuntar foto o escaneo de la derivación")
            .add_filter("PDF e imágenes", &EXTENSIONES)
            .blocking_pick_file();
        let Some(seleccionado) = seleccionado else {
            return Ok(None);
        };
        let ruta = seleccionado.into_path().map_err(|error| error.to_string())?;
        guardar(&familia, id, fecha_derivacion, &ruta).map(Some)
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
pub async fn abrir_adjunto_derivacion(
    app: AppHandle,
    familia_id: String,
    id: String,
) -> Result<(), String> {
    let carpeta = carpeta_adjunto(&carpeta_familia(&raiz(&app)?, &familia_id)?, &id)?;
    let adjunto = informacion(&carpeta)?;
    if !matches!(adjunto.extension.as_str(), "pdf" | "jpg" | "png" | "webp") {
        return Err("El archivo tiene un tipo desconocido.".into());
    }
    let ruta = carpeta.join(format!("derivacion.{}", adjunto.extension));
    if !ruta.is_file() {
        return Err("No se encuentra el archivo guardado.".into());
    }
    app.opener()
        .open_path(ruta.to_string_lossy().into_owned(), None::<&str>)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn quitar_adjunto_derivacion(
    app: AppHandle,
    familia_id: String,
    id: String,
) -> Result<(), String> {
    quitar(&carpeta_familia(&raiz(&app)?, &familia_id)?, &id)
}

#[tauri::command]
pub async fn borrar_adjuntos_derivacion(app: AppHandle) -> Result<(), String> {
    retirar_carpeta(&raiz(&app)?).map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn depurar_adjuntos_derivacion(
    app: AppHandle,
    conservadas: Vec<String>,
) -> Result<(), String> {
    let conservadas: HashSet<_> = conservadas.iter().map(String::as_str).collect();
    for entrada in entradas(&raiz(&app)?).map_err(|error| error.to_string())? {
        let entrada = entrada.map_err(|error| error.to_string())?;
        let nombre = entrada.file_name();
        if let Some(id) = nombre.to_str().and_then(|nombre| nombre.strip_prefix("familia-")) {
            if !id_valido(id) || !entrada.file_type().map_err(|error| error.to_string())?.is_dir() {
                continue;
            }
            if conservadas.contains(id) {
                for archivo in entradas(&entrada.path()).map_err(|error| error.to_string())? {
                    let archivo = archivo.map_err(|error| error.to_string())?;
                    if archivo.file_name().to_string_lossy().starts_with("retirado-") {
                        retirar_carpeta(&archivo.path()).map_err(|error| error.to_string())?;
                    }
                }
            } else {
                retirar_carpeta(&entrada.path()).map_err(|error| error.to_string())?;
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn conserva_copias_independientes_y_rechaza_archivos_invalidos() {
        let marca = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        let dir = std::env::temp_dir().join(format!("gestor-adjuntos-{}-{marca}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        let familia = carpeta_familia(&dir, "caso-prueba").unwrap();
        let ruta = dir.join("escaneo.PDF");
        let documento = b"%PDF-1.7\nEjemplo de prueba\n";
        fs::write(&ruta, documento).unwrap();
        guardar(&familia, "primero".into(), "2026-12-01".into(), &ruta).unwrap();
        guardar(&familia, "segundo".into(), "2026-12-02".into(), &ruta).unwrap();
        fs::remove_file(&ruta).unwrap();

        let archivos = listar(&familia).unwrap();
        assert_eq!(archivos[0].id, "segundo");
        assert_eq!(archivos[1].nombre, "escaneo.PDF");
        let conteos = contar_adjuntos(&dir, &["caso-prueba".into(), "sin-adjuntos".into()]).unwrap();
        assert_eq!(conteos.len(), 1);
        assert_eq!(conteos["caso-prueba"].total, 2);
        assert_eq!(conteos["caso-prueba"].por_fecha["2026-12-01"], 1);
        assert!(contar_adjuntos(&dir, &["otra-familia".into()]).unwrap().is_empty());
        assert_eq!(fs::read(carpeta_adjunto(&familia, "segundo").unwrap().join("derivacion.pdf")).unwrap(), documento);
        assert!(carpeta_familia(&dir, "../fuera").is_err());

        fs::write(&ruta, b"texto sin formato PDF").unwrap();
        assert!(guardar(&familia, "invalido".into(), "".into(), &ruta).is_err());
        File::options().write(true).open(&ruta).unwrap().set_len(MAX_BYTES + 1).unwrap();
        assert!(guardar(&familia, "grande".into(), "".into(), &ruta).is_err());
        quitar(&familia, "primero").unwrap();
        quitar(&familia, "primero").unwrap();
        assert_eq!(listar(&familia).unwrap().len(), 1);
        assert_eq!(contar_adjuntos(&dir, &["caso-prueba".into()]).unwrap()["caso-prueba"].total, 1);
        retirar_carpeta(&dir).unwrap();
    }
}
