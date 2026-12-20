import score from './iron-data.js?v=4'
const B=BABYLON
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const bank=decode(score.bands),power=decode(score.rms),attack=decode(score.flux)
const unit=x=>Math.min(1,Math.max(0,x))
const array=()=>new Float32Array(32)

// Derive broad pools of light from the recording's accents. Select local
// maxima and leave space between peaks, even during busy percussion.
const envelope=new Float32Array(power.length)
const drive=power.map((v,i)=>{
 let low=0,prior=0
 for(let k=0;k<6;k++){
  low+=bank[i*32+k];prior+=bank[Math.max(0,i-3)*32+k]
 }
 return Math.min(255,.62*attack[i]+.15*v+.11*Math.max(0,low-prior))
})
const accents=Array.from(drive.keys()).sort((i,j)=>drive[j]-drive[i])
const occupied=new Uint8Array(power.length)
for(const i of accents){
 if(occupied[i]||drive[i]<32)continue
 const size=.49+.51*unit((drive[i]-32)/132)
 for(let j=-10;j<=14;j++){
  const k=i+j
  if(k<0||k>=power.length)continue
  if(Math.abs(j)<=9)occupied[k]=1
  const u=j<0?j/3.6:j/10
  envelope[k]=Math.max(envelope[k],size*Math.exp(-u*u*2))
 }
}

// Smooth around the recording clock, never the simulation clock. The asymmetric
// filter keeps transients punchy but avoids flicker when adjacent bands alternate.
export function soundtrack(scene){
 const song=document.createElement('audio')
 song.loop=true;song.preload='auto';song.src='more-than-iron.m4a'
 const field=makeField(scene)
 const frame={bands:array(),bass:0,mid:0,air:0,hit:0,level:0,pulse:0,tint:0}
 let enabled=true,wants=false,blocked=false,failed=false,previous=-1
 song.addEventListener('error',()=>{failed=true})
 function play(){
  wants=true
  if(!enabled||!song.paused||failed)return
  blocked=false
  song.play().catch(e=>{if(e.name==='NotAllowedError')blocked=true})
 }
 function pause(){wants=false;song.pause()}
 function volume(value){
  enabled=value>0;song.volume=value
  if(!enabled)song.pause()
  else if(wants)play()
 }
 function update(dt,amount,zone=0){
  frame.zone=zone
  const t=song.currentTime
  const on=enabled&&!song.paused&&song.readyState>=2&&amount>0
  const n=Math.min(power.length-2,Math.floor(t*score.fps)),frac=unit(t*score.fps-n)
  const read=(a,i,stride=1)=>(a[i]*(1-frac)+a[i+stride]*frac)/255
  let phrase=1
  for(const p of score.phrases)if(t>=p.time)phrase=p.motion
  const strength=on?amount*phrase:0
  const step=previous<0||Math.abs(previous-t)>.4?1:Math.min(.1,dt)
  const up=1-Math.exp(-step*26),down=1-Math.exp(-step*8)
  const follow=(old,value)=>old+(value-old)*(old<value?up:down)
  let bass=0,mid=0,air=0
  for(let i=0;i<32;i++){
   const v=read(bank,32*n+i,32)
   frame.bands[i]=follow(frame.bands[i],v*strength)
   if(i<6)bass+=v
   else if(i<20)mid+=v
   else air+=v
  }
  frame.bass=follow(frame.bass,unit(bass/3.6)*strength)
  frame.mid=follow(frame.mid,unit((mid/14-.1)*2.45)*strength)
  frame.air=follow(frame.air,unit(air/8)*strength)
  frame.level=follow(frame.level,read(power,n)*strength)
  frame.hit=follow(frame.hit,unit((read(attack,n)-.18)*1.55)*strength)
  frame.gain=amount
  const peak=envelope[n]*(1-frac)+envelope[n+1]*frac
  frame.pulse=on?amount*unit(.87*peak+.13*frame.bass):0
  frame.tint=.5+(on?.5*amount*Math.sin(t*.46+.6*Math.sin(t*.17)):0)
  previous=t
  field(frame,t,on)
  return frame
 }
 return {play,pause,volume,update,get prompt(){
  return enabled&&wants?(failed?'Music unavailable':blocked?'Select the game with the browser cursor to enable audio.':''):''
 }}
}

