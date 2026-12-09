#!/usr/bin/env python3
"""사용법: python midi_compare.py 악보.json 원본.mid
악보.json은 abc_dump.js로 만든 것. 원본 MIDI(예: Mutopia .mid)와 두 손의 음을 (시작 박, 음높이, 길이)로 비교한다.
꾸밈음(abcjs의 decoration/grace)은 따로 세고, 다른 음만 보여 준다. pip install mido 필요."""
import json, sys, mido
abc = json.load(open(sys.argv[1])); mf = mido.MidiFile(sys.argv[2]); tpb = mf.ticks_per_beat
def midi_notes(t):
    now = 0; on = {}; out = []
    for m in t:
        now += m.time
        if m.type == 'note_on' and m.velocity > 0: on[m.note] = now
        elif m.type in ('note_off', 'note_on') and m.note in on:
            s = on.pop(m.note); out.append((round(s / tpb, 3), m.note, round((now - s) / tpb, 3)))
    return sorted(set(out))
tracks = [midi_notes(t) for t in mf.tracks]; tracks = [t for t in tracks if t]
names = ['오른손', '왼손']
for h in range(2):
    a_all = abc[h]
    a = sorted(set((round(n['s'], 3), n['p'], round(n['d'], 3)) for n in a_all if n['st'] != 'decoration'))
    dec = [n for n in a_all if n['st'] == 'decoration']
    m = tracks[h]
    ao = sorted(set((s, p) for s, p, d in a)); mo = sorted(set((s, p) for s, p, d in m))
    print(names[h], 'abc', len(ao), 'midi', len(mo), '꾸밈음 재생음', len(dec))
    only_a = [x for x in ao if x not in mo]; only_m = [x for x in mo if x not in ao]
    print('  abc에만:', only_a[:20]); print('  midi에만:', only_m[:20])
    dm = {(s, p): d for s, p, d in m}; da = {}
    for s, p, d in a: da[(s, p)] = max(d, da.get((s, p), 0))
    diffd = [(k, da[k], dm[k]) for k in ao if k in dm and abs(da[k] - dm[k]) > 0.01]
    print('  길이 다른 음:', diffd[:20])
