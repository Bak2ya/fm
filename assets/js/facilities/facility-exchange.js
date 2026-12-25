/* Explicit, restricted interchange between independent FACI and shared operations. */
(function(){
'use strict';
const O=FacilityOps,A=FacilityFaci,V=FacilityPpkgViewer,X=Facilities,F=FacilityFaciCore;
const {dialog,note,button,check,bind,guard,commit,admin,db}=O,esc=FacilityPpkgRender.esc;
const by=id=>document.getElementById(id);
function roomsForShare(){
 if(!A.active||!V.model)return [];
 return state.pub.spaces.flatMap(room=>{
  const space=V.model.spaces.get(room.spaceUuid),d=space?.drawing;
  if(!d?.operational)return [];
  const label=[V.model.buildings.find(b=>b.id===d.buildingId)?.name,d.source.name,room.no,room.name||space.object.name,room.spaceUuid.slice(-8)].filter(Boolean).join(' · ');
  return [{room,label}];
 }).concat((db().zones||[]).filter(z=>V.model.drawings.get(z.source)?.operational).map(z=>({
  room:{id:z.id,zone:true},label:[V.model.drawings.get(z.source).source.name,'공용 구역',z.name,z.id.slice(-8)].join(' · ')
 })));
}
function rooms(id){
 const floor=currentFloor(),rows=floor?.rooms?.filter(r=>r.spaceUuid&&!r.ppkgReadOnly&&state.pub.spaces.some(s=>s.id===r.id))||[];
 const zones=O.db().zones?.filter(z=>z.source===floor?.id)||[];
 return '<fieldset id="constructionRooms" data-floor="'+esc(floor?.id)+'"><legend>관련 공간 · 현재 운영 도면</legend>'+
 rows.map((r,i)=>'<label class="opCheck"><input type="checkbox" value="'+esc(r.id)+'" '+(r.id===id?'checked':'')+'>'+esc([r.no,r.name||r._ppkg?.object.name,r.spaceUuid.slice(-8)].filter(Boolean).join(' · '))+'</label>').join('') +zones.map(z=>'<label class="opCheck"><input type="checkbox" value="'+esc(z.id)+'" '+(z.id===id?'checked':'')+'>'+esc(z.name)+' · 관리 구역</label>').join('')+'</fieldset>'+
 check('constructionAll','특정 공간에 연결하지 않는 공사',false)+'<p id="constructionError" role="alert"></p>';
}
function checked(){
 try{
  guard();const floor=currentFloor();
  X.assert(floor?.operational&&floor.id===by('constructionRooms').dataset.floor,'운영 도면을 선택한 후 다시 열어 주세요.');
  const ids=[...by('constructionRooms').querySelectorAll('input:checked')].map(el=>el.value);
  X.assert((ids.length>0)!==by('constructionAll').checked&&ids.every(id=>O.db().zones?.some(z=>z.source===floor.id&&z.id===id)||floor.rooms.some(r=>r.id===id&&r.spaceUuid&&!r.ppkgReadOnly)),'관련 공간을 선택하거나 공간 미연결 공사를 선택하세요.');
  X.assert(by('cTitle').value.trim(),'공사명을 입력하세요.');
  const a=by('cStart').value,b=by('cEnd').value;
  X.assert(!a||!b||a<=b,'공사 기간을 확인하세요.');
  X.assert(['cTotal','cGov','cSchool','cOther'].every(k=>by(k).validity.valid&&Number.isSafeInteger(Number(by(k).value))&&Number(by(k).value)>=0),'금액은 0원 이상 정수로 입력하세요.');
  return ids;
 }catch(e){by('constructionError').textContent=e.message;by('constructionError').scrollIntoView({block:'nearest'});return null}
}
function list(){
 const rooms=roomsForShare(),keys=new Map(rooms.map(({room})=>[room.spaceUuid||room.id,room.id]));
 const rows=rooms.map(({room:r,label})=>({id:r.id,label,kind:'room',usage:r.usage||'',used:r.inUse??null,department:r.department||''}));
 for(const a of db().assets.filter(X.active)){
  const d=[...V.model.drawings.values()].find(d=>d.operational&&X.belongs(a,d));
  if(!keys.has(a.position.spaceUuid||a.position.zoneId)||!d||X.collision(d,a.position,V.model))continue;
  rows.push({id:a.id,kind:'asset',label:a.name,category:a.type,qr:a.qr||'',status:a.status,location:keys.get(a.position.spaceUuid||a.position.zoneId)});
 }
 return rows;
}
async function exportUI(){
 guard();X.assert(V.model?.drawings?.size,'공유할 운영 도면을 먼저 준비하세요.');const doc=state.container,actor=state.identity,rows=list(),all=rows.length;
 for(const d of V.model.drawings.values())if(d.operational)rows.push({id:'drawing-'+(await F.hash(d.id)),kind:'drawing',label:[V.model.buildings.find(b=>b.id===d.buildingId)?.name,d.source.name].join(' · '),plan:'r'+(d.record?.revision||1)+' · '+(d.record?.fingerprint||d.packageRevision||'구형').slice(0,12)});
 guard();if(doc!==state.container||actor!==state.identity||!by('publishList'))return;
 dialog('공동 업무 목록 내보내기',note('공유할 항목을 선택하세요. 명칭·ID·사용 여부·부서·용도·자산 상태·연결 공간·도면 버전명만 담습니다. 보안정보·메모·도면 형상은 제외합니다.')+
 note('공용 구역 포함 · 제외 '+db().assets.filter(x=>X.active(x)&&!rows.some(r=>r.id===x.id)).length+'개 · '+db().assets.filter(x=>X.active(x)&&!rows.some(r=>r.id===x.id)).map(x=>x.name).join(', '))+
 '<div class="actions">'+button('allRows','모두 선택')+button('noneRows','선택 해제')+'</div>'+check('withQR','자산 QR ID도 포함',false)+
 '<div id="teamRows">'+rows.map((r,i)=>check('teamRow'+i,[r.kind==='asset'?'자산':r.kind==='drawing'?'도면':'공간',r.label,r.department||r.status||r.plan].filter(Boolean).join(' · '),false)).join('')+'</div>',
 button('getRows','선택 목록 저장',true));
 for(const [k,v] of [['allRows',true],['noneRows',false]])bind(k,()=>rows.forEach((_,i)=>by('teamRow'+i).checked=v));
 bind('getRows',()=>{
  guard();X.assert(doc===state.container&&actor===state.identity&&F.canonical(list())===F.canonical(rows.slice(0,all)),'업무가 바뀌었습니다. 목록을 다시 여세요.');
  const chosen=rows.filter((_,i)=>by('teamRow'+i).checked).map(r=>r.kind==='asset'&&!by('withQR').checked?{...r,qr:''}:r);
  X.assert(chosen.length&&chosen.every(r=>!r.location||chosen.some(x=>x.id===r.location)),'항목을 선택하세요. 자산은 해당 공간도 함께 선택하세요.');
  const b=new Blob([JSON.stringify({format:'FM-Operations-1',doc:doc.id,rows:chosen})],{type:'application/json'});
  X.assert(b.size<3500000,'3.5 MB 미만으로 나누어 선택하세요.');
  downloadBlob(b,'FM-operations-'+X.day()+'.json');
 });
}
function results(packet){
 X.assert(V.model?.drawings?.size,'운영 도면을 먼저 준비하세요.');
 const {rows,doc}=packet;
 X.assert(packet.format==='FM-Results-1'&&doc===A.documentId&&Array.isArray(rows)&&rows.length<=20000,'같은 FACI에서 시작한 결과 목록을 선택하세요.');
 X.assert(!packet.source||typeof packet.source==='string'&&/^[A-Za-z0-9_-]{8,100}$/.test(packet.source),'공동 원본 ID를 확인하세요.');
 const map=new Map(list().map(r=>[r.id,r])),seen=new Set(),allowed=['사용','점검 필요','수리 중','보관'];
 const display=v=>v==null?'미지정':typeof v==='boolean'?v?'사용':'미사용':v;
 const diffs=[],stateAt=state.pub.syncPoint;
 X.assert(Number.isSafeInteger(packet.seq)&&packet.seq>=0&&(!stateAt||stateAt.source===(packet.source||'legacy')&&stateAt.seq<=packet.seq),'이전 결과 또는 다른 기관입니다. 연결과 버전을 확인하세요.');
 for(const row of rows){
  X.assert(typeof row.id==='string'&&!seen.has(row.id)&&row.initial?.id===row.id,'대상 ID 오류');seen.add(row.id);
  const local=map.get(row.id);
  if(row.kind==='room'&&!state.pub.spaces.some(x=>x.id===row.id)){diffs.push({warning:'공용 구역 · 수동 확인 · '+String(row.label)});continue}
  if(!local||local.kind!==row.kind){diffs.push({warning:'수동 확인 · '+String(row.label)+' · 도면 또는 미연결 대상'});continue}
  if(row.kind==='asset'&&(local.location!==row.location||!allowed.includes(row.status)||row.category!==local.category)){
   diffs.push({warning:'위치·교체·종료 확인 · '+local.label+' · '+row.status});continue;
  }
  for(const key of row.kind==='room'?['department','used','usage']:['status']){
   if(key==='usage'&&row[key]===undefined)continue;
   const base=stateAt?.fields?.find(x=>x.id===row.id&&x.key===key);
   const before=base?base.after:row.initial[key]??(key==='usage'?'':null),after=row[key],current=local[key];
   if(current===after)continue;
   X.assert(key==='department'||key==='usage'?typeof after==='string'&&after.length<=100:key==='used'?(typeof after==='boolean'||after===null):allowed.includes(after),'업무 값 형식 오류');
   const title=[local.label,{usage:'용도',department:'관리부서',used:'사용 여부',status:'상태'}[key],display(before)+' → '+display(after),'현재 '+display(current)].join(' · ');
   diffs.push({key,id:row.id,after,title:(current!==before?'충돌 · 양쪽 변경 · ':'')+title,conflict:current!==before});
  }
 }
 return diffs;
}
function merge(body,chosen){
 const changes=new Map();
 commit('공동 결과 검토 반영',n=>{
  for(const x of chosen){
   const meta={note:'공동 결과 r'+body.seq};
   if(x.key==='status')X.asset(n,V.model,x.id,'정보 수정',{status:x.after},meta);
   else{
    const r=state.pub.spaces.find(r=>r.id===x.id);
    changes.set(r,X.allocate(n,r,{...changes.get(r),[x.key==='used'?'inUse':x.key]:x.after},meta));
   }
  }
 });
 for(const [r,values] of changes)Object.assign(r,values);
 const fields=new Map((state.pub.syncPoint?.fields||[]).map(x=>[x.id+'/'+x.key,x]));
 const current=new Map(list().map(x=>[x.id,x]));
 for(const row of body.rows){
  const a=current.get(row.id);
  if(!a||a.kind!==row.kind||a.location!==row.location)continue;
  for(const key of row.kind==='room'?['department','used','usage']:['status'])if(a[key]!==undefined&&a[key]===row[key])fields.set(row.id+'/'+key,{id:row.id,key,after:a[key]});
 }
 state.pub.syncPoint={source:body.source||'legacy',seq:body.seq,fields:[...fields.values()]};
 setDirty();
}
function review(){
 guard();const input=by('resultFile'),actor=state.identity,doc=state.container;
 return (async()=>{
  const file=input.files[0];X.assert(file&&file.size<=8000000,'8 MB 이하 공동 결과를 선택하세요.');
  const body=JSON.parse(await file.text());guard();
  if(input!==by('resultFile')||doc!==state.container||actor!==state.identity)return;
  let items=results(body);
  if(by('autoResults').checked){
   const safe=items.filter(x=>x.key&&!x.conflict);
   if(safe.length||!items.length){merge(body,safe);items=results(body);renderAll();toast(safe.length+'건 반영 · FACI를 저장하세요.')}
  }
  dialog('공동 결과 비교',note('마지막 합의값 → 공동 원본 · 현재 FACI 값입니다. 파일 작성자와 최신 여부를 직접 확인하세요. 선택한 값은 오늘 기록으로 추가합니다. 충돌·도면·자산 위치 변경은 수동으로 검토하세요.')+
   (items.map((item,i)=>item.warning?note(item.warning):check('useResult'+i,item.title,false)).join('')||note('다른 값이 없습니다.')),
   items.some(x=>x.title)?button('useResults','선택 적용',true):!items.length?button('useResults','현재 값으로 기준 저장',true):'');
  bind('useResults',()=>{
   guard();X.assert(actor===state.identity&&doc===state.container&&F.canonical(items)===F.canonical(results(body)),'업무 변경 후에는 다시 검토하세요.');
   const chosen=items.filter((_,i)=>by('useResult'+i)?.checked);X.assert(chosen.length||!items.length,'반영할 항목을 선택하세요.');
   if(!confirm(chosen.length+'건을 이 FACI에 적용할까요?'))return;
   merge(body,chosen);
   closeModal();renderAll();toast('선택한 값을 적용했습니다. FACI를 저장하세요.');
  });
 })();
}
// One-time, in-memory pairing on the same origin. Never send a FACI or login credential.
let link=null;
function disconnect(){
 if(link){link.port.close();clearTimeout(link.timer);link=null}
}
window.addEventListener('pagehide',disconnect);
function receive(){
 guard();disconnect();
 const id=A.documentId,user=state.identity,code=crypto.randomUUID();
 const port=new BroadcastChannel('fm.review.'+code);
 const current=()=>admin()&&A.documentId===id&&user===state.identity&&user?.id===state.container.crypto.ownerId;
 X.assert(current(),'문서 소유자만 받을 수 있어요.');
 const automatic=by('autoResults').checked;
 link={port,timer:setTimeout(disconnect,1800000),code,automatic};
 by('pairResult').innerHTML='<label>같은 브라우저의 기관 설정에 붙여 넣으세요<input id="pairKey" readonly></label>'+button('unlink','연결 중지');
 by('pairKey').value=code;by('pairKey').onclick=e=>e.target.select();
 bind('unlink',()=>{disconnect();open()});
 port.onmessage=({data:body})=>{
  if(!current()||link?.port!==port){port.close();return}
  if(body.probe===id){port.postMessage({ready:id});return}
  if(body.doc!==id)return;
  try{
   guard();
   let items=results(body);
   const safe=items.filter(x=>x.key&&!x.conflict);
   if(safe.length&&(!automatic||!state.pub.syncPoint)&&!confirm('연결한 공동 원본 r'+body.seq+'에서 충돌 없는 변경 '+safe.length+'건을 적용할까요? 개별 선택은 결과 파일을 이용하세요.'))return;
   if(safe.length){merge(body,safe);items=results(body);renderAll()}
   const msg='공동 결과 r'+body.seq+' · 반영 '+safe.length+'건 · 수동 확인 '+items.length+'건';
   toast(msg+(safe.length?' · FACI를 저장하세요.':''));
   port.postMessage({notice:msg});
  }catch(e){port.postMessage({notice:e.message});toast(e.message)}
 };
}
function open(){
 const cloud=state.siteConfig?.googleService;
 const here=location.hostname==='127.0.0.1'&&location.port==='8768';
 const owner=admin()&&state.identity?.id===state.container.crypto.ownerId;
 dialog('공동 운영',note(cloud?'Google 계정으로 공동 업무를 엽니다.':here?'이 컴퓨터에서 실행 중인 공동 서버로 연결합니다.':'내 Drive에는 직접 고른 업무 목록만 저장합니다. 부서별 권한이 필요하면 기관의 연결 주소를 이용하세요.')+
 button('launchTeam',cloud?'Google로 시작하기':here?'공동 서버 화면 열기':'Google로 시작하기',true)+(!cloud&&!here?button('launchDemo','예시로 체험'):'')+
 (owner?'<h3>독립 FACI와 교환</h3>'+note('기관의 공유 대상과 파일 수령자를 먼저 확인하세요. 업무 목록은 일반 정보이며 자동 전송되지 않습니다.')+button('publishList','공동 업무 목록 만들기')+
 '<h3>공동 업무 결과</h3><label class="opField">공동 결과 파일<input id="resultFile" type="file" accept=".json"></label>'+button('resultLoad','결과 비교')+check('autoResults','충돌 없는 일반 변경은 비교 시 자동 반영',false)+
 (window.BroadcastChannel&&V.model?.drawings?.size?note('같은 주소와 브라우저의 두 탭에서만 사용해요. 처음 반영 후 공동 화면을 새로고침할 때 일반 변경을 받습니다. 연결은 30분 후 종료돼요. Apps Script는 결과 파일을 사용하세요.')+button('pairReceive',link?'새 연결 코드 발급':'두 탭 연결하기')+'<div id="pairResult">'+(link?button('unlink','연결 중지'):'')+'</div>':''):''));
 bind('pairReceive',receive);bind('unlink',()=>{disconnect();open()});
 bind('launchTeam',()=>window.open(cloud?new URL('/api/login',cloud).href:here?'team.html':'team.html?drive=1','_blank','noopener'));bind('launchDemo',()=>window.open('team.html?demo','_blank','noopener'));bind('publishList',exportUI);bind('resultLoad',review);
}
bind('teamOpen',open);bind('teamStart',open);
window.FacilityExchange={disconnect,merge,rooms,checked,roomsForShare,list,results};
})();
