/* Shared identity, one-step theme picker and keyboard dismissal. */
(()=>{
'use strict';
const get=id=>document.getElementById(id);
const glyph='<svg class="fmGlyph" viewBox="0 0 68 64" aria-hidden="true" fill="none" stroke-linejoin="round" stroke-linecap="round"><g stroke="currentColor" stroke-width="3.4"><path d="M52 13V5H5v53h39v-5M5 24h11m-11 15h13v19M25 5v9M16 25v5"/><path stroke-width="1.8" d="M18 45q12 1 12 13"/></g><g stroke="#267cff"><circle cx="39" cy="31" r="17.8" stroke-width="5.5"/><path d="m52 44 11 11" stroke-width="8"/></g><path d="M32 26h14M32 32h14M32 38h9" stroke="currentColor" stroke-width="3.1"/></svg>';
for(const el of document.querySelectorAll('[data-brand]'))el.innerHTML=glyph+'<span>FacilityManager</span>';
const b=get('fmTheme'),menu=get('fmThemes');
const choices=[['system','시스템 설정','<path d="M4 6h24v17H4zM16 23v4m-6 0h12"/>'],['light','라이트','<circle cx="16" cy="16" r="8"/><path d="M16 1v4m0 22v4M1 16h4m22 0h4M5 5l3 3m16 16 3 3M5 27l3-3M24 8l3-3"/>'],['dark','다크','<path d="M27 20A12 12 0 0 1 12 5a12 12 0 1 0 15 15Z"/>'],['black','블랙','<circle cx="16" cy="16" r="11" fill="currentColor"/>']];
const icon=d=>'<svg viewBox="0 0 32 32" aria-hidden="true">'+d+'</svg>';
function preference(){try{return localStorage.getItem('facilitymanager.theme')||'system'}catch{return 'system'}}
function close(){menu.hidden=true;b.setAttribute('aria-expanded','false')}
function refresh(){
 const pref=preference(),active=choices.find(x=>x[0]===pref)||choices[0];
 b.innerHTML=icon(active[2]);b.setAttribute('aria-label','화면 테마 · '+active[1]);
 menu.innerHTML=choices.map(([value,label,d])=>'<button role="menuitemradio" data-pref="'+value+'" aria-checked="'+(pref===value)+'">'+icon(d)+label+'</button>').join('');
}
function open(){refresh();menu.hidden=false;b.setAttribute('aria-expanded','true');(menu.querySelector('[aria-checked=true]')||menu.firstChild).focus()}
if(b){
 refresh();b.onclick=()=>menu.hidden?open():close();
 b.onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();open()}};
 menu.onclick=e=>{
  const val=e.target.closest('button')?.dataset.pref;if(!val)return;
  if(typeof applyTheme==='function')applyTheme(val);
  else{document.documentElement.dataset.theme=val;try{localStorage.setItem('facilitymanager.theme',val)}catch{}}
  close();refresh();b.focus();
 };
 menu.onkeydown=e=>{
  const i=['ArrowDown','ArrowUp','Home','End'].indexOf(e.key);
  if(i<0)return;e.preventDefault();e.stopPropagation();
  const cur=Array.from(menu.children).indexOf(document.activeElement);
  menu.children[[(cur+1)%4,(cur+3)%4,0,3][i]].focus();
 };
 for(const ev of ['click','focusin'])document.addEventListener(ev,e=>{if(!menu.hidden&&!e.composedPath().includes(menu)&&!e.composedPath().includes(b))close()});
 document.addEventListener('keydown',e=>{if(!menu.hidden&&e.key==='Escape'){e.stopPropagation();close();b.focus()}},true);
}
window.FMIdentity={glyph,refresh};
})();
