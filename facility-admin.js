/* Local vault, owner handover, recovery and test-provider screens. */
(function(){
'use strict';
const O=FacilityOps,S=FacilityStore,A=FacilityFaci,F=FacilityFaciCore,X=Facilities;
const {dialog,bind,grid,button,note,select,check,admin,val,guard}=O,esc=FacilityPpkgRender.esc,assert=X.assert;
const by=id=>document.getElementById(id),owner=()=>admin()&&state.identity?.id===state.container.crypto.ownerId;
const label=()=>state.identity?.id;
let pending=null,key=null,keyDoc=null,expiry=null;
function reset(){
 clearTimeout(expiry);pending=null;key=null;keyDoc=null;state.undo=[];state.redo=[];hideRoomQuickPopover();
 if(state.sec?.vault)state.sec.roomSecurity={};
 if(by('opConnection'))by('opConnection').textContent='독립 FACI · Google 미연결';
}
const unlocked=()=>!!key&&keyDoc===A.documentId;
function unlock(k,rooms){
 key=k;keyDoc=A.documentId;state.sec.roomSecurity=rooms;clearTimeout(expiry);expiry=setTimeout(()=>lock().catch(O.fail),300000);
}
async function forSave(doc,sec,pub){
 for(const r of pub.spaces){
  for(const k of ['masterKey','keyRing'])if(r[k]!=null){
   if(sec.vault&&!unlocked())throw Error('이전 키 정보를 옮기려면 금고를 여세요.');
   (sec.roomSecurity[r.id]??={})[k]=r[k];r[k]=null;
  }
 }
 if(sec.vault){
  if(pending)sec.vault.data=await pending;
  else if(unlocked())sec.vault.data=await F.vaultWrite(doc,key,sec.roomSecurity);
  sec.roomSecurity={};
 }
 return sec;
}
async function lock(){
 const s=state.sec,doc=state.container,k=key;
 if(!unlocked())return;
 if(state.roomEditDraft){state.roomEditDraft.sec={};state.roomEditDraft.originalSec={};toast('금고가 잠겨 미적용 출입정보 입력을 지웠습니다.')}
 if(by('vaultKey'))closeModal();
 const rooms=s.roomSecurity;
 reset();renderAll();
 if(admin()){
  const task=pending=F.vaultWrite(doc,k,rooms);const encrypted=await task;if(pending===task)pending=null;
  if(s===state.sec)s.vault.data=encrypted;
 }
}
async function vault(){
 assert(A.active,'FACI를 먼저 열어 주세요.');
 if(pending)await pending;if(unlocked())return lock();
 if(!admin()&&state.role!=='secure')return openSecureAuth();
 assert(!state.roomEditDraft&&!A.busy,'편집과 저장을 마쳐 주세요.');
 const doc=state.container,actor=label(),sec=state.sec,exists=!!sec.vault;
 const live=()=>assert(doc===state.container&&sec===state.sec&&actor===label()&&by('vaultPin')===pinInput&&!A.busy,'문서나 인증 상태가 변경됐습니다.');
 if(!exists&&!owner())return toast('시스템 관리자가 별도 금고를 먼저 설정하세요.');
 dialog(exists?'로컬 보안 금고':'로컬 보안 금고 설정',note(exists?'계정과 별도인 금고 암호가 필요합니다. 5분 후 자동 잠금됩니다.':'기존 출입정보를 금고로 옮깁니다. 계정과 다른 암호를 지정하고 별도 복구키를 분리 보관하세요. 이전 파일은 기존 권한으로 열립니다.')+
 field(exists?'금고 암호':'새 금고 암호 (8자 이상)','vaultPin','','password')+
 (!exists||owner()?field('새 암호 확인 · 복구 시 새 암호','vaultConfirm','','password'):'')+
 (exists&&owner()?field('복구 시 금고 복구키','vaultToken','','password'):''),
 (exists&&owner()?button('vaultRecover','복구키로 변경'):'')+button('vaultGo',exists?'잠금 해제':'암호화 · 복구키 발급',true));
 const pinInput=by('vaultPin');
 const submit=async recovery=>{
  const pin=by('vaultPin').value;let rooms;
  if(exists){
   const result=await F.vaultOpen(doc,sec.vault,recovery?val('vaultToken'):pin,recovery);
   live();rooms=result.rooms;
   if(!recovery){unlock(result.key,rooms);closeModal();renderAll();return}
  }else rooms=F.clone(sec.roomSecurity);
  assert(owner()&&pin===by('vaultConfirm').value,'두 새 암호를 동일하게 입력하세요.');
  for(const r of state.pub.spaces)for(const k of ['keyRing','masterKey'])if(r[k]!=null)(rooms[r.id]??={})[k]=r[k];
  const result=await F.vaultCreate(doc,pin,rooms);live();
  for(const r of state.pub.spaces)r.keyRing=r.masterKey=null;
  sec.vault=result.vault;unlock(result.key,rooms);state.undo=[];state.redo=[];setDirty();renderAll();
  dialog('금고 복구키 별도 보관',note('금고 복구키와 FACI를 분리 보관하세요. 관리자 복구키로는 금고를 열 수 없습니다. FACI도 새로 저장하세요.')+`<textarea aria-label="금고 복구키" id="vaultKey" readonly>${esc(result.token)}</textarea>`,button('vaultDownload','복구키 저장',true));
  bind('vaultDownload',()=>downloadBlob(new Blob([result.token],{type:'text/plain'}),'Vault-Recovery-'+doc.id+'.txt'));
 };
 bind('vaultGo',()=>submit(false));bind('vaultRecover',()=>submit(true));
}
const originalRoom=roomSecurity,edit=roomEditHtml,details=detailTabHtml;
roomSecurity=function(id){
 if(state.sec?.vault&&!unlocked())return {};
 if(!state.sec?.vault&&state.role==='admin'&&A.active)return {};
 return originalRoom(id);
};
function locked(){return !unlocked()&&(!!state.sec?.vault||state.role==='admin')}
roomEditHtml=function(r){
 const html=edit(r);if(!A.active||state.detailTab!=='access'||!locked())return html;
 const t=document.createElement('template');t.innerHTML=html;
 for(const el of t.content.querySelectorAll('[data-scope="sec"]')){el.disabled=true;el.value='';el.removeAttribute('value');if(el.tagName==='TEXTAREA')el.textContent=''}
 return note('출입정보는 편집을 마치고 설정 → 보안 금고에서 잠금을 해제한 후 변경하세요.')+t.innerHTML;
};
detailTabHtml=function(r){
 if(A.active&&state.detailTab==='access'&&locked())return note('보안정보 잠김 · 설정 → 보안 금고에서 별도 인증하세요.');
 return details(r);
};
const secureAction=handleSecureButton;
handleSecureButton=function(){
 if(!A.active)return secureAction();
 if(admin())return vault().catch(O.fail);
 if(state.role==='secure'&&state.sec?.vault&&!unlocked())return vault().catch(O.fail);
 if(unlocked())reset();
 return secureAction();
};
by('floatingSecureBtn').onclick=by('secureBtn').onclick=handleSecureButton;
bind('opVault',vault);
function rights(){
 const a=state.adm.accounts.find(a=>a.id===label()&&a.active!==false);
 const roles=a?.workRoles??(a?.shared?['field']:['field','lead']);
 return {edit:owner()||roles.includes('field'),review:owner()||roles.includes('lead')||roles.includes('system')};
}
function ctx(workspace){
 const doc=A.documentId,actor=label();
 return {doc,actor,workspace,owner:owner(),...rights(),live:()=>admin()&&A.documentId===doc?label():null};
}
async function work(){
 guard();const identity=ctx(),a=await localGet(S.keyFor(identity.doc));
 assert(identity.live()===identity.actor,'기관 또는 계정이 바뀌었습니다.');
 const s=a?.store,c=ctx(s?.id);if(a){S.bind(a,c);c.generation=a.generation||0}
 const run=async fn=>{guard();await S.transaction(c,fn);if(c.live()===c.actor)await work()};
 const status=s?`${s.label} · 로컬 시험 ${a.offline?'오프라인':'연결'} · r${s.revision} · 내 미전송 ${a.queue.filter(r=>r.actor===c.actor).length}건`:'독립 FACI';
 by('opConnection').textContent=status+' · Google 미연결';
 if(!s){
  dialog('기관 작업 공간',note('이 브라우저에만 별도 시험 원본을 만듭니다. 현재 FACI의 공간 사용 여부와 자산 상태를 복사합니다. 실제 Google 계정에는 연결하지 않습니다.')+field('기관 작업 공간 이름','storeLabel',state.pub.settings.organization)+note('기존 공간은 동일 FACI와 같은 브라우저에서 다시 열 수 있습니다.'),owner()?button('storeCreate','시험 공간 개설',true):'');
  bind('storeCreate',()=>{const name=val('storeLabel');assert(name,'이름을 입력하세요.');return run(()=>S.create(A.workingDocument(),name))});return;
 }
 const source=a.offline?a.snapshot:s;
 const display=r=>r.kind==='room'?(state.pub.spaces.find(q=>q.id===r.id)?.name||FacilityPpkgViewer.model.spaces.get(r.spaceUuid)?.object.name||'공간'):O.db().assets.find(q=>q.id===r.id)?.name||r.type;
 const options=Object.entries(source.records).map(([k,r])=>[k,display(r)+' · '+(r.spaceUuid?.slice(0,8)||r.id.slice(0,8))+' · '+String(r.status??(r.inUse==null?'미정':r.inUse?'사용':'미사용'))]);
 const statusLabel=v=>v==null?'미지정':typeof v==='boolean'?v?'사용':'미사용':v;
 const pending=(a.offline?a.queue.filter(r=>r.actor===c.actor):s.requests).filter(r=>!['승인','반려'].includes(r.status)).sort((a,b)=>Number(b.urgent)-Number(a.urgent));
 dialog('기관 작업 공간 · 시험',note(status)+note('Google 미연결 · 승인 결과는 시험 원본에만 반영됩니다. 독립 FACI는 유지됩니다.')+'<details><summary>연결 정보 · r'+s.revision+'</summary>'+note('공간 ID '+s.id+' · 스냅샷 '+fmtDateTime(a.snapshot.at)+' · r'+a.snapshot.revision)+'</details>'+
 button('storeSwitch',a.offline?'시험 연결 복귀':'스냅샷 준비 · 오프라인')+(!a.offline?button('storeSend','미전송 제출'):'')+
 (options.length?grid(select('storeRecord','대상 · 기준값',options)+ '<div id="storeInput"></div>')+check('storeUrgent','긴급 표시 · 목록 우선 정렬만 적용',false)+button('storeSubmit','변경 요청',true):note('등록된 대상이 없습니다.'))+
 '<h3>요청 검토</h3>'+(!pending.length?note('대기 중인 요청이 없습니다.'):'' )+pending.map((r,i)=>check('req'+i,(r.urgent?'긴급 · ':'')+r.status+' · '+display(source.records[r.key])+' · 기준 '+statusLabel(r.base)+' / 현재 '+statusLabel(source.records[r.key]?.[r.field])+' / 요청 '+statusLabel(r.value),false)+note((state.adm.accounts.find(x=>x.id===r.actor)?.displayName||r.actor)+' · '+fmtDateTime(r.createdAt))).join('')+
 (pending.length&&c.review&&!a.offline?['승인','반려','보류'].map((x,i)=>button('decide'+i,x)).join(''):'')+
 (!a.offline?'<details><summary>검토 기록 '+s.history.length+'건</summary>'+s.history.slice().reverse().map(h=>note(h.status+' · '+fmtDateTime(h.at)+' · '+h.before+' → '+h.after)).join('')+'</details>':'')+
 (owner()&&!a.offline?field('이전할 새 저장소 이름','storeNext')+button('storeMove','검증 후 이전')+
 (a.archives.length?select('storeArchive','이전 시험 원본',a.archives.map(z=>[z.id,z.label+' · r'+z.revision+' · '+z.id.slice(0,8)]))+button('storeRestore','선택한 시점으로 복원'):''):''));
 function update(){
  const record=source.records[val('storeRecord')],values=record.kind==='room'?['사용','미사용']:['사용','점검 필요','수리 중','보관'];
  by('storeInput').innerHTML=select('storeValue','요청값',values.filter(v=>v!==statusLabel(record.status??record.inUse)));
 }
 if(options.length){update();by('storeRecord').onchange=update;by('storeSubmit').disabled=!c.edit}
 if(by('storeSend'))by('storeSend').disabled=!c.edit||!a.queue.some(r=>r.actor===c.actor);
 bind('storeSwitch',()=>run(a=>{if(!a.offline)a.snapshot=S.snapshot(a.store);a.offline=!a.offline;return a}));
 bind('storeSubmit',()=>{const k=val('storeRecord'),v=val('storeValue'),urgent=by('storeUrgent').checked;return run(a=>{S.submit(a,c,k,k.startsWith('room/')?v==='사용':v,urgent,source);return a})});
 bind('storeSend',()=>run(a=>{S.send(a,c);return a}));
 ['승인','반려','보류'].forEach((x,i)=>bind('decide'+i,()=>{
  const ids=pending.filter((_,j)=>by('req'+j).checked).map(r=>r.id);assert(ids.length,'검토할 요청을 선택하세요.');
  return run(a=>{S.decide(a,c,ids,x);return a});
 }));
 bind('storeRestore',()=>{const id=val('storeArchive');if(confirm('현재 시험 원본은 보관하고 선택한 원본의 데이터와 이력을 새 연결로 복원할까요?'))return run(a=>{S.restore(a,c,id);return a})});
 bind('storeMove',()=>{const name=val('storeNext');assert(name,'이름을 입력하세요.');if(confirm('기존 시험 원본을 보존하고 새 저장소로 전환할까요?'))return run(a=>{S.migrate(a,c,name);return a})});
}
bind('opStore',work);
function handover(){
 guard();const users=state.adm.accounts.filter(u=>u.level==='admin'&&u.active!==false&&u.id!==state.container.crypto.ownerId&&!u.shared);
 const list=users.map(a=>[a.id,a.displayName]);
 dialog('계정 · 인수인계',note('계정 생성과 회수는 관리 → 계정 관리에서 진행합니다. 업무 역할은 로컬 시험 공간에서 적용됩니다.')+
 (owner()&&list.length?select('adminUser','개인 관리자',list)+'<div id="adminRoles"></div>'+button('adminSet','시험 역할 저장')+note('소유권을 넘기면 이전 소유자 계정은 비활성 처리됩니다. 새 소유자의 복구키를 별도로 보관하세요. 이전 복사본에는 변경 권한이 소급 적용되지 않습니다.')+field('현재 소유자 암호 재확인','adminConfirm','','password')+button('adminMove','시스템 관리자 이양'):note('이양하려면 소유자가 별도의 개인 관리자 계정을 등록하세요.'))+
 '<h3>백업 · 복원</h3>'+note('파일은 체크섬과 도면 연결을 검사한 후 열립니다. 먼저 현재 작업을 저장하세요.')+button('adminBackup','FACI 파일 저장')+button('adminRestore','백업 검사 · 열기')+button('adminPrevious','직전 정상본 열기'));
 const user=()=>users.find(a=>a.id===val('adminUser'));
 if(list.length&&owner()){
  const fill=()=>{const roles=user().workRoles??['field','lead'];by('adminRoles').innerHTML=['시설 담당자','관리 책임자','시스템 관리자'].map((name,i)=>check('role'+i,name,roles.includes(['field','lead','system'][i]))).join('')};
  fill();by('adminUser').onchange=fill;
 }
 bind('adminSet',()=>{guard();assert(owner()&&user(),'소유자만 변경할 수 있습니다.');user().workRoles=['field','lead','system'].filter((_,i)=>by('role'+i).checked);logChange(user().displayName,'시험 역할 변경');setDirty();closeModal()});
 bind('adminMove',async()=>{
  guard();assert(owner(),'현재 소유자만 이양할 수 있습니다.');
  const target=user(),doc=state.container,old=label();
  assert(target&&state.container.crypto.credentials.some(c=>c.id===target.id&&c.active!==false)&&confirm(target.displayName+'에게 소유권을 이양할까요?'),'이양을 취소했습니다.');
  await window.FMBackup?.before();
  assert(doc===state.container,'이양 전 백업이 완료되었습니다. 다시 열어 최신 저장본에서 이양하세요.');
  const auth=await F.authenticate(doc,by('adminConfirm').value);
  assert(auth.credential.id===old,'현재 소유자 암호를 확인하세요.');
  const next=F.clone(doc);next.crypto.ownerId=target.id;next.crypto.credentials.find(c=>c.id===old).active=false;
  const token=await F.recoveryWrap(next,auth.keys);
  guard();assert(doc===state.container&&owner()&&user()===target&&target.active!==false,'문서나 이양 대상이 바뀌었습니다.');
  const original=F.clone(state.adm),previous=state.container.crypto;
  state.container.crypto=next.crypto;target.canManageAdmins=true;
  const account=accountById(old);account.active=false;account.canManageAdmins=false;
  logChange(target.displayName,'소유권 이양');setDirty();
  if(!await A.save({silent:true})){state.container.crypto=previous;state.adm=original;throw Error('이양을 저장하지 못해 취소했습니다.')}
  reset();state.keys={};state.sec={roomSecurity:{}};state.adm={accounts:[],changeLog:[]};state.identity=null;state.role='viewer';state.panelMode='browse';updateAuthUi();applySidePanelTab('query');renderAll();A.recoveryDialog(token);
 });
 bind('adminBackup',()=>{closeModal();return A.exportFaci()});
 bind('adminRestore',()=>{closeModal();by('dbFileInput').click()});
 bind('adminPrevious',async()=>{const identity=ctx(),backup=await localGet('previousFaci');guard();assert(identity.live()===identity.actor&&backup?.text&&JSON.parse(backup.text).id===identity.doc,'현재 문서의 직전 정상본이 없습니다.');if(!confirm('직전 정상본을 검증하고 열까요?'))return;closeModal();await A.loadText(backup.text,'이전 정상본.faci')});
}
bind('opAdmin',handover);
function status(){
 const open=unlocked()||state.role==='secure'&&!state.sec?.vault;
 const title=open?'보안정보 잠그기':'보안정보 잠금 해제';
 for(const id of ['secureBtn','floatingSecureBtn']){
  const el=by(id);el.title=title;el.setAttribute('aria-label',title);el.classList.toggle('authActive',open);
 }
 by('secureBtnText').textContent=title;by('opVault').textContent=unlocked()?'금고 잠금':'보안 금고';
 for(const id of ['secureBtnIcon','floatingSecureIcon'])by(id).setAttribute('href',open?'#mi-lock-open':'#mi-lock');
}
window.FacilityAdmin={status,forSave,reset,vault,lock,work,get unlocked(){return unlocked()}};
})();
