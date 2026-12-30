// Midnight Pool • Xbox mix by Wren, Skylark. Generated location effects from Waterline.
// One directional HRTF source. Remaining cues use stereo gain and inexpensive filters.
export function createMidnightAudio(){
  'use strict';
  const root = new URL('.',import.meta.url);
  const clamp = (v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
  const smooth = v=>{v=clamp(v);return v*v*(3-2*v)};
  const {sin,cos,hypot,PI}=Math;
  let ctx, master, bank, active=false, muted=false, graph, pending;
  let cam={x:0,y:.44,z:.55,yaw:0,pitch:0,t:10}, last, lastStroke, lastDip, submerged, then, stride;
  function target(p,v,time=.025){
    p.setTargetAtTime(v,ctx.currentTime,time);
  }
  function gain(v,out){
    const g=ctx.createGain();g.gain.value=v;g.connect(out);return g;
  }
  function unlock(){
    try {
      if(!ctx){
        ctx=new AudioContext({latencyHint:'interactive'});
        const guard=ctx.createDynamicsCompressor();
        guard.threshold.value=-5;guard.knee.value=3;guard.ratio.value=12;
        guard.attack.value=.003;guard.release.value=.12;guard.connect(ctx.destination);
        master=gain(muted?0:.96,guard);
      }
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
      return true;
    } catch {return false}
  }
  async function load(){
    const clips={};
    // Small batches. The film is a separate media element and never decoded here.
    for(const pair of [['rotor','deep'],['dive','rise'],['tile','stroke']]){
      await Promise.all(pair.map(async k=>{
        const ctrl=new AbortController();
        const alarm=setTimeout(()=>ctrl.abort(),7000);
        try {
          const response=await fetch(new URL(k+'.mp3',root),{signal:ctrl.signal});
          if(!response.ok)throw Error(String(response.status));
          const b=await ctx.decodeAudioData(await response.arrayBuffer());
          clips[k]=b;
        } catch(e){console.warn('Pool audio layer unavailable',k,e.message)}
        finally{clearTimeout(alarm)}
      }));
    }
    // A smooth, periodic pump and a stereo rooftop breeze.
    const n=24000;
    for(const [name,count] of [['pump',1],['wind',2]]){
      const b=ctx.createBuffer(count,n,12000);
      for(let ch=0;ch<count;ch++){
        const d=b.getChannelData(ch);let lp=0;
        for(let i=0;i<n;i++){
          const a=i/n*PI*2;
          lp+=.18*(Math.random()-.5-lp);
          d[i]=name==='pump'?.05*(sin(a*118)+.38*sin(a*236)+.15*sin(a*472))*(1+.12*sin(a*5)):
            lp*(.7+.17*sin(a+ch))*Math.min(1,i/120,(n-1-i)/120);
        }
      }
      clips[name]=b;
    }
    if(!clips.rotor){
      const b=ctx.createBuffer(1,24000,12000),d=b.getChannelData(0);
      let noise=0;
      for(let i=0;i<d.length;i++){
        const phase=i/d.length*2*PI;
        noise+=.4*(Math.random()-.5-noise);
        d[i]=.045*sin(phase*146)+.02*sin(phase*2050)+noise*(.08+.55*(.5+.5*sin(phase*39))**4);
      }
      clips.rotor=b;
    }
    return clips;
  }
  function create(){
    const output=gain(0,master),air=gain(0,output),water=gain(0,output);
    const voices=new Set();
    function play(k,out,level,loop=true,offset=0,rate=1){
      if(!bank[k])return null;
      const s=ctx.createBufferSource();s.buffer=bank[k];s.loop=loop;s.playbackRate.value=rate;
      const volume=gain(level,out);
      s.connect(volume);
      s.start(0,offset%s.buffer.duration);
      voices.add(s);s.onended=()=>{voices.delete(s);s.disconnect();volume.disconnect()};
      return s;
    }
    function pan(out){
      const p=ctx.createStereoPanner();p.connect(out);return p;
    }
    const pilot=ctx.createPanner();
    pilot.panningModel='HRTF';pilot.distanceModel='inverse';pilot.refDistance=5;pilot.rolloffFactor=1;
    const rotorTone=ctx.createBiquadFilter();rotorTone.type='lowpass';rotorTone.frequency.value=18000;
    pilot.connect(rotorTone).connect(air);
    const low=ctx.createBiquadFilter();low.type='lowpass';low.frequency.value=235;low.Q.value=-3;
    low.connect(water);
    const through=gain(0,low);
    const rotor=play('rotor',pilot,1.48,true,cam.t);
    if(rotor){
      rotor.connect(through);
      for(const sign of [-1,1]){
        const tap=ctx.createDelay(.1),filter=ctx.createBiquadFilter(),p=pan(air);
        tap.delayTime.value=sign<0?.037:.054;filter.frequency.value=1600;p.pan.value=sign*.68;
        rotor.connect(tap).connect(filter).connect(gain(.073,p));
      }
    }
    play('deep',water,.77,true,cam.t);
    const wind=gain(0,air);play('wind',wind,1);
    const edges=[[-5.85,1.4,'tile',air,.95],[5.85,-2,'tile',air,.8],[-5.85,1.4,'pump',water,.75]]
      .map(([x,z,k,bus,amp],i)=>{
        const p=pan(bus),g=gain(0,p);play(k,g,amp,true,cam.t+3.1*i,i===1?.92:1);
        return {x,z,p,g}
      });
    let hand=1;
    function move(c){
      const {x,y,z,yaw,pitch,t}=c, a=smooth(t/5.4),b=smooth((t-5.8)/3.4);
      const dx=(c.hx??(-1.5+1.72*a+sin(t*1.08)*.075))-x;
      const dz=(c.hz??(17.5-6.9*a-1.45*b))-z;
      const dy=(c.hy??(3.2-1.82*a-.30*b+.055*sin(t*2.15)+.015*sin(t*4.8)))+.75-y;
      const sy=sin(yaw),cy=cos(yaw),cp=cos(pitch),sp=sin(pitch),front=dx*sy+dz*cy;
      // Head-relative coordinates leave the Web Audio listener untouched.
      target(pilot.positionX,dx*cy-dz*sy);
      target(pilot.positionY,dy*cp-front*sp);
      target(pilot.positionZ,-(front*cp+dy*sp));
      const distance=Math.max(4.5,hypot(dx,dy,dz));
      const dry=smooth(((c.clearance??y)+.04)/.08)*PI/2;
      target(rotorTone.frequency,320+17680*sin(dry),.02);
      if(rotor)target(rotor.playbackRate,.965+.055*clamp(c.power??.85),.16);
      target(air.gain,sin(dry),.013);target(water.gain,cos(dry),.013);
      target(through.gain,9.2/distance);
      target(wind.gain,(.045+1.4/distance)*(1+.15*sin(t*2.3)));
      for(const edge of edges){
        const ex=edge.x-x,ez=edge.z-z,d=Math.max(1,hypot(ex,ez));
        target(edge.p.pan,clamp((ex*cy-ez*sy)/d,-1,1));
        target(edge.g.gain,Math.min(1,1.8/d));
      }
    }
    move(cam);target(output.gain,1,.055);
    return {move,
      stroke(){
        const p=pan(air);p.pan.value=(hand*=-1)*.48;
        const s=play('stroke',p,.49,false,0,.93+Math.random()*.14);
        if(s)s.connect(gain(.48,low));
      },
      cross(wet){play(wet?'dive':'rise',output,wet?.53:1.05,false)},
      finish(){
        target(output.gain,0,.015);
        for(const s of voices)s.stop(ctx.currentTime+.08);
      }
    };
  }
  function start(){
    if(!unlock())return Promise.resolve(false);
    active=true;
    if(graph)return Promise.resolve(true);
    if(!pending)pending=load().then(data=>{bank=data;return data}).catch(()=>{pending=null;return null});
    return pending.then(data=>{
      if(!active||!data)return false;
      if(!graph){
        graph=create();last=cam;lastStroke=lastDip=-1;stride=0;then=-1;
        submerged=cam.y<0;
      }
      return true;
    });
  }
  function update(next){
    if(!next)return;
    cam={...cam,...next};
    if(!graph||!active)return;
    const now=ctx.currentTime;
    if(now-then<.016)return;
    then=now;
    if(!Number.isFinite(next.t))cam.t=10+now;
    graph.move(cam);
    const height=cam.clearance??cam.y;
    if((submerged&&height>.012)||(!submerged&&height<-.012)){
      submerged=!submerged;
      if(now-lastDip>.25){graph.cross(submerged);lastDip=now}
    }
    const delta=hypot(cam.x-last.x,cam.z-last.z);
    stride+=Math.min(.4,delta);
    if(delta>.001&&stride>.68&&now-lastStroke>.63){graph.stroke();lastStroke=now;stride=0}
    last=cam;
  }
  function stop(){active=false;if(graph)graph.finish();graph=null}
  function mute(value){muted=!!value;if(master)target(master.gain,muted?0:.96)}
  document.addEventListener('visibilitychange',()=>{
    if(!ctx)return;
    if(document.hidden)ctx.suspend().catch(()=>{});
    else if(active)unlock();
  });
  for(const k of ['pointerdown','keydown'])window.addEventListener(k,()=>{if(active)unlock()},{passive:true});
  window.addEventListener('pagehide',stop);
  return {
    unlock(){if(!active)start();else unlock()},
    setMuted:mute,isMuted:()=>muted,
    triggerBreach(wet){
      if(graph&&ctx.currentTime-lastDip>.25){
        submerged=!!wet;graph.cross(submerged);lastDip=ctx.currentTime;
      }
    },
    update(dt,{camY,headPos:p,headForward:f,heliPos:h,rotorIntensity}){
      if(!p||!f||!h)return;
      update({x:p.x,y:camY??p.y,z:-p.z,yaw:Math.atan2(f.x,-f.z),
        pitch:Math.atan2(f.y,Math.hypot(f.x,f.z)),hx:h.x,hy:h.y,hz:-h.z,power:rotorIntensity});
    },
    stop,get state(){return ctx?.state},get layers(){return bank?Object.keys(bank):[]}
  };
}
