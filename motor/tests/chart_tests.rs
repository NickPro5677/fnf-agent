use fnf_motor::chart::{detectar_formato, leer_chart, FormatoChart, Lado};
use serde_json::json;

#[test]
fn v2_direcciones_y_hold() {
    let json = json!({
        "version": "2.0.0",
        "scrollSpeed": { "normal": 1.4 },
        "notes": {
            "normal": [
                { "t": 500, "d": 5 },
                { "t": 100, "d": 2, "l": 300 }
            ]
        }
    });
    let c = leer_chart(&json, "normal").unwrap();
    assert_eq!(c.formato, FormatoChart::V2);
    assert!((c.velocidad - 1.4).abs() < 1e-9);
    let got: Vec<_> = c
        .notas
        .iter()
        .map(|n| (n.t as i64, n.lane, n.l as i64, n.lado))
        .collect();
    assert_eq!(
        got,
        vec![
            (100, 2, 300, Lado::Jugador),
            (500, 1, 0, Lado::Rival),
        ]
    );
    assert!((c.duracion - 500.0).abs() < 1e-9);
}

#[test]
fn v2_fallback_dificultad() {
    let json = json!({ "notes": { "hard": [{ "t": 1, "d": 0 }] } });
    let c = leer_chart(&json, "easy").unwrap();
    assert_eq!(c.dificultad, "hard");
}

#[test]
fn clasico_must_hit_section() {
    let json = json!({
        "song": {
            "song": "Demo",
            "bpm": 150,
            "speed": 2.1,
            "notes": [
                { "mustHitSection": true, "sectionNotes": [[0, 0, 0], [100, 5, 0]] },
                { "mustHitSection": false, "sectionNotes": [[200, 1, 0], [300, 6, 250], [400, -1, "evento"]] }
            ]
        }
    });
    assert_eq!(detectar_formato(&json), Some(FormatoChart::Clasico));
    let c = leer_chart(&json, "normal").unwrap();
    assert_eq!(c.titulo, "Demo");
    assert!((c.bpm - 150.0).abs() < 1e-9);
    assert!((c.velocidad - 2.1).abs() < 1e-9);
    let got: Vec<_> = c
        .notas
        .iter()
        .map(|n| (n.t as i64, n.lane, n.l as i64, n.lado))
        .collect();
    assert_eq!(
        got,
        vec![
            (0, 0, 0, Lado::Jugador),
            (100, 1, 0, Lado::Rival),
            (200, 1, 0, Lado::Rival),
            (300, 2, 250, Lado::Jugador),
        ]
    );
}

#[test]
fn invalido_error_claro() {
    let err = leer_chart(&json!({ "hola": 1 }), "normal").unwrap_err();
    assert!(err.to_string().contains("No reconozco"));
}
