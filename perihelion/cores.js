// Every core advances the rifle one tier for this run. Drops stay until collected.
export const weapons=[
 {name:'KESTREL',color:'#c3f7ff',tag:'KR-09',capacity:30,rate:9,rays:[0]},
 {name:'RAPID',color:'#53ffbf',tag:'RAPID',capacity:42,rate:14,rays:[0]},
 {name:'TRIDENT',color:'#45dbff',tag:'TRI-3',capacity:48,rate:14,rays:[0,-1,1]},
 {name:'NOVA',color:'#ed9aff',tag:'NOVA',capacity:60,rate:15,rays:[0,-1,1,-2,2]}
]
export function createCores(scene){
 const B=BABYLON,M=B.MeshBuilder,C=B.Color3
 function glowing(hex,alpha=1){
  const m=new B.StandardMaterial('core',scene)
  m.disableLighting=true;m.emissiveColor=C.FromHexString(hex);m.alpha=alpha
  return m
 }
 const mint=glowing('#41ffb8'),shine=glowing('#dcfff8'),glass=glowing('#29ffc1',.17)
 const pool=Array.from({length:3},()=>{
  const root=new B.TransformNode('pickup',scene),spin=new B.TransformNode('crystal',scene)
  spin.parent=root
  function part(m,material,parent){
   m.material=material;m.isPickable=false;m.parent=parent;return m
  }
  const gem=part(M.CreatePolyhedron('gem',{type:1,size:.35},scene),shine,spin)
  gem.scaling.y=1.4
  for(const [diameter,body] of [[.92,mint],[1.28,glass]]){
   const ring=part(M.CreateTorus('orbit',{diameter,thickness:.055,tessellation:32},scene),body,spin)
   ring.rotation.z=diameter;ring.rotation.x=1.2
  }
  part(M.CreateTorus('base',{diameter:1.55,thickness:.055,tessellation:36},scene),mint,root).position.y=.06
  part(M.CreateCylinder('pillar',{height:2,diameterTop:.15,diameterBottom:1.3,tessellation:20},scene),glass,root).position.y=1
  root.setEnabled(false)
  return {root,spin,age:0}
 })
 function drop(pos){
  const s=pool.find(x=>!x.root.isEnabled())
  if(!s)return
  s.root.position.set(pos.x,0,pos.z);s.root.setEnabled(true)
  s.height=pos.y;s.age=0;s.spin.position.y=pos.y
 }
 function clear(){for(const s of pool)s.root.setEnabled(false)}
 function update(p,yaw,dt,collect){
  let nearest=Infinity,turn=0
  const active=[]
  for(const s of pool){
   if(!s.root.isEnabled())continue
   s.age+=dt;s.spin.rotation.y+=dt*2.9
   s.spin.position.y=Math.max(1+.13*Math.sin(s.age*4),s.height-7*s.age*s.age)
   const v=s.root.position,dx=v.x-p.x,dz=v.z-p.z,d=Math.hypot(dx,dz)
   if(d<1.65&&s.spin.position.y<2.3){
    s.root.setEnabled(false);collect(v);continue
   }
   if(d<nearest){nearest=d;turn=Math.atan2(dx,dz)-yaw}
   active.push(v)
  }
  const arrow=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(turn*4/Math.PI)%8+8)%8]
  return {active,label:active.length?arrow+'　 WEAPON CORE　 '+Math.ceil(nearest)+' M':''}
 }
 return {drop,clear,update}
}
