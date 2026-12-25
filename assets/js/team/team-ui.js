(function(){
'use strict';
const E=teamEngine_(),by=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const options=rows=>rows.map(([id,name])=>'<option value="'+esc(id)+'">'+esc(name)+'</option>').join('');
const select=(id,title,rows)=>'<label>'+title+'<select id="'+id+'">'+options(rows)+'</select></label>';
const field=(id,title,max=100)=>'<label>'+title+'<input id="'+id+'" maxlength="'+max+'" autocomplete="off"></label>';
const button=(id,title,kind='')=>'<button type="button" id="'+id+'" class="'+kind+'">'+esc(title)+'</button>';
const value=id=>by(id).value.trim(),now=()=>new Date().toISOString(),date=t=>new Date(t).toLocaleString('ko-KR');
const check=(v,m)=>{if(!v)throw Error(m)};
const cloud=window.FMCloud,C=FMCampus;
const homeName='업무 홈';
let preferredRound,preferredDept,focusRequest,launchKey;
const collapseNav=C.menu(by('navToggle'),by('nav'));
const fireAsset=r=>r.kind==='asset'&&E.states.includes(r.status)&&/소화기|소화전|소방|화재|경보|감지기|유도등|스프링클러/.test(r.category||'');
function toggleInfo(open){
 by('workMetadata').hidden=!open;
 by('workInfo').setAttribute('aria-expanded',String(open));
}
by('workInfo').onclick=()=>toggleInfo(by('workMetadata').hidden);
by('refresh').innerHTML=C.icon('RefreshCw');
by('refresh').setAttribute('aria-label','새로고침');
by('refresh').title='새로고침';

const googleHost=!!cloud||!!window.google?.script?.run;
const entry=new URLSearchParams(location.search);
if(entry.has('survey')&&!googleHost){FMRoundtrip.start(by('login'));return}
let special=['report','fire'].includes(entry.get('task'))?entry.get('task'):'';
const titles={report:'시설 이상 신고',fire:'소방시설 점검',check:'시설 점검',inventory:'재물조사'};
by('contextTitle').textContent=titles[entry.get('task')]||'공동 운영';
const local=!googleHost&&location.hostname==='127.0.0.1'&&location.port!=='8765'&&!new URLSearchParams(location.search).has('demo');
const provider=cloud?.direct?'전체 편집':cloud?'Google Drive':googleHost?'Google Workspace':local?'이 컴퓨터의 공동 서버':'예시 · 저장 안 됨';
let data,account,secret,trial,when,offline=false,auto=true,queue=[],tab='업무',busy=false,cacheKey,cacheName,selected,toastTimer;
function tell(msg,err=false){
 clearTimeout(toastTimer);by('error').textContent=err?msg:'';by('message').textContent=err?'':msg;
 if(!err)toastTimer=setTimeout(()=>by('message').textContent='',5500);
}
let reconnectPending=false;
async function run(fn,quiet=false){
 if(busy)return;
 busy=true;if(!quiet)tell('');
 try{await fn()}catch(e){

  if(cloud?.direct&&e.expired){tell(e.message,true);return}
  if(cloud&&e.expired){
   if(queue.length){tell('로그인이 만료됐어요. 미전송 기록을 유지하려면 이 탭을 열어 두고 새 탭에서 같은 계정으로 로그인한 뒤 다시 보내세요.',true);return}
   clearSession();location.replace('/api/login'+location.search);return
  }
  if(data&&/접근이 해제|권한이 변경|접속 키를 확인|기관 계정 확인 불가/.test(e.message))clearSession();
  tell(e.message||'작업을 마치지 못했습니다.',true);
  if(cloud?.direct&&!by('login').hidden)by('error').scrollIntoView({block:'nearest'})
 }
 finally{
  busy=false;
  if(reconnectPending){
   reconnectPending=false;
   if(data&&!trial&&navigator.onLine)queueMicrotask(()=>run(reconnect));
  }
 }
}
function bind(id,fn){if(by(id))by(id).onclick=()=>run(fn)}
function example(){
 trial=E.create(crypto.randomUUID(),'체험 기관','owner','시스템 관리자');
 for(const [rank,id] of ['field','manager','lead'].entries())trial.users.push({id,rank,name:E.roles[rank],epoch:1,enabled:true});
 trial.users.push({id:'employee',rank:0,name:'일반 교직원',employee:true,epoch:1,enabled:true});
 trial=E.command(trial,'owner',{op:'add',seq:0,key:trial.key,epoch:1,packet:{format:'FM-Operations-1',doc:crypto.randomUUID(),rows:[
  {kind:'room',id:'room-101',label:'예시동 · 101호',used:true,department:'시설팀'},
  {kind:'room',id:'room-102',label:'예시동 · 102호',used:null,department:''},
  {kind:'asset',id:'asset-01',label:'소화기 01',category:'소화기',status:'사용',location:'room-101',qr:'DEMO-01'},
  {kind:'drawing',id:'floor-01',label:'예시동 · 1층',plan:'r1'}
 ]}},now());
 account='field';return connect();
}
async function rpc(message){
 let res;
 if(trial){
  if(message.op!=='read')trial=E.command(trial,account,message,now());
  res={data:E.snapshot(trial,account)};
 }else if(cloud){res=await cloud.rpc(message)}else if(googleHost){
  res=await new Promise((resolve,reject)=>window.google.script.run.withSuccessHandler(resolve).withFailureHandler(e=>reject(Error(e.message))).teamRpc(data?{...message,known:{seq:data.seq,key:data.key,id:data.me.id,epoch:data.me.epoch,ledgers:data.rounds.map(r=>[r.id,r.members.filter(u=>u.id===data.me.id&&u.state==='승인').map(u=>u.dept)])}}:message));
 }else{
  let r;
  try{r=await fetch('./team-rpc',{method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000),body:JSON.stringify({id:account,token:secret,message})})}
  catch{throw Error('서버 연결 실패 · 네트워크와 공동 서버를 확인하세요.')}
  check(r.ok,'공동 서버 응답 오류 · 로컬 공동 서버에서 열어 주세요.');res=await r.json();
 }
 check(!res.error,res.error);
 if(res.logout){await exit();return res}
 check(res.data?.version===1&&(!data||res.data.key===data.key&&res.data.me.id===data.me.id&&data.me.epoch===res.data.me.epoch),'기관 또는 권한이 변경되었습니다. 로그아웃 후 다시 연결하세요.');
 if(res.data.reuseRows){
  for(const round of res.data.rounds){
   const old=data.rounds.find(r=>r.id===round.id);
   if(!round.rows&&old)round.rows=old.rows;
   check(round.rows,'대장 변경 · 다시 연결하세요.');
  }
 }
 data=res.data;when=now();if(message.op==='read'||message.op==='review'||message.op==='request')sendResults();return res;
}
function clearSession(){
 stopLink();
 stopDrive();
 collapseNav();toggleInfo(false);by('spaceLabel').textContent='';by('stamp').textContent='';by('urgent').textContent='';
 by('network').textContent='';by('contextTitle').textContent='공동 운영';
 FMRegister.stop();
 data=null;queue=[];secret=cacheKey=account=null;by('body').replaceChildren();by('user').textContent='';by('nav').replaceChildren();by('token').value='';by('work').hidden=by('logout').hidden=true;by('login').hidden=false;
 by('trial').replaceChildren();by('cloudTools')?.remove();if(cloud)by('logout').hidden=false;
}
async function exit(){
 if(cloud){
  try{await cloud.logout()}catch{tell('로그아웃을 확인하지 못했어요. 인터넷 연결 후 다시 시도하세요.',true);return}
 }
 clearSession();if(!cloud)location.reload();
}
// Cache is encrypted under the local random access token. No token in persistent storage.
const utf=new TextEncoder();
let lastSaved,cloudQueue;
async function deviceKey(){
 const name='FM.pending.v1';
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open(name,1);
  open.onupgradeneeded=()=>open.result.createObjectStore('keys');
  open.onerror=()=>reject(Error('기기 보관함을 열지 못했어요.'));
  open.onsuccess=async()=>{
   const db=open.result;
   try{
    const fresh=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    const tx=db.transaction('keys','readwrite'),store=tx.objectStore('keys'),q=store.get(name);
    tx.onabort=()=>reject(Error('기기 보관함 권한을 확인하세요.'));
    q.onsuccess=()=>{if(!q.result)store.put(fresh,name)};
    tx.oncomplete=()=>resolve(q.result||fresh);
   }catch(e){reject(e)}finally{db.close()}
  };
 });
}
async function saveQueue(){
 if(!cloudQueue||!data)return;
 const existing=localStorage.getItem(cloudQueue);
 check(existing===lastSaved,'다른 탭에서 미전송 내역이 변경됐습니다. 새로 연결하세요.');
 if(queue.length){
  const scope=cloudQueue,iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf.encode(scope)},await deviceKey(),utf.encode(JSON.stringify({queue,auto})));
  check(scope===cloudQueue&&localStorage.getItem(scope)===existing,'다른 탭의 미전송을 먼저 확인하세요.');
  const s=JSON.stringify([btoa(base64(iv)),btoa(base64(ct))]);localStorage.setItem(scope,s);lastSaved=s
 }
 else{localStorage.removeItem(cloudQueue);lastSaved=null}
}
async function cacheSetup(){
 if(googleHost||trial)return;
 const key=await crypto.subtle.digest('SHA-256',utf.encode('FM-TEAM-1/'+account+'/'+secret));
 cacheKey=await crypto.subtle.importKey('raw',key,'AES-GCM',false,['encrypt','decrypt']);
 cacheName='fm-team-1/'+account;lastSaved=localStorage.getItem(cacheName);
}
function base64(a){return Array.from(new Uint8Array(a).reduce((parts,b,i)=>{const j=i>>14;parts[j]=(parts[j]||'')+String.fromCharCode(b);return parts},[])).map(x=>x).join('')}
const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
async function save(){
 if(!cacheKey)return saveQueue();
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},cacheKey,utf.encode(JSON.stringify({data,queue,auto,when})));
 const write=()=>{
  check(localStorage.getItem(cacheName)===lastSaved,'다른 탭에서 저장했습니다. 이 탭을 새로 열어 주세요.');
  const text=JSON.stringify([btoa(base64(iv)),btoa(base64(ct))]);
  localStorage.setItem(cacheName,text);lastSaved=text;
 };
 if(navigator.locks)await navigator.locks.request(cacheName,write);else write();
}
async function resume(){
 if(!cacheKey)return null;
 const s=lastSaved;if(!s)return null;
 try{
  const [iv,ct]=JSON.parse(s);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv)},cacheKey,bytes(ct))));
 }catch{return null}
}
async function connect(){
 stopLink();
 if(window.google?.script?.url?.getLocation){
  const loc=await new Promise(resolve=>window.google.script.url.getLocation(resolve));
  for(const name of ['task','round','target','setup','qr'])if(loc.parameter?.[name])entry.set(name,loc.parameter[name]);
 }
 if(!trial&&!cloud&&!googleHost){account=value('who').toLowerCase();secret=by('token').value.trim();await cacheSetup()}
 let saved=await resume();offline=false;queue=[];auto=true;data=null;
 if(!navigator.onLine&&saved){
  ({data,when}=saved);offline=true;
 }else await rpc({op:'read',qr:entry.get('qr')});
 cloudQueue=null;
 if(googleHost&&!trial){
  cloudQueue='fm.outbox.'+await keyDigest(JSON.stringify([data.key,data.me.id,data.me.epoch]));
  lastSaved=localStorage.getItem(cloudQueue);
  if(lastSaved){const [iv,ct]=JSON.parse(lastSaved);
    const draft=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv),additionalData:utf.encode(cloudQueue)},await deviceKey(),bytes(ct))));
    queue=draft.queue;auto=false}
 }
 if(saved){
  const current=saved.data.key===data.key&&saved.data.me.id===data.me.id&&saved.data.me.epoch===data.me.epoch;
  if(current)({queue,auto}=saved);
  else if(saved.queue.length&&!confirm('이전 기관·권한의 미전송 자료는 보낼 수 없습니다. 이 기기에서 해당 사본을 지우고 새로 연결할까요?')){clearSession();return}
 }
 by('token').value='';by('login').hidden=true;by('logout').hidden=by('work').hidden=false;
 cloud?.tools(data,bind,button,tell);by('provider').textContent=provider;
 toggleInfo(false);by('spaceLabel').textContent=data.name;
 special=['report','fire'].includes(entry.get('task'))?entry.get('task'):'';
 preferredRound=entry.get('round')||location.hash.split('/')[2];selected=entry.get('target');focusRequest=null;
 preferredDept=null;
 launchKey='team.'+await keyDigest(JSON.stringify([data.key,data.me.id,data.me.epoch,data.me.rank]));
 tab=homeName;
 if(data.me.rank<0||location.hash.startsWith('#/i')||entry.get('task')==='inventory')tab='재물조사';
 else if(selected||special)tab='업무';
 else if(!data.records.length&&!data.rounds?.length)tab=homeName;
 else{
  const start=C.screen(launchKey),round=C.activeRound(data.rounds);
  if(start==='inventory'&&round){preferredRound=round.id;tab='재물조사'}
  if(start==='map')tab='도면 조회';
  if(start==='work'&&data.records.length)tab='업무';
  if(start==='inbox')tab='요청함';
  if(start==='check'&&data.records.some(r=>r.kind==='asset'&&E.states.includes(r.status))){special='check';tab='업무'}
 }
 const qr=entry.get('qr');if(qr){selected=data.qrTarget;tab=selected?'업무':homeName}
 if(data.canReport&&(special==='report'||qr&&selected))tab='신고하기';
 if(entry.get('task')==='schedule')tab='시설 예약';
 if(data.me.rank<0&&entry.get('task')!=='inventory'&&!location.hash.startsWith('#/i'))tab='참여 신청';
 if(E.employee(data.me)&&!['시설 예약','재물조사'].includes(tab))tab=data.canReport&&(selected||special==='report')?'신고하기':'시설서비스';
 if(data.me.rank>=0&&selected&&!data.records.some(r=>r.id===selected&&(r.kind!=='asset'||E.states.includes(r.status)))){selected=null;tell('이 계정의 목록에서 QR 대상을 찾을 수 없습니다.',true);tab='요청함'}
 if(trial){
  by('trial').innerHTML=select('demoUser','체험 역할',trial.users.map(u=>[u.id,u.name]));
  by('demoUser').value=account;
  by('demoUser').onchange=()=>run(async()=>{account=value('demoUser');await connect()});
 }
 render();await save();if(!offline&&auto&&queue.length)await flush();
}
const cmd=m=>rpc({...m,account:data.me.id,key:data.key,epoch:data.me.epoch,seq:data.seq});
const record=id=>data.records.find(r=>r.id===id);
const title=r=>r?.label||'미확인';
const show=v=>typeof v==='boolean'?(v?'사용':'미사용'):String(v);
const describe=(r,v=E.display(r))=>r.kind==='asset'?v.replace(/ · (.+)$/,(_,id)=>' · '+title(record(id))):v;
const pending=q=>['대기','보류','접수'].includes(q.status);
function indicator(){
 by('user').textContent=cloud?.direct?data.name+' · '+data.me.id:(cloud?data.name+' · ':'')+[...new Set([data.me.name,E.roles[data.me.rank]||"조사 신청자"])].join(' · ');
 by('stamp').textContent='r'+data.seq+' · '+date(when)+(cloud?.direct?' · '+by('cloudTools').querySelector('small').textContent:'');
 const urgent=data.requests.filter(q=>q.status==='접수'&&q.type==='긴급 신고').length;
 by('network').classList.toggle('cmPending',offline||!!queue.length);
 by('urgent').textContent=urgent?'긴급 신고 '+urgent+'건 · 요청함에서 확인하세요.':'';
 by('network').textContent=(offline?'오프라인 사본':'마지막 연결 성공')+' · 미전송 '+queue.reduce((n,x)=>n+x.length,0)+'건'+(offline&&googleHost?' · 이 브라우저에 보관':'');
}
async function flush(){
 const keep=cloud?.direct&&tab!=='미전송';
 check(navigator.onLine,'연결 후 다시 시도하세요.');
 await rpc({op:'read'});offline=false;
 while(queue.length){
  const items=queue[0];
  await cmd({op:'request',items});queue.shift();await save();
 }
 await save();
 if(keep){
  indicator();
  if(tab===homeName||tab==='요청함')render();
  else if(by('tab1'))by('tab1').innerHTML=C.icon('Inbox')+'요청함'+(data.requests.some(pending)?' · 확인':'');
  tell(data.requests.some(q=>q.status==='충돌')?'충돌이 있어요. 요청함에서 확인하세요.':'저장했어요. 다음 작업 전 새로고침으로 최신 값을 확인하세요.');
 }else{render();tell('최신 원본 확인 완료 · 요청 결과를 확인하세요.')}
}
async function refresh(){
 if(auto&&queue.length)return flush();
 await rpc({op:'read'});offline=false;await save();render();tell('최신 원본을 확인했습니다.');
}
const rehearsal={};
async function keyDigest(token){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',utf.encode(token))),x=>x.toString(16).padStart(2,'0')).join('');
}
function desk(){
 return {data,bind,mail:data.mailReady===true,
 send:async m=>{check(!offline,'연결한 뒤 다시 시도하세요.');const res=await cmd(m);await save();render();tell(res.mailWarning||'저장했어요.',!!res.mailWarning)},
 go:(t,target)=>{
  navigate(t);
  if(t==='요청함'&&data.requests.some(q=>q.id===target)){focusRequest=target;inbox()}
  if(t==='재물조사'&&target){preferredRound=target;render()}
  if(t==='시설 예약'&&target&&by('whichDay')){by('whichDay').value=data.bookings.find(x=>x.id===target)?.start.slice(0,10)||'';by('whichDay').onchange()}
 }};
}
function render(){
 FMRegister.stop();
 indicator();
 const n=data.requests.filter(q=>pending(q)&&E.canReview(data.me,record(q.target),q.type)||q.status==='접수'&&data.me.rank>=1).length;
 const tabs=data.me.rank<0?[]:['업무','요청함','미전송'];if(data.me.rank===3)tabs.push('기관 설정');
 tabs.push('재물조사');if(data.designated)tabs.push('비상 이양');
 const idFor=t=>({'시설서비스':'tabStaff','참여 신청':'tabJoin','신고하기':'tabIncident','유지보수':'tabJobs','시설 예약':'tabBookings','알림':'tabAlerts','업무':'tab0','요청함':'tab1','미전송':'tab2','기관 설정':'tab3','재물조사':'tabInventory','비상 이양':'tabEmergency','업무 홈':'tabHome','도면 조회':'tabMap','시설 점검':'tabCheck'})[t];
 const glyphs={'시설서비스':'House','참여 신청':'Users','신고하기':'TriangleAlert','유지보수':'ClipboardCheck','시설 예약':'Calendar','알림':'Bell','업무':'Building2','시설 점검':'ClipboardCheck','요청함':'Inbox','미전송':'UploadCloud','재물조사':'ScanLine','기관 설정':'Settings2','비상 이양':'KeyRound','업무 홈':'House','도면 조회':'Map'};
 if(data.me.rank>=0){
  tabs.splice(0,tabs.length,homeName,'도면 조회','업무','시설 예약','재물조사','시설 점검','요청함','미전송','알림',...tabs.filter(t=>t==='기관 설정'||t==='비상 이양'));
 }

 const staff=E.employee(data.me);
 if(staff)tabs.splice(0,tabs.length,'시설서비스','시설 예약','재물조사','알림');
 else if(data.me.rank>=0)tabs.splice(3,0,'유지보수');
 if(data.me.rank>=0&&data.canReport)tabs.push('신고하기');
 if(data.me.rank<0&&tab==='참여 신청')tabs.splice(0,tabs.length,'참여 신청');
 const available={'재물조사':['재물조사'],'도면 조회':['도면'],'시설 점검':['소방','시설'],'시설 예약':['예약'],'업무':['시설','도면','소방'],'유지보수':['유지보수','신고','시설','소방']};
 for(const t of tabs.slice())if(available[t]&&!available[t].some(k=>data.modules.includes(k)))tabs.splice(tabs.indexOf(t),1);
 if(!tabs.includes(tab)&&!(tab===homeName&&!staff)&&!(data.me.rank<0&&tab==='재물조사'))tab=tabs[0]||'참여 신청';
 const current=tab==='업무'&&['check','fire'].includes(special)?'시설 점검':tab;
 by('nav').classList.add('cmNav');by('nav').innerHTML=tabs.map(t=>{
  const group=t==='도면 조회'?'시설 관리':t==='재물조사'?'현장 업무':'';
  const label=t==='업무'?'공간·시설':cloud?.direct&&t==='기관 설정'?'작업 설정':t;
  const count=t==='알림'?data.alerts.filter(a=>!a.read).length:t==='요청함'?n:t==='미전송'?queue.flat().length:0;
  return (group?'<small class="cmGroup">'+group+'</small>':'')+'<button id="'+idFor(t)+'" aria-current="'+(current===t?'page':'false')+'">'+C.icon(glyphs[t])+label+(count?' '+count:'')+'</button>';
 }).join('');
 tabs.forEach(t=>bind(idFor(t),()=>navigate(t)));
 by('body').className=tab===homeName?'cmDash':'cmTask';
 by('work').classList.toggle('cmOnly',data.me.rank<0);by('navToggle').hidden=data.me.rank<0;
 if(tab!==homeName){
  const view=({'업무':special==='check'||special==='fire'?'check':'work','재물조사':'inventory','요청함':'inbox','도면 조회':'map'})[tab];
  C.remember(launchKey,view);
 }
 if(cloud?.direct)by('saveDrive').hidden=tab==='재물조사';
 by('contextTitle').textContent=tab==='업무'?(titles[special]||'공간·시설'):cloud?.direct&&tab==='기관 설정'?'작업 설정':tab;
 if(tab==='시설서비스')return FMServices.services(desk());
 if(tab==='참여 신청')return FMServices.join(desk());
 if(tab==='신고하기')return FMServices.report(desk(),selected);
 if(tab==='유지보수')return FMServices.jobs(desk());
 if(tab===homeName)return home();
 if(tab==='시설 예약')return FMDesk.bookings(desk());
 if(tab==='알림')return FMDesk.alerts(desk());
 if(tab==='도면 조회'){
  by('body').innerHTML='<div class="cmMapIntro">'+C.picture(0)+'<h2>이 기기에서 도면 조회</h2><p>새 탭에서 FACI 또는 PPKG 파일을 선택하세요. 이 작업 공간은 열린 상태로 유지돼요. 도면 원본과 보호정보는 업로드하지 않아요.</p><a class="cmAction" href="'+(window.google?.script?.run?'https://bak2ya.github.io/fm/':'./')+'?view=drawing"  target="_blank" rel="noopener">도면 열기 ↗</a></div>';return;
 }
 if(tab==='재물조사'){
  const session=data.me,org=data.key;
  FMRegister.open(by('body'),{me:session,key:org,trial:!!trial,allowOffline:cloud?.allowOffline,memory:false,direct:!!cloud?.direct,buffer:rehearsal,link:async()=>cloud?cloud.address():googleHost?new Promise((ok,bad)=>google.script.run.withSuccessHandler(ok).withFailureHandler(bad).teamAddress()):location.origin+location.pathname,read:()=>data.rounds,round:preferredRound,department:preferredDept,send:async m=>{
   check(!busy&&data?.key===org&&data.me.id===session.id,'계정과 연결을 확인하세요.');
   busy=true;try{await cmd(m);offline=false;indicator();await save()}catch(e){
    if(/접근이 해제|권한이 변경|접속 키를 확인|기관 계정 확인 불가/.test(e.message))clearSession();throw e
   }finally{busy=false}
  }});
  return;
 }
 if(tab==='비상 이양'){
  by('body').innerHTML='<h2>시스템 관리자 부재 시</h2><p>기존 관리자의 접근이 해제됩니다. 유일한 담당 분야와 예약 주 담당은 이 계정에 이관돼요. Drive 소유권과 FACI 복구는 별도입니다.</p>'+field('recovery','기관 복구키',150)+button('take','내 계정으로 비상 이양');
  by('recovery').type='password';
  bind('take',async()=>{if(confirm('이 계정으로 관리 권한을 넘겨받을까요?'))await cmd({op:'emergency',digest:await keyDigest(value('recovery'))})});return;
 }
 if(tab==='업무')tasks();else if(tab==='요청함')inbox();else if(tab==='미전송')outbox();else settings();
 if(tab==='기관 설정'){
  FMDesk.settings(desk());FMServices.settings(desk());
  if(by('person')){
   const heading=[...by('body').querySelectorAll('h2')].find(x=>x.textContent==='사용자와 역할');
   if(heading){
    const group=document.createElement('section'),end=by('revoke').parentElement.nextElementSibling;
    for(let cur=heading;cur&&cur!==end;){const next=cur.nextElementSibling;group.append(cur);cur=next}
    if(data.personal){
     group.hidden=true;
    }
    by('assignBox').before(group);
   }
  }
  if(data.personal){
   by('publicSetup').hidden=true;
   by('body').insertAdjacentHTML('afterbegin','<p>개인 시험 공간이에요. 구성원 초대와 업무 공유는 기관 전용 공간에서 설정하세요.</p>');
  }
  by('body').insertAdjacentHTML('afterbegin',C.prefButton);
  by('body').querySelector('.cmSetup').onclick=C.preferences;
 }
}
function navigate(t){
 if(t===tab&&t!=='업무'&&t!=='기관 설정'&&!focusRequest)return;
 special=t==='시설 점검'?'check':'';
 if(t==='시설 점검')t='업무';
 tab=t;preferredDept=null;selected=null;focusRequest=null;preferredRound=t==='재물조사'?C.activeRound(data.rounds)?.id:null;
 render();window.scrollTo(0,0);by('body').focus({preventScroll:true});
}
function home(){
 const b=by('body'),round=C.activeRound(data.rounds),admin=data.me.rank===3;
 const items=data.requests.slice().reverse().sort((a,b)=>Number(!!data.me.fields?.includes(record(b.target)?.field))-Number(!!data.me.fields?.includes(record(a.target)?.field)));
 const todos=items.filter(q=>pending(q)||q.status==='충돌'&&q.actor===data.me.id)
  .sort((a,b)=>Number(b.type==='긴급 신고')-Number(a.type==='긴급 신고'));
 const todo=todos.map((q,i)=>C.row(q.type.includes('신고')?'TriangleAlert':'Inbox',q.type+' · '+title(record(q.target)),q.by+' · '+date(q.at),q.status,'request'+i,q.type==='긴급 신고'||q.status==='충돌'?'urgent':'purple'));
 if(admin){
  const count=data.users.filter(u=>u.application).length+(data.featureRequests||[]).length;
  if(count)todo.unshift(C.row('Users','참여·기능 신청 '+count+'건','기관 설정에서 확인하세요.','승인 대기','import','purple'));
 }
 if(admin)for(const r of data.rounds||[]){
  const waiting=!r.closed&&r.members.filter(m=>m.state==='대기').length;
  if(waiting)todo.unshift(C.row('Users','담당자 신청 '+waiting+'건',r.title,'승인 대기','applications'+data.rounds.indexOf(r),'purple'));
 }
 if(round&&round.end===C.today()&&round.rows.some(x=>!round.submissions.some(s=>s.dept===x.dept&&!s.reopened)))todo.unshift(C.row('ScanLine','재물조사 부서 제출',round.title,'오늘 마감','inventory','urgent'));
 if(queue.length)todo.unshift(C.row('UploadCloud','미전송 '+queue.flat().length+'건','연결 상태를 확인하고 제출하세요.','확인 필요','outbox','urgent'));
 const unsent=C.unsent(data.rounds,data.key,data.me,trial?rehearsal:null);
 unsent.forEach((x,i)=>todo.unshift(C.row('ScanLine','조사 기록 '+x.count+'건',x.title+' · '+x.dept,'미전송','sync'+i,'urgent')));
 const work=data.jobs.filter(x=>x.status!=='완료'&&x.canAct).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
 if(admin&&data.users.some(u=>u.application)||data.featureRequests?.length)todo.unshift(C.row('Users','참여·기능 요청','기관 설정에서 확인하세요.','승인 대기','import'));
 if(['유지보수','신고','시설','소방'].some(k=>data.modules.includes(k)))for(const w of work)todo.unshift(C.row('ClipboardCheck',w.place,w.category+' · '+(w.due||w.at.slice(0,10)),w.status,'jobs',w.due&&w.due<=C.today()?'urgent':''));
 const history=items.filter(q=>!pending(q)).sort((a,b)=>String(b.appliedAt||b.decisions.at(-1)?.at||b.at).localeCompare(String(a.appliedAt||a.decisions.at(-1)?.at||a.at))).slice(0,3);
 const recent=history.map((q,i)=>C.row('History',q.type+' · '+title(record(q.target)),date(q.appliedAt||q.decisions.at(-1)?.at||q.at),q.status,'history'+i,'ok')).join('');
 const blank=admin&&!todo.length&&!data.records.length&&!data.rounds?.length&&!trial&&!offline;
 b.innerHTML=blank?C.empty(false):C.dashboard({todo,round,canCreate:admin,summary:todo.length?'확인할 업무가 '+todo.length+'건 있어요.':'등록된 시설을 조회하거나 현장 업무를 시작하세요.',history:recent});

 FMDesk.home(desk());
 const actions={map:'도면',inventory:'재물조사',import:'시설',work:'시설',check:'시설'};
 for(const [k,v] of Object.entries(actions))if(!data.modules.includes(v)&&!(v==='시설'&&data.modules.includes('소방')))b.querySelectorAll('[data-go="'+k+'"]').forEach(x=>x.remove());
 if(admin){
  const setup=entry.get('setup');
  if(setup&&!data.seq&&!trial&&!cloud?.direct){
   const ms=E.modules.filter((_,i)=>setup.split(',').includes(String(i)));
   if(ms.length)b.insertAdjacentHTML('afterbegin','<article class="cmFirst"><small>'+(data.personal?'개인 시험 · 나만 사용':'최초 관리자')+'</small><h2>선택한 기능으로 시작할까요?</h2><p>'+esc(ms.join(' · '))+'</p>'+button('acceptModules','기관 설정 적용','primary')+'</article>');
   bind('acceptModules',()=>desk().send({op:'modules',modules:ms}));
  }
  const steps=[['예약','예약할 공간과 담당 지정','기관 설정'],['시설','공간·시설 등록','기관 설정'],['소방','시설 목록 준비','기관 설정'],['도면','FACI 또는 PPKG 열기','도면 조회'],['재물조사','기준 대장 등록','재물조사'],['신고','긴급전화와 공개 범위','기관 설정']].filter(([k])=>data.modules.includes(k));
  if(data.personal)for(let i=steps.length-1;i>=0;i--)if(steps[i][0]==='신고')steps.splice(i,1);
  const key='fm.setup.'+launchKey+'.'+data.modules.join('-');
  let index=+(localStorage.getItem(key)||0);
  if(steps.length&&!by('acceptModules')){
   const guide=document.createElement('div');b.prepend(guide);
   const draw=()=>{
    const step=steps[index];guide.innerHTML=step?'<article class="line"><strong>설정 '+(index+1)+' / '+steps.length+' · '+step[1]+'</strong><div>'+button('skipSetup','나중에 설정')+button('leaveSetup','업무 홈으로')+button('goSetup','설정하기','primary')+'</div></article>':button('resumeSetup','설정 다시 보기','plain');
    const move=n=>{index=n;localStorage.setItem(key,String(n));draw()};
    bind('skipSetup',()=>move(index+1));bind('leaveSetup',()=>move(steps.length));bind('resumeSetup',()=>move(0));
    bind('goSetup',()=>{move(index+1);navigate(step[2]);const el=by(step[0]==='신고'?'publicSetup':'newRoom38');if(el){el.open=true;el.scrollIntoView({block:'center'})}});
   };draw();
  }
 }else{
  const more=E.modules.filter(x=>!data.modules.includes(x));
  if(more.length){b.insertAdjacentHTML('beforeend',select('moreFeature','추가 기능',more.map(x=>[x,x]))+button('askFeature','기능 활성화 요청'));bind('askFeature',()=>desk().send({op:'featureRequest',feature:value('moreFeature')}))}
 }
 C.wire(b,key=>run(()=>{
  const q=key.startsWith('request')?todos[+key.slice(7)]:key.startsWith('history')?history[+key.slice(7)]:null;
  if(q){navigate('요청함');focusRequest=q.id;inbox();return}
  if(key.startsWith('sync')){
   const x=unsent[+key.slice(4)];preferredRound=x.id;preferredDept=x.dept;tab='재물조사';render();return;
  }
  if(key.startsWith('applications')){
   preferredDept=null;
   preferredRound=data.rounds[+key.slice(12)].id;tab='재물조사';render();
   const details=b.querySelector('#regBody details');if(details){details.open=true;details.scrollIntoView({block:'nearest'})}return;
  }
  navigate(({jobs:'유지보수',work:'업무',inventory:'재물조사',check:'시설 점검',map:'도면 조회',outbox:'미전송',import:'기관 설정'})[key]);
 }));
}
function tasks(){
 const b=by('body');
 const all=data.records.filter(r=>r.kind!=='asset'||E.states.includes(r.status));
 const list=special==='fire'?all.filter(fireAsset):special==='check'?all.filter(r=>r.kind==='asset'):special==='report'?all.filter(r=>r.kind!=='drawing'):all;
 const heading=special?'<div class="taskHeading">'+C.picture(special==='report'?1:3)+'<div><h2>'+titles[special]+'</h2><p>'+(special!=='report'?'설비를 선택하고 현장 점검 결과를 기록하세요.':'위치와 대상을 확인하세요. 긴급 상황은 즉시 현장 담당자에게 직접 연락하세요.')+'</p>'+button('allTasks','전체 업무 보기')+'</div></div>':'';
 const resetTask=()=>bind('allTasks',()=>{special='';selected=null;render()});
 if(!list.length&&special){b.innerHTML=heading+'<p>공유된 대상이 없습니다. 기관 관리자에게 문의하세요.</p>';resetTask();return}
 if(!list.length&&cloud?.direct){b.innerHTML='<h2>첫 업무를 시작하세요</h2><p>시설관리에서 내보낸 일반 업무 목록을 추가하거나, 재물조사에서 대장을 등록하세요. FACI 파일은 이곳에 업로드하지 않아요.</p><div class="actions">'+button('firstImport','업무 목록 추가','primary')+button('firstSurvey','재물조사 열기')+'</div>';bind('firstImport',()=>{tab='기관 설정';render()});bind('firstSurvey',()=>{tab='재물조사';render()});return}
 if(!list.length){b.innerHTML='<h2>공유 대상이 없습니다</h2><p>시스템 관리자가 기관 설정에서 FACI의 공동 업무 목록을 추가하면 시작할 수 있습니다.</p>';return}
 b.innerHTML=(heading||'<h2>공간·시설</h2><p>대상을 찾고 처리할 업무를 선택하세요. 요청한 변경은 요청함에서 확인할 수 있어요.</p>')+field('find','이름 · 위치 · QR ID 검색')+'<div id="editor"></div>';
 resetTask();
 function draw(){
  const results=list.filter(r=>[r.label,r.qr,describe(r),r.field,record(r.location)?.label].join(' ').toLowerCase().includes(value('find').toLowerCase()));
  const ed=by('editor');
  if(!results.length){ed.innerHTML='<p>일치하는 대상이 없습니다.</p>';return}
  ed.innerHTML=select('target','업무 대상',results.map(r=>[r.id,r.label+' · '+(r.qr||r.id.slice(-8))]))+'<div id="change"></div>';
  if(results.some(r=>r.id===selected))by('target').value=selected;
  function change(){
   const r=record(value('target'));selected=r.id;
   const kinds=r.kind==='asset'?['점검','상태','이동','교체','폐기']:r.kind==='room'?['배정','사용 여부','용도']:['도면'];
   const captions={'도면':'도면 변경 검토','상태':'상태 변경','이동':'이동 요청','폐기':'폐기 요청','교체':'교체 요청','배정':'부서 배정'};
   const recent=data.requests.filter(x=>x.target===r.id).slice(-3).reverse();
   const room=r.kind==='room'?r:record(r.location);
   const related=room?all.filter(x=>x.kind==='asset'&&x.location===room.id):[];
   const links=room?[room,...related].filter(x=>x.id!==r.id&&list.includes(x)):[];
   const jobs=data.jobs.filter(x=>x.target===r.id).slice(-3).reverse();
   const facts=[['위치',room&&room.id!==r.id?room.label:''],['담당 분야',r.field],['관리 번호',r.qr],
    ...(r.kind==='asset'?[['상태',r.status]]:r.kind==='room'?[['부서',r.department||'미배정'],['용도',r.usage],['사용 여부',r.used==null?'미지정':r.used?'사용':'미사용']]:[['도면',r.plan]])];
   by('change').innerHTML='<section class="cmSummary"><small>'+({room:'공간',asset:'시설',drawing:'도면'}[r.kind]||'업무')+'</small><h3>'+esc(r.label)+'</h3><dl>'+
    facts.filter(x=>x[1]).map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>'+
    (links.length?'<details '+(links.length<=4?'open':'')+'><summary>연결된 공간·시설 · '+links.length+'</summary>'+links.map((x,i)=>'<button type="button" class="related" id="related'+i+'">'+esc(x.label)+'<small>'+esc(x.status||'공간')+' →</small></button>').join('')+'</details>':r.kind==='room'&&!related.length?'<p>연결된 시설이 없어요.</p>':'')+
    (recent.length||jobs.length?'<details><summary>최근 업무 · '+esc(recent[0]?.type||jobs[0].category)+'</summary>'+[...recent,...jobs].sort((a,b)=>String(b.at).localeCompare(a.at)).map(q=>'<p>'+esc([date(q.at),q.type||q.category,q.status].join(' · '))+'</p>').join('')+'</details>':'<p>표시할 최근 업무가 없어요.</p>')+'</section><section class="cmEdit">'+select('type','업무',(special==='report'?['일반 신고','긴급 신고']:special?['점검']:data.canReport?kinds.concat('일반 신고','긴급 신고'):kinds).map(k=>[k,captions[k]||k]))+'<div id="request"></div></section>';
   links.forEach((x,i)=>bind('related'+i,()=>{
    selected=x.id;by('find').value='';draw();by('target').focus();
   }));
   function form(){
    const type=value('type'),report=type.includes('신고');
    let opts=type==='사용 여부'?['사용','미사용']:report?['고장','누수','파손','화재 위험','기타']:type==='점검'?E.states.slice(0,3):type==='상태'?E.states:null;
    if(opts&&!report)opts=[['','선택하세요'],...opts.map(x=>[x,x])];
    const label={용도:'공간 용도',배정:'배정할 부서',도면:'검토할 도면 버전명',교체:'새 자산명'};
    const input=opts?select('newValue',report?'신고 분류':'기록할 값',report?opts.map(x=>[x,x]):opts):type==='이동'?select('newValue','이동할 공간',list.filter(v=>v.kind==='room'&&v.id!==r.location).map(v=>[v.id,v.label])):type==='폐기'?'':field('newValue',label[type]);
    const nowApply=!offline&&!(!auto&&queue.length)&&E.instant(data.me,r,type);
    by('request').innerHTML=input+'<p>'+esc((!auto&&queue.length)?'미전송에서 함께 제출하세요.':report?'접수 후 관리자 요청함에 표시합니다. 긴급 시 별도로 현장에 연락하세요.':nowApply?'공동 원본에 바로 기록합니다.':r.field&&!['교체','폐기','도면'].includes(type)?'담당 분야 · '+r.field+'에서 검토합니다.':'관리 책임자 이상이 검토합니다.')+'</p>'+
     (['이동','교체','폐기','도면'].includes(type)?'<p>공동 목록만 변경합니다. FACI의 실제 좌표·운영 도면과 자산 인계는 별도로 확인하세요.</p>':'')+
     button('submit',offline||(!auto&&queue.length)?'미전송에 저장':report?'신고 접수':nowApply?'바로 기록':'승인 요청','primary');
    bind('submit',async()=>{
     const v=type==='폐기'?'폐기':value('newValue');check(v,'변경할 값을 입력하세요.');
     await submit([item(r,type,type==='사용 여부'?v==='사용':v)]);
    });
   }
   by('type').onchange=form;form();
  }
  by('target').onchange=change;change();
 }
 by('find').oninput=draw;draw();
 const assets=list.filter(x=>x.kind==='asset');
 if(assets.length>1){
  b.insertAdjacentHTML('beforeend','<details><summary>여러 자산 점검 요청</summary>'+assets.map((a,i)=>'<label><input type="checkbox" id="bulk'+i+'">'+esc(a.label+' · '+(a.qr||a.id.slice(-8)))+'</label>').join('')+select('bulkValue','점검 결과',[['','선택하세요'],...E.states.slice(0,3).map(v=>[v,v])])+button('bulkSend','선택한 자산 승인 요청')+'</details>');
  bind('bulkSend',()=>submit(assets.filter((_,i)=>by('bulk'+i).checked).map(r=>item(r,'일괄 점검',value('bulkValue')))));
 }
}
const item=(r,type,value)=>({id:crypto.randomUUID(),target:r.id,revision:r.rev,base:E.display(r),type,value,offline:offline||!navigator.onLine||!!(!auto&&queue.length)});
async function submit(items){
 check(!cloud?.direct||cloud.allowOffline||navigator.onLine&&!offline,'이 작업 공간은 온라인에서만 기록할 수 있어요.');
 check(items.length&&items.length<=200,'1~200건을 선택하세요.');
 check(!queue.flat().some(q=>items.some(i=>i.target===q.target)),'이 대상의 미전송 요청을 먼저 확인하세요.');
 queue.push(items);
 try{await save()}catch(e){queue.pop();throw e}
 if(cloud?.direct&&navigator.onLine&&!offline&&auto&&!items.some(x=>x.type.includes('신고'))){
  indicator();cloud.scheduleQueue();tell('변경을 잠시 보관했어요. 곧 Drive에 저장해요.');return;
 }
 tab='미전송';render();
 if(!auto&&queue.length>1){tell('이전 요청과 함께 보관했습니다. 미전송에서 직접 제출하세요.');return}
 if(offline||!navigator.onLine){tell('미전송에 보관했습니다. 긴급 시 별도로 현장에 연락하세요. 연결 후 제출 결과를 확인하세요.');return}
 tab=cloud?.direct?'미전송':'요청함';await flush();
}
function row(q){
 const r=record(q.target);
 const displayNew=q.type==='이동'?title(record(q.value)):show(q.value);
 return '<strong>'+esc(q.type+' · '+title(r))+'</strong><p>'+esc(describe(r,q.base)+' → '+displayNew)+'<br>'+esc((q.by||data.me.name)+' · '+date(q.at||when)+(q.offline?' · 오프라인':''))+'</p>';
}
function inbox(){
 const review=!offline&&data.requests.some(q=>E.canReview(data.me,record(q.target),q.type));
 const all=data.requests.slice().reverse().sort((a,b)=>Number(b.status==='접수'&&b.type==='긴급 신고')-Number(a.status==='접수'&&a.type==='긴급 신고'));
 by('body').innerHTML='<h2>요청함</h2>'+select('filter','요청 보기',[['all','전체 · 최신순'],['pending','검토 대기와 신고'],['own','내 요청'],['conflict','충돌']])+'<div id="rows"></div>';
 function draw(){
  const mode=value('filter');
  const qs=all.filter(q=>focusRequest?q.id===focusRequest:mode==='all'||mode==='pending'&&pending(q)||mode==='own'&&q.actor===data.me.id||mode==='conflict'&&q.status==='충돌');
  const canDecide=qs.some(q=>['대기','보류'].includes(q.status)),canClose=qs.some(q=>q.status==='접수');
  const list=qs.map((q,i)=>{
   const r=record(q.target),decision=q.decisions.map(d=>'<p>'+esc(d.action+' · '+d.actor+' · '+date(d.at)+' '+d.reason)+'</p>').join('');
   return '<article><div class="line"><span class="'+(q.status==='충돌'?'danger':'badge')+'">'+esc(q.status+(q.appliedAt?' · '+date(q.appliedAt):''))+'</span>'+
    (review&&pending(q)&&E.canReview(data.me,r,q.type)?'<label><input id="pick'+i+'" type="checkbox">검토 선택</label>':'')+'</div>'+row(q)+
    (pending(q)||q.status==='충돌'?'<p>현재 '+esc(describe(r))+'</p>':'')+decision+
    (q.status==='충돌'?button('redo'+i,'최신 값으로 다시 작성'):'')+'</article>';
  }).join('');
  by('rows').innerHTML=(list||'<p>해당 요청이 없습니다.</p>')+(review&&qs.some(q=>pending(q)&&E.canReview(data.me,record(q.target),q.type))?field('reason','검토 사유 · 승인 외 필수',160)+'<div class="actions">'+['승인','보류','반려','처리 완료'].map((t,i)=>(i===3?canClose:canDecide)?button('decision'+i,t,i===0?'primary':''):'').join('')+'</div>':'');
  qs.forEach((q,i)=>bind('redo'+i,()=>{selected=q.target;tab='업무';render()}));
  ['승인','보류','반려','처리 완료'].forEach((action,i)=>bind('decision'+i,async()=>{
   const ids=qs.filter((_,j)=>by('pick'+j)?.checked).map(q=>({id:q.id,version:q.decisions.length}));
   check(ids.length,'검토할 요청을 선택하세요.');
   check(qs.every((q,j)=>!by('pick'+j)?.checked||(action==='처리 완료')===(q.status==='접수')),'신고는 따로 선택해 처리 완료하세요.');
   if(!confirm(ids.length+'건을 '+action+'할까요?'+(action==='승인'?' 승인하면 공동 원본에 반영됩니다.':'')))return;
   await cmd({op:'review',action,reason:value('reason'),ids});await save();render();tell('처리 상태를 확인하세요. 충돌 건은 반영되지 않습니다.');
  }));
 }
 if(focusRequest){
  by('filter').add(new Option('홈에서 선택한 요청','selected',true,true),0);
 }
 by('filter').onchange=()=>{focusRequest=null;by('filter').querySelector('[value=selected]')?.remove();draw()};draw();
}
function outbox(){
 by('body').innerHTML='<h2>미전송</h2><label><input id="auto" type="checkbox" '+(auto?'checked':'')+'>재연결 시 자동 전송</label><p>이 화면을 열어 둔 동안 연결을 다시 확인합니다. 전송 후 요청함에서 반영 또는 승인 대기 상태를 확인하세요. '+(trial?'체험 기록은 탭을 닫으면 사라집니다.':googleHost?'미전송은 이 브라우저에 남아요. 다시 로그인한 뒤 확인하고 보내세요.':'개인 접속 키로 암호화한 사본을 이 브라우저에 보관합니다.')+'</p>'+
 button('send','다시 연결 · 제출', 'primary')+queue.map((items,i)=>'<article>'+items.map(row).join('')+button('drop'+i,'보관 취소')+'</article>').join('')+
 (queue.length?'':'<p>미전송 요청이 없습니다.</p>');
 by('auto').onchange=()=>run(async()=>{auto=by('auto').checked;await save()});
 bind('send',flush);
 queue.forEach((_,i)=>bind('drop'+i,async()=>{
  if(!confirm('이 기기에서 미전송 사본을 지울까요? 이미 접수된 요청은 철회되지 않습니다.'))return;
  queue.splice(i,1);await save();render();
 }));
}
let driveFolder,driveTimer,driveStatus='';
function stopDrive(){clearInterval(driveTimer);driveFolder=null;driveStatus='중지됨'}
async function driveCopy(manual=false){
 const dir=driveFolder;
 const packet=cloud?await cloud.rpc({op:'backup',account:data.me.id,key:data.key,epoch:data.me.epoch}):await new Promise((ok,bad)=>google.script.run.withSuccessHandler(ok).withFailureHandler(bad).teamRpc({op:'backup',account:data.me.id,key:data.key,epoch:data.me.epoch}));
 const content=packet.backup,copy=JSON.parse(content);
 check(data&&copy.key===data.key&&copy.version===1,'기관 백업 오류');
 const name='FM-Team-'+copy.key.slice(-8)+'-'+new Date().toISOString().slice(0,10)+'-r'+copy.seq+'.json';
 if(manual){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content]));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);return}
 if(!dir||dir!==driveFolder||driveStatus===name)return;
 const file=await dir.getFileHandle(name,{create:true}),writer=await file.createWritable();await writer.write(content);await writer.close();
 check(await(await file.getFile()).text()===content,'사본 검증 실패');driveStatus=name;if(by('teamBackupState'))by('teamBackupState').textContent=name;
}
function makeResults(rows){
  const clean=rows.map(({id,kind,label,status,category,location,used,department,usage,initial,rev})=>({id,kind,label,status,category,location,used,department,usage,rev,initial:{id,status:initial.status,department:initial.department,usage:initial.usage,used:initial.used}}));
 return {format:'FM-Results-1',source:data.key,doc:data.doc,seq:data.seq,rows:clean};
}
let link=null;
function stopLink(){
 if(link){link.port.close();clearTimeout(link.timer);link=null}
}
window.addEventListener('pagehide',stopLink);
function sendResults(){
 if(!link?.ready)return;
 if(link.org!==data?.key||link.doc!==data?.doc||data.me.rank!==3){stopLink();return}
 link.port.postMessage(makeResults(data.records.filter(r=>r.initial&&r.rev>0)));
}
function pairResults(){
 const code=value('pairInput');check(/^[a-f0-9-]{36}$/.test(code)&&data.doc,'원본 FACI에서 발급한 연결 코드를 확인하세요.');
 if(!confirm('같은 브라우저에 열린 FACI에 변경된 일반 업무 결과를 30분 동안 전달할까요?'))return;
 stopLink();const port=new BroadcastChannel('fm.review.'+code),doc=data.doc;
 link={org:data.key,doc,port,timer:setTimeout(stopLink,1800000)};
 const timeout=setTimeout(()=>{if(link?.port===port&&!link.ready){stopLink();tell('해당 FACI를 찾지 못했어요. 같은 브라우저에서 다시 연결하세요.',true)}},4000);
 port.onmessage=({data:m})=>{
  if(link?.port!==port)return;
  if(m.ready===doc){clearTimeout(timeout);link.ready=true;sendResults()}
  if(m.notice)tell(m.notice);
 };
 port.postMessage({probe:doc});by('pairInput').value='';by('stopPair').hidden=false;
}
function settings(){
 const people=data.users.filter(u=>u.id!==data.me.id),leads=people.filter(u=>u.rank===2&&u.enabled);
 by('body').innerHTML='<h2>공동 업무 목록</h2><p>FACI 설정에서 내보낸 목록에서 새 대상만 추가합니다. 명칭 변경은 별도 선택하며 누락된 대상과 기존 업무는 보존합니다.</p>'+
 (trial||offline?'<p>목록 추가는 연결된 기관에서만 가능해요.</p>':
 '<label>공동 업무 목록 파일<input id="listFile" type="file" accept=".json"></label>'+button('add','목록 확인 후 추가')+button('returnFile','FACI 검토용 결과 저장')+
 (googleHost?'<h2>공동 원본 백업</h2><p>기관의 승인된 비공개 공간에만 보관하세요. 계정, 조사와 이력이 포함됩니다.</p>'+button('downloadTeam','사본 내려받기')+button('autoTeam','폴더에 10분마다 백업')+button('stopTeam','중지')+'<p id="teamBackupState"></p>':'')+(cloud?.direct?'<p>직접 연결은 전체 편집 담당자 전용이에요. Drive에서 권한을 관리하세요. 자기 요청은 직접 검토할 수 있어요. 부서별 제한은 기관 연결을 사용하세요.</p>':'<h2>사용자와 역할</h2>'+select('person','변경 대상',[['','새 사용자'],...people.map(u=>[u.id,u.name+' · '+(E.roles[u.rank]||'조사 신청자')+(u.enabled?'':' · 해제됨')])])+
 field('uid',googleHost?'기관 이메일':'개인 ID · 영문 소문자, 숫자 등 2자 이상',150)+field('name','표시 이름',60)+select('rank','역할',E.roles.slice(0,3).map((r,i)=>[i,r]))+
 '<div class="actions">'+button('grant',googleHost?'등록 · 권한 변경':'저장 · 새 접속 키 발급','primary')+button('revoke','접근 해제')+'</div>'+
 '<details><summary>승인 정책과 관리자 이양</summary><label><input type="checkbox" id="self" '+(data.self?'checked':'')+'>자기 요청 승인 허용</label>'+button('policy','승인 정책 저장')+
 (leads.length?select('next','새 시스템 관리자',leads.map(u=>[u.id,u.name+' · '+u.id]))+button('transfer','권한 이양')+button('designate','비상 이양 지정 · 기관 복구키 발급')+'<p>지정자 '+esc(data.lead||'없음')+' · 재발급 시 이전 키는 무효입니다. 기관에서 별도 보관하세요.</p>':'<p>이양하려면 활성 관리 책임자가 필요합니다.</p>')+'</details>'))+
 '<details><summary>운영 이력 · 최근 100건</summary>'+data.journal.slice(-100).reverse().map(j=>'<p>'+esc([date(j.at),j.actor,j.action,JSON.stringify(j.detail)].join(' · '))+'</p>').join('')+'</details>';
 if(trial||offline)return;
 if(by('person')){
  by('grant').closest('.actions').insertAdjacentHTML('beforebegin','<label><input type="checkbox" id="employee"> 교직원 서비스 전용 · 시설 편집 제외</label><label><input type="checkbox" id="permitReport"> 제한 운영 시 신고 허용</label>');
  for(const u of people.filter(x=>x.application))by('person').parentElement.insertAdjacentHTML('beforebegin','<p>'+esc([u.name,u.id,u.application.dept,u.application.duty].join(' · '))+' · 참여 신청</p>');
 }
 if(by('teamBackupState'))by('teamBackupState').textContent=driveStatus;
 bind('downloadTeam',()=>driveCopy(true));
 bind('autoTeam',async()=>{
  check(window.showDirectoryPicker,'폴더 쓰기를 지원하지 않습니다. 사본을 내려받으세요.');
  const folder=await showDirectoryPicker({mode:'readwrite'});stopDrive();driveFolder=folder;
  await driveCopy();driveTimer=setInterval(()=>driveCopy().catch(()=>tell('공동 백업 실패 · 위치와 권한을 확인하세요.',true)),600000);
 });
 bind('stopTeam',()=>{stopDrive();by('teamBackupState').textContent=driveStatus});
 if(by('person'))by('person').onchange=()=>{
  const u=people.find(x=>x.id===value('person'));by('employee').checked=!!(u?.employee||u?.application);by('permitReport').checked=!!u?.report;by('uid').value=u?.id||'';by('uid').disabled=!!u;by('name').value=u?.name||'';by('rank').value=Math.max(0,u?.rank||0);
 };
 if(by('returnFile')&&data.doc&&window.BroadcastChannel&&!window.google?.script?.run){
  by('returnFile').insertAdjacentHTML('afterend','<details><summary>열린 FACI에 변경 전달</summary><p>같은 주소에서 연 원본 FACI의 설정 → 공동 운영 → 두 탭 연결하기에서 코드를 받으세요. 새로고침 또는 승인 시 결과만 전달합니다.</p>'+field('pairInput','30분 연결 코드',36)+button('startPair','연결하기')+button('stopPair','연결 중지')+'</details>');
  by('stopPair').hidden=!link;bind('startPair',pairResults);bind('stopPair',()=>{stopLink();render()});
 }
 bind('returnFile',()=>{
  check(data.doc,'공동 업무 목록을 먼저 추가하세요.');
  const rows=data.records.filter(r=>r.initial&&r.rev>0);
  check(rows.length,'변경된 항목이 없습니다.');
  if(!confirm('변경된 '+rows.length+'건의 최초·현재 값을 일반 파일로 저장할까요? 안전한 경로로 전달하세요.'))return;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(makeResults(rows))],{type:'application/json'}));
  a.download='FM-results-r'+data.seq+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 });
 bind('add',async()=>{
  const f=by('listFile').files[0];check(f&&f.size<3500000,'3.5 MB 미만의 목록을 선택하세요.');
  const packet=JSON.parse(await f.text());
  check(packet.format==='FM-Operations-1'&&Array.isArray(packet.rows),'공동 업무 목록 형식 오류');
  const previous=new Map(data.records.map(r=>[r.id,r.label]));
  const changes=packet.rows.filter(r=>previous.has(r.id)&&previous.get(r.id)!==r.label);
  const renames=changes.length&&confirm('명칭 변경 '+changes.length+'건을 함께 적용할까요? 취소하면 새 항목만 추가합니다.\n'+changes.slice(0,8).map(r=>previous.get(r.id)+' → '+r.label).join('\n'))?changes.map(r=>r.id):[];
  if(!confirm('새 대상 '+packet.rows.filter(r=>!previous.has(r.id)).length+'건 · 명칭 변경 '+renames.length+'건을 적용할까요? 공유 범위와 부서, QR 포함 여부를 확인하세요.'))return;
  await cmd({op:'add',packet,renames});await save();special='';tab='업무';render();tell('목록을 반영했습니다.');
 });
 for(const enabled of [true,false])bind(enabled?'grant':'revoke',async()=>{
  const id=value('uid'),rank=+value('rank'),name=value('name');
  check(!people.some(u=>u.id===id)||id===value('person'),'기존 사용자는 변경 대상에서 선택하세요.');
  check(enabled||value('person'),'해제할 사용자를 선택하세요.');
  if(!confirm(id+' · '+(enabled?(rank===0&&by('employee').checked?'교직원 서비스':E.roles[rank])+' 권한을 저장할까요?':'접근을 해제할까요?')+' 기존 연결은 종료되며 저장된 사본은 남습니다.'))return;
  const {issued}=await cmd({op:'user',id,rank,name,enabled,employee:by('employee').checked,report:by('permitReport').checked});render();
  if(issued){
   by('body').innerHTML='<h2>개인 접속 키 · '+esc(id)+'</h2><p>한 번만 표시됩니다. 다른 사람에게 노출되지 않게 해당 사용자에게 별도로 전달하세요. 이전 키로 보관한 미전송 자료는 새 키로 열리지 않습니다.</p><textarea readonly aria-label="개인 접속 키" id="issued">'+esc(issued)+'</textarea>'+button('done','확인');
   bind('done',render);
  }
  await save();
 });
 bind('policy',async()=>{if(confirm('기관 전체의 자기 승인 정책을 변경할까요?')){await cmd({op:'self',allow:by('self').checked});await save();render()}});
 bind('designate',async()=>{
  if(!confirm(value('next')+'을 비상 이양자로 지정하고 기존 키를 교체할까요?'))return;
  const k=crypto.randomUUID()+'-'+crypto.randomUUID();
  await cmd({op:'designate',id:value('next'),digest:await keyDigest(k)});
  const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([k]));link.download='FM-emergency.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000);
  render();tell('기관 복구키 저장을 확인하세요. 잃어버리면 재발급하세요.');
 });
 bind('transfer',async()=>{const id=value('next');if(confirm(id+'에게 권한을 이양하고 현재 계정의 접근을 해제할까요? 독립 FACI와 Drive 소유자는 별도입니다.'))await cmd({op:'transfer',id})});
}
if(!cloud&&googleHost&&window.google.script.url){
 by('connect').disabled=true;
 window.google.script.url.getLocation(x=>{for(const k of ['task','target','round','setup','qr'])if(x.parameter[k])entry.set(k,x.parameter[k]);by('connect').disabled=false});
}
by('where').textContent=googleHost?'배포한 Google 계정이나 초대받은 기관 계정으로 연결하세요. 전송하지 않은 업무는 이 브라우저에 남아요.':local?'이 컴퓨터의 공동 서버에서 발급한 계정으로 연결합니다.':'공개 체험';
by('account').hidden=googleHost;by('account').querySelectorAll('input').forEach(x=>x.disabled=googleHost);
by('try').hidden=googleHost||local;by('enter').hidden=!by('try').hidden;
by('enter').onsubmit=e=>{e.preventDefault();run(connect)};
bind('demo',example);bind('logout',()=>{if(cloud?.direct)return cloud.logout();if(!queue.length||confirm('미전송 요청이 남았습니다. 나갈까요?'))return exit()});bind('refresh',()=>cloud?.direct&&tab==='재물조사'?runSurveyRefresh():refresh());
function runSurveyRefresh(){return rpc({op:'read'}).then(()=>{offline=false;render();tell('재물조사를 다시 열었어요. 미전송은 동기화로 보내세요.')})}
cloud?.init({connect,run,esc,button,bind,tell,stopDrive,
  hasPending:()=>!!queue.length||!!(data&&C.unsent(data.rounds,data.key,data.me).length)||Object.values(rehearsal).some(rows=>rows?.length),
  flush, clearSession, pending:()=>queue.length, isBusy:()=>busy, inSurvey:()=>tab==='재물조사'});
