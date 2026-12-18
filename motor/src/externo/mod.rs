//! Canciones externas: manifest, validación y carga de paquetes.

mod manifest;
mod validate;

pub use manifest::{
    ArchivoRef, ManifestCancion, MetadatosCancion, AUDIO_EXTENSIONES, MANIFEST_VERSION,
};
pub use validate::{
    cargar_paquete, reloj_desde_informe, ruta_segura, validar_manifest,
    validar_paquete_en_memoria, InformeValidacion,
};
