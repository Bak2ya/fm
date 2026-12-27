(()=>{
// PieniPlan Build149. Pure, dependency-free reference projection for a VALIDATED PPKG2.
// Do not replace the host's schema, capability, revision and geometry checks with this file.
const known=Number.isFinite;
const plus=(a,b)=>known(a)&&known(b)?a+b:null;
const key=(...a)=>JSON.stringify(a);
function xy(p,t){
 if(!p||!t||![p.x,p.y,t.rotation,t.x,t.y].every(known)||(t.scale!=null&&t.scale!==1))return null;
 const a=t.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 return {x:t.x+c*p.x-s*p.y,y:t.y+s*p.x+c*p.y};
}
function footprint(o){
 const {width:w,depth:d,datum}=o.componentDefinition;
 if(datum!=='center'||!(w>0&&d>0))throw Error('Unsupported datum');
 const sx=(o.scaleX??1)*(o.mirrorX?-1:1),sy=(o.scaleY??1)*(o.mirrorY?-1:1);
 return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>xy({x:x*w*sx/2,y:y*d*sy/2},{...o.point,rotation:o.rotation??0}));
}
const near=(a,b)=>a&&b&&Math.hypot(a.x-b.x,a.y-b.y)<=1;
const sameRing=(a,b)=>a.length===b.length&&a.every(p=>b.some(q=>near(p,q)));
const sameFlight=(a,b)=>sameRing(a.polygon,b.polygon)&&a.from===b.from&&a.to===b.to&&
 a.risers===b.risers&&a.travel===b.travel&&a.upDirection===b.upDirection&&a.going===b.going&&
 a.fromUuid===b.fromUuid&&a.toUuid===b.toUuid&&a.nextId===b.nextId;
function projectCampus(pkg){
 if(pkg.schemaVersion!==2||!pkg.requiredCapabilities.includes('plan.campus.v1'))throw Error('Use legacy reader');
 const partial=pkg.scope?.kind==='partial',byId=new Map(pkg.drawingModel.versions.map(v=>[v.drawingId,v]));
 const current=[],rooms=[],flights=new Map(),shafts=new Map(),surfaces=[],warnings=[],holes=[];
 for(const b of pkg.buildings)for(const d of b.drawings){
  const v=byId.get(d.id);
  if(!v?.current||v.planned)continue;
  const frame=d.spatial?.frameId,aligned=!!(d.viewAlignment&&frame);
  const local=p=>aligned?xy(p,d.viewAlignment):null,site=p=>xy(local(p),b.site);
  const z=d.architecture?.elevation??null,global=h=>plus(b.site?.z,h);
  const owner={building:b.id,drawing:d.id,level:v.levelId,frame,siteFrame:b.site?.frameId};
  current.push({...owner,z,siteZ:global(z),origin:site({x:0,y:0}),objectCount:d.objects.length});
  if(!aligned||!known(z))warnings.push(['missing-datum',d.id]);
  // A drawing may be present only to supply an alignment, history or lineage.
  for(const cut of d.spatial?.openings||[])holes.push({...owner,source:'explicit',cut});
  for(const o of d.objects){
   const q=o.vertical,tag={...owner,object:o.id};
   if(o.type==='space'){
    const noFloor=['shaft','void'].includes(q?.kind);
    const base=noFloor?null:plus(z,q?.kind==='floor'?q.offset:0);
    rooms.push({...tag,uuid:o.spaceUuid,name:o.name,noFloor,base,siteZ:global(base),below:q?.belowUuid,
     countedM2:noFloor?0:o.invalid?null:(o.managedAreaM2??o.areaM2),polygon:o.polygon.map(local)});
    // A shaft room is an area classification. Cut it once using the lift outline, never a second time.
    if(q?.kind==='void')holes.push({...tag,source:'void',polygon:o.polygon.map(local),below:q.belowUuid});
   }
   if(q?.kind==='lift'){
    const id=key(pkg.packageId,b.id,frame,q.shaftId),outline=footprint(o);
    const stop={...tag,z,siteZ:global(z),stop:q.stop,pit:q.pit,overhead:q.overhead,
     polygon:outline.map(local),sitePolygon:outline.map(site),center:local(o.point),doorEdge:outline.slice(0,2).map(local)};
    if(!shafts.has(id))shafts.set(id,{id,shaftId:q.shaftId,stations:[]});
    shafts.get(id).stations.push(stop);
    holes.push({...tag,source:'lift',polygon:stop.polygon});
   }
   if(q?.kind==='ramp'||q?.kind==='platform'){
    const shape=footprint(o),from=plus(z,q.start??q.offset),to=plus(z,q.end??q.offset);
    surfaces.push({...tag,from,to,kind:q.kind,polygon:shape.map((p,i)=>({point:local(p),site:site(p),siteZ:global(i<2?from:to)}))});
   }
   if(o.type==='stair'&&o.stairLink){
    const l=o.stairLink,id=key(pkg.packageId,b.id,frame,l.physicalId);
    const entry={...tag,id,from:l.startZ??null,to:l.endZ??null,fromSite:global(l.startZ),toSite:global(l.endZ),
     risers:l.risers,going:l.going,travel:l.travel,upDirection:o.upDirection,nextId:l.nextId,fromUuid:q?.fromUuid,toUuid:q?.toUuid,
     polygon:o.polygon.map(local),references:[o.id]};
    const prior=flights.get(id);
    if(!prior)flights.set(id,entry);
    else if(known(entry.from)&&known(entry.to)&&sameFlight(prior,entry))prior.references.push(o.id);
    else{warnings.push(['conflicting-stair',id]);prior.conflict=true;flights.set(key(id,d.id,o.id),{...entry,conflict:true})}
   }
  }
 }
 for(const shaft of shafts.values()){
  const ss=shaft.stations.sort((a,b)=>a.z-b.z),low=ss[0],high=ss.at(-1);
  const continuous=ss.length>=2&&ss.every((s,i)=>known(s.z)&&(!i||s.z>ss[i-1].z)&&sameRing(s.polygon,low.polygon));
  // Partial packages cannot prove that a stop is the bottom/top, or that all storeys are present.
  const rank=s=>pkg.buildings.find(b=>b.id===s.building).drawings.find(f=>f.id===s.drawing).spatial?.rank;
  shaft.complete=!partial&&continuous&&ss.every((s,i)=>known(rank(s))&&(!i||rank(s)===rank(ss[i-1])+1)&&(!i||s.pit==null)&&(i===ss.length-1||s.overhead==null));
  shaft.bottom=shaft.complete&&known(low.pit)?low.z-low.pit:null;
  shaft.top=shaft.complete?plus(high.z,high.overhead):null;
  if(!shaft.complete)warnings.push(['review-shaft',shaft.id]);
 }
 for(const r of rooms)if(r.below&&!rooms.some(x=>x.uuid===r.below&&x.building===r.building&&known(x.base)&&x.base<current.find(d=>d.drawing===r.drawing).z))warnings.push(['below-unresolved',r.object]);
 for(const t of flights.values())for(const [id,h] of [[t.fromUuid,t.from],[t.toUuid,t.to]])if(id&&!rooms.some(r=>r.uuid===id&&r.building===t.building&&known(r.base)&&known(h)&&Math.abs(r.base-h)<=1))warnings.push(['endpoint',t.object]);
 return {packageId:pkg.packageId,partial,current,rooms,flights:[...flights.values()],shafts:[...shafts.values()],surfaces,holes,warnings};
}

globalThis.projectCampus=projectCampus

})();