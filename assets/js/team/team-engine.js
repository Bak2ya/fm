/* Pure command handler shared by local server, Apps Script and browser rehearsal.
   Credentials are checked by the host. Mutations run on a private copy under its write lock. */
function teamEngine_(){
 'use strict';
 const registry=typeof registerEngine_==='function'?registerEngine_():require('../inventory/register.js');
 const roles=['현장 담당자','시설 관리자','관리 책임자','시스템 관리자'];
 const states=['사용','점검 필요','수리 중','보관'];
 const types=['점검','상태','배정','사용 여부','이동','교체','폐기','도면','긴급 신고','일반 신고','일괄 점검'];
 const ok=(v,msg)=>{if(!v)throw Error(msg)};
 const str=(v,n=128,empty=false)=>{ok(typeof v==='string'&&(empty||v.trim())&&v.length<=n&&!/[\x00-\x1f]/.test(v),'입력 형식이나 길이를 확인하세요.');return v.trim()};
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const validId=x=>{ok(typeof x==='string'&&/^[A-Za-z0-9_-]{8,100}$/.test(x),'식별자를 확인하세요.');return x};
 const member=(s,id)=>s.users.find(x=>x.id===id);
 const fields=['전기','통신','재산관리','건축','기계','소방','시설 예약'];
 const topics=['승인 요청','검토 결과','공동 담당 변경','시설 예약','재물조사','권한 변경'];
 const sections=['먼저 확인할 일','재물조사','시설 예약','최근 변경','도면 조회'];
 const responsible=(u,r)=>!!r?.field&&u.rank>=1&&u.fields?.includes(r.field);
 const scheduler=u=>u.rank>=0&&['주 담당','대리'].includes(u.booking);
 const details=u=>u.rank>=1||scheduler(u)||u.detail===true;
 const ordinary=t=>['점검','상태','사용 여부','배정','이동','일괄 점검'].includes(t);
 const fieldKey=t=>({'배정':'department','사용 여부':'used','이동':'location'})[t]||'status';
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
  data.designated=s.emergency?.id===id;
  if(me.rank<0){data.bookings=[];data.venues=[];data.records=[];data.doc=null;data.requests=[];data.self=false}
  if(me.rank===3)Object.assign(data,{users:s.users,journal:s.journal,lead:s.emergency?.id});
  return JSON.parse(JSON.stringify(data));
 }
 function addRecords(s,packet){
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
    ok([null,true,false].includes(v.used),'공간 사용값 오류');r.used=v.used;r.department=str(v.department,100,true);
   }else if(kind==='asset'){
    ok(states.includes(v.status),'자산 상태 오류');
    r.status=v.status;r.qr=str(v.qr,120,true);r.location=validId(v.location);r.category=str(v.category,40);
   }else r.plan=str(v.plan,140);
   if(map.has(id)){
    const prev=map.get(id);
    ok(prev.kind===kind&&(!r.qr||prev.qr===r.qr),'기존 유형 또는 QR이 다릅니다.');continue;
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
    else if(q.type==='배정')r.department=q.value;
    else if(q.type==='이동')r.location=q.value;
    else if(q.type==='사용 여부')r.used=q.value;
    else if(q.type==='도면')r.plan=q.value;
    else r.status=q.value;
    (r.changes??=[])[r.rev]=ordinary(q.type)?fieldKey(q.type):'all';
    r.rev++;
   }
   q.appliedAt=at;q.status=q.type.includes('신고')?'접수':'반영';
   audit(q.status,q.id);q.resultSeq=s.seq;
   if(!q.type.includes('신고'))notify(s.users.filter(u=>responsible(u,r)&&u.id!==q.actor),'공동 담당 변경',r.label+' · '+q.type,q.id);
  }
  if(m.op==='inventory'){
   ok(me.rank>=0||['apply','sync','submit'].includes(m.action),'신청자 권한 오류');
   s.rounds=registry.change(s.rounds,me,m,at);audit('재물조사',m.action);
   if(['apply','submit','return'].includes(m.action))notify(s.users.filter(u=>u.rank===3),'재물조사','조사 신청 또는 결과가 도착했습니다.',m.round);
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
    const r=record(m.id);
    ok(r&&r.kind!=='drawing'&&fields.includes(m.field)&&s.users.some(u=>u.enabled&&u.rank>=1&&u.fields?.includes(m.field)),'활성 담당자가 있는 분야를 선택하세요.');
    r.field=m.field;audit('시설 담당 분야',{id:r.id,field:r.field});
    notify(s.users.filter(u=>responsible(u,r)),'공동 담당 변경',r.label+' · 담당 지정');
   }else{
    const v=record(m.id);
    ok(v?.kind==='room'&&Array.isArray(m.items)&&m.items.length<=20,'공간과 준비 사항을 확인하세요.');
    const rooms=s.venues??=[],room={id:v.id,label:v.label,items:m.items.map(t=>str(t,80))};
    s.venues=rooms.filter(x=>x.id!==v.id).concat(room);
    audit('예약 시설',v.id);
   }
   return s;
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
    prev.rank=2;prev.enabled=false;prev.epoch++;me.rank=3;me.epoch++;delete s.emergency;audit('비상 이양',id);
   }
   return s;
  }
  if(['user','self','transfer','add'].includes(m.op)){
   ok(sys&&s.seq===m.seq,'최상위 권한과 최신 원본이 필요합니다. 새로고침하세요.');
   if(m.op==='add')audit('목록 추가',String(addRecords(s,m.packet)));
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
    if(!u.enabled||u.rank<1)delete u.fields;
    if(!u.enabled||u.rank===0){delete u.booking;delete u.detail}
    audit('사용자 변경',{id:uid,enabled:u.enabled,rank:u.rank});
    notify([u],'권한 변경','기관 접근 권한이 변경되었습니다.');
   }
  }else if(m.op==='request'){
   ok(Array.isArray(m.items)&&m.items.length>0&&m.items.length<=200,'한 번에 1~200건을 선택하세요.');
   const bulk=m.items.length>1;
   for(const x of m.items){
    const qid=validId(x.id),r=record(x.target),t=x.type;
    ok(r&&types.includes(t),'대상 또는 업무를 확인하세요.');
    const report=t.includes('신고');
    const input={id:qid,actor:id,actorEpoch:me.epoch,target:r.id,type:t,value:x.value,revision:x.revision,base:x.base,offline:x.offline,bulk};
    const prev=s.requests.find(v=>v.id===qid);
    if(prev){ok(Object.keys(input).every(k=>equal(prev[k],input[k])),'같은 요청 ID의 내용이 다릅니다.');continue}
    ok(Number.isSafeInteger(x.revision)&&x.revision>=0&&typeof x.offline==='boolean'&&str(x.base,500)===x.base,'기준값 오류');
    if(report)ok(['고장','누수','파손','화재 위험','기타'].includes(x.value),'신고 분류 오류');
    else{
     ok(r.kind==='room'?['배정','사용 여부'].includes(t):r.kind==='drawing'?t==='도면':['점검','상태','일괄 점검','이동','교체','폐기'].includes(t),'대상에 맞지 않는 작업입니다.');
     if(['점검','상태','일괄 점검'].includes(t))ok(states.includes(x.value)&&!(t!=='상태'&&x.value==='보관'),'상태값 오류');
     if(t==='사용 여부')ok(typeof x.value==='boolean','사용 여부를 선택하세요.');
     if(t==='이동')ok(record(x.value)?.kind==='room'&&r.location!==x.value,'다른 목적 공간을 선택하세요.');
     if(t==='폐기')ok(x.value==='폐기','폐기 값 오류');
     if(['배정','교체','도면'].includes(t))ok(str(x.value,100)===x.value,'공백을 확인하세요.');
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
    q.decisions.push({actor:id,at,action,reason});q.status=action;
    audit(action,q.id);if(action==='승인')apply(q);
    notify(s.users.filter(u=>u.id===q.actor),'검토 결과',q.type+' · '+q.status,q.id);
   }
  }else throw Error('지원하지 않는 명령입니다.');
  return s;
 }
 function display(r){
  return r.kind==='room'?[(r.department||'미배정'),r.used==null?'미지정':r.used?'사용':'미사용'].join(' · '):r.kind==='asset'?r.status+' · '+r.location:r.plan;
 }
 return {create,command,snapshot,roles,states,display,canReview,instant,fields,sections,topics};
}
if(typeof module!=='undefined')module.exports=teamEngine_();
