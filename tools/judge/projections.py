"""Display-only projections from verified mathematical objects. No score inputs."""
from collections import Counter, deque
from itertools import combinations, product
from math import sqrt, dist, comb, isqrt

def view_a(k,o,i,value):
 if k=='YA01-30':
  a=i['operations'];q=o['machines']
  ix=[0]*len(a);ptr=[0]*len(q);machines=[0]*len(q);jobs=[0]*len(a);bars=[]
  while len(bars)<sum(map(len,q)):
   prev=len(bars)
   for m,row in enumerate(q):
    if ptr[m]>=len(row):continue
    j=row[ptr[m]]
    if a[j][ix[j]][0]!=m:continue
    t=max(jobs[j],machines[m]);w=a[j][ix[j]][1]
    bars.append([m,j,t,w]);jobs[j]=machines[m]=t+w
    ptr[m]+=1;ix[j]+=1
   assert len(bars)>prev
  return dict(bars=bars,end=max(machines),m=len(q))
 if k=='YA02-256':return dict(pixels=sorted(o['pixels']))
 if k=='YA03-100000':
  p=i['points'];a=o['tour'];lines=[]
  # Exact tour edges clipped to the same central viewport in all panels.
  for x,y in zip(a,a[1:]+a[:1]):
   (u,v),(r,s)=p[x],p[y]
   if max(u,r)<9150 or min(u,r)>10850 or max(v,s)<9150 or min(v,s)>10850:continue
   lo=0;hi=1
   for j,t in [(u,r-u),(v,s-v)]:
    if not t:continue
    l,h=sorted(((9150-j)/t,(10850-j)/t))
    lo=max(lo,l);hi=min(hi,h)
   if lo<hi:lines.append([round(u+(r-u)*c)-10000 if d==0 else 10000-round(v+(s-v)*c)for c in [lo,hi]for d in range(2)])
  return dict(lines=lines)
 if k=='YA04-60':
  step={(x,v):(v,y)for v,L in enumerate(o['rotation'])for x,y in zip(L,L[1:]+L[:1])}
  faces=[]
  while step:
   p=min(step);f=[]
   while p in step:f.append(p[0]);p=step.pop(p)
   faces.append(f)
  return dict(faces=sorted(faces,key=len,reverse=True))
 if k=='YA05-548':
  t=[0]*548;g=[0]*548;r=[0]*326
  for x in o['active']:
   c,A,B,L=i['tasks'][x]
   for a,b in A:t[a]+=b
   for a,b in B:g[a]+=b
   for a,b in L:r[a]+=b
  return dict(throughput=[t[j]+g[j]for j in range(548)],load=[v/c if c else 0 for v,c in zip(r,i['capacity'])])
 if k=='YA06-1000':
  return dict(points=[x[:2]for x in i['nodes']],routes=o['routes'])
 if k=='YA07-40':return o
 if k=='YA08-18':
  return dict(calendar=[[int(any(a==h for h,b in row))for row in o['rounds']]for a in range(18)])
 if k=='YA09-40':
  # Recenter in integer arithmetic, preserving tiny differences under large translations.
  z=o['squares'];dx=min(v[0]for v in z);dy=min(v[1]for v in z)
  return dict(polys=[[[((x-dx)/o['den']+(a*u-b*v)/(2*c)),((y-dy)/o['den']+(b*u+a*v)/(2*c))]for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]]for x,y,a,b,c in z])
 return o

