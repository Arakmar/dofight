//! A line of text read in an image (by the platform's OCR: Windows OCR, or Vision on macOS), its box in image pixels.

use serde::Serialize;

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct OcrLine {
    pub text: String,
    pub x: i32,
    pub y: i32,
    pub w: i32,
    pub h: i32,
}

/// Which of Windows' OCR readers Dofight uses, from the language tags Windows has a reader for (`available`) and the
/// player's own languages in their order (`user`). French and English readers only: the French one and the English
/// one both read every fixture right (measured 2026-12-13, 15 checks each); another language's reader was never
/// measured. The player's order first, so a player who put English first gets the English reader; then any French
/// or English reader Windows has, French first. Before 1.24.2 only fr-FR was accepted, and a French Windows without
/// the French reader (a component installed apart from the language) could not read at all.
pub fn pick_ocr_language(user: &[String], available: &[String]) -> Option<String> {
    let ours = |tag: &str| {
        let t = tag.to_ascii_lowercase();
        t == "fr" || t.starts_with("fr-") || t == "en" || t.starts_with("en-")
    };
    let same = |a: &str, b: &str| a.eq_ignore_ascii_case(b);
    let primary = |tag: &str| tag.split('-').next().unwrap_or("").to_ascii_lowercase();
    for u in user.iter().filter(|u| ours(u)) {
        if let Some(a) = available.iter().find(|a| same(a, u)) {
            return Some(a.clone());
        }
        if let Some(a) = available.iter().find(|a| primary(a) == primary(u)) {
            return Some(a.clone());
        }
    }
    let french = available.iter().find(|a| primary(a) == "fr");
    let english = available.iter().find(|a| primary(a) == "en");
    french.or(english).cloned()
}

/// The reader Dofight offers to install when Windows has none it can use: the one for the interface's language
/// (`fr` or `en`), anything else being French. Only these two names ever go into the install command.
pub fn ocr_capability(ui_lang: &str) -> &'static str {
    if ui_lang == "en" { "Language.OCR~~~en-US~0.0.1.0" } else { "Language.OCR~~~fr-FR~0.0.1.0" }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn v(tags: &[&str]) -> Vec<String> {
        tags.iter().map(|t| t.to_string()).collect()
    }

    #[test]
    fn a_french_windows_without_the_french_reader_uses_the_english_one() {
        // the player of 2026-12-13: French and English (United States) in Windows, no French OCR reader
        assert_eq!(pick_ocr_language(&v(&["fr-FR", "en-US"]), &v(&["en-US"])).as_deref(), Some("en-US"));
    }

    #[test]
    fn the_players_own_order_comes_first() {
        assert_eq!(pick_ocr_language(&v(&["en-GB", "fr-FR"]), &v(&["fr-FR", "en-GB"])).as_deref(), Some("en-GB"));
        assert_eq!(pick_ocr_language(&v(&["fr-FR", "en-US"]), &v(&["en-US", "fr-FR"])).as_deref(), Some("fr-FR"));
    }

    #[test]
    fn a_reader_of_the_same_language_from_another_country_will_do() {
        assert_eq!(pick_ocr_language(&v(&["fr-BE"]), &v(&["fr-FR"])).as_deref(), Some("fr-FR"));
    }

    #[test]
    fn other_languages_are_skipped_and_french_comes_before_english_when_the_player_has_neither() {
        assert_eq!(pick_ocr_language(&v(&["de-DE"]), &v(&["de-DE", "en-US", "fr-FR"])).as_deref(), Some("fr-FR"));
        assert_eq!(pick_ocr_language(&v(&["de-DE"]), &v(&["de-DE", "en-US"])).as_deref(), Some("en-US"));
    }

    #[test]
    fn no_french_or_english_reader_is_none() {
        assert_eq!(pick_ocr_language(&v(&["fr-FR"]), &v(&["de-DE"])), None);
        assert_eq!(pick_ocr_language(&v(&["fr-FR"]), &[]), None);
    }

    #[test]
    fn only_two_capabilities_can_be_installed() {
        assert_eq!(ocr_capability("en"), "Language.OCR~~~en-US~0.0.1.0");
        assert_eq!(ocr_capability("fr"), "Language.OCR~~~fr-FR~0.0.1.0");
        assert_eq!(ocr_capability("x'; rm"), "Language.OCR~~~fr-FR~0.0.1.0");
    }
}
