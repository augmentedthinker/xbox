// Receiver coordinates are metres, +Z toward the muzzle. Bake panel colours
// into the vertices so each rigid assembly costs one opaque draw call.
const {MeshBuilder:M,Mesh,TransformNode,StandardMaterial,Color3:C,Vector3:V}=BABYLON
export function armory(scene,camera){
 const node=(name,parent)=>{const n=new TransformNode(name,scene);n.parent=parent;return n}
 const gun=node('Kestrel',camera)
 const black='0b101a',steel='697888',rim='c3d1da',ink='222c38',bone='e1dbcc',red='ff591c',gold='e79b43'
 const metal=new StandardMaterial('satin alloy',scene)
 metal.specularColor=new C(.29,.33,.38);metal.specularPower=36
 metal.emissiveColor=new C(.235,.255,.285)
 const light=new StandardMaterial('fibre',scene)
 light.disableLighting=true
 const parts=[],fibres=[]
 function add(m,c,x,y,z){
  m.position.set(x,y,z)
  if(c){
   const color=C.FromHexString('#'+c),data=new Float32Array(4*m.getTotalVertices())
   for(let i=0;i<data.length;i+=4){data[i]=color.r;data[i+1]=color.g;data[i+2]=color.b;data[i+3]=1}
   m.setVerticesData('color',data);parts.push(m)
  }else fibres.push(m)
  return m
 }
 function box(c,x,y,z,width,height,depth,roll=0){
  const m=add(M.CreateBox('plate',{width,height,depth},scene),c,x,y,z)
  m.rotation.z=roll;return m
 }
 function tube(c,x,y,z,r,length,n=16){
  const m=add(M.CreateCylinder('collar',{diameter:2*r,height:length,tessellation:n},scene),c,x,y,z)
  m.rotation.x=Math.PI/2;return m
 }
 function batch(parent){
  for(const [list,material] of [[parts,metal],[fibres,light]]){
   if(!list.length)continue
   const m=Mesh.MergeMeshes(list,true,true)
   m.parent=parent;m.material=material;m.isPickable=false;m.renderingGroupId=1
   list.length=0
  }
 }
 // Eight machined faces with a small turned lip at each end.
 function shell(c,x,y,z,w,h,l,ch=.009){
  const a=w/2,b=h/2,d=ch
  const edge=[[-a+d,b],[a-d,b],[a,b-d],[a,-b+d],[a-d,-b],[-a+d,-b],[-a,-b+d],[-a,b-d]]
  const pathArray=edge.map(([u,v])=>[[-l/2,.93],[-l/2+.004,1],[l/2-.004,1],[l/2,.93]].map(([s,k])=>new V(u*k,v*k,s)))
  const m=M.CreateRibbon('housing',{pathArray,closeArray:true,sideOrientation:Mesh.DOUBLESIDE},scene)
  m.convertToFlatShadedMesh();add(m,c,x,y,z)
  box(c,x,y,z,w-2*d,h*.93,l);box(c,x,y,z,w*.93,h-2*d,l)
 }
 function bolt(x,y,z,r=.006){
  tube(black,x,y,z,r,.004,12);tube(steel,x,y,z-.002,r*.77,.003,6)
  box(black,x,y,z-.004,r*.98,r*.24,.001,.74)
 }
 shell(ink,0,-.025,.404,.156,.181,.57,.025)
 shell(black,0,.04,.36,.143,.071,.50,.012)
 for(let i=0;i<22;i++)box(steel,0,.078,.157+i*.021,.079,.009,.012)
 for(const s of [-1,1]){
  shell(bone,s*.066,.019,.287,.047,.109,.316,.012)
  box(rim,s*.065,.074,.284,.021,.002,.292)
  box(ink,s*.065,.076,.244,.015,.002,.17)
  for(let j=0;j<10;j++)box(j<3?red:steel,s*.065,.078,.17+j*.016,.012,.002,.006)
  box(black,s*.086,-.032,.308,.014,.031,.362)
  for(let j=0;j<7;j++)box(black,s*.089,.022,.19+j*.024,.005,.047,.012).rotation.x=-.42
  for(const z of [.372,.406])box(red,s*.09,.019,z,.003,.091,.02)
  // Open reflex sight, with recessed light guides and tension screws
  box(black,s*.055,.145,.327,.012,.066,.055)
  box(steel,s*.055,.146,.298,.011,.062,.006)
  box(ink,s*.055,.146,.294,.008,.058,.004)
  box(null,s*.055,.147,.291,.003,.033,.003)
  box(ink,s*.05,.185,.325,.011,.026,.052,s*.49)
  box(red,s*.046,.193,.325,.0115,.008,.053,s*.49)
  bolt(s*.055,.173,.291,.0045)
  box(steel,s*.058,.102,.277,.014,.027,.046)
  bolt(s*.058,.102,.251)
 }
 shell(ink,0,.105,.303,.114,.057,.104)
 box(black,0,.106,.25,.105,.044,.006)
 box(steel,0,.132,.306,.091,.004,.074)
 box(null,0,.133,.268,.011,.003,.003)
 tube(black,-.119,-.148,.351,.073,.34)
 tube(red,-.119,-.148,.446,.075,.018)
 for(let i=0;i<4;i++)box(ink,-.09,-.078,.50+i*.035,.059,.104,.033,-.36)
 // Barrel jacket
 tube(black,0,0,.76,.045,.35)
 for(let i=0;i<9;i++)tube(i===7?red:steel,0,0,.743+.019*i,.048,.009)
 tube(black,0,0,.923,.054,.048,10)
 tube(null,0,0,.913,.055,.006)
 batch(gun)
 const cell=node('breech',gun)
 shell(steel,0,.032,.161,.1,.092,.154)
 box(ink,0,.079,.153,.088,.004,.131)
 for(let j=0;j<7;j++)box(j===0?red:black,0,.082,.101+j*.017,.078,.004,.009)
 for(const s of [-1,1])box(null,s*.042,.082,.154,.003,.003,.10)
 batch(cell)
 // Each core replaces the entire fore-end, including its moving parts.
 const kits=[]
 for(let i=0;i<4;i++){
  const kit=node('fore-end '+i,gun)
  kits.push(kit)
  for(const s of [-1,1]){
   const x=s*[.062,.087,.111,.116][i]
   if(i===0){
    shell(red,x,.011,.565,.048,.11,.236)
    box(black,x,.067,.565,.026,.003,.184)
    for(let j=0;j<6;j++)box(j===1?null:steel,x,.069,.493+j*.028,.022,.004,.012)
   }else if(i===1){
    shell(black,x,.012,.528,.04,.098,.51)
    for(let j=0;j<14;j++){
     const z=.308+j*.032
     box(j<3?gold:steel,x,.047,z,.047,.05,.014,-s*.21)
     box(null,x,.074,z,.024,.005,.009,-s*.21)
    }
    tube(ink,x,.032,.269,.034,.04,10)
    tube(null,x,.032,.248,.024,.006)
    tube(black,x,.032,.242,.017,.009)
   }else if(i===2){
    shell(bone,x,.018,.483,.068,.116,.44,.014)
    shell(ink,x,.011,.268,.06,.09,.033,.012)
    for(let j=0;j<3;j++)box(null,x,.035-.017*j,.25,.038,.007,.004)
    box(black,x,.077,.492,.04,.004,.352)
    box(null,x,.08,.492,.01,.003,.32)
    tube(black,x,.032,.789,.037,.283)
    for(let j=0;j<6;j++)tube(j%2?steel:null,x,.032,.72+j*.027,.041,.01)
   }else{
    tube(black,x,.018,.54,.071,.573,12)
    tube(steel,x,.018,.257,.065,.033,12)
    tube(ink,x,.018,.235,.059,.029,12)
    tube(null,x,.018,.221,.048,.008,24)
    tube(black,x,.018,.216,.042,.008,24)
    tube(gold,x,.018,.212,.028,.008,8)
    tube(black,x,.018,.207,.023,.006,8)
    tube(null,x,.018,.202,.015,.006,8)
    for(let j=0;j<10;j++){
     const z=.313+j*.05
     tube(j%3===0?gold:ink,x,.018,z,.077,.031,12)
     tube(null,x,.018,z+.02,.073,.009,24)
    }
    for(const k of [-1,1])box(steel,x+k*.042,.079,.55,.013,.017,.541)
   }
  }
  batch(kit);kit.setEnabled(false)
 }
 let tier=0
 function select(i,color){
  tier=i;light.emissiveColor=C.FromHexString(color)
  kits.forEach((k,j)=>k.setEnabled(i===j))
 }
 function cycle(kick,tilt){
  cell.position.z=-.045*kick-.07*tilt
  cell.position.y=.035*tilt
  kits[tier].position.z=-kick*[.01,.023,.038,.024][tier]
  metal.emissiveColor.set(.19+kick*.22,.21+kick*.15,.25+kick*.09)
 }
 return {gun,select,cycle}
}
