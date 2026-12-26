/* 静态对战场景。仅保留当前场景的离屏画布，不使用战斗随机数。 */
window.Stage208 = (() => {
  const names = ['原版','放学天台','霓虹雨巷','雪夜山门','晚潮海岸','竹林月影','星轨高架'];
  const key = '208.stage.1';
  let id = 1, cache;
  try {
    const saved = localStorage.getItem(key);
    if (saved !== null && names[Number(saved)]) id = Number(saved);
  } catch {}
  function enabled() {
    return brawl() && !HY_DUEL.on && !window.RELAY?.active;
  }
  window.addEventListener('keydown', e => {
    if (e.code !== 'F8' || e.repeat || state !== 'play' || !enabled()) return;
    e.preventDefault();
    id = (id + 1) % names.length;
    cache = null;
    try { localStorage.setItem(key, String(id)); } catch {}
  }, true);
  function draw(ctx) {
    if (!id || !enabled()) return false;
    if (!cache) {
      cache = document.createElement('canvas');
      cache.width = 960; cache.height = 540;
      paint(cache.getContext('2d'),id);
    }
    ctx.drawImage(cache,0,0,W,H);
    return true;
  }
  function paint(c,n) {
    let seed=n*171;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    function rect(x,y,w,h,k){c.fillStyle=k;c.fillRect(x,y,w,h)}
    function line(x,y,u,v,k,w=1){c.strokeStyle=k;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
    function disc(x,y,r,k){c.fillStyle=k;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
    function grad(y,b,...colors){const g=c.createLinearGradient(0,y,0,b);colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g}
    const [top,mid,low,light]=[[],
      ['#39275b','#ec745f','#ffd18b','#ffe498'],['#080f31','#442276','#db4887','#42eeff'],
      ['#0d1940','#466498','#c0e4f9','#f2ffff'],['#362054','#f46976','#ffc981','#fff6ba'],
      ['#051628','#125160','#94c9ad','#bdf9df'],['#0d0b2f','#493282','#da8dce','#ffaec7']][n];
    rect(0,0,960,540,grad(0,390,top,mid,low));
    const x=n===4?365:n%2?675:257,y=n===4?259:152;
    for(let i=0;i<220;i++)disc(960*rand(),rand()*277,rand()*1.2,'#ffffff65');
    const glow=c.createRadialGradient(x,y,12,x,y,175);
    glow.addColorStop(0,light+'ab');glow.addColorStop(1,light+'00');rect(0,0,960,405,glow);
    disc(x,y,n===6?87:52,light);
    if(n===6){
      disc(x+17,y-10,80,'#423266');c.strokeStyle='#ffe0d5aa';c.lineWidth=6;
      c.beginPath();c.ellipse(x,y,155,18,-.32,0,7);c.stroke();
    }
    if(n===1||n===4)for(let i=0;i<48;i++)rect(rand()*1000-100,80+rand()*200,rand()*190,rand()*5,'#fff0bd39');
    if([1,2,6].includes(n)){
      for(let j=0;j<3;j++)for(let i=-20;i<960;){
        const w=25+rand()*68,h=44+rand()*(n===2?285:155)+j*17,b=377+j*30;
        rect(i,b-h,w,h+40,['#24244866','#20203eb5','#12182f'][j]);
        rect(i+7,b-h-9,w*.4,9,'#24243e');line(i+13,b-h,i+13,b-h-33,'#262844',2);
        for(let r=b-h+10;r<b;r+=13)for(let a=i+6;a<i+w-6;a+=11)if(rand()<.34)rect(a,r,5,3,rand()<.6?light+'80':'#fbba7a87');
        i+=w+2;
      }
      if(n===2){
        for(const u of [36,855]){
          rect(u,86,64,230,'#10152f');rect(u+5,91,54,220,u<100?'#db3779':'#117798');
          c.fillStyle='#fff';c.font='bold 28px sans-serif';
          [...(u<100?'夜市入口':'二零八街')].forEach((t,i)=>c.fillText(t,u+18,137+i*48));
        }
        for(let i=0;i<590;i++){let a=rand()*970,b=rand()*462;line(a,b,a-6,b+14,'#9deaff35')}
      }else{
        for(let i=0;i<=960;i+=80)rect(i,330,5,140,'#121930');
        for(let b of [330,342,422])rect(0,b,960,5,'#121930');
        if(n===1)for(let a=0;a<960;a+=24){line(a,340,a+54,423,'#17182a60');line(a,340,a-54,423,'#17182a60')}
        if(n===6){rect(0,270,960,32,'#171934');for(let i=0;i<960;i+=26)rect(i,276,19,10,'#ffe7af');rect(0,300,960,8,'#0d1425')}
      }
    }else{
      for(let j=0;j<4;j++)for(let i=0;i<960;i++){
        const b=245+j*42+39*Math.sin(i/121+j)+15*Math.cos(i/46+j*5)+4*Math.sin(i/9);
        rect(i,b,1,470-b,['#24365650','#1a345580','#16294299','#102130bb'][j]);
      }
      if(n===4){
        rect(0,302,960,168,grad(302,470,'#cc7577','#40446e','#17233d'));
        for(let i=0;i<940;i++){let b=rand()*163,a=rand()*960;rect(a,b+303,rand()*48,1+rand(),Math.abs(a-x)<25+b*.56?'#ffde8caa':'#ffd9cb38')}
        for(let i=0;i<6;i++){let a=538+rand()*215,b=88+rand()*112;line(a,b,a+7,b+4,'#432c4b',2);line(a+7,b+4,a+15,b-2,'#432c4b',2)}
      }else if(n===3){
        for(const a of [104,752]){
          for(let i=0;i<2;i++){rect(a+i*106,193,15,277,'#552636');rect(a+i*106,389,15,81,'#151932')}
          rect(a-24,224,170,10,'#912e37');rect(a-36,184,194,19,'#852938');rect(a-45,177,212,12,'#132039');rect(a-45,172,212,6,'#d5f5ff');
          for(const t of [a+26,a+92]){line(t,230,t,261,'#102030',2);disc(t,265,10,'#ff9151');disc(t,264,6,'#ffda81')}
        }
        for(let i=0;i<420;i++)disc(rand()*960,rand()*470,rand()*2,'#ffffff9a');
      }else{
        for(let i=0;i<48;i++){
          let a=rand()*960,lean=rand()*110-55,w=rand()*12+3,k=a>240&&a<720?'#04262e59':'#051f2af2';
          line(a,470,a+lean,0,k,w);
          for(let j=0;j<6;j++){
            let b=j*80+rand()*16,u=a+lean*(1-b/470);
            line(u-w*.6,b,u+w*.6,b,'#50806e',3);
            for(let l=0;l<4;l++)line(u,b,u+rand()*96-48,b-rand()*40,k,3);
          }
        }
        for(let i=0;i<64;i++)disc(rand()*960,200+rand()*257,rand()*2,'#daff89bc');
      }
    }
    rect(0,290,960,180,grad(290,470,'#09122400','#08111f9d'));
    rect(0,470,960,70,grad(470,540,mid,'#0a1223','#070c19'));
    rect(0,470,960,3,light);
    for(let i=-6;i<=6;i++)line(480+i*90,473,480+i*145,540,'#00071992',2);
    for(const b of [480,498,528])rect(0,b,960,1,'#ffffff23');
  }
  return {draw};
})();
