/* Building registration. PPKG matrices are absolute; the FACI adjustment is
   relative to a specific immutable source, never to another manual offset. */
(function(root){
'use strict';
const P=root.FacilityPpkg,V=root.FacilityPpkgVersions;
const key=d=>d.levelKey||d.id, frame=d=>d.source.spatial?.frameId||null;
const near=(a,b)=>a===b||Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-6;
const numeric=['x','y','rotation','elevation','floorHeight','slab','finish','ceiling','rank'];
const stairKeys=['startZ','endZ','risers','going','landing','fromLevelId','toLevelId','nextId'];
const titles={startZ:'출발 높이',endZ:'도착 높이',risers:'실제 단수',going:'디딤판 깊이',landing:'도착참 깊이',fromLevelId:'출발층',toLevelId:'도착층',nextId:'다음 구간 ID',x:'X',y:'Y',rotation:'회전',elevation:'기준고',floorHeight:'층고',slab:'슬래브',finish:'마감',ceiling:'천장',rank:'층 순서'};
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
function original(d){
 const a=d.source.viewAlignment,s=d.source.spatial||{},h=V.dimension(d,'floorHeight');
 return {x:a?.x??0,y:a?.y??0,rotation:a?.rotation??0,elevation:d.source.architecture?.elevation??null,
  floorHeight:h.source==='표시 기본값'?null:h.value,slab:s.slab??null,finish:s.finish??null,ceiling:s.ceiling??null,rank:s.rank??null};
}
function values(d,a){
 const b=original(d),angle=a.rotation*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
 const result={...b,x:a.x+c*b.x-s*b.y,y:a.y+s*b.x+c*b.y,rotation:b.rotation+a.rotation,
  elevation:a.z??b.elevation,floorHeight:a.height??b.floorHeight};
 for(const k of ['slab','finish','ceiling','rank'])result[k]=a[k]??b[k];
 return result;
}
function adjustment(d,v,label){
 const b=original(d),rotation=v.rotation-b.rotation,r=rotation*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
 return {x:v.x-c*b.x+s*b.y,y:v.y-s*b.x-c*b.y,rotation,z:v.elevation,height:v.floorHeight,
  slab:v.slab,finish:v.finish,ceiling:v.ceiling,rank:v.rank,label};
}
function validateValues(v){
 for(const k of numeric){
  if(v[k]==null&&!['x','y','rotation'].includes(k))continue;
  check(Number.isFinite(v[k])&&Math.abs(v[k])<=(['elevation','floorHeight'].includes(k)?1e7:1e10),titles[k]+' 값을 확인하세요.');
  if(['floorHeight','slab','ceiling'].includes(k))check(v[k]>0,titles[k]+'은 0보다 커야 합니다.');
 }
 check(v.finish==null||v.finish>=0,'마감은 0 이상이어야 합니다.');
 check(v.rank==null||Number.isSafeInteger(v.rank),'층 순서는 정수로 입력하세요.');
}
function delta(d,a){
 const before=original(d),after=values(d,a);validateValues(after);
 return numeric.filter(k=>!near(before[k],after[k])).map(k=>({field:k,before:before[k],after:after[k]}));
}
function stamp(d,a){
 const changes=delta(d,a);
 return {...a,source:d.id,baseFrame:frame(d),before:original(d),target:values(d,a),changed:changes.map(x=>x.field)};
}
function resolve(db,d){
 const a=db.layouts[key(d)];
 if(!a)return {status:'원본',active:{}};
 if(a.source===d.id||(!a.source&&!d.source.spatial))return {status:'FACI 보정',active:a};
 const current=original(d),same=a.baseFrame===frame(d)&&a.source&&JSON.parse(a.source)[1]===d.sourceId;
 if(same&&a.changed?.length&&a.changed.every(k=>near(current[k],a.target[k])))return {status:'원본 반영 확인',active:{label:a.label}};
 if(same&&a.before&&numeric.every(k=>near(current[k],a.before[k])))return {status:'FACI 보정',active:a};
 return {status:'보정 충돌 · 원본 표시',active:{label:a.label},conflict:true};
}
function group(db,d){
 const l=resolve(db,d);
 if(l.conflict)return null;
 if(frame(d))return 'pp:'+frame(d);
 if(l.active.source||db.layouts[key(d)])return 'manual';
 return null;
}
function peers(db,d,list,managed){
 const id=group(db,d),out=new Map();
 if(!id||(managed&&!d.operational)||(!managed&&d.version&&(!d.version.current||d.version.planned)))return [];
 for(const o of list){
  if(o.buildingId!==d.buildingId||key(o)===key(d)||id!==group(db,o))continue;
  if(!o.operational&&(managed||!o.version?.current||o.version.planned))continue;
  const prior=out.get(key(o));
  if(!prior||o.record?.revision>prior.record?.revision)out.set(key(o),o);
 }
 return [...out.values()];
}
function stairChanges(link,input){
 if(!link||!input)return [];
 const next={...link},changes=[];
 for(const k of stairKeys){
  const value=input[k];if(value==null||value==='')continue;
  if(['fromLevelId','toLevelId','nextId'].includes(k)){
   check(typeof value==='string'&&value.length<=256&&value!==link.physicalId,'연결 ID를 확인하세요.');
  }else{
   check(Number.isFinite(value)&&Math.abs(value)<=1e10,titles[k]+' 값을 확인하세요.');
   if(['risers','going','landing'].includes(k))check(value>0,titles[k]+' 값은 양수여야 합니다.');
   if(k==='risers')check(Number.isInteger(value)&&value<=10000,'단수는 1~10000 사이 정수입니다.');
  }
  if(!near(link[k],value))changes.push({field:k,before:link[k]??null,after:value});
  next[k]=value;
 }
 if(next.startZ!=null&&next.endZ!=null)check((next.endZ-next.startZ)*(next.travel==='up'?1:-1)>0,'높이와 계단 진행 방향을 확인하세요.');
 return changes;
}
function patch(d,a,reason,issue,input){
 reason=reason.trim();check(reason&&reason.length<=500,'공개 가능한 사유를 500자 이내로 입력하세요.');
 const link=issue?.kind==='stair'?d.source.objects.find(o=>o.id===issue.id)?.stairLink:null;
 if(link)issue={...issue,physicalId:link.physicalId};
 const changes=issue?stairChanges(link,input):delta(d,a);
 check(changes.length||issue,'먼저 변경할 값을 입력하세요.');
 const target={packageId:d.packageId,buildingId:JSON.parse(d.buildingId)[1],drawingId:d.sourceId,
  levelId:d.level?.id??null,frameId:frame(d),packageRevision:d.packageRevision??null,
  revision:d.record?.revision??null,fingerprint:d.record?.fingerprint??null};
 return {format:'PieniPlanCorrectionRequest',schemaVersion:1,requestId:crypto.randomUUID(),createdAt:new Date().toISOString(),
  unit:'mm',angleUnit:'deg',coordinates:'building-absolute',target,changes,issue:issue||null,reason};
}
function status(request,d){
 const {packet:p}=request,t=p.target;
 if(request.withdrawnAt)return '요청 철회';
 if(t.drawingId!==d.sourceId||t.frameId!==frame(d)||t.levelId!==(d.level?.id??null))return '변경 충돌';
 if(t.fingerprint===(d.record?.fingerprint??null))return '내보내기 요청됨';
 if(!p.changes.length||!(d.record?.revision>t.revision))return '변경 충돌';
 const b=p.issue?d.source.objects.find(o=>o.id===p.issue.id)?.stairLink:original(d);
 if(!b||p.issue&&b.physicalId!==p.issue.physicalId)return '변경 충돌';
 if(p.changes.every(c=>near(c.after,b[c.field])))return '원본 반영 확인';
 return p.changes.every(c=>near(c.before,b[c.field]))?'미반영 · 재검토':'변경 충돌';
}
function validate(db,model){
 for(const a of Object.values(db.layouts)){
  if(!a.source)continue;
  const d=model.drawings.get(a.source);check(d&&db.layouts[key(d)]===a,'보정 도면 참조 오류');
  const expected=stamp(d,a);
  for(const k of ['before','target','changed','baseFrame'])check(P.canonical(a[k])===P.canonical(expected[k]),'보정 기준값 오류');
 }
 if(db.requests==null)return;
 check(Array.isArray(db.requests),'보정 요청 목록 오류');
 const seen=new Set();
 for(const item of db.requests){
  const d=model.drawings.get(item.source),p=item.packet;
  check(d&&key(d)===item.plane&&p?.format==='PieniPlanCorrectionRequest'&&p.schemaVersion===1&&typeof p.createdAt==='string'&&typeof p.requestId==='string'&&!seen.has(p.requestId)&&typeof p.reason==='string'&&p.target?.drawingId===d.sourceId&&Array.isArray(p.changes)&&p.changes.every(c=>(numeric.includes(c.field)&&Number.isFinite(c.after)||p.issue?.kind==='stair'&&stairKeys.includes(c.field)&&(typeof c.after==='string'||Number.isFinite(c.after)))),'보정 요청 이력 오류');
  seen.add(p.requestId);
 }
}
// Same physical flight may appear on two levels. Compare in building coordinates.
function flights(ds,model,db){
 const projections=new Map(ds.map(d=>[d,root.PlanReview?.projection(db,d)]));
 const map=new Map(),conflicts=new Set(),warnings=new Set(),skip=new Set();
 for(const d of ds)for(const o of d.source.objects){
  if(o.type!=='stair'||d.hiddenObjectIds.has(o.id))continue;
  const l=o.stairLink;
  if(projections.get(d)?.flights.has(o)){warnings.add('FACI 미리보기 · 높이 추정');continue}
  if(!l){warnings.add('미연결 계단 · 윤곽만 표시');continue}
  if(l.risers>512)warnings.add('512단 초과 · 윤곽만 표시');
  const vertices=o.polygon.map(p=>P.transform(root.Facilities.frame(model,d,db),p));
  const prev=map.get(l.physicalId);
  if(!prev)map.set(l.physicalId,{d,o,vertices});
  else{
   skip.add(o);
   if(!frame(d)||frame(prev.d)!==frame(d)||prev.o.upDirection!==o.upDirection||
    P.canonical(prev.o.stairLink)!==P.canonical(l)||prev.vertices.length!==vertices.length||
    vertices.some((p,i)=>Math.hypot(p.x-prev.vertices[i].x,p.y-prev.vertices[i].y)>1)){
    conflicts.add(l.physicalId);skip.add(prev.o);
   }
  }
  if(l.startZ==null||l.endZ==null||!l.risers||root.Facilities.layout(db,d).z==null)warnings.add('계단 높이·단수·기준고 확인');
 }
 for(const {o} of map.values()){
  const l=o.stairLink,n=map.get(l.nextId)?.o.stairLink;
  const path=new Set();
  for(let step=l;step;step=map.get(step.nextId)?.o.stairLink){
   if(path.has(step.physicalId)){warnings.add('계단 순환 연결');break}
   path.add(step.physicalId);
  }
  if(l.nextId&&!n)warnings.add('다음 계단 미수신');
  if(n&&l.endZ!=null&&n.startZ!=null&&Math.abs(l.endZ-n.startZ)>1)warnings.add('참 높이 불일치');
  for(const id of [l.fromLevelId,l.toLevelId])if(id&&!ds.some(d=>d.level?.id===id))warnings.add('연결층 미표시');
 }
 if(conflicts.size)warnings.add('중복 계단 충돌 '+conflicts.size+'건 · 표시 보류');
 return {skip,conflicts,warnings,projections};
}
root.FacilitySpatial={key,frame,original,values,adjustment,delta,stamp,resolve,group,peers,patch,status,validate,flights,titles,numeric,stairKeys};
})(globalThis);
