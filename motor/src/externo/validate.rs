//! Validación de manifests y paquetes de canciones externas.

use std::path::{Component, Path, PathBuf};

use crate::chart::{detectar_formato, leer_chart, Chart, FormatoChart};
use crate::error::{Error, Result};
use crate::externo::manifest::{ArchivoRef, ManifestCancion, AUDIO_EXTENSIONES, MANIFEST_VERSION};
use crate::sync::RelojMusical;

/// Informe de validación de un paquete externo.
#[derive(Debug, Clone, PartialEq)]
pub struct InformeValidacion {
    pub manifest: ManifestCancion,
    pub chart: Chart,
    pub formato: FormatoChart,
    pub audio_presente: bool,
    pub offset_ms: f64,
    /// Avisos no fatales (p. ej. BPM del manifest ≠ chart).
    pub avisos: Vec<String>,
}

/// Comprueba que una ruta relativa no escape del paquete (`..`, absoluta, etc.).
pub fn ruta_segura(base: &Path, relativa: &str) -> Result<PathBuf> {
    let rel = Path::new(relativa);
    if rel.is_absolute() {
        return Err(Error::Paquete(format!(
            "ruta absoluta no permitida: {relativa}"
        )));
    }
    for c in rel.components() {
        match c {
            Component::Normal(_) | Component::CurDir => {}
            Component::ParentDir => {
                return Err(Error::Paquete(format!(
                    "ruta con '..' no permitida: {relativa}"
                )));
            }
            Component::RootDir | Component::Prefix(_) => {
                return Err(Error::Paquete(format!(
                    "ruta inválida en el paquete: {relativa}"
                )));
            }
        }
    }
    Ok(base.join(rel))
}

fn extension_de(path: &str) -> Option<String> {
    Path::new(path)
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
}

fn validar_audio_ref(audio: &ArchivoRef) -> Result<()> {
    let Some(ext) = extension_de(&audio.path) else {
        return Err(Error::Paquete(format!(
            "audio sin extensión: {}",
            audio.path
        )));
    };
    if !AUDIO_EXTENSIONES.iter().any(|a| *a == ext) {
        return Err(Error::Paquete(format!(
            "extensión de audio no admitida: .{ext} (usa {})",
            AUDIO_EXTENSIONES.join(", ")
        )));
    }
    Ok(())
}

/// Valida el manifest por sí solo (sin tocar disco).
pub fn validar_manifest(m: &ManifestCancion) -> Result<Vec<String>> {
    let mut avisos = Vec::new();
    if m.version == 0 || m.version > MANIFEST_VERSION {
        return Err(Error::Paquete(format!(
            "versión de manifest no soportada: {} (máx {MANIFEST_VERSION})",
            m.version
        )));
    }
    if m.meta.id.trim().is_empty() {
        return Err(Error::Paquete("meta.id vacío".into()));
    }
    if m.meta.titulo.trim().is_empty() {
        return Err(Error::Paquete("meta.titulo vacío".into()));
    }
    if m.chart.path.trim().is_empty() {
        return Err(Error::Paquete("chart.path vacío".into()));
    }
    if m.meta.bpm <= 0.0 || !m.meta.bpm.is_finite() {
        return Err(Error::Paquete(format!("bpm inválido: {}", m.meta.bpm)));
    }
    if !m.offset_ms.is_finite() {
        return Err(Error::Paquete("offset_ms no es finito".into()));
    }
    if m.offset_ms.abs() > 10_000.0 {
        avisos.push(format!(
            "offset_ms muy grande ({:.1} ms); ¿unidad incorrecta?",
            m.offset_ms
        ));
    }
    if let Some(audio) = &m.audio {
        validar_audio_ref(audio)?;
    }
    Ok(avisos)
}

/// Valida manifest + JSON de chart (en memoria).
pub fn validar_paquete_en_memoria(
    manifest: ManifestCancion,
    chart_json: &serde_json::Value,
) -> Result<InformeValidacion> {
    let mut avisos = validar_manifest(&manifest)?;

    let formato = detectar_formato(chart_json)
        .ok_or_else(|| Error::Chart("No reconozco este chart: falta 'notes'.".into()))?;

    let dif = if !manifest.dificultades.is_empty() {
        manifest
            .dificultades
            .iter()
            .find(|d| *d == &manifest.dificultad_default)
            .cloned()
            .unwrap_or_else(|| manifest.dificultad_default.clone())
    } else {
        manifest.dificultad_default.clone()
    };

    let chart = leer_chart(chart_json, &dif)?;

    if (chart.bpm - manifest.meta.bpm).abs() > 0.01 {
        avisos.push(format!(
            "BPM del manifest ({}) ≠ BPM del chart ({})",
            manifest.meta.bpm, chart.bpm
        ));
    }

    if !manifest.dificultades.is_empty() {
        for d in &manifest.dificultades {
            if !chart.dificultades.iter().any(|c| c == d) {
                avisos.push(format!(
                    "dificultad anunciada '{d}' no está en el chart ({:?})",
                    chart.dificultades
                ));
            }
        }
    }

    if chart.notas.is_empty() {
        return Err(Error::Paquete(
            "el chart no tiene notas en la dificultad elegida".into(),
        ));
    }

    let audio_presente = manifest.audio.is_some();
    Ok(InformeValidacion {
        offset_ms: manifest.offset_ms,
        formato,
        chart,
        audio_presente,
        avisos,
        manifest,
    })
}

/// Carga y valida un paquete desde un directorio en disco.
///
/// Espera `manifest.json` (o `song.json`) en `dir`, más los archivos referenciados.
pub fn cargar_paquete(dir: impl AsRef<Path>) -> Result<InformeValidacion> {
    let dir = dir.as_ref();
    let manifest_path = ["manifest.json", "song.json"]
        .iter()
        .map(|n| dir.join(n))
        .find(|p| p.is_file())
        .ok_or_else(|| {
            Error::Paquete(format!(
                "no hay manifest.json ni song.json en {}",
                dir.display()
            ))
        })?;

    let texto = std::fs::read_to_string(&manifest_path).map_err(|e| {
        Error::Io(format!("leyendo {}: {e}", manifest_path.display()))
    })?;
    let manifest = ManifestCancion::desde_json(&texto)
        .map_err(|e| Error::Paquete(format!("manifest inválido: {e}")))?;

    let chart_path = ruta_segura(dir, &manifest.chart.path)?;
    if !chart_path.is_file() {
        return Err(Error::Paquete(format!(
            "chart no encontrado: {}",
            chart_path.display()
        )));
    }
    let chart_texto = std::fs::read_to_string(&chart_path)
        .map_err(|e| Error::Io(format!("leyendo {}: {e}", chart_path.display())))?;
    let chart_json: serde_json::Value = serde_json::from_str(&chart_texto)?;

    let mut informe = validar_paquete_en_memoria(manifest, &chart_json)?;

    if let Some(audio) = &informe.manifest.audio {
        let audio_path = ruta_segura(dir, &audio.path)?;
        if !audio_path.is_file() {
            return Err(Error::Paquete(format!(
                "audio no encontrado: {}",
                audio_path.display()
            )));
        }
        informe.audio_presente = true;
    }

    Ok(informe)
}

/// Construye un reloj musical alineado con el informe de un paquete externo.
pub fn reloj_desde_informe(informe: &InformeValidacion) -> RelojMusical {
    RelojMusical::nuevo(informe.chart.bpm).con_offset(informe.offset_ms)
}
