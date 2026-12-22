import {route} from './passage.js?v=10'
import {names,colors,wallDistance,obstacles} from './rooms.js?v=10'
import {soundtrack} from './music.js?v=10'
import {createCores,weapons,drops} from './cores.js?v=10'
import {createRadar} from './radar.js?v=10'
import {build} from './world.js?v=10'
import {detail} from './details.js?v=10'
import {createCombat} from './combat.js?v=10'
import {createInput} from './input.js?v=10'
import {createAudio} from './audio.js?v=10'
const $=id=>document.getElementById(id), B=BABYLON,V=B.Vector3,canvas=$('view')
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const two=n=>String(Math.floor(n)).padStart(2,'0')
function time(t){return two(t/60)+':'+two(t%60)}
function split(t){return time(t)+'.'+two((t*100)%100)}
function txt(id,t){if($(id).textContent!==t)$(id).textContent=t}
let settings={sens:1,zone:.12,sound:true,music:2,react:2,invert:false,quality:3,best:0}
try{Object.assign(settings,JSON.parse(localStorage.getItem('peri01')))}catch{}
const audio=createAudio(),input=createInput(canvas)
if(!B.Engine.isSupported())$('summary').textContent='WebGL is unavailable. Enable hardware acceleration and reopen this page.'
const engine=new B.Engine(canvas,true,{stencil:false,preserveDrawingBuffer:false})
const scene=new B.Scene(engine)
scene.clearColor=new B.Color4(.015,.026,.048,1)
const camera=new B.FreeCamera('pilot',new V(0,1.65,-10),scene)
camera.minZ=.035;camera.maxZ=260
const {sparkMaterials,glass,cycle,gun,flash,count,cases,trace,light,resetFX,tune}=build(scene,camera)
const station=route(scene,glass,detail(scene))
const shieldMax=60
// Total ammunition and magazines are independent. Index zero is the unlimited sidearm.
const keys=['kestrel','rapid','spread','laser','nova']
const capacity=weapons.map(w=>w.capacity)
const packs=weapons.map(w=>w.pack),traits=['UNLIMITED','FULL AUTO','FIVE SHOT','PIERCING','BLAST RADIUS']
const rack=weapons.map(()=>({owned:false,mag:0,spare:0}))
let lastGun=0,nowPlaying='',showSong=0
let reserve=0,prior=0,supplyTime=0,dropIndex=0
const lastSector=names.length-1
const track=soundtrack(scene)
const combat=createCombat(scene),cores=createCores(scene)
let sway=0,lean=0,tier=0,defeated=0,counters=0,banked=0
const radar=createRadar(scene,camera,audio);count(30)
let mode='boot',pad=false,elapsed=0,hp,shield,ammo,y,vy,height,stride,stepAt,ads,kick,load,cool,hit,hurt,lastDamage,wave,announcement,shots,hits,kills,velocity=new V()
let practice=false, pulseWait=0, signalTime=0, threat=null, focus=null, streak=0, lastKill=-10, peak=0
let fps=0,frames=0,sampleTime=0,slowFrames=0,cap=Infinity
function measure(seconds){
 if(mode!=='play'||holding||seconds<=0||seconds>.5)return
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
 track.volume(settings.sound?[0,.2,.45,.72][settings.music]:0)
 txt('music','R3  MUSIC '+['OFF','LOW','MED','HIGH'][settings.music])
 txt('react','L3  LIGHTS '+['OFF','LOW','FULL'][settings.react])
 txt('sens','← LOOK '+Math.round(settings.sens*100)+'% →')
 txt('zone','X  DEAD ZONE '+Math.round(settings.zone*100)+'%')
 txt('invert','↑ Y-AXIS '+(settings.invert?'INVERTED':'NORMAL'))
 txt('sound','↓ SOUND '+(settings.sound?'ON':'OFF'))
 txt('quality','A  '+['FAST','BALANCED','FINE','AUTO'][settings.quality])
 try{localStorage.setItem('peri01',JSON.stringify(settings))}catch{}
 resize()
}
preferences()
function option(id,delta=1){
 if(id==='sens')settings.sens=clamp(Math.round((settings.sens+delta*.1)*10)/10,.4,2)
 if(id==='zone')settings.zone=settings.zone>=.22?.07:settings.zone+.05
 if(id==='invert')settings.invert=!settings.invert
 if(id==='music')settings.music=(settings.music+1)%4
 if(id==='react')settings.react=(settings.react+1)%3
 if(id==='sound')settings.sound=!settings.sound
 if(id==='quality'){settings.quality=(settings.quality+1)%4;cap=Infinity;slowFrames=0}
 preferences()
}
for(const k of ['sens','zone','sound','quality','invert','music','react'])$(k).onclick=e=>{option(k,k==='sens'&&e.clientX<e.target.getBoundingClientRect().left+e.target.offsetWidth/2?-1:1);e.target.blur()}
const xbox=/Xbox/i.test(navigator.userAgent)
let optionsOpen=false,fsBusy=false,holding=false,holdStart=0,displayChanged=false
function showDesktopControl(){

 $('controls').innerHTML=pad||xbox?'LS Move　 RS Look　 LT Aim　 RT Fire　 X Reload<br>A Jump　 B Crouch　 L3 Sprint　 LB Pulse　 ↓ Pause<br>Y Cycle　 RB Kestrel / Return　 → Next song':'WASD Move　 Mouse Fire / Aim　 R Reload　 Q Pulse<br>Space Jump　 C Crouch　 Shift Sprint　 Tab Pause<br>E Cycle　 1–5 Select　 G Kestrel / Return　 M Next song'

 $('display').hidden=optionsOpen||pad||xbox
}
function settingsPanel(show){
 optionsOpen=show
 $('options').hidden=!show
 $('legend').hidden=show||mode!=='pause'
 $('actions').hidden=show
 $('record').hidden=$('summary').hidden=show||mode==='title'||mode==='pause'
 $('perf').hidden=!show
 showDesktopControl()
 txt('settings',show?'LB　 BACK':'LB　 SETTINGS')
 document.querySelector('h1').textContent=show?'SETTINGS':({title:'PERIHELION',pause:'PAUSED',won:'ALL CLEAR',lost:'SIGNAL LOST'})[mode]
 txt('message','')
}
function displayLabel(){
 txt('display','F　 '+(document.fullscreenElement?'WINDOWED':'FULLSCREEN'))
 txt('message','')
}
async function fullscreen(){
 if(xbox||pad||fsBusy||mode==='play'||optionsOpen)return
 fsBusy=true
 try{
  if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
 }catch{
  txt('message','Select the fullscreen button with the browser cursor, or use the browser’s fullscreen control.')
 }finally{fsBusy=false}
}
document.addEventListener('fullscreenchange',displayLabel)
$('display').onclick=fullscreen
displayLabel()
$('settings').onclick=()=>settingsPanel(!optionsOpen)
function gameMenu(next){
 mode=next;track.pause()
 $('menu').hidden=false;$('hud').hidden=true;$('veil').style.boxShadow=''
 $('go').disabled=$('training').disabled=false
 txt('perf',fps?fps+' FPS　/　'+engine.getRenderWidth()+' PX':'')
 holding=false;$('reconnect').hidden=true
 if(document.pointerLockElement===canvas)document.exitPointerLock()
 if(next==='title'){
  station.reset(0);practice=false;track.update(.1,0)
  combat.clear();cores.clear();resetFX();shockAge=1;shock.setEnabled(false);gun.setEnabled(false)
  for(const s of sparks)s.b.setEnabled(false)
  radar.clear()
 }
 if(next==='won'||next==='lost'){
  if(!practice&&next==='won'&&(!settings.armoryTime||elapsed<settings.armoryTime)){settings.armoryTime=elapsed;preferences()}
  txt('record','Best chain ×'+peak+(practice?'':'　　 '+counters+' counters　　 '+banked+' bolts caught'))
  txt('summary',(next==='lost'?names[station.level]:names.length+' rooms')+'　 ·　 '+(prior+kills)+' kills　 ·　 '+Math.round(100*hits/Math.max(1,shots))+'% accuracy　 ·　 '+split(elapsed)+(practice?'':'　 ·　 Best '+(settings.armoryTime?split(settings.armoryTime):'—')))
 }
 txt('edition',next==='title'?'SIX SECTORS　 /　 10':('0'+(station.level+1)+'   /   '+names[station.level].toUpperCase()))
 txt('training',next==='title'?'X　 PRACTICE':'X　 EXIT TO TITLE')
 txt('go',next==='pause'?'A　 RESUME':next==='title'?'A　 PLAY':next==='lost'?'A　 RETRY ROOM':'A　 PLAY AGAIN')
 settingsPanel(false)
}
function start(mouse=false,switchMode=false){
 if(mode==='boot'||mode==='play'||optionsOpen)return
 audio.unlock();track.play()
 if(switchMode)practice=!practice
 if(mode!=='pause'||switchMode){
  nowPlaying=''
  pulseWait=signalTime=streak=frames=sampleTime=0
  lastKill=-10;threat=focus=null
  camera.fov=.99
  hp=100;shield=shieldMax;ammo=30;height=1.65;stepAt=2
  if(mode!=='lost'){
   elapsed=shots=hits=prior=peak=counters=banked=0
   station.reset(0)
  }else station.reset(station.level)
  sway=lean=y=vy=stride=ads=kick=load=cool=hit=hurt=wave=kills=0
  lastDamage=-10
  velocity.setAll(0);camera.position.set(0,1.65,-10);camera.rotation.setAll(0)
  resetFX();shockAge=1;shock.setEnabled(false);cores.clear();resetRack();defeated=dropIndex=supplyTime=0;combat.reset(practice,station.level);gun.setEnabled(true)
  if(practice&&station.level===0){
   for(let i=1;i<=4;i++)cores.drop(new V((i-2.5)*2.95,1,-3.8),keys[i])
  }
  for(const s of sparks){s.ttl=0;s.b.setEnabled(false)}
  audio.play('start')
 }
 combat.showcase(null);mode='play';$('menu').hidden=true;$('hud').hidden=false
 if(document.activeElement!==canvas)canvas.focus({preventScroll:true})
 if(mouse)lock()
}
function lock(){if(xbox||pad)return;try{canvas.requestPointerLock?.()?.catch(()=>{})}catch{}}
$('go').onclick=()=>start(!pad)
function secondary(mouse=false){
 if(mode==='title')start(mouse,true)
 else if(mode!=='play'&&mode!=='boot')gameMenu('title')
}
$('training').onclick=()=>secondary(!pad)
canvas.onclick=()=>{
 if(mode!=='play'||document.pointerLockElement)return
 if(holding){
  if(!pad&&xbox)return
  finishHold()
 }
 audio.unlock();track.play()
 if(!pad)lock()
}
addEventListener('keydown',e=>{
 if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||mode==='boot')return
 if(mode==='play')return
 if(mode==='pause'&&e.code==='Tab'&&!optionsOpen){e.preventDefault();return}
 if(e.code==='KeyF')fullscreen()
 if(e.code==='KeyO')settingsPanel(!optionsOpen)
 if(optionsOpen){
  if(e.code==='Escape')settingsPanel(false)
  if(e.code==='ArrowUp')option('invert')
  if(e.code==='ArrowDown')option('sound')
  if(['ArrowLeft','ArrowRight'].includes(e.code))option('sens',e.code==='ArrowLeft'?-1:1)
  return
 }
 if(e.code==='KeyP'&&mode==='title'||e.code==='KeyX')secondary(!pad)
 if(e.code==='Enter'&&e.target.tagName!=='BUTTON'){e.preventDefault();start(!pad)}
})
// A browser transition is not an in-game pause. Hold the simulation
// while the pad is unavailable and keep the same view and game state.
function beginHold(){
 if(mode!=='play'||holding)return
 if(!pad&&!xbox){gameMenu('pause');return}
 holding=true;holdStart=performance.now();displayChanged=false
 track.pause()
}
function finishHold(){
 holding=false
 $('reconnect').hidden=true
 track.play()
}
function recover(c){
 if(document.hidden)return
 const delay=performance.now()-holdStart
 const active=c.confirm||c.padLook||Math.hypot(c.x,c.z)>.25||c.fire
 if(c.connected&&!c.browserControl&&(document.hasFocus()||displayChanged||active||c.pause)){
  finishHold()
  if(c.pause)gameMenu('pause')
  return
 }
 if(delay>1500){
  $('reconnect').hidden=false
  txt('reconnect',c.connected?'Press A to continue':xbox?'Select Use game controls in Edge, then press A.':'Reconnect the controller or click to continue with the mouse.')
 }
}
function displayTransition(){
 if(holding)displayChanged=true
}
addEventListener('resize',displayTransition)
document.addEventListener('fullscreenchange',displayTransition)
addEventListener('blur',beginHold)
document.addEventListener('visibilitychange',()=>{if(document.hidden)beginHold()})
document.addEventListener('pointerlockchange',()=>{
 if(!document.pointerLockElement&&mode==='play'&&!pad&&!xbox&&!holding)gameMenu('pause')
})
function damage(n,source){
 if(hp<=0)return
 threat=source?.clone()
 let absorb=Math.min(n,shield)
 shield-=absorb;hp=Math.max(0,hp-n+Math.floor(absorb))
 if(tier>0){
  const lost=weapons[tier].name
  rack[tier].owned=false;lastGun=0
  equip(0)
  notifySupply(lost+' LOST　 /　 KESTREL','#ff8664',1.5)
 }
 hurt=.44;lastDamage=elapsed
 const side=source?V.Dot(source.subtract(camera.position).normalize(),camera.getDirection(V.Right())):0
 audio.play('damage',side)
 $('veil').style.boxShadow='inset '+Math.round(-side*6)+'vw 0 10vw '+(shield?'#44ccff':'#ff3210')
}
function signal(message,seconds=.86){
 signalTime=seconds
 txt('signal',message)
}
function notifySupply(message,color,duration=1.28){
 supplyTime=duration;txt('supply',message)
 $('supply').style.color=color
}
function total(i){
 return i===tier?ammo+reserve:rack[i].mag+rack[i].spare
}
function addRounds(i,n){
 const received=Math.max(0,Math.min(n,capacity[i]*2-total(i)))
 if(i===tier){
  reserve+=received
  if(!ammo&&reserve)reload()
 }else rack[i].spare+=received
 return received
}
function resupply(fraction){
 const gains=[]
 for(let i=1;i<rack.length;i++)if(rack[i].owned){
  const n=addRounds(i,Math.ceil(packs[i]*fraction))
  if(n)gains.push(keys[i][0].toUpperCase()+' +'+n)
 }
 return gains.join('　')
}
function broadcast(){
 const blocked=combat.pulse()
 pulseWait=9;banked+=blocked
 audio.play('pulse')
 const n=tier&&blocked?addRounds(tier,Math.ceil(packs[tier]*Math.min(1,blocked/4))):0
 const recovered=n?weapons[tier].name+' +'+n:''
 if(recovered)notifySupply(recovered,drops.ammo.color)
 signal(practice?'PULSE　 /　 TEST OK':blocked?'PULSE　 /　 '+blocked+' BLOCKED':'PULSE　 /　 ATTACKS INTERRUPTED')
}
function reload(){
 if(!tier||load||!reserve||ammo===capacity[tier])return
 load=1.36;audio.play('reload')
}
const sparks=[]
for(let i=0;i<30;i++){
 const b=B.MeshBuilder.CreateBox('spark',{size:.035},scene)
 b.material=sparkMaterials[i%2]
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
function resetRack(){
 for(const slot of rack)Object.assign(slot,{owned:false,mag:0,spare:0})
 tier=lastGun=0;ammo=capacity[0];reserve=0
 rack[0].owned=true
 equip(0)
}
function equip(i){
 if(!rack[i]?.owned)return
 rack[tier].mag=ammo;rack[tier].spare=reserve
 tier=i;ammo=rack[i].mag;reserve=rack[i].spare;load=0
 if(i)lastGun=i
 const w=weapons[i]
 tune(i,w)
 $('ammo').style.setProperty('--accent',w.color)
 txt('weapon',w.name);$('weapon').style.color=w.color
 if(!ammo)reload()
}
function choose(i){
 if(i===tier||i<0)return
 if(!rack[i]?.owned){notifySupply('FIND '+weapons[i].name,weapons[i].color,.8);return}
 if(i&&!total(i)){notifySupply(weapons[i].name+' EMPTY',drops.ammo.color,.85);return}
 equip(i)
 notifySupply(weapons[i].name+'　 /　 '+traits[i],weapons[i].color,.86)
 audio.play('upgrade',0,i)
}
function cycleGun(){
 for(let j=1;j<rack.length;j++){
  const i=(tier+j)%rack.length
  if(rack[i].owned&&total(i)){choose(i);return}
 }
 notifySupply('COLLECT A GUN',weapons[0].color,.8)
}
function needed(kind){
 const i=keys.indexOf(kind)
 if(i>0)return !rack[i].owned?(tier?1.2:2):total(i)<capacity[i]*2?.75:0
 if(kind==='med')return hp<100?(hp<45?4:1.2):0
 if(kind==='ammo'&&rack.some((s,j)=>j&&s.owned&&total(j)<capacity[j]*2))return tier&&total(tier)<=packs[tier]?3:1
 return 0
}
function collect(kind,v){
 if(hp<=0||!needed(kind))return false
 let label
 const i=keys.indexOf(kind)
 if(i>0){
  const first=!rack[i].owned
  rack[i].owned=true
  const gain=addRounds(i,first?capacity[i]:packs[i])
  // A newly found weapon arrives loaded. Swapping back never skips a reload.
  if(first){
   const slot=rack[i],n=Math.min(slot.spare,capacity[i]-slot.mag)
   slot.mag+=n;slot.spare-=n
  }
  if(!tier&&first)equip(i)
  label=weapons[i].name+'　 /　 '+(first?(tier===i?traits[i]:(pad?'Y':'E')+' TO CYCLE'):'+'+gain+' AMMO')
  audio.play(tier===i?'upgrade':'ammo',0,i)
 }else if(kind==='med'){
  const gain=Math.min(35,100-hp)
  hp+=gain;label='+'+Math.round(gain)+' HULL'
  audio.play('repair')
 }else{
  label=resupply(1)
  audio.play('ammo')
 }
 burst(v.add(new V(0,1,0)),8)
 notifySupply(label,drops[kind].color)
 return true
}
function dropCore(point,kind){
 // Search nearby floor space instead of leaving packs on cover or inside a gate.
 let pos=null
 for(const radius of [0,1.6,2.7,4.1,5.6]){
  for(let i=0;i<12;i++){
   const angle=(dropIndex+i)*Math.PI/6
   const x=clamp(point.x+Math.cos(angle)*radius,-12,12)
   const z=clamp(point.z+Math.sin(angle)*radius,-12,12)
   if(obstacles[station.level].some(([cx,cz,w,d])=>Math.abs(x-cx)<w*.5+.82&&Math.abs(z-cz)<d*.5+.82))continue
   pos=new V(x,point.y,z)
   if(!cores.crowded(x,z))break
   pos=null
   if(radius===0)break
  }
  if(pos)break
 }
 dropIndex++;cores.drop(pos||new V(0,point.y,-10),kind)
}
const bag=[]
function loot(point){
 const n=defeated++
 if(n%2){dropCore(point,n%4===1?'ammo':'med');return}
 // Shuffle a complete set at a time so no special can be starved out.
 if(n%8===0){
  bag.splice(0,bag.length,...keys.slice(1))
  for(let i=3;i>0;i--){
   const j=Math.floor(Math.random()*(i+1))
   ;[bag[i],bag[j]]=[bag[j],bag[i]]
  }
 }
 dropCore(point,bag.pop())
}
function shoot(){
 const w=weapons[tier]
 cool=Math.max(cool,-.025)+1/w.rate
 if(tier)ammo--
 shots++;kick=1;audio.play('shot',0,tier)
 const p=camera.position,front=camera.getDirection(V.Forward()).normalize()
 const right=camera.getDirection(V.Right())
 let landed=false,destroyed=false,counter=false
 function record(impact){
  landed=true
  if(impact.counter){
   counter=true;counters++
   pulseWait=Math.max(0,pulseWait-1.5)
  }
  if(impact.killed){
   destroyed=true
   streak=(elapsed-lastKill<=2.5?streak+1:1)
   peak=Math.max(peak,streak);lastKill=elapsed
   signal(impact.type.toUpperCase()+' DOWN'+(streak>1?'　 ×'+streak:''))
   loot(impact.point)
  }
  burst(impact.point,impact.killed?15:3)
 }
 for(const [slot,ray] of w.rays.entries()){
  const dir=front.add(right.scale(ray*(.208-.105*ads))).normalize()
  const skip=tier>=3?new Set():null
  const impact=combat.shoot(p,dir,w.power,skip)
  if(impact)record(impact)
  if(tier===3){
   // Pass through up to three distinct targets, stopping at solid cover.
   for(let i=1;impact&&i<3;i++){
    const through=combat.shoot(p,dir,4,skip)
    if(!through)break
    record(through)
   }
  }
  if(impact&&tier!==3)trace(impact.point,slot)
  else{
   const t=Math.min(wallDistance(station.level,p,dir),...['x','y','z'].map(k=>((dir[k]>0?(k==='y'?8.8:13.5):(k==='y'?.02:-13.5))-p[k])/dir[k]))
   if(Number.isFinite(t))trace(p.add(dir.scale(t)),slot)
   if(!slot&&t<50&&p.z+dir.z*t<13.49)burst(p.add(dir.scale(t)),4)
  }
  if(impact&&tier===4){
   // A direct hit detonates at the hull. Recheck cover from that point.
   const at=impact.point
   shock.position.copyFrom(at);shockAge=0
   for(const node of scene.transformNodes.slice()){
    if(!node.name.startsWith('peri_drone_')||!node.isEnabled()||V.Distance(at,node.position)>4.5)continue
    const splash=combat.shoot(at,node.position.subtract(at),3,{has:d=>d.root!==node||skip.has(d)})
    if(splash)record(splash)
   }
  }
 }
 if(landed){
  if(counter)signal('COUNTER'+(destroyed?'　 /　 DOWN':''))
  hits++;hit=destroyed?.21:.105
  $('marker').style.color=destroyed?'#ff763d':'white'
  audio.play(destroyed?'kill':'hit',0,streak)
 }
 if(!ammo&&reserve)reload()
}
const shock=B.MeshBuilder.CreateTorus('nova',{diameter:2,thickness:.033,tessellation:48},scene)
shock.material=new B.StandardMaterial('blast',scene)
shock.material.disableLighting=true;shock.material.emissiveColor=new B.Color3(1,.44,.1)
shock.isPickable=false;shock.setEnabled(false)
let shockAge=1
const badges=weapons.map((w,i)=>{
 const b=document.createElement('span')
 b.style.setProperty('--gun',w.color)
 $('rack').appendChild(b);return b
})
function drawRack(){
 badges.forEach((b,i)=>{
  b.classList.toggle('active',i===tier)
  b.classList.toggle('locked',!rack[i].owned)
  const text=keys[i][0].toUpperCase()+' '+(!i?'∞':rack[i].owned?total(i):'–')
  if(b.textContent!==text)b.textContent=text
 })
}
function tick(dt,c){
 elapsed+=dt
 const ease=(x,target,rate)=>x+(target-x)*(1-Math.exp(-dt*rate))
 const p=camera.position,r=camera.rotation
 ads=ease(ads,c.aim&&!load?1:0,15)
 pulseWait=Math.max(0,pulseWait-dt)
 signalTime-=dt;supplyTime-=dt
 if(c.nextSong)track.next()
 if(c.swap)cycleGun()
 else if(c.sidearm){
  if(tier)choose(0)
  else if(lastGun&&total(lastGun))choose(lastGun)
  else cycleGun()
 }else if(c.choose>=0)choose(c.choose)
 if(tier&&!ammo&&!reserve&&cool<=0){
  const name=weapons[tier].name
  equip(0);notifySupply(name+' EMPTY　 /　 KESTREL',drops.ammo.color)
 }
 if(c.pulse&&!pulseWait)broadcast()
 shockAge+=dt;shock.setEnabled(shockAge<.32)
 if(shockAge<.32){
  shock.scaling.setAll(.25+4.25*Math.sqrt(shockAge/.32))
  shock.material.alpha=1-shockAge/.32
 }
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
 station.move(p,velocity.x*dt,velocity.z*dt)
 const crossing=station.advance(dt,p,r,velocity)
 if(crossing==='swap'){
  prior+=kills;kills=wave=0
  cores.clear();combat.clear();radar.clear();resetFX();shockAge=1;shock.setEnabled(false)
  hp=100;shield=shieldMax;lastDamage=-10
  supplyTime=dropIndex=0
  pulseWait=hurt=hit=announcement=signalTime=0
  for(const s of sparks){s.ttl=0;s.b.setEnabled(false)}
  audio.play('airlock')
 }else if(crossing==='engage'){
  combat.reset(practice,station.level)
  defeated=0;lastKill=-10;audio.play('start')
 }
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
 if(load){load=Math.max(0,load-dt);if(!load){const n=Math.min(reserve,weapons[tier].capacity-ammo);ammo+=n;reserve-=n}}
 if(c.reload)reload()
 camera.getViewMatrix(true)
 if(c.fire&&ammo>0&&cool<=0&&!load&&station.phase==='fight')shoot()
 const music=track.update(dt,[0,.36,1][settings.react],station.level)
 station.update(elapsed,music)
 light(elapsed,Math.max(1,wave),kick,music,Math.max(0,pulseWait-8.2)*.8,station.level)
 flash.setEnabled(kick>.66);count(ammo);cases(dt,kick===1)
 const tilt=Math.sin(load/1.36*Math.PI),hip=1-ads
 // A little lag on the receiver, independent of aim and reticle.
 sway=ease(sway,clamp(c.yaw/Math.max(.01,dt),-3,3),11)
 lean=ease(lean,c.x,9)
 cycle(kick,tilt)
 gun.position.set(hip*(.212-sway*.006+Math.cos(stride*.8)*moving*.008)-tilt*.08,-.157-hip*.092-tilt*.095+bob*.009*hip+Math.sin(elapsed*2)*.002,.162-kick*.034-ads*.015)
 gun.rotation.set(-(.027+tier*.005)*kick*(1-.6*ads)-.22*tilt,-.104*hip,.68*tilt+hip*(lean*.047+sway*.013))
 for(const s of sparks)if(s.ttl>0){
  s.ttl-=dt;s.v.y-=dt*12;s.b.position.addInPlace(s.v.scale(dt));s.b.scaling.setAll(s.ttl*4)
  if(s.ttl<=0)s.b.setEnabled(false)
 }
 if(elapsed-lastDamage>5&&shield<shieldMax){if(elapsed-lastDamage-dt<=5)audio.play('shield');shield=Math.min(shieldMax,shield+dt*14)}
 const state=combat.update(dt,p.clone(),damage,music)
 kills=state.kills
 if(state.won&&station.level<lastSector&&station.phase==='fight'){
  station.unlock();audio.play('airlock');announcement=2
 }
 const inRoom=station.phase==='fight'
 const guide=station.guidance(p,r.y)
 txt('bay','0'+(station.level+1)+'　/　'+names[station.level].toUpperCase())
 $('bay').style.color=colors[station.level]
 $('gate').hidden=!guide
 txt('gate',guide)
 $('regent').hidden=!state.boss
 if(state.boss){
  $('regent').firstElementChild.style.width=(state.boss/88*100)+'%'
  $('regent').classList.toggle('rage',state.boss<44)
 }
 const items=cores.update(p,r.y,dt,collect,needed)
 radar(dt,items.active,guide?(station.phase==='arrival'?-10:station.level?19:-19):0)
 const pickup=station.phase==='fight'&&supplyTime<=0?items.best:null
 txt('pickup',pickup?.label||'')
 if(pickup)$('pickup').style.color=pickup.color
 $('supply').hidden=supplyTime<=0
 const roundsLeft=ammo+reserve
 $('ammo').classList.toggle('low',tier>0&&roundsLeft<=Math.ceil(capacity[tier]*.25))
 txt('reserve',tier?reserve+' SPARE':'UNLIMITED')
 drawRack()
 showSong-=dt
 if(track.title!==nowPlaying){
  nowPlaying=track.title;showSong=4
  txt('song','♫　'+nowPlaying.toUpperCase()+'　 /　 '+(pad?'→':'M')+' NEXT')
 }
 $('song').hidden=showSong<=0||!settings.sound||!settings.music
 $('stats').classList.toggle('wounded',hp<=45)
 focus=combat.sight(p,camera.getDirection(V.Forward()))
 $('cross').classList.toggle('lock',!!focus)
 $('hud').classList.toggle('aiming',ads>.45)
 $('target').classList.toggle('hot',!!focus?.charging)
 txt('target',focus?.type==='regent'?'REGENT　'+focus.hp:focus?(focus.charging?'COUNTER':focus.type.toUpperCase())+'　'+'▰'.repeat(focus.hp)+'▱'.repeat(focus.max-focus.hp):'')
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
 if(inRoom&&state.wave!==wave){wave=state.wave;announcement=1.7}
 txt('wave',!inRoom?(station.phase==='open'?'ALL CLEAR':'TRANSFER'):(practice?'DRILL ':'WAVE ')+two(wave)+' / 03');txt('tally',!inRoom?'':two(kills)+' / '+state.total+' DRONES')
 txt('clock',time(elapsed));txt('shield',Math.ceil(shield));txt('life','✚ '+Math.ceil(hp))
 $('charge').style.width=100*shield/shieldMax+'%';txt('rounds',tier?two(ammo):'∞');$('mag').style.transform='scaleX('+ammo/weapons[tier].capacity+')'
 $('marker').hidden=hit<=0
 if(hurt<=0)$('veil').style.boxShadow=''
 txt('alert',!inRoom?(station.phase==='open'&&announcement>0?'AIRLOCK OPEN':''):
  state.boss?(state.boss<44?'REGENT　 /　 OVERDRIVE':'THE REGENT'):announcement>0?(practice?'PRACTICE　':'WAVE　')+two(wave):state.between?'WAVE CLEAR':'')
 const low=ammo<=Math.ceil(capacity[tier]*.25)
 txt('feed',!inRoom||!tier?'':load?'RELOADING':!roundsLeft?'EMPTY':low&&reserve?(pad?'X':'R')+'　RELOAD':low?'LOW AMMO':'')
 txt('hint',!inRoom?(station.phase==='open'?'WALK THROUGH THE GREEN DOOR':station.phase==='arrival'?'CHECKPOINT　 /　 HULL RESTORED':''):track.prompt?track.prompt:!pad&&!xbox&&!document.pointerLockElement?'CLICK TO CAPTURE MOUSE':elapsed<6?(pad?'LT  AIM　 RT  FIRE　 X  RELOAD　 ↓  PAUSE':'MOUSE  FIRE / AIM　 R  RELOAD　 TAB  PAUSE'):elapsed<11?(practice?'NO RETURN FIRE　 /　 PAUSE TO EXIT':(pad?'Y  CYCLE　 RB':'E  CYCLE　 G')+'  KESTREL / RETURN'):elapsed<16?'A HIT COSTS YOUR ACTIVE SPECIAL':!practice&&elapsed<21?'SHOOT ON ORANGE TO INTERRUPT DRONES':'')
 if(!hp||(state.won&&station.level===lastSector)){audio.play(hp?'win':'lose');gameMenu(hp?'won':'lost')}
}
gun.setEnabled(false)
scene.executeWhenReady(()=>{
 gameMenu('title')
 engine.runRenderLoop(()=>{
  const seconds=engine.getDeltaTime()/1000
  measure(seconds)
  const dt=Math.min(seconds,.1),c=input.read(dt)
  if(pad&&!c.connected&&mode==='play')beginHold()
  if(pad!==c.connected){pad=c.connected;showDesktopControl()}
  const edge=c.padEdges
  if(mode==='play'){
   if(holding)recover(c)
   else if(c.pause)gameMenu('pause')
   else tick(dt,c)
  }else{

   if(mode==='title'){
    const t=performance.now()*.001
    combat.showcase(optionsOpen?null:t,innerWidth/innerHeight)
    light(t,1,0,null,.24)
    camera.position.set(4,1.55,-7)
    camera.rotation.set(-.103,-.24+.03*Math.sin(performance.now()*.00021),0)
    camera.fov=.84
   }
   if(optionsOpen){
    if(edge&16)settingsPanel(false)
    if(edge&4096)option('invert')
    if(edge&16384)option('sens',-1)
    if(edge&32768)option('sens')
    if(edge&4)option('zone')
    if(edge&8192)option('sound')
    if(edge&2048)option('music')
    if(edge&1024)option('react')
    if(edge&1)option('quality')
   }else{
    if(edge&16)settingsPanel(true)
    else if(edge&4)secondary()
    else if(c.confirm||mode==='pause'&&c.pause)start(!pad&&c.pause)
   }
  }
  scene.render()
 })
})
