from contextlib import closing
from flask import Flask, render_template, jsonify, request
import docker
from concurrent.futures import ThreadPoolExecutor
import secrets
import shlex
import sqlite3
from pathlib import Path
from datetime import datetime, timezone

DB = Path(__file__).with_name("activity.sqlite3")
def activity(name, action):
    with sqlite3.connect(DB) as db:
        db.execute("CREATE TABLE IF NOT EXISTS events (time TEXT, name TEXT, action TEXT)")
        db.execute("INSERT INTO events VALUES (?, ?, ?)", (datetime.now(timezone.utc).isoformat(), name, action))

app = Flask(__name__)
TOKEN = secrets.token_hex(24)

def client():
    return docker.from_env(timeout=120)

@app.route('/')
def home():
    return render_template('index.html', token=TOKEN)

@app.before_request
def protect():
    if request.method == 'POST' and request.headers.get('X-Token') != TOKEN:
        return jsonify(error='Invalid request'), 403

@app.errorhandler(docker.errors.DockerException)
def docker_error(error):
    return jsonify(error=str(error)), 503

def details(c):
    result = dict(id=c.short_id, name=c.name, image=c.attrs['Config']['Image'], status=c.status, cpu=None, memory=None, limit=None)
    if c.status == 'running':
        try:
            s = c.stats(stream=False)
            cpu, prev = s['cpu_stats'], s['precpu_stats']
            delta = cpu['cpu_usage']['total_usage'] - prev['cpu_usage']['total_usage']
            system = cpu.get('system_cpu_usage',0) - prev.get('system_cpu_usage',0)
            cores = cpu.get('online_cpus') or len(cpu['cpu_usage'].get('percpu_usage',[])) or 1
            result['cpu'] = round(delta/system*cores*100,2) if system > 0 and delta >= 0 else None
            m = s['memory_stats']
            result['memory'] = round(m.get('usage',0)/1048576,2)
            result['limit'] = round(m.get('limit',0)/1048576,2)
        except (docker.errors.DockerException, KeyError, ValueError):
            pass
    return result

@app.get('/api/images')
def images():
    with closing(client()) as d:
        return jsonify(sorted({tag for image in d.images.list() for tag in image.tags}))

@app.get('/api/performance/<cid>')
def performance(cid):
    with closing(client()) as d:
        c = d.containers.get(cid)
        state = c.attrs['State']
        result = dict(status=c.status, started=state.get('StartedAt'), image=c.attrs['Config']['Image'], platform=c.image.attrs.get('Os'), cores=c.attrs['HostConfig'].get('NanoCpus',0)/1e9)
        if c.status != 'running':
            return jsonify(result)
        s = c.stats(stream=False)
        cpu, prev = s.get('cpu_stats',{}), s.get('precpu_stats',{})
        delta = cpu.get('cpu_usage',{}).get('total_usage',0)-prev.get('cpu_usage',{}).get('total_usage',0)
        system = cpu.get('system_cpu_usage',0)-prev.get('system_cpu_usage',0)
        cores = cpu.get('online_cpus') or len(cpu.get('cpu_usage',{}).get('percpu_usage',[])) or 1
        m = s.get('memory_stats',{})
        usage, limit = m.get('usage'), m.get('limit')
        cache = m.get('stats',{}).get('total_inactive_file',m.get('stats',{}).get('inactive_file',0))
        if usage is not None and 0 <= cache < usage: usage -= cache
        nets = s.get('networks')
        disk = s.get('blkio_stats',{}).get('io_service_bytes_recursive')
        result.update(cpu=round(delta/system*cores*100,2) if system>0 and delta>=0 else None, memory=usage, limit=limit, memory_pct=100*usage/limit if usage is not None and limit else None, rx=sum(n.get('rx_bytes',0) for n in nets.values()) if nets is not None else None, tx=sum(n.get('tx_bytes',0) for n in nets.values()) if nets is not None else None, read=sum(x['value'] for x in disk if x['op'].lower()=='read') if disk is not None else None, write=sum(x['value'] for x in disk if x['op'].lower()=='write') if disk is not None else None, pids=s.get('pids_stats',{}).get('current'), timestamp=__import__('time').time())
        return jsonify(result)

@app.get('/api/containers')
def containers():
    with closing(client()) as d:
        items = d.containers.list(all=True)
        with ThreadPoolExecutor(max_workers=6) as pool:
            return jsonify(list(pool.map(details,items)))

@app.post('/api/containers/<cid>/<action>')
def manage(cid, action):
    if action not in ('start','stop','restart','pause','unpause','remove'):
        return jsonify(error='Unknown action'),400
    with closing(client()) as d:
        c = d.containers.get(cid)
        name = c.name
        getattr(c,action)()
        activity(name, action)
    return jsonify(message=f'{action.capitalize()} successful')

@app.get('/api/containers/<cid>/logs')
def logs(cid):
    with closing(client()) as d:
        c = d.containers.get(cid)
        raw = c.logs(tail=500, timestamps=True, stdout=True, stderr=True)
        return jsonify(logs=(raw or b'').decode('utf-8',errors='replace'), name=c.name, command=c.attrs['Config'].get('Cmd'), driver=c.attrs['HostConfig']['LogConfig']['Type'])

@app.get('/api/activity')
def events():
    with sqlite3.connect(DB) as db:
        db.execute("CREATE TABLE IF NOT EXISTS events (time TEXT, name TEXT, action TEXT)")
        return jsonify(db.execute("SELECT time,name,action FROM events ORDER BY rowid DESC LIMIT 500").fetchall())

@app.post('/api/create')
def create():
    data = request.get_json(silent=True) or {}
    image = str(data.get('image','')).strip()
    name = str(data.get('name','')).strip()
    if not image or not name:
        return jsonify(error='Image and name are required'),400
    with closing(client()) as d:
        try:
            d.images.get(image)
        except docker.errors.ImageNotFound:
            d.images.pull(image)
        options = {}
        try:
            if data.get('cpu'): options['nano_cpus'] = int(float(data['cpu'])*1e9)
            if data.get('memory'): options['mem_limit'] = str(int(data['memory']))+'m'
            if data.get('host_port') or data.get('container_port'):
                hp, cp = int(data['host_port']), int(data['container_port'])
                if not (1 <= hp <= 65535 and 1 <= cp <= 65535): raise ValueError()
                options['ports'] = {f'{cp}/tcp': ('127.0.0.1',hp)}
            if any(v <= 0 for v in [options.get('nano_cpus',1),int(data.get('memory') or 1)]): raise ValueError()
        except (ValueError, TypeError, KeyError, OverflowError):
            return jsonify(error='Invalid resource limit or port'),400
        if data.get('command'):
            try: options['command'] = shlex.split(data['command'])
            except ValueError: return jsonify(error='Invalid command quoting'),400
        env = {}
        for line in data.get('environment','').splitlines():
            if not line.strip(): continue
            if '=' not in line: return jsonify(error='Use KEY=value for environment variables'),400
            key,value = line.split('=',1)
            env[key.strip()] = value
        if env: options['environment'] = env
        c = d.containers.create(image,name=name,**options)
        activity(name, 'created')
        if data.get('start'):
            c.start()
            activity(name, 'started')
            __import__('time').sleep(1)
            c.reload()
            if c.status != 'running':
                state = c.attrs.get('State', {})
                activity(name, 'startup failed')
                return jsonify(error=f"Container created but stopped (exit code {state.get('ExitCode')}). Check Logs and startup command."), 400
    return jsonify(message='Container created successfully')

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)