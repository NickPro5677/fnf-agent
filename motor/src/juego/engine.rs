//! Motor de partida: tiempo de canción, pulsaciones y juicios.
//!
//! Espejo de `web/motor/juego.js`. No dibuja ni reproduce audio.

use crate::chart::{Chart, Lado, Nota};
use crate::constantes::{
    COLA_FINAL, COMBO_EXTRA, MARGEN_SOLTAR_HOLD, PUNTOS, VENTANAS, VIDA, VIDA_INICIAL,
};
use crate::juego::judge::{juzgar, letra, precision, Contadores, Juicio};

/// Estado de una nota en partida.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum EstadoNota {
    Espera,
    Hold,
    Hecha,
    Fallo,
    Rival,
}

/// Nota con estado de partida.
#[derive(Debug, Clone)]
pub struct NotaEnJuego {
    pub id: usize,
    pub t: f64,
    pub lane: u8,
    pub l: f64,
    pub lado: Lado,
    /// Si cuenta para score / miss (jugador, o ambos lados).
    pub cuenta: bool,
    pub estado: EstadoNota,
    pub fin_hold: Option<f64>,
}

impl NotaEnJuego {
    fn desde(n: &Nota, id: usize, ambos_lados: bool) -> Self {
        Self {
            id,
            t: n.t,
            lane: n.lane,
            l: n.l,
            lado: n.lado,
            cuenta: ambos_lados || n.lado == Lado::Jugador,
            estado: EstadoNota::Espera,
            fin_hold: None,
        }
    }
}

/// Resultado final de la partida.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Resultado {
    Victoria,
    Derrota,
}

impl Resultado {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Victoria => "victoria",
            Self::Derrota => "derrota",
        }
    }
}

/// Evento emitido por el motor.
#[derive(Debug, Clone, PartialEq)]
pub enum Evento {
    Juicio {
        juicio: Juicio,
        lane: u8,
        /// `None` si el miss fue por no pulsar.
        desfase: Option<i32>,
        nota: usize,
        hold_roto: bool,
    },
    Hold {
        ok: bool,
        lane: u8,
        nota: usize,
    },
    Rival {
        lane: u8,
        nota: usize,
    },
    Fin {
        resultado: Resultado,
    },
}

/// Resumen al terminar (o a demanda).
#[derive(Debug, Clone, PartialEq)]
pub struct Resumen {
    pub resultado: Option<Resultado>,
    pub puntos: i32,
    pub precision: f64,
    pub combo: u32,
    pub combo_max: u32,
    pub juicios: Contadores,
    pub total: usize,
    pub letra: &'static str,
    pub full_combo: bool,
}

/// Opciones al crear una partida.
#[derive(Debug, Clone, Copy, Default)]
pub struct OpcionesJuego {
    /// Si true, las notas del rival también son jugables (`sides=both`).
    pub ambos_lados: bool,
}

/// Partida en curso.
#[derive(Debug, Clone)]
pub struct Juego {
    pub chart: Chart,
    pub notas: Vec<NotaEnJuego>,
    /// Índices en `notas` de las jugables (ordenadas por t).
    jugables: Vec<usize>,
    pub fin: f64,
    pub t: f64,
    pub vida: f64,
    pub puntos: i32,
    pub combo: u32,
    pub combo_max: u32,
    pub j: Contadores,
    pub teclas: [bool; 4],
    pub resultado: Option<Resultado>,
    i_activo: usize,
    i_jugable: usize,
    i_dibujo: usize,
}

fn terminada_para_actualizar(e: EstadoNota) -> bool {
    matches!(
        e,
        EstadoNota::Hecha | EstadoNota::Fallo | EstadoNota::Rival
    )
}

impl Juego {
    pub fn nuevo(chart: Chart, opts: OpcionesJuego) -> Self {
        let notas: Vec<NotaEnJuego> = chart
            .notas
            .iter()
            .enumerate()
            .map(|(id, n)| NotaEnJuego::desde(n, id, opts.ambos_lados))
            .collect();
        let jugables: Vec<usize> = notas
            .iter()
            .filter(|n| n.cuenta)
            .map(|n| n.id)
            .collect();
        let fin = chart.duracion + COLA_FINAL;
        let mut juego = Self {
            chart,
            notas,
            jugables,
            fin,
            t: 0.0,
            vida: VIDA_INICIAL,
            puntos: 0,
            combo: 0,
            combo_max: 0,
            j: Contadores::default(),
            teclas: [false; 4],
            resultado: None,
            i_activo: 0,
            i_jugable: 0,
            i_dibujo: 0,
        };
        juego.reiniciar();
        juego
    }

