use fnf_motor::chart::{Chart, FormatoChart, Lado, Nota};
use fnf_motor::sync::{
    beat_a_ms, cuantizar_ms, ms_a_beat, ms_por_beat, notas_en_ventana, RelojMusical,
};

#[test]
fn timing_basico_120_bpm() {
    assert!((ms_por_beat(120.0) - 500.0).abs() < 1e-9);
    assert!((ms_a_beat(1000.0, 120.0) - 2.0).abs() < 1e-9);
    assert!((beat_a_ms(4.0, 120.0) - 2000.0).abs() < 1e-9);
    assert!((cuantizar_ms(510.0, 120.0, 1.0) - 500.0).abs() < 1e-9);
}

#[test]
fn reloj_offset_audio_chart() {
    let mut reloj = RelojMusical::nuevo(120.0).con_offset(50.0);
    reloj.sincronizar_audio(1050.0);
    assert!((reloj.t() - 1000.0).abs() < 1e-9);
    assert!((reloj.chart_a_audio(1000.0) - 1050.0).abs() < 1e-9);
    assert!((reloj.beat() - 2.0).abs() < 1e-9);
    let (compas, dentro) = reloj.compas_y_beat();
    assert_eq!(compas, 0);
    assert!((dentro - 2.0).abs() < 1e-9);
}

#[test]
fn estimar_offset_desde_marcas() {
    // Beats 0,1,2 a 120 BPM → 0, 500, 1000 ms chart.
    // Audio llega 40 ms tarde.
    let offset = RelojMusical::estimar_offset(
        120.0,
        &[40.0, 540.0, 1040.0],
        &[0.0, 1.0, 2.0],
    )
    .unwrap();
    assert!((offset - 40.0).abs() < 1e-9);
}

#[test]
fn lookahead_solo_jugador() {
    let chart = Chart {
        titulo: "t".into(),
        bpm: 120.0,
        velocidad: 1.0,
        dificultad: "normal".into(),
        dificultades: vec!["normal".into()],
        formato: FormatoChart::V2,
        notas: vec![
            Nota {
                t: 100.0,
                lane: 0,
                l: 0.0,
                lado: Lado::Jugador,
            },
            Nota {
                t: 200.0,
                lane: 1,
                l: 0.0,
                lado: Lado::Rival,
            },
            Nota {
                t: 1500.0,
                lane: 2,
                l: 0.0,
                lado: Lado::Jugador,
            },
            Nota {
                t: 3000.0,
                lane: 3,
                l: 0.0,
                lado: Lado::Jugador,
            },
        ],
        duracion: 3000.0,
    };
    let next = notas_en_ventana(&chart, 0.0, 2000.0, true, 64);
    assert_eq!(next.len(), 2);
    assert_eq!(next[0].t, 100.0);
    assert_eq!(next[1].t, 1500.0);
    assert!((next[1].dt - 1500.0).abs() < 1e-9);
}
