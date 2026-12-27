/* Plan Campus 1. Drawing coordinates and physical elevations stay independent.
 * Pure functions shared with the FacilityManager handoff, no DOM or storage. */
(()=>{
'use strict';
const M=globalThis.PieniPlanModules ||= {},capability='plan.campus.v1';
const has=(o,k)=>Object.hasOwn(o,k), num=n=>Number.isFinite(n)&&Math.abs(n)<=1e8;
const id=s=>typeof s==='string'&&s.length>0&&s.length<=128&&s.trim()===s&&!/[\u0000-\u001f]/.test(s);
const required=s=>s.buildings?.some(b=>has(b,'site'))||s.objects?.some(o=>has(o,'vertical'))||false;
const caps=s=>required(s)?[capability]:[];
const isLift=o=>o.type==='component'&&['fixture.arch.lift','fixture.arch.elevator'].includes(o.assetId);
const noFloor=o=>['void','shaft'].includes(o?.vertical?.kind);
const validKinds=o=>o.type==='stair'&&o.stairLink?['route']:o.type==='space'?['floor','shaft','void']:isLift(o)?['lift']:
 o.type==='component'&&o.assetId==='fixture.arch.ramp'?['ramp']:
 o.type==='component'&&['fixture.arch.stage','fixture.arch.landing','fixture.arch.deck'].includes(o.assetId)?['platform']: [];
function validate(s,declared){
 const fail=k=>{throw Error('plan-campus:'+k)};
 if(!required(s))return true;
 if(s.drawingModel?.version!==2||!declared?.includes(capability))fail('capability');
 const shape=(o,k)=>{if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(x=>!k.split(' ').includes(x)))fail('field')};
 const floors=new Map((s.floors||[]).map(f=>[f.id,f])),shafts=new Set();
 for(const b of s.buildings||[])if(has(b,'site')){
  const d=b.site;shape(d,'version frameId x y z rotation groundZ');
  if(d.version!==1||!id(d.frameId)||![d.x,d.y,d.rotation].every(num)||['groundZ','z'].some(k=>has(d,k)&&!num(d[k])))fail('site');
 }
 for(const o of s.objects||[])if(has(o,'vertical')){
  const v=o.vertical,f=floors.get(o.floorId);
  if(!f||!v||v.version!==1||!validKinds(o).includes(v.kind))fail('owner');
  const options={route:'fromUuid toUuid',floor:'offset',platform:'offset',shaft:'',void:'belowUuid',ramp:'start end',lift:'shaftId stop pit overhead'};
  shape(v,'version kind '+options[v.kind]);
  if(o.type==='component'&&(!o.componentDefinition||o.componentDefinition.datum!=='center'||![o.scaleX??1,o.scaleY??1].every(n=>num(n)&&n>0)||!num(o.point?.x)||!num(o.point?.y)))fail('component');
  if(v.kind==='lift'){
   const key=JSON.stringify([o.floorId,v.shaftId]);
   if(!id(v.shaftId)||shafts.has(key)||typeof v.stop!=='boolean')fail('lift-id');
   shafts.add(key);
   for(const k of ['pit','overhead'])if(has(v,k)&&(!num(v[k])||v[k]<0))fail(k);
  }
  if(v.kind==='route'&&(!v.fromUuid&&!v.toUuid||['fromUuid','toUuid'].some(k=>has(v,k)&&!id(v[k]))||v.fromUuid===v.toUuid))fail('route');
  if(v.kind==='void'&&has(v,'belowUuid')&&(!id(v.belowUuid)||v.belowUuid===o.spaceUuid))fail('host');
  if(noFloor(o)&&(o.architecturalRole==='landing'||o.managedAreaM2!=null||o.manualAreaM2!=null))fail('floor-conflict');
  if(['floor','platform'].includes(v.kind)&&!num(v.offset))fail('offset');
  if(v.kind==='ramp'&&(!num(v.start)||!num(v.end)||v.start===v.end))fail('ramp');
 }
 return true;
}
function world(p,f,b){
 const t=f.viewAlignment,d=b?.site;
 if(!t||!f.spatial?.frameId||!d)return null;
 return M.floorAlignment.point(M.floorAlignment.point(p,t),d);
}
const at=(f,z)=>num(f?.architecture?.elevation)&&num(z)?f.architecture.elevation+z:null;
const outline=o=>{const b=M.componentLibrary.localBounds(o.componentDefinition);
 return [[b.minx,b.miny],[b.maxx,b.miny],[b.maxx,b.maxy],[b.minx,b.maxy]].map(([x,y])=>M.componentLibrary.worldPoint(o,{x,y}))};
function center(o){
 if(o.point||o.center)return o.point||o.center;
 const pts=o.vertices||o.polygon||[];
 return pts.length?pts.reduce((s,p)=>({x:s.x+p.x/pts.length,y:s.y+p.y/pts.length}),{x:0,y:0}):null;
}
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
function anchors(objects){
 return objects.filter(o=>isLift(o)||o.planNature==='column').map(o=>({o,p:center(o),key:o.vertical?.shaftId})).filter(x=>x.p);
}
// Rigid candidates only. A shaft is stronger evidence than the many symmetries of a column grid.
function register(src,dst,t,ref){
 const A=M.floorAlignment,a=anchors(src),b=anchors(dst);
 const pairs=a.filter(x=>x.key).flatMap(x=>b.filter(y=>x.key===y.key).map(y=>[x.p,y.p]));
 const cols=list=>list.filter(x=>!isLift(x.o)).slice(0,100);
 const u=cols(a),v=cols(b),candidates=[];
 if(pairs.length){
  const [p,q]=pairs[0];
  const add=(r,s)=>{
   if(dist(p,r)<200||Math.abs(dist(p,r)-dist(q,s))>60)return;
   const tr=A.manual([p,r],[q,s],{referenceTransform:t,referenceFloorId:ref});
   if(pairs.some(([i,j])=>dist(A.point(i,tr),A.point(j,t))>60))return;
   const used=new Set();let sum=pairs.reduce((n,[a,b])=>n+dist(A.point(a,tr),A.point(b,t))**2,0);
   for(const {p:i} of u){
    const x=A.point(i,tr);let best=-1,d=60;
    for(let j=0;j<v.length;j++)if(!used.has(j)){const z=dist(x,A.point(v[j].p,t));if(z<d){best=j;d=z}}
    if(best!==-1){used.add(best);sum+=d*d}
   }
   candidates.push({candidate:tr,hits:used.size+pairs.length,rms:Math.sqrt(sum/(used.size+pairs.length)),basis:'승강로 + 구조 기준점'});
  };
  for(const pair of pairs.slice(1))add(...pair);
  if(pairs.length===1)for(const x of u)for(const y of v)if(candidates.length<160)add(x.p,y.p);
  candidates.sort((x,y)=>y.hits-x.hits||x.rms-y.rms);
  const best=candidates[0];if(!best)return {candidate:null,basis:'승강로 한 점 또는 기준 간 거리 불일치'};
  best.ambiguous=candidates.some(x=>x.hits===best.hits&&Math.abs(x.rms-best.rms)<3&&dist(A.point({x:p.x+1000,y:p.y},x.candidate),A.point({x:p.x+1000,y:p.y},best.candidate))>20);
  return best;
 }
 if(u.length<3||v.length<3)return null;
 const map=x=>({a:x.p}),c=A.automatic(u.map(map),v.map(map),{referenceTransform:t,referenceFloorId:ref});
 return c.hits>=3?{...c,basis:'기둥 중심'}:null;
}
// Compare the same physical shaft on current versions, never group by display name or XY alone.
function inspect(s){
 const notes=[],groups=new Map(),floors=new Map(s.floors.map(f=>[f.id,f]));
 const live=new Set(s.drawingModel.versions.filter(v=>v.current).map(v=>v.drawingId));
 const objects=s.objects.filter(o=>live.has(o.floorId));
 for(const o of objects){
  const f=floors.get(o.floorId),v=o.vertical;
  if(v?.kind==='void'&&v.belowUuid&&!objects.some(x=>x.spaceUuid===v.belowUuid&&x.floorId!==o.floorId&&floors.get(x.floorId).buildingId===f.buildingId&&at(f,0)!=null&&at(floors.get(x.floorId),0)!=null&&at(floors.get(x.floorId),0)<at(f,0)))notes.push(f.name+' · 열린 공간의 아래층 연결 확인');
  if(v?.kind==='route'){
   for(const [field,h,level] of [['fromUuid','startZ','fromLevelId'],['toUuid','endZ','toLevelId']]){
    if(!v[field])continue;
    const room=objects.find(r=>r.spaceUuid===v[field]&&floors.get(r.floorId)?.buildingId===f.buildingId);
    const host=room&&floors.get(room.floorId);
    if(!room||room.invalid||noFloor(room))notes.push(o.stairLink.physicalId+' · 연결 공간 누락 또는 바닥 없음');
    else{
     if(o.stairLink[level]&&s.drawingModel.versions.find(v=>v.drawingId===host.id)?.levelId!==o.stairLink[level])notes.push(o.stairLink.physicalId+' · 연결층과 공간 불일치');
     const height=at(host,room.vertical?.offset??0);
     if(height==null||o.stairLink[h]==null||Math.abs(o.stairLink[h]-height)>1)notes.push(o.stairLink.physicalId+' · '+room.name+' 연결 높이 확인');
    }
   }
  }
  if(v?.kind!=='lift')continue;
  const key=JSON.stringify([f.buildingId,v.shaftId]);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push({o,f,z:at(f,0),points:outline(o).map(p=>M.floorAlignment.point(p,f.viewAlignment))});
 }
 for(const list of groups.values()){
  list.sort((a,b)=>a.z-b.z);
  const a=list[0],k=a.o.vertical.shaftId;
  if(list.length<2)notes.push(k+' · 다른 층 미연결 또는 부분 도면');
  for(const x of list){
   if(!x.f.viewAlignment||!x.f.spatial?.frameId||a.f.spatial.frameId!==x.f.spatial.frameId||x.z==null)notes.push(k+' · '+x.f.name+' 기준점 또는 기준고 확인');
   else if(x.points.some(p=>!a.points.some(q=>dist(p,q)<=1)))notes.push(k+' · '+x.f.name+' 승강로 단면 불일치');
  }
  if(new Set(list.map(x=>x.z)).size!==list.length)notes.push(k+' · 중복 높이');
  if(list.some((x,i)=>i&&x.f.spatial?.rank-list[i-1].f.spatial?.rank>1))notes.push(k+' · 중간층 확인');
 }
 return {notes,groups};
}
M.planCampus=Object.freeze({capability,caps,required,validate,world,at,noFloor,validKinds,isLift,outline,center,register,inspect});
})();
