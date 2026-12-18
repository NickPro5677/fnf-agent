//! Constantes de juicio, puntuación y vida.
//!
//! Autoridad del contrato de juicio. Deben coincidir con `web/motor/constantes.js`
//! (el cliente de referencia); `tests/js/motor.test.mjs` comprueba la paridad.

/// Ventanas de acierto en ms de canción (valores absolutos de desfase).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Ventanas {
    pub sick: f64,
    pub good: f64,
    pub bad: f64,
    pub miss: f64,
}

pub const VENTANAS: Ventanas = Ventanas {
    sick: 45.0,
    good: 90.0,
    bad: 135.0,
    miss: 180.0,
};

/// Puntos por juicio (sin bonus de combo).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Puntos {
    pub sick: i32,
    pub good: i32,
    pub bad: i32,
    pub sustain: i32,
}

pub const PUNTOS: Puntos = Puntos {
    sick: 350,
    good: 200,
    bad: 100,
    sustain: 50,
};

/// Cambio de vida por juicio / hold roto.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Vida {
    pub sick: f64,
    pub good: f64,
    pub bad: f64,
    pub miss: f64,
    pub hold_roto: f64,
}

pub const VIDA: Vida = Vida {
    sick: 0.023,
    good: 0.016,
    bad: 0.008,
    miss: 0.047,
    hold_roto: 0.055,
};

/// Bonus de puntos por combo (se multiplica por el combo actual).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ComboExtra {
    pub sick: i32,
    pub good: i32,
    pub bad: i32,
}

pub const COMBO_EXTRA: ComboExtra = ComboExtra {
    sick: 10,
    good: 10,
    bad: 5,
};

/// Nombres técnicos de carril (protocolo / charts).
pub const CARRILES: [&str; 4] = ["left", "down", "up", "right"];

/// Nombres en español de carril.
pub const NOMBRES_CARRIL: [&str; 4] = ["izquierda", "abajo", "arriba", "derecha"];

/// Margen (ms) para soltar un hold un poco antes del final sin fallar.
pub const MARGEN_SOLTAR_HOLD: f64 = 90.0;

/// Cola tras la última nota antes de victoria (ms).
pub const COLA_FINAL: f64 = 1500.0;

/// Vida inicial al empezar una partida.
pub const VIDA_INICIAL: f64 = 0.5;
