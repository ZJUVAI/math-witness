"""Evaluate only the fixed, versioned public verifier in a clean child process."""
import sys,resource,hashlib,json,zipfile
from pathlib import Path
from fractions import Fraction
D=Path(__file__).resolve().parent
resource.setrlimit(resource.RLIMIT_CPU,(90,92))
if sys.platform=='linux':resource.setrlimit(resource.RLIMIT_AS,(1073741824,1073741824))
k=sys.argv[1];t=json.loads((D/'tasks.json').read_bytes())[k]
p=D.parents[1]/'docs/kits'/(k+'.zip')
if hashlib.sha256(p.read_bytes()).hexdigest()!=t['sha']:raise RuntimeError('kit')
import tempfile
temp = tempfile.TemporaryDirectory()
root = Path(temp.name)
with zipfile.ZipFile(p) as z:
    code=z.read('v2/verify.py')
    if 'v2/instance.json' in z.namelist():
        (root/'instance.json').write_bytes(z.read('v2/instance.json'))
g={'__name__':'official','__file__':str(root/'verify.py')}
exec(compile(code,'official.py','exec'),g)
raw=sys.stdin.buffer.read(1048577)
try:q=Fraction(g['verify'](t['f'],t['n'],g['parse'](raw)))
except (ValueError,KeyError,TypeError,IndexError,RecursionError,g['Invalid']):
    print('invalid')
else:print(str(q))
