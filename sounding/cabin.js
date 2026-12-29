import * as T from 'three'
import {RoundedBoxGeometry} from './RoundedBoxGeometry.js'
import {mergeGeometries} from './BufferGeometryUtils.js'
import {life} from './life.js'
const $=id=>document.getElementById(id),V=T.Vector3,P=Math.PI,H=P/2,{sin,cos,abs,min,max}=Math,scene=new T.Scene,cam=new T.PerspectiveCamera(58,1,.025,130)
const r=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'})
document.body.prepend(r.domElement)
r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.17
function size(){cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();r.setPixelRatio(min(devicePixelRatio,1920/innerWidth,1350/innerHeight));r.setSize(innerWidth,innerHeight)}
size();onresize=size
const tex=(url,n=1,linear=false)=>{let t=new T.TextureLoader().load(url);t.colorSpace=linear?T.NoColorSpace:T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(n,n);t.anisotropy=4;return t}
function paint(w,h,fn){let c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
const env=paint(512,256,c=>{c.fillStyle='#312a20';c.fillRect(0,0,512,256);c.fillStyle='#75eaff';c.beginPath();c.arc(128,124,48,0,P*2);c.fill();for(let i of [35,65,193,220,346,417,467]){c.fillStyle='#ffcb81';c.fillRect(i,94,9,49);c.fillStyle='#fffad7';c.fillRect(i+1,98,4,39)}c.fillStyle='#705339';c.fillRect(0,36,512,10)})
env.mapping=T.EquirectangularReflectionMapping;scene.environment=env;scene.environmentIntensity=.65
function mat(color,metalness=0,roughness=.55,map=null){return new T.MeshStandardMaterial({color,metalness,roughness,map})}
function scan(name,color,rough,n=1){let m=mat(color,0,rough,tex(name+'Diffuse'+(n===2?'.webp':'.jpg'),n));m.normalMap=tex(name+'nor_gl'+(n===2?'.webp':'.jpg'),n,true);m.normalScale.setScalar(.62);return m}
const brass=mat(0xd4a15b,.87,.3),gold=mat(0xffce75,.9,.21),bronze=mat(0x865433,.79,.41),iron=mat(0x18333b,.62,.39),ink=mat(0x101716,.36),steel=mat(0x35616a,.41,.49),wood=scan('wood_table_001',0xf79d6e,.37),dark=scan('wood_table_001',0xc27b62,.42),hide=scan('brown_leather',0xff7363,.37),floor=scan('dark_wooden_planks',0xbabfc4,.36,2),ivory=mat(0xefdcb2),glow=new T.MeshBasicMaterial({color:0xffe19a,toneMapped:false})
const noise=paint(512,512,c=>{let a=c.createImageData(512,512);for(let i=0;i<a.data.length;i+=4){a.data[i]=a.data[i+1]=a.data[i+2]=Math.random()*255;a.data[i+3]=255}c.putImageData(a,0,0)})
noise.colorSpace=T.NoColorSpace;noise.wrapS=noise.wrapT=T.RepeatWrapping
for(let m of [brass,bronze,steel,iron]){m.bumpMap=noise;m.bumpScale=.00048}
const weather=paint(1024,1024,c=>{
c.fillStyle='#e2e2e2';c.fillRect(0,0,1024,1024)
for(let n=4;n<=1024;n*=2){let tmp=document.createElement('canvas');tmp.width=tmp.height=n;let u=tmp.getContext('2d'),a=u.createImageData(n,n);for(let i=0;i<a.data.length;i+=4){a.data[i]=a.data[i+1]=a.data[i+2]=Math.random()*255;a.data[i+3]=255}u.putImageData(a,0,0);c.globalCompositeOperation='overlay';c.globalAlpha=.47;c.drawImage(tmp,0,0,1024,1024)}
})
weather.wrapS=weather.wrapT=T.RepeatWrapping
steel.map=weather;steel.bumpMap=weather;steel.bumpScale=.005;iron.map=weather;brass.map=weather;bronze.map=weather
steel.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 pos;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\npos=position;')
 s.fragmentShader='varying vec3 pos;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
 float base=1.-smoothstep(0.,.24,abs(pos.y-.91));
 float rim=1.-smoothstep(1.91,2.19,length(pos.xy-vec2(0.,1.92)));
 float corner=smoothstep(2.87,3.21,abs(pos.x))*smoothstep(2.94,3.3,abs(pos.z-.3));
 outgoingLight*=1.-.32*base-.51*rim*step(pos.z,-2.95)-.47*corner;
 #include <opaque_fragment>`)
}
const clock={value:0}
floor.onBeforeCompile=s=>{
 s.uniforms.clock=clock
 s.vertexShader='varying vec3 wp;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nwp=(modelMatrix*vec4(transformed,1.)).xyz;')
 s.fragmentShader='varying vec3 wp;uniform float clock;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
 vec2 p=wp.xz;float f=clock*.48;
 vec2 q=(p+vec2(0.,1.77))*vec2(.54,.75);float pool=1.-smoothstep(.54,1.13,length(q));
 vec2 v=p*11.; for(int i=0;i<3;i++){v+=sin(v.yx*1.25+f+float(i))*.64;v=mat2(.8,-.6,.6,.8)*v;}
 float lines=pow(1.-abs(sin(v.x*.75+cos(v.y)+f)*sin(v.y*.67-f)),5.);
 outgoingLight+=vec3(.015,.64,.92)*pool*(.11+lines*.54)*(.045+diffuseColor.r*4.5)*(.77+.3*sin(1.64*v.x+f));
 outgoingLight*=.42+.58*smoothstep(.0,.62,min(3.2-abs(p.x),3.3-abs(p.y-.3)));
 #include <opaque_fragment>`)
}
const root=new T.Group;scene.add(root)
function add(g,m,x,y,z,rx=0,ry=0,rz=0,parent=root){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz,'YXZ');parent.add(o);return o}
const box=(m,x,y,z,a,b,c,d=0)=>add(d?new RoundedBoxGeometry(a,b,c,1,d):new T.BoxGeometry(a,b,c),m,x,y,z)
const cyl=(m,x,y,z,rad,len,rx=0,rz=0,n=20)=>add(new T.CylinderGeometry(rad,rad,len,n),m,x,y,z,rx,0,rz)
const ball=(m,x,y,z,a,b=a,c=a)=>{let o=add(new T.SphereGeometry(1,a<.04?8:16,a<.04?5:10),m,x,y,z);o.scale.set(a,b,c);return o}
const ring=(m,x,y,z,a,b,ry=0,rx=0)=>add(new T.TorusGeometry(a,b,10,a>1?112:32),m,x,y,z,rx,ry)
const pipe=(m,pts,rad)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>new V(...a))),32,rad,10),m,0,0,0)
const plane=(m,x,y,z,w,h,rx=0,ry=0)=>add(new T.PlaneGeometry(w,h),m,x,y,z,rx,ry)
function lamp(x,y,z,c,i,d){const l=new T.PointLight(c,i,d,1.75);l.position.set(x,y,z);scene.add(l);return l}
scene.add(new T.HemisphereLight(0xfff2da,0xd6b4a7,.92))
lamp(0,2.15,-2.42,0x56dfff,13,6)
lamp(0,3.28,1.6,0xffbf78,12,5)
const halo=paint(128,128,c=>{let g=c.createRadialGradient(64,64,1,64,64,64);['#ffcb77cc','#ff921935','#ff991100'].forEach((s,i)=>g.addColorStop([0,.29,1][i],s));c.fillStyle=g;c.fillRect(0,0,128,128)})
function bloom(x,y,z,a){const o=new T.Sprite(new T.SpriteMaterial({map:halo,blending:T.AdditiveBlending,transparent:true,depthWrite:false}));o.position.set(x,y,z);o.scale.set(a,a,1);scene.add(o);return o}
const ao=paint(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#000f');g.addColorStop(.56,'#000b');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,128,128)})
const shadow=new T.MeshBasicMaterial({map:ao,transparent:true,depthWrite:false})
const shade=(x,z,w,h,y=.009)=>plane(shadow,x,y,z,w,h,-H)
plane(floor,0,0,.3,6.45,6.64,-H)
plane(mat(0xdec3b6,0,.9,tex('rug.webp')),0,.006,1.1,3.18,2.12,-H)
box(iron,0,4.18,.3,6.5,.16,6.7);box(steel,0,2.05,3.66,6.5,4.1,.12)
const wall=new T.Shape();wall.moveTo(-3.21,0);wall.lineTo(3.21,0);wall.lineTo(3.21,4.11);wall.lineTo(-3.21,4.11);wall.closePath()
let hole=new T.Path;hole.absarc(0,1.92,1.64,0,2*P,true);wall.holes.push(hole)
add(new T.ShapeGeometry(wall,72),steel,0,0,-3)
let sea=tex('ocean.webp');sea.wrapS=sea.wrapT=T.ClampToEdgeWrapping
scene.background=new T.Color(0x044572)
const ocean=new T.MeshBasicMaterial({map:sea,toneMapped:false})
// Extend the photograph past the viewing cone as the watchkeeper approaches the glass.
ocean.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`vec2 d=(vMapUv-vec2(.5,.496))*vec2(22.,19.);vec2 u=.5+.5*tanh(d);diffuseColor*=texture2D(map,u);`)}
add(new T.PlaneGeometry(116,116),ocean,0,2,-22,0,0,0,scene)
const swim=life(T,scene)
for(let [a,b,z,m] of [[1.63,.05,-2.87,bronze],[1.69,.036,-2.82,gold],[1.77,.106,-2.93,brass],[1.87,.035,-2.87,gold],[1.91,.025,-2.94,iron]])ring(m,0,1.92,z,a,b)
for(let i=0;i<48;i++){let a=i*P/24,x=1.78*cos(a),y=1.92+1.78*sin(a);cyl(bronze,x,y,-2.822,.039,.028,H);cyl(gold,x,y,-2.8,.031,.031,H,0,6)}
for(let s of [-1,1]){
 box(steel,s*3.26,2.04,.3,.12,4.13,6.7)
 box(dark,s*3.15,.46,.3,.11,.92,6.6)
 box(dark,s*2.6,.46,-2.96,1.2,.92,.09)
 for(let y of [.08,.86,.92]){box(wood,3.09*s,y,.3,.09,.065,6.6);box(wood,2.57*s,y,-2.9,1.18,.065,.08)}
 for(let z=-2.9;z<3.6;z+=.54)box(wood,s*3.083,.47,z,.05,.8,.045)
 for(let j=0;j<16;j++){let a=(j+.5)*H/16;box(iron,s*(2.2+cos(a)),3.1+sin(a),.3,.04,.105,6.61).rotation.z=s*a}
 for(let z of [-2.94,-1.55,.03,1.56,3.08,3.55]){
 box(iron,s*3.16,2,z,.077,2.2,.079)
 let pts=[];for(let i=0;i<=16;i++)pts.push([s*(2.2+.96*cos(i*P/32)),3.1+.96*sin(i*P/32),z])
 pipe(bronze,pts,.046)
 for(let y=1.04;y<3.11;y+=.205)cyl(brass,s*3.117,y,z,.021,.025,0,H,8)
 if(s>0)box(iron,0,4.045,z,4.46,.095,.09)
 }
 for(let j=0;j<2;j++){
 let x=s*(2.69+j*.24),y=3.59-j*.23
 cyl(j?bronze:brass,x,y,.3,.065,6.65,H)
 for(let z=-2.74;z<3.61;z+=.77)cyl(gold,x,y,z,.084,.074,H)
 }
 let x=s*2.36
 for(let j of [0,1]){
 let z=j?3.35:-2.73
 cyl(glow,x,2.27,z,.108,.39);bloom(x,2.27,z+(j?-.13:.13),1.37)
 for(let i of [-1,1]){ball(brass,x,2.27+i*.225,z,.15,.104,.15);cyl(gold,x,2.27+i*.19,z,.158,.025);cyl(bronze,x,2.27+i*.32,z,.05,.13)}
 for(let i=0;i<8;i++)cyl(bronze,x+.132*cos(i*P/4),2.27,z+.132*sin(i*P/4),.009,.39,0,0,6)
 ring(gold,x,2.27,z,.135,.012,0,H);cyl(brass,x,2.56,z,.032,.54,H)
 lamp(x,2.23,z+(j?-.19:.19),0xff9537,4.3,3.25)
 }
}
lamp(-1.82,1.78,-.37,0xffb474,3.35,3.58)
for(let s of [-1,1]){
 for(let y of [1.02,1.578,2.978,3.51]){
 let a=Math.sqrt(1.91**2-(y-1.92)**2)
 box(iron,s*(a+3.17)*.5,y,-2.983,3.17-a,.016,.02)
 for(let x=a+.055;x<3.154;x+=.143)cyl(bronze,s*x,y+.033,-2.98,.014,.02,H,0,8)
 }
 for(let i=0;i<=5;i++)box(wood,s*(2+i*.2),.463,-2.887,.027,.79,.046)
 for(let y of [1.058,2.76])box(iron,s*3.18,y,.3,.025,.027,6.58)
 pipe(brass,[[s*2.36,2.58,-2.9],[s*2.36,2.95,-2.85],[s*2.44,3.2,-2.805],[s*2.69,3.31,-2.805],[s*2.93,3.31,-2.805]],.039)
 for(let y of [2.75,2.96])cyl(gold,s*2.36,y,-2.873,.055,.055)
}
for(let a of [1.946,1.994])ring(iron,0,1.92,-2.981,a,.014)
for(let i=0;i<96;i++){let a=i*P/48;cyl(brass,1.97*cos(a),1.92+1.97*sin(a),-2.969,.013,.023,H,0,7)}
// Furniture. Local -x is toward the watchkeeper at the chart desk.
const chart=mat(0xfff5dc,0,.83,tex('chart.webp'))
function plate(txt,w,h){return mat(0xffffff,0,.6,paint(w,h,(c)=>{c.fillStyle='#102629';c.fillRect(0,0,w,h);c.strokeStyle=c.fillStyle='#f3cf83';c.lineWidth=4;c.strokeRect(7,7,w-14,h-14);c.textAlign='center';c.font='bold '+Math.min(h*.52,w/txt.length*1.32)+'px Georgia';c.fillText(txt,w/2,h*.65)}))}
function gauge(x,y,z,s,name){
 const dial=paint(512,512,c=>{c.translate(256,256);c.fillStyle='#ebd5a6';c.fillRect(-256,-256,512,512);c.textAlign='center';c.font='bold 32px Georgia'
 for(let i=0;i<=60;i++){let a=(i-30)*.077;c.save();c.rotate(a);c.fillStyle=i>51?'#a13324':'#30261c';c.fillRect(-2,-233,4,i%5===0?32:16);if(i%10===0)c.fillText(i,0,-161);c.restore()}
 c.fillStyle='#36291b';c.fillText(name,0,101);c.font='20px Georgia';c.fillText('Nº  04   •   1937',0,136);c.rotate(y*5);c.fillRect(-5,-199,10,233)})
 cyl(bronze,x,y,z,s*1.12,.11,0,H);ring(gold,x-.066,y,z,s,.022,-H)
 add(new T.CircleGeometry(s,64),mat(0xffffff,0,.62,dial),x-.065,y,z,0,-H);ball(brass,x-.08,y,z,.018)
}
gauge(3.11,2.12,-.72,.276,'DEPTH   /   M')
gauge(3.11,1.71,-1.01,.119,'O₂');gauge(3.11,1.71,-.45,.119,'AIR')
for(let z of [-1.24,-.053]){cyl(brass,3.13,2.18,z,.022,2.5);for(let y of [1.08,2.65,3.07])cyl(gold,3.13,y,z,.034,.065)}
box(wood,2.64,.795,-.57,1,.105,2.63,.032);box(brass,2.64,.755,-.57,1.005,.018,2.64)
shade(2.62,-.57,1.88,4.04)
for(let z of [-1.49,.35]){
 box(dark,2.67,.386,z,.86,.74,.641,.027)
 for(let y of [.165,.405,.645]){
 box(wood,2.218,y,z,.064,.217,.594,.012)
 box(dark,2.177,y,z,.025,.17,.53,.01);box(brass,2.15,y,z,.04,.065,.14,.009);ball(gold,2.118,y,z,.035,.034,.047)
 }}
