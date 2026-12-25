/* Build19 integration with the approved Build18 viewer. No FACI persistence. */
(function(){
'use strict';
const C=window.FacilityPpkg,R=window.FacilityPpkgRender;
const CACHE_KEY='ppkgViewerSourcesV1';
let session=null,active=false,legacySelection=null,busy=false,ppkgCacheReady=false,viewAdapter=null,viewCache=new Map();
const base={currentBuilding,currentFloor,allRooms,populateSelectors,populateFloors,changeBuilding,changeFloor,renderMap,renderDetails,fitView,showRoomQuickPopover,renderMobileMenu,openSearch,openPrint,loadContainer,resetDataConnection,syncBuild17DataUi,handleSecureButton,handleAdminButton,openFacmapPicker,readFacmapFile,beginRoomEdit,openRoomEditor,openConstructionModal,openEquipmentModal,prepareOfflineUse,cachedFacilityDataReady,refreshOfflineReadyUi};
const legacyOfflineNote=$('#offlineReadyNote').textContent;
const esc=R.esc;
function viewFor(id){if(!viewCache.has(id)&&session?.model.drawings.has(id)){const view=C.view(session.model,session.model.drawings.get(id));view.label=drawingLabel(session.model.drawings.get(id));viewCache.set(id,viewAdapter?viewAdapter(view):view);}return viewCache.get(id);}
function linksFor(f){if(window.FacilityFaci?.active)return window.FacilityFaci.linksFor(f);return new Map((f?.rooms||[]).map(r=>[r.id,C.findManagementLink(state.pub,r._ppkg)]));}
function sync(){
  document.body.classList.toggle('ppkg-mode',active);
  document.body.classList.toggle('facility-data-ready',active||!!state.container);
  $('#dataOverlay').classList.toggle('hidden',(active||!!state.container)&&!window.FacilityWorkspace?.startVisible);
  $('#ppkgReturnBtn').hidden=!session||!!window.FacilityFaci?.active;
  $('#ppkgReturnBtn').textContent=active?'시설 데이터 보기':'PPKG 조회로 돌아가기';
  $('#ppkgReturnBtn').disabled=active&&!state.container;
  $('#floorSelect').setAttribute('aria-label',active?'도면 선택':'층 선택');
  $('#buildingSelect').setAttribute('aria-label','건물 선택');
  $('#ppkgHistoryBtn').hidden=!session||![...session.model.drawings.values()].some(d=>d.version);
  const f=active?currentFloor():null,d=active?session.model.drawings.get(state.floorId):null;
  const stat=$('#ppkgStatus');
  if(active){
    const count={b:session.model.buildings.length,d:session.model.drawings.size,s:session.model.spaces.size};
    stat.innerHTML=`<strong>PPKG 조회</strong> · 건물 ${count.b} · 도면 ${count.d} · 공간 ${count.s}<br>물리 층: ${esc(d?.level?.name||'미지정')} · ${esc(d?.source.discipline||'분야 미지정')}<br>${d?.baseId?'기준 도면 참조 · ':''}업무 데이터에 반영하지 않음`;
    if(session.model.warnings.length)stat.innerHTML+=`<details><summary>표시 유의사항 ${session.model.warnings.length}건</summary><ul class="ppkg-info-list">${session.model.warnings.map(w=>`<li>${esc(w)}</li>`).join('')}</ul></details>`;
  } else stat.textContent=session?'PPKG 조회 자료가 별도로 열려 있습니다.':'';
  for(const id of ['facmapImportBtn','constructionBtn'])$('#'+id)?.closest('.panelSection')?.classList.toggle('ppkg-legacy-action',active&&!window.FacilityFaci?.active||id==='facmapImportBtn');
  $('#currentLocationPill')?.setAttribute('aria-label',active?'같은 건물의 도면 선택':'같은 건물의 층 선택');
  $('#offlineDataState')?.setAttribute('aria-label',active?'시설 데이터 또는 PPKG 조회 원본의 로컬 준비 상태':'시설 데이터 로컬 준비 상태');
  $('#offlineReadyNote').textContent=active?'오프라인 사용 준비를 누르면 현재 PPKG 원본을 이 기기의 로컬 저장소에 보관합니다. 도면을 추가한 뒤에는 다시 준비해 주세요. 브라우저 저장소를 삭제하면 다시 준비해야 합니다.':legacyOfflineNote;
  if(f)$('#rightDataStamp').textContent='PPKG 조회 · 시설 데이터와 별도';
  window.FacilityFaci?.syncUi?.();
}
function activate(){
  if(!session)return;
  if(!active)legacySelection={buildingId:state.buildingId,floorId:state.floorId,selected:[...state.selectedRoomIds],transform:{...state.transform}};
  active=true;state.editMode=false;state.panelMode='browse';state.roomEditDraft=null;state.selectedElement=null;
  const initial=session.model.buildings.find(b=>b.drawings.some(d=>d.operational))||session.model.buildings[0];
  state.buildingId=initial?.id;state.floorId=preferredDrawing(initial)?.id;
  state.selectedRoomIds.clear();hideRoomQuickPopover();sync();populateSelectors();fitView();renderAll();
}
function showLegacy(link=null){
  if(!state.container){toast('먼저 시설 데이터를 연결해 주세요.');return;}
  active=false;
  if(link){state.buildingId=link.building.id;state.floorId=link.floor.id;state.selectedRoomIds=new Set([link.room.id]);}
  else if(legacySelection){state.buildingId=legacySelection.buildingId;state.floorId=legacySelection.floorId;state.selectedRoomIds=new Set(legacySelection.selected);state.transform={...legacySelection.transform};}
  state.panelMode='browse';hideRoomQuickPopover();sync();populateSelectors();if(link)fitView();renderAll();renderMobileMenu();
  $('#rightDataStamp').textContent=fmtDateTime(state.pub?.settings?.dataDate);
}
async function importFiles(files){
  if(busy)return;busy=true;
  const targetDocumentId=window.FacilityFaci?.documentId;
  try{
    const additions=[];
    for(const file of files){
      if(file.size>50*1024*1024)throw new Error('PPKG 파일이 50MB를 초과합니다.');
      const document=JSON.parse(await readFacilityDataFile(file));await window.FacilityPpkgVersions.verify(document);
      additions.push({name:file.name,document});
    }
    if(!additions.length)return;
    if(targetDocumentId!==window.FacilityFaci?.documentId)throw new Error('가져오는 동안 관리 문서가 바뀌었습니다. 다시 선택해 주세요.');
    let sources,model;
    if(window.FacilityFaci?.active) {
      const staged=window.FacilityFaci.acceptSources(additions);
      sources=staged.document.drawings.sources;
      model=staged.model;
    } else {
      sources=[...(session?.sources||[])];
      for(const item of additions) if(!sources.some(s=>sameSource(s.document,item.document))) sources.push(item);
      window.FacilityFaciDrawings.validateArchive(sources);
      model=C.makeModel(sources);
    }
    const hasVersion=additions.some(s=>s.document.schemaVersion===2);
    const keepSelection=window.FacilityFaci?.active&&hasVersion;
    replaceView(sources,model,keepSelection);
    window.FacilityWorkspace?.enterWorkspace();
    refreshOfflineReadyUi();
    $('#ppkgImportError').textContent='';
    toast(hasVersion&&window.FacilityFaci?.active?'PPKG2 후보를 추가했습니다. 도면 이력에서 비교·승인하세요.':`PPKG 도면을 열었습니다. 건물 ${model.buildings.length} · 도면 ${model.drawings.size} · 공간 ${model.spaces.size}`);
  }catch(e){
    const message=e instanceof SyntaxError?'JSON 문서로 읽을 수 없는 PPKG입니다.':e.message;
    $('#ppkgImportError').textContent=message;
    openModal('PPKG를 열지 못했습니다',`<p>${esc(message)}</p><p class="smallText muted">현재 도면과 시설관리 데이터는 유지됩니다.</p>`,'<button class="btn primary" id="ppkgErrorClose">확인</button>');
    $('#ppkgErrorClose').onclick=closeModal;
  }finally{busy=false;$('#ppkgInput').value='';}
}
function sameSource(a,b) {
  return a.schemaVersion===2&&b.schemaVersion===2?a.packageId===b.packageId&&a.packageRevision===b.packageRevision:C.canonical(a)===C.canonical(b);
}
function preferredDrawing(building){
  return building?.drawings.find(d=>d.operational)||building?.drawings.find(d=>d.sourceStatus==='current')||building?.drawings[0];
}
function drawingLabel(d) {
  const name=[state.pub?.operations?.layouts?.[d.levelKey||d.id]?.label,d.source.name||'이름 없는 도면'].filter(Boolean).join(' · ');
  if(!d.version)return d.operational?name:name+' · 이전 운영';
  const labels={current:'PieniPlan 현재',past:'PieniPlan 과거',planned:'PieniPlan 예정',draft:'PieniPlan 초안'};
  const app=window.FacilityFaci?.active;
  const held=app&&state.container.drawings.reviews?.[d.id]?.status==='held';
  const past=app&&state.container.drawings.operationalByLevel?.[d.levelKey]?.previous.includes(d.id);
  const local=app?(d.operational?'운영':past?'이전 운영':held?'보류':'미승인')+' · ':'';
  const duplicates=[...session.model.drawings.values()].some(other=>other!==d&&other.version&&other.packageId===d.packageId&&other.sourceId===d.sourceId&&other.record.revision===d.record.revision);
  const received=duplicates?' · '+d.packageRevision.slice(0,8):'';
  return `${name} · ${local}${labels[d.sourceStatus]}${d.version.appliedDate?' '+d.version.appliedDate:''} · r${d.record.revision}${received}`;
}
function replaceView(sources,model,keepSelection=false){
  const canKeep=keepSelection&&active&&model.drawings.has(state.floorId);
  session={sources,model};ppkgCacheReady=false;viewCache=new Map();
  if(!canKeep){activate();return;}
  populateSelectors();
  renderAll();
}
currentBuilding=function(){return active?session?.model.buildings.find(b=>b.id===state.buildingId):base.currentBuilding();};
currentFloor=function(){return active?viewFor(state.floorId):base.currentFloor();};
// This compatibility projection is view-only. The PPKG source has drawings, not invented physical levels.
function projectedBuilding(b){return {...b,floors:b.drawings.map(d=>viewFor(d.id))};}
const buildingImpl=currentBuilding;
currentBuilding=function(){const b=buildingImpl();return active&&b?projectedBuilding(b):b;};
allRooms=function(){return active?session.model.buildings.flatMap(b=>b.drawings.flatMap(d=>viewFor(d.id).rooms.map(r=>({...r,__building:projectedBuilding(b),__floor:viewFor(d.id)})))):base.allRooms();};
populateSelectors=function(){
  if(!active)return base.populateSelectors();
  for(const id of ['buildingSelect','mobileBuilding']){const el=$('#'+id);if(el){el.innerHTML=session.model.buildings.map(b=>`<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('');el.value=state.buildingId;}}
  populateFloors();
};
populateFloors=function(){
  if(!active)return base.populateFloors();
  const drawings=currentBuilding()?.drawings||[],groups=new Map();
  for(const d of drawings) {
    const group=d.levelKey||'unassigned';
    if(!groups.has(group))groups.set(group,{name:d.level?.name||'층 미지정',items:[]});
    groups.get(group).items.push(d);
  }
  const option=d=>`<option value="${esc(d.id)}">${esc(d.version?drawingLabel(d):drawingLabel(d)+' · '+(d.level?.name||'층 미지정'))}</option>`;
  const html=drawings.some(d=>d.version)?[...groups.values()].map(g=>`<optgroup label="${esc(g.name)}">${g.items.map(option).join('')}</optgroup>`).join(''):drawings.map(option).join('');
  for(const id of ['floorSelect','mobileFloor']){const el=$('#'+id);if(el){el.innerHTML=html;el.value=state.floorId;}}

};
changeBuilding=function(id){if(!active)return base.changeBuilding(id);state.buildingId=id;changeFloor(preferredDrawing(currentBuilding())?.id);populateSelectors();};
changeFloor=function(id){if(!active)return base.changeFloor(id);if(!session.model.drawings.has(id))return;state.floorId=id;state.selectedRoomIds.clear();state.roomEditDraft=null;hideRoomQuickPopover();sync();populateFloors();fitView();renderAll();};
fitView=function(){if(!active)return base.fitView();state.transform={x:0,y:0,scale:1};renderMap();};
renderMap=function(){
  if(!active)return base.renderMap();
  const f=currentFloor(),svg=$('#floorSvg');if(!f){svg.replaceChildren();return;}
  svg.setAttribute('viewBox','0 0 1000 700');
  svg.innerHTML=`<g id="viewport" transform="translate(${state.transform.x} ${state.transform.y}) scale(${state.transform.scale})">${R.markup(f,{selected:state.selectedRoomIds,labels:roomLabelPrefs,links:linksFor(f),doors:state.layers.doors,objects:state.layers.objects,base:state.layers.cad})}${window.FacilityFaci?.active?window.FacilityFaci.extraMarkup(f):''}</g>`;
  for(const marker of svg.querySelectorAll('.equipmentIcon')) {
    const item=f.equipment.find(e=>e.id===marker.dataset.equipmentId);
    if(!item)continue;
    marker.setAttribute('role','button');
    marker.setAttribute('tabindex','0');
    marker.setAttribute('aria-label',item.label||'설비 정보');
    const show=event=>{
      event.stopPropagation();
      window.FacilityFaci?.showEquipment(item,f.id);
    };
    marker.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();show(event);}});
  }
  renderTopMeta();sync();
};
const planSvg=$('#floorSvg');
let pressedMarker=null;
planSvg.addEventListener('pointerdown',event=>{
  const marker=event.target.closest?.('.equipmentIcon');
  if(event.button!==0||!event.isPrimary){pressedMarker=null;return;}
  pressedMarker=marker?{id:marker.dataset.equipmentId,drawingId:state.floorId,pointerId:event.pointerId}:null;
},true);
planSvg.addEventListener('pointerup',event=>{
  const press=pressedMarker;
  pressedMarker=null;
  if(!press||press.pointerId!==event.pointerId||press.drawingId!==state.floorId||state.drag?.moved||state.pointers.size!==1)return;
  const item=currentFloor()?.equipment.find(x=>x.id===press.id);
  if(!item)return;
  event.stopImmediatePropagation();
  state.pointers.delete(event.pointerId);state.drag=null;state.pinch=null;
  window.FacilityFaci?.showEquipment(item,press.drawingId);
},true);
planSvg.addEventListener('pointercancel',()=>{pressedMarker=null;},true);
function area(v){return v==null?'미입력':`${Number(v).toFixed(2)}㎡`;}
function detail(room){
  const s=room._ppkg,link=C.findManagementLink(state.pub,s),m=link.status==='linked'?link.room:null;
  const rows=[['도면 공간명',room.name],['물리 층',s.drawing.level?.name||'미지정'],['도면 제공 면적',area(s.object.areaM2)],['기하 계산 면적',area(C.polygonAreaM2(s.object.polygon))],['도면 등록 면적',area(s.object.managedAreaM2)],['연결 상태',link.status==='linked'?'UUID로 연결됨':link.status==='ambiguous'?'중복 연결 · 확인 필요':'관리정보 미연결']];
  if(m)rows.push(['실제 호실번호',m.no||'—'],['호실명',m.name||'—'],['관리부서',m.department||'—'],['업무 등록 면적',area(m.areaM2)]);
  const registry=m?.roomRegister;
  if(registry)for(const [field,label] of [['roomCode','학교 호실코드'],['name','대장 호실명'],['shortName','호실약칭'],['usage','호실용도'],['facilityClass','시설구분'],['managingDepartment','대장 관리부서'],['teachingDepartment','수업사용부서'],['capacity','수용인원'],['areaPyeong','대장 면적(평)'],['areaM2','대장 면적(㎡)'],['inUse','대장 사용유무']])if(registry[field]!=null)rows.push([label,String(registry[field])]);
  return `<div class="detailHeader"><div class="detailTitle">${esc(room.name)}</div></div><div class="ppkg-detail-note">도면 기하와 시설관리 정보를 분리해 조회합니다. 이름·호실코드로 자동 연결하지 않습니다.</div><div class="detailBody"><dl class="infoGrid">${rows.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>${m?'<button class="btn fullBtn ppkgOpenManaged">연결된 시설관리 정보 열기</button>':'<p class="smallText muted">이 공간의 업무정보를 새로 만들거나 기존 정보를 덮어쓰지 않았습니다.</p>'}<details class="ppkg-link-info"><summary>공간 연결 정보</summary><div>공간 UUID: ${esc(s.spaceUuid||'없음 · 연결 불가')}</div><div>도면 객체 ID: ${esc(s.object.id)}</div></details></div>`;
}
renderDetails=function(){
  if(window.FacilityFaci?.active)return window.FacilityFaci.renderDetails();
  if(!active)return base.renderDetails();
  const room=selectedRoom();
  const html=room?detail(room):'<div class="detailEmpty"><div><b>도면에서 공간을 선택해 주세요.</b><p class="smallText">공간이 없는 도면도 벽·문 등 도면 요소를 조회할 수 있습니다.</p></div></div>';
  $('#desktopDetail').innerHTML=html;$('#mobileDetail').innerHTML=html;
  $('#mobileSheetTitle').textContent=room?.name||'도면 공간 조회';$('#mobileSheetSub').textContent=room?area(room.areaM2):'PPKG 도면';
  $$('.ppkgOpenManaged').forEach(b=>b.onclick=()=>{const l=C.findManagementLink(state.pub,selectedRoom()?._ppkg);if(l.status==='linked'){showLegacy(l);setPanelCollapsed(false);applySidePanelTab('query');}});
  applySidePanelTab(sidePanelTab,{persist:false});sync();
};
showRoomQuickPopover=function(room,e){
  if(window.FacilityFaci?.active)return window.FacilityFaci.showQuick(room,e);
  if(!active)return base.showRoomQuickPopover(room,e);
  if(!room||!state.panelCollapsed)return;
  const el=$('#roomQuickPopover'),l=C.findManagementLink(state.pub,room._ppkg);
  el.innerHTML=`<div class="quickTitle">${esc(room.name)}</div><div class="quickSub">도면 면적 ${area(room.areaM2)}</div><div class="quickMeta">${l.status==='linked'?'시설관리 정보 연결됨':l.status==='ambiguous'?'중복 연결 · 확인 필요':'관리정보 미연결'}</div><div class="quickActions"><button class="btn small primary" id="quickOpenDetail">상세 정보</button></div>`;
  el.classList.remove('hidden');const [x,y]=roomQuickPosition(room,e);
  requestAnimationFrame(()=>{const r=el.getBoundingClientRect();el.style.left=Math.max(8,Math.min(innerWidth-r.width-8,x+14))+'px';el.style.top=Math.max(8,Math.min(innerHeight-r.height-8,y+14))+'px';});
  $('#quickOpenDetail').onclick=()=>{setPanelCollapsed(false);applySidePanelTab('query');renderDetails();};
};
openSearch=function(){
  if(!active)return base.openSearch();
  if(state.roomEditDraft)return toast('입력한 변경을 적용하거나 취소한 뒤 검색하세요.');
  const A=window.FacilityFaci,O=window.FacilityOps,rows=[];
  const add=(kind,title,context,fields,action)=>rows.push({kind,title,context,action,search:[title,context,...fields].join(' ').normalize('NFC').toLowerCase()});
  for(const b of session.model.buildings)for(const d of b.drawings){
   const view=viewFor(d.id),where=b.name+' · '+view.label;
   const show=()=>{closeModal();state.buildingId=b.id;changeFloor(d.id);populateSelectors();applySidePanelTab('query')};
   for(const r of view.rooms){
    add('공간',[r.no,r.name||r._ppkg.object.name||'이름 없음'].filter(Boolean).join(' · '),[where,r.roomCode,r.department].filter(Boolean).join(' · '),
     [r.shortName,r._ppkg.object.name,r.teachingDepartment,r.assignee,r.usage],()=>{show();selectRoom(r.id);setPanelCollapsed(false)});
   }
   if(A?.active)for(const item of view.equipment)add('설비',item.label||item.subtype||'설비',where,[item.model,item.manufacturer,item.status],()=>{show();A.showEquipment(item,d.id)});
  }
  if(A?.active)for(const a of O.db().assets){
   const r=state.pub.spaces.find(r=>r.spaceUuid===a.position.spaceUuid);
   add('자산',a.name,[a.type,a.number,r?.name,a.status].filter(Boolean).join(' · '),[a.qr,a.owner,a.department,r?.no,r?.roomCode],()=>O.assetDetail(a.id));
  }
  const kinds=[...new Set(rows.map(r=>r.kind))];
  O.dialog('공간과 시설 찾기','<div class="opSearchLine">'+field('검색어','ppkgSearch')+(kinds.length>1?O.select('searchKind','분류',['전체',...kinds]):'')+'</div><div id="searchCount" class="opHint" role="status"></div><div id="ppkgSearchResults"></div>');

  const draw=()=>{
   const q=$('#ppkgSearch').value.trim().normalize('NFC').toLowerCase(),kind=$('#searchKind')?.value||'전체';
   const matches=rows.filter(r=>(kind==='전체'||kind===r.kind)&&r.search.includes(q));
   $('#searchCount').textContent=matches.length+'건'+(matches.length>100?' · 앞 100건 표시. 검색어를 더 입력하세요.':'');
   $('#ppkgSearchResults').innerHTML=matches.slice(0,100).map(({kind,title,context},i)=>'<button type="button" class="btn opItem" data-ppkg-search="'+i+'"><span>'+esc(kind+' · '+title)+'</span><small>'+esc(context)+'</small></button>').join('')||O.note('검색어 또는 분류를 바꿔 보세요.');
   $$('[data-ppkg-search]').forEach(b=>b.onclick=matches[Number(b.dataset.ppkgSearch)].action);
  };
  $('#ppkgSearch').oninput=draw;if($('#searchKind'))$('#searchKind').onchange=draw;draw();$('#ppkgSearch').focus();

};
openPrint=function(){
  if(!active)return base.openPrint();
  const f=currentFloor(),d=session.model.drawings.get(state.floorId);
  if(!f||!d){toast('출력할 도면을 선택해 주세요.');return;}
  const printView={...f,layers:C.layersFor(session.model,d,{print:true})};
  $('#printRoot').innerHTML=`<div class="printPage"><div class="printHeader"><div class="printTitle">${esc(currentBuilding().name)} · ${esc(drawingLabel(d))}</div><div class="printMeta">PPKG 도면 · v${VERSION} Build ${BUILD}</div></div><div class="printMap"><svg viewBox="0 0 1000 700">${R.markup(printView,{labels:roomLabelPrefs,links:linksFor(f)})}${window.FacilityFaci?.active?window.FacilityFaci.extraMarkup(f)+window.FacilityOps.printable(f):''}</svg></div><div class="printFooter">시설관리 조회용 · 원본 좌표 mm / 면적 ㎡</div></div>`;
  $('#dynamicPrintStyle').textContent='@page{size:A4 landscape;margin:0}';
  openModal('도면 출력','<p>현재 도면을 A4 가로로 인쇄하거나 PDF로 저장합니다.</p>','<button class="btn" id="ppkgPrintCancel">취소</button><button class="btn primary" id="ppkgPrintConfirm">인쇄 / PDF 저장</button>');
  $('#ppkgPrintCancel').onclick=closeModal;$('#ppkgPrintConfirm').onclick=()=>{closeModal();window.print();};
};
renderMobileMenu=function(){if(!active||window.FacilityFaci?.active)return base.renderMobileMenu();$('#mobileMenu').innerHTML='<div class="panelSection"><b>PPKG 도면 조회</b><p class="smallText">정보 패널에서 건물·도면 선택, 표시와 설정을 사용할 수 있습니다.</p><button class="btn fullBtn" id="ppkgMobilePanel">정보 패널 열기</button></div>';$('#ppkgMobilePanel').onclick=()=>{closeMobileMenu();setPanelCollapsed(false);applySidePanelTab('query');};};
syncBuild17DataUi=function(){base.syncBuild17DataUi();sync();};
resetDataConnection=function(...args){const result=base.resetDataConnection(...args);sync();if(active){populateSelectors();renderAll();}return result;};
for(const name of ['handleSecureButton','handleAdminButton']){
  const run=base[name];
  if(name==='handleSecureButton')handleSecureButton=function(){if(!state.container){toast('시설 데이터를 연결한 뒤 잠금정보를 확인할 수 있습니다.');return;}return run();};
  else handleAdminButton=function(){if(!state.container){toast('시설 데이터를 연결한 뒤 관리자 인증을 사용할 수 있습니다.');return;}return run();};
}
const editingGuard=fn=>function(...args){if(active&&!window.FacilityFaci?.active){toast('시설관리 수정은 FACI 문서에서 진행해 주세요.');return;}return fn(...args);};
openFacmapPicker=editingGuard(base.openFacmapPicker);readFacmapFile=editingGuard(base.readFacmapFile);beginRoomEdit=editingGuard(base.beginRoomEdit);openRoomEditor=editingGuard(base.openRoomEditor);openConstructionModal=editingGuard(base.openConstructionModal);openEquipmentModal=editingGuard(base.openEquipmentModal);
cachedFacilityDataReady=async function(){if(active)return ppkgCacheReady&&!!(await localGet(CACHE_KEY))?.sources?.length;return base.cachedFacilityDataReady();};
refreshOfflineReadyUi=async function(...args){const r=await base.refreshOfflineReadyUi(...args);if(active){const el=$('#offlineDataState'),label=window.FacilityFaci?.active?'FACI 문서':'도면 원본';el.textContent=label+(el.classList.contains('ready')?' 준비됨':' 준비 필요');}return r;};
prepareOfflineUse=async function(){
  if(session){
    try{await localPut(CACHE_KEY,{sources:session.sources});ppkgCacheReady=true;}
    catch{toast('PPKG 조회 원본을 로컬에 보관하지 못했습니다.');return;}
  }
  return base.prepareOfflineUse();
};
// The cache contains original PPKG sources only. It is neither a new management file nor a FACI format.
$('#ppkgInput').onchange=e=>importFiles([...e.currentTarget.files]);
for(const id of ['openPpkgBtn','ppkgImportBtn'])$('#'+id).onclick=()=>$('#ppkgInput').click();
$('#ppkgReturnBtn').onclick=()=>active?showLegacy():activate();
$('#searchBtn').onclick=$('#floatingSearchBtn').onclick=openSearch;$('#sideSearchBtn').onclick=openSearch;$('#floatingPrintBtn').onclick=openPrint;$('#settingsPrintBtn').onclick=openPrint;$('#floatingSecureBtn').onclick=handleSecureButton;$('#sideAdminBtn').onclick=handleAdminButton;$('#facmapImportBtn').onclick=openFacmapPicker;$('#offlinePrepareBtn').onclick=prepareOfflineUse;
sync();
localGet(CACHE_KEY).then(async cached=>{
  if(!cached?.sources?.length||session)return;
  try{await window.FacilityFaciDrawings.verifySources(cached.sources);if(session)return;session={sources:cached.sources,model:C.makeModel(cached.sources)};ppkgCacheReady=true;sync();if(!(await localGet(LOCAL_ACTIVE_KEY))?.text)activate();}
  catch{$('#ppkgImportError').textContent='보관한 PPKG를 읽지 못했습니다. 원본 파일을 다시 열어 주세요.';}
}).catch(()=>{});
window.FacilityPpkgViewer={importFiles,showLegacy,activate,getView:viewFor,
 setSources(sources,operations){replaceView(sources,C.makeModel(sources,operations));},
 replaceView,drawingLabel,
 setViewAdapter(adapter){viewAdapter=adapter;viewCache=new Map();},
 get sources(){return session?.sources||[];},get active(){return active;},get model(){return session?.model;}};
})();
