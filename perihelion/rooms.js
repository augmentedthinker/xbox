// All levels share the same local combat origin. Only the active bay renders.
const B=BABYLON,M=B.MeshBuilder,V=B.Vector3,C=B.Color3
export const names=['Glasshouse','Undertow','The Foundry','Zenith']
export const colors=['#95e6ff','#55ffdf','#ff9141','#dd9aff']
export const obstacles=[
 [],
 [[-5,-3,4,1.65,2.05],[5,-3,4,1.65,2.05],[-8,5,2.5,2,2.1],[8,5,2.5,2,2.1]],
 [[-7,-5,2.4,3,2.15],[5,-4,3,2,2.15],[-3,3,4,2,2.3],[8,6,2.4,3,2.3]],
 [[-6,0,2,4,2.1],[6,0,2,4,2.1],[2.7,6,4,1.7,1.9],[-2.7,-6,4,1.7,1.9]]
]
// Ray vs a crate, in metres along the supplied direction. Shared by hitscan and bolts.
export function wallDistance(level,p,d,limit=Infinity){
 for(const [x,z,w,l,h] of obstacles[level]){
  let near=0,far=limit
  for(const [k,min,max] of [['x',x-w/2,x+w/2],['z',z-l/2,z+l/2],['y',0,h]]){
   if(Math.abs(d[k])<1e-7){if(p[k]<min||p[k]>max){far=-1;break}continue}
   const a=(min-p[k])/d[k],b=(max-p[k])/d[k]
   near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))
  }
  if(near<=far)limit=near
 }
 return limit
}
export function kit(scene){
 const groups=new Map()
 const node=name=>new B.TransformNode(name,scene)
 function mat(hex,lit=false,img=''){
  const m=new B.StandardMaterial(hex,scene)
  m.diffuseColor=C.FromHexString(hex);m.specularColor=new C(.18,.2,.25)
  if(lit){m.disableLighting=true;m.emissiveColor=m.diffuseColor.clone()}
  if(img)m.diffuseTexture=new B.Texture(img,scene)
  return m
 }
 function put(m,b,x,y,z){
  b.material=m;b.position.set(x,y,z);b.isPickable=false
  if(!groups.has(m))groups.set(m,[])
  groups.get(m).push(b);return b
 }
 const box=(m,x,y,z,width,height,depth)=>put(m,M.CreateBox('panel',{width,height,depth},scene),x,y,z)
 const ring=(m,x,y,z,diameter,thickness,tessellation=48)=>put(m,M.CreateTorus('rim',{diameter,thickness,tessellation},scene),x,y,z)
 const cyl=(m,x,y,z,diameter,height,diameterTop=diameter)=>put(m,M.CreateCylinder('drum',{diameterBottom:diameter,diameterTop,height,tessellation:24},scene),x,y,z)
 const orb=(m,x,y,z,diameter)=>put(m,M.CreateSphere('lens',{diameter,segments:9},scene),x,y,z)
 function merge(parent){
  for(const [m,items] of groups){
   const b=items.length===1?items[0]:B.Mesh.MergeMeshes(items,true,true)
   b.parent=parent;b.isPickable=false
  }
  groups.clear()
 }
 function sign(parent,text,x,y,z,width,height,face,color){
  const tex=new B.DynamicTexture('nameplate',{width:1024,height:128},scene,false)
  const ctx=tex.getContext()
  ctx.fillStyle='#07111e';ctx.fillRect(0,0,1024,128)
  ctx.fillStyle=color;ctx.fillRect(0,0,14,128);ctx.fillRect(1010,0,14,128)
  ctx.font='900 76px monospace';ctx.textAlign='center';ctx.fillText(text.toUpperCase(),512,91,930)
  tex.update()
  const b=M.CreatePlane('plate',{width,height},scene)
  b.material=mat('#ffffff',true);b.material.diffuseTexture=tex
  b.position.set(x,y,z);b.rotation.y=face;b.parent=parent;b.isPickable=false
  return b
 }
 return {node,mat,box,ring,cyl,orb,merge,sign}
}
export function buildRoom(scene,level){
 const {node,mat,box,ring,cyl,orb,merge,sign}=kit(scene)
 const root=node(names[level]),motion=[]
 const night=mat('#101828'),steel=mat('#475875'),bone=mat('#cad8df'),black=mat('#060a13')
 const primary=mat(colors[level],true),secondary=mat(['','#408cff','#ff3533','#67dfff'][level],true)
 const gold=mat('#ffe2a4',true)
 const floor=M.CreateGround('arena',{width:28,height:28},scene)
 floor.material=mat('#ffffff',false,'deck.jpg');floor.parent=root
 // Exit and entrance bulkheads. The low sill leaves a real opening.
 for(const side of [-1,1]){
  const observation=level!==2
  const crown=level===3&&side===1
  if(crown){
   box(night,0,.5,14,28,1,.5)
   box(gold,0,1.02,13.7,28,.06,.14)
  }else if(observation){
   for(const edge of [-1,1]){
    box(night,edge*8.3,.5,side*14,11.4,1.04,.5)
    box(secondary,edge*8.3,1.04,side*13.69,11.4,.07,.15)
    box(steel,edge*3.18,2.4,side*14,1,4.8,.72)
    box(primary,edge*3.64,2.49,side*13.56,.07,4.8,.13)
    for(const dx of [7,11,13.65])box(steel,edge*dx,5.6,side*14,.23,11.3,.42)
   }
   box(night,0,4.45,side*14,7.44,1.12,.6)
   box(primary,0,5,side*13.6,7.44,.08,.12)
  }else{
   for(const edge of [-1,1]){
    box(night,edge*8.3,2.35,side*14,11.4,4.8,.5)
    box(steel,edge*8.35,2.3,side*13.71,11.2,4.35,.08)
    for(let j=0;j<8;j++){
     const x=edge*(3.65+j*1.34)
     box(night,x,2.12,side*13.57,1.25,3.97,.17)
     box(primary,x,.38,side*13.45,1.12,.06,.08)
     box(steel,x,2.1,side*13.45,.15,2.6,.13)
    }
   }
   box(night,0,5.15,side*14,28,2.3,.5)
   box(primary,0,6.19,side*13.67,27,.085,.1)
  }
  box(night,side*14,.56,0,.5,1.15,28)
  box(secondary,side*13.65,1.09,0,.11,.06,28)
  for(let j=-3;j<=3;j++){
   box(steel,side*13.68,5.6,j*4,.53,11.3,.37)
   box(primary,side*13.36,2.3,j*4,.09,2.45,.13)
  }
  for(let j=-6;j<=6;j++){
   box(primary,side*2.7,.018,j*2,.05,.012,1.76)
   box(steel,side*11.5,.017,j*2,2.2,.02,.19)
  }
 }
 for(const [x,z,w,l,h] of obstacles[level]){
  box(black,x,h/2,z,w,h,l)
  box(steel,x,h*.49,z,w+.02,h*.72,l+.02)
  box(primary,x,h-.14,z,w+.04,.085,l+.04)
  for(const a of [-1,1])for(const b of [-1,1])
   box(bone,x+(w/2-.11)*a,h*.48,z+(l/2-.11)*b,.24,h*.95,.24)
  for(let j=-2;j<=2;j++)
   box(black,x+j*.24,h*.48,z,.15,.48,l+.05).rotation.z=-.35
 }
 merge(root)
 function backdrop(m){
  for(let i=0;i<4;i++){
   const a=i*Math.PI/2
   const b=M.CreatePlane('panorama',{width:104,height:52},scene)
   b.position.set(Math.sin(a)*51,5,Math.cos(a)*51);b.rotation.y=a
   b.material=m;b.parent=root;b.isPickable=false
  }
 }
 if(level===1){
  // Pressure gallery under a dark ocean, with translucent drifting medusae.
  backdrop(mat('#beffff',true,'undertow.jpg'))
  const membrane=mat('#5affc9',true);membrane.alpha=.35
  for(let j=0;j<8;j++){
   const bell=node('medusa');bell.parent=root
   const r=1+(j%3)*.32
   orb(membrane,0,0,0,r*2).scaling.y=.63
   ring(primary,0,-.25,0,r*1.87,.065)
   orb(primary,0,.02,0,.51)
   for(let k=-3;k<=3;k++){
    const len=1.4+r*(1.1+Math.cos(k*2.2))
    cyl(k%2?secondary:primary,k*r*.22,-len*.5,0,.028,len,.08).rotation.z=.09*k
   }
   merge(bell)
   motion.push((t,s)=>{
    const a=j*Math.PI/4+.28+.047*t
    bell.position.set(Math.sin(a)*24,4.8+Math.sin(t*.64+j)*1.35+1.25*(j%2),Math.cos(a)*24)
    bell.rotation.y=a
    bell.scaling.y=.92+.14*Math.sin(t*2+j)+.19*s.bass
   })
  }
  for(let j=-2;j<=2;j++){
   const z=j*5.6
   for(const side of [-1,1]){
    box(steel,side*12.3,8.9,z,1.1,7,.65).rotation.z=side*.82
    box(primary,side*12.1,8.7,z,.18,6.6,.72).rotation.z=side*.82
   }
   box(black,0,11.26,z,21,.85,.85)
   box(secondary,0,10.78,z,20,.12,.42)
  }
  box(night,0,12,0,29,.6,29)
  for(let j=-2;j<=2;j++){
   ring(primary,0,10.3,j*5,3.2,.12)
   cyl(steel,0,10.7,j*5,3.1,.6)
  }
  merge(root)
 }else if(level===2){
  // Twin furnace impellers with rotating vanes and molten feed channels.
  const fire=mat('#ff6418',true)
  for(const side of [-1,1]){
   box(black,side*14.5,6,0,.6,13,29)
   for(let i=-6;i<=6;i++){
    box(fire,side*13.91,5,i*2,.13,10,.36)
    box(steel,side*13.84,6,i*2+.31,.18,12,.16)
   }
   for(let j of [-1,1]){
    box(night,j*7,8.6,side*14,14,5,.5)
    for(let i=0;i<7;i++)box(fire,j*(1+i*2),8.45,side*13.52,1.45,3.7,.48)
    for(let k=0;k<6;k++)box(black,j*7,6.8+k*.62,side*13.19,14,.15,.18)
   }
   for(let j=-2;j<=2;j++){
    const x=side*(6+j*.23)
    cyl(steel,x,10,0,.31,27).rotation.x=Math.PI/2
   }
   for(const z of [-6,6]){
    for(const [diam,m] of [[8,steel],[7.6,fire],[7,black],[2.25,gold]])
     ring(m,side*13.13,5.5,z,diam,.24).rotation.z=Math.PI/2
   }
  }
  box(black,0,11.2,0,30,.55,30)
  for(let i=-3;i<=3;i++)box(steel,0,9.6,i*4,28,.58,.7)
  merge(root)
  for(const side of [-1,1])for(const z of [-6,6]){
   const rotor=node('impeller');rotor.parent=root;rotor.position.set(side*13,5.5,z)
   for(let j=0;j<12;j++){
    const a=j*Math.PI/6
    box(steel,0,2.28*Math.cos(a),2.28*Math.sin(a),.21,2.66,.46).rotation.x=a+.23
    box(fire,-side*.12,3.28*Math.cos(a),3.28*Math.sin(a),.06,.31,.32).rotation.x=a
   }
   cyl(black,0,0,0,1.94,.68).rotation.z=Math.PI/2
   cyl(fire,0,0,0,1.22,.72).rotation.z=Math.PI/2
   merge(rotor)
   motion.push((t,s)=>{rotor.rotation.x=side*t*.43+z*.5;fire.emissiveColor.set(1,.22+.42*s.pulse,.07)})
  }
 }else{
  // Open crown at the top of the station.
  backdrop(mat('#ffffff',true,'zenith.jpg'))
  const sky=M.CreatePlane('star roof',{width:110,height:110},scene)
  sky.rotation.x=-Math.PI/2;sky.position.y=32;sky.parent=root
  sky.material=mat('#aaaaff',true,'zenith.jpg');sky.material.backFaceCulling=false
  for(let j=0;j<4;j++){
   const gyre=node('armillary');gyre.parent=root;gyre.position.y=11.4+j*.4
   const size=19-j*3.3
   ring(gold,0,0,0,size,.12,72);ring(primary,0,.31,0,size,.046,72)
   for(let k=0;k<16;k++){
    const a=k*Math.PI/8
    box(k%4?bone:secondary,Math.sin(a)*size/2,0,Math.cos(a)*size/2,.23,k%4?.44:1.1,.29).rotation.y=a
   }
   merge(gyre)
   motion.push((t,s)=>{gyre.rotation.y=t*(j%2?-.24:.18);gyre.rotation.z=.19+j*.17+.07*s.bass})
  }
  for(let j=0;j<24;j++){
   const a=j*Math.PI/12
   const x=18*Math.sin(a),z=18*Math.cos(a)
   if(Math.abs(x)<3)continue
   const height=8+5*Math.abs(Math.cos(3*a))
   cyl(steel,x,height/2,z,1.18,height,.22)
   orb(gold,x,height,z,.38)
  }
  for(let i=0;i<3;i++)ring(i===1?secondary:gold,0,.012,0,8+i*.36,.055,72)
  merge(root)
 }
 root.setEnabled(false)
 return {root,update(t,s){
  const f=.56+.44*s.pulse
  primary.emissiveColor.copyFrom(primary.diffuseColor).scaleInPlace(f)
  for(const move of motion)move(t,s)
 }}
}
