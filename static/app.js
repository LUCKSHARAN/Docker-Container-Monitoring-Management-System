const $ = id => document.getElementById(id);
const token = document.querySelector('meta[name=token]').content;
let busy = false;
async function api(url, data) {
  const response = await fetch(url, data === undefined ? {} : {method:'POST',headers:{'Content-Type':'application/json','X-Token':token},body:JSON.stringify(data)});
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'Request failed');
  return result;
}
function cell(row, value) { const td = row.insertCell(); td.textContent = value; return td; }
function button(parent, label, fn) { const b = document.createElement('button'); b.textContent=label; b.onclick=fn; parent.append(b); }
async function refresh() {
  if(busy) return;
  busy=true;
  try { render(await api('/api/containers')); $('message').textContent='Updated: '+new Date().toLocaleTimeString(); }
  catch(e) { $('message').textContent='Docker unavailable: '+e.message; $('rows').replaceChildren(); $('summary').replaceChildren(); }
  finally { busy=false; }
}
function render(items) {
  $('summary').replaceChildren(); $('rows').replaceChildren();
  updateTargets(items);
  for(const [label,n] of [['Total',items.length],['Running',items.filter(c=>c.status==='running').length],['Stopped',items.filter(c=>['exited','created','dead'].includes(c.status)).length],['Paused',items.filter(c=>c.status==='paused').length]]) {
    const div=document.createElement('div'); div.className='stat'; div.textContent=label; const strong=document.createElement('strong'); strong.textContent=n; div.append(strong); $('summary').append(div);
  }
  for(const c of items) {
    const row=$('rows').insertRow(); const name=cell(row,c.name); const small=document.createElement('small'); small.textContent=c.image; name.append(small);
    cell(row,c.status).className=c.status; cell(row,c.cpu===null?'—':c.cpu+'%'); cell(row,c.memory===null?'—':c.memory+' / '+c.limit);
    const actions=cell(row,'');
    const allowed=c.status==='running'?['stop','restart','pause']:c.status==='paused'?['unpause']:['exited','created'].includes(c.status)?['start','remove']:c.status==='dead'?['remove']:[];
    for(const a of allowed) button(actions,a,()=>{if(a!=='remove'||confirm('Remove '+c.name+'?')) mutate('/api/containers/'+c.id+'/'+a,{});});
    button(actions,'Performance',()=>{$('target').value=c.id; resetPerformance(); $('performance').scrollIntoView({behavior:'smooth'});});
    button(actions,'Logs',()=>openLogs(c.id,c.name));
  }
  if(!items.length) cell($('rows').insertRow(),'No containers found.').colSpan=5;
}
async function mutate(url,data) {
  if(busy) { $('message').textContent='Please wait for the current request.'; return; }
  busy=true; $('message').textContent='Working...';
  try { await api(url,data); render(await api('/api/containers')); $('message').textContent='Operation successful'; loadActivity(); }
  catch(e){$('message').textContent=e.message;} finally{busy=false;}
}
$('create').onsubmit=async e=>{e.preventDefault();const f=e.target, data=Object.fromEntries(new FormData(f));data.image=$('image').value.trim();if(!data.host_port)delete data.container_port;const key=passwordKey();if(key){const value=$('dbPassword').value;if(!value.trim()||/[\r\n]/.test(value)){ $('createStatus').textContent='Enter a database password.';return;}data.environment=(data.environment||'')+'\n'+key+'='+value;}if(!data.image){$('createStatus').textContent='Select or enter an image.';return;}const submit=f.querySelector('button[type=submit]');submit.disabled=true;$('createStatus').textContent='Creating container…';try{const r=await api('/api/create',data);$('createStatus').textContent=r.message; $('dbPassword').value='';}catch(err){$('createStatus').textContent=err.message;}finally{submit.disabled=false;refresh();loadActivity();}};
$('refresh').onclick=refresh; $('close').onclick=()=>{$('logPanel').hidden=true;};

