/* The public site never reads a cross-origin session. The institution host
   resolves the current account and role using a fresh same-origin request. */
(()=>{
'use strict';
const get=id=>document.getElementById(id),overlay=get('dataOverlay'),home=get('welcome'),list=get('fmChapters');
const account=get('fmAccount'),menu=get('accountMenu'),choice=get('googleEntry'),{btn}=FMRegister;
const topics=[
 ['건물에서 공간까지','층과 도면을 오가며 필요한 공간을 찾으세요.','도면에서 방을 선택하면 연결된 공간 정보와 설비를 확인할 수 있어요. 입체 보기에서 회전하고 확대해 보세요.'],
 ['PieniPlan과 연결','도면을 가져와 시설 정보와 연결하세요.','PieniPlan에서 만든 PPKG를 열고 변경한 도면을 검토해요. 공간 정보는 별도로 관리하고 형상 수정은 PieniPlan에서 진행해요.'],
 ['시설과 현장 점검','QR로 설비를 찾고 점검 결과를 남기세요.','공간과 설비에 붙인 QR을 읽어 점검하거나 이상을 신고해요. 소화기와 냉난방기처럼 위치를 등록한 주요 시설을 도면에서 찾아보세요.'],
 ['기관과 함께 관리','담당 업무와 시설 예약 일정을 공유하세요.','기관이 연결한 Google 계정으로 로그인하세요. 초대받은 구성원은 역할에 맞춰 점검하고, 재물조사는 소속을 신청한 뒤 승인받아 참여해요.'],
 ['출입정보 보호','민감한 출입정보는 따로 보호하세요.','FACI의 출입 암호와 출입 메모는 암호화돼요. 보안 자료는 권한을 확인한 수령자에게 별도로 전달하고, 공동 업무와 일반 메모에는 비밀을 적지 마세요.'],
 ['내 파일과 백업','내 기기에 저장하고 백업을 준비하세요.','도면과 관리 정보를 FACI 한 파일에 담아 보관해요. 지원 브라우저에서는 앱이 열린 동안 자동 백업할 폴더를 선택할 수 있어요. 복구키는 따로 보관하세요.']
];
const roles=['현장 담당자','시설 관리자','관리 책임자','시스템 관리자'];
const tasks={schedule:['시설예약 조회','날짜나 공간별로 사용 시간을 확인하세요.',0],inventory:['재물조사','담당 부서의 물품을 확인하고 조사 결과를 동기화하세요.',3],fire:['소방시설 점검','점검할 소방시설을 찾고 상태를 기록하세요.',2],report:['시설 이상 신고','장소와 설비를 선택해 문제를 알려주세요.',0],work:['시설관리','공동 업무와 요청을 확인하세요.',1],security:['오프라인 보안 자료','개인 키와 별도로 받은 보안 자료를 준비하세요.',4]};
const route=location.hash.match(/^#\/(a|r)\/([\w-]{8,100})$/),inv=location.hash.match(/^#\/(i|inventory)(?:\/([\w-]{8,100}))?$/);
const task=location.hash==='#/schedule'?'schedule':location.hash==='#/inspection'?'fire':inv?'inventory':location.hash==='#/fire'?'fire':location.hash==='#/report'?'report':'';
let session=null,role=null,org='',local=false;
const track=get('fmTrack'),frame=get('fmFrame'),flow=get('fmFlow'),fold=home.querySelector('.fmFold');
const model=fold.querySelector('.fmModel'),plan=model.querySelector('img'),anchor=get('flowAnchor');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const art=i=>'<img src="assets/images/feature-'+i+'.webp" loading="lazy" alt="">';
function rise(el){
 if(!reduced.matches)el.animate([{opacity:.25,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:300,easing:'ease-out'});
}
function diagram(){
 const items=[
['PieniPlan','도면 · 공간 정보',1,'도면 파일을 불러오고, 현장에서 찾은 수정 사항을 PieniPlan에 파일로 전달해요.'],
['Excel 재산대장','기존 전산 자료',2,'기존 전산에서 내보낸 재산대장과 현장 조사 결과를 대조해요.'],
['직접 등록','도면 없이 시작',0,'건물과 호실부터 등록하고 설비와 담당 부서를 연결해요.'],
['공간·시설','위치와 이력',-1,'강의실을 선택해 담당 부서와 설치한 설비, 수리 이력을 확인해요.'],
['현장 점검','점검과 조치',-3,'현장에서 소화기를 찾아 상태를 기록하고 필요한 조치를 요청해요.'],
['재물조사','대장과 대조',-4,'호실별 물품을 확인하고 미확인 항목과 위치가 다른 물품을 모아 봐요.'],
['출입정보','권한별 보호',4,'출입 암호와 메모는 권한을 확인한 뒤 FACI에서 별도로 관리해요.']];
 const modes=[['내 기기',0,'인터넷 없이 FACI 파일로','도면과 기록을 내 기기에 파일로 저장해요. 다른 기기에서 이어갈 때는 최신 파일을 옮겨 주세요.'],['개인 Drive',-1,'내 Google Drive에 저장해요','일반 업무를 내 계정으로 저장하고 여러 기기에서 이어가요. 같은 파일은 한 기기씩 편집해요.'],['기관 공동 운영',3,'Google 계정으로 함께 관리해요','기관이 관리하는 Google Drive에 일반 업무 기록을 보관해요. 도면과 민감한 출입정보는 별도 FACI 파일에서 관리해요.'],['자체 설치',5,'기관 내부망에서 운영해요','기관의 서버에 직접 설치하고 자료 보관과 접근 권한을 관리해요. 전산 담당자와 함께 준비해 주세요.']];
 const caption=get('flowCaption'),lines=get('flowLines'),keys=[],paths=[];
 function choose(i){
  const active=[[0,3],[1,5],[2,3,4,6],[0,2,3],[2,4],[1,5],[2,6]][i];
  keys.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
  paths.forEach((p,j)=>p.classList.toggle('on',active.includes(j)));
  caption.innerHTML='<b>'+items[i][0]+'</b><span>'+items[i][3]+'</span>'+(i===0?'<a target="_blank" rel="noopener noreferrer" href="https://bak2ya.github.io/PieniPlan/">PieniPlan 알아보기 ↗</a>':'');
  rise(caption);
 }
 items.forEach(([name,sub,k],i)=>{
  const b=document.createElement('button');
  b.innerHTML=(k>=0?art(k):FMCampus.taskArt(-k-1))+'<span>'+name+'<em>'+sub+'</em></span>';
  b.onclick=()=>choose(i);
  get(i<3?'flowFrom':'flowTo').append(b);keys.push(b);
  const y=i<3?200+(i-1)*100:50+(i-3)*100;
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');
  path.setAttribute('d',i<3?'M220 '+y+' C310 '+y+' 295 200 410 200':'M595 200 C720 200 690 '+y+' 780 '+y);
  lines.append(path);paths.push(path);
 });
 choose(0);
 const options=get('fmModes'),detail=get('fmExplain');
 modes.forEach(([name,k,h,p],i)=>{
  const b=document.createElement('button');
  b.innerHTML=(k===-1?FMCampus.taskArt(0):art(k))+name;
  b.onclick=()=>{
   for(const a of options.children)a.setAttribute('aria-pressed',a===b);
   detail.innerHTML='<small>'+name+'</small><h3>'+h+'</h3><p>'+p+'</p>';
   rise(detail);
  };
  options.append(b);
 });
 options.children[2].click();
}
let travel=0,delta,scheduled=false;
function updateFlow(){
 scheduled=false;
 if(!travel)return;
 const progress=Math.min(1,Math.max(0,overlay.scrollTop/travel));
 const t=progress*progress*(3-2*progress);
 const atFlow=t>=.52;
 const focus=document.activeElement;
 const switchFocus=(atFlow?fold:flow).contains(focus);
 fold.inert=atFlow;flow.inert=!atFlow;
 if(switchFocus)(atFlow?get('flowTitle'):fold.querySelector('h1')).focus({preventScroll:true});
 frame.style.setProperty('--first',Math.max(0,1-t*2));
 frame.style.setProperty('--second',Math.max(0,t*2-1));
 plan.style.transform='translate3d('+delta.x*t+'px,'+delta.y*t+'px,0) scale('+(1+(delta.scale-1)*t)+')';
}
function measureFlow(){
 travel=0;
 track.classList.remove('moving');
 fold.inert=flow.inert=false;plan.style.transform='';
 if(home.hidden||flow.hidden||reduced.matches||innerWidth<900||innerHeight<680||innerWidth<=innerHeight)return;
 track.classList.add('moving');
 const size=frame.getBoundingClientRect();
 if(size.height+home.querySelector('.headSpace').offsetHeight>overlay.clientHeight+2){
  track.classList.remove('moving');return;
 }
 const from=model.getBoundingClientRect(),to=anchor.getBoundingClientRect();
 const transform=getComputedStyle(model).transform;
 const introShift=transform==='none'?0:new DOMMatrixReadOnly(transform).m42;
 if(!from.width)return;
 delta={x:to.left-from.left,y:to.top-from.top+introShift,scale:to.width/from.width};
 travel=track.offsetHeight-frame.offsetHeight;
 updateFlow();
}
overlay.addEventListener('scroll',()=>{
 if(travel&&!scheduled){scheduled=true;requestAnimationFrame(updateFlow)}
},{passive:true});
window.addEventListener('resize',measureFlow);
reduced.addEventListener('change',measureFlow);
plan.addEventListener('load',measureFlow);
document.fonts.ready.then(measureFlow);
diagram();
function jump(el,top=false){
 const showFlow=!top&&!flow.hidden;
 if(showFlow)el=get('flowTitle');
 const y=top?0:showFlow?travel||flow.getBoundingClientRect().top+overlay.scrollTop-62:get('fmStory').offsetTop-62;
 const smooth=!matchMedia('(prefers-reduced-motion:reduce)').matches;
 if(!travel&&smooth){el.focus({preventScroll:true});overlay.scrollTo({top:y,behavior:'smooth'});return}
 if(!smooth){overlay.scrollTo({top:y,behavior:'instant'});updateFlow();el.focus({preventScroll:true});return}
 if(top&&!fold.inert)el.focus({preventScroll:true});
 overlay.scrollTo({top:y,behavior:'smooth'});
}
get('fmTerms').onclick=()=>FacilityOps.dialog('이용 및 데이터 안내',
 '<div class="fmPolicy"><h3>내 기기와 Google Drive</h3><p>도면과 FACI, 출입정보는 기기에서 관리해요. Drive에 연결하면 Google 계정 식별 정보로 사용자를 확인하고, 앱이 만들거나 직접 선택한 작업 파일만 읽고 저장해요. 업무 목록과 조사 기록에 비밀을 입력하지 마세요.</p><p>로그아웃하면 이 탭의 인증 정보가 사라져요. 연결 설정은 이 브라우저에서 지울 수 있어요. 파일 삭제와 공유 권한은 Drive에서, 앱 접근 해제는 Google 계정에서 관리해요.</p><h3>이용 범위</h3><p>개인과 기관, 기업의 자체 사용·수정과 설치·유지보수 대행은 무료예요. 제품이나 수정본의 유료 판매·납품, 유료 서비스 제공은 제작자의 사전 허가가 필요해요. 외부 구성 요소는 각각의 이용 조건을 따라 주세요.</p></div>');
get('fmMore').onclick=()=>jump(get('fmStory').querySelector('h2'));
get('fmTop').onclick=()=>jump(choice,true);
get('brandTop').onclick=()=>{if(task||route)location.assign('./');else jump(choice,true)};
overlay.addEventListener('scroll',()=>home.classList.toggle('condensed',overlay.scrollTop>38),{passive:true});
function pane(show,focus=true){
 local=show;home.hidden=show;if(!show)requestAnimationFrame(measureFlow);get('offlinePane').hidden=!show;
 (show?get('fmContinueHost'):get('fmRecent')).append(get('fmContinue'));
 overlay.scrollTop=0;
 if(!show)FMIdentity.refresh();
 if(focus)get(show?'openDbBtn':'offlineEntry').focus({preventScroll:true});
}
get('offlineEntry').onclick=()=>{window.FMNewModules=null;pane(true)};get('fmBack').onclick=()=>pane(false);
get('workspaceHomeBtn').addEventListener('click',()=>pane(true,false));pane(new URLSearchParams(location.search).get('view')==='drawing',false);
function closeAccount(){menu.hidden=true;account.setAttribute('aria-expanded','false')}
for(const type of ['click','focusin'])document.addEventListener(type,e=>{if(!menu.hidden&&!menu.contains(e.target)&&!account.contains(e.target))closeAccount()});
overlay.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||get('modalHost').firstChild)return;
 if(!menu.hidden){closeAccount();account.focus()}else if(local)pane(false);
});
const service=()=>{try{
 const u=new URL(state.siteConfig?.googleService);
 if(u.protocol==='https:'||u.origin===location.origin&&u.hostname==='127.0.0.1')return u.origin;
}catch{}return ''};
async function online(action=task){
 if(!state.siteConfig)await loadSiteConfig();
 const params=new URLSearchParams();
 if(route)params.set('target',route[2]);
 if(action&&action!=='work')params.set('task',action);
 if(action==='inventory'&&inv?.[2])params.set('round',inv[2]);
 if(service()&&navigator.onLine){location.assign(service()+'/api/login?'+params);return}
 if(navigator.onLine&&!service()){
  params.set('drive','1');
  location.assign('team.html?'+params);return;
 }
 FacilityOps.dialog(tasks[action]?.[0]||'Google로 시작하기',
 '<div class="registry fmNotice"><img src="assets/images/feature-'+(tasks[action]?.[2]??3)+'.webp" alt=""><h3>'+(navigator.onLine?'아직 Google 연결이 설정되지 않았어요.':'지금은 오프라인이에요.')+'</h3><p>'+(navigator.onLine?'기관의 초대 링크가 있다면 그 링크를 열어 주세요. 예시에서는 실제 계정이나 Drive를 사용하지 않아요.':'Google 로그인은 인터넷 연결이 필요해요. 이 기기의 FACI 파일은 계속 사용할 수 있어요.')+'</p></div>',
 btn('offlineInstead','오프라인 사용')+btn('workspaceDemo','예시로 체험',true));
 get('offlineInstead').onclick=()=>{closeModal();pane(true)};
 get('workspaceDemo').onclick=()=>location.assign('team.html?demo&'+params);
}
function intro(i){
 const [title,,copy]=topics[i],last=i===topics.length-1;
 FacilityOps.dialog(title,'<div class="tour" id="fmPage" tabindex="-1"><img src="assets/images/feature-'+i+'.webp" alt=""><h2>'+title+'</h2><p>'+copy+'</p><div class="steps" aria-label="'+(i+1)+' / '+topics.length+'">'+topics.map((t,j)=>'<i class="'+(i===j?'here':'')+'"></i>').join('')+'</div></div>',
 (i?btn('backSlide','이전'):'')+btn('nextSlide',last?'시작 화면으로':'다음',true));
 const el=get('fmPage'),modal=el.closest('.modal');modal.classList.add('fmTour');
 get('opClose').textContent=last?'닫기':'건너뛰기';
 const next=()=>last?(get('opClose').click(),jump(choice,true)):intro(i+1),prev=()=>{if(i)intro(i-1)};
 if(i)get('backSlide').onclick=prev;
 get('nextSlide').onclick=next;
 modal.addEventListener('keydown',e=>{if(e.key==='ArrowRight')next();if(e.key==='ArrowLeft')prev()});
 let x;el.ontouchstart=e=>x=e.touches[0].clientX;el.ontouchend=e=>{const dx=e.changedTouches[0].clientX-x;if(Math.abs(dx)>50)dx>0?prev():next()};
 el.focus({preventScroll:true});
}
function card(i,title,copy,fn,id){
 const b=document.createElement('button');b.className='feature';if(id)b.id=id;
 b.innerHTML='<strong></strong><span></span><img loading="lazy" src="assets/images/feature-'+i+'.webp" alt=""><i aria-hidden="true">↗</i>';
 b.children[0].textContent=title;b.children[1].textContent=copy;b.onclick=fn;list.append(b);
}
function show(){
 const title=home.querySelector('h1'),desc=home.querySelector('.fmWords p'),tag=get('entryTag');
 const main=choice.querySelector('strong'),sub=choice.querySelector('small');
 list.replaceChildren();tag.hidden=true;
 choice.onclick=()=>online();
 if(task||route){
  const [name,description]=tasks[task]||['현장 점검','QR로 찾은 대상의 정보를 확인하고 점검이나 신고를 남기세요.'];
  const art=home.querySelector('.fmModel img');
  art.src='assets/images/feature-'+(tasks[task]?.[2]??2)+'.webp';art.alt='';art.parentElement.classList.add('taskArt');
  title.textContent=name;desc.textContent=description;main.textContent=session?'이어서 시작하기':'Google로 시작하기';sub.textContent=session?'연결된 기관으로 이동해요':'기관 계정으로 참여해요';
  tag.textContent=task==='inventory'?'재산관리':'현장 업무';tag.hidden=false;
 }else if(session){
  title.innerHTML='오늘의 업무를<br>이어가세요.';desc.textContent=org||'작업 공간을 선택하거나 새로 개설하세요.';
  main.textContent=org?'기관 업무 이어가기':'작업 공간 선택';sub.textContent=role==null?'Google 계정으로 연결됨':(roles[role]||'조사 신청자');
  if(role<0&&role!=null){main.textContent='재물조사 이어가기';choice.onclick=()=>online('inventory')}
 }else{
  title.innerHTML='공간을 한눈에,<br>관리는 더 쉽게.';desc.innerHTML='도면부터 시설 점검, 재물조사까지<br>우리 기관의 공간을 함께 관리하세요.';
  main.textContent='로그인하기';sub.textContent='처음 참여하는 분도 여기에서 시작하세요';
 }
 const shortcuts=session&&role!=null;
 get('newOrg').hidden=!!(session||task||route);
 account.hidden=!session;choice.classList.toggle('fmResume',!!(session||task||route));
 get('offlineEntry').hidden=!!(task||route);get('offlineEntry').querySelector('strong').textContent=session?'다른 시설관리 열기':'기존 FACI 파일 열기';
 if(route){title.textContent='시설 안내';desc.textContent='학생이나 방문객은 가까운 교직원에게 불편 사항을 알려주세요.';main.textContent='교직원 로그인';sub.textContent='시설 확인 및 고장 신고'}
 account.textContent=session?'내 계정':'로그인';
 get('fmOwnership').hidden=!!shortcuts;
 flow.hidden=!!(task||route||shortcuts);
 list.hidden=!flow.hidden;
 const guide=flow.querySelector('button#flowGuide,button#startGuide');
 guide.id=flow.hidden?'flowGuide':'startGuide';
 guide.onclick=()=>intro(0);
 get('fmMore').textContent=shortcuts?'업무 바로가기':'더 알아보기';
 get('fmStory').querySelector('h2').textContent=shortcuts?'업무 바로가기' :'우리 기관의 자료는 우리 손에.';
 get('fmStory').setAttribute('aria-label',shortcuts?'업무 바로가기':'서비스 소개');
 if(shortcuts){
  for(const k of (role<0?['inventory']:role===0?['inventory','report','fire','work']:['work','inventory','fire','report','security'])){
   const [name,text,i]=tasks[k];card(i,k==='inventory'?(role===3?'재물조사 관리':'재물조사 참여'):name,text,()=>k==='security'?(pane(true),get('packetStart').click()):online(k));
  }
 }else if(flow.hidden) topics.forEach(([name,text],i)=>card(i,name,text,()=>intro(i),i===0?'startGuide':null));
 measureFlow();
}
account.onclick=()=>{
 if(!session)return online();
 if(!menu.hidden)return closeAccount();
 menu.innerHTML='<strong></strong><span></span><button id="orgSelect">작업 공간 선택</button><button id="signOut">로그아웃</button>';
 menu.children[0].textContent=session.email;
 menu.children[1].textContent=[org||'Google 계정',role==null?'':roles[role]||'조사 신청자'].filter(Boolean).join(' · ');
 if(session.owner)get('orgSelect').textContent='작업 공간 · Drive 연결 관리';
 get('orgSelect').onclick=()=>location.assign('/team.html?cloud=1&choose=1');
 get('signOut').onclick=async()=>{try{await post('logout');location.replace('./')}catch{toast('연결 후 다시 시도하세요.')}};
 menu.hidden=false;account.setAttribute('aria-expanded','true');get('orgSelect').focus();
};
async function post(action){
 const r=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(7000)});
 if(!r.ok)throw Error();return r.json();
}
let generation=0;
async function discover(){
 const n=++generation;
 if(!state.siteConfig)await loadSiteConfig();
 if(service()!==location.origin)return;
 let info=null;
 try{if(navigator.onLine)info=await post('session')}catch{}
 if(n!==generation||JSON.stringify(session)===JSON.stringify(info))return;
 session=info;role=null;org='';
 if(info?.orgs.length===1){org=info.orgs[0].name;role=info.orgs[0].rank??null}
 closeAccount();menu.replaceChildren();show();
}
show();discover();
window.addEventListener('pageshow',e=>{if(e.persisted)discover()});
for(const event of ['online','offline'])window.addEventListener(event,discover);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!home.hidden)discover()});
setInterval(()=>{if(!document.hidden&&!home.hidden&&session)discover()},120000);
window.addEventListener('hashchange',()=>{if(!FacilityFaci.active&&!FacilityPpkgViewer.active)location.reload()});
})();
