"""Geometry and schedules derived from verified objects. No scoring or solver code."""
def draw_a(k,o,i,value):
 if k=='XA02-33':return dict(boxes=[[x,y,d[q],d[1-q]]for (x,y,q),d in zip(o['layout'],i['blocks'])])
 if k=='XA03-200':return dict(agents=o['agents'])
 if k.split('-')[0]in {'XA04','XA05','XA06','XA07','XA08','XA09'}:
  p=i['points'];xs,ys=zip(*p);x=(min(xs)+max(xs))/2;y=(min(ys)+max(ys))/2
  d=max((max(xs)-min(xs))/3,(max(ys)-min(ys))/2,1)
  return dict(points=[[round((a-x)/d,6),round((y-b)/d,6)]for a,b in p],depots=i['depotCount'],routes=[[i['depots'][h]]+r+[i['depots'][h]]for h,r in enumerate(o['routes'])if r])
 if k=='XA10-100':
  x=[0]*len(i['stock'])
  for n,*g in o['batches']:
   for j in g:x[j]+=n
  return dict(levels=[v/m for v,m in zip(x,i['stock'])])
 if k=='XA11-548':
  t=[0]*548;g=[0]*548;r=[0]*326
  for x in o['active']:
   c,A,B,L=i['tasks'][x]
   for a,b in A:t[a]+=b
   for a,b in B:g[a]+=b
   for a,b in L:r[a]+=b
  return dict(throughput=[t[j]+g[j]for j in range(548)],load=[v/c if c else 0 for v,c in zip(r,i['capacity'])])
 if k in ('XA12-2688','XA13-508'):
  times=o['times'];period=i['period']
  return dict(period=period,times=times)
 if k=='XA14-1024':return o
 if k=='XA17-100':
  end=[0]*20;bars=[]
  for j in o['order']:
   t=0
   for h,v in enumerate(i['jobs'][j]):
    a=max(t,end[h]);bars.append([a,h,v,j]);t=end[h]=a+v
  return dict(bars=bars,makespan=end[-1])
 if k=='XA18-35':
  return dict(bars=[[a,i['jobs'][j][o['mode'][j]][0],o['day'][j]]for j,a in enumerate(o['offset'])])
 return o

from math import sqrt
from itertools import combinations
def draw_b(k,o,i,value):
 f,n=k.split('-')
 if f=='XB01':
  a,b,c=o['gram'];p=o['points']
  z=[(a*x+b*y,y)for x,y in p]
  d=a*c-b*b
  lines={}
  for (s,(x,y)),(t,(u,v)) in combinations(enumerate(z),2):lines.setdefault((x-u)**2+d*(y-v)**2,[]).append([s,t])
  x0=min(x for x,y in z)+max(x for x,y in z)
  y0=min(y for x,y in z)+max(y for x,y in z)
  r=sqrt(max(lines,default=1))
  return dict(points=[[(2*x-x0)/r,(2*y-y0)*sqrt(d)/r]for x,y in z],layers=[lines[t] for t in sorted(lines)]or [[]])
 if f in ['XB05','XB17','XB10','XB11']:
  from itertools import accumulate
  a=[0]+list(accumulate(o['gaps'])) if f in ('XB05','XB17') else sorted(o['values'])
  return dict(marks=[x/max(a)for x in a])
 if f=='XB06':
  a=o['cells'];u=min(x for x,y,c in a);v=min(y for x,y,c in a)
  return dict(rects=[[x-u,y-v,1,1,c]for x,y,c in a],height=max(max(x-u,y-v)for x,y,c in a)+1)
 if f=='XB07':return dict(rects=[t+[i]for i,t in enumerate(sorted(o['tiles'],key=lambda z:z[2]*z[3]))],height=81)
 if f=='XB08':return dict(nodes=[p+[1]for p in o['cells']])
 if f=='XB09':return dict(nodes=[[x,y,c]for y,r in enumerate(o['rows'],-22) for x,c in enumerate(r,max(-22,-22-y))])
 if f=='XB12':
  a=o['deck'][:];z=[]
  for _ in range(40):
   z.append(a[:])
   if a[0]==1:break
   a[:a[0]]=a[:a[0]][::-1]
  return dict(steps=z)
 if f=='XB13':
  a=[v**11 for v in o['values']]
  return dict(fractions=[x/max(map(abs,a))for x in a])
 if f=='XB15':
  from fractions import Fraction as F
  pts=o['points']
  x0,y0=pts[0]
  a=[(x-x0,y-y0)for x,y in pts]
  def centers():
   for (x,y),(u,v) in combinations(a,2):yield F(x+u,2),F(y+v,2)
   for (x,y),(u,v),(i,j) in combinations(a,3):
    u-=x;v-=y;i-=x;j-=y
    d=2*(u*j-v*i)
    if d:
     p=u*u+v*v;q=i*i+j*j
     yield x+F(p*j-q*v,d),y+F(q*u-p*i,d)
  r,u,v=min((max((x-u)**2+(y-v)**2 for x,y in a),u,v)for u,v in centers())
  return dict(points=[[(x-u)/sqrt(r),(y-v)/sqrt(r)]for x,y in a])
 if f=='XB19':return dict(words=o['words'][:20])
 return o

