/* Workbench integration. All new public mutations go through a validated draft. */
(function(){
'use strict';
const S=FacilitySpatial,X=Facilities,P=FacilityPpkg,V=FacilityPpkgViewer,F=FacilityFaciCore,A=FacilityFaci,esc=FacilityPpkgRender.esc;
const by=id=>document.getElementById(id),val=id=>by(id).value.trim(),num=id=>val(id)===''?null:Number(val(id));
const button=(id,label,primary=false)=>`<button type="button" class="btn ${primary?'primary':''}" id="${esc(id)}">${esc(label)}</button>`;
const select=(id,label,list,current)=>`<label class="opField">${esc(label)}<select id="${esc(id)}">${list.map(v=>{const [key,name]=Array.isArray(v)?v:[v,v];return `<option value="${esc(key)}" ${key===current?'selected':''}>${esc(name)}</option>`}).join('')}</select></label>`;
const check=(id,label,checked)=>`<label class="opCheck"><input type="checkbox" id="${esc(id)}" ${checked?'checked':''}>${esc(label)}</label>`;
const grid=s=>`<div class="opGrid">${s}</div>`,note=s=>`<p class="smallText muted">${esc(s)}</p>`;
const base=X.initial(),db=()=>state.pub?.operations||base,draw=()=>V.active&&V.model?.drawings.get(state.floorId);
const admin=()=>A.active&&state.role==='admin',can=()=>admin()&&draw()?.operational;
function guard(){X.assert(admin()&&!state.roomEditDraft&&!A.busy,'먼저 관리자 수정 모드에서 현재 편집과 저장을 마쳐 주세요.')}
function commit(title,fn){
 guard();const next=F.clone(db()),result=fn(next);X.validate(next,V.model);
 state.pub.operations=next;state.undo=[];state.redo=[];logChange('시설 운영',title);setDirty();return result;
}
function fail(e){const el=by('opError');if(el){el.textContent=e.message;el.scrollIntoView({block:'nearest'})}else toast(e.message)}
function bind(id,fn){const el=by(id);if(!el)return;el.onclick=async e=>{try{el.disabled=true;if(by('opError'))by('opError').textContent='';await fn(e)}catch(err){fail(err)}finally{el.disabled=false}}}
function dialog(title,body,foot=''){
 const origin=$('#modalHost .modal')?.returnTo||document.activeElement;by('toastHost').replaceChildren();
 openModal(title,body+'<div id="opError" role="alert"></div>',foot+button('opClose','닫기'));
 const box=$('#modalHost .modal');box.classList.add('opDialog');box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',title);
 box.returnTo=origin;
 const leave=()=>{if(box.canLeave&&!box.canLeave())return;closeModal();origin?.focus()};box.parentNode.addEventListener('pointerdown',e=>{if(e.target===box.parentNode){e.stopImmediatePropagation();leave()}},{capture:true});bind('opClose',leave);box.querySelector('.modalClose').onclick=leave;
 box.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.stopPropagation();leave()}
  if(e.key==='Tab'){
   const list=[...box.querySelectorAll('input,button,textarea,select,summary,a')].filter(b=>!b.disabled&&b.getClientRects().length);
   if(e.shiftKey&&document.activeElement===list[0]){e.preventDefault();list.at(-1)?.focus()}
   if(!e.shiftKey&&document.activeElement===list.at(-1)){e.preventDefault();list[0]?.focus()}
  }
 });
 box.querySelector('.modalClose').focus();
}
const svg=by('floorSvg'),modes=[['flat','2D'],['one','입체'],['stack','적층'],['explode','분리'],['overlay','겹침']];
const home=()=>({yaw:17,pitch:52,zoom:1,x:0,y:0,perspective:false,walls:'real',gap:6000,opacity:40,ceiling:false});
let onPlane=null,camera=home(),mode='flat',focusId='',pick=null,drag=null,pair='',documentRef=null;
const hidden=new Map(),layer=a=>db().layers.find(l=>l.id===a.layer);
const visible=a=>hidden.get(a.layer)??layer(a)?.visible;
document.addEventListener('click',e=>{
 if(A.active&&!state.roomEditDraft&&e.target.closest('[data-more-assets]')){
  state.detailTab='assets';renderDetails();return;
 }
 const button=e.target.closest('[data-room-asset]');
 if(button&&A.active&&!state.roomEditDraft)assetDetail(button.dataset.roomAsset);
});
function marker(a,[x,y],chosen=false,print=false){
 const l=layer(a);return `<g class="opMarker" transform="translate(${x} ${y}) rotate(${-a.position.angle})" ${print||!l.selectable?'pointer-events="none"':`data-asset="${esc(a.id)}" role="button" tabindex="0" aria-label="${esc(a.name)}"`}><title>${esc(a.name)} · ${esc(a.status)}</title><circle r="${chosen?11:9}" fill="${l.color}" stroke="${chosen?'var(--accent)':'white'}" stroke-width="${chosen?3:1}"/><path d="M-3 -8 L0 -13 L3 -8" fill="${l.color}"/><text text-anchor="middle" y="3.6" font-size="10" font-weight="700" fill="white">${X.catalog[a.type]}</text></g>`;
}
const sceneBar=document.createElement('div');sceneBar.id='sceneBar';$('.mapArea').append(sceneBar);
const others=()=>S.peers(db(),draw(),currentBuilding().drawings,A.active);
// A retained position on a revised floor is not evidence of a valid placement.
function mapped(a,d){
 return X.active(a)&&X.belongs(a,d)&&(a.position.reference===d.id||!X.collision(d,a.position,V.model));
}
function printable(f){
 const d=V.model?.drawings.get(f.id);
 if(!d?.operational)return '';
 return db().assets.filter(a=>mapped(a,d)&&visible(a)).map(a=>{const q=P.transform(f.matrix,a.position);return marker(a,[q.x,q.y],false,true)}).join('');
}
function controls(){
 window.FMBackup?.resetTarget();window.FacilityAdmin?.status();const d=draw();
 by('planDesk').hidden=!d;
 by('opAuto').disabled=by('opField').disabled=!admin();
 by('opRegister').disabled=!admin()||state.identity?.id!==state.container?.crypto?.ownerId;
 by('opCampus').disabled=!d;by('opBackup').disabled=!admin();
 by('opReview').disabled=by('opLedger').disabled=!d||!admin();
 const hints=by('spatialHint');
 hints.textContent=!d?'':S.resolve(db(),d).conflict?'보정 충돌 · 관리 → 층 배치에서 검토하세요.':!S.group(db(),d)?'공통 기준점 미지정 · '+(admin()?'관리 → 층 배치에서 지정하세요.':'다른 층과 비교하려면 기준점이 필요합니다.'):!others().length&&currentBuilding().drawings.length>1?'같은 좌표계에서 비교할 다른 운영 층이 없습니다.':'';
 hints.hidden=!hints.textContent;
 by('opModes').hidden=!d;by('opLinks').hidden=!A.active;by('opSettings').hidden=!A.active;by('opIssue').disabled=!admin()||state.identity?.id!==state.container?.crypto?.ownerId;by('opStore').disabled=by('opAdmin').disabled=!admin();by('opAlign').disabled=by('opAdd').disabled=!can();
 for(const el of document.querySelectorAll('[data-viewmode]')){
  const active=el.dataset.viewmode===mode;el.setAttribute('aria-checked',active);el.tabIndex=active?0:-1;el.disabled=!!d&&['overlay','explode','stack'].includes(el.dataset.viewmode)&&!others().length;
 }
 sceneBar.hidden=!d||mode==='flat'&&!pick;if(sceneBar.hidden)return;
 if(pick){if(pick.bar===sceneBar.firstChild&&pick.bar)return;sceneBar.innerHTML=`<span>${esc(pick.hint)}</span>${button('opStop','취소')}`;pick.bar=sceneBar.firstChild;bind('opStop',()=>cancelPick());return}
 if(mode==='overlay'&&!others().some(x=>x.id===pair))pair=others()[0]?.id||'';
 const drawings=[d,...(mode==='one'?[]:others())],l=X.layout(db(),d);
 const key=JSON.stringify([mode,d.id,pair,drawings.map(x=>x.id),l,db().previews,camera.perspective,camera.ceiling,camera.railPreview]);
 if(sceneBar.dataset.key===key&&by('opFit'))return;
 sceneBar.dataset.key=key;
 const origin=drawings.some(x=>X.layout(db(),x).z==null)&&mode!=='one'&&mode!=='overlay'?'표시용 적층 순서 · 기준고 미지정':`기준고 ${l.z??'—'} mm · ${l.zSource}`;
 sceneBar.innerHTML=`<div class="opRow">${button('opFlat','2D') }${button('opFit','맞춤')}${button('opProjection','원근')}${button('opTop','위에서')}${drawings.some(x=>x.source.spatial?.ceiling)?button('opCeiling','천장'):''}${mode==='one'&&(d.source.objects.some(o=>o.stairLink)||PlanReview.plans(db(),d).length)?button('railPreview','난간 예시'):''}${select('opWalls','벽체',[['real','높이 적용'],['low','낮게'],['transparent','투명']],camera.walls)}${mode==='explode'?'<label>간격 <input aria-label="층간 추가 간격" id="opGap" type="range" min="0" max="25000" step="500" value="'+camera.gap+'"><output id="gapValue" for="opGap">'+camera.gap+' mm</output></label>':''}${mode==='overlay'?select('opPair','비교',others().map(o=>[o.id,X.layout(db(),o).label||o.source.name]),pair)+'<label>비교 농도<input id="pairOpacity" type="range" min="10" max="90" step="5" value="'+camera.opacity+'"></label>':''}</div><div class="opHint">${esc([l.label,origin].filter(Boolean).join(" · "))} · 층고 ${l.height} mm (${l.heightSource}) · 끌어 회전 / Shift 또는 두 손가락 이동</div>${mode==='overlay'?'<output id="opCompare" aria-live="polite">두 도면에서 같은 위치를 비교하려면 지점을 선택하세요.</output>':''}`;
 if(by('railPreview')){
  by('railPreview').setAttribute('aria-pressed',!!camera.railPreview);
  bind('railPreview',()=>{camera.railPreview=!camera.railPreview;renderMap()});
 }
 if(by('opCeiling'))by('opCeiling').setAttribute('aria-pressed',camera.ceiling);
 bind('opCeiling',()=>{camera.ceiling=!camera.ceiling;renderMap()});
 bind('opTop',()=>{Object.assign(camera,{yaw:0,pitch:90,perspective:false,x:0,y:0,zoom:1});renderMap()});
 if(by('pairOpacity'))by('pairOpacity').oninput=e=>{camera.opacity=+e.target.value;schedule()};
 by('opProjection').setAttribute('aria-pressed',camera.perspective);
 bind('opFlat',()=>setMode('flat'));bind('opFit',()=>{camera=home();sceneBar.dataset.key='';renderMap()});bind('opProjection',()=>{camera.perspective=!camera.perspective;renderMap()});
 by('opWalls').onchange=e=>{camera.walls=e.target.value;renderMap()};
 if(by('opGap'))by('opGap').oninput=e=>{camera.gap=+e.target.value;by('gapValue').textContent=camera.gap+' mm';schedule()};
 if(by('opPair'))by('opPair').onchange=e=>{pair=e.target.value;renderMap()};
}
function setMode(next){if(pick&&!confirm('진행 중인 위치 지정을 취소할까요?'))return;touches.clear();pinch=drag=pick=null;mode=next;sceneBar.dataset.key='';renderMap()}
function cancelPick(){pick=null;renderMap()}
function choose(hint,fn,overlay=''){
 guard();X.assert(can(),'운영 도면에서 선택하세요.');closeModal();mode='flat';pick={hint,fn,overlay,doc:A.documentId,drawing:state.floorId};renderMap();
}
function reset(){touches.clear();pinch=null;pick=drag=null;focusId=pair='';hidden.clear();camera=home();mode='flat';sceneBar.hidden=true;sceneBar.dataset.key=''}
function paint(){
 if(mode!=="one"||!draw()||documentRef!==state.pub||camera.walls==="transparent")window.FMDepth?.clear();
 if(documentRef!==state.pub){reset();documentRef=state.pub}
 const d=draw();if(!d){controls();return}
 if(pick&&(pick.doc!==A.documentId||!can()||state.floorId!==pick.drawing))pick=null;
 if(!['one','flat'].includes(mode)&&!others().length){mode='flat';render()}
 controls();svg.setAttribute('tabindex','0');
 if(mode==='flat'){
  const f=currentFloor();
  const placed=db().assets.filter(a=>d.operational&&visible(a)&&mapped(a,d));
  const marks=placed.map(a=>{const q=P.transform(f.matrix,a.position);return marker(a,[q.x,q.y],focusId===a.id)}).join('');
  svg.querySelector('#viewport')?.insertAdjacentHTML('beforeend',(pick?'':window.PlanDesk?.flat(d,f)||'')+marks+(pick?.overlay||''));return;
 }
 let drawings=[d];
 if(mode==='overlay')drawings.push(others().find(o=>o.id===pair)||others()[0]);
 else if(mode!=='one')drawings.push(...others());
 drawings=drawings.filter(Boolean).sort((a,b)=>currentBuilding().drawings.indexOf(a)-currentBuilding().drawings.indexOf(b));
 const flights=S.flights(drawings,V.model,db());
 const ranks=new Set(),ranked=[];
 for(const item of drawings){
  const v=X.layout(db(),item);
  if(item.source.spatial&&(v.rank==null||ranks.has(v.rank)))flights.warnings.add('층 순서 확인');
  ranks.add(v.rank);
  if(v.rank!=null&&v.z!=null)ranked.push(v);
 }
 ranked.sort((a,b)=>a.rank-b.rank);
 for(let i=1;i<ranked.length;i++){
  const prev=ranked[i-1],diff=ranked[i].z-prev.z;
  if(diff<=0||ranked[i].rank===prev.rank+1&&prev.heightSource!=='표시 기본값'&&Math.abs(diff-prev.height)>1)flights.warnings.add('층 순서·기준고·층고 확인');
 }
 let warning=by('spatialWarning');
 if(!warning){warning=document.createElement('div');warning.id='spatialWarning';warning.className='opHint';sceneBar.append(warning)}
 warning.textContent=[...flights.warnings].join(' · ');warning.hidden=!warning.textContent;
 onPlane=null;
 if(mode==='one'&&camera.walls!=='transparent'){
  const result=window.FMDepth?.render({flights,db:db(),model:V.model,drawing:d,camera,visible,selected:state.selectedRoomIds,selectedAsset:focusId});
  if(result){
   if(camera.railPreview&&by('railPreview')){warning.hidden=false;warning.textContent+=' · 난간은 표시 예시입니다.'}
   svg.innerHTML=result;return;
  }
  warning.hidden=false;warning.textContent+=' · 기본 입체 보기';
 }
 svg.innerHTML=FacilityScene({flights,onPlane:fn=>onPlane=fn,db:db(),model:V.model,drawing:d,drawings,camera,mode,visible,selected:state.selectedRoomIds,selectedAsset:focusId});
}
function interact(el,e){
 if(window.PlanDesk?.interact(el))return;
 const id=el.closest('[data-asset]')?.dataset.asset;
 if(id){focusId=id;renderMap();assetDetail(id);return}
 const room=el.closest('[data-scene-room]');
 if(room){const floor=room.closest('[data-scene-floor]').dataset.sceneFloor;if(floor!==state.floorId)changeFloor(floor);selectRoom(room.dataset.sceneRoom,e)}
}
const touches=new Map();let pinch=null,frame=0;
if(window.ResizeObserver)new ResizeObserver(()=>{if(mode!=='flat')schedule()}).observe(by('mapCanvas'));
function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(mode!=='flat')renderMap()})}
function gesture(){
 const [a,b]=touches.values();return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,len:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
}
svg.addEventListener('pointerdown',e=>{
 if(mode==='flat'&&!pick&&!e.target.closest('[data-asset],[data-plan-id]'))return;
 e.stopImmediatePropagation();e.preventDefault();svg.focus();svg.setPointerCapture(e.pointerId);
 if(mode!=='flat'&&e.pointerType==='touch'){
  touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(touches.size>=2){drag=null;pinch={...gesture(),c:{...camera}};return}
 }
 drag={x:e.clientX,y:e.clientY,el:e.target,c:{...camera},move:e.shiftKey||e.button!==0,id:e.pointerId};
},true);
svg.addEventListener('pointermove',e=>{
 if(touches.has(e.pointerId)){
  touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&touches.size===2){
   e.stopImmediatePropagation();const g=gesture(),k=1/svg.getScreenCTM().a;
   camera.zoom=Math.max(.15,Math.min(15,pinch.c.zoom*g.len/pinch.len));
   camera.x=pinch.c.x+(g.x-pinch.x)*k;camera.y=pinch.c.y+(g.y-pinch.y)*k;schedule();return;
  }
 }
 if(!drag||drag.id!==e.pointerId)return;e.stopImmediatePropagation();
 const x=e.clientX-drag.x,y=e.clientY-drag.y;
 if(mode==='flat'||Math.hypot(x,y)<4)return;
 if(drag.move){const k=1/svg.getScreenCTM().a;camera.x=drag.c.x+x*k;camera.y=drag.c.y+y*k}
 else{camera.yaw=drag.c.yaw+x*.35;camera.pitch=Math.min(90,Math.max(5,drag.c.pitch+y*.3))}
 schedule();
},true);
svg.addEventListener('pointerup',e=>{
 if(touches.delete(e.pointerId)&&pinch){e.stopImmediatePropagation();if(touches.size<2)pinch=null;return}
 if(!drag||drag.id!==e.pointerId)return;e.stopImmediatePropagation();const start=drag;drag=null;
 if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>5)return;
 try{
  if(pick){
   guard();const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(by('viewport').getScreenCTM().inverse()),pos=X.inv(currentFloor().matrix,pt);
   pick.fn(pos,pt);return;
  }
  if(mode==='overlay'&&onPlane&&!start.el.closest('[data-asset]')){
   const point=onPlane(new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse()));
   const pairDraw=others().find(o=>o.id===pair)||others()[0];
   const values=[draw(),pairDraw].filter(Boolean).map(d=>{
    const p=X.inv(X.frame(V.model,d,db()),point);
    const rooms=d.source.objects.filter(o=>o.type==='space'&&!d.hiddenObjectIds.has(o.id)&&X.inside(p,o.polygon));
    const names=rooms.map(o=>state.pub?.spaces?.find(r=>o.spaceUuid&&r.spaceUuid===o.spaceUuid)?.name||o.name||'이름 없는 공간');
    return (X.layout(db(),d).label||d.source.name)+' · '+(names.join(', ')||'공간 없음');
   });
   by('opCompare').textContent=values.join(' / ')+' · '+Math.round(point.x)+', '+Math.round(point.y)+' mm';
   if(start.el.closest('[data-scene-floor]')?.dataset.sceneFloor!==state.floorId)return;
  }
  interact(start.el,e);
 }catch(err){toast(err.message)}
},true);
svg.addEventListener('pointercancel',()=>{touches.clear();pinch=drag=null},true);
svg.addEventListener('wheel',e=>{if(mode==='flat')return;e.preventDefault();e.stopImmediatePropagation();
 const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse()),old=camera.zoom;
 camera.zoom=Math.max(.15,Math.min(15,old*Math.exp(-Math.max(-260,Math.min(260,e.deltaY*(e.deltaMode?16:1)))*.0014)));
 const gain=1-camera.zoom/old;
 camera.x+=(p.x-500-camera.x)*gain;camera.y+=(p.y-350-camera.y)*gain;schedule()},{capture:true,passive:false});
