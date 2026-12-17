//! Conversiones entre tiempo de canción, beats y compases.

/// Duración de un beat en ms para un BPM dado.
#[inline]
pub fn ms_por_beat(bpm: f64) -> f64 {
    if bpm <= 0.0 {
        return f64::INFINITY;
    }
    60_000.0 / bpm
}

/// Duración de un compás (por defecto 4/4) en ms.
#[inline]
pub fn ms_por_compas(bpm: f64, beats_por_compas: f64) -> f64 {
    ms_por_beat(bpm) * beats_por_compas
}

/// Convierte ms de canción a beat fraccionario (beat 0 = t 0).
#[inline]
pub fn ms_a_beat(ms: f64, bpm: f64) -> f64 {
    ms / ms_por_beat(bpm)
}

/// Convierte un beat fraccionario a ms de canción.
#[inline]
pub fn beat_a_ms(beat: f64, bpm: f64) -> f64 {
    beat * ms_por_beat(bpm)
}

/// Cuantiza un tiempo (ms) al subdivision más cercano.
///
/// `subdivision` es la fracción de beat (p. ej. 0.25 = semicorchea en 4/4).
pub fn cuantizar_ms(ms: f64, bpm: f64, subdivision: f64) -> f64 {
    if subdivision <= 0.0 || !bpm.is_finite() || bpm <= 0.0 {
        return ms;
    }
    let paso = ms_por_beat(bpm) * subdivision;
    if paso <= 0.0 || !paso.is_finite() {
        return ms;
    }
    (ms / paso).round() * paso
}

/// Desfase de una pulsación respecto al beat más cercano (ms, + = tarde).
pub fn desfase_al_beat(ms: f64, bpm: f64) -> f64 {
    let beat = ms_a_beat(ms, bpm);
    let cercano = beat.round();
    ms - beat_a_ms(cercano, bpm)
}