window.addEventListener('offline',()=>{if(!data||trial)return;offline=true;indicator();tell(cloud?.direct&&!cloud.allowOffline?'오프라인 · 이 작업 공간은 연결 후 기록할 수 있어요.':'오프라인 · 변경은 미전송으로 보관합니다. 긴급 신고는 직접 연락하세요.',true)});
window.addEventListener('online',()=>{if(busy)reconnectPending=true;else if(data&&!trial)run(reconnect)});
window.addEventListener('beforeunload',e=>{if((queue.length&&(googleHost||trial))||cloud?.unsaved?.()){e.preventDefault();e.returnValue=''}});
// Never overwrite a form under the user's cursor. Requests keep their original revision.
async function reconnect(){
 if(tab==="재물조사"){tell("연결 후 동기화로 기기 기록을 보내세요.");return}
 if(queue.length&&auto)return flush();
 if(tab==='시설 예약'&&by('saveBooking')){tell('다시 연결했어요. 입력을 마친 후 예약을 저장하세요.');return}
 if(tab!=='업무'||!by('target'))return refresh();
 const old=data;
 await rpc({op:'read'});
 const changed=old.seq!==data.seq;data=old;
 offline=false;indicator();tell('다시 연결했습니다.'+(changed?' 새 기록이 있습니다. 입력을 마치고 새로고침하세요.':''),changed);
}
setInterval(()=>{
 if(cloud?.direct||!data||busy||trial||tab==="재물조사"||!navigator.onLine||document.hidden)return;
 run(async()=>{
  if(offline||queue.length&&auto)return reconnect();
  const old=data;
  try{
   await rpc({op:'read'});
   if(old.seq!==data.seq){
    const urgent=data.requests.filter(q=>q.status==='접수'&&q.type==='긴급 신고').length;
    data=old;
    tell((urgent?'긴급 신고 '+urgent+'건 · ':'')+'새 기록이 있습니다. 입력을 마치고 새로고침하세요.',true);
   }
  }catch(e){offline=true;indicator();throw e}
 },true);
},30000);
})();