plane(chart,2.55,.85,-.54,1.15,.75,-H,-H)
for(let z of [-1.11,.03])cyl(ivory,2.55,.872,z,.025,.754,0,H)
for(let i=0;i<3;i++)cyl(i===1?gold:bronze,2.31,.873,-.81,.035+i*.006,.012).position.y=.86+.012*i
// wireless with grille, illuminated scale and Bakelite knobs
box(wood,2.79,1.05,-1.488,.41,.41,.607,.052)
box(ink,2.581,1.056,-1.49,.023,.315,.5,.012)
for(let j=-4;j<=4;j++)box(brass,2.561,1.114+j*.017,-1.49,.024,.008,.46)
plane(plate('550 ・ 700 ・ 940 ・ 1200',512,96),2.56,.963,-1.49,.26,.055,0,-H)
for(let z of [-1.68,-1.30]){cyl(gold,2.54,.96,z,.044,.045,0,H);cyl(iron,2.52,.96,z,.032,.043,0,H)}
const jade=mat(0x0b6842,.24,.23);jade.emissive.set(0x016633)
for(let [y,a,b] of [[.873,.136,.047],[.914,.079,.05],[1.07,.021,.35],[1.256,.035,.045]])cyl(gold,2.989,y,-.584,a,b)
ball(brass,2.989,1.009,-.584,.044,.074,.044)
cyl(brass,2.93,1.25,-.584,.018,.188,0,H)
add(new T.CylinderGeometry(.114,.114,.405,32,1,false,H,P),jade,2.825,1.241,-.584,H)
const glowLamp=glow.clone();box(glowLamp,2.825,1.233,-.584,.22,.012,.4,.006)
box(gold,2.825,1.24,-.584,.234,.014,.414,.006)
const deskLight=lamp(2.705,1.14,-.58,0xffd68b,.58,1.62)
const bookColors=[mat(0x60211b),mat(0x184643),mat(0x352122),mat(0x755238)]
function book(x,y,z,i){let h=.232+(i*7%4)*.022
 box(ivory,x,y+h/2,z,.185,h-.013,.055)
 box(bookColors[i%4],x-.1,y+h/2,z,.036,h,.065,.012)
 for(let b of [-1,1])box(bookColors[i%4],x,y+h/2,z+b*.03,.207,h,.007)
 for(let a of [.07,.19,.72,.9])box(brass,x-.119,y+h*a,z,.004,.006,.057)}
