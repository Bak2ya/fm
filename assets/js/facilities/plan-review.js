/* Review annotations belong to one immutable drawing snapshot. Never backfill
   PPKG geometry or infer a physical storey from an entrance. */
(function(root){
'use strict';
const X=Facilities,P=FacilityPpkg,V=FacilityPpkgVersions,S=FacilitySpatial,ok=X.assert;
const uid=()=>crypto.randomUUID(),now=()=>new Date().toISOString();
const attrs={purpose:['미지정','호실','복도','계단','계단참','현관','외부계단','외부 구역','기타'],use:['미지정','공용','전용'],site:['미지정','실내','외부'],ledger:['미지정','등재','미등재']};
const labels={purpose:'용도',use:'이용 구분',site:'위치',ledger:'호실대장'};
const stairs=d=>d.source.objects.filter(o=>o.type==='stair'&&!d.hiddenObjectIds.has(o.id));
const rooms=d=>d.source.objects.filter(o=>o.type==='space'&&o.spaceUuid&&!o.invalid&&!d.hiddenObjectIds.has(o.id));
const zones=(db,d)=>(db.zones||[]).filter(z=>z.source===d.id);
const areas=(db,d)=>[...rooms(d).map(o=>({id:o.spaceUuid,name:o.name||'도면 공간',polygon:o.polygon,object:o})),...zones(db,d)];
const profile=(db,id)=>db.areaTypes?.find(x=>x.id===id);
const plans=(db,d)=>(db.previews||[]).filter(t=>t.source===d.id);
const count=o=>o.stairLink?.risers??o.treadCount;

const point=p=>[p?.x,p?.y].every(n=>Number.isFinite(n)&&Math.abs(n)<1e10);
function box(a,b){
 ok(point(a)&&point(b)&&Math.min(Math.abs(a.x-b.x),Math.abs(a.y-b.y))>=50,'서로 다른 두 모서리를 지정하세요.');
 return [a,{x:b.x,y:a.y},b,{x:a.x,y:b.y}];
}
function nearEdge(p,poly){
 if(X.inside(p,poly))return true;
 return poly.some((a,i)=>{
  const b=poly[(i+1)%poly.length],x=b.x-a.x,y=b.y-a.y;
  const t=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1)));
  return Math.hypot(p.x-a.x-x*t,p.y-a.y-y*t)<=300;
 });
}
function edge(o,high){
 const f=V.stair(o);
 ok(f&&[1,-1].includes(o.upDirection),'UP 방향 또는 계단 형상을 PieniPlan에서 확인하세요.');
 return f.point(f.width/2,(o.upDirection===1)===high?f.length:0);
}
function preview(db,d,t){
 const list=stairs(d),a=list.find(x=>x.id===t.first),b=list.find(x=>x.id===t.second);
 ok(t.source===d.id&&a&&['entrance','landing'].includes(t.kind),'계단과 도면을 다시 확인하세요.');
 const top=edge(a,true),n=count(a),height=X.layout(db,d).height;
 const check=o=>{
  ok(!o.stairLink?.landingSpaceUuid&&!list.some(v=>v.stairLink?.landingSpaceUuid&&v.stairLink.nextId===o.stairLink?.physicalId),'원본에 계단참 연결이 있습니다. 수정 요청을 이용하세요.');
  ok(!(o.stairLink?.startZ!=null&&o.stairLink.endZ!=null&&o.stairLink.risers),'원본에 높이 연결이 있습니다. 수정 요청을 이용하세요.');
  ok(count(o)==null||Number.isInteger(count(o))&&count(o)>0&&count(o)<=512,'단수는 1~512 범위에서만 미리 볼 수 있습니다.');
 };
 check(a);
 if(t.kind==='entrance'){
  ok(a.stairLink?.location!=='inside','실내로 지정된 원본을 먼저 확인하세요.');
  ok(n&& !t.second&&!t.area,'외부계단은 원본 단수가 필요합니다.');
  const f=V.stair(a),end=a.upDirection===1?0:f.length,outer=end-1000*a.upDirection;
  const ground=[f.point(-200,end),f.point(f.width+200,end),f.point(f.width+200,outer),f.point(-200,outer)];
  return [{o:a,low:-n*160,high:0,n,ground}];
 }
 ok(b&&a!==b,'서로 다른 두 계단 구간을 선택하세요.');check(b);
 ok(!a.stairLink?.nextId||a.stairLink.nextId===b.stairLink?.physicalId,'원본의 다음 구간과 달라요. 수정 요청을 이용하세요.');
 const area=areas(db,d).find(z=>z.id===t.area);
 ok(area&&profile(db,t.area)?.purpose==='계단참','먼저 연결할 공간의 용도를 계단참으로 지정하세요.');
 ok(nearEdge(top,area.polygon)&&nearEdge(edge(b,false),area.polygon),'첫 구간의 UP 끝과 다음 구간의 시작이 계단참에 닿는지 확인하세요. 순서를 바꿔 보세요.');
 const m=count(b),middle=height*(n&&m?n/(n+m):.5);
 return [{o:a,low:0,high:middle,n:n||V.stair(a).count,area},{o:b,low:middle,high:height,n:m||V.stair(b).count}];
}
function projection(db,d){
 const flights=new Map(),heights=new Map(),landings=new Map();
 for(const t of plans(db,d))for(const item of preview(db,d,t)){
  ok(!flights.has(item.o),'이미 연결한 계단입니다. 기존 미리보기를 해제하세요.');
  flights.set(item.o,item);
  if(item.area){
   ok(!heights.has(item.area.id),'다른 구간이 사용하는 계단참입니다.');
   heights.set(item.area.id,item.high);landings.set(item.area.id,item.area);
  }
 }
 // Project the source only in its own drawing. Estimated dimensions never enter the document.
 const list=stairs(d),{height,z}=X.layout(db,d),byFlight=new Map(list.map(o=>[o.stairLink?.physicalId,o]));
 const localZ=v=>v!=null&&z!=null?v-z:null;
 const add=(o,low,high,area,ground)=>{
  const n=count(o)||V.stair(o)?.count;
  if(!flights.has(o)&&n>0&&n<=512&&high>low)flights.set(o,{o,low,high,n,area,ground,authored:true});
 };
 for(const a of list){
  const l=a.stairLink;
  if(!l||flights.has(a))continue;
  if(l.landingSpaceUuid){
   const b=byFlight.get(l.nextId),area=areas(db,d).find(v=>v.object?.architecturalRole==='landing'&&v.id===l.landingSpaceUuid);
   if(!b||!area||flights.has(b))continue;
   const m=b.stairLink,start=localZ(l.startZ)??0,end=localZ(m.endZ)??height;
   const mid=localZ(l.endZ??m.startZ)??(start+end)/2;
   if(!(start<mid&&mid<end))continue;
   add(a,start,mid,area);add(b,mid,end);
   heights.set(area.id,mid);landings.set(area.id,area);
  }else if(l.location==='outside'&&l.travel==='up'&&l.toLevelId&&!l.fromLevelId&&count(a)&&[1,-1].includes(a.upDirection)&&
   !list.some(x=>x.stairLink?.nextId===l.physicalId)&&!(l.startZ!=null&&l.endZ!=null&&l.risers)){
   const f=V.stair(a);if(!f)continue;
   const e=a.upDirection===1?0:f.length,g=e-a.upDirection*1000;
   add(a,localZ(l.startZ)??-count(a)*160,localZ(l.endZ)??0,null,[f.point(-200,e),f.point(f.width+200,e),f.point(f.width+200,g),f.point(-200,g)]);
  }
 }
 // Height is relative to the local tread or landing, never a new storey.
 const supports=new Map();
 for(const z of zones(db,d)){
  if(!z.stairId)continue;
  const o=stairs(d).find(s=>s.id===z.stairId),link=o?.stairLink,datum=X.layout(db,d).z;
  const t=flights.get(o);
  if(t)supports.set(z.id,t);
  else if(link&&datum!=null&&link.startZ!=null&&link.endZ!=null&&link.risers>0&&link.risers<=512)
   supports.set(z.id,{o,n:link.risers,low:Math.min(link.startZ,link.endZ)-datum,high:Math.max(link.startZ,link.endZ)-datum});
 }
 function surface(pos,p){
  const t=supports.get(pos.zoneId);
  if(!t)return heights.get(pos.zoneId||pos.spaceUuid)||0;
  const f=V.stair(t.o),v=t.o.polygon[0];
  const relative=((p.x-v.x)*f.v.x+(p.y-v.y)*f.v.y)/f.length;
  const i=Math.min(t.n-1,Math.max(0,Math.floor(relative*t.n)));
  return t.low+(t.high-t.low)*(t.o.upDirection===-1?t.n-i:i+1)/t.n;
 }
 return {flights,heights,landings,surface};
}
function setProfile(db,id,values){
 const rows=db.areaTypes??=[];
 const i=rows.findIndex(v=>v.id===id);
 rows.splice(i<0?rows.length:i,i<0?0:1,{...values,id});
}
function zone(db,d,name,poly,stairId){
 ok(name?.trim()&&name.length<=60,'구역 이름을 60자 이내로 입력하세요.');
 const z={id:'zone-'+uid(),source:d.id,name:name.trim(),polygon:poly,stairId:stairId||null};
 (db.zones??=[]).push(z);return z;
}
function validate(db,model){
 const ids=new Set(model.spaces.keys()),sources=new Set();
 for(const list of [db.zones,db.areaTypes,db.previews,db.planReviews]){
  if(list===undefined)continue;
  ok(Array.isArray(list)&&list.every(x=>typeof x?.id==='string'&&x.id)&&new Set(list.map(x=>x.id)).size===list.length,'검토 기록 ID 중복 또는 형식 오류');
 }
 for(const z of db.zones||[]){
  const d=model.drawings.get(z.source),poly=z.polygon;
  ok(d&&!ids.has(z.id)&&z.id.startsWith('zone-')&&typeof z.name==='string'&&z.name.trim()&&Array.isArray(poly)&&poly.length===4&&poly.every(point),'관리 구역 참조 오류');
  const expected=z.stairId?stairs(d).find(o=>o.id===z.stairId)?.polygon:box(poly[0],poly[2]);
  ok(expected&&P.canonical(expected)===P.canonical(poly),'관리 구역 경계 오류');ids.add(z.id);
 }
 for(const v of db.areaTypes||[])ok(ids.has(v.id)&&Object.entries(attrs).every(([k,values])=>values.includes(v[k])),'공간 분류 오류');
 for(const t of db.previews||[]){ok(model.drawings.has(t.source),'미리보기 출처 오류');sources.add(t.source)}
 for(const id of sources)projection(db,model.drawings.get(id));
 for(const r of db.planReviews||[]){
  const d=model.drawings.get(r.source);
  ok(d&&['sent','closed','withdrawn'].includes(r.status)&&typeof r.reason==='string'&&r.reason.trim()&&r.reason.length<=500&&typeof r.at==='string'&&Number.isFinite(Date.parse(r.at)),'도면 요청 오류');
  ok(P.canonical(target(db,d,r.target))===P.canonical(r.target),'요청 대상 불일치');
  ok(Array.isArray(r.cleanup||[])&&(!r.cleanup||r.cleanup.every(c=>c&&Number.isInteger(c.removed)&&c.removed>=0&&Number.isInteger(c.preserved)&&c.preserved>=0)),'사진 정리 기록 오류');
  if(r.proposal)ok(P.canonical(r.proposal)===P.canonical(proposal(db,d,r.proposal)),'전달 정보 오류');
  if(r.status==='closed')ok(r.doneAt&&reply(r,model.drawings.get(r.result),d,true),'반영 도면 참조 오류');
 }
}
function target(db,d,t){
 if(t?.kind==="drawing"&&t.id===d.sourceId)return {kind:"drawing",id:d.sourceId};
 const z=zones(db,d).find(x=>x.id===t?.id),o=d.source.objects.find(x=>x.id===t?.id&&x.type===t.kind);
 if(t?.kind==='zone'&&z)return {kind:'zone',id:z.id,polygon:z.polygon.map(({x,y})=>({x,y}))};
 ok(o,'원본 객체를 확인하세요.');
 return {kind:o.type,id:o.id,...(o.spaceUuid?{spaceUuid:o.spaceUuid}:{})};
}
function proposal(db,d,t){
 const info=id=>{
  const o=stairs(d).find(o=>o.id===id);ok(o,'계단 구간 누락');
  return {id:o.id,upDirection:o.upDirection,treads:o.treadCount??null,risers:o.stairLink?.risers??null};
 };
 ok(['entrance','landing'].includes(t.kind),'연결 종류 오류');
 const a=areas(db,d).find(a=>a.id===t.area);
 if(t.kind==='landing')ok(a,'계단참 누락');
 return {kind:t.kind,first:t.first,second:t.second||null,area:t.area||null,
  flights:[info(t.first),...(t.second?[info(t.second)]:[])],
  landing:a?target(db,d,a.object?{kind:"space",id:a.object.id}:{kind:'zone',id:a.id}):null};
}
function request(db,d,t,reason){
 const match=plans(db,d).find(x=>t.kind==='stair'?[x.first,x.second].includes(t.id):x.area&&(t.kind==='zone'?x.area===t.id:t.kind==='space'&&x.area===t.spaceUuid));
 return {id:uid(),at:now(),status:'sent',source:d.id,target:target(db,d,t),reason:reason.trim(),proposal:match?proposal(db,d,match):null};
}
function packet(db,d,r,files=[]){
 const p=S.patch(d,null,r.reason,target(db,d,r.target));
 return {...p,schemaVersion:2,requestId:r.id,createdAt:r.at,coordinates:'drawing-local',
  proposal:r.proposal?proposal(db,d,r.proposal):null,attachments:files.map(({kind,data})=>({kind,data}))};
}
function reply(r,d,base,history=false){
 if(!d||!base||!d.version||(!history&&!d.operational)||base.id===d.id||d.packageId!==base.packageId||d.buildingId!==base.buildingId||base.levelKey&&base.levelKey!==d.levelKey)return false;
 if(base.sourceId===d.sourceId)return !base.version||d.record.revision>base.record.revision;
 return d.version.sourceDrawingId===base.sourceId;
}
root.PlanReview={attrs,labels,stairs,rooms,zones,areas,profile,plans,count,edge,preview,projection,zone,setProfile,validate,target,request,packet,reply,box};
})(globalThis);
