//! Lecteur d'expressions de la calculatrice (OH46, DA-2) : + − × ÷ (et + - * /), parenthèses, `%` (÷ 100), racine `√`,
//! puissance `^` ; descente récursive sur `f64`, sans dépendance ni `eval` ; servira au traceur (M15). Virgule ou point
//! décimal ; blancs ignorés. −2^2 = −4 ; 2^−1 = 0,5 ; √9^2 = (√9)^2 ; multiplication sous-entendue devant `(` et `√`, et
//! d'un nombre après `)` (« 2√9 » = 6, « (2)3 » = 6).
pub const MAX_CHARS: usize = 256;

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum ExprError {
    Empty,
    Incomplete,
    UnclosedParen,
    StrayParen,
    DivByZero,
    NegativeRoot,
    TooBig,
    BadPower,
    UnknownSign(char),
    TooLong,
}

impl ExprError {
    /// Code lu par la page (`apps/web/src/core/calculator.ts`).
    pub fn code(&self) -> String {
        match self {
            ExprError::Empty => "empty".into(),
            ExprError::Incomplete => "incomplete".into(),
            ExprError::UnclosedParen => "unclosed-paren".into(),
            ExprError::StrayParen => "stray-paren".into(),
            ExprError::DivByZero => "div-by-zero".into(),
            ExprError::NegativeRoot => "negative-root".into(),
            ExprError::TooBig => "too-big".into(),
            ExprError::BadPower => "bad-power".into(),
            ExprError::UnknownSign(c) => format!("unknown-sign:{c}"),
            ExprError::TooLong => "too-long".into(),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq)]
enum Tok {
    Num(f64),
    Plus,
    Minus,
    Times,
    Divide,
    Power,
    Percent,
    Root,
    Open,
    Close,
    /// OK16 (M15) : la variable `x` du traceur (jamais lue par la calculatrice).
    X,
}

fn finite(v: f64) -> Result<f64, ExprError> {
    if v.is_finite() {
        Ok(v)
    } else {
        Err(ExprError::TooBig)
    }
}

/// Nombre commençant en `chars[start]` : chiffres et au plus un séparateur (`,` ou `.`) ; valeur et indice suivant.
fn number(chars: &[char], start: usize) -> Result<(f64, usize), ExprError> {
    // OH46 (taille Wasm) : lecture à la main, sans `str::parse::<f64>` (environ 20 Ko de module en moins). Les chiffres
    // forment un entier exact jusqu'à 2^53, divisé une seule fois par 10^k (exact jusqu'à k = 22) : arrondi correct pour
    // les nombres de 15 chiffres significatifs au plus, ceux d'une calculatrice de classe.
    let mut mantissa = 0.0_f64;
    let mut decimals = 0_i32;
    let mut digits = false;
    let mut sep = None;
    let mut i = start;
    while let Some(&c) = chars.get(i) {
        if let Some(d) = c.to_digit(10) {
            mantissa = mantissa * 10.0 + f64::from(d);
            digits = true;
            if sep.is_some() {
                decimals += 1;
            }
        } else if c == '.' || c == ',' {
            if sep.is_some() {
                return Err(ExprError::UnknownSign(c));
            }
            sep = Some(c);
        } else {
            break;
        }
        i += 1;
    }
    if !digits {
        return Err(ExprError::UnknownSign(sep.unwrap_or(',')));
    }
    let mut v = mantissa;
    let mut k = decimals;
    while k > 22 {
        v /= 1e22;
        k -= 22;
    }
    v /= 10_f64.powi(k);
    Ok((finite(v)?, i))
}

/// `var` : traceur (M15), `x` et les exposants `²` `³` sont lus ; la calculatrice les refuse comme avant.
fn tokens(src: &str, var: bool) -> Result<Vec<Tok>, ExprError> {
    let chars: Vec<char> = src.chars().filter(|c| !c.is_whitespace()).collect();
    let mut out = Vec::new();
    let mut i = 0;
    while let Some(&c) = chars.get(i) {
        if c.is_ascii_digit() || c == '.' || c == ',' {
            let (v, next) = number(&chars, i)?;
            out.push(Tok::Num(v));
            i = next;
            continue;
        }
        if var && matches!(c, 'x' | 'X' | '²' | '³') {
            let digit = |c: Option<&char>| match c {
                Some('²') => Some(2.0),
                Some('³') => Some(3.0),
                _ => None,
            };
            if let Some(mut n) = digit(Some(&c)) {
                // Exposants accolés : un seul nombre (`x²³` est x puissance 23).
                while let Some(d) = digit(chars.get(i + 1)) {
                    n = n * 10.0 + d;
                    i += 1;
                }
                out.extend([Tok::Power, Tok::Num(n)]);
            } else {
                out.push(Tok::X);
            }
            i += 1;
            continue;
        }
        out.push(match c {
            '+' => Tok::Plus,
            '-' | '−' => Tok::Minus,
            '*' | '×' => Tok::Times,
            '/' | '÷' => Tok::Divide,
            '^' => Tok::Power,
            '%' => Tok::Percent,
            '√' => Tok::Root,
            '(' => Tok::Open,
            ')' => Tok::Close,
            other => return Err(ExprError::UnknownSign(other)),
        });
        i += 1;
    }
    Ok(out)
}

struct Parser<'a> {
    toks: &'a [Tok],
    at: usize,
    /// Valeur de `x` (traceur) ; la calculatrice n'a jamais de `Tok::X`.
    x: f64,
    /// Traceur : une valeur impossible (division par zéro, racine d'un négatif, trop grand) vaut NaN, une coupure de la
    /// courbe ; la calculatrice garde ses erreurs.
    lenient: bool,
}

