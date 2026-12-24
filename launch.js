/* Start page, local backup and FACI integration. */
(function(){
'use strict';
const O=FacilityOps,A=FacilityFaci,{esc,field,btn,pick,on,val}=FMRegister,$=id=>document.getElementById(id);
const need=(ok,msg)=>{if(!ok)throw Error(msg)};
const guide=[
 ['공간을 중심으로 관리해요','PieniPlan','도면','시설관리','PieniPlan에서 만든 도면을 열고, 공간에 사람과 시설 정보를 연결합니다. 도면이 없어도 대장으로 조사할 수 있어요.'],
 ['어디에 보관할까요?','이 기기','FACI','백업','혼자 쓸 때는 FACI 파일로 시작하세요. 일반 정보는 파일에서 읽을 수 있고 출입정보는 암호화됩니다.'],
 ['함께 일하는 방법','Google','기관 Drive','팀','기관 개설자의 드라이브에 공동 업무를 둡니다. 운영자가 연결한 주소에서 로그인하고 승인된 범위로 참여하세요.'],
 ['현장에서 바로 확인해요','공간 QR','자산','점검','QR로 대상을 찾고 점검과 신고를 남기세요. 보안 자료는 관리자가 따로 배포합니다.'],
 ['종이 대장 없이 조사해요','대장','바코드','동기화','부서를 신청하고 승인받은 뒤 공간을 선택하세요. 연속 인식한 기록을 동기화하고 누락과 위치 차이를 검토합니다.']
];
function intro(i=0){
 const [title,...a]=guide[i];
 O.dialog('시설관리 시작하기 · '+(i+1)+' / '+guide.length,'<div class="fmSlide" tabindex="0" id="fmPage"><div class="fmFlow">'+a.slice(0,3).map(s=>'<span>'+s+'</span>').join(' → ')+'</div><h2>'+title+'</h2><p>'+a[3]+'</p></div>',
 (i?btn('backSlide','이전'):'')+btn('nextSlide',i===4?'시작 화면으로':'다음',true));
 $('opClose').textContent='건너뛰기';const el=$('fmPage');let start;
 el.focus();const next=()=>i===4?closeModal():intro(i+1),prev=()=>i&&intro(i-1);
 on('backSlide',prev);on('nextSlide',next);
 el.closest('.modal').addEventListener('keydown',e=>{if(e.key==='ArrowRight')next();if(e.key==='ArrowLeft')prev()});
 el.ontouchstart=e=>start=e.touches[0].clientX;el.ontouchend=e=>{const x=e.changedTouches[0].clientX-start;if(Math.abs(x)>45)x<0?next():prev()};
}
function online(inventory){
 const address=localStorage.getItem('fm.workspace')||'';
 O.dialog(inventory?'재물조사 참여':'Google 계정으로 시작','<div class="registry"><p>기관에서 받은 Google 웹 앱 주소를 연결하세요. 개설자의 내 드라이브에 공동 업무를 기록합니다. 개인 Google 계정은 본인 전용 배포에서 사용할 수 있습니다.</p>'+
 field('workspaceUrl','기관 웹 앱 주소 · script.google.com',address,'url')+'<p>기관 담당자가 제공한 주소인지 확인하세요. 이 브라우저에 주소만 기억합니다.</p>'+btn('workspaceLogin','Google로 계속',true)+btn('workspaceDemo','예시로 체험')+'</div>');
 const target=location.hash.match(/^#\/([ar])\/([a-zA-Z0-9_-]{8,100})$/);
 const suffix=target?'?target='+target[2]:inventory?'?task=inventory':'';
 O.bind('workspaceLogin',()=>{
  const url=val('workspaceUrl');need(/^https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+\/|macros\/)s\/[\w-]+\/exec$/.test(url),'Google Apps Script의 /exec 주소를 확인하세요.');
  localStorage.setItem('fm.workspace',url);window.open(url+suffix,'_blank','noopener,noreferrer');
 });
 O.bind('workspaceDemo',()=>window.open('team.html?demo'+suffix.replace('?','&'),'_blank','noopener'));
}
on('startGuide',()=>intro());on('googleEntry',()=>online(false));on('inventoryEntry',()=>online(true));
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
O.bind('opRegister',()=>{
 O.guard();const me={id:state.identity.id,rank:3,epoch:1},id=A.documentId;
 need(me.id===state.container.crypto.ownerId,'독립 FACI의 조사는 시스템 관리자가 엽니다. 공동 조사는 시작 화면에서 참여하세요.');
 O.dialog('재산관리','<div id="localReg"></div>');
 FMRegister.open($('localReg'),{local:true,me,key:id,read:()=>state.pub.rounds,send:async m=>{
  const live=FacilityWorkflows.context();live();need(A.documentId===id&&state.identity.id===me.id,'계정이 변경되었습니다.');
  if(['create','close','submit'].includes(m.action))await backup('before');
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
 '<details><summary>스티커 인쇄</summary>'+field('qrRoot','서비스 주소',new URL('./',location.href).href)+btn('makeLabel','한 장')+btn('allLabels','전체')+btn('printLabels','인쇄 · PDF')+'<div id="qrBatch"></div></details>':
 '<p>운영 도면에 공간이나 자산을 등록하면 QR과 점검을 사용할 수 있습니다.</p>')+'</div>');
 if(!items.length)return;
 const selected=()=>items[+val('fieldId')];
 function change(){
  const a=selected().a,extra=(state.pub.fieldInfo||[]).find(x=>x.id===a?.id);
  $('fieldAction').innerHTML=!a?O.note('공간 QR은 시설관리 공간 ID로 식별합니다.'):
   pick('fieldStatus','점검 결과',['사용','점검 필요','수리 중'],a.status)+field('fieldNote','일반 점검 메모')+field('nextCheck','다음 점검 예정일',extra?.next||'','date')+
   '<details><summary>재산 연결 · 추가 정보</summary>'+pick('property','개별 실물 · 직접 선택',[['','연결 안 함'],...props.map(x=>[x.code,x.code+' · '+x.name])],extra?.code)+field('customLabel','항목명',extra?.label)+field('customValue','일반 정보',extra?.value)+'</details>'+btn('fieldSave','점검 기록',true)+
   '<p>최근 점검</p>'+O.db().events.filter(x=>x.target===a.id&&x.action==='점검').slice(-5).reverse().map(x=>O.note([x.effective,x.note].join(' · '))).join('');
  O.bind('fieldSave',()=>{
   const info={id:a.id,next:val('nextCheck'),code:val('property'),label:val('customLabel'),value:val('customValue')};
   const rest=(state.pub.fieldInfo||[]).filter(x=>x.id!==a.id);
   need(!info.code||!rest.some(x=>x.code===info.code),'이미 다른 실물에 연결한 번호입니다.');
   O.commit('현장 점검',d=>Facilities.asset(d,FacilityPpkgViewer.model,a.id,'점검',{status:val('fieldStatus')},{note:val('fieldNote')||val('fieldStatus')}));
   state.pub.fieldInfo=[...rest,info];change();toast('점검을 기록했습니다. FACI를 저장하세요.');
  });
 }
 function labels(all){
  const root=val('qrRoot');need(/^https:\/\/[^?#\s]+\/$/.test(root),'끝에 /가 있는 HTTPS 주소를 입력하세요.');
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
 $('googleEntry').textContent='기관 로그인 · 점검 및 신고';
 $('startGuide').insertAdjacentHTML('afterend',btn('qrReport','비로그인 신고'));
 O.bind('qrReport',()=>{
  O.dialog('시설 이상 신고',O.note('긴급 상황은 즉시 현장 담당자에게 직접 연락하세요. 분류만 접수하며 개인 정보나 사진을 수집하지 않습니다.')+
   pick('incidentType','분류',['고장','누수','파손','기타'])+btn('sendIncident','신고 접수',true));
  O.bind('sendIncident',async()=>{
   const url=state.siteConfig?.reportUrl;
   need(/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(url),'이 기관은 비로그인 접수를 연결하지 않았습니다. 기관 로그인이나 직접 연락을 이용하세요.');
   const result=await fetch(url,{method:'POST',credentials:'omit',body:new URLSearchParams({id:route[2],issue:val('incidentType')}),signal:AbortSignal.timeout(15000)});
   need(result.ok&&await result.text()==='OK','접수를 확인하지 못했습니다. 담당자에게 문의하세요.');closeModal();toast('접수했습니다.');
  });
 });
}else if(location.hash==='#/i')online(true);
})();
