import sys, arrange as A
LETTER = {1: 'e', 2: 'B', 3: 'G', 4: 'D', 5: 'A', 6: 'E'}

def bar_cells(bar):
    ev = A.events(bar)
    if bar['fills'] == 'final':
        rows = {s: ['-'] * 17 for s in range(1, 7)}
        rows[6][0] = '0'; rows[3][0] = '0'; rows[2][1] = '0'; rows[1][2] = '0'
        rows[3][5] = '<12>'; rows[2][8] = '<12>'; rows[1][11] = '<12>'
        return {s: ''.join(c if len(c) > 1 else c for c in rows[s]).ljust(32, '-')[:32] for s in rows}
    rows = {s: ['--'] * 16 for s in range(1, 7)}
    for (t, d, s, f, r, tech) in ev:
        txt = (tech + str(f)) if tech else (str(f) + '-')
        rows[s][t] = txt[:2].ljust(2, '-')
    return {s: ''.join(rows[s]) for s in rows}

def render():
    out = []
    per_line = 2
    i = 0
    while i < len(A.BARS):
        chunk = A.BARS[i:i + per_line]
        for k, b in enumerate(chunk):
            if b['section'] and k == 0:
                out.append('')
                out.append('■ ' + b['section'])
        # 한 줄에 같은 섹션의 마디만 (섹션이 바뀌면 줄을 끊는다)
        if len(chunk) > 1 and chunk[1]['section']:
            chunk = chunk[:1]
        cells = [bar_cells(b) for b in chunk]
        nums = ''.join(('%d' % (i + k + 1)).ljust(33) for k in range(len(chunk)))
        chords = ''.join((b['chord'].rstrip('*')).ljust(33) for b in chunk)
        out.append('  ' + nums.rstrip())
        out.append('  ' + chords.rstrip())
        for s in range(1, 7):
            out.append(LETTER[s] + '|' + '|'.join(c[s] for c in cells) + '|')
        i += len(chunk)
    return '\n'.join(out)

if __name__ == '__main__':
    print(render())
