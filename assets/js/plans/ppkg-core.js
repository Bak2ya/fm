/* FacilityManager PPKG reader. View-only integration; this is not a FACI schema. */
(function (root) {
'use strict';
const FORMAT = 'PieniPlanPlanPackage';
const CAPABILITIES = new Set(['plan.drawings.v1', 'plan.components.v2', 'plan.door.mechanism.v1']);
const TYPES = new Set(['wall','door','window','space','stair','component','line','dimension','cadText','cadCircle','cadPolyline']);
const clone = v => JSON.parse(JSON.stringify(v));
const str = v => typeof v === 'string' && v.trim().length > 0;
const finite = v => typeof v === 'number' && Number.isFinite(v);
const point = p => p && finite(p.x) && finite(p.y);
const key = (...parts) => JSON.stringify(parts);
function fail(message) { throw new Error(message); }
function canonical(v) {
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k)+':'+canonical(v[k])).join(',') + '}';
  return JSON.stringify(v);
}
function assertPoint(p, label) { if (!point(p)) fail(label + ': 유효한 x/y 좌표가 필요합니다.'); }
function assertPolygon(p, label) {
  if (!Array.isArray(p) || p.length < 3) fail(label + ': 경계점이 3개 이상 필요합니다.');
  p.forEach(v => assertPoint(v,label));
}
function polygonAreaM2(p) {
  if (!Array.isArray(p) || p.length<3) return null;
  const origin=p[0];let sum=0;
  for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];sum+=(a.x-origin.x)*(b.y-origin.y)-(b.x-origin.x)*(a.y-origin.y);}
  return Math.abs(sum)/2000000;
}
function validate(pkg) {
  if (!pkg || pkg.format !== FORMAT) fail('PieniPlan PPKG 형식이 아닙니다.');
  const version=pkg.schemaVersion, V=root.FacilityPpkgVersions;
  if (version !== 1 && (version!==2||!V)) fail('지원하지 않는 PPKG schemaVersion입니다. 지원 버전: 1, 2');
  if(version===2&&pkg.fileType!=='pieniplan-plan-package')fail('PPKG2 파일 유형 오류');
  if (!str(pkg.packageId)) fail('PPKG packageId가 없습니다.');
  if (pkg.requiredCapabilities != null && !Array.isArray(pkg.requiredCapabilities)) fail('requiredCapabilities 배열이 올바르지 않습니다.');
  const caps=new Set(pkg.requiredCapabilities||[]);
  if(version===1&&pkg.buildings?.some?.(b=>b.drawings?.some?.(d=>d.spatial||d.objects?.some?.(o=>o.stairLink||o&&Object.hasOwn(o,'architecturalRole')))))fail('공간 정렬은 PPKG2로 내보내세요.');
  if(caps.has('plan.landing.v1')&&(!caps.has('plan.spatial.v1')||!caps.has('plan.versions.v1')))fail('계단참에는 공간 정렬과 버전 선언이 필요합니다.');
  for (const c of caps) {
    const added=V?.CAPABILITIES.includes(c) && (version===2||!V.V2_ONLY.includes(c));
    if (!(added||CAPABILITIES.has(c))) fail('미지원 필수 기능: ' + String(c));
  }
  const extended = version===2 || caps.has('plan.drawings.v1');
  if (!!pkg.drawingModel !== extended) fail('drawingModel과 필수 도면 기능 선언이 일치하지 않습니다.');
  V?.validateStyles(pkg.planObjectStyles,caps);
  if(version===1)V?.finiteData(pkg);
  if (!Array.isArray(pkg.buildings) || !pkg.buildings.length) fail('건물이 하나 이상 필요합니다.');
  const buildings = new Map(), drawings = new Map(), elements = new Set(), spaces = new Set(), warnings = new Set();
  for (const b of pkg.buildings) {
    if (!str(b.id) || buildings.has(b.id)) fail('건물 ID가 없거나 중복됩니다.');
    buildings.set(b.id,b);
    if (!Array.isArray(b.drawings) || version===1&&!b.drawings.length) fail('건물에 도면이 하나 이상 필요합니다.');
    for (const d of b.drawings) {
      if (!str(d.id) || drawings.has(d.id)) fail('도면 ID가 없거나 중복됩니다.');
      if (!Array.isArray(d.objects)) fail('도면 객체 배열이 없습니다.');
      drawings.set(d.id,{...d,buildingId:b.id});
      const own = new Map(), localSpaces=new Set();
      for (const o of d.objects) {
        if (!str(o.id) || elements.has(o.id)) fail('도면 객체 ID가 없거나 중복됩니다.');
        elements.add(o.id); own.set(o.id,o);
        if ((version===2||o.floorId!=null) && o.floorId !== d.id) fail('객체의 floorId가 소속 도면과 다릅니다.');
        if (!TYPES.has(o.type)||!V&&['cadCircle','cadPolyline'].includes(o.type)) fail('미지원 도면 객체: ' + String(o.type));
        for (const n of ['width','thickness','rotation','scaleX','scaleY','t','t1','t2','offset','radius','startAngle','sweep','areaM2','managedAreaM2','manualAreaM2']) {
          if (o[n] != null && !finite(o[n])) fail('객체의 ' + n + ' 값이 올바르지 않습니다.');
        }
        if (o.type === 'wall' || o.type === 'line') {
          assertPoint(o.a,o.type); assertPoint(o.b,o.type);
          if (o.type==='wall' && o.geometry && !['straight','arc'].includes(o.geometry)) fail('미지원 벽 형상: '+o.geometry);
          if (o.geometry==='arc') {
            assertPoint(o.center,'곡선 벽');
            if (!(o.radius>0) || !finite(o.startAngle) || !finite(o.sweep) || Math.abs(o.sweep)>360) fail('곡선 벽의 반지름·각도가 올바르지 않습니다.');
          }
        }
        if (o.type === 'space' || o.type === 'stair') assertPolygon(o.polygon,o.type);
        if (o.type === 'space') {
          if (extended && !str(o.spaceUuid)) fail('확장형 공간에 spaceUuid가 없습니다.');
          if (o.spaceUuid) { if (!str(o.spaceUuid) || localSpaces.has(o.spaceUuid) || version===1&&spaces.has(o.spaceUuid)) fail('spaceUuid가 중복되거나 올바르지 않습니다.'); spaces.add(o.spaceUuid); localSpaces.add(o.spaceUuid); }
          else warnings.add('일부 기본형 공간은 UUID가 없어 업무정보 연결을 사용하지 않습니다.');
          if (o.invalid) warnings.add('유효하지 않음으로 표시된 공간이 있습니다.');
        }
        V?.validateObject(o,caps,version);
        if (o.type==='component') {
          assertPoint(o.point,'구성품');
          if (!o.componentDefinition || !Array.isArray(o.componentDefinition.paths)) fail('구성품 2D 정의가 없습니다.');
          for (const p of o.componentDefinition.paths) {
            if (!Array.isArray(p.points) || p.points.length<2) fail('구성품 경로가 올바르지 않습니다.');
            p.points.forEach(v=>assertPoint(v,'구성품 경로'));
          }
        }
        if (o.type==='cadText') assertPoint(o.point,'주석');
        if (o.type==='dimension' && !o.wallId) {
          assertPoint(o.p1||o.a,'치수');assertPoint(o.p2||o.b,'치수');
        }
        if (o.type==='door' || o.type==='window') {
          if (!(o.width>0) || !finite(o.t) || o.t<0 || o.t>1) fail('문·창의 폭 또는 벽 위 위치가 올바르지 않습니다.');
          if (o.doorModel93) {
            if (o.doorModel93.version!==1) fail('미지원 doorModel93 버전입니다.');
            warnings.add('신규 문 기구는 평면 간략 기호로 표시합니다. 상세 제작 형상은 PieniPlan에서 확인하세요.');
          }
        }
      }
      for (const o of d.objects) {
        if ((['door','window'].includes(o.type)||o.type==='dimension'&&o.wallId) && own.get(o.wallId)?.type!=='wall') fail('문·창의 호스트 벽을 찾을 수 없습니다.');
        if (o.wallIds!=null&&!Array.isArray(o.wallIds)) fail('공간 벽 목록이 올바르지 않습니다.');
        for (const id of o.wallIds || []) if (version===1&&own.get(id)?.type!=='wall') fail('공간이 참조하는 벽을 찾을 수 없습니다.');
      }
      if (d.viewAlignment) {
        const a=d.viewAlignment;
        if (a.version!==1 || !finite(a.x) || !finite(a.y) || !finite(a.rotation) || (a.scale!=null && a.scale!==1)) fail('도면 정렬 정보가 올바르지 않습니다.');
      }
      if (d.baseView?.opacity!=null && (!finite(d.baseView.opacity) || d.baseView.opacity<0 || d.baseView.opacity>1)) fail('기준 도면 투명도가 올바르지 않습니다.');
    }
  }
  const dm=pkg.drawingModel;
  if (version===2) V.validateVersionPackage(pkg,drawings,buildings,caps);
  else if (extended) {
    if (dm.version!==1 || dm.packageId!==pkg.packageId || !Array.isArray(dm.levels) || !dm.records || Array.isArray(dm.records)) fail('drawingModel 구조가 올바르지 않습니다.');
    const levels=new Map();
    for (const l of dm.levels) {
      if (!str(l.id) || levels.has(l.id) || !buildings.has(l.buildingId)) fail('물리 층 ID 또는 소속 건물이 올바르지 않습니다.');
      levels.set(l.id,l);
    }
    for (const d of drawings.values()) {
      if (d.levelId && levels.get(d.levelId)?.buildingId!==d.buildingId) fail('도면의 물리 층 참조가 올바르지 않습니다.');
      const r=dm.records[d.id];
      if (!r || !Number.isInteger(r.revision) || r.revision<0 || !/^[a-f0-9]{64}$/i.test(r.fingerprint||'')) fail('도면 리비전 기록이 올바르지 않습니다.');
      if (canonical(Object.keys(r.elements||{}).sort())!==canonical(d.objects.map(o=>o.id).sort())) fail('리비전의 객체 목록이 도면과 다릅니다.');
      const sm=Object.fromEntries(d.objects.filter(o=>o.type==='space').map(o=>[o.spaceUuid,o.id]));
      if (canonical(r.spaces||{})!==canonical(sm)) fail('리비전의 공간 UUID 연결이 도면과 다릅니다.');
      if (r.deleted || (dm.retiredDrawingIds||[]).includes(d.id)) fail('퇴역한 도면이 현행 도면에 포함되어 있습니다.');
    }
    for (const u of dm.retiredSpaceUuids||[]) if (spaces.has(u)) fail('퇴역한 공간 UUID가 다시 사용되었습니다.');
    const scope=pkg.scope;
    if (!scope || typeof scope.completePackage!=='boolean' || scope.authoritativeDeletion!==false || !Array.isArray(scope.includedDrawingIds) || !Array.isArray(scope.requestedDrawingIds)) fail('패키지 범위·삭제 정책이 올바르지 않습니다.');
    if (canonical([...drawings.keys()].sort())!==canonical([...scope.includedDrawingIds].sort())) fail('포함 도면 목록이 실제 도면과 다릅니다.');
    if (scope.requestedDrawingIds.some(id=>!drawings.has(id))) fail('요청 도면이 포함 도면에 없습니다.');
    if (!/^[a-f0-9]{64}$/i.test(pkg.packageRevision||'')) fail('패키지 리비전이 올바르지 않습니다.');
  }
  const visit=(id,path=new Set())=>{
    if (path.has(id)) fail('기준 도면·정렬 참조가 순환합니다.');
    const d=drawings.get(id); if (!d) fail('기준 도면·정렬 참조가 누락되었습니다.');
    const next=new Set(path);next.add(id);
    for (const ref of new Set([d.baseDrawingId,version===1?d.viewAlignment?.referenceFloorId:null].filter(Boolean))) visit(ref,next);
  };
  for (const id of drawings.keys()) visit(id);
  if (pkg.omissions?.externalSources?.length || pkg.omissions?.nonPlanElementIds?.length) warnings.add('PPKG에 포함되지 않은 CAD·외부참조가 있습니다.');
  return {extended,warnings:[...warnings],buildings:buildings.size,drawings:drawings.size,spaces:spaces.size,objects:elements.size};
}
function makeModel(packages=[],operations=null) {
  const model={packages:[],buildings:[],drawings:new Map(),spaces:new Map(),warnings:[]};
  const previous=new Set(Object.values(operations||{}).flatMap(op=>op?.previous||[]));
  const bmap=new Map(), levelMap=new Map(), instances=new Map();
  for (const input of packages) {
    const pkg=input.document||input, report=validate(pkg);
    model.warnings.push(...report.warnings);
    model.packages.push({name:input.name||'PPKG',document:pkg});
    const isV2=pkg.schemaVersion===2, rows=new Map((pkg.drawingModel?.versions||[]).map(v=>[v.drawingId,v]));
    const local=new Map();
    for (const b of pkg.buildings) for (const d of b.drawings) {
      const origin=pkg.drawingModel?.exchangeScope?.origins?.[d.id];
      local.set(d.id,isV2?key(pkg.packageId,d.id,pkg.packageRevision):key(origin?.packageId||pkg.packageId,origin?.drawingId||d.id));
    }
    for (const b of pkg.buildings) {
      const bk=key(pkg.packageId,b.id);
      let building=bmap.get(bk);
      if (!building) {building={id:bk,sourceId:b.id,name:b.name||'이름 없는 건물',drawings:[]};bmap.set(bk,building);model.buildings.push(building);}
      for (const d of b.drawings) {
        const dk=local.get(d.id),old=model.drawings.get(dk);
        // Compare actual payload as well as claimed revision; hashes are not authentication.
        if (old) {
          if (canonical(old.source)!==canonical(d)) fail('같은 출처의 변경 도면입니다. PPKG1 변경본은 PPKG2 버전으로 교환해 주세요. 덮어쓰기를 차단했습니다.');
          continue;
        }
        const version=rows.get(d.id)||null;
        const level=pkg.drawingModel?.levels?.find(l=>l.id===(version?.levelId||d.levelId))||null;
        const levelKey=level?key(pkg.packageId,level.id):null;
        const hiddenLayers=new Set((version?.layers||[]).filter(layer=>!layer.visible).map(layer=>layer.id));
        const hiddenObjectIds=new Set(Object.entries(version?.assignments||{}).filter(([,layer])=>hiddenLayers.has(layer)).map(([object])=>object));
        const entry={buildingArchitecture:b.architecture,id:dk,sourceId:d.id,buildingId:bk,source:d,packageId:pkg.packageId,packageRevision:pkg.packageRevision||null,
          origin:pkg.drawingModel?.exchangeScope?.origins?.[d.id]||{packageId:pkg.packageId,drawingId:d.id},
          level,levelKey,version,hiddenObjectIds,operational:version?operations?.[levelKey]?.drawingId===dk:!previous.has(dk),
          sourceStatus:version?root.FacilityPpkgVersions.sourceStatus(version):null, styles:pkg.planObjectStyles||{},
          lineage:pkg.drawingModel?.lineage?.filter(e=>e.drawingId===d.id)||[],
          applicationHistory:pkg.drawingModel?.applicationHistory102?.filter(e=>e.drawingId===d.id)||[],
          record:pkg.drawingModel?.records?.[d.id]||null,baseId:d.baseDrawingId?local.get(d.baseDrawingId):null,
          alignmentReference:!version&&d.viewAlignment?.referenceFloorId?local.get(d.viewAlignment.referenceFloorId):null};
        if (levelKey) {
          if(!levelMap.has(levelKey))levelMap.set(levelKey,{...level,key:levelKey,buildingId:bk,drawings:[]});
          levelMap.get(levelKey).drawings.push(entry);
        }
        model.drawings.set(dk,entry);building.drawings.push(entry);
        for (const o of d.objects.filter(o=>o.type==='space')) {
          const sk=o.spaceUuid||key('unlinked-legacy',dk,o.id);
          const registry=pkg.drawingModel?.spaceRegistry?.[o.spaceUuid];
          const rootId=registry?.rootObjectId||o.id;
          const rootDrawing=registry?.instances[rootId]?.drawingId||entry.origin.drawingId;
          const identity=key(entry.origin.packageId,rootDrawing,rootId);
          const space={key:sk,spaceUuid:o.spaceUuid||null,object:o,drawing:entry,identity};
          const known=model.spaces.get(sk);
          const legacy=known&&(known.drawing.version?space:known);
          const dated=known&&(known.drawing.version?known:space);
          const converted=known&&Boolean(known.drawing.version)!==Boolean(version)&&dated.drawing.packageId===legacy.drawing.packageId&&
            dated.identity===key(legacy.drawing.packageId,legacy.drawing.sourceId,legacy.object.id);
          if (known && ((!known.drawing.version&&!version)||known.identity!==identity&&!converted||known.drawing.levelKey&&version&&known.drawing.version&&known.drawing.levelKey!==levelKey)) {
            fail('여러 도면·패키지의 공간 UUID가 충돌합니다. 자동 연결하지 않았습니다.');
          }
          if (!known || entry.operational&&!known.drawing.operational) model.spaces.set(sk,space);
          instances.set(key(dk,o.id),space);
        }
      }
    }
  }
  model.buildings=model.buildings.filter(b=>b.drawings.length);
  model.levels=levelMap;model.instances=instances;
  model.warnings=[...new Set(model.warnings)];
  return model;
}
const IDENTITY=[1,0,0,1,0,0];
function multiply(a,b) {return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];}
function transform(m,p) {return {x:m[0]*p.x+m[2]*p.y+m[4],y:m[1]*p.x+m[3]*p.y+m[5]};}
function alignment(model,d) {
  const a=d.source.viewAlignment;if (!a) return IDENTITY;
  const r=a.rotation*Math.PI/180,c=Math.cos(r),s=Math.sin(r),local=[c,s,-s,c,a.x,a.y];
  return d.alignmentReference?multiply(alignment(model,model.drawings.get(d.alignmentReference)),local):local;
}
function layersFor(model,d,options={}) {
  const layers=[];
  const add=(e,opacity=1,filter=null)=>{
    const bv=e.source.baseView;
    if (e.baseId && bv?.visible!==false && (!options.print || bv?.print!==false)) add(model.drawings.get(e.baseId),opacity*(bv?.opacity??.55),bv?.layers||null);
    layers.push({drawing:e,matrix:alignment(model,e),opacity,filter});
  };
  add(d);return layers;
}
function visibleObject(o,filter,drawing=null) {
  if (drawing?.hiddenObjectIds?.has(o.id)) return false;
  if (!filter) return true;
  if (Array.isArray(filter)) return filter.includes(o.layerId);
  return filter[o.layerId]!==false;
}
function wallPoint(w,t) {
  if (w.geometry==='arc') {const a=(w.startAngle+w.sweep*t)*Math.PI/180;return {x:w.center.x+w.radius*Math.cos(a),y:w.center.y+w.radius*Math.sin(a),angle:a+(w.sweep>=0?1:-1)*Math.PI/2};}
  return {x:w.a.x+(w.b.x-w.a.x)*t,y:w.a.y+(w.b.y-w.a.y)*t,angle:Math.atan2(w.b.y-w.a.y,w.b.x-w.a.x)};
}
function dimensionPoints(o,own) {
  const wall=o.wallId&&own.get(o.wallId);
  const a=wall?wallPoint(wall,o.t1??0):o.p1||o.a;
  const b=wall?wallPoint(wall,o.t2??1):o.p2||o.b;
  const length=Math.hypot(b.x-a.x,b.y-a.y);
  const offset=o.offset??0,dx=length?-(b.y-a.y)/length*offset:0,dy=length?(b.x-a.x)/length*offset:0;
  return {a,b,from:{x:a.x+dx,y:a.y+dy},to:{x:b.x+dx,y:b.y+dy},length};
}
function objectPoints(o,own) {
  if (o.type==='dimension') {
    const {a,b,from,to}=dimensionPoints(o,own);
    return [a,b,from,to];
  }
  if (o.type==='wall'||o.type==='line') {
    if (o.geometry==='arc') return Array.from({length:73},(_,i)=>wallPoint(o,i/72));
    return [o.a,o.b];
  }
  if (o.type==='cadCircle') return [{x:o.center.x-o.radius,y:o.center.y-o.radius},{x:o.center.x+o.radius,y:o.center.y+o.radius}];
  if (o.type==='cadPolyline') return root.FacilityPpkgVersions.polylineEdges(o).flatMap(e=>e.geometry==='arc'?Array.from({length:25},(_,i)=>wallPoint(e,i/24)):[e.a,e.b]);
  if (o.polygon) return o.polygon;
  if (o.type==='component') {
    const angle=(o.rotation||0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    return o.componentDefinition.paths.flatMap(p=>p.points).map(p=>{
      const x=p.x*(o.scaleX??1)*(o.mirrorX?-1:1),y=p.y*(o.scaleY??1)*(o.mirrorY?-1:1);
      return {x:o.point.x+x*c-y*s,y:o.point.y+x*s+y*c};
    });
  }
  if (['door','window'].includes(o.type)) {const p=wallPoint(own.get(o.wallId),o.t),r=o.width;return [{x:p.x-r,y:p.y-r},{x:p.x+r,y:p.y+r}];}
  return [o.a,o.b,o.point,o.p1,o.p2].filter(point);
}
function view(model,d) {
  const layers=layersFor(model,d),pts=[];
  for (const layer of layers) {
    const own=new Map(layer.drawing.source.objects.map(o=>[o.id,o]));
    for (const o of layer.drawing.source.objects) if (visibleObject(o,layer.filter,layer.drawing)) pts.push(...objectPoints(o,own).map(p=>transform(layer.matrix,p)));
  }
  let minX=0,minY=0,maxX=1000,maxY=700;
  if (pts.length) {minX=Infinity;minY=Infinity;maxX=-Infinity;maxY=-Infinity;for(const p of pts){minX=Math.min(minX,p.x);minY=Math.min(minY,p.y);maxX=Math.max(maxX,p.x);maxY=Math.max(maxY,p.y);}}
  const scale=Math.min(900/Math.max(1,maxX-minX),600/Math.max(1,maxY-minY));
  const matrix=[scale,0,0,-scale,500-(maxX+minX)*scale/2,350+(maxY+minY)*scale/2];
  const rooms=[];
  for(const layer of layers) for (const o of layer.drawing.source.objects) if(o.type==='space'&&visibleObject(o,layer.filter,layer.drawing)) {
    const id=o.spaceUuid||key('unlinked-legacy',layer.drawing.id,o.id),space=model.instances.get(key(layer.drawing.id,o.id)),m=multiply(matrix,layer.matrix);
    rooms.push({id,no:'',name:o.name||'이름 없는 공간',areaM2:o.areaM2??null,geometry:o.polygon.map(p=>{const q=transform(m,p);return[q.x,q.y]}),spaceUuid:o.spaceUuid||null,spaceType:o.spaceType||'',_ppkg:space});
  }
  return {id:d.id,operational:d.operational,version:d.version,label:d.source.name||'이름 없는 도면',name:d.source.name||'',width:1000,height:700,rooms,equipment:[],doors:[],windows:[],objects:[],cadReference:null,layers,matrix,scale,bounds:{minX,minY,maxX,maxY}};
}
function findManagementLink(pub,space) {
  if (!space?.spaceUuid || !pub) return {status:'unlinked'};
  const matches=[];
  for (const b of pub.buildings||[]) for (const f of b.floors||[]) for (const r of f.rooms||[]) {
    const link=r.drawingLink;
    if (!link || link.spaceUuid!==space.spaceUuid) continue;
    if (link.originPackageId && link.originPackageId!==space.drawing.origin.packageId) continue;
    if (link.originDrawingId && link.originDrawingId!==space.drawing.origin.drawingId) continue;
    matches.push({room:r,building:b,floor:f});
  }
  return matches.length===1?{status:'linked',...matches[0]}:{status:matches.length?'ambiguous':'unlinked'};
}
root.FacilityPpkg={FORMAT,get CAPABILITIES(){return [...CAPABILITIES,...(root.FacilityPpkgVersions?.CAPABILITIES||[])];},clone,canonical,validate,makeModel,key,multiply,transform,alignment,layersFor,visibleObject,wallPoint,dimensionPoints,objectPoints,view,findManagementLink,polygonAreaM2};
})(typeof window!=='undefined'?window:globalThis);
