import {createRadar} from './radar.js'
import {build} from './world.js'
import {detail} from './details.js'
import {createCombat} from './combat.js'
import {createInput} from './input.js'
import {createAudio} from './audio.js'
const $=id=>document.getElementById(id), B=BABYLON,V=B.Vector3,canvas=$('view')
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const two=n=>String(Math.floor(n)).padStart(2,'0')
function time(t){return two(t/60)+':'+two(t%60)}
function split(t){return time(t)+'.'+two((t*100)%100)}
function txt(id,t){if($(id).textContent!==t)$(id).textContent=t}
let settings={sens:1,zone:.12,sound:true,quality:1,best:0}
try{Object.assign(settings,JSON.parse(localStorage.getItem('peri01')))}catch{}
const audio=createAudio(),input=createInput(canvas)
if(!B.Engine.isSupported())$('summary').textContent='WebGL is unavailable. Enable hardware acceleration and reopen this page.'
const engine=new B.Engine(canvas,true,{stencil:false,preserveDrawingBuffer:false})
const scene=new B.Scene(engine)
scene.clearColor=new B.Color4(.015,.026,.048,1)
const camera=new B.FreeCamera('pilot',new V(0,1.65,-10),scene)
camera.minZ=.035;camera.maxZ=260
const {gun,flash,count,cases}=build(scene,camera)
detail(scene)
const combat=createCombat(scene)
const radar=createRadar(scene,camera,audio);count(30)
let mode='boot',pad=false,prev=0,menuAge=0,elapsed=0,hp,shield,ammo,y,vy,height,stride,stepAt,ads,kick,load,cool,hit,hurt,lastDamage,wave,announcement,shots,hits,kills,velocity=new V()
function resize(){
 const pixels=[960,1440,1920][settings.quality]
 engine.setHardwareScalingLevel(Math.max(1,innerWidth/pixels))
 engine.resize()
}
addEventListener('resize',resize)
function preferences(){
 input.setDeadZones(.15,settings.zone)
 audio.mute(!settings.sound)
 txt('sens','← LOOK '+Math.round(settings.sens*100)+'% →')
 txt('zone','X  DEAD ZONE '+Math.round(settings.zone*100)+'%')
 txt('sound','Y  SOUND '+(settings.sound?'ON':'OFF'))
 txt('quality','RB  '+['FAST','BALANCED','FINE'][settings.quality])
 try{localStorage.setItem('peri01',JSON.stringify(settings))}catch{}
 resize()
}
preferences()
function option(id,delta=1){
 if(id==='sens')settings.sens=clamp(Math.round((settings.sens+delta*.1)*10)/10,.4,2)
 if(id==='zone')settings.zone=settings.zone>=.22?.07:settings.zone+.05
 if(id==='sound')settings.sound=!settings.sound
 if(id==='quality')settings.quality=(settings.quality+1)%3
 preferences()
}
for(const k of ['sens','zone','sound','quality'])$(k).onclick=e=>{option(k,k==='sens'&&e.clientX<e.target.getBoundingClientRect().left+e.target.offsetWidth/2?-1:1);e.target.blur()}
function gameMenu(next){
 mode=next;menuAge=0
 $('menu').hidden=false;$('hud').hidden=true;$('veil').style.boxShadow=''
 $('go').disabled=false
 document.exitPointerLock?.()
 const title={title:'PERIHELION',pause:'PAUSED',won:'ALL CLEAR',lost:'SIGNAL LOST'}
 document.querySelector('h1').textContent=title[next]
 if(next!=='title'){
  if(next==='won'&&(!settings.best||elapsed<settings.best)){settings.best=elapsed;preferences()}
  $('summary').innerHTML='Wave '+wave+' / 3　 ·　 '+kills+' kills　 ·　 '+Math.round(100*hits/Math.max(1,shots))+'% accuracy<br>Time '+split(elapsed)+'　 ·　 Best clear '+(settings.best?split(settings.best):'—')
 }
 txt('go',next==='pause'?'A　 RESUME':next==='title'?'A　 ENTER RANGE':'A　 TRY AGAIN')
}
function start(mouse=false){
 if(mode==='boot'||mode==='play')return
 audio.unlock()
 if(mode!=='pause'){
  hp=shield=100;ammo=30;height=1.65;stepAt=2
  elapsed=y=vy=stride=ads=kick=load=cool=hit=hurt=wave=shots=hits=kills=0
  lastDamage=-10
  velocity.setAll(0);camera.position.set(0,1.65,-10);camera.rotation.setAll(0)
  combat.reset();gun.setEnabled(true)
  for(const s of sparks){s.ttl=0;s.b.setEnabled(false)}
  audio.play('start')
 }
 mode='play';$('menu').hidden=true;$('hud').hidden=false
 canvas.focus({preventScroll:true})
 if(mouse)lock()
}
function lock(){try{canvas.requestPointerLock?.()?.catch(()=>{})}catch{}}
$('go').onclick=()=>start(!pad)
canvas.onclick=()=>{if(mode==='play'&&!document.pointerLockElement){audio.unlock();if(!pad)lock()}}
addEventListener('keydown',e=>{
 if(mode!=='play'&&e.code==='Enter'&&!e.repeat){e.preventDefault();start(!pad)}
 if(mode!=='play'&&e.code.startsWith('Arrow'))option('sens',e.code==='ArrowLeft'?-1:1)
 if(e.code==='KeyF'&&!e.repeat&&!document.fullscreenElement)document.documentElement.requestFullscreen().catch(()=>{})
})
addEventListener('blur',()=>{if(mode==='play')gameMenu('pause')})
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&mode==='play'&&!pad)gameMenu('pause')})
function damage(n,source){
 if(hp<=0)return
 let absorb=Math.min(n,shield)
 shield-=absorb;hp=Math.max(0,hp-n+absorb)
 hurt=.44;lastDamage=elapsed
 const side=source?V.Dot(source.subtract(camera.position).normalize(),camera.getDirection(V.Right())):0
 audio.play('damage',side)
 $('veil').style.boxShadow='inset '+Math.round(-side*6)+'vw 0 10vw '+(shield?'#44ccff':'#ff3210')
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
  hits++;hit=impact.killed?.21:.105
  $('marker').style.color=impact.killed?'#ff763d':'white'
  audio.play(impact.killed?'kill':'hit');burst(impact.point,impact.killed?20:5)
 }else{
  const p=camera.position
  let t=Math.min(...['x','y','z'].map(k=>((dir[k]>0?(k==='y'?8.8:13.5):(k==='y'?.02:-13.5))-p[k])/dir[k]))
  if(t<50&&p.z+dir.z*t<13.49)burst(p.add(dir.scale(t)),4)
 }
 if(!ammo)reload()
}
function tick(dt,c){
 elapsed+=dt
 const ease=(x,target,rate)=>x+(target-x)*(1-Math.exp(-dt*rate))
 const p=camera.position,r=camera.rotation
 ads=ease(ads,c.aim&&!load?1:0,15)
 const speed=settings.sens*(1-.56*ads)
 r.y+=c.yaw*speed;r.x=clamp(r.x+c.pitch*speed,-1.35,1.35)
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
 radar()
 if(state.wave!==wave){wave=state.wave;announcement=1.7}
 txt('wave','WAVE '+two(wave)+' / 03');txt('tally',two(kills)+' / '+state.total+' DRONES')
 txt('clock',time(elapsed));txt('shield',Math.ceil(shield));txt('life','✚ '+Math.ceil(hp))
 $('charge').style.width=shield+'%';txt('rounds',two(ammo))
 $('marker').hidden=hit<=0
 if(hurt<=0)$('veil').style.boxShadow=''
 txt('alert',announcement>0?'WAVE　'+two(wave):'')
 txt('feed',load?'RELOADING':ammo<7?(pad?'X':'R')+'　RELOAD':'')
 txt('hint',!pad&&!document.pointerLockElement?'CLICK TO CAPTURE MOUSE':elapsed<7?(pad?'LT  AIM　 RT  FIRE　 X  RELOAD':'RIGHT CLICK  AIM　 LEFT CLICK  FIRE　 R  RELOAD'):'')
 if(!hp||state.won){audio.play(hp?'win':'lose');gameMenu(hp?'won':'lost')}
}
gun.setEnabled(false)
scene.executeWhenReady(()=>{
 gameMenu('title')
 engine.runRenderLoop(()=>{
  const dt=Math.min(engine.getDeltaTime()/1000,.07),c=input.read(dt)
  const disconnected=pad&&!c.connected;pad=c.connected
  let buttons=0
  if(pad){
   const g=Array.from(navigator.getGamepads()).find(g=>g?.connected&&g.mapping==='standard')
   g?.buttons.forEach((b,i)=>{if(b.pressed)buttons|=1<<i})
  }
  const edge=buttons&~prev;prev=buttons
  if(mode==='play'){
   if(c.pause||(edge&256)||disconnected)gameMenu('pause')
   else tick(dt,c)
  }else{
   menuAge+=dt
   if(mode==='title'){
    camera.position.set(4,1.55,-7)
    camera.rotation.set(-.103,-.24+.03*Math.sin(performance.now()*.00021),0)
    camera.fov=.84
   }
   txt('device',pad?'●　CONTROLLER ONLINE':'KEYBOARD　 /　 MOUSE')
   txt('keys',pad?'LS  MOVE　 RS  LOOK　 LT  AIM　 RT  FIRE　 X  RELOAD　 A  JUMP　 B  CROUCH　 L3  SPRINT　 MENU / VIEW  PAUSE':'WASD  MOVE　 SPACE  JUMP　 C  CROUCH　 SHIFT  SPRINT　 R  RELOAD　 ESC  PAUSE　 F  FULLSCREEN')
   if(edge&16384)option('sens',-1)
   if(edge&32768)option('sens')
   if(edge&4)option('zone')
   if(edge&8)option('sound')
   if(edge&32)option('quality')
   if(menuAge>.24&&(c.confirm||(c.pause||(edge&256))&&mode==='pause'))start()
  }
  scene.render()
 })
})
