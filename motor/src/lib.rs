//! # fnf-motor
//!
//! Motor Rust dedicado a **sincronización musical** y **charteo** para FNF-Agent.
//! Es la base para cargar y validar **canciones externas** (chart + audio + offset)
//! sin acoplarse al render del navegador ni al relay.
//!
//! ## Módulos
//!
//! - [`chart`] — parsers FNF v2 / clásico·Psych y modelo interno
//! - [`sync`] — reloj musical, beats, cuantización y lookahead
//! - [`juego`] — juez (sick/good/bad/miss), holds y resultado de partida
//! - [`externo`] — manifest y validación de paquetes de canción externa
//! - [`constantes`] — ventanas y puntuación alineadas con `web/motor/`
//!
//! ## Ejemplo rápido
//!
//! ```
//! use fnf_motor::chart::leer_chart_str;
//! use fnf_motor::juego::{Juego, OpcionesJuego};
//! use fnf_motor::sync::RelojMusical;
//!
//! let raw = r#"{"version":"2.0.0","bpm":120,"notes":{"normal":[{"t":1000,"d":0}]}}"#;
//! let chart = leer_chart_str(raw, "normal").unwrap();
//! let mut reloj = RelojMusical::nuevo(chart.bpm);
//! reloj.iniciar(0.0);
//! let mut partida = Juego::nuevo(chart, OpcionesJuego::default());
//! reloj.fijar(1000.0);
//! let ev = partida.presionar(0, reloj.t());
//! assert!(ev.is_some());
//! ```

pub mod chart;
pub mod constantes;
pub mod error;
pub mod externo;
pub mod juego;
pub mod sync;

pub use error::{Error, Result};
