/* A local, transaction-backed test provider. Only the area and asset
   projections below cross the adapter boundary. No credential or note fields. */
(function(root){
'use strict';
const F=root.FacilityFaciCore,X=root.Facilities,check=X.assert,id=()=>crypto.randomUUID(),now=()=>new Date().toISOString();
const fields={asset:['status'],room:['inUse']};
const adapters={local:{label:'이 브라우저 시험 저장소'},google:{label:'Google Workspace · 미연결',connected:false}};
function projection(pub){
 const records={};
 for(const r of pub.spaces)records['room/'+r.id]={id:r.id,kind:'room',spaceUuid:r.spaceUuid,inUse:r.inUse??null};
 for(const a of pub.operations?.assets||[])if(X.active(a))records['asset/'+a.id]={id:a.id,kind:'asset',type:a.type,status:a.status};
 return records;
}
function snapshot(s){return {workspace:s.id,document:s.document,revision:s.revision,at:now(),records:F.clone(s.records)}}
function create(doc,label){
 const s={id:id(),document:doc.id,label,revision:1,records:projection(doc.public),requests:[],history:[],createdAt:now()};
 return {store:s,queue:[],offline:false,snapshot:snapshot(s),archives:[]};
}
function bind(a,ctx){
 const s=a?.store;
 check(s&&s.document===ctx.doc&&s.id===ctx.workspace&&!s.retired,'기관 또는 저장소가 다릅니다. 다시 연결하세요.');
 check(ctx.actor&&ctx.actor===ctx.live(),'인증 또는 문서가 변경되었습니다.');
 return s;
}
function submit(a,ctx,key,value,urgent=false,expected=null){
 const s=bind(a,ctx),source=a.offline?a.snapshot:s,r=source?.records[key];
 check(ctx.edit&&r&&(!a.offline||source.workspace===s.id&&source.document===s.document),'요청 권한 또는 스냅샷을 확인하세요.');
 const field=fields[r.kind]?.[0];
 if(expected)check(expected.revision===source.revision&&expected.records[key]?.[field]===r[field],'기준값이 변경됐습니다. 창을 다시 여세요.');
 check(field==='status'?['사용','점검 필요','수리 중','보관'].includes(value):field==='inUse'&&typeof value==='boolean','허용되지 않은 업무 값입니다.');
 check(r[field]!==value,'기준값과 다르게 입력하세요.');
 const req={id:id(),baseRevision:r.updatedRevision||0,actor:ctx.actor,workspace:s.id,document:s.document,key,field,base:r[field],revision:source.revision,value,urgent:!!urgent,createdAt:now(),status:'대기'};
 (a.offline?a.queue:s.requests).push(req);return req;
}
function send(a,ctx){
 const s=bind(a,ctx);check(!a.offline&&ctx.edit,'시험 연결과 권한을 확인하세요.');
 const mine=a.queue.filter(r=>r.actor===ctx.actor);
 check(!a.queue.length||mine.length,'현재 계정이 작성한 요청이 없습니다.');
 for(const r of mine){
  check(r.actor===ctx.actor&&r.workspace===s.id&&r.document===s.document,'다른 작성자 또는 기관의 요청입니다.');
  const existing=s.requests.find(v=>v.id===r.id);
  if(!existing)s.requests.push(F.clone(r));
  else check(['actor','workspace','document','key','field','base','revision','value','createdAt'].every(k=>existing[k]===r[k]),'요청 ID 충돌');
 }
 a.queue=a.queue.filter(r=>r.actor!==ctx.actor);
}
function decide(a,ctx,ids,action){
 const s=bind(a,ctx);check(ctx.review&&!a.offline&&['승인','반려','보류'].includes(action),'검토 권한과 연결 상태를 확인하세요.');
 for(const key of new Set(ids)){
  const r=s.requests.find(v=>v.id===key);
  check(r&&r.document===s.document&&r.workspace===s.id,'다른 저장소의 요청입니다.');
  if(['승인','반려'].includes(r.status))continue;
  const target=s.records[r.key];check(target&&fields[target.kind].includes(r.field),'대상 변경 또는 범위 오류');
  check(r.field==='status'?['사용','점검 필요','수리 중','보관'].includes(r.value):typeof r.value==='boolean','허용되지 않은 요청 값입니다.');
  const before=target[r.field];
  r.status=action==='승인'&&(before!==r.base||(r.baseRevision??0)!==(target.updatedRevision??0))?'충돌':action;
  if(r.status==='승인'){target[r.field]=r.value;target.updatedRevision=++s.revision}
  s.history.push({id:id(),request:r.id,actor:ctx.actor,status:r.status,at:now(),revision:s.revision,before,after:target[r.field]});
 }
}
function migrate(a,ctx,label){
 const s=bind(a,ctx);check(ctx.owner&&!a.offline&&!a.queue.length&&s.requests.every(r=>['승인','반려'].includes(r.status)),'소유자 권한, 미전송 및 검토 대기 건을 확인하세요.');
 const next=F.clone(s);check(F.canonical(next)===F.canonical(s),'이전 검증 실패');
 a.archives.push({...s,retired:true});next.previous=s.id;next.id=id();next.label=label;next.createdAt=now();
 a.store=next;a.snapshot=snapshot(next);return next.id;
}
function restore(a,ctx,archiveId){
 const current=bind(a,ctx);
 const source=a.archives.find(z=>z.id===archiveId&&z.document===ctx.doc&&z.retired);
 check(source,'이 문서의 이전 저장소를 찾을 수 없습니다.');
 const restored=F.clone(source);
 const fresh=migrate(a,ctx,restored.label);
 Object.assign(restored,{retired:false,id:fresh,previous:current.id,restoredFrom:archiveId,createdAt:now()});
 a.store=restored;a.snapshot=snapshot(restored);
 return fresh;
}
const keyFor=doc=>'fm23-test:'+doc;
async function transaction(ctx,operation){
 const db=await openLocalDatabase();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(LOCAL_STORE,'readwrite'),store=tx.objectStore(LOCAL_STORE),key=keyFor(ctx.doc),req=store.get(key);
  let next,problem;
  req.onsuccess=()=>{
   try{
    const prior=req.result;
    if(prior){bind(prior,ctx);check(ctx.generation==null||ctx.generation===(prior.generation||0),"다른 창에서 작업 공간이 변경됐습니다. 다시 열어 확인하세요.");}else check(!ctx.workspace&&ctx.owner&&ctx.actor===ctx.live(),'작업 공간을 먼저 개설하세요.');
    next=operation(prior);
    check(next&&next.store.document===ctx.doc,'저장소 문서 불일치');
    next.generation=(prior?.generation||0)+1;store.put(next,key);
   }catch(e){problem=e;tx.abort()}
  };
  tx.oncomplete=()=>{db.close();resolve(next)};
  tx.onabort=()=>{db.close();reject(problem||tx.error||Error('저장 실패 · 이전 상태 유지'))};
 });
}
root.FacilityStore={adapters,projection,snapshot,create,bind,submit,send,decide,migrate,restore,keyFor,transaction};
})(globalThis);
