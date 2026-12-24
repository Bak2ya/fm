/* Offline distribution. Private keys never cross the team service or FACI.
   The issuer checks the role independently and compares fingerprints in person. */
(function(){
'use strict';
const displayRole=x=>x==='총책임자'?'관리 책임자':x==='최상위 관리자'?'시스템 관리자':x;
const O=FacilityOps,F=FacilityFaciCore,V=FacilityPpkgViewer;
const {dialog,bind,button,note,select,check,guard,val}=O,assert=Facilities.assert,esc=FacilityPpkgRender.esc;
const by=id=>document.getElementById(id);
const enc=new TextEncoder(),dec=new TextDecoder(),C=crypto.subtle;
const rsa={name:'RSA-OAEP',hash:'SHA-256'};
const random=n=>crypto.getRandomValues(new Uint8Array(n));
const bin=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
function str(bytes){
 const a=new Uint8Array(bytes);let s='';
 for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);
}
const file=(title,id)=>'<label class="opField">'+title+'<input type="file" id="'+id+'" accept=".json"></label>';
const download=(v,name)=>downloadBlob(new Blob([JSON.stringify(v)],{type:'application/json'}),name+'.json');
const password=(title,id)=>field(title,id,'','password','autocomplete="new-password"');
const aad=header=>enc.encode(JSON.stringify(header));
const fingerprint=async pub=>(await F.hash(pub)).slice(0,32).match(/.{4}/g).join(' ');
const pinKey=async(pin,salt)=>{
 assert(pin.length>=12,'개인 키 암호는 12자 이상 입력하세요.');
 const inKey=await C.importKey('raw',enc.encode(pin),'PBKDF2',false,['deriveKey']);
 return C.deriveKey({name:'PBKDF2',iterations:600000,hash:'SHA-256',salt},inKey,{name:'AES-GCM',length:256},false,['wrapKey','unwrapKey']);
};
async function read(id,format){
 const f=by(id).files[0];assert(f&&f.size<=8000000,'8 MB 이하의 파일을 확인하세요.');
 let x;try{x=JSON.parse(await f.text())}catch{throw Error('파일을 읽을 수 없습니다.')}
 assert(x?.format===format&&x.version===1&&f===by(id)?.files[0],'파일 종류 또는 버전을 확인하세요.');
 return x;
}
function home(){
 dialog('오프라인 보안 자료',note('관리자에게 공개키만 전달하세요. 수령한 자료는 이 기기에서 개인 키와 암호로 열립니다. 서버로 보내지 않습니다.')+
 file('암호화된 배포본','bundle')+file('내 개인 키','private')+password('개인 키 암호','privatePin')+
 note('발급자가 알려 준 파일 확인값과 대조하고 최신본인지 확인하세요.'),
 button('createPair','처음 사용 · 개인 키 만들기')+button('readBundle','열람',true));
 bind('createPair',createUI);
 bind('readBundle',async()=>{
  const box=by('bundle'),[p,k]=await Promise.all([read('bundle','FM-Offline'),read('private','FM-Private')]);
  const digest=(await F.hash(JSON.stringify(p))).slice(0,32);
  if(box!==by('bundle')||!confirm('발급자에게 별도로 받은 확인값과 같을 때만 여세요.\n'+digest))return;
  const pin=by('privatePin').value;by('privatePin').value='';
  let v;
  try{
   const key=await C.unwrapKey('pkcs8',bin(k.wrapped),await pinKey(pin,bin(k.salt)),{name:'AES-GCM',iv:bin(k.iv),additionalData:aad(k.ref)},rsa,false,['unwrapKey']);
   const data=await C.unwrapKey('raw',bin(p.envelope),key,{name:'RSA-OAEP'},{name:'AES-GCM'},false,['decrypt']);
   v=JSON.parse(dec.decode(await C.decrypt({name:'AES-GCM',iv:bin(p.iv),additionalData:aad([p.format,p.version,p.id])},data,bin(p.ct))));
   assert(v.ref===k.ref&&['시설 관리자','총책임자','최상위 관리자'].includes(v.role)&&Array.isArray(v.rows)&&v.rows.length>0);
  }catch{throw Error('암호·수령자 또는 파일이 일치하지 않습니다.')}
  if(box!==by('bundle')||document.hidden)return;
  dialog('보안 자료 · 읽기 전용',note(v.organization+' · '+v.name+' · '+displayRole(v.role))+note(fmtDateTime(v.at)+' 발급 · '+v.serial+'차 · 5분 후 또는 화면을 떠나면 잠깁니다.')+
   select('secretRoom','대상 공간',v.rows.map((r,i)=>[String(i),r.label]))+'<dl id="privateData" class="infoGrid"></dl>',button('packetLock','지금 잠금',true));
  const target=by('privateData');
  const show=()=>{
   const r=v.rows[Number(val('secretRoom'))];
   target.innerHTML=[['출입 암호',r.code],['마스터키',boolText(r.master)],['보유키',boolText(r.ring)],['출입 메모',r.memo]].map(([l,t])=>'<dt>'+l+'</dt><dd>'+esc(t||'—')+'</dd>').join('');
  };
  show();by('secretRoom').onchange=show;
  const lock=()=>{if(target===by('privateData'))closeModal();clean()};
  function hide(){if(document.hidden)lock()}
  const timer=setTimeout(lock,300000),obs=new MutationObserver(()=>{if(!target.isConnected)clean()});
  function clean(){clearTimeout(timer);obs.disconnect();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',lock);v=null;target.replaceChildren()}
  obs.observe(by('modalHost'),{childList:true});window.addEventListener('pagehide',lock);document.addEventListener('visibilitychange',hide);bind('packetLock',lock);
 });
}
function createUI(){
 dialog('개인 키 만들기',field('기관 개인 ID · 발급자와 대조','recipient')+password('개인 키 암호 · 12자 이상','newPin')+password('암호 확인','repeatPin')+
 note('개인 키와 암호를 모두 보관하세요. 분실 시 새 키로 재발급받아야 합니다. FACI나 금고 암호를 재사용하지 마세요.'),button('generate','키 만들기',true));
 bind('generate',async()=>{
  const form=by('generate'),name=val('recipient'),pin=by('newPin').value;
  assert(name&&name.length<=150&&pin===by('repeatPin').value,'ID와 암호 확인을 점검하세요.');
  const salt=random(16),iv=random(12),wrap=await pinKey(pin,salt);
  const pair=await C.generateKey({...rsa,modulusLength:3072,publicExponent:new Uint8Array([1,0,1])},true,['wrapKey','unwrapKey']);
  const pub=str(await C.exportKey('spki',pair.publicKey)),ref=await fingerprint(pub);
  const priv={format:'FM-Private',version:1,ref,iv:str(iv),salt:str(salt),wrapped:str(await C.wrapKey('pkcs8',pair.privateKey,wrap,{name:'AES-GCM',iv,additionalData:aad(ref)}))};
  if(form!==by('generate'))return;
  dialog('키 두 개를 각각 저장하세요',note('공개키 확인값 · '+ref)+note('1. 개인 키는 본인만 보관합니다. 이 창을 닫으면 다시 내려받을 수 없습니다.')+button('getPrivate','개인 키 저장')+note('2. 공개키만 관리자에게 전달하고 확인값을 별도 경로로 대조하세요.')+button('getPublic','전달할 공개키 저장'));
  bind('getPrivate',()=>download(priv,'FM-private-'+ref.slice(0,4)));
  bind('getPublic',()=>download({format:'FM-Public',version:1,name,pub},'FM-public-'+ref.slice(0,4)));
 });
}
function owner(){
 guard();assert(state.identity?.id===state.container.crypto.ownerId,'FACI 소유자만 배포를 관리합니다.');
}
function manage(){
 owner();
 const list=state.adm.deliveries||[];
 dialog('오프라인 보안 자료 배포',note('금고를 연 소유자가 시설 관리자 이상임을 확인하고 수령자를 지정합니다. 기존 사본은 회수되지 않습니다. 배포 이력을 남기려면 FACI를 저장하세요.')+
 (FacilityAdmin.unlocked?file('수령자의 공개키','deliveryPublic')+button('reviewDelivery','수령자 확인'):note('설정 → 보안 금고에서 먼저 잠금을 해제하세요.'))+
 '<h3>발급 이력</h3>'+(!list.length?note('발급 이력이 없습니다.'):list.map((x,i)=>'<article class="opItem">'+note(x.name+' · '+displayRole(x.role)+' · '+fmtDateTime(x.at)+' · '+x.count+'실 · '+x.serial+'차 · '+x.digest)+
 (list.some(y=>y.ref===x.ref&&y.blockedAt)?note('추가 발급 중지'):button('block'+i,'이 키로 발급 중지'))+'</article>').reverse().join('')));
 list.forEach((x,i)=>bind('block'+i,()=>{
  owner();assert(state.adm.deliveries===list,'다시 열어 주세요.');
  if(!confirm('추가 발급을 막습니다. 과거 파일은 계속 열립니다. 권한 회수 시 실제 출입 암호도 변경하세요.'))return;
  x.blockedAt=new Date().toISOString();state.undo=[];state.redo=[];logChange(x.name,'보안 자료 발급 중지');setDirty();manage();
 }));
 bind('reviewDelivery',async()=>{
  const el=by('deliveryPublic'),p=await read('deliveryPublic','FM-Public');
  assert(typeof p.name==='string'&&p.name.trim()&&p.name.length<=150&&typeof p.pub==='string','공개키 형식 오류');
  const pub=await C.importKey('spki',bin(p.pub),rsa,true,['wrapKey']);
  assert(pub.algorithm.modulusLength>=3072,'공개키 길이 오류');
  const ref=await fingerprint(str(await C.exportKey('spki',pub)));
  owner();if(el!==by('deliveryPublic'))return;
  const doc=state.container,identity=state.identity,adm=state.adm;
  const live=()=>{
   owner();assert(FacilityAdmin.unlocked&&doc===state.container&&identity===state.identity&&adm===state.adm,'문서 또는 금고 상태를 확인하세요.');
   assert(!adm.deliveries?.some(y=>y.ref===ref&&y.name!==p.name),'다른 수령자에게 등록된 공개키입니다. 개인별로 키를 생성하세요.');
   assert(!adm.deliveries?.some(y=>y.ref===ref&&y.blockedAt),'발급이 중지된 키입니다.');
  };
  live();
  const entries=FacilityExchange.roomsForShare().filter(({room})=>state.sec.roomSecurity[room.id]);
  assert(entries.length,'운영 공간에 저장한 출입정보가 없습니다.');
  dialog('수령자와 배포 범위 확인',note('요청 ID · '+p.name)+note('공개키 확인값 · '+ref)+
   field('확인한 기관 개인 ID','confirmWho')+
   select('confirmRole','확인한 현재 권한',['선택하세요','시설 관리자',['총책임자','관리 책임자'],['최상위 관리자','시스템 관리자']],'선택하세요')+
   check('verified','기관 명부에서 권한과 본인을 확인하고 공개키 확인값을 별도 대조했습니다.',false)+
   '<h3>공유할 공간</h3>'+note('각 공간의 출입 암호, 출입 메모와 키 보유 여부가 포함됩니다.')+
   entries.map((x,i)=>check('sendRoom'+i,x.label,false)).join(''),button('issueNow','선택한 자료 암호화',true));
  for(const id of ['confirmRole','confirmWho','verified'])by(id).oninput=()=>by('opError').textContent='';
  bind('issueNow',async()=>{
   live();const btn=by('issueNow'),role=val('confirmRole');
   assert(val('confirmWho')===p.name&&by('verified').checked&&['시설 관리자','총책임자','최상위 관리자'].includes(role),'수령자 ID, 권한과 대조 여부를 확인하세요.');
   const rows=entries.filter((_,i)=>by('sendRoom'+i).checked).map(({room,label})=>{
    const v=state.sec.roomSecurity[room.id];return {label,code:v.doorCode||'',memo:v.accessMemo||'',master:v.masterKey??null,ring:v.keyRing??null};
   });
   assert(rows.length,'공유할 공간을 선택하세요.');
   if(!confirm(p.name+'에게 '+rows.length+'실의 보안 자료를 발급할까요? 발급한 사본은 회수되지 않습니다.'))return;
   const at=new Date().toISOString(),id=crypto.randomUUID(),serial=(adm.deliveries?.length||0)+1,iv=random(12);
   const data=await C.generateKey({name:'AES-GCM',length:256},true,['encrypt']);
   const packet={format:'FM-Offline',version:1,id,iv:str(iv),envelope:str(await C.wrapKey('raw',data,pub,{name:'RSA-OAEP'}))};
   packet.ct=str(await C.encrypt({name:'AES-GCM',iv,additionalData:aad([packet.format,1,id])},data,aad({rows,name:p.name,organization:state.pub.settings.organization,at,ref,role,serial})));
   const text=JSON.stringify(packet),digest=(await F.hash(text)).slice(0,32);
   assert(text.length<=8000000,'자료가 큽니다. 공간을 나눠 발급하세요.');
   live();if(btn!==by('issueNow'))return;
   (adm.deliveries??=[]).push({ref,name:p.name,role,at,id,serial,digest,count:rows.length});
   state.undo=[];state.redo=[];logChange(p.name,'보안 자료 발급',String(serial));setDirty();
   download(packet,'FM-offline-'+serial+'-'+id);
   dialog('배포본 다운로드 요청',note('다운로드를 확인하고 FACI를 저장하세요. 수령자에게 아래 확인값을 별도로 전달하세요.')+note(digest));
  });
 });
}
bind('packetStart',home);bind('opIssue',manage);
})();
