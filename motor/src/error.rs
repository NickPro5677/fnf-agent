//! Errores del motor.

use thiserror::Error;

/// Error del motor de sync / chart / paquetes externos.
#[derive(Debug, Error)]
pub enum Error {
    #[error("chart: {0}")]
    Chart(String),

    #[error("paquete: {0}")]
    Paquete(String),

    #[error("io: {0}")]
    Io(String),

    #[error("json: {0}")]
    Json(#[from] serde_json::Error),
}

pub type Result<T> = std::result::Result<T, Error>;