    pub fn reiniciar(&mut self) {
        for n in &mut self.notas {
            n.estado = EstadoNota::Espera;
            n.fin_hold = None;
        }
        self.t = 0.0;
        self.vida = VIDA_INICIAL;
        self.puntos = 0;
        self.combo = 0;
        self.combo_max = 0;
        self.j = Contadores::default();
        self.teclas = [false; 4];
        self.resultado = None;
        self.i_activo = 0;
        self.i_jugable = 0;
        self.i_dibujo = 0;
    }

    pub fn total_jugables(&self) -> usize {
        self.jugables.len()
    }

    fn acierto(&mut self, tipo: Juicio) {
        self.combo += 1;
        self.combo_max = self.combo_max.max(self.combo);
        let (base, extra) = match tipo {
            Juicio::Sick => (PUNTOS.sick, COMBO_EXTRA.sick),
            Juicio::Good => (PUNTOS.good, COMBO_EXTRA.good),
            Juicio::Bad => (PUNTOS.bad, COMBO_EXTRA.bad),
            Juicio::Miss => return,
        };
        self.puntos += base + extra * self.combo as i32;
        let curacion = match tipo {
            Juicio::Sick => VIDA.sick,
            Juicio::Good => VIDA.good,
            Juicio::Bad => VIDA.bad,
            Juicio::Miss => 0.0,
        };
        self.vida = (self.vida + curacion).min(1.0);
        self.j.incrementar(tipo);
    }

    fn fallo(&mut self, castigo: f64) {
        self.combo = 0;
        self.vida = (self.vida - castigo).max(0.0);
        self.j.incrementar(Juicio::Miss);
    }

    fn avanzar_cursores(&mut self) {
        while self.i_activo < self.notas.len()
            && terminada_para_actualizar(self.notas[self.i_activo].estado)
        {
            self.i_activo += 1;
        }
        while self.i_jugable < self.jugables.len() {
            let e = self.notas[self.jugables[self.i_jugable]].estado;
            if matches!(e, EstadoNota::Hecha | EstadoNota::Fallo) {
                self.i_jugable += 1;
            } else {
                break;
            }
        }
        while self.i_dibujo < self.notas.len()
            && self.notas[self.i_dibujo].estado == EstadoNota::Hecha
        {
            self.i_dibujo += 1;
        }
    }

    /// Pulsar un carril en el tiempo `t` (ms de canción).
    pub fn presionar(&mut self, lane: u8, t: f64) -> Option<Evento> {
        if self.resultado.is_some() {
            return None;
        }
        if lane > 3 {
            return None;
        }
        self.teclas[lane as usize] = true;
        self.avanzar_cursores();

        let mut nota_idx: Option<usize> = None;
        for i in self.i_jugable..self.jugables.len() {
            let id = self.jugables[i];
            let n = &self.notas[id];
            if n.estado != EstadoNota::Espera {
                continue;
            }
            if n.t - t > VENTANAS.miss {
                break;
            }
            if n.lane != lane {
                continue;
            }
            if (t - n.t).abs() <= VENTANAS.miss {
                nota_idx = Some(id);
                break;
            }
        }

        let Some(id) = nota_idx else {
            return None; // ghost tapping
        };

        let desfase = t - self.notas[id].t;
        if let Some(tipo) = juzgar(desfase) {
            self.acierto(tipo);
            if self.notas[id].l > 0.0 {
                self.notas[id].estado = EstadoNota::Hold;
                self.notas[id].fin_hold = Some(self.notas[id].t + self.notas[id].l);
            } else {
                self.notas[id].estado = EstadoNota::Hecha;
            }
            self.avanzar_cursores();
            return Some(Evento::Juicio {
                juicio: tipo,
                lane,
                desfase: Some(desfase.round() as i32),
                nota: id,
                hold_roto: false,
            });
        }

        if desfase > 0.0 {
            self.notas[id].estado = EstadoNota::Fallo;
            self.fallo(VIDA.miss);
            self.avanzar_cursores();
            return Some(Evento::Juicio {
                juicio: Juicio::Miss,
                lane,
                desfase: Some(desfase.round() as i32),
                nota: id,
                hold_roto: false,
            });
        }
        None // demasiado temprano
    }

