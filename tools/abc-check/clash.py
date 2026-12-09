#!/usr/bin/env python3
"""사용법: python clash.py 악보.json [악보2.json ...]
악보.json은 abc_dump.js로 만든 것. 왼손 음이 날 때마다 그 순간 울리는 오른손 음과 비교해
단2도·장7도(두 옥타브 안)와 겹침(왼손이 멜로디보다 높거나 같음)을 찾는다. 리드시트 반주 점검용."""
import json, glob, os, sys
nm = 'C C# D Eb E F F# G G# A Bb B'.split()
def n(p): return nm[p % 12] + str(p // 12 - 1)
for f in sys.argv[1:]:
    a = json.load(open(f)); rh, lh = a[0], a[1]
    onsets = sorted(set(round(x['s'], 4) for x in lh))
    bad = []
    for t in onsets:
        r = [x['p'] for x in rh if x['s'] <= t + 1e-6 < x['s'] + x['d']]
        l = [x['p'] for x in lh if abs(x['s'] - t) < 1e-6]
        for x in r:
            for y in l:
                iv = (x - y) % 12
                if x <= y or (iv in (1, 11) and x - y < 24):
                    bad.append('%.2f %s/%s' % (t, n(x), n(y)))
    print(os.path.basename(f), len(onsets), 'LH onsets, clashes:', len(bad), bad[:12])
