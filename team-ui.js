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
const googleHost=!!window.google?.script?.run;
const local=!googleHost&&location.hostname==='127.0.0.1'&&location.port!=='8765'&&!new URLSearchParams(location.search).has('demo');
const provider=googleHost?'Google Workspace':local?'이 컴퓨터의 공동 서버':'예시 · 저장 안 됨';
let data,account,secret,trial,when,offline=false,auto=true,queue=[],tab='업무',busy=false,cacheKey,cacheName,selected,toastTimer;
try{document.documentElement.dataset.theme=localStorage.getItem('facilitymanager.theme')||'system'}catch{}
function tell(msg,err=false){
 clearTimeout(toastTimer);by('error').textContent=err?msg:'';by('message').textContent=err?'':msg;
 if(!err)toastTimer=setTimeout(()=>by('message').textContent='',5500);
}
let reconnectPending=false;
async function run(fn,quiet=false){
 if(busy)return;
 busy=true;if(!quiet)tell('');
 try{await fn()}catch(e){
  if(data&&/접근이 해제|권한이 변경|접속 키를 확인|기관 계정 확인 불가/.test(e.message))clearSession();
  tell(e.message||'작업을 마치지 못했습니다.',true)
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
 trial=E.create(crypto.randomUUID(),'체험 기관','owner','최상위 관리자');
 for(const [rank,id] of ['field','manager','lead'].entries())trial.users.push({id,rank,name:E.roles[rank],epoch:1,enabled:true});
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
 }else if(googleHost){
  res=await new Promise((resolve,reject)=>window.google.script.run.withSuccessHandler(resolve).withFailureHandler(e=>reject(Error(e.message))).teamRpc(message));
 }else{
  let r;
  try{r=await fetch('./team-rpc',{method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000),body:JSON.stringify({id:account,token:secret,message})})}
  catch{throw Error('서버 연결 실패 · 네트워크와 공동 서버를 확인하세요.')}
  check(r.ok,'공동 서버 응답 오류 · 로컬 공동 서버에서 열어 주세요.');res=await r.json();
 }
 check(!res.error,res.error);
 if(res.logout){exit();return res}
 check(res.data?.version===1&&(!data||res.data.key===data.key&&res.data.me.id===data.me.id&&data.me.epoch===res.data.me.epoch),'기관 또는 권한이 변경되었습니다. 로그아웃 후 다시 연결하세요.');
 data=res.data;when=now();return res;
}
function clearSession(){
 data=null;queue=[];secret=cacheKey=account=null;by('body').replaceChildren();by('user').textContent='';by('nav').replaceChildren();by('token').value='';by('work').hidden=by('logout').hidden=true;by('login').hidden=false;
 by('trial').replaceChildren();
}
function exit(){clearSession();location.reload()}
// Cache is encrypted under the local random access token. No token in persistent storage.
const utf=new TextEncoder();
let lastSaved;
async function cacheSetup(){
 if(googleHost||trial)return;
 const key=await crypto.subtle.digest('SHA-256',utf.encode('FM-TEAM-1/'+account+'/'+secret));
 cacheKey=await crypto.subtle.importKey('raw',key,'AES-GCM',false,['encrypt','decrypt']);
 cacheName='fm-team-1/'+account;lastSaved=localStorage.getItem(cacheName);
}
function base64(a){return Array.from(new Uint8Array(a).reduce((parts,b,i)=>{const j=i>>14;parts[j]=(parts[j]||'')+String.fromCharCode(b);return parts},[])).map(x=>x).join('')}
const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
async function save(){
 if(!cacheKey)return;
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
 if(!trial){account=value('who').toLowerCase();secret=by('token').value.trim();await cacheSetup()}
 let saved=await resume();offline=false;queue=[];auto=true;data=null;
 if(!navigator.onLine&&saved){
  ({data,when}=saved);offline=true;
 }else await rpc({op:'read'});
 if(saved){
  const current=saved.data.key===data.key&&saved.data.me.id===data.me.id&&saved.data.me.epoch===data.me.epoch;
  if(current)({queue,auto}=saved);
  else if(saved.queue.length&&!confirm('이전 기관·권한의 미전송 자료는 보낼 수 없습니다. 이 기기에서 해당 사본을 지우고 새로 연결할까요?')){clearSession();return}
 }
 by('token').value='';by('login').hidden=true;by('logout').hidden=by('work').hidden=false;
 by('provider').textContent=provider;tab='업무';selected=null;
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
 by('user').textContent=[...new Set([data.me.name,E.roles[data.me.rank]])].join(' · ');
 by('stamp').textContent='r'+data.seq+' · '+date(when);
 const urgent=data.requests.filter(q=>q.status==='접수'&&q.type==='긴급 신고').length;
 by('urgent').textContent=urgent?'긴급 신고 '+urgent+'건 · 요청함에서 확인하세요.':'';
 by('network').textContent=(offline?'오프라인 사본':'마지막 연결 성공')+' · 미전송 '+queue.reduce((n,x)=>n+x.length,0)+'건'+(offline&&googleHost?' · 이 탭에서만 보관':'');
}
async function flush(){
 check(navigator.onLine,'연결 후 다시 시도하세요.');
 await rpc({op:'read'});offline=false;
 while(queue.length){
  const items=queue[0];
  await cmd({op:'request',items});queue.shift();await save();
 }
 await save();render();tell('최신 원본 확인 완료 · 요청 결과를 확인하세요.');
}
async function refresh(){
 if(auto&&queue.length)return flush();
 await rpc({op:'read'});offline=false;await save();render();tell('최신 원본을 확인했습니다.');
}
function render(){
 indicator();
 const n=data.requests.filter(q=>pending(q)&&data.me.rank>=2||q.status==='접수'&&data.me.rank>=1).length;
 const tabs=['업무','요청함','미전송'];if(data.me.rank===3)tabs.push('기관 설정');
 by('nav').innerHTML=tabs.map((t,i)=>button('tab'+i,t+(t==='요청함'&&n?' '+n:''))).join('');
 tabs.forEach((t,i)=>{by('tab'+i).setAttribute('aria-current',tab===t?'page':'false');bind('tab'+i,()=>{tab=t;render()})});
 if(tab==='업무')tasks();else if(tab==='요청함')inbox();else if(tab==='미전송')outbox();else settings();
}
function tasks(){
 const b=by('body');
 const list=data.records.filter(r=>r.kind!=='asset'||E.states.includes(r.status));
 if(!list.length){b.innerHTML='<h2>공유 대상이 없습니다</h2><p>최상위 관리자가 기관 설정에서 FACI의 공동 업무 목록을 추가하면 시작할 수 있습니다.</p>';return}
 b.innerHTML=field('find','이름 · 위치 · QR ID 검색')+'<div id="editor"></div>';
 function draw(){
  const results=list.filter(r=>[r.label,r.qr,describe(r)].join(' ').toLowerCase().includes(value('find').toLowerCase()));
  const ed=by('editor');
  if(!results.length){ed.innerHTML='<p>일치하는 대상이 없습니다.</p>';return}
  ed.innerHTML=select('target','업무 대상',results.map(r=>[r.id,r.label+' · '+(r.qr||r.id.slice(-8))]))+'<div id="change"></div>';
  if(results.some(r=>r.id===selected))by('target').value=selected;
  function change(){
   const r=record(value('target'));selected=r.id;
   const kinds=r.kind==='asset'?['점검','상태','이동','교체','폐기']:r.kind==='room'?['배정','사용 여부']:['도면'];
   const captions={'도면':'도면 변경 검토','상태':'상태 변경','이동':'이동 요청','폐기':'폐기 요청','교체':'교체 요청','배정':'부서 배정'};
   by('change').innerHTML='<strong>'+esc(describe(r))+'</strong>'+select('type','업무',kinds.concat('일반 신고','긴급 신고').map(k=>[k,captions[k]||k]))+'<div id="request"></div>';
   function form(){
    const type=value('type'),report=type.includes('신고');
    const opts=type==='사용 여부'?['사용','미사용']:report?['고장','누수','파손','화재 위험','기타']:type==='점검'?E.states.slice(0,3):type==='상태'?E.states:null;
    const label={배정:'배정할 부서',도면:'검토할 도면 버전명',교체:'새 자산명'};
    const input=opts?select('newValue',report?'신고 분류':'기록할 값',opts.map(x=>[x,x])):type==='이동'?select('newValue','이동할 공간',list.filter(v=>v.kind==='room'&&v.id!==r.location).map(v=>[v.id,v.label])):type==='폐기'?'':field('newValue',label[type]);
    const nowApply=!offline&&!(!auto&&queue.length)&&(type==='점검'||type==='상태'&&data.me.rank>=1);
    by('request').innerHTML=input+'<p>'+esc((!auto&&queue.length)?'미전송에서 함께 제출하세요.':report?'접수 후 관리자 요청함에 표시합니다. 긴급 시 별도로 현장에 연락하세요.':nowApply?'공동 원본에 바로 기록합니다.':'총책임자 이상이 검토합니다.')+'</p>'+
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
  b.insertAdjacentHTML('beforeend','<details><summary>여러 자산 점검 요청</summary>'+assets.map((a,i)=>'<label><input type="checkbox" id="bulk'+i+'">'+esc(a.label+' · '+(a.qr||a.id.slice(-8)))+'</label>').join('')+select('bulkValue','점검 결과',E.states.slice(0,3).map(v=>[v,v]))+button('bulkSend','선택한 자산 승인 요청')+'</details>');
  bind('bulkSend',()=>submit(assets.filter((_,i)=>by('bulk'+i).checked).map(r=>item(r,'일괄 점검',value('bulkValue')))));
 }
}
const item=(r,type,value)=>({id:crypto.randomUUID(),target:r.id,revision:r.rev,base:E.display(r),type,value,offline:offline||!navigator.onLine||!!(!auto&&queue.length)});
async function submit(items){
 check(items.length&&items.length<=200,'1~200건을 선택하세요.');
 check(!queue.flat().some(q=>items.some(i=>i.target===q.target)),'이 대상의 미전송 요청을 먼저 확인하세요.');
 queue.push(items);
 try{await save()}catch(e){queue.pop();throw e}
 tab='미전송';render();
 if(!auto&&queue.length>1){tell('이전 요청과 함께 보관했습니다. 미전송에서 직접 제출하세요.');return}
 if(offline||!navigator.onLine){tell('미전송에 보관했습니다. 긴급 시 별도로 현장에 연락하세요. 연결 후 제출 결과를 확인하세요.');return}
 tab='요청함';await flush();
}
function row(q){
 const r=record(q.target);
 const displayNew=q.type==='이동'?title(record(q.value)):show(q.value);
 return '<strong>'+esc(q.type+' · '+title(r))+'</strong><p>'+esc(describe(r,q.base)+' → '+displayNew)+'<br>'+esc((q.by||data.me.name)+' · '+date(q.at||when)+(q.offline?' · 오프라인':''))+'</p>';
}
function inbox(){
 const review=data.me.rank>=2&&!offline;
 const all=data.requests.slice().reverse().sort((a,b)=>Number(b.status==='접수'&&b.type==='긴급 신고')-Number(a.status==='접수'&&a.type==='긴급 신고'));
 by('body').innerHTML=select('filter','요청 보기',[['all','전체 · 최신순'],['pending','검토 대기와 신고'],['own','내 요청'],['conflict','충돌']])+'<div id="rows"></div>';
 function draw(){
  const mode=value('filter');
  const qs=all.filter(q=>mode==='all'||mode==='pending'&&pending(q)||mode==='own'&&q.actor===data.me.id||mode==='conflict'&&q.status==='충돌');
  const canDecide=qs.some(q=>['대기','보류'].includes(q.status)),canClose=qs.some(q=>q.status==='접수');
  const list=qs.map((q,i)=>{
   const r=record(q.target),decision=q.decisions.map(d=>'<p>'+esc(d.action+' · '+d.actor+' · '+date(d.at)+' '+d.reason)+'</p>').join('');
   return '<article><div class="line"><span class="'+(q.status==='충돌'?'danger':'badge')+'">'+esc(q.status+(q.appliedAt?' · '+date(q.appliedAt):''))+'</span>'+
    (review&&pending(q)?'<label><input id="pick'+i+'" type="checkbox">검토 선택</label>':'')+'</div>'+row(q)+
    (pending(q)||q.status==='충돌'?'<p>현재 '+esc(describe(r))+'</p>':'')+decision+
    (q.status==='충돌'?button('redo'+i,'최신 값으로 다시 작성'):'')+'</article>';
  }).join('');
  by('rows').innerHTML=(list||'<p>해당 요청이 없습니다.</p>')+(review&&qs.some(pending)?field('reason','검토 사유 · 승인 외 필수',160)+'<div class="actions">'+['승인','보류','반려','처리 완료'].map((t,i)=>(i===3?canClose:canDecide)?button('decision'+i,t,i===0?'primary':''):'').join('')+'</div>':'');
  qs.forEach((q,i)=>bind('redo'+i,()=>{selected=q.target;tab='업무';render()}));
  ['승인','보류','반려','처리 완료'].forEach((action,i)=>bind('decision'+i,async()=>{
   const ids=qs.filter((_,j)=>by('pick'+j)?.checked).map(q=>({id:q.id,version:q.decisions.length}));
   check(ids.length,'검토할 요청을 선택하세요.');
   check(qs.every((q,j)=>!by('pick'+j)?.checked||(action==='처리 완료')===(q.status==='접수')),'신고는 따로 선택해 처리 완료하세요.');
   if(!confirm(ids.length+'건을 '+action+'할까요?'+(action==='승인'?' 승인하면 공동 원본에 반영됩니다.':'')))return;
   await cmd({op:'review',action,reason:value('reason'),ids});await save();render();tell('처리 상태를 확인하세요. 충돌 건은 반영되지 않습니다.');
  }));
 }
 by('filter').onchange=draw;draw();
}
function outbox(){
 by('body').innerHTML='<label><input id="auto" type="checkbox" '+(auto?'checked':'')+'>재연결 시 자동 전송</label><p>이 화면을 열어 둔 동안 연결을 다시 확인합니다. 오프라인 변경은 자동 전송 후에도 검토가 필요합니다. '+(trial||googleHost?'이 환경의 미전송은 탭을 닫으면 사라집니다.':'개인 접속 키로 암호화한 사본을 이 브라우저에 보관합니다.')+'</p>'+
 button('send','다시 연결 · 제출', 'primary')+queue.map((items,i)=>'<article>'+items.map(row).join('')+button('drop'+i,'보관 취소')+'</article>').join('')+
 (queue.length?'':'<p>미전송 요청이 없습니다.</p>');
 by('auto').onchange=()=>run(async()=>{auto=by('auto').checked;await save()});
 bind('send',flush);
 queue.forEach((_,i)=>bind('drop'+i,async()=>{
  if(!confirm('이 기기에서 미전송 사본을 지울까요? 이미 접수된 요청은 철회되지 않습니다.'))return;
  queue.splice(i,1);await save();render();
 }));
}
function settings(){
 const people=data.users.filter(u=>u.id!==data.me.id),leads=people.filter(u=>u.rank===2&&u.enabled);
 by('body').innerHTML='<h2>공동 업무 목록</h2><p>FACI 설정에서 내보낸 목록에서 새 대상만 추가합니다. 기존 기록과 누락 항목은 그대로 유지합니다.</p>'+
 (trial||offline?'<p>체험 또는 오프라인에서는 변경할 수 없습니다.</p>':
 '<label>공동 업무 목록 파일<input id="listFile" type="file" accept=".json"></label>'+button('add','목록 확인 후 추가')+button('returnFile','FACI 검토용 결과 저장')+
 '<h2>사용자와 역할</h2>'+select('person','변경 대상',[['','새 사용자'],...people.map(u=>[u.id,u.name+' · '+E.roles[u.rank]+(u.enabled?'':' · 해제됨')])])+
 field('uid',googleHost?'기관 이메일':'개인 ID · 영문 소문자, 숫자 등 2자 이상',150)+field('name','표시 이름',60)+select('rank','역할',E.roles.slice(0,3).map((r,i)=>[i,r]))+
 '<div class="actions">'+button('grant',googleHost?'등록 · 권한 변경':'저장 · 새 접속 키 발급','primary')+button('revoke','접근 해제')+'</div>'+
 '<details><summary>승인 정책과 관리자 이양</summary><label><input type="checkbox" id="self" '+(data.self?'checked':'')+'>자기 요청 승인 허용</label>'+button('policy','승인 정책 저장')+
 (leads.length?select('next','새 최상위 관리자',leads.map(u=>[u.id,u.name+' · '+u.id]))+button('transfer','권한 이양'):'<p>이양하려면 활성 총책임자가 필요합니다.</p>')+'</details>')+
 '<details><summary>운영 이력 · 최근 100건</summary>'+data.journal.slice(-100).reverse().map(j=>'<p>'+esc([date(j.at),j.actor,j.action,JSON.stringify(j.detail)].join(' · '))+'</p>').join('')+'</details>';
 if(trial||offline)return;
 by('person').onchange=()=>{
  const u=people.find(x=>x.id===value('person'));by('uid').value=u?.id||'';by('uid').disabled=!!u;by('name').value=u?.name||'';by('rank').value=u?.rank||0;
 };
 bind('returnFile',()=>{
  check(data.doc,'공동 업무 목록을 먼저 추가하세요.');
  const rows=data.records.filter(r=>r.initial&&r.rev>0);
  check(rows.length,'변경된 항목이 없습니다.');
  if(!confirm('변경된 '+rows.length+'건의 최초·현재 값을 일반 파일로 저장할까요? 안전한 경로로 전달하세요.'))return;
  const clean=rows.map(({id,kind,label,status,category,location,used,department,initial})=>({id,kind,label,status,category,location,used,department,initial:{id,status:initial.status,department:initial.department,used:initial.used}}));
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'FM-Results-1',doc:data.doc,seq:data.seq,rows:clean})],{type:'application/json'}));
  a.download='FM-results-r'+data.seq+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 });
 bind('add',async()=>{
  const f=by('listFile').files[0];check(f&&f.size<3500000,'3.5 MB 미만의 목록을 선택하세요.');
  const packet=JSON.parse(await f.text());
  check(packet.format==='FM-Operations-1'&&Array.isArray(packet.rows),'공동 업무 목록 형식 오류');
  if(!confirm('이 기관에 '+packet.rows.length+'건 중 새 대상을 추가할까요? 공유 권한과 명칭, 부서, QR 포함 여부를 확인하세요.'))return;
  await cmd({op:'add',packet});await save();tab='업무';render();tell('새 대상을 추가했습니다.');
 });
 for(const enabled of [true,false])bind(enabled?'grant':'revoke',async()=>{
  const id=value('uid'),rank=+value('rank'),name=value('name');
  check(!people.some(u=>u.id===id)||id===value('person'),'기존 사용자는 변경 대상에서 선택하세요.');
  check(enabled||value('person'),'해제할 사용자를 선택하세요.');
  if(!confirm(id+' · '+(enabled?E.roles[rank]+' 권한을 저장할까요?':'접근을 해제할까요?')+' 기존 연결은 종료되며 저장된 사본은 남습니다.'))return;
  const {issued}=await cmd({op:'user',id,rank,name,enabled});render();
  if(issued){
   by('body').innerHTML='<h2>개인 접속 키 · '+esc(id)+'</h2><p>한 번만 표시됩니다. 다른 사람에게 노출되지 않게 해당 사용자에게 별도로 전달하세요. 이전 키로 보관한 미전송 자료는 새 키로 열리지 않습니다.</p><textarea readonly aria-label="개인 접속 키" id="issued">'+esc(issued)+'</textarea>'+button('done','확인');
   bind('done',render);
  }
  await save();
 });
 bind('policy',async()=>{if(confirm('기관 전체의 자기 승인 정책을 변경할까요?')){await cmd({op:'self',allow:by('self').checked});await save();render()}});
 bind('transfer',async()=>{const id=value('next');if(confirm(id+'에게 권한을 이양하고 현재 계정의 접근을 해제할까요? 독립 FACI와 Drive 소유자는 별도입니다.'))await cmd({op:'transfer',id})});
}
by('where').textContent=googleHost?'기관 계정으로 연결합니다. 비밀을 입력하지 마세요. 미전송 자료는 이 탭을 닫으면 사라집니다.':local?'이 컴퓨터의 공동 서버에서 발급한 계정으로 연결합니다.':'공개 체험';
by('account').hidden=googleHost;by('account').querySelectorAll('input').forEach(x=>x.disabled=googleHost);
by('try').hidden=googleHost||local;by('enter').hidden=!by('try').hidden;
by('enter').onsubmit=e=>{e.preventDefault();run(connect)};
bind('demo',example);bind('logout',()=>{if(!queue.length||confirm('미전송 요청이 남았습니다. 나갈까요?'))exit()});bind('refresh',refresh);
window.addEventListener('offline',()=>{if(!data||trial)return;offline=true;indicator();tell('오프라인 · 변경은 미전송으로 보관합니다. 긴급 신고는 직접 연락하세요.',true)});
window.addEventListener('online',()=>{if(busy)reconnectPending=true;else if(data&&!trial)run(reconnect)});
window.addEventListener('beforeunload',e=>{if(queue.length&&(googleHost||trial)){e.preventDefault();e.returnValue=''}});
// Never overwrite a form under the user's cursor. Requests keep their original revision.
async function reconnect(){
 if(queue.length&&auto)return flush();
 if(tab!=='업무'||!by('target'))return refresh();
 const old=data;
 await rpc({op:'read'});
 const changed=old.seq!==data.seq;data=old;
 offline=false;indicator();tell('다시 연결했습니다.'+(changed?' 새 기록이 있습니다. 입력을 마치고 새로고침하세요.':''),changed);
}
setInterval(()=>{
 if(!data||busy||trial||!navigator.onLine||document.hidden)return;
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
