/* Single-plan cutaway. All geometry is temporary, in metres and Z-up.
   Project the interactive SVG from the same camera that draws the meshes. */
(()=>{
'use strict';
const T=window.THREE,C=window.polygonClipping,P=FacilityPpkg,X=Facilities,V=FacilityPpkgVersions;
const esc=FacilityPpkgRender.esc,rad=a=>a*Math.PI/180,vec=(...p)=>new T.Vector3(...p);
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k],sub=(a,b)=>add(a,b,-1);
const perp=u=>[-u[1],u[0]],len=u=>Math.hypot(...u),unit=u=>u.map(n=>n/(len(u)||1));
const rect=(p,u,w,d)=>{const v=perp(u);return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>add(add(p,u,x*w/2),v,y*d/2))};
const round=p=>p.map(x=>Math.round(x*10000)/10000);
const closed=p=>[...p,p[0]].map(round);
function union(shapes){
 let list=shapes.map(poly=>[[closed(poly)]]);
 while(list.length>1){
  const next=[];
  for(let i=0;i<list.length;i+=16)next.push(C.union(...list.slice(i,i+16)));
  list=next;
 }
 return list[0]||[];
}
// Pick a point inside the widest span near the room centre, excluding shafts.
function pinPoint(rings){
 let lo=Infinity,hi=-Infinity;
 for(const [,y] of rings[0]){lo=Math.min(lo,y);hi=Math.max(hi,y)}
 let best=-1,point=rings[0][0];
 for(let i=1;i<16;i++){
  const y=lo+(hi-lo)*i/16,xs=[];
  for(const ring of rings)for(let j=1;j<ring.length;j++){
   const [x1,y1]=ring[j-1],[x2,y2]=ring[j];
   if((y1>y)!==(y2>y))xs.push(x1+(x2-x1)*(y-y1)/(y2-y1));
  }
  xs.sort((a,b)=>a-b);
  for(let j=1;j<xs.length;j+=2){
   const score=(xs[j]-xs[j-1])*(1-Math.abs(i-8)/12);
   if(score>best){best=score;point=[(xs[j]+xs[j-1])/2,y]}
  }
 }
 return point;
}
function build({drawing:d,db,model,camera,selected,visible,flights}){
 const scene=new T.Scene(),view=FacilityPpkgViewer.getView(d.id),lay=X.layout(db,d);
 const frame=X.frame(model,d,db),origin=P.transform(frame,{x:0,y:0});
 const local=p=>{const q=P.transform(frame,p);return [(q.x-origin.x)/1000,(q.y-origin.y)/1000]};
 const objects=d.source.objects.filter(o=>!d.hiddenObjectIds.has(o.id));
 const review=flights.projections.get(d),targets=[],rooms=[],icons=[],cuts=[],paths=[],walls=[],floors=[],bands=[],shapes=new Map(),bounds=new T.Box3();
 const dim=(o,k)=>V.dimension(d,o.type+k,o).value/1000;
 const mat=(color,opts={})=>new T.MeshStandardMaterial({color,roughness:.82,side:T.DoubleSide,...opts});
 const plaster=mat(0xf9f7f2),side=mat(0xcecbc6),leaf=mat(0xe8e5df),trim=mat(0xb6afa5);
 const steel=mat(0x414956,{metalness:.28,roughness:.34}),tread=mat(0xeeeae1),glass=mat(0x8abbd4,{transparent:true,opacity:.48,roughness:.13,metalness:.1,depthWrite:false});
 const focusColor=new T.Color(window.FMIdentity?.accentHex||'#3478f6');
 const floor=mat(0xd9d6d1),chosen=mat(focusColor.clone().lerp(new T.Color(0xeeeae1),.46)),edgeFocus=mat(focusColor),red=mat(0xd23d28),green=mat(0x098565);
 const batch=(material,g)=>{
  const attrs=g.index?g.toNonIndexed():g;
  if(!shapes.has(material))shapes.set(material,{positions:[],normals:[]});
  const dest=shapes.get(material);
  for(const v of attrs.attributes.position.array)dest.positions.push(v);
  for(const v of attrs.attributes.normal.array)dest.normals.push(v);
  g.dispose();if(attrs!==g)attrs.dispose();
 };
 function extrude(rings,z,h,material,bevel=0){
  if(h<.0001||rings[0].length<3)return;
  const pts=a=>a.map(([x,y])=>new T.Vector2(x,y)),shape=new T.Shape(pts(rings[0]));
  shape.holes=rings.slice(1).map(a=>new T.Path(pts(a)));
  const geo=new T.ExtrudeGeometry(shape,{depth:h-bevel*2,bevelEnabled:!!bevel,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1});
  batch(material,geo.translate(0,0,z+bevel));
 }
 function box(p,u,w,t,z,h,material){
  if(w<=0||t<=0||h<=0)return;
  batch(material,new T.BoxGeometry(w,t,h).rotateZ(Math.atan2(u[1],u[0])).translate(...p,z+h/2));
 }
 function bar(a,b,width,material){
  const p=vec(...a),q=vec(...b),v=q.clone().sub(p);
  const g=new T.CylinderGeometry(width,width,v.length(),10).applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),v.normalize()));
  batch(material,g.translate(...p.lerp(q,.5).toArray()));
 }
 const low=camera.walls==='low',top=low?.85:Infinity;
 const openings=new Map();
 for(const o of objects)if(['window','door'].includes(o.type)){
  if(!openings.has(o.wallId))openings.set(o.wallId,[]);openings.get(o.wallId).push(o);
 }
 function doorway(o,A,B,t){
  const w=len(sub(B,A)),u=unit(sub(B,A)),v=perp(u),base=dim(o,'Base'),h=Math.min(dim(o,'Height'),top-base);
  if(h<=0||w<.1)return;
  for(const p of [A,B])box(p,u,.065,t+.036,base,h,trim);
  if(!low)box(add(A,u,w/2),u,w,t+.036,base+h-.064,.065,trim);
  if(o.type==='window'){
   const n=Math.max(1,Math.min(12,Math.round(w/1.22)));
   for(let i=1;i<n;i++)box(add(A,u,i*w/n),u,.045,.085,base,h,steel);
   box(add(A,u,w/2),u,w,t+.13,base,.075,plaster);
   box(add(A,u,w/2),u,w,.028,base,h,glass);
   for(let i=0;i<n;i++)bar([...add(add(A,u,w*(i+.12)/n),v,.022),base+.1],[...add(add(A,u,w*(i+.32)/n),v,.022),base+h-.12],.015,plaster);
   return;
  }
  const kind=V.door(o).mechanism||o.doorType||'',slide=/sliding|bypass|overlap|pocket|shutter/i.test(kind);
  const two=/double$|bypass|overlap/i.test(kind),ratio=two?Math.max(.1,Math.min(.9,o.firstLeafRatio??o.doubleLeafSplit??.5)):1;
  const swing=(o.swingSide??o.swing??1)>=0?1:-1;
  for(let j=0;j<(two?2:1);j++){
   const sign=(j||!two&&o.hinge==='end')?-1:1,L=w*(j?1-ratio:ratio)-.055;
   if(L<.03)continue;
   const start=add(sign===1?A:B,u,sign*.035),ax=add([0,0],u,sign);
   const pos=(a)=>add(add(start,ax,L*Math.cos(a)),v,L*swing*Math.sin(a));
   const angle=slide?0:.48;
   const pivot=slide?add(add(start,v,(j?1:-1)*.046),u,(o.slideDirection===-1?-1:1)*(two?sign:1)*L*.17):start;
   const dir=unit(sub(pos(angle),start));
   box(add(pivot,dir,L/2),dir,L,.056,base,Math.max(.05,h-.06),leaf);
   const handle=add(pivot,dir,L-.1);
   box(handle,dir,.05,.16,base+Math.min(.99,h*.72),.063,steel);
   for(const k of [-1,1])box(add(add(handle,perp(dir),k*.083),dir,-.064),dir,.17,.033,base+Math.min(1,h*.72),.032,steel);
   if(!slide)paths.push(Array.from({length:16},(_,i)=>[...pos(i*Math.PI/30),base+.016]));
   else paths.push([[...add(pivot,dir,L*.18),base+.018],[...add(pivot,dir,L*.83),base+.018]]);
  }
 }
 // Round off sub-mm noise before union. The wall end cap closes square corner seams.
 const bodies=new Map();
 for(const w of objects.filter(o=>o.type==='wall')){
  const n=X.segments(w),t=Math.max(.115,Math.min(.4,(w.thickness||150)/1000));
  const z=dim(w,'Base'),cap=Math.min(z+dim(w,'Height'),top);
  const span=(a,b,start,end)=>{
   const u=unit(sub(b,a)),l=len(sub(b,a));
   if(l<.001)return [];
   const left=start?t/2:.003,right=end?t/2:.003;
   return rect(add(a,u,(l+right-left)/2),u,l+left+right,t);
  };
  const at=a=>local(P.wallPoint(w,a));
  const length=w.geometry==='arc'?Math.abs(rad(w.sweep)*w.radius):Math.hypot(w.b.x-w.a.x,w.b.y-w.a.y);
  if(!length||cap<=z)continue;
  const holes=(openings.get(w.id)||[]).map(o=>({o,a:Math.max(0,o.t-o.width/length/2),b:Math.min(1,o.t+o.width/length/2)}));
  for(const {o,a,b} of holes)doorway(o,at(a),at(b),t);
  const steps=[...new Set([...Array.from({length:n+1},(_,i)=>i/n),...holes.flatMap(x=>[x.a,x.b])])].sort((a,b)=>a-b);
  for(let i=1;i<steps.length;i++){
   const a=steps[i-1],b=steps[i],p=at(a),q=at(b),ring=span(p,q,a===0,b===1);
   if(!ring.length)continue;
   walls.push(ring);
   const cut=holes.find(x=>x.a<b&&x.b>a)?.o;
   if(cut){
    const bottom=dim(cut,'Base'),end=bottom+dim(cut,'Height');
    extrude([ring],z,Math.min(bottom,cap)-z,plaster);
    extrude([ring],Math.max(end,z),cap-Math.max(end,z),plaster);
   }else{
    const surface=w.architecture?.material==='glass'?glass:plaster;
    const key=[z,cap,surface.uuid].join('/');
    if(!bodies.has(key))bodies.set(key,{z,cap,surface,polys:[]});
    bodies.get(key).polys.push(ring);bands.push([p,q,t]);
   }
  }
 }
 for(const {z,cap,surface,polys} of bodies.values())for(const poly of union(polys))extrude(poly,z,cap-z,surface,.006);
 const map=new Map(view.rooms.filter(r=>r._ppkg.drawing===d).map(r=>[r._ppkg.object.id,r]));
 for(const h of d.source.spatial?.openings||[]){
  const a=rad(h.rotation||0),u=[Math.cos(a),Math.sin(a)];
  cuts.push([closed([[0,0],[h.width,0],[h.width,h.depth],[0,h.depth]].map(([x,y])=>local({x:h.x+x*u[0]-y*u[1],y:h.y+x*u[1]+y*u[0]})))]);
 }
 for(const [o,t] of review.flights){
  if(t.ground){
   cuts.push([closed(o.polygon.map(local))]);
   extrude([t.ground.map(local)],t.low/1000-.09,.09,side,.005);
  }
 }
 for(const z of PlanReview.zones(db,d)){
  const level=(review.heights.get(z.id)||0)/1000;
  if(level)extrude([z.polygon.map(local)],level-.09,.09,tread,.003);
  if(!z.stairId)targets.push({id:z.id,label:z.name,points:z.polygon.map(p=>[...local(p),level+.008])});
 }
 const clipped=p=>cuts.length?C.difference(p,...cuts):[p];
 for(const o of objects){
  if(o.type==='space'&&map.has(o.id)){
   const points=o.polygon.map(local),room=map.get(o.id);
    const level=(review.heights.get(o.spaceUuid)||0)/1000;
   if(level)extrude([points],level-.09,.09,tread,.003);
   else floors.push(points);
   for(const rings of clipped([closed(points)])){
    rooms.push({rings,room,level});
    if(selected.has(room.id)){
     extrude(rings,level+.002,.006,chosen);
     for(const ring of rings)for(let i=1;i<ring.length;i++){
      const a=ring[i-1],b=ring[i];box(add(a,sub(b,a),.5),unit(sub(b,a)),len(sub(b,a)),.085,level+.008,.012,edgeFocus);
     }
    }
   }
  }
  if(o.planNature==='column')extrude([X.feet(o).map(local)],dim(o,'Base'),Math.min(dim(o,'Height'),top),plaster);
  if(o.type!=='stair'||flights.skip.has(o))continue;
  const f=V.stair(o);if(!f)continue;
  const t=review.flights.get(o),datum=lay.z??0;
  const link=t?{startZ:datum+t.low,endZ:datum+t.high,risers:t.n,travel:"up"}:o.stairLink,linked=link&&(!!t||lay.z!=null)&&link.startZ!=null&&link.endZ!=null&&link.risers>0&&link.risers<=512;
  const n=linked?link.risers:f.count,base=linked?(Math.min(link.startZ,link.endZ)-datum)/1000:0;
  const rise=linked?Math.abs(link.endZ-link.startZ)/n/1000:0;
  const at=(a,b)=>local(f.point(a,b)),step=f.length/n;
  targets.push({id:o.id,label:'계단 '+(PlanReview.stairs(d).indexOf(o)+1),stair:true,
   points:o.polygon.map((p,i)=>[...local(p),base+((i<2)===(o.upDirection===-1)?n:1)*rise+.04])});
  // Flat tread lines when the source gives no vertical link. No guessed elevations.
  if(!linked){extrude([o.polygon.map(local)],.012,.024,tread);floors.push(o.polygon.map(local))}
  for(let i=0;i<n;i++){
   const a=i*step,b=a+step,k=o.upDirection===-1?n-i-1:i;
   if(linked)extrude([[at(0,a),at(f.width,a),at(f.width,b),at(0,b)]],base,rise*(k+1),tread,.003);
   const h=linked?base+rise*(k+1)+.003:.04;
   bar([...at(0,a),h],[...at(f.width,a),h],.013,trim);
  }
  if(!linked)continue;
  const forward=(o.upDirection!==-1)===(link.travel==='up');
  const y=forward?f.length:0,end=y+(forward?1:-1)*(link.landing||0);
  if(link.landing)extrude([[at(0,y),at(f.width,y),at(f.width,end),at(0,end)]],(link.endZ-lay.z)/1000-.135,.135,tread);
  if(camera.railPreview)for(const x of [50,f.width-50]){
   const pos=t=>[...at(x,t*f.length),base+rise*n*(o.upDirection===-1?1-t:t)+.95];
   bar(pos(0),pos(1),.035,steel);
   for(let j=0;j<=4;j++){const p=pos(j/4);bar(p,[p[0],p[1],p[2]-.95],.022,steel)}
  }
 }
 // Fill bounded wall loops to include unregistered corridors, never the bounding box.
 const slab=Math.max(.08,Math.min(.8,((lay.slab??d.source.spatial?.slab??150)+(lay.finish??d.source.spatial?.finish??0))/1000));
 const footprint=union([...union(walls).map(poly=>poly[0]),...floors]);
 for(const area of footprint)for(const poly of clipped(area)){
  extrude(poly,-slab,.98*slab,side);
  extrude(poly,-.02*slab,.02*slab,floor);
  if(camera.ceiling&&d.source.spatial?.ceiling)extrude(poly,d.source.spatial.ceiling/1000,.012,mat(0xc1dbff,{transparent:true,opacity:.24,depthWrite:false}));
 }
 // Soft occlusion strips beside walls. They fade to zero at the outer edge.
 const shade=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
 vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec2 st;void main(){gl_FragColor=vec4(.19,.12,.09,.24*pow(1.-st.y,2.)*smoothstep(0.,.05,min(st.x,1.-st.x)));}'});
 const coords=[],uv=[];
 for(const [a,b,t] of bands){
  const v=perp(unit(sub(b,a)));
  for(const k of [-1,1])for(const [x,y] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){
   coords.push(...add(x?b:a,v,k*(t/2+y*.52)),.013);uv.push(x,y);
  }
 }
 const oc=new T.BufferGeometry();oc.setAttribute('position',new T.Float32BufferAttribute(coords,3));oc.setAttribute('uv',new T.Float32BufferAttribute(uv,2));scene.add(new T.Mesh(oc,shade));
 // Depth-tested plan marks must disappear behind foreground walls.
 for(const path of paths)for(let i=1;i<path.length;i+=2)bar(path[i-1],path[i],.013,trim);

 for(const a of db.assets.filter(a=>d.operational&&a.type!=='가구'&&FacilityOps.mapped(a,d)&&visible(a))){
  const pt=X.inv(P.alignment(model,d),a.position),p=local(pt),z=(review.surface(a.position,pt)+(a.position.height??0))/1000;
  icons.push({a,p:[...p,z]});
  const angle=rad(a.position.angle||0),u=[Math.cos(angle),Math.sin(angle)];
  if(a.type==='소화기'){bar([...p,z],[...p,z+.62],.115,red);box(p,u,.24,.09,z+.62,.09,steel)}
  if(a.type==='냉난방기'){box(p,u,1,.65,z,.29,plaster);box(p,u,.84,.5,z+.29,.03,steel)}
  if(['옥내소화전','비상구','분전반'].includes(a.type))box(p,u,.7,.22,z,.82,a.type==='비상구'?green:a.type==='분전반'?trim:red);
 }
 for(const [material,b] of shapes){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.normals,3));
  const mesh=new T.Mesh(g,material);mesh.receiveShadow=true;mesh.castShadow=!material.transparent;scene.add(mesh);bounds.expandByObject(mesh);
 }
 if(bounds.isEmpty())throw Error('No solids');
 const center=bounds.getCenter(vec()),size=bounds.getSize(vec()),radius=Math.max(2,size.length()/2);
 const sky=new T.HemisphereLight(0xfffaff,0xe5d7cb,1.64);sky.position.set(0,0,1);scene.add(sky);
 const sun=new T.DirectionalLight(0xfff4e6,2.05);sun.position.copy(center).add(vec(-.65,.45,1.45).multiplyScalar(radius*2));sun.target.position.copy(center);scene.add(sun,sun.target);
 sun.castShadow=true;sun.shadow.mapSize.setScalar(innerWidth<700?1024:2048);
 sun.shadow.camera.up.set(0,0,1);Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.05,far:radius*6});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.012;sun.shadow.bias=-.00016;
 const ground=new T.Mesh(new T.PlaneGeometry(radius*5,radius*5),new T.ShadowMaterial({opacity:.075}));ground.position.set(center.x,center.y,bounds.min.z-.12);ground.receiveShadow=true;scene.add(ground);
 // Blurred footprint on a small canvas gives the plinth a soft contact shadow.
 const shadow=document.createElement('canvas');shadow.width=shadow.height=768;
 const ctx=shadow.getContext('2d'),span=radius*2.35;
 const project=([x,y])=>[384+(x-center.x)*768/span,384-(y-center.y)*768/span];
 for(const area of footprint){
  ctx.beginPath();area[0].forEach(p=>ctx.lineTo(...project(p)));ctx.closePath();
  ctx.shadowColor='#17192b';ctx.shadowBlur=14;ctx.shadowOffsetY=6;ctx.fillStyle='#17192b';ctx.fill();
 }
 const tex=new T.CanvasTexture(shadow),blur=new T.Mesh(new T.PlaneGeometry(span,span),new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.27,depthWrite:false}));
 blur.position.set(center.x,center.y,bounds.min.z-.045);scene.add(blur);

 return {scene,center,radius,bounds,rooms,icons,targets,paths,sun};
}
let renderer,canvas,cache,blocked=false;
function clear(){
 if(canvas)canvas.hidden=true;
 if(cache){
  cache.scene.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()});
  cache.sun.shadow.dispose();cache=null;
  renderer.renderLists.dispose();
 }
}
function draw(args){
 if(blocked||!T||!C)return null;
 const {camera:c,drawing:d,selected,selectedAsset,db,visible}=args;
 const host=document.getElementById('mapCanvas');
 if(!renderer){
  canvas=document.createElement('canvas');canvas.id='cutaway';canvas.setAttribute('aria-hidden','true');canvas.hidden=true;
  const context=canvas.getContext('webgl2',{antialias:true,alpha:true});
  if(!context){blocked=true;return null}
  renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  host.prepend(canvas);
  canvas.addEventListener('webglcontextlost',()=>{blocked=true;clear();renderMap()});
  canvas.addEventListener('webglcontextrestored',()=>{blocked=false;renderMap()});
 }
 const sig=JSON.stringify([c.walls,c.ceiling,c.railPreview,selected.size?window.FMIdentity?.accentHex:null,[...selected],X.layout(db,d),db.assets.filter(visible).map(a=>[a.id,a.type,a.status,a.position])]);
 if(!cache||cache.d!==d||cache.sig!==sig||cache.db!==db){
  clear();cache={...build(args),sig,d,db};renderer.shadowMap.needsUpdate=true;
 }
 const {scene,center,radius,bounds,rooms,icons,targets}=cache;
 const W=host.clientWidth,H=host.clientHeight;if(!W||!H)return null;
 const res=Math.min(2,Math.max(1,devicePixelRatio),2400/Math.max(W,H));
 if(canvas.width!==Math.floor(W*res)||canvas.height!==Math.floor(H*res))renderer.setSize(W*res,H*res,false);
 canvas.hidden=false;
 const az=rad(c.yaw),el=rad(c.pitch),aspect=W/H;
 const eye=vec(-Math.sin(az)*Math.cos(el),-Math.cos(az)*Math.cos(el),Math.sin(el));
 // The eye stays 4.8 radii from the centre even when zooming. Keep
 // depth precision high enough to resolve millimetre floor overlays.
 const cam=c.perspective?new T.PerspectiveCamera(32,aspect,radius, radius*11):new T.OrthographicCamera(-aspect,aspect,1,-1,.01,radius*11);
 cam.position.copy(center).addScaledVector(eye,4.8*radius);
 cam.up.set(Math.sin(az)*Math.sin(el),Math.cos(az)*Math.sin(el),Math.cos(el));
 cam.lookAt(center);cam.updateMatrixWorld();
 const box=new T.Box3();
 for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])box.expandByPoint(vec(x,y,z).project(cam));
 const size=box.getSize(vec()),mid=box.getCenter(vec()),s=Math.min(W/1000,H/700);
 const bar=document.getElementById('sceneBar'),margin=Math.min(H*.38,bar.offsetHeight+parseFloat(getComputedStyle(bar).bottom)+6);
 const fit=Math.min(1.83/size.x,1.83*(H-margin-50)/H/size.y);
 cam.zoom=c.zoom*Math.max(.01,fit);cam.updateProjectionMatrix();
 const dx=c.x*s*2/W-mid.x*cam.zoom,dy=((margin-50)*.78-c.y*s*2)/H-mid.y*cam.zoom;
 const m=cam.projectionMatrix.elements;
 if(c.perspective){m[8]-=dx;m[9]-=dy}else{m[12]+=dx;m[13]+=dy}
 cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
 renderer.render(scene,cam);
 function project(p){
  const v=vec(...p).project(cam);
  return [500+v.x*W/(2*s),350-v.y*H/(2*s)].map(x=>+x.toFixed(2));
 }
 const points=a=>a.map(p=>project(p).join(',')).join(' ');
 let pin='';
 const marked=new Set();
 const hit=rooms.map(({room,rings,level})=>{
  const ring=rings[0].map(p=>[...p,level+.006]);
  if(selected.has(room.id)&&!marked.has(room.id)){
   marked.add(room.id);
   const point=pinPoint(rings);
   const [x,y]=project([...point,level+.02]);
   pin+='<g class="spacePin" transform="translate('+x+' '+y+')" pointer-events="none"><ellipse rx="12" ry="5" fill="var(--accent)" opacity=".36"/><path fill="var(--accent)" stroke="var(--on)" stroke-width="1.7" d="M0 0Q-14 -17 -14 -24a14 14 0 0 1 28 0Q14 -17 0 0"/><circle cy="-24" r="5" fill="var(--on)"/></g>';
  }
  const attrs=' data-scene-room="'+esc(room.id)+'" tabindex="0" role="button" aria-label="'+esc(room.name||room._ppkg.object.name)+'"';
  return rings.length===1?'<polygon'+attrs+' points="'+points(ring)+'"/>':'<path'+attrs+' fill-rule="evenodd" d="'+rings.map(r=>'M'+points(r.map(p=>[...p,level+.006]))+'Z').join('')+'"/>';
 }).join('');
 return '<g data-scene-floor="'+esc(d.id)+'" data-render="depth"><g fill="transparent">'+hit+'</g>'+targets.map(t=>PlanDesk.shape(t,points(t.points))).join('')+pin+icons.map(({p,a})=>FacilityOps.marker(a,project(p),selectedAsset===a.id)).join('')+'</g>';
}
window.FMDepth={clear,render(args){
 try{return draw(args)}catch(e){console.warn('입체 기본 보기 사용',e.message);clear();return null}
}};
})();