for(let i=0;i<7;i++)book(2.94,.848,.143+i*.071,i)
cyl(iron,2.53,.923,.37,.06,.145);ring(gold,2.53,.999,.37,.059,.006,0,H)
for(let i=-2;i<=2;i++)cyl(i%2?brass:wood,2.53+.018*i,1,.37,.007,.241,0,-.19*i)
shade(1.747,-.495,1.06,1.07)
for(let a of [0,H,P,3*H]){let x=cos(a),z=sin(a);pipe(wood,[[1.76,.215,-.49],[1.76+.179*x,.114,-.49+.179*z],[1.76+.26*x,.05,-.49+.26*z]],.035);ball(brass,1.76+.26*x,.044,-.49+.26*z,.046)}
cyl(wood,1.76,.277,-.49,.063,.323);cyl(gold,1.76,.415,-.49,.265,.035);cyl(hide,1.76,.47,-.49,.27,.09)
for(let i=-2;i<=2;i++)cyl(wood,1.537+.023*i*i,.677,-.49+i*.105,.017,.422)
pipe(wood,[[1.61,.876,-.728],[1.503,.884,-.49],[1.61,.876,-.252]],.046)
// Chesterfield
shade(-2.67,-.57,1.95,4.1)
for(let z of [-1.651,.51])for(let x of [-2.97,-2.267]){ball(wood,x,.11,z,.075,.116,.075);cyl(gold,x,.048,z,.065,.033);shade(x,z,.36,.36,.011)}
box(wood,-2.646,.235,-.57,.934,.184,2.53,.052)
box(hide,-2.63,.335,-.57,.96,.133,2.55,.056)
for(let i=-1;i<=1;i++)box(hide,-2.553,.473,-.57+i*.72,.825,.196,.716,.079)
box(hide,-2.992,.723,-.57,.25,.746,2.42,.113)
for(let i=0;i<3;i++)for(let j=0;j<11;j++){let z=-1.665+j*.212+i%2*.102,y=.626+i*.181
 ball(hide,-2.89,y,z,.097,.147,.142);if(j<10)ball(bronze,-2.816,y+.071,z+.101,.016)}
