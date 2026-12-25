/* Start page, local backup and FACI integration. */
(function(){
'use strict';
const O=FacilityOps,A=FacilityFaci,{esc,field,btn,pick,on,val}=FMRegister,$=id=>document.getElementById(id);
const need=(ok,msg)=>{if(!ok)throw Error(msg)};
let folder,docId,last='',status='꺼짐',running=false;
function resetTarget(){if(folder&&docId!==A.documentId){folder=null;notify('문서 전환으로 중지됨')}}
function notify(t){status=t;if($('backupState'))$('backupState').textContent=t;$('opAuto').title=t;$('opAuto').textContent=folder?'백업 · '+(t.startsWith('실패')?'확인 필요':'켜짐'):'자동 백업'}
async function backup(reason){
 if(!folder||docId!==A.documentId)return;
 need(!running,'진행 중인 백업이 있습니다.');running=true;
 try{
  const handle=folder,id=docId;
  if(state.dirty){need(!state.roomEditDraft&&await A.save({silent:true})&&!state.dirty,'작업본 저장을 마친 후 재시도하세요.')}
  need(id===A.documentId&&handle===folder,'문서가 바뀌었습니다.');
  const doc=A.savedCopy(),day=new Date(Date.now()+32400000).toISOString().slice(0,10);
  need(doc?.id===id,'정상 저장본을 확인하세요.');await FacilityFaciCore.validate(doc);
  const key=day+'-'+doc.revision;
  if(!reason&&key===last)return;
  const name='FM-'+id.slice(-8)+'-'+key+'-'+Date.now()+'-'+(reason||'auto')+'.faci';
  const file=await handle.getFileHandle(name,{create:true}),writer=await file.createWritable(),content=JSON.stringify(doc);
  await writer.write(content);await writer.close();
  need(await (await file.getFile()).text()===content,'백업 사본 읽기 검증 실패');
  if(folder===handle){last=key;notify('저장 확인 · '+handle.name+' · '+new Date().toLocaleString()+' · r'+doc.revision)}
 }catch(e){notify('실패 · '+e.message);throw e}finally{running=false}
}
setInterval(()=>{if(folder&&docId!==A.documentId){folder=null;notify('문서 전환으로 중지됨');return}backup().catch(()=>toast('백업 위치를 확인하세요.'))},600000);
window.FMBackup={resetTarget,before:()=>backup('before'),backup};
O.bind('opAuto',()=>{
 O.guard();const live=FacilityWorkflows.context();
 O.dialog('실행 중 자동 백업','<p id="backupState" role="status">'+esc(status)+'</p>'+O.note('이 탭에서 현재 FACI를 연 동안 10분마다 변경본과 날짜별 첫 정상본을 저장합니다. 일반 정보와 암호화된 보안 영역이 포함됩니다. 복구키는 따로 보관하세요. 90일 보관을 권장하며 오래된 파일도 자동 삭제하지 않습니다.')+
 (window.showDirectoryPicker?btn('chooseDir','백업 폴더 선택',true):O.note('폴더 쓰기를 지원하지 않는 브라우저입니다. 파일 저장을 이용하세요.'))+btn('copyNow','지금 백업 · 재시도')+btn('stopBackup','중지')+btn('manualCopy','FACI 다운로드')+O.note('다시 열면 폴더를 다시 선택하세요. 복원은 시작 화면에서 해당 날짜의 FACI를 여세요.'));
 O.bind('chooseDir',async()=>{const h=await showDirectoryPicker({mode:'readwrite'});live();folder=h;docId=A.documentId;last='';await backup('first')});
 O.bind('copyNow',()=>{live();need(folder&&docId===A.documentId,'현재 문서의 백업 위치를 선택하세요.');return backup('manual')});
 O.bind('stopBackup',()=>{folder=null;notify('꺼짐')});O.bind('manualCopy',()=>A.exportFaci());
});
let pendingSurvey;
O.bind('opRegister',()=>{
 O.guard();const me={id:state.identity.id,rank:3,epoch:1},id=A.documentId;
 need(me.id===state.container.crypto.ownerId,'독립 FACI의 조사는 시스템 관리자가 엽니다. 공동 조사는 시작 화면에서 참여하세요.');
 O.dialog('재산관리','<div id="localReg"></div>');
 const preset=pendingSurvey;pendingSurvey=null;
 FMRegister.open($('localReg'),{local:true,me,key:id,department:preset?.dept,round:preset?.id||FMCampus.activeRound(state.pub.rounds)?.id,read:()=>state.pub.rounds,send:async m=>{
  const live=FacilityWorkflows.context();live();need(A.documentId===id&&state.identity.id===me.id,'계정이 변경되었습니다.');
  if(['create','close','submit','resume','return'].includes(m.action))await backup('before');
  live();const rounds=registerEngine_().change(state.pub.rounds,me,m,new Date().toISOString());
  state.pub.rounds=rounds;logChange('재물조사',m.action);setDirty();
  need(await A.save({silent:true}),'저장 실패 · 현재 문서를 닫지 말고 다시 저장하세요.');
 }});
});
function fieldOps(){
 O.guard();
 const assets=O.db().assets.filter(Facilities.active),rooms=FacilityExchange.roomsForShare();
 const items=[...assets.map(a=>({id:a.id,title:a.name||a.type,kind:'a',a})),...rooms.map(x=>({id:x.room.id,title:x.label,kind:'r'}))];
 const rows=(state.pub.rounds||[]).flatMap(x=>x.rows),props=[...new Map(rows.filter(x=>x.qty===1).map(x=>[x.code,x])).values()];
 O.dialog('현장 점검 · QR','<div class="registry">'+(items.length?
 pick('fieldId','대상',items.map((x,i)=>[i,x.title+' · '+x.id.slice(-8)]))+'<div id="fieldAction"></div>'+
 '<details><summary>스티커 인쇄</summary><p id="shareHint"></p>'+field('qrRoot','서비스 주소',new URL('./',location.href).href)+btn('makeLabel','한 장')+btn('allLabels','전체')+btn('printLabels','인쇄 · PDF')+'<div id="qrBatch"></div></details>':
 '<p>운영 도면에 공간이나 자산을 등록하면 QR과 점검을 사용할 수 있습니다.</p>')+'</div>');
 if(!items.length)return;
 const selected=()=>items[+val('fieldId')];
 function change(){
  const a=selected().a,extra=(state.pub.fieldInfo||[]).find(x=>x.id===a?.id);
  $('shareHint').textContent=FacilityExchange.list().some(x=>x.id===selected().id)?'공유 가능 · 공동 업무 목록에 이 대상을 등록한 뒤 QR을 확인하세요.':'위치 또는 운영 도면 연결을 확인해야 인쇄할 수 있어요.';
  $('fieldAction').innerHTML=!a?O.note('공간 QR은 시설관리 공간 ID로 식별합니다.'):
   pick('fieldStatus','점검 결과 · 현재 '+a.status,[['','선택하세요'],'사용','점검 필요','수리 중'])+field('fieldNote','일반 점검 메모')+field('nextCheck','다음 점검 예정일',extra?.next||'','date')+
   '<details><summary>재산 연결 · 추가 정보</summary>'+pick('property','개별 실물 · 직접 선택',[['','연결 안 함'],...props.map(x=>[x.code,x.code+' · '+x.name])],extra?.code)+field('customLabel','항목명',extra?.label)+field('customValue','일반 정보',extra?.value)+'</details>'+btn('fieldSave','점검 기록',true)+
   '<p>최근 점검</p>'+O.db().events.filter(x=>x.target===a.id&&x.action==='점검').slice(-5).reverse().map(x=>O.note([x.effective,x.note].join(' · '))).join('');
  O.bind('fieldSave',()=>{
   need(val('fieldStatus'),'점검 결과를 직접 선택하세요.');
   const info={id:a.id,next:val('nextCheck'),code:val('property'),label:val('customLabel'),value:val('customValue')};
   const rest=(state.pub.fieldInfo||[]).filter(x=>x.id!==a.id);
   need(!info.code||!rest.some(x=>x.code===info.code),'이미 다른 실물에 연결한 번호입니다.');
   O.commit('현장 점검',d=>Facilities.asset(d,FacilityPpkgViewer.model,a.id,'점검',{status:val('fieldStatus')},{note:val('fieldNote')||val('fieldStatus')}));
   state.pub.fieldInfo=[...rest,info];change();toast('점검을 기록했습니다. FACI를 저장하세요.');
  });
 }
 function labels(all){
  const root=val('qrRoot');need(/^https:\/\/[^?#\s]+\/$/.test(root),'끝에 /가 있는 HTTPS 주소를 입력하세요.');
  const targets=new Set(FacilityExchange.list().map(r=>r.id));
  need((all?items:[selected()]).every(x=>targets.has(x.id)),'공동 목록에 포함할 수 없는 시설이 있습니다. 먼저 위치나 연결을 확인하세요.');
  const box=$('qrBatch');box.replaceChildren();
  for(const x of all?items:[selected()]){
   const el=document.createElement('div');el.className='fmLabel';el.innerHTML='<b>시설관리 · '+(x.a?'자산':'공간')+'</b>';
   el.append(new ZXing.BrowserQRCodeSvgWriter().write(root+'#/'+x.kind+'/'+encodeURIComponent(x.id),158,158),document.createTextNode(x.title));box.append(el);
  }
 }
 O.bind('makeLabel',()=>labels(false));O.bind('allLabels',()=>labels(true));
 O.bind('printLabels',()=>{need($('qrBatch').children.length,'먼저 스티커를 생성하세요.');const el=$('qrBatch').cloneNode(true);el.id='fmPrint';document.body.append(el);window.print();el.remove()});
 on('fieldId',change,'onchange');change();
}
O.bind('opField',fieldOps);
const route=location.hash.match(/^#\/([ar])\/([a-zA-Z0-9_-]{8,100})$/);
if(route){
 $('entryActions').innerHTML='<p id="qrReport">긴급 상황에는 신고 접수를 기다리지 말고 즉시 전화하세요.</p>';
}
})();
// The dashboard is a view of the active FACI. It never opens a recent file implicitly.
(function(){
 const C=FMCampus,esc=FMRegister.esc,get=id=>document.getElementById(id);
 const modal=document.createElement('dialog');
 modal.id='localHome';modal.setAttribute('aria-label','오프라인 업무 홈');document.body.append(modal);
 const key=()=>'local.'+FacilityFaci.documentId;
 const homeButton=document.createElement('button');
 homeButton.id='localHomeBtn';homeButton.className='btn small';homeButton.title='업무 홈';homeButton.setAttribute('aria-label','업무 홈');
 homeButton.innerHTML=C.icon('House');get('workspaceHomeBtn').after(homeButton);
 homeButton.onclick=()=>open();
 modal.addEventListener('keydown',e=>e.stopPropagation());
 modal.oncancel=e=>{if(get('returnHome')){e.preventDefault();open()}};
 modal.onclose=()=>{if(!modal.open)modal.replaceChildren()};
 function route(view,target){
  if(view==='prefs')return C.preferences();
  if(view==='start'){modal.close();get('workspaceHomeBtn').click();return}
  if(view==='settings'){modal.close();setPanelCollapsed(false);applySidePanelTab('settings');return}
  const protectedAction=['import','inventory','check'].includes(view);
  if(protectedAction&&state.role!=='admin'){
   modal.close();const id=FacilityFaci.documentId;openAdminAuth();
   const confirm=get('adminGo'),auth=confirm.onclick;
   const watcher=new MutationObserver(()=>{
    if(confirm.isConnected)return;
    watcher.disconnect();
    if(FacilityFaci.documentId===id&&state.role!=='admin'&&!get('modalHost').children.length)open();
   });
   watcher.observe(get('modalHost'),{childList:true});
   confirm.onclick=async e=>{
    await auth(e);
    if(FacilityFaci.documentId===id&&state.role==='admin')route(view,target);
   };return;
  }
  if(view==='inventory'&&state.identity?.id!==state.container.crypto.ownerId){toast('재물조사는 이 문서의 시스템 관리자가 열 수 있어요.');open();return}
  if(modal.open)modal.close();
  const button={review:'ppkgHistoryBtn',check:'opField',inventory:'opRegister',work:'opAssets',import:'ppkgImportBtn'}[view];
  C.remember(key(),view);
  if(button){
   if(view==='inventory')pendingSurvey=target;
   get(button).click();
   if(target&&get('fieldId')){
    const assets=FacilityOps.db().assets.filter(Facilities.active);
    const i=assets.findIndex(x=>x.id===target);
    if(i>=0){get('fieldId').value=String(i);get('fieldId').dispatchEvent(new Event('change'))}
   }
  }else get('workspaceHomeBtn').focus({preventScroll:true});
 }
 function open(){
  if(!FacilityFaci.active){get('workspaceHomeBtn').click();return}
  if(state.roomEditDraft||FacilityFaci.busy){toast('진행 중인 저장 또는 편집을 마친 뒤 열어 주세요.');return}
  const admin=state.role==='admin',db=FacilityOps.db(),assets=db.assets.filter(Facilities.active);
  const drawings=FacilityPpkgViewer.model?.drawings.size||0,day=C.today();
  const checks=new Map((state.pub.fieldInfo||[]).map(x=>[x.id,x.next]));
  const due=assets.filter(a=>a.status==='점검 필요'||checks.get(a.id)&&checks.get(a.id)<=day).sort((a,b)=>(checks.get(a.id)||'').localeCompare(checks.get(b.id)||''));
  const todo=due.map((a,i)=>C.row('ClipboardCheck',a.name||a.type,checks.get(a.id)||'점검 기록 확인',checks.get(a.id)===day?'오늘 마감':'점검 필요','due'+i,'urgent'));
  const modules=state.pub.settings.modules||teamEngine_().modules;
  const candidates=[...(FacilityPpkgViewer.model?.drawings.values()||[])].filter(d=>d.version&&!d.operational&&!FacilityFaciDrawings.reviews(state.container)[d.id]&&!FacilityFaciDrawings.operations(state.container)[d.levelKey]?.previous.includes(d.id));
  if(candidates.length&&modules.includes('도면'))todo.unshift(C.row('Map','도면 승인 검토 '+candidates.length+'건','운영 승인 후 공유 범위를 확인하고 공동 목록을 만드세요.','검토','review','purple'));
  if(!drawings&&modules.includes('도면'))todo.unshift(C.row('Map','첫 도면 추가','PieniPlan의 PPKG 파일을 선택하세요.','등록','import'));
  const round=C.activeRound(state.pub.rounds);
  if(round?.end===day)todo.unshift(C.row('ScanLine',round.title,round.end,'오늘 마감','inventory','urgent'));
  const pending=admin&&state.identity?.id===state.container.crypto.ownerId?C.unsent(state.pub.rounds,FacilityFaci.documentId,{id:state.identity.id,epoch:1}):[];
  pending.forEach((x,i)=>todo.unshift(C.row('ScanLine','조사 기록 '+x.count+'건',x.title+' · '+x.dept,'미반영','sync'+i,'urgent')));
  const history=db.events.slice(-3).reverse().map(e=>C.row('History',e.action,assets.find(x=>x.id===e.target)?.name||'시설 이력',e.effective||'보기','work','ok')).join('');
  const plan=drawings?[currentBuilding()?.name,currentFloor()?.label||currentFloor()?.name].filter(Boolean).join(' · '):'';
  const empty=!drawings&&!assets.length&&!state.pub.rounds?.length;
  modal.innerHTML='<div class="cmLocalBar"><button class="cmMenu" id="localNavToggle" aria-expanded="false"></button><button data-go="start" data-brand>'+FMIdentity.glyph+'<span>FacilityManager</span></button><b>'+esc(state.pub.settings.organization||state.currentDbName)+'</b><small>오프라인 · '+(FacilityWorkspace.filePending?'파일 보관 필요':'FACI')+'</small><button id="closeHome" data-go="map">작업 화면 '+C.icon('ArrowRight')+'</button></div>'+
   '<div class="cmLocalGrid"><nav id="localNav" class="cmNav" aria-label="시설관리">'+[['home','House','업무 홈'],['map','Map','도면 조회'],['work','Building2','공간·시설'],['inventory','ScanLine','재물조사'],['check','ClipboardCheck','시설 점검'],['settings','Settings2','설정'],['start','ArrowLeft','시작 화면']].map(([id,i,t])=>'<button data-go="'+id+'" aria-current="'+(id==='home'?'page':'false')+'">'+C.icon(i)+t+'</button>').join('')+'</nav><div class="cmDash">'+
   (empty?C.empty(true):C.dashboard({todo,round,canCreate:admin,summary:'도면 '+drawings+'개 · 공간 '+state.pub.spaces.length+'곳 · 시설 자산 '+assets.length+'개'+(admin?'':' · 수정과 현장 기록은 관리자 인증 후 가능해요.'),history,plan,go:plan?'이어보기':'작업 화면 열기'}))+'</div></div>';
  const links={map:'도면',work:'시설',inventory:'재물조사',check:'소방',import:'도면'};
  for(const [k,m] of Object.entries(links))if(!modules.includes(m)&&!(k==='check'&&modules.includes('시설')))modal.querySelectorAll('[data-go="'+k+'"]:not(#closeHome)').forEach(el=>(el.closest('.cmRecent')||el).remove());
  if(!modules.includes('재물조사'))modal.querySelectorAll('.cmGrid article').forEach(el=>{if(el.querySelector('h2')?.textContent.includes('재물조사'))el.remove()});
  const local=modal.querySelector('.cmDash');
  if(admin&&!candidates.length&&drawings&&modules.includes('도면')&&state.identity?.id===state.container.crypto.ownerId){
   const guide=document.createElement('details');guide.innerHTML='<summary>운영 도면을 공동 업무로 연결하기</summary><p>공유할 공간과 시설을 선택하세요. 공동 화면의 기관 설정에서 목록을 확인한 뒤 추가해요.</p>'+FMRegister.btn('shareStart','공유 범위 확인');local.prepend(guide);
   get('shareStart').onclick=()=>{modal.close();get('teamOpen').click();get('publishList')?.click()};
  }
  const ops=modules.filter(x=>['예약','신고','유지보수'].includes(x));
  if(admin&&state.identity.id===state.container.crypto.ownerId){
   const row=document.createElement('div');row.className='actions cmLocalActions';
   const active=(state.pub.localOffice?.jobs||[]).filter(w=>w.status!=='완료').length;
   if(active&&!ops.includes('유지보수')&&ops.includes('신고'))ops.push('유지보수');
   row.innerHTML=ops.map(x=>'<button class="btn" data-local="'+x+'">'+(x==='신고'?'조치 접수':x==='유지보수'&&active?x+' '+active+'건':x)+'</button>').join('')+'<button class="btn" id="localModules">기능 관리</button>';
   local.prepend(row);
   row.querySelectorAll('[data-local]').forEach(el=>el.onclick=()=>localService(el.dataset.local));
   get('localModules').onclick=()=>{modal.close();FacilityOps.dialog('기능 관리',FMServices.toggles(modules)+FacilityOps.note('끄더라도 기존 정보는 유지돼요. 저장 후 업무 홈에 적용돼요.'),FMRegister.btn('saveModules','선택 저장',true));
    FacilityOps.bind('saveModules',()=>{FacilityOps.guard();const next=FMServices.selected();if(!next.length)throw Error('기능을 선택하세요.');state.pub.settings.modules=next;logChange('기능','구성 변경');setDirty();closeModal();open()})};
   if(state.pub.settings.modules){
    const k='fm.localSetup.'+key()+'.'+modules.join('-'),i=Number(localStorage.getItem(k)||0),step=modules[i];
    if(!step){row.insertAdjacentHTML('beforeend',FMRegister.btn('redo38','설정 다시 보기'));get('redo38').onclick=()=>{localStorage.removeItem(k);open()}}
    if(step){
     const guide=document.createElement('article');guide.className='line cmLocalSetup';
     guide.innerHTML='<b>설정 '+(i+1)+' / '+modules.length+' · '+esc(step)+'</b><div class="actions">'+FMRegister.btn('later38','나중에 설정')+FMRegister.btn('skip38','업무 홈으로')+FMRegister.btn('detail38','설정하기',true)+'</div>';local.prepend(guide);
     get('later38').onclick=()=>{localStorage.setItem(k,i+1);open()};get('skip38').onclick=()=>{localStorage.setItem(k,modules.length);open()};
     get('detail38').onclick=()=>{localStorage.setItem(k,i+1);if(ops.includes(step))return localService(step);if(step==='보안'){modal.close();get('opVault').click();return}route(({도면:'import',시설:'work',소방:'check',재물조사:'inventory'})[step])};
    }
   }
  }
  C.menu(get('localNavToggle'),get('localNav'));
  C.wire(modal,v=>{if(v.startsWith('sync'))return route('inventory',pending[+v.slice(4)]);if(v!=='home')v.startsWith('due')?route('check',due[+v.slice(3)].id):route(v)});
  if(!modal.open)modal.showModal();
  get('closeHome').focus({preventScroll:true});
 }
 function localService(view){
  const E=teamEngine_(),id=state.identity.id,doc=FacilityFaci.documentId;
  const base=()=>state.pub.localOffice||E.create(doc,state.pub.settings.organization||'내 기관',id,'관리자');
  const draft=structuredClone(base());draft.users=[{id,name:'관리자',rank:3,enabled:true,epoch:1,booking:'주 담당'}];
  draft.modules=state.pub.settings.modules||E.modules;
  for(const r of FacilityExchange.list())if(!draft.records.some(x=>x.id===r.id))draft.records.push({...r,rev:0});
  const data=E.snapshot(draft,id);
  const linked=new Map(FacilityExchange.roomsForShare().filter(x=>!x.room.zone).map(x=>[x.room.id,x.room.spaceUuid]));
  data.records.forEach(r=>r.linked=linked.has(r.id));
  modal.innerHTML='<div class="cmLocalBar"><button class="btn" id="returnHome">← 업무 홈</button><button class="btn" id="localRooms">예약 공간 설정</button></div><div class="cmTask registry" id="body"></div>';
  modal.scrollTop=0;get('returnHome').onclick=open;get('returnHome').focus();
  const bind=(k,fn)=>{if(get(k))get(k).onclick=async()=>{try{await fn()}catch(e){alert(e.message)}}};
  const ctx={data,bind,go:localService,locate:id=>{
   const d=FacilityPpkgViewer.model?.spaces.get(linked.get(id))?.drawing;
   if(!d?.operational)throw Error('승인된 도면이 없습니다.');
   modal.close();state.buildingId=d.buildingId;changeFloor(d.id);selectRoom(id);
  },send:async m=>{
   FacilityOps.guard();if(state.identity.id!==id||FacilityFaci.documentId!==doc||draft.seq!==base().seq)throw Error('문서를 다시 확인하세요.');
   state.pub.localOffice=E.command(draft,id,{...m,epoch:1,key:doc,seq:draft.seq},new Date().toISOString());
   logChange('시설 업무',m.op);setDirty();
   if(!await FacilityFaci.save({silent:true}))throw Error('기기 저장 실패 · 작업을 저장해 주세요.');
   localService(view==='신고'||view==='신고하기'?'유지보수':view);
  }};
  get('localRooms').hidden=!draft.modules.includes('예약');
  get('localRooms').onclick=()=>localService('기관 설정');
  if(view==='기관 설정'){
   const {btn,field}=FMRegister;get('body').innerHTML=field('localRoomName','예약할 공간 이름')+btn('localRoomAdd','공간 추가')+btn('showBookings','예약으로 돌아가기',true);
   bind('localRoomAdd',()=>ctx.send({op:'roomCreate',id:crypto.randomUUID(),label:get('localRoomName').value}));
   bind('showBookings',()=>localService('예약'));FMDesk.settings(ctx);get('assignBox').remove();
   get('mappedRecord')?.closest('details').remove();get('venueId')?.closest('details').setAttribute('open','');
  }else if(view==='예약')FMDesk.bookings(ctx);
  else if(['신고','신고하기'].includes(view))FMServices.report(ctx);
  else FMServices.jobs(ctx);
 }
 function start(){
  if(!FacilityFaci.active||new URLSearchParams(location.search).get('view')==='drawing'||location.hash.startsWith('#/'))return;
  const view=C.screen(key());
  if(view==='map'&&FacilityPpkgViewer.model?.drawings.size)return;
  if(view==='work'&&FacilityOps.db().assets.length)return route(view);
  if(view==='inventory'&&C.activeRound(state.pub.rounds))return route(view);
  if(view==='check'&&FacilityOps.db().assets.some(Facilities.active))return route(view);
  open();
 }
 get('opSettings').insertAdjacentHTML('beforeend','<button class="btn" id="localPrefs">시작 화면 설정</button>');
 get('localPrefs').onclick=C.preferences;
 for(const [id,v] of [['opRegister','inventory'],['opField','check'],['opAssets','work']]){
  get(id).addEventListener('click',()=>{if(FacilityFaci.active)C.remember(key(),v)});
 }
 get('floorSelect').addEventListener('change',()=>{if(FacilityFaci.active)C.remember(key(),'map')});
 window.FMLocalStart=start;
})();
