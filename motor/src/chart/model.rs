//! Modelo interno de chart: independiente del formato de origen.

use serde::{Deserialize, Serialize};

/// Dificultades canónicas de FNF v2.
pub const DIFICULTADES: [&str; 3] = ["easy", "normal", "hard"];

/// Lado de la nota en la highway.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Lado {
    Jugador,
    Rival,
}

impl Lado {
    /// En charts v2: `d % 8 < 4` → jugador, si no → rival.
    pub fn desde_direccion_v2(d: i32) -> Self {
        if d.rem_euclid(8) < 4 {
            Self::Jugador
        } else {
            Self::Rival
        }
    }
}

/// Formato de origen del chart.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum FormatoChart {
    V2,
    Clasico,
}

impl FormatoChart {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::V2 => "v2",
            Self::Clasico => "clasico",
        }
    }
}

/// Nota ya normalizada al formato interno del motor.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Nota {
    /// Tiempo de golpe en ms de canción.
    pub t: f64,
    /// Carril 0–3 (left/down/up/right).
    pub lane: u8,
    /// Duración de sustain en ms (0 = tap).
    pub l: f64,
    pub lado: Lado,
}

impl Nota {
    pub fn fin(&self) -> f64 {
        self.t + self.l
    }
}

/// Chart listo para jugar o simular.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Chart {
    pub titulo: String,
    pub bpm: f64,
    /// Scroll speed visual (el juego web lo usa para el viaje de notas).
    pub velocidad: f64,
    pub dificultad: String,
    pub dificultades: Vec<String>,
    pub formato: FormatoChart,
    pub notas: Vec<Nota>,
    /// Fin de la última nota (ms), sin cola de resultados.
    pub duracion: f64,
}

impl Chart {
    pub fn notas_jugador(&self) -> impl Iterator<Item = &Nota> {
        self.notas.iter().filter(|n| n.lado == Lado::Jugador)
    }

    pub fn notas_rival(&self) -> impl Iterator<Item = &Nota> {
        self.notas.iter().filter(|n| n.lado == Lado::Rival)
    }

    pub fn contar_lado(&self, lado: Lado) -> usize {
        self.notas.iter().filter(|n| n.lado == lado).count()
    }
}
