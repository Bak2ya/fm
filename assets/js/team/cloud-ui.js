/* Cloud mode is served at the OAuth host. The browser receives only role-filtered data. */
if(new URLSearchParams(location.search).get('cloud')==='1'&&!window.google?.script?.run){
 window.FMCloud=(()=>{
  const el=id=>document.getElementById(id),link=new URLSearchParams(location.search);
  let key,invite;
  const join=link.get('join');
  async function post(action,body={}){
   const r=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',redirect:'error',body:JSON.stringify(body),signal:AbortSignal.timeout(60000)});
   if(r.status===401)throw Object.assign(Error('로그인이 만료됐어요. 다시 로그인해 주세요.'),{expired:true});
   if(!r.headers.get('content-type')?.includes('application/json'))throw Error('기관의 Google 연결 주소를 확인해 주세요.');
   const result=await r.json();
   if(!r.ok)throw Error(result.error||'기관 연결을 확인해 주세요.');
   return result;
  }
  function next(path){
   const out=new URL(path,location.origin);
   for(const k of ['join','task','round','target'])if(link.has(k))out.searchParams.set(k,link.get(k));
   return out;
  }
  async function rpc(message){
   const r=await post('rpc',{key,join,message});
   if(r.data){key=r.data.key;invite=r.invite}
   return r;
  }
  async function logout(){await post('logout');location.replace('/')}
  function address(){
   if(!invite)throw Error('기관의 시스템 관리자만 초대할 수 있어요.');
   return location.origin+'/api/login?join='+encodeURIComponent(invite);
  }
  function init({connect,run,esc,button,bind,tell}){
   const box=el('login'),panel=document.createElement('div');
   box.className='cloudLogin directLogin';
   for(const x of box.children)x.hidden=true;
   const stage=document.createElement('div');stage.className='cmStage';panel.className='cmForm';
   stage.append(panel);box.append(stage);
   function illustrate(step){
    stage.querySelector('.cmScene')?.remove();
    stage.insertAdjacentHTML('beforeend',FMCampus.scene(step));
   }
   illustrate(0);
   panel.innerHTML='<p role="status">Google 계정을 확인하고 있어요…</p>';
   const leave=el('logout');leave.textContent='로그아웃';
   const back='<a class="cloudBack" href="/">처음으로</a>';
   function login(text){
    panel.innerHTML='<small>FacilityManager</small><h1>Google로 시작하기</h1><p>'+esc(text)+'</p>'+button('authAgain','Google로 다시 시도','primary')+back;
    el('authAgain').onclick=()=>location.replace(next('/api/login'));
   }
   async function choose(){
    let info;
    try{info=await post('session')}catch(e){
     login(link.has('cancel')?'로그인을 취소했어요.':link.has('failure')?'인증을 마치지 못했어요. 계정과 기관 설정을 확인하세요.':e.message);return;
    }
    const {personal,owner,orgs,email}=info;
    leave.hidden=false;
    const heading='<small>Google 계정 · '+esc(email)+'</small>';
    function drive(){
     bind('grantDrive',async()=>{const {url}=await post('drive',{route:link.toString()});location.assign(url)});
    }
    function options(){
     illustrate(0);
     panel.innerHTML=heading+'<h1>어디에서 시작할까요?</h1>'+
      orgs.map((o,i)=>button('org'+i,o.name+' 열기','cloudRow')).join('')+
      (!owner?button('makeOrg',personal?'내 작업 공간 만들기':'새 기관 만들기','cloudRow'):'')+
      (!personal?button('joinOrg','초대 링크로 참여하기','cloudRow'):'')+
      '<p>'+(personal?'개인 Google 계정은 나만 사용할 수 있어요.':'기관에 참여할 때 내 드라이브 권한은 필요하지 않아요.')+'</p>'+
      (owner?button('grantDrive','내 Drive 다시 연결'):'')+back;
     orgs.forEach((o,i)=>bind('org'+i,async()=>{key=o.key;await connect()}));
     drive();
     bind('makeOrg',()=>create());
     bind('joinOrg',()=>{
      panel.innerHTML=heading+'<h1>기관 참여</h1><label>받은 초대 링크<input id="joinCode" type="url" autocomplete="off"></label><p>신청한 부서의 재물조사는 관리자 승인 후 시작할 수 있어요.</p>'+button('acceptLink','참여하기','primary')+button('goBack','이전');
      el('joinCode').focus();bind('goBack',options);
      bind('acceptLink',()=>{
       let url;try{url=new URL(el('joinCode').value.trim())}catch{}
       if(!url||url.origin!==location.origin||url.pathname!=='/api/login'||!url.searchParams.has('join'))throw Error('이 서비스에서 받은 초대 링크를 확인해 주세요.');
       location.assign(url.pathname+url.search);
      });
     });
    }
    function create(){
     illustrate(info.granted?2:1);
     panel.innerHTML=heading+'<h1>'+(info.granted?'작업 공간 이름을 정해 주세요':'Google Drive 연결')+'</h1>'+
      '<p>내 드라이브에 전용 폴더와 공동 업무 파일을 만들어요. 이 앱이 만들거나 열도록 허용한 파일에만 접근해요.</p>'+
      '<p>개설자는 시스템 관리자가 돼요. 공동 업무를 위해 앱을 닫아도 서버가 파일을 읽고 수정할 수 있어요. FACI와 출입정보는 자동 전송되지 않아요.</p>'+
      (info.granted?'<form id="finishOrg"><label>'+(personal?'작업 공간':'기관')+' 이름<input id="orgName" required maxlength="80" autocomplete="organization"></label><button class="primary">만들고 시작하기</button></form>':button('grantDrive','Drive 연결하기','primary'))+button('goBack','이전');
     bind('goBack',options);drive();
     if(info.granted){
      el('orgName').focus();
      el('finishOrg').onsubmit=e=>{e.preventDefault();run(async()=>{
       const name=el('orgName').value.trim();if(!name)throw Error('이름을 입력하세요.');
       const submit=e.target.querySelector('button');submit.disabled=true;submit.textContent='Drive에 만드는 중…';
       try{key=(await post('create',{name})).key;options();await connect()}finally{submit.disabled=false;submit.textContent='만들고 시작하기'}
      })};
     }
    }
    options();
    if(link.has('failure')||link.has('cancel')){tell(link.has('failure')?'같은 계정과 Drive 권한을 확인해 주세요.':'연결을 취소했어요. 언제든 다시 시도할 수 있어요.',true);return}
    if(info.granted&&!join&&!link.has('choose'))return create();
    if(link.has('choose'))return;
    if(join||orgs.length===1){
     key=join?undefined:orgs[0].key;
     panel.innerHTML=heading+'<h1>공동 업무 여는 중…</h1><p role="status">Drive에서 최신 내용을 확인하고 있어요.</p>';
     try{await connect()}finally{options()}
    }
   }
   run(choose);
  }
  function tools(data,bind,button,tell){
   const parent=el('work');
   let row=el('cloudTools');
   if(!row){row=document.createElement('div');row.id='cloudTools';el('workBar').append(row)}
   row.innerHTML=button('cloudSwitch','작업 공간 선택')+(invite&&data.me.rank===3?button('cloudInvite','초대 링크 복사'):'');
   bind('cloudSwitch',()=>location.assign('/team.html?cloud=1&choose=1'));
   bind('cloudInvite',async()=>{
    try{await navigator.clipboard.writeText(address());tell('복사했어요. 같은 기관의 참여자에게만 전달하세요.')}catch{prompt('기관 초대 링크',address())}
   });
  }
  return {rpc,address,logout,init,tools};
 })();
}
