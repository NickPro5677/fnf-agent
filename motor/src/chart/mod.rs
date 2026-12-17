//! Charts FNF: modelo interno y parsers (v2 + clásico/Psych).

mod model;
mod parse;

pub use model::{Chart, FormatoChart, Lado, Nota, DIFICULTADES};
pub use parse::{
    detectar_formato, leer_chart, leer_chart_bytes, leer_chart_str,
};