for(let z of [-1.779,.639]){box(hide,-2.624,.586,z,.993,.57,.251,.091);cyl(hide,-2.597,.838,z,.146,.93,0,H);ring(brass,-2.126,.838,z,.12,.007,H);for(let i=0;i<12;i++)ball(gold,-2.121,.838+.111*cos(i*P/6),z+.111*sin(i*P/6),.009)}
for(let i=0;i<64;i++)ball(brass,-2.145,.331,-1.68+i*.035,.009)
for(let z of [-.78,.876]){
 box(dark,-3.122,1.967,z,.095,.964,1.35,.018);box(gold,-3.064,1.967,z,.033,.896,1.285);box(ivory,-3.039,1.967,z,.023,.84,1.241)
 plane(z<0?chart:mat(0xead5ad,0,.6,paint(900,585,c=>{c.fillStyle='#f1e4bd';c.fillRect(0,0,900,585);c.strokeStyle=c.fillStyle='#362720';c.translate(450,270);for(let i=-5;i<=5;i++){for(let a of [0,H]){c.beginPath();c.ellipse(0,0,202,Math.max(1,abs(i)*40),a,0,2*P);c.stroke()}}c.lineWidth=8;c.beginPath();c.arc(0,0,212,0,2*P);c.stroke();for(let i=0;i<48;i++){c.rotate(P/24);c.fillRect(0,-216,4,9)}c.font='24px Georgia';c.textAlign='center';c.fillText('FIG.  IV      •      PRESSURE   HULL',0,269)})),-3.023,1.967,z,1.187,.779,0,H)
}
// Aft bulkhead and the locked airlock
for(let [a,z,m] of [[1.32,3.55,iron],[1.23,3.49,brass],[1.175,3.423,ink],[1.147,3.404,steel]])cyl(m,0,1.342,z,a,.115,H,0,88)
for(let a of [1.139,1.24,.924,.407])ring(a>.94?gold:bronze,0,1.342,3.327,a,.023)
for(let i=0;i<24;i++){
 let a=i*P/12,x=cos(a),y=sin(a)
 cyl(brass,1.085*x,1.342+1.085*y,3.319,.041,.068,H,0,6)
 if(i%4===0){box(iron,.687*x,1.342+.687*y,3.306,.745,.143,.097,.024).rotation.z=a;box(brass,.226*x,1.342+.226*y,3.106,.427,.036,.047).rotation.z=a}}