// Both the solar rim and the architectural strips use a single dynamic mesh.
// Additive vertex colours fade out to black at the edge of each light.
function makeField(scene){
 const mesh=new B.Mesh('resonance',scene)
 const m=new B.StandardMaterial('aurora',scene)
 m.disableLighting=true;m.emissiveColor=new B.Color3(1,1,1)
 m.backFaceCulling=false;m.alpha=.96;m.alphaMode=B.Engine.ALPHA_ADD
 m.disableDepthWrite=true
 mesh.material=m;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true
 const positions=new Float32Array(1800*12),colors=new Float32Array(1800*16)
 let count=0,first=true,hot=false
 function point(x,y,z,r,g,b){
  const i=count++
  positions[i*3]=x;positions[i*3+1]=y;positions[i*3+2]=z
  colors[i*4]=hot?b:r;colors[i*4+1]=hot?(.31*r+.65*g):g;colors[i*4+2]=hot?.045*b:b;colors[i*4+3]=1
 }
 const sky=scene.getMeshByName('corona')
 const amber=scene.getMaterialByName('mat_peri_emit_amber')
 const ice=scene.getMaterialByName('mat_peri_emit_ice')
 const floor=scene.getMaterialByName('mat_peri_floor_bone')
 const indices=[]
 function render(s,t,on){
  hot=s.zone===2
  mesh.setEnabled(on)
  const pulse=s.pulse
  amber.emissiveColor.set(.32+.68*pulse,.04+.11*s.mid,.34+.57*pulse)
  ice.emissiveColor.set(.06+.26*s.hit,.22+.57*pulse,.49+.48*s.air)
  floor.emissiveColor.set(.055+.33*pulse,.055+.22*s.air,.15+.49*pulse)
  if(!on)return
  count=0
  const {bass,mid,air,hit,bands,level}=s
  // Project the eclipse centre from the source texture into the sky plane.
  const x0=sky.position.x+207*(.04-.37*415/3072)
  const y0=sky.position.y-86*(.09-.19*415/1280)
  const radius=207*.765*415/3072
  function rim(i,outer){
   const a=i*Math.PI/96,cs=Math.cos(a),sn=Math.sin(a)
   const k=Math.abs(96-i)/3,j=Math.floor(k)%32
   const f=bands[j]+(bands[(j+1)%32]-bands[j])*(k%1)
   const wave=.5+.5*Math.sin(a*11+t*1.7+Math.sin(a*5-t))
   const extent=.6+level*3+bass*3+f*(2+wave*7)+pulse*(3+wave*4)
   const r=radius+(outer?extent:-.04)
   const q=outer||s.zone?0:(.19+.51*f+.22*level+.45*pulse)
   point(x0+cs*r,y0+sn*r,118.96,q*(.53+.46*s.tint),q*(.12+.42*mid),q*(1-.44*s.tint))
  }
  for(let i=0;i<192;i++){
   rim(i,false);rim(i+1,false);rim(i+1,true);rim(i,true)
  }
  for(const side of [-1,1])for(let i=0;i<32;i++){
   const z=-12.3+i*.78,v=bands[i]
   const sweep=Math.pow(.5+.5*Math.cos(i*.33-t*4),5)
   const a=.06+.67*v+.36*pulse*sweep
   const x=side*4.6,w=side*(.25+v*2.4+sweep*mid*1.6+pulse*.45)
   const hue=s.zone===1?.02:s.zone===2?.95:.5+.5*Math.sin(i*.24+side*1.7+t*.8)
   const red=a*(.03+.96*hue),green=a*(.06+.83*(1-hue))
   for(const y of [.032,8.1]){
    point(x,y,z,red,green,a);point(x+w,y,z,red,green,a)
    point(x+w,y,z+.14,red,green,a);point(x,y,z+.14,red,green,a)
   }
   point(x,.033,z+.14,red*.52,green*.52,a*.54);point(x+w,.033,z+.14,red*.52,green*.52,a*.54)
   point(x+w*1.6,.033,z+.69,0,0,0);point(x,.033,z+.69,0,0,0)
   const xx=side*(.22+i*.369),h=s.zone&&(i<8||s.zone===3)?0:.12+v*.66
   point(xx,.13,13.32,red,green,a);point(xx+side*.22,.13,13.32,red,green,a)
   point(xx+side*.22,.13+h,13.32,red,green,a);point(xx,.13+h,13.32,red,green,a)
   // Side wall strips rise with each band.
   const wall=side*12.94,top=.26+v*2.85+.44*pulse
   point(wall,.1,z,red,green,a);point(wall,.1,z+.14,red,green,a)
   point(wall,top,z+.14,red,green,a);point(wall,top,z,red,green,a)
  }
  // Four pairs of gimballed ceiling projectors. Outer faces fade to
  // transparent. Each pool of colour follows the footprint of its cone.
  for(const side of [-1,1])for(let i=0;i<4;i++){
   const z=-9+i*6, x=side*10.9
   const phase=i*1.45+t*.81+side*.5
   const cx=side*(5.5+3.6*Math.sin(phase)),cz=z+2.5*Math.cos(phase*.72)
   const f=s.zone===1?.02:s.zone===2?.95:.5+.5*Math.cos(t*.55+i*1.9+side*1.6)
   const strength=.10*s.gain+.39*bands[3+i*7]+.36*pulse+.2*level
   const r=(.03+.97*f)*strength,g=(.06+.8*(1-f))*strength,b=strength
   const size=1.15+.74*mid+1.2*pulse
   const vert=(u,v,w,q)=>point(u,v,w,q*r,q*g,q*b)
   for(let j=0;j<24;j++){
    const a=j*Math.PI/12,da=Math.PI/12
    vert(cx,.04,cz,.84);vert(cx+Math.cos(a)*size,.04,cz+Math.sin(a)*size,0)
    vert(cx+Math.cos(a+da)*size,.04,cz+Math.sin(a+da)*size,0);vert(cx,.04,cz,.84)
   }
   for(const dir of [-1,1]){
    vert(x,7.45,z,.58);vert(x+.13*dir,7.45,z,0)
    vert(cx+size*dir,.06,cz,0);vert(cx,.06,cz,.13)
    vert(x,7.45,z,.52);vert(x,7.45,z+.13*dir,0)
    vert(cx,.06,cz+size*dir,0);vert(cx,.06,cz,.12)
    // Fine moving laser fan from the corner of each ceiling bay.
    for(let j=1;j<=3;j++){
     const ex=side*(3+3*Math.sin(phase*.7+j*.17)),ez=z+dir*(1.6+.8*j)
     const q=.32+.32*pulse
     vert(x,7.45,z,q);vert(x+.016,7.45,z,q)
     vert(ex+.028,.05,ez,.15);vert(ex,.05,ez,.15)
    }
   }
  }
  if(first){
   first=false
   for(let i=0;i<count;i+=4)indices.push(i,i+1,i+2,i,i+2,i+3)
   mesh.setVerticesData('position',positions.subarray(0,count*3),true)
   mesh.setVerticesData('color',colors.subarray(0,count*4),true,4)
   mesh.setIndices(indices)
  }else{
   mesh.updateVerticesData('position',positions.subarray(0,count*3))
   mesh.updateVerticesData('color',colors.subarray(0,count*4))
  }
 }
 mesh.setEnabled(false)
 return render
}
