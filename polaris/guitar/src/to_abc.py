import arrange as A
SPELL = {0: ('C', 0), 1: ('C', 1), 2: ('D', 0), 3: ('E', -1), 4: ('E', 0), 5: ('F', 0), 6: ('F', 1), 7: ('G', 0),
         8: ('G', 1), 9: ('A', 0), 10: ('B', -1), 11: ('B', 0)}
OKLEN = [16, 12, 8, 6, 4, 3, 2, 1]

class W:
    def __init__(self): self.st = {}
    def bar(self): self.st = {}
    def name(self, n):
        L, alt = SPELL[n % 12]; o = n // 12 - 1; key = (L, o)
        eff = self.st.get(key, 0); acc = ''
        if alt != eff:
            acc = {1: '^', -1: '_', 0: '='}[alt]; self.st[key] = alt
        return acc + (L.lower() + "'" * (o - 5) if o >= 5 else L + ',' * (4 - o))

def split(d):
    out = []
    while d > 0:
        for k in OKLEN:
            if k <= d: out.append(k); d -= k; break
    return out

def voice_bar(evs, w, first_mark=''):
    """evs: [(t, dur, [midi], deco)] 겹치지 않게 정렬됨 → ABC 한 마디"""
    toks, t = [], 0
    evs = sorted(evs)
    if first_mark and evs and evs[0][0] > 0:     # 마디가 쉼표로 시작하면 셈여림·템포 표시를 마디 맨 앞에
        toks.append(first_mark); first_mark = ''
    joined = bool(toks)
    for i, (st, d, ps, deco) in enumerate(evs):
        if st > t:
            toks += ['z' + (str(k) if k > 1 else '') for k in split(st - t)]
        nxt = evs[i + 1][0] if i + 1 < len(evs) else 16
        d = min(d, nxt - st)
        pieces = split(d)
        for pi, k in enumerate(pieces):
            tie = '-' if pi < len(pieces) - 1 else ''
            body = w.name(ps[0]) if len(ps) == 1 else '[' + ''.join(w.name(p) for p in sorted(ps)) + ']'
            lead = (first_mark if (i == 0 and pi == 0) else '') + (deco if pi == 0 else '')
            toks.append(lead + body + (str(k) if k > 1 else '') + tie)
        t = st + d
    if t < 16:
        toks += ['z' + (str(k) if k > 1 else '') for k in split(16 - t)]
    if joined:   # 맨 앞 표시와 첫 쉼표를 붙여 쓴다 ([Q:..]z8)
        toks = [toks[0] + toks[1]] + toks[2:]
    return ' '.join(toks)

def build():
    lines = {1: [], 2: [], 3: []}
    ws = {1: W(), 2: W(), 3: W()}
    out_bars = []
    for bi, bar in enumerate(A.BARS, 1):
        ev = A.events(bar)
        mel = [(t, d, [A.pitch(s, f, r)], '') for (t, d, s, f, r, tech) in ev if r == 'mel']
        fill = [(t, d, [A.pitch(s, f, r)], '') for (t, d, s, f, r, tech) in ev if r in ('fill', 'harm')]
        bass = [(t, d, [A.pitch(s, f, r)], '') for (t, d, s, f, r, tech) in ev if r == 'bass']
        if bar['fills'] == 'final':   # 마지막 마디: 코드(긁기)와 하모닉스를 한 성부로 합쳐 적는다
            strum = sorted(A.pitch(s, f, r) for (t, d, s, f, r, _) in ev if r == 'fill')
            harm = sorted(A.pitch(s, f, r) for (t, d, s, f, r, _) in ev if r == 'harm')
            mel = [(8, 8, harm, '"_하모닉스(12프렛)"')]          # 멜로디 자리: 뒤 두 박에 하모닉스
            fill = [(0, 16, strum, '')]                           # 채움음 자리: Em 긁기를 끝까지 울림
        # 같은 시각에 시작하는 채움음은 하나의 화음으로
        def merge(lst):
            d = {}
            for t, dur, ps, deco in lst:
                if t in d: d[t] = (t, max(d[t][1], dur), d[t][2] + ps, d[t][3] or deco)
                else: d[t] = (t, dur, ps, deco)
            return list(d.values())
        # 채움음은 다음 채움음까지 울리게(최대 4칸)
        fill = merge(fill); fill.sort()
        if bar['fills'] != 'final':
            fill = [(t, min(4, (fill[i + 1][0] if i + 1 < len(fill) else 16) - t), ps, dc) for i, (t, d, ps, dc) in enumerate(fill)]
        for v, lst in ((1, merge(mel)), (2, fill), (3, merge(bass))):
            ws[v].bar()
            mark = ''
            if v == 1:
                if bi == 1: mark = '!mp!'
                if bi == 21: mark = '!mf!'
                if bi == 23: mark = '!f!'
                if bi == 29: mark = '!p!'
                if bi == 37: mark = '!pp!'
                if bi == 39: mark = '[Q:1/4=62]"^rit."' + mark
                if bi == 40: mark = '[Q:1/4=56]'
            if not lst:
                lines[v].append('z16')
            else:
                lines[v].append(voice_bar(lst, ws[v], mark))
    return lines

HEAD = '''X:1
T:폴라리스 · 주제곡 — 흐르는 밤 (기타 핑거스타일)
T:Polaris · Main Theme — The Flowing Night (Fingerstyle Guitar)
R:기타 핑거스타일 · 카포 5
M:4/4
L:1/16
Q:1/4=68
%%score {(1 2) | 3}
V:1 clef=treble name="Guitar"
V:2 clef=treble
V:3 clef=bass
%%MIDI program 24
K:Am
% 폴라리스 주제곡 「흐르는 밤」 완주판(polaris/ep11/polaris-theme-flowing-night-complete.abc)을 기타 한 대로 편곡. 운지는 같은 폴더의 .txt 타브가 정본.
% 카포 5에 Em 모양으로 친다 → 실제 소리는 Am(드라마 음악과 같은 조). 이 악보는 카포를 낀 실제 소리 높이로 적었다.
% 성부: V:1 멜로디(손가락 a·m), V:2 채움음(손가락 i·m), V:3 베이스(엄지 p). 기타는 실제 소리보다 한 옥타브 높게 적는 관례가 있지만, 여기서는 실제 소리 그대로 적었다.
% 구성: 도입 1–4 · 주제 5–12 · 잔물결 13–20(해머온·풀오프) · 깊은 물살 21–28(클라이맥스, 5~8프렛) · 주제의 귀환 29–36 · 맺음 37–40(12프렛 하모닉스로 끝)
'''
SECT = {1: ('1–4', '도입'), 5: ('5–12', '주제'), 13: ('13–20', '잔물결'), 21: ('21–28', '깊은 물살 (클라이맥스, 5~8프렛)'),
        29: ('29–36', '주제의 귀환'), 37: ('37–40', '맺음')}
def write(path):
    lines = build()
    out = [HEAD.rstrip('\n')]
    n = len(A.BARS)
    for a in range(0, n, 4):
        if a + 1 in SECT: out.append('%% ===== %s마디: %s =====' % SECT[a + 1])
        for v in (1, 2, 3):
            seg = lines[v][a:a + 4]
            end = ' |]' if a + 4 >= n else ' |'
            out.append('[V:%d] ' % v + ' | '.join(seg) + end)
    open(path, 'w', encoding='utf-8').write('\n'.join(out) + '\n')

if __name__ == '__main__':
    import sys; write(sys.argv[1])