svg.addEventListener('keydown',e=>{
 if(pick&&e.key==='Escape')cancelPick();
 if(e.target!==svg&&['Enter',' '].includes(e.key)){e.preventDefault();interact(e.target,e);return}
 if(mode==='flat')return;
 const delta={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
 if(['+','=','-','0'].includes(e.key)){e.preventDefault();if(e.key==='0'){camera=home();sceneBar.dataset.key=''}else camera.zoom=Math.max(.15,Math.min(15,camera.zoom*(e.key==='-'?.88:1.13)));renderMap();return}
 if(delta&&e.shiftKey){e.preventDefault();camera.x+=delta[0]*20;camera.y-=delta[1]*20;renderMap();return}
 if(delta){e.preventDefault();camera.yaw+=delta[0]*10;camera.pitch=Math.min(90,Math.max(5,camera.pitch+delta[1]*5));renderMap()}
});
function align(proposal){
 const d=draw(),k=X.planeKey(d),a=db().layouts[k],r=S.resolve(db(),d),src=S.original(d);
 const orig=proposal||r.active,v=S.values(d,{x:0,y:0,rotation:0,...orig});
 const guardTarget=()=>{guard();X.assert(can()&&d===draw(),'현재 운영 도면을 다시 선택하세요.')};
 const item=(name,id,value)=>field(S.titles[name]+' · '+(src[name]??'미지정'),id,value,'number','step="any"');
 const issues=d.source.objects.filter(o=>o.type==='stair').map((o,i)=>['stair',o.id,'계단 '+(i+1)+' · '+(o.stairLink?.physicalId||o.id)]);
 for(const h of d.source.spatial?.openings||[])issues.push(['opening',h.id,'개구부 · '+h.id]);
 const requests=(db().requests||[]).filter(q=>q.plane===k).reverse();
 const hist=requests.map((q,i)=>{
  const p=q.packet,t=S.status(q,d);
  return '<details><summary>'+esc(t+' · '+p.createdAt.slice(0,10)+' · '+p.requestId.slice(0,8))+'</summary>'+
   note(p.reason)+note(p.changes.map(c=>S.titles[c.field]+' '+(c.before??'미지정')+' → '+c.after).join(', ')||p.issue?.id||'검토')+
   (!q.withdrawnAt&&t!=='원본 반영 확인'?button('withdraw'+i,'이 문서에서 철회'):'')+'</details>';
 }).join('');
 const conflict=r.conflict&&!proposal;
 dialog('층 배치 · '+d.source.name,
  note(r.status+' · 원본값은 항목 옆에 표시됩니다. 거리와 높이는 mm, 회전은 반시계 방향 °입니다.')+
  (conflict?'<div class="opItem">'+note('원본이 변경되어 기존 보정을 중지했습니다. 저장된 값을 불러와 검토하거나 원본으로 복원하세요.')+button('opRebase','이전 값 보기')+'</div>':'')+
  grid(item('x','opX',v.x)+item('y','opY',v.y)+item('rotation','opRot',v.rotation)+field('층 이름 · FACI 전용','opLevel',orig.label||'')+
   item('elevation','opZ',orig.z??'')+item('floorHeight','opHeight',orig.height??''))+
  '<details><summary>층 순서와 바닥·천장</summary>'+grid(['rank','slab','finish','ceiling'].map(n=>item(n,'corr'+n,orig[n]??'')).join(''))+'</details>'+
  note('빈칸은 원본을 따릅니다. 도면에서 공통 원점을 지정할 수 있습니다.')+
  '<div class="opRow">'+button('opAnchor','도면에서 지정')+(a?button('opReset','원본으로 복원'):'')+'</div>'+
  '<details id="requestPanel"><summary>PieniPlan 보정 요청</summary>'+
  select('requestType','전달할 내용',[['layout','입력한 배치·높이 변경'],['drawing','도면 형상 또는 층 연결 검토'],...issues.map((x,i)=>[String(i),x[2]])],'layout')+
  '<div id="stairRequest"></div>'+
  '<label class="opField">변경 사유 · 외부 전달용<textarea rows="2" maxlength="500" id="requestReason" placeholder="실측 근거 또는 수정 위치"></textarea></label>'+
  note('사유는 FACI 일반 영역과 요청 파일에 기록됩니다. 개인정보와 비밀번호를 제외하세요.')+
  button('opPatch','요청 내용 확인')+'</details>'+
  (hist?'<h3>요청 이력</h3>'+hist:''),
  button('opApply','FACI에 적용',true));
 const stairInputs=()=>{
  const item=issues[Number(val('requestType'))],o=item?.[0]==='stair'?d.source.objects.find(o=>o.id===item[1]):null,l=o?.stairLink;
  const levels=[...V.model.levels.values()].filter(q=>q.buildingId===d.buildingId).map(q=>[q.id,q.name]);
  by('stairRequest').innerHTML=l?note('계단 수정 요청 · 건물 기준 절대 높이(mm) / '+(l.travel==='up'?'상행':'하행')+' · FACI 형상은 유지됩니다.')+
   grid(S.stairKeys.map(k=>['fromLevelId','toLevelId'].includes(k)?
    select('link'+k,S.titles[k],[['','변경 없음'],...levels],l[k]||''):
    field(S.titles[k],'link'+k,l[k]??'',k==='nextId'?'text':'number',k==='nextId'?'maxlength="256"':'step="any"')).join('')):o?note('연결 정보가 없는 계단입니다. 사유에 실측값과 출발·도착층을 적어 주세요.'):'';
 };
 by('requestType').onchange=stairInputs;
 const read=()=>{
  for(const el of document.querySelectorAll('.opDialog input[type=number]'))X.assert(el.validity.valid,'숫자 입력을 확인하세요.');
  const m={x:num('opX'),y:num('opY'),rotation:num('opRot'),elevation:num('opZ'),floorHeight:num('opHeight')};
  for(const n of ['rank','slab','finish','ceiling'])m[n]=num('corr'+n);
  X.assert([m.x,m.y,m.rotation].every(Number.isFinite),'X, Y, 회전은 필수입니다.');
  return S.stamp(d,S.adjustment(d,m,val('opLevel')));
 };
 if(conflict){
  by('opApply').disabled=by('opPatch').disabled=by('opAnchor').disabled=true;
  bind('opRebase',()=>{
   const ids=state.container.drawings.operationalByLevel?.[k]?.previous||[];
   const old=V.model.drawings.get(a.source||ids.at(-1));
   const prior=a.target||S.values(old||{source:{}},a);
   align(S.adjustment(d,prior,a.label));
  });
 }
 bind('opReset',()=>{
  guardTarget();if(!confirm('이 층의 FACI 보정을 해제할까요? 요청 이력은 유지됩니다.'))return;
  commit('원본 배치 복원',n=>{delete n.layouts[k]});closeModal();populateFloors();renderMap();
 });
 bind('opAnchor',()=>{const draft=read();choose('건물 원점으로 사용할 지점을 선택하세요.',p=>{
  const rad=draft.rotation*Math.PI/180;pick=null;renderMap();
  align({...draft,x:-p.x*Math.cos(rad)+p.y*Math.sin(rad),y:-p.x*Math.sin(rad)-p.y*Math.cos(rad)});
 })});
 bind('opApply',()=>{guardTarget();const draft=read();commit('층 기준 변경',n=>n.layouts[k]=draft);closeModal();populateFloors();renderMap()});
 requests.forEach((q,i)=>bind('withdraw'+i,()=>{
  guardTarget();if(!confirm('FACI에서 철회로 표시합니다. 이미 전달한 파일은 회수되지 않습니다. 계속할까요?'))return;
  commit('보정 요청 철회',n=>n.requests.find(x=>x.packet.requestId===q.packet.requestId).withdrawnAt=new Date().toISOString());align();
 }));
 bind('opPatch',()=>{
  guardTarget();const type=val('requestType'),entry=issues[Number(type)];
  const issue=type==='layout'?null:entry?{kind:entry[0],id:entry[1]}:{kind:'drawing',id:d.sourceId};
  const input=Object.fromEntries(S.stairKeys.filter(k=>by('link'+k)).map(k=>[k,by('link'+k).type==='number'?num('link'+k):val('link'+k)]));
  const draft=read(),packet=S.patch(d,draft,val('requestReason'),issue,input);
  const preview=packet.changes.map(c=>'<div class="opItem"><span>'+esc(S.titles[c.field])+'</span><b>'+esc(c.before??'미지정')+' → '+esc(c.after)+'</b></div>').join('');
  dialog('보정 요청 확인 · '+d.source.name,note('원본 리비전 '+(packet.target.revision??'미지정')+' · '+(entry?.[2]||issue?.id||'건물 절대값 · mm / °'))+
   preview+note(packet.reason)+note((issue?'선택한 대상의 검토 요청만 전달합니다. 층 배치 입력값은 별도로 적용하세요.':'입력한 보정은 FACI에도 적용합니다.')+' 파일은 직접 전달하세요. 이력 유지를 위해 FACI를 저장하세요.'),
   button('patchBack','이전')+button('patchSend','.ppatch 내보내기',true));
  bind('patchBack',()=>{align(draft);by('requestPanel').open=true;by('requestReason').value=packet.reason;by('requestType').value=type;by('requestType').onchange();for(const [k,v] of Object.entries(input))by('link'+k).value=v??''});
  bind('patchSend',()=>{
   guardTarget();
   commit('보정 요청 파일 생성',n=>{
    if(!issue)n.layouts[k]=draft;
    (n.requests||=[]).push({plane:k,source:d.id,packet});
   });
   downloadBlob(new Blob([JSON.stringify(packet,null,2)],{type:'application/json'}),'PieniPlan-'+packet.requestId+'.ppatch');
   closeModal();populateFloors();renderMap();toast('다운로드 목록을 확인한 뒤 파일을 전달하세요.');
  });
 });
}
function layers(id=db().layers[0].id){
 const l=db().layers.find(l=>l.id===id);
 const list=db().layers.map(o=>`<div class="opItem">${check('show-'+o.id,o.name,visible({layer:o.id}))}<button class="btn" data-layer="${esc(o.id)}" style="border-left:5px solid ${o.color}">${o.editable?'설정':'잠김'}</button></div>`).join('');
 dialog('시설 레이어',note('체크한 레이어를 현재 화면에 표시합니다.')+list+(admin()?'<h3>'+esc(l?l.name+' · 기본 설정':'새 레이어')+'</h3>'+grid(field('이름','opLayerName',l?.name||'')+field('심벌 색상','opColor',l?.color||'#4779aa','color')+check('opSelect','선택 허용',l?.selectable??true)+check('opEdit','편집 허용',l?.editable??true)+check('opShow','기본 표시',l?.visible??true)):note('표시는 현재 화면에만 적용됩니다.')),admin()?button('opNew','추가')+button('opLayerSave',l?'설정 저장':'새 레이어 저장',true):'');
 for(const o of db().layers)by('show-'+o.id).onchange=e=>{hidden.set(o.id,e.target.checked);renderMap()};
 for(const el of $$('#modalHost [data-layer]')){el.disabled=!admin();el.onclick=()=>layers(el.dataset.layer)}
 bind('opNew',()=>layers(null));bind('opLayerSave',()=>{
  const item={id:l?.id||crypto.randomUUID(),name:val('opLayerName'),color:val('opColor'),selectable:by('opSelect').checked,editable:by('opEdit').checked,visible:by('opShow').checked};
  commit('시설 레이어 설정',n=>l?Object.assign(n.layers.find(x=>x.id===l.id),item):n.layers.push(item));hidden.delete(item.id);renderMap();layers(item.id)
 });
}
const roomName=id=>db().zones?.find(z=>z.id===id)?.name||state.pub.spaces.find(r=>r.spaceUuid===id)?.name||V.model.spaces.get(id)?.object.name||'미연결';
const dates=()=>grid(field('발생일','opOccurred',X.day(),'date')+field('적용일','opEffective',X.day(),'date'))+field('일반 업무 기록 · 보안정보 제외','opNote');
const meta=()=>({occurred:val('opOccurred'),effective:val('opEffective'),note:val('opNote')});
function assetForm(old,action='설치',areaId=''){
 guard();
 const fresh=['설치','교체'].includes(action),placing=fresh||action==='이동';
 if(['점검','수리','폐기'].includes(action)){
  dialog(old.name+' · '+action,note([old.type,old.number,old.status].filter(Boolean).join(' · '))+
   (action==='폐기'?note('폐기 후 운영 도면에서 숨기고 기존 이력은 보존합니다.'):select('opStatus','처리 후 상태',['사용','점검 필요','수리 중','보관'],old.status))+dates(),
   button('opSubmit',action+' 기록',action!=='폐기'));
  if(action==='폐기')by('opSubmit').classList.add('danger');
  bind('opSubmit',()=>{
   if(action==='폐기'&&!confirm(old.name+' 자산을 폐기할까요?'))return;
   const m=meta(),patch=action==='폐기'?{}:{status:val('opStatus')};
   commit(action,n=>X.asset(n,V.model,old.id,action,patch,m));renderAll();assetDetail(old.id);
  });return;
 }
 if(placing)X.assert(can(),'먼저 배치할 운영 도면을 선택하세요.');
 const a=old||{},t=fresh?'사용':a.status;
 dialog('시설 자산 · '+action,(old&&action==='설치'?note('별도 실물을 새 ID로 등록합니다. 원래 자산의 QR·관리번호·첨부·이력은 복제하지 않습니다.'):'' )+'<h3>자산 정보</h3>'+grid(field('자산명','opName',a.name||'')+select('opType','유형',Object.keys(X.catalog),a.type)+select('opLayer','레이어',db().layers.filter(l=>l.editable).map(l=>[l.id,l.name]),a.layer)+select('opStatus','상태',['사용','점검 필요','수리 중','보관'],t)+field('관리번호','opNumber',fresh?'':a.number)+field('기존 QR ID','opQr',fresh?'':a.qr)+field('관리 부서','opDept',a.department)+field('담당자','opOwner',a.owner))+ '<details '+(placing?'open':'hidden')+'><summary>도면 배치</summary>'+grid(field('회전 (°)','opAngle',a.position?.angle??0,'number')+field('설치 높이 mm · 선택','opAltitude',a.position?.height??'','number'))+'</details><details '+((a.file||a.purchaseRef)&&!fresh?'open':'')+'><summary>관련 문서 · 선택</summary>'+field('예산·구매 문서번호','opPurchase',fresh?'':a.purchaseRef||'')+field('사진 · 문서 위치 (경로 또는 URL)','opFile',fresh?'':a.file)+'</details>'+dates()+note(placing?'다음 단계에서 운영 도면의 공간 내부를 선택하세요. 이동은 ID를 유지하고 설치와 교체는 새 ID를 사용합니다.':'위치와 자산 ID를 유지합니다.'),button('opSubmit',placing?'도면에서 위치 선택':action+' 적용',true));
 by('opAngle').disabled=by('opAltitude').disabled=!placing;
 bind('opSubmit',()=>{
  const m=meta(),input={name:val('opName'),type:val('opType'),layer:val('opLayer'),status:val('opStatus'),number:val('opNumber'),qr:val('opQr'),department:val('opDept'),owner:val('opOwner'),purchaseRef:val('opPurchase'),file:val('opFile')};
  const angle=num('opAngle'),height=num('opAltitude');
  X.assert(input.name&&input.layer&&angle!=null&&(height==null||height>=0),'자산명, 레이어와 배치 값을 확인하세요.');
  X.assert(X.day()>=m.effective&&X.day()>=m.occurred&&m.effective&&m.occurred,'오늘까지의 발생일과 적용일을 입력하세요.');
  X.assert(!db().assets.some(b=>(fresh||b.id!==a.id)&&(input.qr&&b.qr===input.qr||input.number&&b.number===input.number)),'관리번호 또는 QR이 중복됩니다.');
  if(['폐기','교체'].includes(action)&&!confirm(a.name+'의 기존 사용을 종료하고 이력을 보존할까요?'))return;
  const apply=()=>{
   const id=commit(action,n=>X.asset(n,V.model,action==='설치'?null:a.id,action,input,m));
   pick=null;focusId=id;closeModal();renderAll();assetDetail(id);
  };
  if(!placing)return apply();
  const region=PlanReview.zones(db(),draw()).find(a=>a.id===areaId);
  const boundary=region?region.polygon.map(p=>P.transform(P.multiply(currentFloor().matrix,P.alignment(V.model,draw())),p)).map(p=>p.x+','+p.y).join(' '):'';
  choose(input.name+' · '+(region?region.name:'공간')+' 내부를 선택하세요.',p=>{
   const d=draw(),local=X.inv(P.alignment(V.model,d),p);
   const rooms=PlanReview.areas(db(),d).filter(o=>(!areaId||areaId===o.id)&&X.inside(local,o.polygon));
   X.assert(rooms.length===1,rooms.length>1?'구역이 겹칩니다. 공간 · 계단 검토에서 대상 구역을 선택한 뒤 등록하세요.':'지정할 공간 안을 선택하세요.');
   const area=rooms[0];
   input.position={...p,height,angle,reference:d.id,buildingId:d.buildingId,plane:X.planeKey(d),...(area.object?{spaceUuid:area.id}:{zoneId:area.id,zoneBoundary:area.polygon})};apply();
  },boundary?'<polygon class="planHit" data-plan-type="zone" points="'+boundary+'"/>':'');
 });
}
function assetDetail(id){
 const a=db().assets.find(a=>a.id===id);if(!a)return;
 const d=[...V.model.drawings.values()].find(v=>v.operational&&X.belongs(a,v));
 const events=db().events.filter(e=>e.kind==='asset'&&e.target===id);
 const values=[a.type,a.number,a.qr,roomName(a.position.zoneId||a.position.spaceUuid),a.department,a.owner,a.status,a.purchaseRef&&'예산·구매 '+a.purchaseRef,a.file].filter(Boolean);
 const room=a.position.spaceUuid&&state.pub.spaces.find(r=>r.spaceUuid===a.position.spaceUuid);
 const peers=room?db().assets.filter(x=>x.id!==id&&X.active(x)&&x.position.spaceUuid===room.spaceUuid):[];
 const context=room?'<section class="fmInstalled"><b>'+esc([room.no,room.name||roomName(room.spaceUuid)].filter(Boolean).join(' · '))+'</b>'+
  note([room.department,room.usage,room.capacity&&room.capacity+'명'].filter(Boolean).join(' · '))+
  (peers.length?'<details><summary>같은 공간의 시설 · '+peers.length+'</summary>'+peers.map(x=>'<button type="button" class="btn opItem" data-room-asset="'+esc(x.id)+'">'+esc(x.name)+'<small>'+esc(x.status)+' →</small></button>').join('')+'</details>':'')+'</section>':'';
 dialog(a.name,context+note(values.join(' · '))+'<details><summary>자산 식별 정보</summary>'+note('자산 ID '+a.id)+'</details>'+note(d?X.collision(d,a.position,V.model)||'운영 위치 연결':'이전 위치 보존 · 재배치 검토')+
 (a.qr?note('QR 공개 항목 미리보기 · '+Object.values(X.qrView(a)).join(' · ')):'')+
 button('opFiles','첨부 자료 '+(db().files||[]).filter(f=>f.asset===id).length)+(d&&X.active(a)&&!X.collision(d,a.position,V.model)?button('opLocate','위치 보기'):'')+
 (a.successor||a.predecessor?button('opRelated','교체 관계 보기'):'')+
 '<h3>자산 이력</h3>'+events.slice().reverse().map(e=>`<details><summary>${esc(e.effective+' · '+e.action+' '+e.note)}</summary>${note('발생 '+e.occurred+' · 기록 '+fmtDateTime(e.recordedAt))}${note([e.patch.status,e.patch.department,e.patch.position&&roomName(e.patch.position.zoneId||e.patch.position.spaceUuid),e.patch.purchaseRef,e.patch.file].filter(Boolean).join(' · '))}</details>`).join(''),
 admin()&&X.active(a)&&layer(a).editable?['정보 수정','이동','복제 · 새 자산','점검','수리','교체','폐기'].map((s,i)=>button('opAct'+i,s)).join(''):'');
 if(by('opAct6'))by('opAct6').classList.add('danger');
 bind('opFiles',()=>FacilityWorkflows.attachment(a));
 bind('opLocate',()=>{closeModal();state.buildingId=d.buildingId;changeFloor(d.id);populateSelectors();hidden.set(a.layer,true);focusId=id;renderMap()});
 bind('opRelated',()=>assetDetail(a.successor||a.predecessor));
 ['정보 수정','이동','설치','점검','수리','교체','폐기'].forEach((s,i)=>bind('opAct'+i,()=>assetForm(a,s)));
}
function listAssets(){
 const options=field=>[['','전체'],...[...new Set(db().assets.map(a=>a[field]))].sort()];
 dialog('시설 자산 · '+db().assets.length,field('자산명 · 관리번호 · QR · 유형 · 상태 · 공간 · 부서','opSearch')+grid(select('assetTypeFilter','유형',options('type'))+select('assetStateFilter','상태',options('status')))+check('assetHere','현재 도면만',false)+'<div id="opResults"></div>',admin()?button('opChecks','QR 점검 가져오기')+button('opInstall','자산 등록',true):'');
 const search=()=>{
  const type=val('assetTypeFilter'),status=val('assetStateFilter'),d=draw(),here=by('assetHere').checked;
  const rows=db().assets.filter(a=>(!type||a.type===type)&&(!status||a.status===status)&&(!here||d&&X.belongs(a,d))&&[a.name,a.type,a.number,a.qr,a.status,a.department,a.owner,roomName(a.position.zoneId||a.position.spaceUuid)].join(' ').toLowerCase().includes(val('opSearch').toLowerCase()));
  by('opResults').innerHTML=rows.map(a=>`<button class="btn opItem" data-opid="${esc(a.id)}">${esc(a.name)}<small>${esc([roomName(a.position.zoneId||a.position.spaceUuid),a.type,a.status].join(' · '))}</small></button>`).join('')||note('조건에 맞는 등록 자산이 없습니다.');
  for(const b of $$('#opResults button'))b.onclick=()=>assetDetail(b.dataset.opid);
 };
 search();by('opSearch').oninput=search;by('assetTypeFilter').onchange=by('assetStateFilter').onchange=by('assetHere').onchange=search;bind('opInstall',()=>assetForm());
 bind('opChecks',()=>FacilityWorkflows.tableInput(true));

}
function allocations(){
 const r=selectedRoom(),rooms=state.pub.spaces.filter(o=>V.model.spaces.get(o.spaceUuid)?.drawing.operational);
 dialog('공간 활용 · 시점 조회',field('기준일 · 비우면 현재 업무정보','opWhen','','date')+'<div id="historyMap"></div><div id="opSummary"></div>'+
 (r?'<div id="chosenHistory"></div>':'')+
 '<div id="currentAssign">'+(r&&can()?grid(field('관리부서','opDept',r.department)+field('수업사용부서','opTeaching',r.teachingDepartment)+'<fieldset class="useState"><legend>사용 상태</legend>'+['미지정','사용','사용 종료'].map((s,i)=>'<label><input type="radio" name="opUse" value="'+i+'" '+(i===(r.inUse==null?0:r.inUse?1:2)?'checked':'')+'>'+s+'</label>').join('')+'</fieldset>')+dates():note('배정 변경은 운영 도면에서 공간을 선택하고 수정 모드로 전환하세요.'))+'</div>',r&&can()?button('opAssign','배정 기록',true):'');
 function refresh(){
  const date=val('opWhen'),history=date?X.at(db(),date):null,groups=new Map();
  by('currentAssign').hidden=!!date;if(by('opAssign'))by('opAssign').hidden=!!date;
  if(r){
   const events=db().events.filter(e=>e.kind==='allocation'&&e.target===r.spaceUuid&&(!date||e.effective<=date)).reverse();
   const name=date?history.allocation.get(r.spaceUuid)?.name||'선택 공간':r.name||r._ppkg.object.name;
   by('chosenHistory').innerHTML='<h3>'+esc(name)+'</h3>'+(events.length?'<details><summary>배정 이력 '+events.length+'건</summary>'+events.map(e=>note([e.effective,e.action,e.patch.department,e.patch.teachingDepartment,e.note].filter(Boolean).join(' · '))).join('')+'</details>':'');
  }
  by('historyMap').replaceChildren();
  if(date)FacilityWorkflows.historical(date,by('historyMap'));
  const approved=new Set();
  if(date)for(const b of V.model.buildings){
   for(const {drawing} of FacilityFaciDrawings.buildingAt(state.container,V.model,b.id,date)){
    if(drawing)for(const o of drawing.source.objects)if(o.type==='space'&&o.spaceUuid)approved.add(o.spaceUuid);
   }
  }
  const rows=history?[...history.allocation.values()].filter(r=>approved.has(r.id)):rooms;
  for(const room of rows){
   const k=room.teachingDepartment||room.department||'부서 미입력',g=groups.get(k)||{count:0,used:0,area:0,missing:0};
   g.count++;g.used+=Number(room.inUse===true);if(room.areaM2==null)g.missing++;else g.area+=room.areaM2;groups.set(k,g);
  }
  const floors=date?FacilityFaciDrawings.buildingAt(state.container,V.model,state.buildingId,date):[];
  by('opSummary').innerHTML=note('전체 기관 · 수업사용부서 우선 집계 · 등록 면적')+[...groups].map(([k,g])=>note(`${k} · ${g.count}실 / 사용 ${g.used}실 · ${g.area.toFixed(2)} ㎡ (미입력 ${g.missing}실)`)).join('')+
   (date?note('공간 집계에는 해당 날짜에 승인된 도면과 배정 기록이 모두 있는 공간만 포함합니다. 자산 이력은 별도로 표시합니다.')+note('선택 건물 운영 도면 · '+(floors.map(f=>f.drawing?.source.name||'미기록').join(', ')||'승인 이력 없음'))+
   rows.map(o=>note([o.no,o.name,o.department,o.teachingDepartment,o.inUse==null?'미확인':o.inUse?'사용':'종료'].join(' · '))).join('')+
   history.assets.map(a=>note([a.name,a.status,V.model.drawings.get(a.position.reference)?.source.name,a.position.spaceUuid,Math.round(a.position.x)+', '+Math.round(a.position.y)+' mm'].join(' · '))).join(''):'');
 }
 by('opWhen').max=X.day();by('opWhen').onchange=()=>{if(val('opWhen')>X.day()){by('opWhen').value='';fail(Error('기준일은 오늘까지 선택하세요.'))}else by('opError').textContent='';refresh()};refresh();
 bind('opAssign',()=>{
  X.assert(!val('opWhen')&&can()&&selectedRoom()===r,'공간을 다시 선택하세요.');
  const patch=commit('공간 배정',n=>X.allocate(n,r,{department:val('opDept'),teachingDepartment:val('opTeaching'),inUse:[null,true,false][Number(document.querySelector('[name=opUse]:checked').value)]},meta()));
  Object.assign(r,patch);closeModal();renderAll();
 });
}
function routeSvg(g,f){
 const pts=g.points.map(p=>P.transform(f.matrix,p));
 if(!pts.length)return '';
 const arrows=pts.slice(1).map((b,i)=>{const a=pts[i],t=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;return `<path d="M-11 -5 L0 0 -11 5" transform="translate(${b.x} ${b.y}) rotate(${t})"/>`}).join('');
 return `<g pointer-events="none" stroke="#059669" stroke-width="3.5" fill="none"><polyline points="${pts.map(p=>p.x+','+p.y).join(' ')}"/>${arrows}<circle cx="${pts[0].x}" cy="${pts[0].y}" r="7" fill="#dc2626" stroke="white"/><text x="${pts[0].x}" y="${pts[0].y-12}" text-anchor="middle" font-size="12" fill="#dc2626" stroke="white" stroke-width="3" paint-order="stroke">현재 위치</text></g>`;
}
function guidePreview(g){
 const f=V.getView(g.reference),d=V.model.drawings.get(g.reference);
 const assets=db().assets.filter(a=>g.assets.includes(a.id)&&X.active(a)&&X.belongs(a,d));
 const dirty=!d.operational||g.revision!==d.packageRevision||g.assets.length!==assets.length||assets.some(a=>X.collision(d,a.position,V.model)||!g.positions||!FacilityPpkgVersions.same(g.positions[a.id],a.position)||g.symbols&&g.symbols[a.id]!==a.type);
 const legend=[...new Map(assets.map(a=>[a.layer+'|'+a.type,a])).values()].map(a=>'<span><b style="background:'+layer(a).color+'">'+X.catalog[a.type]+'</b> '+esc(a.type)+'</span>').join('');
 const bounds=f.bounds,scale=f.scale,w=(bounds.maxX-bounds.minX)*scale,h=(bounds.maxY-bounds.minY)*scale;
 const viewBox=[500-w/2-40,350-h/2-40,w+80,h+80].join(' ');
 const body=`<section class="opPrint"><h2>${esc(g.name)} · 피난안내도</h2><p>${esc([V.model.buildings.find(b=>b.id===d.buildingId)?.name,d.source.name,g.zone,g.revision?'도면 '+String(g.revision).slice(0,8):''].filter(Boolean).join(' · '))}</p><svg viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg">${FacilityPpkgRender.markup(P.view(V.model,d),{labels:{roomName:true,size:"large"}})}${assets.map(a=>{const q=P.transform(f.matrix,a.position);return marker(a,[q.x,q.y],false,true)}).join('')}${routeSvg(g,f)}</svg><p>${esc(g.text)}</p><div class="guideLegend"><span><b style="background:#dc2626">●</b> 현재 위치</span><span>⟶ 피난 방향</span>${legend}</div></section>`;
 dialog('게시 전 미리보기 · '+(g.paper==='A3'?'A3':'A4'),body+note(dirty?'도면 또는 자산이 변경됐습니다. 운영 위치에서 다시 작성하세요.':'경로와 심벌을 현장과 대조한 후 게시하세요.'),(!dirty?button('opPrint','인쇄 · PDF',true):'')+(can()&&d===draw()?button('opEditGuide','수정'):''));
 bind('opPrint',()=>{by('dynamicPrintStyle').textContent='@page{size:'+(g.paper==='A3'?'A3':'A4')+' landscape;margin:0}';by('printRoot').innerHTML=body;window.print()});bind('opEditGuide',()=>guideForm(g));
}
function guides(){
 const rows=db().guides;
 dialog('피난안내도',rows.map((g,i)=>button('guide'+i,g.name+(V.model.drawings.get(g.reference).operational?'':' · 재검토'))).join('')||note('운영 도면을 선택한 후 설치 위치별로 안내도를 작성하세요.'),can()?button('opGuideNew','새 안내도',true):'');
 rows.forEach((g,i)=>bind('guide'+i,()=>guidePreview(g)));bind('opGuideNew',()=>guideForm());
}
function guideForm(g){
 const d=draw(),f=currentFloor(),assets=db().assets.filter(a=>mapped(a,d));
 dialog('안내도 · '+d.source.name,select('guidePaper','인쇄 용지 · 가로',['A4','A3'],g?.paper||'A4')+field('설치 장소','opPlace',g?.name)+field('대상 구역','opZone',g?.zone)+textareaField('안내문','opText',g?.text||'')+
 db().layers.map(l=>{const items=assets.filter(a=>a.layer===l.id);return !items.length?'':`<details open><summary>${esc(l.name)}</summary>${items.map(a=>check('guide-'+a.id,a.name,g?g.assets.includes(a.id):l.id==='fm-0')).join('')}</details>`}).join('')+note('첫 점은 현재 위치입니다. 이후 점은 진행 방향 순서대로 지정하세요.'),button('opPlot','경로 그리기',true));
 bind('opPlot',()=>{
  const items=assets.filter(a=>by('guide-'+a.id).checked);
  const draft={id:g?.id||crypto.randomUUID(),name:val('opPlace'),paper:val('guidePaper'),zone:val('opZone'),text:val('opText'),reference:d.id,revision:d.packageRevision,points:g?F.clone(g.points):[],assets:items.map(a=>a.id),symbols:Object.fromEntries(items.map(a=>[a.id,a.type])),positions:Object.fromEntries(items.map(a=>[a.id,a.position]))};
  X.assert(draft.name,'설치 장소를 입력하세요.');
  const redraw=()=>{
   choose(draft.points.length?'경로 '+draft.points.length+'점 · 다음 지점 선택':'현재 위치를 선택하세요.',p=>{
    const b=f.bounds,last=draft.points.at(-1);
    X.assert(p.x>=b.minX&&p.x<=b.maxX&&p.y>=b.minY&&p.y<=b.maxY,'도면 범위 안에서 선택하세요.');
    X.assert(!last||Math.hypot(last.x-p.x,last.y-p.y)>1,'다른 지점을 선택하세요.');
    draft.points.push(p);redraw();
   },routeSvg(draft,f));
   sceneBar.insertAdjacentHTML('beforeend',button('opBack','한 점 취소')+button('opFinish','저장',true));
   by('opBack').disabled=!draft.points.length;by('opFinish').disabled=draft.points.length<2;
   bind('opBack',()=>{draft.points.pop();redraw()});bind('opFinish',()=>{
    commit('피난안내도',n=>{n.guides=n.guides.filter(o=>o.id!==draft.id);n.guides.push(draft)});cancelPick();guidePreview(draft);
   });
  };redraw();
 });
}
window.FacilityOps={choose,cancelPick,setMode,assetForm,get mode(){return mode},mapped,assetDetail,listAssets,printable,paint,marker,controls,guard,commit,db,reset,dialog,bind,grid,button,note,select,check,admin,val,fail,allocations};
by('opModes').innerHTML=modes.map(([v,title])=>`<button role="radio" class="btn" data-viewmode="${v}">${title}</button>`).join('');
for(const el of $$('[data-viewmode]'))el.onclick=()=>setMode(el.dataset.viewmode);
bind('opAlign',()=>align());bind('opLayers',()=>layers());bind('opAssets',listAssets);bind('opSpaces',allocations);bind('opGuides',guides);
bind('opAdd',()=>assetForm());bind('opTrips',guides);
const render=renderMap;
renderMap=function(){
 if(mode==='flat'||!draw()||documentRef!==state.pub)render();
 else svg.setAttribute('viewBox','0 0 1000 700');
 paint();
};
const oldCommit=commitRoomEdit;
commitRoomEdit=function(){
 const r=selectedRoom(),draft=state.roomEditDraft;
 if(!can()||!draft||!r||draft.room.id!==r.id)return;
 const next=F.clone(db());X.allocate(next,r,draft.room,{});X.validate(next,V.model);oldCommit();
 if(!state.roomEditDraft){state.pub.operations=next;state.undo=[];state.redo=[]}
};
controls();
})();
