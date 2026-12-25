from pathlib import Path
import sys,os,hashlib,io,json,zipfile,subprocess,base64,math,re
from fractions import Fraction as F
from rules import score,show
D=Path(__file__).resolve().parent
SITE=D.parents[1]/'docs'
tasks=json.loads((D/'tasks.json').read_bytes())
def sha(b):return hashlib.sha256(b).hexdigest()
class Invalid(Exception):pass
def require(condition,msg):
    if not condition: raise Invalid(msg)
def encode(b):return base64.b64encode(b).decode()
def kit(k):
    b=(D.parents[1]/'docs/kits'/(k+'.zip')).read_bytes()
    if tasks[k]['sha']!=sha(b):raise RuntimeError('kit mismatch')
    return zipfile.ZipFile(io.BytesIO(b))
def prepare(k,b):
    t=tasks[k];z=kit(k)
    try:
        a=zipfile.ZipFile(io.BytesIO(b))
        names=['SHA256SUMS','construction.json','program.json','src/solve.py']
        require(sorted(a.namelist())==names,'Use the kit packer with one source file at src/solve.py.')
        require(all(v.compress_type==zipfile.ZIP_STORED and v.external_attr>>16==0o100644 and not v.flag_bits and v.file_size==v.compress_size<=1048576 for v in a.infolist()),'Use the original uncompressed archive produced by pack.py.')
        files={p:a.read(p) for p in names}
        require(files[names[0]]==''.join(sha(files[n])+'  '+n+'\n' for n in names[1:]).encode(),'Checksum mismatch. Repack the submission.')
        ns={'__file__':str(D/'program/pack.py'),'__name__':'kit_packer'}
        exec(compile(z.read('program/pack.py'),'pack.py','exec'),ns)
        ns['metadata'](files['program.json'],t['f'],t['n'])
        h=json.loads(files['program.json']);code=files['src/solve.py']
        require(h['sources']==['src/solve.py']and h['entry']=='src/solve.py'and h['build']is None and h['dependencies']==[]and h['run'] in ('python3 src/solve.py','python src/solve.py'),'Use one Python 3.12 source, no build, no dependencies and python3 src/solve.py.')
        require(0<len(code)<=524288 and b'\x00'not in code and code.decode().strip(),'Use UTF-8 Python source up to 512 KiB.')
        return code,files['construction.json'],z.read('v2/instance.json')if 'v2/instance.json'in z.namelist()else b''
    except (ValueError,TypeError,zipfile.BadZipFile,RuntimeError,KeyError,OverflowError,RecursionError):
        raise Invalid('Invalid pack or manifest. Rebuild it with the matching verifier kit.')from None
