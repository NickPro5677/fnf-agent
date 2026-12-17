//! Juicios, precisión y letra de calificación.

use crate::constantes::VENTANAS;

/// Tipo de juicio de una nota.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Juicio {
    Sick,
    Good,
    Bad,
    Miss,
}

impl Juicio {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Sick => "sick",
            Self::Good => "good",
            Self::Bad => "bad",
            Self::Miss => "miss",
        }
    }
}

/// Contadores de juicios.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct Contadores {
    pub sick: u32,
    pub good: u32,
    pub bad: u32,
    pub miss: u32,
}

impl Contadores {
    pub fn total(&self) -> u32 {
        self.sick + self.good + self.bad + self.miss
    }

    pub fn incrementar(&mut self, j: Juicio) {
        match j {
            Juicio::Sick => self.sick += 1,
            Juicio::Good => self.good += 1,
            Juicio::Bad => self.bad += 1,
            Juicio::Miss => self.miss += 1,
        }
    }
}

/// Clasifica un desfase (ms, con signo) en sick/good/bad, o `None` fuera de bad.
pub fn juzgar(desfase: f64) -> Option<Juicio> {
    let d = desfase.abs();
    if d <= VENTANAS.sick {
        Some(Juicio::Sick)
    } else if d <= VENTANAS.good {
        Some(Juicio::Good)
    } else if d <= VENTANAS.bad {
        Some(Juicio::Bad)
    } else {
        None
    }
}

/// Precisión ponderada (igual que JS / Python 3.0).
pub fn precision(j: &Contadores) -> f64 {
    let total = j.total();
    if total == 0 {
        return 1.0;
    }
    (f64::from(j.sick) + 0.75 * f64::from(j.good) + 0.37 * f64::from(j.bad)) / f64::from(total)
}

/// Letra de calificación a partir de precisión y fallos.
pub fn letra(acc: f64, fallos: u32) -> &'static str {
    if fallos == 0 && acc >= 0.999 {
        "S+"
    } else if acc >= 0.95 {
        "S"
    } else if acc >= 0.9 {
        "A"
    } else if acc >= 0.8 {
        "B"
    } else if acc >= 0.7 {
        "C"
    } else {
        "D"
    }
}
