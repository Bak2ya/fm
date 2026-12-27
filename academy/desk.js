// The academy uses the same FMServices forms as the working desk.
// Keep the guide on screen, pointing to the next control without covering it.
window.AcademyCoach={
 position(coach,ring){
  const W=innerWidth,H=innerHeight,w=coach.offsetWidth,h=coach.offsetHeight
  const clamp=(x,max)=>Math.max(12,Math.min(max-12,x))
  let x=W-w-20,y=H-h-22
  const r=coach.target?.getBoundingClientRect()
  ring.hidden=true
  delete coach.dataset.tail
  if(r&&r.width&&r.height&&r.top<H&&r.bottom>0&&r.left<W&&r.right>0){
   ring.hidden=false
   Object.assign(ring.style,{left:r.left-4+'px',top:r.top-4+'px',width:r.width+8+'px',height:r.height+8+'px'})
   const cx=r.left+r.width/2,cy=r.top+r.height/2
   const gap=21
   const side=W>=780&&(W-r.right>w+gap+12||r.left>w+gap+12)
   if(side){
    const right=W-r.right>w+gap+12
    x=right?r.right+gap:r.left-w-gap
    y=clamp(cy-h/2,H-h)
    coach.dataset.tail=right?'left':'right'
    coach.style.setProperty('--tip',clamp(cy-y-10,h-20)+10+'px')
   }else{
    const map=coach.target.id==='room103'
    const above=r.top>h+gap+12&&(!map&&r.top>H-r.bottom||H-r.bottom<h+gap+12)
    x=clamp(cx-w/2,W-w)
    y=above?r.top-h-gap:r.bottom+gap
    coach.dataset.tail=above?'bottom':'top'
    coach.style.setProperty('--tip',clamp(cx-x-10,w-20)+10+'px')
   }
  }else if(!coach.classList.contains('mini')){
   x=22
   if(r?.top>=H)y=18
  }
  coach.style.left=clamp(x,W-w)+'px';coach.style.top=clamp(y,H-h)+'px'
 }
}
