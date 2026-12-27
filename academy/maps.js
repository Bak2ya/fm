/* The A/B footprints use the shared site frame. The rest is a fictional landscape.
   All coordinates in the campus illustration are metres. */
function campusArt(count,selected){
 const P=(x,y,z=0)=>[302+6.1*x+2.24*y,324+1.21*x-3.38*y-5.4*z]
 const pts=v=>v.map(a=>P(...a).map(i=>i.toFixed(1)).join(',')).join(' ')
 const poly=(v,color,stroke='none',w=.7)=>'<polygon points="'+pts(v)+'" fill="'+color+'" stroke="'+stroke+'" stroke-width="'+w+'" stroke-linejoin="round"/>'
 const rect=(x,y,a,b,c,z=0)=>poly([[x,y,z],[x+a,y,z],[x+a,y+b,z],[x,y+b,z]],c)
 function cub(x,y,w,l,z,u,colors=['#faf9f6','#c2cfdb','#e1edf4']){
  const a=x+w,b=y+l
  return poly([[x,y,z],[a,y,z],[a,y,u],[x,y,u]],colors[1])+poly([[x,y,z],[x,b,z],[x,b,u],[x,y,u]],colors[2])+rect(x,y,w,l,colors[0],u)
 }
 const park='#a6d3b1',chalk='#fdfbf2',glass=['#88b1d4','#4b789e','#6893bd'],roof=['#edf3fb','#91a8bb','#c6d4de']
 const path=(v,c,w)=>'<polyline points="'+pts(v)+'" fill="none" stroke="'+c+'" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+w+'"/>'
 let s='<svg class="campusArt" viewBox="0 35 904 470" aria-label="피에니 아카데미 캠퍼스" role="group"><defs><radialGradient id="leaf" cx=".3" cy=".2" r=".84"><stop stop-color="#a5d69e"/><stop offset="1" stop-color="#41936e"/></radialGradient><linearGradient id="field" x2=".2" y2="1"><stop stop-color="#ccdfc8"/><stop offset="1" stop-color="#aed3bd"/></linearGradient></defs>'
 s+='<g class="ground">'+poly([[-38,-12],[-38,47],[-32,52],[67,52],[72,47],[72,-18],[66,-23],[-23,-23]],'url(#field)')
 for(const a of [[[-35,4],[-35,49],[69,49],[69,-15],[66,-19],[-21,-19],[-35,-9],[-35,4]],[[-36,-5],[69,-5]],[[29,-19],[29,50]],[[-35,24],[69,24]]]){
 s+=path(a,'#f3f1e9',28)+path(a,'#b5c4cc',19)+path(a,'#f6f7ed',1).replace('polyline','polyline stroke-dasharray="9 6"')
 }
 for(const [x,y,w,l] of [[4,30,4,18],[10,13,4,14],[-20,15,22,3],[50,10,4,24],[12,-20,3,22],[43,-19,4,16],[-25,-5,4,15]])s+=rect(x,y,w,l,chalk)
 s+=rect(-10,28,34,2,chalk)+rect(-12,30,8,15,'#8fbf9b')+rect(-11,31,6,12,'#78aab5')+rect(-10.8,31.4,5.6,11.2,'#84bdc6')
 s+=rect(32,-16,31,7,'#9bafba')
 for(let x=32;x<63;x+=3.1)s+=rect(x,-16,.13,6,'#ecf0f2')
 for(let i of [0,1,3,6,8]){
  const x=32.5+i*3.1
  s+=cub(x,-15.5,2,4.8,0,.8,[i%2?'#6997c5':'#fcfcf7','#6c7d92','#688092'])+cub(x+.14,-14.8,1.72,2.7,.8,1.45,[i%2?'#4a78ae':'#f9fbfd','#5c7b90','#466789'])
 }
 s+='</g>'
 const tree=(x,y,j)=>{
   const [cx,cy]=P(x,y),r=5+((j*71)%45)/10
   return '<g transform="translate('+cx+' '+cy+')" class="tree"><ellipse cx="3" rx="'+(r+2)+'" ry="'+r*.55+'" fill="#23634e" opacity=".17"/><path d="M0 0V-11" stroke="#735842" stroke-width="2.4"/><ellipse cy="-12" rx="'+r+'" ry="'+(r+(j%3)*2)+'" fill="url(#leaf)"/></g>'
 }
 for(const [a,b,dx,dy,n] of [[-31,33,4,0,5],[-31,38,4,0,5],[33,47,4,0,8],[-36,1,4,0,7],[35,18,4,0,7],[-11,18,4.4,0,8],[35,1,0,4.5,4],[-7,-14,3,0,6],[19,-15,3,0,3],[63,26,0,4,5]])for(let i=0;i<n;i++)s+=tree(a+dx*i,b+dy*i,i)
 for(const k of ['hall','main','annex','academy','library','yard']){
   const [code,name,,floors,x,y,w,l]=campusSites[k],z=floors*3.55+(k==='academy'?.6:0)
   const value=count(k),[tx,ty]=P(x+w/2,y+l*.6,z)
   const c=k==='yard'?[tx,ty+18]:[tx,ty-24]
   const focus=selected===k
   s+='<g class="footprint '+(focus?'isOn':'')+'" tabindex="0" role="button" data-site="'+k+'" aria-label="'+name+' '+value.num+'건"><title>'+name+' · '+value.num+'건</title>'+rect(x-2,y-2,w+4,l+4,'transparent').replace('polygon','polygon class="zone"')
   if(floors){
    s+=rect(x+1,y-.8,w+2,l,'#50726838')+cub(x-.6,y-.6,w+1.2,l+1.2,0,.8)+cub(x,y,w,l,.8,z,['#e4ebf1','#d5d9dd','#ede7dc'])
    for(let i=0;i<floors;i++){
     const a=1.1+3.55*i
     for(let j=1.2;j<w-1.8;j+=2.95)s+=cub(x+j,y-.15,2,.18,a,a+1.85,glass)
     for(let j=1;j<l-1.9;j+=3.1)s+=cub(x-.15,y+j,.16,2.1,a,a+1.9,glass)
     s+=cub(x-.2,y-.35,w+.45,l+.5,a+2.12,a+2.58,['#fdfbf4','#f9f6ee','#fffcf6'])
    }
    s+=cub(x-.55,y-.5,w+1.1,l+1,z,z+.6,roof)+rect(x+.48,y+.6,w-1,l-1,'#c6d4df',z+.63)
    const cap=k==='hall'?['#91acca','#617e9a','#b8cbdf']:['#fffffb','#bdc8d4','#dfe5eb']
    s+=cub(x+1.1,y+1.4,w*.43,l-3,z+.65,z+1,cap)+cub(x+w*.66,y+l*.5,w*.22,l*.32,z+.62,z+2.21,cap)
    for(let j=0;j<3;j++)s+=cub(x+w*.54+j*2.25,y+1.7,1.7,2.4,z+.7,z+1.4,roof)
    const a=x+w*.5-2.3
    s+=cub(a,y-1,4.6,1,.6,3.75,glass)+cub(a-.6,y-2,5.8,2.3,3.7,4.15,['#fffaf1','#b28b64','#e7b876'])
    if(k==='academy')s+=cub(x+2,y-.5,2.5,.7,.7,z+.3,['#7aaafa','#3377c7','#5f97e3'])
   }
   s+='<g class="campusPin" transform="translate('+c.join(' ')+')"><rect x="-48" y="-16" width="96" height="32" rx="12"/><text x="-10" y="5" text-anchor="middle">'+name+'</text>'+(value.num?'<circle class="pinFill '+value.tone+'" cx="32" r="12"/><text x="32" y="4.5" text-anchor="middle" class="pinCount">'+value.num+'</text>':'')+'</g></g>'
 }
 for(const [x,y] of [[-28,0],[-12,3],[-3,1],[3,-10],[10,-10],[64,1],[68,3],[-17,-15],[23,-10]])s+=tree(x,y,2)
 return s+'</svg>'
}
function alignedParts(data,frame){
 const src=data.doc.buildings.find(b=>b.id===frame.building).drawings.find(q=>q.id===frame.drawing)
 const fix=p=>({x:p.x+src.viewAlignment.x,y:p.y+src.viewAlignment.y})
 const walls=src.objects.filter(o=>o.type==='wall').map(w=>{
  const a=fix(w.a),b=fix(w.b),dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)
  const apertures=src.objects.filter(o=>o.wallId===w.id&&['window','door'].includes(o.type)).map(o=>({...o,lo:o.t*L-o.width/2,hi:o.t*L+o.width/2})).sort((a,b)=>a.lo-b.lo)
  return {a,b,L,thickness:w.thickness,apertures,at:u=>({x:a.x+u*dx/L,y:a.y+u*dy/L})}
 })
 const my=x=>x.drawing===frame.drawing
 const rooms=data.scene.rooms.filter(my)
 const cuts=data.scene.holes.filter(my).map(o=>{
  if(o.polygon)return o.polygon
  const {x,y,width:w,depth:d}=o.cut
  return [{x,y},{x:x+w,y},{x:x+w,y:y+d},{x,y:y+d}].map(fix)
 })
 return {walls,cuts,rooms,surfaces:data.scene.surfaces.filter(my),flights:data.scene.flights.filter(my),station:data.scene.shafts[0].stations.find(my)}
}
const centroid=ps=>({x:ps.reduce((a,p)=>a+p.x,0)/ps.length,y:ps.reduce((a,p)=>a+p.y,0)/ps.length})
function floorArt(data,frame,count,focus,tour){
 const {walls,rooms,flights,surfaces,station}=alignedParts(data,frame)
 const pts=p=>p.map(q=>q.x+','+(-q.y)).join(' ')
 const line=(a,b,cl,w)=>'<polyline points="'+pts([a,b])+'" class="'+cl+'" stroke-width="'+w+'"/>'
 const annex=frame.building==='annex'
 let svg='<svg viewBox="'+(annex?'-900 -13200 25800 14300':'-950 -16000 37900 19700')+'" class="floorArt" aria-label="층별 평면도" role="group">'
 const small=matchMedia('(max-width: 680px)').matches
 let labels=''
 for(const r of rooms){
  const p=centroid(r.polygon),v=count(r.uuid),ev=station&&r.noFloor&&!r.below
  let f=Math.min(small&&!annex?1010:650,Math.max(small?545:387,(Math.max(...r.polygon.map(q=>q.x))-Math.min(...r.polygon.map(q=>q.x)))/(r.name.length+(small?.2:1.6))))
  const name=ev?'EV':r.name,key=ev?'data-ev="ev-01"':'data-room="'+r.uuid+'"'
  svg+='<g role="button" tabindex="0" '+key+' aria-label="'+name+' '+v.num+'건" class="area '+(r.uuid===focus?'isOn':'')+(r.noFloor?' void':'')+'" '+(tour===r.uuid?'id="room103"':'')+'><title>'+r.name+'</title><polygon points="'+pts(r.polygon)+'"/></g>'
  const ty=r.name==='계단실'?p.y+2190:r.name==='교구창고'||r.name==='전산창고'||r.name==='자료실'?p.y+730:p.y
  labels+='<g transform="translate('+p.x+' '+(-ty)+')"><text dy=".34em" font-size="'+f+'" text-anchor="middle">'+name+'</text>'
  if(v.num){
    const dx=Math.min(3350, Math.max(...r.polygon.map(q=>q.x))-p.x-716)
    const dy=Math.max(-2050,Math.min(...r.polygon.map(q=>-q.y))+ty+785)
    labels+='<g transform="translate('+(ev?900:dx)+' '+(r.name==='계단실'?1500:ev?-900:dy)+')"><rect x="-625" y="-530" width="1250" height="1060" rx="515" class="pinFill '+v.tone+'"/><text class="pinCount" font-size="635" y="219" text-anchor="middle">'+(v.num===1&&v.tone==='red'?'!':v.num)+'</text></g>'
  }
  labels+='</g>'
 }
 svg+='<g pointer-events="none">'
 for(const s of surfaces)svg+='<polygon points="'+pts(s.polygon.map(e=>e.point))+'" class="'+s.kind+'"/>'
 for(const f of flights){
  const [a,b,c,d]=f.polygon
  svg+='<polygon points="'+pts(f.polygon)+'" class="stair"/>'
  for(let j=1;j<f.risers;j++)svg+=line({...a,y:a.y+(d.y-a.y)*j/f.risers},{...b,y:b.y+(c.y-b.y)*j/f.risers},'thin',40)
 }
 for(const w of walls){
  svg+=line(w.a,w.b,'boundary',w.thickness||175)
  for(const o of w.apertures){
    const a=w.at(o.lo),b=w.at(o.hi)
    svg+=line(a,b,'opening',250)
    if(o.type==='window')svg+=line(a,b,'window',100)
    else if(o.doorType==='slidingDouble')svg+=line(a,b,'window',85)
    else if(o.doorType==='hingedDouble'){
      const u=o.swingSide||1,mid=w.at((o.lo+o.hi)/2)
      for(const q of [a,b]){
        const far={x:q.x-(b.y-a.y)*u/2,y:q.y+(b.x-a.x)*u/2}
        svg+=line(q,far,'thin',64)+'<path class="thin" stroke-width="33" d="M'+far.x+' '+(-far.y)+'Q'+(far.x+mid.x-q.x)+' '+(-(far.y+mid.y-q.y))+' '+mid.x+' '+(-mid.y)+'"/>'
      }
    }
    else{
     const q=o.hinge==='end'?b:a,r=q===a?b:a,u=o.swingSide||1
     const far={x:q.x-(b.y-a.y)*u,y:q.y+(b.x-a.x)*u}
     svg+=line(q,far,'thin',70)+'<path class="thin" stroke-width="33" d="M'+far.x+' '+(-far.y)+'Q'+(far.x+r.x-q.x)+' '+(-(far.y+r.y-q.y))+' '+r.x+' '+(-r.y)+'"/>'
    }
  }
 }
 if(station)svg+=line(...station.doorEdge,'window',160)
 return svg+labels+'</g></svg>'
}
