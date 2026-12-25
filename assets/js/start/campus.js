/* Shared workspace surfaces. Lucide paths distributed under the license below.
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
 */
(()=>{
'use strict';
const paths={
 "Bell":'<path d="M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20q2 3 4 0"/>',
 "Calendar":'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 2v6m10-6v6M3 11h18"/>',
 "Menu":'<path d="M4 5h16M4 12h16M4 19h16"/>',
 "Help":'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3h.01"/>',
 "House": "<path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\"/><path d=\"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/>",
 "Map": "<path d=\"M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z\"/><path d=\"M15 5.764v15\"/><path d=\"M9 3.236v15\"/>",
 "Building2": "<path d=\"M10 12h4\"/><path d=\"M10 8h4\"/><path d=\"M14 21v-3a2 2 0 0 0-4 0v3\"/><path d=\"M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2\"/><path d=\"M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16\"/>",
 "ScanLine": "<path d=\"M3 7V5a2 2 0 0 1 2-2h2\"/><path d=\"M17 3h2a2 2 0 0 1 2 2v2\"/><path d=\"M21 17v2a2 2 0 0 1-2 2h-2\"/><path d=\"M7 21H5a2 2 0 0 1-2-2v-2\"/><path d=\"M7 12h10\"/>",
 "ClipboardCheck": "<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\"/><path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\"/><path d=\"m9 14 2 2 4-4\"/>",
 "Inbox": "<polyline points=\"22 12 16 12 14 15 10 15 8 12 2 12\"/><path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\"/>",
 "Settings2": "<path d=\"M14 17H5\"/><path d=\"M19 7h-9\"/><circle cx=\"17\" cy=\"17\" r=\"3\"/><circle cx=\"7\" cy=\"7\" r=\"3\"/>",
 "CircleHelp": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3\"/><path d=\"M12 17h.01\"/>",
 "Check": "<path d=\"M20 6 9 17l-5-5\"/>",
 "ChevronDown": "<path d=\"m6 9 6 6 6-6\"/>",
 "FileInput": "<path d=\"M4 11V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M2 15h10\"/><path d=\"m9 18 3-3-3-3\"/>",
 "SlidersHorizontal": "<path d=\"M10 5H3\"/><path d=\"M12 19H3\"/><path d=\"M14 3v4\"/><path d=\"M16 17v4\"/><path d=\"M21 12h-9\"/><path d=\"M21 19h-5\"/><path d=\"M21 5h-7\"/><path d=\"M8 10v4\"/><path d=\"M8 12H3\"/>",
 "ChevronRight": "<path d=\"m9 18 6-6-6-6\"/>",
 "ArrowRight": "<path d=\"M5 12h14\"/><path d=\"m12 5 7 7-7 7\"/>",
 "CloudCheck": "<path d=\"m17 15-5.5 5.5L9 18\"/><path d=\"M5.516 16.07A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 3.501 7.327\"/>",
 "CircleCheck": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m9 12 2 2 4-4\"/>",
 "FolderCheck": "<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\"/><path d=\"m9 13 2 2 4-4\"/>",
 "ShieldCheck": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/>",
 "Info": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 16v-4\"/><path d=\"M12 8h.01\"/>",
 "Folder": "<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\"/>",
 "MonitorCog": "<path d=\"M12 17v4\"/><path d=\"m14.305 7.53.923-.382\"/><path d=\"m15.228 4.852-.923-.383\"/><path d=\"m16.852 3.228-.383-.924\"/><path d=\"m16.852 8.772-.383.923\"/><path d=\"m19.148 3.228.383-.924\"/><path d=\"m19.53 9.696-.382-.924\"/><path d=\"m20.772 4.852.924-.383\"/><path d=\"m20.772 7.148.924.383\"/><path d=\"M22 13v2a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7\"/><path d=\"M8 21h8\"/><circle cx=\"18\" cy=\"6\" r=\"3\"/>",
 "FireExtinguisher": "<path d=\"M15 6.5V3a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1v3.5\"/><path d=\"M9 18h8\"/><path d=\"M18 3h-3\"/><path d=\"M11 3a6 6 0 0 0-6 6v11\"/><path d=\"M5 13h4\"/><path d=\"M17 10a4 4 0 0 0-8 0v10a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2Z\"/>",
 "Users": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><path d=\"M16 3.128a4 4 0 0 1 0 7.744\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/>",
 "Wrench": "<path d=\"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z\"/>",
 "History": "<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/><path d=\"M12 7v5l4 2\"/>",
 "UploadCloud": "<path d=\"M12 13v8\"/><path d=\"M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242\"/><path d=\"m8 17 4-4 4 4\"/>",
 "TriangleAlert": "<path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\"/><path d=\"M12 9v4\"/><path d=\"M12 17h.01\"/>",
 "CircleAlert": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><line x1=\"12\" x2=\"12\" y1=\"8\" y2=\"12\"/><line x1=\"12\" x2=\"12.01\" y1=\"16\" y2=\"16\"/>",
 "CalendarDays": "<path d=\"M8 2v4\"/><path d=\"M16 2v4\"/><rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\"/><path d=\"M3 10h18\"/><path d=\"M8 14h.01\"/><path d=\"M12 14h.01\"/><path d=\"M16 14h.01\"/><path d=\"M8 18h.01\"/><path d=\"M12 18h.01\"/><path d=\"M16 18h.01\"/>",
 "FilePlus2": "<path d=\"M11.35 22H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v5.35\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M14 19h6\"/><path d=\"M17 16v6\"/>",
 "Menu": "<path d=\"M4 5h16\"/><path d=\"M4 12h16\"/><path d=\"M4 19h16\"/>",
 "RefreshCw": "<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>",
 "CloudOff": "<path d=\"M10.94 5.274A7 7 0 0 1 15.71 10h1.79a4.5 4.5 0 0 1 4.222 6.057\"/><path d=\"M18.796 18.81A4.5 4.5 0 0 1 17.5 19H9A7 7 0 0 1 5.79 5.78\"/><path d=\"m2 2 20 20\"/>",
 "X": "<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>",
 "ArrowLeft": "<path d=\"m12 19-7-7 7-7\"/><path d=\"M19 12H5\"/>",
 "Plus": "<path d=\"M5 12h14\"/><path d=\"M12 5v14\"/>",
 "KeyRound": "<path d=\"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z\"/><circle cx=\"16.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"/>",
 "Search": "<path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/>",
 "PanelLeft": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"/><path d=\"M9 3v18\"/>"
};
const googleMark='<svg aria-hidden="true" viewBox="0 0 48 48"><path fill="#4285F4" d="M46.98 24.55c0-1.7-.15-3.34-.44-4.91H24v9.29h12.88c-.56 3-2.24 5.54-4.78 7.24v6.03h7.75c4.54-4.18 7.13-10.34 7.13-17.65z"/><path fill="#34A853" d="M24 48c6.48 0 11.92-2.15 15.89-5.8l-7.76-6.03c-2.15 1.44-4.91 2.29-8.13 2.29-6.26 0-11.56-4.23-13.46-9.91H2.52v6.22C6.46 42.62 14.59 48 24 48z"/><path fill="#FBBC05" d="M10.54 28.55a14.5 14.5 0 0 1 0-9.1v-6.22H2.52a24.1 24.1 0 0 0 0 21.54z"/><path fill="#EA4335" d="M24 9.54c3.52 0 6.68 1.21 9.16 3.57l6.87-6.88C35.9 2.36 30.46 0 24 0 14.59 0 6.46 5.38 2.52 13.23l8.02 6.22C12.44 13.77 17.74 9.54 24 9.54z"/></svg>';
const by=id=>document.getElementById(id);
const esc=FMRegister.esc;
const icon=n=>'<svg class="cmIcon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">'+paths[n]+'</svg>';
// A dimensional register and parcels identify inventory independently of a scanner.
const ledger=`<svg viewBox="0 0 240 184" class="cmLedger" aria-hidden="true">
<defs>
<linearGradient id="cmCover" x1=".18" y1="0" x2=".76" y2="1"><stop stop-color="#a6d9ff"/><stop offset=".6" stop-color="#4c8af1"/><stop offset="1" stop-color="#2150bd"/></linearGradient>
<linearGradient id="cmPage" x2=".3" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="#dfebfe"/></linearGradient>
<linearGradient id="cmBox" x2=".8" y2="1"><stop stop-color="#ffdfad"/><stop offset="1" stop-color="#d79656"/></linearGradient>
<linearGradient id="cmCheck" x2=".6" y2=".9"><stop stop-color="#8aefdf"/><stop offset="1" stop-color="#1eb28f"/></linearGradient>
</defs>
<ellipse fill="#375587" opacity=".12" cx="121" cy="150" rx="86" ry="15"/>
<g transform="matrix(1 .16 -.21 1 88 8)"><rect width="100" height="130" x="-5" y="5" rx="13" fill="#2152ae"/><rect width="100" height="130" rx="13" fill="url(#cmCover)"/>
<rect x="9" y="11" width="82" height="108" rx="8" fill="url(#cmPage)"/><rect x="28" y="3" width="44" height="14" rx="6" fill="#8c9ec0"/><rect x="29" y="0" width="44" height="14" rx="6" fill="url(#cmPage)"/>
<path d="M44 39h34M44 62h24M44 85h33" stroke="#a2bee8" stroke-width="5" stroke-linecap="round"/>
<path d="m21 37 4 5 9-10m-13 28 4 5 9-10m-13 28 4 5 9-10" fill="none" stroke="#54bda8" stroke-linecap="round" stroke-linejoin="round" stroke-width="4"/></g>
<g stroke-linejoin="round"><path d="m34 105 36-14 38 14-34 16z" fill="#ffe8c4"/><path d="m34 105 40 15v42l-40-16z" fill="url(#cmBox)"/><path d="m74 120 34-15v42l-34 15z" fill="#bd7849"/><path d="m50 111 35-14 9 3-35 15v13l-9-4z" fill="#fff4d8"/></g>
<circle cx="170" cy="127" r="31" fill="#208b81"/><circle cx="173" cy="124" r="30" fill="url(#cmCheck)"/><path d="m160 124 9 9 17-19" fill="none" stroke="white" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
const picture=i=>i===4?ledger:by('campusImages').content.children[i].outerHTML;
function menu(button,nav){
 const toggle=open=>{button.setAttribute('aria-expanded',String(open));nav.classList.toggle('cmExpanded',open)};
 button.innerHTML=icon('Menu');button.setAttribute('aria-controls',nav.id);button.setAttribute('aria-label','업무 메뉴');
 button.onclick=()=>toggle(!nav.classList.contains('cmExpanded'));
 nav.addEventListener('click',e=>{if(e.target.closest('button'))toggle(false)});
 nav.onkeydown=e=>{if(e.key==='Escape'&&nav.classList.contains('cmExpanded')){e.preventDefault();toggle(false);button.focus()}};
 toggle(false);
 return ()=>toggle(false);
}
function unsent(rounds,key,me,buffer){
 const list=[];
 for(const r of rounds||[])for(const dept of new Set(r.rows.map(x=>x.dept))){
  const k=JSON.stringify(['fm.pending',key,me.id,me.epoch,r.id,dept]);
  try{
   const rows=buffer?buffer[k]:JSON.parse(localStorage.getItem(k)||'[]');
   if(Array.isArray(rows)&&rows.length)list.push({id:r.id,title:r.title,dept,count:rows.length});
  }catch{}
 }
 return list;
}
const screens={home:'업무 홈',map:'도면 조회',last:'마지막 작업 이어가기',inventory:'재물조사',check:'시설 점검'};
const pref='facilitymanager.start.v1';
// No passwords, files, record labels, or account identifiers are persisted here.
function screen(key){
 try{
  const choice=localStorage.getItem(pref);
  return choice==='last'?localStorage.getItem(pref+'.'+key)||'home':choice||'home';
 }catch{return 'home'}
}
function remember(key,view){
 if(!['map','work','inbox','check','inventory','home'].includes(view))return;
 try{localStorage.setItem(pref+'.'+key,view)}catch{}
}
function preferences(){
 const d=document.createElement('dialog');
 d.className='cmPrefs';d.setAttribute('aria-labelledby','cmTitle');
 let choice;
 try{choice=localStorage.getItem(pref)}catch{}
 d.innerHTML='<form method="dialog"><h2 id="cmTitle">시작 화면 설정</h2><p>작업 공간을 연 뒤 처음 볼 화면이에요. 이 브라우저에만 적용돼요.</p><label>시작 화면<select id="cmChoice">'+
 Object.entries(screens).map(([k,title])=>'<option value="'+k+'" '+(k===choice?'selected':'')+'>'+title+'</option>').join('')+'</select></label><p>마지막 작업은 작업 공간별로 마지막에 연 업무 메뉴를 기억해요. 권한이나 자료가 없으면 업무 홈을 열어요. QR과 참여 링크는 해당 업무로 바로 연결돼요.</p><div role="alert"></div><div class="cmLine"><button value="cancel">취소</button><button value="save" class="cmMain">저장</button></div></form>';
 d.querySelector('form').onsubmit=e=>{
  if(e.submitter?.value!=='save')return;
  try{localStorage.setItem(pref,by('cmChoice').value)}catch{e.preventDefault();d.querySelector('[role=alert]').textContent='이 브라우저에서 설정을 저장할 수 없어요.'}
 };
 d.onclose=()=>d.remove();document.body.append(d);d.showModal();
}
const prefButton='<button type="button" class="cmSetup" data-go="prefs">'+icon('MonitorCog')+'시작 화면 설정</button>';
const today=()=>new Date(Date.now()+32400000).toISOString().slice(0,10);
function activeRound(rounds=[]){
 const day=today();
 return rounds.find(r=>!r.closed&&r.start<=day&&day<=r.end&&r.rows?.length);
}
// Count observed ledger rows, matching the field view, not raw scans or unit totals.
function survey(r,canCreate){
 if(!r)return '<article><h2>재물조사</h2><p>진행 중인 조사가 없어요.</p><button class="cmAction" data-go="inventory">'+(canCreate?'조사 관리':'조사 목록 보기')+icon('ArrowRight')+'</button></article>';
 const seen=new Set(r.scans.map(s=>JSON.stringify([s.dept,s.code])));
 const count=r.rows.reduce((n,x)=>n+Number(seen.has(JSON.stringify([x.dept,x.code]))),0);
 const percent=Math.floor(count*100/r.rows.length);
 return '<article><div class="cmLine"><h2>재물조사</h2><span class="cmPill ok">진행 중</span></div><p>'+esc(r.title)+' · '+esc(r.end)+'까지</p><div class="cmProgress"><div class="cmRing" style="--pct:'+percent+'%"><b>'+percent+'%</b></div><div>기록 <b>'+count+'건</b><br>미확인 <b>'+ (r.rows.length-count)+'건</b></div></div><button class="cmAction" data-go="inventory">조사 이어가기 '+icon('ArrowRight')+'</button></article>';
}
const row=(glyph,title,sub,status,go,color='')=>'<button class="cmRow" data-go="'+go+'"><span class="cmTile '+color+'">'+icon(glyph)+'</span><span>'+esc(title)+'<small>'+esc(sub)+'</small></span><span class="cmPill '+color+'">'+esc(status)+'</span>'+icon('ChevronRight')+'</button>';
const link=(id,t,n)=>'<button data-go="'+id+'"><span>'+t+'</span>'+picture(n)+'</button>';
function dashboard({todo,round,canCreate,summary,history,plan,go}){
 return '<div class="cmLine"><h1>업무 홈</h1>'+prefButton+'</div><p>'+esc(summary)+'</p>'+
 '<div class="cmGrid"><article><div class="cmLine"><h2>먼저 확인할 일 <em>'+todo.length+'</em></h2></div>'+
 (todo.length?todo.slice(0,3).join('')+(todo.length>3?'<details><summary>나머지 '+(todo.length-3)+'건 보기</summary>'+todo.slice(3).join('')+'</details>':''):'<div class="cmClear">'+icon('CircleCheck')+'<b>지금 확인할 일이 없어요.</b><small>아래 바로가기에서 업무를 시작하세요.</small></div>')+'</article>'+survey(round,canCreate)+'</div>'+
 '<h2>바로가기</h2><div class="cmQuick">'+link('map','도면 조회',2)+link('work','공간·시설',1)+link('inventory','재물조사',4)+link('check','시설 점검',3)+'</div>'+
 '<div class="cmGrid"><article><h2>최근 변경</h2>'+(history||'<p>아직 기록된 변경이 없어요.</p>')+'</article><article class="cmRecent">'+picture(0)+'<small>'+(plan?'현재 도면':'기기에서 도면 조회')+'</small><h3>'+esc(plan||'FACI · PPKG')+'</h3><button data-go="map">'+(go||'도면 열기')+' '+icon('ArrowRight')+'</button></article></div>';
}
function first(id,t,desc,key,n){
 return '<button id="'+id+'" data-go="'+key+'">'+picture(n)+'<b>'+t+' '+icon('ArrowRight')+'</b><small>'+desc+'</small></button>';
}
function empty(local){
 return '<div class="cmEmpty"><div class="cmLine">'+prefButton+'</div><span class="cmTile ok">'+icon('Check')+'</span><h1>작업 공간이 준비됐어요.</h1><p>준비한 자료부터 등록하세요. 다른 자료는 나중에 추가할 수 있어요.</p><div class="cmGrid">'+
 (local?first('cmImport','도면으로 시작하기','PieniPlan에서 내보낸 PPKG 파일을 선택하세요.','import',2):first('firstImport','시설 목록 가져오기','FACI 설정에서 내보낸 공동 업무 목록을 추가해요.','import',1))+
 first('firstSurvey','재산대장으로 조사 시작','Excel이나 CSV의 열을 맞춰 조사 대상을 등록해요.','inventory',4)+'</div>'+
 (local?'<button data-go="map">나중에 등록하고 작업 화면으로 →</button>':'<small>도면과 보안 자료는 Drive에 올리지 않아요.</small><button data-go="map">이 기기에서 도면 조회 →</button>')+'</div>';
}
function wire(el,action){
 el.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>b.dataset.go==='prefs'?preferences():action(b.dataset.go));
}
function onboard(stage){
 const steps=['Google 연결','Drive 권한','시설관리 개설'];
 return '<div class="cmSteps">'+steps.map((t,i)=>'<span '+(i===stage?'aria-current="step"':'')+' class="'+(i<=stage?'done':'')+'"><b>'+(i<stage?icon('Check'):i+1)+'</b>'+t+'</span>').join('<i></i>')+'</div>';
}
// Layered illustration sits outside the form and stays still while typing.
function scene(stage){
 return '<div class="cmScene phase'+stage+'" aria-hidden="true">'+picture(0)+'<div class="cmFloat">'+
 (stage===2?'<svg viewBox="0 0 88 100"><path fill="#1240a2" d="M44 99C37 90 6 62 6 40a38 38 0 0 1 76 0C82 63 50 94 44 99"/><path fill="#3988ff" d="M40 96C31 83 4 55 4 37a36 36 0 0 1 72 0c0 20-29 51-36 59"/><circle cx="40" cy="37" r="22" fill="white"/><path fill="none" stroke="#2071f7" stroke-width="6" stroke-linecap="round" d="m29 37 8 8 14-17"/></svg>':
 '<svg viewBox="0 0 130 100"><defs><linearGradient id="cmCloud" x2="0.2" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="#a9ccff"/></linearGradient></defs><g fill="#5595f1"><path id="cmSilhouette" d="M30 84a26 26 0 0 1-2-52 36 36 0 0 1 69 6 23 23 0 1 1 4 46Z" /></g><use href="#cmSilhouette" transform="translate(-3 -7)" style="fill:url(#cmCloud)"/><path d="'+(stage?'M62 67V32m-15 15 15-15 15 15':'M47 48l12 12 21-24')+'" fill="none" stroke="#1763db" stroke-linecap="round" stroke-linejoin="round" stroke-width="7"/></svg>')+'</div>'+(stage===1?'<i></i><i></i><i></i>':'')+'</div>';
}
window.FMCampus={menu,unsent,icon,googleMark,picture,screen,remember,preferences,prefButton,today,activeRound,row,dashboard,empty,wire,onboard,scene};
})();
