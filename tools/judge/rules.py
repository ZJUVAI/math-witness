from fractions import Fraction as F
from decimal import Decimal, localcontext, ROUND_HALF_UP


def score(direction,l,s,t,x):
 if t is None or x is None:return None
 d={'max':1,'min':-1}[direction]
 l,s,t,x=[F(v)*d for v in (l,s,t,x)]
 if not l<s<t:raise ValueError('invalid anchors')
 if x>t:raise ValueError('hold for review')
 if x<=l:return F(0)
 if x<=s:return 60*(x-l)*(t-s)/((s-l)*(t-x))
 return 60+40*(x-s)/(t-s)

def show(q):
 if q is None:return '—'
 if q.denominator==1:return str(q)
 with localcontext()as c:
  c.prec=38
  v=(Decimal(q.numerator)/Decimal(q.denominator)).quantize(Decimal('0.01'),rounding=ROUND_HALF_UP)
 if v==60:return '<60' if q<60 else '>60'
 if v==100:return '<100'
 if v==0:return '<0.01'
 return str(v)
