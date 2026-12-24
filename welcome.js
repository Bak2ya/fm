/* Public landing page. No identity or Drive credentials are stored here. */
(()=>{
'use strict';
const get=id=>document.getElementById(id),overlay=get('dataOverlay'),menu=get('fmThemes'),theme=get('fmTheme');
const chapters=[
 ['건물에서 공간까지','건물과 도면을 고르고 강의실을 누르면 공간에 연결한 정보를 확인할 수 있어요.','M3 21V5l11-3v19M14 9h7v12M7 7h3m-3 4h3m-3 4h3M1 21h22'],
 ['PieniPlan과 연결','PieniPlan에서 만든 PPKG 도면을 열어 시설 정보를 연결해요. 도면은 원본 앱에서 수정해요.','M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17'],
 ['QR로 현장 점검','공간이나 설비에 붙인 QR을 읽어 대상을 찾고 점검 결과와 고장 신고를 남겨요.','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4m-7 1v3h3m4-7v1m0 5v1'],
 ['바코드로 재물조사','승인받은 학과에서 방을 선택하고 바코드를 연속으로 읽어요. 동기화한 뒤 대장과 실제 위치를 대조해요.','M3 4v16M6 4v16M10 4v16M12 4v16M17 4v16M21 4v16'],
 ['기관과 함께 관리','Google로 로그인하고 개설자의 Drive에 공동 업무를 기록해요. 동료는 초대받은 기관에서 권한에 맞게 일해요.','M4 21v-2a6 6 0 0 1 12 0v2M10 3a4 4 0 1 0 .01 0M17 4a4 4 0 0 1 0 7m1 3q4 1 4 7'],
 ['내 파일과 백업','혼자 작업할 때는 FACI 파일을 이 기기에 저장해요. 지원 브라우저에서는 작업 중 자동 백업할 폴더를 고를 수 있어요.','M3 3h14l4 4v14H3zM7 3v6h9V3M7 21v-8h10v8']
];
const list=get('fmChapters');
list.innerHTML=chapters.map(([t,p,d],i)=>'<article style="animation-delay:'+i*58+'ms"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg><h3>'+t+'</h3><p>'+p+'</p></article>').join('');
if(window.IntersectionObserver)new IntersectionObserver(([e],o)=>{if(e.isIntersecting){list.classList.add('show');o.disconnect()}},{root:overlay}).observe(list);
function jump(el){el.focus({preventScroll:true});el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',block:'start'})}
get('fmMore').onclick=get('fmAbout').onclick=()=>jump(get('fmStory').querySelector('h2'));
get('fmTop').onclick=()=>{get('googleEntry').focus({preventScroll:true});overlay.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})};
function themeOpen(open){theme.setAttribute('aria-expanded',String(open));menu.hidden=!open;if(open){get('fmChoose').value=themePreference;get('fmChoose').focus()}}
theme.onclick=()=>themeOpen(menu.hidden);
get('fmChoose').onchange=e=>{applyTheme(e.target.value);themeOpen(false);theme.focus()};
for(const type of ['click','focusin'])document.addEventListener(type,e=>{if(!menu.hidden&&!menu.contains(e.target)&&!theme.contains(e.target))themeOpen(false)});
function pane(local,focus=true){
 get('welcome').hidden=local;get('offlinePane').hidden=!local;
 const row=get('fmContinue');(local?get('fmContinueHost'):get('fmRecent')).append(row);
 overlay.scrollTop=0;if(focus)get(local?'openDbBtn':'offlineEntry').focus({preventScroll:true});
}
get('offlineEntry').onclick=()=>pane(true);get('fmBack').onclick=()=>pane(false);
get('workspaceHomeBtn').addEventListener('click',()=>pane(true,false));
pane(false,false);
overlay.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||get('modalHost').firstChild)return;
 if(!menu.hidden){themeOpen(false);theme.focus()}else if(!get('offlinePane').hidden)pane(false);
});
const O=FacilityOps,{btn}=FMRegister;
async function online(inventory=false){
 if(!state.siteConfig)await loadSiteConfig();
 const params=new URLSearchParams(),route=location.hash.match(/^#\/([ar])\/([a-zA-Z0-9_-]{8,100})$/);
 if(route)params.set('target',route[2]);
 if(inventory||location.hash.startsWith('#/i'))params.set('task','inventory');
 const svc=state.siteConfig?.googleService;
 if(svc&&navigator.onLine){
  let u;try{u=new URL('/api/login',svc)}catch{}
  if(u?.protocol==='https:'||u?.origin===location.origin&&u.hostname==='127.0.0.1'){
   u.search=params.toString();location.assign(u.href);return;
  }
 }
 O.dialog(inventory?'재물조사 참여':'Google로 시작하기',
  '<div class="registry"><h3>'+(navigator.onLine?'이 주소에는 아직 Google 연결이 설정되지 않았어요.':'지금은 오프라인이에요.')+'</h3><p>'+(navigator.onLine?'기관의 초대 링크가 있다면 그 링크를 열어 주세요. 연결 후 개설자는 Drive에 기관을 만들고, 참여자는 Google 계정으로 로그인해요.':'Google 로그인은 인터넷 연결이 필요해요. 이 기기의 FACI 파일은 계속 사용할 수 있어요.')+'</p><p>예시에서는 실제 계정이나 Drive를 사용하지 않고, 닫으면 기록이 사라져요.</p></div>',
  btn('offlineInstead','오프라인 사용')+btn('workspaceDemo','예시로 체험',true));
 get('offlineInstead').onclick=()=>{closeModal();pane(true)};
 get('workspaceDemo').onclick=()=>location.assign('team.html?demo&'+params);
}
get('googleEntry').onclick=()=>online();get('inventoryEntry').onclick=()=>online(true);
if(location.hash.startsWith('#/i'))get('googleEntry').querySelector('strong').textContent='재물조사 참여';
})();
