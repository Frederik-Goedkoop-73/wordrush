#!/usr/bin/env python3
"""
Reproducible WordRush dictionary build.

Inputs (never modified by this script):
  data/dictionary/source/scowl/<variant>-<level>.txt   vendored SCOWL lists
  data/dictionary/commonThreeLetterWords.txt          curated 3-letter words
  data/dictionary/allowlist.txt                       explicit additions
  data/dictionary/denylist.txt                        explicit removals

Outputs (generated, do not hand-edit):
  assets/dictionary/words.txt                         every accepted word
  assets/dictionary/metadata.json                     counts, hashes, settings
  src/dictionary/generated/wordData.ts                bundled runtime data

Filtering methodology (see docs/DICTIONARY.md for rationale):
  * SCOWL "size level" is used as the commonness/frequency filter.
    - COMMON tier:   levels <= COMMON_MAX_LEVEL   (used for board quality and
                     "missed words" examples, and accepted in play)
    - EXTENDED tier: levels <= EXTENDED_MAX_LEVEL (accepted in play only)
  * Only the 'english', 'american' and 'british' SCOWL categories are used, so
    proper names, abbreviations and contractions (separate SCOWL categories)
    are excluded by construction. Any entry with a non a-z character
    (apostrophes, capitals, accents) is dropped as a second safety net.
  * Three-letter words come ONLY from the curated list.
  * Words containing a 'q' not followed by 'u' are dropped: the board uses a
    Qu tile, so they could never be formed.
  * Denylist wins over everything; allowlist words join the COMMON tier.

Usage:  python3 scripts/buildDictionary.py [--check]
  --check  build in memory and fail if the generated files are out of date.
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE_DIR = ROOT / "data" / "dictionary" / "source" / "scowl"
DATA_DIR = ROOT / "data" / "dictionary"
OUT_WORDS = ROOT / "assets" / "dictionary" / "words.txt"
OUT_META = ROOT / "assets" / "dictionary" / "metadata.json"
OUT_TS = ROOT / "src" / "dictionary" / "generated" / "wordData.ts"

VARIANTS = ("english", "american", "british")
COMMON_MAX_LEVEL = 35
EXTENDED_MAX_LEVEL = 50
LEVELS = (10, 20, 35, 40, 50)
MIN_LENGTH = 3
# 16 tiles, one of which may be "Qu" -> at most 17 letters.
MAX_LENGTH = 17
DICTIONARY_VERSION = 1

WORD_RE = re.compile(r"^[a-z]+$")
Q_WITHOUT_U = re.compile(r"q(?!u)")


def read_list(path: Path) -> list[str]:
    """Read a curated list: '#' comments, blank lines and whitespace-separated words."""
    words: list[str] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.split("#", 1)[0].strip()
        if line:
            words.extend(w.strip().lower() for w in line.split())
    return words


def load_source() -> dict[str, int]:
    """word -> lowest SCOWL level it appears at (across the used variants)."""
    level_of: dict[str, int] = {}
    for level in LEVELS:
        for variant in VARIANTS:
            path = SOURCE_DIR / f"{variant}-{level}.txt"
            for raw in path.read_text(encoding="utf-8").splitlines():
                word = raw.strip()
                if word and word not in level_of:
                    level_of[word] = level
    return level_of


def playable(word: str) -> bool:
    return (
        WORD_RE.match(word) is not None
        and MIN_LENGTH <= len(word) <= MAX_LENGTH
        and Q_WITHOUT_U.search(word) is None
    )


def build() -> tuple[list[str], list[str], dict]:
    source = load_source()
    three = read_list(DATA_DIR / "commonThreeLetterWords.txt")
    allow = read_list(DATA_DIR / "allowlist.txt")
    deny = set(read_list(DATA_DIR / "denylist.txt"))

    errors: list[str] = []
    for w in three:
        if len(w) != 3:
            errors.append(f"commonThreeLetterWords.txt: '{w}' is not 3 letters")
        elif w not in source and w not in allow:
            errors.append(f"commonThreeLetterWords.txt: '{w}' is not in SCOWL <= {LEVELS[-1]} or the allowlist")
    for w in allow:
        if not playable(w):
            errors.append(f"allowlist.txt: '{w}' is not a playable a-z word of length {MIN_LENGTH}-{MAX_LENGTH}")
        if len(w) == 3:
            errors.append(f"allowlist.txt: '{w}' is 3 letters; use commonThreeLetterWords.txt")
    overlap = deny.intersection(allow) | deny.intersection(three)
    for w in sorted(overlap):
        errors.append(f"'{w}' is on the denylist and also on an allow/3-letter list")
    if errors:
        raise SystemExit("Dictionary build failed:\n  " + "\n  ".join(errors))

    common: set[str] = set()
    extended: set[str] = set()
    dropped = {"non_alpha_or_length": 0, "q_without_u": 0, "three_letter_not_curated": 0, "denylist": 0}
    for word, level in source.items():
        if not WORD_RE.match(word) or not (MIN_LENGTH <= len(word) <= MAX_LENGTH):
            dropped["non_alpha_or_length"] += 1
            continue
        if Q_WITHOUT_U.search(word):
            dropped["q_without_u"] += 1
            continue
        if len(word) == 3:
            dropped["three_letter_not_curated"] += 1  # re-added below if curated
            continue
        if word in deny:
            dropped["denylist"] += 1
            continue
        (common if level <= COMMON_MAX_LEVEL else extended).add(word)

    common.update(three)
    dropped["three_letter_not_curated"] -= sum(1 for w in set(three) if w in source)
    common.update(allow)
    extended.difference_update(common)

    common_sorted = sorted(common)
    extended_sorted = sorted(extended)
    meta = {
        "dictionaryVersion": DICTIONARY_VERSION,
        "source": json.loads((SOURCE_DIR / "SOURCE.json").read_text(encoding="utf-8")),
        "settings": {
            "variants": list(VARIANTS),
            "commonMaxLevel": COMMON_MAX_LEVEL,
            "extendedMaxLevel": EXTENDED_MAX_LEVEL,
            "minLength": MIN_LENGTH,
            "maxLength": MAX_LENGTH,
        },
        "counts": {
            "common": len(common_sorted),
            "extended": len(extended_sorted),
            "total": len(common_sorted) + len(extended_sorted),
            "threeLetter": len(set(three)),
            "allowlist": len(set(allow)),
            "denylist": len(deny),
            "byLength": {},
        },
        "dropped": dropped,
    }
    by_len: dict[int, int] = {}
    for w in common_sorted + extended_sorted:
        by_len[len(w)] = by_len.get(len(w), 0) + 1
    meta["counts"]["byLength"] = {str(k): by_len[k] for k in sorted(by_len)}
    return common_sorted, extended_sorted, meta


def render(common: list[str], extended: list[str], meta: dict) -> dict[Path, str]:
    all_words = sorted(common + extended)
    words_txt = "\n".join(all_words) + "\n"
    digest = hashlib.sha256(words_txt.encode("utf-8")).hexdigest()
    meta = {**meta, "sha256": digest}
    meta_json = json.dumps(meta, indent=2) + "\n"
    ts = (
        "// GENERATED by scripts/buildDictionary.py - do not edit by hand.\n"
        "// Source: SCOWL (see THIRD_PARTY_NOTICES.md) + data/dictionary curation lists.\n"
        "// Words are newline-separated and sorted; one string literal is cheaper to\n"
        "// parse and hold than a 60k-element array literal.\n"
        f"export const DICTIONARY_VERSION = {meta['dictionaryVersion']};\n"
        f"export const DICTIONARY_SHA256 = '{digest}';\n"
        f"export const COMMON_WORD_COUNT = {len(common)};\n"
        f"export const EXTENDED_WORD_COUNT = {len(extended)};\n"
        f"export const COMMON_WORDS = {json.dumps(chr(10).join(common))};\n"
        f"export const EXTENDED_WORDS = {json.dumps(chr(10).join(extended))};\n"
    )
    return {OUT_WORDS: words_txt, OUT_META: meta_json, OUT_TS: ts}


def main() -> None:
    check = "--check" in sys.argv
    common, extended, meta = build()
    outputs = render(common, extended, meta)
    if check:
        stale = [str(p.relative_to(ROOT)) for p, content in outputs.items()
                 if not p.exists() or p.read_text(encoding="utf-8") != content]
        if stale:
            raise SystemExit("Generated dictionary files are out of date: " + ", ".join(stale)
                             + "\nRun: python3 scripts/buildDictionary.py")
        print("Generated dictionary files are up to date.")
        return
    for path, content in outputs.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
    c = meta["counts"]
    print(f"Built dictionary v{meta['dictionaryVersion']}: {c['common']} common + {c['extended']} extended "
          f"= {c['total']} words ({c['threeLetter']} three-letter).")


if __name__ == "__main__":
    main()
