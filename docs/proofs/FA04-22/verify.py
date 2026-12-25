from fractions import Fraction as F
from pathlib import Path
import sys
rows = [list(map(int, line.split())) for line in Path(sys.argv[1]).read_text().splitlines()]
assert len(rows) == 1
a = rows[0]
assert len(a) == 22 and sum(a) == 1024 and max(map(abs, a)) <= 2048
errors = []
for j in range(22, 177):
    x = F(j, 176)
    t = [1, x]
    while len(t) < 44:
        t.append(2 * x * t[-1] - t[-2])
    errors.append(abs(sum(v * t[2*i+1] for i, v in enumerate(a)) - 1024))
assert max(errors) < F(24944, 10000)
print(a, max(errors), float(max(errors)))
