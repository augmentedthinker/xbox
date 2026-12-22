import {kit,names,colors,buildRoom,obstacles} from './rooms.js?v=10'
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
function buildGate(scene,side){
 const {node,mat,box,merge,sign}=kit(scene)
 const root=node('gate'),dark=mat('#0c1726'),iron=mat('#63748b'),shell=mat('#b7c5c9')
 const strip=mat('#a9e9ff',true),status=mat('#ff652e',true)
 root.rotation.y=side>0?0:Math.PI
 const leaves=[]
 // 12-metre transfer lock. A matching pair of doors hides the room swap.
 for(const s of [-1,1]){
  const leaf=node('shutter');leaf.parent=root;leaves.push(leaf)
  box(iron,0,2,13.94,2.61,4,.33)
  for(let y of [.86,3.14])box(shell,0,y,13.94,2.53,1.54,.43)
  box(dark,0,2,13.94,2.57,.6,.51)
  box(status,0,2,13.94,1.64,.08,.54)
  box(dark,-s*1.15,2,13.94,.26,4,.55)
  box(strip,-s*1.15,2,13.94,.04,3.8,.56)
  merge(leaf)
 }
 for(const s of [-1,1]){
  box(dark,s*2.84,2.12,13.48,.67,4.24,.73)
  box(status,s*2.67,2,13.09,.14,3.86,.08)
  box(iron,s*2.76,2,20,.32,4,12)
  box(strip,s*1.84,.014,20,.09,.02,11.8)
  for(let j=1;j<=5;j++){
   box(dark,s*2.53,2,14+j*2,.22,4,.38)
   box(strip,s*2.4,2,14+j*2,.06,2.65,.11)
   box(dark,s*1.27,3.86,14+j*2,2.54,.23,.39)
  }
  box(status,s*1.3,2,25.77,1.85,.08,.06)
 }
 box(dark,0,4.46,13.45,6.36,.96,.92)
 box(iron,0,2,26,5.3,4,.4)
 box(iron,0,-.14,20,5.4,.28,12)
 box(dark,0,4.1,20,5.4,.2,12)
 box(strip,0,3.76,20,.33,.06,11.9)
 merge(root)
 const labels=names.map((n,i)=>sign(root,'0'+(i+1)+' / '+n,0,4.46,12.96,5.94,.73,0,colors[i]))
 let amount=0
 function set(open,lit,index){
  amount=open
  leaves.forEach((leaf,i)=>leaf.position.x=(i?1:-1)*(1.3+open*2.66))
  labels.forEach((l,i)=>l.setEnabled(i===index))
  status.emissiveColor.set(...(lit?[.21,1,.65]:[1,.22,.05]))
 }
 set(0,false,0)
 return {root,set,get amount(){return amount}}
}
export function route(scene,glass,details){
 const rear=buildGate(scene,-1),front=buildGate(scene,1)
 const rooms=[null,...names.slice(1).map((_,i)=>buildRoom(scene,i+1))]
 let level=0,phase='fight',time=0
 const exit=()=>level===0?rear:front
 function select(i){
  level=i
  glass.forEach(m=>m.setEnabled(i===0))
  details.setEnabled(i===0)
  rooms.slice(1).forEach((r,k)=>r.root.setEnabled(k+1===i))
  rear.set(0,false,i||1)
  front.root.setEnabled(i>0&&i<names.length-1)
  front.set(0,false,Math.min(names.length-1,i+1))
 }
 function reset(i){select(i);phase='fight';time=0}
 reset(0)
 function unlock(){phase='open';time=0}
 function advance(dt,p,r,velocity){
  time+=dt
  const dir=level===0?-1:1
  if(phase==='open'){
   exit().set(Math.min(1,time*1.3),true,level+1)
   if(p.z*dir>=19){phase='seal';time=0}
  }else if(phase==='seal'){
   exit().set(Math.max(0,1-time*1.8),true,level+1)
   if(time>.68){
    if(level===0){p.x*=-1;r.y+=Math.PI;velocity.x*=-1;velocity.z*=-1}
    p.z=p.z*dir-40
    select(level+1);phase='arrival';time=0
    return 'swap'
   }
  }else if(phase==='arrival'){
   rear.set(Math.min(1,time*1.32),true,level)
   if(p.z>=-11.8){phase='fight';time=0;return 'engage'}
  }else if(phase==='fight'&&rear.amount>0)rear.set(Math.max(0,1-time*1.65),false,level)
 }
 function move(p,dx,dz){
  const dir=phase==='arrival'||!level?-1:1
  const passage=phase!=='fight'
  const z=dir*p.z
  const enter=phase==='arrival',sealed=phase==='seal'
  const threshold=enter||sealed||phase==='open'&&exit().amount>=.98
  const width=passage&&z>12.65?1.97:12.65
  const blocks=obstacles[level]
  const collides=(x,z)=>blocks.some(([cx,cz,w,d])=>Math.abs(x-cx)<w*.5+.39&&Math.abs(z-cz)<d*.5+.39)
  const x=clamp(p.x+dx,-width,width)
  if(!collides(x,p.z))p.x=x
  let dest=clamp(z+dir*dz,-12.65,threshold&&Math.abs(p.x)<=1.97?24.9:12.65)
  if(sealed)dest=Math.max(16,dest)
  if(enter&&rear.amount<.98)dest=Math.max(15,dest)
  if(!collides(p.x,dir*dest))p.z=dir*dest
 }
 function guidance(p,yaw){
  if(phase==='fight')return ''
  if(phase==='seal')return 'TRANSFER　 /　 '+names[level+1].toUpperCase()
  const targetZ=Math.abs(p.x)>1.9?11:19
  const dest=phase==='arrival'?-11.8:level?targetZ:-targetZ
  const angle=Math.atan2(-p.x,dest-p.z)-yaw
  const arrow=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(angle*4/Math.PI)%8+8)%8]
  const target=phase==='arrival'?level:level+1
  return arrow+'　 0'+(target+1)+'　 '+names[target].toUpperCase()+'　 '+Math.ceil(Math.hypot(p.x,dest-p.z)+(targetZ===11?8:0))+' M'
 }
 return {reset,unlock,move,advance,guidance,get phase(){return phase},get level(){return level},
  update(t,music){rooms[level]?.update(t,music)}}
}
