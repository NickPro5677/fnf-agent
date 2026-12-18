//! Juez y partida: ventanas FNF, holds, rival y resultado.

mod engine;
mod judge;

pub use engine::{Evento, Juego, NotaEnJuego, OpcionesJuego, Resultado, Resumen, EstadoNota};
pub use judge::{juzgar, letra, precision, Contadores, Juicio};
