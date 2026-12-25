/* PieniPlan Build 139 A1 exchange dependencies */
/* Plan architectural dimensions, in model millimetres above the local floor datum. */
(() => {
  'use strict';
  const M=globalThis.PieniPlanModules ||= {};
  const capability='plan.architecture.v1';
  const initial=Object.freeze({floorHeight:3300,wallHeight:2700,doorHeight:2100,doorBase:0,windowBase:900,windowHeight:1200,wallBase:0,columnBase:0});
  const isColumn=o=>o?.planGeometry===true && o.planNature==='column';
  const kind=o=>isColumn(o)?'column':o?.type;
  const keysFor={wall:['wallBase','wallHeight'],door:['doorBase','doorHeight'],window:['windowBase','windowHeight'],column:['columnBase','columnHeight']};
  function wallOrigins(wall){
    const initial=wall.axisProvenance?.origin || (wall.recognizedFromCad?'legacy':'user');
    const fallback={axisOrigin:initial,thicknessOrigin:wall.axisProvenance?'face-spacing':wall.recognizedFromCad?'unknown':'user'};
    if(!wall.recognitionExactBaseline)return wall.recognitionDetached?{axisOrigin:'user',thicknessOrigin:'unknown'}:fallback;
    try{
      const witnesses=new Map(JSON.parse(wall.recognitionExactBaseline));
      const matches=key=>witnesses.has(key)&&JSON.stringify(witnesses.get(key))===JSON.stringify(wall[key]??null);
      const moved=['a','b','center','radius','startAngle','sweep','geometry'].some(key=>!matches(key));
      return {axisOrigin:moved?'user':fallback.axisOrigin,thicknessOrigin:matches('thickness')?fallback.thicknessOrigin:'user'};
    }catch{return {axisOrigin:'legacy',thicknessOrigin:'unknown'};}
  }
  function resolve(key,b,f,o){
    for(const [source,owner] of [['object',o],['floor',f],['building',f&&Object.hasOwn(f,'architectureBase')?{architecture:f.architectureBase}:b]]){
      if(owner?.architecture?.[key]!=null)return {value:owner.architecture[key],source};
    }
    if(key==='columnHeight')return resolve('wallHeight',b,f);
    if(key==='elevation')return {value:null,source:'unknown'};
    return {value:initial[key],source:'program'};
  }
  function section(o,b,f){
    const keys=keysFor[kind(o)];
    if(!keys)return null;
    const bottom=resolve(keys[0],b,f,o),height=resolve(keys[1],b,f,o);
    return {bottom,height,top:bottom.value+height.value};
  }
  const options=Object.keys(initial).concat('columnHeight');
  function validateOwner(owner,role){
    const data=owner.architecture;
    if(data===undefined)return;
    if(!data||Array.isArray(data)||typeof data!=='object')throw Error('architecture-invalid-record');
    const keys=role==='building'?options:role==='floor'?[...options,'elevation']:keysFor[kind(owner)]||[];
    for(const [key,v] of Object.entries(data)){
      if(key==='material'&&role==='object'&&owner.type==='wall'&&['solid','glass'].includes(v))continue;
      if(!keys.includes(key)||!Number.isFinite(v)||Math.abs(v)>1e7||(key!=='elevation'&&(key.endsWith('Base')?v<0:v<=0)))throw Error('architecture-invalid-'+key);
    }
  }
  function required(s){return [s.buildings,s.floors,s.objects].some(a=>a?.some(o=>o.architecture!==undefined||o.axisProvenance!==undefined||o.architectureBase!==undefined));}
  function validate(s){
    const buildings=new Map((s.buildings||[]).map(b=>[b.id,b])),floors=new Map((s.floors||[]).map(f=>[f.id,f])),walls=new Map();
    for(const b of buildings.values())validateOwner(b,'building');
    for(const f of floors.values()){
      validateOwner(f,'floor');if(Object.hasOwn(f,'architectureBase'))validateOwner({architecture:f.architectureBase},'building');
    }
    for(const o of s.objects||[]){
      validateOwner(o,'object');
      if(o.axisProvenance!==undefined){
        const p=o.axisProvenance;
        if(o.type!=='wall'||!p||!['paired-faces','source-supported','partial-support'].includes(p.origin)||!Number.isFinite(p.supportLength)||p.supportLength<0||Object.keys(p).some(k=>!['origin','supportLength','referenceIds','gridIds'].includes(k))||[p.referenceIds,p.gridIds].some(a=>!Array.isArray(a)||a.some(id=>typeof id!=='string'||!id||id.length>512)))throw Error('architecture-invalid-axis');
      }
      if(o.type==='wall')walls.set(o.id,o);
    }
    for(const o of s.objects||[]){
      if(!['door','window'].includes(o.type))continue;
      const wall=walls.get(o.wallId),floor=floors.get(o.floorId),building=buildings.get(floor?.buildingId);
      if(![o,wall,floor,building].some(v=>v?.architecture))continue;
      if(!wall||wall.floorId!==o.floorId)throw Error('architecture-missing-host');
      const hole=section(o,building,floor),host=section(wall,building,floor);
      if(hole.bottom.value<host.bottom.value-1e-6||hole.top>host.top+1e-6)throw Error('architecture-opening-outside-host');
    }
    return true;
  }
  // Integrate the union of occupied sections within a simple room polygon. Between
  // adjacent vertex/intersection abscissae every active interval end is affine.
  function occupiedFloorArea(room,footprints){
    if(room.length<3)throw Error('invalid-room');
    const first=room[0],edges=[],cuts=new Set();
    for(const [group,ring] of [room,...footprints].entries()){
      for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length],x=a.x-first.x,y=a.y-first.y,u=b.x-first.x,v=b.y-first.y;
        if(![x,y,u,v].every(Number.isFinite))throw Error('invalid-section');
        cuts.add(x);if(x===u)continue;
        edges.push({group,x,y,lo:Math.min(x,u),hi:Math.max(x,u),slope:(v-y)/(u-x)});
      }
    }
    if(edges.length>2000)throw Error('area-budget');
    edges.sort((a,b)=>a.lo-b.lo);
    const at=(e,x)=>e.y+(x-e.x)*e.slope;
    for(let i=0;i<edges.length;i++)for(let j=i+1;j<edges.length&&edges[j].lo<edges[i].hi;j++){
      const a=edges[i],b=edges[j],lo=b.lo,hi=Math.min(a.hi,b.hi);
      if(a.group===b.group||a.slope===b.slope)continue;
      const cross=lo+(at(b,lo)-at(a,lo))/(a.slope-b.slope);
      if(cross>lo&&cross<hi)cuts.add(cross);
    }
    if(cuts.size>10000)throw Error('area-budget');
    const xs=[...cuts].sort((a,b)=>a-b);let occupied=0,gross=0;
    for(let i=1;i<xs.length;i++){
      const dx=xs[i]-xs[i-1],x=xs[i-1]+dx/2,groups=new Map();
      for(const e of edges)if(x>e.lo&&x<e.hi){if(!groups.has(e.group))groups.set(e.group,[]);groups.get(e.group).push(at(e,x));}
      const events=[];
      for(const [group,ys] of groups){
        ys.sort((a,b)=>a-b);if(ys.length%2)throw Error('ambiguous-section');
        ys.forEach((y,n)=>events.push({y,group,sign:n%2?-1:1}));
      }
      events.sort((a,b)=>a.y-b.y);let inRoom=0,count=0,previous=0;
      for(const ev of events){
        if(inRoom){gross+=(ev.y-previous)*dx;if(count)occupied+=(ev.y-previous)*dx;}
        if(ev.group===0)inRoom+=ev.sign;else count+=ev.sign;previous=ev.y;
      }
    }
    return {gross,occupied,usable:gross-occupied};
  }

  M.planArchitecture=Object.freeze({occupiedFloorArea,capability,initial,options,keysFor,kind,section,resolve,validate,required,wallOrigins});
})();
;
/* Rigid building registration and explicitly authored vertical dimensions.
 * No unit conversion, drawing geometry mutation or inference from list order. */
