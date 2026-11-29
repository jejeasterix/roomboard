//! Lecteur d'expressions de la calculatrice (OH46, DA-2) : + − × ÷ (et + - * /), parenthèses, `%` (÷ 100), racine `√`,
//! puissance `^` ; descente récursive sur `f64`, sans dépendance ni `eval` ; servira au traceur (M15). Virgule ou point
//! décimal ; blancs ignorés. −2^2 = −4 ; 2^−1 = 0,5 ; √9^2 = (√9)^2 ; multiplication sous-entendue devant `(` et `√`, et
//! d'un nombre après `)` (« 2√9 » = 6, « (2)3 » = 6).
pub const MAX_CHARS: usize = 256;

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum ExprError { Empty, Incomplete, UnclosedParen, StrayParen, DivByZero, NegativeRoot, TooBig, BadPower, UnknownSign(char), TooLong }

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

pub fn evaluate(_src: &str) -> Result<f64, ExprError> {
    Err(ExprError::Empty)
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
}
