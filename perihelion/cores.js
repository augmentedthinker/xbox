// Weapon capacities share a single finite supply of rounds.
export const weapons=[
 {name:'KESTREL',color:'#c3f7ff',tag:'KR-09',capacity:30,rate:9,rays:[0]},
 {name:'RAPID',color:'#53ffbf',tag:'RAPID',capacity:42,rate:14,rays:[0]},
 {name:'TRIDENT',color:'#45dbff',tag:'TRI-3',capacity:48,rate:14,rays:[0,-1,1]},
 {name:'NOVA',color:'#ed9aff',tag:'NOVA',capacity:60,rate:15,rays:[0,-1,1,-2,2]}
]
export const drops={
 core:{color:'#49ffc5',icon:'◆',name:'WEAPON'},
 med:{color:'#ff637f',icon:'✚',name:'HULL'},
 ammo:{color:'#ffca54',icon:'▮▮▮',name:'AMMO'}
}
// Each hologram faces the player. Bake the emblems into vertex colours so
// the battery, first aid case and crystal still read with colour turned down.
export function createCores(scene){
 const B=BABYLON,M=B.MeshBuilder
 const mat=new B.StandardMaterial('supplies',scene)
 mat.disableLighting=true;mat.emissiveColor=B.Color3.White()

 function template(kind){
  const parts=[],accent=drops[kind].color,coal='#102235',white='#f1ffff'
  function paint(m,color,x,y,z){
   const c=B.Color3.FromHexString(color)
   const data=new Float32Array(4*m.getTotalVertices())
   for(let j=0;j<data.length;j+=4)data.set([c.r,c.g,c.b,1],j)
   m.setVerticesData('color',data);m.position.set(x,y,z)
   parts.push(m);return m
  }
  const plate=(color,x,y,z,width,height,depth)=>paint(M.CreateBox('cell',{width,height,depth},scene),color,x,y,z)
  if(kind==='core'){
   for(const side of [-1,1])for(const edge of [-1,1]){
    plate(accent,side*.207,edge*.245,0,.064,.68,.07).rotation.z=side*edge*.70
   }
   const gem=paint(M.CreatePolyhedron('crystal',{type:1,size:.18},scene),accent,0,0,0)
   gem.scaling.y=1.48
   plate(white,0,0,-.213,.15,.15,.105).rotation.z=.785
  }else if(kind==='med'){
   plate(coal,0,0,0,.94,.69,.29)
   plate(accent,0,0,-.146,.89,.64,.03)
   plate(white,0,0,-.17,.50,.15,.04);plate(white,0,0,-.17,.15,.5,.04)
   for(const s of [-1,1]){
    plate(coal,s*.15,.37,0,.055,.13,.14)
    plate(white,s*.38,0,-.17,.026,.31,.035)
   }
   plate(white,0,.439,0,.36,.044,.13)
  }else{
   plate(coal,0,-.10,0,.87,.57,.34)
   for(const x of [-.26,0,.26]){
    plate(accent,x,.087,0,.16,.59,.23)
    plate(coal,x,.22,-.12,.164,.033,.038)
    plate(white,x,.402,0,.095,.07,.115)
    plate(accent,x,0,-.18,.14,.39,.04)
    plate(white,x,-.269,-.18,.14,.045,.04)
   }
   plate(accent,0,-.383,0,.92,.061,.38)
  }
  const mesh=B.Mesh.MergeMeshes(parts,true,true)
  mesh.material=mat;mesh.isPickable=false;mesh.name=kind+' emblem';mesh.setEnabled(false)
  const ring=paint(M.CreateTorus('landing',{diameter:1.47,thickness:.034,tessellation:32},scene),accent,0,.055,0)
  ring.material=mat;ring.isPickable=false;ring.setEnabled(false)
  return {mesh,ring}
 }
 const pool=[]
 for(const kind in drops){
  const {mesh,ring}=template(kind)
  for(let i=0;i<4;i++){
   const root=new B.TransformNode('pickup-'+kind,scene)
   const icon=mesh.createInstance(kind),base=ring.createInstance('landing')
   icon.parent=base.parent=root
   icon.setEnabled(true);base.setEnabled(true);root.setEnabled(false)
   pool.push({root,kind,pos:root.position,...drops[kind],model:icon})
  }
 }
 function drop(pos,kind='core'){
  const group=pool.filter(s=>s.kind===kind)
  const s=group.find(s=>!s.root.isEnabled())||group.reduce((a,b)=>a.age>b.age?a:b)
  s.pos.set(pos.x,0,pos.z);s.age=0;s.height=Math.min(4,pos.y)
  s.model.position.y=s.height;s.root.setEnabled(true)
 }
 function clear(){for(const s of pool)s.root.setEnabled(false)}
 function update(p,yaw,dt,collect,needed){
  const active=[]
  let best,score=Infinity
  for(const s of pool){
   if(!s.root.isEnabled())continue
   s.age+=dt
   const dx=s.pos.x-p.x,dz=s.pos.z-p.z,d=Math.hypot(dx,dz)
   s.model.position.y=Math.max(.91+.085*Math.sin(3.7*s.age),s.height-10*s.age*s.age)
   s.model.rotation.y=Math.atan2(dx,dz)
   s.model.rotation.z=.055*Math.sin(2.5*s.age)
   const priority=needed(s.kind)
   s.priority=priority
   if(!priority){active.push(s);continue}
   if(d<1.83&&s.model.position.y<2.2&&collect(s.kind,s.pos)){
    s.root.setEnabled(false);continue
   }
   active.push(s)
   if(d/priority<score){
    score=d/priority
    const turn=Math.atan2(dx,dz)-yaw
    const arrow=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(turn*4/Math.PI)%8+8)%8]
    best={kind:s.kind,color:s.color,label:arrow+'　'+s.icon+' '+s.name+'　'+Math.ceil(d)+' M'}
   }
  }
  return {active,best}
 }
 function crowded(x,z){return pool.some(s=>s.root.isEnabled()&&Math.hypot(s.pos.x-x,s.pos.z-z)<1.34)}
 return {drop,update,clear,crowded}
}
