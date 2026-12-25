// The wizard proposes a feature set. Only creation can apply it, never a file open.
(()=>{
'use strict';
const steps=['기관 유형','업무 선택','추천 기능','사용 방식'];
const types=['대학교','초·중·고등학교','기업','공공기관','일반 관리','기타'];
const goals=['종합 시설관리','도면·공간 조회','시설·설비 점검','재물조사','시설 예약','아직 잘 모르겠어요'];
const summaries=['공간부터 점검과 예약까지','건물과 호실 찾기','점검과 수리 이력 관리','부서별 조사와 결과 취합','예약과 사용 시간 관리','기본 기능으로 둘러보기'];
const labels=['도면과 공간','시설 및 설비','유지보수','소방시설 점검','재물조사','시설 예약','고장 신고','보안정보'];
const info=['층별 도면과 호실 조회','공간별 설비 기록','수리 내역과 일정 관리','QR로 점검 기록','부서별 대장 대조','사용 시간 공유','교직원 신고와 조치','출입정보 별도 보호'];
const modes=['인터넷 없이 사용','혼자 사용','기관에서 함께 사용','자체 설치'];
const details=['이 기기에서 FACI 파일로 관리해요.','내 Google Drive에 저장하고 혼자 조회·관리해요.','기관 Google 계정으로 참여하고 업무를 나눠요.','기관 내부망에 직접 설치해서 사용해요.'];
const actions=['파일 설정하기','개인 연결 준비하기','기관 개설 준비하기','설치 안내 보기'];
const strokes=[
'M1 9l11-5 11 5-11 5z M5 11v6q7 5 14 0v-6 M22 10v6',
'M3 21V9l9-6 9 6v12z M9 21v-6h6v6M4 12h2m12 0h2 M12 3V1m0 8h.01',
'M5 21V3h10v18z M2 21h20m-7-13h5v13M8 7h4m-4 4h4m-4 4h4',
'M2 9l10-6 10 6z M5 12v6m5-6v6m4-6v6m5-6v6M3 21h18',
'M3 21V4h12v6M3 21h7 M7 8h4m-4 4h2 M17 12l5 2v3q0 3-5 5-5-2-5-5v-3z M15 17l1.5 1.5 2.5-3',
'M3 7h7l2 2h9v11H3z M3 7V4h7l2 3h7v2',
'M3 3h7v10H3zM14 3h7v5h-7zM3 17h7v4H3zM14 12h7v9h-7z',
'M3 3h18v18H3z M3 12h8V3m0 18v-4m4-5h6',
'M8 5H4v16h16V5h-4M9 3h6v4H9zM8 14l3 3 5-6',
'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5m-9 5v10M8 5l9 5v4',
'M3 5h18v16H3z M3 10h18M8 3v4m8-4v4M8 15l2 2 5-4',
'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 4 3l-1 2M12 17h.1']
function mark(d){return '<svg aria-hidden="true" class="mark" viewBox="0 0 24 24"><path d="'+d+'"/></svg>'}
const modeCopy=[
['인터넷 없이<br> 이 기기에서 관리해요','한 대의 PC에서 도면과 시설 기록을 함께 관리할 때 좋아요. Google 계정이 필요 없어요.','직접 지정한 위치에 FACI 파일로 저장해요.','다른 기기로 옮길 때는 최신 파일을 복사해 주세요. 백업도 직접 관리해요.'],
['혼자서 여러 기기를<br> 오가며 사용해요','사무실 PC에서 기록한 업무를 노트북에서 이어갈 때 좋아요. 한 번에 한 기기에서 편집해요.','일반 업무 자료는 내 Google Drive에 저장해요.','개인 Google 프로젝트를 준비한 뒤 로그인하고 Drive 접근을 허용해요.'],
['시설팀이 함께<br> 업무를 나눠요','교직원이 고장을 신고하면 담당자가 조치하고, 신고한 사람이 처리 결과를 확인할 수 있어요.','기관이 관리하는 Google Drive에 공동 업무 자료를 저장해요.','첫 관리자가 기관 계정으로 Drive와 Apps Script를 사용할 수 있는지 확인한 뒤 업무 공간을 만들어요.'],
['기관 내부망에서<br> 직접 운영해요','외부 서비스 사용이 제한된 기관에 적합해요. 전산 담당자와 함께 설치 환경을 준비해요.','기관이 정한 내부 저장소나 FACI 파일에 보관해요.','웹앱을 올릴 서버가 필요해요. 공동 운영을 위한 로그인과 저장소 연결은 별도로 구성해요.']]
const examples=['강의실의 설비와 점검 내역을 함께 관리해요. 고장 신고가 들어오면 담당자가 조치하고 결과를 남겨요.','강의동 도면에서 호실을 선택하면 사용 부서와 용도, 설치된 설비를 함께 확인할 수 있어요.','소화기 QR을 읽고 점검 결과를 남겨요. 수리가 필요하면 담당자가 완료할 때까지 추적해요.','부서별 재산대장을 올리고 현장에서 물품을 확인해요. 조사 결과는 학과별로 모아 제출해요.','강당의 빈 시간을 확인하고 예약을 등록해요. 행사 준비와 정리 시간도 함께 확보할 수 있어요.','도면과 공간, 시설 및 설비부터 시작해요. 다른 업무는 필요할 때 홈에서 추가할 수 있어요.']
const more=['M3 21V4h12v17M15 10h6v11H2M7 8h4m-4 4h4','M14 7a6 6 0 0 0-8 7l-4 4 4 4 5-5a6 6 0 0 0 7-8l-4 4-3-3z','M13 2q2 6-2 9L8 7Q-1 20 12 22Q26 19 13 2z','M4 17h16l-2-4V9a6 6 0 0 1 12 0v4zM10 21h4','M12 2l8 3v7q0 6-8 10-8-4-8-10V5zM9 12l2 2 4-5','M2 4h20v13H2zM12 17v4m-5 0h10','M7 19a5 5 0 0 1-1-10 7 7 0 0 1 14 2 4 4 0 0 1-1 8z','M3 4h18v6H3zM3 14h18v6H3zM7 7h1m-1 10h1'];
const marks=[strokes,strokes.slice(6),[strokes[7],more[0],more[1],more[2],strokes[9],strokes[10],more[3],more[4]],[more[5],more[6],more[0],more[7]]];
const host=document.createElement('dialog');
host.id='fmOnboard';host.setAttribute('aria-labelledby','obTitle');
document.body.append(host);
const find=selector=>host.querySelector(selector),all=selector=>[...host.querySelectorAll(selector)];
const home=document.getElementById('newOrg'),art=document.querySelector('.fmModel img').getAttribute('src');
const logo=document.querySelector('#brandTop').innerHTML;
let step=0,values,timer,previous,visible,last;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function rise(node){
 if(reduced())return;
 node.getAnimations().forEach(a=>a.cancel());
 node.animate([{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}],{duration:310,easing:'cubic-bezier(.22,.68,.25,1)'});
}
function recommend(){
 const key=values[0]+'-'+values[1].slice().sort().join();
 if(previous===key)return;
 previous=key;
 const sets=[[0,1,2,3,6,...(values[0][0]<2?[4,5]:[])],[0],[1,2,3],[4],[5],[0,1]];
 values[2]=[...new Set(values[1].flatMap(i=>sets[i]))];
}
function scene(i){
 if(i<0)return '<div class="obArt"><img src="'+art+'" alt=""></div>';
 return '<div class="obArt">'+FMCampus.taskArt(i)+'</div>';
}
function description(i){
 if(step===0)return '<h2>어떤 기관에서<br>사용하시나요?</h2><p>기관에 맞는 업무와 기능을 추천해 드려요.</p>'+scene(-1);
 if(step===1)return i<0?'<h2>어떤 업무부터<br>시작할까요?</h2><p>지금 필요한 업무를 골라 주세요. 카드에 잠시 머물거나 선택하면 업무 예시를 볼 수 있어요.</p>'+scene(-1):
  '<h2>'+goals[i]+'</h2><p>'+examples[i]+'</p>'+scene(i);
 if(step===2)return '<h2>필요한 기능을<br>골라봤어요.</h2><p>선택한 업무에 맞춰 미리 체크했어요.<br>나중에 업무 홈에서도 변경할 수 있어요.</p>'+scene(values[1][0]);
 const a=modeCopy[i],notes=[];
 if(i<2&&values[2].includes(6))notes.push('교직원 신고를 받으려면 기관 공동 운영을 연결해 주세요.');
 if(i>0&&values[2].some(n=>n===0||n===7))notes.push('도면과 보안정보는 별도 FACI 파일에 보관해요.');
 if(!i&&values[2].some(n=>n===1||n===3))notes.push('시설 배치와 QR 점검에는 운영 도면이 필요해요.');
 return '<h2>'+a[0]+'</h2><p>'+a[1]+'</p><div class="obNote"><b>자료 보관</b>'+a[2]+'</div><div class="obNote"><b>시작 전 준비</b>'+a[3]+'</div><div class="obConditions">'+notes.join('<br>')+'</div>';
}
// All alternatives share the same grid cell. Its tallest item sets the footprint.
function explain(i,animate=true){
 if(visible===i||!host.open)return;
 visible=i;
 const active=find('[data-copy="'+i+'"]');if(!active)return;
 find('.obLive')?.classList.remove('obLive');active.classList.add('obLive');
 if(animate)rise(active);
}
function update(){
 const next=find('#setupNext');
 if(!next)return;
 next.disabled=!values[step].length;
 if(step===3)next.textContent=actions[values[3][0]]+'　→';
 if(step===1)find('#obCount').textContent=values[1].length?values[1].length+'개 선택':'여러 개 선택 가능';
}
function goalEvents(grid){
 last=values[1].at(-1)??-1;
 for(const card of all('[data-goal]')){
  const i=Number(card.dataset.goal);
  let px,py;
  function wait(e){
   if(e.pointerType!=='mouse')return;
   clearTimeout(timer);px=e.clientX;py=e.clientY;
   if(i!==visible)timer=setTimeout(()=>{if(card.isConnected&&card.matches(':hover'))explain(i)},650);
  }
  card.onpointerenter=wait;
  card.onpointermove=e=>{if(Math.hypot(e.clientX-px,e.clientY-py)>7)wait(e)};
  card.onpointerleave=()=>clearTimeout(timer);
  card.onfocus=()=>{if(card.matches(':focus-visible')){clearTimeout(timer);explain(i)}};
  card.onclick=()=>{
   clearTimeout(timer);
   const on=!values[1].includes(i);
   values[1]=values[1].filter(x=>x!==i&&i!==5&&x!==5);
   if(on)values[1].push(i);
   all('[data-goal]').forEach((b,j)=>b.setAttribute('aria-pressed',String(values[1].includes(j))));
   last=values[1].at(-1)??-1;explain(last);update();
  };
 }
 grid.onpointerleave=()=>{clearTimeout(timer);timer=setTimeout(()=>explain(last),260)};
 grid.onpointerenter=()=>clearTimeout(timer);
 grid.onfocusout=e=>{if(!grid.contains(e.relatedTarget)&&!grid.matches(':hover'))explain(last)};
}
function card(text,i){
 const checked=values[step].includes(i),icon=mark(marks[step][i]);
 const sub=[null,summaries,info,details][step]?.[i];
 const label='<span><b>'+text+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span>';
 if(!step)return '<button class="obCard" data-org="'+i+'" '+(checked?'aria-current="true"':'')+'>'+icon+label+'<span aria-hidden="true" class="obArrow">→</span></button>';
 if(step===1)return '<button class="obCard" data-goal="'+i+'" aria-pressed="'+checked+'">'+icon+label+'</button>';
 return '<label class="obCard" data-mode="'+i+'">'+icon+label+'<input name="startPick" value="'+i+'" type="'+(step===3?'radio':'checkbox')+'" '+(checked?'checked':'')+'></label>';
}
function go(){
 if(!values[step].length)return;
 if(step===1)recommend();
 if(step<3){step++;draw();return}
 const mode=values[3][0];
 if(!mode){
  host.close();document.getElementById('offlineEntry').click();
  window.FMNewModules=values[2].map(i=>teamEngine_().modules[i]);
  document.getElementById('createFaciStartBtn').click();
  return;
 }
 if(mode===3){
  find('#obInstall').hidden=false;find('#obInstall summary').focus();find('#obInstall').open=true;
  find('#obInstall').scrollIntoView({block:'nearest'});return;
 }
 location.assign('team.html?drive=1&mode='+mode+'&setup='+values[2].join(','));
}
function draw(){
 clearTimeout(timer);visible=null;
 const options=[types,goals,labels,modes][step];
 const slides=step===1?[-1,0,1,2,3,4,5]:step===3?[0,1,2,3]:[-1];
 const progress=steps.map((name,i)=>'<span '+(i===step?'aria-current="step"':'')+' class="'+(i<=step?'obDone':'')+'">'+name+'</span>').join('');
 host.innerHTML='<div class="obBar"><div class="obBrand">'+logo+'</div><nav aria-label="기관 개설 진행 상황">'+progress+'</nav><button id="obExit">나가기　×</button></div>'+
 '<div class="obStage page'+step+'"><div class="obLeft"><div class="obStep">기관 개설　0'+(step+1)+' / 04</div><div class="obCopies" aria-live="polite">'+slides.map(i=>'<article data-copy="'+i+'">'+description(i)+'</article>').join('')+'</div></div>'+
 '<div class="obRight"><div class="obRow"><h1 id="obTitle" tabindex="-1">'+steps[step]+'</h1><span id="obCount">'+['선택하면 다음 단계로 이동해요','여러 개 선택 가능','사용할 기능을 선택하세요','하나만 선택'][step]+'</span></div>'+
 '<div class="obGrid" role="group" aria-labelledby="obTitle">'+options.map(card).join('')+'</div>'+
 (step?'<div class="obFoot"><button id="setupPrev">←　이전</button><button id="setupNext">다음　→</button></div>':'')+
 (step===3?'<details id="obInstall" hidden><summary>내부망 설치 순서</summary><p>전산 담당자와 설치 서버 및 접근 범위를 정한 뒤 공개용 웹 파일을 배치하세요. 기관의 로그인·저장소 연동은 따로 준비하세요.</p><ol><li>공개 저장소에서 Code → Download ZIP을 눌러 압축을 풀어요.</li><li>index.html과 assets 폴더가 함께 있는 경로를 내부 HTTPS 서버에 올리세요. 기존 설정과 자료는 별도 보관하세요.</li><li>내부 주소에서 가상 파일의 저장과 다시 열기를 확인하세요.</li></ol><a href="https://github.com/Bak2ya/fm" target="_blank" rel="noopener noreferrer">공개 배포 파일 찾기 ↗</a></details>':'')+'</div></div>';
 find('#obExit').onclick=()=>host.close();
 if(step){
  find('#setupPrev').onclick=()=>{step--;draw()};
  find('#setupNext').onclick=go;
 }else all('[data-org]').forEach((b,i)=>b.onclick=()=>{values[0]=[i];step=1;draw()});
 if(step===1)goalEvents(find('.obGrid'));
 if(step>=2)find('.obGrid').onchange=()=>{
  values[step]=all('input:checked').map(x=>+x.value);
  if(step===3){find('#obInstall').hidden=true;explain(values[3][0])}
  update();
 };
 explain(step===1?last:step===3?values[3][0]:-1,false);update();
 find('#obTitle').focus({preventScroll:true});host.scrollTop=0;
}
host.addEventListener('close',()=>{clearTimeout(timer);if(!host.open)host.replaceChildren()});
home.onclick=()=>{
 values=[[],[],[],[2]];previous=null;step=0;
 host.showModal();draw();
};
})();