from itertools import combinations
from math import dist,sqrt
def draw_c(k,o,i,value):
 f=k.split('-')[0]
 if f in ['XC01','XC02','XC03','XC04','XC05','XC06']:
  if f=='XC06':return dict(disks=[[u/1e18 for u in row]for row in o['disks']])
  r=float(value)/1e9
  n=len(o['centers'])
  return dict(disks=[[u/1e18 for u in p]+[r*sqrt((j+1)/n) if f=='XC05' else r]for j,p in enumerate(o['centers'])])
 if f in ['XC07','XC08','XC09','XC10','XC11']:
  P=[[u/1e15 for u in row]for row in o['points']]
  m=min(dist(a,b) for a,b in combinations(P,2))
  return dict(points=P,edges=[[j,l]for j,l in combinations(range(len(P)),2)if dist(P[j],P[l])<=1.18*m])
 if f in ['XC12','XC13','XC14','XC15']:
  import math
  def unit(x):
   r=math.hypot(*x)
   return [t/r for t in x]
  complex_=f in ['XC14','XC15']
  P=[unit(p)for p in o['vectors'if complex_ else 'points']]
  d=len(P[0])//2
  def dist0(i,j):
   a,b=P[i],P[j]
   x=sum(t*u for t,u in zip(a,b))
   if not complex_:return x
   y=sum(t*u for t,u in zip(a,b[d:]+[-x for x in b[:d]]))
   return math.hypot(x,y)
  return dict(points=P,links=[[a,b,dist0(a,b)]for a,b in combinations(range(len(P)),2)])
 if f in ['XC16','XC17']:
  r=float(value)/1e9
  return dict(disks=[[u/1e18 for u in p]+[r*(j+1)/26 if f=='XC16' else r/sqrt(j+1)]for j,p in enumerate(o['centers'])])
 if f=='XC18':
  P=[[v/1e18 for v in p]for p in o['centers']]
  return dict(points=P)
 if f in ['XC19','XC20']:return dict(nodes=[[int(v)/1e56 for v in p]for p in o['nodes']])
 if f in ['XC21','XC22']:return dict(vertices=o['vertices'])
 if f=='XC23':
  H=[[0]*11 for j in range(11)]
  for a,b,*_ in o['words']:H[a][b]+=1
  return dict(freq=H)
 if f=='XC24':
  D={0:1}
  for a in o['powers']:
   for e,d in list(D.items()):D[e+a]=D.get(e+a,0)-d
  return dict(bars=[[x,v]for x,v in sorted(D.items())if v])
 if f=='XC25':
  s=o['word']
  A=[len(set(s[j:j+8]))==8 for j in range(len(s)-7)]
  return dict(tiles=[sum(A[j*len(A)//400:(j+1)*len(A)//400]) for j in range(400)])
 return None

def derive(k,o,i,value):
 f=k[:4]
 if f in ('WA09','WA33'):
  tile=([(0,0),(0,1),(1,1),(2,1),(3,1),(3,2),(4,1)] if f=='WA09'
        else [(0,b)for b in range(6)]+[(1,0)])
  if k=='WA09-8':tile=[(0,j) for j in range(6)]+[(1,2),(2,2)]
  if k=='WA33-66':tile=[(0,0),(0,1),(0,2),(1,2),(2,2),(2,3),(3,3)]
  variants=set()
  for a in (-1,1):
   for b in (-1,1):
    for l in (0,1):
     pts=[(a*p[l],b*p[1-l])for p in tile]
     u,v=map(min,zip(*pts))
     variants.add(tuple(sorted((x-u,y-v) for x,y in pts)))
  orient=sorted(variants)
  cells=[[x+u,y+v,t]for t,(x,y,j) in enumerate(o.get('tiles',o.get('placements')))for u,v in orient[j]]
  return dict(cells=cells,side=o.get('side'))
 if f=='WB52':return dict(mantissa=bin(o['a'])[2:],shift=o['r'])
 if f=='WE01':
  return dict(hull=i['container'],pieces=[[[x+dx,y+dy]for x,y in i['items'][j][2]]for j,dx,dy in o['placements']])
 if f=='WB28':
  import base64,struct
  return dict(tile=o['tile'],boxes=list(struct.iter_unpack('<5i',base64.b64decode(o['cells']))))
 return o
