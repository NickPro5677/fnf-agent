use fnf_motor::chart::{Chart, FormatoChart, Lado, Nota};
use fnf_motor::constantes::{PUNTOS, VENTANAS, VIDA};
use fnf_motor::juego::{juzgar, letra, precision, Contadores, Evento, Juego, Juicio, OpcionesJuego};

fn chart(notas: Vec<Nota>) -> Chart {
    let duracion = notas.iter().map(|n| n.t + n.l).fold(0.0_f64, f64::max);
    Chart {
        titulo: "t".into(),
        bpm: 120.0,
        velocidad: 1.0,
        dificultad: "normal".into(),
        dificultades: vec!["normal".into()],
        formato: FormatoChart::V2,
        notas,
        duracion,
    }
}

fn n(t: f64, lane: u8, l: f64, lado: Lado) -> Nota {
    Nota { t, lane, l, lado }
}

fn n_j(t: f64) -> Nota {
    n(t, 0, 0.0, Lado::Jugador)
}

#[test]
fn juzgar_bordes_exactos() {
    assert_eq!(juzgar(0.0), Some(Juicio::Sick));
    assert_eq!(juzgar(VENTANAS.sick), Some(Juicio::Sick));
    assert_eq!(juzgar(-46.0), Some(Juicio::Good));
    assert_eq!(juzgar(VENTANAS.good), Some(Juicio::Good));
    assert_eq!(juzgar(VENTANAS.bad), Some(Juicio::Bad));
    assert_eq!(juzgar(136.0), None);
}

#[test]
fn pulsar_a_tiempo_suma_combo_y_puntos() {
    let mut j = Juego::nuevo(
        chart(vec![n_j(1000.0), n(1500.0, 1, 0.0, Lado::Jugador)]),
        OpcionesJuego::default(),
    );
    match j.presionar(0, 1010.0) {
        Some(Evento::Juicio {
            juicio: Juicio::Sick,
            ..
        }) => {}
        other => panic!("esperado sick, got {other:?}"),
    }
    assert_eq!(j.puntos, PUNTOS.sick + 10);
    match j.presionar(1, 1560.0) {
        Some(Evento::Juicio {
            juicio: Juicio::Good,
            ..
        }) => {}
        other => panic!("esperado good, got {other:?}"),
    }
    assert_eq!(j.puntos, 360 + PUNTOS.good + 20);
    assert_eq!(j.combo, 2);
}

#[test]
fn ghost_tapping_y_temprano() {
    let mut j = Juego::nuevo(chart(vec![n_j(1000.0)]), OpcionesJuego::default());
    assert!(j.presionar(2, 1000.0).is_none());
    assert!(j.presionar(0, 830.0).is_none());
    assert_eq!(j.j.miss, 0);
}

#[test]
fn tarde_fuera_de_bad_es_miss() {
    let mut j = Juego::nuevo(chart(vec![n_j(1000.0)]), OpcionesJuego::default());
    match j.presionar(0, 1170.0) {
        Some(Evento::Juicio {
            juicio: Juicio::Miss,
            ..
        }) => {}
        other => panic!("esperado miss, got {other:?}"),
    }
    assert_eq!(j.combo, 0);
}

#[test]
fn miss_por_timeout() {
    let mut j = Juego::nuevo(chart(vec![n_j(1000.0)]), OpcionesJuego::default());
    j.actualizar(1180.0);
    assert_eq!(j.j.miss, 0);
    let ev = j.actualizar(1181.0);
    match &ev[0] {
        Evento::Juicio {
            juicio: Juicio::Miss,
            ..
        } => {}
        other => panic!("esperado miss, got {other:?}"),
    }
    assert!((j.vida - (0.5 - VIDA.miss)).abs() < 1e-9);
}

#[test]
fn holds_completar_y_romper() {
    let mut j = Juego::nuevo(
        chart(vec![
            n(1000.0, 0, 500.0, Lado::Jugador),
            n(3000.0, 1, 500.0, Lado::Jugador),
        ]),
        OpcionesJuego::default(),
    );
    j.presionar(0, 1000.0);
    j.actualizar(1300.0);
    assert_eq!(j.notas[0].estado, fnf_motor::juego::EstadoNota::Hold);
    j.actualizar(1500.0);
    assert_eq!(j.notas[0].estado, fnf_motor::juego::EstadoNota::Hecha);
    assert_eq!(j.puntos, 360 + PUNTOS.sustain);
    j.presionar(1, 3000.0);
    j.soltar(1, 3100.0);
    assert_eq!(j.notas[1].estado, fnf_motor::juego::EstadoNota::Fallo);
    assert_eq!(j.j.miss, 1);
}

