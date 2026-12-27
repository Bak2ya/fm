/* Shared ledger registration and field view. No spreadsheet or camera uploads. */
(function(){
'use strict';
const R=registerEngine_(), $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(id,s,main=false)=>'<button type="button" class="btn '+(main?'primary':'')+'" id="'+id+'">'+esc(s)+'</button>';
const field=(id,s,v='',type='text')=>'<label>'+esc(s)+'<input id="'+id+'" type="'+type+'" value="'+esc(v)+'" autocomplete="off"></label>';
const pick=(id,s,values,v)=>'<label>'+esc(s)+'<select id="'+id+'">'+values.map(pair=>{
 const [k,t]=Array.isArray(pair)?pair:[pair,pair];return '<option value="'+esc(k)+'" '+(String(k)===String(v)?'selected':'')+'>'+esc(t)+'</option>';
}).join('')+'</select></label>';
const val=id=>$(id)?.value.trim()||'',today=()=>new Date(Date.now()+32400000).toISOString().slice(0,10);
const ok=(v,m)=>{if(!v)throw Error(m)},uniq=xs=>[...new Set(xs)],uuid=()=>crypto.randomUUID();
function error(e){if($('regError'))$('regError').textContent=e.message;else alert(e.message)}
function on(id,fn,event='onclick'){
 const el=$(id);if(!el)return;
 el[event]=async e=>{try{if($('regError'))$('regError').textContent='';if(event==='onclick')el.disabled=true;await fn(e)}catch(e){error(e)}finally{el.disabled=false}};
}
function csv(name,lines){
 const safe=v=>'"'+String(v??'').replace(/^([\s]*[=+\-@])/,"'$1").replace(/"/g,'""')+'"';
 const a=document.createElement('a');a.download=name+'.csv';a.href=URL.createObjectURL(new Blob(['\ufeff'+lines.map(r=>r.map(safe).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
const norm=s=>String(s??'').normalize('NFKC').replace(/[\s()]/g,'').toLowerCase();
const names={code:'관리번호',name:'품명',dept:'학과·부서',building:'건물',room:'설치장소',qty:'수량',amount:'금액'};
const aliases={code:['재산번호','자산번호','바코드'],name:['물품명','품명한글','자산명'],dept:['학과부서','학과','부서','소속','관리부서'],building:['건물명'],room:['설치장소호실','위치','호실','장소']};
function guess(grid){
 const i=grid.findIndex(row=>row.some(v=>['관리번호',...aliases.code].includes(norm(v))));
 return {i:Math.max(0,i),span:i>=0&&grid[i+1]?.some(v=>norm(v)==='수량')?2:1};
}
function mapped(grid,profile){
 const {i,span,map}=profile,items=[],ignored=[],totals=[],amounts=[];
 const read=(k,j)=>{const [offset,col]=String(map[k]).split(':').map(Number);return grid[j+offset]?.[col]?.trim()||''};
 const first=Object.keys(map).find(k=>map[k]);
 ok(first&&grid[i]&&[1,2].includes(span),'머리글을 확인하세요.');
 for(let j=i+span;j<grid.length;){
  const row=grid[j],s=norm(row.filter(Boolean)[0]);
  if(norm(read(first,j))===norm(read(first,i))&&read(first,i)&&Object.keys(map).every(k=>!map[k]||norm(read(k,j))===norm(read(k,i)))){j+=span;continue}
  if(/^(총계|합계|소계|설치장소별전체|재산관리대장|▶)/.test(s)||row.some(v=>/^\d+\s+of\s+\d+$/i.test(v))){
   if(s==='총계'&&map.qty)totals.push(row[map.qty.split(':')[1]]);
   if(s==='총계'&&map.amount)amounts.push(row[map.amount.split(':')[1]]);
   ignored.push(j+1);j++;continue;
  }
  const item=Object.fromEntries(Object.keys(map).filter(k=>map[k]).map(k=>[k,read(k,j)]));
  if(!Object.values(item).some(Boolean)){ignored.push(j+1);j++;continue}
  if(!map.qty)item.qty='1';
  items.push(item);j+=span;
 }
 return {items,ignored,totals,amounts};
}
function importer(host,accept,local){
 let grid,sheets,labels,profiles=[],candidate;
 try{profiles=JSON.parse(localStorage.getItem('fm.templates.1')||'[]')}catch{}
 host.innerHTML='<h3>Excel 양식 등록</h3><p>값만 있는 XLSX 또는 UTF-8 CSV를 선택하세요. 번호는 앞자리 0이 유지되도록 텍스트로 저장하세요. 양식은 이 브라우저에만 남습니다.</p>'+
 pick('regType','업무',local?['재산대장','호실대장','점검 기록']:['재산대장'])+field('regFile','대장 선택','','file')+'<div id="regMap"></div>';
 $('regFile').accept='.xlsx,.csv,.tsv';
 on('regFile',async()=>{
  $('regMap').replaceChildren();sheets=await FacilityTable.read($('regFile').files[0]);
  $('regMap').innerHTML=pick('regSheet','시트',sheets.map((s,i)=>[i,s.name]))+'<div id="regConfig"></div>';
  on('regSheet',setup,'onchange');on('regType',setup,'onchange');setup();
 },'onchange');
 function setup(){
  grid=sheets[+val('regSheet')].rows;
  labels=[names,{building:'건물명',...FacilityTable.labels},{eventId:'eventId',qr:'qr',date:'date',status:'status'}][$('regType').selectedIndex];
  const list=profiles.filter(x=>x.type===val('regType')),g=guess(grid);
  $('regConfig').innerHTML=pick('regProfile','저장 양식',[['','자동 제안'],...list.map((x,i)=>[i,x.title])])+
  '<div class="regGrid">'+field('regHead','첫 머리글 행 · 빈 행 제외',g.i+1,'number')+pick('regSpan','항목당 행 수',[1,2],g.span)+'</div><div id="regCols"></div>';
  on('regHead',()=>cols(),'onchange');on('regSpan',()=>cols(),'onchange');
  on('regProfile',()=>{const p=list[val('regProfile')];$('regHead').value=(p?.i??g.i)+1;$('regSpan').value=p?.span??g.span;cols(p)},'onchange');cols();
 }
 function cols(profile){
  const i=+val('regHead')-1,span=+val('regSpan'),options=[];
  $('regCols').replaceChildren();ok(grid[i+span-1],'머리글 행을 확인하세요.');
  for(let a=0;a<span;a++)Array.from(grid[i+a],(s,c)=>options.push([a+':'+c,(a+1)+'행 '+(c+1)+'열 · '+(s||'—'),norm(s)]));
  const keys=Object.keys(labels);
  $('regCols').innerHTML='<div class="regGrid">'+keys.map(k=>{
   const match=options.find(x=>[norm(labels[k]),...(aliases[k]||[])].includes(x[2]));
   return pick('map_'+k,labels[k],[['',k==='qty'?'개별 1개':k==='amount'?'검산 안 함':'사용 안 함'],...options],profile?profile.map[k]:match?.[0]);
  }).join('')+'</div>'+field('regTitle','양식명 · 선택',profile?.title)+btn('regSave','양식 저장')+btn('regPreview','가져오기 미리보기',true)+'<div id="regPreviewBox"></div>';
  const config=()=>({type:val('regType'),title:val('regTitle'),i,span,map:Object.fromEntries(keys.map(k=>[k,val('map_'+k)]))});
  $('regCols').onchange=e=>{if(e.target.id.startsWith('map_'))$('regPreviewBox').replaceChildren()};
  on('regSave',()=>{const p=config();ok(p.title,'양식명을 입력하세요.');profiles=[...profiles.filter(x=>x.title!==p.title||x.type!==p.type),p];localStorage.setItem('fm.templates.1',JSON.stringify(profiles));$('regSave').textContent='저장됨'});
  on('regPreview',()=>{
   const p=config(),used=Object.values(p.map).filter(Boolean);
   ok(uniq(used).length===used.length,'같은 열을 중복 지정했습니다.');
   const {items,ignored,totals,amounts}=mapped(grid,p);
   if(labels!==names){
    const qr=p.type==='점검 기록';
    const parsed=FacilityTable.parse([Object.values(labels),...items.map(x=>keys.map(k=>x[k]||''))],qr);
    const W=FacilityWorkflows;return (qr?W.checks:W.ledger)(parsed,W.context());
   }
   candidate=R.rows(items);
   const amountsSeen=items.map(x=>Number((x.amount||'').replaceAll(',','')));
   const verify=p.map.amount&&amountsSeen.every(Number.isFinite)?'<p>읽은 금액 합계 '+amountsSeen.reduce((a,b)=>a+b,0).toLocaleString('ko-KR')+(amounts.length?' · 원표 '+esc(amounts.join(' / ')):'')+' · 검산 후 제외</p>':'';
   const sum=candidate.reduce((n,x)=>n+x.qty,0);
   $('regPreviewBox').innerHTML='<h3>'+candidate.length+'건 · 수량 '+sum+'</h3><p>제외한 제목·집계 등 '+ignored.length+'행 '+(totals.length?' · 원표 총계 '+esc(totals.join(', ')):'')+'</p>'+
    verify+(totals.some(x=>+x!==sum)?'<strong>총계가 다릅니다. 일부 페이지만 있는지 확인하세요.</strong>':'')+
    (candidate.length>200?'<p>앞 200건 미리보기</p>':'')+'<div class="regList">'+candidate.slice(0,200).map(x=>'<p>'+esc([x.code,x.name,x.dept,x.building,x.room,x.qty].join(' · '))+'</p>').join('')+'</div>'+
    '<label><input type="checkbox" id="regScope"> 이 목록만 이번 회차의 기준으로 사용합니다. 기존 대장은 유지합니다.</label>'+btn('regUse','조사 기간 설정',true);
   on('regUse',()=>{ok($('regScope').checked,'조사 범위를 먼저 확인하세요.');accept(candidate)});
  });
 }
}
let reader;
function stop(){reader?.reset();reader=null}
function open(host,ctx){
 const admin=ctx.me.rank===3,local=ctx.local,memory=ctx.trial||ctx.memory;
 let roundId=ctx.round,dept=ctx.department||'',r,pending=[],storageKey,locked=false;
 const obs=new MutationObserver(()=>{if(!host.isConnected||!panel.isConnected){if(!document.getElementById('regVideo'))stop();obs.disconnect()}});
 host.innerHTML='<div class="registry" id="regMain"></div><p role="alert" id="regError"></p>';obs.observe(document.body,{childList:true,subtree:true});
 const panel=$('regMain'),rounds=()=>ctx.read()||[];
 function draw(){
  stop();r=rounds().find(x=>x.id===roundId)||rounds()[0];roundId=r?.id;
  panel.innerHTML='<div class="regLine"><h2>재물조사</h2>'+(admin?btn('regNew','대장으로 새 조사'):'')+'</div>'+
   (r?pick('regRounds','조사 회차',rounds().map(x=>[x.id,x.title+(x.closed?' · 마감':'')]),r.id):'<p>개설된 조사가 없습니다.</p>')+
   '<div id="regBody"></div>';
  on('regNew',()=>{stop();importer($('regBody'),setup,local)});
  if(!r)return;
  if(admin&&!r.closed){
   $('regNew').insertAdjacentHTML('afterend',btn('regAppend','이 회차에 대장 추가'));
   on('regAppend',()=>importer($('regBody'),rows=>{if(confirm(r.title+'에 '+rows.length+'건을 추가하고 개인 제출 상태를 초기화할까요? 중복 번호가 있으면 전체 추가를 취소합니다.'))return act('append',{rows})},local));
  }
  on('regRounds',()=>{roundId=val('regRounds');dept='';draw()},'onchange');
  const depts=uniq(r.rows.map(x=>x.dept));
  const lookup=R.index(r),seen=new Map(),total=new Map();
  for(const x of r.rows){
   total.set(x.dept,(total.get(x.dept)||0)+1);
   if(lookup(x).last)seen.set(x.dept,(seen.get(x.dept)||0)+1);
  }
  if(!depts.includes(dept))dept=depts[0];
  $('regBody').innerHTML='<p>'+esc(r.start+' – '+r.end)+' · '+r.rows.length+'건'+(r.closed?' · 마감':'')+'</p>'+
  (!admin&&!r.closed?'<details '+(!dept?'open':'')+'><summary>담당자 신청 · '+esc(ctx.me.id)+'</summary>'+field('regApplicant','이름',ctx.me.name)+field('regDept','학과·부서명')+btn('regApply','재물조사 담당자 신청')+r.members.map(x=>'<p>'+esc(x.dept+' · '+x.state)+'</p>').join('')+'</details>':'')+
  (admin?'<details><summary>본부 취합 · 제출 '+r.submissions.filter(x=>!x.reopened).length+' / '+depts.length+'</summary>'+
   (!local&&!ctx.trial&&!ctx.direct?btn('regLink','공통 참여 링크'):'')+
   depts.map(d=>'<p>'+esc(d)+' · '+(seen.get(d)||0)+' / '+total.get(d)+(r.submissions.some(x=>x.dept===d&&!x.reopened)?' · 제출':'')+'</p>').join('')+
   r.members.map((x,i)=>'<p>'+esc([x.name,x.id,x.dept,x.state,x.lead?'취합 담당':'',x.finished?'개인 제출':'완료 확인 전',x.lastSync?'동기화 '+new Date(x.lastSync).toLocaleString('ko-KR'):''].filter(Boolean).join(' · '))+(!r.closed&&x.state!=='반려'?(x.state==='대기'?btn('yes'+i,'승인'):btn('lead'+i,'취합 담당 지정'))+btn('no'+i,'반려'):'')+'</p>').join('')+
   (r.assignments||[]).map(a=>'<p>'+esc(a.dept+' · '+a.name+' · '+(a.returned?'결과 회수':'미회수'))+'</p>').join('')+
   btn('regExcel','대조표 Excel')+btn('regCSV','대조표 CSV')+btn('regRaw','스캔 원장 CSV')+(!r.closed?btn('regClose','회차 마감'):btn('unlockRound','마감 해제'))+'</details>':'')+
   (dept?pick('regDepartment','조사 부서',depts,dept)+'<div id="regField"></div>':'');
  on('regLink',async()=>{
   const base=await ctx.link();ok(base,'배포 주소가 없습니다.');
   prompt('조사 공통 주소 · 승인 후 담당 부서만 표시합니다.',base+(base.includes('?')?'&':'?')+'task=inventory&round='+encodeURIComponent(r.id));
  });
  on('regApply',()=>act('apply',{dept:val('regDept'),name:val('regApplicant')}));
  r.members.forEach((x,index)=>['yes','no'].forEach(k=>on(k+index,()=>act('approve',{index,state:k==='yes'?'승인':'반려'}))));
  r.members.forEach((x,index)=>on('lead'+index,()=>act('lead',{index})));
  on('regDepartment',()=>{dept=val('regDepartment');draw()},'onchange');
  on('unlockRound',()=>{const reason=prompt('회차를 다시 여는 사유를 남겨 주세요. 부서별 제출 취소는 별도입니다.');if(reason)return act('resume',{reason})});
  on('regClose',()=>{if(confirm('모든 기기의 전송과 예외 검토를 마쳤나요? 다시 열 때 관리자 사유가 필요합니다.')){const reason=r.rows.some(x=>{const v=lookup(x);return v.result!=='일치'&&!v.review})?prompt('미확인·차이 항목을 남기고 마감하는 사유를 기록하세요. 분실로 판정하지 않습니다.'):'';
   if(reason!==null)return act('close',{reason})}});
  const comparison=()=>[['관리번호','품명','부서','건물','예정 장소','수량','확인 수량','판정','최근 건물','최근 장소','검토'],...r.rows.map(x=>{const s=lookup(x);return [x.code,x.name,x.dept,x.building,x.room,x.qty,s.count,s.result,s.last?.building,s.last?.room,s.review?.note]}),...extra()];
  function extra(){
   const ids=new Set(r.rows.map(x=>JSON.stringify([x.dept,x.code]))),outside=new Map();
   for(const s of r.scans){const k=JSON.stringify([s.dept,s.code]);if(!ids.has(k))outside.set(k,s)}
   return Array.from(outside.values(),x=>[x.code,'대장 외',x.dept,'','','',lookup(x).count,'대장 외 · 별도 검토',x.building,x.room,lookup(x).review?.note]);
  }
  on('regCSV',()=>csv('재물조사',comparison()));
  on('regExcel',async()=>{
   const panel=$('regExcel'),main=comparison(),byCode=new Map(r.rows.map(x=>[x.code,x.dept]));
   const book=await FacilityTable.workbook(main,[
    ['차이 및 미확인',[main[0],...main.slice(1).filter(x=>x[7]!=='일치')]],
    ['대장 외',[['번호','발견 부서','건물','장소','다른 부서 후보','검토'],...extra().map(x=>[x[0],x[2],x[8],x[9],byCode.get(x[0]),x[10]])]],
    ['제출과 회수',[['구분','부서','담당','개인 제출 또는 회수','부서 확정','마지막 동기화'],
     ...r.members.map(x=>['조사자',x.dept,x.name,x.finished||x.state,r.submissions.find(y=>y.dept===x.dept&&!y.reopened)?.at||'미제출',x.lastSync]),
     ...(r.assignments||[]).map(x=>['배정본',x.dept,x.name,x.returned||'미회수'])]],
    ['검토 이력',[['부서','번호','사유','시각','검토 수량'],...r.reviews.map(x=>[x.dept,x.code,x.note,x.at,x.count]),['본부','',r.exceptionReason||'',r.closed||'진행 중']]]
   ]);
   ok(panel.isConnected,'해당 회차를 다시 선택하세요.');
   const a=document.createElement('a');a.href=URL.createObjectURL(book);a.download='재물조사-대조표.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  });
  on('regRaw',()=>csv('관측기록',[['번호','부서','건물','장소','수량','확인자','기기 시각','접수','ID'],...r.scans.map(x=>[x.code,x.dept,x.building,x.room,x.count,x.actor,x.observed,x.at,x.id])]));
  if(dept){
   fieldView();
   if(admin&&!r.closed)FMRoundtrip.office($('regField'),ctx,r,dept,act);
   if(ctx.packet)ctx.packet($('regField'),()=>pending);
  }
 }
 async function act(action,payload={}){
  ok(!locked,'동기화가 끝나면 다시 시도하세요.');locked=true;stop();
  try{
   await ctx.send({op:'inventory',action,round:roundId,dept,version:r?.version,...payload});
   const place=action==='sync'?[val('siteBuilding'),val('siteRoom'),val('site')]:null;
   if(place){
    const synced=new Set(payload.events.map(e=>e.id));
    const all=memory?pending:JSON.parse(localStorage.getItem(storageKey)||'[]');
    persist(all.filter(e=>!synced.has(e.id)));
   }
   if(action==='create')roundId=payload.round;
   draw();
   if(place&&$('siteRoom')){$('site').value=place[2];$('siteBuilding').value=place[0];$('siteRoom').value=place[1]}
  }finally{locked=false}
 }
 function setup(rows){
  $('regBody').innerHTML='<h3>기준 대장 '+rows.length+'건</h3>'+field('roundTitle','조사명')+'<div class="regGrid">'+field('roundStart','시작일',today(),'date')+field('roundEnd','종료일',today(),'date')+'</div><p>한국 시간 기준 · 번호, 품명, 소속, 건물, 장소, 수량만 등록합니다. '+(local?'FACI 일반 영역에 기록합니다.':ctx.direct?'선택한 Drive 파일에 전송합니다.':'기관 공동 저장소에 전송합니다.')+'</p>'+btn('roundCreate','회차 개설',true);
  on('roundCreate',()=>act('create',{round:uuid(),rows,title:val('roundTitle'),start:val('roundStart'),end:val('roundEnd')}));
 }
 function persist(xs){
  if(!memory){if(xs.length)localStorage.setItem(storageKey,JSON.stringify(xs));else localStorage.removeItem(storageKey)}
  pending=xs;if(memory)ctx.buffer[storageKey]=xs;
 }
 function fieldView(){
  const rows=r.rows.filter(x=>x.dept===dept),locations=uniq(rows.map(x=>JSON.stringify([x.building,x.room])));
  const submitted=r.submissions.some(x=>x.dept===dept&&!x.reopened);
  storageKey=JSON.stringify(['fm.pending',ctx.key,ctx.me.id,ctx.me.epoch,r.id,dept]);
  pending=memory?ctx.buffer[storageKey]||[]:JSON.parse(localStorage.getItem(storageKey)||'[]');
  const active=!r.closed&&!submitted;
  const people=(r.cohort||r.members).filter(x=>x.dept===dept&&x.state!=='반려'&&x.state!=='대기');
  const me=r.members.find(x=>x.dept===dept&&x.id===ctx.me.id&&x.state==='승인');
  const canSubmit=me?.lead||admin&&!people.length;
  const waiting=(r.outstanding||r.assignments||[]).filter(x=>x.dept===dept&&!x.returned);
  const pendingMessage=(!active&&pending.length)?'<p role="alert">제출 전에 전송되지 않은 기록이 있습니다. 기기 기록을 저장하고 관리자에게 문의하세요.</p>':'';
  $('regField').innerHTML=pendingMessage+(ctx.packet?'':'<div class="regState"><span>개인 제출 <b>'+(!me?'참여자 아님':me.finished?'완료':'제출 전')+'</b></span><span>부서 확정 <b>'+(submitted?'완료':'취합 중')+'</b></span><span>미전송 <b id="localCount">'+pending.length+'건</b></span></div><p>'+esc([me?.finished?'내 결과 제출됨':'',canSubmit?'부서 취합 담당':'',...people.map(x=>x.name+(x.finished?' · 제출':' · 조사 중')),waiting.length?'오프라인 미회수 '+waiting.length+'건':''].filter(Boolean).join(' / '))+'</p>')+(active?pick('site','현재 공간',[['','직접 입력'],...locations.map((v,i)=>[i,JSON.parse(v).filter(Boolean).join(' · ')||'미지정'])])+
   '<div class="regGrid">'+field('siteBuilding','건물')+field('siteRoom','방·복도 등 현장 위치')+'</div>'+
   '<video id="regVideo" playsinline muted hidden></video><div class="regLine">'+btn('regCam','카메라 켜기')+field('barcode','바코드 · 직접 입력')+btn('regAdd','기록')+'</div>'+
   '<details class="cmGuide"><summary>스캔과 수량 기록 안내</summary><p>카메라는 대장 번호를 연속 두 번 읽으면 기록합니다. 대장 외 번호는 직접 확인하세요. 묶음은 총수량을 한 사람이 확인합니다. 다른 수량은 충돌로 남습니다.</p></details><p>미전송 번호와 위치는 '+(memory?'이 탭에서만 유지됩니다. 닫기 전에 동기화하세요.':'이 브라우저에 남습니다.')+'</p>':'<p>제출 완료</p>')+
   '<progress id="regProgress" aria-label="대장 확인 진행률"></progress><div id="scanStatus" role="status"></div><div class="regLine">'+(active?btn('regSync',local?'FACI에 반영':'동기화',true)+(me?btn('regFinish','개인 결과 제출'):'')+(canSubmit||ctx.packet?btn('regSubmit','부서 제출 확정'):''):admin&&!r.closed?btn('reopen','제출 취소'):'')+btn('regQueue','기기 기록 CSV')+'</div><div id="regResults"></div>';
  const byCode=new Map(rows.map(x=>[x.code,x])),item=code=>byCode.get(code),view=()=>({...r,scans:[...r.scans.filter(x=>x.dept===dept),...pending]});
  function results(message=''){
   const current=view();
   const get=R.index(current);
   const unknown=[...new Set(current.scans.filter(s=>!item(s.code)).map(s=>s.code))].map(code=>({dept,code,name:'대장 외',outside:true}));
   const lines=rows.map(x=>[x,get(x)]);
   const checked=lines.filter(([,s])=>s.last).length;
   for(const x of unknown)lines.push([x,{...get(x),result:'대장 외'}]);
   if($('localCount'))$('localCount').textContent=pending.length+'건';
   $('regProgress').max=rows.length;$('regProgress').value=checked;
   $('scanStatus').textContent=[message,'확인 '+checked+' / '+rows.length,'기기 미전송 '+pending.length+'건'].filter(Boolean).join(' · ');
   let page=0;
   const openOnly=!!$('exceptionsOnly')?.checked;
   $('regResults').innerHTML='<label><input id="exceptionsOnly" type="checkbox" '+(openOnly?'checked':'')+'>예외만 보기</label><div id="scanPage"></div>';
   const priority=s=>s.review?3:s.result==='일치'?2:s.last?0:1;
   lines.sort((a,b)=>priority(a[1])-priority(b[1]));
   function show(){
   const filtered=lines.filter(([x,s])=>(!ctx.inRange||ctx.inRange(x))&&(!$('exceptionsOnly').checked||priority(s)<2));
   const visible=filtered.slice(page*100,page*100+100);
   $('scanPage').innerHTML='<div class="regLine">'+btn('prevPage','이전')+'<span>'+(page+1)+' / '+Math.max(1,Math.ceil(filtered.length/100))+' · '+filtered.length+'건</span>'+btn('nextPage','다음')+'</div>'+'<div class="scroll6"><table class="grid6"><thead><tr>'+['관리번호','품명','예정 장소','판정','확인 / 수량','확인 위치','검토'].map(k=>'<th scope="col">'+k+'</th>').join('')+'</tr></thead><tbody>'+
    visible.map(([x,s],i)=>'<tr>'+[x.code,x.name,x.outside?'–':x.room,s.result,x.outside?s.count:s.count+' / '+x.qty,s.last?.room||'–'].map(t=>'<td>'+esc(String(t))+'</td>').join('')+'<td>'+esc(s.review?.note||'')+
    (admin&&!r.closed&&s.result!=='일치'?btn('review'+i,'검토'):'')+'</td></tr>').join('')+'</tbody></table></div>';
   visible.forEach(([x,s],i)=>on('review'+i,()=>{
    ok(!pending.length,'먼저 동기화하세요.');
    const note=prompt(r.scans.filter(z=>z.dept===dept&&z.code===x.code).map(z=>[z.actor,z.building,z.room,z.count].join(' · ')).join('\n')+'\n검토 사유');
    if(!note)return;const count=prompt('최종 수량',String(s.last?.count??0));if(count)return act('review',{code:x.code,note,count:+count});
   }));
   $('prevPage').disabled=!page;$('nextPage').disabled=(page+1)*100>=filtered.length;
   on('prevPage',()=>{page--;show()});on('nextPage',()=>{page++;show()});
   }
   on('exceptionsOnly',()=>{page=0;show()},'onchange');show();
  }
  function scan(raw){
   ok(!ctx.direct||ctx.allowOffline||navigator.onLine,'이 작업 공간은 인터넷 연결 후 기록할 수 있어요.');
   if(!val('siteRoom'))throw Error('현재 위치를 입력하세요.');
   if(/^https?:/.test(raw))throw Error('시설 QR입니다. 재산 스티커의 바코드를 읽어 주세요.');
   const code=raw.trim(),building=val('siteBuilding'),room=val('siteRoom');
   ok(!locked&&code&&room,'현재 위치와 번호를 확인하세요.');
   const row=item(code),same=x=>x.code===code&&x.room===room&&x.building===building;
   if(pending.some(same)||row?.qty===1&&view().scans.some(same))return results(code+' · 이미 확인');
   const count=row?.qty>1?Number(prompt('묶음 전체 실측 수량 · 취소하면 기록하지 않습니다.')):1;
   if(!count)return;
   ok(Number.isSafeInteger(count)&&count>0,'양의 정수를 입력하세요.');
   ok(code.length<=100&&!/[\x00-\x1f]/.test(code)&&building.length<=100&&room.length<=140,'번호와 위치 길이를 확인하세요.');
   const event={id:uuid(),dept,code,room,building,count,observed:new Date().toISOString()};
   if(!memory)pending=JSON.parse(localStorage.getItem(storageKey)||'[]');
   persist([...pending,event]);if(memory)ctx.buffer[storageKey]=pending;
   $('barcode').value='';results(code+' · '+(row?R.status(view(),row).result:'대장 외'));
  }
  on('site',()=>{const [b,a]=val('site')?JSON.parse(locations[+val('site')]):['',''];$('siteBuilding').value=b;$('siteRoom').value=a},'onchange');
  on('regQueue',()=>csv('기기기록',[['번호','건물','위치','수량','이벤트'],...pending.map(x=>[x.code,x.building,x.room,x.count,x.id])]));
  on('regAdd',()=>scan(val('barcode')));
  if($('barcode'))$('barcode').onkeydown=e=>{if(e.key==='Enter')$('regAdd').click()};
  on('regCam',async()=>{
   const video=$('regVideo');
   if(reader){stop();video.hidden=true;$('regCam').textContent='카메라 켜기';return}
   ok(val('siteRoom'),'먼저 현재 위치를 선택하세요.');
   video.hidden=false;let prev='',time=0;
   let seen='',hits=0,lastHit=0;
   const current=reader=new ZXing.BrowserMultiFormatReader(new Map([[ZXing.DecodeHintType.POSSIBLE_FORMATS,['CODE_39','CODE_128','CODE_93','ITF','EAN_8','EAN_13','UPC_A','UPC_E','CODABAR'].map(k=>ZXing.BarcodeFormat[k])]]),250);
   try{
    await current.decodeFromConstraints({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false},video,result=>{
     if(!result||reader!==current||!video.isConnected)return;
     const value=result.getText(),ts=Date.now();
     hits=seen===value&&ts-lastHit<1600?hits+1:1;seen=value;lastHit=ts;
     if(hits<2)return;
     if(prev===value&&Date.now()-time<2000)return;prev=value;time=Date.now();
     if(!item(value)){
      $('barcode').value=value;$('scanStatus').textContent='대장 외 번호 · 스티커와 대조한 뒤 기록하세요.';return;
     }
     try{scan(value)}catch(e){error(e)}
    });
    if(reader!==current||!video.isConnected)current.reset();else $('regCam').textContent='카메라 끄기';
   }catch{stop();video.hidden=true;throw Error('카메라 권한과 HTTPS 연결을 확인하거나 번호를 입력하세요.')}
  });
  on('regSync',async()=>{
   await act('sync',{events:pending.slice(0,500)});$('scanStatus').textContent+=pending.length?' · 남은 기록을 다시 동기화하세요.':' · 동기화 완료';
  });
  on('regFinish',()=>{ok(!pending.length,'기기 기록을 먼저 동기화하세요.');return act('finish')});
  on('regSubmit',()=>{
   ok(!pending.length,'기기 기록을 먼저 동기화하세요.');
   const codes=new Set(view().scans.map(y=>y.code)),missing=rows.filter(x=>!codes.has(x.code)).length;
   if(confirm('미확인 '+missing+'건입니다. 다른 담당자도 모두 동기화했나요? 부서 전체를 제출합니다.'))return act('submit');
  });
  on('reopen',()=>act('reopen'));results();
 }
 draw();
}
window.addEventListener('pagehide',stop);
window.FMRegister={open,guess,mapped,stop,esc,btn,field,pick,val,on,csv};
})();
