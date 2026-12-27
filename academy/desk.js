// Operates exclusively on the server's role-filtered view.
(function(){
'use strict';
const $=s=>document.getElementById(s),C=FMCampus,E=teamEngine_();
const {esc,field,pick,btn,val}=FMRegister;
const checks=(id,items,active=[])=>'<div class="deskChecks" id="'+id+'">'+items.map(t=>'<label><input type="checkbox" value="'+esc(t)+'" '+(active.includes(t)?'checked':'')+'>'+esc(t)+'</label>').join('')+'</div>';
const values=id=>Array.from($(id).querySelectorAll(':checked'),n=>n.value);
function settings({data,bind,send}){
 const users=data.users.filter(u=>u.enabled&&u.rank>=0),rooms=data.records.filter(r=>r.kind==='room'),list=data.records.filter(r=>r.kind!=='drawing');
 const opts=xs=>xs.map(r=>[r.id,r.label]);
 $('body').insertAdjacentHTML('afterbegin','<details id="assignBox"><summary>담당 분야와 예약 권한</summary><p>시설 관리자 이상에게 분야를 여러 개 지정할 수 있어요. 주 담당자를 바꾸면 이전 주 담당자의 예약 편집 권한이 해제됩니다.</p>'+
 pick('assignee','구성원',users.map(u=>[u.id,u.name+' · '+u.id]))+'<div id="rolesForm"></div></details>'+
 (list.length?'<details><summary>공간·시설별 승인 담당</summary><p>먼저 구성원에게 분야를 지정하세요. 분야 지정 전에는 기존 승인 정책을 적용해요.</p>'+pick('mappedRecord','대상',opts(list))+'<div id="assignField"></div></details>':'')+
 (rooms.length?'<details><summary>예약 시설과 준비 항목</summary>'+pick('venueId','공간',opts(rooms))+'<div id="venueForm"></div></details>':'<p>먼저 공간을 등록하거나 FACI 공동 업무 목록을 추가하세요.</p>'));
 function roles(){
  const u=users.find(x=>x.id===val('assignee'));
  $('rolesForm').innerHTML=(u.rank>=1?checks('areas',E.fields,u.fields):'<p>조회 권한의 구성원입니다.</p>')+
   pick('scheduler','예약 변경 권한',[['','없음'],'주 담당','대리'],u.booking)+
   '<label><input id="privateDetails" type="checkbox" '+(u.detail?'checked':'')+'>선택한 계정에 예약 상세 열람 허용</label>'+btn('applyRole','담당 설정 저장',true);
  bind('applyRole',()=>send({op:'assign',id:u.id,fields:u.rank>=1?values('areas'):[],booking:val('scheduler'),detail:$('privateDetails').checked}));
 }
 $('assignee').onchange=roles;roles();
 if(list.length){
  function area(){
   const r=list.find(x=>x.id===val('mappedRecord'));
   $('assignField').innerHTML=pick('mapField','승인 담당 분야',[['','선택하세요'],...E.fields.filter(f=>users.some(u=>u.fields?.includes(f)))],r.field)+btn('saveField','분야 지정',true);
   bind('saveField',()=>send({op:'fieldMap',id:r.id,field:val('mapField')}));
  }
  $('mappedRecord').onchange=area;area();
  const bulk=document.createElement('details');bulk.id='areaBulk';$('assignField').after(bulk);
  bulk.innerHTML='<summary>여러 대상에 일괄 지정</summary>'+pick('areaFilter','표시',['미지정','담당자 없음','전체'])+field('areaFind','이름 검색')+'<div id="areaList"></div>'+pick('groupArea','담당 분야',[['','선택하세요'],...E.fields.filter(f=>users.some(u=>u.fields?.includes(f)))])+btn('groupSave','선택한 대상에 지정',true);
  const filter=()=>{
   const mode=val('areaFilter'),text=val('areaFind').toLowerCase();
   const found=list.filter(x=>x.label.toLowerCase().includes(text)&&(mode==='전체'||(mode==='미지정'?!x.field:x.field&&!users.some(u=>u.fields?.includes(x.field)))));
   $('areaList').innerHTML='<p>'+found.length+'개 · 최대 500개 표시</p>'+checks('areaItems',found.slice(0,500).map(x=>x.id),[]);
   $('areaList').querySelectorAll('input').forEach((e,i)=>{e.parentNode.lastChild.textContent=' '+found[i].label+' · '+(found[i].field||'미지정')});
  };
  $('areaFind').oninput=filter;$('areaFilter').onchange=filter;filter();
  bind('groupSave',()=>{const ids=values('areaItems');if(ids.length&&confirm(ids.length+'개 대상에 '+val('groupArea')+' 담당을 지정할까요?'))return send({op:'fieldMap',ids,field:val('groupArea')})});
 }
 if(rooms.length){
  function venue(){
   const v=data.venues.find(x=>x.id===val('venueId'));
   $('venueForm').innerHTML=field('venueCapacity','수용 인원 · 선택',v?.capacity||'','number')+field('prepList','기본 준비 항목 · 쉼표로 구분',v?.items.join(', '))+btn('saveVenue',v?'기본값 변경':'예약 시설로 등록',true);
   bind('saveVenue',()=>send({op:'roomSetup',capacity:+val('venueCapacity'),id:val('venueId'),items:val('prepList').split(',').map(s=>s.trim()).filter(Boolean)}));
  }
  $('venueId').onchange=venue;venue();
 }
}
window.FMDesk={settings};
})();

