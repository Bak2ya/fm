/* Plan review UI. The model is only read here. Local annotations live in FACI. */
(()=>{
'use strict';
const R=PlanReview,O=FacilityOps,X=Facilities,P=FacilityPpkg,V=FacilityPpkgViewer,A=FacilityFaci,F=FacilityFaciCore;
const {db,bind,button,select,grid,dialog,note,check,admin,val,commit,guard}=O,ok=X.assert,esc=FacilityPpkgRender.esc;
const el=id=>document.getElementById(id),draw=()=>V.model?.drawings.get(state.floorId),edit=d=>admin()&&d?.operational&&draw()===d;
const requireEdit=d=>{guard();ok(edit(d),'현재 운영 도면에서 관리자 수정 모드를 사용하세요.')};
const owner=()=>admin()&&state.container.crypto.ownerId===state.identity?.id;
const photos=r=>(state.adm?.reviewMedia||[]).filter(f=>f.request===r.id);
const records=()=>db().planReviews||[],preview=(d,id)=>R.plans(db(),d).find(t=>[t.first,t.second,t.area].includes(id));
const stamp=()=>new Date().toISOString();
const row=(id,title,subtitle)=>'<button type="button" class="btn planRow" id="'+id+'"><span>'+esc(title)+'<small>'+esc(subtitle)+'</small></span><span aria-hidden="true">›</span></button>';
const hint=t=>'<p class="planNote">'+esc(t)+'</p>';
const goBack=()=>button('deskBack','목록');
const areaName=a=>state.pub?.spaces?.find(s=>s.spaceUuid===a.id)?.name||a.name;
const explain=d=>!A.active?'도면 조회 중이에요. 연결을 저장하려면 FACI에서 이 도면을 여세요.':!d.operational?'이전 도면 또는 승인 전 후보예요. 운영본에서 연결할 수 있어요.':!admin()?'조회 중이에요. 변경하려면 관리자 수정 모드로 전환하세요.':'';
const flightName=(d,o)=>'계단 '+(R.stairs(d).indexOf(o)+1)+' · '+(R.count(o)?R.count(o)+'단':'단수 미지정');
const selection=(d,a)=>a.object?{kind:'space',id:a.object.id,spaceUuid:a.id}:{kind:'zone',id:a.id};
function shape(t,points){
 return '<polygon data-plan-id="'+esc(t.id)+'" data-plan-type="'+(t.stair?'stair':'zone')+'" class="planHit" points="'+points+'" tabindex="0" role="button" aria-label="'+esc(t.label)+'"><title>'+esc(t.label)+'</title></polygon>';
}
function flat(d,f){
 const m=P.multiply(f.matrix,P.alignment(V.model,d)),poly=o=>o.polygon.map(p=>{const q=P.transform(m,p);return q.x+','+q.y}).join(' ');
 return R.zones(db(),d).filter(z=>!z.stairId).map(z=>shape({id:z.id,label:z.name},poly(z))).join('')+
  (state.layers.objects===false?'':R.stairs(d).map(o=>shape({id:o.id,label:flightName(d,o),stair:true},poly(o))).join(''));
}
function interact(node){
 const item=node.closest('[data-plan-id]');if(!item)return false;
 const d=draw(),id=item.dataset.planId;
 if(item.dataset.planType==='stair')flight(d,R.stairs(d).find(o=>o.id===id));else area(d,id);
 return true;
}
function changed(){
 closeModal();renderAll();toast('FACI에 기록했어요. 파일을 저장해 주세요.');
}
function desk(){
 const d=draw();ok(d&&!state.roomEditDraft,'도면을 열고 공간 편집을 마쳐 주세요.');
 const stairs=R.stairs(d),areas=R.areas(db(),d),ready=edit(d),pending=records().filter(r=>r.status==='sent');
 const stateOf=o=>{
  const t=preview(d,o.id);
  if(t)return t.kind==='entrance'?'외부 지면 · 높이 추정':'계단참 연결 · 높이 추정';
  const l=o.stairLink;
  if(!l)return '연결 미지정';
  if(l.landingSpaceUuid||stairs.some(a=>a.stairLink?.landingSpaceUuid&&a.stairLink.nextId===l.physicalId))return '원본 계단참 연결';
  if(l.location==='outside'&&l.toLevelId&&l.startZ==null)return '원본 외부 진입 · 높이 추정';
  return l.startZ!=null&&l.endZ!=null&&l.risers&&X.layout(db(),d).z!=null?'원본 연결':'원본 정보 확인 필요';
 };
 const counts=areas.filter(a=>R.profile(db(),a.id)?.use==='공용').length;
 dialog('공간 · 계단 검토',hint(explain(d)||d.source.name+' · 계단이나 공간을 선택하세요. 미리보기는 현재 도면에만 저장돼요.')+
  (A.active?row('reviewLog','수정 요청함','반영 대기 '+pending.length+'건 · 전체 도면'):'')+
  '<h3>계단 '+stairs.length+'</h3>'+stairs.map((o,i)=>row('flight'+i,flightName(d,o),stateOf(o))).join('')+
  '<h3>공간 '+areas.length+' · 공용 '+counts+'</h3>'+
  (ready?button('newZone','관리 구역 지정'):'')+
  '<label class="opField">공간 찾기<input id="findArea" type="search" placeholder="이름, 용도, 실내외"></label>'+
  '<div id="areaList"></div>'+
  '<details><summary>다른 도면 객체 신고</summary><div id="otherObjects"></div></details>',
  (ready?button('replyFile','수정본 받기'):'')+button('drawingNote','도면 신고'));
 const refresh=()=>{
  const q=val('findArea').toLowerCase();
  el('areaList').innerHTML=areas.map((a,i)=>{
   const v=R.profile(db(),a.id),sub=[a.object?'도면 공간':'관리 구역',...(v?[v.purpose,v.use,v.site,v.ledger].filter(x=>x!=='미지정'):[])].join(' · ');
   return (areaName(a)+' '+sub).toLowerCase().includes(q)?row('region'+i,areaName(a),sub):'';
  }).join('')||note('해당 공간이 없어요.');
  areas.forEach((a,i)=>bind('region'+i,()=>area(d,a.id)));
 };
 el('findArea').oninput=refresh;refresh();
 const names={wall:'벽',window:'창문',door:'문',component:'구성품',line:'선',cadPolyline:'윤곽'};
 const other=d.source.objects.filter(o=>!['space','stair'].includes(o.type)&&!d.hiddenObjectIds.has(o.id));
 el('otherObjects').innerHTML=other.length?select('otherTarget','대상',other.map((o,i)=>[String(i),(names[o.type]||o.type)+' · '+o.id]),'0')+button('otherReport','신고 작성'):note('다른 객체가 없어요.');
 bind('otherReport',()=>{const o=other[+val('otherTarget')];compose(d,{kind:o.type,id:o.id})});
 stairs.forEach((o,i)=>bind('flight'+i,()=>flight(d,o)));
 bind('drawingNote',()=>compose(d,{kind:'drawing',id:d.sourceId}));
 bind('reviewLog',history);bind('newZone',()=>newZone(d));bind('replyFile',()=>receive(d));
}
function newZone(d,stair){
 requireEdit(d);
 const outside=stair&&(preview(d,stair.id)?.kind==='entrance'||stair.stairLink?.location==='outside');
 const defaults=stair?(outside?'외부계단':'계단'):'계단참';
 dialog(stair?'계단 관리 구역':'관리 구역 지정',hint(stair?'이 계단에 자산과 공사 이력을 연결해요.':'공간이 나뉘지 않은 곳에 관리용 사각형을 표시해요. 원본 도면과 등록 면적은 유지돼요.')+
  '<label class="opField">구역 이름<input id="zoneName" maxlength="60" value="'+defaults+'"></label>'+select('zoneType','용도',R.attrs.purpose,defaults)+
  select('zoneSite','위치',R.attrs.site,outside?'외부':stair?'미지정':'실내'),goBack()+button('zoneGo',stair?'구역 등록':'도면에서 지정',true));
 bind('deskBack',desk);
 bind('zoneGo',()=>{
  const name=val('zoneName'),purpose=val('zoneType'),site=val('zoneSite');ok(name,'구역 이름을 입력하세요.');
  const save=poly=>{
   requireEdit(d);const id=commit('관리 구역 지정',n=>{
    const z=R.zone(n,d,name,poly,stair?.id);
    R.setProfile(n,z.id,{purpose,site,use:'공용',ledger:'미등재'});return z.id;
   });
   O.cancelPick();area(d,id);
  };
  if(stair)return save(stair.polygon);
  const local=p=>X.inv(P.alignment(V.model,d),p);
  O.choose('구역의 한 모서리를 선택하세요.',(p,q)=>{
   const mark='<circle r="5" fill="var(--accent)" cx="'+q.x+'" cy="'+q.y+'"/>';
   O.choose('대각선 반대편 모서리를 선택하세요.',end=>save(R.box(local(p),local(end))),mark);
  });
 });
}
function area(d,id){
 const a=R.areas(db(),d).find(v=>v.id===id);ok(a,'현재 도면의 공간을 선택하세요.');
 const ready=edit(d),v=R.profile(db(),id),linked=preview(d,id),room=a.object&&state.pub?.spaces?.find(s=>s.spaceUuid===id);
 const assets=db().assets.filter(x=>(x.position.zoneId||x.position.spaceUuid)===id);
 const works=(state.pub?.constructionHistory||[]).filter(c=>c.roomIds?.includes(room?.id||id));
 dialog(areaName(a),hint(explain(d)||(a.object?'도면 공간 · 호실명과 면적은 그대로 유지돼요.':'FACI 관리 구역 · 이 도면에서만 표시해요.'))+
  grid(Object.entries(R.attrs).map(([k,list])=>select('area_'+k,R.labels[k],list,v?.[k]||'미지정')).join(''))+
  (ready?'<div class="opRow">'+button('areaSave','분류 저장',true)+(v?.purpose==='계단참'?button('pairStair',linked?'연결 보기':'계단 연결'):'')+'</div>':'')+
  '<h3>자산 '+assets.length+' · 공사 '+works.length+'</h3>'+
  (ready?'<div class="opRow">'+button('areaAsset','자산 등록')+button('areaWork','공사 기록')+'</div>':'')+
  assets.map((x,i)=>row('zoneAsset'+i,x.name,x.status)).join('')+works.map(w=>note(w.title+' · '+(w.startDate||'날짜 미지정'))).join('')+
  (ready&&!a.object&&!assets.length&&!works.length&&!db().events.some(e=>e.patch?.position?.zoneId===id)&&!linked&&!records().some(r=>r.source===d.id&&(r.target.id===id||r.proposal?.area===id))?'<details><summary>구역 관리</summary>'+button('zoneRemove','빈 구역 삭제')+'</details>':''),
  goBack()+button('reportArea',ready?'수정 요청':'현장 신고'));
 for(const k of Object.keys(R.attrs))el('area_'+k).disabled=!ready;
 bind('deskBack',desk);bind('reportArea',()=>compose(d,selection(d,a)));
 bind('zoneRemove',()=>{
  requireEdit(d);if(!confirm('시설 기록이 없는 이 관리 구역을 삭제할까요?'))return;
  commit('빈 구역 삭제',n=>{n.zones=n.zones.filter(z=>z.id!==id);n.areaTypes=n.areaTypes.filter(v=>v.id!==id)});changed();
 });
 bind('areaSave',()=>{
  requireEdit(d);
  const values=Object.fromEntries(Object.keys(R.attrs).map(k=>[k,val('area_'+k)]));
  ok(!linked||values.purpose==='계단참','계단 연결을 먼저 해제하세요.');
  commit('공간 분류',n=>R.setProfile(n,id,values));renderAll();area(d,id);toast('분류를 저장했어요.');
 });
 bind('pairStair',()=>linked?flight(d,R.stairs(d).find(x=>x.id===linked.first)):pair(d,id));
 bind('areaAsset',()=>O.assetForm(null,'설치',id));
 bind('areaWork',()=>{requireEdit(d);closeModal();openConstructionModal(room?.id||id)});
 assets.forEach((x,i)=>bind('zoneAsset'+i,()=>O.assetDetail(x.id)));
}
function pair(d,id,first){
 requireEdit(d);
 const land=R.areas(db(),d).filter(a=>R.profile(db(),a.id)?.purpose==='계단참'),list=R.stairs(d);
 if(!land.length||list.length<2){
  dialog('계단참 연결',hint('같은 도면에 계단 두 구간과 용도를 계단참으로 저장한 공간이 필요해요.'),goBack()+button('makeLanding','관리 구역 지정'));
  bind('deskBack',desk);bind('makeLanding',()=>newZone(d));return;
 }
 const options=list.map(o=>[o.id,flightName(d,o)]);
 dialog('계단참 연결',hint('아래 구간의 UP 끝 → 계단참 → 위 구간의 시작 순으로 연결해요. 방향은 도면 기준이에요.')+
  select('lowerFlight','아래 구간',options,first)+select('midZone','계단참',land.map(a=>[a.id,areaName(a)]),id)+select('upperFlight','위 구간',options,list.find(o=>o.id!==(first||list[0].id))?.id)+
  note('단수 비율로 높이를 표시해요. 단수가 없으면 중간 높이를 사용해요.'),goBack()+button('joinPair','입체로 보기',true));
 bind('deskBack',desk);for(const key of ['lowerFlight','upperFlight','midZone'])el(key).onchange=()=>el('opError').textContent='';
 bind('joinPair',()=>connect(d,{kind:'landing',first:val('lowerFlight'),second:val('upperFlight'),area:val('midZone')}));
}
function connect(d,t){
 requireEdit(d);
 commit('계단 미리보기',n=>(n.previews??=[]).push({...t,id:crypto.randomUUID(),source:d.id}));
 closeModal();O.setMode('one');toast('FACI 미리보기 · 원본은 유지돼요.');
}
function flight(d,o){
 ok(o,'계단을 다시 선택하세요.');
 const t=preview(d,o.id),ready=edit(d),link=o.stairLink,z=R.zones(db(),d).find(a=>a.stairId===o.id);
 const complete=link?.startZ!=null&&link.endZ!=null&&link.risers;
 const projected=R.projection(db(),d).flights.get(o);
 const status=projected?.authored?'원본 '+(projected.ground?'외부 진입':'계단참 연결')+(complete?'':' · 높이 추정'):t?t.kind==='entrance'?'외부 지면 → 현재 층 · 높이 추정':'아래 구간 → 계단참 → 위 구간 · 높이 추정':complete?'원본 연결 · '+link.startZ+' → '+link.endZ+' mm':'연결 확인 필요';
 dialog(flightName(d,o),hint(status)+note(explain(d)||([1,-1].includes(o.upDirection)?'UP 방향으로 올라가요. 외부 진입은 UP 끝을 현재 층에 맞춰요.':'오름 방향이 없어 원본 확인이 필요해요.'))+
  (ready&&!complete&&!t&&!projected?.authored?(link?.location!=='inside'?row('ground','외부 지면에서 진입','단수로 계단 아래의 지면만 표시'):'')+row('landing','계단참으로 연결','두 구간과 중간 공간 선택'):'')+
  (ready&&t?button('disconnect','미리보기 해제'):'')+
  (z||ready?row('stairZone',z?.name||'계단 관리 구역 등록','자산 · 공사 이력'):'')+
  (t?.area?button('seeArea','연결된 계단참'):'')+note('원본 객체 · '+o.id),goBack()+button('reportStep',ready?'수정 요청':'현장 신고',true));
 bind('deskBack',desk);bind('reportStep',()=>compose(d,{kind:'stair',id:o.id}));
 bind('ground',()=>connect(d,{kind:'entrance',first:o.id}));
 bind('landing',()=>pair(d,null,o.id));bind('seeArea',()=>area(d,t.area));
 bind('stairZone',()=>z?area(d,z.id):newZone(d,o));
 bind('disconnect',()=>{requireEdit(d);commit('계단 미리보기 해제',n=>n.previews=n.previews.filter(p=>p.id!==t.id));changed()});
}
const types={drawing:'도면',stair:'계단',zone:'관리 구역',space:'공간',door:'문',window:'창문',wall:'벽',component:'구성품'};
function title(d,t){
 const a=R.areas(db(),d).find(z=>t.kind==='zone'?z.id===t.id:t.kind==='space'&&z.object?.id===t.id);
 const o=R.stairs(d).find(x=>x.id===t.id);
 return d.source.name+' · '+(a?areaName(a):o?flightName(d,o):types[t.kind]||t.kind);
}
const size=items=>Math.ceil(items.reduce((s,f)=>s+f.data.length*.75,0)/1024)+' KB';
const pictures=items=>'<div class="planPhotos">'+items.map((f,i)=>'<figure><button type="button" class="planZoom" aria-expanded="false" aria-label="첨부 '+(i+1)+' 확대"><img src="'+esc(f.data)+'" alt="첨부 '+(i+1)+'"></button><figcaption>'+(f.kind==='capture'?'도면 캡처':'현장 사진')+'</figcaption></figure>').join('')+'</div>';
async function image(source,kind){
 let bitmap;
 if(source instanceof File){
  ok(source.size<=15e6&&['image/jpeg','image/png','image/webp'].includes(source.type),'15 MB 이하의 JPG, PNG, WebP를 선택하세요.');
  bitmap=await createImageBitmap(source);
 }else bitmap=source;
 try{
  const w=bitmap.width,h=bitmap.height,c=document.createElement('canvas'),s=Math.min(1,1440/Math.max(w,h));
  ok(w*h>0,'화면을 먼저 표시하세요.');
  c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));
  const ctx=c.getContext('2d');ctx.fillStyle=kind==='capture'?getComputedStyle(el('mapCanvas')).getPropertyValue('--drawing-bg').trim()||'#eeeae4':'#eeeae4';ctx.fillRect(0,0,c.width,c.height);
  ctx.drawImage(bitmap,0,0,c.width,c.height);
  const data=c.toDataURL('image/jpeg',.8);ok(data.length<1600000,'사진을 줄여 다시 선택하세요.');
  return {kind,data};
 }finally{bitmap.close?.()}
}
async function capture(){
 const canvas=el('cutaway');
 if(O.mode==='one'&&canvas&&!canvas.hidden){renderMap();return image(canvas,'capture')}
 const svg=el('floorSvg'),copy=svg.cloneNode(true);
 const nodes=svg.querySelectorAll('*');
 copy.querySelectorAll('*').forEach((node,i)=>{
  const css=getComputedStyle(nodes[i]);
  for(const k of ['fill','stroke','stroke-width','color','opacity','font-size','display','vector-effect','stroke-dasharray','text-anchor','dominant-baseline','paint-order'])node.style.setProperty(k,css.getPropertyValue(k));
 });
 copy.setAttribute('width',1400);copy.setAttribute('height',980);
 const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml'}));
 try{
  const img=new Image();img.src=url;await img.decode();return await image(img,'capture');
 }finally{URL.revokeObjectURL(url)}
}
const download=(data,ext)=>downloadBlob(new Blob([JSON.stringify(data)],{type:'application/json'}),'Plan-'+data.requestId+ext);
function compose(d,target,draft='',items=[]){
 const official=edit(d),live=()=>ok(draw()===d&&edit(d)===official,'도면 또는 권한이 변경됐어요. 다시 시작하세요.');
 dialog(official?'PieniPlan 수정 요청':'현장 신고',hint(title(d,target))+
  '<label class="opField">확인할 내용<textarea id="reason36" rows="3" maxlength="500" placeholder="예) UP 끝이 현관과 같은 높이에 닿아야 해요.">'+esc(draft)+'</textarea></label>'+
  '<div class="opRow"><label class="btn" for="photo36">사진 선택</label><input id="photo36" type="file" accept="image/jpeg,image/png,image/webp">'+button('snap36','현재 도면 캡처')+'</div><div id="thumb36"></div>'+
  note('선택 첨부 · 최대 3장. 사유와 전달 파일은 평문이에요. 얼굴, 차량번호, 출입정보가 없는지 확인하세요.')+
  note(official?'사진은 FACI 관리자 영역에 암호화해 보관해요. 전달할 사진은 다음 단계에서 선택하세요.':'신고 파일을 시설관리자에게 전달하세요. 원본과 운영 정보는 변경되지 않아요.'),
  goBack()+button('preview36','내용 확인',true));
 const box=document.querySelector('.opDialog');
 box.canLeave=()=>!items.length&&!val('reason36')||confirm('작성 중인 내용을 닫을까요?');
 bind('deskBack',()=>{if(box.canLeave())desk()});
 const paint=()=>{
  el('thumb36').innerHTML=pictures(items)+items.map((f,i)=>button('drop36'+i,(i+1)+'번 제외')).join('')+(items.length?note(size(items)):'');
  items.forEach((f,i)=>bind('drop36'+i,()=>{items.splice(i,1);paint()}));
 };
 paint();
 const add=async job=>{
  const parent=el('thumb36');ok(items.length<3,'세 장까지 첨부할 수 있어요.');
  const result=await job();
  if(!parent.isConnected)return;
  live();ok(items.length<3,'세 장까지 첨부할 수 있어요.');items.push(result);paint();
 };
 el('photo36').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)try{await add(()=>image(f,'photo'))}catch(err){O.fail(err)}};
 bind('snap36',()=>add(capture));
 bind('preview36',()=>{
  live();const reason=val('reason36');ok(reason,'확인할 내용을 입력하세요.');
  const r=R.request(db(),d,target,reason);
  confirmRequest(d,r,items,official,()=>compose(d,target,reason,items));
 });
}
function confirmRequest(d,r,items,official,back){
 const name=title(d,r.target),p=r.proposal;
 dialog(official?'수정 요청 확인':'신고 내용 확인',hint(name)+note(p?.kind==='landing'?'계단참과 두 구간 연결 제안':p?'외부 지면 → 현재 층 연결 제안':'객체 검토 요청')+
  '<p class="planReason">'+esc(r.reason)+'</p>'+note('기준 리비전 '+(d.record?.revision??'미지정')+' · '+r.target.id)+pictures(items)+
  items.map((f,i)=>check('include'+i,(i+1)+'번 사진을 파일에 포함',false)).join('')+
  note('체크한 사진과 요청 내용을 파일에 담아요. 담당자에게 직접 전달하세요. 원본 PPRJ는 포함되지 않아요.'),
  button('back36','이전')+button('send36',official?'요청 파일 만들기':'신고 파일 만들기',true));
 bind('back36',back);
 bind('send36',()=>{
  ok(draw()===d&&edit(d)===official,'도면 또는 권한이 변경됐어요.');
  const chosen=items.filter((_,i)=>el('include'+i).checked);
  const packet=R.packet(db(),d,r,chosen);
  if(official){
   requireEdit(d);
   const media=[...(state.adm.reviewMedia||[]),...items.map(f=>({...f,request:r.id,sent:chosen.includes(f)}))];
   ok(media.reduce((s,x)=>s+x.data.length,0)<=16000000,'요청 사진 합계가 12 MB를 넘어가요. 완료 건을 정리하거나 사진을 줄이세요.');
   commit('도면 수정 요청 생성',n=>(n.planReviews??=[]).push({...r,sentCount:chosen.length}));
   state.adm.reviewMedia=media;
  }else packet.format='FacilityFieldReport';
  download(packet,official?'.ppatch':'.fmreport');closeModal();
  toast(official?'다운로드를 확인하고 FACI를 저장하세요.':'신고 파일을 시설관리자에게 전달하세요.');
 });
}
async function readReport(){
 const file=el('reportFile').files[0],source=el('reportFile');
 guard();ok(file?.size<=5400000,'신고 파일을 선택하세요.');
 const p=JSON.parse(await file.text());
 ok(p?.format==='FacilityFieldReport'&&p.schemaVersion===2&&typeof p.reason==='string'&&p.reason.trim()&&p.reason.length<=500&&Array.isArray(p.attachments)&&p.attachments.length<=3,'현장 신고 형식을 확인하세요.');
 const matches=[...V.model.drawings.values()].filter(d=>d.operational&&d.packageId===p.target?.packageId&&d.sourceId===p.target.drawingId);
 const d=matches[0];
 ok(matches.length===1&&draw()===d,'신고 기준과 같은 운영 도면을 선택하세요.');
 const t=R.target(db(),d,p.issue);
 ok(!d.hiddenObjectIds.has(t.id),'숨겨진 대상은 원본에서 확인하세요.');
 ok(F.canonical(t)===F.canonical(p.issue)||t.kind==='stair'&&F.canonical({...t,physicalId:d.source.objects.find(o=>o.id===t.id)?.stairLink?.physicalId})===F.canonical(p.issue),'신고 대상이 변경됐습니다.');
 ok(F.canonical(R.packet(db(),d,R.request(db(),d,t,p.reason)).target)===F.canonical(p.target),'리비전 또는 기준이 달라요. 원본을 다시 확인하세요.');
 const files=[];
 for(const a of p.attachments){
  ok(typeof a.data==='string'&&a.data.length<=1600000&&/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/.test(a.data),'사진 형식 오류');
  const blob=Uint8Array.from(atob(a.data.split(",")[1]),c=>c.charCodeAt(0));
  files.push(await image(new File([blob],'report.jpg',{type:'image/jpeg'}),a.kind==='capture'?'capture':'photo'));
 }
 if(!source.isConnected)return;
 requireEdit(d);compose(d,t,p.reason,files);
}
const resultFor=r=>{
 const base=V.model.drawings.get(r.source);
 const matches=[...V.model.drawings.values()].filter(d=>R.reply(r,d,base)&&state.container.history.events.some(e=>e.type==='drawing-approve'&&e.drawingId===d.id&&e.previousDrawingId===base.id&&e.recordedAt>=r.at));
 return matches.length===1?matches[0]:null;
};
function status(r){
 if(r.status==='withdrawn')return '철회';
 if(r.status==='closed')return V.model.drawings.get(r.result)?.operational?'처리 완료':'완료 후 운영본 변경';
 return resultFor(r)?'반영 확인 필요':V.model.drawings.get(r.source)?.operational?'수정본 대기':'대응 도면 확인 필요';
}
function history(){
 const rows=[...records()].reverse();
 dialog('수정 요청함',hint('수정된 PPKG2를 검토하고 운영본으로 승인한 후 해당 요청의 반영을 확인하세요.')+
  (admin()?'<details><summary>현장 신고 가져오기</summary><label class="opField">현재 도면의 .fmreport<input type="file" id="reportFile"></label>'+button('readReport','신고 검토')+'</details>':'')+
  (rows.map((r,i)=>row('req'+i,status(r)+' · '+title(V.model.drawings.get(r.source),r.target),r.at.slice(0,10)+' · '+r.reason)).join('')||note('아직 수정 요청이 없어요.')),goBack());
 bind('deskBack',desk);bind('readReport',readReport);rows.forEach((r,i)=>bind('req'+i,()=>detail(r)));
}
function detail(r){
 const d=V.model.drawings.get(r.source),result=resultFor(r),files=admin()?photos(r):[],active=r.status==='sent'&&admin();
 const finish=active&&result,cleanup=admin()&&r.status!=='sent'&&files.some(f=>!f.evidence);
 dialog('수정 요청 · '+status(r),hint(title(d,r.target))+'<p class="planReason">'+esc(r.reason)+'</p>'+
  note('요청 '+r.id+' · '+r.at.slice(0,10)+' · 전달 사진 '+r.sentCount+'장')+
  (r.doneAt?note('처리일 '+r.doneAt.slice(0,10)+' · '+(r.result?V.model.drawings.get(r.result)?.source.name:'')):'')+
  pictures(files)+files.map((f,i)=>f.evidence?note((i+1)+'번 · 보존 증빙'):finish||cleanup?select('keep'+i,(i+1)+'번 첨부 · '+size([f]),['요청에 유지','시설 증빙으로 보존','첨부 삭제'],'요청에 유지'):'').join('')+
  (finish?check('reflect','승인한 '+result.source.name+'에서 요청 사항을 직접 확인했습니다.',false):'')+
  (finish||cleanup?note('첨부 삭제는 현재 FACI에만 적용됩니다. 원본 사진, 전달 파일, 이전 저장본과 요청 이력은 유지돼요.'):'')+
  (active?button('withdraw36','요청 철회')+button('again36','요청 파일 다시 받기')+(owner()?button('toDrive','Drive에 전달'):''):''),
  button('toLog','요청함')+(finish||cleanup?button('finish36',finish?'처리 완료':'첨부 정리',true):''));
 const live=()=>{guard();ok(records().includes(r),'요청함을 다시 여세요.')};
 bind('toLog',history);
 const packet=()=>{live();return R.packet(db(),d,r,files.filter(f=>f.sent))};
 bind('again36',()=>download(packet(),'.ppatch'));
 bind('toDrive',()=>drive(packet()));
 bind('withdraw36',()=>{
  live();if(!confirm('이 문서에서 철회할까요? 이미 보낸 파일은 회수되지 않아요.'))return;
  commit('수정 요청 철회',n=>Object.assign(n.planReviews.find(q=>q.id===r.id),{status:'withdrawn',doneAt:stamp()}));history();
 });
 bind('finish36',()=>{
  live();if(finish)ok(el('reflect').checked&&resultFor(r)===result,'승인한 운영 도면을 확인하세요.');
  const remove=files.filter((f,i)=>!f.evidence&&val('keep'+i)==='첨부 삭제');
  const keep=files.filter((f,i)=>!f.evidence&&val('keep'+i)==='시설 증빙으로 보존');
  ok(finish||remove.length||keep.length,'정리할 사진을 선택하세요.');
  if(remove.length&&!confirm('선택한 '+remove.length+'장('+size(remove)+')을 현재 FACI에서 삭제할까요? 저장 후 이 문서에서 복구할 수 없어요.'))return;
  const remaining=(state.adm.reviewMedia||[]).filter(f=>!remove.includes(f)).map(f=>keep.includes(f)?{...f,evidence:true}:f);
  commit(finish?'수정본 반영 확인':'요청 첨부 정리',n=>{
   const q=n.planReviews.find(v=>v.id===r.id);
   if(finish)Object.assign(q,{status:'closed',result:result.id,doneAt:stamp()});
   (q.cleanup??=[]).push({at:stamp(),removed:remove.length,preserved:keep.length});
  });
  state.adm.reviewMedia=remaining;history();toast('FACI를 저장해 주세요.');
 });
}
function receive(d){
 requireEdit(d);
 dialog('수정본 받기',hint('PieniPlan에서 전달받은 PPKG2를 후보로 추가해요. 기존 운영 도면은 승인할 때까지 유지돼요.')+
  row('fromFile','이 기기에서 열기','PPKG2 수정본 선택')+(owner()?row('fromDrive','Google Drive에서 받기','기관에서 허용한 파일을 직접 선택'):'')+
  note('검토 후 조회 → 이력 · 승인에서 변경 내용을 비교하세요. 관리 저장소 연결은 시스템 관리자가 담당해요.'),goBack());
 bind('fromFile',()=>{el('reply36').click()});bind('deskBack',desk);
 el('fromFile').insertAdjacentHTML('afterend','<input id="reply36" hidden type="file">');
 el('reply36').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{ok(file.size<=50*1024*1024&&JSON.parse(await file.text()).schemaVersion===2,'수정본은 PPKG2 파일을 선택하세요.');if(!e.target.isConnected)return;requireEdit(d);closeModal();await V.importFiles([file])}catch(err){O.fail(err)}
 };
 bind('fromDrive',()=>drive(null));
}
function drive(packet){
 guard();ok(owner(),'시스템 관리자만 연결할 수 있어요.');
 const doc=A.documentId,channel=new BroadcastChannel('fm-plan-'+crypto.randomUUID()),name=channel.name;
 const stop=()=>{channel.close();clearTimeout(timer)};
 const timer=setTimeout(stop,600000);
 channel.onmessage=async({data})=>{
  if(!owner()||doc!==A.documentId||el('endBridge')!==anchor)return stop();
  if(data==='ready'&&packet){channel.postMessage(packet);return}
  if(data==='sent'&&packet){stop();history();toast('Drive에 요청 파일을 추가했어요.');return}
  if(!packet&&data?.schemaVersion===2&&data.format==='PieniPlanPlanPackage'){
   channel.postMessage("received");stop();closeModal();await V.importFiles([new File([JSON.stringify(data)],'Drive.ppkg',{type:'application/json'})]);
  }
 };
 window.open('team.html?drive=1&exchange='+(packet?'send':'receive')+'#'+name,'_blank','noopener,noreferrer');
 dialog('Drive에서 연결 중',hint('새 탭에서 계정과 '+(packet?'전달할 폴더':'수정본')+'를 확인하세요. 이 창을 닫으면 연결이 끝나요. 연결 시간은 10분이에요.'),button('endBridge','연결 중지'));
 const anchor=el('endBridge');
 bind('endBridge',()=>{stop();closeModal()});
 document.querySelector('.opDialog').canLeave=()=>{stop();return true};
}
document.addEventListener('click',e=>{
 const zoom=e.target.closest('.planZoom');
 if(zoom){
  const group=zoom.closest('.planPhotos'),open=zoom.getAttribute('aria-expanded')!=='true';
  for(const item of group.querySelectorAll('.planZoom')){
   const show=open&&item===zoom;
   item.setAttribute('aria-expanded',String(show));
   item.setAttribute('aria-label',item.querySelector('img').alt+(show?' 축소':' 확대'));
  }
  zoom.scrollIntoView({block:'nearest'});return;
 }
 const a=e.target.closest('[data-area-card]');if(a)area(draw(),a.dataset.areaCard);
});
window.PlanDesk={shape,flat,interact,desk,history};
bind('planDesk',desk);
})();
