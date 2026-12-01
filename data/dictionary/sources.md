# Dictionary sources

| File | Origin | Edited by hand? |
|---|---|---|
| `source/scowl/<variant>-<level>.txt` | SCOWL via npm `wordlist-english` 1.2.1, copied by `scripts/vendorScowl.mjs` | No (vendored verbatim) |
| `source/scowl/SCOWL-Copyright.txt` | SCOWL copyright and upstream notices | No |
| `source/scowl/SOURCE.json` | Package name, version, licence, levels vendored | Generated |
| `commonThreeLetterWords.txt` | Curated subset of SCOWL 3-letter entries (the only 3-letter words accepted) | Yes |
| `allowlist.txt` | Modern words missing from SCOWL (must be 4+ letters) | Yes |
| `denylist.txt` | Profanity, slurs, explicit and obscure forms removed from play | Yes |

No word in this folder was produced by an AI model: every accepted word exists
in SCOWL, or is on the short, reviewed allowlist. The build checks this for the
3-letter list.

Rebuild: `npm run dict:build && npm run dict:validate`. Methodology:
[docs/DICTIONARY.md](../../docs/DICTIONARY.md). Licence:
[THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md).
