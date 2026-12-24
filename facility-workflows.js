/* Document-local workflows. Read-only views never substitute today's allocation for missing history. */
(function(){
'use strict';
const O=FacilityOps,X=Facilities,P=FacilityPpkg,V=FacilityPpkgViewer,F=FacilityFaciCore,T=FacilityTable,R=FacilityPpkgRender;
const {dialog,bind,grid,button,note,select,check,admin,val,guard,commit,db}=O,{assert}=X,esc=R.esc;
const by=id=>document.getElementById(id);
const text=v=>v===true?'사용':v===false?'미사용':String(v??'')||'—';
const file=(id,label,accept)=>'<label class="opField">'+label+'<input type="file" id="'+id+'" accept="'+accept+'"></label>';
function context(){
 const pub=state.pub,model=V.model,identity=state.identity?.id;
 return ()=>{guard();assert(pub===state.pub&&model===V.model&&identity===state.identity?.id,'문서 또는 계정이 바뀌었습니다. 다시 시작하세요.')};
}
const roomTitle=r=>{
 const space=V.model.spaces.get(r.spaceUuid),d=space?.drawing;
 return [V.model.buildings.find(b=>b.id===d?.buildingId)?.name,d?.source.name,r.no,r.name||space?.object.name,r.roomCode,r.spaceUuid.slice(-8)].filter(Boolean).join(' · ');
};
function tableInput(qr=false){
 guard();const live=context();
 dialog(qr?'소화기 점검 가져오기':'호실대장 가져오기',file('tableFile','Excel 또는 UTF-8 CSV'+(qr?' · JSON도 가능':''),'.xlsx,.csv,.tsv'+(qr?',.json':''))+
 note(qr?'eventId, qr, date (YYYY-MM-DD), status 열을 사용합니다. 상태는 사용, 점검 필요, 수리 중입니다.':'호실코드와 호실명 열이 필요합니다. 코드 앞의 0은 텍스트로 저장하세요. 빈칸은 기존 값을 유지합니다.')+
 (qr?textareaField('또는 점검 JSON 배열','opJson'):'')+'<div id="sheet"></div>',button('readTable','검토하기',true));
 let sheets;
 bind('readTable',async()=>{
  const input=by('tableFile'),src=input.files[0];
  if(qr&&!src){live();return checks(JSON.parse(val('opJson')),live)}
  assert(src,'파일을 선택하세요.');
  if(qr&&/\.json$/i.test(src.name)){
   assert(src.size<=2e6,'2 MB 이하 JSON을 선택하세요.');const rows=JSON.parse(await src.text());
   if(by('tableFile')===input&&input.files[0]===src){live();checks(rows,live)}return;
  }
  if(!sheets){
   const loaded=await T.read(src);live();if(by('tableFile')!==input||input.files[0]!==src)return;
   sheets=loaded;
   if(sheets.length>1){by('sheet').innerHTML=select('sheetIndex','시트',sheets.map((s,i)=>[String(i),s.name]));return}
  }
  live();const rows=T.parse(sheets[Number(by('sheetIndex')?.value||0)].rows,qr);
  if(qr)checks(rows,live);else ledger(rows,live);
 });
 by('tableFile').onchange=()=>{sheets=null;by('sheet').replaceChildren()};
}
function checks(rows,live){
 assert(Array.isArray(rows)&&rows.length<=10000,'점검 배열을 확인하세요.');
 const test=F.clone(db());X.importChecks(test,V.model,rows);
 const count=test.events.length-db().events.length;
 dialog('점검 기록 확인',note('새 기록 '+count+'건 · 이미 반영 '+(rows.length-count)+'건')+rows.slice(0,50).map(r=>note([r.date,r.qr,r.status].join(' · '))).join('')+(rows.length>50?note('앞 50건 표시'):''),
 button('qrAgain','다시 선택')+(count?button('opImport',count+'건 반영',true):''));
 bind('qrAgain',()=>tableInput(true));
 bind('opImport',()=>{live();commit('QR 점검',n=>X.importChecks(n,V.model,rows));renderMap();O.listAssets()});
}
function ledger(rows,live,inherit=false){
 const rooms=state.pub.spaces.filter(r=>V.model.spaces.get(r.spaceUuid)?.drawing.operational);
 assert(rooms.length,'먼저 운영 도면의 공간을 준비하세요.');
 const staged=new Map(),used=new Set();
 dialog(inherit?'이전 공간 정보 검토':'호실대장 · 공간 연결',
 select('rowIndex',inherit?'이전 공간':'대장 '+rows.length+'행',rows.map(({building,patch},i)=>[String(i),[i+1,building,patch.roomCode,patch.name].filter(Boolean).join(' · ')]))+
 select('targetRoom','연결할 운영 공간',[['','직접 선택하세요'],...rooms.map(r=>[r.id,roomTitle(r)])])+
 '<div class="diffRow diffHead"><span></span><span>항목</span><span>현재</span><span>선택 시</span></div><div id="diff"></div>'+note('선택한 값만 적용합니다. 실제 호실 번호, 도면 면적, 출입정보와 자산 위치는 유지합니다.')+
 button('stageRow','검토 목록에 추가')+'<div id="reviewRows"></div>',button('applyTable','선택 항목 적용',true));
 document.querySelector('.opDialog').canLeave=()=>!staged.size||confirm('반영하지 않은 검토 목록을 닫을까요?');
 const row=()=>rows[+val('rowIndex')],target=()=>rooms.find(r=>r.id===val('targetRoom'));
 function refresh(){
  const r=target(),item=row();by('opError').textContent='';
  by('stageRow').disabled=!r||staged.has(item)||used.has(r?.id);
  by('applyTable').disabled=!staged.size;
  by('diff').innerHTML=Object.entries(item.patch).map(([k,v])=>{
   const same=r?.[k]===v;
   return '<label class="diffRow"><input type="checkbox" id="take-'+k+'" '+(same||!r?'disabled':r[k]==null||r[k]===''?'checked':'')+'><span>'+T.labels[k]+'</span><span>'+esc(text(r?.[k]))+'</span><span>→ '+esc(text(v))+'</span></label>';
  }).join('');
  by('applyTable').textContent=staged.size?staged.size+'건 적용':'선택 항목 적용';
  by('reviewRows').innerHTML=(staged.size?'<h3>반영 대기 '+staged.size+'건</h3>':'')+[...staged].map(([item,{r,patch}],i)=>'<div class="opItem"><span>'+esc([item.building,item.patch.roomCode,item.patch.name].filter(Boolean).join(' · '))+' → '+esc(roomTitle(r))+' ('+Object.keys(patch).length+'개)</span>'+button('undoRow'+i,'제외')+'</div>').join('');
  [...staged].forEach(([item,{r}],i)=>bind('undoRow'+i,()=>{staged.delete(item);used.delete(r.id);refresh()}));
 }
 by('rowIndex').onchange=()=>{by('targetRoom').value='';refresh()};by('targetRoom').onchange=refresh;
 bind('stageRow',()=>{
  live();const r=target(),item=row();
  assert(r&&!staged.has(item)&&!used.has(r.id),'이미 검토한 행 또는 공간입니다.');
  const patch=Object.fromEntries(Object.entries(item.patch).filter(([k])=>by('take-'+k).checked));
  assert(Object.keys(patch).length,'반영할 항목을 선택하세요.');
  if('areaM2' in patch||'areaPyeong' in patch)patch.areaSource=inherit?'이전 공간':'호실대장';
  staged.set(item,{r,patch,before:F.canonical(r)});used.add(r.id);
  by('rowIndex').selectedIndex=Math.max(0,rows.findIndex(x=>!staged.has(x)));by('rowIndex').onchange();
 });
 bind('applyTable',()=>{
  live();assert(staged.size,'먼저 대상 공간을 선택하세요.');
  const title=inherit?'이전 공간 정보 반영':'호실대장 반영';
  if(!confirm(staged.size+'개 공간에 선택한 항목만 적용하고 이력에 남길까요?'))return;
  const updates=commit(title,n=>[...staged].map(([item,{r,patch,before}])=>{
   assert(state.pub.spaces.includes(r)&&F.canonical(r)===before,'업무정보가 바뀌었습니다. 다시 확인하세요.');
   return [r,X.allocate(n,r,patch,{note:title+' · '+(item.source||[item.building,item.patch.roomCode].join(' '))})];
  }));
  for(const [r,values] of updates)Object.assign(r,values);
  closeModal();renderAll();toast(title+' · '+updates.length+'건');
 });refresh();
}
function review(){
 guard();
 const old=state.pub.spaces.filter(r=>!V.model.spaces.get(r.spaceUuid)?.drawing.operational);
 const rows=old.map(r=>({building:roomTitle(r),source:r.spaceUuid,patch:Object.fromEntries(Object.keys(T.labels).filter(k=>r[k]!=null&&r[k]!=='').map(k=>[k,r[k]]))})).filter(row=>Object.keys(row.patch).length);
 const issues=db().assets.filter(X.active).map(a=>{
  const d=[...V.model.drawings.values()].find(d=>d.operational&&X.belongs(a,d));
  return {a,reason:d?X.collision(d,a.position,V.model):'이전 도면'};
 }).filter(o=>o.reason);
 const active=V.model.drawings.get(state.floorId);
 const describe=ids=>ids.map(id=>state.pub.spaces.find(r=>r.spaceUuid===id)?.name||V.model.spaces.get(id)?.object.name||id).join(', ');
 dialog('도면 변경 후 검토',note('기존 관리정보 '+old.length+'실 보존 · 복사 가능한 공간 '+rows.length+'실')+
 (active?.lineage||[]).map(l=>note(describe(l.parents)+' → '+describe(l.children))).join('')+
 (rows.length?button('useOld','이전 공간에서 항목 선택'):'')+'<h3>위치 확인 '+issues.length+'건</h3>'+
 note('이동할 운영 도면을 먼저 연 다음, 자산을 선택해 위치를 다시 지정하세요.')+
 issues.map(({a,reason},i)=>button('rebind'+i,a.name+' · '+reason)).join(''));
 bind('useOld',()=>ledger(rows,context(),true));issues.forEach(({a},i)=>bind('rebind'+i,()=>O.assetDetail(a.id)));
}
function historical(date,el){
 const h=X.at(db(),date),levels=FacilityFaciDrawings.buildingAt(state.container,V.model,state.buildingId,date).filter(l=>l.drawing);
 el.innerHTML=levels.length?select('pastDrawing','승인 이력이 있는 도면',levels.map((l,i)=>[String(i),l.drawing.source.name+' · '+l.date]))+'<div id="pastView"></div>':note('이 건물에 해당 날짜의 승인 도면이 없습니다.');
 if(!levels.length)return;
 const show=()=>{
  const d=levels[+val('pastDrawing')].drawing,f=P.view(V.model,d);
  for(const r of f.rooms){
   const a=h.allocation.get(r.spaceUuid);r.name=a?[a.no,a.name||r.name,a.department,a.inUse===false?'미사용':''].filter(Boolean).join(' · '):r.name;
  }
  const assets=h.assets.filter(a=>X.active(a)&&X.belongs(a,d)&&!X.collision(d,a.position,V.model));
  by('pastView').innerHTML='<svg class="pastMap" viewBox="0 0 1000 700" role="img" aria-label="기준일 운영 도면">'+R.markup(f,{labels:{roomName:true,size:'large'}})+assets.map(a=>{
   const q=P.transform(f.matrix,a.position);return O.marker(a,[q.x,q.y],false,true);
  }).join('')+'</svg>'+note('배정 기록이 없는 공간은 원도면 명칭으로 표시합니다. 심벌 색은 현재 레이어 기준입니다.');
 };
 by('pastDrawing').onchange=show;show();
}
function attachment(a){
 const items=(db().files||[]).filter(t=>t.asset===a.id),editable=admin()&&X.active(a)&&db().layers.find(l=>l.id===a.layer)?.editable;
 dialog('첨부 자료 · '+a.name,note('파일 소지자가 열람할 수 있습니다. 출입정보와 민감한 자료는 첨부하지 마세요.')+
 items.map((t,i)=>'<div class="opItem">'+esc(t.name)+' · '+Math.ceil(t.size/1024)+' KB'+button('download'+i,'내려받기')+'</div>').join('')+
 (editable?file('attachInput','JPEG · PNG · PDF 한 개 3 MB, 문서 합계 12 MB','.jpg,.jpeg,.png,.pdf'):''),button('returnAsset','자산으로')+(editable?button('attachSave','첨부',true):''));
 bind('returnAsset',()=>O.assetDetail(a.id));
 items.forEach((t,i)=>bind('download'+i,()=>{
  const link=document.createElement('a');link.href=t.data;link.download=t.name;link.click();
 }));
 bind('attachSave',async()=>{
  const live=context(),input=by('attachInput'),src=input.files[0];
  assert(src?.size&&src.size<=3e6,'3 MB 이하 파일을 선택하세요.');
  const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('파일 읽기 실패'));reader.readAsDataURL(src)});
  if(input!==by('attachInput')||input.files[0]!==src)return;live();
  commit('자산 첨부',n=>{
   const target=n.assets.find(z=>z.id===a.id);
   assert(target&&X.active(target)&&n.layers.find(l=>l.id===target.layer)?.editable,'편집 가능한 자산을 확인하세요.');
   (n.files??=[]).push({id:crypto.randomUUID(),asset:a.id,name:src.name,size:src.size,data});
   X.log(n,'asset',a.id,'자료 첨부',{},{note:src.name});
  });attachment(a);
 });
}
function campus(edit=false){
 const buildings=V.model.buildings,layout=F.clone(db().campus||[]),live=context();
 if(edit)live();
 const options=buildings.map(b=>[b.id,b.name]);
 dialog(edit?'캠퍼스 배치 편집':'캠퍼스 배치',note('상대 위치를 표시하는 약도입니다. 실제 거리와 방향은 현장에서 확인하세요.')+
 select('campusBuilding','건물',options,state.buildingId)+
 (edit?grid(field('왼쪽에서 (%)','mapX','','number')+field('위에서 (%)','mapY','','number'))+note('약도를 누르거나 숫자를 입력하세요. 각 건물의 위치를 정한 후 한 번에 저장합니다.')+button('mapClear','선택 위치 지우기'):'<div id="campusFloors"></div>')+
 '<div id="campusMap"></div><div id="mapMissing"></div>',
 edit?button('campusSave','배치 저장',true):(admin()?button('campusEdit','편집'):'')+button('campusOpen','도면 열기',true));
 let changed=false;document.querySelector('.opDialog').canLeave=()=>!changed||confirm('저장하지 않은 건물 위치를 닫을까요?');
 const current=()=>buildings.find(b=>b.id===val('campusBuilding'));
 function paint(){
  by('campusMap').innerHTML=layout.map(({id,x,y})=>{
   const b=buildings.find(b=>b.id===id);
   return b?'<button type="button" class="btn mapPin" data-pin="'+esc(id)+'" aria-pressed="'+(id===current().id)+'" style="left:clamp(min(22%,72px),'+x+'%,100% - min(22%,72px));top:clamp(23px,'+y+'%,100% - 23px)">'+esc(b.name)+'</button>':'';
  }).join('');
  const missing=buildings.filter(b=>!layout.some(p=>p.id===b.id));
  by('mapMissing').innerHTML=missing.length?note('미배치 · '+missing.map(b=>b.name).join(', ')):'';
  by('campusMap').hidden=!layout.length&&!edit;
  for(const b of document.querySelectorAll('[data-pin]'))b.onclick=()=>{by('campusBuilding').value=b.dataset.pin;update()};
 }
 function update(){
  const b=current(),pos=layout.find(p=>p.id===b.id);
  if(edit){by('mapX').value=pos?.x??'';by('mapY').value=pos?.y??''}
  else{
   const drawings=b.drawings.filter(d=>d.operational);
   by('campusFloors').innerHTML=drawings.length?select('campusFloor','운영 도면',drawings.map(d=>[d.id,V.getView(d.id).label]),state.floorId):note('승인된 운영 도면이 없습니다.');
   by('campusOpen').disabled=!drawings.length;
  }
  paint();
 }
 by('campusBuilding').onchange=update;update();
 bind('campusEdit',()=>campus(true));
 bind('campusOpen',()=>{
  assert(!state.roomEditDraft,'현재 편집을 마쳐 주세요.');
  const id=val('campusFloor');state.buildingId=current().id;closeModal();changeFloor(id);populateSelectors();
 });
 if(!edit)return;
 function clear(){changed=true;const i=layout.findIndex(p=>p.id===current().id);if(i>=0)layout.splice(i,1)}
 function locate(){
  const x=by('mapX').valueAsNumber,y=by('mapY').valueAsNumber;
  assert([x,y].every(n=>n>=0&&n<=100),'위치 두 값을 0~100 사이로 입력하세요.');
  clear();layout.push({id:current().id,x,y});paint();by('opError').textContent='';
 }
 by('mapX').onchange=by('mapY').onchange=()=>{try{locate()}catch(e){O.fail(e)}};
 by('campusMap').onclick=e=>{
  if(e.target!==by('campusMap'))return;
  const rect=e.target.getBoundingClientRect();
  by('mapX').value=Math.round((e.clientX-rect.x)*100/rect.width);
  by('mapY').value=Math.round((e.clientY-rect.y)*100/rect.height);locate();
 };
 bind('mapClear',()=>{clear();update()});
 bind('campusSave',()=>{live();if(val('mapX')||val('mapY'))locate();commit('캠퍼스 배치',n=>n.campus=layout);campus()});
}
function backup(){
 const live=context();live();
 dialog('FACI 백업 확인',file('backupFile','현재 문서의 백업 파일','.faci')+note('복원 전 파일 구조와 무결성, 문서 ID를 확인합니다. 보호정보의 복호화와 최신 여부는 별도로 확인하세요.')+'<div id="backupResult"></div>',button('backupCheck','파일 검증',true));
 bind('backupCheck',async()=>{
  const input=by('backupFile'),src=input.files[0];assert(src,'파일을 선택하세요.');
  by('backupResult').replaceChildren();
  const raw=await src.text(),doc=JSON.parse(raw);await F.validate(doc);live();
  if(input!==by('backupFile')||src!==input.files[0])return;
  assert(doc.id===state.container.id,'현재 FACI와 다른 문서입니다. 별도로 열어 확인하세요.');
  by('backupResult').innerHTML=note('검증 완료 · 현재 r'+state.container.revision+' → 백업 r'+doc.revision+' · 공간 '+doc.public.spaces.length+'개 · 자산 '+(doc.public.operations?.assets?.length||0)+'개')+note('이전 계정과 권한도 함께 복원됩니다. 기존 파일은 별도로 보관하세요.')+button('restoreChecked','백업으로 열기');
  bind('restoreChecked',async()=>{live();assert(src===input.files[0],'다시 검증하세요.');if(confirm('이 기기의 작업본을 백업으로 전환할까요?')){closeModal();await FacilityFaci.loadText(raw,src.name)}});
 });
 by('backupFile').onchange=()=>by('backupResult').replaceChildren();
}
bind('opLedger',()=>tableInput());bind('opReview',review);bind('opCampus',()=>campus());bind('opBackup',backup);
window.FacilityWorkflows={tableInput,historical,attachment,context,ledger,checks};
})();