impl Parser<'_> {
    fn fail(&self, e: ExprError) -> Result<f64, ExprError> {
        if self.lenient {
            Ok(f64::NAN)
        } else {
            Err(e)
        }
    }
    fn fin(&self, v: f64) -> Result<f64, ExprError> {
        if v.is_finite() || (v.is_nan() && self.lenient) {
            Ok(v)
        } else {
            self.fail(ExprError::TooBig)
        }
    }
    fn peek(&self) -> Option<Tok> {
        self.toks.get(self.at).copied()
    }
    fn bump(&mut self) -> Option<Tok> {
        let t = self.peek();
        self.at += 1;
        t
    }
    fn after_close(&self) -> bool {
        matches!(
            self.at.checked_sub(1).and_then(|i| self.toks.get(i)),
            Some(Tok::Close)
        )
    }
    fn expr(&mut self) -> Result<f64, ExprError> {
        let mut v = self.term()?;
        // OS5 (R2-1) : plus grand terme de la somme ; un résultat de l'ordre de son arrondi (« 0,1 + 0,2 − 0,3 ») vaut 0.
        // Un résultat entier n'est jamais ramené à 0 (« 10^15 + 1 − 10^15 »), sans être exact pour autant au-delà de 2^53 ;
        // la somme repart de 0 quand elle s'annule.
        let mut top = v.abs();
        loop {
            let minus = match self.peek() {
                Some(Tok::Plus) => false,
                Some(Tok::Minus) => true,
                _ => return Ok(v),
            };
            self.at += 1;
            let t = self.term()?;
            top = top.max(t.abs());
            v = self.fin(if minus { v - t } else { v + t })?;
            if v.fract() != 0.0 && v.abs() < top * 4.0 * f64::EPSILON {
                v = 0.0;
            }
            if v == 0.0 {
                top = 0.0;
            }
        }
    }
    fn term(&mut self) -> Result<f64, ExprError> {
        let mut v = self.unary()?;
        loop {
            match self.peek() {
                Some(Tok::Times) => {
                    self.at += 1;
                    let u = self.unary()?;
                    v = self.fin(v * u)?;
                }
                Some(Tok::Divide) => {
                    self.at += 1;
                    let d = self.unary()?;
                    v = if d == 0.0 {
                        self.fail(ExprError::DivByZero)?
                    } else {
                        self.fin(v / d)?
                    };
                }
                Some(Tok::Open | Tok::Root | Tok::X) => {
                    let p = self.power()?;
                    v = self.fin(v * p)?;
                }
                Some(Tok::Num(_)) if self.after_close() => {
                    let p = self.power()?;
                    v = self.fin(v * p)?;
                }
                _ => return Ok(v),
            }
        }
    }
    fn unary(&mut self) -> Result<f64, ExprError> {
        match self.peek() {
            Some(Tok::Minus) => {
                self.at += 1;
                Ok(-self.unary()?)
            }
            Some(Tok::Plus) => {
                self.at += 1;
                self.unary()
            }
            _ => self.power(),
        }
    }
    fn power(&mut self) -> Result<f64, ExprError> {
        let base = self.postfix()?;
        if self.peek() != Some(Tok::Power) {
            return Ok(base);
        }
        self.at += 1;
        let exp = self.unary()?;
        let r = base.powf(exp);
        // `NaN^0` et `1^NaN` valent 1 pour `powf` : une valeur impossible le reste (coupure de la courbe).
        if base.is_nan() || exp.is_nan() || r.is_nan() || (base == 0.0 && exp < 0.0) {
            return self.fail(ExprError::BadPower);
        }
        self.fin(r)
    }
    fn postfix(&mut self) -> Result<f64, ExprError> {
        let mut v = self.primary()?;
        while self.peek() == Some(Tok::Percent) {
            self.at += 1;
            v /= 100.0;
        }
        Ok(v)
    }
    fn primary(&mut self) -> Result<f64, ExprError> {
        match self.bump() {
            Some(Tok::Num(v)) => Ok(v),
            Some(Tok::X) => Ok(self.x),
            Some(Tok::Open) => {
                let v = self.expr()?;
                match self.bump() {
                    Some(Tok::Close) => Ok(v),
                    _ => Err(ExprError::UnclosedParen),
                }
            }
            Some(Tok::Root) => {
                let v = self.signed()?;
                if v < 0.0 {
                    return self.fail(ExprError::NegativeRoot);
                }
                Ok(v.sqrt())
            }
            _ => Err(ExprError::Incomplete),
        }
    }
    /// Opérande de `√` : signes, puis nombre, parenthèse ou racine, `%` compris.
    fn signed(&mut self) -> Result<f64, ExprError> {
        match self.peek() {
            Some(Tok::Minus) => {
                self.at += 1;
                Ok(-self.signed()?)
            }
            Some(Tok::Plus) => {
                self.at += 1;
                self.signed()
            }
            _ => self.postfix(),
        }
    }
}

