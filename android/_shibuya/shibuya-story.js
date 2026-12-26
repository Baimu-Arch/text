/* ============================================================================
 *  涩谷事变 · 剧情数据（第一稿）
 *  ---------------------------------------------------------------------------
 *  结构与 huaiyu-story.js 的 NODES / WHEELS 对齐，可直接被同一套运行时驱动：
 *      type:'talk'   对白   { scene, bg, bgm, lines, next }
 *      type:'battle' 战斗   { map, mapName, sub, bgm, my, ally, foe, foeName,
 *                            mate, mateName, rules, win, lose }
 *      type:'wheel'  轮盘   { wheel, bg, next } 或 { wheel, bg, nextOf:{key:node} }
 *      type:'end'    结局卡 { title, sub, lines, bg }   ← 运行时需补一个 .hy-end 处理器
 *
 *  底图全部复用现有资源，未新增美术：
 *      bg/SEGU.jpg        狱门疆
 *      bg/盘星长廊.jpg     地铁通道 / 站台
 *      bg/薨星宫.jpg       地下结界
 *      bg/最强之死.jpg     废墟决战
 *      scene:'night'      程序化雨夜城市（涩谷街头）
 * ========================================================================== */
(function (global) {
  'use strict';

  function toLine(p) { return { who: p[0], text: p[1], cg: p[2] || null, bg: p[3] || null }; }

  /* ----------------------------- 轮盘定义 ----------------------------- */
  var WHEELS = {
    /* A · 狱门疆：察觉 20% / 未察觉 80%（序幕战斗拖得越久越难察觉） */
    prison: {
      title: '狱 门 疆', sub: '五 条 悟 · 察 觉 判 定',
      sectors: [
        { key: 'sealed', label: '未 察 觉', weight: '', a0: -144, a1: 144, fill: '#3a2328', on: true },
        { key: 'evade',  label: '察 觉',   weight: '', a0: 144,  a1: 216, fill: '#28425e', on: true }
      ],
      pick: function () { return Math.random() < 0.2 ? 1 : 0; },
      odds: [0.8, 0.2],
      result: { sealed: ['未 察 觉', '方块的缝隙张开'], evade: ['察 觉', '擦肩而过'] },
      idle: '按中间「转」判定'
    },

    /* B · 先去哪边：玩家抉择（50/50，不抽签） */
    route: {
      title: '先 去 哪 边', sub: '虎 杖 悠 仁 · 抉 择',
      sectors: [
        { key: 'help',    label: '救 平 民', weight: '', a0: -180, a1: 0,   fill: '#3a2328', on: true },
        { key: 'station', label: '奔 站 台', weight: '', a0: 0,    a1: 180, fill: '#28425e', on: true }
      ],
      pick: function () { return Math.random() < 0.5 ? 0 : 1; },
      odds: [0.5, 0.5],
      result: { help: ['救 平 民', '人群还在喊'], station: ['奔 站 台', '七海在下面'] },
      idle: '按中间「转」抉择'
    },

    /* C · 介入：来得及 40% / 来不及 60%（先救平民 → 30/70） */
    nobara: {
      title: '介 入', sub: '钉 崎 · 来 得 及 吗',
      sectors: [
        { key: 'late',  label: '来 不 及', weight: '', a0: -216, a1: 0,  fill: '#3a2328', on: true },
        { key: 'block', label: '来 得 及', weight: '', a0: 0,    a1: 144, fill: '#28425e', on: true }
      ],
      pick: function () { return Math.random() < 0.4 ? 1 : 0; },
      odds: [0.6, 0.4],
      result: { late: ['来 不 及', '指尖穿过胸口'], block: ['来 得 及', '拳头先到'] },
      idle: '按中间「转」判定'
    }
  };

  /* ----------------------------- 对白片段 ----------------------------- */
  var P0 = [
    ['旁白', '令和某年，十月三十一日。'],
    ['旁白', '涩谷的人潮比往年更密，警笛被笑声和音乐盖住，谁也听不出那里面混着别的声音。'],
    ['旁白', '19:00，帐降下。'],
    ['五条悟', '「……真会挑日子。」'],
    ['五条悟', '「普通人出不去了。那正好——我也不打算让他们出去。」'],
    ['旁白', '他抬手，把眼罩往上推了一寸。'],
    ['五条悟', '「来了几个？三个……不，四个。」'],
    ['五条悟', '「一起上吧，省得我一个一个找。」']
  ].map(toLine);

  var C1 = [
    ['漏瑚', '「……这就是，最强的……」'],
    ['五条悟', '「嗯，所以你才不该来。」']
  ].map(toLine);

  var A1 = [
    ['旁白', '五条悟解决掉第三个咒灵的时候，人群里走出来一个他不认识的男人。'],
    ['旁白', '额头上有一道缝合线。'],
    ['羂索', '「悟。好久不见。」'],
    ['五条悟', '「……你谁？」'],
    ['羂索', '「这样啊。你连我的脸都不记得了。」'],
    ['旁白', '男人抬起手，掌心里躺着一枚泛着青光的小方块。'],
    ['旁白', '狱门疆。']
  ].map(toLine);

  var A_SEALED = [
    ['旁白', '方块的缝隙张开，像一只眼睛。'],
    ['旁白', '五条悟的反应比任何人想象的都快——但他还是慢了一步。'],
    ['羂索', '「晚安，悟。接下来是大人的时间。」'],
    ['旁白', '狱门疆合拢。涩谷上空的光，暗了一档。']
  ].map(toLine);

  var A_EVADE = [
    ['旁白', '方块擦着他的肩过去，把身后的混凝土吞掉了半个。'],
    ['五条悟', '「……原来不是来打架的。」'],
    ['羂索', '「被躲开了啊。无妨，时间还长。」'],
    ['旁白', '那一夜，有一半的人相信五条悟还在。']
  ].map(toLine);

  var B0 = [
    ['旁白', '地下三层，灯管一闪一闪。'],
    ['旁白', '虎杖悠仁蹲在断裂的闸机旁边，把一个人从混凝土下面拖出来。'],
    ['虎杖悠仁', '「还活着吗？喂——」'],
    ['旁白', '那人的半张脸已经变成了别的东西。'],
    ['真人', '「不是『还活着』哦。」'],
    ['真人', '「是『还在』。」']
  ].map(toLine);

  var B_LATE = [
    ['旁白', '站台尽头，七海建人靠着柱子坐着，西装已经被血浸透。'],
    ['七海建人', '「……虎杖。」'],
    ['虎杖悠仁', '「七海先生！等我，我马上——」'],
    ['七海建人', '「不用了。」'],
    ['七海建人', '「后面的事，就拜托你了。」'],
    ['旁白', '他说完这句话，像是终于可以下班了。'],
    ['虎杖悠仁', '「……」'],
    ['旁白', '从那一刻起，虎杖悠仁的呼吸声变得很轻。']
  ].map(toLine);

  var B_SAVE = [
    ['旁白', '虎杖踹开站台的防火门时，七海正用最后一点咒力压着自己的伤口。'],
    ['七海建人', '「……你为什么先来这里。」'],
    ['虎杖悠仁', '「因为你在这里。」'],
    ['七海建人', '「……不成熟的判断。」'],
    ['七海建人', '「不过，谢谢。」']
  ].map(toLine);

  var C0 = [
    ['旁白', '地面上，伏黑惠撞见了一个不该再出现的人。'],
    ['伏黑甚尔', '「哟。长高了啊。」'],
    ['伏黑惠', '「……父亲。」'],
    ['伏黑甚尔', '「别叫得这么亲。我只是来接一单生意。」']
  ].map(toLine);

  var C_WIN = [
    ['旁白', '影子里伸出的手把甚尔按在钢筋上。'],
    ['伏黑甚尔', '「……不错。」'],
    ['伏黑甚尔', '「比我当年强。」'],
    ['旁白', '他说完就笑了，然后不再说话。']
  ].map(toLine);

  var C_LOSE = [
    ['旁白', '伏黑惠被一脚踹进废墟，肋骨断了两根。'],
    ['伏黑甚尔', '「还差得远。」'],
    ['旁白', '甚尔没有补第二下，转身走进了雨里。']
  ].map(toLine);

  var D0 = [
    ['旁白', '虎杖赶到的时候，钉崎野蔷薇还站着。'],
    ['钉崎野蔷薇', '「太慢了，笨蛋。」'],
    ['真人', '「两个人啊。那正好。」']
  ].map(toLine);

  var D_LATE = [
    ['旁白', '真人的指尖穿过钉崎胸口的一瞬间，虎杖才刚踏进战场。'],
    ['真人', '「你看，又是这样。」'],
    ['虎杖悠仁', '（住手——）']
  ].map(toLine);

  var D_BLOCK = [
    ['旁白', '虎杖的拳头先到，把真人的手臂打开。'],
    ['钉崎野蔷薇', '「喂！我还没——」'],
    ['虎杖悠仁', '「你先退后！」']
  ].map(toLine);

  /* ----------------------------- 结局卡 ----------------------------- */
  var E1 = {
    type: 'end', bg: 'bg/最强之死.jpg',
    title: '涩 谷 陷 落', sub: 'BAD END · 原作线',
    lines: [
      ['旁白', '那一夜，涩谷被削掉了一块。'],
      ['旁白', '五条悟被封印的影像传遍了整个咒术界。'],
      ['旁白', '七海建人死了。钉崎野蔷薇没有醒来。'],
      ['旁白', '虎杖悠仁坐在废墟里，直到天亮。'],
      ['虎杖悠仁', '「……我会把你们全都杀光。」']
    ].map(toLine)
  };

  var E2 = {
    type: 'end', bg: 'bg/盘星长廊.jpg',
    title: '残 响', sub: 'NORMAL END · 分歧线',
    lines: [
      ['旁白', '钉崎活了下来，代价是半张脸和一条腿。'],
      ['旁白', '七海躺在救护车里，问的第一句话是「虎杖呢」。'],
      ['旁白', '五条悟还在狱门疆里。但这一次，有人记得去救他。'],
      ['虎杖悠仁', '「我会把他拿回来。」'],
      ['旁白', '雨停了。涩谷的早晨比任何一次都冷。']
    ].map(toLine)
  };

  var E3 = {
    type: 'end', bg: 'bg/SEGU.jpg',
    title: '解 封', sub: 'TRUE END · 隐藏线',
    lines: [
      ['旁白', '狱门疆没有闭合。'],
      ['旁白', '五条悟撕开雨幕，落在涩谷十字路口正中央。'],
      ['五条悟', '「抱歉，来晚了。」'],
      ['五条悟', '「不过，看起来你们撑住了。」'],
      ['虎杖悠仁', '「……嗯。」'],
      ['旁白', '那一夜，帐在 23:47 被从内侧撕开。'],
      ['旁白', '后来官方记录里，涩谷事变的伤亡数字被反复修改了三次。'],
      ['旁白', '没有人提到，那个站在十字路口、浑身是雨的男人。']
    ].map(toLine)
  };

  /* ----------------------------- 节点表 ----------------------------- */
  var NODES = {
    prologue: { type: 'talk', scene: 'night', bgm: 'our', lines: P0, next: 'battle1' },

    battle1: {
      type: 'battle', map: 'kyoto-3', mapName: '涩谷·十字路口',
      sub: '五条悟 · 开战', bgm: 'attack',
      foeName: '漏瑚', foe: '漏瑚', my: 'gojo',
      rules: { locked: [], herFail: 0, reverse: true, boss: false },
      win: 'c1', lose: 'c1'
    },
    c1: { type: 'talk', scene: 'night', bg: 'bg/SEGU.jpg', lines: C1, next: 'a1' },

    a1: { type: 'talk', scene: 'night', bg: 'bg/盘星长廊.jpg', lines: A1, next: 'wheelA' },
    wheelA: { type: 'wheel', wheel: 'prison', bg: 'bg/SEGU.jpg',
              nextOf: { sealed: 'a_sealed', evade: 'a_evade' } },
    a_sealed: { type: 'talk', scene: 'night', bg: 'bg/SEGU.jpg', lines: A_SEALED, next: 'b0' },
    a_evade:  { type: 'talk', scene: 'night', bg: 'bg/SEGU.jpg', lines: A_EVADE,  next: 'b0' },

    b0: { type: 'talk', scene: 'night', bg: 'bg/盘星长廊.jpg', lines: B0, next: 'wheelB' },
    wheelB: { type: 'wheel', wheel: 'route', bg: 'bg/盘星长廊.jpg',
              nextOf: { help: 'b_late', station: 'b_save' } },
    b_late: { type: 'talk', scene: 'night', bg: 'bg/盘星长廊.jpg', lines: B_LATE, next: 'battle2' },
    b_save: { type: 'talk', scene: 'night', bg: 'bg/盘星长廊.jpg', lines: B_SAVE, next: 'battle2' },

    battle2: {
      type: 'battle', map: 'kyoto-3', mapName: '涩谷·地下站台',
      sub: '虎杖悠仁 · 改造人', bgm: 'attack',
      foeName: '真人', foe: '真人', my: 'yuji',
      rules: { locked: [], herFail: 0, reverse: false, boss: false },
      win: 'c2', lose: 'c2'
    },
    c2: { type: 'talk', scene: 'night', bg: 'bg/最强之死.jpg', lines: C0, next: 'battle3' },

    battle3: {
      type: 'battle', map: 'kyoto-3', mapName: '涩谷·废墟',
      sub: '伏黑惠 · 父子', bgm: 'toji',
      foeName: '伏黑甚尔', foe: '伏黑甚尔', my: 'megumi',
      rules: { locked: [], herFail: 0, reverse: false, boss: true },
      win: 'c3win', lose: 'c3lose'
    },
    c3win:  { type: 'talk', scene: 'night', bg: 'bg/最强之死.jpg', lines: C_WIN,  next: 'd0' },
    c3lose: { type: 'talk', scene: 'night', bg: 'bg/最强之死.jpg', lines: C_LOSE, next: 'd0' },

    d0: { type: 'talk', scene: 'night', lines: D0, next: 'wheelC' },
    wheelC: { type: 'wheel', wheel: 'nobara', bg: 'bg/最强之死.jpg',
              nextOf: { late: 'd_late', block: 'd_block' } },
    d_late:  { type: 'talk', scene: 'night', lines: D_LATE,  next: 'battle4' },
    d_block: { type: 'talk', scene: 'night', lines: D_BLOCK, next: 'battle4' },

    battle4: {
      type: 'battle', map: 'kyoto-3', mapName: '涩谷·决战',
      sub: '虎杖悠仁 & 东堂葵 · 真人', bgm: 'attack',
      foeName: '真人', foe: '真人', my: 'yuji', ally: 'todo',
      rules: { locked: [], herFail: 0, reverse: true, boss: true },
      win: 'eval', lose: 'ending1'
    },

    /* 三条结局的分发：由运行时按「轮盘A / 轮盘B / 轮盘C」的结果挑选 */
    eval:      { type: 'talk', scene: 'night', lines: [toLine(['旁白', '雨水顺着废墟的缝隙流下去。'])], next: 'pickEnding' },
    pickEnding:{ type: 'route' },   // 运行时按 state 判定 → ending1/2/3
    ending1: E1,
    ending2: E2,
    ending3: E3
  };

  global.ShibuyaStory = {
    START: 'prologue',
    WHEELS: WHEELS,
    NODES: NODES,
    /* 结局判定规则（运行时读这个表）：
       - 隐藏线：A=察觉 且 B=奔站台 且 C=来得及 且 battle4 胜
       - 分歧线：A=未察觉 且 B=奔站台 且 C=来得及
       - 否则原作线 */
    ENDING_RULES: [
      { id: 'ending3', need: { wheelA: 'evade', wheelB: 'station', wheelC: 'block', battle4: true } },
      { id: 'ending2', need: { wheelA: 'sealed', wheelB: 'station', wheelC: 'block' } },
      { id: 'ending1', need: {} }
    ]
  };
})(typeof window !== 'undefined' ? window : this);