(()=>{
'use strict';
const M=globalThis.PieniPlanModules ||= {}, capability='plan.spatial.v1';
const own=(o,k)=>Object.hasOwn(o,k), finite=n=>Number.isFinite(n)&&Math.abs(n)<=1e10;
const hasLanding=objects=>(objects||[]).some(o=>own(o,'architecturalRole')||o.stairLink&&own(o.stairLink,'landingSpaceUuid'));
const required=s=>hasLanding(s.objects)||s.floors?.some(f=>own(f,'spatial'))||s.objects?.some(o=>own(o,'stairLink'));
function validate(s,caps){
 const bad=k=>{throw Error('plan-spatial:'+k);};
 if(!required(s))return;
 if(s.drawingModel?.version!==2||!caps.includes(capability))bad('capability');
 const id=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=256;
 const shape=(o,keys)=>{if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!keys.split(' ').includes(k)))bad('field');};
 const num=(o,keys,positive=false)=>{for(const k of keys.split(' '))if(own(o,k)&&(!finite(o[k])||positive&&o[k]<=0))bad(k);};
 const levels=new Map(s.drawingModel.levels.map(l=>[l.id,l.buildingId])), floors=new Map(s.floors.map(f=>[f.id,f]));
 const retired=new Set(Object.keys(s.drawingModel.spaceRegistry||{}));
 for(const f of s.floors)if(own(f,'spatial')){
  const d=f.spatial,t=f.viewAlignment;
  shape(d,'version frameId rank slab finish ceiling openings retiredSpaceUuids');
  if(d.version!==1||own(d,'rank')&&!Number.isSafeInteger(d.rank))bad('rank');
  if(own(d,'frameId')){
   if(!id(d.frameId)||!t||own(t,"referenceFloorId")&&t.referenceFloorId!==null&&!id(t.referenceFloorId)||t.version!==1||![t.x,t.y,t.rotation].every(finite)||own(t,'scale')&&t.scale!==1)bad('frame');
   if(t.referenceFloorId){
    const ref=floors.get(t.referenceFloorId);
    if(ref===f||!ref||ref.buildingId!==f.buildingId||ref.spatial?.frameId!==d.frameId)bad('reference');
    let p=f;const visited=new Set();
    while(p?.viewAlignment?.referenceFloorId){
     if(visited.has(p))bad('reference-cycle');visited.add(p);p=floors.get(p.viewAlignment.referenceFloorId);
    }
   }
  }
  if(own(d,'retiredSpaceUuids')){
   if(!Array.isArray(d.retiredSpaceUuids))bad('retired');
   for(const uuid of d.retiredSpaceUuids){if(!id(uuid)||retired.has(uuid))bad('retired-conflict');retired.add(uuid);}
  }
  num(d,'slab ceiling',true);num(d,'finish');if(d.finish<0)bad('finish');
  if(own(d,'openings')){
   if(!Array.isArray(d.openings))bad('openings');
   const seen=new Set();
   for(const a of d.openings){
    shape(a,'id kind x y width depth rotation toLevelId');
    if(!id(a.id)||seen.has(a.id)||!['stair','lift','void'].includes(a.kind)||![a.x,a.y,a.width,a.depth,a.rotation].every(finite)||a.width<=0||a.depth<=0||own(a,'toLevelId')&&levels.get(a.toLevelId)!==f.buildingId)bad('opening');
    seen.add(a.id);
   }
  }
 }
 for(const o of s.objects)if(own(o,'stairLink')){
  const l=o.stairLink,f=floors.get(o.floorId);
  shape(l,'version physicalId location fromLevelId toLevelId startZ endZ risers going nextId landing travel landingSpaceUuid');
  if(!f||!f.buildingId||o.type!=='stair'||l.version!==1||!id(l.physicalId)||!['inside','outside','unknown'].includes(l.location)||!['up','down'].includes(l.travel))bad('flight');
  for(const key of ['fromLevelId','toLevelId'])if(own(l,key)&&levels.get(l[key])!==f.buildingId)bad(key);
  if(own(l,'nextId')&&(!id(l.nextId)||l.nextId===l.physicalId))bad('next');
  num(l,'startZ endZ');num(l,'risers going landing',true);
  if(own(l,'risers')&&(!Number.isInteger(l.risers)||l.risers>10000))bad('risers');
  if(finite(l.startZ)&&finite(l.endZ)&&(l.endZ-l.startZ)*(l.travel==='up'?1:-1)<=0)bad('height-direction');
 }

 if(hasLanding(s.objects)){
  if(!caps.includes('plan.landing.v1'))bad('landing-capability');
  for(const o of s.objects){
   if(own(o,'architecturalRole')&&(o.type!=='space'||o.architecturalRole!=='landing'||!id(o.spaceUuid)))bad('landing-role');
   const l=o.stairLink;if(!l||!own(l,'landingSpaceUuid'))continue;
   const same=s.objects.filter(x=>x.floorId===o.floorId);
   const room=same.filter(x=>x.type==='space'&&x.spaceUuid===l.landingSpaceUuid);
   const next=same.filter(x=>x.type==='stair'&&x.stairLink?.physicalId===l.nextId);
   if(!id(l.landingSpaceUuid)||!id(l.nextId)||room.length!==1||room[0].architecturalRole!=='landing'||next.length!==1||next[0]===o||l.travel!=='up'||next[0].stairLink.travel!=='up'||same.filter(x=>x.stairLink?.physicalId===l.physicalId).length!==1)bad('landing-reference');
   if(l.toLevelId||next[0].stairLink.fromLevelId||same.filter(x=>x.stairLink?.nextId===l.nextId).length!==1)bad('landing-conflict');
   if(!touch(o,room[0],true)||!touch(next[0],room[0],false))bad('landing-distance');
   if(finite(l.endZ)&&finite(next[0].stairLink.startZ)&&Math.abs(l.endZ-next[0].stairLink.startZ)>1)bad('landing-elevation');
   const chain=new Set();let cur=l;
   while(cur?.nextId){if(chain.has(cur.physicalId))bad('landing-cycle');chain.add(cur.physicalId);cur=same.find(x=>x.stairLink?.physicalId===cur.nextId)?.stairLink;}
  }
 }
}
// Test actual UP edge midpoint against the space in drawing-local millimetres.
function touch(stair,room,upper){
 const p=stair.polygon,q=room.polygon;
 if(p?.length!==4||!q||q.length<3||room.invalid)return false;
 const high=upper===((stair.upDirection??1)===1),a=p[high?3:0],b=p[high?2:1],x=(a.x+b.x)/2,y=(a.y+b.y)/2;
 let inside=false;
 for(let i=0;i<q.length;i++){
  const a=q[i],b=q[(i+1)%q.length],dx=b.x-a.x,dy=b.y-a.y;
  const u=Math.min(1,Math.max(0,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)));
  if(Math.hypot(x-a.x-dx*u,y-a.y-dy*u)<=300)return true;
  if((a.y>y)!==(b.y>y)&&x<a.x+(y-a.y)*dx/dy)inside=!inside;
 }
 return inside;
}
function explicitHeight(b,f){
 const h=M.planArchitecture.resolve('floorHeight',b,f);
 return h.source==='program'?null:h.value;
}
function inspect(b,floors,objects,versions){
 const warnings=[], active=new Map(), seen=new Map(), rank=new Set(), links=new Map();
 const selected=floors.filter(f=>versions.find(v=>v.drawingId===f.id)?.current);
 const frames=new Set(selected.map(f=>f.spatial?.frameId).filter(Boolean));
 if(frames.size>1)warnings.push('서로 다른 좌표계가 있습니다. 동일 좌표계만 겹쳐 보세요.');
 for(const f of selected){
  const d=f.spatial||{}, v=versions.find(v=>v.drawingId===f.id), z=f.architecture?.elevation,h=explicitHeight(b,f);
  const warn=t=>warnings.push(f.name+' · '+t);
  active.set(v.levelId,f);
  if(!d.frameId)warn('기준점 미지정');
  if(d.rank==null)warn('층 순서 미지정');
  else if(rank.has(d.rank))warn('층 순서 중복');else rank.add(d.rank);
  if(z==null)warn('기준고 미지정');
  if(!h)warn('층고 미지정');
  if(h&&d.ceiling>h)warn('천장 높이가 층고를 초과합니다.');
  if(h&&d.slab+(d.finish||0)>=h)warn('바닥 구성 두께를 확인하세요.');
  let over=0,missing=0;
  for(const o of objects.filter(o=>o.floorId===f.id)){
   const kind=M.planArchitecture.kind(o);
   if(h&&M.planArchitecture.keysFor[kind]&&M.planArchitecture.resolve(kind+'Base',b,f,o).value+M.planArchitecture.resolve(kind+'Height',b,f,o).value>h)over++;
   if(o.type!=='stair')continue;
   const l=o.stairLink;
   if(!l){missing++;continue;}
   if(l.startZ==null||l.endZ==null)warn(l.physicalId+' · 높이 미지정');
   if(seen.has(l.physicalId))warn(l.physicalId+' · 같은 구간 중복 표시, 높이·위치 대조 필요');
   seen.set(l.physicalId,l);links.set(o,l);
  }
  if(over)warn('층고를 넘는 요소 '+over+'개 · 기본값 포함');
  if(missing)warn('미연결 계단 '+missing+'개');
 }
 const ordered=selected.filter(f=>f.spatial?.rank!=null).sort((a,b)=>a.spatial.rank-b.spatial.rank);
 ordered.slice(1).forEach((f,i)=>{
  const prev=ordered[i],z=prev.architecture?.elevation,h=explicitHeight(b,prev),next=f.architecture?.elevation;
  if(z!=null&&next!=null&&(next<=z||h&&Math.abs(next-z-h)>1))warnings.push(prev.name+' → '+f.name+' · 기준고 차이와 층 순서·층고 확인');
 });
 for(const l of links.values()){
  const warn=t=>warnings.push(l.physicalId+' · '+t);
  for(const [key,z] of [['fromLevelId',l.startZ],['toLevelId',l.endZ]])if(l[key]){
   const level=active.get(l[key]);
   if(!level)warn('현재 묶음에 연결층 도면 없음');
   else if(z!=null&&level.architecture?.elevation!=null&&Math.abs(level.architecture.elevation-z)>1)warn('연결층과 높이 차이 확인');
  }
  if(l.nextId){
   const n=seen.get(l.nextId);
   if(!n)warn('다음 구간 없음');
   else if(l.endZ!=null&&n.startZ!=null&&Math.abs(l.endZ-n.startZ)>1)warn('중간참 높이 불연속');
   const path=new Set();let item=l;
   while(item){if(path.has(item)){warn('순환 연결');break;}path.add(item);item=seen.get(item.nextId);}
  }
 }
 return warnings;
}
M.planSpatial=Object.freeze({hasLanding,touch,required,validate,capability,explicitHeight,inspect});
})();
;
/* Local, bounded raster line extraction and authoring-only provenance. No network or model mutation. */
(() => {
 'use strict';const M=globalThis.PieniPlanModules=globalThis.PieniPlanModules||{},capability='plan.recognition.reference.v1';
 const fail=code=>{throw Error('reference-recognition:'+code);},point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y),positive=n=>Number.isFinite(n)&&n>0;
 const abort=signal=>{if(signal?.aborted){const error=Error('Reference recognition cancelled');error.name='AbortError';throw error;}};
 const required=objects=>(objects||[]).some(o=>Object.hasOwn(o,'recognitionReference110'));
 function validateProfile(p){
  if(!p||p.version!==1||p.method!=='orthogonal-raster-v1'||typeof p.referenceId!=='string'||!p.referenceId||p.referenceId.length>255||!['image','pdf'].includes(p.inputKind)||!Number.isInteger(p.page)||p.page<1||!/^[a-f0-9]{64}$/.test(p.sourceHash||''))fail('profile');
  if(!positive(p.scale)||!point(p.origin)||!positive(p.sourceSize?.width)||!positive(p.sourceSize?.height)||!positive(p.knownLengthMm)||!Array.isArray(p.localCalibration)||p.localCalibration.length!==2||!p.localCalibration.every(point))fail('calibration');
  if(![p.rasterSize?.width,p.rasterSize?.height].every(n=>Number.isInteger(n)&&n>=1&&n<=4096)||p.rasterSize.width*p.rasterSize.height>4_000_000)fail('raster-size');
  const [a,b]=p.localCalibration,expected=Math.hypot(a.x-b.x,a.y-b.y)*p.scale;
  if(!positive(expected)||Math.abs(expected-p.knownLengthMm)>Math.max(.001,p.knownLengthMm*1e-8))fail('calibration-mismatch');
  if(p.clip&&![p.clip.minx,p.clip.miny,p.clip.maxx,p.clip.maxy].every(Number.isFinite))fail('clip');
  if(p.clip&&(p.clip.minx>=p.clip.maxx||p.clip.miny>=p.clip.maxy))fail('clip');
  return p;
 }
 function validateOwner(o){if(Object.hasOwn(o,'recognitionReference110'))validateProfile(o.recognitionReference110);return o;}
 function threshold(histogram,total){let sum=0;for(let i=0;i<256;i++)sum+=histogram[i]*i;let before=0,weight=0,score=-1,pick=127;for(let i=0;i<255;i++){weight+=histogram[i];if(!weight)continue;const remaining=total-weight;if(!remaining)break;before+=i*histogram[i];const delta=before/weight-(sum-before)/remaining,variance=weight*remaining*delta*delta;if(variance>score){score=variance;pick=i;}}return Math.max(25,Math.min(220,pick));}
 async function extract(image,{signal,minLengthPixels=24,maxSegments=6000,onProgress=()=>{},yieldControl=()=>new Promise(resolve=>setTimeout(resolve,0))}={}){
  abort(signal);const {width,height,data}=image||{};
  if(![width,height].every(n=>Number.isInteger(n)&&n>=1&&n<=4096)||width*height>4_000_000||!ArrayBuffer.isView(data)||data.length!==width*height*4)fail('raster-size');
  if(!Number.isInteger(minLengthPixels)||minLengthPixels<8||minLengthPixels>4096||!Number.isInteger(maxSegments)||maxSegments<1||maxSegments>12000)fail('options');
  const gray=new Uint8Array(width*height),hist=new Uint32Array(256);
  for(let y=0;y<height;y++){
   for(let x=0;x<width;x++){const at=y*width+x,k=at*4,alpha=data[k+3]/255,value=Math.round(((77*data[k]+150*data[k+1]+29*data[k+2])/256)*alpha+255*(1-alpha));gray[at]=value;hist[value]++;}
   if(y%128===0){onProgress(y/height*.2);await yieldControl();abort(signal);}
  }
  const cutoff=threshold(hist,width*height),mask=new Uint8Array(width*height);let ink=0;
  for(let i=0;i<gray.length;i++)if(gray[i]<=cutoff){mask[i]=1;ink++;}
  const foregroundRatio=ink/mask.length;if(foregroundRatio>.35)fail('dense-image');
  const lines=[],emit=band=>{
   const span=band.hi-band.lo+1,thickness=band.last-band.first+1;if(span<minLengthPixels||span/Math.max(1,thickness)<6)return;
   const offsets=thickness>=3?[band.first,band.last+1]:[(band.first+band.last+1)/2];
   for(const n of offsets){const a=band.vertical?{x:n,y:band.lo}:{x:band.lo,y:n},b=band.vertical?{x:n,y:band.hi+1}:{x:band.hi+1,y:n};lines.push({a,b});if(lines.length>maxSegments)fail('segment-limit');}
  };
  for(const vertical of [false,true]){
   const rows=vertical?width:height,columns=vertical?height:width;let active=[];
   for(let row=0;row<rows;row++){
    const spans=[];let lo=-1,last=-1;
    for(let col=0;col<=columns;col++){
     const dark=col<columns&&mask[vertical?col*width+row:row*width+col];
     if(dark){if(lo<0)lo=col;last=col;}
     if(lo>=0&&(!dark&&(col-last>1||col===columns))){if(last-lo+1>=minLengthPixels)spans.push({lo,hi:last});lo=-1;}
    }
    const next=[],used=new Set();for(const span of spans){let best=-1,cost=Infinity;for(let i=0;i<active.length;i++){if(used.has(i))continue;const candidate=active[i],d=Math.abs(candidate.lo-span.lo)+Math.abs(candidate.hi-span.hi);if(Math.abs(candidate.lo-span.lo)<=2&&Math.abs(candidate.hi-span.hi)<=2&&d<cost){best=i;cost=d;}}
     if(best>=0){const band=active[best];used.add(best);next.push({...band,lo:Math.min(band.lo,span.lo),hi:Math.max(band.hi,span.hi),last:row});}else next.push({...span,first:row,last:row,vertical});}
    for(let i=0;i<active.length;i++)if(!used.has(i))emit(active[i]);active=next;
    if(row%64===0){onProgress(.2+(vertical?.2:0)+.2*row/rows);await yieldControl();abort(signal);}
   }
   for(const band of active)emit(band);
  }
  // Direct lattice diagonals add the common 45/135 degree architectural frame
  // without rotating/resampling the source or inventing arbitrary deskew angles.
  const emitDiagonal=band=>{
   const counts=[...band.proofCounts.values()],minimum=Math.max(8,Math.max(...counts)*.25),witnesses=[...band.proofCounts].filter(([,count])=>count>=minimum).map(([offset])=>offset);if(!witnesses.length)return;const proofMin=Math.min(...witnesses),proofMax=Math.max(...witnesses);
   const span=(band.hiU-band.loU)/Math.SQRT2,thickness=(proofMax-proofMin+1)/Math.SQRT2;
   if(span<minLengthPixels||span/Math.max(1,thickness)<6)return;
   const offsets=thickness>=3?[proofMin-.5,proofMax+.5]:[(proofMin+proofMax)/2];
   for(const offset of offsets){
    const point=u=>band.rising?{x:(u-offset)/2,y:(u+offset)/2}:{x:(u+offset)/2,y:(offset-u)/2};const a=point(band.loU),b=point(band.hiU);
    // A diagonal ribbon at a raster boundary may have virtual face endpoints
    // outside the page. Clip to the original pixel extent; never stretch it.
    const dx=b.x-a.x,dy=b.y-a.y;let lo=0,hi=1;
    for(const [p,q]of [[-dx,a.x],[dx,width-a.x],[-dy,a.y],[dy,height-a.y]]){if(Math.abs(p)<1e-12){if(q<0){hi=-1;break;}continue;}const t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);}
    if(hi<=lo)continue;
    lines.push({a:{x:a.x+lo*dx,y:a.y+lo*dy},b:{x:a.x+hi*dx,y:a.y+hi*dy}});if(lines.length>maxSegments)fail('segment-limit');
   }
  };
  for(const rising of [true,false]){
   const first=rising?1-width:0,last=rising?height-1:width+height-2,rows=last-first+1,support=rising?[[0,0],[-1,1],[1,-1],[-1,0],[0,1],[1,0],[0,-1]]:[[0,0],[-1,-1],[1,1],[-1,0],[0,1],[1,0],[0,-1]];let active=[];
   for(let offset=first;offset<=last;offset++){
    const start=Math.max(0,rising?-offset:offset-height+1),end=Math.min(width-1,rising?height-1-offset:offset),spans=[];let lo=-1,proofCounts=new Map();
    // Inspect a narrow normal cross section to tolerate rasterized stair steps.
    // Tangential diagonal neighbors are excluded: a blank longitudinal gap
    // cannot borrow ink from the next step. Face offsets use real ink witnesses,
    // never the expanded support stencil's outer extent.
    for(let x=start;x<=end+1;x++){
     const y=rising?x+offset:offset-x;let dark=false;
     if(x<=end)for(const [dx,dy]of support){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=width||Y>=height||!mask[Y*width+X])continue;dark=true;const actual=rising?Y-X:Y+X;proofCounts.set(actual,(proofCounts.get(actual)||0)+1);}
     if(dark&&lo<0)lo=x;
     if(!dark&&lo>=0){if((x-1-lo)*Math.SQRT2>=minLengthPixels)spans.push({lo,hi:x-1,loU:rising?2*lo+offset+1:2*lo-offset,hiU:rising?2*(x-1)+offset+1:2*(x-1)-offset,proofCounts});lo=-1;proofCounts=new Map();}
    }
    const next=[],used=new Set();for(const span of spans){let best=-1,cost=Infinity;for(let i=0;i<active.length;i++){if(used.has(i))continue;const candidate=active[i],d=Math.abs(candidate.lastLo-span.lo)+Math.abs(candidate.lastHi-span.hi);if(Math.abs(candidate.lastLo-span.lo)<=2&&Math.abs(candidate.lastHi-span.hi)<=2&&d<cost){best=i;cost=d;}}
     if(best>=0){const band=active[best];used.add(best);for(const [key,count]of span.proofCounts)band.proofCounts.set(key,(band.proofCounts.get(key)||0)+count);next.push({...band,loU:Math.max(band.loU,span.loU),hiU:Math.min(band.hiU,span.hiU),lastLo:span.lo,lastHi:span.hi,last:offset});}else next.push({...span,lastLo:span.lo,lastHi:span.hi,first:offset,last:offset,rising});}
    for(let i=0;i<active.length;i++)if(!used.has(i))emitDiagonal(active[i]);active=next;
    if((offset-first)%64===0){onProgress(.6+(rising?0:.2)+.2*(offset-first)/rows);await yieldControl();abort(signal);}
   }
   for(const band of active)emitDiagonal(band);
  }
  abort(signal);const distinct=new Map();for(const line of lines)distinct.set([line.a.x,line.a.y,line.b.x,line.b.y].join(','),line);
  const result=[...distinct.values()].sort((a,b)=>a.a.y-b.a.y||a.a.x-b.a.x||a.b.y-b.b.y||a.b.x-b.b.x);onProgress(1);return{lines:result,width,height,threshold:cutoff,foregroundRatio,method:'orthogonal-raster-v1'};
 }
 function project(result,profile){
  validateProfile(profile);if(result.width!==profile.rasterSize.width||result.height!==profile.rasterSize.height)fail('raster-size');
  const local=p=>({x:p.x/result.width*profile.sourceSize.width,y:(1-p.y/result.height)*profile.sourceSize.height}),world=p=>({x:profile.origin.x+p.x*profile.scale,y:profile.origin.y+p.y*profile.scale});
  const crop=(a,b)=>{if(!profile.clip)return[a,b];const r=profile.clip,dx=b.x-a.x,dy=b.y-a.y;let lo=0,hi=1;for(const [p,q]of [[-dx,a.x-r.minx],[dx,r.maxx-a.x],[-dy,a.y-r.miny],[dy,r.maxy-a.y]]){if(Math.abs(p)<1e-12){if(q<0)return null;continue;}const t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return null;}if(hi-lo<1e-10)return null;return[{x:a.x+lo*dx,y:a.y+lo*dy},{x:a.x+hi*dx,y:a.y+hi*dy}];};
  if(typeof M.planDrawings?.hash!=='function')fail('hash-module');const projected=[];
  for(const line of result.lines){const points=crop(local(line.a),local(line.b));if(!points)continue;const id='scan-'+M.planDrawings.hash({referenceId:profile.referenceId,sourceHash:profile.sourceHash,localLine:points});const a=world(points[0]),b=world(points[1]);if(!point(a)||!point(b))fail('world-range');projected.push({id,type:'cadLine',cadLayer:'0',a,b});}
  return projected;
 }
 M.rasterRecognition=Object.freeze({capability,required,validateProfile,validateOwner,extract,project});
})();
;
/* One semantic stair owns its footprint. Treads and arrow are derived vectors, never walls. */
(() => {
 'use strict';const root=globalThis.PieniPlanModules=globalThis.PieniPlanModules||{};
 const add=(a,b)=>({x:a.x+b.x,y:a.y+b.y}),mul=(a,n)=>({x:a.x*n,y:a.y*n});
 function frame(o){const p=o?.polygon;if(!p||p.length!==4)return null;const w={x:p[1].x-p[0].x,y:p[1].y-p[0].y},l={x:p[3].x-p[0].x,y:p[3].y-p[0].y},width=Math.hypot(w.x,w.y),length=Math.hypot(l.x,l.y);if(width<1e-6||length<1e-6)return null;return{origin:p[0],u:mul(w,1/width),v:mul(l,1/length),width,length,rotation:Math.atan2(w.y,w.x)*180/Math.PI};}
 function footprint(origin,width,length,rotation=0){if(![origin.x,origin.y,width,length,rotation].every(Number.isFinite)||width<=0||length<=0)throw new Error('invalid-stair-size');const a=rotation*Math.PI/180,u={x:Math.cos(a),y:Math.sin(a)},v={x:-u.y,y:u.x};return[origin,add(origin,mul(u,width)),add(add(origin,mul(u,width)),mul(v,length)),add(origin,mul(v,length))].map(p=>({...p}));}
 const capability='plan.stair.direction.v1',labelCapability='plan.stair.label-size.v1',directionDefaults=()=>({version:1,arrowSense:'up',showLabel:true});
 function rectangular(o){const f=frame(o),p=o?.polygon;return Boolean(f&&p.every(q=>Number.isFinite(q.x)&&Number.isFinite(q.y))&&Math.abs(f.u.x*f.v.x+f.u.y*f.v.y)<1e-8&&Math.hypot(p[2].x-(p[1].x+p[3].x-p[0].x),p[2].y-(p[1].y+p[3].y-p[0].y))<=1e-7*Math.max(1,f.width,f.length));}
 function validate(o){
  if(Object.hasOwn(o||{},'label106')){const a=o.label106;if(o.type!=='stair'||!a||Object.keys(a).some(k=>!['version','mode','height'].includes(k))||a.version!==1||!['auto','manual'].includes(a.mode)||!rectangular(o)||a.mode==='manual'&&(!Number.isFinite(a.height)||a.height<=0||a.height>100000)||a.mode==='auto'&&Object.hasOwn(a,'height'))throw Error('invalid-stair-label');}
  if(!Object.hasOwn(o||{},'direction102'))return o;
  const d=o.direction102,f=frame(o),p=o.polygon;
  if(o.type!=='stair'||!d||Object.keys(d).some(k=>!['version','arrowSense','showLabel'].includes(k))||d.version!==1||!['up','down'].includes(d.arrowSense)||typeof d.showLabel!=='boolean'||!f||!p.every(q=>Number.isFinite(q.x)&&Number.isFinite(q.y))||Math.abs(f.u.x*f.v.x+f.u.y*f.v.y)>1e-8||Math.hypot(p[2].x-(p[1].x+p[3].x-p[0].x),p[2].y-(p[1].y+p[3].y-p[0].y))>1e-7*Math.max(1,f.width,f.length)||![1,-1].includes(o.upDirection??1))throw Error('invalid-stair-direction');
  return o;
 }
 function rotate(o,degrees){const f=frame(o);if(!f||!Number.isFinite(degrees))throw Error('unsupported-stair-footprint');const center=add(add(f.origin,mul(f.u,f.width/2)),mul(f.v,f.length/2)),a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a);const next={...o,polygon:o.polygon.map(p=>({x:center.x+(p.x-center.x)*c-(p.y-center.y)*s,y:center.y+(p.x-center.x)*s+(p.y-center.y)*c}))};validate(next);return next;}
 function edit(o,patch){
  const f=frame(o);if(!f)throw new Error('unsupported-stair-footprint');const width=patch.width??f.width,length=patch.length??f.length,count=patch.treadCount??o.treadCount??12;
  if(!Number.isInteger(count)||count<2||count>256||![1,-1].includes(patch.upDirection??o.upDirection??1)||![width,length].every(n=>Number.isFinite(n)&&n>0))throw new Error('invalid-stair-properties');
  let polygon=o.polygon.map(p=>({...p}));
  if(['width','length','rotation'].some(k=>Object.hasOwn(patch,k))){
   if(!rectangular(o))throw Error('unsupported-stair-footprint');
   let u=f.u,v=f.v;if(Object.hasOwn(patch,'rotation')){if(!Number.isFinite(patch.rotation))throw Error('invalid-stair-properties');const a=patch.rotation*Math.PI/180,hand=f.u.x*f.v.y-f.u.y*f.v.x<0?-1:1;u={x:Math.cos(a),y:Math.sin(a)};v={x:-u.y*hand,y:u.x*hand};}
   polygon=[f.origin,add(f.origin,mul(u,width)),add(add(f.origin,mul(u,width)),mul(v,length)),add(f.origin,mul(v,length))].map(p=>({...p}));
  }
  if(Object.hasOwn(patch,'x')||Object.hasOwn(patch,'y')){const x=patch.x??f.origin.x,y=patch.y??f.origin.y;if(![x,y].every(Number.isFinite))throw Error('invalid-stair-properties');polygon=polygon.map(p=>({x:p.x+x-f.origin.x,y:p.y+y-f.origin.y}));}
  const next={...o,polygon,treadCount:count,upDirection:patch.upDirection??o.upDirection??1,...(Object.hasOwn(patch,'direction102')?{direction102:{...patch.direction102}}:{}),...(Object.hasOwn(patch,'label106')?{label106:{...patch.label106}}:{})};validate(next);return next;
 }

 function handles(o){if(!rectangular(o))return[];return o.polygon.flatMap((p,i,all)=>[{id:'stair-corner:'+i,point:{...p}},{id:'stair-edge:'+i,point:{x:(p.x+all[(i+1)%4].x)/2,y:(p.y+all[(i+1)%4].y)/2}}]);}
 function resize(o,handle,point){
  if(!rectangular(o)||!Number.isFinite(point?.x)||!Number.isFinite(point?.y))throw Error('unsupported-stair-footprint');
  const match=/^stair-(corner|edge):([0-3])$/.exec(handle);if(!match)throw Error('invalid-stair-handle');
  const f=frame(o),i=Number(match[2]),edge=match[1]==='edge',x=(point.x-f.origin.x)*f.u.x+(point.y-f.origin.y)*f.u.y,y=(point.x-f.origin.x)*f.v.x+(point.y-f.origin.y)*f.v.y;
  let x0=0,x1=f.width,y0=0,y1=f.length;
  if(edge?i===3:i===0||i===3)x0=Math.min(x,x1-10);
  if(edge?i===1:i===1||i===2)x1=Math.max(x,x0+10);
  if(edge?i===0:i===0||i===1)y0=Math.min(y,y1-10);
  if(edge?i===2:i===2||i===3)y1=Math.max(y,y0+10);
  const pt=(x,y)=>add(add(f.origin,mul(f.u,x)),mul(f.v,y)),next={...o,polygon:[pt(x0,y0),pt(x1,y0),pt(x1,y1),pt(x0,y1)]};validate(next);return next;
 }

 function segments(o){validate(o);const f=frame(o);if(!f)return(o?.polygon||[]).map((a,i,p)=>({a,b:p[(i+1)%p.length]}));const result=o.polygon.map((a,i,p)=>({a,b:p[(i+1)%p.length]})),n=Math.max(2,Math.min(256,Number(o.treadCount)||12));const pt=(x,y)=>add(add(f.origin,mul(f.u,x)),mul(f.v,y));for(let i=1;i<n;i++)result.push({a:pt(0,f.length*i/n),b:pt(f.width,f.length*i/n)});const reverse=(o.upDirection===-1?-1:1)*(o.direction102?.arrowSense==='down'?-1:1)<0,from=pt(f.width/2,f.length*(reverse?.82:.18)),to=pt(f.width/2,f.length*(reverse?.18:.82)),head=Math.min(f.width*.16,f.length*.08),direction=reverse?-1:1;result.push({a:from,b:to},{a:to,b:add(add(to,mul(f.v,-head*direction)),mul(f.u,head*.6))},{a:to,b:add(add(to,mul(f.v,-head*direction)),mul(f.u,-head*.6))});return result;}
 function annotation(o){validate(o);if(!o.direction102?.showLabel)return null;const f=frame(o),direction=(o.upDirection===-1?-1:1)*(o.direction102.arrowSense==='down'?-1:1),count=Math.max(2,Math.min(256,Number(o.treadCount)||12)),step=f.length/count,slot=Math.max(0,Math.min(count-1,Math.floor(count*(direction>0?.82:.18)))),point=add(add(f.origin,mul(f.u,f.width*.78)),mul(f.v,(slot+.5)*step)),automaticHeight=Math.min(180,f.width*.12,f.length*.04,step*.65),height=o.label106?.mode==='manual'?o.label106.height:automaticHeight;return{text:o.direction102.arrowSense==='down'?'DN':'UP',point,height,automaticHeight,warning:height>Math.min(f.width*.22/.65,step*.8)?'label-overlap':null,rotation:f.rotation};}
 root.planStair=Object.freeze({capability,labelCapability,directionDefaults,validate,frame,footprint,edit,rotate,rectangular,handles,resize,segments,annotation});
})();
;
/* Generic 2D mechanisms, not fabrication/shop drawings or a vendor hardware specification. */
(()=>{
  'use strict';
  const root=globalThis.PieniPlanModules=globalThis.PieniPlanModules||{},capability='plan.door.mechanism.v1';
  const types=['slidingSingle','slidingDouble','bypass','pocket','pocketDouble','folding'];
  function defaults(type){return type==='folding'?{version:1,hardware:'paired-guide',panelCount:4,stack:'start',foldSide:1,openAngle:75,trafficAngle:90,panelThickness:35}:{version:1,hardware:type,openRatio:.35,panelThickness:35,overlap:30};}
  function validate(o){const m=o.doorModel93;if(!m)return o;if(o.type!=='door'||!types.includes(o.doorType)||m.version!==1||!Number.isFinite(m.panelThickness)||m.panelThickness<10||m.panelThickness>100)throw Error('door-mechanism');
    if(o.doorType==='folding'){if(!Number.isInteger(m.panelCount)||m.panelCount<2||m.panelCount>8||!['paired-guide','paired-guide-traffic'].includes(m.hardware)||!['start','end','both'].includes(m.stack)||![1,-1].includes(m.foldSide)||!Number.isFinite(m.openAngle)||m.openAngle<0||m.openAngle>85||!Number.isFinite(m.trafficAngle)||m.trafficAngle<0||m.trafficAngle>100)throw Error('folding-configuration');
      if(m.panelCount%2===1?(m.hardware!=='paired-guide-traffic'||m.stack==='both'):(m.hardware!=='paired-guide'))throw Error('folding-hardware-parity');if(m.stack==='both'&&m.panelCount%4!==0)throw Error('folding-both-pairs');
    }else if(m.hardware!==o.doorType||!Number.isFinite(m.openRatio)||m.openRatio<0||m.openRatio>1||!Number.isFinite(m.overlap)||m.overlap<0||m.overlap>200)throw Error('sliding-configuration');return o;
  }
  // Face is the signed local normal. Missing on old drawings, inferred exactly as before.
  const canFace=o=>o?.type==='door'&&['slidingSingle','slidingDouble','bypass'].includes(o.doorType);
  const canTravel=o=>o?.type==='door'&&['slidingSingle','bypass','pocket'].includes(o.doorType);
  const originalFace=o=>o.doorType!=='bypass'&&o.slideDirection===-1?-1:1;
  const face=o=>o.slideFace??originalFace(o);
  function flip(o,axis){
    if(axis==='face'?!canFace(o):axis!=='travel'||!canTravel(o))return false;
    const side=face(o)*(axis==='face'?-1:1);
    if(axis==='travel')o.slideDirection=o.slideDirection===-1?1:-1;
    if(canFace(o)){if(side===originalFace(o))delete o.slideFace;else o.slideFace=side;}
    return true;
  }
  function segments(o,g){if(!o.doorModel93||!g)return[];validate(o);const m=o.doorModel93,w=Math.hypot(g.p2.x-g.p1.x,g.p2.y-g.p1.y);if(w<1e-6)return[];const ux=(g.p2.x-g.p1.x)/w,uy=(g.p2.y-g.p1.y)/w,nx=-uy,ny=ux,out=[],t=m.panelThickness,wallHalf=(g.wall.thickness||150)/2;
    const pt=(x,y)=>{if(o.doorType==='bypass'&&o.slideDirection===-1)x=w-x;if(o.doorType==='bypass')y*=face(o);return{x:g.p1.x+ux*x+nx*y,y:g.p1.y+uy*x+ny*y};},edge=(a,b,role='leaf',dashed=false)=>out.push({a:pt(...a),b:pt(...b),role,dashed,weight:role==='leaf'?1.6:1});
    const panel=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(l<1e-8)return;const ox=-dy/l*t/2,oy=dx/l*t/2,ps=[[a[0]+ox,a[1]+oy],[b[0]+ox,b[1]+oy],[b[0]-ox,b[1]-oy],[a[0]-ox,a[1]-oy]];for(let i=0;i<4;i++)edge(ps[i],ps[(i+1)%4]);};
    const pin=(a,role)=>{const r=Math.max(3,Math.min(8,t*.15)),n=12;for(let i=0;i<n;i++)edge([a[0]+r*Math.cos(i*2*Math.PI/n),a[1]+r*Math.sin(i*2*Math.PI/n)],[a[0]+r*Math.cos((i+1)*2*Math.PI/n),a[1]+r*Math.sin((i+1)*2*Math.PI/n)],role);};
    const arrow=(a,b)=>{edge(a,b,'arrow');const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),h=Math.min(94,l*.21);if(l<1e-8)return;const x=dx/l,y=dy/l;edge([b[0]-h*x-h*.45*y,b[1]-h*y+h*.45*x],b,'arrow');edge([b[0]-h*x+h*.45*y,b[1]-h*y-h*.45*x],b,'arrow');};
    for(const x of[0,w])edge([x,-wallHalf],[x,wallHalf],'jamb');
    if(o.doorType==='folding'){
      edge([0,0],[w,0],'rail');const n=m.panelCount,side=m.foldSide,angle=m.openAngle*Math.PI/180,L=w/n;
      function chain(count,origin,sign,traffic){let a=[origin,0];pin(a,'pivot');for(let i=0;i<count;i++){let b;if(traffic&&i===count-1){const r=m.trafficAngle*Math.PI/180;b=[a[0]+sign*L*Math.cos(r),a[1]+side*L*Math.sin(r)];}else b=[a[0]+sign*L*Math.cos(angle),a[1]+side*(i%2===0?1:-1)*L*Math.sin(angle)];panel(a,b);pin(b,traffic&&i===count-1?'free-edge':i%2===1?'guide':'hinge');a=b;}}
      if(m.stack==='both'){chain(n/2,0,1,false);chain(n/2,w,-1,false);}else chain(n,m.stack==='end'?w:0,m.stack==='end'?-1:1,n%2===1);
    }else if(o.doorType==='bypass'){
      const overlap=Math.min(m.overlap,w*.25),L=(w+overlap)/2,y=wallHalf+t,travel=(w-L)*m.openRatio,sign=1;
      for(const yy of[y,y+t+8])edge([0,yy],[w,yy],'rail');panel([travel,y],[travel+L,y]);panel([w-L,y+t+8],[w,y+t+8]);arrow([L*.16,y+2*t+100],[L*.16+sign*L*.74,y+2*t+100]);
    }else{
      const pocket=o.doorType.startsWith('pocket'),double=o.doorType==='pocketDouble'||o.doorType==='slidingDouble',L=double?w/2:w,sign=o.slideDirection===-1?-1:1,y=pocket?0:face(o)*(wallHalf+t/2+10),travel=L*m.openRatio;
      const leaf=(start,dir)=>{const a=start+dir*travel,b=a+L;panel([a,y],[b,y]);if(pocket){
        const track=sign*(wallHalf+Math.min(120,L*.15));
        arrow([a+L*(dir<0?.78:.22),track],[a+L*(dir<0?.22:.78),track]);
      }else {
        const track=y+face(o)*(t/2+Math.min(145,L*.16));
        arrow([a+L*(dir<0?.86:.14),track],[a+L*(dir<0?-.04:1.04),track]);
      }};
      const railMin=double?-L:sign===-1?-w:0,railMax=double?w+L:sign===1?2*w:w;if(pocket)edge([railMin,y],[railMax,y],'rail',true);
      if(double){leaf(0,-1);leaf(w/2,1);}else leaf(0,sign);
      if(pocket){const cavity=(a,b)=>{for(const yy of[-t/2-8,t/2+8])edge([a,yy],[b,yy],'pocket',true);edge([a,-t/2-8],[a,t/2+8],'pocket',true);edge([b,-t/2-8],[b,t/2+8],'pocket',true);};if(double){cavity(-L,0);cavity(w,w+L);}else cavity(sign===1?w:-w,sign===1?2*w:0);}
    }
    return out;
  }
  root.doorMechanisms=Object.freeze({capability,types,defaults,validate,segments,canFace,canTravel,face,flip});
})();
;
/* Shared plan-symbol geometry; presentation only, with no persisted door fields. */
(() => {
  'use strict';
  const root=globalThis.PieniPlanModules=globalThis.PieniPlanModules||{};
  function segments(obj,g){
    if(!g||!['slidingSingle','slidingDouble'].includes(obj.doorType))return [];
    const dx=g.p2.x-g.p1.x,dy=g.p2.y-g.p1.y,width=Math.hypot(dx,dy);
    if(!Number.isFinite(width)||width<1e-6)return [];
    const ux=dx/width,uy=dy/width,nx=-uy,ny=ux,dir=obj.slideDirection===-1?-1:1;
    const thickness=Math.max(1,Number(g.wall.thickness)||150),half=thickness/2;
    const depth=Math.min(thickness*.28,width*.032),side=obj.slideFace??dir,face=side*half*.7,out=[];
    const point=(along,across)=>({x:g.p1.x+ux*along+nx*across,y:g.p1.y+uy*along+ny*across});
    const line=(a,b,role,weight=1.2)=>out.push({a,b,role,weight});
    const edge=(x1,y1,x2,y2,role,weight)=>line(point(x1,y1),point(x2,y2),role,weight);
    const leaf=(start,end)=>{
      const low=face-depth/2,high=face+depth/2;
      edge(start,low,end,low,'leaf',1.6);edge(end,low,end,high,'leaf',1.6);
      edge(end,high,start,high,'leaf',1.6);edge(start,high,start,low,'leaf',1.6);
    };
    // The host wall owns the short jambs and surrounding walls. No extended rail
    // or extra frame implies a fixed glazing bay beyond the actual opening.
    const double=obj.doorType==='slidingDouble';
    if(double){const gap=Math.min(depth*.35,width*.012);leaf(0,width/2-gap/2);leaf(width/2+gap/2,width);}
    else leaf(0,width);
    const arrowY=face+side*(depth/2+Math.min(145,width*.12));
    const arrow=(start,end)=>{
      const sign=Math.sign(end-start),head=Math.min(width*.08,94,Math.abs(end-start)*.24),wing=head*.5;
      edge(start,arrowY,end,arrowY,'arrow',1.2);
      edge(end-sign*head,arrowY-wing,end,arrowY,'arrow',1.2);
      edge(end-sign*head,arrowY+wing,end,arrowY,'arrow',1.2);
    };
    if(double){arrow(width*.40,width*.03);arrow(width*.60,width*.97);}
    else arrow(width*(dir===1?.15:.85),width*(dir===1?.85:.15));
    return out;
  }
  root.slidingDoor=Object.freeze({segments});
})();
