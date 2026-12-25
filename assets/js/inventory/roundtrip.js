// A ticket authorizes reconciliation only in the issuing round. Its passphrase
// protects file contents, not the identity of the person carrying the file.
(function(root){
'use strict';
const utf=new TextEncoder(),decode=new TextDecoder('utf-8',{fatal:true});
const ok=(v,m)=>{if(!v)throw Error(m)};
const format='FM-Inventory-1';
const bytes=b=>Uint8Array.from(atob(b),x=>x.charCodeAt(0));
function b64(a){
 let s='';for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));
 return btoa(s);
}
async function crypt(password,salt,iv,body,mode){
 ok(password.length>=10&&password.length<=256,'파일 암호는 10~256자로 입력하세요.');
 const material=await crypto.subtle.importKey('raw',utf.encode(password),'PBKDF2',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,hash:'SHA-256',iterations:600000},material,{name:'AES-GCM',length:256},false,[mode]);
 return new Uint8Array(await crypto.subtle[mode]({name:'AES-GCM',iv,additionalData:utf.encode(format)},key,body));
}
async function seal(doc,password){
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const ct=await crypt(password,salt,iv,utf.encode(JSON.stringify(doc)),'encrypt');
 return JSON.stringify({format,salt:b64(salt),iv:b64(iv),body:b64(ct)});
}
async function read(file,password){
 ok(file?.size&&file.size<=32000000,'32 MB 이하의 조사 파일을 선택하세요.');
 try{
  const f=JSON.parse(await file.text()),salt=bytes(f.salt),iv=bytes(f.iv);
  ok(f.format===format&&salt.length===16&&iv.length===12);
  return JSON.parse(decode.decode(await crypt(password,salt,iv,bytes(f.body),'decrypt')));
 }catch{throw Error('파일 형식과 암호를 확인하세요.')}
}
function download(text,type){
 ok(text.length<=32000000,'32 MB를 초과합니다. 부서를 나눠서 배정하세요.');
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([text]));
 link.download='FM-'+Date.now()+'.'+type;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000);
}
const $=id=>document.getElementById(id);
function office(host,ctx,r,dept,act){
 const {btn,field,esc,on,val}=FMRegister;
 if(r.submissions.some(x=>x.dept===dept&&!x.reopened))return;
 const tickets=(r.assignments||[]).filter(x=>x.dept===dept);
 const zone=document.createElement('details');
 zone.innerHTML='<summary>오프라인 배정·결과 취합</summary><p>'+esc(dept)+' 대장만 내보냅니다. 암호는 파일과 따로 전달하세요. 발급 후 원본도 저장하세요.</p>'+
 tickets.map(t=>'<p>'+esc(t.name)+' · '+esc(t.token.slice(-6))+' · '+(t.returned?'취합됨':'배정')+'</p>').join('')+
 field('packetPass','배정 파일 암호 · 10자 이상','','password')+field('packetName','조사자 이름')+field('packetConfirm','발급용 암호 확인','','password')+btn('issuePacket','배정 파일 발급')+
 field('packetFile','돌려받은 결과 파일','','file')+btn('takePacket','위 암호로 결과 확인');
 host.before(zone);$('packetFile').accept='.fmresult';
 on('issuePacket',async()=>{
  const name=val('packetName'),password=val('packetPass'),token=crypto.randomUUID();
  ok(name&&password===val('packetConfirm'),'조사자와 암호 확인을 입력하세요.');
  const text=await seal({type:'task',key:ctx.key,round:r.id,title:r.title,start:r.start,end:r.end,token,name,dept,rows:r.rows.filter(x=>x.dept===dept)},password);
  ok(text.length<=32000000,'배정이 32 MB를 초과합니다. 부서를 나눠 주세요.');
  ok(zone.isConnected,'회차를 다시 선택하세요.');
  await act('issue',{name,token});download(text,'fmtask');
 });
 on('takePacket',async()=>{
  const p=await read($('packetFile').files[0],val('packetPass'));
  const ticket=tickets.find(x=>x.token===p.token);
  ok(zone.isConnected&&p.type==='result'&&ctx.key===p.key&&p.round===r.id&&p.dept===dept&&ticket&&Array.isArray(p.events),'기관·회차·배정 부서가 맞는 결과인지 확인하세요.');
  if(confirm(dept+' · '+ticket.name+' · '+p.events.length+'건\n전달자를 확인했나요? 이미 취합한 기록은 건너뜁니다.'))await act('return',{token:p.token,events:p.events});
 });
}
function start(host){
 const {field,btn,on,esc,val}=FMRegister;
 host.innerHTML='<h1>오프라인 재물조사</h1><p>배정 파일을 열고 현장에서 조사하세요. 중간에 멈추려면 진행본을 저장해 두세요.</p>'+field('taskFile','배정 또는 진행 파일','','file')+field('taskPass','파일 암호','','password')+btn('readTask','조사 열기',true)+' <a href="./">처음으로</a><p role="alert" id="regError"></p>';
 $('taskFile').accept='.fmtask';
 on('readTask',async()=>{
  const password=val('taskPass'),task=await read($('taskFile').files[0],password);
  ok(task.type==='task'&&typeof task.token==='string'&&typeof task.round==='string','배정 파일을 선택하세요.');
  const rows=registerEngine_().rows(task.rows);
  ok(rows.every(x=>x.dept===task.dept)&&Array.isArray(task.events||[]),'조사 부서와 자료를 확인하세요.');
  const {key,round,dept,name,token,title,start,end}=task,buffer=Object.create(null);
  const pendingKey=JSON.stringify(['fm.pending',key,token,1,round,dept]);buffer[pendingKey]=task.events||[];
  host.innerHTML='<small>'+esc(dept)+' · '+esc(name)+' · '+esc(token.slice(-6))+'</small><div id="handheld"></div>';
  let saved=buffer[pendingKey].length;
  window.addEventListener('beforeunload',e=>{if(saved!==buffer[pendingKey].length){e.preventDefault();e.returnValue=''}});
  FMRegister.open($('handheld'),{memory:true,buffer,key,me:{id:token,epoch:1,rank:0},read:()=>[{id:round,title,start,end,rows,members:[],scans:[],reviews:[],submissions:[]}],
   packet:(box,get)=>{
    $('regBody').querySelector('details')?.remove();$('regRounds').closest('label').hidden=true;$('regDepartment').closest('label').hidden=true;
    $('regSubmit').remove();$('regSync').remove();$('regQueue').remove();
    const buttons=$('regResults');buttons.insertAdjacentHTML('beforebegin','<div class="regLine">'+btn('saveProgress','진행본 저장')+btn('returnResult','결과 파일 저장',true)+'</div><p>조사 기록은 이 탭에만 있어요. 결과 파일을 저장한 뒤 본부로 직접 전달하세요.</p>');
    $('regVideo')?.parentElement.querySelector('.cmGuide + p')?.remove();
    for(const result of [false,true])on(result?'returnResult':'saveProgress',async()=>{
     const events=get().slice();ok(!result||events.length,'먼저 조사한 물품을 기록하세요.');
     const payload=result?{type:'result',key,round,dept,token,events}:{...task,events};
     download(await seal(payload,password),result?'fmresult':'fmtask');saved=events.length;
     $('scanStatus').textContent+=' · '+saved+'건 다운로드 요청됨';
    });
   }});
 });
}
root.FMRoundtrip={start,office,seal,read};
})(globalThis);
