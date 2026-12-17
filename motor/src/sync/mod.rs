//! Sincronización musical: reloj, timing y lookahead.

mod clock;
mod lookahead;
mod timing;

pub use clock::RelojMusical;
pub use lookahead::{notas_en_ventana, proxima_en_carril, NotaProxima};
pub use timing::{
    beat_a_ms, cuantizar_ms, desfase_al_beat, ms_a_beat, ms_por_beat, ms_por_compas,
};