def view_b(k,o,i,value):
 if k=='CD06-11':
  a=o['square']
  squares=[[r,s,c,d]for r,s in combinations(range(11),2)for c,d in combinations(range(11),2)if a[r][c]==a[s][d]and a[r][d]==a[s][c]]
  return dict(a=a,cycles=squares[::max(1,len(squares)//18)][:18])
 if k=='YB01-453':
  m=o['order'];f={p:int(b)for p,b in zip(combinations(range(m),3),o['colors'])}
  pivots=sorted({(m-1)*j//5 for j in range(6)})
  return dict(m=m,links=[[f[tuple(sorted((a,b,h)))]if h not in (a,b)else -1 for a,b in combinations(range(m),2)]for h in pivots])
 if k=='EG23-336':
  return dict(m=(isqrt(1+8*len(o['colors']))+1)//2,links=[o['colors']])
 if k in ('YB02-7','YB02-11'):
  parts=[sorted((a**3,b**3))for a,b in o['pairs']]
  total=sum(parts[0])
  scale=max(total,max(y for x,y in parts))
  return dict(y=[y/scale for x,y in sorted(parts,reverse=True)],sum=total/scale)
 if k in ('CT24-12','YB04-1056'):
  return dict(words=sorted(o['words'],key=lambda s:(len(s),s)))
 if k=='YB05-9':
  cnt=Counter((x.count('0'),x.count('1'))for x in o['words'])
  return dict(layers=[[a,b,cnt[a,b]/(comb(9,a)*comb(9-a,b))]for a in range(10)for b in range(10-a)])
 return o

def worst(levels):
    order=list(range(10))
    path=sum(levels,[])
    high=-1
    start=None
    def visit(depth,total):
        nonlocal high,start
        if depth+total<=high:return
        if not depth:
            high=total;start=order.copy();return
        a,b=path[depth-1]
        if order[a]>order[b]:return
        order[a],order[b]=order[b],order[a]
        visit(depth-1,total+1)
        order[a],order[b]=order[b],order[a]
        visit(depth-1,total)
    visit(len(path),0)
    state=start.copy()
    history=[state.copy()]
    for layer in levels:
        for i,j in layer:
            if state[i]>state[j]:state[i],state[j]=state[j],state[i]
        history.append(state.copy())
    assert state==order and sum(sum(a!=b for a,b in zip(X,Y))for X,Y in zip(history,history[1:]))==2*high
    return dict(rows=history,total=high)

def view_c(k,o,i,value):
    if k=='EE08-128':
        levels=[-1]+[0]*128
        edges=[]
        for j,(row,mask)in enumerate(o['luts']):
            levels.append(1+max([0]+[levels[abs(a)]for a in row]))
            edges.extend([abs(a)-1,j+128] for a in row if a)
        return dict(levels=levels[1:],edges=edges,outputs=[abs(i)-1 for i in o['outputs']if i])
    if k=='YC05-10':return worst(o['layers'])
    if k=='YC07-28':
        P=o['points'];cuts=[]
        for a,b in combinations(range(len(P)),2):
            r,s=P[a];t,u=P[b]
            sides=[(x-r)*(u-s)>(y-s)*(t-r)for x,y in P]
            if sum(sides)==13:cuts.append([a,b,sum(1<<j for j,v in enumerate(sides)if v)])
        return dict(cuts=cuts)
    if k=='DX30-11':
        S=set(map(tuple,o['cells']))
        frames=[]
        for j in range(11):
            frames.append(sorted(S))
            hits=Counter((x+a,y+b)for x,y in S for a in (-1,0,1)for b in (-1,0,1) if a or b)
            S={p for p,v in hits.items()if v==3 or (v==2 and p in S)}
        assert S==set(map(tuple,frames[0]))
        return dict(frames=frames)
    if k=='DX31-10':
        A,B,C=o['squares']
        def incidence(R,T):
            H=Counter((a,b)for X,Y in zip(R,T)for a,b in zip(X,Y))
            return [H[(j//10,j%10)]for j in range(100)]
        return dict(hits=[incidence(A,B),incidence(A,C),incidence(B,C)],walk=[[10*a+b,10*a+c,10*b+c]for X,Y,Z in zip(A,B,C)for a,b,c in zip(X,Y,Z)])
    if k=='YC03-743':
        P=[[round(x/sqrt(sum(v*v for v in row)),7)for x in row]for row in o['points']]
        return dict(points=P)
    if k=='YC04-78':
        P=[[x/o['scale']for x in row]for row in o['points']]
        return dict(points=[[round(v,7) for v in row]for row in P],edges=[[i,j]for i,j in combinations(range(len(P)),2)if .9<=dist(P[i],P[j])<=1.1])
    if k=='YC06-31':
        P=[]
        for a,b,d in o['points']:
            t=a*a+b*b
            P.append([round(z/(t+d*d),10)for z in (2*a*d,2*b*d,t-d*d)])
        return dict(points=P,h=sqrt(float(value)/10**8))
    if k in ('ZS03-13','YC01-15','YC02-10'):
        t,q={'ZS03-13':(2,6),'YC01-15':(5,2),'YC02-10':(7,2)}[k]
        return dict(rows=[''.join(map(str,r))for r in o['rows']],t=t,q=q)
    if k=='AC30-12':return o
    return None

def view_d(k,o,i,value):
 f=k.split('-')[0]
 if f=='CS01':
  ids=set(o['ids']);groups=[0]*40;potential=[0]*40
  for j,(idx,weight) in enumerate(i['reward']):
   b=j*40//len(i['reward']);potential[b]+=weight
   if idx in ids:groups[b]+=weight
  return dict(v=groups,potential=potential)
 if f=='PR02':
  win=[]
  for hats in product(range(2),repeat=11):
   a=[s[sum(b<<h for h,b in enumerate(hats[:j]+hats[j+1:]))] for j,s in enumerate(o['strategy'])]
   win.append(int(any(x!='-' for x in a)and all(x=='-'or int(x)==b for x,b in zip(a,hats))))
  return dict(win=win)
 if f=='EC01':
  a=Counter()
  for idx in o['plan']:
   m,q,_,_=i['options'][idx];a[m]+=q
  return dict(v=[a[j]for j in range(1,7)])
 if f=='OR12':
  a=Counter(i['block_period'][x][1] for x in o['ids'])
  return dict(v=[a[j]for j in sorted(set(t for _,t in i['block_period']))])
 if f=='YD01':
  p=[(x/o['den'],y/o['den'])for x,y in o['centers']]
  d=min(dist(x,y)for x,y in combinations(p,2))
  return dict(p=[[(2*x-1)/(1+d),(2*y-1)/(1+d)]for x,y in p],r=d/(1+d))
 if f=='DG10':
  # Select pairs of crossing edges in integer space before the drawing is rounded.
  a=o['points'];c=[]
  def orient(u,v,w):
   x,y=a[u];r,s=a[v];m,n=a[w]
   return (r-x)*(n-y)-(m-x)*(s-y)
  for m in range(69):
   for j in range(1,68):
    u,v,w,z=m,(m+1)%69,(m+j)%69,(m+j+1)%69
    if orient(u,v,w)*orient(u,v,z)<0 and orient(w,z,u)*orient(w,z,v)<0:
     c.append([u,v,w,z]);break
  if not c:
   for u,w,v,z in combinations(range(69),4):
    if orient(u,v,w)*orient(u,v,z)<0 and orient(w,z,u)*orient(w,z,v)<0:c.append([u,v,w,z])
    if len(c)>19:break
  assert c
  return dict(c=c,points=a)
 if f=='GX10':
  adj=[set()for _ in range(32)];paths=[]
  for a,b in o['edges']:adj[a].add(b);adj[b].add(a)
  for a,b in o['edges']:
   choices=[(u,a,b,v)for u in sorted(adj[a]-adj[b]-{b})for v in sorted(adj[b]-adj[a]-{a})if v not in adj[u]]
   if choices:paths.append(choices[0])
  return dict(paths=paths,edges=o['edges'])
 return o

def layout(k,o,i,value):
 f=k.split('-')[0]
 if f=='ZO03':return {**o,**i}
 if f=='ZO01':
  c=Counter(j for v in o['ids']for j in i['members'][v])
  assert len(c)==2000 and min(c)==0
  return dict(hits=[c[x]for x in range(2000)])
 if f=='ZO02':
  trips=[i['members'][v]for v in o['ids']]
  assert sorted(sum(trips,[]))==list(range(551))
  return dict(trips=trips)
 if f=='ZO04':
  adj=[[]for _ in range(358)];deg=[0]*358;level=[0]*358
  for a,b in o['arcs']:
   if a and b:adj[a].append(b);deg[b]+=1
  q=deque(j for j in range(1,358) if not deg[j])
  while q:
   a=q.popleft()
   for b in adj[a]:
    level[b]=max(level[b],level[a]+1);deg[b]-=1
    if not deg[b]:q.append(b)
  assert not any(deg)
  c=Counter(level[1:])
  return dict(levels=[c[j]for j in range(max(level)+1)],start=[level[b]for a,b in o['arcs']if not a],end=[level[a]for a,b in o['arcs']if not b])
 if f=='DX32':
  a=set(map(tuple,o['cells']));frames=[sorted(a)]
  for _ in range(6):
   c=Counter((x+i,y+j)for x,y in a for i in range(-1,2)for j in range(-1,2)if i or j)
   a={v for v,n in c.items() if n==3 or (n==2 and v in a)}
   frames.append(sorted(a))
  assert frames[-1]==sorted((x,y-1)for x,y in frames[0])
  return dict(stages=frames)
 return o

PROJECTIONS = {
    'AC06-212': view_d,
    'AC16-6': layout,
    'AC30-12': view_c,
    'CD06-11': view_b,
    'CS01-25124': view_d,
    'CT24-12': view_b,
    'DG10-69': view_d,
    'DG12-75': view_d,
    'DG18-10': layout,
    'DG31-8': layout,
    'DS15-16': layout,
    'DS30-16': layout,
    'DT13-7': view_d,
    'DX30-11': view_c,
    'DX31-10': view_c,
    'DX32-6': layout,
    'EC01-6': view_d,
    'EE08-128': view_c,
    'EG08-28': view_d,
    'EG10-27': view_d,
    'EG22-312': layout,
    'EG23-336': view_b,
    'GO08-51': layout,
    'GX08-37': layout,
    'GX10-32': view_d,
    'GX30-16': layout,
    'OR12-11': view_d,
    'OR36-800': layout,
    'PR02-11': view_d,
    'YA01-30': view_a,
    'YA02-256': view_a,
    'YA03-100000': view_a,
    'YA04-60': view_a,
    'YA06-1000': view_a,
    'YA08-18': view_a,
    'YA09-40': view_a,
    'YB01-453': view_b,
    'YB02-11': view_b,
    'YB02-7': view_b,
    'YB03-75': view_b,
    'YB04-1056': view_b,
    'YB05-9': view_b,
    'YB06-11': view_b,
    'YC02-10': view_c,
    'YC03-743': view_c,
    'YC04-78': view_c,
    'YC05-10': view_c,
    'YC06-31': view_c,
    'YC07-28': view_c,
    'YD01-92': view_d,
    'ZD01-11': layout,
    'ZD02-12': layout,
    'ZO01-2000': layout,
    'ZO02-551': layout,
    'ZO03-31': layout,
    'ZO04-358': layout,
    'ZS01-24': layout,
    'ZS02-9': layout,
    'ZS03-13': view_c,
}

from geometry import draw_a, draw_b, draw_c, derive
PROJECTIONS.update(dict.fromkeys(['XA02-33', 'XA03-200', 'XA04-1000', 'XA05-978', 'XA06-1000', 'XA07-200', 'XA08-960', 'XA10-100', 'XA11-548', 'XA13-508', 'XA14-1024', 'XA17-100', 'XA18-35'], draw_a))
PROJECTIONS.update(dict.fromkeys(['XB01-11', 'XB02-13', 'XB03-41', 'XB03-48', 'XB04-60', 'XB04-64', 'XB07-81', 'XB08-65', 'XB09-23', 'XB11-40', 'XB12-41', 'XB13-11', 'XB15-26', 'XB16-21', 'XB17-15', 'XB18-56', 'XB19-13', 'XB19-9', 'XB20-20', 'XB21-12', 'XB21-16', 'XB22-13', 'XB23-10'], draw_b))
PROJECTIONS.update(dict.fromkeys(['XC01-128', 'XC02-57', 'XC03-41', 'XC04-79', 'XC05-42', 'XC06-53', 'XC07-100', 'XC08-250', 'XC09-100', 'XC10-100', 'XC12-119', 'XC13-68', 'XC14-26', 'XC15-29', 'XC17-41', 'XC18-97', 'XC23-6', 'XC24-14', 'XC25-8'], draw_c))
PROJECTIONS.update(dict.fromkeys(['WA09-7', 'WA09-8', 'WA33-2', 'WA33-66', 'WB28-2', 'WB52-128', 'WE01-159', 'WE01-200'], derive))
