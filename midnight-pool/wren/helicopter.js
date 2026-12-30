// Wren • Midnight Pool. Local +Z is the nose. All fixed pieces batch by finish.
export function createHelicopter(T,{metalTextureUrl}={}){
  const {sin,cos}=Math;
  const group=new T.Group(), ship=new T.Group();
  group.add(ship); group.name='Night flight';
  const V=(...a)=>new T.Vector3(...a),UP=V(0,1,0), PI=Math.PI;
  const standard=(color,opts={})=>new T.MeshStandardMaterial({color,roughness:.56,metalness:.28,...opts});
  const basic=(color,opts={})=>new T.MeshBasicMaterial({color,...opts});
  const tex=metalTextureUrl?new T.TextureLoader().load(metalTextureUrl):null;
  if(tex){tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping}
  const hull=standard(0xb8c7d3,{map:tex,emissive:0x0a131e,roughness:.4});
  const frame=standard(0x536474,{emissive:0x0c1420,metalness:.42});
  const black=standard(0x121923,{emissive:0x04060a});
  const glass=standard(0x20425c,{side:T.DoubleSide,roughness:.17,transparent:true,opacity:.48,depthWrite:false,emissive:0x09223b});
  glass.forceSinglePass=true;
  const amber=basic(0xffad53),ice=basic(0xc7f4ff),red=basic(0xff2028),green=basic(0x1bffb4);
  const batches=new Map();
  function add(g,m,x=0,y=0,z=0,rot){
    if(rot)g.applyQuaternion(rot);
    g.translate(x,y,z);
    if(!batches.has(m))batches.set(m,[]);
    batches.get(m).push(g.index?g.toNonIndexed():g);
  }
  function flush(parent){
    for(const [mat,parts] of batches){
      const g=new T.BufferGeometry();
      for(const key of ['position','normal','uv']){
        const n=parts.reduce((sum,p)=>sum+p.attributes[key].array.length,0);
        const buf=new Float32Array(n);let at=0;
        for(const p of parts){let a=p.attributes[key].array;buf.set(a,at);at+=a.length}
        g.setAttribute(key,new T.BufferAttribute(buf,key==='uv'?2:3));
      }
      parent.add(new T.Mesh(g,mat));
    }
    batches.clear();
  }
  const box=(m,x,y,z,w,h,d)=>add(new T.BoxGeometry(w,h,d),m,x,y,z);
  const ball=(m,x,y,z,w,h,d,n=10)=>add(new T.SphereGeometry(1,n,6).scale(w,h,d),m,x,y,z);
  function rod(m,a,b,r,end=r,n=6){
    const start=V(...a),tip=V(...b),axis=tip.clone().sub(start);
    const mid=tip.add(start).multiplyScalar(.5);
    add(new T.CylinderGeometry(end,r,axis.length(),n),m,mid.x,mid.y,mid.z,new T.Quaternion().setFromUnitVectors(UP,axis.normalize()));
  }
  function pane(a,b,c,d){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));
    g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1],2));g.computeVertexNormals();add(g,glass);
    rod(frame,a,b,.035);rod(frame,b,c,.034);rod(frame,c,d,.034);rod(frame,d,a,.035);
  }
  // Cabin, belly, upper fairing, gear case and long rising tail.
  ball(hull,0,.03,-.47,1.04,.96,1.94,16);
  ball(hull,0,-.37,.68,1.02,.62,1.68,16);
  ball(hull,0,.72,.19,.93,.27,1.3,12);
  ball(frame,0,.96,-.22,.52,.36,.8);
  rod(hull,[0,.13,-1.48],[0,.65,-6.15],.55,.12,10);
  rod(frame,[0,.56,-5.9],[0,1.96,-6.54],.27,.1,5);
  box(frame,0,.77,-5.35,1.98,.075,.41);
  box(amber,0,1.77,-6.45,.21,.05,.22);
  for(const s of [-1,1]){
    const nav=s>0?red:green;
    rod(hull,[s*.57,.78,.56],[s*.57,.86,-1.52],.29,.22,10);
    rod(black,[s*.57,.78,.59],[s*.57,.78,.65],.23,.23,10);
    rod(frame,[s*.52,.82,-1.15],[s*.72,.85,-1.86],.19,.17);
    rod(black,[s*.72,.85,-1.87],[s*.72,.85,-1.90],.145);
    // Curved front glazing, side doors, amber instrument sill and pilot.
    const a=[0,-.1,2.26],b=[s*.78,-.1,1.8],c=[s*.66,.76,1.12],d=[0,.84,1.43];
    pane(a,b,c,d);pane(b,[s*1.04,-.08,.39],[s*.9,.73,.36],c);
    pane([s*1.065,-.09,.24],[s*1.04,-.09,-.94],[s*.87,.59,-.95],[s*.92,.59,.24]);
    ball(black,s*.42,.37,1.42,.165,.191,.17,8);
    ball(black,s*.42,.1,1.35,.26,.3,.2,8);
    box(amber,s*.43,.11,1.76,.32,.026,.056);
    box(ice,s*.32,.15,1.73,.07,.025,.04);
    rod(frame,[s*1.045,-.22,.17],[s*1.045,-.22,-.13],.026);
    rod(frame,[s*1.01,-.32,.43],[s*1.01,-.32,-.98],.022);
    rod(black,[s*.93,-.18,-1.07],[s*.76,-.18,-1.6],.09);
    for(let j=0;j<5;j++)box(frame,s*.936,.18,-1.08-j*.07,.034,.27,.027);
    for(const z of [-.98,.92])rod(frame,[s*.71,-.6,z],[s*1.1,-1.25,z],.054);
    rod(frame,[s*1.1,-1.25,-1.83],[s*1.1,-1.25,1.61],.074);
    rod(frame,[s*1.1,-1.25,1.61],[s*1.1,-1.03,2.04],.074,.052);
    box(frame,s*1.01,-.22,-.45,.48,.08,.24);
    ball(nav,s*1.25,-.19,-.45,.09,.075,.085,8);
    ball(nav,s*.97,.8,-5.35,.067,.058,.09,8);
  }
  rod(frame,[0,1.06,-.16],[0,1.64,-.16],.098);
  ball(frame,0,1.57,-.16,.32,.12,.32);
  rod(black,[0,-.74,-1.2],[0,-1.13,-1.45],.03,.01);
  ball(frame,0,-.71,1.63,.26,.24,.27);
  flush(ship);
  const rotor=new T.Group(),tail=new T.Group();
  rotor.position.set(0,1.59,-.16);tail.position.set(.23,1.21,-6.19);
  tail.rotation.z=-PI/2;ship.add(rotor,tail);
  for(let i=0;i<4;i++){
    const a=i*PI/2;
    add(new T.BoxGeometry(.178,.036,5.25).translate(0,0,2.84).rotateY(a),frame);
    add(new T.BoxGeometry(.181,.039,.27).translate(0,0,5.29).rotateY(a),ice);
  }
  flush(rotor);
  for(let i=0;i<3;i++)add(new T.BoxGeometry(.106,.055,.86).translate(0,0,.44).rotateY(i*2*PI/3),frame);
  flush(tail);
  const disc=new T.Mesh(new T.RingGeometry(.58,5.45,48),basic(0xa2bace,{transparent:true,opacity:.083,side:T.DoubleSide,depthWrite:false}));
  disc.rotation.x=PI/2;rotor.add(disc);
  const beacon=new T.Mesh(new T.SphereGeometry(.108,8,5),red);
  beacon.position.set(0,1.16,-.98);ship.add(beacon);
  const lens=new T.Mesh(new T.SphereGeometry(.196,10,6),ice);
  ship.add(lens);
  function glow(color,size,x,y,z){
    const mat=new T.ShaderMaterial({uniforms:{tint:{value:new T.Color(color)},level:{value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:'varying vec2 v;void main(){v=uv-.5;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy;gl_Position=projectionMatrix*p;}',
      fragmentShader:'uniform vec3 tint;uniform float level;varying vec2 v;void main(){float a=max(0.,1.-length(v)*2.);gl_FragColor=vec4(tint,level*a*a*a);}'});
    const g=new T.Mesh(new T.PlaneGeometry(size,size),mat);g.position.set(x,y,z);ship.add(g);return g;
  }
  const dazzle=glow(0xd8f7ff,2.1,0,0,0),flash=glow(0xff1105,1.45,0,1.16,-.98);
  glow(0xff150b,.76,1.28,-.19,-.45);glow(0x00ff98,.76,-1.28,-.19,-.45);
  const cone=new T.Mesh(new T.CylinderGeometry(1,.085,1,28,1,true).translate(0,.5,0),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.BackSide,blending:T.AdditiveBlending,
    vertexShader:'varying float h;varying vec3 n;varying vec3 eye;void main(){h=position.y;n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);eye=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader:'varying float h;varying vec3 n;varying vec3 eye;void main(){float d=abs(dot(normalize(n),normalize(eye)));float a=(.048+.42*exp(-5.*h))*smoothstep(0.,.45,d)*(1.-smoothstep(.85,1.,h));gl_FragColor=vec4(.58,.81,1.,a);}'}));
  const splash=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){float r=dot(v,v);gl_FragColor=vec4(.54,.85,1.,.58*exp(-19.*r)*(1.-smoothstep(.17,.25,r)));}'}));
  splash.material.forceSinglePass=true;
  splash.rotation.x=-PI/2;group.add(cone,splash);
  const origin=V(),target=V(),direction=V(),dest=V(),local=V();
  let mode='hover',power=1,angle=0,first=true;
  ship.position.set(0,2.2,-8.2);
  function update(dt,t,state={}){
    mode=state.mode||'hover';
    const hover=mode==='hover',p=state.playerPos||V(),u=t*.262;
    if(hover)dest.set(.55*sin(t*.52),2.2+.12*sin(t*1.67),-8.2+.28*cos(t*.56));
    else dest.set(13.5*sin(u),5.22+1.71*sin(u*2+.5),-12.5+5.35*cos(u));
    ship.position.lerp(dest,first?1:1-Math.exp(-dt*1.42));first=false;
    const pos=ship.position;
    ship.rotation.set(.04+.02*sin(t*1.6),Math.atan2(-pos.x,-pos.z)+(hover?-.38:.29*cos(u)),.04*sin(t*1.25)+(hover?0:.09*sin(u)),'YXZ');
    angle=(angle+dt*30.8)%(2*PI);rotor.rotation.y=angle;tail.rotation.y=-angle*5;
    const strobe=t%1.15;
    beacon.visible=flash.visible=strobe<.09||(strobe>.16&&strobe<.22);
    const locked=state.searchlightLocked||hover;
    const tx=locked?p.x:5.3*sin(t*.94),tz=locked?p.z:2.55*sin(t*.55);
    dest.set(tx,Math.abs(tx)>6||tz>3.5?.145:.036,tz);
    target.lerp(dest,1-Math.exp(-dt*5.4));
    origin.set(0,-.71,1.63).applyQuaternion(ship.quaternion).add(pos);
    direction.subVectors(target,origin);
    const len=Math.max(.1,direction.length()),width=.14*len;
    direction.normalize();origin.addScaledVector(direction,.21);
    local.copy(origin).sub(pos).applyQuaternion(ship.quaternion.clone().invert());
    lens.position.copy(local);dazzle.position.copy(local);
    cone.position.copy(origin);cone.scale.set(width,Math.max(.1,len-.21),width);
    cone.quaternion.setFromUnitVectors(UP,direction);
    splash.position.copy(target);splash.scale.set(width*1.18,width*1.58,1);
    splash.rotation.z=Math.atan2(direction.x,-direction.z);
    power=Math.min(1,8.35/Math.max(1,pos.length()));
    dazzle.material.uniforms.level.value=locked?1.45:.82;
  }
  return {group,update,getWorldPosition:v=>v.copy(ship.position),getSearchlightOrigin:v=>v.copy(origin),
    getSearchlightTarget:v=>v.copy(target),getRotorIntensity:()=>power,getMode:()=>mode};
}
