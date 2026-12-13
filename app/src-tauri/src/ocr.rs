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
/// player's own languages in their order (`user`). French first whenever Windows has a French reader: it is the one
/// every fixture was tuned on, so a player who read fine before 1.24.2 keeps exactly the same reader. English only
/// when there is no French one: it read all 15 fixture checks too (measured 2026-12-13), but no accented name nor
/// English-client capture was measured with it (TODO). Another language's reader is never used. Within a language,
/// the tag closest to the player's own (fr-BE before fr-FR for a Belgian player).
pub fn pick_ocr_language(user: &[String], available: &[String]) -> Option<String> {
    let primary = |tag: &str| tag.split('-').next().unwrap_or("").to_ascii_lowercase();
    for lang in ["fr", "en"] {
        let readers: Vec<&String> = available.iter().filter(|a| primary(a) == lang).collect();
        if readers.is_empty() {
            continue;
        }
        let mine = user.iter().find_map(|u| readers.iter().find(|a| a.eq_ignore_ascii_case(u)));
        return Some(mine.unwrap_or(&readers[0]).to_string());
    }
    None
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
    fn french_first_whenever_windows_has_it_whatever_the_players_order() {
        // a player with English Windows who added French, as Dofight asked before 1.24.2, keeps the French reader
        assert_eq!(pick_ocr_language(&v(&["en-GB", "fr-FR"]), &v(&["fr-FR", "en-GB"])).as_deref(), Some("fr-FR"));
        assert_eq!(pick_ocr_language(&v(&["en-US"]), &v(&["en-US", "fr-FR"])).as_deref(), Some("fr-FR"));
    }

    #[test]
    fn within_a_language_the_players_own_country_comes_first() {
        assert_eq!(pick_ocr_language(&v(&["fr-BE"]), &v(&["fr-FR", "fr-BE"])).as_deref(), Some("fr-BE"));
        assert_eq!(pick_ocr_language(&v(&["en-GB"]), &v(&["en-US", "en-GB"])).as_deref(), Some("en-GB"));
    }

    #[test]
    fn a_reader_of_the_same_language_from_another_country_will_do() {
        assert_eq!(pick_ocr_language(&v(&["fr-BE"]), &v(&["fr-FR"])).as_deref(), Some("fr-FR"));
    }

    #[test]
    fn other_languages_are_skipped() {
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
