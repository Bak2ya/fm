/* The host authenticates me, assigns time and serializes writes. Never trust client totals. */
function registerEngine_(){
 'use strict';
 const ok=(v,m)=>{if(!v)throw Error(m)};
 function text(v,n=100,required=true){
  ok(typeof v==='string'&&(!required||v.trim())&&v.length<=n&&!/[\x00-\x1f]/.test(v),'필수값과 글자 수를 확인하세요.');
  return v.trim();
 }
 const key=v=>{ok(typeof v==='string'&&/^[a-zA-Z0-9_-]{8,80}$/.test(v),'식별자 오류');return v};
 function rows(input){
  ok(Array.isArray(input)&&input.length&&input.length<=10000,'대장은 1~10,000건까지 등록할 수 있습니다.');
  const seen=new Set();
  return input.map(x=>{
   const code=text(x.code),qty=Number(x.qty),room=text(x.room||'',140,false),building=text(x.building||'',100,false);
   ok(!seen.has(code),'중복 관리번호 · '+code);seen.add(code);
   ok(Number.isSafeInteger(qty)&&qty>0&&qty<=1000000,'수량 확인 · '+code);
   return {code,qty,name:text(x.name,200),dept:text(x.dept),building,room};
  });
 }
 function status(round,item){
  const observations=round.scans.filter(x=>x.code===item.code&&x.dept===item.dept);
  const distinct=new Map(observations.map(x=>[JSON.stringify([x.building,x.room,x.count]),x]));
  const last=observations.at(-1);
  const review=round.reviews.slice().reverse().find(x=>x.code===item.code&&x.last===last?.id);
  let result='미확인';
  if(last)result=distinct.size>1?'충돌':last.count!==item.qty?'수량 차이':!item.room?'위치 검토':last.room!==item.room||last.building!==item.building?'위치 차이':'일치';
  return {result,review,last,count:review?review.count:distinct.size===1?last.count:0};
 }
 function view(db,me){
  const admin=me.rank===3;
  return (db||[]).map(r=>{
   if(admin)return r;
   const mine=r.members.filter(u=>u.id===me.id),depts=mine.filter(u=>u.state==='승인').map(u=>u.dept);
   const filter=x=>depts.includes(x.dept);
   return {id:r.id,title:r.title,start:r.start,end:r.end,closed:r.closed,version:r.version,
    members:mine,rows:r.rows.filter(filter),scans:r.scans.filter(filter),reviews:[],submissions:r.submissions.filter(filter)};
  });
 }
 function change(db,me,m,at){
  const all=JSON.parse(JSON.stringify(db||[])),admin=me.rank===3;
  const r=all.find(x=>x.id===key(m.round)),day=new Date(Date.parse(at)+32400000).toISOString().slice(0,10);
  if(m.action==='create'){
   const date=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
   ok(admin&&!r&&date(m.start)&&date(m.end)&&m.start<=m.end,'시스템 관리자 권한과 조사 기간을 확인하세요.');
   all.unshift({id:m.round,title:text(m.title),start:m.start,end:m.end,rows:rows(m.rows),members:[],scans:[],submissions:[],reviews:[],version:1,closed:false});
   return all;
  }
  ok(r&&!r.closed,'마감되었거나 존재하지 않는 조사입니다.');
  const dept=text(m.dept||'',100,false);
  const allowed=admin||r.members.some(x=>x.id===me.id&&x.dept===dept&&x.state==='승인');
  const authorized=()=>ok(allowed&&dept&&day>=r.start&&day<=r.end,'담당 부서 승인과 조사 기간을 확인하세요.');
  if(m.action==='apply'){
   ok(day<=r.end,'조사 신청 기간이 종료됐습니다.');
   ok(r.members.filter(x=>x.id===me.id&&x.state==='대기').length<5&&dept&&!r.members.some(x=>x.id===me.id&&x.dept===dept&&x.state!=='반려'),'이미 신청한 부서입니다.');
   r.members.push({id:me.id,name:text(m.name,60),dept,state:'대기',at});
  }else if(m.action==='approve'){
   ok(Number.isInteger(m.index)&&m.index>=0,'신청 번호 오류');const member=r.members[m.index];
   ok(admin&&member&&member.state!=='반려'&&m.version===r.version&&['승인','반려'].includes(m.state),'신청 내역을 새로 확인하세요.');
   ok(m.state==='반려'||r.rows.some(x=>x.dept===member.dept),'기준 대장에 해당 부서가 없습니다. 소속을 확인하세요.');
   member.state=m.state;member.by=me.id;member.updated=at;
  }else if(m.action==='sync'){
   authorized();
   ok(Array.isArray(m.events)&&m.events.length<=500,'한 번에 500건까지 동기화할 수 있습니다.');
   const ids=new Map(r.scans.map(x=>[x.id,x]));
   for(const e of m.events){
    const x={id:key(e.id),dept,code:text(e.code),building:text(e.building||'',100,false),room:text(e.room,140),count:e.count,actor:me.id};
    ok(Number.isSafeInteger(x.count)&&x.count>0&&x.count<=1000000,'실측 수량을 확인하세요.');
    if(e.observed&&typeof e.observed==='string'&&Number.isFinite(Date.parse(e.observed)))x.observed=new Date(e.observed).toISOString();
    const old=ids.get(x.id);
    if(old){ok(Object.keys(x).every(k=>old[k]===x[k]),'이미 기록된 이벤트와 다릅니다.');continue}
    ok(!r.submissions.some(s=>s.dept===dept&&!s.reopened),'부서 제출을 먼저 취소하세요.');
    const row=r.rows.find(y=>y.code===x.code&&y.dept===dept);
    ok(!row||row.qty>1||x.count===1,'개별 물품은 한 개로 기록하세요.');
    x.at=at;ids.set(x.id,x);r.scans.push(x);
   }
  }else if(m.action==='submit'||m.action==='reopen'){
   ok(m.version===r.version,'팀 변경분이 있습니다. 동기화 후 다시 확인하세요.');
   const sub=r.submissions.find(x=>x.dept===dept&&!x.reopened);
   if(m.action==='submit'){
    authorized();ok(!sub&&r.rows.some(x=>x.dept===dept),'이미 제출했거나 조사 대상이 없습니다.');
    r.submissions.push({dept,at,by:me.id});
   }else{ok(admin&&sub,'제출된 부서를 선택하세요.');sub.reopened=at}
  }else if(m.action==='review'){
   const last=r.scans.filter(x=>x.code===m.code&&x.dept===dept).at(-1);
   ok(admin&&last&&m.version===r.version&&Number.isSafeInteger(m.count)&&m.count>=0&&m.count<=1000000,'최신 기록과 검토 수량을 확인하세요.');
   r.reviews.push({code:last.code,last:last.id,by:me.id,at,count:m.count,note:text(m.note,300)});
  }else if(m.action==='close'){
   ok(admin&&m.version===r.version&&r.rows.every(x=>r.submissions.some(s=>!s.reopened&&s.dept===x.dept)),'미제출 부서 또는 새 기록이 있습니다.');
   ok(r.rows.every(x=>{const s=status(r,x);return s.result!=='충돌'||s.review}),'충돌을 검토해 주세요.');
   r.closed=at;
  }else throw Error('조사 작업을 확인하세요.');
  r.version++;
  return all;
 }
 return {change,view,rows,status};
}
if(typeof module!=='undefined')module.exports=registerEngine_();
