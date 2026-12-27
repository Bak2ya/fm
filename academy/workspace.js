/* R7 adapter. The production commands and role projections run on one isolated
   in-memory institution. No account, remote endpoint or real FACI is opened. */
(async()=>{
'use strict'
const E=teamEngine_(),R=registerEngine_(),C=FMCampus,I=C.icon
const {esc:h,pick,field,val}=FMRegister
const $=id=>document.getElementById(id),all=(s,p=document)=>Array.from(p.querySelectorAll(s))
let b=$('body');const nav=$('nav'),pop=$('pop'),coach=$('coach')
const pkg=await load149()
let {X,t:initial}=buildTrial(pkg)

function calendarSeed(X,t){
 successionPlan(X,t)
 const former=t.venues.filter(v=>X.rooms.some(r=>r.old&&v.id===r.id)),unmoved=t.bookings.filter(x=>former.some(v=>v.id===x.room))
 const roomList=X.rooms.filter(r=>!r.old&&!r.noFloor&&/회의|강의|세미나|실습|다목적|연구|상담|열람|교육|무대|컴퓨터|시청각|동아리|준비실|교무|전산/.test(r.name))
 const ids=[...new Set([...t.venues.filter(v=>roomList.some(r=>r.id===v.id)).map(v=>v.id),...X.pending.map(g=>g.primary),...roomList.map(r=>r.id)])].slice(0,18)
 t.venues=ids.map(id=>{const r=roomList.find(r=>r.id===id);return {id,label:(r.site==='academy'?'':campusSites[r.site][1]+' ')+(r.floor?r.floor+'층 ':'')+r.name,capacity:r.people||16,items:['좌석 배치','영상 장비','냉난방 확인']}})
 t.bookings=[]
 const date=n=>new Date(Date.parse(X.today)+86400000*n).toISOString().slice(0,10)
 const titles=['학사 일정 협의','신입생 안내','디자인 세미나','연구 발표회','진로 체험','교직원 연수','입학 상담','졸업 작품 심사']
 for(let n=-35;n<=40;n++){
 const day=date(n),k=new Date(day).getUTCDay()
 t.venues.forEach((v,j)=>{
 const weekNo=Math.floor((n+new Date(X.today).getUTCDay())/7)
 if(weekNo!==0 && ((j+weekNo+50)%5<2 || (j*3+n+42)%4===1))return
 let slots=k===1?(j%4===0?[[600,630]]:j%4===2?[[870,990]]:[]):k===3?[[505,575],[615,715],[780,900],[940,1030],[1080,1160]]:k===5?[]:k===0||k===6?(j%2?[]:[[630,750]]):j%3===0?[[550,750],[850,900]]:j%3===1?[[605,660],[810,1040]]:[[510,580],[710,780],[965,1070]]
 slots.forEach(([lo,hi],i)=>{
 const diff=(j*5+i*10)%20, stamp=m=>new Date(Date.parse(day)+(m+diff)*60000).toISOString().slice(0,16)
 const locked=j===2&&i===1
 t.bookings.push({room:v.id,id:'cal-'+day+'-'+j+'-'+i,start:stamp(lo),end:stamp(hi),before:locked?0:i===0&&k===2?45:10,after:10,purpose:locked?'사용 제한 · 시설 점검':titles[(n+40+j+i)%8],contact:locked?'시설팀':['교무팀','학생지원팀','연구지원팀'][j%3],memo:'',items:v.items,done:[],rev:1,by:'booking',at:day+'T00:00:00Z'})
 })
 })
 }
 t.bookings.push(...unmoved);t.venues.push(...former)
}
calendarSeed(X,initial)


let trial=initial,who='lead',d=E.snapshot(trial,who),buffer={},current={to:'home'},idx=0,epoch=0
let drafts=new Map(),tickets=new Map(),nextReport=0,lastRole=0
function saveDraft(){
 const current=plainView()
 if(current.to!=='report'||!$('reportText')||tickets.has(current.ticket))return
 const controls=['reportTarget','reportPlace','reportClass','reportText','reportContact']
 if(!val('reportText')&&!val('reportPlace')&&!val('reportContact')&&!$('reportPic').files.length&&val('reportTarget')===(current.id||'')){drafts.delete(current.ticket);return}
 drafts.set(current.ticket,{who,target:current.id,fields:Object.fromEntries(controls.map(k=>[k,$(k).value])),file:$('reportPic')})
}
function defaultOrder(){
 const first=d.me.booking==='주 담당'?'시설 예약':who==='stock'||who==='electric'?'재물조사':E.sections[0]
 return [first,...E.sections.filter(k=>k!==first)]
}
let pickInfo={},guide=null,toastTimer,stickyJob='',agenda={}
const rec=id=>d.records.find(x=>x.id===id),job=id=>d.jobs.find(x=>x.id===id),req=id=>d.requests.find(x=>x.id===id)
const room=id=>X.rooms.find(x=>x.id===id),staff=()=>!E.employee(d.me),admin=()=>d.me.rank===3
const inRoom=id=>d.records.filter(x=>x.kind==='asset'&&(x.location===id||X.service[x.id]?.includes(id)))
const active=x=>x.status!=='완료',waiting=x=>['보류','대기'].includes(x.status)
const can=k=>d.modules.includes(k)
const person=id=>trial.users.find(u=>u.id===id)?.name||id
const date=s=>s?new Date(Date.parse(s)+32400000).toISOString().slice(5,16).replace('T',' ').replace('-','/'):'' 
const money=x=>Number(x).toLocaleString('ko-KR')+'원'
const dest=(to,id='')=>'data-to="'+to+'" data-id="'+h(id)+'"'
const link=(to,label,id='',css='',icon='')=>'<button '+dest(to,id)+' class="'+css+'">'+(icon?I(icon):'')+h(label)+'</button>'
const act=(key,label,css='',icon='',attrs='')=>'<button data-do="'+key+'" class="'+css+'" '+attrs+'>'+(icon?I(icon):'')+h(label)+'</button>'
const stat=s=>'<span class="status '+(/^(완료|일치|승인|사용|처리 완료|반영|확인)$/.test(s)?'good':/충돌|반려|폐기|차이|미사용|기한 경과|긴급/.test(s)?'blocked':/필요|대기|보류|미확인|수리/.test(s)?'waiting':/접수|진행|미처리|신규/.test(s)?'current':'')+'">'+h(s)+'</span>'
const empty=(x='아직 기록이 없어요.')=>'<p class="empty">'+h(x)+'</p>'
const glyph=n=>'<span class="glyph">'+I(n)+'</span>'
const item=(to,id,title,sub='',status='',icon='',attr='')=>'<button class="item" '+dest(to,id)+' '+attr+'>'+(icon?glyph(icon):'')+'<span class="grow"><b>'+h(title)+'</b>'+(sub?'<small>'+h(sub)+'</small>':'')+'</span>'+(status?stat(status):'')+I('ChevronRight')+'</button>'
const card=(s,body,tools='',cls='')=>'<section class="card '+cls+'"><div class="line sectionTitle"><h2>'+h(s)+'</h2>'+tools+'</div>'+body+'</section>'
const facts=xs=>'<dl class="facts">'+xs.map(([k,v])=>'<div><dt>'+h(k)+'</dt><dd>'+h(v||'—')+'</dd></div>').join('')+'</dl>'
const title=(s,sub='',tools='')=>'<div class="head line"><div><h1>'+h(s)+'</h1>'+(sub?'<p>'+h(sub)+'</p>':'')+'</div><div class="actions">'+tools+'</div></div>'
function toast(s,bad=false){
 clearTimeout(toastTimer);let t=$('toast');t.textContent=s;t.hidden=false;t.classList.toggle('error',bad)
 toastTimer=setTimeout(()=>t.hidden=true,bad?5400:3100)
}
function fail(e){toast(e.message||String(e),true)}
function bind(id,fn){
 const el=$(id);if(!el)return
 el.onclick=async e=>{
  if(el.disabled)return
  el.disabled=true
  try{await fn(e)}catch(err){fail(err)}finally{el.disabled=false}
 }
}
function dialog(name,content){
 pop.innerHTML='<div class="stack"><div class="line"><h2 id="popTitle">'+h(name)+'</h2>'+act('close','','icon','X','aria-label="닫기"' )+'</div>'+content+'</div>';pop.showModal()
}
function command(m){
 trial=E.command(trial,who,{...m,key:trial.key,seq:trial.seq,epoch:d.me.epoch},new Date().toISOString())
 d=E.snapshot(trial,who);refreshNav()
}
const pages={home:['홈','House'],map:['도면','Map'],rooms:['공간 목록','Building2'],assets:['시설','Wrench'],jobs:['유지보수','Wrench'],visit:['현장 방문','ClipboardCheck'],review:['요청 · 승인','Inbox'],booking:['시설 예약','CalendarDays'],stock:['재산 대장','Folder'],inventory:['재물조사','ScanLine'],changes:['공간 변경','History'],files:['도면 업데이트','FileInput'],alerts:['알림','Bell'],settings:['기관 설정','Settings2'],report:['시설 신고','FilePlus2']}
function permitted(){
 return ['home',staff()&&can('도면')&&'map',staff()&&(can('시설')||can('도면'))&&'rooms',staff()&&can('시설')&&'assets',
 'jobs',staff()&&d.me.rank>=1&&'visit',staff()&&'review',can('예약')&&'booking',staff()&&can('재물조사')&&'stock',can('재물조사')&&'inventory',staff()&&can('도면')&&'changes',staff()&&can('도면')&&'files','alerts',admin()&&'settings',d.canReport&&'report'].filter(Boolean)
}
function parentPage(to){return ({room:'rooms',asset:'assets',job:'jobs',request:'review',property:'stock',place:'map'})[to]||to}
const main=$('body'),side=$('drawer'),detailNames={alerts:'알림',room:'공간 상세',asset:'시설 상세',job:'유지보수',request:'요청 내용',property:'물품 상세',place:'위치별 업무'}
const plainView=()=>current.base||current
const seg=(key,a,v)=>'<div class="seg" role="group" aria-label="'+({mode:'보기 방식',scope:'대상',view:'도면 형식',version:'도면 버전',space:'공간 선택'}[key]||'구분')+'">'+a.map(([k,l])=>'<button data-'+(key==='view'?'view-choice':key==='rail'?'rail-choice':key)+'="'+k+'" aria-pressed="'+(k===v)+'">'+l+'</button>').join('')+'</div>'
const labelOf=k=>k==='both'?'두 동 비교':campusSites[k]?.[1]||'캠퍼스 전체'
const prefs={}
const resetCam=()=>({zoom:1,x:0,y:0,turn:-.51,tilt:.74})
const initMap=()=>({site:'',floor:1,focus:'',scope:'mine',view:'2D',multi:false,gap:63,opacity:77,wallOpacity:100,wallHeight:0,customHeight:false,labels:true,...resetCam()})
const perRole=()=>prefs[who]??={rail:'slim',size:'normal',flip:false}
const siteOf=x=>room(x?.surveyRoom||X.stock[x?.code]?.room||x?.room||x?.location||rec(x?.target)?.location||x?.target||x?.id)
const mapped=x=>{const r=siteOf(x);return r?.old?null:r}
const matchesFloor=(x,place)=>{
 const r=mapped(x)
 if(!place?.site)return !place?.floor||r?.floor===place.floor||X.service[x.target||x.id]?.some(id=>room(id)?.floor===place.floor)
 if(place.site==='both')return ['academy','annex'].includes(r?.site)
 if(r?.site!==place.site)return false
 return !place.floor||r.floor===place.floor||X.service[x.target||x.id]?.some(id=>room(id).floor===place.floor)
}
const placeTitle=m=>m.site?labelOf(m.site)+(m.floor&&campusSites[m.site]?.[3]?' '+m.floor+'층':''):''
function syncHomeJobs(m,reset=false){
 const panel=main.querySelector('.homeJobs')
 if(!panel||plainView().to!=='home'||!stage)return
 const at=plainView().f.spot
 if(at)m={site:at}
 const items=contextRows.filter(x=>matchesFloor(x,m))
 const y=reset?0:panel.scrollTop
 panel.closest('.urgent').querySelector('h2').textContent=at?labelOf(at)+' · '+items.length+'건':'먼저 확인할 일'
 panel.setAttribute('aria-label',(placeTitle(m)||'캠퍼스 전체')+' 업무 '+items.length+'건')
 panel.innerHTML=items.map(jobRow).join('')||empty('이 위치에 해당하는 업무가 없어요.')
 panel.scrollTop=y
}
let stage,model3,contextRows=[],contextRow,overlay=false
function viewMode(){
 const v=plainView(),g=globalPlace()
 return v.f.map??={...initMap(),...(v.to==='home'?{}:{site:g.site,floor:g.floor||(['academy','annex'].includes(g.site)?1:0)})}
}
const groups=[
 ['홈','House','home'],['건물·공간','Map','map','rooms','changes','files'],['시설','Wrench','assets'],
 ['업무','ClipboardCheck','jobs','visit','review'],['시설 예약','CalendarDays','booking'],['재산','Folder','stock','inventory']
]
const groupOf=page=>groups.find(g=>g.slice(2).includes(page))
const globalPlace=()=>perRole().place??={site:'',floor:0}
const inRange=x=>matchesFloor(x,globalPlace())
const roomRange=id=>inRange({room:id})
const favorites=()=>[...Object.entries(pages).filter(([key])=>!['settings','alerts','home','report'].includes(key)).map(([key,[name,icon]])=>[key,name,icon,key]),
 ['mine','내 담당 업무','Wrench','jobs','내 담당'],['unchecked','미확인 물품','ScanLine','stock','미확인'],
 ['waiting','검토 대기','Inbox','review','검토 대기']]
 .filter(([key,,,to])=>permitted().includes(to)&&(key!=='mine'||staff()))
function refreshNav(){
 const base=plainView().to,p=perRole(),small=innerWidth<966
 document.body.dataset.rail=small?'hide':p.rail
 document.body.classList.toggle('wideMap',base==='map'||!!plainView().f?.magnified)
 $('showAlerts').classList.toggle('dot',d.alerts.some(x=>!x.read))
 $('showAlerts').title='알림 '+d.alerts.filter(x=>!x.read).length+'건'
 const allowed=permitted(),group=groupOf(base)
 p.last??={}
 if(group&&!['files','changes'].includes(base))p.last[group[0]]=base
 const fav=favorites()
 p.favs??=['jobs','inventory']
 const navBtn=(name,icon,k,active,extra='')=>'<button '+dest(k)+' aria-label="'+name+'" title="'+name+'" '+(active?'aria-current="page"':'')+' '+extra+'>'+I(icon)+'<span>'+name+'</span></button>'
 nav.innerHTML='<div class="routes">'+groups.map(([name,icon,...keys])=>{
  const ks=keys.filter(k=>allowed.includes(k));if(!ks.length)return ''
  const to=ks.includes(p.last[name])?p.last[name]:ks[0]
  return navBtn(name,icon,to,ks.includes(base),'data-section="'+name+'"')
 }).join('')+'<hr><span class="favLabel">바로가기</span>'+p.favs.map(k=>{
  const opt=fav.find(x=>x[0]===k)
  return opt?navBtn(opt[1],opt[2],opt[3],false,'data-shortcut="'+k+'"'):''
 }).join('')+'<button id="shortcuts" title="바로가기 편집" aria-label="바로가기 편집">'+I('Settings2')+'<span>바로가기 편집</span></button></div>'
 $('shortcuts').onclick=()=>{drawer(false);organize(true)}
 const [name,icon]=group||pages[base]||pages.home
 $('homeLink').innerHTML=I(icon)+'<b id="currentTitle">'+name+'</b>'
 $('homeLink').setAttribute('aria-label',name+' · 홈으로')
 $('placeShell').hidden=!allowed.includes('map')
 renderPlace()
 $('navToggle').setAttribute('aria-expanded',String(overlay||!small&&p.rail==='open'))
}
function pageTabs(view){
 const group=groupOf(view)
 if(!group||view==='map')return
 const tabs=group.slice(2).filter(k=>permitted().includes(k))
 if(tabs.length<2)return
 const head=main.querySelector(':scope>.head')
 if(!head)return
 if(group[2]==='map'){head.querySelector('h1').classList.add('sr7');if(view==='rooms')head.querySelector('p')?.remove()}else head.querySelector('h1').textContent=group[0]
 head.insertAdjacentHTML('afterend','<div class="tabs6" role="group" aria-label="'+group[0]+'">'+tabs.map(k=>'<button '+dest(k)+' aria-pressed="'+(view===k)+'">'+pages[k][0]+'</button>').join('')+'</div>')
}
function renderPlace(){
 const base=plainView(),m=viewMode(),map=base.to==='map'||base.f.mode==='map',loc=map?m:globalPlace()
 const site=loc.site,level=loc.floor&&campusSites[site]?.[3]?loc.floor+'층':''
 const crumbs=['Pieni Academy',site?labelOf(site):'전체',level||(!site&&loc.floor&&base.to!=='map'?loc.floor+'층':'')].filter(Boolean)
 $('placePick').innerHTML=I('Building2')+crumbs.map((n,i)=>'<span class="crumb c'+i+'">'+n+'</span>').join('')+I('ChevronDown')
 $('placePick').setAttribute('aria-label',crumbs.join(' · ')+' 범위 선택')
 const opt=(k,f,text)=>'<button data-global="'+k+'" data-level="'+f+'" aria-pressed="'+(k===site&&f===(site?loc.floor:0))+'">'+text+'</button>'
 $('placeList').innerHTML='<div class="line">'+opt('',0,'Pieni Academy · 전체')+'</div>'+Object.entries(campusSites).map(([k,[code,name,,floors]])=>
 '<div class="line">'+opt(k,0,code+'　'+name)+'<div class="row">'+Array.from({length:floors},(_,i)=>opt(k,i+1,i+1+'층')).join('')+'</div></div>').join('')
}
function showPlace(open){
 $('placeShell').classList.toggle('expanded',open)
 $('placePick').setAttribute('aria-expanded',String(open))
 $('placeList').inert=!open
}
function selectRange(site,floor){
 showPlace(false)
 const base=plainView(),f=base.f
 if(base.to==='booking')base.id=''
 if(base.to==='changes'&&site==='academy'&&floor)f.i=Math.max(0,X.pending.findIndex(x=>room(x.old).floor===floor))
 perRole().place={site,floor}
 f.page=0;f.floor='';delete f.location;delete f.spot;delete f.pin
 f.map={...initMap(),site,floor:floor||(['academy','annex'].includes(site)?1:0),scope:viewMode().scope}
 if(base.to==='home')Object.assign(f.map,{site:'',floor:1})
 if(['stock','assets','jobs'].includes(base.to))base.id=''
 agenda.jump=true;agenda.off?.clear();agenda.panel=null
 if(base.to==='report')saveDraft()
 render(true)
}
$('placeList').onclick=e=>{
 const el=e.target.closest('[data-global]');if(el)selectRange(el.dataset.global,+el.dataset.level)
}

function drawer(open){
 overlay=open
 $('shade').hidden=!open;nav.classList.toggle('open',open);main.inert=open
 $('navToggle').setAttribute('aria-expanded',String(open||perRole().rail==='open'&&innerWidth>=966))
 if(open)nav.querySelector('button[data-to]')?.focus()
}
function remember(){
 const panel=main.querySelector('.homeJobs')
 if(panel)plainView().listY=panel.scrollTop
 current.y=current.base?side.scrollTop:scrollY
 if(current.base)current.base.y=scrollY
 const el=document.activeElement
 current.focus=el?.id||''
 current.locator=el?.dataset.to&&el.dataset.id?[el.dataset.to,el.dataset.id]:null
 history.replaceState({epoch,idx,current},'')
}
function go(to,id='',f={}){
 showPlace(false)
 $('toast').hidden=true
 if(!permitted().includes(parentPage(to))){toast('현재 역할에서 열 수 없는 업무예요.',true);return}
 saveDraft();remember();idx++
 const old=current,base=plainView()
 const parent=detailNames[to]?structuredClone(base):null
 if(parent){
   const x=to==='job'?job(id):to==='request'?req(id):to==='property'?{code:id}:to==='place'?{room:id}:rec(id)
   const r=mapped(x),m=parent.f.map??=initMap()
   if(r&&permitted().includes('map')&&(parent.to==='map'||parent.f.mode==='map')){
    if(m.site!==r.site||m.floor!==r.floor){Object.assign(m,resetCam());parent.listY=0}
    if(id!=='ev-01'||!(m.site==='academy'&&m.floor>=1&&m.floor<=3))Object.assign(m,{site:r.site,floor:r.floor||1,focus:r.id})
   }
 }
 if(to==='map'){
  if(base.to==='assets'&&id)f.returnList=true
  f.map??={...structuredClone(viewMode()),...(base.to==='home'?{site:globalPlace().site,floor:globalPlace().floor||(['academy','annex'].includes(globalPlace().site)?1:0)}:{})}
  const r=mapped(rec(id))
  if(r&&!(id==='ev-01'&&f.map.site==='academy'))Object.assign(f.map,{site:r.site,floor:r.floor||1,focus:r.id},resetCam())
 }
 if(to==='booking'){
   if(f.day){agenda.day=f.day;agenda.mode='일';agenda.jump=true}
   if(id&&!roomRange(id))perRole().place={site:'',floor:0}
   agenda.panel=f.bookingId?{kind:'detail',id:f.bookingId}:null
 }
 current={to,id,f,from:old.to,base:parent,depth:parent?(old.depth||0)+1:0}
 if(to==='report'){
  const draft=Array.from(drafts).reverse().find(([,v])=>v.who===who&&(!id||v.fields.reportTarget===id))
  current.ticket=draft?.[0]||++nextReport
 }
 if(!parent&&old.base&&perRole().pinned&&!guide&&!['report','booking','settings'].includes(to)){
  current={...old,base:current,depth:1}
 }
 history.pushState({epoch,idx,current},'','#'+to+'-'+idx);render()
}
function replace(to,id='',f={}){current={to,id,f};history.replaceState({epoch,idx,current},'');render()}
function back(){if(idx)history.back();else replace('home')}
function resetRole(role,reset=false){
 saveDraft();lastRole++
 if(reset){const clean=buildTrial(pkg);trial=clean.t;X=clean.X;calendarSeed(X,trial);buffer={};drafts.clear();tickets.clear();for(const k in prefs)delete prefs[k];resetPackets()}
 who=role;$('demoUser').value=role;d=E.snapshot(trial,who)
 guide=null;stickyJob='';epoch++;idx=0;agenda={};pickInfo={}
 replace('home')
}
window.addEventListener('popstate',e=>{
 saveDraft();const s=e.state
 if(s?.epoch!==epoch||!s?.current||!permitted().includes(parentPage(s.current.to))){idx=0;replace('home');return}
 idx=s.idx;current=s.current;render(true)
})
function render(restoring=false){
 showPlace(false);FMRegister.stop();if(pop.open)pop.close();drawer(false)
 if(current.to==='report'&&tickets.has(current.ticket))return replace('jobs')
 if(current.to==='room'&&guide?.n===1){
  const id=current.id
  if(inRoom(id).length){guide.n=2;pickInfo={roomId:id,assetId:inRoom(id)[0].id}}
 }
 if(current.to==='asset'&&guide?.n===2){guide.n=3;guide.asset=current.id}
 model3?.close();model3=null;stage=null;contextRows=[];contextRow=null
 const saved=current,base=plainView()
 current=base;current.f??={}
 side.hidden=!saved.base;side.replaceChildren();document.body.classList.toggle('hasSide',!!saved.base)
 b=main;window.serviceHost=main;b.onclick=null;b.onchange=null;b.className='';b.replaceChildren();b.dataset.view=current.to
 refreshNav()
 const views={home,rooms,assets:rooms,room:space,asset:facility,stock,property,jobs,job:workOrder,report,review,request:reviewDetail,inventory,booking,alerts,settings,map:fullMap,changes,visit,files,place:placeDetail}
 views[current.to](current.id)
 if(current.to==='report')b.insertAdjacentHTML('afterbegin',act('back','돌아가기','plain back','ArrowLeft'))
 if(current.to==='inventory')extraMap()
 pageTabs(current.to)
 $('pull6').hidden=current.to==='booking'
 current=saved
 const panel=main.querySelector('.homeJobs')
 if(panel)panel.scrollTop=base.listY||0
 if(saved.base){
   b=side;window.serviceHost=side;b.dataset.view=current.to
   views[current.to](current.id)
   b.insertAdjacentHTML('afterbegin','<div class="drawerHead line">'+(current.depth>1?act('back',detailNames[current.to],'plain','ArrowLeft'):'<b>'+detailNames[current.to]+'</b>')+'<div class="row">'+pinControl()+act('dismiss','','icon','ChevronRight','aria-label="상세 닫기"')+'</div></div>')
   if(current.to==='job')relatedPanel(current.id)
   if(current.to==='asset'&&current.id==='ev-01')elevatorPanel()
   if(current.to==='property'&&permitted().includes('map')&&mapped({code:current.id}))b.querySelector('.actions').insertAdjacentHTML('beforeend',mapBtn(rec(X.stock[current.id].room)))
   if(current.to==='room'&&room(current.id)?.old)side.querySelector('.head').insertAdjacentHTML('afterend',link('changes','이관 대상 검토','','text','History'))
   keepInput(side,notes(),memoryKey(),true)
   if(stage)stage.querySelectorAll('[data-room]').forEach(x=>x.classList.toggle('isOn',x.dataset.room===viewMode().focus))
   side.scrollTop=restoring?saved.y||0:0
 }
 document.title=(detailNames[current.to]||pages[current.to]?.[0])+' · Pieni Academy R8'
 b.focus({preventScroll:true})
 if(restoring){
  const [t,key]=current.locator||[]
  const el=all('[data-to]',b).find(x=>x.dataset.to===t&&x.dataset.id===key)||$(current.focus)
  el?.focus({preventScroll:true})
 }
 scrollTo(0,restoring||saved.base?base.y||0:0)

 if(guide&&!guide.mini){
   const elem=guide.n===2?b.querySelector('[data-to=asset]'):guide.n===4?($('state0')||$('myNewJob')):null
   if(elem&&elem.getBoundingClientRect().bottom>innerHeight-70)elem.scrollIntoView({block:'center'})
 }
 coachDraw()
}
function tone(x){return active(x)&&x.status!=='보류'&&(x.critical||x.due&&x.due<X.today)?'red':/필요|대기|미확인|차이|충돌/.test(x.status||'')?'orange':x.status==='보류'||x.status==='완료'?'gray':'blue'}
function rank(x){return ['red','orange','blue','gray'].indexOf(tone(x))}
function jobRow(x){
 const r=siteOf(x),prefix=r?.old?'위치 미지정 · ':r&&!x.place.includes(labelOf(r.site))?labelOf(r.site)+' ':''
 return item('job',x.id,prefix+x.place,[x.field||x.category,x.note||x.reply||date(x.at)].filter(Boolean).join(' · '),active(x)&&tone(x)==='red'?x.critical?'긴급':'기한 경과':x.status,'','data-at="'+(mapped(x)?.site||'')+'" '+(x.id===guide?.job&&current.to==='home'?'id="myNewJob"':''))
}
function pending(){return d.jobs.filter(active).filter(inRange).reverse().sort((a,b)=>Number(!!b.canAct)-Number(!!a.canAct)||rank(a)-rank(b))}
function send(m){
 command(m)
 if(['action','review'].includes(m.op))delete notes()[memoryKey()]
 if(m.op==='incident'){stickyJob=m.id;drafts.delete(current.ticket);tickets.set(current.ticket,m.id);return}
 if(m.op==='action'){
  if(guide&&guide.job===m.id&&m.status==='완료')guide.done=true
  render(true);if(!guide?.done)toast('조치 내역을 저장했어요.');return
 }
 if(m.op==='booking'){if(!agenda.period||agenda.period==='하루')agenda.day=m.start?.split('T')[0]||agenda.day
  agenda.booking=m.id;if(agenda.room&&m.room)agenda.room=m.room}
 render(true);toast('체험 공간에 반영했어요.')
}
function next(s,target){
 if(stickyJob){
  let id=stickyJob;stickyJob=''
  if(guide){guide.n=4;guide.job=id;go('home','',{pin:id})}
  else go('job',id)
  if(!guide)toast('신고를 접수했어요.');return
 }
 if(target&&job(target))return go('job',target)
 if(target&&req(target))return go('request',target)
 const booking=target&&d.bookings.find(x=>x.id===target)
 if(booking){agenda.room=booking.room;agenda.day=booking.start.slice(0,10);agenda.period='하루'}
 go(({'기관 설정':'settings','시설 예약':'booking','재물조사':'inventory','유지보수':'jobs','업무 홈':'home','신고하기':'report','시설서비스':'jobs','요청함':'review'})[s]||'home')
}
const ctx=()=>({data:d,bind,send,go:next,mail:false,locate:id=>go('map',id)})
function upcoming(){
 const ids=new Set(venuePool().filter(v=>roomRange(v.id)).map(v=>v.id))
 return d.bookings.filter(x=>!x.cancelled&&ids.has(x.room)&&x.end>=X.today).sort((a,b)=>a.start.localeCompare(b.start))
}
function noticeRow(x){
 const found=can('예약')&&d.bookings.find(y=>y.id===x.target&&!y.cancelled)
 if(found)return item('booking',found.room,x.message,x.topic+' · '+date(x.at),x.read?'읽음':'신규','','data-day="'+found.start.slice(0,10)+'" data-booking-id="'+h(found.id)+'"')
 const [t,id]=job(x.target)?['job',x.target]:req(x.target)?['request',x.target]:x.topic==='시설 예약'?['booking','']:x.topic==='재물조사'?['inventory','']:['alerts','']
 return item(t,id,x.message,x.topic+' · '+date(x.at),x.read?'읽음':'신규')
}
const inventoryStats=()=>{
 const r=d.rounds.find(x=>!x.closed)||d.rounds[0];if(!r)return null
 const rows=r.rows.filter(inRange),lookup=R.index(r),count=rows.filter(x=>lookup(x).last).length
 return {r,total:rows.length,count,pct:Math.round(count*100/Math.max(1,rows.length))}
}
function home(){
 const employee=!staff(),perm=permitted().includes('map'),m=viewMode(),p=perRole()
 const inv=inventoryStats(),up=upcoming(),today=up.filter(x=>x.start.startsWith(X.today)),reviews=d.requests.filter(waiting).filter(inRange)
 const hasMine=d.me.rank>=1
 const q=pending().filter(x=>!hasMine||m.scope==='all'||x.canAct)
 const pin=job(current.f.pin)
 if(pin&&active(pin)){if(q.includes(pin))q.splice(q.indexOf(pin),1);q.unshift(pin)}
 const kit=employee?E.sections.slice(0,4):(d.me.home||defaultOrder())
 const metric=(t,n,s,i)=>'<button class="metric" '+dest(t)+'>'+glyph(i)+'<span><small>'+s+'</small><b>'+n.toLocaleString()+'</b></span>'+I('ChevronRight')+'</button>'
 const top=title('홈',X.today.replaceAll('-','. ')+'  ·  '+person(who)+'님',(!employee?act('order','홈 구성','plain','SlidersHorizontal'):'')+(d.canReport?link('report','시설 신고','','primary','Plus'):''))
 const counts='<div class="metrics">'+metric('jobs',pending().length,employee?'내 신고':'진행 업무','Wrench')+(!employee?metric('review',reviews.length,'검토 대기','Inbox'):'')+(can('예약')?metric('booking',today.length,'오늘 예약','CalendarDays'):'')+(inv?metric('inventory',inv.total-inv.count,'미확인 물품','ScanLine'):'')+'</div>'
 const list=card(employee?'내 신고':'먼저 확인할 일', '<div class="homeJobs">'+(q.map(jobRow).join('')||empty('진행 중인 업무가 없어요.'))+'</div>',(hasMine?seg('scope',[['mine','내 담당'],['all','전체']],m.scope):'')+link('jobs','목록','','text','ChevronRight'),'urgent')
 const blocks=[()=>list,()=>!inv?'':card('재물조사','<div class="line"><span><b class="figure">'+inv.pct+'%</b> 확인</span><span class="muted">'+inv.count.toLocaleString()+' / '+inv.total.toLocaleString()+'건</span></div><progress value="'+inv.count+'" max="'+Math.max(1,inv.total)+'" aria-label="확인한 대장"></progress>'+(permitted().includes('stock')?'<button class="text" data-to="stock" data-unchecked>미확인 물품 보기</button>':''),link('inventory','조사하기','','text')),
 ()=>!can('예약')?'':card('시설 예약',up.slice(0,3).map(x=>item('booking',x.room,d.venues.find(y=>y.id===x.room)?.label,x.start.slice(5).replace('T','  ')+' – '+x.end.slice(11),'','Calendar','data-booking-id="'+h(x.id||'')+'" data-day="'+x.start.slice(0,10)+'"')).join('')||empty('예정된 예약이 없어요.'),link('booking','일정 보기','','text')),
 ()=>card('최근 알림',notices().slice(-3).reverse().map(noticeRow).join('')||empty('새 알림이 없어요.'),link('alerts','전체 보기','','text'))]
 const first=kit.includes(E.sections[0])||pin&&guide,atlas=perm&&kit.includes(E.sections[4])
 if(!atlas)delete current.f.spot
 if(current.f.spot&&!first)delete current.f.spot
 const tiles=homeOrder().map(i=>{
   const body=i===4?atlas?'<div class="mapCard" id="mapCard"></div>':'':i===0?first?list:'':kit.includes(E.sections[i])?blocks[i]():''
   let width=Number(p.sizes?.[i])||[5,4,4,4,7][i]
   return body?'<div class="tile" data-tile="'+i+'" style="--span:'+width+';--grow:'+(Number(p.sizes?.[i])?0:1)+'">'+body+'</div>':''
 }).join('')
 b.innerHTML=top+counts+'<div class="home6">'+tiles+'</div>'
 if(atlas){mountMap(q,jobRow);syncHomeJobs(m)}
}
function fullMap(){
 b.innerHTML='<div id="mapCard" class="mapCard full"></div>'
 const m=viewMode()
 mountMap(d.jobs.filter(active).reverse().sort((a,b)=>rank(a)-rank(b)).filter(x=>d.me.rank<1||m.scope==='all'||x.canAct),jobRow)
}
function mountMap(rows,row){
 stage=$('mapCard');contextRows=rows;contextRow=row
 if(!stage)return
 if(plainView().f.magnified){
   main.classList.add('magnified')
   main.append(stage)
   stage.classList.add('full')
 }
 stage.innerHTML='<div class="mapTools line"></div><div class="mapSurface"><div class="viewport"></div><div class="mapControls"></div></div><div class="mapFoot"></div>'
 paintMap()
}
function atPlace(x,id){
 const r=mapped(x)
 return id===r?.id||X.service[x.target||x.id]?.includes(id)
}
function mapCounts(key){
 const a=contextRows.filter(x=>campusSites[key]?mapped(x)?.site===key:atPlace(x,key))
 return {num:a.length,tone:tone(a.sort((x,y)=>rank(x)-rank(y))[0]||{})}
}
const range=(k,s,v,min,max,unit,step=1)=>'<label class="slide">'+s+'<output>'+v+unit+'</output><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'" data-range="'+k+'" data-unit="'+unit+'"></label>'
const check=(k,s,v)=>'<label class="switch">'+s+'<input type="checkbox" role="switch" data-option="'+k+'" '+(v?'checked':'')+'></label>'
function dock(m){
 const mult=m.site==='academy',both=m.site==='both'
 return '<div class="dock">'+(m.open?'<div class="dockBody"><div class="line"><b>도면 보기</b>'+act('dock','','icon','X','aria-label="접기"')+'</div>'+(m.view==='3D'?
 (mult?check('multi','여러 층 보기',m.multi)+(m.multi?range('gap','층 간격',m.gap,0,100,'%')+'<div class="line"><small>겹침</small><small>실제 높이</small><small>분리</small></div>'+range('opacity','다른 층 불투명도',m.opacity,5,100,'%')+check('hideOthers','다른 층 바닥 숨김',m.hideOthers):''):'')+
 check('noSlab','바닥 제거',m.noSlab)+range('wallOpacity','벽 불투명도',m.wallOpacity,0,100,'%')+(both?'<small>지면 0 mm · 교육관 입구 4단 · 실습관 단상 3단</small>':range('wallHeight','표시 벽 높이',m.customHeight?m.wallHeight:pkg.doc.buildings.find(b=>b.id===m.site).architecture.wallHeight,0,6000,' mm',50))+check('openDoor','문 열기',m.openDoor)+check('labels','이름 · 업무 표시',m.labels)+check('perspective','원근 보기',m.perspective)+'<div class="row">'+act('above','위에서')+act('cam','시점 초기화','text')+'</div><small>끌어서 회전 · 두 손가락 또는 Shift로 이동</small>':'<small>평면에서 호실을 눌러 업무를 확인하세요.</small>')+'</div>'+seg('view',[['2D','2D'],['3D','3D']],m.view):act('dock',m.view,'plain','Map','aria-label="'+m.view+' 보기 설정"'))+'</div>'
}
function paintMap(){
 if(!stage)return
 cancelAnimationFrame(stage.querySelector('.mapControls')?.redraw)
 const m=viewMode(),k=m.site,both=k==='both',hasPlan=both||['academy','annex'].includes(k),view=plainView().to,big=!!plainView().f.magnified,full=big||view==='map'
 const frames=pkg.scene.current.filter(r=>r.building===k),frame=frames[m.floor-1]
 const viewport=stage.querySelector('.viewport')
 model3?.close(hasPlan&&m.view==='3D'&&model3.host===viewport);model3=null
 const select=id=>{
  if(id==='ev-01')go('asset',id)
  else go(['home','map'].includes(view)?'room':'place',id)
 }
 const unlocated=contextRows.filter(x=>!mapped(x))
 const top=stage.querySelector('.mapTools')
 top.innerHTML='<div class="row">'+(plainView().f.returnList?act('back','시설 목록','plain','ArrowLeft'):'')+(k?act('campus','캠퍼스','plain','ArrowLeft')+'<b>'+labelOf(k)+'</b>':'<h2>캠퍼스 현황</h2>'+(full?(view==='map'?act('outline7',m.outline?'배치도':'건물별 보기','text','Building2'):'')+(!m.outline?act('compare','두 동 3D','text','Building2'):''):''))+(frames.length>1?seg('floor',frames.map((x,i)=>[i+1,(i+1)+'F']),m.floor):'')+'</div><div class="row">'+(view==='map'&&!big?link('rooms','공간 목록','','plain')+link('changes','공간 변경','','plain')+link('files','도면 업데이트','','plain','FileInput'):'')+(full&&!big&&d.me.rank>=1?seg('scope',[['mine','내 담당'],['all','전체']],m.scope):'')+(big?act('shrink',pages[view][0]+' 복귀','plain','ArrowLeft'):full?act('locations','업무 목록','plain','PanelLeft'):act('expand','크게 보기','plain','Map'))+'</div>'
 const footer=stage.querySelector('.mapFoot')
 const issues=contextRows.filter(x=>mapped(x)&&matchesFloor(x,m))
 footer.innerHTML='<div class="row"><b>'+issues.length+'건</b>'+(['jobs','home','map','visit'].includes(view)?'<span class="legend"><i class="red"></i>긴급·경과 <i class="orange"></i>조치 <i class="blue"></i>진행 <i class="gray"></i>보류</span>':'<small>조건에 맞는 항목</small>')+'</div>'+(unlocated.length?act('unplaced','위치 미지정 '+unlocated.length,'text'):'')+(k?act('roomsHere',hasPlan?'층별 목록':'공간 목록','text'):m.outline?'':'<small class="north">↗ N　가상 배치</small>')
 const selected=view==='home'&&plainView().f.spot
 if(selected)footer.innerHTML='<b>'+labelOf(selected)+'</b><div class="row">'+act('unselect','선택 해제','plain')+act('openSpot',['academy','annex'].includes(selected)?'도면 보기':'공간 보기','text','ChevronRight')+'</div>'
 if(both)footer.innerHTML='<b>교육관 · 실습관</b><small>두 동의 지면 0 mm</small>'+act('position','건물 선택','text')
 const controls=stage.querySelector('.mapControls')
 controls.innerHTML=(hasPlan?dock(m):'')+(hasPlan||full&&!k&&!m.outline?'<div class="zoomer">'+act('minus','−','plain','','aria-label="축소"')+act('fit',Math.round(m.zoom*100)+'%','plain','','aria-label="화면 맞춤"')+act('plus','+','plain','','aria-label="확대"')+'</div>':'')
 viewport.classList.toggle('manual',!!k&&!hasPlan)
 viewport.classList.toggle('idle',!hasPlan&&!full)
 viewport.replaceChildren()
 if(!k&&view==='map'&&(m.outline||!X.rooms.some(r=>r.shape))){
  viewport.classList.add('manual')
  viewport.innerHTML='<div class="directory7">'+Object.entries(campusSites).map(([site,[,name,,n]])=>{
   const list=X.rooms.filter(x=>!x.old&&x.site===site)
   if(!list.length)return ''
   return '<div class="line"><button data-site="'+site+'">'+I('Building2')+h(name)+'</button><div class="row">'+Array.from({length:n||1},(_,i)=>{
    const count=list.filter(x=>!n||x.floor===i+1).length
    return count?'<button data-site="'+site+'" data-targetfloor="'+(n?i+1:0)+'">'+(n?i+1+'층 · ':'')+count+'곳</button>':''
   }).join('')+'</div></div>'
  }).join('')+'</div>'
 }else if(!k)viewport.innerHTML=campusArt(mapCounts,selected||'')
 else if(!hasPlan){
   viewport.innerHTML='<div class="places"><p>'+h(campusSites[k][2])+' · 도면 없이 등록한 공간</p>'+placeRows(k)+'</div>'
 }else if(m.view==='3D'){
   try{model3=scene149(viewport,pkg,k,m,mapCounts,select)}catch(e){console.warn(e);m.view='2D';if(both){m.site='';refreshNav()}toast('3D를 표시할 수 없어 평면도로 열었어요.');return paintMap()}
 }else viewport.innerHTML=floorArt(pkg,frame,mapCounts,m.focus,guide?.n===1?roomByCode('0037'):'')
 function transform(){
  if(model3)model3.draw()
  else if(viewport.firstElementChild&&!viewport.classList.contains('manual'))viewport.firstElementChild.style.transform='translate('+m.x+'px,'+m.y+'px) scale('+m.zoom+')'
  const z=controls.querySelector('[data-do=fit]');if(z)z.textContent=Math.round(m.zoom*100)+'%'
  coachPlace()
 }
 transform()
 const pointers=new Map()
 let moved=false,start,dist
 function localZoom(value){m.zoom=Math.min(4,Math.max(.45,value));transform()}
 viewport.onwheel=!full?null:e=>{if(e.ctrlKey||!hasPlan&&k)return;e.preventDefault();localZoom(m.zoom*Math.exp(-e.deltaY*.0017))}
 const distance=()=>{const [a,b]=Array.from(pointers.values());return Math.hypot(a.x-b.x,a.y-b.y)}
 viewport.onpointerdown=e=>{
  if(!hasPlan&&(!full||k)||e.target.closest('button'))return
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  start={x:e.clientX,y:e.clientY};moved=false
  if(pointers.size===2){dist=distance();moved=true}
 }
 viewport.onpointermove=e=>{
   const p=pointers.get(e.pointerId);if(!p)return
   if(!moved&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<6)return
   moved=true;viewport.setPointerCapture(e.pointerId)
   const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY
   if(pointers.size===2){
    const now=distance();if(dist&&now)localZoom(m.zoom*now/dist);dist=now;m.x+=dx/2;m.y+=dy/2
   }else if(model3&&!e.shiftKey){m.turn-=dx*.009;m.tilt=Math.max(.12,Math.min(1.569,m.tilt+dy*.006))}
   else{m.x+=dx;m.y+=dy}
   transform()
 }
 viewport.onpointercancel=e=>pointers.delete(e.pointerId)
 viewport.onpointerup=e=>{pointers.delete(e.pointerId);if(model3&&!moved&&e.target.tagName==='CANVAS')model3.hit(e.clientX,e.clientY)}
 viewport.onclick=e=>{if(moved&&e.detail&&!e.target.closest('button')){e.stopPropagation();moved=false;return}if(selected&&!e.target.closest('[data-site],button'))spot('')}
 controls.oninput=e=>{
   const el=e.target,key=el.dataset.range
   if(!key)return
   m[key]=Number(el.value);if(key==='wallHeight')m.customHeight=true;el.previousElementSibling.textContent=el.value+el.dataset.unit
   cancelAnimationFrame(controls.redraw)
   controls.redraw=requestAnimationFrame(()=>{if(!controls.isConnected||m.view!=='3D')return;model3?.close(true);model3=scene149(viewport,pkg,k,m,mapCounts,select)})
 }
 controls.onchange=e=>{const k=e.target.dataset.option;if(k){const y=controls.querySelector('.dockBody').scrollTop;m[k]=e.target.checked;paintMap();controls.querySelector('.dockBody').scrollTop=y;controls.querySelector('[data-option='+k+']').focus({preventScroll:true})}}
}
function placeRows(k){
 const m=viewMode()
 return X.rooms.filter(r=>!r.old&&r.site===k&&(!m.floor||r.floor===m.floor)).map(r=>{
  const n=mapCounts(r.id).num
  return item('place',r.id,rec(r.id)?.label||r.name,inRoom(r.id).length+'개 시설',n?n+'건':'','Building2')
 }).join('')
}
function placeDetail(id){
 const r=room(id),items=contextRows.filter(x=>!id?!mapped(x):atPlace(x,id))
 b.innerHTML=title(r?rec(id).label:'위치 미지정',items.length+'건',r?link('room','공간 상세',r.id,'text','Building2'):'')+'<div id="localList">'+(items.map(contextRow||jobRow).join('')||empty('조건에 맞는 업무가 없어요.'))+'</div>'
}
function extraMap(){
 const f=current.f
 const refresh=()=>{
  if(f.mode!=='map')return
  const r=d.rounds.find(q=>q.id===val('regRounds'))||d.rounds[0]
  const turn=r&&R.index(r)
  const list=(r?.rows||[]).filter(inRange).filter(x=>!val('regDepartment')||val('regDepartment')===x.dept).map(x=>({...x,surveyRoom:X.stockOrigin[x.code],status:turn(x).result}))
  mountMap(list,x=>item('inventory',x.code,x.name,x.room+' · '+x.code,x.status))
 }
 b.insertAdjacentHTML('afterbegin',title('재물조사','',toggleMap(f))+(f.mode==='map'?'<div class="mapCard" id="mapCard"></div>':''))
 refresh()
 b.onchange=refresh
}
function toggleMap(f){
 return permitted().includes('map')?seg('mode',[['list','목록'],['map','도면']],f.mode||'list'):''
}
function elevatorPanel(){
 b.querySelector('.head').insertAdjacentHTML('afterend',card('교육관 승강기 · EV-01','<div class="row">'+X.liftIds.map((id,i)=>link('room',(i+1)+'층 승강장',id,'text')).join('')+'</div>'+facts([['정차층','1층 · 2층 · 3층'],['피트 / 상부','1,400 / 4,200 mm'],['관리 계약',X.contract.vendor],['계약 기간',X.contract.date],['연간 비용',money(X.contract.price)]])))
}
function ledgerRows(){
  const visible=new Set(d.rounds[0]?.rows.map(x=>x.code))
  return X.ledger.filter(x=>visible.has(x.code)||x.added&&d.me.rank>=2)
}
const visits=()=>X.visit[who]??=[]
function nearJobs(x){
 const p=mapped(x)
 if(!p)return []
 const distance=r=>r.id===p.id?0:r.floor===p.floor?1:2
 return pending().filter(y=>y.id!==x.id&&mapped(y)?.site===p.site).sort((a,b)=>distance(mapped(a))-distance(mapped(b))||rank(a)-rank(b))
}
function basketBtn(x){
 const exists=visits().includes(x.id)
 return act('basket',exists?'방문에서 빼기':'방문에 담기',exists?'text':'','', 'data-job="'+h(x.id)+'"')
}
function relatedPanel(id){
 const x=job(id),p=mapped(x)
 if(!x||d.me.rank<1)return
 const jobs=nearJobs(x)
 const notes=(X.notes[id]||[]).filter(n=>n.by===who||n.to===who||admin()).map(y=>'<div class="record"><b>'+h(person(y.by))+' → '+h(person(y.to))+'</b><p>'+h(y.note)+'</p></div>').join('')
 const tools='<div class="actions">'+(p&&can('도면')?link('map','도면 위치',x.target,'text','Map'):'')+(active(x)?basketBtn(x)+act('relay','메모 전달','text'):'')+'</div>'
 side.querySelector('.head').insertAdjacentHTML('afterend',tools+notes)
 if(!p){
   const old=siteOf(x)
   if(old?.old&&permitted().includes('changes'))side.querySelector('.head').insertAdjacentHTML('afterend',link('changes','공사 전 공간 · 이전 검토','','text','History'))
   else if(x.canAct&&active(x)&&!x.target)side.querySelector('.head').insertAdjacentHTML('afterend',act('assignPlace','위치 지정','text','Map'))
   return
 }
 const draw=(y)=>'<div class="visitRow">'+jobRow(y)+basketBtn(y)+'</div>'
 side.insertAdjacentHTML('beforeend',card('같이 확인할 일',[
  ['같은 공간',r=>r.id===p.id],['같은 층',r=>r.id!==p.id&&r.floor===p.floor],['같은 건물',r=>r.floor!==p.floor]
 ].map(([name,test])=>{
   const a=jobs.filter(y=>test(mapped(y)))
   return a.length?'<h3>'+name+' · '+a.length+'</h3>'+a.map(draw).join(''):''
 }).join('')||empty('같은 위치에 남은 업무가 없어요.'),link('visit','방문 목록','','text')))
}
function visit(){
 const xs=visits().map(job).filter(Boolean).filter(inRange)
 listing({heading:'현장 방문',summary:'방문할 곳 '+new Set(xs.filter(active).map(x=>mapped(x)?.id).filter(Boolean)).size+'곳 · 진행 '+xs.filter(active).length+'건',tools:link('jobs','업무 찾기','','primary','Plus'),choices:['진행 업무','내 담당','다른 담당','완료','전체'],placeholder:'건물, 공간, 증상 검색',
 rows:k=>xs.filter(x=>k==='전체'||(k==='완료'?!active(x):active(x)&&(k==='진행 업무'||(k==='내 담당')===x.canAct))).sort((a,b)=>String(mapped(a)?.site).localeCompare(String(mapped(b)?.site))||(mapped(a)?.floor||0)-(mapped(b)?.floor||0)||String(mapped(a)?.name).localeCompare(String(mapped(b)?.name))),
 row:x=>'<div class="visitRow">'+jobRow(x)+basketBtn(x)+'</div>'})
}
function relay(){
 const x=job(current.id),eligible=trial.users.filter(u=>u.enabled&&u.id!==who&&u.rank>=1&&X.roles.includes(u.id)&&E.snapshot(trial,u.id).jobs.some(y=>y.id===x.id&&y.canAct)).sort((a,b)=>a.rank-b.rank)
 if(!eligible.length)return toast('조치 가능한 다른 담당자가 없어요.')
 dialog('현장 메모 전달','<p>'+h(x.place)+'</p>'+pick('targetUser','담당자',eligible.map(u=>[u.id,u.name+' · '+X.roleNames[u.id]]))+'<label>현장 메모<textarea id="fieldNote" maxlength="480" placeholder="현장에서 확인한 내용을 남기세요."></textarea></label><small>이 탭에서 역할을 바꾸면 알림에서 확인할 수 있어요.</small><button id="sendNote" class="primary">메모 전달</button>')
 bind('sendNote',()=>{
  const note=val('fieldNote').trim(),to=val('targetUser')
  if(!note)return invalid('fieldNote','내용을 적어 주세요.')
  if(!eligible.some(u=>u.id===to)||!active(x))throw Error('현재 전달할 수 없어요.')
  ;(X.notes[x.id]??=[]).push({note,by:who,to})
  trial.alerts.push({seq:++trial.seq,to,topic:'유지보수',message:person(who)+' · '+note,target:x.id,at:new Date().toISOString()})
  pop.close();render(true);toast(person(to)+'님에게 체험용 메모를 전달했어요.')
 })
}
// Reviewed successors for this fixture only. Never infer a destination from list order.
function successionPlan(X,t){
 for(const [key,child,capacity,use] of [['0022','0001',16,'소규모 강의'],['0770','0005',20,'정보화 교육'],['1470','0009',16,'세미나']]){
  const group=X.pending.find(x=>x.old.endsWith(key))
  if(!group)throw Error('공사 전 공간을 확인하세요.')
  const id='ea870204-69ac-4cbd-a902-00000000'+child
  const target=X.rooms.find(x=>x.id===id)
  if(!group.kids.includes(id)||!target||target.noFloor||target.old)throw Error('승계할 공간을 확인하세요.')
  group.primary=id;target.people=capacity
  t.records.find(x=>x.id===id).usage=use
 }
 const id=X.pending.find(x=>x.old.endsWith('0022')).old
 const day=new Date(Date.parse(X.today)+86400000*(7+(5-new Date(X.today).getUTCDay()+7)%7)).toISOString().slice(0,10)
 t.venues.push({id,label:'강의실 102 · 공사 전',capacity:28,items:['좌석 배치']})
 t.bookings.push({id:'review-102',room:id,start:day+'T08:00',end:day+'T08:30',before:0,after:0,purpose:'융합 수업 준비 회의',contact:'융합학부',memo:'',items:['좌석 배치'],done:[],rev:1,by:'booking',at:X.today+'T00:00:00Z'})
}
function actionable(x){return x.kind!=='booking'&&!X.held[x.id]}
function moveRecords(batch){
 if(d.me.rank<2||!can('도면'))throw Error('관리 책임자가 변경할 수 있어요.')
 const copy=structuredClone(trial),tmp=structuredClone(X)
 for(const {group,to,chosen,hold=false,manual=false} of batch){
  if(!chosen.length)continue
  const dest=room(to),target=hold?'보류 · 이전 위치 유지':rec(to)?.label
  if(!hold&&(!target||!rec(to)?.used||dest?.old||dest?.noFloor||!dest||(!manual&&!group.kids.includes(to))))throw Error('현재 사용 중인 이관 공간을 확인하세요.')
  const valid=transferEntries(group)
  for(const it of chosen){
   if(it.kind==='booking'||!valid.some(x=>x.id===it.id&&x.kind===it.kind))throw Error('변경할 항목을 다시 확인하세요.')
   if(hold){tmp.held[it.id]=true;continue}
   delete tmp.held[it.id]
   if(it.kind==='asset'){
    const a=copy.records.find(x=>x.id===it.id&&x.location===group.old)
    a.location=to;a.rev++;a.label=target+' · '+a.label.split(' · ').at(-1)
    for(const j of copy.jobs.filter(x=>x.target===it.id&&active(x)))j.place=a.label
   }else{
    const row=tmp.ledger.find(y=>y.code===it.id)
    tmp.stock[it.id].room=to;row.room=target;row.building=labelOf(dest.site);row.moved=true
   }
  }
  const n=chosen.filter(x=>x.kind==='asset').length
  tmp.log.push({from:rec(group.old).label,to:target,by:person(who),name:(hold?'보류':manual?'이관':'기본 승계')+' · 시설 '+n+' · 재산 '+(chosen.length-n),n:chosen.length,items:chosen.map(x=>x.id),at:new Date().toISOString()})
 }
 copy.seq++;d=E.snapshot(copy,who);trial=copy;X=tmp
 render(true);toast('변경 내역을 기록했어요.')
}
function reviewBatch(groups,targets){
 const batch=groups.map((group,i)=>({group,to:targets[i],hold:!targets[i],chosen:transferEntries(group).filter(actionable)})).filter(a=>a.chosen.length)
 if(!batch.length)return toast('추가로 승계할 항목이 없어요. 보류 항목은 개별 이관하세요.')
 dialog('도면 변경에 따른 승계 확인',batch.map(({group,to,chosen})=>{
  const n=chosen.filter(x=>x.kind==='asset').length
  return '<div class="record"><b>'+h(room(group.old).name)+' → '+h(to?room(to).name:'후속 공간 없음 · 보류')+'</b><p>시설 '+n+'건 · 재산 '+(chosen.length-n)+'건</p></div>'
 }).join('')+'<p>진행 중인 시설 업무도 함께 이동해요. 예약은 재확인 전까지 이전 공간에 남고 과거 조사와 완료 이력은 유지돼요.</p><button class="primary" id="confirmMove">확정</button>')
 bind('confirmMove',()=>moveRecords(batch))
}
function reviewBookings(group,visible){
 const section=b.querySelector('.transfer')
 const candidates=venuePool().filter(v=>room(v.id)&&!room(v.id).noFloor&&rec(v.id)?.used)
 const choices=[['','예약 가능한 공간 선택'],...candidates.map(v=>[v.id,rec(v.id).label])]
 section.insertAdjacentHTML('beforeend','<p>예약별로 용도와 인원을 확인하세요. 준비·정리 시간을 포함해 중복을 검사해요.</p>'+pick('pending7','확인할 예약',visible.map(x=>[x.id,x.name]))+pick('venue7','변경할 공간',choices,group.primary)+'<div id="compare7"></div>'+field('attend7','실제 사용 인원','','number')+'<label class="confirm7"><input type="checkbox" id="purpose7">변경된 용도로 사용 가능한지 확인했습니다.</label>'+(d.canSchedule?'<button class="primary" id="rebook7">예약 변경 확정</button>':'<p>예약 담당자 또는 대리자가 확정할 수 있어요.</p>'))
 function compare(){
  const venue=candidates.find(v=>v.id===val('venue7')),id=venue?.id
  $('compare7').innerHTML=facts([['공사 전',rec(group.old).usage+' · '+room(group.old).people+'명'],['변경 후',id?rec(id).usage+' · '+(venue.capacity||'미정')+'명':'미선택']])
  $('purpose7').checked=false;$('attend7').value=''
 }
 $('venue7').onchange=$('pending7').onchange=compare;compare()
 bind('rebook7',()=>{
  const q=d.bookings.find(x=>x.id===val('pending7')&&x.room===group.old&&!x.cancelled)
  const v=candidates.find(x=>x.id===val('venue7')),n=+val('attend7')
  if(!q||!v)return invalid('venue7','예약과 공간을 확인하세요.')
  if(!Number.isInteger(n)||n<1||!v.capacity||n>v.capacity)return invalid('attend7','수용 인원 이내로 입력하세요.')
  if(!$('purpose7').checked)return invalid('purpose7','용도 확인이 필요해요.')
  command({...q,room:v.id,op:'booking',action:'save',done:[]})
  X.log.push({from:rec(group.old).label,to:rec(v.id).label,by:person(who),name:'예약 재확인 · '+n+'명',n:1,items:[q.id],at:new Date().toISOString()})
  render(true);toast('예약을 변경했어요.')
 })
}
function transferPanel(group,entries,defs,f){
 const choose=d.me.rank>=2,visible=entries.filter(x=>x.kind===f.kind)
 const options=group.kids.filter(id=>!room(id).noFloor&&!room(id).old&&rec(id)?.used)
 const targets=X.rooms.filter(x=>!x.old&&!x.noFloor&&rec(x.id)?.used)
 const title=id=>room(id).name+(id.endsWith('000000000002')?' (102-1호)':'')
 const ready=entries.filter(actionable),pending=entries.filter(x=>x.kind==='booking').length
 const section=b.querySelector('.transfer')
 section.innerHTML='<h2>'+h(room(group.old).name)+' · 승계 검토</h2>'+
 (ready.length&&choose?pick('successor7','시설·재산 기본 승계 공간',[['','후속 공간 없음 · 보류'],...options.map(id=>[id,title(id)])],group.primary)+
 '<button class="primary" id="inherit7">시설 '+ready.filter(x=>x.kind==='asset').length+'건 · 재산 '+ready.filter(x=>x.kind==='stock').length+'건 승계 검토</button>':'')+
 '<p>보류한 항목은 이전 위치에 남아요. 예약 '+pending+'건은 개별 확인이 필요해요.</p>'+
 seg('kind',Object.keys(defs).map(k=>[k,defs[k]+' '+entries.filter(x=>x.kind===k).length]),f.kind)
 bind('inherit7',()=>reviewBatch([group],[val('successor7')]))
 if(!visible.length){section.insertAdjacentHTML('beforeend',empty('남은 '+defs[f.kind]+' 항목이 없어요.'));return}
 if(f.kind==='booking')return reviewBookings(group,visible)
 section.insertAdjacentHTML('beforeend','<h3>개별 이관</h3><div class="line"><label><input type="checkbox" id="allMoves">모두 선택</label><small id="moveCount">0건 선택</small></div><div id="moveItems">'+visible.map((x,i)=>'<label><input type="checkbox" value="'+i+'"><span>'+h(x.name)+(x.other?'<small>'+h(x.other)+'</small>':'')+'</span>'+(X.held[x.id]?stat('보류'):'')+'</label>').join('')+'</div>'+
 (choose?pick('toRoom','이관할 공간',[['','대상 선택'],...targets.sort((x,y)=>Number(options.includes(y.id))-Number(options.includes(x.id))).map(x=>[x.id,rec(x.id).label+(x.name==='교구창고'?' (102-1호)':'')])])+'<div class="line"><button id="holdMoves">선택 보류</button><button id="applyMoves" class="primary">선택 이관</button></div>':'<p>관리 책임자가 이관 대상을 확정할 수 있어요.</p>'))
 const boxes=all('#moveItems input')
 function update(){
  const n=boxes.filter(x=>x.checked).length
  $('allMoves').checked=n===boxes.length;$('allMoves').indeterminate=n>0&&n<boxes.length
  $('moveCount').textContent=n+'건 선택'
 }
 $('allMoves').onchange=e=>{boxes.forEach(x=>x.checked=e.target.checked);update()}
 boxes.forEach(x=>x.onchange=update)
 function move(hold){
  const chosen=boxes.filter(x=>x.checked).map(x=>visible[x.value]),to=val('toRoom')
  if(!chosen.length)return toast('항목을 하나 이상 선택하세요.',true)
  if(!hold&&!targets.some(x=>x.id===to))return invalid('toRoom','이관할 공간을 선택하세요.')
  dialog('선택 항목 확인','<p>'+h(room(group.old).name)+' · '+defs[f.kind]+' '+chosen.length+'건 → '+h(hold?'보류':rec(to).label)+'</p><button class="primary" id="confirmMove">확정</button>')
  bind('confirmMove',()=>moveRecords([{group,to,chosen,hold,manual:true}]))
 }
 bind('holdMoves',()=>move(true));bind('applyMoves',()=>move(false))
}

function changes(){
 const f=current.f
 f.i??=Math.max(0,X.pending.findIndex(g=>room(g.old).floor===globalPlace().floor));f.version??='now';f.kind??='asset'
 const group=X.pending[f.i]||X.pending[0],r=room(group.old)
 const levels=pkg.history.drawingModel.versions.filter(v=>v.levelId==='academy-'+r.floor+'f')
 const ver=levels.find(a=>f.version==='old'?!a.planned&&!a.current:f.version==='plan'?a.planned:a.current)
 const doc=pkg.history.buildings[0].drawings.find(a=>a.id===ver.drawingId)
 const paths=doc.objects.filter(a=>a.type==='space').map(o=>{
  const hot=o.spaceUuid===r.id||group.kids.includes(o.spaceUuid)
  const vertices=(o.polygon||o.points).map(q=>({x:q.x+doc.viewAlignment.x,y:q.y+doc.viewAlignment.y})),p=centroid(vertices)
  return '<g class="area '+(hot?'isOn':'')+'"><polygon points="'+vertices.map(q=>q.x+','+(-q.y)).join(' ')+'"/><text text-anchor="middle" font-size="'+(hot?455:421)+'" x="'+p.x+'" y="'+(-p.y)+'">'+h(o.name)+'</text></g>'
 }).join('')
 const map='<svg class="floorArt" viewBox="-300 -15600 36600 16100" aria-label="'+h(ver.name)+'">'+paths+'</svg>'
 const entries=transferEntries(group),defs={asset:'시설',stock:'재산',booking:'예약 재확인'}
 const total=X.pending.flatMap(transferEntries)
 b.innerHTML=title('공간 변경','교육관 승강기 증설  ·  이전 미정 '+total.length+'건','')+
 '<div class="changeGrid"><div class="stack">'+card('공간 분할 이력',seg('space',X.pending.map((x,i)=>[i,room(x.old).floor+'층 '+room(x.old).name+' · '+transferEntries(x).length]),f.i)+'<div class="comparison">'+map+'</div><div class="line">'+seg('version',[['old','공사 전'],['plan','설치 계획'],['now','준공']],f.version)+'<small>'+h(ver.appliedDate||ver.modifiedDate||ver.name)+' · '+h(ver.drawingId)+'</small></div><p class="pad">'+h(r.name)+' → '+group.kids.map(k=>room(k).name).join(' · ')+'</p><small>승강로와 바닥이 없는 곳은 이전 대상에서 제외했어요.</small>')+
 card('이전 기록 '+X.log.length,X.log.slice().reverse().map(x=>'<div class="record"><b>'+h(x.name)+' · '+x.n+'건</b><p>'+h(x.from)+' → '+h(x.to)+'</p><small>'+h(x.by)+' · '+date(x.at)+'</small></div>').join('')||empty('아직 변경한 기록이 없어요.'))+
 card('공사 이력',X.works.filter(x=>room(x.room)?.floor===r.floor&&room(x.room)?.site==='academy').map(x=>item('room',x.room,x.title,rec(x.room)?.label+' · '+x.date)).join(''))+'</div>'+
 '<section class="card transfer"></section></div>'
 transferPanel(group,entries,defs,f)
}
function transferEntries(group){
 const id=group.old
 return [...d.records.filter(a=>a.kind==='asset'&&a.location===id).map(a=>({id:a.id,name:a.category+' · '+a.qr,kind:'asset',other:d.jobs.find(j=>j.target===a.id&&active(j))?.note})),
 ...ledgerRows().filter(a=>X.stock[a.code]?.room===id).map(a=>({id:a.code,name:a.name+' · '+a.code,kind:'stock'})),
 ...d.bookings.filter(q=>q.room===id&&!q.cancelled&&q.end>X.today+'T00:00'&&q.id).map(q=>({id:q.id,name:q.start.replace('T',' ')+' · '+q.purpose,kind:'booking'}))]
}
let packets
function resetPackets(loaded=false){
 const drawings=new Map()
 if(loaded)for(const s of pkg.scene.current)drawings.set(s.level,{...s,fingerprint:pkg.doc.drawingModel.records[s.drawing].fingerprint})
 packets={packageId:pkg.doc.packageId,drawings}
}
resetPackets(true)
function scopeReview(){
 const key=plainView().f.packet=val('incomingScope7')
 const sample=pkg.samples[key==='academy'?campusKey:key]
 const source=sample.scene.current.filter(x=>key!=='academy'||x.building==='academy')
 const included=sample.scene.partial?source.filter(x=>sample.doc.scope.requestedDrawingIds.includes(x.drawing)):source
 const groups=X.pending.filter(g=>included.some(x=>x.building===room(g.primary).site&&x.level===room(g.primary).level))
 const rows=groups.flatMap(transferEntries),ready=rows.filter(actionable)
 $('summary7').innerHTML=facts([['반영할 층',included.map(x=>labelOf(x.building)+' '+X.rooms.find(r=>r.site===x.building&&r.level===x.level&&!r.old).floor+'층').join(' · ')],['기본 승계','시설 '+ready.filter(x=>x.kind==='asset').length+'건 · 재산 '+ready.filter(x=>x.kind==='stock').length+'건'],['예약 재확인',rows.filter(x=>x.kind==='booking').length+'건']])+
 '<p>준공 도면은 반영돼 있어요. 선택한 층의 미처리 항목만 승계해요. 다른 층, 직접 등록한 공간과 보류 항목은 유지해요.</p>'+
 groups.map(g=>'<div class="record">'+h(room(g.old).name)+' → '+h(rec(g.primary)?.used?room(g.primary).name:'보류')+'</div>').join('')+
 (d.me.rank>=2&&ready.length?'<button class="primary" id="batch7">범위 내 승계 검토</button>':'')+
 (groups.length?'<button id="reviewScope7">개별 검토</button>':empty('이 범위에는 변경된 공간이 없어요.'))
 bind('batch7',()=>reviewBatch(groups,groups.map(g=>rec(g.primary)?.used?g.primary:'')))
 bind('reviewScope7',()=>go('changes','',{i:X.pending.indexOf(groups[0])}))
}
function files(){
 const seen=packets.drawings
 b.innerHTML=title('도면 업데이트','PieniPlan Build 149 · 가상 기관 예제 5개 전용')+
 '<div class="split"><div class="stack">'+card('도면 업데이트 범위',pick('incomingScope7','반영 대상',[['academy','교육관 한 동'],['partial-2f','교육관 2층만'],['annex','실습관 한 동'],[campusKey,'준공본 전체']],current.f.packet)+'<div id="summary7"></div>')+card('수신한 예제',Object.entries(pkg.samples).map(([k,a])=>'<button class="item" data-sample="'+k+'">'+glyph('FileInput')+'<span class="grow"><b>'+sampleNames[k]+'</b><small>'+k+'.ppkg · '+a.size+'장</small></span>'+stat('확인')+'</button>').join('')+'<label class="pad">같은 예제 파일 다시 검사<input id="incoming" type="file" accept=".ppkg"></label>')+
 card('준공본 검증',facts([['운영 도면','교육관 3장 · 실습관 1장'],['고유 공간',pkg.scene.rooms.length+'개 · 면적 집계 34개'],['정차층','승강기 1대 · 3개 층'],['객체',pkg.scene.current.reduce((n,x)=>n+x.objectCount,0)+'개'],['부지','교육관 +600 mm · 실습관 0 mm']]))+'</div>'+
 '<div class="stack">'+card('부분 도면 합치기','<p>준공본 사본 또는 빈 작업판에 도면을 차례로 추가해 보세요. 기존 캠퍼스와 업무는 그대로 유지돼요.</p><div class="row pad">'+act('clearPackets','처음 가져오기 · 빈 작업판')+act('loadPackets','준공본 사본')+'</div><div class="row pad">'+act('joinSchool','교육관 한 동')+act('joinA','교육관 2층 추가')+act('joinB','실습관 추가')+'</div><div class="pad" role="status">'+h(packets.result||'작업판에 '+seen.size+'개 층이 있어요.')+'</div>'+Array.from(seen.values()).map(x=>'<div class="record"><b>'+labelOf(x.building)+' · '+h(x.level)+'</b><small>'+h(x.drawing)+'</small></div>').join('')+(seen.size<4?'<p>부분 도면은 승강로 전체 연결을 확정하지 않아요.</p>':''))+'</div></div>'
 $('incomingScope7').onchange=scopeReview;scopeReview()
 $('incoming').onchange=async e=>{
  try{
   const file=e.target.files[0];if(!file)return
   const key=file.name.replace(/\.ppkg$/,'')
   if(file.size>1200000||!Object.hasOwn(pkg.samples,key))throw Error('이 화면에서 받은 예제만 선택할 수 있어요.')
   await receive149(key,new Uint8Array(await file.arrayBuffer()));if([campusKey,'partial-2f','annex'].includes(key)){$('incomingScope7').value=key;scopeReview()}else go('changes');toast('원본과 내용이 일치해요.')
  }catch(e){fail(e)}
 }
}
function inspectSample(k){
 const a=pkg.samples[k]
 dialog(sampleNames[k],'<p><a download="'+h(k)+'.ppkg" href="data:application/octet-stream;base64,'+packed149[k][1]+'">'+h(k)+'.ppkg 내려받기</a></p>'+facts([['포함 도면',a.size+'장'],['사용 범위',a.scene?.partial?'선택한 범위':k===oldKey?'공사 전 · 대조용':'전체'],['현재 도면',Object.keys(a.ops).length+'장']])+'<small class="hash">SHA-256 '+a.hash+'</small>'+a.doc.buildings.map(y=>'<p>'+h(y.name)+' · '+y.drawings.length+'장</p>').join('')+(k===oldKey||k==='renovation'?link('changes','공사 전후 비교','','primary'):link('map','준공 도면 보기','','primary')))
}
const homeLabels=['먼저 확인할 일','재물조사','시설 예약','최근 알림','캠퍼스 현황']
function homeOrder(){
 const p=perRole()
 return p.order||[4,0,...(d.me.home||defaultOrder()).map(x=>E.sections.indexOf(x)).filter(i=>i>0&&i<4),1,2,3].filter((v,i,a)=>a.indexOf(v)===i)
}
function organize(shortcuts=false){
 const p=perRole(),fav=favorites()
 const enabled=new Set(shortcuts?p.favs:(d.me.home||defaultOrder()).map(x=>E.sections.indexOf(x)))
 const sizes={...p.sizes}
 const rows=shortcuts?[...new Set([...p.favs,...fav.map(x=>x[0])])].filter(k=>fav.some(x=>x[0]===k)):homeOrder().slice()
 const label=k=>shortcuts?fav.find(x=>x[0]===k)[1]:homeLabels[k]
 dialog(shortcuts?'바로가기 편집':'홈 구성','<p>표시할 항목과 순서'+(shortcuts?'':' 및 카드 너비')+'를 정하세요.</p><div id="sort"></div><button class="primary" id="applyOrder">'+(shortcuts?'적용':'홈에 적용')+'</button>')
 function draw(){
  $('sort').innerHTML=rows.map((k,i)=>'<div class="sortRow"><label><input type="checkbox" '+(enabled.has(k)?'checked':'')+'>'+label(k)+'</label>'+
   (shortcuts?'':'<select aria-label="'+label(k)+' 너비">'+[['auto','기본'],['4','작게'],['6','절반'],['8','넓게'],['12','전체']].map(([v,l])=>'<option value="'+v+'" '+(sizes[k]===v?'selected':'')+'>'+l+'</option>').join('')+'</select>')+
   [-1,1].map(n=>'<button aria-label="'+label(k)+(n<0?' 위로':' 아래로')+'" data-step="'+n+'" '+(rows[i+n]==null?'disabled':'')+'>'+(n<0?'↑':'↓')+'</button>').join('')+'</div>').join('')
  all('.sortRow',pop).forEach((el,i)=>{
   const k=rows[i]
   el.querySelector('input').onchange=e=>e.target.checked?enabled.add(k):enabled.delete(k)
   if(!shortcuts)el.querySelector('select').onchange=e=>sizes[k]=e.target.value
   all('button',el).forEach(btn=>btn.onclick=()=>{
    const j=i+Number(btn.dataset.step);[rows[i],rows[j]]=[rows[j],k];draw();all('.sortRow input',pop)[j].focus()
   })
  })
 }
 draw();bind('applyOrder',()=>{
  const selected=rows.filter(k=>enabled.has(k))
  if(shortcuts){p.favs=selected;pop.close();refreshNav();return}
  if(!selected.length){$('sort').previousElementSibling.textContent='표시할 카드를 한 개 이상 선택하세요.';return}
  Object.assign(p,{sizes,order:rows})
  send({op:'preferences',home:selected.map(i=>E.sections[i])})
 })
}
function order(){organize()}
function tableRow(view,x){
 const r=siteOf(x),site=r?labelOf(r.site):'미지정',sp=r?.old?'이전 '+r.name:r?.name||'–',level=r?.floor?r.floor+'층':'–'
 const emit=(to,id,cells,status)=>({to,id,cells:{...cells,상태:status}})
 if(view==='rooms'||view==='assets'){
  if(x.kind==='room'){
   const count=d.jobs.filter(y=>active(y)&&atPlace(y,x.id)).length
   return {to:'room',id:x.id,cells:{'건물':site,'층':level,'공간명':r?.name||x.label,'담당 부서':x.department,'용도':x.usage,'면적(㎡)':r?.noFloor?'제외':r?.area,'시설 수':inRoom(x.id).length,'사용 상태':r.noFloor?'바닥 없음':x.used?'사용':'미사용','진행 업무':count}}
  }
  return emit('asset',x.id,{'분야':x.field||'미분류','시설명':x.category||x.label.split(' · ').at(-1),'관리번호':x.qr,'건물':site,'층':X.service[x.id]?.length?X.service[x.id].map(id=>room(id).floor).join('·')+'층':level,'공간':sp,'업무 수':d.jobs.filter(y=>active(y)&&y.target===x.id).length},x.status)
 }
 if(view==='stock')return emit('property',x.code,{'재산번호':x.code,'품명':x.name,'건물':site,'층':level,'공간':sp,'부서':x.dept,'수량':x.qty,'취득 연도':X.stock[x.code]?.year},x.status)
 if(view==='review')return emit('request',x.id,{'대상':x.search||'시설 요청','요청 구분':x.type,'내용':describe(x),'요청자':person(x.by),'요청일':date(x.at)},x.status)
 return emit('job',x.id,{'작업 대상':x.place.split(' · ').at(-1),'건물':site,'층':level,'공간':sp,'분야':x.field||x.category,'신고 내용':x.note||x.reply,'접수일':date(x.at),'기한':x.due},active(x)&&tone(x)==='red'?x.critical?'긴급':'기한 경과':x.status)
}
function denseTable(view,data,f,draw,size){
 const keys=Object.keys(data[0].cells),visit=view==='visit'
 const sorted=k=>k===f.sort?(f.dir>0?'ascending':'descending'):'none'
 const header=keys.map((k,i)=>'<th scope="col" aria-sort="'+sorted(k)+'"><button data-sort="'+i+'">'+k+(k===f.sort?f.dir>0?' ↑':' ↓':'')+'</button></th>').join('')
 const body=data.slice(f.page*size,(f.page+1)*size).map(({to,id,cells})=>{
  const row=keys.map((k,i)=>{
   const val=String(cells[k]??'–')||'–'
   return '<td title="'+h(val)+'">'+((view==='rooms'?k==='공간명':view==='assets'?k==='시설명':i===0)?link(to,val,id,'text'):k==='상태'||k==='사용 상태'?stat(val):view==='rooms'&&+val&&['시설 수','진행 업무'].includes(k)?link(k==='시설 수'?'assets':'jobs',val+'건',id,'count7'):h(val))+'</td>'
  }).join('')
  return '<tr>'+row+(visit?'<td>'+basketBtn(job(id))+'</td>':'')+'</tr>'
 }).join('')
 $('rows').innerHTML='<div class="scroll6" tabindex="0" aria-label="'+pages[view][0]+' 목록"><table class="grid6"><thead><tr>'+header+(visit?'<th scope="col">방문</th>':'')+'</tr></thead><tbody>'+body+'</tbody></table></div>'
 const host=$('rows').firstElementChild
 host.scrollLeft=f.left||0;host.scrollTop=f.top||0
 host.onscroll=()=>{if(host.isConnected){f.left=host.scrollLeft;f.top=host.scrollTop}}
 host.onclick=e=>{
  const el=e.target.closest('[data-sort]')
  if(el){
   const k=keys[+el.dataset.sort]
   f.dir=f.sort===k?-f.dir:1;f.sort=k;f.page=0;f.top=0;draw()
   $('rows').querySelector('[data-sort="'+el.dataset.sort+'"]').focus({preventScroll:true})
  }else if(!e.target.closest('button')&&!getSelection().toString())e.target.closest('tbody tr')?.querySelector('button[data-to]')?.click()
 }
}

/* A shared list path preserves the current query, page and filter on Back. */
function listing({heading,summary,tools,choices=[],selected,extra='',placeholder,rows,row,size=25}){
 const f=current.f,view=current.to;f.choice??=selected||choices[0];f.q??='';f.page??=0
 b.innerHTML=title(heading,summary,(['assets','rooms'].includes(view)?'':toggleMap(f))+(tools||''))+'<section class="card list6"><div class="filters">'+(choices.length?'<div class="seg" role="group" aria-label="목록 구분">'+choices.map(k=>'<button aria-pressed="'+(f.choice===k)+'" data-filter="'+h(k)+'">'+h(k)+'</button>').join('')+'</div>':'')+extra+
 '<label class="finder">'+I('Search')+'<input id="find" type="search" aria-label="'+h(placeholder)+'" placeholder="'+h(placeholder)+'" value="'+h(f.q)+'"></label></div><div id="stats" class="meta" role="status"></div><div id="rows"></div><div id="pages" class="row"></div></section>'
 function draw(){
  const query=f.q.toLowerCase().replace(/\s/g,'')
  const data=rows(f.choice).filter(inRange).map(x=>({...tableRow(view,x),raw:x})).filter(y=>!query||[...Object.values(y.cells),...Object.values(y.raw)].filter(v=>['string','number'].includes(typeof v)).join(' ').toLowerCase().replace(/\s/g,'').includes(query))
  if(f.sort)data.sort((x,y)=>f.dir*String(x.cells[f.sort]??'').localeCompare(String(y.cells[f.sort]??''),'ko',{numeric:true}))
  const a=data.map(x=>x.raw)
  if(f.mode==='map'&&permitted().includes('map')){
   $('stats').textContent=a.length.toLocaleString()+'건'
   $('rows').innerHTML='<div class="mapCard" id="mapCard"></div>'
   $('pages').innerHTML='';mountMap(a,row);return
  }
  const max=Math.max(0,Math.ceil(a.length/size)-1)
  f.page=Math.min(f.page,max)
  $('stats').textContent=a.length.toLocaleString()+'건'+(a.length>size?'  ·  '+(f.page*size+1)+'–'+Math.min(a.length,(f.page+1)*size)+'번째':'')
  if(a.length)denseTable(view,data,f,draw,size)
  else $('rows').innerHTML=empty('조건에 맞는 항목이 없어요.')+act('clear','조건 초기화','text')
  $('pages').innerHTML=max?'<button id="prev" '+(!f.page?'disabled':'')+'>'+I('ArrowLeft')+'이전</button><small>'+(f.page+1)+' / '+(max+1)+'</small><button id="next" '+(f.page===max?'disabled':'')+'>다음'+I('ArrowRight')+'</button>':''
  for(const [k,v] of [['prev',-1],['next',1]])bind(k,()=>{f.page+=v;f.top=0;draw();$('stats').scrollIntoView({block:'center'});$('rows').querySelector('button')?.focus({preventScroll:true})})
 }
 $('find').oninput=()=>{f.q=$('find').value;f.page=f.top=0;draw()}
 all('[data-filter]',main).forEach(el=>el.onclick=()=>{f.choice=el.dataset.filter;f.page=f.top=f.left=0;delete f.sort;all('[data-filter]',main).forEach(t=>t.setAttribute('aria-pressed',String(t===el)));draw()})
 draw();return draw
}
const iconFor=a=>/소화|화재|감지|유도/.test(a.category)?'FireExtinguisher':/출입/.test(a.category)?'KeyRound':'Wrench'
function assetRow(a){
 const count=d.jobs.filter(x=>active(x)&&x.target===a.id).length
 return item('asset',a.id,a.label,[a.qr,a.field,count?'진행 업무 '+count+'건':''].filter(Boolean).join(' · '),a.status,iconFor(a))
}
function registerItem(kind){
 if(!admin())return
 const isRoom=kind==='room',site=globalPlace().site||'academy'
 const locations=X.rooms.filter(r=>!r.old&&!r.noFloor)
 dialog(isRoom?'공간 등록':'시설 등록',
  (isRoom?pick('building6','건물',Object.entries(campusSites).map(([k,v])=>[k,v[1]]),site)+'<div id="level6"></div>':
  pick('room6','설치 공간',locations.map(r=>[r.id,rec(r.id).label]),locations.find(inRange)?.id))+
  field('name6',isRoom?'공간명':'시설명')+
  (isRoom?field('dept6','담당 부서','시설팀')+field('usage6','용도'):field('code6','관리번호','PA-'+String(d.records.length+1).padStart(5,'0')))+
  '<p id="warn6" role="alert"></p><button id="save6" class="primary">등록</button>')
 if(isRoom){
  $('building6').onchange=()=>{
   const floors=campusSites[val('building6')][3]
   $('level6').innerHTML=floors?pick('floor6','층',Array.from({length:floors},(_,i)=>[i+1,(i+1)+'층']),globalPlace().floor):''
  }
  $('building6').onchange()
 }
 bind('save6',()=>{
  try{
   const name=val('name6'),id=crypto.randomUUID()
   if(!name||name.length>40)throw Error('이름을 1~40자로 적어 주세요.')
   const r=isRoom?{name,id,manual:true,site:val('building6'),floor:+val('floor6')}:room(val('room6'))
   if(!r||r.old||r.noFloor)throw Error('현재 사용하는 공간을 골라 주세요.')
   if(isRoom&&locations.some(a=>a.name===name&&a.floor===r.floor&&a.site===r.site))throw Error('이 층에 같은 이름의 공간이 있어요.')
   if(!isRoom&&!val('code6'))throw Error('관리번호가 필요해요.')
   const record=isRoom?{kind,id,label:placeTitle(r)+' '+name,used:true,department:val('dept6'),usage:val('usage6')}:
     {kind,id,label:rec(r.id).label+' · '+name,category:name,location:r.id,qr:val('code6'),status:'사용'}
   command({op:'add',packet:{format:'FM-Operations-1',doc:trial.doc||'pieni-academy',rows:[record]}})
   if(isRoom)X.rooms.push(r)
   if(!inRange(r))perRole().place={site:r.site,floor:r.floor}
   pop.close()
   plainView().f={choice:'전체',q:isRoom?name:record.qr}
   go(kind,id);toast('등록했어요.')
  }catch(e){$('warn6').textContent=e.message}
 })
}
function rooms(id){
 const f=current.f,asset=current.to==='assets',g=globalPlace()
 const data=d.records.filter(x=>asset?x.kind==='asset'&&(!id||atPlace(x,id)):x.kind==='room'&&room(x.id)&&!room(x.id).old)
 const opts=(key,title,values)=>pick(key,title,[['','전체'],...new Set(values.filter(Boolean).sort((a,b)=>a.localeCompare(b,'ko')))],f[key])
 const place=pick('building7','건물',[['','전체 건물'],...Object.entries(campusSites).map(([id,a])=>[id,a[1]])],g.site)+
 pick('level7','층',[['0','전체 층'],...Array.from({length:g.site?campusSites[g.site][3]:Math.max(...Object.values(campusSites).map(v=>v[3]||0))},(_,i)=>[i+1,(i+1)+'층'])],g.floor)
 const extra=asset?opts('type7','종류',data.map(r=>r.category))+pick('state7','상태',[['','전체'],'점검 · 수리',...new Set(data.map(r=>r.status).filter(Boolean))],f.state7):opts('dept7','부서',data.map(r=>r.department))+opts('use7','용도',data.map(r=>r.usage))
 const draw=listing({heading:asset?'설치 시설':'공간 목록',summary:id?rec(id)?.label:'',tools:(id?link('assets','공간 선택 해제','','text'):'')+(admin()?act(asset?'assetAdd':'roomAdd',asset?'시설 등록':'공간 등록','primary','Plus'):''),
 choices:asset?['전체',...new Set(data.map(r=>r.field||'미분류'))]:[],extra:place+extra,placeholder:asset?'시설명, 관리번호, 공간 검색':'건물, 공간명, 부서 검색',
 rows:k=>data.filter(r=>asset?(k==='전체'||(r.field||'미분류')===k)&&(!f.type7||r.category===f.type7)&&(!f.state7||(f.state7==='점검 · 수리'?/점검|수리/.test(r.status):r.status===f.state7)):
 (!f.dept7||f.dept7===r.department)&&(!f.use7||f.use7===r.usage)).sort((a,b)=>{
 const x=siteOf(a),y=siteOf(b)
 return (asset?(a.field||'').localeCompare(b.field||'','ko'):0)||Object.keys(campusSites).indexOf(x?.site)-Object.keys(campusSites).indexOf(y?.site)||(x?.floor||0)-(y?.floor||0)||(x?.name||'').localeCompare(y?.name||'','ko',{numeric:true})
 })})
 $('building7').onchange=()=>selectRange(val('building7'),0)
 $('level7').onchange=()=>selectRange(g.site,+val('level7'))
 for(const key of ['type7','state7','dept7','use7'])if($(key))$(key).onchange=()=>{f[key]=val(key);f.page=f.top=0;draw()}
}
function ref(id){
 const r=rec(id)
 return r&&staff()&&r.kind!=='drawing'?link(r.kind,id===r.location?'연결 공간':r.label,id,'text',r.kind==='room'?'Building2':'Wrench'):''
}
const mapBtn=r=>mapped(r)&&can('도면')&&(!mapped(r)?.manual||!['academy','annex'].includes(mapped(r).site))?link('map','도면 위치',r.id,'','Map'):''
const reportBtn=r=>d.canReport&&(!r.status||E.states.includes(r.status))?'<button id="reportAsset" class="primary" '+dest('report',r.id)+'>'+I('Plus')+'시설 신고</button>':''
const related=ids=>d.jobs.filter(x=>ids.includes(x.target)).reverse().sort((x,y)=>Number(active(y))-Number(active(x)))
function space(id){
 const r=rec(id);if(!r)return b.replaceChildren()
 const sp=room(id),assets=inRoom(id),works=X.works.filter(x=>x.room===id),ac=X.access[id],jobs=related([id,...assets.map(a=>a.id)])
 const inv=can('재물조사')?ledgerRows().filter(x=>X.stock[x.code]?.room===id):[]
 const venue=!sp?.old&&d.venues.find(v=>v.id===id)
 b.innerHTML=title(r.label,'Pieni Academy · '+(r.department||'미배정'),mapBtn(r)+(sp?.old?'':act('revise','정보 변경','', 'Settings2')+reportBtn(r)))+
 '<div class="split"><div class="stack">'+
 card('공간 정보',facts([['용도',r.usage],['사용 여부',r.used==null?'미지정':r.used?'사용 중':'미사용'],['도면 면적',sp?sp.noFloor?'바닥 제외':sp.area==null?'직접 등록':sp.area+'㎡':''],['수용 인원',sp?.people?sp.people+'명':'']])+
 (venue||inv.length?'<div class="row pad">'+(venue?link('booking','예약 일정',id,'text','Calendar'):'')+(inv.length?link('stock','재산 대장 '+inv.length+'건',id,'text','Folder'):'')+'</div>':''))+
 (venue&&can('예약')?card('예약 내역','<div id="roomBookings"></div>','<input type="date" id="roomDay" aria-label="예약 날짜" value="'+X.today+'">'):'')+card('연결 시설 '+assets.length,assets.map(assetRow).join('')||empty('연결된 시설이 없어요.'))+'</div><div class="stack">'+
 card('유지보수 '+jobs.length,jobs.map(jobRow).join('')||empty())+
 card('공사 이력',works.map(x=>'<div class="record"><b>'+h(x.title)+'</b><p>'+h(x.note)+'</p><small>'+h([x.date,x.vendor,money(x.cost)].join(' · '))+'</small></div>').join('')||empty())+
 (ac&&d.me.rank>=2?card('출입 정보','<details><summary>'+h(ac.method)+' · '+h(ac.level)+'</summary><p>'+h(ac.note)+'</p><b>'+h(ac.code)+'</b><small> · 체험용 식별자</small></details>'):'')+
 '</div></div>'
 if($('roomDay')){$('roomDay').onchange=()=>drawRoomBookings(id);drawRoomBookings(id)}
}
function linkedRecords(kind,id){
 if(!can('재물조사')||!can('시설')||!staff())return ''
 const assets=kind==='asset',rows=ledgerRows()
 const match=assets?rows.find(x=>x.code===X.propertyLinks[id]):d.records.find(x=>x.kind==='asset'&&X.propertyLinks[x.id]===id)
 if(!match&&(!assets||d.me.rank<2))return ''
 const label=assets?'연결 재산':'연결 시설'
 return card(label,match?assets?item('property',match.code,match.name,match.code+' · '+match.room):assetRow(match):empty('같은 물품의 재산번호를 직접 연결할 수 있어요.'),assets&&d.me.rank>=2?act('pair7',match?'연결 해제':'재산 연결','text'):'')
}
function pairProperty(){
 if(current.to!=='asset'||d.me.rank<2||!can('재물조사')||!can('시설'))return
 const id=current.id,prior=X.propertyLinks[id]
 const rows=ledgerRows(),asset=rec(id)
 dialog(prior?'재산 연결 해제':'재산 연결','<p>'+h(asset.label)+'</p>'+(prior?'<p>'+h(prior)+'</p>':field('pairCode7','재산번호')+'<p id="pairInfo7" role="status"></p>')+'<small>연결해도 각 대장의 위치와 이력은 그대로 유지돼요.</small><button class="primary" id="pairSave7">'+(prior?'연결 해제':'연결 확정')+'</button>')
 const find=()=>rows.find(x=>x.code===val('pairCode7').toUpperCase())
 if(!prior)$('pairCode7').oninput=()=>{const x=find();$('pairInfo7').textContent=x?[x.name,x.room,x.dept].join(' · '):'재산번호를 확인하세요.'}
 bind('pairSave7',()=>{
  if(prior)delete X.propertyLinks[id]
  else{
   const x=find()
   if(!x||Object.values(X.propertyLinks).includes(x.code))return invalid('pairCode7','조회 가능한 미연결 재산번호를 입력하세요.')
   X.propertyLinks[id]=x.code
  }
  render(true)
 })
}
function facility(id){
 const a=rec(id);if(!a)return b.replaceChildren()
 const x=X.assets[id]||{},xs=related([id]),checks=X.checks.filter(q=>q.target===id)
 const linked=d.requests.filter(q=>q.target===id).reverse()
 b.innerHTML=title(a.category||a.label,(a.qr||'번호 없음')+' · '+(a.field||'담당 미지정'),mapBtn(a)+(E.states.includes(a.status)?act('inspect','점검 기록','','ClipboardCheck'):'')+reportBtn(a))+
 '<div class="split"><div class="stack">'+
 linkedRecords('asset',id)+card('설치 정보',ref(a.location)+facts([['관리번호',a.qr],['제조사',x.maker],['모델',x.model],['설치일',x.installed],['다음 점검',x.next],['담당 분야',a.field]])+(a.previous?ref(a.previous):'')+(a.next?ref(a.next):''),stat(a.status))+
 card('유지보수 '+xs.length,xs.map(jobRow).join('')||empty('접수된 업무가 없어요.'))+'</div><div class="stack">'+
 card('점검 · 변경 이력',linked.map(requestRow).join('')+checks.map(c=>'<div class="record"><div class="line"><b>'+h(c.note)+'</b>'+stat(c.status)+'</div><small>'+h(c.date+' · '+person(c.by))+'</small></div>').join('')||empty())+'</div></div>'
}
function editRecord(inspect){
 const r=rec(current.id)
 dialog(inspect?'시설 점검 기록':'공간 정보 변경','<p>'+h(r.label)+'</p>'+ (inspect?pick('updateValue','점검 결과',E.states.filter(x=>x!=='보관'),r.status):pick('changeType','변경 항목',['용도','배정','사용 여부'])+'<div id="editValue"></div>')+
 '<small>담당 분야와 권한에 따라 즉시 반영되거나 검토 요청으로 남아요.</small><button id="submitEdit" class="primary">기록 저장</button>')
 if(!inspect){
  $('changeType').onchange=()=>$('editValue').innerHTML=val('changeType')==='사용 여부'?pick('updateValue','사용 여부',['사용','미사용'],r.used?'사용':'미사용'):field('updateValue',val('changeType')==='배정'?'담당 부서':'공간 용도',val('changeType')==='배정'?r.department:r.usage)
  $('changeType').onchange()
 }
 bind('submitEdit',()=>{
  const type=inspect?'점검':val('changeType'),value=type==='사용 여부'?val('updateValue')==='사용':val('updateValue'),id=crypto.randomUUID()
  command({op:'request',items:[{id,target:r.id,revision:r.rev,base:E.display(r),type,value,offline:false}]})
  pop.close();go('request',id);toast('저장 결과 · '+req(id).status)
 })
}
function jobs(id){
 const f=current.f,where=f.location
 const accessible=d.jobs.filter(x=>!id||atPlace(x,id)).filter(inRange).filter(x=>matchesFloor(x,where))
 listing({heading:staff()?'유지보수':'내 신고',summary:(where?placeTitle(where)+' · ':'')+'진행 '+accessible.filter(active).length+'건 · 완료 '+accessible.filter(x=>!active(x)).length+'건',tools:(id?link('jobs',rec(id)?.label+' · 해제','','text'):'')+(where?act('clear','모든 위치','text'):'')+(d.canReport?link('report','시설 신고','','primary','Plus'):''),
 choices:staff()?['진행 업무','내 담당','보류','완료','전체']:['전체','진행 업무','완료'],placeholder:'위치, 분야, 내용 검색',
 rows:k=>accessible.slice().reverse().filter(x=>k==='전체'||k==='내 담당'&&x.canAct&&active(x)||k==='진행 업무'&&active(x)||x.status===k),row:jobRow})
}
function invalid(id,msg){
 const el=$(id);el?.setAttribute('aria-invalid','true');el?.focus();el?.addEventListener('input',()=>el.removeAttribute('aria-invalid'),{once:true})
 toast(msg,true);return false
}
function workOrder(id){
 const x=job(id);if(!x)return jobs()
 if(x.canAct&&active(x)){
  FMServices.jobs({...ctx(),data:{...d,jobs:[x]}})
  const form=b.querySelector('#jobList details')
  b.replaceChildren(form);form.open=true;form.classList.add('card','editJob');form.id='editJob'
  form.querySelector('summary').textContent='조치 기록'
  const fields=document.createElement('div');fields.className='jobFields'
  fields.append(...Array.from(form.children).slice(1))
  form.append(fields)
  const more=document.createElement('details');more.className='supplement'
  more.innerHTML='<summary>업체 · 비용 · 작업 사진</summary><div class="regGrid"></div>'
  const vendor=$('vendor0').parentElement
  vendor.before(more)
  more.lastElementChild.append(vendor,$('cost0').parentElement,$('photo0').parentElement)
  $('state0').parentElement.firstChild.data='상태'
  $('note0').placeholder='어떤 조치를 했는지 남겨 주세요.'
  $('note0').parentElement.firstChild.data='처리 내용'
  const action=$('act0').onclick
  $('act0').onclick=e=>{
   if(!val('note0'))return invalid('note0','처리 내용을 적어 주세요.')
   if(val('state0')==='보류'&&!val('due0'))return invalid('due0','보류할 때는 재확인 날짜를 선택하세요.')
   if(val('state0')==='완료'&&x.inspection&&!val('final0'))return invalid('final0','점검을 마친 시설의 상태를 선택하세요.')
   if(+val('cost0')<0||!Number.isSafeInteger(+val('cost0'))){more.open=true;return invalid('cost0','비용은 0 이상의 정수로 입력하세요.')}
   return action(e)
  }
  $('state0').onchange=()=>{$('note0').parentElement.firstChild.data=val('state0')==='보류'?'보류 사유':'처리 내용';if($('final0'))$('final0').parentElement.hidden=val('state0')!=='완료';$('due0').parentElement.hidden=val('state0')==='완료'}
  $('state0').onchange()
 }else b.replaceChildren()
 const photo=u=>/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(u||'')?'<img class="photo" alt="현장 사진" src="'+u+'">':''
 const steps=(x.steps||[]).slice().reverse().map(st=>'<div class="record"><div class="line"><b>'+h(st.note)+'</b>'+stat(st.status)+'</div><small>'+h([st.date,person(st.by),st.vendor,st.cost?money(st.cost):'',st.finalStatus,st.due?'재확인 '+st.due:''].filter(Boolean).join(' · '))+'</small>'+photo(st.image)+'</div>').join('')
 const receipt=facts([['신고 분야',x.field||x.category],['접수 일시',date(x.at)],...(x.actor?[['신고자',person(x.actor)]]:[]),...(x.contact?[['연락처',x.contact]]:[]),...(x.due?[['재확인',x.due]]:[])])
 const r=siteOf(x),where=r&&!x.place.includes(labelOf(r.site))?labelOf(r.site)+' '+x.place:x.place
 const header=title(where,(x.critical&&active(x)?'긴급 · ':'')+'유지보수'+(id.includes('-open-')?' · 접수 '+id.split('-open-').at(-1):'')+(x.status==='완료'?' · 진행 업무 '+pending().length+'건 남음':''),stat(x.status)+link('jobs','업무 목록','','','Inbox'))
 const content='<div class="stack">'+card('접수 내용','<p class="leadCopy">'+h(x.note||x.category)+'</p>'+photo(x.image)+receipt+ref(x.target))+
 (x.reply?card('신고자 안내','<p>'+h(x.reply)+'</p>'):'')+(x.steps?card('처리 이력',steps||empty(x.canAct?'조치한 내용을 기록하면 여기에 표시돼요.':'담당자가 처리할 예정이에요.')):'')+'</div>'
 const edit=$('editJob')
 b.insertAdjacentHTML('afterbegin',header+'<div id="jobLayout" class="'+(edit?'split':'single')+'">'+content+'</div>')
 if(edit)$('jobLayout').append(edit)
}
function report(id){
 current.ticket??=++nextReport
 const view=current,role=lastRole
 FMServices.report({...ctx(),send:m=>{
  if(role!==lastRole||view!==current)throw Error('신고서를 다시 열어 접수하세요.')
  send(m)
 },data:{...d,phones:null}},id)
 for(const option of $('reportTarget').options){
  const r=rec(option.value)
  if(r)option.textContent=r.label+(r.qr?' · '+r.qr:'')
 }
 $('reportTarget').onchange=()=>{
  const r=rec(val('reportTarget'))
  $('reportClass').value=all('option',$('reportClass')).some(x=>x.value===r?.field)?r.field:'잘 모르겠어요'
  $('reportPlace').placeholder=r?'추가 위치 정보 · 선택':'건물, 층, 공간 이름'
 }
 $('reportTarget').onchange()
 b.querySelector('h2').outerHTML='<h1>시설 신고</h1>'
 b.querySelector('p').textContent='체험용 신고예요. 실제 연락처나 현장 사진은 넣지 마세요.'
 const submit=$('reportSend').onclick
 $('reportSend').onclick=e=>{
  if(!val('reportTarget')&&!val('reportPlace'))return invalid('reportPlace','신고할 대상을 선택하거나 위치를 적어 주세요.')
  if(!val('reportText'))return invalid('reportText','문제 내용을 적어 주세요.')
  return submit(e)
 }
 $('reportText').placeholder='증상과 확인한 시각을 알려 주세요.'
 $('reportText').parentElement.insertAdjacentHTML('afterend',act('example','예시 문장 넣기','text','FilePlus2'))
 const form=document.createElement('section');form.className='card reportForm'
 form.append(...Array.from(b.children).slice(2));b.append(form)
 const draft=drafts.get(current.ticket)
 if(draft?.who===who){
  for(const [k,v] of Object.entries(draft.fields))$(k).value=v
  $('reportPic').replaceWith(draft.file)
  form.insertAdjacentHTML('afterbegin','<div class="line"><small>이 역할에서 작성하던 신고예요.</small>'+act('discard','초안 지우기','text')+'</div>')
 }
 form.querySelector('p').textContent='현재 탭의 가상 데이터에만 기록돼요. 새로고침하면 초기화돼요.'
}
const describe=q=>q.type==='사용 여부'?(q.value?'사용':'미사용'):q.type==='이동'?rec(q.value)?.label:q.value
function requestRow(q){return item('request',q.id,rec(q.target)?.label||'시설 요청',[q.type,describe(q),q.by,date(q.at)].filter(Boolean).join(' · '),q.status)}
function review(){
 listing({heading:'요청 · 승인',summary:'담당 분야별 변경과 검토 기록',choices:['검토 대기','충돌','처리 내역','전체'],placeholder:'대상, 요청자, 내용 검색',
 rows:k=>d.requests.slice().reverse().filter(x=>k==='전체'||k==='검토 대기'&&waiting(x)||x.status===k||k==='처리 내역'&&!waiting(x)&&x.status!=='충돌').map(q=>({...q,search:rec(q.target)?.label})),row:requestRow})
}
function reviewDetail(id){
 const q=req(id);if(!q)return review()
 const r=rec(q.target),approve=waiting(q)&&E.canReview(d.me,r,q.type)
 const state=r?.kind==='asset'?r.status+' · '+(rec(r.location)?.label||''):r?E.display(r):''
 b.innerHTML=title(r?.label||'요청','변경 요청 · '+q.type,stat(q.status))+'<div class="single stack">'+card('변경 내용',facts([['신청자',q.by],['요청 일시',date(q.at)],['요청 항목',q.type],['요청 값',describe(q)],['현재 정보',state]])+ref(q.target)+(job(id)?link('job','해당 업무 열기',id,'text','Wrench'):'')+
 (q.status==='충돌'?'<p>먼저 적용된 변경이 있어요. 대상의 현재 정보를 확인하고 다시 요청하세요.</p>':''))+
 (approve?card('검토 결과',field('reason','검토 의견 · 보류 또는 반려 시 필수')+'<div class="row pad">'+['승인','보류','반려'].map(k=>'<button data-review="'+k+'" class="'+(k==='승인'?'primary':k==='반려'?'danger':'')+'" '+(q.actor===who&&k==='승인'?'disabled':'')+'>'+k+'</button>').join('')+'</div>'+(q.actor===who?'<p>다른 승인자가 검토할 수 있어요.</p>':'')):waiting(q)?'<p>담당자의 검토를 기다리고 있어요.</p>':'')+
 (q.decisions.length?card('검토 이력',q.decisions.slice().reverse().map(x=>'<div class="record"><b>'+h(x.action)+'</b><p>'+h(x.reason)+'</p><small>'+h(person(x.actor)+' · '+date(x.at))+'</small></div>').join('')):'')+'</div>'
 all('[data-review]',b).forEach(el=>el.onclick=()=>{
  const action=el.dataset.review
  if(action!=='승인'&&!val('reason'))return invalid('reason','보류 또는 반려 사유를 적어 주세요.')
  try{send({op:'review',action,reason:val('reason'),ids:[{id,version:q.decisions.length}]})}catch(err){fail(err)}
 })
}

function stock(id){
 const r=d.rounds[0];if(!r){b.innerHTML=title('재산 대장')+empty('조사 회차가 없어요.');return}
 const index=R.index(r),f=current.f,items=ledgerRows().map(x=>({...x,status:x.added?'회차 외':x.moved?'이전됨':index(x).result}))
 const draw=listing({heading:'재산 대장',summary:(rec(id)?.label||r.title)+' · 조회 권한이 있는 물품',tools:link('inventory','재물조사','','primary','ScanLine'),
 selected:f.pre,choices:['전체','미확인','차이','충돌','일치'],placeholder:'재산번호, 품명, 공간 검색',
 extra:pick('dept','부서',[['','전체 부서'],...new Set(items.map(x=>x.dept))],f.dept),
 rows:k=>items.filter(x=>(!id||X.stock[x.code]?.room===id)&&(!f.dept||x.dept===f.dept)&&(k==='전체'||x.status.includes(k))),row:x=>item('property',x.code,x.code+' · '+x.name,[x.dept,x.room,x.qty+'개'].join(' · '),x.status)})
 $('dept').onchange=()=>{f.dept=val('dept');f.page=0;draw()}
 if(id)$('stats').insertAdjacentHTML('afterend',link('stock','전체 공간 보기','','text'))
}
function property(code){
 const r=d.rounds[0],x=ledgerRows().find(x=>x.code===code);if(!x){b.innerHTML=empty('이 역할에서 볼 수 없는 물품이에요.');return}
 const v=x.added?{result:'회차 외'}:x.moved?{result:'이전됨'}:R.index(r)(x),m=X.stock[code]
 b.innerHTML=title(x.name,code,stat(v.result))+'<div class="single stack">'+card('대장 정보',facts([['담당 부서',x.dept],['위치',x.room],['대장 수량',String(x.qty)],['취득 연도',m?.year],['취득 금액',m?money(m.price):'']])+
 '<div class="row pad">'+(m?ref(m.room):'')+(x.added?'<small>이번 조사 시작 후 등록한 물품이에요.</small>':link('inventory','현장에서 확인',x.code,'primary','ScanLine'))+'</div>')+
 linkedRecords('property',code)+card('조사 이력',d.rounds.map(z=>{
  const row=z.rows.find(y=>y.code===code);if(!row)return ''
  const {last,result}=R.index(z)(row)
  return '<div class="record"><div class="line"><b>'+h(z.title)+'</b>'+stat(result)+'</div>'+(x.moved?'<small>회차 시작 위치 · '+h(row.room)+'</small>':'')+(last?'<small>'+h([date(last.observed||last.at),last.room,last.count+'개'].join(' · '))+'</small>':'')+'</div>'
 }).join(''))+'</div>'
}
function inventory(code){
 const x=d.rounds[0]?.rows.find(y=>y.code===code),f=current.f
 FMRegister.open(b,{me:d.me,key:d.key,trial:true,buffer,inRange,read:()=>d.rounds,round:f.round||d.rounds[0]?.id,department:f.dept||x?.dept,send:async m=>{command(m)}})
 if(x&&$('barcode')&&val('regDepartment')===x.dept){
  $('siteBuilding').value=x.building;$('siteRoom').value=x.room;$('barcode').value=x.code
  $('regField').insertAdjacentHTML('afterbegin','<div class="pill">'+h(x.code+' · '+x.name)+' · 실제 위치를 확인하고 기록하세요.</div>')
 }
 $('regMain').insertAdjacentHTML('afterbegin','<a class="action offlineLink" href="survey.html" target="_blank" rel="noopener">'+I('CloudOff')+'배정 파일 열기 ↗</a>')
 $('regMain').addEventListener('change',()=>{f.round=val('regRounds');f.dept=val('regDepartment')})
}
const dayPlus=(s,n)=>new Date(Date.parse(s)+n*86400000).toISOString().slice(0,10)
const wd=s=>new Date(s).getUTCDay()
const stamp=s=>+s.slice(5,7)+'월 '+ +s.slice(8)+'일 '+ '일월화수목금토'[wd(s)]+'요일'
function venuePool(){
 return d.venues.filter(v=>!room(v.id)?.old)
}
const onDay=(s,v='')=>d.bookings.filter(x=>!x.cancelled&&(!v||x.room===v)&&x.start<dayPlus(s,1)+'T00:00'&&x.end>s+'T00:00').sort((a,b)=>a.start.localeCompare(b.start))
const hours=x=>x.start.slice(11,16)+' – '+(x.end.slice(0,10)!==x.start.slice(0,10)?x.end.slice(5,10)+' ':'')+x.end.slice(11,16)

function booking(id){
 const a=agenda,V=venuePool()
 const reviews=permitted().includes('changes')?d.bookings.filter(x=>x.id&&!x.cancelled&&x.end>X.today+'T00:00'&&room(x.room)?.old):[]
 a.off??=new Set();a.count??=18;a.mode??='월';a.day??=X.today;a.jump??=true
 if(id&&V.some(v=>v.id===id)){a.room=id;current.id=''}
 if(a.room){a.mode='일';a.count=V.findIndex(v=>v.id===a.room)>=5?18:a.count;a.off=new Set(V.filter(v=>v.id!==a.room).map(v=>v.id));a.room=''}
 const vs=V.filter(v=>roomRange(v.id)).slice(0,a.count===5?5:V.length),s=a.day,w=dayPlus(s,-wd(s)),m=a.mode,month=m==='월',daily=m==='일'
 const colors='579dff 20c5a2 b48afa f79c49 ed729b 56bfd8 c8b63b 9c99ff 6fc37e d68fa3 689ec0 b9cd63 db7a57 56beb7 df92df eabe78 8092dd aaadbf'.split(' ')
 const tone=j=>`--t:#${colors[V.indexOf(vs[j])%colors.length]}`,dot='<i class="spot"></i>',tag=j=>`data-j="${j}" style="${tone(j)}" class="ink ${a.off.has(vs[j].id)?'mutedRoom':''}"`
 const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
 const visible=date=>onDay(date).filter(x=>vs.some(v=>v.id===x.room&&!a.off.has(v.id)))
 const btn=(key,l,active=false)=>`<button data-k="${key}" aria-pressed="${active}">${l}</button>`
 const group=(...args)=>`<div class="rail2">${args.join('')}</div>`
 const head=month?s.slice(0,4)+'년 '+ +s.slice(5,7)+'월':daily?stamp(s):stamp(w).slice(0,-4)+' – '+stamp(dayPlus(w,6)).slice(0,-4)
 a.fold??=new Set()
 const active=vs.map((v,j)=>j).filter(j=>!a.off.has(vs[j].id))
 const week=d=>dayPlus(d,-wd(d))
 const entries=new Map()
 d.bookings.forEach((x,i)=>{
 if(x.cancelled)return
 const j=vs.findIndex(v=>v.id===x.room)
 if(!active.includes(j))return
 for(let day=x.start.slice(0,10);day+'T00:00'<x.end;day=dayPlus(day,1)){
 const key=day+j
 if(!entries.has(key))entries.set(key,[])
 entries.get(key).push(i)
 }
 })
 const ids=(day,j)=>entries.get(day+j)||[]
 const name=j=>h(vs[j].label)
 const roomLabel=j=>`<span class="rname" style="${tone(j)}">${dot}${name(j)}</span>`
 const seq7=fn=>seq(7,fn)
 const marked=day=>day===s?'picked':day===X.today?'today3':''
 const locked=x=>x.purpose?.startsWith('사용 제한')
 function monthGrid(){
 const first=s.slice(0,8)+'01',from=week(first),n=Math.ceil((new Date(Date.UTC(+s.slice(0,4),+s.slice(5,7),0)).getUTCDate()+wd(first))/7)

 return `<div class="matrix ${vs.length===5?"five":""}"><div class="weekday">${seq7(i=>`<span>${'일월화수목금토'[i]}</span>`)}</div>`+seq(n,r=>{
 const start=dayPlus(from,r*7),dates=Array.from({length:7},(_,i)=>dayPlus(start,i))
 const js=active.filter(j=>dates.some(day=>ids(day,j).length))
 return `<div class="mweek" data-week="${start}">${dates.map(day=>`<div class="mday ${marked(day)} ${day.slice(0,7)!==s.slice(0,7)?'outer':''}" data-date="${day}"><button class="num3" data-zoom="${day}" aria-label="${stamp(day)} 일간 보기">${+day.slice(8)}</button>${js.map(j=>ids(day,j).length?`<button class="mark3" data-at="${day}" data-index="${j}" title="${stamp(day)} · ${name(j)}" style="${tone(j)}">${dot+name(j)}</button>`:'<span class="vacant"></span>').join('')}</div>`).join('')}</div>`
 }).replaceAll('undefined','')+'</div>'
 }
 function timetable(){
 const min=(t,date)=>(Date.parse(t+'Z')-Date.parse(date))/60000
 const clock=i=>String(i+8).padStart(2,'0')+':00'
 const now=new Date(Date.now()+32400000),minute=now.getUTCHours()*60+now.getUTCMinutes()
 return `<div class="planner ${daily?'one':''} ${a.blue?'mono':''}"><div class="scale"><b>시설</b><div>${seq(13,i=>`<small style="left:${i/12*100}%">${clock(i)}</small>`)}</div></div>`+seq(daily?1:7,i=>{
 const date=daily?s:dayPlus(w,i),fold=!daily&&a.fold.has(date)
 const out=active.some(j=>ids(date,j).some(ix=>min(d.bookings[ix].start,date)<480||min(d.bookings[ix].end,date)>1200))
 return `<div class="dgroup" data-day="${date}"><div class="day3 ${marked(date)}">${daily?'':`<button data-fold="${date}" aria-expanded="${!fold}" aria-label="${stamp(date)} 접기 펼치기">${fold?'›':'⌄'}</button><button data-zoom="${date}">${stamp(date)}</button>`}<button data-all="${date}">${out?'시간 외 포함 · ':''}예약 내역 ›</button></div>${fold?'':active.map(j=>`<div class="resource"><button data-at="${date}" data-index="${j}">${roomLabel(j)}</button><div class="lane3" data-j="${j}" data-d="${date}" style="${tone(j)}">${ids(date,j).map(ix=>{
 const x=d.bookings[ix],lo=Math.max(480,min(x.start,date)),hi=Math.min(1200,min(x.end,date))
 if(hi<=lo)return ''
 const txt=hours(x)+' · '+h(x.purpose||'예약')
 return `<button class="bar3 ${locked(x)?'lock3':''} ${x.id&&a.selected===x.id?'chosen':''}" data-x="${ix}" style="left:${(lo-480)/7.2}%;width:${(hi-lo)/7.2}%" title="${name(j)} · ${txt}" aria-label="${name(j)} · ${txt}">${hi-lo>=45?txt:''}</button>`
 }).join('')}${date===X.today&&minute>=480&&minute<=1200?`<i class="now3" style="left:${(minute-480)/7.2}%"></i>`:''}</div></div>`).join('')}</div>`
 })+'</div>'
 }
 const root=document.createElement('div');root.className='c2 r3';b.append(root)
 const options=month?'':group(btn('multi','시설 색상',!a.blue),btn('blue','공통 블루',!!a.blue))
 root.innerHTML=`<div class="rline"><h1>시설 예약</h1>${reviews.length?act('reviews7','공간 변경 · '+reviews.length+'건 재확인','text'):''}<div class="demo2"><small>가상 일정</small>${group(btn('5','5개',a.count===5),btn('18',V.length+'개',a.count===18))}${group(btn('quiet','한산한 날'),btn('busy','붐비는 날'),btn('empty','빈 날'))}</div>${d.canSchedule&&active.length?'<button class="primary" data-k="new">＋ 예약 등록</button>':''}</div>
 <div class="paper2"><div class="rline heading3">${btn('today','오늘')}<button data-k="prev" aria-label="이전">‹</button><h2>${head}</h2><button data-k="next" aria-label="다음">›</button>${group(...['월','주','일'].map(t=>btn(t,t,m===t)))}<div class="variant">${options}</div></div>
 <div class="venues">${btn('reset','전체 켜기',active.length===vs.length)}${btn('clear','전체 끄기',!active.length)}${vs.map((v,j)=>`<button ${tag(j)} data-toggle="${j}" aria-pressed="${!a.off.has(v.id)}">${dot}${name(j)}</button>`).join('')}</div>
 <div class="viewport3">${!vs.length?'<div class="none3">이 범위에는 예약 가능한 시설이 없어요.</div>':!active.length?'<div class="none3">위에서 확인할 시설을 선택해 주세요.</div>':month?monthGrid():timetable()}</div></div>
 <div class="hint2">${month?'주마다 예약이 있는 시설만 표시해요. 공간명을 누르면 시간을 확인할 수 있어요.':'한국 시간 · 08시–20시 · 준비와 정리 시간은 상세에서 확인하세요.'}${m==='주'?btn('expand','모두 펼치기')+btn('collapse','모두 접기'):''}</div>
 <button class="handle2" data-k="list" aria-label="예약 내역 열기">‹</button><aside class="sheet2" aria-label="예약 정보" hidden></aside>`
 const sc=root.querySelector('.viewport3'),sheet=root.querySelector('.sheet2'),strip=root.querySelector('.venues')
 sheet.dismiss=closeSheet
 sc.onscroll=()=>{if(sc.isConnected){a[m]=sc.scrollTop;a[month?'mx':'tx']=sc.scrollLeft}}
 root.style.setProperty("--wide",sc.clientWidth+"px")
 strip.scrollLeft=a.strip||0;strip.onscroll=()=>{if(strip.isConnected)a.strip=strip.scrollLeft}
 sc.scrollLeft=month?a.mx||0:a.tx||0;sc.scrollTop=a[m]||0
 const refresh=()=>{
 a[m]=sc.scrollTop;a[month?'mx':'tx']=sc.scrollLeft
 if(!perRole().pinned){a.panel=null;a.selected=''}
 render()
 }
 if(a.jump){const dest=root.querySelector(month?'[data-date="'+s+'"]':'[data-day="'+s+'"]');if(dest){sc.scrollTop+=dest.getBoundingClientRect().top-sc.getBoundingClientRect().top-38;if(month)sc.scrollLeft+=dest.getBoundingClientRect().left-sc.getBoundingClientRect().left-sc.clientWidth/2+dest.clientWidth/2}a.jump=false}
 if(a.focus){root.querySelector(a.focus)?.focus({preventScroll:true});a.focus=null}
 let chosen
 let prev
 function panel(title,content,back){
 if(current.base)dismissDetail()
 if(sheet.hidden)prev=document.activeElement
 sheet.hidden=false
 sheet.innerHTML=`<header>${back?'<button id="rew">‹</button>':''}<h3>${title}</h3>${pinControl()}<button id="shut" aria-label="예약 내역 닫기">›</button></header>${content}`
 if(back)$('rew').onclick=back
 $('shut').onclick=closeSheet;sheet.scrollTop=0;$('shut').focus({preventScroll:true})
 }
 function closeSheet(focus=true){
   a.panel=null;a.day=s;a.selected='';sheet.hidden=true
   all('.chosen',root).forEach(el=>el.classList.remove('chosen'))
   if(focus)prev?.focus({preventScroll:true})
 }
 root.onkeydown=e=>{if(e.key==='Escape'&&!sheet.hidden){e.stopPropagation();closeSheet()}}
 const label=x=>h(V.find(v=>v.id===x.room)?.label||'')
 function list(date,j){
 a.day=date
 a.panel={kind:'list',date,venue:vs[j]?.id};chosen=j
 const xs=visible(date).filter(x=>j==null||x.room===vs[j].id)
 panel(stamp(date),`<div class="rline">${btn('일','일간 보기')}${d.canSchedule&&active.length?btn('new','＋ 예약 등록'):''}</div>${xs.map(x=>`<button class="record2" data-x="${d.bookings.indexOf(x)}" style="${tone(vs.findIndex(v=>v.id===x.room))}">${dot}<b>${hours(x)}</b>${label(x)}<small>${h(x.purpose||'예약')}</small></button>`).join('')||'<p>예약이 없는 날이에요.</p>'}`)
 }
 function detail(x){
 a.panel={kind:'detail',id:x.id,ix:d.bookings.indexOf(x)}
 a.day=x.start.slice(0,10);a.selected=x.id;root.querySelectorAll('.bar3').forEach(el=>el.classList.toggle('chosen',d.bookings[el.dataset.x]===x))
 panel(locked(x)?'사용 제한':'예약 상세',`<h2>${label(x)}</h2><p>${stamp(a.day)} · ${hours(x)}</p><h3>${h(x.purpose||'시설 이용')}</h3><p>${h(x.contact||'')} ${h(x.memo||'')}</p>${x.items?`<p>준비 ${x.before}분 · 정리 ${x.after}분</p>${x.items.map(y=>`<p>${x.done.includes(y)?'✓':'○'} ${h(y)}</p>`).join('')}`:''}${d.canSchedule&&!locked(x)?'<button id="modify" class="primary">준비 확인 · 변경</button>':''}`,()=>list(a.day,chosen))
 if($('modify'))$('modify').onclick=()=>form(x)
 }
 function form(x,v=vs.find(v=>!a.off.has(v.id))||vs[0],lo=540,hi=600){
 if(x)v=V.find(r=>r.id===x.room)
 a.panel={kind:'form',id:x?.id,date:a.day,venue:v.id,lo,hi}
 const draft='calendar/'+(x?.id||'new')
 const time=t=>new Date(Date.parse(a.day)+t*60000).toISOString().slice(0,16)
 const input=(key,l,t,val)=>`<label>${l}<input name="${key}" type="${t}" value="${h(String(val??''))}" ${t==='number'?'min="0" required':''}></label>`
 panel(x?'예약 변경':'예약 등록',`<form id="reserve"><label>시설<select name="room">${vs.filter(r=>!a.off.has(r.id)).map(r=>`<option value="${r.id}" ${r.id===v.id?'selected':''}>${h(r.label)}</option>`).join('')}</select></label>${input('start','시작','datetime-local',x?.start||time(lo))}${input('end','종료','datetime-local',x?.end||time(hi))}<div class="rline">${input('before','준비 (분)','number',x?.before||0)}${input('after','정리 (분)','number',x?.after||0)}</div>${input('purpose','사용 목적','text',x?.purpose)}${input('contact','신청자 · 부서','text',x?.contact)}${input('memo','내부 메모','text',x?.memo)}<div id="todo2"></div><p role="alert" id="err2"></p><button class="primary">예약 저장</button>${x?'<button type="button" id="cancel2">예약 취소</button>':''}</form>`,()=>x?detail(x):list(a.day,chosen))
 const f=$('reserve'),room=f.elements.room
 room.onchange=()=>{$('todo2').innerHTML='<b>준비 완료 항목</b>'+V.find(v=>v.id===room.value).items.map(y=>`<label><input type="checkbox" name="done" value="${h(y)}" ${x?.done.includes(y)?'checked':''}> ${h(y)}</label>`).join('')}
 room.onchange()
 const restore=()=>{
  const data=notes()[draft]
  if(!data||!Array.from(room.options).some(o=>o.value===data.room))return
  room.value=data.room;room.onchange();keepInput(f,notes(),draft,true)
  f.insertAdjacentHTML('afterbegin','<div class="line"><small>작성 중인 내용</small><button type="button" id="dropDraft">초안 지우기</button></div>')
  $('dropDraft').onclick=()=>{delete notes()[draft];form(x,v,lo,hi)}
 }
 restore()
 const overlap=()=>{const o=Object.fromEntries(new FormData(f)),ms=t=>Date.parse(t+'Z')
 const clash=d.bookings.some(y=>!y.cancelled&&y.room===o.room&&y.id!==x?.id&&ms(y.start)-y.before*60000<ms(o.end)+o.after*60000&&ms(y.end)+y.after*60000>ms(o.start)-o.before*60000)
 $('err2').textContent=clash?'준비·정리 시간을 포함해 기존 예약과 겹쳐요.':''
 }
 f.oninput=f.onchange=()=>{keepInput(f,notes(),draft);overlap()};overlap()
 function save(action){
 const fd=new FormData(f),obj=Object.fromEntries(fd)
 try{
 if(action==='save'&&obj.purpose.startsWith('사용 제한'))throw Error('일반 예약에는 다른 사용 목적을 입력해 주세요.')
 command({...obj,op:'booking',action,rev:x?.rev||0,id:x?.id||crypto.randomUUID(),before:+obj.before,after:+obj.after,done:fd.getAll('done')})
 delete notes()[draft];a.panel=null
 a.day=obj.start.slice(0,10);a.jump=true;refresh();toast(action==='save'?'예약을 저장했어요.':'예약을 취소했어요.')
 }catch(err){$('err2').textContent=err.message}
 }
 f.onsubmit=e=>{e.preventDefault();save('save')}
 if(x)$('cancel2').onclick=()=>{if(confirm('이 예약을 취소할까요?'))save('cancel')}
 }
 root.onclick=e=>{
 const el=e.target.closest('button');if(!el||el.closest('form')||!root.contains(el))return
 if(el.dataset.do)return
 if(!sheet.contains(el))a.day=s
 const q=el.dataset,k=q.k
 if(q.toggle!=null){const v=vs[q.toggle];a.off.has(v.id)?a.off.delete(v.id):a.off.add(v.id);a.focus=`[data-toggle="${q.toggle}"]`;return refresh()}
 if(q.at||q.all||k==='list'){chosen=q.index==null?undefined:+q.index;return list(q.at||q.all||a.day,chosen)}
 if(q.x!=null)return detail(d.bookings[q.x])
 if(k==='new'){if(!sheet.contains(el)){a.day=s;chosen=undefined}return form(null,vs[chosen])}
 if(k==='reset')a.off.clear()
 else if(k==='clear')vs.forEach(v=>a.off.add(v.id))
 else if(k==='5'||k==='18'){a.count=+k;a.off.clear();a.jump=month}

 else if(k==='multi'||k==='blue')a.blue=k==='blue'
 else if(q.fold){if(a.fold.has(q.fold))a.fold.delete(q.fold);else a.fold.add(q.fold)}
 else if(k==='expand'||k==='collapse'){for(let i=0;i<7;i++)a.fold[k==='expand'?'delete':'add'](dayPlus(w,i))}
 else if(['quiet','busy','empty'].includes(k)){a.day=dayPlus(week(X.today),{quiet:1,busy:3,empty:5}[k]);a.mode='일'}
 else if(q.zoom||k==='일'){a.day=q.zoom||a.day;a.mode='일';a['일']=0}
 else if(k==='월'||k==='주'){a.mode=k;a.jump=k==='월'||month}
 else if(k==='today'){a.day=X.today;a.jump=true}
 else if(k==='prev'||k==='next'){const n=k==='prev'?-1:1;a.day=month?new Date(Date.UTC(+s.slice(0,4),+s.slice(5,7)-1+n,1)).toISOString().slice(0,10):dayPlus(s,n*(daily?1:7));sc.scrollTop=0}
 else return
 refresh()
 }
 for(const t of root.querySelectorAll('.lane3')){
 if(!d.canSchedule)continue
 t.onpointerdown=e=>{
 if(e.target!==t||e.button!==0)return
 const pos=x=>Math.max(480,Math.min(1200,480+Math.round((x-t.getBoundingClientRect().left)/t.clientWidth*48)*15))
 const first=Math.min(1185,pos(e.clientX)),touch=e.pointerType==='touch'
 t.setPointerCapture(e.pointerId)
 const box=document.createElement('i');t.append(box)
 const end=()=>{box.remove();t.onpointermove=t.onpointerup=t.onpointercancel=null}
 t.onpointercancel=end
 const clock=n=>new Date(n*60000).toISOString().slice(11,16)
 t.onpointermove=u=>{const to=pos(u.clientX);box.style.cssText=`left:${(Math.min(first,to)-480)/7.2}%;width:${Math.abs(to-first)/7.2}%`;box.textContent=clock(Math.min(first,to))+' – '+clock(Math.max(first,to))}
 t.onpointerup=u=>{const to=pos(u.clientX);end();if(touch&&Math.abs(u.clientX-e.clientX)>8)return
 a.day=t.dataset.d;chosen=+t.dataset.j;form(null,vs[chosen],Math.min(first,to),first===to?Math.min(1200,first+60):Math.max(first,to))}
 }
 }
 const p=a.panel
 if(p&&side.hidden){
  const item=p.id?d.bookings.find(x=>x.id===p.id):d.bookings[p.ix]
  const j=vs.findIndex(v=>v.id===(item?.room||p.venue))
  if(j>=0&&active.includes(j)&&item&&!item.cancelled&&p.kind==='detail')detail(item)
  else if(j>=0&&active.includes(j)&&p.kind==='form'&&d.canSchedule){
   a.day=p.date;form(item,vs[j],p.lo,p.hi)
  }else list(p.date||a.day,j>=0&&active.includes(j)?j:undefined)
 }
}
function spot(id){
 const f=plainView().f
 f.spot=id&&id!==f.spot?id:''
 paintMap();syncHomeJobs(viewMode(),true)
}
function pinControl(){
 const on=!!perRole().pinned
 return '<button class="icon pin6" aria-label="드로워 고정" title="'+(on?'고정 해제':'드로워 고정')+'" data-do="pin" aria-pressed="'+on+'"><svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="none"><path d="M8 3h9v2l-1 1v6l3 3v1H5v-1l3-3V6L7 5V3zM12 16v6"/></svg></button>'
}
const memoryKey=()=>current.to+'/'+current.id
function keepInput(host,store,key,restore=false){
 const controls=all('input,textarea,select',host).filter(x=>x.type!=='hidden'&&x.type!=='submit'&&(x.name||x.id))
 const names=controls.map(x=>(x.id||x.name)+(x.type==='checkbox'||x.type==='radio'?'/'+x.value:''))
 if(restore){
  const data=store[key]
  if(!data)return
  controls.forEach((x,i)=>{
   const v=data[names[i]]
   if(v==null)return
   if(x.type==='file'){if(v.files?.length)x.replaceWith(v)}
   else if(typeof v==='boolean')x.checked=v
   else if(x.tagName!=='SELECT'||Array.from(x.options).some(y=>y.value===v))x.value=v
  })
 }else store[key]=Object.fromEntries(controls.map((x,i)=>[names[i],x.type==='file'?x:/^(radio|checkbox)$/.test(x.type)?x.checked:x.value]))
}
const notes=()=>perRole().notes??=Object.create(null)
side.oninput=side.onchange=()=>{if(current.base&&['job','request'].includes(current.to))keepInput(side,notes(),memoryKey())}
function dismissDetail(focus=false){
 if(!current.base)return
 current=current.base
 b=main;window.serviceHost=main
 side.hidden=true;side.replaceChildren();document.body.classList.remove('hasSide')
 document.title=(pages[current.to]?.[0]||'홈')+' · Pieni Academy R8'
 history.replaceState({epoch,idx,current},'','#'+current.to+'-'+idx)
 if(focus){
  const [to,id]=current.locator||[]
  const target=all('[data-to]',main).find(el=>el.dataset.to===to&&el.dataset.id===id)
  ;(target||main).focus({preventScroll:true})
 }
 coachDraw()
}
function outside(e){
 if(!e.target.closest('#placeShell'))showPlace(false)
 if(e.target.closest('dialog,#drawer,.sheet2,#coach,#ring,#fmThemes')||pop.open)return
 if(e.target.closest('.c2')&&current.base&&(!perRole().pinned||e.target.closest('.mark3,.bar3,.lane3,[data-at],[data-all],[data-k=new],.handle2')))dismissDetail()
 if(perRole().pinned)return
 if(current.base&&!e.target.closest('#pull6,#showAlerts'))dismissDetail()
 const sheet=main.querySelector('.sheet2:not([hidden])')
 if(sheet&&!e.target.closest('.handle2'))sheet.dismiss?.(false)
}
document.addEventListener('pointerdown',outside,true)
document.addEventListener('click',e=>{if(!e.detail)outside(e)},true)
function notices(){
 return d.alerts.filter(x=>!globalPlace().site||inRange(job(x.target)||req(x.target)||d.bookings.find(y=>y.id===x.target)))
}
function alerts(){
 b.innerHTML=title('알림',d.alerts.filter(x=>!x.read).length+'건 미확인',d.alerts.some(x=>!x.read)?act('read','모두 읽음','text'):'')+
  (d.alerts.slice().reverse().map(noticeRow).join('')||empty('새 알림이 없어요.'))
}
function drawRoomBookings(id){
 const holder=$('roomBookings'),day=$('roomDay').value||X.today
 holder.innerHTML=onDay(day,id).map(x=>item('booking',id,hours(x),x.purpose||'예약','','Calendar','data-day="'+day+'" data-booking-id="'+h(x.id||'')+'"')).join('')||empty('이날은 예약이 없어요.')
}
function settings(){
 FMDesk.settings(ctx());FMServices.settings(ctx())
 const pending=d.users.filter(x=>x.application&&x.rank<0)
 b.insertAdjacentHTML('afterbegin',title('기관 설정','이 체험 탭에만 적용돼요.')+
 '<details><summary>구성원 참여 신청 · '+pending.length+'건</summary>'+pending.map(u=>'<div class="line"><b>'+h(u.name+' · '+u.application.dept)+'</b><button data-accept="'+h(u.id)+'">교직원으로 승인</button></div>').join('')+'</details>')
 all('[data-accept]',b).forEach(bt=>bt.onclick=()=>{
  const u=pending.find(x=>x.id===bt.dataset.accept)
  try{send({op:'user',id:u.id,name:u.name,rank:0,employee:true,enabled:true,report:true})}catch(e){fail(e)}
 })
}
/* Guide uses the same controls and events as free exploration. */
function startTour(){
 if(!can('도면')||!can('신고'))return toast('기관 설정에서 도면과 신고를 켜 주세요.')
 if(who!=='lead')resetRole('lead')
 perRole().place={site:'',floor:0}
 guide={n:1};pickInfo={}
 go('map','',{map:{...initMap(),site:'academy'}})
}
function resumeTour(){
 if(!guide)return startTour()
 guide.mini=false
 if(guide.n===1)return startTour()
 if(guide.n===2&&current.to!=='room')go('room',pickInfo.roomId)
 if(guide.n===3&&!['asset','report'].includes(current.to))go('asset',guide.asset)
 if(guide.n===4&&current.to!=='job')go('home','',{pin:guide.job})
 coachDraw()
}
function guideState(){
 if(!guide)return null
 const {n}=guide,t=current.to
 if(guide.done)return ['업무를 마쳤어요','완료한 조치와 시간은 처리 이력에 남아요. 도면에서 같은 시설을 다시 열어 확인해 보세요.',null,true]
 if(n===1&&t==='map')return ['도면에서 공간 선택',$('room103')?'표시된 강의실 103을 눌러 보세요. 다른 방도 직접 살펴볼 수 있어요.':'이 층의 공간을 눌러 보세요. 강의실 103은 1층에 있어요.','room103']
 if(n===2&&t==='map')return ['연결 시설 열기',(rec(pickInfo.roomId)?.label||'선택한 공간')+'의 시설 목록에서 '+(rec(pickInfo.assetId)?.category||'시설')+' 항목을 눌러 보세요.',pickInfo.rect]
 if(n===2&&t==='room'){
  const target=all('button[data-to="asset"]',b).find(el=>el.dataset.id===pickInfo.assetId)||b.querySelector('button[data-to="asset"]')
  if(target)return ['연결 시설 열기','공간 정보를 확인한 뒤 아래의 연결 시설에서 '+(rec(target.dataset.id)?.category||'시설')+' 항목을 누르세요.',target.getBoundingClientRect()]
 }
 if(n===3&&t==='asset'&&$('reportAsset'))return ['고장 신고 시작','설치 위치와 기록을 확인하고 ‘시설 신고’를 누르세요. 선택한 시설이 신고서에 담겨요.','reportAsset']
 if(n===3&&t==='report')return ['신고 접수','증상을 적거나 예시를 넣고 ‘신고 접수’를 누르세요. 이 체험 안에서만 처리돼요.',val('reportText')?'reportSend':'reportText']
 if(n===4&&t==='home')return ['방금 접수한 건 열기','업무 홈의 강조된 건을 선택하세요. 같은 공간의 다른 업무와 구분돼요.','myNewJob']
 if(n===4&&t==='job'&&guide.job===current.id){
  if(job(current.id)?.status==='완료'){guide.done=true;return guideState()}
  if(val('state0')!=='완료')return ['조치 결과 남기기','상태에서 ‘완료’를 선택하고 처리한 내용을 적어 주세요.','state0']
  return ['처리 이력 확인','처리 내용을 적은 뒤 ‘조치 저장’을 누르면 이력에 남아요.',val('note0')?'act0':'note0']
 }
 return ['둘러보는 중','원할 때 방금 하던 단계부터 이어갈 수 있어요.',null,false,true]
}
function coachDraw(){
 const state=guideState()
 $('ring').hidden=true;coach.hidden=!state||!$('shade').hidden
 if(coach.hidden)return
 const [s,desc,,done,other]=state
 const mini=guide.mini||other
 const content=mini?act('resume','투어 '+guide.n+' / 4 · 계속하기','text','CircleHelp')+act('stop','','icon','X','aria-label="가이드 닫기"'):
 '<div class="line"><b class="accent">'+(done?'체험 완료':'가이드 투어')+'　'+guide.n+' / 4</b><div>'+act('min','','icon','ChevronDown','aria-label="안내 접기"')+act('stop','','icon','X','aria-label="가이드 닫기"')+'</div></div><h3>'+h(s)+'</h3><p>'+h(desc)+'</p>'+
 (done?'<div class="row">'+act('stop','자유 체험','primary')+act('tour','다시 시작','text')+'</div>':'')
 coach.classList.toggle('mini',!!mini)
 if(coach.dataset.content!==content){coach.innerHTML=content;coach.dataset.content=content}
 coachPlace()
}
function coachPlace(){
 if(!guide||coach.hidden)return
 const target=guideState()?.[2],rect=typeof target==='string'?$(target)?.getBoundingClientRect():target
 const W=innerWidth,H=innerHeight,w=coach.offsetWidth,ht=coach.offsetHeight,gap=14
 let x=W-w-22,y=H-ht-24
 $('ring').hidden=true
 const mini=coach.classList.contains('mini')
 if(rect&&!mini){
  const {left:l,top:t,width:a,height:z}=rect
  const right=l+a,bottom=t+z
  if(t<H&&bottom>0&&a>0&&z>0){
   const ring=$('ring');ring.hidden=false
   Object.assign(ring.style,{left:l-5+'px',top:t-5+'px',width:a+10+'px',height:z+10+'px'})
   const cx=l+(a-w)/2,cy=t+(z-ht)/2
   if(current.to==='map'&&W<780&&H>550&&((guide.n===1&&bottom+ht+42<H)||(guide.n===2&&t>ht+40))){x=cx;y=guide.n===1?bottom+28:Math.min(t-ht-24,Math.max(70,H*.37))}
   else if(current.to==='asset'&&W<780&&bottom+ht+40<H){x=cx;y=bottom+20}
   else if(current.to==='report'&&W<780&&t>ht+42){x=cx;y=Math.min(t-ht-19,Math.max(64,Math.min(84,t-ht-184)))}
   else if(right+w+40<=W&&W>=780){x=right+20;y=cy}
   else if(l>w+40&&W>=780){x=l-w-20;y=cy}
   else if(t>ht+34){x=cx;y=t-19-ht}
   else{x=cx;y=bottom+19}
  }else if(t>=H){y=gap}
 }else if(!mini){x=22;y=guide.done?H-ht-26:80}
 x=Math.max(gap,Math.min(W-w-gap,x));y=Math.max(gap,Math.min(H-ht-gap,y))
 coach.style.left=x+'px';coach.style.top=y+'px'
}
function perform(key){
 if(key==='tour'){
  saveDraft()
  if(who!=='lead'){
   dialog('관리 책임자로 체험할까요?','<p>도면 조회부터 신고와 조치까지 할 수 있는 역할로 전환해요. 지금까지 바꾼 기록은 유지돼요.</p><button id="switchTour" class="primary">투어 시작</button>')
   bind('switchTour',startTour)
  }else startTour()
 }
 if(key==='resume'){drawer(false);resumeTour()}
 if(key==='min'){guide.mini=true;coachDraw()}
 if(key==='stop'){guide=null;coachDraw();refreshNav()}
 if(key==='hideMenu')drawer(false)
 if(key==='hideMenu')coachDraw()
 if(key==='order')order()
 if(key==='back')back()
 if(key==='close')pop.close()
 if(key==='discard'){
  dialog('작성하던 신고를 지울까요?','<div class="line">'+act('close','취소')+'<button class="danger" id="discardDraft">초안 지우기</button></div>')
  bind('discardDraft',()=>{drafts.delete(current.ticket);render()})
 }
 if(key==='clear'){plainView().id='';plainView().f={};perRole().place={site:'',floor:0};render()}
 if(key==='inspect'||key==='revise')editRecord(key==='inspect')
 if(key==='example'){
  $('reportText').value=(rec(val('reportTarget'))?.category||'시설')+'에서 평소와 다른 소음이 나요. 작동 상태를 확인해 주세요.'
  $('reportText').dispatchEvent(new Event('input',{bubbles:true}));$('reportText').focus()
 }
 if(key==='exit'||key==='reset'){
  drawer(false)
  const exit=key==='exit'
  dialog(exit?'체험을 마칠까요?':'가상 데이터를 초기화할까요?','<p>이 탭에서 바꾼 기록과 전송 전 조사 내역이 사라져요. 실제 기관 자료에는 영향이 없어요.</p><div class="line">'+act('close','취소')+'<button id="confirmEnd" class="primary">'+(exit?'체험 종료':'처음 상태로')+'</button></div>')
  bind('confirmEnd',()=>{if(exit)location.assign('../index.html');else resetRole('lead',true)})
 }
}
function chooseSite(site,floor=['academy','annex'].includes(site)?1:0){
 const m=viewMode()
 const values={...m,site,floor,focus:'',open:false,...resetCam()};if(m.site!==site)values.customHeight=false
 if(!stage)return go('map','',{map:values})
 Object.assign(m,values)
 if(plainView().to==='map'&&site!=='both')perRole().place={site,floor:site&&campusSites[site]?.[3]?floor:0}
 if(pop.open)pop.close()
 refreshNav();paintMap();syncHomeJobs(m,true);coachDraw()
}
function popupLocation(){
 dialog('위치 선택','<button class="item" data-site="">'+glyph('Map')+'캠퍼스 전체</button>'+Object.entries(campusSites).map(([k,a])=>'<div class="line"><button class="plain" data-site="'+k+'">'+I('Building2')+a[0]+' · '+a[1]+'</button>'+(k==='academy'||k==='annex'?'<div class="row">'+Array.from({length:a[3]},(_,i)=>'<button data-site="'+k+'" data-targetfloor="'+(i+1)+'">'+(i+1)+'F</button>').join('')+'</div>':'<small>직접 등록</small>')+'</div>').join('')+'<small>교육관과 실습관은 도면의 부지 좌표를 사용해요. 나머지는 가상 배치예요.</small>')
}
function search(){
 dialog('통합 검색','<input type="search" id="query" aria-label="검색어" placeholder="공간 · 시설 · 업무 · 물품"><div id="hits"></div>')
 const options=[...d.jobs.filter(active).map(x=>['job',x.id,x.place,x.note||x.status]),...d.records.filter(x=>permitted().includes('rooms')&&x.kind!=='drawing').map(x=>[x.kind,x.id,x.label,x.qr||x.usage]),...(permitted().includes('stock')?ledgerRows():[]).map(x=>['property',x.code,x.name,x.code+' · '+x.room])]
 $('query').oninput=()=>{
  const q=val('query').replaceAll(' ','').toLowerCase()
  const a=options.filter(x=>x.slice(2).join('').replaceAll(' ','').toLowerCase().includes(q))
  $('hits').innerHTML='<small>'+a.length+'건 · 최대 30건 표시</small>'+a.slice(0,30).map(x=>item(...x)).join('')
 }
 $('query').oninput();$('query').focus()
}
function toolsMenu(){
 const p=perRole()

 dialog('화면 설정 · 체험','<p>'+h(person(who))+' · '+X.roleNames[who]+' · Pieni Academy</p><label>체험 역할<select id="mobileRole">'+$('demoUser').innerHTML+'</select></label><div class="railChoice"><small>왼쪽 메뉴</small>'+seg('rail',[['hide','숨김'],['slim','아이콘'],['open','펼침']],p.rail)+'</div>'+
 '<div class="railChoice pinSetting"><small>드로워</small>'+pinControl()+'<small>고정하면 바깥을 눌러도 열어 둡니다.</small></div>'+(admin()?link('settings','기관 설정','','plain','Settings2'):'')+act(guide?'resume':'tour',guide?'가이드 계속하기':'4단계 가이드 투어','plain','CircleHelp')+act('reset','가상 데이터 초기화','plain','RefreshCw')+act('exit','시작 화면으로','plain','ArrowLeft')+'<small>R8 시안 · 모든 변경은 현재 탭에서만 유효하며 새로고침하면 사라져요.</small>')
 $('mobileRole').value=who;$('mobileRole').onchange=()=>resetRole(val('mobileRole'))
}
function runAction(key,el){
 const m=viewMode()
 if(key==='basket'){
  const x=job(el.dataset.job);if(!x||!permitted().includes('visit'))return
  const a=visits(),i=a.indexOf(x.id);if(i===-1)a.push(x.id);else a.splice(i,1)
  if(current.to==='visit')render(true)
  else {el.textContent=i===-1?'방문에서 빼기':'방문에 담기';el.classList.toggle('text',i===-1)}
  toast('현장 방문 '+a.length+'건');return
 }
 if(key==='relay')return relay()
 if(key==='assignPlace'){
  const x=job(current.id)
  if(!x?.canAct||!active(x)||x.target)return
  dialog('위치 지정',pick('assignSpace','확인한 공간',[['','선택하세요'],...X.rooms.filter(r=>!r.old&&!r.noFloor).map(r=>[r.id,rec(r.id).label])])+'<button class="primary" id="assignConfirm">이 위치에 연결</button>')
  bind('assignConfirm',()=>{
   const r=room(val('assignSpace'))
   if(!r||r.noFloor||r.old)return invalid('assignSpace','공간을 선택하세요.')
   const record=trial.jobs.find(j=>j.id===x.id)
   if(!job(x.id)?.canAct||record.target||!active(record))throw Error('업무 상태를 다시 확인하세요.')
   record.origin=record.place;record.target=r.id;record.place=rec(r.id).label+' · '+record.origin.replace('위치 미지정 · ','')
   trial.seq++;d=E.snapshot(trial,who);pop.close();go('job',x.id);toast('확인한 위치를 연결했어요.')
  })
  return
 }
 if(key==='roomAdd'||key==='assetAdd')return registerItem(key==='roomAdd'?'room':'asset')
 if(key==='dismiss')return dismissDetail(true)
 if(key==='pin'){
   const p=perRole();p.pinned=!p.pinned
   all('.pin6').forEach(b=>{b.setAttribute('aria-pressed',String(p.pinned));b.title=p.pinned?'고정 해제':'드로워 고정'})
   return
 }
 if(key==='read')return send({op:'readAlerts',through:d.seq})
 if(key==='unselect')return spot('')
 if(key==='openSpot')return go('map','',{map:{...initMap(),site:plainView().f.spot,floor:['academy','annex'].includes(plainView().f.spot)?1:0,scope:m.scope}})
 if(key==='tools')return toolsMenu()
 if(key==='search')return search()
 if(key==='position')return showPlace($('placePick').getAttribute('aria-expanded')!=='true')
 if(key==='rail'){perRole().rail=perRole().rail==='open'?'slim':'open';drawer(false);refreshNav();return}
 if(key==='compare')return go('map','',{map:{...initMap(),view:'3D',site:'both',turn:-.34,tilt:.59,scope:m.scope}})
 if(key==='campus'){if(m.site==='both')m.view='2D';return chooseSite('')}
 if(key==='expand'){
  const v=plainView()
  if(v.to==='home')return go('map','',{map:{...structuredClone(m),site:v.f.spot||globalPlace().site,floor:globalPlace().floor||1}})
  return go(v.to,v.id,{...structuredClone(v.f),magnified:true})
 }
 if(key==='shrink')return back()
 if(key==='unplaced')return go('place')
 if(key==='pair7')return pairProperty()
 if(key==='reviews7')return go('changes','',{kind:'booking',i:Math.max(0,X.pending.findIndex(g=>transferEntries(g).some(x=>x.kind==='booking')))})
 if(key==='outline7'){m.outline=!m.outline;Object.assign(m,resetCam());return paintMap()}
 if(key==='roomsHere'||key==='locations'){
  if(m.site&&m.site!=='both')return dialog(labelOf(m.site)+' · '+(['academy','annex'].includes(m.site)?m.floor+'층':'공간 목록'),'<div>'+placeRows(m.site)+'</div>')
  return popupLocation()
 }
 if(['dock','plus','minus','fit','above','cam'].includes(key)){
  if(key==='dock')m.open=!m.open
  if(key==='fit'||key==='cam')Object.assign(m,resetCam());if(key==='cam')m.customHeight=false
  if(key==='above'){Object.assign(m,resetCam());m.turn=0;m.tilt=1.569}
  if(key==='plus')m.zoom=Math.min(4,m.zoom*1.2)
  if(key==='minus')m.zoom=Math.max(.45,m.zoom/1.2)
  paintMap();return
 }
 if(['clearPackets','loadPackets','joinSchool','joinA','joinB'].includes(key)){
   if(key.startsWith('join')){
    packets=key==='joinSchool'?merge149(packets,pkg.samples[campusKey],'academy'):merge149(packets,pkg.samples[key==='joinA'?'partial-2f':'annex'])
    packets.result='추가 '+packets.added+'장 · 중복 '+packets.dupes+'장 · 좌표 참조 '+packets.refs+'장 · 현재 '+packets.drawings.size+'장'
   }else resetPackets(key==='loadPackets')
   render(true);return
 }
 perform(key)
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-to],[data-do],[data-site],[data-room],[data-ev],[data-mode],[data-view-choice],[data-scope],[data-floor],[data-version],[data-space],[data-kind],[data-rail-choice],[data-sample]')
 if(!el)return
 e.preventDefault()
 const v=el.dataset,m=viewMode()
 try{
  if(v.do)return runAction(v.do,el)
  if(v.shortcut){
   const opt=favorites().find(x=>x[0]===v.shortcut)
   if(opt)return go(opt[3],'',opt[4]?{choice:opt[4]}:{})
  }
  if(v.to==='alerts'&&current.to==='alerts'&&el.id==='showAlerts')return dismissDetail(true)
  if(el.closest('.metrics')&&v.to==='booking'){
   agenda.mode='일';agenda.day=X.today;agenda.count=18;agenda.off?.clear();agenda.jump=true
  }
  if(v.to==='jobs'&&el.closest('.urgent')&&staff()){
   const f={choice:d.me.rank>=1&&m.scope==='mine'?'내 담당':'진행 업무'}
   if(m.site&&stage){f.map=structuredClone(m);f.location={site:m.site,floor:m.floor}}
   if(plainView().f.spot)f.location={site:plainView().f.spot,floor:0}
   return go('jobs','',f)
  }
  if(v.to==='changes'&&current.to==='room'&&room(current.id)?.old)return go('changes','',{i:X.pending.findIndex(x=>x.old===current.id)})
  if(v.to==='changes'&&current.to==='job'&&siteOf(job(current.id))?.old)return go('changes','',{i:X.pending.findIndex(x=>x.old===siteOf(job(current.id)).id)})
  if(v.to==='rooms'&&plainView().to==='map')perRole().place=m.site==='both'?{site:'',floor:0}:{site:m.site,floor:m.site&&campusSites[m.site]?.[3]?m.floor:0}
  if(v.to==='map'&&['rooms','assets'].includes(plainView().to)&&!v.id)return go('map','',{map:{...initMap(),site:globalPlace().site,floor:globalPlace().floor||1}})
  if(v.to)return go(v.to,v.id||"",v.day?{day:v.day,bookingId:v.bookingId}:el.hasAttribute("data-unchecked")?{pre:"미확인"}:{})
  if(v.sample)return inspectSample(v.sample)
  if(v.railChoice){perRole().rail=v.railChoice;pop.close();refreshNav();return}
  if(v.site!==undefined){
   if(plainView().to==='home'&&el.closest('#mapCard'))return spot(v.site)
   return chooseSite(v.site,v.targetfloor?Number(v.targetfloor):undefined)
  }
  if(v.floor)return chooseSite(m.site,+v.floor)
  if(v.room||v.ev){
   if(v.ev){m.focus=X.liftIds[m.floor-1];return go('asset','ev-01')}
   return go(['home','map'].includes(plainView().to)?'room':'place',v.room)
  }
  if(v.viewChoice){if(m.site==='both'&&v.viewChoice==='2D'){m.view='2D';return chooseSite('')}m.view=v.viewChoice;Object.assign(m,resetCam());paintMap();stage?.querySelector('[data-view-choice="'+m.view+'"]')?.focus({preventScroll:true});return}
  if(v.mode){plainView().f.mode=v.mode;plainView().y=scrollY;render(true);return}
  if(v.scope){m.scope=v.scope;remember();plainView().listY=0;render(true);return}
  if(v.space||v.version||v.kind){
   const f=plainView().f
   if(v.space){f.i=+v.space;f.kind='asset';perRole().place={site:'academy',floor:room(X.pending[f.i].old).floor}}
   if(v.version)f.version=v.version
   if(v.kind)f.kind=v.kind
   remember();render(true)
  }
 }catch(err){console.error(err);fail(err)}
})
document.addEventListener('keydown',e=>{
 if(['Enter',' '].includes(e.key)&&e.target.matches('g[role=button]')){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))}
 if(e.key==='Escape'&&!pop.open&&$('fmThemes').hidden&&!$('fmAccentDialog')){
  if($('placePick').getAttribute('aria-expanded')==='true'){showPlace(false);$('placePick').focus()}
  else if(overlay){drawer(false);$('navToggle').focus();coachDraw()}
  else if(guide&&!guide.mini){guide.mini=true;coachDraw()}
  else if(current.base)dismissDetail(true)
  else if(main.querySelector('.sheet2:not([hidden])'))main.querySelector('.sheet2').dismiss()
  else if(viewMode().open){viewMode().open=false;paintMap()}
  else if(current.f?.magnified)back()
 }
})
let hover
function highlightLocation(hot){
 const spot=hot&&mapped(job(hot.dataset.id))
 all('.footprint').forEach(node=>node.classList.toggle('isOn',(plainView().f?.spot||spot?.site)===node.dataset.site))
 all('.floorArt .area[data-room],.markers [data-room]').forEach(node=>node.classList.toggle('preview',!!spot&&node.dataset.room===spot.id))
}
document.addEventListener('focusin',e=>highlightLocation(e.target.closest('[data-at]')))
document.addEventListener('pointerover',e=>{
 const hot=e.target.closest('[data-at]')
 clearTimeout(hover)
 hover=setTimeout(()=>highlightLocation(hot),130)
})
$('navToggle').onclick=()=>{
 if(innerWidth>=966&&perRole().rail!=='hide'){const p=perRole();p.rail=p.rail==='open'?'slim':'open';refreshNav()}
 else drawer(!overlay)
 coachDraw()
}
$('shade').onclick=()=>{drawer(false);coachDraw()}
window.addEventListener('resize',()=>{if(innerWidth>=966&&overlay)drawer(false);refreshNav();coachPlace()})
for(const ev of ['scroll','animationend'])document.addEventListener(ev,coachPlace,true)
for(const ev of ['input','change','close'])document.addEventListener(ev,()=>{if(guide)coachDraw()},true)
$('demoUser').innerHTML=X.roles.map(k=>'<option value="'+h(k)+'">'+h(X.roleNames[k])+'</option>').join('')
$('demoUser').onchange=()=>{resetRole(val('demoUser'));toast(X.roleNames[who]+' 시점 · 가상 기록은 유지돼요.')}
all('[data-i]').forEach(el=>el.innerHTML=I(el.dataset.i))
$('navToggle').innerHTML='<span></span><span></span><span></span>';new MutationObserver(()=>{const t=$('navToggle');t.setAttribute('aria-label',t.getAttribute('aria-expanded')==='true'?'메뉴 닫기':'메뉴 열기')}).observe($('navToggle'),{attributes:true,attributeFilter:['aria-expanded']})
const params=new URLSearchParams(location.search)
history.scrollRestoration='manual'
if(X.roles.includes(params.get('role'))){who=params.get('role');d=E.snapshot(trial,who);$('demoUser').value=who}
replace('home')
if(params.get('tour')==='1')startTour()
else if(params.get('sample')===oldKey)go('changes','',{version:'old'})
else if(params.get('sample')===campusKey)go('map','',{map:{...initMap(),site:'academy'}})
else if(params.has('sample'))toast('준비된 도면 예제만 열 수 있어요.',true)
else if(permitted().includes(params.get('view'))){
 const k=params.get('view'),site=params.get('site')
 const m={...initMap(),site:Object.hasOwn(campusSites,site)?site:'',floor:site==='academy'&&[1,2,3].includes(+params.get('floor'))?+params.get('floor'):1}
 if(params.get('3d')==='1'){m.view='3D';m.multi=true;if(site==='both')Object.assign(m,{site:'both',turn:-.34,tilt:.59})}
 if(k==='map'&&params.get('layout')==='list')m.outline=true
 if(k==='booking'){
    const size=Number(params.get('rooms')),mode=params.get('mode')
    if([5,18].includes(size))agenda.count=size
    if(['월','주','일'].includes(mode))agenda.mode=mode
    const sampleDay={quiet:1,busy:3,empty:5}[params.get('day')]
    if(Number.isInteger(sampleDay)){
     agenda.day=dayPlus(X.today,sampleDay-wd(X.today));agenda.mode='일'
    }
  }
  if(k!=='home')go(k,'',{map:m})
}
function roomByCode(code){return X.rooms.find(x=>x.id.startsWith('ebac6d90-')&&x.id.slice(-4)===code)?.id}
})().catch(e=>{console.error(e);document.getElementById('body').textContent='체험을 준비하지 못했어요. '+e.message})
