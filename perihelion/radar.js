// Track the flight roots, not each piece of the instanced hull.
export function createRadar(scene,camera,audio){
 const B=BABYLON, V=B.Vector3
 const c=document.getElementById('radar'),g=c.getContext('2d')
 const shadow=new B.DynamicTexture('shadow',64,scene,false)
 const ctx=shadow.getContext(),grad=ctx.createRadialGradient(32,32,0,32,32,32)
 grad.addColorStop(0,'rgba(0,4,11,.77)');grad.addColorStop(1,'rgba(0,4,11,0)')
 ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);shadow.update()
 shadow.hasAlpha=true
 const mat=new B.StandardMaterial('contact',scene)
 mat.diffuseTexture=shadow;mat.useAlphaFromDiffuseTexture=true;mat.disableLighting=true
 const pool=Array.from({length:8},()=>{
  const m=B.MeshBuilder.CreateGround('shade',{width:3,height:2},scene)
  m.material=mat;m.isPickable=false;m.setEnabled(false);return m
 })
 let last=-Infinity
 scene.onNewMeshAddedObservable.add(m=>{
  if(!m.name.startsWith('peri_bolt_')||performance.now()-last<95)return
  last=performance.now()
  audio.play('enemy',V.Dot(m.position.subtract(camera.position).normalize(),camera.getDirection(V.Right())))
 })
 const warnings=new WeakSet()
 let since=.05
 function draw(dt, drops=[],gate=0){
  since+=dt
  if(since<.032)return
  since=0
  g.clearRect(0,0,200,200)
  g.fillStyle='#08182999';g.strokeStyle='#bedaff99';g.lineWidth=2
  g.beginPath();g.arc(100,100,95,0,Math.PI*2);g.fill();g.stroke()
  g.beginPath();g.arc(100,100,47,0,Math.PI*2);g.stroke()
  g.fillStyle='#98eaff33';g.beginPath();g.moveTo(100,100);g.arc(100,100,95,-2.3,-.84);g.fill()
  g.fillStyle='#afffff';g.beginPath();g.moveTo(100,89);g.lineTo(109,109);g.lineTo(91,109);g.fill()
  const a=Math.cos(camera.rotation.y),b=Math.sin(camera.rotation.y)
  let i=0
  for(const n of scene.transformNodes){
   if(!n.name.startsWith('peri_drone_')||i>=pool.length)continue
   const p=n.position,x=p.x-camera.position.x,z=p.z-camera.position.z
   const m=pool[i++];m.setEnabled(true)
   m.position.set(p.x,.023,p.z);m.scaling.setAll(.84+.11*p.y);m.visibility=1-.09*p.y
   const scale=Math.min(4.6,86/Math.max(.1,Math.hypot(x,z)))
   const boss=n.name.startsWith('peri_drone_regent_')
   const dx=100+(x*a-z*b)*scale,dy=100-(z*a+x*b)*scale
   if(!n.charging)warnings.delete(n)
   if(n.charging){
    if(!warnings.has(n)){
     warnings.add(n)
     const side=(x*a-z*b)/Math.max(.1,Math.hypot(x,z))
     audio.play('charge',side)
    }
    g.strokeStyle='#ffbe68';g.lineWidth=3
    g.beginPath();g.arc(dx,dy,boss?16:11,0,2*Math.PI);g.stroke()
   }
   g.lineWidth=2;g.fillStyle=boss?'#fa347b':n.charging?'#ffd75f':'#ff7c3e';g.strokeStyle='#fff4cc'
   g.beginPath();g.arc(dx,dy,boss?10:6,0,Math.PI*2);g.fill();g.stroke()
  }
  if(gate){
   const x=-camera.position.x,z=gate-camera.position.z
   const scale=Math.min(4.6,86/Math.max(.1,Math.hypot(x,z)))
   g.fillStyle='#52ffb2'
   g.fillRect(92+(x*a-z*b)*scale,90-(z*a+x*b)*scale,16,20)
  }
  for(const {pos,kind,color,priority} of drops){
   const x=pos.x-camera.position.x,z=pos.z-camera.position.z
   const scale=Math.min(4.6,86/Math.max(.1,Math.hypot(x,z)))
   g.save();g.translate(100+(x*a-z*b)*scale,100-(z*a+x*b)*scale)
   if(!priority)g.globalAlpha=.48
   if(priority>=4){
    g.strokeStyle=color;g.lineWidth=2
    g.beginPath();g.arc(0,0,13,0,2*Math.PI);g.stroke()
   }
   g.fillStyle=color;g.shadowBlur=3;g.shadowColor='#000'
   if(kind!=='med'&&kind!=='ammo'){
    g.font='bold 20px sans-serif';g.textAlign='center'
    g.strokeStyle='#071726';g.lineWidth=4
    const letter=kind[0].toUpperCase()
    g.strokeText(letter,0,7);g.fillText(letter,0,7)
   }
   else if(kind==='med'){g.fillRect(-10,-4,20,8);g.fillRect(-4,-10,8,20)}
   else for(let i=-1;i<=1;i++)g.fillRect(i*7-2,-8,4,16)
   g.restore()
  }
  for(;i<pool.length;i++)pool[i].setEnabled(false)
 }
 draw.clear=()=>pool.forEach(m=>m.setEnabled(false))
 return draw
}
