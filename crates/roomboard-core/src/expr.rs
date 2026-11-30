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

fn tokens(src: &str) -> Result<Vec<Tok>, ExprError> {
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

struct Parser {
    toks: Vec<Tok>,
    at: usize,
}

impl Parser {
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
        loop {
            match self.peek() {
                Some(Tok::Plus) => {
                    self.at += 1;
                    v = finite(v + self.term()?)?;
                }
                Some(Tok::Minus) => {
                    self.at += 1;
                    v = finite(v - self.term()?)?;
                }
                _ => return Ok(v),
            }
        }
    }
    fn term(&mut self) -> Result<f64, ExprError> {
        let mut v = self.unary()?;
        loop {
            match self.peek() {
                Some(Tok::Times) => {
                    self.at += 1;
                    v = finite(v * self.unary()?)?;
                }
                Some(Tok::Divide) => {
                    self.at += 1;
                    let d = self.unary()?;
                    if d == 0.0 {
                        return Err(ExprError::DivByZero);
                    }
                    v = finite(v / d)?;
                }
                Some(Tok::Open | Tok::Root) => v = finite(v * self.power()?)?,
                Some(Tok::Num(_)) if self.after_close() => v = finite(v * self.power()?)?,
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
        if r.is_nan() || (base == 0.0 && exp < 0.0) {
            return Err(ExprError::BadPower);
        }
        finite(r)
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
                    return Err(ExprError::NegativeRoot);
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
    let toks = tokens(src)?;
    if toks.is_empty() {
        return Err(ExprError::Empty);
    }
    let mut p = Parser { toks, at: 0 };
    let v = p.expr()?;
    match p.peek() {
        None => Ok(if v == 0.0 { 0.0 } else { v }),
        Some(Tok::Close) => Err(ExprError::StrayParen),
        Some(_) => Err(ExprError::Incomplete),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ok(s: &str) -> f64 {
        evaluate(s).unwrap_or_else(|e| panic!("{s:?} : {e:?}"))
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
}
