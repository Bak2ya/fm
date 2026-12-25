/* Facilities are identified independently of Plan geometry. Coordinates in this
   module are millimetres in the aligned drawing plane, never SVG pixels. */
(function(root){
'use strict';
const P=root.FacilityPpkg, V=root.FacilityPpkgVersions, F=root.FacilityFaciCore;
const uuid=()=>crypto.randomUUID(), now=()=>new Date().toISOString(), day=()=>root.FacilityFaciDrawings.localDay();
const assert=(v,msg)=>{if(!v)throw Error(msg)};
const catalog={'소화기':'消','옥내소화전':'H','비상구':'↗','조명':'☼','분전반':'E','통신함':'T','카메라':'◉','펌프':'P','냉난방기':'❄','가구':'▤','기타':'◆'};
const initial=()=>({version:1,layouts:{},layers:['소방','전기·조명','통신·보안','기계·설비','냉난방','가구·비품','기타'].map((name,i)=>({name,id:'fm-'+i,color:['#cc3c41','#bd7100','#3770cb','#188573','#328299','#885bd1','#626c79'][i],visible:true,selectable:true,editable:true})),assets:[],events:[],guides:[]});
const dateOK=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const point=p=>p&&[p.x,p.y].every(x=>Number.isFinite(x)&&Math.abs(x)<1e10);
function inside(p,poly){
 let hit=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j];
  if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
 }
 return hit;
}
function inv(m,p){
 const x=p.x-m[4],y=p.y-m[5],det=m[0]*m[3]-m[1]*m[2];
 return {x:(x*m[3]-y*m[2])/det,y:(y*m[0]-x*m[1])/det};
}
function planeKey(d){return d.levelKey||d.id}
function layout(db,d){
 const a=root.FacilitySpatial?.resolve(db,d).active||db.layouts[planeKey(d)]||{},floor=V.dimension(d,'floorHeight'),base=V.dimension(d,'elevation');
 return {x:0,y:0,rotation:0,...a,rank:a.rank??d.source.spatial?.rank,height:a.height??floor.value,z:a.z??base.value,heightSource:a.height!=null?'사용자':floor.source,zSource:a.z!=null?'사용자':base.source};
}
function frame(model,d,db){
 const l=layout(db,d),angle=l.rotation*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
 return P.multiply([c,s,-s,c,l.x,l.y],P.alignment(model,d));
}
function feet(o){
 if(o.type==='cadCircle')return Array.from({length:32},(_,i)=>({x:o.center.x+o.radius*Math.cos(i*Math.PI/16),y:o.center.y+o.radius*Math.sin(i*Math.PI/16)}));
 return o.vertices?.map(v=>v.point||v)||o.polygon||[];
}
const segments=w=>w.geometry==='arc'?Math.max(4,Math.ceil(Math.abs(w.sweep)/5)):1;
function collision(d,pos,model){
 const prior=model.drawings.get(pos.reference);
 if(prior&&prior.id!==d.id&&(prior.source.spatial?.frameId!==d.source.spatial?.frameId||
   !V.same(P.alignment(model,prior),P.alignment(model,d))))return '좌표계 변경 · 위치 재확인';
 const p=inv(P.alignment(model,d),pos),room=pos.zoneId?(d.id===pos.reference&&pos):d.source.objects.find(o=>o.type==='space'&&o.spaceUuid===pos.spaceUuid);
 if(pos.zoneId&&!room)return '관리 구역 재확인';
 if(!room)return '공간 없음';
 if(!inside(p,pos.zoneId?pos.zoneBoundary:room.polygon))return '공간 경계 밖';
 for(const o of d.source.objects){
  if(o.planNature==='column'&&inside(p,feet(o)))return '기둥 겹침';
  if(o.type!=='wall')continue;
  const n=segments(o);
  for(let i=0;i<n;i++){
   const a=P.wallPoint(o,i/n),b=P.wallPoint(o,(i+1)/n),dx=b.x-a.x,dy=b.y-a.y;
   const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
   if(Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)<(o.thickness||150)/2)return '벽체 겹침';
  }
 }
 return '';
}
const active=a=>!['폐기','교체 종료'].includes(a.status);
const belongs=(a,d)=>a.position.buildingId===d.buildingId&&a.position.plane===planeKey(d);
function validate(db,model){
 if(db===undefined)return;
 assert(db?.version===1&&db.layouts&&[db.layers,db.assets,db.guides,db.events].every(Array.isArray),'시설관리 데이터 형식 오류');
 for(const list of [db.layers,db.assets,db.guides,db.events]){
  const ids=new Set();for(const r of list){assert(typeof r.id==='string'&&r.id&&!ids.has(r.id),'시설 데이터 ID 중복');ids.add(r.id)}
 }
 for(const l of db.layers)assert(l.name&&/^#[a-fA-F0-9]{6}$/.test(l.color)&&[l.visible,l.selectable,l.editable].every(x=>typeof x==='boolean'),'레이어 설정 오류');
 for(const [key,a] of Object.entries(db.layouts))assert((model.drawings.has(key)||model.levels.has(key))&&point(a)&&Number.isFinite(a.rotation)&&(a.z==null||Number.isFinite(a.z))&&(a.height==null||a.height>0&&Number.isFinite(a.height)),'층 정렬값 오류');
 root.FacilitySpatial?.validate(db,model);root.PlanReview?.validate(db,model);
 for(const k of ['qr','number']){
  const values=db.assets.map(a=>a[k]).filter(Boolean);assert(new Set(values).size===values.length,'QR 또는 관리번호가 이미 사용 중입니다.');
 }
 for(const a of db.assets){
  const pos=a.position,d=model.drawings.get(pos?.reference);
  assert(a.name&&Object.hasOwn(catalog,a.type)&&db.layers.some(l=>l.id===a.layer)&&point(pos)&&Number.isFinite(pos.angle)&&d&&belongs(a,d)&&(pos.zoneId?!pos.spaceUuid&&db.zones?.some(z=>z.id===pos.zoneId&&z.source===d.id&&P.canonical(z.polygon)===P.canonical(pos.zoneBoundary)):d.source.objects.some(o=>o.type==='space'&&o.spaceUuid===pos.spaceUuid)),'자산 또는 배치 참조 오류');
 }
 if(db.campus!=null){
  assert(Array.isArray(db.campus)&&new Set(db.campus.map(p=>p.id)).size===db.campus.length,'건물 배치 중복');
  for(const p of db.campus)assert(model.buildings.some(b=>b.id===p.id)&&point(p)&&[p.x,p.y].every(v=>v>=0&&v<=100),'건물 배치 오류');
 }
 if(db.files!=null){
  assert(Array.isArray(db.files)&&new Set(db.files.map(t=>t.id)).size===db.files.length,'첨부 목록 오류');
  let total=0;
  for(const t of db.files){
   const kind=typeof t.name==='string'&&t.name.split('.').pop().toLowerCase();
   const prefix=new Map([['png','image/png;base64,iVBORw0KGgo'],['jpg','image/jpeg;base64,/9j/'],['jpeg','image/jpeg;base64,/9j/'],['pdf','application/pdf;base64,JVBERi0']]).get(kind);
   assert(prefix&&!/[\\/\x00-\x1f]/.test(t.name)&&db.assets.some(a=>a.id===t.asset)&&Number.isSafeInteger(t.size)&&t.size>0&&t.size<=3e6&&(total+=t.size)<=12e6&&typeof t.data==='string'&&t.data.startsWith('data:'+prefix)&&t.data.length<4000100&&atob(t.data.split(',')[1]).length===t.size,'첨부 파일의 이름, 형식 또는 크기를 확인하세요.');
  }
 }
 for(const g of db.guides)assert(g.name&&model.drawings.has(g.reference)&&Array.isArray(g.points)&&g.points.length>=2&&g.points.every(point)&&g.assets.every(id=>db.assets.some(a=>a.id===id)),'안내도 연결 오류');
 for(const e of db.events)assert(dateOK(e.effective)&&dateOK(e.occurred)&&Number.isFinite(Date.parse(e.recordedAt))&&['asset','allocation'].includes(e.kind)&&e.patch,'업무 이력 오류');
}
function log(db,kind,target,action,patch,{effective=day(),occurred=day(),note='',externalId=''}={}){
 assert(dateOK(effective)&&dateOK(occurred)&&effective<=day()&&occurred<=day(),'실제 발생일과 적용일을 오늘까지로 입력하세요.');
 const last=db.events.filter(e=>e.target===target&&e.kind===kind).at(-1);
 assert(!last||last.effective<=effective,'이전 적용일보다 빠릅니다. 순서대로 등록하세요.');
 db.events.push({id:uuid(),target,kind,action,patch:P.clone(patch),effective,occurred,recordedAt:now(),note,externalId});
}
function at(db,date){
 assert(dateOK(date),'조회일 오류');
 const asset=new Map(),allocation=new Map();
 for(const e of db.events)if(e.effective<=date){
  const map=e.kind==='asset'?asset:allocation;
  map.set(e.target,{...map.get(e.target),...e.patch,id:e.target});
 }
 return {assets:[...asset.values()],allocation};
}
function allocate(db,room,patch,meta){
 const fields=['roomCode','shortName','capacity','facilityClass','areaPyeong','areaSource','department','teachingDepartment','inUse','usage','assignee','name','no','areaM2'];
 const before=at(db,day()).allocation.get(room.spaceUuid);
 const next=Object.fromEntries(fields.map(k=>[k,Object.hasOwn(patch,k)?patch[k]:room[k]??null]));
 const changes=Object.fromEntries(Object.entries(next).filter(([k,v])=>before?.[k]!==v));
 if(Object.keys(changes).length)log(db,'allocation',room.spaceUuid,next.inUse===false?'사용 종료':'공간 배정',changes,meta);
 return next;
}
function asset(db,model,id,action,input,meta={}){
 const old=db.assets.find(a=>a.id===id),isNew=['설치','교체'].includes(action);
 assert(isNew||['정보 수정','이동','점검','수리','폐기'].includes(action),'업무 유형 오류');
 assert(action==='설치'?!id:old&&active(old)&&db.layers.find(l=>l.id===old.layer)?.editable,'기존 자산 상태 또는 레이어 잠금을 확인하세요.');
 const target=isNew?uuid():id;
 if(action==='교체'){
  old.status='교체 종료';old.successor=target;
  log(db,'asset',id,'교체 종료',{status:old.status,successor:target},meta);
 }
 const data={...(!isNew?old:{}),...input,id:target};
 if(isNew){data.installed=meta.effective||day();if(old)data.predecessor=old.id;}
 if(action==='폐기')data.status='폐기';
 assert(action==='폐기'||['사용','점검 필요','수리 중','보관'].includes(data.status),'상태를 확인하세요.');
 assert(db.layers.find(l=>l.id===data.layer)?.editable,'편집 가능한 레이어를 선택하세요.');
 if(isNew||action==='이동'){
  const d=model.drawings.get(data.position?.reference);
  assert(d?.operational&&belongs(data,d),'운영 도면을 선택하세요.');
  const problem=collision(d,data.position,model);assert(!problem,'배치 불가 · '+problem);
 }else assert(P.canonical(data.position)===P.canonical(old.position),'위치를 바꾸려면 이동을 선택하세요.');
 const delta=Object.fromEntries(Object.entries(data).filter(([k,v])=>isNew||P.canonical(old[k])!==P.canonical(v)));
 log(db,'asset',target,action,delta,meta);
 if(isNew)db.assets.push(data);else Object.assign(old,data);
 validate(db,model);return target;
}
function review(db,model,d,current){
 return (db?.assets||[]).filter(a=>active(a)&&(belongs(a,d)||current&&belongs(a,current))).map(a=>({name:a.name,reason:collision(d,a.position,model)||(!belongs(a,d)?'층 연결 확인':'위치 유지')}));
}
function qrView(a){return {qr:a.qr,type:a.type,status:a.status}}
function importChecks(db,model,rows){
 assert(Array.isArray(rows)&&rows.length>0,'점검 데이터가 없습니다.');
 for(const r of rows){
  assert(typeof r.eventId==='string'&&r.eventId&&typeof r.qr==='string'&&r.qr&&['사용','점검 필요','수리 중'].includes(r.status)&&dateOK(r.date),'점검 항목 형식 오류');
  const a=db.assets.find(a=>a.qr===r.qr&&a.type==='소화기');assert(a,'연결한 소화기 QR을 확인하세요.');
  const prior=db.events.find(e=>e.externalId===r.eventId);
  if(prior){assert(prior.target===a.id&&prior.effective===r.date&&prior.note===r.status,'점검 ID 충돌');continue}
  asset(db,model,a.id,'점검',{status:r.status},{effective:r.date,occurred:r.date,note:r.status,externalId:r.eventId});
 }
}
root.Facilities={initial,validate,catalog,layout,frame,planeKey,feet,segments,collision,inside,inv,log,at,allocate,asset,active,belongs,review,day,qrView,importChecks,assert};
})(globalThis);
