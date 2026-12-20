import score from './iron-data.js?v=4'
const B=BABYLON
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const bank=decode(score.bands),power=decode(score.rms),attack=decode(score.flux)
const unit=x=>Math.min(1,Math.max(0,x))
const array=()=>new Float32Array(32)

// Smooth around the recording clock, never the simulation clock. The asymmetric
// filter keeps transients punchy but avoids flicker when adjacent bands alternate.
export function soundtrack(scene){
 const song=document.createElement('audio')
 song.loop=true;song.preload='auto';song.src='more-than-iron.m4a'
 const field=makeField(scene)
 const frame={bands:array(),bass:0,mid:0,air:0,hit:0,level:0}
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
 function update(dt,amount){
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
 const positions=new Float32Array(1024*12),colors=new Float32Array(1024*16)
 let count=0,first=true
 function point(x,y,z,r,g,b){
  const i=count++
  positions[i*3]=x;positions[i*3+1]=y;positions[i*3+2]=z
  colors[i*4]=r;colors[i*4+1]=g;colors[i*4+2]=b;colors[i*4+3]=1
 }
 const sky=scene.getMeshByName('corona')
 const amber=scene.getMaterialByName('mat_peri_emit_amber')
 const ice=scene.getMaterialByName('mat_peri_emit_ice')
 const floor=scene.getMaterialByName('mat_peri_floor_bone')
 const indices=[]
 function render(s,t,on){
  mesh.setEnabled(on)
  amber.emissiveColor.set(.94+.35*s.mid,.635+.34*s.hit,.35+.25*s.bass)
  ice.emissiveColor.set(.33+.38*s.hit,.77+.19*s.air,.96)
  floor.emissiveColor.set(.094+.08*s.hit,.086+.45*s.air,.075+.6*s.mid)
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
   const extent=.6+level*2+bass*3.2+f*(1.4+wave*6)+hit*wave*2
   const r=radius+(outer?extent:-.04)
   const q=outer?0:(.16+.62*f+.37*level+.22*hit)
   point(x0+cs*r,y0+sn*r,118.96,q,q*(.32+.45*mid),q*(.08+.55*air))
  }
  for(let i=0;i<192;i++){
   rim(i,false);rim(i+1,false);rim(i+1,true);rim(i,true)
  }
  for(const side of [-1,1])for(let i=0;i<32;i++){
   const z=-12.3+i*.78,v=bands[i]
   const sweep=Math.pow(.5+.5*Math.cos(i*.33-t*4),5)
   const a=.08+.6*v+.34*hit*sweep
   const x=side*5.5,w=side*(.16+v*1.24+sweep*mid*.68)
   // Inset spectrum rails with a soft spill across the deck.
   for(const y of [.032,8.1]){
    point(x,y,z,0,a*.75,a);point(x+w,y,z,a*.25,a,a)
    point(x+w,y,z+.09,a*.25,a,a);point(x,y,z+.09,0,a*.75,a)
   }
   point(x,.033,z+.09,0,a*.31,a*.45);point(x+w,.033,z+.09,0,a*.31,a*.45)
   point(x+w*1.6,.033,z+.54,0,0,0);point(x,.033,z+.54,0,0,0)
   const xx=side*(.22+i*.369),h=.14+v*.62
   point(xx,.13,13.32,a,.25*a,0);point(xx+side*.22,.13,13.32,a,.25*a,0)
   point(xx+side*.22,.13+h,13.32,a,.75*a,.32*a);point(xx,.13+h,13.32,a,.75*a,.32*a)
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
