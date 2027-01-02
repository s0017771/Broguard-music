# 폴라리스 주제곡(흐르는 밤) 기타 핑거스타일 편곡 — 한 곳에서 타브(텍스트)와 ABC를 함께 만든다.
# 모든 운지는 '카포 기준' 프렛(Em 모양). 카포 5에서 실제 소리는 Am(원곡·드라마와 같은 조).
import sys
OPEN = {6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64}   # 카포 없이 E A D G B E
CAPO = 5

# 코드 모양(카포 기준): 베이스 1박·3박, 채움음 후보(우선순위)
SHAPE = {
  'Em': dict(b1=(6, 0), b3=(5, 2), fill=[(3, 0), (2, 0), (4, 2)]),
  'C':  dict(b1=(5, 3), b3=(6, 3), fill=[(3, 0), (2, 1), (4, 2)]),
  'G':  dict(b1=(6, 3), b3=(4, 0), fill=[(3, 0), (2, 0), (5, 2)]),
  'D':  dict(b1=(4, 0), b3=(5, 0), fill=[(3, 2), (2, 3)]),
  'B7': dict(b1=(5, 2), b3=(6, 2), fill=[(3, 2), (4, 1), (2, 0)]),
  'Am': dict(b1=(5, 0), b3=(6, 0), fill=[(3, 2), (2, 1), (4, 2)]),
  # 클라이맥스(5~8프렛 자리) — 베이스는 개방현이나 같은 자리의 6번 줄
  'Am*': dict(b1=(5, 0), b3=(5, 0), fill=[(3, 5), (2, 5), (4, 7)]),
  'Em*': dict(b1=(6, 0), b3=(6, 0), fill=[(3, 0), (2, 0), (4, 5)]),
  'C*':  dict(b1=(6, 8), b3=(6, 8), fill=[(4, 5), (3, 5), (2, 5)]),
  'B7*': dict(b1=(6, 7), b3=(6, 7), fill=[(4, 7), (3, 8), (2, 7)]),
}
# 멜로디 음 → (줄, 프렛) (카포 기준, 열린 자리)
M = {'E4': (1, 0), 'F#4': (1, 2), 'G4': (1, 3), 'D4': (2, 3), 'C4': (2, 1), 'B3': (2, 0), 'A3': (3, 2), 'G3': (3, 0),
     'F#3': (4, 4), 'D3': (4, 0), 'D#4': (2, 4)}
# 클라이맥스 자리(5~8프렛)
MH = {'A4': (1, 5), 'G4': (2, 8), 'C5': (1, 8), 'B4': (1, 7), 'E4': (2, 5), 'F#4': (2, 7), 'D#4': (3, 8), 'B3': (2, 0)}

def mel(spec, table=M):
    """'E4:4 F#4:4 G4:6 F#4:1p E4:1p' → [(dur, string, fret, tech)], tech: p(풀오프) h(해머온)"""
    out = []
    for tok in spec.split():
        name, rest = tok.split(':')
        tech = ''
        while rest and rest[-1] in 'ph':
            tech = rest[-1] + tech; rest = rest[:-1]
        if name == 'z':
            out.append((int(rest), None, None, '')); continue
        s, f = table[name]
        out.append((int(rest), s, f, tech))
    return out

# ===== 마디 설계 =====  (chord, melody, fills: 'sparse'=2·4박 뒤 | 'full'=모든 8분 뒷박 | 'intro')
T5  = ('Em', 'E4:4 F#4:4 G4:6 F#4:1p E4:1p')
T6  = ('C',  'E4:6 E4:1 D4:1 C4:4 G3:4')
T7  = ('G',  'D4:6 E4:1 D4:1 B3:4 G3:4')
T8  = ('D',  'A3:6 B3:1 A3:1 F#3:4 D3:4')
T11 = ('G',  'D4:6 E4:1 D4:1 B3:4 D4:4')
T12 = ('B7', 'E4:8 D#4:4 B3:4')
BARS = []
sec = []
def add(section, chord, melody, fills, table=M):
    BARS.append(dict(section=section, chord=chord, mel=mel(melody, table), fills=fills))
# 도입 (1–4): 앞 두 박은 물결 아르페지오, 뒤 두 박에 첫 음들
add('도입 — 물결 위로 첫 음들이 떠오른다', 'Em', 'z:8 B3:4 E4:4', 'intro')
add(None, 'C',  'z:8 G4:4 E4:4', 'intro')
add(None, 'G',  'z:8 D4:4 B3:4', 'intro')
add(None, 'D',  'z:8 B3:4 D4:4', 'intro')
# 주제 (5–12)
for i, (c, m) in enumerate([T5, T6, T7, T8, T5, T6, T11, T12]):
    add('주제 — 노래하는 후렴' if i == 0 else None, c, m, 'sparse')
# 잔물결 (13–20): 반짝이는 해머온·풀오프, 채움음을 촘촘히
R13 = ('Em', 'E4:4 F#4:4 G4:4 F#4:1p G4:1h F#4:1p E4:1p')
R20 = ('B7', 'E4:4 F#4:4 D#4:4 B3:4')
for i, (c, m) in enumerate([R13, T6, T7, T8, R13, T6, T11, R20]):
    add('잔물결 — 같은 주제에 반짝이는 장식' if i == 0 else None, c, m, 'full')