cyl(bronze,0,1.342,3.189,.132,.287,H);ring(mat(0xa62e18,.45,.27),0,1.342,3.1,.434,.041)
cyl(gold,0,1.342,3.018,.088,.069,H,0,8)
plane(plate('LOCK   02    /    SEALED',768,132),0,2.956,3.578,1.429,.247,0,P)
for(let s of [-1,1]){
 box(dark,2.264*s,.46,3.194,1.57,.904,.721,.03)
 box(wood,2.264*s,.951,3.194,1.615,.082,.787,.018)
 for(let i=-1;i<=1;i++)for(let j=0;j<3;j++){
 let x=2.264*s+i*.5,y=.2+.278*j
 box(wood,x,y,2.81,.478,.235,.062,.015);box(brass,x,y,2.766,.124,.066,.026);ball(gold,x,y,2.734,.038)}
 shade(2.264*s,3.019,2.43,1.468)
 for(let i=0;i<3;i++){let z=1.806+i*.31
 cyl(iron,3.01*s,1.47,z,.08,2.84)
 for(let y of [.2,.91,1.977,2.851])cyl(brass,3.01*s,y,z,.102,.07)
 for(let j=0;j<3;j++)box(brass,2.857*s,1.455,z,.018,.23,.015).rotation.x=j*P/3
 ring(bronze,2.857*s,1.455,z,.118,.017,H);cyl(brass,2.935*s,1.455,z,.031,.232,0,H)}
}
for(let i=0;i<9;i++)book(2.24,.992,2.985+i*.067,i)
for(let i=0;i<3;i++){let x=-2.66+i*.43;let h=.46-i*.08
 cyl(bronze,x,1.01,3.18,.17,.046);cyl(gold,x,1.05+h,3.18,.155,.043)
 cyl(iron,x,1.037+h/2,3.18,.142,h);for(let j=0;j<7;j++)ring(brass,x,1.06+j*h/7,3.18,.142,.006,0,H)}
