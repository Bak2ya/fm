/* Plan in metres, +Y local north, +Z up. The display-only gap is never written into Z. */
function scene149(host,data,building,state,count,select){
 const T=THREE,c=new T.Scene(),root=new T.Group(),canvas=host.canvas149||document.createElement('canvas')
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:true})||canvas.getContext('webgl',{antialias:true,alpha:true})
 if(!gl)throw Error('3D 표시를 사용할 수 없어 2D로 열었어요.')
 const render=host.renderer149||new T.WebGLRenderer({canvas,context:gl,antialias:true,alpha:true});host.renderer149=render;host.canvas149=canvas
 const labels=document.createElement('div')
 labels.className='markers';host.replaceChildren(canvas,labels)
 c.add(root,new T.HemisphereLight(0xfffcf0,0xc3dcff,1.78))
 const sun=new T.DirectionalLight(0xfff5ea,2.03)
 sun.position.set(-12,-24,45);c.add(sun)
 const cam=state.perspective?new T.PerspectiveCamera(31,1,.01,550):new T.OrthographicCamera(-30,30,30,-30,.01,550)
 cam.up.set(0,0,1)
 const both=building==='both'
 const controls=[],targets=[]
 let layer
 const dark=['dark','black'].includes(document.documentElement.dataset.theme)
 const pen=dark?0x58748f:0x6a8597
 function add(geometry,tint,alpha=1,key='',outline=false){
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color:tint,side:T.DoubleSide,roughness:.95,transparent:alpha<1,opacity:alpha,depthWrite:alpha>=1,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}))
  layer.add(mesh)
  if(key){mesh.userData.ref=key;targets.push(mesh)}
  if(outline&&alpha>.1)mesh.add(new T.LineSegments(new T.EdgesGeometry(geometry),new T.LineBasicMaterial({color:pen,transparent:true,opacity:.45*alpha})))
  return mesh
 }
 function block(x,y,z,w,l,h,col,alpha,key='',edge=false){
   if(w<=0||l<=0||h<=0)return
   const box=add(new T.BoxGeometry(w,l,h),col,alpha,key,edge)
   box.position.set(x,y,z);return box
 }
 function marker(p,n,key,v,code=''){
   const el=document.createElement('button')
   el.dataset[code==='site'?'site':code?'ev':'room']=key
   el.className='mapLabel '+(code==='site'?'siteTag':code?'ev':(key===state.focus?'isOn':''))
   el.textContent=n
   if(v?.num)el.innerHTML+='<span class="pinFill '+v.tone+'">'+(v.tone==='red'&&v.num===1?'!':v.num)+'</span>'
   labels.append(el);controls.push({p,el})
 }
 // Each building keeps its own local elevation. Apply the shared site transform once.
 for(const buildingDoc of data.doc.buildings.filter(b=>both||b.id===building)){
 const site=buildingDoc.id,base=buildingDoc.site
 layer=new T.Group()
 layer.position.set(base.x*.001,base.y*.001,base.z*.001)
 layer.rotation.z=base.rotation*Math.PI/180
 root.add(layer)
 const labelStart=controls.length
 const frames=data.scene.current.filter(f=>f.building===site),multi=(state.multi||both)&&frames.length>1
 const storeys=frames.filter((x,i)=>both||multi||i+1===state.floor)
 const gap=multi&&!both?state.gap:50
 const lift=data.scene.shafts[0],arch=data.doc.buildings.find(b=>b.id===site).architecture
 const offset=i=>gap<=50?(gap/50-1)*frames[i].z*.001:(gap-50)*.22*i
 for(const f of storeys){
  const i=frames.indexOf(f),current=i+1===state.floor
  const diff=offset(i)+(gap<1?i*.002:0)
  const z=f.z*.001+diff,opacity=current||both?1:state.opacity/100
  const {rooms,cuts,flights,walls,station,surfaces}=alignedParts(data,f)
  const ring=s=>[s.map(p=>[p.x*.001,p.y*.001])]
  for(const r of rooms){
   if(r.noFloor&&r.below)continue
   let polygons=cuts.length?polygonClipping.difference(ring(r.polygon),...cuts.map(ring)):[ring(r.polygon)]
   for(const polygon of polygons){
    const pts=arr=>arr.map(x=>new T.Vector2(...x))
    const shape=new T.Shape(pts(polygon[0]))
    shape.holes=polygon.slice(1).map(q=>new T.Path(pts(q)))
    const g=new T.ExtrudeGeometry(shape,{depth:.13,bevelEnabled:false})
    const alpha=state.noSlab||(state.hideOthers&&!current)?0:opacity
    const floor=add(g,r.uuid===state.focus?0x76bbff:current?0xd4e6f1:0xcad6dd,alpha,alpha>0?r.uuid:'',true)
    floor.position.z=(r.base??f.z)*.001+diff-.13;floor.visible=alpha>0
   }
   if(r.noFloor)continue
   const p=centroid(r.polygon),v=count(r.uuid)
   if(!both&&state.labels&&(current||v.num&&!multi)&&(v.num||state.focus===r.uuid||!multi))marker(new T.Vector3(p.x*.001,p.y*.001,z+.85),r.name,r.uuid,v)
  }
  for(const w of walls){
   const angle=Math.atan2(w.b.y-w.a.y,w.b.x-w.a.x)
   const high=(state.customHeight?state.wallHeight:arch.wallHeight)*.001
   function panel(a,b,base,top,color,thickness=w.thickness||190,alpha=state.wallOpacity/100){
    const ht=Math.min(high,top)-base
    if(ht<=0||b-a<=.5||!alpha)return
    const pos=w.at((a+b)/2)
    const mesh=block(pos.x*.001,pos.y*.001,z+base+ht/2,(b-a)*.001,thickness*.001,ht,color,alpha*opacity,'',true)
    if(mesh)mesh.rotation.z=angle
   }
   let u=0
   for(const q of w.apertures){
    panel(u,q.lo,0,high,0xf3efe6)
    if(q.type==='window'){
     const base=arch.windowBase*.001,top=base+arch.windowHeight*.001
     panel(q.lo,q.hi,0,base,0xe1e7ea);panel(q.lo,q.hi,base,top,0x6bb1d5,60,.6*state.wallOpacity/100)
    }else if(!state.openDoor)panel(q.lo,q.hi,0,arch.doorHeight*.001,q.doorType==='slidingDouble'?0x6087ad:0xbf996a,72)
    panel(q.lo,q.hi,(q.type==='window'?arch.windowBase+arch.windowHeight:arch.doorHeight)*.001,high,0xe1e7ea)
    u=q.hi
   }
   panel(u,w.L,0,high,0xf3efe6)
  }
  for(const a of flights){
    const [p,q,,w]=a.polygon,n=a.risers,t=(a.to-a.from)/n*.001,l=(w.y-p.y)/n
    for(let j=0;j<n;j++)block((p.x+q.x)/2000,(p.y+(a.upDirection===1?j+.5:n-j-.5)*l)*.001,a.from*.001+diff+(j+.5)*t,(q.x-p.x)*.001,l*.001,t,0x85aabc,opacity,'',true)
  }
  for(const a of surfaces){
    const points=a.polygon.map(v=>new T.Vector3(v.point.x*.001,v.point.y*.001,(v.siteZ-f.siteZ+f.z)*.001+diff))
    const g=new T.BufferGeometry().setFromPoints(points);g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals()
    add(g,a.kind==='ramp'?0x6cbeb1:0x96adc1,opacity,'',true)
  }
  if(station?.stop){
    const [a,b]=station.doorEdge
    for(const k of [1,3])block((a.x+(b.x-a.x)*k/4)*.001,a.y*.001-.04,z+1.12,(b.x-a.x)*.00049,.12,2.24,0x457abd,opacity,'ev-01',true)
    if(!both&&current&&state.labels)marker(new T.Vector3(station.center.x*.001,station.center.y*.001,z+2.5),'EV-01','ev-01',null,'ev')
  }
 }
 if(site==='academy'){
  const lo=multi?lift.bottom*.001:storeys[0].z*.001-(lift.stations[state.floor-1].pit??0)*.001
  const hi=multi?lift.top*.001+offset(2):storeys[0].z*.001+(lift.stations[state.floor-1].overhead??arch.floorHeight)*.001
  const {center,polygon:[p,q,r]}=lift.stations[0]
  block(center.x*.001,center.y*.001,(hi+lo)/2,(q.x-p.x)*.001,(r.y-p.y)*.001,hi-lo,0x228af7,.24,'ev-01',true)
  for(const a of lift.stations[0].polygon)block(a.x*.001,a.y*.001,(hi+lo)/2,.08,.08,hi-lo,0x307ed8,.94,'ev-01')
 }
 if(both&&state.labels){
   const [,name,,,,,w,l]=campusSites[site]
   marker(new T.Vector3(w/2,l/2,frames.at(-1).z*.001+arch.wallHeight*.001+2.4),name+(base.z?' +'+base.z:' 0')+' mm',site,count(site),'site')
 }
 layer.updateMatrix()
 for(const {p} of controls.slice(labelStart))p.applyMatrix4(layer.matrix)
 }
 if(both&&!state.noSlab){
  layer=root
  const ground=data.doc.buildings[0].site
  const level=(ground.z+ground.groundZ)*.001
  // Offset the reference surface to keep it below the floor slab.
  block(33.9,5.4,level-.24,75,26,.18,dark?0x394b56:0xcee3d7,1,'',true)
 }
 render.setPixelRatio(Math.min(devicePixelRatio||1,2))
 const bounds=new T.Box3().setFromObject(root),center=bounds.getCenter(new T.Vector3())
 let width,height
 function draw(){
  width=host.clientWidth;height=host.clientHeight
  if(!width||!height)return
  if(canvas.clientWidth!==width||canvas.clientHeight!==height||!canvas.style.width)render.setSize(width,height)
  const t=state.turn,v=state.tilt,aspect=width/height
  const size=bounds.getSize(new T.Vector3())
  const rw=(Math.abs(Math.cos(t))*size.x+Math.abs(Math.sin(t))*size.y)
  const rh=(Math.abs(Math.sin(t))*size.x+Math.abs(Math.cos(t))*size.y)*Math.sin(v)+size.z*Math.cos(v)
  const fit=getComputedStyle(host)
  const inset=k=>parseFloat(fit.getPropertyValue('--fit-'+k))||0
  const left=inset('left'),right=inset('right'),top=inset('top'),bottom=inset('bottom')
  const scale=Math.max(rw*height/Math.max(1,width-left-right),rh*height/Math.max(1,height-top-bottom))*1.15/state.zoom
  const radius=state.perspective?Math.max(scale*1.95+8,size.length()*.7):105
  cam.position.set(center.x+Math.sin(t)*Math.cos(v)*radius,center.y-Math.cos(t)*Math.cos(v)*radius,center.z+Math.sin(v)*radius)
  cam.lookAt(center);cam.updateMatrixWorld()
  if(state.perspective)cam.aspect=aspect
  else Object.assign(cam,{left:-scale*aspect/2,right:scale*aspect/2,top:scale/2,bottom:-scale/2})
  cam.setViewOffset(width,height,-state.x-(left-right)/2,-state.y-(top-bottom)/2,width,height);cam.updateProjectionMatrix()
  render.render(c,cam)
  const placed=[]
  for(const {p,el} of [...controls].sort((a,b)=>Number(!!b.el.dataset.ev)-Number(!!a.el.dataset.ev)||Number(b.el.classList.contains('isOn'))-Number(a.el.classList.contains('isOn')))){
   el.hidden=false
   const a=p.clone().project(cam)
   el.style.left=(a.x+1)*width/2+'px';el.style.top=(1-a.y)*height/2+'px'
   const rect=el.getBoundingClientRect()
   if(placed.some(q=>q.left<rect.right+3&&q.right>rect.left-3&&q.top<rect.bottom+3&&q.bottom>rect.top-3))el.hidden=true
   else placed.push(rect)
  }
 }
 const observer=new ResizeObserver(draw);observer.observe(host);draw()
 return {host,draw,hit(x,y){
   const rect=canvas.getBoundingClientRect(),ray=new T.Raycaster()
   ray.setFromCamera({x:2*(x-rect.left)/width-1,y:1-2*(y-rect.top)/height},cam)
   const ref=ray.intersectObjects(targets,false)[0]?.object.userData.ref
   if(ref)select(ref)
 },close(keep=false){observer.disconnect();root.traverse(obj=>{obj.geometry?.dispose();obj.material?.dispose()});if(!keep){render.dispose();render.forceContextLoss();host.renderer149=null;host.canvas149=null}}}
}