const catalog = {'Operating systems':['ubuntu:24.04','ubuntu:22.04','alpine:latest','debian:12','fedora:latest','rockylinux:9','almalinux:9'],'Web servers':['nginx:alpine','nginx:latest','httpd:2.4','caddy:2'],'Languages':['python:3.12-slim','node:22-alpine','eclipse-temurin:21','php:8.3','golang:1','ruby:3','rust:1'],'Databases':['mysql:8.4','postgres:16','mongo:7','mariadb:11'],'Caching':['redis:7','memcached:1.6'],'Messaging':['rabbitmq:3-management'],'Utilities':['busybox:latest','adminer:latest'],'Local images':[],'Custom image':[]};
function options(el, values){el.replaceChildren(...values.map(v=>new Option(v,v)));}
options($('category'),Object.keys(catalog));
function repoName(){return $('image').value.split(':')[0];}
function passwordKey(){return {mysql:'MYSQL_ROOT_PASSWORD',mariadb:'MARIADB_ROOT_PASSWORD',postgres:'POSTGRES_PASSWORD'}[repoName()];}
function defaults(){const f=$('create').elements, repo=repoName();const ports={nginx:80,httpd:80,caddy:80,mysql:3306,postgres:5432,mongo:27017,mariadb:3306,redis:6379,memcached:11211,rabbitmq:15672,adminer:8080};const os=['ubuntu','alpine','debian','fedora','rockylinux','almalinux','busybox'].includes(repo);const custom=['Custom image','Local images'].includes($('category').value);f.command.value=os?"sh -c 'while true; do echo Container-alive; sleep 5; done'":'';f.host_port.value=ports[repo]?(ports[repo]===80?8080:ports[repo]):'';f.container_port.value=ports[repo]||'';f.environment.value='';$('hostChoice').hidden=!ports[repo]&&!custom;$('containerPortChoice').hidden=!ports[repo]&&!custom;const key=passwordKey();$('passwordChoice').hidden=!key;$('dbPassword').disabled=!key;$('dbPassword').required=!!key;$('dbPassword').value='';$('passwordLabel').textContent=repo==='postgres'?'Database password *':'Root password *';$('imageHint').textContent=os?'Ready to run: heartbeat logs are configured automatically.':key?'Enter a database password. Ports are optional.':custom?'Custom images may need extra settings. Check the image documentation.':'Uses the original image startup command. Clear the host port if access from your computer is not needed.';}
async function selectCategory(){const category=$('category').value; if(category==='Local images'){try{catalog[category]=await api('/api/images');}catch(e){$('message').textContent=e.message;}} if($('category').value!==category)return; options($('imageSelect'),catalog[category]); $('image').value=$('imageSelect').value; $('imageChoice').hidden=category==='Custom image'; $('customChoice').hidden=category!=='Custom image'; defaults();}
$('category').onchange=selectCategory; $('imageSelect').onchange=()=>{$('image').value=$('imageSelect').value;defaults();};$('image').onchange=defaults;selectCategory();
let logId='', logRaw='', logBusy=false;
function showLogs(){const q=$('logSearch').value.toLowerCase(); $('logs').textContent=logRaw?logRaw.split('\n').filter(x=>x.toLowerCase().includes(q)).join('\n')||'No matching lines.':'No application output yet. Check startup command and generate application traffic.'; if($('autoScroll').checked)$('logs').scrollTop=$('logs').scrollHeight;}
async function loadLogs(){if(!logId||logBusy||$('logPanel').hidden)return; const id=logId;logBusy=true;try{const r=await api('/api/containers/'+id+'/logs');if(id!==logId)return;logRaw=r.logs;$('logInfo').textContent=r.name+' | Driver: '+r.driver+' | Command: '+JSON.stringify(r.command)+' | Updated '+new Date().toLocaleTimeString();showLogs();}catch(e){if(id===logId)$('logInfo').textContent='Log retrieval failed: '+e.message;}finally{logBusy=false;}}
function openLogs(id,name){logId=id;logRaw='';$('logs').textContent='Loading…';$('logInfo').textContent=name;$('logPanel').hidden=false;loadLogs();$('logPanel').scrollIntoView({behavior:'smooth'});}
$('logSearch').oninput=showLogs;$('logRefresh').onclick=loadLogs;$('logDownload').onclick=()=>{const u=URL.createObjectURL(new Blob([logRaw],{type:'text/plain'}));const a=document.createElement('a');a.href=u;a.download='container-'+logId+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
async function loadActivity(){try{const events=await api('/api/activity');$('events').replaceChildren();for(const e of events){const r=$('events').insertRow();e.forEach(v=>cell(r,v));}if(!events.length)cell($('events').insertRow(),'No portal operations recorded yet.').colSpan=3;}catch(e){$('events').replaceChildren();cell($('events').insertRow(),e.message).colSpan=3;}}
$('activityRefresh').onclick=loadActivity;loadActivity();setInterval(loadActivity,10000);setInterval(loadLogs,3000);
let history=[], previous=null, generation=0, collecting=false;
const graphs=[['CPU utilization','%', ['cpu']],['Memory utilization','%', ['memory_pct']],['Memory consumption','MiB',['memory_mib']],['Network activity','KiB/s',['rx_rate','tx_rate']],['Disk activity','KiB/s',['read_rate','write_rate']],['Process count','PIDs',['pids']]];
function updateTargets(items){const old=$('target').value; $('target').replaceChildren(new Option('Select a container',''),...items.map(c=>new Option(c.name+' ('+c.status+')',c.id))); if(items.some(c=>c.id===old))$('target').value=old; else if(old)resetPerformance();}
function resetPerformance(){generation++;history=[];previous=null;$('metrics').replaceChildren();$('graphs').replaceChildren();$('perfStatus').textContent='Waiting for live data...';collect();}
$('target').onchange=resetPerformance;
function fmt(v){return Number.isFinite(v)?v.toFixed(1):'—';}
function draw(){ $('graphs').replaceChildren(); for(const [title,unit,keys] of graphs){const panel=document.createElement('article'); const heading=document.createElement('h3');heading.textContent=title;panel.append(heading);const legend=document.createElement('small');legend.textContent=keys.map(k=>k.replace('_rate','')+': '+fmt(history.at(-1)?.[k])+' '+unit).join(' | ');panel.append(legend);const canvas=document.createElement('canvas');canvas.width=600;canvas.height=180;panel.append(canvas);$('graphs').append(panel);const ctx=canvas.getContext('2d');const max=Math.max(unit==='%'?100:1,...history.flatMap(p=>keys.map(k=>p[k]??0)));ctx.font='12px Arial';ctx.strokeStyle='#e0e7ef';ctx.fillStyle='#52647a';for(let i=0;i<=4;i++){let y=12+i*35;ctx.beginPath();ctx.moveTo(50,y);ctx.lineTo(590,y);ctx.stroke();ctx.fillText(fmt(max*(1-i/4)),2,y+4);}const end=history.at(-1)?.timestamp??0;keys.forEach((k,j)=>{ctx.strokeStyle=['#2463a6','#159c86'][j];ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=2;ctx.beginPath();let active=false;for(const p of history){if(!Number.isFinite(p[k])){active=false;continue;}const x=590-(end-p.timestamp)*9,y=152-p[k]/max*140;if(active)ctx.lineTo(x,y);else ctx.moveTo(x,y);active=true;}ctx.stroke();for(const p of history){if(Number.isFinite(p[k])){ctx.beginPath();ctx.arc(590-(end-p.timestamp)*9,152-p[k]/max*140,2,0,Math.PI*2);ctx.fill();}}});ctx.fillStyle='#52647a';ctx.fillText('60 seconds ago',50,174);ctx.fillText('Now',560,174);}}
async function collect(){const id=$('target').value;if(!id||collecting)return;collecting=true;const gen=generation;try{const p=await api('/api/performance/'+id);if(gen!==generation)return;$('perfStatus').textContent=p.status+' | '+p.image+' | '+p.platform+' | '+(p.cores?p.cores+' CPU cores':'No explicit CPU quota');if(p.status!=='running'){history=[];previous=null;$('metrics').replaceChildren();$('graphs').replaceChildren();return;}p.memory_mib=p.memory==null?null:p.memory/1048576;for(const k of ['rx','tx','read','write']){const dt=p.timestamp-(previous?.timestamp??p.timestamp);p[k+'_rate']=dt>0&&p[k]!=null&&previous?.[k]!=null&&p[k]>=previous[k]?(p[k]-previous[k])/dt/1024:null;}previous=p;history.push(p);history=history.filter(x=>p.timestamp-x.timestamp<=60);$('metrics').replaceChildren();for(const [label,value] of [['CPU',fmt(p.cpu)+'%'],['Memory',fmt(p.memory_mib)+' / '+fmt(p.limit==null?null:p.limit/1048576)+' MiB'],['Processes',p.pids??'—'],['Uptime',Number.isFinite(Date.parse(p.started))?Math.max(0,Math.floor((Date.now()-Date.parse(p.started))/1000))+' s':'—']]){const div=document.createElement('div');div.className='stat';div.textContent=label;const strong=document.createElement('strong');strong.textContent=value;div.append(strong);$('metrics').append(div);}draw();}catch(e){if(gen===generation){$('perfStatus').textContent=e.message;previous=null;history=[];$('metrics').replaceChildren();$('graphs').replaceChildren();}}finally{collecting=false;}}
refresh();setInterval(refresh,10000);setInterval(collect,3000);
