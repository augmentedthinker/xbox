// Sounding / open water. Two draws: one Mobula and one instanced shoal.
export function life(T,scene) {
  const time={value:0}, {sin,cos,PI,pow,exp,sqrt,abs}=Math;
  const tau=PI*2, bell=(x)=>exp(-x*x);
  // Sweep the two faces of a foil, meeting at the leading and trailing edges.
  // +z points toward the mouth.  Four channels paint back, belly, markings, eye.
  const verts=[], paints=[], indices=[];
  function strip(N,M,sample) {
    const start=verts.length/3;
    for(let i=0;i<=N;i++) for(let j=0;j<=M;j++) {
      const p=sample(i/N,j/M);
      let k=verts.length/3;
      verts.push(...p.slice(0,3)); paints.push(...p.slice(3));
      if(i&&j) indices.push(k-M-2,k-1,k,k,k-M-1,k-M-2);
    }
  }
  function meshData() {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    g.setAttribute('pigment',new T.Float32BufferAttribute(paints,4));
    g.setIndex(indices);
    g.computeVertexNormals();
    verts.length=paints.length=indices.length=0;
    return g;
  }
  function line(a) {
    return u=>{
      let i=0;
      while(i+2<a.length && u>a[i+1][0]) i++;
      const l=a[i],r=a[i+1],pre=a[i-1]||l,nxt=a[i+2]||r;
      const h=r[0]-l[0],f=(u-l[0])/h;
      return l[1]+(r[1]-l[1])*f*f*(3-2*f)+
        h*f*(1-f)*((1-f)*(r[1]-pre[1])/(r[0]-pre[0])-f*(nxt[1]-l[1])/(nxt[0]-l[0]));
    }
  }
  const lead=line([[0,.445],[.12,.45],[.18,.44],[.235,.36],[.33,.29],[.58,.14],[.81,-.037],[.97,-.171],[1,-.2]]);
  const trail=line([[0,-.58],[.13,-.54],[.23,-.478],[.37,-.45],[.64,-.35],[.82,-.265],[.965,-.225],[1,-.2]]);
  strip(112,56,(s,t)=>{
    const x=s*2-1,u=abs(x),w=(1-cos(t*tau))*.5,f=sin(t*tau);
    const z=lead(u)*(1-w)+trail(u)*w,
          y=(.039*bell(x*2)+.02)*sin(PI*w) + .11*pow(u,6) +
          (.114*bell(u*4)+.047*(1-u))*f*(1.22-w*.59);
    const collar=bell((z-.29+u*.29+u*u*.94)*20)*bell((u-.27)*6);
    const marking=.55*collar+.9*bell((w-.028)*33)*bell((u-.53)*5) +.8*bell((w-.974)*62);
    return [x*1.2,y,z,1,f<0?.62+.35*bell(u*5):0,marking,0];
  });
  for(const sign of [-1,1]){
    // Curled cephalic lobes on each side of the feeding slit.
    strip(23,18,(s,t)=>{
      const a=t*tau,r=.064*(1-s*.82);
      return [sign*(.174+.068*sin(s*PI*.87)+r*cos(a)),.009-.096*sin(s*PI*.65)+r*(sin(a)*.57+sign*cos(a)*s),.363+s*.303,1,0,.34*s,0];
    });
    for(let e=0;e<3;e++) strip(12,10,(s,t)=>{
      const r=[.046,.022,.014][e], a=t*tau;
      return [sign*(.207+[0,.034,.04][e]+r*cos(s*PI)), .014+r*sin(s*PI)*sin(a),
        .385+[0,.018,.023][e]+r*sin(s*PI)*cos(a),e===0?1:.05,0,0,e===1?1:0];
    });
    strip(14,8,(s,t)=>[sign*(.079+s*.098),-.013+.013*sin(t*tau),-.396-s*.054-(1-s*s)*.23*(1-cos(t*tau))*.5,1,.1,0,0]);
  }
  strip(18,10,(s,t)=>[(.15-s*.3),-.022+.009*sin(t*tau)*sin(s*PI),.448+.002*cos(t*tau)+.004*pow(2*s-1,2),0,0,0,0]);
  strip(14,12,(s,t)=>[.024*cos(t*tau)*(1-s),.068+s*.114,-.36-.186*s+sin(t*tau)*.118*(1-s),1,0,.1,0]);
  strip(44,9,(s,t)=>{
    const r=.029*exp(-s*14)+.009-.005*s;
    return [r*cos(t*tau),.013+r*sin(t*tau)-s*.086,-.445-s*1.16,1,0,0,0];
  });
  const vary=`
    uniform float sec;
    varying vec3 nrm,eye,xyz;
    varying vec4 paint;
  `;
  function material(vert,frag){
    return new T.ShaderMaterial({
      uniforms:{sec:time},side:T.DoubleSide,toneMapped:false,fog:false,
      vertexShader:vary+`
        attribute vec4 pigment;
        void main(){
          paint=pigment;
          vec3 p=position,n=normal;
          `+vert+`
          xyz=p;
          nrm=mat3(modelMatrix)*n;
          vec4 wp=modelMatrix*vec4(p,1.);
          eye=cameraPosition-wp.xyz;
          gl_Position=projectionMatrix*viewMatrix*wp;
        }
      `,
      fragmentShader:vary+`
        void main(){
          vec3 v=normalize(eye),n=normalize(nrm);
          if(dot(v,n)<0.)n=-n;
          float rim=1.-abs(dot(n,v));
          vec3 glint=normalize(vec3(-.6,1.,.25)+v);
          `+frag+`
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }
      `
    });
  }
  const manta=new T.Mesh(meshData(),material(`
    float span=abs(p.x)/1.2, q=sec*1.68-2.44*span+p.z*2.25-.15;
    float bend=.59*sin(q)*span*span;
    n.x-=sign(p.x)*.49*span*(2.*sin(q)-2.44*span*cos(q))*n.y;
    n.z-=1.33*cos(q)*span*span*n.y;
    p.y+=bend;
    p.x*=1.-.132*span*span*sin(q)*sin(q);
    float tail=max(0.,-p.z-.5);
    p.x+=sin(sec*1.26-4.*tail)*tail*tail*.121;
    p.y+=.064*tail*sin(sec*1.68-4.*tail);
  `,`
    float frost=sin(xyz.x*11.+xyz.z*4.+sec*.64)*sin(xyz.z*17.+xyz.y*8.-sec*.5);
    vec3 c=vec3(.002,.012,.023)*(.3+paint.x);
    c+=(vec3(.125,.29,.31)*paint.y+vec3(.05,.185,.206)*paint.z)*(.56+.32*n.y);
    // Ventral gill slits in matched, gently bowed rows.
    float ax=abs(xyz.x);
    float rows=xyz.z+ax*ax*1.5;
    float band=smoothstep(.045,.075,ax)*(1.-smoothstep(.15,.18,ax))
      *smoothstep(-.015,.01,rows)*(1.-smoothstep(.237,.25,rows));
    float slits=band*smoothstep(.4,.9,sin(126.*rows));
    vec2 tile=vec2(ax,xyz.z)*29.;
    float seed=fract(sin(dot(floor(tile),vec2(13.43,57.19)))*34455.);
    float freckle=(1.-smoothstep(.065,.27,length(fract(tile)-.5)))*step(.78,seed);
    c*=1.-.65*paint.y*max(slits,freckle*(1.-smoothstep(.21,.35,ax)));
    c+=vec3(.01,.073,.097)*(max(0.,n.y)*(.83+.31*frost)+.72*pow(rim,3.));
    c+=vec3(.52,.9,.92)*pow(max(dot(glint,n),0.),48.)*.54;
    c+=vec3(.37,.22,.03)*paint.w;
    c=mix(c,vec3(.002,.27,.35),.027*max(0.,length(eye)-4.));
  `));
  scene.add(manta);
  // Fusiform silver fish, forked tails. The body wave becomes strongest aft.
  strip(10,7,(s,t)=>{
    const r=pow(sin(PI*s),.62)*(.21-.145*s),a=t*tau;
    return [.42-.8*s,r*sin(a),.63*r*cos(a),1,sin(a),0,0];
  });
  strip(3,3,(s,t)=>[-.32-.22*s-abs(.5-t)*s*.19,(.05+.318*s)*(t-.5),0,.3,0,0,0]);
  const fishMat=material(`
    float id=float(gl_InstanceID),phase=sec+id*123.45;
    p.z+=max(.0,.36-p.x)*.135*sin(sec*10.+p.x*4.+phase*.19);
    n.z+=.33*sin(sec*4.+phase);
    p=(instanceMatrix*vec4(p,1.)).xyz;
    p.z+=.29*sin(.79*p.x+sec*.72);
    p.y+=.26*sin(p.x*1.38+sec*.36)+.10*cos(phase);
  `,`
    float pale=.35-.3*paint.y;
    vec3 c=vec3(.005,.142,.20)+vec3(.31,.47,.49)*(pale*paint.x);
    c+=vec3(.68,1.,1.)*pow(max(dot(glint,n),0.),6.);
    c=mix(c,vec3(.003,.29,.4),min(.73,length(eye)*.027));
  `);
  const school=new T.InstancedMesh(meshData(),fishMat,180),mat=new T.Matrix4();
  school.frustumCulled=false;
  const seed=i=>{let x=sin(i*12.978+4.21)*34457.1;return x-Math.floor(x)};
  for(let i=0;i<school.count;i++){
    let x=seed(i)*2-1, r=sqrt(1-x*x), size=.082+seed(i+197)*.126;
    mat.makeScale(size,size,size);
    mat.setPosition(x*4.1,.93+(seed(i+413)-.5)*r*.98+sin(3*x)*.24,-8.4+(seed(i+560)-.5)*3.65);
    school.setMatrixAt(i,mat);
  }
  scene.add(school);
  function tick(t) {
    time.value=t;
    const a=.35-.227*t;
    manta.position.set(2.85*sin(a),2.42+.243*sin(a)+.152*sin(2*a+1.4)+.068*cos(t*1.68),-7.45+1.5*cos(a));
    manta.rotation.set(-.115*sin(2*a+.33),Math.atan2(-2.85*cos(a),1.5*sin(a)),.274*cos(a-.7)+.14*sin(t*.78)+.115,'YXZ');
    school.position.x=((t*.48+10.5)%21)-10.5;
  }
  tick(0);
  return tick;
}
