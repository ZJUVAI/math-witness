"""Derive an integer superset of all feasible FA04-22 points at error <=2.4944."""
from fractions import Fraction as F
from math import isqrt
from pathlib import Path as P
import json,os
os.chdir(P(__file__).parent)
n=22;m=21;b=176;den=b**43;bound=F(24944,10000)
rows=[]
for j in range(n,b+1):
 t=[1,j]
 while len(t)<44:t.append(2*j*t[-1]-b*b*t[-2])
 rows.append([t[2*i+1]*b**(42-2*i) for i in range(n)])
Z=[[u-r[-1]for u in r[:-1]]+[1024*(r[-1]-den)] for r in rows]
w=json.loads(P('weights.json').read_text())
assert len(w)==len(rows)and all(type(y)==int and y>=0 for y in w)
# Eliminate from low to high index. The last coordinate of the vector is always 1.
def factor(order):
 A=[[sum(z[i]*z[j]*c for z,c in zip(Z,w)) for j in order]for i in order]
 prev=1;parts=[]
 for i in range(m):
  p=A[i][i];assert p>0
  parts.append((A[i][i:],prev*p))
  for k in range(i+1,n):
   for j in range(i+1,n):
    A[k][j],rem=divmod(A[k][j]*p-A[i][j]*A[k][i],prev)
    assert rem==0
  prev=p
 limit=sum(w)*(bound*den)**2-F(A[-1][-1],prev)
 assert limit>0
 return parts,limit
L=2**28
def scaled(y,d):
 a=y*y*L*L*lim.denominator;v=d*lim.numerator
 x=isqrt(a//v)
 x+=4*a>=(2*x+1)**2*v
 assert (2*x-1)**2*v<=4*a or x==0
 assert 4*a<=(2*x+1)**2*v
 return x if y>=0 else -x
order=list(range(m))[::-1]+[m]
parts,lim=factor(order)
C=[[0]*i+[scaled(a,d)for a in u] for i,(u,d) in enumerate(parts)]
S=2**39
grid=[[round(F(x*S,den))for x in r] for r in rows]
eps=(2048*m+1+1)//2
tol=int(bound*S)+n*1024
assert all(C[i][i]>0 for i in range(m))
assert all(sum(map(abs,r))*4097<2**62 for r in C+grid)
assert L*L<2**62 and tol<2**62
def arr(x):return json.dumps(x).replace('[','{').replace(']','}')
P('data.h').write_text(f"""constexpr long long L={L}, EPS={eps}, TOL={tol};
constexpr long long C[21][22]={arr(C)};
constexpr long long grid[155][22]={arr(grid)};
constexpr int idx[22]={arr(order)};
""")
print('diagonal',[round(r[i]/L,3)for i,r in enumerate(C)])
