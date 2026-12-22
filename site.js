const hero = document.querySelector('.hero')
const header = document.querySelector('header')
const menu = document.querySelector('.menu')
const stage = document.querySelector('.stage')
const canvas = stage.querySelector('canvas')
const fur = document.querySelector('.fur')
const nameLabel = document.querySelector('.caption span')
const spin = document.querySelector('.single')
const count = document.querySelector('.count')
const choices = [...document.querySelectorAll('.picker button')]
const cards = document.querySelectorAll('.card')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

document.body.classList.add('enhanced')
menu.hidden = false
document.querySelector('.switcher').hidden = false

function openMenu(open) {
  header.classList.toggle('open', open)
  menu.setAttribute('aria-expanded', open)
  if (open) header.querySelector('nav a').focus()
}
menu.onclick = () => openMenu(!header.classList.contains('open'))
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) openMenu(false)
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && header.classList.contains('open')) {
    openMenu(false)
    menu.focus()
  }
})
header.addEventListener('focusout', event => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) openMenu(false)
})

let current = 0
const turn = Math.PI * 2
const lead = document.querySelector('.lead')
const instructions = lead.innerHTML
const guide = document.querySelector('#hint')
const hint = guide.textContent
let draw, frame, lastTime, drag, motion
let yaw=0, pitch=0, targetYaw=0, targetPitch=0
let gazeX=-.21, gazeY=.04, lookX=gazeX, lookY=gazeY
let manual=false

function update() {
  if (draw && !frame) frame=requestAnimationFrame(render)
}

function render(time) {
  frame=0
  if (!draw) return
  const elapsed=Math.min(48,time-lastTime || 16)
  lastTime=time
  const previous=yaw
  let lift=0
  if (motion) {
    const t=Math.min(1,Math.max(0,(time-motion.start)/motion.duration))
    const f=motion.spin ? t*t*(3-2*t) : 1-Math.pow(1-t,3)
    yaw=motion.from+(motion.to-motion.from)*f
    pitch=motion.tilt*(1-f)+Math.sin(t*Math.PI)*.17
    lift=Math.sin(t*Math.PI)*.038
    if(t===1) {
      yaw=targetYaw=0
      pitch=targetPitch=0
      motion=null
      manual=false
    }
  }
  const follow=reduced.matches ? 1 : 1-Math.exp(-elapsed/(drag ? 34 : 92))
  function approach(value,target){
    return Math.abs(value-target)<.001 ? target : value+(target-value)*follow
  }
  if(!motion){
    yaw=approach(yaw,targetYaw)
    pitch=approach(pitch,targetPitch)
  }
  gazeX=approach(gazeX,lookX)
  gazeY=approach(gazeY,lookY)
  const sway=reduced.matches ? 0 : -.021*Math.sin(yaw-previous)*4
  draw(current,yaw,pitch,gazeX,gazeY,lift,sway)
  if(motion || yaw!==targetYaw || pitch!==targetPitch || gazeX!==lookX || gazeY!==lookY || Math.abs(sway)>.0001)update()
}

function stop() {
  motion=null
  targetYaw=yaw
  targetPitch=pitch
  manual=true
  lookX=-.21
  lookY=.04
}
function reset(direction=0) {
  stop()
  manual=false
  targetYaw=targetPitch=0
  yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw))
  if(direction && !reduced.matches){
    motion={from:direction*1.35,to:0,tilt:-.14,start:performance.now(),duration:980}
  }
  update()
}
spin.onclick=()=>{
  if(!reduced.matches || motion)stop()
  manual=true
  if(reduced.matches) targetYaw+=turn/4
  else{
    yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw))
    motion={from:yaw,to:turn,tilt:pitch,start:performance.now(),duration:2050,spin:true}
  }
  update()
}

function show(index) {
  const direction=Math.sign(index-current)
  current=(index+choices.length)%choices.length
  const choice=choices[current]
  const image=cards[current].querySelector('img')
  hero.className='hero '+choice.className
  fur.src=image.src
  fur.alt=image.alt
  canvas.setAttribute('aria-label',image.alt+', модель в 3D')
  nameLabel.textContent=choice.getAttribute('aria-label')
  count.querySelector('span').textContent=String(current+1).padStart(2,'0')
  count.style.setProperty('--offset',current*100+'%')
  choices.forEach(button=>button.setAttribute('aria-pressed',button===choice))
  drag=null
  reset(direction)
}