/// Valeur de `src` (DA-2) ; −0 rendu 0.
pub fn evaluate(src: &str) -> Result<f64, ExprError> {
    if src.chars().count() > MAX_CHARS {
        return Err(ExprError::TooLong);
    }
    let toks = tokens(src, false)?;
    if toks.is_empty() {
        return Err(ExprError::Empty);
    }
    run(&toks, 0.0, false)
}

fn run(toks: &[Tok], x: f64, lenient: bool) -> Result<f64, ExprError> {
    let mut p = Parser {
        toks,
        at: 0,
        x,
        lenient,
    };
    let v = p.expr()?;
    match p.peek() {
        None => Ok(if v == 0.0 { 0.0 } else { v }),
        Some(Tok::Close) => Err(ExprError::StrayParen),
        Some(_) => Err(ExprError::Incomplete),
    }
}

/// OK16 (M15) : « f(x) = » ou « y = » devant l'expression, facultatif ; tout autre `=` est refusé.
fn without_name(src: &str) -> Result<&str, ExprError> {
    let Some((lhs, rhs)) = src.split_once('=') else {
        return Ok(src);
    };
    let name: Vec<char> = lhs.chars().filter(|c| !c.is_whitespace()).collect();
    let function = name.len() == 4
        && name[0].is_ascii_alphabetic()
        && name[1] == '('
        && matches!(name[2], 'x' | 'X')
        && name[3] == ')';
    if name == ['y'] || name == ['Y'] || function {
        Ok(rhs)
    } else {
        Err(ExprError::UnknownSign('='))
    }
}

