// 川音と鳥の短い鳴き声。端末内で合成し、起動時は必ず無音。
'use strict';
let audio,birds;
const sound=$('sound');
sound.onclick=async()=>{
  sound.disabled=true;
  try{
    if(audio){
      clearInterval(birds);
      const a=audio;
      a.master.gain.setTargetAtTime(0,a.currentTime,.055);
      setTimeout(()=>a.close(),360);
      audio=null;sound.textContent='環境音 OFF';sound.classList.toggle('on',false);return
    }
    const a=audio=new AudioContext();
    await a.resume();
    const main=a.master=a.createGain();
    main.connect(a.destination);main.gain.value=0;
    main.gain.setTargetAtTime(.16,a.currentTime,.6);
    const buffer=a.createBuffer(1,a.sampleRate*9,a.sampleRate);
    const samples=buffer.getChannelData(0);
    for(let j=0;j<samples.length;j++)samples[j]=Math.random()*2-1;
    const flow=a.createBufferSource(),filter=a.createBiquadFilter();
    flow.buffer=buffer;flow.loop=true;
    filter.type='lowpass';filter.frequency.value=850;
    const swell=a.createOscillator(),depth=a.createGain();
    swell.frequency.value=.12;depth.gain.value=135;
    swell.connect(depth).connect(filter.frequency);swell.start();
    flow.connect(filter).connect(main);flow.start();
    birds=setInterval(()=>{
      if(skyMode==='night'||Math.random()<.4)return;
      for(let j=0;j<2;j++){
        const v=a.createOscillator(),g=a.createGain(),start=a.currentTime+j*.18;
        v.frequency.setValueAtTime(1850+Math.random()*600,start);
        v.frequency.exponentialRampToValueAtTime(3380,start+.06);
        v.frequency.exponentialRampToValueAtTime(2350,start+.14);
        g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(.031,start+.03);
        g.gain.linearRampToValueAtTime(0,start+.14);
        v.connect(g).connect(main);v.start(start);v.stop(start+.15)
      }
    },9400);
    sound.textContent='環境音 ON';sound.classList.toggle('on',true)
  }catch{
    audio?.close();audio=null;sound.textContent='環境音 利用不可'
  }finally{sound.disabled=false}
}