choices.forEach((button,index)=>button.onclick=()=>show(index))
document.querySelector('.prev').onclick=()=>show(current-1)
document.querySelector('.next').onclick=()=>show(current+1)
hero.addEventListener('keydown',event=>{
  if(event.altKey || event.ctrlKey || event.metaKey)return
  if(event.target===canvas){
    if([' ','Enter','Home'].includes(event.key)){
      event.preventDefault()
      reset()
    }else if(event.key.startsWith('Arrow')){
      event.preventDefault()
      if(!manual || motion)stop()
      if(event.key==='ArrowRight')targetYaw+=turn/12
      if(event.key==='ArrowLeft')targetYaw-=turn/12
      if(event.key==='ArrowDown')targetPitch+=turn/16
      if(event.key==='ArrowUp')targetPitch-=turn/16
      targetPitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,targetPitch))
      update()
    }
  }else if(event.key==='ArrowLeft')show(current-1)
  else if(event.key==='ArrowRight')show(current+1)
})

hero.addEventListener('pointermove',event=>{
  if(!draw || manual || motion || reduced.matches || event.pointerType!=='mouse')return
  const rect=stage.getBoundingClientRect()
  const x=event.clientX-rect.left-rect.width*.47
  const y=event.clientY-rect.top-rect.height*(current===1 ? .57 : .45)
  const distance=Math.max(rect.width*.55,Math.hypot(x,y))
  targetYaw=.30*x/distance
  targetPitch=.21*y/distance
  lookX=.32*x/distance
  lookY=.27*y/distance
  update()
})
hero.addEventListener('pointerleave',()=>{if(!manual && !motion)reset()})
canvas.addEventListener('pointerdown',event=>{
  if(!event.isPrimary || event.button!==0)return
  canvas.setPointerCapture(event.pointerId)
  stop()
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,yaw,pitch,width:canvas.clientWidth}
})
canvas.addEventListener('pointermove',event=>{
  if(drag?.id!==event.pointerId)return
  const dx=event.clientX-drag.x,dy=event.clientY-drag.y
  if(Math.abs(dx)+Math.abs(dy)>4)drag.moved=true
  targetYaw=drag.yaw+dx*turn/drag.width
  targetPitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,drag.pitch+dy*Math.PI/drag.width))
  update()
})
canvas.addEventListener('pointerup',event=>{
  if(drag?.id===event.pointerId && !drag.moved)reset()
})
canvas.addEventListener('lostpointercapture',()=>{drag=null})

function resize(){
  const size=Math.min(1440,Math.max(650,Math.round(canvas.clientWidth*Math.max(1.6,devicePixelRatio))))
  if(canvas.width!==size)canvas.width=canvas.height=size
  update()
}
function fallback(){
  draw=null
  canvas.hidden=spin.hidden=true
  fur.hidden=false
  lead.textContent='Сейчас доступна галерея. Для вращения героев нужен WebGL 2.'
  guide.textContent='Выберите героя в коллекции или переключайте их стрелками под портретом.'
  guide.nextElementSibling.hidden=true
}
function start(){
  try{draw=fuzzies.renderer(canvas)}catch(error){console.warn(error)}
  if(!draw)return fallback()
  canvas.hidden=spin.hidden=false
  fur.hidden=true
  lead.innerHTML=instructions
  guide.textContent=hint
  guide.nextElementSibling.hidden=false
  spin.querySelector('span').textContent=reduced.matches ? 'Повернуть на 90°' : 'Крутануть'
  resize()
  reset(-1)
}
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault()
  fallback()
})
canvas.addEventListener('webglcontextrestored',start)
window.addEventListener('resize',resize)
reduced.addEventListener('change',()=>{
  spin.querySelector('span').textContent=reduced.matches ? 'Повернуть на 90°' : 'Крутануть'
  reset()
})
start()

// Share one small live preview across the gallery, keeping static posters for touch.
const preview=document.createElement('canvas')
preview.width=preview.height=700
preview.setAttribute('aria-hidden','true')
let previewDraw,previewFrame
cards.forEach((card,index)=>{
  card.addEventListener('click',()=>{
    show(index)
    if(draw)canvas.focus({preventScroll:true})
  })
  card.addEventListener('pointermove',event=>{
    if(!draw || reduced.matches || event.pointerType!=='mouse')return
    const rect=card.getBoundingClientRect()
    const x=(event.clientX-rect.left)/rect.width-.5
    const y=(event.clientY-rect.top)/rect.height-.5
    cancelAnimationFrame(previewFrame)
    previewFrame=requestAnimationFrame(()=>{
      previewDraw ??= fuzzies.renderer(preview)
      if(!previewDraw)return
      if(preview.parentNode!==card)card.prepend(preview)
      previewDraw(index,x*2.7,y*.85,x*.58,y*.44,0,0)
    })
  })
  card.addEventListener('pointerleave',()=>{
    cancelAnimationFrame(previewFrame)
    preview.remove()
  })
})
preview.addEventListener('webglcontextlost',event=>{
  event.preventDefault()
  preview.remove()
  previewDraw=null
})
