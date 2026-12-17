//! Lectura de charts FNF v2 y clásico / Psych Engine.

use serde_json::Value;

use super::model::{Chart, FormatoChart, Lado, Nota, DIFICULTADES};
use crate::error::{Error, Result};

/// Detecta el formato de un JSON de chart.
pub fn detectar_formato(json: &Value) -> Option<FormatoChart> {
    let obj = json.as_object()?;
    if let Some(notes) = obj.get("notes") {
        if notes.is_object() && !notes.is_array() {
            return Some(FormatoChart::V2);
        }
    }
    let song = obj
        .get("song")
        .filter(|s| s.is_object())
        .unwrap_or(json);
    if song.get("notes").and_then(|n| n.as_array()).is_some() {
        return Some(FormatoChart::Clasico);
    }
    None
}

fn num(v: Option<&Value>, por_defecto: f64) -> f64 {
    match v {
        Some(Value::Number(n)) => n.as_f64().unwrap_or(por_defecto),
        Some(Value::String(s)) => s.parse().unwrap_or(por_defecto),
        _ => por_defecto,
    }
}

fn velocidad_v2(scroll: Option<&Value>, dif: &str) -> f64 {
    match scroll {
        Some(Value::Number(n)) => n.as_f64().unwrap_or(1.0),
        Some(Value::Object(map)) => {
            if let Some(v) = map.get(dif) {
                return num(Some(v), 1.0);
            }
            if let Some(v) = map.get("default").or_else(|| map.get("base")) {
                return num(Some(v), 1.0);
            }
            1.0
        }
        _ => 1.0,
    }
}

fn terminar(mut base: Chart, mut notas: Vec<Nota>) -> Chart {
    notas.sort_by(|a, b| {
        a.t
            .partial_cmp(&b.t)
            .unwrap_or(std::cmp::Ordering::Equal)
            .then_with(|| a.lane.cmp(&b.lane))
    });
    let duracion = notas
        .iter()
        .map(Nota::fin)
        .fold(0.0_f64, f64::max);
    base.notas = notas;
    base.duracion = duracion;
    base
}

fn leer_v2(json: &Value, dificultad: &str) -> Result<Chart> {
    let notes = json
        .get("notes")
        .and_then(|n| n.as_object())
        .ok_or_else(|| Error::Chart("El chart v2 no tiene 'notes'.".into()))?;

    let mut difs: Vec<String> = DIFICULTADES
        .iter()
        .filter(|d| notes.get(**d).and_then(|v| v.as_array()).is_some())
        .map(|d| (*d).to_string())
        .collect();
    let extra: Vec<String> = notes
        .iter()
        .filter(|(k, v)| v.is_array() && !difs.iter().any(|d| d == *k))
        .map(|(k, _)| k.clone())
        .collect();
    difs.extend(extra);

    if difs.is_empty() {
        return Err(Error::Chart("El chart no tiene ninguna dificultad.".into()));
    }

    let dif = if difs.iter().any(|d| d == dificultad) {
        dificultad.to_string()
    } else {
        difs[0].clone()
    };

    let mut notas = Vec::new();
    if let Some(arr) = notes.get(&dif).and_then(|v| v.as_array()) {
        for n in arr {
            let d = num(n.get("d"), -1.0).trunc() as i32;
            let t = num(n.get("t"), f64::NAN);
            if !t.is_finite() || !(0..=7).contains(&d) {
                continue;
            }
            notas.push(Nota {
                t,
                lane: (d.rem_euclid(4)) as u8,
                l: num(n.get("l"), 0.0).max(0.0),
                lado: Lado::desde_direccion_v2(d),
            });
        }
    }

    let titulo = json
        .get("titulo")
        .and_then(|v| v.as_str())
        .or_else(|| {
            json.get("metadata")
                .and_then(|m| m.get("songName"))
                .and_then(|v| v.as_str())
        })
        .unwrap_or("Sin título")
        .to_string();

    let bpm = {
        let directo = json.get("bpm");
        let meta = json.get("metadata").and_then(|m| m.get("bpm"));
        num(directo.or(meta), 120.0)
    };

    Ok(terminar(
        Chart {
            titulo,
            bpm,
            velocidad: velocidad_v2(json.get("scrollSpeed"), &dif),
            dificultad: dif,
            dificultades: difs,
            formato: FormatoChart::V2,
            notas: Vec::new(),
            duracion: 0.0,
        },
        notas,
    ))
}

fn leer_clasico(json: &Value, dificultad: &str) -> Result<Chart> {
    let s = json
        .get("song")
        .filter(|v| v.is_object())
        .unwrap_or(json);
    let sections = s
        .get("notes")
        .and_then(|n| n.as_array())
        .ok_or_else(|| Error::Chart("El chart clásico no tiene secciones en 'notes'.".into()))?;

    let mut notas = Vec::new();
    for sec in sections {
        let Some(section_notes) = sec.get("sectionNotes").and_then(|v| v.as_array()) else {
            continue;
        };
        let must_hit = sec
            .get("mustHitSection")
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        for n in section_notes {
            let Some(arr) = n.as_array() else {
                continue;
            };
            let t = num(arr.first(), f64::NAN);
            let d = num(arr.get(1), -1.0).trunc() as i32;
            if !t.is_finite() || !(0..=7).contains(&d) {
                continue; // d = -1 son eventos de Psych
            }
            let de_jugador = if must_hit { d < 4 } else { d >= 4 };
            notas.push(Nota {
                t,
                lane: (d.rem_euclid(4)) as u8,
                l: num(arr.get(2), 0.0).max(0.0),
                lado: if de_jugador {
                    Lado::Jugador
                } else {
                    Lado::Rival
                },
            });
        }
    }

    let titulo = s
        .get("song")
        .and_then(|v| v.as_str())
        .or_else(|| s.get("songName").and_then(|v| v.as_str()))
        .unwrap_or("Sin título")
        .to_string();

    Ok(terminar(
        Chart {
            titulo,
            bpm: num(s.get("bpm"), 120.0),
            velocidad: num(s.get("speed"), 1.0),
            dificultad: dificultad.to_string(),
            dificultades: vec![dificultad.to_string()],
            formato: FormatoChart::Clasico,
            notas: Vec::new(),
            duracion: 0.0,
        },
        notas,
    ))
}

/// Lee un chart JSON (v2 o clásico/Psych) y lo normaliza.
pub fn leer_chart(json: &Value, dificultad: &str) -> Result<Chart> {
    match detectar_formato(json) {
        Some(FormatoChart::V2) => leer_v2(json, dificultad),
        Some(FormatoChart::Clasico) => leer_clasico(json, dificultad),
        None => Err(Error::Chart(
            "No reconozco este chart: falta 'notes'.".into(),
        )),
    }
}

/// Lee un chart desde texto JSON.
pub fn leer_chart_str(texto: &str, dificultad: &str) -> Result<Chart> {
    let json: Value = serde_json::from_str(texto)?;
    leer_chart(&json, dificultad)
}

/// Lee un chart desde bytes UTF-8.
pub fn leer_chart_bytes(bytes: &[u8], dificultad: &str) -> Result<Chart> {
    let json: Value = serde_json::from_slice(bytes)?;
    leer_chart(&json, dificultad)
}
