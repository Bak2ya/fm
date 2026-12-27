// Keep work in the original live document when there is a file open.
(()=>{
 const args=new URLSearchParams(location.search),el=id=>document.getElementById(id)
 if(location.hash.startsWith('#/'))return
 const welcome=el('welcome'), dialog=el('fmOnboard'), pane=el('offlinePane')
 const active=()=>FacilityFaci.active||FacilityPpkgViewer.active
 const back=()=>{
  if(!pane.hidden||dialog.open||el('modalHost').firstChild)return
  if(active()){
   // Keep the open file and its save guards, including the continue action.
   delete document.documentElement.dataset.opening
   welcome.hidden=false
   el('continueOpenBtn').focus()
   return
  }
  location.replace('./')
 }
 // Continue through the production startup handlers, including the configured login service.
 if(args.get('entry')==='login'){
  const modal=el('modalHost')
  new MutationObserver(()=>{if(!modal.firstChild)back()}).observe(modal,{childList:true})
  new MutationObserver(()=>{if(pane.hidden)back()}).observe(pane,{attributes:true,attributeFilter:['hidden']})
  window.addEventListener('pageshow',e=>{if(e.persisted)back()})
  el('googleEntry').click()
  return
 }
 if(['create','file'].includes(args.get('entry')) || args.get('view')==='drawing'){
  welcome.hidden=true
  new MutationObserver(back).observe(pane,{attributes:true,attributeFilter:['hidden']})
  dialog.addEventListener('close',back)
  if(args.get('entry')==='create')el('newOrg').click()
  else if(args.get('entry')==='file')el('offlineEntry').click()
  else el(args.get('tool')==='ppkg'?'openPpkgBtn':'openDbBtn').focus()
 }else if(!active())back()
})()
