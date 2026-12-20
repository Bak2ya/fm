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
function scene({db,model,drawing,drawings,camera,mode,visible,selected,selectedAsset,onPlane}){
 const az=rad(camera.yaw),el=rad(camera.pitch),ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
 const groups=[],bounds=[];
 const levels=drawings.map((d,i)=>({d,i,z:X.layout(db,d).z})).sort((a,b)=>(a.z??Infinity)-(b.z??Infinity)||a.i-b.i);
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
   if(camera.walls==='low'&&kind!=='stair')hi=Math.min(hi,850);
   if(hi<=lo||poly.length<3)return;
   const lower=poly.map(p=>world(p,lo)),upper=poly.map(p=>world(p,hi));
   const face=(points,side)=>group.faces.push({points,kind,side,id:o.id});
   upper.forEach((p,i)=>{const j=(i+1)%upper.length;face([lower[i],lower[j],upper[j],p],1+i%2)});
   face(upper,0);
  };
  const openings=new Map(),rooms=new Map(view.rooms.filter(r=>r._ppkg.drawing===d).map(r=>[r._ppkg.object.id,r]));
  for(const o of objects)if(['door','window'].includes(o.type)){
   if(!openings.has(o.wallId))openings.set(o.wallId,[]);openings.get(o.wallId).push(o);
  }
  for(const o of objects){
   if(o.type==='space'){
    const room=rooms.get(o.id);
    if(room)group.rooms.push({points:o.polygon.map(p=>world(p)),room});
   }
   if(o.type==='wall')wallParts(o,openings,d,solid);
   if(o.planNature==='column'){
    const lo=V.dimension(d,'columnBase',o).value;solid(X.feet(o),lo,lo+V.dimension(d,'columnHeight',o).value,'column',o);
   }
   if(o.type==='stair'){
    const f=V.stair(o);if(!f)continue;
    for(let i=0;i<f.count;i++){
     const a=i*f.length/f.count,b=(i+1)*f.length/f.count;
     const top=(o.upDirection===-1?f.count-i:i+1)*l.height/f.count;
     solid([f.point(0,a),f.point(f.width,a),f.point(f.width,b),f.point(0,b)],Math.max(0,top-l.height/f.count),top,'stair',o);
    }
   }
  }
  for(const a of db.assets.filter(a=>d.operational&&FacilityOps.mapped(a,d)&&visible(a))){
   const p=world(X.inv(P.alignment(model,d),a.position),a.position.height??0);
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
 const layers=groups.sort((a,b)=>mode==='overlay'?Number(a.d===drawing)-Number(b.d===drawing):a.z-b.z).map(g=>{
  const focused=g.d===drawing;
  const rooms=g.rooms.map(({room,points})=>`<polygon data-scene-room="${esc(room.id)}" tabindex="0" role="button" aria-label="${esc(room.name||room._ppkg.object.name)}" points="${polygon(points)}" fill="${focused&&selected.has(room.id)?'var(--accent)':focused?'#629fc1':'#869bab'}" fill-opacity=".48" stroke="#6595b0" stroke-width=".7"/>`).join('');
  const depth=f=>f.points.reduce((s,p)=>s+project(p)[2]/f.points.length,0);
  const faces=g.faces.map(f=>({...f,depth:depth(f)})).sort((a,b)=>a.depth-b.depth).map(f=>{
   const palette={door:'#c38c56',window:'#55bfd6',glass:'#62bbe0',column:'#8996a1',stair:'#7e919d',wall:['#dce5ed','#a9bac9','#8c9fad'][f.side]};
   return `<polygon data-solid="${f.kind}" points="${polygon(f.points)}" fill="${palette[f.kind]}" stroke="#526678" stroke-width=".38" opacity="${['glass','window'].includes(f.kind)?.35:f.kind==='door'?.62:1}"/>`;
  }).join('');
  const icons=g.icons.map(({p,a})=>FacilityOps.marker(a,screen(p),selectedAsset===a.id)).join('');
  return `<g data-scene-floor="${esc(g.d.id)}" opacity="${focused?1:mode==='overlay'?.38:.68}">${rooms}<g pointer-events="none" opacity="${camera.walls==='transparent'?.26:1}">${faces}</g>${icons}</g>`;
 }).join('');
 return layers;
}
window.FacilityScene=scene;
})();
