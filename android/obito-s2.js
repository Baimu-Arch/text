/* BVN obito_s2 / 主时间轴第 2 帧。以游戏帧驱动，避免暂停时技能继续结算。 */
window.ObitoS2 = (() => {
  const id='obito_s2', cache=new Map();
  const chosen=()=>window.SKIN_SYSTEM?.effectiveEquipped('obito')===id;
  const active=()=>chosen() && !NETG.on && !brawl() && gojo?.key==='obito';
  const base={...CHARS.obito}, panel=PANEL.obito;
  const ambushRange=320;
  const skills={
    q:{name:'神威 · 穿透',cd:480,desc:'虚化 3 秒，可移动并避开伤害。'},
    e:{name:'火遁 · 豪火球',cd:240,desc:'320 像素内瞬移至敌后，跃起俯射火球。贴墙时从正面跃射，超出范围无法施放。5 段 × 26 点。'},
    f:{name:'地爆天星',cd:480,desc:'锁定前方目标，将目标拉入岩球，随后引爆。共 160 点。'},
    r:{name:'十尾 · 尾兽玉',cd:1800,desc:'召唤十尾蓄力，向前方释放尾兽玉，六段冲击后爆炸。'},
    atk:{name:'真面目 · 五连击',cd:12,desc:'连续出拳、踢击和神威收尾。空中使用跳踢。'},
    blink:base.skills.blink
  };
  function sync(){
    const on=chosen();
    Object.assign(CHARS.obito,on?{...base,name:'宇智波·带土',tag:'真面目 · 十尾',skills,
      passive:'神威穿透 · 空中普攻切换为跳踢。',win:{t:'十尾降临',s:'不重视同伴的人，连废物都不如！'},
      lose:{t:'梦醒',s:'现实越残酷，内心的空洞就越大。'}}:base);
    PANEL.obito=on?{...panel,passive:CHARS.obito.passive,...Object.fromEntries(Object.entries(skills).map(([k,v])=>[k,v.desc]))}:panel;
    actor=null;action=null;combo=0;expire=-1;last=-1;
    window.S2Sound?.stop();
    if(on){ load(); window.S2Sound?.warm(); }
  }
  function load(){
    if(cache.size||!window.S2_DATA)return;
    for(const [key,[data,mask]] of Object.entries(S2_DATA.pics)){
      const img=new Image();
      if(!mask)cache.set(+key,img);
      else{
        const alpha=new Image();
        const ready=()=>{
          if(!img.naturalWidth||!alpha.naturalWidth)return;
          const cv=document.createElement('canvas');cv.width=img.naturalWidth;cv.height=img.naturalHeight;
          const ctx=cv.getContext('2d');ctx.drawImage(img,0,0);ctx.globalCompositeOperation='destination-in';ctx.drawImage(alpha,0,0);
          cache.set(+key,cv);
        };
        img.onload=alpha.onload=ready;alpha.src='data:image/png;base64,'+mask;
      }
      img.src='data:image/'+(mask?'jpeg':'png')+';base64,'+data;
    }
  }
  function layers(c,list){
    for(const [k,a,b,d,e,x,y,alpha] of list){
      const im=cache.get(k);if(!im||!im.width)continue;
      c.save();c.globalAlpha*=Math.min(1,alpha);c.transform(a,b,d,e,x,y);c.drawImage(im,0,0);c.restore();
    }
  }
  function preview(c,w,h,skin){
    const s=Math.min(w/120,h/100);
    if(skin.id===id){
      load();
      const im=cache.get(452);
      if(im&&!im.width){im.addEventListener('load',()=>window.SKIN_UI?.refresh(),{once:true});return}
      c.save();c.translate(w/2,h*.9);c.scale(s,s);c.imageSmoothingEnabled=false;
      c.translate(0,-25);layers(c,S2_DATA.frames[0]);c.restore();
    }else{
      const im=OBITO_CHARACTER.atlases[0],m=OBITO_ANIM.frames[0];
      if(!im.naturalWidth){im.addEventListener("load",()=>window.SKIN_UI?.refresh(),{once:true});return}
      c.drawImage(im,m[5],m[6],m[2],m[3],w/2-m[2]*s/2,h*.9-m[3]*s,m[2]*s,m[3]*s);
    }
  }
  GameRoster.register('obito','宇智波·斑',[{id,char:'obito',name:'宇智波带土 · 真面目',series:'abyss',quality:'treasure',
    desc:'BVN 第二形态 · 五段体术与跳踢。Q 神威穿透 / E 豪火球 / F 地爆天星 / R 十尾·尾兽玉。主篇和训练场生效。'}],preview);
  let actor,action,combo=0,expire=-1,hp,last=-1;
  function reset(){
    actor=gojo;action=null;combo=0;expire=-1;hp=actor?.hp;last=-1;
  }
  const vanish=10, windup=16;
  function inRange(g,s){
    return !!s&&s.hp>0&&Math.hypot(s.x-g.x,s.y-g.y)<=ambushRange;
  }
  function portal(c,age){
    const out=age<vanish;
    const t=Math.max(0,Math.min(1,out?age/vanish:(age-vanish)/(windup-vanish)));
    const visibility=out?1-t:t;
    const fade=visibility*visibility*(3-2*visibility);
    c.save();c.translate(0,-38);
    c.save();c.globalAlpha*=fade;c.scale(.15+.85*fade,.65+.35*fade);
    c.translate(0,13);
    layers(c,S2_DATA.frames[out?Math.floor(t*8):45+Math.floor(t*4)]);
    c.restore();
    c.globalAlpha*=1-fade;
    c.scale(.78,1);
    const radius=28+26*(1-fade);
    c.fillStyle='#110e29cc';c.beginPath();c.arc(0,0,radius*.76,0,Math.PI*2);c.fill();
    c.lineCap='round';
    for(let k=0;k<6;k++){
      const angle=k*Math.PI/3+age*.34;
      c.strokeStyle=k%2?'#b396ff':'#8de5ff';
      c.lineWidth=k%2?3:1.6;
      c.beginPath();
      for(let j=0;j<=24;j++){
        const u=j/24,r=radius*u,a=angle+u*2.45;
        c.lineTo(r*Math.cos(a),r*Math.sin(a));
      }
      c.stroke();
    }
    c.restore();
  }
  function ambush(g,s){
    if(!s||s.hp<=0)return false;
    const face=Math.sign(s.facing)||Math.sign(g.x-s.x)||-1;
    const margin=30, gap=108;
    let x=Math.max(margin,Math.min(W-margin,s.x-face*gap));
    // 背后没有容身空间时，从正面起跳，避免重叠和越界。
    if(Math.abs(x-s.x)<Math.max(48,((g.w||34)+(s.w||40))/2+4))x=s.x+face*gap;
    burst(g.x,g.y-35,14,'#b89bff',5,24);
    g.x=x;g.facing=Math.sign(s.x-x);g.vx=0;
    g.y=Math.max(100,s.y);g.vy=0;
    burst(g.x,g.y-35,10,'#a8deff',4,16);
    return true;
  }
  function launch(g){
    g.vy=-Math.min(14.6,Math.sqrt(Math.max(0,1.6*(g.y-96))));
    g.onGround=false;
    burst(g.x,g.y-3,8,'#a8deff',3,12);
  }
  let hintAt=-Infinity;
  function checkERange(){
    if(inRange(gojo,sukuna))return true;
    if(frame<hintAt||frame-hintAt>=45){
      hintAt=frame;
      if(typeof floater==='function')floater(gojo.x,gojo.y-92,'请靠近目标（320 像素内）','#ffd27c',14);
    }
    return false;
  }
  function cast(slot){
    if(!active()||state!=='play'||gojo.hp<=0)return;
    if(slot==='e'&&!checkERange())return;
    if(actor!==gojo||frame<last)reset();
    if(action&&frame<action.end&&!(slot==='atk'&&action.slot==='atk')&&action.slot!=='q')return;
    if(!action || action.slot!=='atk' || slot!=='atk')window.S2Sound?.stop();
    const g=gojo;
    let from,to,dur,hits=[],cd=skills[slot].cd,range=0;
    if(slot==='atk'){
      combo=frame>expire?1:combo%5+1;expire=frame+40;
      from=g.onGround?[218,235,255,274,297][combo-1]:81;
      to=g.onGround?[235,255,274,297,318][combo-1]:103;
      dur=combo===5?28:18;cd=combo===5?26:12;
      hits=[[6,[20,30,40,40,60][combo-1]]];range=combo>=4?116:90;
    }else if(slot==='blink'){from=29;to=45;dur=22}
    else if(slot==='q'){from=542;to=577;dur=180;g._obitoPhase=dur}
    else if(slot==='e'){from=103;to=133;dur=56;range=440;hits=[12,18,24,30,36].map(t=>[t,26])}
    else if(slot==='f'){from=407;to=542;dur=112;range=330;hits=[[22,30],[46,30],[82,100]]}
    else {from=896;to=1150;dur=206;range=960;hits=[103,114,125,136,147,158,170].map((t,i)=>[t,i===6?160:90])}
    setCd(slot,cd);
    if(slot==='blink'){
      const dir=Number(down('right'))-Number(down('left'))||g.facing||1;
      const ox=g.x, oy=g.y;
      g.x=Math.max(30,Math.min(W-30,g.x+dir*360));
      g.facing=dir;
      g._obitoPhase=Math.max(g._obitoPhase||0,14);
      window.OBITO_CHARACTER?.startBlinkFx(ox,oy);
    }
    const aerial=slot==='e';
    const start=frame+(aerial?windup:0);
    const sound=slot==='q'?[]:S2_DATA.audio.filter(([t])=>t>=from&&t<to).map(([t,k])=>[Math.ceil((t-from)*dur/(to-from)),k]);
    if(slot==='q')window.S2Sound?.phase?.();
    action={slot,aerial,from,to,dur,range,hits,sound,start,end:start+dur,dir:g.facing||1};
    if(['q','f','r'].includes(slot))announce(skills[slot].name,'宇智波带土 · 真面目','#dbb4ff',70);
  }
  function tick(){
    if(!active()||state!=='play'||gojo.hp<=0){actor=null;action=null;return}
    if(actor!==gojo||frame<last)reset();
    if(last===frame)return;
    last=frame;
    if(gojo._obitoPhase>0)gojo._obitoPhase--;
    if(gojo.hp<hp&&action?.slot!=='r'){action=null;window.S2Sound?.stop()}
    hp=gojo.hp;
    const a=action;if(!a)return;
    if(frame>=a.end){action=null;return}
    const age=frame-a.start;
    if(a.aerial&&age>=vanish-windup&&!a.warped){
      if(!ambush(gojo,sukuna)){action=null;return}
      a.warped=true;a.dir=gojo.facing;
    }
    if(age<0)return;
    if(a.aerial&&!a.launched){launch(gojo);a.launched=true}
    if(a.aerial&&age<=6&&sukuna?.hp>0){
      a.dir=Math.sign(sukuna.x-gojo.x)||a.dir;
      gojo.facing=a.dir;
    }
    if(a.slot==='r'&&age>=96&&!a.aim){
      const dx=Math.max(60,Math.min(a.range,(sukuna.x-gojo.x)*a.dir));
      a.aim={x:gojo.x+a.dir*dx,y:sukuna.y};
    }
    while(a.sound.length&&a.sound[0][0]<=age){
      const [,k]=a.sound.shift();
      window.S2Sound?.play(k);
    }
    while(a.hits.length&&a.hits[0][0]<=age){
      const [,power]=a.hits.shift(),s=sukuna,g=gojo;
      if(!s||s.hp<=0)continue;
      const dx=(s.x-g.x)*a.dir;
      if(dx< -25||dx>a.range||Math.abs(s.y-g.y)>180)continue;
      const dealt=damageSukuna(power,'obito_skill',0,false,{});
      if(!(dealt>0))continue;
      const final=!a.hits.length;
      if(a.slot==='f'&&!final){s.x=g.x+a.dir*Math.min(90,Math.max(0,dx));s.vx=0}
      if(final)s.vx=a.dir*(a.slot==='atk'&&combo<5?2:9);
      s.stun=Math.max(s.stun||0,a.slot==='f'&&!final?38:final?16:6);
      burst(s.x,s.y-36,12,a.slot==='e'?'#ff9933':'#c29bef',5,24);
      if(final&&a.slot!=='atk')doShake(9);
    }
  }
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
  function tailOrb(c,x,y,r,t,opacity){
    if(r<=0||opacity<=0)return;
    c.save();c.translate(x,y);c.globalAlpha*=opacity;
    c.globalCompositeOperation='lighter';
    for(let j=4;j>=1;j--){
      c.fillStyle=j>2?'rgba(91,73,255,.13)':'rgba(147,113,255,.24)';
      c.beginPath();c.arc(0,0,r*(1+j*.22),0,Math.PI*2);c.fill();
    }
    c.globalCompositeOperation='source-over';
    c.fillStyle='#211644';c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();
    c.globalCompositeOperation='lighter';
    for(let k=0;k<7;k++){
      c.strokeStyle=k%2?'#9877ff':'#b9c5ff';c.lineWidth=Math.max(1,r*.065);
      c.beginPath();
      for(let j=0;j<=24;j++){
        const u=j/24,rr=r*(.12+.83*u),ang=k*Math.PI*2/7+t*.19+u*3.6;
        const xx=Math.cos(ang)*rr,yy=Math.sin(ang)*rr;
        if(!j)c.moveTo(xx,yy);else c.lineTo(xx,yy);
      }
      c.stroke();
    }
    c.fillStyle='#e4e2ff';c.beginPath();c.arc(0,0,r*.15,0,Math.PI*2);c.fill();
    c.restore();
  }
  function tailBeastFx(c,a,size){
    const age=frame-a.start, sx=48, sy=-43;
    if(age<0||age>=206)return;
    const aim=a.aim||{x:sukuna.x,y:sukuna.y};
    const tx=Math.max(60,Math.min(a.range,(aim.x-gojo.x)*a.dir))/size;
    const ty=Math.max(-140,Math.min(140,aim.y-gojo.y))/size+sy;
    if(age<96){
      const u=smooth(age/96),r=5+u*34+Math.sin(age*.36)*u*2;
      c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=u*.8;
      for(let k=0;k<12;k++){
        const p=(age*.023+k/12)%1,ang=k*2.4+age*.07;
        const rr=115*(1-p)+r*p;
        const x=sx+Math.cos(ang)*rr,y=sy+Math.sin(ang)*rr*.7;
        c.fillStyle=k%2?'#a689ff':'#a5d4ff';
        c.beginPath();c.arc(x,y,1+p*2,0,Math.PI*2);c.fill();
      }
      c.restore();tailOrb(c,sx,sy,r,age,Math.min(1,age/12));return;
    }
    if(age<170){
      const p=smooth((age-96)/7),x=sx+(tx-sx)*p,y=sy+(ty-sy)*p;
      c.save();c.globalCompositeOperation='lighter';
      for(let k=0;k<5;k++){
        const off=(k-2)*5;
        c.strokeStyle=k%2?'#9a76ff':'#b9caff';c.lineWidth=2+Math.abs(off)*.15;
        c.beginPath();c.moveTo(sx,sy+off);
        c.quadraticCurveTo((sx+x)/2,(sy+y)/2+Math.sin(age*.25+k)*13,x,y+off*.3);
        c.stroke();
      }
      c.restore();
      tailOrb(c,x,y,38-6*p+Math.sin(age*.7)*2,age,1);return;
    }
    const p=(age-170)/36, expansion=1-Math.pow(1-p,3),r=32+expansion*105;
    c.save();c.translate(tx,ty);c.globalCompositeOperation='lighter';c.globalAlpha*=1-p;
    c.save();c.globalAlpha*=Math.max(0,1-p*4);
    c.fillStyle='#ede7ff';c.beginPath();c.arc(0,0,r*.72,0,Math.PI*2);c.fill();c.restore();
    for(let k=0;k<3;k++){
      const rr=r*(1-k*.22);
      c.strokeStyle=k===0?'#b5a4ff':k===1?'#7376ff':'#f0e6ff';
      c.lineWidth=(1-p)*(8-k*2)+1;
      c.beginPath();c.arc(0,0,rr,0,Math.PI*2);c.stroke();
    }
    for(let k=0;k<22;k++){
      const ang=k*Math.PI*2/22,rr=r*(.65+(k%4)*.13);
      c.strokeStyle=k%2?'#a88aff':'#c8dbff';c.lineWidth=2+(1-p)*2;
      c.beginPath();c.moveTo(Math.cos(ang)*rr*.7,Math.sin(ang)*rr*.7);
      c.lineTo(Math.cos(ang)*rr*1.2,Math.sin(ang)*rr*1.2);c.stroke();
    }
    c.restore();
  }
  function draw(c){
    load();
    const a=actor===gojo&&action&&frame<action.end?action:null;
    let i=frame%9;
    if(a?.slot==='r'){
      const age=frame-a.start;
      i=age<96?896+Math.floor(smooth(age/96)*152):
        age<170?1049+Math.floor((age-96)*33/74):1082+Math.floor(smooth((age-170)/36)*68);
    }
    else if(a?.slot==='q')i=a.from+Math.floor(((frame-a.start)%78)*(a.to-a.from)/78);
    else if(a)i=a.from+Math.floor(Math.max(0,frame-a.start)*(a.to-a.from)/a.dur);
    else if(gojo.stun>0)i=1218+frame%12;
    else if(!gojo.onGround)i=gojo.vy<0?50:60;
    else if(Math.abs(gojo.vx)>.35)i=9+Math.floor(frame/2)%20;
    c.save();c.imageSmoothingEnabled=false;
    if(gojo._obitoPhase>0)c.globalAlpha*=.54;
    const size = a?.slot === 'r' ? 0.78 : 1.18;
    c.scale(size,size);
    if(a&&a.dir!==gojo.facing)c.scale(-1,1);
    if(a?.aerial&&frame<a.start){
      portal(c,frame-a.start+windup);
      c.restore();return;
    }
    // BVN 的时间轴注册点在脚底上方 25 像素。
    c.save();c.translate(0,-25);
    layers(c,S2_DATA.frames[i]);
    c.restore();
    if(a?.aerial && sukuna){
      // 每段在判定帧抵达敌人。坐标转换到面朝右的角色局部空间。
      const age=frame-a.start;
      const dx=(sukuna.x-gojo.x)*a.dir/size;
      const dy=(sukuna.y-(sukuna.h||72)*.5-gojo.y)/size;
      if(age>=6&&age<=36&&dx>=0&&dx<=a.range/size&&Math.abs(sukuna.y-gojo.y)<=180){
        const u=age===6?0:((age-1)%6+1)/6;
        c.save();c.globalCompositeOperation='lighter';
        for(let j=6;j>=0;j--){
          const t=Math.max(0,u-j*.085);
          const x=24+(dx-24)*t,y=-38+(dy+38)*t;
          c.fillStyle=j?'rgba(255,91,14,.48)':'#ffdf69';
          c.beginPath();c.arc(x,y,15-j*1.9,0,Math.PI*2);c.fill();
        }
        c.restore();
      }
    }else if(a?.slot==='e' && i>=109 && i<126){
      const u=(i-109)/17;
      const x=40+u*350;
      c.save();
      c.globalCompositeOperation='lighter';
      for(let j=5;j>=0;j--){
        c.fillStyle=j?'rgba(255,94,18,.24)':'#ffc14c';
        c.beginPath();c.arc(x-j*10,-39,16-2*j,0,Math.PI*2);c.fill();
      }
      c.restore();
    }
    if(a?.slot==='r')tailBeastFx(c,a,size);
    const blast=a?.slot==='f'&&i>=490?0:-1;
    if(blast>=0){
      const seq=S2_DATA.effects[blast],idx=i-(blast?1049:490);
      if(seq[idx]){
        c.translate((sukuna.x-gojo.x)*a.dir/size,0);
        c.globalCompositeOperation='lighter';c.globalAlpha*=.7;
        c.translate(blast?-320:-221,blast?-300:-240);layers(c,seq[idx]);
      }
    }
    c.restore();
  }
  return {chosen,active,sync,checkERange,cast,tick,draw,reset,locked:()=>!!action&&action.slot!=='q'&&frame<action.end,
    invincible:()=>!!gojo._obitoPhase||action?.slot==='r'};
})();
