//! Reloj de canción: alinea tiempo de audio, chart y beatgrid.

use super::timing::{beat_a_ms, ms_a_beat, ms_por_beat};

/// Estado de sincronización entre audio y chart.
#[derive(Debug, Clone, PartialEq)]
pub struct RelojMusical {
    pub bpm: f64,
    /// Compás (beats por barra). FNF suele usar 4.
    pub beats_por_compas: f64,
    /// Offset audio→chart en ms: positivo = el audio empieza después del chart.
    pub offset_audio_ms: f64,
    /// Tiempo actual de canción (ms), ya corregido por offset.
    song_time_ms: f64,
    /// Si el reloj está corriendo.
    corriendo: bool,
}

impl RelojMusical {
    pub fn nuevo(bpm: f64) -> Self {
        Self {
            bpm: if bpm > 0.0 { bpm } else { 120.0 },
            beats_por_compas: 4.0,
            offset_audio_ms: 0.0,
            song_time_ms: 0.0,
            corriendo: false,
        }
    }

    pub fn con_offset(mut self, offset_audio_ms: f64) -> Self {
        self.offset_audio_ms = offset_audio_ms;
        self
    }

    pub fn con_compas(mut self, beats_por_compas: f64) -> Self {
        if beats_por_compas > 0.0 {
            self.beats_por_compas = beats_por_compas;
        }
        self
    }

    /// Tiempo de canción actual (ms de chart).
    pub fn t(&self) -> f64 {
        self.song_time_ms
    }

    pub fn corriendo(&self) -> bool {
        self.corriendo
    }

    pub fn ms_por_beat(&self) -> f64 {
        ms_por_beat(self.bpm)
    }

    /// Beat fraccionario actual.
    pub fn beat(&self) -> f64 {
        ms_a_beat(self.song_time_ms, self.bpm)
    }

    /// Compás actual (0-based) y beat dentro del compás.
    pub fn compas_y_beat(&self) -> (u32, f64) {
        let beat = self.beat();
        if self.beats_por_compas <= 0.0 {
            return (0, beat);
        }
        let compas = (beat / self.beats_por_compas).floor().max(0.0) as u32;
        let dentro = beat - f64::from(compas) * self.beats_por_compas;
        (compas, dentro)
    }

    /// Convierte tiempo de reproducción de audio (ms desde el inicio del archivo)
    /// a tiempo de chart, aplicando `offset_audio_ms`.
    pub fn audio_a_chart(&self, audio_ms: f64) -> f64 {
        audio_ms - self.offset_audio_ms
    }

    /// Convierte tiempo de chart a posición en el archivo de audio.
    pub fn chart_a_audio(&self, chart_ms: f64) -> f64 {
        chart_ms + self.offset_audio_ms
    }

    /// Fija el tiempo de canción directamente (ms de chart).
    pub fn fijar(&mut self, song_time_ms: f64) {
        self.song_time_ms = song_time_ms;
    }

    /// Actualiza desde la posición del audio (ms desde el inicio del archivo).
    pub fn sincronizar_audio(&mut self, audio_ms: f64) {
        self.song_time_ms = self.audio_a_chart(audio_ms);
    }

    pub fn iniciar(&mut self, song_time_ms: f64) {
        self.song_time_ms = song_time_ms;
        self.corriendo = true;
    }

    pub fn pausar(&mut self) {
        self.corriendo = false;
    }

    pub fn reanudar(&mut self) {
        self.corriendo = true;
    }

    /// Avanza el reloj por `delta_ms` si está corriendo. Devuelve el nuevo t.
    pub fn avanzar(&mut self, delta_ms: f64) -> f64 {
        if self.corriendo {
            self.song_time_ms += delta_ms;
        }
        self.song_time_ms
    }

    /// Tiempo absoluto (ms de chart) del beat `n`.
    pub fn tiempo_del_beat(&self, beat: f64) -> f64 {
        beat_a_ms(beat, self.bpm)
    }

    /// Estima un offset audio↔chart midiendo el desfase medio de marcas de beat.
    ///
    /// `marcas_audio_ms` son tiempos en el audio donde se detectó un beat;
    /// `beats_esperados` son los índices de beat del chart (0, 1, 2…).
    /// Devuelve el offset medio (audio − chart) en ms.
    pub fn estimar_offset(
        bpm: f64,
        marcas_audio_ms: &[f64],
        beats_esperados: &[f64],
    ) -> Option<f64> {
        if marcas_audio_ms.is_empty()
            || beats_esperados.is_empty()
            || marcas_audio_ms.len() != beats_esperados.len()
        {
            return None;
        }
        let mut suma = 0.0;
        for (audio, beat) in marcas_audio_ms.iter().zip(beats_esperados.iter()) {
            let chart = beat_a_ms(*beat, bpm);
            suma += *audio - chart;
        }
        Some(suma / marcas_audio_ms.len() as f64)
    }
}

impl Default for RelojMusical {
    fn default() -> Self {
        Self::nuevo(120.0)
    }
}