// Bake static transforms in material batches.
root.updateMatrixWorld(true)
const batches=new Map()
for(let o of root.children){const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry;g.applyMatrix4(o.matrixWorld);if(!batches.has(o.material))batches.set(o.material,[]);batches.get(o.material).push(g)}
for(let [m,list] of batches)scene.add(new T.Mesh(mergeGeometries(list),m))
scene.remove(root);root.clear();batches.clear()
const mark=new T.Sprite(new T.SpriteMaterial({map:paint(64,64,c=>{c.strokeStyle='#ffe296';c.lineWidth=4;c.beginPath();c.arc(32,32,23,0,2*P);c.stroke()}),depthTest:false,depthWrite:false,transparent:true}))
mark.renderOrder=99;mark.scale.setScalar(.046);mark.visible=false;scene.add(mark)
const menu=document.querySelector('main'),go=$('go'),art=$('concept'),cue=$('cue'),hint=$('hint'),keys=new Set(),touches=new Map()
let playing=false,yaw=0,pitch=-.023,phase=0,zoom=false,control='',next='',t0=0,flash=0,ac,radio=false,voice,prev=[],drag=false,lit=true
cam.position.set(0,1.595,2.05)
function message(s){hint.textContent=s;hint.hidden=false;flash=performance.now()+3500}
function audio(){
 if(!ac){
 ac=new AudioContext()
 for(let f of [45,67,90.2])tone(f,.025)
 const buf=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate),v=buf.getChannelData(0)
 for(let i=1;i<v.length;i++)v[i]=v[i-1]*.979+(Math.random()-.5)*.012
 const n=ac.createBufferSource();n.buffer=buf;n.loop=true;n.connect(ac.destination);n.start()
 }
 ac.resume().catch(()=>{})
}
function tone(f,a,len){let o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.frequency.value=f;o.connect(g);g.connect(ac.destination);g.gain.value=a;o.start();if(len){g.gain.exponentialRampToValueAtTime(.00001,t+len);o.stop(t+len)}}
function toggle(){if(!art.hidden){art.hidden=true;return}
 mark.visible=false;playing=!playing;menu.hidden=playing;$('dot').hidden=!playing;cue.hidden=hint.hidden=true;keys.clear();touches.clear();zoom=drag=false;document.body.classList.toggle('play',playing);$('pause').hidden=!playing||!navigator.maxTouchPoints
 if(playing){audio();message('Watchkeeper  ·  18 m below the Narrows')}else{document.exitPointerLock?.();ac?.suspend();go.textContent='A　 Resume'}}