# 깊은 물살 (21–28): 클라이맥스, 5~8프렛으로 올라간다
CL = [('Am*', 'A4:6 G4:1 A4:1 C5:4 A4:4'), ('Em*', 'B4:6 A4:1 B4:1 G4:4 E4:4'), ('C*', 'C5:6 B4:1 C5:1 G4:4 E4:4'),
      ('B7*', 'B4:8 F#4:4 D#4:4'), ('Am*', 'A4:6 G4:1 A4:1 C5:4 A4:4'), ('Em*', 'B4:6 A4:1 B4:1 G4:4 E4:4'),
      ('C*', 'C5:4 B4:4 A4:4 G4:4'), ('B7*', 'F#4:6 G4:1 F#4:1 D#4:4 B3:4')]
for i, (c, m) in enumerate(CL):
    add('깊은 물살 — 클라이맥스 (5~8프렛 자리)' if i == 0 else None, c, m, 'full', MH)
# 주제의 귀환 (29–36)
for i, (c, m) in enumerate([T5, T6, T7, T8, T5, T6, T11, T12]):
    add('주제의 귀환 — 다시 잔잔히' if i == 0 else None, c, m, 'sparse')
# 맺음 (37–40)
add('맺음 — 물결이 잦아든다', 'Em', 'B3:4 E4:4 G4:8', 'sparse')
add(None, 'C',  'G4:4 F#4:4 E4:8', 'sparse')
add(None, 'B7', 'F#4:4 D#4:4 B3:8', 'sparse')
add(None, 'Em', 'z:16', 'final')

def events(bar):
    """마디 하나 → 소리 목록 [(t, dur, string, fret, role, tech)] (t·dur는 16분음표 단위)"""
    ev = []
    sh = SHAPE[bar['chord']]
    if bar['fills'] == 'final':
        ev.append((0, 16, 6, 0, 'bass', ''))
        for k, (s, f) in enumerate([(3, 0), (2, 0), (1, 0)]):       # Em 코드를 천천히 긁고
            ev.append((0 + k, 8 - k, s, f, 'fill', ''))
        for k, s in enumerate([3, 2, 1]):                            # 12프렛 하모닉스로 별빛처럼
            ev.append((8 + 2 * k, 8 - 2 * k, s, 12, 'harm', ''))
        return ev
    t = 0; melon = {}
    for dur, s, f, tech in bar['mel']:
        if s is not None:
            ev.append((t, dur, s, f, 'mel', tech)); melon[t] = (s, dur)
        t += dur
    assert t == 16, (bar, t)
    ev.append((0, 8, sh['b1'][0], sh['b1'][1], 'bass', ''))
    ev.append((8, 8, sh['b3'][0], sh['b3'][1], 'bass', ''))
    if bar['fills'] == 'intro':
        times = [2, 4, 6]
    elif bar['fills'] == 'full':
        times = [2, 6, 10, 14]
    else:
        times = [6, 14]
    for ft in times:
        if ft in melon:
            continue
        sounding = [(s, st) for (st, d, s, f, r, _) in ev if r == 'mel' and st <= ft < st + d]
        top = sounding[0][0] if sounding else 0
        bass_s = [s for (st, d, s, f, r, _) in ev if r == 'bass' and st <= ft < st + d]
        prev = [s2 for (st, d, s2, f2, r, _) in ev if r == 'fill']
        mp = [OPEN[s2] + f2 for (st, d, s2, f2, r, _) in ev if r == 'mel' and st <= ft < st + d]
        cands = [(s, f) for (s, f) in sh['fill'] if s > top and s not in bass_s
                 and (not mp or OPEN[s] + f < min(mp))]                 # 채움음은 멜로디보다 낮게
        cands = sorted(cands, key=lambda c: any((m - OPEN[c[0]] - c[1]) % 12 in (1, 11) for m in mp))  # 장7도·단2도는 뒤로
        if prev:   # 부딪치지 않는 것 중에서, 앞 채움음과 다른 줄을 먼저 골라 물결처럼 움직이게
            cands = sorted(cands, key=lambda c: (any((m - OPEN[c[0]] - c[1]) % 12 in (1, 11) for m in mp), c[0] == prev[-1]))
        if cands:
            s, f = cands[0]
            ev.append((ft, 2, s, f, 'fill', ''))
    return ev

def pitch(s, f, role):
    if role == 'harm':
        return OPEN[s] + 12 + CAPO
    return OPEN[s] + f + CAPO

def check_playable():
    bad = []
    for bi, bar in enumerate(BARS, 1):
        ev = events(bar)
        for t in range(16):
            onset = [(s, f, r) for (st, d, s, f, r, _) in ev if st == t]
            strs = [s for s, f, r in onset]
            if len(strs) != len(set(strs)):
                bad.append((bi, t, 'same string twice', onset))
            ring = [(s, f) for (st, d, s, f, r, _) in ev if st <= t < st + d and r != 'harm' and f > 0]
            if ring:
                span = max(f for s, f in ring) - min(f for s, f in ring)
                if span > 3:
                    bad.append((bi, t, 'span %d' % span, ring))
    return bad
