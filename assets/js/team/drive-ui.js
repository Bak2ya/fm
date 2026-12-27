/* Direct Drive uses Google's file permissions. Only trusted full-file editors
   belong here. A scoped participant must use the institution host instead. */
if(new URLSearchParams(location.search).get('drive')==='1'&&!window.FMCloud&&!window.google?.script?.run){
 window.FMCloud=(()=>{
 'use strict';
 const el=id=>document.getElementById(id),E=teamEngine_(),params=new URLSearchParams(location.search);
 const creating=params.has('setup')&&['1','2'].includes(params.get('mode'));
 const institution=creating&&params.get('mode')==='2';
 const need=(v,m)=>{if(!v)throw Error(m)};
 const store='fm.drive.profiles.v1',scope='https://www.googleapis.com/auth/drive.file';
 const fileType='FM-Drive-1',folderMime='application/vnd.google-apps.folder';
 const fields='id,name,version,trashed,driveId,size,mimeType,parents,capabilities(canEdit,canAddChildren),appProperties';
 const validId=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{8,180}$/.test(s);
 const validClient=s=>typeof s==='string'&&/^\d{4,24}-[\w-]{5,150}\.apps\.googleusercontent\.com$/.test(s);
 const scriptURL=s=>/^https:\/\/script\.google\.com\/(?:a\/[a-zA-Z0-9.-]+\/)?macros\/(?:a\/[a-zA-Z0-9.-]+\/)?s\/[\w-]{10,250}\/exec$/.test(s);
 const validKey=s=>/^AIza[\w-]{35}$/.test(s);
 const profiles=()=>{try{return JSON.parse(localStorage.getItem(store)).filter(p=>p&&typeof p.label==='string'&&(validClient(p.client)||scriptURL(p.url)))}catch{return []}};
 let ui,box,profile,me,access='',until=0,openFile,base,original,timer,working=false,epoch=0;
 const scripts=new Map(),keys=new Map();
 function load(src){
  if(!scripts.has(src))scripts.set(src,new Promise((resolve,reject)=>{
   const node=document.createElement('script'),fail=()=>{scripts.delete(src);node.remove();reject(Error('Google 모듈을 불러오지 못했어요. 인터넷 연결과 기관의 차단 설정을 확인하세요.'))};
   const timeout=setTimeout(fail,18000);
   node.onload=()=>{clearTimeout(timeout);resolve()};node.onerror=()=>{clearTimeout(timeout);fail()};
   node.src=src;node.async=true;document.head.append(node);
  }));
  return scripts.get(src);
 }
 const gis=()=>load('https://accounts.google.com/gsi/client');
 function status(t,bad=false){
  const n=el('driveStatus');if(n){n.textContent=t;n.classList.toggle('danger',bad)}
 }
 function expired(){
  access='';until=0;
  if(el('renewDrive'))el('renewDrive').hidden=false;else if(me)consent();
  status('연결 만료 · 다시 연결해 주세요.',true);
  return Object.assign(Error('Google 연결이 만료됐어요. 이 탭에서 같은 계정으로 다시 연결하세요.'),{expired:true});
 }
 function token(){if(!access||Date.now()>=until)throw expired();return access}
 async function identity(bearer){
  const res=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+bearer},cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)});
  need(res.ok,'Google 계정을 확인하지 못했어요. 다시 로그인하세요.');
  const u=await res.json();
  need(u.email_verified===true&&u.email&&u.sub,'인증된 Google 계정이 필요해요.');
  return {email:u.email.toLowerCase(),sub:u.sub,domain:u.hd||''};
 }
 async function authorize(drive){
  const marker=epoch;
  if(!window.google?.accounts?.oauth2){await gis();throw Error('로그인 준비를 마쳤어요. 다시 눌러 주세요.')}
  const response=await new Promise((resolve,reject)=>{
   const fail=e=>reject(Error(e.type==='popup_failed_to_open'?'브라우저에서 이 사이트의 팝업을 허용하세요.':'연결을 취소했거나 기관에서 허용하지 않았어요. 다시 시도할 수 있어요.'));
   const client=google.accounts.oauth2.initTokenClient({client_id:profile.client,
    scope:'openid email'+(drive?' '+scope:''),include_granted_scopes:false,
    ...(drive?{login_hint:me.sub,prompt:''}:{prompt:'select_account'}),
    callback:r=>r.error?fail(r):resolve(r),error_callback:fail});
   client.requestAccessToken();
  });
  const u=await identity(response.access_token);
  need(marker===epoch,'연결을 다시 시작하세요.');
  if(!drive){me=u;return}
  need(u.sub===me.sub&&u.email===me.email&&u.domain===me.domain,'처음 로그인한 계정과 같은 계정을 선택하세요.');
  need(response.scope?.split(' ').includes(scope),'파일 연결 권한이 필요해요. Drive 연결을 다시 눌러 주세요.');
  access=response.access_token;until=Date.now()+Math.max(0,Number(response.expires_in||3600)-30)*1000;
 }
 async function api(path,query={},opts={}){
  const write=!!opts.body;
  const url='https://www.googleapis.com/'+(write?'upload/':'')+'drive/v3/files'+path+'?'+new URLSearchParams({supportsAllDrives:true,...query});
  let res;
  try{
   const bearer=token();
   res=await fetch(url,{...opts,headers:{...opts.headers,Authorization:'Bearer '+bearer},redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(30000)});
   need(bearer===access,'다시 로그인하세요.');
  }catch(e){if(e.expired)throw e;throw Error(write?'저장 결과를 확인할 수 없어요. 새로고침으로 원본부터 확인하세요.':'Drive에 연결할 수 없어요. 인터넷 연결을 확인하세요.')}
  if(res.status===401)throw expired();
  if(res.status===403||res.status===429)throw Error('Drive 권한이나 사용 한도를 확인하세요. 선택한 계정에 편집 권한이 필요해요.');
  if(res.status===404)throw Error('파일을 찾을 수 없어요. Google 선택창에서 다시 선택하거나 접근 권한을 확인하세요.');
  need(res.ok,'Drive 요청 실패 ('+res.status+') · 다시 열어 결과를 확인하세요.');
  return res.json();
 }
 const getMeta=id=>{need(validId(id),'잘못된 Drive 파일 ID예요.');return api('/'+id,{fields})};
 const limit=8000000;
 function checkFile(m){
  need(m&&validId(m.id)&&typeof m.version==='string'&&/^\d+$/.test(m.version),'Drive 파일 버전을 확인할 수 없어요.');
  need(!m.trashed&&m.mimeType==='application/json'&&m.appProperties?.fm===fileType&&validId(m.appProperties.workspace)&&Number(m.size)<=limit,'이 프로젝트에서 만든 8 MB 이하의 시설관리 업무 파일을 선택하세요.');
  need(m.capabilities?.canEdit,'이 계정에 파일 편집 권한이 없어요.');
 }
 function validate(d,m){
  checkFile(m);
  need(d?.format===fileType&&d.version===1&&d.key===m.appProperties.workspace&&typeof d.name==='string'&&Number.isSafeInteger(d.seq)&&d.seq>=0&&
   ['users','records','journal','requests'].every(k=>Array.isArray(d[k]))&&Array.isArray(d.rounds||[])&&typeof d.allowOffline==='boolean','시설관리 업무 파일이 손상됐거나 형식이 달라요.');
  need(d.domain?me.domain&&d.domain===me.domain:me.sub===d.owner,'개인 작업은 개설자만, 기관 작업은 같은 Workspace의 담당자만 열 수 있어요.');
  need(d.users.every(u=>u.rank===3&&u.enabled&&u.epoch===1)&&!d.emergency,'기관용 원본을 직접 열 수 없어요.');
  const user=d.users.find(u=>u.id===me.email);
  if(user)need(user.sub===me.sub,'등록된 Google 사용자와 달라요.');
  else return {...d,users:[...d.users,{id:me.email,name:me.email,sub:me.sub,rank:3,epoch:1,enabled:true}]};
  return d;
 }
 // Drive may advance version even when the JSON is unchanged. Re-read only
 // the same file, and commit the final metadata and content as one snapshot.
 function checkIdentity(meta,id,workspace){
  checkFile(meta);
  need(meta.id===id&&meta.appProperties.workspace===workspace,'작업 공간이 변경됐어요. 파일을 다시 확인하세요.');
 }
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 async function read(meta,id,workspace,expected){
  const delays=[0,200,500,1000];
  for(const wait of delays){
   if(wait){
    await new Promise(resolve=>setTimeout(resolve,wait));
    meta=await getMeta(id);
   }
   checkIdentity(meta,id,workspace);
   const source=await unpack(await api('/'+id,{alt:'media'}));
   const after=await getMeta(id);
   checkIdentity(after,id,workspace);
   if(meta.version!==after.version)continue;
   const doc=validate(source,after);
   // Compare the file itself, before adding a first-time editor to the view.
   if(expected)need(same(source,expected),'저장하려던 내용과 Drive 원본이 달라요. 다시 저장하기 전에 최신 원본과 버전 기록을 확인하세요.');
   return {meta:after,doc,source};
  }
  throw Error('Drive 파일 버전이 계속 바뀌어 내용을 확인하지 못했어요. 잠시 후 최신 원본을 확인하세요.');
 }
 function useFile(file){
  openFile=file.meta;base=file.doc;original=file.source;
 }
 async function verifyCurrent(){
  const meta=await getMeta(openFile.id);
  checkIdentity(meta,openFile.id,base.key);
  if(meta.version!==openFile.version){
   const fresh=await read(meta,openFile.id,base.key);
   need(same(fresh.source,original),conflict);
   openFile=fresh.meta;
  }
 }
 // Only the storage envelope changes. Compare the complete decoded document on readback.
 async function pack(d){
  const b=new Blob([JSON.stringify(d)]);
  if(b.size<1000000||!window.CompressionStream)return json(d);
  need(b.size<=64000000,'64 MB를 넘습니다. 마감한 회차를 보관하세요.');
  const buffer=await new Response(b.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  const a=new Uint8Array(buffer);let raw='';
  for(let i=0;i<a.length;i+=16384)raw+=String.fromCharCode(...a.subarray(i,i+16384));
  return json({format:'FM-Drive-GZ1',payload:btoa(raw)});
 }
 async function unpack(d){
  if(d?.format!=='FM-Drive-GZ1')return d;
  const stream=new Blob([Uint8Array.from(atob(d.payload),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'));
  let size=0;const parts=[],reader=stream.getReader();
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;
   if(size>64000000){await reader.cancel();throw Error('압축 해제 한도 초과')}parts.push(value)}
  return JSON.parse(await new Blob(parts).text());
 }
 function json(d){const b=new Blob([JSON.stringify(d)],{type:'application/json'});need(b.size<=limit,'작업 파일이 8 MB를 넘어요. 자료를 나눠 주세요.');return b}
 async function create(name,parent,allowOffline){
  need(name&&name.length<=80,'작업 공간 이름을 입력하세요.');
  const doc=E.create(crypto.randomUUID(),name,me.email,me.email);
  if(params.has('setup'))doc.modules=E.modules.filter((_,i)=>params.get('setup').split(',').includes(String(i)));
  if(!doc.modules?.length)delete doc.modules;
  doc.users[0].sub=me.sub;
  Object.assign(doc,{format:fileType,owner:me.sub,domain:me.domain,self:true,allowOffline});
  const metadata={name:'FM · '+name+'.json',mimeType:'application/json',appProperties:{fm:fileType,workspace:doc.key}};
  if(parent){
   const f=await getMeta(parent.id);
   need(!f.trashed&&f.mimeType===folderMime&&f.capabilities?.canAddChildren,'이 폴더에 파일을 만들 수 없어요.');
   need(me.domain||!f.driveId,'개인 계정은 내 드라이브를 사용하세요.');
   metadata.parents=[f.id];
  }
  const sep='fm_'+crypto.randomUUID();
  const body=new Blob(['--'+sep+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',JSON.stringify(metadata),
   '\r\n--'+sep+'\r\nContent-Type: application/json\r\n\r\n',json(doc),'\r\n--'+sep+'--\r\n'],{type:'multipart/related; boundary='+sep});
  // Once the POST leaves the browser, never offer a second creation as a retry.
  screen('작업 공간 만드는 중','<p role="status">Drive에 파일을 만들고 저장한 내용을 확인하고 있어요.</p>');
  let created;
  try{
   created=await api('',{uploadType:'multipart',fields},{method:'POST',body});
   checkIdentity(created,created?.id,doc.key);
   await open(created.id,doc);
  }catch(e){
   if(e.expired)throw e;
   const known=validId(created?.id)&&created.appProperties?.workspace===doc.key;
   screen('작업 공간 확인','<p>'+ui.esc(name)+'</p><p>'+(known?
    '파일은 만들어졌어요. 같은 파일을 다시 열어 내용을 확인하세요.':
    '먼저 최근 작업에서 파일이 만들어졌는지 확인하세요. 다시 만들면 같은 이름의 파일이 생길 수 있어요.')+'</p>'+
    (known?ui.button('reopenCreated','만든 파일 다시 열기','primary'):'')+
    ui.button('toSpaces','최근 작업 보기',known?'plain':'primary'));
   if(known)bind('reopenCreated',()=>open(created.id,doc));
   bind('toSpaces',spaces);
   throw e;
  }
 }
 async function list(){
  let pageToken='',files=[];
  do{
   const r=await api('',{q:"trashed = false and appProperties has { key='fm' and value='FM-Drive-1' }",fields:'nextPageToken,incompleteSearch,files('+fields+')',pageSize:100,spaces:'drive',orderBy:'modifiedTime desc',includeItemsFromAllDrives:true,...(pageToken?{pageToken}:{})});
   files.push(...r.files);pageToken=r.nextPageToken;
   need(!r.incompleteSearch&&files.length<=2000,'목록을 모두 가져올 수 없어요. 파일을 직접 선택하세요.');
  }while(pageToken);
  return files;
 }
 async function open(id,expected){
  const meta=await getMeta(id);
  checkFile(meta);
  const file=await read(meta,id,expected?.key??meta.appProperties.workspace,expected);
  useFile(file);
  try{await ui.connect()}catch(e){original=base=openFile=null;throw e}
 }
 const conflict='다른 곳에서 원본이 바뀌었어요. 덮어쓰지 않았어요. 새로고침 후 미전송과 요청함을 확인하세요.';
 async function rpc(message){
  need(base&&openFile,'작업 공간을 다시 열어 주세요.');
  const current=openFile,id=current.id;
  if(message.op==='backup')return {backup:JSON.stringify(base)};
  const snapshot=()=>({data:E.snapshot(base,me.email)});
  if(message.op==='read'){
   const meta=await getMeta(id);
   checkIdentity(meta,id,base.key);
   const changed=meta.version!==current.version;
   if(changed){
    const fresh=await read(meta,id,base.key);
    need(fresh.doc.seq>=base.seq,'원본이 이전 버전이에요. 작업 공간을 다시 열어 주세요.');
    useFile(fresh);
   }
   if(changed||el('driveStatus')?.classList.contains('danger'))status('Drive 연결됨');
   return snapshot();
  }
  need(['action','modules','roomCreate','incident','publicSetup','publishTarget','request','review','inventory','add','assign','roomSetup','booking','preferences','readAlerts','fieldMap'].includes(message.op)&&message.account===me.email,'직접 연결에서 지원하지 않는 작업이에요.');
  const next=E.command(base,me.email,message,new Date().toISOString());
  if(base.seq===next.seq)return snapshot();
  const body=await pack(next);
  await verifyCurrent();
  status('Drive에 저장 중…');
  try{
   const written=await api('/'+id,{uploadType:'media',fields},{method:'PATCH',body});
   status('저장한 내용 확인 중…');
   useFile(await read(written,id,base.key,next));
   status('Drive 저장 확인 · r'+base.seq);
   return snapshot();
  }catch(e){status('저장 결과 확인 필요',true);throw e}
 }
 // Separate transfer window. No FACI credentials, tokens or file handles cross tabs.
 const exchange=params.get('exchange'),channelId=location.hash.slice(1);
 const bridge=['send','receive'].includes(exchange)&&/^fm-plan-[a-f0-9-]{36}$/.test(channelId)?new BroadcastChannel(channelId):null;
 if(bridge)history.replaceState(null,'',location.pathname+'?drive=1');
 function transfer(){
  const {esc,button}=ui;
  const sending=exchange==='send',marker=epoch;
  const stop=()=>{bridge.close();stopSession()};
  function stopSession(){access='';until=0;epoch++;me=null;profile=null;el('logout').hidden=true}
  const done=text=>{screen('도면 교환', '<p role="status">'+esc(text)+'</p><p>이 탭을 닫고 시설관리로 돌아가세요.</p>');stop()};
  const live=()=>need(marker===epoch&&me&&token(),'다시 연결하세요.');
  if(!keys.get(profile.client)){
   screen('파일 선택 설정이 필요해요.','<p>Google 연결 설정에서 Picker 키를 등록하거나 파일로 직접 전달하세요.</p>'+button('changeLogin','설정으로 돌아가기'));
   bind('changeLogin',logout);return;
  }
  if(!sending){
   screen('수정본 받기','<p>관리 폴더의 PPKG2를 선택하세요. FACI에서 다시 검증하고 승인해야 운영 도면이 바뀌어요.</p>'+button('pickReply','수정본 선택','primary'));
   bind('pickReply',async()=>{
    const file=await pick(false,true);if(!file)return;
    live();const meta=await getMeta(file.id);
    need(!meta.trashed&&meta.id===file.id&&/\.ppkg$/i.test(meta.name)&&Number(meta.size)>0&&Number(meta.size)<=52428800,'50 MB 이하 PPKG 파일을 선택하세요.');
    const data=await api('/'+file.id,{alt:'media'}),after=await getMeta(file.id);
    live();need(meta.version&&after.version===meta.version&&!after.trashed&&data.format==='PieniPlanPlanPackage'&&data.schemaVersion===2,'파일이 바뀌었거나 PPKG2 형식이 아니에요.');
    if(!confirm(meta.name+' 파일을 시설관리로 전달할까요?'))return;
    bridge.onmessage=e=>{if(e.data==='received')done('시설관리 창에 전달했어요. 가져오기 결과를 확인하세요.')};
    bridge.postMessage(data);ui.tell('시설관리 창에서 수신을 확인하세요. 연결이 끝났다면 다시 시작하세요.');
   });
   return;
  }
  screen('수정 요청 전달','<p>시설관리 창의 요청을 확인하고 있어요. 응답이 없다면 원래 창에서 다시 연결하세요.</p>');
  bridge.onmessage=e=>{
   if(marker!==epoch||e.data?.format!=='PieniPlanCorrectionRequest'||e.data.schemaVersion!==2)return;
   const data=e.data;bridge.onmessage=null;
   screen('수정 요청 전달','<p>'+esc(data.reason)+'</p><p>사진 '+data.attachments.length+'장 · 요청 파일은 암호화되지 않아요. 선택한 폴더의 공유 권한을 확인하세요.</p>'+button('chooseOut','관리 폴더 선택','primary'));
   bind('chooseOut',async()=>{
    const folder=await pick(true);if(!folder)return;
    live();const parent=await getMeta(folder.id);
    need(!parent.trashed&&parent.mimeType===folderMime&&parent.capabilities?.canAddChildren,'폴더에 파일을 만들 권한이 필요해요.');
    if(!confirm((parent.name||folder.name)+' 폴더에 사진 '+data.attachments.length+'장이 포함된 요청 사본을 새로 만들까요?'))return;
    const sep='fm_'+crypto.randomUUID();
    const header={name:'Plan-'+data.requestId+'.ppatch',mimeType:'application/json',parents:[folder.id]};
    const body=new Blob(['--'+sep+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',JSON.stringify(header),'\r\n--'+sep+'\r\nContent-Type: application/json\r\n\r\n',json(data),'\r\n--'+sep+'--\r\n'],{type:'multipart/related; boundary='+sep});
    live();screen('전달 중','<p>요청 사본을 저장하고 있어요.</p>');
    try{
     const created=await api('',{uploadType:'multipart',fields},{method:'POST',body});
     need(validId(created.id)&&created.parents?.includes(folder.id)&&created.name===header.name&&!created.trashed,'저장 위치 확인 필요');
     const check=await api('/'+created.id,{alt:'media'});
     need(same(data,check),'저장 내용 확인 필요');
     bridge.postMessage('sent');done('요청 사본을 저장하고 확인했어요. PieniPlan 담당자에게 알려 주세요.');
    }catch{done('저장을 확인하지 못했어요. 중복 전달 전에 Drive 폴더를 확인하세요.')}
   });
  };
  bridge.postMessage('ready');
 }
 async function pick(folder,plan=false){
  const key=keys.get(profile.client);
  need(key,'Google 연결 설정에서 이 프로젝트의 Picker 키를 입력하세요.');
  await load('https://apis.google.com/js/api.js');
  await new Promise((resolve,reject)=>gapi.load('picker',{callback:resolve,onerror:()=>reject(Error('Google 파일 선택창을 불러오지 못했어요.')),timeout:15000,ontimeout:()=>reject(Error('파일 선택창이 응답하지 않아요.'))}));
  const p=google.picker;
  const view=shared=>{
   const v=new p.DocsView(p.ViewId.DOCS).setIncludeFolders(true).setSelectFolderEnabled(folder).setMimeTypes(folder?folderMime:'application/json');
   if(plan)v.setMimeTypes('application/json,application/octet-stream,application/vnd.pieniplan.ppkg');
   if(shared)v.setEnableDrives(true);
   return v.setLabel(shared?'공유 드라이브':'내 드라이브');
  };
  return new Promise((resolve,reject)=>{
   const builder=new p.PickerBuilder().setAppId(profile.client.split('-')[0]).setDeveloperKey(key).setOAuthToken(token()).setLocale('ko').addView(view(false));
   if(me.domain)builder.addView(view(true));
   const picker=builder.setCallback(result=>{
    if(result.action==='picked'||result.action==='cancel'){picker.dispose();resolve(result.docs?.[0])}
    else if(result.action==='error'){picker.dispose();reject(Error('선택창 오류 · Picker 키와 제한 주소를 확인하세요.'))}
   }).build();picker.setVisible(true);
  });
 }
 function linkFor(p){
  const u=new URL(p.url);
  for(const k of ['task','round','target','setup','qr'])if(params.has(k))u.searchParams.set(k,params.get(k));
  return u.href;
 }
 const keyName=c=>'fm.picker.'+c;
 const attr=' autocomplete="off" autocapitalize="none" spellcheck="false"';
 const home='<a class="cloudBack" href="./">처음으로</a>';
 const back=()=>ui.button('driveBack','이전','plain');
 function screen(title,html,stage=me?2:0){
  const C=FMCampus;
  const subtitle=institution?'기관 개설':(!creating&&stage===0&&!bridge?'구성원 로그인':'');
  const progress=subtitle?'<div class="cmSteps"><span class="done">'+subtitle+'</span><i></i>'+(institution?'공동 운영 준비':'기관 또는 저장된 연결')+'</div>':C.onboard(stage);
  box.innerHTML='<div class="cmForm">'+progress+(me?'<small class="cmEmail">'+ui.esc(me.email)+'</small>':'')+'<h1 tabindex="-1">'+title+'</h1>'+html+'</div>'+C.scene(stage);
  box.querySelectorAll('.cmForm > input,.cmForm label > input:not([type=file])').forEach(input=>{
   input.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing&&input.type!=='checkbox'){
     e.preventDefault();(el('saveProfile')||el('createSpace'))?.click();
    }
   };
  });
  box.querySelector('h1').focus({preventScroll:true});
  window.scrollTo(0,0);
  el('contextTitle').textContent='Google 연결';
  el('logout').hidden=!me;el('logout').textContent='로그아웃';
 }
 function bind(id,fn){
  ui.bind(id,async()=>{
   const b=el(id);b.disabled=true;b.setAttribute('aria-busy','true');
   try{await fn()}finally{b.disabled=false;b.removeAttribute('aria-busy')}
  });
 }
 function setup(old={},importing=false){
  const {esc,button}=ui;
  screen(creating&&!old.label?(institution?'웹 앱 주소를 등록해요.':'개인 Drive를 연결해요.'):importing?'기관 설정 파일을 선택하세요.':old.label?'연결 설정 관리':'내 프로젝트로 연결해요.',
   '<p>'+(institution?'직접 배포한 주소에 알아보기 쉬운 이름을 붙여 주세요. 이 브라우저에만 기억해요.':importing?'담당자가 준 연결 설정 파일을 선택한 뒤 이름과 연결 주소를 확인하세요.':'이 브라우저에서 한 번만 등록하면 돼요. 사용량은 연결한 Google 프로젝트에 집계돼요.')+'</p>'+
   '<details id="importBox"><summary>기관 설정 파일 가져오기</summary><label>설정 파일<input id="importProfile" type="file" accept=".json"></label></details>'+
   '<div id="profileFields"><label>표시 이름<input id="profileLabel" maxlength="60" placeholder="내 시설관리" value="'+esc(old.label)+'"></label>'+
   '<label>연결 방식<select id="profileType"><option value="drive">Google Drive 직접 연결</option><option value="script">기관 Apps Script</option></select></label>'+
   '<div id="directOptions"><label>웹 OAuth 클라이언트 ID<input id="clientId"'+attr+' placeholder="…apps.googleusercontent.com"></label>'+
   '<label>Picker 웹 키 · 선택<input id="pickerKey" type="password"'+attr+' placeholder="폴더를 직접 고를 때만 필요"></label>'+
   '<label><input type="checkbox" id="keepKey"> 개인 기기에 제한된 웹 키 기억</label>'+
   '<p>로그인 주소는 <strong>'+esc(location.origin)+'</strong>이에요. ID와 키는 같은 프로젝트에서 발급받으세요. 비밀번호나 OAuth 보안 비밀번호는 입력하지 마세요.</p>'+
   '<details><summary>Google 설정 방법</summary><ol><li>내 프로젝트에서 Drive API를 켜고 웹 OAuth 클라이언트의 승인된 JavaScript 원본에 위 주소를 추가하세요.</li><li>테스트 중에는 사용할 계정을 테스트 사용자로 등록하세요.</li><li>폴더 선택이 필요하면 Picker API를 켜고 해당 API와 위 주소/* 및 https://docs.google.com/*로 제한한 브라우저 키를 준비하세요.</li></ol><a target="_blank" rel="noopener noreferrer" href="https://console.cloud.google.com/auth/clients">Google Cloud에서 설정하기 ↗</a></details></div>'+
   '<label id="scriptOptions" hidden>웹 앱 주소 · '+(institution?'배포한':'관리자에게 받은')+' /exec 주소를 입력하세요.<input type="url" id="scriptUrl" placeholder="https://script.google.com/macros/s/…/exec"'+attr+'></label>'+
   (institution?'<p>나만 또는 기관 내부로 접근을 제한해 주세요. 주소 등록은 권한을 변경하지 않아요.</p>':'<p>키를 기억하면 같은 사이트의 다른 앱도 읽을 수 있어요. 설정 파일에는 키가 포함되지 않아요.</p>')+
   button('saveProfile','저장하고 계속','primary')+(old.label?button('exportProfile','연결 설정 내보내기')+button('removeProfile','이 기기에서 설정 삭제','plain'):'')+'</div>'+back());
  el('importBox').open=importing;el('profileFields').hidden=importing;
  const guide=el('directOptions').querySelector('details');
  guide.querySelector('summary').textContent='Google Cloud에서 ID 발급받는 방법';
  guide.querySelector('ol').insertAdjacentHTML('afterbegin','<li>Google Cloud에서 프로젝트를 선택하거나 새로 만들고 Google Auth Platform에서 앱 이름, 연락처, 대상 사용자를 등록하세요.</li>');
  guide.querySelector('ol').insertAdjacentHTML('beforeend','<li>웹 애플리케이션의 클라이언트 ID를 복사해 이 화면에 붙여 넣으세요. 저장 후 계정으로 로그인하고 Drive 권한을 확인해요.</li>');
  el('directOptions').prepend(guide);
  el('pickerKey').closest('label').insertAdjacentHTML('beforebegin','<small>내 Drive에 새로 만들고 최근 작업을 열 때는 키가 필요 없어요.</small>');
  function toggle(){
   el('directOptions').hidden=el('profileType').value==='script';
   el('scriptOptions').hidden=!el('directOptions').hidden;
  }
  function populate(p){
   el('profileLabel').value=p.label||'';el('profileType').value=p.url?'script':'drive';toggle();
   el('scriptUrl').value=p.url||'';el('clientId').value=p.client||'';
   el('pickerKey').value=keys.get(p.client)||localStorage.getItem(keyName(p.client))||'';
   el('keepKey').checked=!!localStorage.getItem(keyName(p.client));
  }
  populate(old);if(!old.label&&!importing&&params.get("mode")==="2"){el("profileType").value="script";toggle()}el('profileType').onchange=toggle;
  box.oninput=()=>{if(el('clientId'))ui.tell('')};
  if(creating){
   el('importBox').remove();el('profileType').closest('label').hidden=true;
   el('profileType').disabled=true;
  }else el('importProfile').onchange=()=>ui.run(async()=>{
   const file=el('importProfile').files[0];need(file&&file.size<3000,'시설관리 연결 설정 파일을 선택하세요.');
   let data;try{data=JSON.parse(await file.text())}catch{}
   need(data?.format==='FM-Connect-1'&&typeof data.label==='string'&&(data.url?scriptURL(data.url):validClient(data.client)),'시설관리 연결 설정 형식이 아니에요.');
   populate(data);el('profileFields').hidden=false;el('importBox').open=false;el('profileLabel').focus();ui.tell('주소와 이름을 확인한 뒤 저장하세요.');
  });
  if(institution&&!old.label){
   installBar(4);
   el('saveProfile').textContent='주소 저장하고 계속';
   el('scriptOptions').insertAdjacentHTML('afterend','<p>저장 후 등록한 이름 아래의 <b>기관 업무 열기</b>를 누르세요. 첫 업무 홈에서 개설 기능을 확인하고 기관 설정을 적용하세요.</p>');
  }
  bind('driveBack',institution&&!old.label?()=>install(installStep):start);
  bind('saveProfile',()=>{
   const label=el('profileLabel').value.trim(),url=el('scriptUrl').value.trim(),client=el('clientId').value.trim(),k=el('pickerKey').value.trim();
   const direct=el('profileType').value==='drive';
   need(label&&label.length<=60,'표시 이름을 입력하세요.');
   need(direct?validClient(client)&&(!k||validKey(k)):scriptURL(url),'웹 클라이언트 ID, Picker 키 또는 기관용 /exec 주소를 확인하세요.');
   const p=direct?{label,client}:{label,url};
   const rest=profiles().filter(x=>x.label!==old.label);
   need(!rest.some(x=>x.label===label||(direct?x.client===client:x.url===url)),'이미 등록된 이름이나 연결이에요.');
   localStorage.setItem(store,JSON.stringify([...rest,p]));
   if(old.client&&old.client!==p.client){keys.delete(old.client);localStorage.removeItem(keyName(old.client))}
   if(direct){
    keys.set(client,k);
    if(k&&el('keepKey').checked)localStorage.setItem(keyName(client),k);
    else localStorage.removeItem(keyName(client));
   }
   start();
  });
  bind('removeProfile',()=>{
   if(!confirm('이 기기의 연결 설정만 삭제할까요? Drive 파일과 Google 접근 승인은 유지돼요.'))return;
   localStorage.setItem(store,JSON.stringify(profiles().filter(x=>x.label!==old.label)));
   if(old.client){keys.delete(old.client);localStorage.removeItem(keyName(old.client))}
   start();
  });
  bind('exportProfile',()=>{
   const data={format:'FM-Connect-1',label:old.label,client:old.client,url:old.url};
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.download='FacilityManager-connection.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  });
 }
 let installStep=0,plan='private',kit;
 const installSteps=['계정','파일 복사','저장소','배포','주소 등록'];
 function installBar(step){
  const bar=box.querySelector('.cmSteps');
  bar.classList.add('installBar');
  bar.innerHTML=installSteps.map((s,i)=>'<span '+(i===step?'aria-current="step"':'')+' class="'+(i<=step?'done':'')+'">'+(i+1)+' '+s+'</span>').join('');
 }
 function install(step){
  installStep=step;
  const personal=plan==='private', {button}=ui;
  const scope=personal?'나만':'내 기관의 사용자만';
  const link=(url,name)=>'<a target="_blank" rel="noopener noreferrer" href="https://'+url+'">'+name+' ↗</a>';
  const script=link('script.google.com/home','Apps Script 열기');
  const pages=[
   ['어떤 계정으로 준비할까요?',
    '<div class="installMode">'+['개인 계정으로 시험','기관에서 함께 사용'].map((s,i)=>'<button id="plan'+i+'" aria-pressed="'+(personal===(i===0))+'">'+s+'</button>').join('')+'</div>'+
    '<p>'+(personal?'내 계정만 들어올 수 있는 시험 공간이에요. 예시 자료로 먼저 확인해 보세요.':'기관 Workspace에서만 운영해요. 조직 내 배포가 허용되는지 전산 담당자에게 확인하세요.')+'</p>'+
    '<div class="installInfo"><strong>두 창의 프로필이 같은지 확인하세요.</strong><p>Drive에서 파일을 만들 수 있고 Apps Script에서 새 프로젝트를 시작할 수 있어야 해요. 이 페이지는 열린 채로 두세요.</p><div class="cmLine">'+link('drive.google.com/drive/my-drive','Drive 열기')+script+'</div></div>',
    '계정을 확인했어요 →'],
   ['새 프로젝트에 두 파일을 넣어요',
    '<p>'+script+'에서 <b>새 프로젝트</b>를 선택하고 이름을 <b>FacilityManager '+(personal?'개인 시험':'기관 업무')+'</b>로 바꾸세요. 기존 프로젝트는 그대로 두세요.</p>'+
    '<div class="installInfo"><strong>1　Code.gs</strong><p>기본 코드 전체를 지우고 아래 내용을 붙여 넣으세요.</p>'+button('copyCode','Code.gs 복사')+'</div>'+
    '<div class="installInfo"><strong>2　Team.html</strong><p>파일 옆 <b>＋ → HTML</b>에서 이름은 <b>Team</b>만 입력하세요. 기본 내용을 모두 바꾼 뒤 프로젝트를 저장하세요.</p>'+button('copyHTML','Team.html 복사')+'</div>'+
    '<div id="installStatus" role="status"></div><textarea id="manualCopy" aria-label="복사할 전체 내용" readonly hidden></textarea>',
    '두 파일을 저장했어요 →'],
   ['저장소를 자동으로 준비해요',
    '<p>Apps Script에서 <b>Code.gs</b>를 열고 상단 함수 목록에서 <b>prepareFacility</b>를 선택한 뒤 <b>실행</b>을 누르세요.</p>'+
    '<div class="installInfo"><strong>Google에서 직접 승인해 주세요.</strong><p>계정과 프로젝트를 확인하세요. Drive 파일을 읽고 쓰는 권한을 요청해요. 신뢰하는 코드일 때만 승인하세요.</p></div>'+
    '<p>내 Drive에 전용 폴더와 백업 폴더, 업무 파일을 만들고 다시 읽어 확인해요. 실행 로그에서 <b>저장소 준비 완료</b>를 확인하세요.</p>'+
    '<details><summary>실행이 중단됐거나 기존 폴더가 있나요?</summary><p>승인을 마치고 같은 프로젝트에서 같은 함수를 다시 실행하세요. 이름이 같은 외부 폴더는 연결하지 않아요. 기존 설치가 있다면 원래 프로젝트에서 배포 주소를 확인하세요.</p></details>',
    '준비 완료를 확인했어요 →'],
   ['접근 범위를 제한해 배포해요',
    '<p>Apps Script 오른쪽 위 <b>배포 → 새 배포</b>를 누르고 유형 선택의 톱니바퀴에서 <b>웹 앱</b>을 고르세요.</p>'+
    '<div class="installInfo"><p>다음 사용자로 실행　<b>나 (소유자)</b></p><p>액세스 권한　<b>'+scope+'</b></p></div>'+
    '<p>제한 옵션이 없으면 중단하세요. ‘모든 사용자’로 공개하지 마세요. 배포 후 <b>웹 앱 URL</b>에서 /exec로 끝나는 주소를 복사하세요.</p>'+
    '<details><summary>이미 배포했어요</summary><p>배포 → 배포 관리에서 현재 웹 앱의 주소를 복사하세요. 테스트용 /dev 주소는 사용할 수 없어요.</p></details>',
    '배포 주소를 복사했어요 →']
  ];
  const [title,body,next]=pages[step];
  screen(title,body+'<div class="installActions">'+(step?button('installPrev','← 이전','plain'):'')+button('installNext',next,'primary')+'</div><div class="cmLine">'+button('prepareProfile','이미 배포한 주소 등록','plain')+home+'</div>');
  installBar(step);
  bind('prepareProfile',()=>setup());
  bind('installPrev',()=>install(step-1));
  bind('installNext',()=>step===3?setup():install(step+1));
  if(!step){
   ['private','workspace'].forEach((k,i)=>bind('plan'+i,()=>{plan=k;install(0);el('plan'+i).focus({preventScroll:true})}));
  }
  if(step!==1)return;
  const output=el('installStatus'),manual=el('manualCopy');
  const ids=['copyCode','copyHTML'];
  const loadKit=async()=>{
   ids.forEach(id=>el(id).disabled=true);
   try{
    if(!kit){
     const res=await fetch('assets/setup/installer.json',{cache:'no-store'});
     if(!res.ok)throw Error();
     const payload=await res.json();
     if(!payload.code?.includes("const FM_INSTALL_MODE = 'private';")||!payload.html?.includes('teamApp'))throw Error();
     kit=payload;
    }
    if(output.isConnected)ids.forEach(id=>el(id).disabled=false);
   }catch{
    output.textContent='설치 파일을 읽지 못했어요. 인터넷 연결을 확인한 뒤 이전 단계에서 다시 시도하세요.';
   }
  };
  loadKit();
  ids.forEach((id,i)=>bind(id,async()=>{
   const data=i?kit.html:kit.code.replace("const FM_INSTALL_MODE = 'private';","const FM_INSTALL_MODE = '"+plan+"';");
   manual.hidden=true;manual.value='';
   try{
    await navigator.clipboard.writeText(data);
    output.textContent=(i?'Team.html':'Code.gs')+'을 복사했어요. 해당 파일에 붙여 넣으세요.';
   }catch{
    output.textContent='자동 복사가 차단됐어요. 선택된 내용을 ⌘C 또는 Ctrl+C로 복사하세요.';
    manual.value=data;manual.hidden=false;manual.focus();manual.select();
   }
  }));
 }
 function preparation(){
  if(institution)return install(0);
  const intro=
   '<p>Google 프로젝트를 한 번 설정하면 이 기기에서 내 계정으로 로그인할 수 있어요.</p>'+
   '<ol class="cmPrepare"><li><strong>내 프로젝트 준비</strong><a target="_blank" rel="noopener noreferrer" href="https://console.cloud.google.com/auth/clients">Google Cloud ↗</a>에서 프로젝트를 만들고 Drive API를 켜세요.</li>'+
   '<li><strong>로그인 설정</strong>앱 정보와 테스트 사용자를 등록하고 웹 클라이언트의 승인된 JavaScript 원본에 <strong>'+ui.esc(location.origin)+'</strong>을 추가해요.</li>'+
   '<li><strong>클라이언트 ID 복사</strong>다음 화면에는 웹 클라이언트 ID만 있으면 돼요. 기존 폴더를 고를 때만 별도 Picker 키가 필요해요.</li></ol>';
  screen('내 Drive에 저장할<br>준비를 해요.',intro+
   ui.button('prepareProfile','클라이언트 ID 등록하기 →','primary')+
   '<div class="cmLine">'+home+'</div>');
  bind('prepareProfile',()=>setup());
 }
 function start(){
  const ps=profiles().filter(p=>!creating||!!p.url===institution),{button,esc}=ui;
  const C=FMCampus;
  const choice=(id,g,t,d)=>'<button class="cmOption" id="'+id+'"><span class="cmTile">'+C.icon(g)+'</span><span><strong>'+t+'</strong><small>'+d+'</small></span>'+C.icon('ChevronRight')+'</button>';
  if(creating&&!ps.length)return preparation();
  screen(creating?(institution?'기관 업무 공간을<br>확인하세요.':'내 계정으로<br>로그인하세요.'):ps.length?'업무를 이어가세요.':'기관에 참여해요.',
   (ps.length?'<p>'+(institution?'등록한 기관 주소에서 관리자 계정을 확인해요. 기존 업무 공간의 설정은 유지돼요.':'사용할 연결을 선택하세요. 직접 연결은 로그인 후 Drive 권한을 따로 확인해요.')+'</p>':'')+
   (!creating?choice('importStart','FileInput','기관 설정 파일 사용','담당자에게 받은 연결 파일이 있어요.'):'')+
   (!ps.length?choice('addProfile','SlidersHorizontal','직접 설정하기','개인 Drive나 기관 웹앱 주소를 등록해요.'):'')+
   ps.map((p,i)=>'<div class="cmProfile"><div class="cmLine">'+C.icon('CircleCheck')+'<strong>'+esc(p.label)+'</strong><button class="plain" id="editProfile'+i+'" aria-label="'+esc(p.label)+' 설정">설정</button></div><button class="cmSign" id="profile'+i+'">'+(p.url?'기관 업무 열기':C.googleMark+'Google로 로그인')+'</button></div>').join('')+
   (ps.length?button('addProfile',institution?'새 업무 공간 설치 또는 주소 추가':'다른 연결 추가','plain'):'')+
   (creating?home:'<details><summary>어떤 정보를 사용하나요?</summary><p>이메일과 계정 식별자로 본인을 확인해요. 부서별 접근 권한이 필요하면 기관에서 제공한 연결을 선택하세요. 비밀번호와 출입정보는 올리지 마세요.</p></details>'+
   '<div class="cmLine">'+((params.has('task')||params.has('target'))?button('workspaceDemo','예시로 체험','plain'):'')+home+'</div>'));
  if(!creating)box.querySelector('.cmForm h1').insertAdjacentHTML('afterend','<details class="cmGuide" '+(!ps.length&&!params.has('setup')?'open':'')+'><summary>처음 참여하시나요?</summary><p>관리자에게 받은 기관 링크를 열거나 아래에 초대 코드 또는 기관 웹앱 주소를 입력하세요. 기관 계정으로 본인을 확인한 뒤 소속과 담당 업무를 신청해요.</p><label>기관 초대 코드 또는 주소<input id="joinCode" autocomplete="off"></label>'+button('openInvite','기관 확인하기')+'<p>코드가 없다면 관리자에게 연결 파일이나 초대 링크를 요청하세요.</p></details>');
  bind('openInvite',()=>{
   const code=el('joinCode').value.trim(),url=/^[a-zA-Z0-9_-]{10,250}$/.test(code)?'https://script.google.com/macros/s/'+code+'/exec':code;
   need(scriptURL(url),'기관에서 받은 코드나 /exec 주소를 확인하세요.');
   if(confirm('신뢰하는 기관에서 받은 주소인지 확인하세요. '+url))location.assign(linkFor({url}));
  });
  bind('importStart',()=>setup({},true));
  if(el('workspaceDemo'))bind('workspaceDemo',()=>{const u=new URL(location.href);u.searchParams.delete('drive');u.searchParams.set('demo','');location.assign(u)});
  bind('addProfile',creating?preparation:()=>setup());
  ps.forEach((p,i)=>{
   bind('editProfile'+i,()=>setup(p));
   bind('profile'+i,async()=>{
    if(p.url){location.assign(linkFor(p));return}
    profile=p;
    if(!keys.has(p.client))keys.set(p.client,localStorage.getItem(keyName(p.client))||'');
    await authorize(false);consent();
   });
  });
  if(ps.some(p=>p.client)){
   const buttons=ps.flatMap((p,i)=>p.client?[el('profile'+i)]:[]);
   buttons.forEach(b=>b.disabled=true);
   gis().catch(()=>ui.tell('Google 로그인 준비에 실패했어요. 인터넷 연결을 확인하세요.',true)).finally(()=>buttons.forEach(b=>b.disabled=false));
  }
 }
 function consent(){
  if(bridge){screen('도면 교환을 위해 연결해요.','<p>선택한 수정본을 받거나 요청 사본을 만들어요. FACI와 개인 원본은 전송하지 않아요.</p>'+ui.button('authorizeDrive','Drive 연결하기','primary')+ui.button('otherLogin','다른 계정 선택','plain'),1);bind('authorizeDrive',async()=>{await authorize(true);transfer()});bind('otherLogin',logout);return}
  screen('내 Drive에<br>업무 기록을 저장해요.',
   '<p>FacilityManager가 만든 파일과 직접 선택한 파일만 읽고 저장해요.</p><div class="cmInfo"><div>'+FMCampus.icon('FolderCheck')+'일반 업무 목록 · 재물조사 기록 · 작성 계정</div><div>'+FMCampus.icon('ShieldCheck')+'도면 원본과 보안 파일은 자동 전송하지 않아요.</div></div><p>공유 폴더의 열람 권한을 확인하세요. 출입 비밀번호와 보안 메모는 오프라인에서 관리하세요.</p>'+ui.button('authorizeDrive','Drive 연결하기 →','primary')+ui.button('otherLogin','다른 계정 선택','plain'),1);
  bind('authorizeDrive',async()=>{await authorize(true);await spaces()});
  bind('otherLogin',logout);
 }
 async function spaces(){
  if(bridge)return transfer();
  const {button,esc}=ui;
  screen('작업 공간','<p role="status">최근 작업 공간을 불러오고 있어요…</p>');
  let files=[];
  try{files=await list()}catch(e){consent();throw e}
  const key=keys.get(profile.client);
  screen('작업 공간','<p>'+esc(profile.label)+' · '+(me.domain?'Workspace':'개인 계정')+'</p>'+
   button('newSpace','새 작업 공간 만들기','primary')+
   (key?button('pickFile','Drive에서 파일 선택'):'<p>폴더 선택은 연결 설정에 Picker 웹 키를 추가하면 쓸 수 있어요.</p>')+
   '<h2>최근 작업</h2>'+(files.length?files.map((f,i)=>'<button class="cloudRow" id="space'+i+'">'+esc(f.name)+'<small>'+(f.driveId?'공유 드라이브':'내 드라이브 또는 공유 파일')+' · '+esc(f.id.slice(-6))+'</small></button>').join(''):'<p>아직 이 앱으로 만든 업무 파일이 없어요.</p>')+
   button('reloadSpaces','목록 새로고침','plain')+home);
  const form=box.querySelector('.cmForm'),make=el('newSpace');
  if(files.length&&!creating)form.insertBefore(make,el('reloadSpaces'));
  else if(!files.length)form.querySelector('p').textContent='Drive에 연결했어요. 새 작업 공간을 만들면 이곳에서 다시 열 수 있어요.';
  files.forEach((f,i)=>bind('space'+i,()=>open(f.id)));
  bind('newSpace',createForm);bind('reloadSpaces',spaces);
  bind('pickFile',async()=>{const file=await pick(false);if(file)await open(file.id)});
 }
 function createForm(){
  let parent;
  const {button}=ui;
  screen('시설관리를 시작할<br>공간을 만들어요.','<p>일반 업무 기록을 모아둘 파일을 만들어요. 다음부터는 최근 작업에서 열 수 있어요.</p><label>작업 공간 이름<input id="spaceName" maxlength="80" placeholder="예시 기관 시설관리"></label>'+
   '<h2>저장 위치</h2><p id="folderLabel">내 드라이브</p>'+
   (keys.get(profile.client)?button('folderPicker',me.domain?'폴더 선택 · 공유 드라이브 포함':'폴더 선택'):'')+
   '<p>온라인에서 한 번에 한 명씩 편집하세요. 파일을 볼 수 있는 사람은 모든 기록을 볼 수 있어요. '+(me.domain?'같은 기관의 편집자는 전체 관리자로 작업할 수 있어요.':'개인 작업은 본인만 앱에서 열 수 있어요.')+'</p>'+
   '<label><input type="checkbox" id="allowOffline"> 연결이 끊겨도 이 탭에서 임시 기록 허용</label>'+
   button('createSpace','작업 공간 만들기 →','primary')+back());
  if(!matchMedia('(pointer:coarse)').matches)el('spaceName').focus({preventScroll:true});
  bind('folderPicker',async()=>{
   const f=await pick(true);if(!f)return;
   parent=f;el('folderLabel').textContent=f.name;
  });
  bind('createSpace',()=>create(el('spaceName').value.trim(),parent,el('allowOffline').checked));
  bind('driveBack',spaces);
 }
 function unsaved(){return ui.hasPending()||working}
 function stop(){
  epoch++;clearTimeout(timer);me=profile=original=base=openFile=null;access='';until=0;
  ui.clearSession();
 }
 function logout(){
  if(unsaved()){ui.tell('미전송 기록이 있어요. 먼저 저장하거나 동기화한 뒤 로그아웃하세요.',true);return}
  stop();start();ui.tell('이 탭에서 로그아웃했어요.');
 }
 function scheduleQueue(){
  clearTimeout(timer);status('저장 대기 중');
  timer=setTimeout(()=>{if(!ui.pending()||!navigator.onLine)return;if(ui.isBusy())return scheduleQueue();if(ui.inSurvey()){status('일반 업무 미전송 · 조사 후 Drive 저장');return}el('saveDrive')?.click()},1800);
 }
 function tools(){
  const {button}=ui;
  const row=document.createElement('div');row.id='cloudTools';el('workBar').append(row);
  row.innerHTML=button('cloudSwitch','작업 공간')+button('saveDrive','Drive 저장')+button('renewDrive','다시 연결')+'<span id="driveStatus" role="status"></span><small></small>';
  row.querySelector('small').textContent=(base.allowOffline?'탭 내 임시 작업 허용':'온라인 전용')+' · 한 번에 한 명씩 편집하세요.';
  el('renewDrive').hidden=true;
  status('Drive 연결됨');
  bind('saveDrive',async()=>{
   clearTimeout(timer);
   need(!ui.inSurvey(),'재물조사 화면의 동기화를 눌러 주세요.');
   if(ui.pending())await ui.flush();
   else await verifyCurrent();
   status('Drive 저장 확인 · r'+base.seq);
  });
  bind('renewDrive',async()=>{await authorize(true);el('renewDrive').hidden=true;status('다시 연결됐어요. 미전송을 확인하세요.')});
  bind('cloudSwitch',async()=>{
   need(!unsaved(),'먼저 미전송을 저장하고 재물조사를 동기화하세요.');
   ui.clearSession();original=openFile=base=null;await spaces();
  });
 }
 function init(context){
  ui=context;box=document.createElement('div');
  const help=document.createElement('button');help.id='cmHelp';help.innerHTML=FMCampus.icon('Help')+' 연결 도움말';
  el('logout').before(help);
  help.onclick=()=>{
   const d=document.createElement('dialog');d.className='cmPrefs';d.setAttribute('aria-labelledby','connectHelp');
   d.innerHTML='<h2 id="connectHelp">Google 연결 도움말</h2><p>기관 설정 파일을 받았다면 파일을 등록하세요. 직접 설정하려면 Google Cloud의 웹 클라이언트 ID가 필요해요. 직접 설정 화면에서 발급 방법을 볼 수 있어요.</p><p>계정으로 로그인한 다음 Drive 권한을 확인하세요. 작업 공간을 만들거나 최근 작업을 열면 업무를 시작할 수 있어요.</p><p>기관에서 Google 연결을 허용하지 않는다면 처음 화면에서 오프라인으로 시작하세요.</p><form method="dialog" class="cmLine"><button class="cmMain">닫기</button></form>';
   if(creating){
    const lines=d.querySelectorAll('p');
    lines[0].textContent=institution?'이 화면에서 새 프로젝트에 넣을 파일을 복사할 수 있어요. 개인 시험에는 나만 접근하도록 설정하세요.':'개인 Google 프로젝트의 웹 클라이언트 ID를 등록하세요.';
    lines[1].textContent=institution?'준비한 주소를 등록하고 기관 업무 열기 → 연결하기를 선택하세요. 구성원 초대는 기관용 배포에서만 진행하세요.':'로그인과 Drive 접근을 따로 확인하고 새 작업 공간을 만들어요.';
    lines[2].textContent='Google을 사용하기 어려우면 시설관리 개설에서 인터넷 없이 사용을 선택하세요.';
   }
   d.onclose=()=>d.remove();document.body.append(d);d.showModal();
  };
  const login=el('login');login.className='cloudLogin directLogin';
  for(const child of login.children)child.hidden=true;
  login.append(box);box.className='cmStage';start();
  window.addEventListener('pagehide',()=>{epoch++;access='';until=0;clearTimeout(timer)});
  window.addEventListener('pageshow',e=>{if(e.persisted&&me){if(base)expired();else consent()}});
 }
 return {direct:true,init,logout,tools,scheduleQueue,unsaved,get allowOffline(){return !!base?.allowOffline},
  async rpc(m){
   if(m.op==='backup')return rpc(m);
   need(!working,'다른 작업이 끝난 뒤 시도하세요.');
   working=true;
   try{return await rpc(m)}
   catch(e){if(m.op!=='read'&&!e.expired)status('저장 확인 필요',true);throw e}
   finally{working=false}
  }};
 })();
}
