//! Aide des tests par mutation (OS10), partagée par `roomboard-core` et `roomboard-formats` : hasard à graine fixe, boucle
//! bornée, octets abîmés.
//!
//! Durée bornée par test : 3 secondes et 2 000 graines. `ROOMBOARD_MUTATIONS_S=<secondes>` lève la borne des graines
//! (recherche longue). Un échec donne la graine : `ROOMBOARD_MUTATIONS_GRAINE=<n>` ne rejoue qu'elle.
use std::panic::{catch_unwind, AssertUnwindSafe};
use std::time::{Duration, Instant};

/// Une graine peut durer au plus ce temps, machine chargée comprise.
const MAX_ONE: Duration = Duration::from_secs(10);

/// Générateur xorshift64* : même suite sur toute machine, sans dépendance.
pub struct Rng(u64);

impl Rng {
    pub fn new(seed: u64) -> Rng {
        Rng((seed + 1).wrapping_mul(0x9E37_79B9_7F4A_7C15))
    }

    pub fn below(&mut self, n: usize) -> usize {
        self.0 ^= self.0 >> 12;
        self.0 ^= self.0 << 25;
        self.0 ^= self.0 >> 27;
        (self.0.wrapping_mul(0x2545_F491_4F6C_DD1D) >> 33) as usize % n.max(1)
    }

    #[allow(dead_code)] // sans appelant dans `flipchart/read.rs`
    pub fn pick<'a, T>(&mut self, items: &'a [T]) -> &'a T {
        &items[self.below(items.len())]
    }
}

/// Graines jouées par défaut : toujours les mêmes, donc le même verdict sur une machine rapide (yrs garde des contrôles de
/// développement qu'un état abîmé peut atteindre plus loin, sans effet en version de production).
const DEFAULT_SEEDS: u64 = 2000;

/// Joue `case` graine après graine jusqu'au temps permis ; panique ou lenteur : la graine est dite.
pub fn run(name: &str, case: impl Fn(&mut Rng)) {
    let var = |k: &str| std::env::var(k).ok().and_then(|v| v.parse::<u64>().ok());
    if let Some(seed) = var("ROOMBOARD_MUTATIONS_GRAINE") {
        return case(&mut Rng::new(seed));
    }
    let (limit, seeds) = match var("ROOMBOARD_MUTATIONS_S") {
        Some(s) => (s, u64::MAX),
        None => (3, DEFAULT_SEEDS),
    };
    let limit = Duration::from_secs(limit);
    let start = Instant::now();
    let mut seed = 0;
    while seed < seeds && start.elapsed() < limit {
        let t = Instant::now();
        let r = catch_unwind(AssertUnwindSafe(|| case(&mut Rng::new(seed))));
        assert!(r.is_ok(), "{name} : panique à la graine {seed}");
        assert!(
            t.elapsed() < MAX_ONE,
            "{name} : graine {seed} en {:?}",
            t.elapsed()
        );
        seed += 1;
    }
    println!("{name} : {seed} graines");
}

/// Copie de `bytes` tronquée, ou changée en 1 à 4 endroits.
pub fn mutate_bytes(bytes: &[u8], r: &mut Rng) -> Vec<u8> {
    let mut b = bytes.to_vec();
    if r.below(8) == 0 {
        b.truncate(r.below(b.len()));
        return b;
    }
    for _ in 0..1 + r.below(4) {
        if b.is_empty() {
            break;
        }
        let at = r.below(b.len());
        match r.below(4) {
            0 => b[at] = [0, 1, 0x7f, 0x80, 0xff][r.below(5)],
            1 => b[at] ^= 1 << r.below(8),
            2 => {
                b.remove(at);
            }
            _ => b.insert(at, r.below(256) as u8),
        }
    }
    b
}
