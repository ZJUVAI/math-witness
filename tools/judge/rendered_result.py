"""Pure derivations for published verified frames, called only after evaluator acceptance."""
from fractions import Fraction as F
import json

def enrich(k,frame):
 from projections import PROJECTIONS
 if k in PROJECTIONS:
  from core import SITE
  scene=json.loads((SITE/'scenes'/(k+'.json')).read_bytes())
  raw=json.loads(frame['raw'])
  view=PROJECTIONS[k](k,raw,scene.get('instance',{}),F(frame['value']))
  if view is not None and view is not raw:frame['drawing']=json.loads(json.dumps(view,allow_nan=False))
  return
 if k!='DG20-30':return
 # Squared norm in Q(sqrt(3),sqrt(11)), retaining all four exact coefficients.
 o=json.loads(frame['raw'])
 links=[]
 for i,a in enumerate(o['points']):
  for j,b in enumerate(o['points'][:i]):
   s=[0]*4
   for u,v in zip(a,b):
    x,y,z,w=[q-r for q,r in zip(u,v)]
    s[0]+=x*x+3*y*y+11*z*z+33*w*w
    s[1]+=2*(x*y+11*z*w)
    s[2]+=2*(x*z+3*y*w)
    s[3]+=2*(x*w+y*z)
   if s==[o['denominator']**2,0,0,0]:links.append([j,i])
 if len(links)!=F(frame['value']):raise ValueError('unit contacts disagree')
 frame['links']=links

def update_summary(item,task):
 sign=1 if task['dir']=='max' else -1
 best=max([task['w']]+[f['value'] for f in item['frames'] if f.get('author')],key=lambda v:sign*F(v))
 x,t=F(best),F(task['t'])
 gap=abs(t-x)/(max(abs(t),abs(x)) or 1)
 item.update(best=best,room=f'{float(gap):.2%}')
