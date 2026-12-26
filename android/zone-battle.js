const ZoneBattle = {
  selected:false, left:360, right:600, goal:600,
  open(){
    if(NET.on || NETG.room) return titleToast('擂台争夺支持单机或本地双人，请先退出联机房间');
    titleBrawl();
    this.selected=true;
    this.reset();
    brawlSetupSync();
    titleToast('擂台争夺 · 独占中央累计 10 秒，或击倒对手');
  },
  active(){return this.selected && !NETG.on && !HY_DUEL.on && brawl()},
  reset(){this.a=0;this.b=0;this.owner=''},
  tick(){
    if(!this.active() || BRAWL.phase!=='fight' || A.hp<=0 || B.hp<=0)return false;
    const inside=f=>f.x>=this.left && f.x<=this.right;
    const a=inside(A),b=inside(B);
    this.owner=a===b?(a?'争夺中':'待占领'):(a?'蓝方占领':'红方占领');
    if(a!==b){
      if(a)this.a++;else this.b++;
    }
    if(Math.max(this.a,this.b)<this.goal)return false;
    brawlTimeUp();
    return true;
  },
  zone(c){
    const color=this.owner==='蓝方占领'?'#58caff':this.owner==='红方占领'?'#ff6868':'#ffda79';
    c.save();
    c.fillStyle=color;c.globalAlpha=.13;
    c.fillRect(this.left,GROUND-98,this.right-this.left,104);
    c.globalAlpha=.95;
    c.fillRect(this.left,GROUND+2,this.right-this.left,4);
    for(const x of [this.left,this.right]){
      c.fillRect(x-1,GROUND-98,3,104);
      c.fillRect(x-5,GROUND-98,11,4);
    }
    c.restore();
  },
  hud(c){
    c.save();c.textAlign='center';c.textBaseline='middle';
    c.fillStyle='rgba(7,12,26,.88)';c.fillRect(W/2-161,99,322,32);
    c.font='bold 13px "Microsoft YaHei"';c.fillStyle='#ffe19c';
    c.fillText(this.owner||'独占 10 秒',W/2,114);
    for(const [v,x,color] of [[this.a,W/2-101,'#58caff'],[this.b,W/2+101,'#ff7878']]){
      c.fillStyle=color;c.fillText((Math.floor(v/6)/10).toFixed(1)+' / 10 秒',x,111);
      c.fillStyle='#364055';c.fillRect(x-50,122,100,4);
      c.fillStyle=color;c.fillRect(x-50,122,v/this.goal*100,4);
    }
    c.restore();
  }
};
