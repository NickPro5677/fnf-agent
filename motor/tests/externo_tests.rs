use fnf_motor::externo::{
    cargar_paquete, reloj_desde_informe, ruta_segura, validar_manifest,
    validar_paquete_en_memoria, ManifestCancion,
};
use serde_json::json;
use std::path::PathBuf;

fn fixture_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/paquete-demo")
}

#[test]
fn manifest_roundtrip_json() {
    let m = ManifestCancion::nuevo("mi-tema", "Mi tema", "chart.json")
        .con_audio("audio/tema.ogg")
        .con_offset(25.0)
        .con_bpm(140.0)
        .con_licencia("CC0-1.0");
    let texto = m.a_json().unwrap();
    let back = ManifestCancion::desde_json(&texto).unwrap();
    assert_eq!(back.meta.id, "mi-tema");
    assert!((back.offset_ms - 25.0).abs() < 1e-9);
    assert_eq!(back.audio.as_ref().unwrap().path, "audio/tema.ogg");
}

#[test]
fn validar_manifest_rechaza_id_vacio() {
    let mut m = ManifestCancion::nuevo("x", "T", "chart.json");
    m.meta.id = "  ".into();
    let err = validar_manifest(&m).unwrap_err();
    assert!(err.to_string().contains("meta.id"));
}

#[test]
fn validar_en_memoria_ok() {
    let m = ManifestCancion::nuevo("demo", "Demo", "chart.json").con_bpm(120.0);
    let chart = json!({
        "version": "2.0.0",
        "bpm": 120,
        "notes": { "normal": [{ "t": 100, "d": 0 }, { "t": 200, "d": 4 }] }
    });
    let informe = validar_paquete_en_memoria(m, &chart).unwrap();
    assert_eq!(informe.chart.notas.len(), 2);
    assert!(!informe.audio_presente);
    let reloj = reloj_desde_informe(&informe);
    assert!((reloj.bpm - 120.0).abs() < 1e-9);
}

#[test]
fn cargar_paquete_demo_desde_disco() {
    let informe = cargar_paquete(fixture_dir()).unwrap();
    assert_eq!(informe.manifest.meta.id, "demo-externa");
    assert!(informe.audio_presente);
    assert_eq!(informe.chart.dificultad, "normal");
    assert_eq!(informe.chart.contar_lado(fnf_motor::chart::Lado::Jugador), 3);
    assert!(informe.avisos.is_empty());
}

#[test]
fn ruta_segura_bloquea_parent() {
    let base = fixture_dir();
    let err = ruta_segura(&base, "../secret.json").unwrap_err();
    assert!(err.to_string().contains(".."));
}
