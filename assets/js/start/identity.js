/* Shared identity, one-step theme picker and keyboard dismissal. */
(()=>{
'use strict';
const get=id=>document.getElementById(id);
const glyph='<svg class="fmGlyph" viewBox="0 0 68 64" aria-hidden="true" fill="none" stroke-linejoin="round" stroke-linecap="round"><g stroke="currentColor" stroke-width="3.4"><path d="M52 13V5H5v53h39v-5M5 24h11m-11 15h13v19M25 5v9M16 25v5"/><path stroke-width="1.8" d="M18 45q12 1 12 13"/></g><g stroke="var(--accent)"><circle cx="39" cy="31" r="17.8" stroke-width="5.5"/><path d="m52 44 11 11" stroke-width="8"/></g><path d="M32 26h14M32 32h14M32 38h9" stroke="currentColor" stroke-width="3.1"/></svg>';
for(const el of document.querySelectorAll('[data-brand]'))el.innerHTML=glyph+'<span>FacilityManager</span>';
const b=get('fmTheme'),menu=get('fmThemes');
const choices=[['system','시스템 설정','<path d="M4 6h24v17H4zM16 23v4m-6 0h12"/>'],['light','라이트','<circle cx="16" cy="16" r="8"/><path d="M16 1v4m0 22v4M1 16h4m22 0h4M5 5l3 3m16 16 3 3M5 27l3-3M24 8l3-3"/>'],['dark','다크','<path d="M27 20A12 12 0 0 1 12 5a12 12 0 1 0 15 15Z"/>'],['black','블랙','<circle cx="16" cy="16" r="11" fill="currentColor"/>']];
const icon=d=>'<svg viewBox="0 0 32 32" aria-hidden="true">'+d+'</svg>';
const root=document.documentElement,themeKey='facilitymanager.theme',accentKey='fm.accent';
const media=matchMedia('(prefers-color-scheme:dark)'),contrast=matchMedia('(forced-colors:active)');
const mode=get('accentMode'),picker=get('accentValue');
function read(key){try{return localStorage.getItem(key)}catch{return null}}
function theme(value){return choices.some(([key])=>value===key)?value:'system'}
function preference(){return theme(root.dataset.themePreference||read(themeKey))}
function savedAccent(){
 let data;
 try{data=JSON.parse(read(accentKey))}catch{}
 return {mode:['system','default','custom'].includes(data?.mode)?data.mode:'system',
  color:/^#[0-9a-f]{6}$/i.test(data?.color)?data.color:'#3478f6'};
}
let current=savedAccent(),preview=null;
function systemAccent(){
 if(contrast.matches||!window.CSS?.supports('color','AccentColor'))return null;
 const probe=document.createElement('span');
 // AccentColor follows inherited accent-color in Chromium. Isolate the OS sample from our preview.
 probe.style.accentColor='auto';probe.style.color='AccentColor';root.append(probe);
 const sample=getComputedStyle(probe).color;probe.remove();
 // A system keyword can remain unresolved in privacy-restricted browsers.
 const rgbSample=sample.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
 if(rgbSample)return rgbSample.slice(1).map(Number);
 if(!sample.startsWith('color('))return null;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1;
 try{
  const ctx=canvas.getContext('2d');ctx.fillStyle=sample;ctx.fillRect(0,0,1,1);
  return Array.from(ctx.getImageData(0,0,1,1).data).slice(0,3);
 }catch{return null}
}
const rgb=s=>s.match(/[0-9a-f]{2}/gi).map(x=>parseInt(x,16));
const hex=values=>'#'+values.map(n=>n.toString(16).padStart(2,'0')).join('');
const mix=(a,b,t)=>a.map((x,i)=>Math.round(x+(b[i]-x)*t));
const luma=values=>values.reduce((sum,n,i)=>{
 const v=n/255;return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
},0);
function roles(settings,css){
 const token=name=>rgb(css.getPropertyValue('--cm-'+name).trim());
 const dark=root.dataset.theme!=='light',paper=token('paper');
 const system=settings.mode==='system'&&systemAccent();
 const seed=settings.mode==='custom'?rgb(settings.color):system||token('fallback');
 const end=dark?[255,255,255]:[0,0,0];
 const fixed=['on','bg','paper','raised','hover','secondary'].map(token).map(luma);
 // Keep the saved hue untouched and derive a foreground readable on selected fills, too.
 for(let step=0;step<=100;step++){
  const tone=mix(seed,end,step/100),soft=mix(paper,tone,dark?.15:.1),y=luma(tone);
  if([...fixed,luma(soft)].every(v=>(Math.max(y,v)+.05)/(Math.min(y,v)+.05)>=4.55))
   return {accent:hex(tone),soft:hex(soft),fallback:settings.mode==='system'&&!system};
 }
 return {accent:hex(end),soft:hex(paper)};
}
function applyAccent(){
 const settings=preview||current,css=getComputedStyle(root);
 const {accent,soft,fallback}=roles(settings,css);
 const previous=root.style.getPropertyValue('--fm-accent');
 root.style.setProperty('--fm-accent',accent);root.style.setProperty('--fm-soft',soft);
 const meta=get('themeColorMeta');if(meta)meta.content=css.getPropertyValue('--cm-bg').trim();
 if(mode&&picker){
  mode.value=current.mode;picker.value=current.color;picker.hidden=current.mode!=='custom';
 }
 const hint=get('fmAccentHint');
 if(hint)hint.textContent=contrast.matches?'기기의 고대비 설정을 우선해요.':fallback?'이 브라우저에서는 시스템 색을 알 수 없어 테마 기본색을 써요.':'버튼과 선택한 항목이 잘 보이도록 밝기를 조절해요.';
 if(previous!==accent&&document.querySelector('[data-render=depth] .spacePin'))requestAnimationFrame(()=>window.renderMap?.());
}
function save(settings){
 current=settings;
 try{localStorage.setItem(accentKey,JSON.stringify(current))}
 catch{if(typeof toast==='function')toast('강조색은 이 화면에만 적용됩니다.');else alert('강조색은 이 화면에만 적용됩니다.')}
 applyAccent();
}
function editAccent(){
 const dialog=document.createElement('dialog');
 dialog.className='cmPrefs';dialog.id='fmAccentDialog';dialog.setAttribute('aria-labelledby','fmAccentTitle');
 dialog.innerHTML='<form method="dialog"><h2 id="fmAccentTitle">강조색</h2><p id="fmAccentHint"></p>'+
  '<label for="fmAccentChoice">이 브라우저에서 사용할 색</label><select id="fmAccentChoice" autofocus><option value="system">시스템 설정 따름</option><option value="default">테마 기본</option><option value="custom">직접 선택</option></select>'+
  '<input type="color" id="fmTint" aria-label="강조색 선택"><div class="cmLine"><button value="cancel">취소</button><button class="cmMain" value="save">적용</button></div></form>';
 document.body.append(dialog);
 const choice=get('fmAccentChoice'),tint=get('fmTint');
 choice.value=current.mode;tint.value=current.color;
 function update(){tint.hidden=choice.value!=='custom';preview={mode:choice.value,color:tint.value};applyAccent()}
 choice.onchange=tint.oninput=update;update();
 dialog.onclose=()=>{
  const next=preview;preview=null;dialog.remove();
  if(dialog.returnValue==='save')save(next);else applyAccent();
  b.focus();
 };
 dialog.showModal();
}
function setTheme(value,persist){
 const pref=theme(value);
 if(typeof applyTheme==='function')applyTheme(pref,{persist});
 else{
  root.dataset.themePreference=pref;
  root.dataset.theme=pref==='system'?(media.matches?'dark':'light'):pref;
  if(persist)try{localStorage.setItem(themeKey,pref)}catch{}
  applyAccent();
 }
 if(b)refresh();
}
window.applyFacilityAccent=applyAccent;
if(mode&&picker){
 picker.oninput=()=>{current={mode:mode.value,color:picker.value};applyAccent()};
 mode.onchange=picker.onchange=()=>save({mode:mode.value,color:picker.value});
}
window.addEventListener('storage',e=>{
 if(e.key===null||e.key===accentKey){current=savedAccent();applyAccent()}
 if(e.key===null||e.key===themeKey)setTheme(read(themeKey),false);
});
if(typeof applyTheme!=='function')media.addEventListener?.('change',()=>{if(preference()==='system')setTheme('system',false)});
contrast.addEventListener?.('change',applyAccent);
window.addEventListener('focus',()=>{if(current.mode==='system')applyAccent()});
setTheme(preference(),false);
function close(){menu.hidden=true;b.setAttribute('aria-expanded','false')}
function refresh(){
 const pref=preference(),active=choices.find(x=>x[0]===pref)||choices[0];
 b.innerHTML=icon(active[2]);b.setAttribute('aria-label','화면 테마 · '+active[1]);
 menu.innerHTML=choices.map(([value,label,d])=>'<button role="menuitemradio" data-pref="'+value+'" aria-checked="'+(pref===value)+'">'+icon(d)+label+'</button>').join('')+'<button role="menuitem" id="fmEditAccent" aria-haspopup="dialog"><span class="fmSwatch"></span>강조색 설정…</button>';
}
function open(){refresh();menu.hidden=false;b.setAttribute('aria-expanded','true');(menu.querySelector('[aria-checked=true]')||menu.firstChild).focus()}
if(b){
 refresh();b.onclick=()=>menu.hidden?open():close();
 b.onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();open()}};
 menu.onclick=e=>{
  const option=e.target.closest('button');if(!option)return;
  close();b.focus();
  if(option.id==='fmEditAccent')editAccent();
  else setTheme(option.dataset.pref,true);
 };
 menu.onkeydown=e=>{
  const i=['ArrowDown','ArrowUp','Home','End'].indexOf(e.key);
  if(i<0)return;e.preventDefault();e.stopPropagation();
  const cur=Array.from(menu.children).indexOf(document.activeElement);
  const n=menu.children.length;menu.children[[(cur+1)%n,(cur+n-1)%n,0,n-1][i]].focus();
 };
 for(const ev of ['click','focusin'])document.addEventListener(ev,e=>{if(!menu.hidden&&!e.composedPath().includes(menu)&&!e.composedPath().includes(b))close()});
 document.addEventListener('keydown',e=>{if(!menu.hidden&&e.key==='Escape'){e.stopPropagation();close();b.focus()}},true);
}
window.FMIdentity={glyph,refresh,get accentHex(){return root.style.getPropertyValue('--fm-accent')}};
})();