#[test]
fn hold_margen_soltar() {
    let mut j = Juego::nuevo(
        chart(vec![n(1000.0, 0, 500.0, Lado::Jugador)]),
        OpcionesJuego::default(),
    );
    j.presionar(0, 1000.0);
    let ev = j.soltar(0, 1450.0);
    match &ev[0] {
        Evento::Hold { ok: true, .. } => {}
        other => panic!("esperado hold ok, got {other:?}"),
    }
}

#[test]
fn rival_auto_y_ambos_lados() {
    let mut j = Juego::nuevo(
        chart(vec![
            n(500.0, 2, 0.0, Lado::Rival),
            n_j(1000.0),
        ]),
        OpcionesJuego::default(),
    );
    let ev = j.actualizar(600.0);
    match &ev[0] {
        Evento::Rival { .. } => {}
        other => panic!("esperado rival, got {other:?}"),
    }
    assert_eq!(j.total_jugables(), 1);

    let ambos = Juego::nuevo(
        chart(vec![
            n(500.0, 2, 0.0, Lado::Rival),
            n_j(1000.0),
        ]),
        OpcionesJuego { ambos_lados: true },
    );
    assert_eq!(ambos.total_jugables(), 2);
}

#[test]
fn derrota_y_victoria() {
    let muchas: Vec<_> = (0..20)
        .map(|i| n_j(1000.0 + i as f64 * 200.0))
        .collect();
    let mut j = Juego::nuevo(chart(muchas), OpcionesJuego::default());
    j.actualizar(99_999.0);
    assert_eq!(j.resultado, Some(fnf_motor::juego::Resultado::Derrota));

    let mut k = Juego::nuevo(chart(vec![n_j(100.0)]), OpcionesJuego::default());
    k.presionar(0, 100.0);
    k.actualizar(100.0 + 1501.0);
    assert_eq!(k.resultado, Some(fnf_motor::juego::Resultado::Victoria));
}

#[test]
fn precision_y_letra() {
    assert!((precision(&Contadores::default()) - 1.0).abs() < 1e-9);
    assert!(
        (precision(&Contadores {
            sick: 1,
            good: 1,
            bad: 0,
            miss: 0
        }) - 0.875)
            .abs()
            < 1e-9
    );
    assert_eq!(letra(1.0, 0), "S+");
    assert_eq!(letra(0.5, 3), "D");
}

#[test]
fn cursores_en_chart_denso() {
    let mut notas = Vec::new();
    for i in 0..400 {
        let lado = if i % 5 == 0 {
            Lado::Rival
        } else {
            Lado::Jugador
        };
        notas.push(n(500.0 + i as f64 * 50.0, (i % 4) as u8, 0.0, lado));
    }
    let mut j = Juego::nuevo(chart(notas), OpcionesJuego::default());
    let mut tocadas = 0;
    let ids: Vec<_> = j
        .notas
        .iter()
        .filter(|n| n.cuenta)
        .map(|n| (n.id, n.t, n.lane))
        .collect();
    for (id, t, lane) in ids {
        if tocadas >= 40 {
            break;
        }
        j.actualizar(t);
        match j.presionar(lane, t) {
            Some(Evento::Juicio {
                juicio: Juicio::Sick,
                nota,
                ..
            }) => assert_eq!(nota, id),
            other => panic!("esperado sick en {id}, got {other:?}"),
        }
        tocadas += 1;
    }
    let (i_activo, i_jugable, _) = j.cursores();
    assert!(i_activo > 0);
    assert!(i_jugable > 0);
    j.actualizar(j.fin + 1.0);
    assert_eq!(j.resultado, Some(fnf_motor::juego::Resultado::Derrota));
    assert_eq!(j.j.sick, 40);
    assert!(j.j.miss > 100);
}