    /// Soltar un carril. Puede completar o romper holds.
    pub fn soltar(&mut self, lane: u8, t: f64) -> Vec<Evento> {
        if lane > 3 {
            return Vec::new();
        }
        self.teclas[lane as usize] = false;
        let mut eventos = Vec::new();

        for i in self.i_jugable..self.jugables.len() {
            let id = self.jugables[i];
            let n = &self.notas[id];
            if n.estado == EstadoNota::Espera && n.t - t > VENTANAS.miss {
                break;
            }
            if n.estado == EstadoNota::Hold && n.lane == lane {
                let fin = n.fin_hold.unwrap_or(n.t);
                if t >= fin - MARGEN_SOLTAR_HOLD {
                    self.notas[id].estado = EstadoNota::Hecha;
                    self.puntos += PUNTOS.sustain;
                    eventos.push(Evento::Hold {
                        ok: true,
                        lane,
                        nota: id,
                    });
                } else {
                    self.notas[id].estado = EstadoNota::Fallo;
                    self.fallo(VIDA.hold_roto);
                    eventos.push(Evento::Juicio {
                        juicio: Juicio::Miss,
                        lane,
                        desfase: Some(0),
                        nota: id,
                        hold_roto: true,
                    });
                }
            }
        }
        if !eventos.is_empty() {
            self.avanzar_cursores();
        }
        eventos
    }

    /// Avanza el tiempo de canción. Emite misses por timeout, rival hits y fin.
    pub fn actualizar(&mut self, t: f64) -> Vec<Evento> {
        let mut eventos = Vec::new();
        if self.resultado.is_some() {
            return eventos;
        }
        self.t = t;
        self.avanzar_cursores();

        let len = self.notas.len();
        for i in self.i_activo..len {
            let cuenta = self.notas[i].cuenta;
            let estado = self.notas[i].estado;
            let nt = self.notas[i].t;
            let lane = self.notas[i].lane;
            let fin_hold = self.notas[i].fin_hold;

            if !cuenta {
                if estado == EstadoNota::Espera {
                    if t >= nt {
                        self.notas[i].estado = EstadoNota::Rival;
                        eventos.push(Evento::Rival { lane, nota: i });
                    } else {
                        break;
                    }
                }
                continue;
            }

            if estado == EstadoNota::Hold {
                if let Some(fin) = fin_hold {
                    if t >= fin {
                        self.notas[i].estado = EstadoNota::Hecha;
                        self.puntos += PUNTOS.sustain;
                        eventos.push(Evento::Hold {
                            ok: true,
                            lane,
                            nota: i,
                        });
                    }
                }
            } else if estado == EstadoNota::Espera {
                if t - nt > VENTANAS.miss {
                    self.notas[i].estado = EstadoNota::Fallo;
                    self.fallo(VIDA.miss);
                    eventos.push(Evento::Juicio {
                        juicio: Juicio::Miss,
                        lane,
                        desfase: None,
                        nota: i,
                        hold_roto: false,
                    });
                } else if nt - t > VENTANAS.miss {
                    break;
                }
            }
        }

        self.avanzar_cursores();
        if self.vida <= 0.0 {
            self.resultado = Some(Resultado::Derrota);
        } else if t > self.fin {
            self.resultado = Some(Resultado::Victoria);
        }
        if let Some(r) = self.resultado {
            eventos.push(Evento::Fin { resultado: r });
        }
        eventos
    }

    pub fn precision(&self) -> f64 {
        precision(&self.j)
    }

    pub fn resumen(&self) -> Resumen {
        let acc = self.precision();
        Resumen {
            resultado: self.resultado,
            puntos: self.puntos,
            precision: acc,
            combo: self.combo,
            combo_max: self.combo_max,
            juicios: self.j,
            total: self.jugables.len(),
            letra: letra(acc, self.j.miss),
            full_combo: self.j.miss == 0 && self.combo_max as usize == self.jugables.len(),
        }
    }

    /// Cursores internos (para tests / depuración).
    pub fn cursores(&self) -> (usize, usize, usize) {
        (self.i_activo, self.i_jugable, self.i_dibujo)
    }
}
