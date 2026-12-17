//! Manifest de canción externa: metadatos + referencias a chart y audio.

use serde::{Deserialize, Serialize};

/// Versión del esquema de paquete externo.
pub const MANIFEST_VERSION: u32 = 1;

/// Extensiones de audio admitidas para canciones externas.
pub const AUDIO_EXTENSIONES: &[&str] = &["ogg", "mp3", "wav", "flac"];

/// Referencia a un archivo dentro del paquete (ruta relativa).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ArchivoRef {
    /// Ruta relativa al directorio del paquete (p. ej. `chart.json`, `audio/tema.ogg`).
    pub path: String,
}

impl ArchivoRef {
    pub fn nuevo(path: impl Into<String>) -> Self {
        Self { path: path.into() }
    }

    pub fn extension_lower(&self) -> Option<String> {
        std::path::Path::new(&self.path)
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.to_ascii_lowercase())
    }
}

/// Metadatos públicos de una canción externa.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MetadatosCancion {
    pub id: String,
    pub titulo: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub artista: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub licencia: Option<String>,
    #[serde(default = "bpm_default")]
    pub bpm: f64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub color: Option<String>,
}

fn bpm_default() -> f64 {
    120.0
}

/// Manifest `song.json` / `manifest.json` de un paquete externo.
///
/// Prepara la carga de canciones fuera del repo (charts + audio propios)
/// sin registrarlas en `web/canciones/`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ManifestCancion {
    /// Versión del esquema (`1` hoy).
    pub version: u32,
    pub meta: MetadatosCancion,
    /// Chart FNF (v2 o clásico/Psych), normalmente `chart.json`.
    pub chart: ArchivoRef,
    /// Audio opcional. Sin él, el cliente puede sintetizar ritmo.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub audio: Option<ArchivoRef>,
    /// Offset audio→chart en ms (positivo = audio atrasado respecto al chart).
    #[serde(default)]
    pub offset_ms: f64,
    /// Dificultad por defecto al cargar.
    #[serde(default = "dificultad_default")]
    pub dificultad_default: String,
    /// Dificultades anunciadas (se validan contra el chart al cargar).
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub dificultades: Vec<String>,
}

fn dificultad_default() -> String {
    "normal".into()
}

impl ManifestCancion {
    pub fn nuevo(id: impl Into<String>, titulo: impl Into<String>, chart: impl Into<String>) -> Self {
        let id = id.into();
        Self {
            version: MANIFEST_VERSION,
            meta: MetadatosCancion {
                id: id.clone(),
                titulo: titulo.into(),
                artista: None,
                licencia: None,
                bpm: 120.0,
                color: None,
            },
            chart: ArchivoRef::nuevo(chart),
            audio: None,
            offset_ms: 0.0,
            dificultad_default: dificultad_default(),
            dificultades: Vec::new(),
        }
    }

    pub fn con_audio(mut self, path: impl Into<String>) -> Self {
        self.audio = Some(ArchivoRef::nuevo(path));
        self
    }

    pub fn con_offset(mut self, offset_ms: f64) -> Self {
        self.offset_ms = offset_ms;
        self
    }

    pub fn con_bpm(mut self, bpm: f64) -> Self {
        self.meta.bpm = bpm;
        self
    }

    pub fn con_licencia(mut self, licencia: impl Into<String>) -> Self {
        self.meta.licencia = Some(licencia.into());
        self
    }

    /// Serializa el manifest a JSON pretty.
    pub fn a_json(&self) -> Result<String, serde_json::Error> {
        serde_json::to_string_pretty(self)
    }

    /// Lee un manifest desde texto JSON.
    pub fn desde_json(texto: &str) -> Result<Self, serde_json::Error> {
        serde_json::from_str(texto)
    }
}
