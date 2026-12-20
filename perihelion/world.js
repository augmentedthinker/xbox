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
   box(metal,s*13.84,4.6,z-1.9,.32,8.8,.24)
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
 // Compact induction rifle. Local +z is down the barrel.
 const gun=new TransformNode('Kestrel',scene);gun.parent=camera
 function tube(m,z,r,l,y=0,x=0,n=10){
  const t=put(M.CreateCylinder('lathe',{height:l,diameter:r*2,tessellation:n},scene),m,x,y,z)
  t.rotation.x=Math.PI/2
 }
 tube(ink,.66,.041,.35)
 tube(grey,.843,.048,.11)
 for(let i=0;i<5;i++)tube(ink,.81+i*.018,.05,.009)
 tube(amber,.795,.044,.012)
 box(ink,0,-.045,.405,.144,.178,.59)
 box(grey,0,.02,.394,.151,.081,.52)
 box(orange,0,.035,.553,.16,.074,.17)
 box(ink,0,.075,.42,.074,.012,.39)
 for(let i=0;i<18;i++)box(metal,0,.082,.24+i*.02,.075,.007,.011)
 for(let s of [-1,1]){
  box(ivory,s*.073,.006,.299,.027,.107,.284)
  box(ivory,s*.066,.057,.299,.032,.032,.284,s*.77)
  box(coal,s*.073,-.06,.312,.032,.038,.31)
  box(orange,s*.088,.006,.386,.005,.106,.038)
  for(let i=0;i<6;i++)box(ink,s*.082,.033,.493+i*.022,.01,.032,.012)
  for(let i=0;i<3;i++)box(ice,s*.088,.026,.26+i*.018,.005,.014,.012)
  for(let z of [.187,.335])box(grey,s*.089,-.024,z,.004,.017,.017)
  box(coal,s*.052,.139,.32,.014,.088,.055)
  box(metal,s*.044,.186,.32,.016,.034,.055,s*.62)
  box(ice,s*.052,.14,.291,.006,.03,.003)
 }
 box(ink,0,.095,.32,.119,.034,.118)
 box(coal,0,.2,.32,.078,.012,.055)
 box(ink,0,.01,.149,.149,.09,.032)
 box(grey,0,.03,.131,.113,.036,.005)
 box(ice,0,.03,.127,.085,.009,.004)
 // off hand and arm
 tube(coal,.34,.069,.32,-.151,-.112)
 tube(orange,.448,.072,.024,-.151,-.112)
 for(let j=0;j<4;j++)box(ink,-.087,-.079,.488+j*.035,.058,.102,.032,-.36)
 // Separate chamfered sight cap and illuminated serial plate
 for(let s of [-1,1]){
  box(metal,s*.054,.114,.289,.012,.015,.006)
  box(orange,s*.054,.166,.289,.008,.011,.005)
  for(let i=0;i<4;i++)box(ink,s*.089,.002,.20+i*.014,.005,.045,.007)
 }
 box(ink,0,.105,.261,.108,.052,.024)
 batch(gun)
 const screen=new BABYLON.DynamicTexture('counter',{width:256,height:96},scene,false)
 const display=M.CreatePlane('digit',{width:.094,height:.035},scene)
 display.position.set(0,.106,.248);display.parent=gun
 display.material=mat('ffffff',true);display.material.diffuseTexture=screen
 let shown=-1,model="KR-09",accent="#9cfbff",capacity=30
 function count(n){
  if(n===shown)return
  shown=n
  const ctx=screen.getContext()
  ctx.fillStyle='#0c1723';ctx.fillRect(0,0,256,96)
  ctx.fillStyle=n<7?'#ff5a20':accent
  ctx.font='bold 30px monospace';ctx.fillText(model,12,44)
  ctx.fillRect(12,60,90*n/capacity,9)
  ctx.font='bold 84px monospace';ctx.fillText(String(n).padStart(2,'0'),132,77)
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
 for(let i=0;i<5;i++){
  const f=box(i?amber:white,0,0,.978,i?.018:.065,i?.187:.067,.16)
  f.rotation.z=i*1.257
 }
 batch(flash);flash.setEnabled(false)
 for(const b of gun.getChildMeshes())b.renderingGroupId=1
 // Expand the receiver with energized side rails as cores are collected.
 const stripe=mat('52ffbf',true)
 const rails=[]
 for(let i=0;i<3;i++){
  const part=new TransformNode('upgrade',scene);part.parent=gun
  for(let side of [-1,1]){
   const x=side*(.093+i*.017),y=.012-i*.032
   box(grey,x,y,.47,.031,.032,.55+i*.045)
   box(stripe,x,y+.015,.47,.019,.007,.51+i*.045)
   box(stripe,x,y,.19-i*.02,.022,.022,.012)
  }
  batch(part)
  for(const b of part.getChildMeshes())b.renderingGroupId=1
  part.setEnabled(false);rails.push(part)
 }
 const line=M.CreateBox('tracer',{width:.012,height:.012,depth:1},scene)
 const beam=mat('c3f7ff',true)
 line.material=beam;line.isPickable=false;line.setEnabled(false)
 const lines=[line,...Array.from({length:4},()=>line.clone('ray'))]
 function tune(level,w){
  model=w.tag;accent=w.color;capacity=w.capacity;shown=-1
  rails.forEach((part,i)=>part.setEnabled(i<level))
  stripe.emissiveColor=beam.emissiveColor=C.FromHexString(w.color)
 }
 function trace(end,slot=0){
  const line=lines[slot]
  gun.computeWorldMatrix(true)
  const muzzle=V.TransformCoordinates(new V(0,0,.97),gun.getWorldMatrix())
  const d=end.subtract(muzzle)
  if(d.length()<.4){line.setEnabled(false);return}
  line.position.copyFrom(muzzle.add(d.scale(.47)))
  line.scaling.z=d.length()*.92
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
  beam.alpha=Math.min(.84,Math.max(0,kick-.48)*1.5)
  if(kick<=.48)for(const ray of lines)ray.setEnabled(false)
 }
 function resetFX(){
  for(const s of eject){s.b.setEnabled(false);s.t=0}
  for(const ray of lines)ray.setEnabled(false)
 }
 return {glass,tune,gun,flash,count,cases,trace,light,resetFX}
}
