"""Lists Russian UI strings used in ios/MigraHelp/*.swift that are missing from each Localizable.strings.

Usage: python3 scripts/l10n_missing.py <out_dir>
Writes <out_dir>/missing-<lang>.json ({"source string": "file:line"}). Interpolations become %lld for
integer expressions listed in INTS and %@ otherwise, matching SwiftUI's LocalizedStringKey keys.
"""
import glob
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(__file__), "..", "ios", "MigraHelp")
CYRILLIC = re.compile("[А-Яа-яЁё]")
INTS = {
    "familySize", "calc.rentMonths", "Int(calc.monthlyRentMRP)", "Int(calc.totalMRP)", "regions.map(\\.quotaKandas).reduce(0, +)",
    "resendCooldown", "store.completedSteps", "store.steps.count", "item.offset + 1", "days", "page", "doneCount",
    "guide.steps.count", "planUsage.requestsUsed", "planUsage.monthlyLimit", "183 - daysInWindow", "status", "months", "people",
}
SKIP = {("SupportToolsView.swift", 311), ("SupportToolsView.swift", 313), ("SupportToolsView.swift", 315)}


def literals(line):
    i = 0
    while True:
        i = line.find('"', i)
        if i < 0:
            return
        j, buf, nested = i + 1, "", False
        while j < len(line):
            c = line[j]
            if c == "\\" and j + 1 < len(line) and line[j + 1] == "(":
                k, depth = j + 2, 1
                while k < len(line) and depth:
                    depth += {"(": 1, ")": -1}.get(line[k], 0)
                    k += 1
                expr = line[j + 2:k - 1]
                nested = nested or '"' in expr
                buf += "%lld" if expr.strip() in INTS else "%@"
                j = k
                continue
            if c == "\\":
                buf += line[j:j + 2]
                j += 2
                continue
            if c == '"':
                break
            buf += c
            j += 1
        if not nested:
            yield buf
        i = j + 1


def parse(path):
    text = open(path, encoding="utf-8").read()
    return {m.group(1) for m in re.finditer(r'^"((?:[^"\\]|\\.)*)"\s*=', text, re.M)}


keys = {}
for path in sorted(glob.glob(os.path.join(ROOT, "*.swift"))):
    name = os.path.basename(path)
    for number, line in enumerate(open(path, encoding="utf-8"), 1):
        if line.strip().startswith("//") or (name, number) in SKIP:
            continue
        for value in literals(line):
            if CYRILLIC.search(value) and value not in keys:
                keys[value] = f"{name}:{number}"

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
for lang in ["en", "kk", "tr", "zh-Hans"]:
    have = parse(os.path.join(ROOT, f"{lang}.lproj", "Localizable.strings"))
    missing = {k: v for k, v in keys.items() if k not in have}
    json.dump(missing, open(os.path.join(out, f"missing-{lang}.json"), "w"), ensure_ascii=False, indent=1)
    print(lang, "missing", len(missing))
