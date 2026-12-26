/* 两种形态共用播放总线，按形态区分采样缓存。原始音频只解码一次，音量和静音走游戏总线。 */
window.S2Sound = (() => {
  const buffers=new Map(), playing=new Set();
  let generation=0;
  function decode(id) {
    const bank=typeof id==='string'?MaskAudio:S2_DATA;
    if (!buffers.has(id)) {
      const bytes=Uint8Array.from(atob(bank.sounds[id]),ch=>ch.charCodeAt(0));
      buffers.set(id,ac().decodeAudioData(bytes.buffer).catch(()=>{buffers.delete(id);return null}));
    }
    return buffers.get(id);
  }
  function warm(){
    if(typeof ac!=='function'||!(settings.sfx>0))return;
    for(const id of Object.keys(S2_DATA.sounds))decode(+id);
  }
  function stop(){
    generation++;
    for(const node of playing){try{node.stop()}catch{}}
    playing.clear();
  }
  function muted(){return typeof ac!=='function'||sfxMuted||!(settings.sfx>0)}
  async function play(id,delay=0,event=null){
    const bank=event?MaskAudio:S2_DATA;
    if(muted()||!bank.sounds[id])return;
    const token=generation,ctx=ac(),due=ctx.currentTime+delay;
    const data=await decode(event?String(id):id);
    if(!data||token!==generation||muted())return;
    const info=event||S2_DATA.soundInfo[id],gain=ctx.createGain(),node=ctx.createBufferSource();
    const start=Math.max(ctx.currentTime,due);
    const length=Math.min(info.duration,data.duration-info.skip);
    if(length<=0)return;
    node.buffer=data;
    node.connect(gain);gain.connect(sfxBus());
    const level=.13;
    gain.gain.setValueAtTime(level,start);
    for(const [t,v] of info.envelope)gain.gain.linearRampToValueAtTime(level*v,start+t);
    node.onended=()=>{playing.delete(node);node.disconnect();gain.disconnect()};
    playing.add(node);
    node.start(start,info.skip,length);
  }
  // 独立合成的神威虚化声：空灵泛音与轻微颤动，无吸入声采样。
  function phase(){
    if(muted())return;
    const ctx=ac(),t=ctx.currentTime,d=3,master=ctx.createGain();
    master.gain.setValueAtTime(0.0001,t);
    master.gain.exponentialRampToValueAtTime(.075,t+.09);
    master.gain.setValueAtTime(.055,t+d*.78);
    master.gain.exponentialRampToValueAtTime(.0001,t+d);
    master.connect(sfxBus());
    let remaining=3;
    for(const [i,hz] of [523.25,783.99,1046.5].entries()){
      const osc=ctx.createOscillator(),voice=ctx.createGain();
      osc.type='sine';
      osc.frequency.setValueAtTime(hz*(1-i*.004),t);
      osc.frequency.exponentialRampToValueAtTime(hz*1.018,t+.22);
      osc.frequency.exponentialRampToValueAtTime(hz*.997,t+d);
      voice.gain.setValueAtTime(.42/(i+1),t);
      osc.connect(voice);voice.connect(master);
      playing.add(osc);
      osc.onended=()=>{
        playing.delete(osc);osc.disconnect();voice.disconnect();
        if(--remaining===0)master.disconnect();
      };
      osc.start(t);osc.stop(t+d+.01);
    }
  }
  function cue(label){
    stop();
    if(muted())return;
    if(!window.ObitoS2?.active()){
      if(typeof gojo==='undefined'||gojo?.key!=='obito'||!window.MaskAudio)return;
      if(label==='开场')for(const k of Object.keys(MaskAudio.sounds))decode(k);
      for(const e of MaskAudio.events[label]||[])play(e.id,e.offset/30,e);
      return;
    }
    const from=S2_DATA.labels[label];
    const end=Object.values(S2_DATA.labels).find(t=>t>from)??S2_DATA.frames.length;
    for(const [t,id] of S2_DATA.audio)if(t>=from&&t<end)play(id,(t-from)/30);
  }
  return {warm,stop,play,cue,phase};
})();