/// OK16 (M15) : valeurs de l'expression en `x` pour chaque abscisse de `xs` ; une valeur impossible vaut NaN (coupure de
/// la courbe) ; une faute d'écriture est une erreur, même sans abscisse.
pub fn evaluate_at(src: &str, xs: &[f64]) -> Result<Vec<f64>, ExprError> {
    if src.chars().count() > MAX_CHARS {
        return Err(ExprError::TooLong);
    }
    let toks = tokens(without_name(src)?, true)?;
    if toks.is_empty() {
        return Err(ExprError::Empty);
    }
    run(&toks, 0.0, true)?;
    xs.iter().map(|&x| run(&toks, x, true)).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ok(s: &str) -> f64 {
        evaluate(s).unwrap_or_else(|e| panic!("{s:?} : {e:?}"))
    }

    /// OS5 (R2-1) : une somme qui devrait valoir 0 rend 0, pas le reste d'arrondi ; un petit terme écrit reste.
    #[test]
    fn cancellation_residue_is_zero() {
        for s in [
            "0,1 + 0,2 − 0,3",
            "0,3 − 0,1 − 0,2",
            "1 − 0,9 − 0,1",
            "3 × 0,1 − 0,3",
            "√2 × √2 − 2",
            "100000,1 − 100000 − 0,1",
        ] {
            assert_eq!(evaluate(s), Ok(0.0), "{s}");
        }
        for (s, v) in [
            ("1000000 + 0,00000001 − 1000000", 1e-8),
            ("1 − 0,999999999999", 1e-12),
            ("10^15 + 1 − 10^15", 1.0),
            ("3^33 − (3^33 − 7)", 7.0),
            ("1 ÷ (2^50 − (2^50 − 1))", 1.0),
            ("10^9 − 10^9 + 0,000001", 1e-6),
        ] {
            let got = evaluate(s).expect(s);
            assert!((got - v).abs() < v * 0.02, "{s} : {got}");
        }
    }

    #[test]
    fn four_operations_and_parens() {
        assert_eq!(ok("(2+3)*4"), 20.0);
        assert_eq!(ok("12 × 7"), 84.0);
        assert_eq!(ok("7 ÷ 2"), 3.5);
        assert_eq!(ok("5 − 8"), -3.0);
    }

    #[test]
    fn decimal_comma_and_point() {
        assert!((ok("0,1 + 0,2") - 0.3).abs() < 1e-12);
        assert_eq!(ok("1.5"), 1.5);
        assert_eq!(ok(".5"), 0.5);
    }

    #[test]
    fn blanks_and_thousands_ignored() {
        assert_eq!(ok("1\u{202F}024"), 1024.0);
    }

    #[test]
    fn percent_is_hundredth() {
        assert_eq!(ok("200 × 15 %"), 30.0);
        assert!((ok("50 + 10 %") - 50.1).abs() < 1e-12);
    }

    #[test]
    fn root_and_implicit_product() {
        assert_eq!(ok("√16"), 4.0);
        assert_eq!(ok("2√9"), 6.0);
        assert_eq!(ok("√9^2"), 9.0);
        assert_eq!(ok("√(9+16)"), 5.0);
        assert_eq!(ok("(2)3"), 6.0);
    }

    #[test]
    fn power_is_right_and_below_unary_minus() {
        assert_eq!(ok("2^10"), 1024.0);
        assert_eq!(ok("−2^2"), -4.0);
        assert_eq!(ok("2^−1"), 0.5);
        assert_eq!(ok("2^3^2"), 512.0);
    }

    #[test]
    fn div_by_zero() {
        assert_eq!(evaluate("1 ÷ 0"), Err(ExprError::DivByZero));
        assert_eq!(evaluate("1/(2−2)"), Err(ExprError::DivByZero));
    }

    #[test]
    fn incomplete() {
        assert_eq!(evaluate("2+"), Err(ExprError::Incomplete));
        assert_eq!(evaluate("*3"), Err(ExprError::Incomplete));
        assert_eq!(evaluate("()"), Err(ExprError::Incomplete));
    }

    #[test]
    fn parens() {
        assert_eq!(evaluate("(2"), Err(ExprError::UnclosedParen));
        assert_eq!(evaluate("2)"), Err(ExprError::StrayParen));
    }

    #[test]
    fn negative_root() {
        assert_eq!(evaluate("√−4"), Err(ExprError::NegativeRoot));
    }

    #[test]
    fn too_big_and_bad_power() {
        assert_eq!(evaluate("10^400"), Err(ExprError::TooBig));
        assert_eq!(evaluate("(−8)^(1/3)"), Err(ExprError::BadPower));
        assert_eq!(evaluate("0^−1"), Err(ExprError::BadPower));
    }

    #[test]
    fn unknown_sign_and_lengths() {
        assert_eq!(evaluate("2x3"), Err(ExprError::UnknownSign('x')));
        assert_eq!(evaluate("1,2,3"), Err(ExprError::UnknownSign(',')));
        assert_eq!(evaluate(""), Err(ExprError::Empty));
        assert_eq!(evaluate("   "), Err(ExprError::Empty));
        assert_eq!(evaluate(&"1".repeat(257)), Err(ExprError::TooLong));
        assert!(evaluate(&"1".repeat(256)).is_ok());
    }

    #[test]
    fn codes() {
        assert_eq!(ExprError::UnknownSign('x').code(), "unknown-sign:x");
        assert_eq!(ExprError::DivByZero.code(), "div-by-zero");
    }

    #[test]
    fn minus_zero_is_zero() {
        let v = ok("−0");
        assert_eq!(v, 0.0);
        assert!(!v.is_sign_negative());
    }

    #[test]
    fn hand_read_numbers_match_the_standard_reader() {
        // OH46 (taille Wasm) : la lecture à la main rend le même f64 que `str::parse` pour les nombres d'une calculatrice.
        for text in [
            "0",
            "7",
            "12",
            "0,1",
            "0,2",
            "0,3",
            "3,14159",
            "123,456",
            "2,5",
            "1000000",
            "0,000001",
            "9999999999,5",
            "1234567890123,45",
            "0,1234567890123",
        ] {
            let std: f64 = text.replace(',', ".").parse().unwrap();
            assert_eq!(ok(text), std, "{text}");
        }
    }

    // OK16 (M15) : lecteur à une variable `x` pour le traceur de courbes.
    fn at(s: &str, xs: &[f64]) -> Vec<f64> {
        evaluate_at(s, xs).unwrap_or_else(|e| panic!("{s:?} : {e:?}"))
    }
    fn same(a: &[f64], b: &[f64]) -> bool {
        a.len() == b.len()
            && a.iter()
                .zip(b)
                .all(|(x, y)| (x.is_nan() && y.is_nan()) || (x - y).abs() < 1e-12)
    }

    #[test]
    fn variable_affine_and_square() {
        assert!(same(&at("2x + 1", &[0.0, 1.0, 2.0]), &[1.0, 3.0, 5.0]));
        assert!(same(&at("x² − 3", &[0.0, 2.0]), &[-3.0, 1.0]));
        assert!(same(&at("x^2", &[3.0]), &[9.0]));
        assert!(same(&at("3x²", &[2.0]), &[12.0]));
        assert!(same(&at("-x²", &[2.0]), &[-4.0]));
        assert!(same(&at("x³ - x", &[2.0]), &[6.0]));
        assert!(same(&at("2(x+1)", &[1.0]), &[4.0]));
        assert!(same(&at("x(x−1)", &[3.0]), &[6.0]));
        assert!(same(&at("(x+1)(x-1)", &[3.0]), &[8.0]));
        assert!(same(&at("x√x", &[4.0]), &[8.0]));
        assert!(same(&at("0,5x", &[4.0]), &[2.0]));
        assert!(same(&at("X + 1", &[1.0]), &[2.0]));
    }

    #[test]
    fn variable_prefix_is_optional() {
        assert!(same(&at("f(x) = 2x + 1", &[1.0]), &[3.0]));
        assert!(same(&at("y = x²", &[3.0]), &[9.0]));
        assert!(same(&at("g (x)=x", &[5.0]), &[5.0]));
        assert!(same(&at("F(x) = x", &[5.0]), &[5.0]));
        assert!(same(&at("Y = 2x", &[1.0]), &[2.0]));
        assert_eq!(
            evaluate_at("z = x", &[1.0]),
            Err(ExprError::UnknownSign('='))
        );
        assert_eq!(
            evaluate_at("x = 2", &[1.0]),
            Err(ExprError::UnknownSign('='))
        );
    }

    #[test]
    fn variable_impossible_values_are_gaps() {
        assert!(same(&at("1/x", &[-1.0, 0.0, 1.0]), &[-1.0, f64::NAN, 1.0]));
        assert!(same(&at("√x", &[-1.0, 0.0, 4.0]), &[f64::NAN, 0.0, 2.0]));
        assert!(same(&at("x^0,5", &[-4.0]), &[f64::NAN]));
        assert!(same(&at("10^x", &[400.0]), &[f64::NAN]));
    }

    #[test]
    fn variable_syntax_errors_stay_errors() {
        assert_eq!(evaluate_at("2x +", &[1.0]), Err(ExprError::Incomplete));
        assert_eq!(evaluate_at("(x", &[1.0]), Err(ExprError::UnclosedParen));
        assert_eq!(evaluate_at("y", &[1.0]), Err(ExprError::UnknownSign('y')));
        assert_eq!(evaluate_at("", &[1.0]), Err(ExprError::Empty));
        assert_eq!(evaluate_at("1/0 + x", &[]), Ok(vec![]));
        assert_eq!(evaluate_at("x +", &[]), Err(ExprError::Incomplete));
    }

    #[test]
    fn calculator_is_unchanged_by_the_variable() {
        assert_eq!(evaluate("x"), Err(ExprError::UnknownSign('x')));
        assert_eq!(evaluate("3²"), Err(ExprError::UnknownSign('²')));
        assert_eq!(evaluate("2x"), Err(ExprError::UnknownSign('x')));
        assert_eq!(evaluate("f(x)=1"), Err(ExprError::UnknownSign('f')));
        assert_eq!(evaluate("1/0"), Err(ExprError::DivByZero));
    }

    /// R2-5 (OR90) : trois cas limites de `evaluate_at`.
    #[test]
    fn evaluate_at_edge_cases() {
        for s in ["(1/x)^0", "1^(1/x)"] {
            let v = evaluate_at(s, &[0.0]).expect(s);
            assert!(v[0].is_nan(), "{s} en 0 : {v:?}");
        }
        assert_eq!(evaluate_at("x²³", &[2.0]), Ok(vec![8_388_608.0]), "x²³");
        assert_eq!(evaluate_at("f(X) = X + 1", &[2.0]), Ok(vec![3.0]));
    }
}
