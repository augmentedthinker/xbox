import {armory} from './armory.js?v=10'
const {MeshBuilder:M,Mesh,StandardMaterial,Color3:C,Vector3:V,Texture,TransformNode}=BABYLON
export function build(scene,camera){
 const color=h=>C.FromHexString('#'+h)
 function mat(h,lit=false,img=null){
  const m=new StandardMaterial(h,scene)
  m.specularColor=new C(.16,.17,.19)
  m.diffuseColor=color(h)
  if(img)m.diffuseTexture=new Texture(img,scene)
  if(lit){m.disableLighting=true;m.emissiveColor=color(h)}
  return m
 }
 const groups=new Map()
 function put(b,m,x,y,z,rot=0){
  b.position.set(x,y,z);b.material=m;b.rotation.z=rot
  if(!groups.has(m))groups.set(m,[])
  groups.get(m).push(b);return b
 }
 const box=(m,x,y,z,width,height,depth,r)=>put(M.CreateBox('panel',{width,height,depth},scene),m,x,y,z,r)
 function batch(parent){
  for(let [m,items] of groups){
   const b=items.length===1?items[0]:Mesh.MergeMeshes(items,true,true)
   b.isPickable=false
   if(parent)b.parent=parent
   else b.freezeWorldMatrix()
  }
  groups.clear()
 }
 const coal=mat('17212c'),grey=mat('394657'),metal=mat('708092'),ivory=mat('ddd6c4'),orange=mat('ff5018'),ice=mat('bffaff',true),amber=mat('ff972e',true),ink=mat('080f19'),white=mat('fff0cf',true)
 const hemi=new BABYLON.HemisphericLight('sky',new V(-.4,1,-.3),scene)
 hemi.diffuse=color('c2deff');hemi.groundColor=color('48586e');hemi.intensity=.91
 const sun=new BABYLON.DirectionalLight('star',new V(-.36,-.48,-1),scene)
 sun.diffuse=color('ffa56a');sun.intensity=1.85
 const bounce=new BABYLON.PointLight('bounce',new V(0,4,12),scene)
 bounce.diffuse=color('ff7e40');bounce.intensity=1.45;bounce.range=22
 const plane=M.CreatePlane('corona',{width:207,height:86},scene)
 plane.position.set(0,12,119);plane.material=mat('ffffff',true,'transit.jpg');plane.isPickable=false
 const floor=M.CreateGround('deck',{width:28,height:28},scene)
 floor.material=mat('ffffff',false,'deck.jpg');floor.material.specularColor=color('24282b')
 box(coal,0,9.25,0,29,.5,29)
 box(coal,0,6.5,-14.25,29,5,.5)
 for(const s of [-1,1])box(coal,8.5*s,2,-14.25,11.8,4,.5)
 for(let s of [-1,1]){
  box(coal,s*14.25,4.5,0,.5,9,29)
  for(let j=-3;j<=3;j++){
   let z=j*4
   box(grey,s*13.98,4.4,z,.05,7.8,3.94)
   box(metal,s*13.84,8.23,z-1.9,.32,1.34,.24)
   for(let y of [.26,8.7])box(ice,s*13.7,y,z,.09,.065,3.4)
   if(Math.abs(z)>4)box(grey,z,4.3,-13.97,3.92,8.4,.08)
   box(ink,z,8.94,0,.13,.18,28)
  }
  box(coal,s*13,4.5,14,2,9,.6)
  for(let x of [6.8,11.65]){
   box(ink,s*x,4.5,13.72,.46,8.9,.9)
   box(metal,s*x,4.5,13.24,.24,8.9,.1)
   for(let y of [1.25,7.76])box(orange,s*x,y,13.16,.34,.75,.14)
  }
  for(let j=0;j<7;j++){
   let x=s*(1+j*2)
   box(white,x,7.87,13.35,1.84,.065,.18)
   box(amber,x,.94,13.37,1.94,.05,.1)
   if(Math.abs(x)>3)box(ice,x,.21,-13.75,1.75,.05,.12)
  }
  // exterior radiator fins against the corona
  for(let i=0;i<19;i++){
   box(ink,s*(20+i*1.43),1-i*.34,34,1.05,12,.8,-s*.32)
  }
  box(ink,s*29,3,33,24,.45,1,-s*.23)
 }
 for(let y of [.45,8.55])box(coal,0,y,14,28,1.1,1.15)
 batch()
 const glass=scene.meshes.slice()
 const {gun,select,cycle}=armory(scene,camera)
 const screen=new BABYLON.DynamicTexture('counter',{width:256,height:96},scene,false)
 const display=M.CreatePlane('digit',{width:.094,height:.035},scene)
 display.position.set(0,.106,.245);display.parent=gun
 display.material=mat('ffffff',true);display.material.diffuseTexture=screen
 let shown=-1,model="KR-09",accent="#9cfbff",capacity=30
 function count(n){
  if(n===shown)return
  shown=n
  const ctx=screen.getContext()
  ctx.fillStyle='#0c1723';ctx.fillRect(0,0,256,96)
  ctx.fillStyle=tier&&n<=capacity*.2?'#ff5a20':accent
  ctx.font='bold 29px monospace';ctx.fillText(model,12,44)
  ctx.fillRect(12,60,90*n/capacity,9)
  ctx.font='bold 84px monospace';ctx.fillText(tier?String(n).padStart(2,'0'):'∞',132,77)
  screen.update()
 }
 // Warm glints along the forward glass
 const glow=new BABYLON.DynamicTexture('glow',128,scene,false)
 const ctx=glow.getContext(),grad=ctx.createRadialGradient(64,64,0,64,64,64)
 grad.addColorStop(0,'#ffb450');grad.addColorStop(.13,'#b24a12');grad.addColorStop(.55,'#4c1003');grad.addColorStop(1,'#000')
 ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);glow.update()
 const glint=mat('ffffff',true);glint.diffuseTexture=glow;glint.alpha=.46;glint.alphaMode=BABYLON.Engine.ALPHA_ADD
 for(const [x,y,w,h] of [[5.9,4,12,10],[5.9,4,22,.29],[-2,7.8,9,3],[0,1,19,1.7]]){
  const b=M.CreatePlane('light',{width:w,height:h},scene);glass.push(b);b.material=glint;b.position.set(x,y,12.9);b.isPickable=false
 }
 const eject=[]
 for(let i=0;i<8;i++){
  const b=M.CreateCylinder('case',{height:.074,diameter:.025,tessellation:7},scene)
  b.material=orange;b.isPickable=false;b.setEnabled(false)
  eject.push({b,v:new V(),t:0})
 }
 let shell=0
 function cases(dt,fire){
  if(fire){
   const s=eject[shell++%8]
   gun.computeWorldMatrix(true)
   s.b.position.copyFrom(V.TransformCoordinates(new V(.05,.042,.4),gun.getWorldMatrix()))
   s.v.copyFrom(camera.getDirection(new V(1.72,1.8+Math.random(),.35)))
   s.t=.78;s.b.setEnabled(true)
  }
  for(const s of eject)if(s.t>0){
   s.t-=dt;s.b.position.addInPlace(s.v.scale(dt));s.v.y-=dt*10;s.b.rotation.z+=dt*15
   if(s.t<=0||s.b.position.y<0)s.b.setEnabled(false)
  }
 }
 const flash=new TransformNode('flash',scene);flash.parent=gun
 // Thin, additive discharge and a hot centre. Keep the crosshair clear.
 const flare=mat('d6ffff',true)
 const star=new BABYLON.DynamicTexture('plasma',128,scene,false)
 const brush=star.getContext()
 brush.fillStyle='black';brush.fillRect(0,0,128,128);brush.translate(64,64)
 brush.globalCompositeOperation='lighter'
 for(const [width,height,angle] of [[60,5,0],[42,4,1.06],[44,5,-1.06],[41,41,0],[21,21,0]]){
  brush.save();brush.rotate(angle);brush.scale(width,height)
  const g=brush.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,'#fff');g.addColorStop(.25,'#898989');g.addColorStop(1,'black')
  brush.fillStyle=g;brush.fillRect(-1,-1,2,2);brush.restore()
 }
 star.update();flare.diffuseTexture=star
 flare.alpha=.92;flare.alphaMode=BABYLON.Engine.ALPHA_ADD
 const jet=M.CreatePlane('discharge',{size:.48},scene)
 jet.parent=flash;jet.material=flare;jet.position.z=1.018
 const centre=M.CreateSphere('plume',{diameter:.045,segments:4},scene)
 centre.position.z=.998;centre.parent=flash;centre.material=white
 flash.setEnabled(false)
 for(const b of gun.getChildMeshes())b.renderingGroupId=1
 let tier=0
 const line=M.CreateBox('tracer',{width:.012,height:.012,depth:1},scene)
 const beam=mat('c3f7ff',true)
 beam.alphaMode=BABYLON.Engine.ALPHA_ADD
 line.material=beam;line.isPickable=false;line.setEnabled(false)
 const lines=[line,...Array.from({length:4},()=>line.clone('ray'))]
 function tune(level,w){
  model=w.tag;accent=w.color;capacity=w.capacity;shown=-1
  select(level,w.color);tier=level
  for(const ray of lines)ray.setEnabled(false)
  flare.emissiveColor=beam.emissiveColor=C.FromHexString(w.color)
 }
 function trace(end,slot=0){
  const line=lines[slot]
  gun.computeWorldMatrix(true)
  const muzzle=V.TransformCoordinates(new V(tier>1&&slot?(slot%2?-1:1)*.112:0,0,.97),gun.getWorldMatrix())
  const d=end.subtract(muzzle)
  if(d.length()<.4){line.setEnabled(false);return}
  line.position.copyFrom(muzzle.add(d.scale(.47)))
  line.scaling.z=d.length()*.97
  line.scaling.x=line.scaling.y=[1,1.3,1.7,5,7][tier]
  line.lookAt(end);line.setEnabled(true)
 }
 function light(t,w,kick,music,burst=0,zone=0){
  // Dark adaptation between hits. Keep silhouettes readable without audio.
  const pulse=music?.pulse??0,level=music?.level??0,air=music?.air??0
  const violet=music?.tint??.48
  const wash=Math.min(1,.65*pulse+.13*level+burst+(music&&!music.gain?.17:0))
  plane.position.x=2.1*Math.sin(t*.056)
  plane.material.emissiveColor.set(.42+.46*wash,.19+.43*wash,.67+.33*wash)
  hemi.diffuse.set(.32+.48*violet,.25+.45*(1-violet),1)
  hemi.groundColor.set(.16,.08,.41)
  hemi.intensity=.23+.96*wash
  bounce.diffuse.set(.85-.71*violet,.1+.58*violet,1)
  bounce.range=29
  bounce.intensity=.14+1.95*wash+.2*air
  sun.diffuse.set(.72,.24+.38*air,.92)
  sun.intensity=.21+1.07*wash
  glint.alpha=.11+.32*pulse+.15*level
  ice.emissiveColor.set(.03+.14*air,.37+.56*wash,.74+.26*wash)
  white.emissiveColor.set(.31+.56*wash,.12+.48*wash,.7+.3*wash)
  if(zone===1){
   hemi.diffuse.set(.21,.92,1);bounce.diffuse.set(.08,.85,.72);sun.diffuse.set(.22,.63,.9)
  }else if(zone===2){
   hemi.diffuse.set(1,.53,.23);bounce.diffuse.set(1,.27,.04);sun.diffuse.set(1,.37,.16)
  }
  if(zone===3){
   hemi.diffuse.set(.57,1,.75);bounce.diffuse.set(.19,.93,.46);sun.diffuse.set(1,.81,.39)
  }else if(zone===4){
   hemi.diffuse.set(.5,.77,1);bounce.diffuse.set(.28,.57,1);sun.diffuse.set(.8,.89,1)
  }else if(zone===5){
   hemi.diffuse.set(.73,.67,1);bounce.diffuse.set(.52,.25,1);sun.diffuse.set(1,.78,.5)
  }
  if(kick===1)jet.rotation.z=Math.random()*Math.PI
  jet.scaling.setAll(kick*(tier===1?.84:1))
  beam.alpha=Math.min(.96,Math.max(0,kick-(tier>=3?.04:.48))*(tier>=3?2.2:1.35))
  if(kick<=(tier>=3?.04:.48))for(const ray of lines)ray.setEnabled(false)
 }
 function resetFX(){
  for(const s of eject){s.b.setEnabled(false);s.t=0}
  for(const ray of lines)ray.setEnabled(false)
 }
 return {sparkMaterials:[white,amber],glass,cycle,tune,gun,flash,count,cases,trace,light,resetFX}
}
