/* Pure command handler shared by local server, Apps Script and browser rehearsal.
   Credentials are checked by the host. Mutations run on a private copy under its write lock. */
function teamEngine_(){
 'use strict';
 const registry=typeof registerEngine_==='function'?registerEngine_():require('../inventory/register.js');
 const modules=['도면','시설','유지보수','소방','재물조사','예약','신고','보안'];
 const enabled=(s,k)=>(s.modules||modules).includes(k);
 const employee=u=>u.rank===0&&u.employee===true;
 const reportAllowed=(s,u)=>u.rank>=0&&enabled(s,'신고')&&(!s.staffOnlyManagers||u.rank>=1||u.report===true);
 const workStates=['조치 필요','진행 중','보류','완료'];
 const canAct=(s,u,w)=>u.rank>=1&&(w.field&&s.users.some(x=>x.enabled&&x.rank>=1&&x.fields?.includes(w.field))?u.fields?.includes(w.field):u.rank>=2);
 const activeFields=s=>new Set(s.users.filter(u=>u.enabled&&u.rank>=1).flatMap(u=>u.fields||[]));
 function checkCoverage(s,next){
  const active=activeFields(next);
  for(const f of activeFields(s))if(!active.has(f)){
   const affected=new Set(s.records.filter(r=>r.field===f).map(r=>r.id));
   const pending=s.requests.filter(q=>affected.has(q.target)&&['승인 대기','대기','보류'].includes(q.status)).length;
   ok(false,'마지막 '+f+' 담당자입니다. 대상 '+affected.size+'건 · 검토 '+pending+'건. 다른 구성원에게 먼저 배정하세요.');
  }
  if(s.users.some(x=>x.enabled&&x.booking==='주 담당'))ok(next.users.some(x=>x.enabled&&x.booking==='주 담당'),'예약 주 담당자를 먼저 이양하세요.');
 }
 const shift=(t,n)=>new Date(Date.parse(t+'Z')+60000*n).toISOString().slice(0,16);
 function publicView(s){
  const q=enabled(s,'신고'),schedule=s.scheduleOpen&&enabled(s,'예약');
  const items=q?(s.publicTargets||[]).filter(x=>s.records.some(r=>r.id===x.id&&(r.kind!=='asset'||states.includes(r.status)))).map(x=>({token:x.token,label:x.label,busy:(s.jobs||[]).some(w=>w.target===x.id&&w.status!=='완료')})):[];
  const venues=schedule?(s.venues||[]).map((v,i)=>({id:String(i),label:v.label,capacity:v.capacity||0})):[];
  return {items,phones:s.phones||null,venues,bookings:schedule?(s.bookings||[]).filter(x=>!x.cancelled).map(x=>({room:String(s.venues.findIndex(v=>v.id===x.room)),start:shift(x.start,-x.before),end:shift(x.end,x.after)})):[]};
 }
 const roles=['현장 담당자','시설 관리자','관리 책임자','시스템 관리자'];
 const states=['사용','점검 필요','수리 중','보관'];
 const types=['용도','점검','상태','배정','사용 여부','이동','교체','폐기','도면','긴급 신고','일반 신고','일괄 점검'];
 const ok=(v,msg)=>{if(!v)throw Error(msg)};
 const str=(v,n=128,empty=false)=>{ok(typeof v==='string'&&(empty||v.trim())&&v.length<=n&&!/[\x00-\x1f]/.test(v),'입력 형식이나 길이를 확인하세요.');return v.trim()};
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const validId=x=>{ok(typeof x==='string'&&/^[A-Za-z0-9_-]{8,100}$/.test(x),'식별자를 확인하세요.');return x};
 const member=(s,id)=>s.users.find(x=>x.id===id);
 const fields=['전기','통신','재산관리','건축','기계','소방','시설 예약'];
 const topics=['승인 요청','검토 결과','공동 담당 변경','시설 예약','재물조사','권한 변경','시설 신고','조치 변경'];
 const sections=['먼저 확인할 일','재물조사','시설 예약','최근 변경','도면 조회'];
 const responsible=(u,r)=>!!r?.field&&u.rank>=1&&u.fields?.includes(r.field);
 const scheduler=u=>u.rank>=0&&['주 담당','대리'].includes(u.booking);
 const details=u=>u.rank>=1||scheduler(u)||u.detail===true;
 const ordinary=t=>['용도','점검','상태','사용 여부','배정','이동','일괄 점검'].includes(t);
 const fieldKey=t=>({'용도':'usage','배정':'department','사용 여부':'used','이동':'location'})[t]||'status';
 const canReview=(u,r,t)=>r?.field&&ordinary(t)?responsible(u,r):u.rank>=2;
 const instant=(u,r,t)=>r.field?ordinary(t)&&responsible(u,r):t==='점검'||t==='상태'&&u.rank>=1;
 function create(key,name,id,user){
  return {version:1,key:validId(key),name:str(name,80),seq:0,users:[{id,name:str(user),rank:3,enabled:true,epoch:1}],records:[],requests:[],journal:[],self:false,doc:null};
 }
 function snapshot(s,id){
  const me=member(s,id);ok(me?.enabled,'접근이 해제되었습니다. 다시 인증하세요.');
  const targets=new Map(s.records.map(r=>[r.id,r]));
  const data={version:1,key:s.key,seq:s.seq,doc:s.doc,name:s.name,self:s.self,me,records:s.records,
   requests:s.requests.filter(q=>q.actor===id||me.rank>=2||canReview(me,targets.get(q.target),q.type)||q.type.includes('신고')&&me.rank>=1)};
  data.alerts=(s.alerts||[]).filter(a=>a.to===id);
  data.canSchedule=scheduler(me);
  data.venues=(s.venues||[]).map(v=>details(me)?v:{id:v.id,label:v.label});
  data.bookings=(s.bookings||[]).filter(v=>details(me)||!v.cancelled).map(v=>details(me)?v:{room:v.room,start:v.start,end:v.end});
  data.rounds=registry.view(s.rounds,me);
  data.modules=s.modules||modules;data.canReport=reportAllowed(s,me);
  data.phones=s.phones;data.scheduleOpen=!!s.scheduleOpen;data.staffOnlyManagers=!!s.staffOnlyManagers;
  data.capacity=(s.venues||[]).map(x=>({id:x.id,capacity:x.capacity||0}));
  data.busy=(s.bookings||[]).filter(x=>!x.cancelled).map(x=>({room:x.room,start:shift(x.start,-x.before),end:shift(x.end,x.after)}));
  data.jobs=(s.jobs||[]).filter(w=>me.rank>=1||w.actor===id).map(w=>me.rank>=1?{...w,canAct:!!canAct(s,me,w)}:{id:w.id,place:w.place,category:w.category,status:w.status,at:w.at,reply:w.reply});
  if(me.rank<0||employee(me)){
   data.records=data.canReport?s.records.filter(x=>x.kind!=='drawing'&&(x.kind!=='asset'||states.includes(x.status))).map(({id,label,kind,location,category})=>({id,label,kind,location,...(kind==='asset'?{category}:{})})):[];
   data.doc=null;data.requests=[];data.self=false;
   if(me.rank<0){data.capacity=[];data.busy=[];data.jobs=[]}
  }
  if(me.rank===3){data.publicTargets=s.publicTargets||[];data.featureRequests=s.featureRequests||[]}
  if(!enabled(s,'예약')){data.venues=[];data.bookings=[];data.busy=[];data.capacity=[]}
  if(!enabled(s,'재물조사'))data.rounds=[];
  data.designated=s.emergency?.id===id;
  if(me.rank<0){data.bookings=[];data.venues=[];data.records=[];data.doc=null;data.requests=[];data.self=false}
  if(me.rank===3)Object.assign(data,{users:s.users,journal:s.journal,lead:s.emergency?.id});
  return JSON.parse(JSON.stringify(data));
 }
 function addRecords(s,packet,renames=[]){
  ok(Array.isArray(renames)&&renames.length<=20000,'이름 변경 목록 오류');const labels=new Set(renames);
  ok(packet?.format==='FM-Operations-1'&&Array.isArray(packet.rows)&&packet.rows.length&&packet.rows.length<=20000,'시설관리에서 내보낸 공동 업무 목록을 선택하세요.');
  const doc=validId(packet.doc);ok(!s.doc||s.doc===doc,'기존 기관 문서와 다릅니다.');
  s.doc=doc;
  const keys=new Set(),qr=new Set(s.records.map(r=>r.qr).filter(Boolean)),map=new Map(s.records.map(x=>[x.id,x]));
  let count=0;
  for(const v of packet.rows){
   const id=validId(v.id),kind=v.kind;
   ok(!keys.has(id)&&['room','asset','drawing'].includes(kind),'대상 ID가 중복되었거나 유형이 다릅니다.');keys.add(id);
   const r={id,kind,label:str(v.label,240),rev:0};
   if(kind==='room'){
    ok([null,true,false].includes(v.used),'공간 사용값 오류');r.used=v.used;r.usage=str(v.usage||'',100,true);r.department=str(v.department,100,true);
   }else if(kind==='asset'){
    ok(states.includes(v.status),'자산 상태 오류');
    r.status=v.status;r.qr=str(v.qr,120,true);r.location=validId(v.location);r.category=str(v.category,40);
   }else r.plan=str(v.plan,140);
   if(map.has(id)){
    const prev=map.get(id);
    ok(prev.kind===kind&&(!r.qr||prev.qr===r.qr),'기존 유형 또는 QR이 다릅니다.');
    if(labels.has(r.id)&&prev.label!==r.label){
     prev.label=r.label;
     for(const venue of s.venues||[])if(venue.id===r.id)venue.label=r.label;
     count++;
    }
    continue;
   }
   if(r.qr){ok(!qr.has(r.qr),'QR 중복');qr.add(r.qr)}
   r.initial=JSON.parse(JSON.stringify(r));
   s.records.push(r);map.set(id,r);count++;
  }
  for(const r of s.records)if(r.location)ok(map.get(r.location)?.kind==='room','자산의 연결 공간이 누락되었습니다.');
  ok(count,'새 대상이 없습니다. 기존 기록은 유지됩니다.');return count;
 }
 function command(current,id,m,at){
  const s=JSON.parse(JSON.stringify(current)),me=member(s,id);
  ok(me?.enabled&&m.key===s.key&&m.epoch===me.epoch,'기관 또는 권한이 변경되었습니다. 다시 로그인하세요.');
  const sys=me.rank===3;
  const record=k=>s.records.find(r=>r.id===k);
  function audit(action,detail){
   s.journal.push({seq:++s.seq,at,actor:id,action,detail});
  }
  function notify(group,topic,message,target){
   for(const u of group){
    if(!u.enabled||u.id===id)continue;
    const list=s.alerts??=[];
    if(list.some(x=>x.seq===s.seq&&x.to===u.id&&x.topic===topic))continue;
    list.push({seq:s.seq,to:u.id,topic,message,target,at});
    if(list.length>5000)list.splice(0,list.length-5000);
   }
  }
  function compatible(r,q){
   if(r.rev===q.revision)return display(r)===q.base;
   if(!ordinary(q.type)||q.revision>=r.rev||!r.changes)return false;
   const keys=r.changes.slice(q.revision);
   return keys.length===r.rev-q.revision&&keys.every(k=>k&&k!=='all'&&k!==fieldKey(q.type));
  }
  function apply(q){
   const r=record(q.target);
   if(!q.type.includes('신고')&&!compatible(r,q)){
    q.status='충돌';q.current=display(r);audit('충돌',q.id);return;
   }
   if(!q.type.includes('신고')){
    if(q.type==='교체'){
     ok(!record(q.id),'교체 자산 ID 중복');
     const next={id:q.id,kind:'asset',category:r.category,label:q.value,location:r.location,status:'사용',qr:'',rev:0,previous:r.id,...(r.field?{field:r.field}:{})};
     s.records.push(next);r.next=next.id;r.status='교체 종료';
    }else if(q.type==='폐기')r.status='폐기';
    else if(q.type==='용도')r.usage=q.value;
    else if(q.type==='배정')r.department=q.value;
    else if(q.type==='이동')r.location=q.value;
    else if(q.type==='사용 여부')r.used=q.value;
    else if(q.type==='도면')r.plan=q.value;
    else r.status=q.value;
    (r.changes??=[])[r.rev]=ordinary(q.type)?fieldKey(q.type):'all';
    r.rev++;
   }
   if(r.kind==='asset'&&['점검','상태','일괄 점검'].includes(q.type)&&['점검 필요','수리 중'].includes(q.value)&&!(s.jobs||[]).some(w=>w.target===r.id&&w.status!=='완료'&&w.inspection)){
    job(r.id,q.type,r.label,q.value,'','',q.id,q.actor,r.field||'');s.jobs[s.jobs.length-1].inspection=true;
   }
   if(q.type.includes('신고'))job(r.id,q.value,r.label,q.type,'','',q.id,q.actor,r.field||'');
   q.appliedAt=at;q.status=q.type.includes('신고')?'접수':'반영';
   audit(q.status,q.id);q.resultSeq=s.seq;
   if(!q.type.includes('신고'))notify(s.users.filter(u=>responsible(u,r)&&u.id!==q.actor),'공동 담당 변경',r.label+' · '+q.type,q.id);
  }
  const latest=()=>ok(m.seq===s.seq,'다른 변경이 있습니다. 새로고침하세요.');
  const photo=x=>{if(!x)return '';ok(typeof x==='string'&&x.length<=160000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x),'사진 용량을 줄여 주세요.');return x};
  function job(target,category,place,note,contact,image,key,actor,field){
   const w={id:key,target,actor,at,category,place,note,contact,image,status:'조치 필요',field,steps:[]};
   (s.jobs??=[]).push(w);audit('조치 등록',key);
   notify(s.users.filter(u=>canAct(s,u,w)),'시설 신고',place+' · '+category,key);
  }
  if(m.op==='join'){
   ok(me.rank===-1&&!me.application,'이미 신청했거나 참여 중입니다.');
   me.name=str(m.name,60);me.application={dept:str(m.dept,80),duty:str(m.duty,100,true),at};
   audit('참여 신청',id);notify(s.users.filter(x=>x.rank===3),'권한 변경','기관 참여 신청');return s;
  }
  if(m.op==='featureRequest'){
   ok(me.rank>=0&&modules.includes(m.feature)&&!enabled(s,m.feature),'사용할 기능을 확인하세요.');
   const list=s.featureRequests??=[];
   ok(!list.some(x=>x.actor===id&&x.feature===m.feature),'이미 요청했어요.');
   list.push({actor:id,feature:m.feature});audit('기능 신청',m.feature);
   notify(s.users.filter(x=>x.rank===3),'권한 변경',m.feature+' 활성화 요청');return s;
  }
  if(['modules','publicSetup','publishTarget','roomCreate'].includes(m.op)){
   ok(sys,'기관 관리자만 설정할 수 있습니다.');latest();
   if(m.op==='modules'){
    ok(Array.isArray(m.modules)&&m.modules.length&&m.modules.every(k=>modules.includes(k)),'기능을 선택하세요.');
    s.modules=[...new Set(m.modules)];s.featureRequests=(s.featureRequests||[]).filter(x=>!enabled(s,x.feature));
   }else if(m.op==='roomCreate'){
    const key=validId(m.id);ok(!record(key)&&str(m.label,140),'공간을 확인하세요.');
    s.records.push({id:key,label:str(m.label,140),kind:'room',rev:0,used:true,department:''});
   }else if(m.op==='publishTarget'){
    const target=record(m.id);ok(target&&target.kind!=='drawing','대상을 확인하세요.');
    const a=s.publicTargets||[],prior=a.find(x=>x.id===target.id);
    s.publicTargets=a.filter(x=>x.id!==target.id);
    if(m.label)ok(prior||!a.some(x=>x.token===m.token),'QR 중복');if(m.label)s.publicTargets.push({id:target.id,label:str(m.label,100),token:prior?.token||validId(m.token)});
   }else{
    const p=m.phones;
    ok([p.day,p.night,p.holiday,p.other].every(t=>typeof t==='string'&&/^[+0-9 ()-]{0,28}$/.test(t))&&
     typeof p.days==='string'&&[p.from,p.to].every(t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t))&&p.from<p.to&&/^[0-6]+$/.test(p.days),'전화번호와 시간, 근무 요일을 확인하세요.');
    try{new Intl.DateTimeFormat('ko',{timeZone:p.zone})}catch{throw Error('시간대를 확인하세요.')}
    s.phones={day:p.day,night:p.night,holiday:p.holiday,other:p.other,from:p.from,to:p.to,days:p.days,zone:str(p.zone,60),dates:str(p.dates,1000,true),workdays:str(p.workdays,1000,true)};
    s.scheduleOpen=m.scheduleOpen===true;s.staffOnlyManagers=m.managers===true;
   }
   audit(m.op,m.id||'설정');return s;
  }
  if(m.op==='incident'){
   ok(reportAllowed(s,me),'신고 권한이 없습니다.');
   const rec=m.target?record(m.target):null,category=str(m.category,30),key=validId(m.id);
   ok(!m.target||rec&&rec.kind!=='drawing','시설을 다시 선택하세요.');
   ok(!(s.jobs||[]).some(w=>w.id===key),'이미 등록된 신고입니다.');
   const field=fields.includes(category)?category:rec?.field||'';
   const symptom=m.symptom?str(m.symptom,48):'';
   job(rec?.id||'',category,rec?.label||str(m.place,160),str(m.note,700),str(m.contact||'',100,true),photo(m.image),key,id,field);
   if(symptom)s.jobs.at(-1).symptom=symptom;
   return s;
  }
  if(m.op==='action'){
   ok(['유지보수','신고','시설','소방'].some(k=>enabled(s,k)),'기관에서 이 기능을 꺼 두었습니다.');
   const w=s.jobs?.find(x=>x.id===m.id);
   ok(w&&canAct(s,me,w)&&w.status!=='완료'&&w.steps.length===m.version&&workStates.includes(m.status),'처리 권한과 최신 상태를 확인하세요.');
   const cost=Number(m.cost||0);
   const dateOK=t=>typeof t==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(t)&&Number.isFinite(Date.parse(t))&&new Date(t).toISOString().slice(0,10)===t;
   ok(dateOK(m.date||at.slice(0,10))&&(!m.due||dateOK(m.due)),'처리일과 재확인 날짜를 확인하세요.');
   ok((!m.due||typeof m.due==='string')&&Number.isSafeInteger(cost)&&cost>=0&&(!m.due||/^\d{4}-\d\d-\d\d$/.test(m.due))&&(m.status!=='보류'||m.due),'비용과 재확인 날짜를 확인하세요.');
   w.steps.push({at,by:id,status:m.status,note:str(m.note,600),vendor:str(m.vendor||'',100,true),cost,image:photo(m.image),date:str(m.date||at.slice(0,10),10),due:m.due||''});
   if(m.status==='완료'&&m.resolution)w.steps.at(-1).resolution=str(m.resolution,48);
   w.status=m.status;w.due=m.status==='완료'?'':m.due||'';
   if(w.inspection&&m.status==='완료'){
    const asset=record(w.target);
    if(asset&&['점검 필요','수리 중'].includes(asset.status)){
     ok(asset.rev===m.revision&&['사용','보관'].includes(m.finalStatus),'마지막 설비 상태를 선택하고 최신 기록을 확인하세요.');
     asset.status=m.finalStatus;if(!asset.changes)asset.changes=[];asset.changes[asset.rev++]='status';
     w.steps.at(-1).finalStatus=m.finalStatus;
    }
   }
   w.reply=str(m.reply||'',200,true);
   if(m.status==='완료'){
    const original=s.requests.find(x=>x.id===w.id&&x.status==='접수');
    if(original){original.status='처리 완료';original.decisions.push({actor:id,at,action:'처리 완료',reason:w.reply})}
   }
   audit('조치 '+m.status,w.id);
   notify(s.users.filter(u=>u.id===w.actor||canAct(s,u,w)),'조치 변경',w.place+' · '+w.status,w.id);
   return s;
  }
  if(employee(me))ok(['inventory','readAlerts','preferences','booking'].includes(m.op),'교직원 업무 범위를 확인하세요.');
  const feature=({booking:'예약',roomSetup:'예약',inventory:'재물조사'})[m.op];
  if(feature)ok(enabled(s,feature),'기관에서 이 기능을 꺼 두었습니다.');
  if(m.op==='inventory'){
   ok(me.rank>=0||['apply','sync','submit','finish'].includes(m.action),'신청자 권한 오류');
   s.rounds=registry.change(s.rounds,me,m,at);audit('재물조사',m.action);
   if(['apply','submit','finish','return'].includes(m.action))notify(s.users.filter(u=>u.rank===3),'재물조사','조사 신청 또는 결과가 도착했습니다.',m.round);
   const round=s.rounds.find(r=>r.id===m.round);
   if(m.action==='approve')notify(s.users.filter(u=>u.id===round.members[m.index].id),'재물조사','담당자 신청 · '+m.state,m.round);
   return s;
  }
  if(m.op==='readAlerts'){
   for(const a of s.alerts||[])if(a.to===id&&a.seq<=m.through&&!a.read)a.read=at;
   audit('알림 확인',id);return s;
  }
  const choices=(xs,valid)=>{ok(Array.isArray(xs)&&xs.every(x=>valid.includes(x))&&new Set(xs).size===xs.length,'선택 항목을 확인하세요.');return xs.slice()};
  if(m.op==='preferences'){
   ok(me.rank>=0,'기관 업무 권한이 없습니다.');
   if(m.mail)me.mail=choices(m.mail,topics);
   if(m.home)me.home=choices(m.home,sections);
   audit('개인 설정',id);return s;
  }
  ok(me.rank>=0,'기관 업무 권한이 없습니다.');
  if(['assign','fieldMap','roomSetup'].includes(m.op)){
   ok(sys&&m.seq===s.seq,'시스템 관리자와 최신 자료가 필요합니다.');
   if(m.op==='assign'){
    const u=member(s,m.id);
    ok(u?.enabled&&u.rank>=0&&['','주 담당','대리'].includes(m.booking),'계정과 예약 권한을 확인하세요.');
    ok(!m.fields?.length||u.rank>=1,'업무 분야는 시설 관리자 이상에게 지정하세요.');
    ok(m.booking!=='대리'||s.users.some(p=>p.enabled&&p.id!==u.id&&p.booking==='주 담당'),'주 담당자부터 지정하세요.');
    audit('담당 변경',{id:u.id,fields:m.fields,booking:m.booking,detail:m.detail===true});
    if(m.booking==='주 담당')for(const old of s.users)if(old.booking==='주 담당'&&old.id!==u.id){
     old.booking='';notify([old],'권한 변경','예약 담당 변경');
    }
    Object.assign(u,{fields:choices(m.fields,fields),booking:m.booking,detail:m.detail===true});
    notify([u],'권한 변경','담당 분야 또는 예약 권한 변경');
   }else if(m.op==='fieldMap'){
    const ids=m.ids||[m.id];
    ok(Array.isArray(ids)&&ids.length&&ids.length<=500&&new Set(ids).size===ids.length,'담당 대상은 한 번에 500개까지 선택하세요.');
    for(const id of ids){
    const r=record(id);
    ok(r&&r.kind!=='drawing'&&fields.includes(m.field)&&s.users.some(u=>u.enabled&&u.rank>=1&&u.fields?.includes(m.field)),'활성 담당자가 있는 분야를 선택하세요.');
    r.field=m.field;audit('시설 담당 분야',{id:r.id,field:r.field});
    notify(s.users.filter(u=>responsible(u,r)),'공동 담당 변경',r.label+' · 담당 지정');
    }
   }else{
    const v=record(m.id);
    ok(v?.kind==='room'&&Array.isArray(m.items)&&m.items.length<=20,'공간과 준비 사항을 확인하세요.');
    ok(!m.capacity||Number.isInteger(m.capacity)&&m.capacity>0&&m.capacity<100000,'수용 인원을 확인하세요.');const rooms=s.venues??=[],room={id:v.id,label:v.label,capacity:m.capacity||0,items:m.items.map(t=>str(t,80))};
    s.venues=rooms.filter(x=>x.id!==v.id).concat(room);
    audit('예약 시설',v.id);
   }
   checkCoverage(current,s);return s;
  }
  if(m.op==='booking'){
   ok(me.booking!=='대리'||s.users.some(p=>p.enabled&&p.booking==='주 담당'),'주 담당자를 다시 지정하세요.');
   ok(scheduler(me),'예약 담당자 또는 대리자 권한이 필요합니다.');
   const list=s.bookings??=[],prev=list.find(x=>x.id===validId(m.id));
   ok(!prev?.cancelled&&m.rev===(prev?.rev??0)&&['save','cancel'].includes(m.action),'일정이 변경됐습니다. 새로고침하세요.');
   const b={id:validId(m.id),rev:m.rev+1,by:id,at};
   if(m.action==='cancel'){
    ok(prev,'등록된 예약을 선택하세요.');Object.assign(prev,b,{cancelled:at});
   }else{
    const venue=s.venues?.find(x=>x.id===m.room);
    const time=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(x)&&Number.isFinite(Date.parse(x+'Z'))&&new Date(x+'Z').toISOString().slice(0,16)===x;
    ok(venue&&time(m.start)&&time(m.end)&&m.start<m.end,'예약 시설과 시작·종료 시각을 확인하세요.');
    for(const k of ['before','after'])ok(Number.isInteger(m[k])&&m[k]>=0&&m[k]<=1440,'준비·정리 시간은 0~1440분입니다.');
    const begin=x=>Date.parse(x.start+'Z')-60000*x.before,finish=x=>Date.parse(x.end+'Z')+60000*x.after;
    ok(!list.some(x=>x.room===venue.id&&x.id!==b.id&&!x.cancelled&&begin(x)<finish(m)&&finish(x)>begin(m)),'준비·정리 시간을 포함해 기존 예약과 겹쳐요.');
    const items=prev?.room===m.room?prev.items:venue.items;
    Object.assign(b,{room:venue.id,start:m.start,end:m.end,before:m.before,after:m.after,purpose:str(m.purpose,140),contact:str(m.contact,140,true),memo:str(m.memo,500,true),items:items.slice(),done:choices(m.done,items)});
    if(prev)Object.assign(prev,b);else list.push(b);
   }
   audit('예약 '+(m.action==='cancel'?'취소':prev?'변경':'등록'),b.id);
   notify(s.users.filter(u=>u.booking==='주 담당'),'시설 예약','시설 사용 일정이 변경되었습니다.',b.id);
   return s;
  }
  if(m.op==='designate'||m.op==='emergency'){
   ok(m.seq===s.seq&&typeof m.digest==='string'&&/^[0-9a-f]{64}$/.test(m.digest),'최신 상태와 기관 복구키를 확인하세요.');
   if(m.op==='designate'){
    const u=member(s,m.id);ok(sys&&u?.rank===2&&u.enabled,'관리 책임자를 지정하세요.');
    s.emergency={id:u.id,digest:m.digest,epoch:u.epoch};audit('비상 이양 지정',u.id);
   }else{
    const k=s.emergency,prev=s.users.find(x=>x.rank===3&&x.enabled);
    ok(prev&&me.rank===2&&k?.id===id&&k.epoch===me.epoch&&k.digest===m.digest,'지정과 복구키를 확인하세요.');
    prev.rank=2;prev.enabled=false;prev.epoch++;me.rank=3;me.epoch++;delete s.emergency;audit('비상 이양',id);for(const f of activeFields(current))if(!activeFields(s).has(f))me.fields=[...(me.fields||[]),f];if(prev.booking==='주 담당')me.booking='주 담당';
   }
   return s;
  }
  if(['user','self','transfer','add'].includes(m.op)){
   ok(sys&&s.seq===m.seq,'최상위 권한과 최신 원본이 필요합니다. 새로고침하세요.');
   if(m.op==='add')audit('목록 추가',String(addRecords(s,m.packet,m.renames)));
   if(m.op==='self'){ok(typeof m.allow==='boolean','설정 오류');s.self=m.allow;audit('본인 승인 허용',s.self)}
   if(m.op==='transfer'){
    const u=member(s,m.id);ok(u?.enabled&&u.rank===2,'활성 관리 책임자를 선택하세요.');
    delete s.emergency;me.enabled=false;me.rank=2;me.epoch++;u.rank=3;u.epoch++;audit('최상위 이양',u.id);
   }
   if(m.op==='user'){
    const uid=str(m.id,150);ok(uid===m.id&&/^[a-z0-9][a-z0-9._+@-]{1,149}$/.test(uid)&&uid!==id&&[0,1,2].includes(m.rank)&&typeof m.enabled==='boolean','사용자 ID 또는 역할을 확인하세요.');
    let u=member(s,uid);
    if(!u){u={id:uid,epoch:0};s.users.push(u)}
    if(s.emergency?.id===uid)delete s.emergency;
    if(!m.enabled){s.alerts=(s.alerts||[]).filter(a=>a.to!==uid);delete u.mail}
    if(!m.enabled)for(const r of s.rounds||[])for(const a of r.members)if(a.id===uid&&a.state!=='반려'){a.state='반려';a.updated=at;r.version++}
    Object.assign(u,{name:str(m.name,60),enabled:m.enabled,rank:m.rank,epoch:u.epoch+1});
    u.employee=m.employee===true&&m.rank===0;u.report=m.report===true;if(u.application&&m.enabled)u.dept=u.application.dept;delete u.application;
    if(!u.enabled||u.rank<1)delete u.fields;
    if(!u.enabled||u.rank===0){delete u.booking;delete u.detail}
    audit('사용자 변경',{id:uid,enabled:u.enabled,rank:u.rank});
    notify([u],'권한 변경','기관 접근 권한이 변경되었습니다.');
   }
   if(m.op==='user'||m.op==='transfer')checkCoverage(current,s);
  }else if(m.op==='request'){
   ok(Array.isArray(m.items)&&m.items.length>0&&m.items.length<=200,'한 번에 1~200건을 선택하세요.');
   const bulk=m.items.length>1;
   for(const x of m.items){
    const qid=validId(x.id),r=record(x.target),t=x.type;
    ok(r&&types.includes(t),'대상 또는 업무를 확인하세요.');
    const report=t.includes('신고');
    if(!report)ok(r.kind==='drawing'?enabled(s,'도면'):enabled(s,'시설')||enabled(s,'소방')||r.kind==='room'&&enabled(s,'도면'),'기관에서 이 기능을 꺼 두었습니다.');
    const input={id:qid,actor:id,actorEpoch:me.epoch,target:r.id,type:t,value:x.value,revision:x.revision,base:x.base,offline:x.offline,bulk};
    const prev=s.requests.find(v=>v.id===qid);
    if(prev){ok(Object.keys(input).every(k=>equal(prev[k],input[k])),'같은 요청 ID의 내용이 다릅니다.');continue}
    ok(Number.isSafeInteger(x.revision)&&x.revision>=0&&typeof x.offline==='boolean'&&str(x.base,500)===x.base,'기준값 오류');
    if(report)ok(reportAllowed(s,me)&&['고장','누수','파손','화재 위험','기타'].includes(x.value),'신고 분류 오류');
    else{
     ok(r.kind==='room'?['용도','배정','사용 여부'].includes(t):r.kind==='drawing'?t==='도면':['점검','상태','일괄 점검','이동','교체','폐기'].includes(t),'대상에 맞지 않는 작업입니다.');
     if(['점검','상태','일괄 점검'].includes(t))ok(states.includes(x.value)&&!(t!=='상태'&&x.value==='보관'),'상태값 오류');
     if(t==='사용 여부')ok(typeof x.value==='boolean','사용 여부를 선택하세요.');
     if(t==='이동')ok(record(x.value)?.kind==='room'&&r.location!==x.value,'다른 목적 공간을 선택하세요.');
     if(t==='폐기')ok(x.value==='폐기','폐기 값 오류');
     if(['용도','배정','교체','도면'].includes(t))ok(str(x.value,100)===x.value,'공백을 확인하세요.');
    }
    const q={...input,by:me.name,at,status:'대기',decisions:[]};
    s.requests.push(q);audit(t,qid);
    if(!report&&(!compatible(r,q)||r.kind==='asset'&&!states.includes(r.status))){
     q.status='충돌';q.current=display(r);audit('충돌',qid);
    }else if(report||((r.field||!x.offline&&!bulk)&&instant(me,r,t)))apply(q);
    else notify(s.users.filter(u=>canReview(u,r,t)),'승인 요청',r.label+' · '+q.type,q.id);
   }
  }else if(m.op==='review'){
   ok(Array.isArray(m.ids)&&m.ids.length>0&&m.ids.length<=200,'관리 책임자 이상의 검토 권한과 선택한 요청이 필요합니다.');
   const action=m.action,reason=str(m.reason,160,action==='승인');
   ok(['승인','보류','반려','처리 완료'].includes(action),'검토 동작 오류');
   for(const ref of m.ids){
    const q=s.requests.find(v=>v.id===ref.id);
    ok(q&&q.decisions.length===ref.version&&(action==='처리 완료'?q.status==='접수':['보류','대기'].includes(q.status)),'검토 상태가 변경되었습니다. 새로고침하세요.');
    ok(canReview(me,record(q.target),q.type),'해당 분야 담당자만 검토할 수 있습니다.');
    ok(action!=='승인'||s.self||q.actor!==id,'본인 요청은 다른 승인자가 검토해야 합니다.');
    if(action==='승인')ok(member(s,q.actor)?.enabled&&member(s,q.actor).epoch===q.actorEpoch,'권한이 변경된 계정의 요청은 반려 후 다시 등록하세요.');
    if(action==='처리 완료'){
     const job=s.jobs?.find(x=>x.id===q.id&&x.status!=='완료');
     if(job){
      ok(canAct(s,me,job),'유지보수에서 지정된 담당자가 완료해 주세요.');
      job.steps.push({at,by:id,status:'완료',date:at.slice(0,10),note:reason});job.status='완료';job.due='';
     }
    }
    q.decisions.push({actor:id,at,action,reason});q.status=action;
    audit(action,q.id);if(action==='승인')apply(q);
    notify(s.users.filter(u=>u.id===q.actor),'검토 결과',q.type+' · '+q.status,q.id);
   }
  }else throw Error('지원하지 않는 명령입니다.');
  return s;
 }
 function display(r){
  return r.kind==='room'?[(r.department||'미배정'),r.used==null?'미지정':r.used?'사용':'미사용',r.usage].filter(Boolean).join(' · '):r.kind==='asset'?r.status+' · '+r.location:r.plan;
 }
 return {modules,publicView,workStates,employee,create,command,snapshot,roles,states,display,canReview,instant,fields,sections,topics};
}
if(typeof module!=='undefined')module.exports=teamEngine_();
