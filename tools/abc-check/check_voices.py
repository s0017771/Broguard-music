#!/usr/bin/env python3
"""check_voices.py file units_per_bar bars — verify every bar of every [V:n] line sums to units_per_bar (in L units)."""
import re, sys
from fractions import Fraction

path, unit, want_bars = sys.argv[1], Fraction(sys.argv[2]), int(sys.argv[3])
bars = {}
expect = {}
cur_unit = {}
bad = []
note_re = re.compile(r"(\^\^|__|\^|_|=)?([A-Ga-gz])([,']*)(\d*)(/*)(\d*)")
chord_re = re.compile(r"\[([^\]:]+)\](\d*)(/*)(\d*)")

def dur(num, slashes, den):
    n = Fraction(int(num)) if num else Fraction(1)
    if slashes:
        d = int(den) if den else 2 ** len(slashes)
        n /= d
    return n

for line in open(path, encoding="utf-8"):
    m = re.match(r"\[V:(\w+)\]\s*(.*)", line)
    if not m:
        continue
    v, body = m.group(1), m.group(2)
    body = re.sub(r"%.*", "", body)
    body = re.sub(r"\[M:(\d+)/(\d+)\]", lambda mm: " @M%s/%s@ " % (mm.group(1), mm.group(2)), body)
    body = re.sub(r'"[^"]*"', "", body)
    body = re.sub(r"!\w*[^!]*!", "", body)
    body = re.sub(r"\{[^}]*\}", "", body)
    body = re.sub(r"\[[KQMLV]:[^\]]*\]", "", body)
    body = body.replace("|]", "|").replace("||", "|").replace(":|", "|").replace("|:", "|")
    for seg in body.split("|"):
        seg = seg.strip()
        mm = re.search(r"@M(\d+)/(\d+)@", seg)
        if mm:
            cur_unit[v] = Fraction(int(mm.group(1)), int(mm.group(2))) * 16
            seg = re.sub(r"@M\d+/\d+@", " ", seg).strip()
        if not seg:
            continue
        total = Fraction(0)
        # chords: duration of first note inside * outer multiplier
        def chord_sub(cm):
            global total
            inner = note_re.search(cm.group(1))
            d = dur(inner.group(4), inner.group(5), inner.group(6)) if inner else Fraction(1)
            d *= dur(cm.group(2), cm.group(3), cm.group(4))
            total += d
            return " "
        seg2 = chord_re.sub(chord_sub, seg)
        seg2 = re.sub(r"[-()HTuv.~>]", " ", seg2)
        for nm in note_re.finditer(seg2):
            total += dur(nm.group(4), nm.group(5), nm.group(6))
        bars.setdefault(v, []).append(total)
        expect.setdefault(v, []).append(cur_unit.get(v, unit))

print({v: len(b) for v, b in bars.items()})
ok = True
for v, b in bars.items():
    if len(b) != want_bars:
        ok = False
    for i, t in enumerate(b, 1):
        if t != expect[v][i - 1]:
            ok = False
            bad.append((v, i, t))
for v, i, t in bad:
    print(f"voice {v} bar {i}: {t}")
print("OK" if ok else "MISMATCH")
