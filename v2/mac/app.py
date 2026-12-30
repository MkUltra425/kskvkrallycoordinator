"""Local Mac launcher. Use only fixed Jeabslist player and Mystic Trial routes."""
import json, re, secrets, subprocess, time, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PAGE = (ROOT / 'index.html' if (ROOT / 'index.html').exists() else ROOT.parent / 'index.html')
route = '/' + secrets.token_urlsafe(32)
last_activity = time.monotonic()

def get_key():
    r = subprocess.run(['/usr/bin/security','find-generic-password','-a','jeabslist',
                        '-s','Jeabslist Pull Power App','-w'], capture_output=True,timeout=12)
    return r.stdout.decode().strip() if not r.returncode else ''

def fetch_data(path,key):
    if not re.fullmatch(r'[A-Za-z0-9_.-]{10,200}',key):
        return 401,b'{}'
    r = subprocess.run(['/usr/bin/curl','-q','-sS','--connect-timeout','5','--max-time','9','--max-filesize','1048576',
       '-A','RallyCoordinator-Mac/1.0','-H','@-','-w','\\n%{http_code}',
       'https://jeabslist.com/api/v1/'+path],
       input=('Authorization: Bearer '+key+'\nAccept: application/json\n').encode(),capture_output=True)
    body,_,status=r.stdout.rpartition(b'\n')
    if r.returncode==28: return 504,b'{}'
    if r.returncode or not status.isdigit():
        return 502,b'{}'
    if status!=b'200':
        return (int(status) if status in (b'401',b'402',b'403',b'404',b'429') else 502),b'{}'
    return 200,body

RANK_DIR = Path.home() / 'Library/Application Support/Rally Coordinator/Mystic Trials'

def ranking_store(q):
    kingdom=q.get('kingdom')
    if not isinstance(kingdom,str) or not re.fullmatch('[1-9][0-9]{0,5}',kingdom):
        return 400,b'{}'
    dest=RANK_DIR/(kingdom+'.json')
    if q.get('action')=='read':
        try:
            return 200,dest.read_bytes()
        except FileNotFoundError:
            return 200,b'null'
    if q.get('action')=='clear':
        dest.unlink(missing_ok=True)
        return 200,b'{}'
    rows=q.get('rows')
    if q.get('action')!='save' or not isinstance(rows,list) or not 1<=len(rows)<=20:
        return 400,b'{}'
    clean=[]
    for item in rows:
        if not isinstance(item,dict):return 400,b'{}'
        rank,name,fid=item.get('rank'),item.get('name'),item.get('id')
        if (type(rank)!=int or not 1<=rank<=20 or not isinstance(name,str)
                or not 1<=len(name)<=120 or not isinstance(fid,str)
                or not re.fullmatch('[1-9][0-9]{0,14}',fid)):
            return 400,b'{}'
        clean.append(dict(rank=rank,name=name,id=fid))
    RANK_DIR.mkdir(parents=True,exist_ok=True,mode=0o700)
    tmp=dest.with_suffix('.'+secrets.token_hex(10)+'.tmp')
    try:
        tmp.write_text(json.dumps(dict(time=int(time.time()*1000),rows=clean)),encoding='utf8')
        tmp.replace(dest)
    finally:
        tmp.unlink(missing_ok=True)
    return 200,b'{}'

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def send(self,status,body=b'{}',kind='application/json'):
        self.send_response(status)
        self.send_header('Content-Type',kind)
        self.send_header('Cache-Control','no-store')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def valid(self):
        return self.headers.get('Host')==host and self.path.split('?')[0]==route
    def do_GET(self):
        global last_activity
        if not self.valid(): return self.send(404)
        last_activity=time.monotonic()
        page=PAGE.read_text().replace('const macLookup=false;', 'const macLookup=true;setInterval(()=>fetch(location.pathname,{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"}).catch(()=>{}),60000);')
        self.send(200,page.encode(),'text/html; charset=UTF-8')
    def do_POST(self):
        global last_activity
        if not self.valid() or self.headers.get('Origin')!='http://'+host or self.headers.get('Content-Type')!='application/json':
            return self.send(403)
        try:
            n=int(self.headers.get('Content-Length','0'))
            storage=self.path==route+'?rank-cache'
            if not 0<n<=(20000 if storage else 128):return self.send(400)
            q=json.loads(self.rfile.read(n))
            last_activity=time.monotonic()
            if q=={}:return self.send(200)
            if not isinstance(q,dict): return self.send(400)
            if storage:return self.send(*ranking_store(q))
            if isinstance(q.get('kingdom'),str) and re.fullmatch('[1-9][0-9]{0,5}',q['kingdom']):
                path='kingdoms/'+q['kingdom']+'/leaderboards/20'
            elif isinstance(q.get('id'),str) and re.fullmatch('[0-9]{1,15}',q['id']):
                path='players/'+q['id']+'?refresh=1'
            else:
                return self.send(400)
            token=self.headers.get('Authorization','')
            try:
                key=token[7:] if token.startswith('Bearer ') else get_key()
            except (OSError, subprocess.TimeoutExpired):
                return self.send(401)
            self.send(*fetch_data(path,key))
        except (ValueError, OSError):
            self.send(502)

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
        host='127.0.0.1:'+str(server.server_port)
        server.timeout=10
        webbrowser.open('http://'+host+route)
        while time.monotonic()-last_activity<1800:
            server.handle_request()
