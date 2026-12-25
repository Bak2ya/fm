/* Orthographic/perspective projection of architectural solids for SVG.
   World Y is north. Floor separation changes display Z only. */
(function(){
'use strict';
const P=FacilityPpkg,V=FacilityPpkgVersions,X=Facilities,esc=FacilityPpkgRender.esc;
const rad=x=>x*Math.PI/180;
function wallParts(w,openings,d,emit){
 const length=w.geometry==='arc'?Math.abs(rad(w.sweep)*w.radius):Math.hypot(w.b.x-w.a.x,w.b.y-w.a.y);
 if(!length)return;
 const holes=(openings.get(w.id)||[]).map(o=>({o,a:Math.max(0,o.t-o.width/length/2),b:Math.min(1,o.t+o.width/length/2)}));
 const n=X.segments(w),cuts=[...new Set([...Array.from({length:n+1},(_,i)=>i/n),...holes.flatMap(h=>[h.a,h.b])])].sort((a,b)=>a-b);
 const attr=(o,k)=>V.dimension(d,o.type+k,o).value,bottom=attr(w,'Base'),top=bottom+attr(w,'Height');
 for(let i=1;i<cuts.length;i++){
  const a=P.wallPoint(w,cuts[i-1]),b=P.wallPoint(w,cuts[i]),r=(w.thickness||150)/2;
  const side=(p,k)=>({x:p.x-Math.sin(p.angle)*r*k,y:p.y+Math.cos(p.angle)*r*k});
  const poly=[side(a,-1),side(b,-1),side(b,1),side(a,1)],hole=holes.find(h=>h.a<cuts[i]&&h.b>cuts[i-1]);
  const draw=(lo,hi)=>{if(hi>lo)emit(poly,lo,hi,w.architecture?.material==='glass'?'glass':'wall',w)};
  if(!hole)draw(bottom,top);
  else{
   const o=hole.o,lo=attr(o,'Base'),hi=lo+attr(o,'Height');
   draw(bottom,lo);draw(hi,top);emit(poly,lo,hi,o.type,o);
  }
 }
}
// Only close an unambiguous wall loop. No inferred bounding-box slab.
function outlines(objects){
 const spaces=objects.filter(o=>o.type==='space').map(o=>o.polygon);
 const walls=objects.filter(o=>o.type==='wall');
 const id=p=>Math.round(p.x*100)+','+Math.round(p.y*100),adj=new Map();
 for(const w of walls)for(const p of [w.a,w.b]){
  const k=id(p);if(!adj.has(k))adj.set(k,[]);adj.get(k).push(w);
 }
 const used=new Set(),loops=[];
 for(const start of walls){
  if(used.has(start))continue;
  let w=start,p=start.a;const ring=[];
  while(w&&!used.has(w)){
   used.add(w);
   const forward=id(p)===id(w.a),n=X.segments(w);
   for(let i=0;i<n;i++)ring.push(P.wallPoint(w,forward?i/n:1-i/n));
   p=forward?w.b:w.a;
   if(id(p)===id(start.a)){if(ring.length>=3)loops.push(ring);break}
   const at=adj.get(id(p));w=at?.length===2?at.find(v=>!used.has(v)):null;
  }
 }
 return spaces.length?spaces:loops;
}
function aperture(o){
 const a=rad(o.rotation),c=Math.cos(a),s=Math.sin(a);
 return [[0,0],[o.width,0],[o.width,o.depth],[0,o.depth]].map(([u,v])=>({x:o.x+c*u-s*v,y:o.y+s*u+c*v}));
}
// Order convex faces by their supporting planes. Split crossing faces so
// a long exterior wall cannot be painted behind part of an interior wall.
function paintOrder(faces,eye,parallel){
 const eps=.00001, dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const diff=(a,b)=>a.map((x,i)=>x-b[i]);
 function plane(f){
  const [p,q,r]=f.points,a=diff(q,p),b=diff(r,p);
  const n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=Math.hypot(...n);
  if(len<eps)return null;
  const normal=n.map(v=>v/len);
  return {normal,d:dot(normal,p)};
 }
 const result=[];
 let budget=faces.length*10;
 function visit(items,depth){
  if(items.length<2||depth>64||budget<=0){
   for(const f of items.sort((a,b)=>a.depth-b.depth))result.push(f);
   return;
  }
  let best=Infinity,cut;
  for(let i=0;i<items.length;i+=Math.ceil(items.length/9)){
   const t=items[i].plane;
   let left=0,right=0,split=0;
   for(const f of items){
    let pos=false,neg=false;
    for(const p of f.points){
     const s=dot(p,t.normal)-t.d;
     if(s>eps)pos=true;if(s< -eps)neg=true;
    }
    if(pos&&neg)split++;else if(pos)right++;else if(neg)left++;
   }
   const score=Math.max(left,right)+split*3;
   if(score<best){best=score;cut=t}
  }
  const neg=[],pos=[],on=[];
  for(const f of items){
   const pts=f.points,ds=pts.map(p=>dot(p,cut.normal)-cut.d);
   const lo=ds.some(v=>v< -eps),hi=ds.some(v=>v>eps);
   if(!(lo&&hi)){(lo?neg:hi?pos:on).push(f);continue}
   const a=[],b=[];
   for(let i=0;i<pts.length;i++){
    const p=pts[i],j=(i+1)%pts.length,u=ds[i],v=ds[j];
    if(u<=eps)a.push(p);if(u>=-eps)b.push(p);
    if(u>eps&&v< -eps||u< -eps&&v>eps){
     const q=p.map((x,k)=>x+(pts[j][k]-x)*u/(u-v));a.push(q);b.push(q);
    }
   }
   neg.push({...f,points:a});pos.push({...f,points:b});budget--;
  }
  const plus=dot(cut.normal,eye)>(parallel?0:cut.d);
  visit(plus?neg:pos,depth+1);
  for(const f of on)result.push(f);
  visit(plus?pos:neg,depth+1);
 }
 visit(faces.map(f=>({...f,plane:plane(f)})).filter(f=>f.plane),0);
 return result;
}
function scene({flights,db,model,drawing,drawings,camera,mode,visible,selected,selectedAsset,onPlane}){
 const az=rad(camera.yaw),el=rad(camera.pitch),ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
 const groups=[],bounds=[];
 const levels=drawings.map((d,i)=>({d,i,z:X.layout(db,d).z,rank:X.layout(db,d).rank})).sort((a,b)=>(a.z??Infinity)-(b.z??Infinity)||(a.rank??Infinity)-(b.rank??Infinity)||a.i-b.i);
 let fallback=0;
 for(const [index,item] of levels.entries()){
  const {d}=item,l=X.layout(db,d),view=FacilityPpkgViewer.getView(d.id);
  // A placement without elevation is an explicitly marked display stack.
  const z=mode==='overlay'?0:(item.z??fallback)+(mode==='explode'?index*camera.gap:0);
  fallback=(item.z??fallback)+l.height;
  const transform=X.frame(model,d,db),group={d,z,faces:[],rooms:[],icons:[]};groups.push(group);
  const world=(p,h=0)=>{const q=P.transform(transform,p);const v=[q.x,q.y,z+h];bounds.push(v);return v};
  const objects=d.source.objects.filter(o=>!d.hiddenObjectIds.has(o.id));
  const solid=(poly,lo,hi,kind,o)=>{
   if(camera.walls==='low'&&!['stair','landing'].includes(kind))hi=Math.min(hi,850);
   if(hi<=lo||poly.length<3)return;
   const lower=poly.map(p=>world(p,lo)),upper=poly.map(p=>world(p,hi));
   const face=(points,side)=>group.faces.push({points,kind,side,id:o.id});
   upper.forEach((p,i)=>{const j=(i+1)%upper.length;face([lower[i],lower[j],upper[j],p],1+i%2)});
   face(upper,0);
  };
  const meta=d.source.spatial||{},slab=l.slab??meta.slab,finish=l.finish??meta.finish,ceiling=l.ceiling??meta.ceiling;
  const rings=(slab!=null&&finish!=null||camera.ceiling&&ceiling!=null)?outlines(objects):[];
  group.holes=(meta.openings||[]).map(h=>({kind:h.kind,points:aperture(h).map(p=>world(p))}));
  group.decks=[];
  for(const ring of rings){
   if(slab!=null&&finish!=null){
    const bottom=ring.map(p=>world(p,-finish-slab)),top=ring.map(p=>world(p,-finish));
    group.decks.push({bottom,top,surface:ring.map(p=>world(p)),datum:z-finish-slab});
   }
  }
  group.lids=camera.ceiling&&ceiling!=null?rings.map(r=>r.map(p=>world(p,ceiling))):[];
  const review=flights.projections.get(d);
  group.unlinked=[];group.targets=[];
  for(const z of PlanReview.zones(db,d))if(!z.stairId)group.targets.push({id:z.id,label:z.name,points:z.polygon.map(p=>world(p,review.heights.get(z.id)||0))});
  for(const [id,a] of review.landings)group.faces.push({points:a.polygon.map(p=>world(p,review.heights.get(id))),kind:'landing',side:0});

  const openings=new Map(),rooms=new Map(view.rooms.filter(r=>r._ppkg.drawing===d).map(r=>[r._ppkg.object.id,r]));
  for(const o of objects)if(['door','window'].includes(o.type)){
   if(!openings.has(o.wallId))openings.set(o.wallId,[]);openings.get(o.wallId).push(o);
  }
  for(const o of objects){
   if(o.type==='space'){
    const room=rooms.get(o.id);
    if(room)group.rooms.push({points:o.polygon.map(p=>world(p,review.heights.get(o.spaceUuid)||0)),room});
   }
   if(o.type==='wall')wallParts(o,openings,d,solid);
   if(o.planNature==='column'){
    const lo=V.dimension(d,'columnBase',o).value;solid(X.feet(o),lo,lo+V.dimension(d,'columnHeight',o).value,'column',o);
   }
   if(o.type==='stair'){
    const f=V.stair(o);if(!f)continue;
    if(flights.skip.has(o))continue;
    const t=review.flights.get(o),datum=l.z??0;
    const link=t?{startZ:datum+t.low,endZ:datum+t.high,risers:t.n,travel:'up'}:o.stairLink;
    const lowEnd=link?.startZ!=null&&link.endZ!=null&&(t||l.z!=null)?Math.min(link.startZ,link.endZ)-datum:0;
    const highEnd=link?.startZ!=null&&link.endZ!=null&&(t||l.z!=null)?Math.max(link.startZ,link.endZ)-datum:0;
    group.targets.push({id:o.id,stair:true,label:'계단 '+(PlanReview.stairs(d).indexOf(o)+1),points:o.polygon.map((p,i)=>world(p,(i<2)===(o.upDirection===-1)?highEnd:lowEnd))});
    if(t?.ground)group.faces.push({points:t.ground.map(p=>world(p,t.low)),kind:'landing',side:0});
    if(!link||!t&&l.z==null||link.startZ==null||link.endZ==null||!link.risers||link.risers>512){
     group.unlinked.push(o.polygon.map(p=>world(p)));continue;
    }
    const n=link.risers,low=lowEnd,rise=Math.abs(link.endZ-link.startZ)/n;
    for(let i=0;i<n;i++){
     const a=i*f.length/n,b=(i+1)*f.length/n;
     const step=o.upDirection===-1?n-1-i:i;
     solid([f.point(0,a),f.point(f.width,a),f.point(f.width,b),f.point(0,b)],low+step*rise,low+(step+1)*rise,'stair',o);
    }
    if(link.landing){
     const forward=(o.upDirection!==-1)===(link.travel==='up');
     const a=forward?f.length:0,b=a+(forward?1:-1)*link.landing;
     group.faces.push({points:[f.point(0,a),f.point(f.width,a),f.point(f.width,b),f.point(0,b)].map(p=>world(p,link.endZ-l.z)),kind:'landing',side:0});
    }
   }
  }
  for(const a of db.assets.filter(a=>a.type!=='가구'&&d.operational&&FacilityOps.mapped(a,d)&&visible(a))){
   const pt=X.inv(P.alignment(model,d),a.position),p=world(pt,(a.position.height??0)+review.surface(a.position,pt));
   group.icons.push({p,a});
  }
 }
 if(!bounds.length)return '';
 const range=(pts,i)=>{let lo=Infinity,hi=-Infinity;for(const p of pts){lo=Math.min(lo,p[i]);hi=Math.max(hi,p[i])}return [lo,hi]};
 const center=[0,1,2].map(i=>range(bounds,i).reduce((x,y)=>x+y)/2);
 const radius=Math.max(100,...center.map((x,i)=>range(bounds,i)[1]-x))*5;
 function project([x,y,z]){
  x-=center[0];y-=center[1];z-=center[2];
  const u=x*ca-y*sa,v=x*sa+y*ca,depth=z*se-v*ce,k=camera.perspective?radius/(radius-depth):1;
  return [k*u,-k*(v*se+z*ce),depth];
 }
 const all=bounds.map(project),[x0,x1]=range(all,0),[y0,y1]=range(all,1),scale=Math.min(880/(x1-x0||1),540/(y1-y0||1))*camera.zoom;
 const screen=p=>{const [x,y]=project(p);return [500+camera.x+(x-(x0+x1)/2)*scale,360+camera.y+(y-(y0+y1)/2)*scale].map(n=>+n.toFixed(2))};
 // Recover the common Z=0 plane for both drawings, including perspective.
 if(mode==='overlay')onPlane(p=>{
  const u=(p.x-500-camera.x)/scale+(x0+x1)/2,y=(p.y-360-camera.y)/scale+(y0+y1)/2;
  const z=-center[2],r=camera.perspective?1/radius:0;
  const v=(-z*ce-y*(1-z*se*r))/(se+y*ce*r),x=u*(1-(z*se-v*ce)*r);
  return {x:center[0]+x*ca+v*sa,y:center[1]-x*sa+v*ca};
 });
 const polygon=pts=>pts.map(p=>screen(p).join(',')).join(' ');
 const layers=groups.sort((a,b)=>mode==='overlay'?Number(a.d===drawing)-Number(b.d===drawing):a.z-b.z).map((g,index)=>{
  const focused=g.d===drawing;
  const rooms=g.rooms.map(({room,points})=>`<polygon data-scene-room="${esc(room.id)}" tabindex="0" role="button" aria-label="${esc(room.name||room._ppkg.object.name)}" points="${polygon(points)}" fill="${focused&&selected.has(room.id)?'var(--accent)':focused?'#629fc1':mode==='overlay'?'#ec9542':'#869bab'}" fill-opacity=".48" stroke="#6595b0" stroke-width=".7"/>`).join('');
  const depth=f=>f.points.reduce((s,p)=>s+project(p)[2]/f.points.length,0);
  const axis=[-sa*ce,-ca*ce,se],eye=camera.perspective?center.map((x,i)=>x+axis[i]*radius):axis;
  const faces=paintOrder(g.faces.map(f=>({...f,depth:depth(f)})),eye,!camera.perspective).map(f=>{
   const palette={landing:'#86aaa6',door:'#e6e4dd',window:'#55bfd6',glass:'#62bbe0',column:'#8996a1',stair:'#7e919d',wall:['#dce5ed','#a9bac9','#8c9fad'][f.side]};
   const fill=!focused&&mode==='overlay'?'#d88c43':palette[f.kind];
   return `<polygon data-solid="${f.kind}" points="${polygon(f.points)}" fill="${fill}" stroke="${f.kind==='wall'?fill:'#526678'}" stroke-width=".55"  opacity="${['glass','window'].includes(f.kind)?.35:f.kind==='door'?.62:1}"/>`;
  }).join('');
  const icons=g.icons.map(({p,a})=>FacilityOps.marker(a,screen(p),selectedAsset===a.id)).join('');
  const mask='deckCut'+index;
  const holes=g.holes.map(h=>`<polygon data-opening="${h.kind}" points="${polygon(h.points)}" fill="none" stroke="#c18439" stroke-dasharray="5 3" stroke-width="1.6"/>`).join('');
  const cut=g.holes.length?`<defs><mask id="${mask}" maskUnits="userSpaceOnUse" x="-1200" y="-1200" width="3500" height="3500"><rect x="-1200" y="-1200" width="3500" height="3500" fill="white"/>${g.holes.map(h=>`<polygon points="${polygon(h.points)}" fill="black"/>`).join('')}</mask></defs>`:'';
  const decks=g.decks.map(({bottom,top,surface,datum})=>{
   const sides=bottom.map((p,i)=>{const j=(i+1)%bottom.length;return `<polygon points="${polygon([p,bottom[j],top[j],top[i]])}" fill="#738694"/>`}).join('');
   return `<g data-slab-bottom="${datum}">${sides}<polygon points="${polygon(surface)}" fill="#94acb6" fill-opacity=".38"/></g>`;
  }).join('');
  const outlines2d=g.unlinked.map(points=>`<polygon data-stair-outline="" points="${polygon(points)}" fill="#859eaa" fill-opacity=".18" stroke="#71909c" stroke-dasharray="4 2"/>`).join('');
  const lid=g.lids.map(points=>`<polygon data-ceiling="" points="${polygon(points)}" fill="#83acaa" fill-opacity=".25" stroke="#63999b"/>`).join('');
  return `<g data-scene-floor="${esc(g.d.id)}" opacity="${focused?1:mode==='overlay'?camera.opacity/100:.68}">${cut}<g ${cut?'mask="url(#'+mask+')"':''}><g pointer-events="none">${decks}</g>${rooms}</g><g pointer-events="none" opacity="${camera.walls==='transparent'?.26:1}">${holes}${outlines2d}${faces}${lid}</g>${focused?g.targets.map(t=>PlanDesk.shape(t,polygon(t.points))).join(''):''}${icons}</g>`;
 }).join('');
 return layers;
}
window.FacilityScene=scene;
})();
