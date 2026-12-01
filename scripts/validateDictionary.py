#!/usr/bin/env python3
"""
Sanity checks for the generated WordRush dictionary.

Fails (exit 1) when:
  * a required word is missing or a forbidden word is present,
  * a denylisted word leaked into the output,
  * a three-letter word is not on the curated list,
  * the output is not sorted, unique, lower-case a-z,
  * the generated TypeScript module disagrees with words.txt.

Usage: python3 scripts/validateDictionary.py
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from buildDictionary import read_list  # noqa: E402

MUST_ACCEPT = """
cat dog run running apple star water house beautiful
colour color favourite favorite centre center theatre theater
runs ran cats dogs houses stars apples quit queen quick quiz
jumped jumping happier happiest
""".split()

MUST_REJECT = """
ump umps qat xu zzz aa ab ad ok oz
mrs etc usa nasa london paris john
hes sic thy
""".split()


def main() -> None:
    words_txt = (ROOT / "assets/dictionary/words.txt").read_text(encoding="utf-8").splitlines()
    words = set(words_txt)
    errors: list[str] = []

    if words_txt != sorted(words):
        errors.append("words.txt is not sorted and unique")
    bad = [w for w in words_txt if not re.fullmatch(r"[a-z]{3,17}", w)]
    if bad:
        errors.append(f"{len(bad)} malformed entries, e.g. {bad[:5]}")

    for w in MUST_ACCEPT:
        if w not in words:
            errors.append(f"required word missing: {w}")
    for w in MUST_REJECT:
        if w in words:
            errors.append(f"forbidden word present: {w}")

    deny = set(read_list(ROOT / "data/dictionary/denylist.txt"))
    leaked = sorted(deny & words)
    if leaked:
        errors.append(f"denylisted words present: {leaked[:10]}")

    curated3 = set(read_list(ROOT / "data/dictionary/commonThreeLetterWords.txt"))
    stray3 = sorted(w for w in words if len(w) == 3 and w not in curated3)
    if stray3:
        errors.append(f"uncurated three-letter words: {stray3[:10]}")

    ts = (ROOT / "src/dictionary/generated/wordData.ts").read_text(encoding="utf-8")
    common = json.loads(re.search(r"COMMON_WORDS = (\".*\");", ts).group(1)).split("\n")
    extended = json.loads(re.search(r"EXTENDED_WORDS = (\".*\");", ts).group(1)).split("\n")
    if sorted(common + extended) != words_txt:
        errors.append("generated wordData.ts does not match words.txt (re-run buildDictionary.py)")
    if set(common) & set(extended):
        errors.append("a word appears in both the common and extended tiers")

    meta = json.loads((ROOT / "assets/dictionary/metadata.json").read_text(encoding="utf-8"))
    if meta["counts"]["total"] != len(words_txt):
        errors.append("metadata.json count does not match words.txt")

    if errors:
        print("Dictionary validation FAILED:")
        for e in errors:
            print("  -", e)
        sys.exit(1)
    print(f"Dictionary validation passed: {len(words_txt)} words "
          f"({len(common)} common, {len(extended)} extended, "
          f"{sum(1 for w in words_txt if len(w) == 3)} three-letter).")


if __name__ == "__main__":
    main()
