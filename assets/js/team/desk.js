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
const range=x=>x.start.replace('T',' ')+' – '+(x.start.slice(0,10)===x.end.slice(0,10)?x.end.slice(11):x.end.replace('T',' '));
const venue=(data,b)=>data.venues.find(v=>v.id===b.room)?.label||'시설';
function bookings({data,bind,send,go,locate}){
 const b=$('body'),edit=data.canSchedule;
 b.innerHTML='<div class="line"><h2>시설 예약</h2>'+(edit&&data.venues.length?btn('newBooking','예약 등록',true):'')+'</div>'+
 '<p>'+(edit?'준비·정리 시간까지 확인해요. 대리 변경도 즉시 반영됩니다.':'사용 일정을 확인하세요. 예약 변경은 담당자에게 문의하세요.')+' · 한국 시간</p>'+
 (!data.venues.length?'<p>예약 시설이 없습니다.</p>':'<div class="regGrid">'+pick('whichRoom','시설',[['','전체 시설'],...data.venues.map(v=>[v.id,v.label])])+field('whichDay','일자 · 비우면 전체',C.today(),'date')+'</div>')+
 (data.venues.length?'<div class="regGrid">'+pick('period','조회 기간',['하루','7일','월간'])+field('minSize','필요 인원','','number')+field('timeA','시작 시각','','time')+field('timeB','종료 시각','','time')+'</div><div id="freeRooms" aria-live="polite"></div>':'')+(locate?btn('findVenue','선택한 공간을 도면에서 보기'):'')+'<div id="bookingList"></div>'+(data.me.rank===3?btn('setupRooms','기관 설정에서 시설·담당 지정'):'');
 bind('setupRooms',()=>go('기관 설정'));bind('findVenue',()=>locate(val('whichRoom')));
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
  const a=val('timeA'),z=val('timeB'),min=Number(val('minSize')),period=val('period');
  const from=period==='월간'&&day?day.slice(0,7)+'-01':day;
  const to=!from?'':new Date(Date.parse(from)+(period==='월간'?new Date(Date.UTC(+from.slice(0,4),+from.slice(5,7),0)).getUTCDate():period==='7일'?7:1)*86400000).toISOString().slice(0,10);
  const valid=day&&a&&z&&a<z;
  const rooms=data.venues.filter(x=>(!room||x.id===room)&&(!min||data.capacity.find(c=>c.id===x.id)?.capacity>=min));
  const busy=data.busy||[];
  const lines=rooms.map(v=>{
   const blocks=busy.filter(x=>x.room===v.id&&x.start<day+'T24:00'&&x.end>day+'T00:00');
   const available=!blocks.some(x=>x.start<day+'T'+z&&x.end>day+'T'+a);
   if(valid&&!available)return '';
   const cap=data.capacity.find(c=>c.id===v.id)?.capacity;
   return '<p><b>'+esc(v.label)+(cap?' · '+cap+'명':'')+'</b> '+(valid?'예약 없음':blocks.map(x=>esc(range(x))).join(', ')||'예약 없음')+'</p>';
  }).join('');
  if($('findVenue'))$('findVenue').hidden=!room||!data.records.some(x=>x.id===room&&x.linked);
  $('freeRooms').innerHTML=!day?'':(a||z)&&!valid?'시작과 종료 시각을 확인하세요.':'<h3>'+esc(day)+(valid?' · 사용 가능 후보':' · 준비·정리 포함')+'</h3>'+(lines||'<p>조건에 맞는 시설이 없습니다.</p>')+'<small>등록된 일정 기준입니다. 사용 승인은 예약 담당자에게 문의하세요.</small>';
  const xs=data.bookings.filter(x=>rooms.some(r=>r.id===x.room)&&(!day||x.start<to+'T00:00'&&x.end>from+'T00:00')).sort((a,b)=>a.start.localeCompare(b.start));
  $('bookingList').innerHTML=xs.map((x,i)=>'<article class="bookingRow"><div class="line"><b>'+esc(venue(data,x))+'</b><span class="badge">'+esc(range(x))+'</span></div>'+
   (x.purpose?'<p>'+esc([x.purpose,x.contact,x.memo].filter(Boolean).join(' · '))+'</p><small>'+esc('준비 '+x.before+'분 · 정리 '+x.after+'분 · '+x.done.length+'/'+x.items.length+' 완료 · '+x.by)+'</small>':'')+
   (x.cancelled?'<strong> · 취소됨</strong>':edit?btn('changeBooking'+i,'준비·변경'):'')+'</article>').join('')||'<p>표시할 일정이 없습니다.</p>';
  xs.forEach((x,i)=>bind('changeBooking'+i,()=>form(x)));
 }
 bind('newBooking',()=>form());
 if($('whichDay')){for(const k of ['whichDay','whichRoom','period','timeA','timeB','minSize'])$(k).onchange=draw;draw()}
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
  el.onclick=()=>go(['시설 신고','조치 변경'].includes(x.topic)?E.employee(data.me)?'시설서비스':'유지보수':x.topic==='시설 예약'?'시설 예약':x.topic==='재물조사'||data.me.rank<0?'재물조사':x.topic==='권한 변경'?'업무 홈':'요청함',x.target);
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
 for(const [k,name] of [['예약','시설 예약'],['도면','도면 조회'],['재물조사','재물조사']])if(!data.modules.includes(k))parts.delete(name);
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
 // Keep a readable note for existing clients and store the selected value separately.
 const other='기타 · 직접 입력';
 const results=['부품 교체','수리 완료','설정 변경','재가동 후 정상 작동','현장 점검 결과 이상 없음','외부 업체 조치'];
 const faults=[
  [/냉난방|에어컨|냉방기|난방기|hvac/i,['냉방 불량','난방 불량','누수','소음','전원 불량','악취']],
  [/소방|소화기|소화전|감지기|비상구|비상벨|경보기|스프링클러|fire/i,['표시등 이상','파손','경보 이상','누락']],
  [/조명|전등|센서등|형광등|가로등|보행등|등기구|light/i,['점등 불량','깜빡임','밝기 저하','파손']],
  [/콘센트|전원단자|outlet/i,['전원 불량','흔들림','파손','발열·타는 냄새']],
  [/승강기|엘리베이터|elevator/i,['호출 불량','버튼 불량','문 작동 이상','소음·진동']],
  [/출입통제|차단기|카드리더/,['인식 불량','작동 지연','개폐 불량','파손']],
  [/출입문|자동문|방화문|차음문|창호|창문|도어|door/i,['열림 불량','닫힘 불량','잠금 불량','소음']],
  [/프로젝터|전자칠판|안내판|카메라|녹화기|projector/i,['화면 미출력','화면 이상','전원 불량','연결 불량']],
  [/공유기|무선|네트워크|통신|와이파이|라우터|wifi/i,['연결 불가','속도 저하','연결 끊김']],
  [/화장실|변기|세면|배수|급수|수도|밸브|펌프/,['막힘','누수','물 공급 불량','악취']],
  [/환기|환풍|기계/,['작동 불량','소음·진동','악취','전원 불량']],
  [/전기|분전반/,['전원 불량','정전','발열·타는 냄새','파손']],
  [/건축|칸막이|난간|가구|패드/,['파손','흔들림','균열','누수']]
 ];
 const preset=id=>val(id)===other?'':val(id);
 function describe(choice,id){
  const direct=val(choice)===other;
  const input=$(id);
  input.required=direct;
  input.parentElement.firstChild.data=direct?'직접 입력 · 필수':'추가 설명 · 선택';
  input.placeholder=direct?(id==='reportText'?'고장 증상을 입력해 주세요.':'조치 내용을 입력해 주세요.'):'필요한 경우에만 적어 주세요.';
 }
 function reportOptions(records,resetField=true){
  const r=records.find(x=>x.id===val('reportTarget'));
  if(resetField)$('reportClass').value=Array.from($('reportClass').options).some(x=>x.value===r?.field)?r.field:'잘 모르겠어요';
  $('reportPlace').placeholder=r?'추가 위치 정보 · 선택':'건물, 층, 공간 이름';
  const match=[r?.category,r?.label?.split('·').at(-1),val('reportClass')].filter(Boolean)
   .map(s=>faults.find(([re])=>re.test(s.replace(/\s/g,'')))).find(Boolean);
  const choices=match?.[1]||['작동 불량','파손','누수','소음·진동','악취','전원 불량'];
  $('symptom').replaceChildren(new Option('고장 증상 선택',''),...choices.concat(other).map(s=>new Option(s,s)));
  describe('symptom','reportText');
 }
 function actionOptions(i){
  const status=val('state'+i),done=status==='완료',input=$('note'+i);
  $('resolution'+i).parentElement.hidden=!done;
  if(done)describe('resolution'+i,'note'+i);
  else{
   input.required=true;
   input.parentElement.firstChild.data=status==='보류'?'보류 사유':'처리 내용';
   input.placeholder=status==='보류'?'보류 사유를 적어 주세요.':'어떤 조치를 했는지 남겨 주세요.';
  }
  if($('final'+i))$('final'+i).parentElement.hidden=!done;
  $('due'+i).parentElement.hidden=done;
 }
 const combined=(...parts)=>parts.filter(Boolean).join(' · ').replace(/[\r\n\t]+/g,' ');
 function report({data:d,bind,send,go},target){
  const records=d.records.filter(r=>r.kind!=='drawing'&&(r.kind!=='asset'||!r.status||E.states.includes(r.status)));
  box().innerHTML='<h2>시설 고장 신고</h2><p>긴급 상황에는 접수를 기다리지 말고 즉시 전화하세요.</p>'+phones(d.phones)+
   pick('reportTarget','시설 또는 공간',[['','위치 직접 입력'],...records.map(x=>[x.id,[d.records.find(y=>y.id===x.location)?.label,x.label].filter(Boolean).join(' · ')])],target)+
   field('reportPlace','건물 · 층 · 상세 위치')+pick('reportClass','분야',['잘 모르겠어요','전기','통신','건축','기계','소방','기타'])+pick('symptom','고장 증상',[])+text('reportText','추가 설명 · 선택')+
   field('reportContact','연락처 · 선택',d.me.id.includes('@')?d.me.id:'')+picture('reportPic','현장 사진')+
   '<p>사진과 내용은 담당 팀에 전달돼요. 비밀번호나 타인의 개인정보는 넣지 마세요.</p>'+btn('reportSend','신고 접수',true);
  $('reportTarget').onchange=()=>reportOptions(records);
  $('reportClass').onchange=()=>reportOptions(records,false);
  $('symptom').onchange=()=>describe('symptom','reportText');
  reportOptions(records);
  const id=uuid();bind('reportSend',async()=>{
   const symptom=preset('symptom');
   if(!symptom&&!val('reportText'))throw Error('증상을 선택하거나 직접 입력해 주세요.');
   const m={op:'incident',id,target:val('reportTarget'),category:val('reportClass'),place:val('reportPlace'),contact:val('reportContact'),symptom,note:combined(val('reportTarget')&&val('reportPlace'),symptom,val('reportText'))};
   if(m.note.length>700)throw Error('위치와 증상을 합쳐 700자 이내로 줄여 주세요.');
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
    (x.canAct&&x.status!=='완료'?'<details><summary>조치 기록</summary>'+pick('state'+i,'상태',E.workStates,'진행 중')+(x.inspection?pick('final'+i,'완료 후 설비 상태',[['','완료 시 선택'],'사용','보관']):'')+field('done'+i,'처리일',C.today(),'date')+pick('resolution'+i,'조치 결과',[['','조치 결과 선택'],...results,other])+text('note'+i,'처리 내용')+field('due'+i,'재확인 날짜 · 보류 시 필수',x.due,'date')+field('vendor'+i,'업체')+field('cost'+i,'비용','','number')+picture('photo'+i,'작업 사진')+field('reply'+i,'신고자에게 보일 안내')+btn('act'+i,'조치 저장',true)+'</details>':'')+'</article>').join('')||'<p>이 조건에 맞는 업무가 없어요.</p>';
   list.forEach((x,i)=>{
    if(!$('state'+i))return;
    $('resolution'+i).onchange=$('state'+i).onchange=()=>actionOptions(i);
    actionOptions(i);
    bind('act'+i,async()=>{
     const done=val('state'+i)==='완료',resolution=done?preset('resolution'+i):'';
     const note=combined(resolution,val('note'+i));
     if(!note)throw Error(done?'조치 결과를 선택하거나 직접 입력해 주세요.':'처리 내용을 입력해 주세요.');
     if(note.length>600)throw Error('조치 결과와 설명을 합쳐 600자 이내로 줄여 주세요.');
     return send({op:'action',id:x.id,revision:d.records.find(r=>r.id===x.target)?.rev,finalStatus:$('final'+i)?.value,version:x.steps.length,status:val('state'+i),date:val('done'+i),resolution,note,due:done?'':val('due'+i),vendor:val('vendor'+i),cost:val('cost'+i),reply:val('reply'+i),image:await photo('photo'+i)});
    });
   });
  };$('jobFilter').onchange=draw;draw();
 }
 return {toggles,selected,settings,join,report,services,jobs,phones,preset,actionOptions};
})();
