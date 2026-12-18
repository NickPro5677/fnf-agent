//! Lookahead de notas: útil para agentes v2 y para prep de canciones externas.

use crate::chart::{Chart, Lado, Nota};

/// Nota proyectada hacia delante desde el tiempo actual.
#[derive(Debug, Clone, PartialEq)]
pub struct NotaProxima {
    pub id: usize,
    pub lane: u8,
    pub t: f64,
    /// `t - ahora` (ms).
    pub dt: f64,
    pub l: f64,
    pub lado: Lado,
}

/// Devuelve hasta `limite` notas en la ventana `[ahora, ahora + lookahead_ms]`.
///
/// Si `solo_jugador` es true, omite notas del rival.
pub fn notas_en_ventana<'a>(
    chart: &'a Chart,
    ahora: f64,
    lookahead_ms: f64,
    solo_jugador: bool,
    limite: usize,
) -> Vec<NotaProxima> {
    let fin = ahora + lookahead_ms.max(0.0);
    let mut out = Vec::new();
    for (id, n) in chart.notas.iter().enumerate() {
        if solo_jugador && n.lado != Lado::Jugador {
            continue;
        }
        if n.t < ahora {
            continue;
        }
        if n.t > fin {
            break; // chart ordenado por t
        }
        out.push(NotaProxima {
            id,
            lane: n.lane,
            t: n.t,
            dt: n.t - ahora,
            l: n.l,
            lado: n.lado,
        });
        if out.len() >= limite {
            break;
        }
    }
    out
}

/// Busca la próxima nota jugable (lado jugador) en un carril, o `None`.
pub fn proxima_en_carril(chart: &Chart, ahora: f64, lane: u8) -> Option<&Nota> {
    chart
        .notas
        .iter()
        .find(|n| n.lado == Lado::Jugador && n.lane == lane && n.t >= ahora)
}
