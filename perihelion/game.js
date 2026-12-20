import {createRadar} from './radar.js?v=2'
import {build} from './world.js?v=2'
import {detail} from './details.js?v=2'
import {createCombat} from './combat.js?v=2'
import {createInput} from './input.js?v=2'
import {createAudio} from './audio.js?v=2'
const $=id=>document.getElementById(id), B=BABYLON,V=B.Vector3,canvas=$('view')
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const two=n=>String(Math.floor(n)).padStart(2,'0')
function time(t){return two(t/60)+':'+two(t%60)}
function split(t){return time(t)+'.'+two((t*100)%100)}
function txt(id,t){if($(id).textContent!==t)$(id).textContent=t}
let settings={sens:1,zone:.12,sound:true,invert:false,quality:3,best:0}
try{Object.assign(settings,JSON.parse(localStorage.getItem('peri01')))}catch{}
const audio=createAudio(),input=createInput(canvas)
if(!B.Engine.isSupported())$('summary').textContent='WebGL is unavailable. Enable hardware acceleration and reopen this page.'
const engine=new B.Engine(canvas,true,{stencil:false,preserveDrawingBuffer:false})
const scene=new B.Scene(engine)
scene.clearColor=new B.Color4(.015,.026,.048,1)
const camera=new B.FreeCamera('pilot',new V(0,1.65,-10),scene)
camera.minZ=.035;camera.maxZ=260
const {gun,flash,count,cases,trace,light,resetFX}=build(scene,camera)
detail(scene)
const combat=createCombat(scene)
const radar=createRadar(scene,camera,audio);count(30)
let mode='boot',pad=false,menuAge=0,elapsed=0,hp,shield,ammo,y,vy,height,stride,stepAt,ads,kick,load,cool,hit,hurt,lastDamage,wave,announcement,shots,hits,kills,velocity=new V()
let practice=false, pulseWait=0, signalTime=0, threat=null, focus=null, streak=0, lastKill=-10, peak=0
let fps=0,frames=0,sampleTime=0,slowFrames=0,cap=Infinity
function measure(seconds){
 if(mode!=='play'||seconds<=0||seconds>.5)return
 frames++;sampleTime+=seconds
 if(sampleTime<1.25)return
 fps=Math.round(frames/sampleTime)
 frames=sampleTime=0
 if(settings.quality!==3)return
 slowFrames=fps<42?slowFrames+1:0
 if(slowFrames>=2&&engine.getRenderWidth()>800){
  cap=Math.max(800,Math.floor(engine.getRenderWidth()*.8))
  slowFrames=0;resize()
 }
}
function resize(){
 const pixels=[960,1440,1920,Math.min(cap,1440)][settings.quality]
 engine.setHardwareScalingLevel(Math.max(1,innerWidth/pixels))
 engine.resize()
}
addEventListener('resize',resize)
function preferences(){
 input.setDeadZones(.15,settings.zone)
 audio.mute(!settings.sound)
 txt('sens','← LOOK '+Math.round(settings.sens*100)+'% →')
 txt('zone','X  DEAD ZONE '+Math.round(settings.zone*100)+'%')
 txt('invert','↑ Y-AXIS '+(settings.invert?'INVERTED':'NORMAL'))
 txt('sound','Y  SOUND '+(settings.sound?'ON':'OFF'))
 txt('quality','RB  '+['FAST','BALANCED','FINE','AUTO'][settings.quality])
 try{localStorage.setItem('peri01',JSON.stringify(settings))}catch{}
 resize()
}
preferences()
function option(id,delta=1){
 if(id==='sens')settings.sens=clamp(Math.round((settings.sens+delta*.1)*10)/10,.4,2)
 if(id==='zone')settings.zone=settings.zone>=.22?.07:settings.zone+.05
 if(id==='invert')settings.invert=!settings.invert
 if(id==='sound')settings.sound=!settings.sound
 if(id==='quality'){settings.quality=(settings.quality+1)%4;cap=Infinity;slowFrames=0}
 preferences()
}
for(const k of ['sens','zone','sound','quality','invert'])$(k).onclick=e=>{option(k,k==='sens'&&e.clientX<e.target.getBoundingClientRect().left+e.target.offsetWidth/2?-1:1);e.target.blur()}
function gameMenu(next){
 mode=next;menuAge=0
 $('menu').hidden=false;$('hud').hidden=true;$('veil').style.boxShadow=''
 $('go').disabled=$('training').disabled=false
 txt('perf',fps?fps+' FPS　/　'+engine.getRenderWidth()+' PX':'')
 document.exitPointerLock?.()
 const title={title:'PERIHELION',pause:'PAUSED',won:'ALL CLEAR',lost:'SIGNAL LOST'}
 document.querySelector('h1').textContent=title[next]
 if(next!=='title'){
  if(!practice&&next==='won'&&(!settings.best||elapsed<settings.best)){settings.best=elapsed;preferences()}
  $('summary').innerHTML='Wave '+wave+' / 3　 ·　 '+kills+' kills　 ·　 '+Math.round(100*hits/Math.max(1,shots))+'% accuracy<br>Time '+split(elapsed)+'　 ·　 Best clear '+(settings.best?split(settings.best):'—')
 }
 txt('training',practice?'B　 LIVE FIRE':'B　 PRACTICE')
 if(next!=='title'){
  txt('subline',(practice?'Practice':'Live fire')+'　 /　 Longest chain　×'+peak+(next==='pause'?'　 /　 B starts a new run':''))
 }
 txt('go',next==='pause'?'A　 RESUME':next==='title'?'A　 ENTER RANGE':'A　 TRY AGAIN')
}
function start(mouse=false,switchMode=false){
 if(mode==='boot'||mode==='play')return
 audio.unlock()
 if(switchMode)practice=!practice
 if(mode!=='pause'||switchMode){
  pulseWait=signalTime=streak=peak=frames=sampleTime=0
  lastKill=-10;threat=focus=null
  camera.fov=.99
  hp=shield=100;ammo=30;height=1.65;stepAt=2
  elapsed=y=vy=stride=ads=kick=load=cool=hit=hurt=wave=shots=hits=kills=0
  lastDamage=-10
  velocity.setAll(0);camera.position.set(0,1.65,-10);camera.rotation.setAll(0)
  resetFX();combat.reset(practice);gun.setEnabled(true)
  for(const s of sparks){s.ttl=0;s.b.setEnabled(false)}
  audio.play('start')
 }
 mode='play';$('menu').hidden=true;$('hud').hidden=false
 canvas.focus({preventScroll:true})
 if(mouse)lock()
}
function lock(){try{canvas.requestPointerLock?.()?.catch(()=>{})}catch{}}
$('go').onclick=()=>start(!pad)
$('training').onclick=()=>start(!pad,true)
canvas.onclick=()=>{if(mode==='play'&&!document.pointerLockElement){audio.unlock();if(!pad)lock()}}
addEventListener('keydown',e=>{
 if(mode!=='play'&&e.code==='KeyP'&&!e.repeat){e.preventDefault();start(!pad,true)}
 if(mode!=='play'&&e.code==='Enter'&&!e.repeat){e.preventDefault();start(!pad)}
 if(mode!=='play'&&e.code==='ArrowUp'&&!e.repeat)option('invert')
 if(mode!=='play'&&['ArrowLeft','ArrowRight'].includes(e.code))option('sens',e.code==='ArrowLeft'?-1:1)
 if(e.code==='KeyF'&&!e.repeat&&!document.fullscreenElement)document.documentElement.requestFullscreen().catch(()=>{})
})
addEventListener('blur',()=>{if(mode==='play')gameMenu('pause')})
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&mode==='play'&&!pad)gameMenu('pause')})
function damage(n,source){
 if(hp<=0)return
 threat=source?.clone()
 let absorb=Math.min(n,shield)
 shield-=absorb;hp=Math.max(0,hp-n+absorb)
 hurt=.44;lastDamage=elapsed
 const side=source?V.Dot(source.subtract(camera.position).normalize(),camera.getDirection(V.Right())):0
 audio.play('damage',side)
 $('veil').style.boxShadow='inset '+Math.round(-side*6)+'vw 0 10vw '+(shield?'#44ccff':'#ff3210')
}
function signal(message,seconds=.86){
 signalTime=seconds
 txt('signal',message)
}
function broadcast(){
 const blocked=combat.pulse()
 pulseWait=9
 audio.play('pulse')
 signal(practice?'PULSE　 /　 TEST OK':blocked?'PULSE　 /　 '+blocked+' BLOCKED':'PULSE　 /　 ATTACKS INTERRUPTED')
}
function reload(){
 if(load||ammo===30)return
 load=1.36;audio.play('reload')
}
const sparks=[]
for(let i=0;i<30;i++){
 const b=B.MeshBuilder.CreateBox('spark',{size:.035},scene)
 b.material=flash.getChildMeshes()[i%2].material
 b.isPickable=false;b.setEnabled(false);sparks.push({b,v:new V(),ttl:0})
}
let spark=0
function burst(at,count){
 for(let i=0;i<count;i++){
  const s=sparks[spark++%sparks.length]
  s.ttl=.15+Math.random()*.35;s.b.setEnabled(true);s.b.position.copyFrom(at)
  s.v.set(Math.random()*6-3,Math.random()*5,Math.random()*6-3)
 }
}
function shoot(){
 cool=Math.max(cool,-.04)+1/9;ammo--;shots++;kick=1;audio.play('shot')
 const dir=camera.getDirection(V.Forward()).normalize()
 const impact=combat.shoot(camera.position.clone(),dir)
 if(impact){
  trace(impact.point)
  if(impact.killed){
   streak=(elapsed-lastKill<=2.5?streak+1:1)
   peak=Math.max(peak,streak);lastKill=elapsed
   signal(impact.type.toUpperCase()+' DOWN'+(streak>1?'　 ×'+streak:''))
  }
  hits++;hit=impact.killed?.21:.105
  $('marker').style.color=impact.killed?'#ff763d':'white'
  audio.play(impact.killed?'kill':'hit');burst(impact.point,impact.killed?20:5)
 }else{
  const p=camera.position
  let t=Math.min(...['x','y','z'].map(k=>((dir[k]>0?(k==='y'?8.8:13.5):(k==='y'?.02:-13.5))-p[k])/dir[k]))
  if(Number.isFinite(t))trace(p.add(dir.scale(t)))
  if(t<50&&p.z+dir.z*t<13.49)burst(p.add(dir.scale(t)),4)
 }
 if(!ammo)reload()
}
function tick(dt,c){
 elapsed+=dt
 const ease=(x,target,rate)=>x+(target-x)*(1-Math.exp(-dt*rate))
 const p=camera.position,r=camera.rotation
 ads=ease(ads,c.aim&&!load?1:0,15)
 pulseWait=Math.max(0,pulseWait-dt)
 signalTime-=dt
 if(c.pulse&&!pulseWait)broadcast()
 // Slow only fine stick motion on target; never steer the camera for the player.
 const turnSpeed=Math.hypot(c.yaw,c.pitch)/Math.max(.001,dt)
 const drag=c.padLook&&focus?clamp(1-turnSpeed/2.65,0,1)*(.25+.18*ads):0
 const speed=settings.sens*(1-.56*ads)*(1-drag)
 r.y+=c.yaw*speed;r.x=clamp(r.x+c.pitch*speed*(settings.invert?-1:1),-1.35,1.35)
 const sprint=c.sprint&&!c.aim&&!c.crouch&&!c.fire
 const pace=c.crouch?2.55:sprint?8.1:c.aim?3.45:5.25
 let a=Math.cos(r.y),b=Math.sin(r.y)
 velocity.x=ease(velocity.x,pace*(a*c.x+b*c.z),17)
 velocity.z=ease(velocity.z,pace*(a*c.z-b*c.x),17)
 for(let k of ['x','z'])p[k]=clamp(p[k]+velocity[k]*dt,-12.65,12.65)
 if(c.jump&&!y){vy=6.7;audio.play('jump')}
 vy-=17*dt;y+=vy*dt
 if(y<=0){if(vy<-3)audio.play('land');y=vy=0}
 height=ease(height,c.crouch?1:1.65,15)
 let moving=velocity.length()/6
 if(!y)stride+=moving*dt*6
 if(stride>stepAt){audio.play('step');stepAt=stride+1.95}
 const bob=Math.sin(stride*1.61)*moving
 p.y=y+height+bob*.027
 camera.fov=ease(camera.fov,.99-.31*ads+(sprint&&moving>.2?.09:0),10)
 cool-=dt;hit-=dt;hurt-=dt;announcement-=dt;kick=Math.max(0,kick-dt*8)
 if(load){load=Math.max(0,load-dt);if(!load)ammo=30}
 if(c.reload)reload()
 camera.getViewMatrix(true)
 if(c.fire&&cool<=0&&!load)shoot()
 light(elapsed,Math.max(1,wave),kick)
 flash.setEnabled(kick>.66);count(ammo);cases(dt,kick===1)
 const tilt=Math.sin(load/1.36*Math.PI),hip=1-ads
 gun.position.set(hip*(.226+Math.cos(stride*.8)*moving*.008)-tilt*.08,-.162-hip*.081-tilt*.095+bob*.009*hip+Math.sin(elapsed*2)*.002,.162-kick*.034-ads*.015)
 gun.rotation.set(-.043*kick-.22*tilt,-.104*hip,.68*tilt)
 for(const s of sparks)if(s.ttl>0){
  s.ttl-=dt;s.v.y-=dt*12;s.b.position.addInPlace(s.v.scale(dt));s.b.scaling.setAll(s.ttl*4)
  if(s.ttl<=0)s.b.setEnabled(false)
 }
 if(elapsed-lastDamage>4&&shield<100){if(elapsed-lastDamage-dt<=4)audio.play('shield');shield=Math.min(100,shield+dt*23)}
 const state=combat.update(dt,p.clone(),damage)
 kills=state.kills
 radar(dt)
 focus=combat.sight(p,camera.getDirection(V.Forward()))
 $('cross').classList.toggle('lock',!!focus)
 txt('target',focus?focus.type.toUpperCase()+'　'+'▰'.repeat(focus.hp)+'▱'.repeat(focus.max-focus.hp):'')
 $('reloadBar').hidden=!load
 if(load)$('reloadBar').firstElementChild.style.transform='scaleX('+(1-load/1.36)+')'
 $('signal').hidden=signalTime<=0
 $('incoming').hidden=!threat||elapsed-lastDamage>1.05
 if(!$('incoming').hidden){
  const bearing=Math.atan2(threat.x-p.x,threat.z-p.z)-r.y
  $('incoming').style.transform='translate(-50%,-50%) rotate('+bearing+'rad)'
  $('incoming').style.opacity=clamp((1.05-elapsed+lastDamage)*2,0,1)
 }
 const age=9-pulseWait
 $('pulseRing').hidden=age>.55
 if(age<=.55){
  $('pulseRing').style.transform='translate(-50%,-50%) scale('+(1+age*36)+')'
  $('pulseRing').style.opacity=1-age/.55
 }
 $('scan').style.opacity=Math.max(0,1-age*2)
 txt('pulseKey',(pad?'LB':'Q')+'　 PULSE　'+(pulseWait?Math.ceil(pulseWait)+'s':'READY'))
 $('ability').lastElementChild.style.transform='scaleX('+(age/9)+')'
 $('ability').style.color=pulseWait?'#f8c18b':'#aaf6ff'
 if(state.wave!==wave){wave=state.wave;announcement=1.7}
 txt('wave',(practice?'DRILL ':'WAVE ')+two(wave)+' / 03');txt('tally',two(kills)+' / '+state.total+' DRONES')
 txt('clock',time(elapsed));txt('shield',Math.ceil(shield));txt('life','✚ '+Math.ceil(hp))
 $('charge').style.width=shield+'%';txt('rounds',two(ammo))
 $('marker').hidden=hit<=0
 if(hurt<=0)$('veil').style.boxShadow=''
 txt('alert',announcement>0?(practice?'PRACTICE　':'WAVE　')+two(wave):kills===4&&wave===1||kills===9&&wave===2?'SECTOR CLEAR':'')
 txt('feed',load?'RELOADING':ammo<7?(pad?'X':'R')+'　RELOAD':'')
 txt('hint',!pad&&!document.pointerLockElement?'CLICK TO CAPTURE MOUSE':elapsed<6?(pad?'LT  AIM　 RT  FIRE　 X  RELOAD':'RIGHT CLICK  AIM　 LEFT CLICK  FIRE　 R  RELOAD'):elapsed<11?(practice?'NO RETURN FIRE　 /　 PAUSE TO SWITCH MODES':(pad?'LB':'Q')+'　 PULSE TO BLOCK INCOMING FIRE'):'')
 if(!hp||state.won){audio.play(hp?'win':'lose');gameMenu(hp?'won':'lost')}
}
gun.setEnabled(false)
scene.executeWhenReady(()=>{
 gameMenu('title')
 engine.runRenderLoop(()=>{
  const seconds=engine.getDeltaTime()/1000
  measure(seconds)
  const dt=Math.min(seconds,.1),c=input.read(dt)
  const disconnected=pad&&!c.connected;pad=c.connected
  const edge=c.padEdges
  if(mode==='play'){
   if(c.pause||(edge&256)||disconnected)gameMenu('pause')
   else tick(dt,c)
  }else{
   menuAge+=dt
   if(mode==='title'){
    light(performance.now()*.001,1,0)
    camera.position.set(4,1.55,-7)
    camera.rotation.set(-.103,-.24+.03*Math.sin(performance.now()*.00021),0)
    camera.fov=.84
   }
   if(mode==='title')txt('summary','Survive three waves of station security drones. '+(pad?'LB':'Q')+' clears enemy fire.')
   if(mode==='title')txt('subline',pad?'Practice with moving targets that won’t shoot back.':'Press a controller button to connect, or click a mode to play.')
   txt('device',pad?'●　CONTROLLER ONLINE':'KEYBOARD　 /　 MOUSE')
   txt('keys',pad?'LS  MOVE　 RS  LOOK　 LT  AIM　 RT  FIRE　 X  RELOAD　 A  JUMP　 B  CROUCH　 L3  SPRINT　 MENU / VIEW  PAUSE':'WASD  MOVE　 SPACE  JUMP　 C  CROUCH　 SHIFT  SPRINT　 R  RELOAD　 ESC  PAUSE　 F  FULLSCREEN')
   if(edge&4096)option('invert')
   if(edge&16384)option('sens',-1)
   if(edge&32768)option('sens')
   if(edge&4)option('zone')
   if(edge&8)option('sound')
   if(edge&32)option('quality')
   if((mode==='title'||menuAge>.24)&&c.practice)start(false,true)
   else if((mode==='title'||menuAge>.24)&&(c.confirm||(c.pause||(edge&256))&&mode==='pause'))start()
  }
  scene.render()
 })
})