go.onclick=toggle;$('pause').onclick=toggle
$('art').onclick=e=>{e.preventDefault();art.hidden=false};$('back').onclick=()=>art.hidden=true
function use(){
 if(!playing||!control)return
 tone(185,.087,.095)
 if(control==='Hatch'){message('Lock 02  ·  Pressure unequal. Outer passage sealed.');tone(88,.099,.84)}
 if(control==='Wireless'){radio=!radio;message(radio?'Listening  ·  Channel 7':'Wireless off');next=0}
 if(control==='Desk lamp'){lit=!lit;deskLight.visible=lit;jade.emissive.set(lit?0x016633:0);glowLamp.color.set(lit?0xffe19a:0x57442d)}
 if(control==='Valve bank')message('Trim tanks balanced  ·  Depth holding at 18 m')
 if(control==='Chart')message('Survey 04   /   The Narrows   ·   The route ends at Lock 02.')
 if(control==='Glass'){tone(710,.1,2.4);tone(711,.074,2);message('Hydrophone  ·  Sounding sent');setTimeout(()=>{if(playing)tone(704,.052,1.4)},1380)}
}
cue.onclick=use
onkeydown=e=>{if(e.repeat)return;keys.add(e.code)
 if(e.code==='Escape'||e.code==='KeyP'){if(playing||!art.hidden)toggle()}
 else if(!playing&&e.code==='KeyY')art.hidden=!art.hidden
 else if(!playing&&['Enter','Space'].includes(e.code)){e.preventDefault();toggle()}
 else if(e.code==='KeyE'||e.code==='Space')use()}
onkeyup=e=>keys.delete(e.code)
document.onvisibilitychange=()=>{if(document.hidden&&playing)toggle()}
onblur=()=>{keys.clear();drag=zoom=false;touches.clear()}
r.domElement.onpointerdown=e=>{if(!playing)return
 if(e.pointerType==='touch'){touches.set(e.pointerId,{x:e.clientX,y:e.clientY,u:0,v:0,left:e.clientX<innerWidth/2});return}
 if(e.button===2)zoom=true;else if(document.pointerLockElement)use();else{drag=true;r.domElement.requestPointerLock?.()?.catch(()=>{})}}
document.onpointerlockchange=()=>document.body.classList.toggle('lock',!!document.pointerLockElement)
oncontextmenu=e=>e.preventDefault()
onpointerup=onpointercancel=e=>{drag=zoom=false;touches.delete(e.pointerId)}
onpointermove=e=>{if(!playing)return
 let a=touches.get(e.pointerId)
 if(a){a.u=(e.clientX-a.x)/60;a.v=(e.clientY-a.y)/60;if(!a.left){yaw-=a.u*.31;pitch-=a.v*.31;a.x=e.clientX;a.y=e.clientY}return}
 if(document.pointerLockElement||drag){yaw-=e.movementX*.0022;pitch-=e.movementY*.0022}}