// The service view consumes only a role-filtered snapshot.
window.FMServices=(()=>{
 const $=id=>document.getElementById(id),{esc,field,pick,btn,val}=FMRegister,C=FMCampus,E=teamEngine_();
 const box=()=>window.serviceHost||$('body'),uuid=()=>crypto.randomUUID(),checked=id=>$(id).checked;
 const line=(id,label,on)=>'<label><input id="'+id+'" type="checkbox" '+(on?'checked':'')+'> '+esc(label)+'</label>';
 const toggles=xs=>'<div class="deskChecks">'+E.modules.map((k,i)=>line('module'+i,k,xs.includes(k))).join('')+'</div>';
 const selected=()=>E.modules.filter((_,i)=>checked('module'+i));
 const text=(id,t,n=600)=>'<label>'+t+'<textarea rows="3" id="'+id+'" maxlength="'+n+'"></textarea></label>';
 const picture=(id,t)=>'<label>'+t+' · 선택<input type="file" id="'+id+'" accept="image/png,image/jpeg,image/webp"></label>';
 async function photo(id){
  const f=$(id).files[0];if(!f)return '';
  if(f.size>16000000)throw Error('16 MB 이하 사진을 선택하세요.');
  const a=await createImageBitmap(f),canvas=document.createElement('canvas'),k=Math.min(1,860/Math.max(a.width,a.height));
  canvas.width=a.width*k;canvas.height=a.height*k;canvas.getContext('2d').drawImage(a,0,0,canvas.width,canvas.height);a.close();
  for(const q of [.72,.5,.3]){const s=canvas.toDataURL('image/jpeg',q);if(s.length<=160000)return s}
  throw Error('사진이 너무 큽니다. 필요한 부분만 잘라서 올려 주세요.');
 }
 function phones(p,now=new Date()){
  if(!p)return '';
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:p.zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(x=>[x.type,x.value]));
  const date=[parts.year,parts.month,parts.day].join('-'),time=parts.hour+':'+parts.minute;
  const day=p.workdays.includes(date)||p.days.includes(String(new Date(date).getUTCDay()))&&!p.dates.includes(date);
  const first=!day&&p.holiday?'holiday':day&&p.from<=time&&time<p.to?'day':'night';
  const names={day:'업무시간 담당 부서',night:'방재실·당직실',holiday:'휴일 담당',other:'대체 연락처'};
  const numbers=[first,...Object.keys(names).filter(k=>k!==first)].filter(x=>p[x]);
  if(!numbers.length)return '';
  return '<details class="fmPhone"><summary>교내 긴급전화</summary><p>'+esc(p.zone+' · '+time)+' 기준 · 연결되지 않으면 다른 연락처를 이용하세요.</p>'+numbers.map(k=>'<p>'+names[k]+'　<a href="tel:'+p[k].replace(/[^+0-9]/g,'')+'">'+esc(p[k])+'</a></p>').join('')+'</details>';
 }
 function settings({data:d,send,bind}){
  const p=d.phones||{},r=d.records.filter(x=>x.kind!=='drawing');
  box().insertAdjacentHTML('afterbegin','<details id="featureBox"><summary>기능 관리 · 사용 중 '+d.modules.length+'개</summary><p>기능을 꺼도 자료는 남아요. 도면과 보안정보는 별도 FACI에서 관리해요.</p>'+toggles(d.modules)+
   (d.featureRequests||[]).map(x=>'<p>'+esc(x.actor+' · '+x.feature+' 요청')+'</p>').join('')+btn('modulesSave','선택 저장',true)+'</details>'+
   '<details id="newRoom38"><summary>도면 없이 공간 등록</summary>'+field('roomName','건물 · 층 · 호실 또는 공용공간')+btn('roomCreate','공간 추가')+'</details>'+
   '<details id="publicSetup"><summary>시설서비스 · 공개 범위와 긴급전화</summary><p>기본은 승인된 교직원 전용이에요. 외부 공개는 별도 안내 웹앱을 설치하고 연결한 경우에만 작동해요.</p>'+
   line('staffManagers','신고를 시설팀과 개별 허용 계정으로 제한',d.staffOnlyManagers)+line('scheduleOpen','시설명과 예약 차단 시간 외부 공개',d.scheduleOpen)+
   '<div class="regGrid">'+[['day','업무시간'],['night','방재실·당직실'],['holiday','휴일'],['other','대체']].map(([k,t])=>field('tel'+k,t+' 전화',p[k])).join('')+
   field('telzone','시간대',p.zone||'Asia/Seoul')+field('teldays','근무 요일 · 일 0 ~ 토 6',p.days||'12345')+field('telfrom','업무 시작',p.from||'09:00','time')+field('telto','업무 종료',p.to||'18:00','time')+
   field('teldates','휴무일 · YYYY-MM-DD, 쉼표 구분',p.dates)+field('telworkdays','특별 근무일',p.workdays)+'</div>'+btn('savePublic','연락처와 공개 설정 저장',true)+
   (r.length?'<h3>공개 QR</h3><p>공개 이름과 처리 중 여부만 제공해요. 민감한 시설은 등록하지 마세요. 이름을 비우고 저장하면 해제됩니다.</p>'+pick('publicItem','대상',r.map(x=>[x.id,x.label]))+field('publicLabel','공개 이름 및 위치')+btn('publishItem','공개 항목 저장')+'<div id="publicCode"></div>':'')+'</details>');
  bind('roomCreate',()=>send({op:'roomCreate',label:val('roomName'),id:uuid()}));
  bind('modulesSave',()=>send({op:'modules',modules:selected()}));
  bind('savePublic',()=>{if(confirm('공개 안내용 연락처와 예약 공개 범위를 저장할까요?'))return send({op:'publicSetup',scheduleOpen:checked('scheduleOpen'),managers:checked('staffManagers'),phones:Object.fromEntries('day night holiday other zone days from to dates workdays'.split(' ').map(k=>[k,val('tel'+k)]))})});
  if(r.length){
   const draw=()=>{
    const target=d.publicTargets?.find(x=>x.id===val('publicItem'));
    $('publicLabel').value=target?.label||'';$('publicCode').replaceChildren();
    if(!target)return;
    $('publicCode').innerHTML=field('pubURL','안내 웹앱 주소 · 별도 배포 /exec')+btn('makePublic','QR 미리보기')+'<div id="qr38"></div>';
    bind('makePublic',()=>{
     const u=val('pubURL');if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u))throw Error('공개 안내용 웹앱 주소를 확인하세요.');
     const url=u+'?qr='+target.token;
     $('qr38').replaceChildren(new ZXing.BrowserQRCodeSvgWriter().write(url,200,200),document.createTextNode(url));
    });
   };$('publicItem').onchange=draw;draw();
   bind('publishItem',()=>send({op:'publishTarget',id:val('publicItem'),label:val('publicLabel'),token:uuid()}));
  }
 }
 function join({data:d,bind,send,go}){
  box().innerHTML='<h2>'+esc(d.name)+'에 참여하기</h2><p>'+esc(d.me.id)+'</p>'+
   (d.me.application?'<p>참여 신청을 보냈어요. 관리자가 승인하면 다시 연결해 주세요.</p>':field('joinName','이름',d.me.name)+field('joinDept','학과·부서')+pick('duty','추가 업무 희망 · 별도 승인',['없음','재물조사','시설관리','기타'])+btn('applyJoin','참여 신청',true))+
   (d.modules.includes('재물조사')?btn('joinSurvey','재물조사 신청·참여'):'');
  bind('applyJoin',()=>send({op:'join',name:val('joinName'),dept:val('joinDept'),duty:val('duty')}));
  bind('joinSurvey',()=>go('재물조사'));
 }
 function services(ctx){
  const {data:d,bind,go}=ctx;
  box().innerHTML='<h1>시설서비스</h1><p>'+esc(d.name)+'</p><div class="cmQuick">'+[
   ['reportService','시설 고장 신고',1,d.canReport,'신고하기'],['serviceCalendar','시설예약 조회',5,d.modules.includes('예약'),'시설 예약'],['serviceInv','재물조사',4,d.rounds.some(r=>r.members.length),'재물조사']
  ].map(([id,label,i,on])=>on?'<button id="'+id+'"><span>'+label+'</span>'+C.picture(i)+'</button>':'').join('')+'</div>'+phones(d.phones)+
   '<h2>내 신고 내역</h2>'+(d.jobs.map(x=>'<article><b>'+esc(x.place+' · '+x.category)+'</b><p>'+esc(x.at.slice(0,10)+' · '+x.status+' '+(x.reply||''))+'</p></article>').reverse().join('')||'<p>등록한 신고가 없습니다.</p>');
  const more=['신고','예약','재물조사'].filter(k=>!d.modules.includes(k));
  if(more.length){box().insertAdjacentHTML('beforeend','<details><summary>다른 서비스 요청</summary>'+pick('moreFeature','기능',more)+btn('askFeature','활성화 요청')+'</details>');bind('askFeature',()=>ctx.send({op:'featureRequest',feature:val('moreFeature')}))}
  bind('reportService',()=>go('신고하기'));bind('serviceCalendar',()=>go('시설 예약'));bind('serviceInv',()=>go('재물조사'));
 }
 function report({data:d,bind,send,go},target){
  const records=d.records.filter(r=>r.kind!=='drawing'&&(r.kind!=='asset'||!r.status||E.states.includes(r.status)));
  box().innerHTML='<h2>시설 고장 신고</h2><p>긴급 상황에는 접수를 기다리지 말고 즉시 전화하세요.</p>'+phones(d.phones)+
   pick('reportTarget','시설 또는 공간',[['','위치 직접 입력'],...records.map(x=>[x.id,[d.records.find(y=>y.id===x.location)?.label,x.label].filter(Boolean).join(' · ')])],target)+
   field('reportPlace','건물 · 층 · 상세 위치')+pick('reportClass','분야',['잘 모르겠어요','전기','통신','건축','기계','소방','기타'])+text('reportText','어떤 문제가 있나요?')+
   field('reportContact','연락처 · 선택',d.me.id.includes('@')?d.me.id:'')+picture('reportPic','현장 사진')+
   '<p>사진과 내용은 담당 팀에 전달돼요. 비밀번호나 타인의 개인정보는 넣지 마세요.</p>'+btn('reportSend','신고 접수',true);
  const id=uuid();bind('reportSend',async()=>{
   const m={op:'incident',id,target:val('reportTarget'),category:val('reportClass'),place:val('reportPlace'),contact:val('reportContact'),note:[val('reportTarget')&&val('reportPlace'),val('reportText')].filter(Boolean).join(' · ')};
   if(!val('reportText'))throw Error('문제 내용을 입력하세요.');
   m.image=await photo('reportPic');await send(m);go(E.employee(d.me)?'시설서비스':'유지보수');
  });
 }
 const img=s=>s&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s)?'<img style="max-width:100%" alt="현장 사진" src="'+s+'">':'';
 function jobs({data:d,bind,send,go}){
  const rows=d.jobs.slice().reverse().sort((a,b)=>Number(a.status==='완료')-Number(b.status==='완료')||Number(b.canAct)-Number(a.canAct));
  box().innerHTML='<h2>유지보수</h2>'+(d.canReport?btn('newFault','고장 신고하기',true):'')+pick('jobFilter','표시할 업무',['진행 업무','내 담당','보류','완료','전체'])+'<div id="jobList"></div>';
  bind('newFault',()=>go('신고하기'));
  const draw=()=>{
   const mode=val('jobFilter'),list=rows.filter(x=>mode==='전체'||mode==='내 담당'&&x.canAct&&x.status!=='완료'||mode==='진행 업무'&&x.status!=='완료'||x.status===mode);
   $('jobList').innerHTML=list.map((x,i)=>'<article><strong>'+esc(x.place+' · '+x.category)+'</strong><p>'+esc([x.field||'공통 접수',x.status,x.due,x.note,x.contact,x.reply].filter(Boolean).join(' · '))+'</p>'+img(x.image)+
    (x.steps||[]).map(z=>'<p>'+esc([z.date,z.by,z.status,z.finalStatus,z.note,z.vendor,z.cost?z.cost+'원':''].filter(Boolean).join(' · '))+'</p>'+img(z.image)).join('')+
    (x.canAct&&x.status!=='완료'?'<details><summary>조치 기록</summary>'+pick('state'+i,'상태',E.workStates,'진행 중')+(x.inspection?pick('final'+i,'완료 후 설비 상태',[['','완료 시 선택'],'사용','보관']):'')+field('done'+i,'처리일',C.today(),'date')+text('note'+i,'처리 내용 · 보류 사유')+field('due'+i,'재확인 날짜 · 보류 시 필수',x.due,'date')+field('vendor'+i,'업체')+field('cost'+i,'비용','','number')+picture('photo'+i,'작업 사진')+field('reply'+i,'신고자에게 보일 안내')+btn('act'+i,'조치 저장',true)+'</details>':'')+'</article>').join('')||'<p>이 조건에 맞는 업무가 없어요.</p>';
   list.forEach((x,i)=>bind('act'+i,async()=>send({op:'action',id:x.id,revision:d.records.find(r=>r.id===x.target)?.rev,finalStatus:$('final'+i)?.value,version:x.steps.length,status:val('state'+i),date:val('done'+i),note:val('note'+i),due:val('due'+i),vendor:val('vendor'+i),cost:val('cost'+i),reply:val('reply'+i),image:await photo('photo'+i)})));
  };$('jobFilter').onchange=draw;draw();
 }
 return {toggles,selected,settings,join,report,services,jobs,phones};
})();
