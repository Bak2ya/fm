/* Fixed fixtures only. The browser never resolves user-supplied paths. */
const campusKey='pieni-academy-v2',oldKey='pieni-academy-v1'
const sampleNames={[campusKey]:'준공본',renovation:'변경 이력','partial-2f':'교육관 2층',annex:'실습관', [oldKey]:'공사 전'}
async function receive149(key,bytes){
 if(!Object.hasOwn(packed149,key))throw Error('준비된 예제만 열 수 있어요.')
 const [hash,data]=packed149[key]
 bytes??=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
 if(bytes.length>1200000)throw Error('예제 파일의 크기가 달라요.')
 const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
 if(hash!==actual)throw Error('파일이 원본과 달라요. 현재 작업을 유지했어요.')
 const doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
 await FacilityPpkgVersions.verify(doc)
 const P=FacilityPpkg,ops=Object.fromEntries(doc.drawingModel.versions.filter(v=>v.current&&!v.planned).map(v=>[P.key(doc.packageId,v.levelId),{drawingId:P.key(doc.packageId,v.drawingId,doc.packageRevision)}]))
 const model=P.makeModel([{name:key,document:doc}],ops)
 const scene=key===oldKey?null:projectCampus(doc)
 if(scene&&scene.current.length!==Object.keys(ops).length)throw Error('현재 도면과 참조 도면을 확인하세요.')
 return {key,doc,scene,size:model.drawings.size,hash,ops}
}
function merge149(prior,packet,building){
 const {doc,scene}=packet
 if(doc.packageId!==prior.packageId||(!scene?.partial&&!building))throw Error('같은 계보의 부분 도면을 선택하세요.')
 const ids=building?scene.current.filter(s=>s.building===building).map(s=>s.drawing):doc.scope.requestedDrawingIds, picks=scene.current.filter(s=>ids.includes(s.drawing))
 if(!picks.length||picks.length!==ids.length)throw Error('요청한 도면이 누락됐어요.')
 const next=new Map(prior.drawings)
 for(const s of picks){
   const old=next.get(s.level),fingerprint=doc.drawingModel.records[s.drawing].fingerprint
   if(old&&(old.fingerprint!==fingerprint||old.drawing!==s.drawing))throw Error('다른 버전은 사용자 검토가 필요해요.')
   next.set(s.level,{...s,fingerprint})
 }
 return {...prior,drawings:next,added:next.size-prior.drawings.size,refs:scene.current.length-picks.length,dupes:picks.length-(next.size-prior.drawings.size)}
}
async function load149(){
 const samples=Object.fromEntries(await Promise.all(Object.keys(sampleNames).map(async k=>[k,await receive149(k)])))
 const {doc,scene}=samples[campusKey],historical=samples.renovation
 if(scene.rooms.length!==38||!scene.shafts[0]?.complete||scene.current.length!==4||scene.warnings.length||historical.size!==10)throw Error('공간 또는 승강로 검증에 실패했어요.')
 for(const r of scene.rooms){
  const a=historical.scene.rooms.find(q=>q.uuid===r.uuid&&q.building===r.building&&r.level===q.level)
  if(!a||JSON.stringify(a.polygon)!==JSON.stringify(r.polygon))throw Error('공사 이력의 연결 대상을 다시 확인하세요.')
 }
 return {samples,doc,scene,history:historical.doc}
}
const campusSites={
 academy:['A','교육관','강의실과 행정실',3,0,0,36,15],
 annex:['B','실습관','공동 실습실과 준비실',1,43.8,1.2,24,12],
 main:['C','대학본관','교무처와 대회의실',4,-4,34,27,13],
 hall:['D','강당','공연장과 무대',2,37,33,22,14],
 library:['E','도서관','열람실과 서고',3,-34,7,18,22],
 yard:['F','외부 공간','주차장과 중앙 정원',0,28,-14,31,8]
}
function buildTrial(data){
 const {extras:X,trial:t}=makeAcademy()
 const {scene,history}=data
 const links=history.drawingModel.lineage
 // Explicit equipment schedule for this data set. No name or polygon matching.
 const schedule=['ea870204-69ac-4cbd-a902-000000000003','ea870204-69ac-4cbd-a902-000000000007','ea870204-69ac-4cbd-a902-000000000011']
 for(const b of data.doc.buildings){
   const space=scene.rooms.filter(x=>x.building===b.id).flatMap(x=>x.polygon)
   campusSites[b.id].splice(4,4,b.site.x/1000,b.site.y/1000,Math.max(...space.map(x=>x.x))/1000,Math.max(...space.map(x=>x.y))/1000)
 }
 const when=n=>new Date(Date.parse(X.today+'T10:00:00+09:00')+n*86400000).toISOString().slice(0,10)
 const record=o=>t.records.push({...o,rev:0,initial:{...o,rev:0}})
 const ids=new Set(scene.rooms.map(s=>s.uuid))
 X.pending=links.map(a=>({old:a.parents[0],kids:a.children}))
 X.log=[];X.visit={};X.held={};X.notes={};X.liftIds=[]
 for(const x of X.rooms){
  x.site='academy'
  x.old=!ids.has(x.id)
  if(x.old){
    const s=t.records.find(a=>a.id===x.id)
    s.label+=' · 공사 전';s.used=false
    const venue=t.venues.find(a=>a.id===x.id)
    if(venue)venue.label=s.label
  }
 }
 function addRoom(x){
  X.rooms.push(x)
  const label=campusSites[x.site][1]+' '+(x.floor?x.floor+'층 ':'')+x.name
  record({id:x.id,label,kind:'room',usage:x.usage||x.name,used:!x.noFloor,department:x.dept||'시설팀'})
  X.access[x.id]={method:'시설팀 관리',level:'담당자 확인',note:'시설팀에 출입 신청',code:'DEMO-'+x.id.slice(-4)}
 }
 function asset(x,id,category,field,problem,critical=false){
  const qr=id.toUpperCase(),label=campusSites[x.site][1]+' '+(x.floor?x.floor+'층 ':'')+x.name+' · '+category
  record({id,qr,category,field,label,location:x.id,kind:'asset',status:problem?'점검 필요':'사용'})
  X.assets[id]={field,installed:when(-92),maker:field==='전기'?'햇솔전기':'온결기전',model:qr+'-M',next:when(7)}
  X.checks.push({id:'inspect-'+id,room:x.id,target:id,date:when(-23),note:'설치 상태와 작동 확인',status:'사용',by:'lead'})
  if(problem)t.jobs.push({id:'work-'+id,actor:'employee',at:when(-1)+'T05:30:00.000Z',target:id,category:field,field,place:label,note:problem,status:'조치 필요',critical,contact:'',image:'',reply:'',due:when(critical?-1:2),steps:[]})
 }
 for(const s of scene.rooms){
  const floor=scene.current.filter(x=>x.building===s.building).findIndex(x=>x.level===s.level)+1
  const x={site:s.building,floor,id:s.uuid,name:s.name,area:s.countedM2,noFloor:s.noFloor,level:s.level,shape:s}
  const prev=X.rooms.find(r=>r.id===x.id)
  if(prev){Object.assign(prev,x);continue}
  addRoom(x)
  if(s.noFloor){
    if(scene.shafts[0].stations.some((st,i)=>st.stop&&st.drawing===s.drawing&&schedule[i]===s.uuid))X.liftIds.push(x.id)
    continue
  }
  const code='pa-v2-'+x.id.slice(-3)
  asset(x,code+'-1','LED조명','전기',x.name==='준비실'?'실습대 위 조명이 깜박여요.':'')
  asset(x,code+'-2','출입문','건축',x.name==='공동 실습실'?'문 닫힘 속도가 너무 빨라요.':'')
  asset(x,code+'-3','소화기','소방')
  if(s.building==='annex')X.works.push({room:x.id,title:'실습실 바닥 보강',date:when(-108),vendor:'도담건설',cost:2250000,note:'실습 장비 배치 전 보강 완료'})
 }
 const lift=X.rooms.find(x=>x.id===X.liftIds[0])
 if(!lift||X.liftIds.length!==3)throw Error('승강기 정차층 연결 정보가 달라요.')
 asset(lift,'ev-01','승강기','기계','정기점검 전에 2층 호출 버튼의 응답을 확인해 주세요.')
 t.records.at(-1).label='교육관 1–3층 · 승강기 EV-01'
 t.jobs.at(-1).place=t.records.at(-1).label
 // A live ledger is separate from frozen inventories and personal submissions.
 X.service={'ev-01':X.liftIds.slice()};X.propertyLinks={}
 X.stockOrigin=Object.fromEntries(Object.entries(X.stock).map(([k,v])=>[k,v.room]))
 X.ledger=t.rounds[0].rows.map(x=>({...x}))
 X.contract={vendor:'온결기전',date:when(-92)+' ~ '+when(273),price:2600000}
 for(const [site,floor,name,kind,field,msg] of [
  ['main',1,'교무처','출입통제기','통신','카드 인식이 느려요.'],['main',3,'대회의실','프로젝터','전기','화면에 줄이 생겨요.'],
  ['hall',1,'무대','무대 조명','전기','오른쪽 조명 한 개가 꺼져요.'],['library',2,'열람실','냉난방기','기계','운전 소음이 커요.'],
  ['yard',0,'중앙 정원','보행등','전기','해가 진 뒤 불이 켜지지 않아요.'],['yard',0,'주차장','차단기','기계','리모컨 반응이 느려요.']]){
   const x={site,name,floor,id:'site-'+site+'-'+X.rooms.length,manual:true}
   addRoom(x);asset(x,x.id+'-1',kind,field,msg)
 }
 for(const x of X.rooms.filter(x=>x.site==='annex'||x.manual)){
   const types=x.site==='annex'?['실습용 수납함','공구 보관대','작업용 의자']:x.site==='yard'?['관리용 공구함']:['안내판','이동식 스크린']
   for(const [i,name] of types.entries()){
     const code='EXT-'+(X.ledger.length+1)
     X.stock[code]={room:x.id,price:120000+(i+1)*21000,year:2026}
     X.ledger.push({name,code,qty:1,room:x.name,building:campusSites[x.site][1],dept:'시설팀',added:true})
   }
 }
 const key=t.jobs.find(x=>x.target==='pa-037-07'&&x.status!=='완료')
 if(key){key.critical=true;key.due=when(-1)}
 t.jobs.push({id:'missing-01',actor:'building',at:when(-1)+'T07:00:00.000Z',category:'건축',field:'건축',place:'위치 미지정 · 천장 누수',note:'접수 위치를 확인한 뒤 방문해 주세요.',target:'',status:'조치 필요',steps:[]})
 t.key='pa-academy-r7'
 return {X,t}
}