const clamp=(x,a,b)=>max(a,min(x,b)),dead=x=>Math.sign(x)*max(0,(abs(x)-.155)/.845)**1.4
const solids=[[-3.2,-1.86,-2.19,1.044],[1.87,3.2,-2.16,1.034],[1.214,2.32,-1.05,.072],[-3.2,-1.227,2.509,3.7],[1.227,3.2,2.509,3.7],[-.729,.729,2.605,3.7]]
function legal(x,z){return !solids.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d)}
function frame(ms){
 let dt=min(.085,(ms-t0)/1000),t=ms/1000;t0=ms;clock.value=t;swim(clock.life=(clock.life||0)+min(.12,dt))
 const pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean),btn=i=>pad?.buttons[i]?.pressed,edge=i=>btn(i)&&!prev[i],axis=i=>dead(pad?.axes[i]||0)
 if(!playing&&edge(3))art.hidden=!art.hidden
 if(!art.hidden&&(edge(1)||edge(0)))art.hidden=true
 else if(edge(9)||(!playing&&edge(0)&&!go.disabled)||playing&&edge(1))toggle()
 else if(playing&&edge(0))use()
 prev=pad?.buttons.map(b=>b.pressed)||[]
 if(playing){
 let k=s=>+keys.has(s),focus=zoom||btn(6)||k('KeyF')
 let a=axis(0)+k('KeyD')-k('KeyA'),b=axis(1)+k('KeyS')-k('KeyW')
 for(let p of touches.values())if(p.left){a+=p.u;b+=p.v}
 yaw-=(axis(2)+k('ArrowRight')-k('ArrowLeft'))*dt*(focus?.69:2.09)
 pitch-=(axis(3)+k('ArrowDown')-k('ArrowUp'))*dt*(focus?.54:1.49)
 pitch=clamp(pitch,-1.493,1.493)
 let l=Math.hypot(a,b),step=dt*(focus?.58:1.55)/max(1,l),p=cam.position
 let x=clamp(p.x+(a*cos(yaw)+b*sin(yaw))*step,-2.633,2.633),z=clamp(p.z+(b*cos(yaw)-a*sin(yaw))*step,-2.433,3.007)
 if(legal(x,p.z))p.x=x;if(legal(p.x,z))p.z=z
 phase+=dt*min(1,l)*8
 p.y=1.595+sin(phase)*.012*min(1,l)
 cam.fov+=((focus?29:58)-cam.fov)*min(1,dt*10);cam.updateProjectionMatrix()
 if(ms>flash)hint.hidden=true
 if(radio&&ms>next){next=ms+570;tone([220,330,440,493.88,293.66,370,329.63,246.94][Math.floor(t*1.74)%8],.045,2.23)}
 }
 cam.rotation.set(pitch,yaw,0,'YXZ')
 if(playing){let dir=cam.getWorldDirection(new V),best=.795;control='';mark.visible=false
 for(let [name,x,y,z,d] of [['Hatch',0,1.34,3.1,2.15],['Wireless',2.56,1.05,-1.49,1.79],['Desk lamp',2.81,1.23,-.579,1.89],['Chart',2.449,.85,-.558,1.87],['Valve bank',2.829,1.455,2.116,1.5],['Glass',0,1.81,-3,1.97]]){
 let v=new V(x,y,z).sub(cam.position);if(v.length()>d)continue;let score=dir.dot(v.normalize());if(score>best&&score>(['Glass','Hatch'].includes(name)?.795:.977)){control=name;best=score;mark.position.set(x,y,z).lerp(cam.position,.1);mark.visible=true}}
 cue.hidden=!control;if(control)cue.textContent=(pad?'A':navigator.maxTouchPoints?'Tap':'E')+'　'+({'Valve bank':'Check trim valves',Glass:'Send a ping',Wireless:radio?'Silence wireless':'Tune wireless',Hatch:'Try hatch',Chart:'Read chart','Desk lamp':lit?'Switch lamp off':'Switch lamp on'}[control])
 }
 r.render(scene,cam);requestAnimationFrame(frame)
}
r.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();message('Reconnecting to the cabin…')})
r.domElement.addEventListener('webglcontextrestored',()=>{hint.hidden=true})
go.textContent='A　 Stand watch';go.disabled=false
requestAnimationFrame(frame)
