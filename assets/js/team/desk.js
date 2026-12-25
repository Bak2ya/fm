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
 (rooms.length?'<details><summary>예약 시설과 준비 항목</summary>'+pick('venueId','공간',opts(rooms))+'<div id="venueForm"></div></details>':'<p>예약할 공간은 아래에서 FACI 공동 업무 목록을 추가한 뒤 지정하세요.</p>'));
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
 }
 if(rooms.length){
  function venue(){
   const v=data.venues.find(x=>x.id===val('venueId'));
   $('venueForm').innerHTML=field('prepList','기본 준비 항목 · 쉼표로 구분',v?.items.join(', '))+btn('saveVenue',v?'기본값 변경':'예약 시설로 등록',true);
   bind('saveVenue',()=>send({op:'roomSetup',id:val('venueId'),items:val('prepList').split(',').map(s=>s.trim()).filter(Boolean)}));
  }
  $('venueId').onchange=venue;venue();
 }
}
const range=x=>x.start.replace('T',' ')+' – '+(x.start.slice(0,10)===x.end.slice(0,10)?x.end.slice(11):x.end.replace('T',' '));
const venue=(data,b)=>data.venues.find(v=>v.id===b.room)?.label||'시설';
function bookings({data,bind,send,go}){
 const b=$('body'),edit=data.canSchedule;
 b.innerHTML='<div class="line"><h2>시설 예약</h2>'+(edit&&data.venues.length?btn('newBooking','예약 등록',true):'')+'</div>'+
 '<p>'+(edit?'준비·정리 시간까지 확인해요. 대리 변경도 즉시 반영됩니다.':'사용 일정을 확인하세요. 예약 변경은 담당자에게 문의하세요.')+' · 한국 시간</p>'+
 (!data.venues.length?'<p>예약 시설이 없습니다.</p>':'<div class="regGrid">'+pick('whichRoom','시설',[['','전체 시설'],...data.venues.map(v=>[v.id,v.label])])+field('whichDay','일자 · 비우면 전체',C.today(),'date')+'</div>')+
 '<div id="bookingList"></div>'+(data.me.rank===3?btn('setupRooms','기관 설정에서 시설·담당 지정'):'');
 bind('setupRooms',()=>go('기관 설정'));
 function form(x){
  const day=val('whichDay')||C.today();
  b.innerHTML='<h2>'+(x?'예약 변경':'예약 등록')+'</h2>'+pick('bookRoom','사용 시설',data.venues.map(v=>[v.id,v.label]),x?.room||val('whichRoom'))+
   '<div class="regGrid">'+field('beg','시작',x?.start||day+'T09:00','datetime-local')+field('end','종료',x?.end||day+'T10:00','datetime-local')+
   field('before','준비 시간(분)',x?.before??0,'number')+field('after','정리 시간(분)',x?.after??0,'number')+'</div>'+
   '<p>교직원에게 시설과 사용 시간만 공개합니다. 아래 내용은 시설팀과 승인된 구성원에게만 보여요.</p>'+
   field('purpose','사용 목적',x?.purpose)+field('contact','신청자·연락처',x?.contact)+field('memo','내부 메모',x?.memo)+
   '<div id="checklist"></div><div class="actions">'+btn('backBooking','목록')+btn('saveBooking',x?'변경 저장':'예약 저장',true)+(x?btn('cancelBooking','예약 취소'):'')+'</div>';
  const prep=()=>{
   const same=x?.room===val('bookRoom'),items=same?x.items:data.venues.find(v=>v.id===val('bookRoom')).items;
   $('checklist').innerHTML=(items.length?'<h3>준비 완료 항목</h3>':'')+checks('prep',items,same?x.done:[]);
  };
  $('bookRoom').onchange=prep;prep();
  bind('backBooking',()=>bookings({data,bind,send,go}));
  const base={op:'booking',id:x?.id||crypto.randomUUID(),rev:x?.rev||0};
  bind('saveBooking',()=>send({...base,action:'save',room:val('bookRoom'),start:val('beg'),end:val('end'),before:+val('before'),after:+val('after'),purpose:val('purpose'),contact:val('contact'),memo:val('memo'),done:values('prep')}));
  bind('cancelBooking',()=>confirm('이 예약을 취소할까요? 변경 이력은 남습니다.')&&send({...base,action:'cancel'}));
 }
 function draw(){
  const day=val('whichDay'),room=val('whichRoom');
  const xs=data.bookings.filter(x=>(!room||x.room===room)&&(!day||x.start<day+'T24:00'&&x.end>day+'T00:00')).sort((a,b)=>a.start.localeCompare(b.start));
  $('bookingList').innerHTML=xs.map((x,i)=>'<article class="bookingRow"><div class="line"><b>'+esc(venue(data,x))+'</b><span class="badge">'+esc(range(x))+'</span></div>'+
   (x.purpose?'<p>'+esc([x.purpose,x.contact,x.memo].filter(Boolean).join(' · '))+'</p><small>'+esc('준비 '+x.before+'분 · 정리 '+x.after+'분 · '+x.done.length+'/'+x.items.length+' 완료 · '+x.by)+'</small>':'')+
   (x.cancelled?'<strong> · 취소됨</strong>':edit?btn('changeBooking'+i,'준비·변경'):'')+'</article>').join('')||'<p>표시할 일정이 없습니다.</p>';
  xs.forEach((x,i)=>bind('changeBooking'+i,()=>form(x)));
 }
 bind('newBooking',()=>form());
 if($('whichDay')){$('whichDay').onchange=$('whichRoom').onchange=draw;draw()}
}
function alerts({data,send,bind,go,mail}){
 const xs=data.alerts.slice().reverse();
 $('body').innerHTML='<div class="line"><h2>알림</h2>'+btn('readAll','모두 읽음')+'</div>'+
 '<details><summary>이메일 수신 설정</summary>'+(mail?'<p>선택한 항목만 내 계정으로 발송해요. 설정 전에는 보내지 않습니다.</p>'+checks('channels',E.topics,data.me.mail)+btn('mailSave','수신 설정 저장',true):'<p>앱 안에서만 안내합니다. 이메일은 발송을 설정한 기관 Apps Script에서 사용할 수 있어요.</p>')+'</details>'+
 (xs.map((x,i)=>C.row('Inbox',x.topic+' · '+x.message,new Date(x.at).toLocaleString('ko-KR'),x.read?'읽음':'새 알림','notice'+i)).join('')||'<p>새로운 알림이 없어요.</p>');
 bind('readAll',()=>send({op:'readAlerts',through:data.seq}));
 bind('mailSave',()=>send({op:'preferences',mail:values('channels')}));
 xs.forEach((x,i)=>{
  const el=document.querySelector('[data-go="notice'+i+'"]');
  el.onclick=()=>go(x.topic==='시설 예약'?'시설 예약':x.topic==='재물조사'||data.me.rank<0?'재물조사':x.topic==='권한 변경'?'업무 홈':'요청함',x.target);
 });
}
function home({data,send,bind,go}){
 const b=$('body'),cards=b.querySelectorAll('.cmGrid>article');
 if(!cards.length)return;
 const parts=new Map(E.sections.map((name,i)=>[name,[cards[0],cards[1],null,cards[2],cards[3]][i]]));
 const list=data.bookings.filter(x=>!x.cancelled&&x.end>=C.today()).sort((x,y)=>x.start.localeCompare(y.start));
 const book=document.createElement('article');
 book.innerHTML='<div class="line"><h2>시설 예약</h2>'+btn('showBookings','일정 보기')+'</div>'+
 (list.slice(0,3).map(x=>'<p><b>'+esc(venue(data,x))+'</b><br>'+esc(range(x))+(x.items?.length?' · 준비 '+x.done.length+'/'+x.items.length:'')+'</p>').join('')||'<p>다가오는 예약이 없어요.</p>');
 parts.set('시설 예약',book);
 const first=data.canSchedule||data.me.fields?.includes('시설 예약')?'시설 예약':data.me.fields?.includes('재산관리')?'재물조사':'먼저 확인할 일';
 const order=[first,...E.sections.filter(x=>x!==first)].filter(x=>parts.get(x));
 const active=(data.me.home||order).filter(x=>order.includes(x));
 const container=b.querySelector('.cmGrid'),last=b.querySelectorAll('.cmGrid')[1];
 if(!last)return;
 const visible=active.map(x=>parts.get(x));
 container.replaceChildren(...visible.slice(0,2));last.replaceChildren(...visible.slice(2));
 for(const box of [container,last])box.classList.toggle('singleCard',box.children.length===1);
 bind('showBookings',()=>go('시설 예약'));
 b.querySelector('.cmSetup').insertAdjacentHTML('beforebegin',btn('homeOrder','홈 구성'));
 bind('homeOrder',()=>{
  const rows=[...active,...order.filter(x=>!active.includes(x))];
  const d=document.createElement('dialog');d.className='deskDialog';d.setAttribute('aria-label','업무 홈 구성');
  d.innerHTML='<h2>업무 홈 구성</h2><p>표시할 항목을 선택하고 순서를 바꾸세요.</p><div id="orderList"></div><div class="actions">'+btn('resetHome','분야별 기본값')+btn('closeHomeOrder','취소')+btn('saveHomeOrder','저장',true)+'</div>';
  document.body.append(d);d.onclose=()=>d.remove();d.showModal();
  const move=(i,n)=>{const a=$('orderList').children;if(n===1)a[i+1].after(a[i]);else a[i-1].before(a[i]);update()};
  const update=()=>Array.from($('orderList').children).forEach((x,i)=>{
   const [up,down]=x.querySelectorAll('button');up.disabled=i===0;down.disabled=i===rows.length-1;
   up.onclick=()=>move(i,-1);down.onclick=()=>move(i,1);
  });
  function fill(xs,enabled){
   $('orderList').innerHTML=xs.map(x=>'<div class="line"><label><input type="checkbox" value="'+x+'" '+(enabled.includes(x)?'checked':'')+'>'+x+'</label><span><button aria-label="'+x+' 위로">↑</button> <button aria-label="'+x+' 아래로">↓</button></span></div>').join('');
   update();
  }
  fill(rows,active);$('resetHome').onclick=()=>fill(order,order);
  $('closeHomeOrder').onclick=()=>d.close();
  bind('saveHomeOrder',()=>{const home=values('orderList');if(!home.length){$('orderList').setAttribute('aria-invalid','true');$('orderList').previousElementSibling.textContent='한 항목 이상 선택하세요.';return}d.close();return send({op:'preferences',home})});
 });
}
window.FMDesk={home,bookings,settings,alerts};
})();