/* Side panel controls share one keyboard model and one theme preference. */
(function(){
 const by=id=>document.getElementById(id);
 for(const tab of document.querySelectorAll('.sideNavTab')){
  const id=tab.dataset.sideTab,content=document.querySelector('[data-side-pane="'+id+'"]');
  tab.id='tab-'+id;content.id='pane-'+id;
  tab.setAttribute('aria-controls',content.id);content.setAttribute('role','tabpanel');content.setAttribute('aria-labelledby',tab.id);
 }
 for(const group of [by('opModes'),document.querySelector('.sideNavTabs')]){
  group.addEventListener('keydown',e=>{
   const list=[...group.querySelectorAll('button')].filter(b=>!b.disabled&&b.getClientRects().length);
   const i=list.indexOf(e.target),next={ArrowLeft:i-1,ArrowRight:i+1,ArrowDown:i+1,ArrowUp:i-1,Home:0,End:list.length-1}[e.key];
   if(i===-1||next==null)return;
   e.preventDefault();e.stopPropagation();const target=list[(next+list.length)%list.length];target.click();target.focus();
  });
 }
 const mode=by('accentMode'),picker=by('accentValue'),root=document.documentElement;
 try{
  const saved=JSON.parse(localStorage.getItem('fm.accent')||'{}');
  if(['system','custom','default'].includes(saved.mode))mode.value=saved.mode;
  if(/^#[0-9a-f]{6}$/i.test(saved.color))picker.value=saved.color;
 }catch{}
 function luminance(rgb){return rgb.map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((v,c,i)=>v+c*[.2126,.7152,.0722][i],0)}
 function accent(){
  picker.hidden=mode.value!=='custom';
  const s=root.style;
  for(const k of ['accent','accentStrong','accentSoft','primary-bg','primary-text','drawing-select','drawing-select-stroke'])s.removeProperty('--'+k);
  if(mode.value==='default')return;
  let rgb=picker.value.slice(1).match(/../g).map(x=>parseInt(x,16));
  if(mode.value==='system'){
   if(!CSS.supports('color','AccentColor'))return;
   const probe=document.createElement('span');probe.style.color='AccentColor';root.append(probe);
   const sample=getComputedStyle(probe).color;probe.remove();
   if(!sample.startsWith('rgb('))return;
   rgb=sample.match(/\d+/g).slice(0,3).map(Number);
  }
  const dark=root.dataset.theme!=='light';
  for(let i=0;i<24&&(dark?luminance(rgb)<.37:luminance(rgb)>.13);i++)rgb=rgb.map(v=>Math.round(v*.88+(dark?30.6:0)));
  const color='rgb('+rgb.join(',')+')';
  for(const key of ['accent','accentStrong','primary-bg','drawing-select-stroke'])s.setProperty('--'+key,color);
  s.setProperty('--primary-text',dark?'#101010':'white');
  for(const key of ['accentSoft','drawing-select'])s.setProperty('--'+key,'rgba('+rgb.join(',')+',.16)');
 }
 window.applyFacilityAccent=accent;
 picker.oninput=accent;
 mode.onchange=picker.onchange=()=>{accent();try{localStorage.setItem('fm.accent',JSON.stringify({mode:mode.value,color:picker.value}))}catch{toast('강조색은 이 화면에만 적용됩니다.')}};
 accent();
})();
