"""CI for an immutable, controller-validated package. Never check out a fork."""
import hashlib, io, json, os, re, subprocess, tempfile, urllib.request, zipfile
from pathlib import Path

IMAGE = 'docker.io/library/python@sha256:139b4d7d7a59d354cc889099e972f4b3e1652b71ee03209024e74c76660d8ac7'
ROOT = Path(__file__).resolve().parents[1]
M = 1048576

def require(ok):
    if not ok:
        raise ValueError("Inconsistent package or output")

def digest(data):
    return hashlib.sha256(data).hexdigest()

def extract(data, p):
    require(len(data) <= 2*M and digest(data) == p['archive'])
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        require(sorted(z.namelist()) == ['SHA256SUMS','construction.json','program.json','src/solve.py'])
        require(all(v.compress_type == zipfile.ZIP_STORED and not v.flag_bits
                    and v.file_size == v.compress_size <= M and v.external_attr>>16 == 0o100644
                    for v in z.infolist()))
        src = z.read('src/solve.py')
        require(0 < len(src) <= M//2 and digest(src)==p['source'])
        require(digest(z.read('construction.json')) == p['expected'])
    name = p['task']
    require(re.fullmatch(r'[A-Z0-9]{3,4}-[0-9]+',name))
    kit = (ROOT/'docs/kits'/(name+'.zip')).read_bytes()
    require(digest(kit)==p['kit'])
    with zipfile.ZipFile(io.BytesIO(kit)) as z:
        instance = z.read('v2/instance.json') if 'v2/instance.json' in z.namelist() else b''
    return src,instance

def run(p):
    require(re.fullmatch('[0-9a-f]{40}',p['blob']))
    require(re.fullmatch(r'[a-zA-Z0-9-]+/[a-zA-Z0-9_.-]+',p['repo']))
    require(re.fullmatch(r'[0-9a-f]{40}',p['head']))
    require(re.fullmatch(r'(?:programs|v2-submissions)/[a-z0-9-]+/[A-Z0-9]{3,4}-[0-9]+/submission[.]zip',p['path']))
    url='https://raw.githubusercontent.com/'+p['repo']+'/'+p['head']+'/'+p['path']
    class FixedHost(urllib.request.HTTPRedirectHandler):
        def redirect_request(self,*args):return None
    client=urllib.request.build_opener(FixedHost)
    with client.open(url,timeout=35) as stream:
        src,instance=extract(stream.read(2*M+1),p)
    subprocess.run(['docker','pull',IMAGE],check=True,timeout=90)
    with tempfile.TemporaryDirectory() as d:
        root=Path(d)
        submission=root/'submission'
        (submission/'src').mkdir(parents=True)
        submission.chmod(0o755)
        (submission/'src').chmod(0o755)
        mounts=['--mount','type=bind,src='+str(submission)+',dst=/submission,readonly']
        def bind(name,path,data,readonly):
            f=root/name
            f.write_bytes(data)
            f.chmod(0o444 if readonly else 0o666)
            mounts.extend(['--mount', 'type=bind,src='+str(f)+',dst='+path+(',readonly' if readonly else '')])
            return f
        (submission/'src/solve.py').write_bytes(src)
        (submission/'src/solve.py').chmod(0o444)
        if instance:
            bind('instance.json','/v2/instance.json',instance,True)
        (submission/'construction.json').touch()
        output=bind('output','/submission/construction.json',b'',False)
        bootstrap = '''
import resource as r, os, runpy
for kind, value in [(r.RLIMIT_NPROC,1),(r.RLIMIT_NOFILE,32),(r.RLIMIT_AS,1073741824)]:
    r.setrlimit(kind,(value,value))
if os.getuid()!=54027 or os.geteuid()!=54027:
    raise RuntimeError('non-root identity required')
runpy.run_path('src/solve.py',run_name='__main__')
'''
        args=['docker','create','--name','mw-replay','--pull=never','--network=none',
              '--user=54027:54027','--cap-drop=ALL','--security-opt=no-new-privileges',
              '--read-only','--pids-limit=8','--cpus=1','--memory=1g','--memory-swap=1g',
              '--ulimit=cpu=300:300','--ulimit=core=0:0',
              '--ulimit=fsize=1048576:1048576','--log-driver=none',
              '--ipc=none','--workdir=/submission',*mounts,IMAGE,'python3','-ISB','-c',
              bootstrap]
        # Start detached. Do not expose program logs, environment or network to Actions.
        subprocess.run(args,check=True,timeout=25)
        subprocess.run(['docker','start','mw-replay'],check=True,timeout=20)
        try:
            subprocess.run(['docker','wait','mw-replay'],check=True,timeout=315)
        except subprocess.TimeoutExpired:
            subprocess.run(['docker','kill','mw-replay'],timeout=15,check=False)
            raise
        state=json.loads(subprocess.check_output(['docker','inspect','--format','{{json .State}}','mw-replay']))
        print('Container result',state['ExitCode'],'OOM',state['OOMKilled'])
        require(state['Status']=='exited' and state['ExitCode']==0 and not state['OOMKilled'])
        require(output.is_file() and 0 < output.stat().st_size <= M)
        require(digest(output.read_bytes())==p['expected'])
        print('Byte-for-byte reproduction passed.')

if __name__=='__main__':
    run(json.loads(Path(os.environ['GITHUB_EVENT_PATH']).read_bytes())['client_payload'])
