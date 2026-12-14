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

/// The log's line when Windows gives Dofight no reader: the readers it listed (or the error it gave instead of a
/// list), the player's Windows languages, and what it answered when each reader was then asked for by name. A player
/// had both readers installed and still « readers: none » (2026-12-14): the line has to tell those cases apart.
pub fn no_reader_message(listed: &Result<Vec<String>, String>, user: &[String], by_name: &[(&str, String)]) -> String {
    let join = |l: &[String]| if l.is_empty() { "none".to_string() } else { l.join(", ") };
    let mut parts = vec![
        match listed {
            Ok(l) => format!("readers: {}", join(l)),
            Err(e) => format!("readers: error {e}"),
        },
        format!("Windows languages: {}", join(user)),
    ];
    parts.extend(by_name.iter().map(|(tag, answer)| format!("{tag}: {answer}")));
    format!("no French or English OCR reader in Windows ({})", parts.join("; "))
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
    fn the_log_says_what_windows_answered_not_just_none() {
        // the player of 2026-12-14: both readers installed, Windows lists none and says neither is supported;
        // « readers: none » alone could not tell an empty list from an error
        let by_name = [("fr-FR", "not supported".to_string()), ("en-US", "not supported".to_string())];
        assert_eq!(
            no_reader_message(&Ok(vec![]), &v(&["fr-FR", "en-US"]), &by_name),
            "no French or English OCR reader in Windows (readers: none; Windows languages: fr-FR, en-US; \
             fr-FR: not supported; en-US: not supported)"
        );
        assert_eq!(
            no_reader_message(&Err("0x80070005 Access is denied.".into()), &[], &[]),
            "no French or English OCR reader in Windows (readers: error 0x80070005 Access is denied.; \
             Windows languages: none)"
        );
        assert_eq!(
            no_reader_message(&Ok(v(&["de-DE"])), &v(&["de-DE"]), &[]),
            "no French or English OCR reader in Windows (readers: de-DE; Windows languages: de-DE)"
        );
    }

    #[test]
    fn only_two_capabilities_can_be_installed() {
        assert_eq!(ocr_capability("en"), "Language.OCR~~~en-US~0.0.1.0");
        assert_eq!(ocr_capability("fr"), "Language.OCR~~~fr-FR~0.0.1.0");
        assert_eq!(ocr_capability("x'; rm"), "Language.OCR~~~fr-FR~0.0.1.0");
    }
}
