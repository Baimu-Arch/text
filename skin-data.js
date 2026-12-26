/* 衣装典藏 · 皮肤数据库（第一阶段：全角色覆盖 + 3 款可进化典藏） */
(function () {
  const Q = {
    refined: { n: '精良', color: '#66b7ff', order: 1, dupShard: 5, exchange: 20 },
    epic: { n: '史诗', color: '#c085ff', order: 2, dupShard: 15, exchange: 60 },
    legend: { n: '传说', color: '#ffd45e', order: 3, dupShard: 40, exchange: 180 },
    mythic: { n: '神话', color: '#ff6a4d', order: 4, dupShard: 80, exchange: 420 },
    treasure: { n: '典藏', color: '#ffd45e', order: 5, dupShard: 160, exchange: 680 }
  };
  const QR = ['refined', 'epic', 'legend', 'mythic', 'treasure'];
  const SERIES = {
    campus: { name: '208班限定·青春校园', short: '青春校园', pal: ['#f5f7ff', '#8fc8ff', '#ffd45e'], desc: '夏季校服、书包与粉笔灰。放学后的夕阳把课桌影子拉得很长，他把校服外套搭在肩上，像把整个青春都带在身边。', fx: '粉笔尘、试卷翻飞、书页折光；普攻拖出白色粉笔轨迹。' },
    cyber: { name: '赛博朋克·零号协议', short: '零号协议', pal: ['#12e6ff', '#ff2bd6', '#101426'], desc: '义体神经接驳率 97% 的零号实验体。霓虹雨夜里，他/她的名字被写进禁用的协议黑名单。', fx: '电子故障扫描线、全息面罩、数据粒子拖尾与机械展开。' },
    east: { name: '东方神话·万神降临', short: '万神降临', pal: ['#ffd36a', '#d8342f', '#1a1020'], desc: '龙纹长袍从云端垂落，金色神环在背后缓缓转动。古老兵器认主时，天地间只余一声钟鸣。', fx: '祥云、金色符文、神环、雷光与墨色巨龙虚影。' },
    abyss: { name: '深渊侵蚀·终焉', short: '终焉', pal: ['#7a2cff', '#120614', '#ff3c6e'], desc: '碎裂铠甲里燃着紫黑火焰。每一次呼吸都有空间碎片剥落，暗影像旧日的自己追在身后。', fx: '紫黑火焰、动态裂纹、漂浮碎片与空间破碎。' },
    ink: { name: '水墨江湖·一念山河', short: '一念山河', pal: ['#e8e4d8', '#1b1b1b', '#b98a48'], desc: '一袭青衫，半卷山河。墨迹在宣纸上洇开，飞剑未出鞘，竹叶已落满肩头。', fx: '水墨晕染、墨龙、飞剑、竹叶与书法攻击轨迹。' },
    cosmos: { name: '星穹幻想·宇宙尽头', short: '宇宙尽头', pal: ['#3a2a8a', '#6fd8ff', '#ff7ae0'], desc: '他/她把一座星环带在身上。据说在宇宙尽头，所有熄灭的星都会为这一击重新点亮。', fx: '星环、星云拖尾、星座连线、黑洞与超新星爆发。' },
    meme: { name: '整活限定·精神状态良好', short: '精神状态良好', pal: ['#ffd7a1', '#7fe0c4', '#ff7a9c'], desc: '睡衣、拖鞋、外卖箱或军训帽——当一个人决定不再内耗，他/她的精神状态就领先了全班二十年。', fx: '拖鞋啪嗒、外卖小票、棉袄棉絮与夸张表情气泡。' },
    king: { name: '黄金典藏·208之王', short: '208之王', pal: ['#ffe08a', '#1a140a', '#ffb347'], desc: '黑金王袍、流动的黄金纹理、悬于头顶的动态皇冠与展开的黄金羽翼。王座从星海升起，208班全体起立。', fx: '动态皇冠、黄金羽翼、流动纹理、专属王座领域、全屏登场与三阶段进化。' }
  };
  // 每个角色：[series, quality, name, acquire]
  const LIST = {
    gojo: [['campus', 'refined', '五条悟·夏末校服', '熟练度 10 级 / 商城'], ['cyber', 'epic', '零号协议·六眼骇客', '商城 / 抽卡'], ['ink', 'legend', '一念山河·无量墨者', '商城 / 抽卡'], ['cosmos', 'mythic', '星穹·苍蓝新星', '抽卡 / 典藏结晶兑换'], ['king', 'treasure', '208之王·星冕', '抽卡保底 / 680 星辉兑换']],
    yuji: [['campus', 'refined', '虎杖·运动会应援', '商城'], ['east', 'epic', '万神·吞天赤龙', '商城 / 抽卡'], ['abyss', 'legend', '终焉·不灭咒胎', '商城 / 抽卡'], ['cosmos', 'mythic', '星穹·超新星之拳', '抽卡 / 兑换'], ['king', 'treasure', '万古·不灭王座', '抽卡保底 / 星辉兑换']],
    ryomen: [['campus', 'refined', '宿傩·值日班长', '商城'], ['abyss', 'epic', '终焉·伏魔黑焰', '商城 / 抽卡'], ['east', 'legend', '万神·祸津神子', '商城 / 抽卡'], ['mythic_placeholder', 'mythic', '', ''], ['king', 'treasure', '终焉·双面神王', '抽卡保底 / 星辉兑换']],
    todo: [['campus', 'refined', '东堂·夏训运动服', '商城'], ['meme', 'epic', '整活·兄弟情外卖员', '商城 / 抽卡'], ['east', 'legend', '万神·虎杖之友', '商城 / 抽卡'], ['mythic_placeholder', 'mythic', '', ''], ['campus', 'legend', '毕业典礼·最棒的兄弟', '活动 / 抽卡']],
    yuta: [['campus', 'refined', '乙骨·优等生校服', '商城'], ['abyss', 'epic', '终焉·纯爱咒灵', '商城 / 抽卡'], ['cosmos', 'legend', '星穹·里香星环', '商城 / 抽卡'], ['mythic_placeholder', 'mythic', '', ''], ['east', 'legend', '万神·百鬼夜行', '活动 / 抽卡']],
    nanami: [['campus', 'refined', '七海·值日西装', '商城'], ['cyber', 'epic', '零号协议·十划终端', '商城 / 抽卡'], ['ink', 'legend', '一念山河·七三墨刃', '商城 / 抽卡']],
    nobara: [['campus', 'refined', '野蔷薇·夏季校服', '商城'], ['meme', 'epic', '整活·考试周战神', '商城 / 抽卡'], ['east', 'legend', '万神·钉与朱砂', '商城 / 抽卡']],
    fuzhu: [['campus', 'refined', '伏黑·冬季校服', '商城'], ['abyss', 'epic', '终焉·十种影狱', '商城 / 抽卡'], ['ink', 'legend', '一念山河·墨影式神', '商城 / 抽卡']],
    toji: [['campus', 'refined', '甚尔·体育课哨兵', '商城'], ['cyber', 'epic', '零号协议·天与义体', '商城 / 抽卡'], ['abyss', 'legend', '终焉·噬咒之刃', '商城 / 抽卡']],
    meng: [['campus', 'refined', '值日班长·秋日校服', '商城'], ['cyber', 'epic', '零号协议·霓虹术式', '商城 / 抽卡'], ['cosmos', 'legend', '星穹·幻星织者', '商城 / 抽卡']],
    higuruma: [['campus', 'refined', '日车·冬季大衣', '商城'], ['ink', 'epic', '一念山河·处刑墨笔', '商城 / 抽卡'], ['east', 'legend', '万神·天平判官', '商城 / 抽卡']],
    // [v0.23.0 · 李季风] 执剑皮肤：银发玄衣、金纹佩刀，使用原版 RIG 武士刀绘制（非外挂贴图/自绘）
    jifeng: [['ink', 'legend', '一念山河·执剑宗主', 'v0.23.0 新增 · 皮肤面板直接装备']]
  };
  // 空缺神话位按角色补齐（保持每角色 ≥3、热门 ≥5）
  const MYTHIC_NAMES = { ryomen: '万神·天陨宿傩', todo: '神话·不存在的记忆', yuta: '神话·纯爱星神' };
  const ACQUIRE = {
    refined: '商城 300 金币 / 抽卡 / 熟练度奖励', epic: '商城 900 金币 / 抽卡 / 熟练度 30 级', legend: '抽卡 / 星辉兑换 / 熟练度 50 级', mythic: '抽卡 / 典藏结晶兑换 / 熟练度 80 级', treasure: '200 抽保底 / 680 星辉兑换 / 满级奖励'
  };
  const SKINS = [];
  const byId = {};
  function add(sk) { sk.owned_default = false; SKINS.push(sk); byId[sk.id] = sk; }
  for (const ch in LIST) {
    LIST[ch].forEach(([series, q, name, acq], i) => {
      if (series === 'mythic_placeholder') { series = ch === 'ryomen' ? 'east' : (ch === 'todo' ? 'meme' : 'cosmos'); name = MYTHIC_NAMES[ch] || name; }
      const id = ch + '_' + series + '_' + q + (q === 'legend' && LIST[ch].filter(x => x[1] === 'legend').length > 1 ? '_' + i : '');
      const S = SERIES[series];
      add({ id, char: ch, series, quality: q, name, acquire: acq || ACQUIRE[q], desc: S.desc, story: `【${S.name}】${name}。${S.desc}`, fx: S.fx + (q === 'treasure' ? ' 三阶段进化：普通 → 觉醒（累计伤害）→ 终极（低血量/充能）。' : ''), palette: S.pal, evolving: q === 'treasure' });
    });
  }
  // 三款可进化典藏：显式阶段配色与阈值
  const TREASURES = {
    gojo_king_treasure: { stageNames: ['星冕·常服', '日蚀·觉醒', '终焉·208之王'], evolve: { stage2Damage: 350, stage3HpPct: 30 }, palettes: [{ cloth: '#181420', clothDark: '#0c0a12', lower: '#2a2233', accent: '#ffd45e', hair: '#fff3c4', hairDark: '#d9b86a', trim: '#ffd45e' }, { cloth: '#241a0a', clothDark: '#120c04', lower: '#3a2a10', accent: '#ffe28a', hair: '#ffffff', hairDark: '#ffd45e', trim: '#fff2b0' }, { cloth: '#0a0710', clothDark: '#040308', lower: '#1a1020', accent: '#ff7a3c', hair: '#fff8e0', hairDark: '#ffb347', trim: '#ffcf5a' }] },
    yuji_king_treasure: { stageNames: ['王座·校服少年', '王座·赤金觉醒', '王座·不灭之王'], evolve: { stage2Damage: 380, stage3HpPct: 30 }, palettes: [{ cloth: '#1c1a24', clothDark: '#0d0c12', lower: '#2c2838', accent: '#ffcf5a', hair: '#ffb3b8', hairDark: '#c97884', trim: '#ffd45e' }, { cloth: '#2a140c', clothDark: '#140905', lower: '#3a1e10', accent: '#ff8a3c', hair: '#ffe0a8', hairDark: '#ffb04a', trim: '#ffcf5a' }, { cloth: '#1a0808', clothDark: '#090202', lower: '#3a1010', accent: '#ff4a3c', hair: '#fff0d0', hairDark: '#ff6a4a', trim: '#ffd45e' }] },
    ryomen_king_treasure: { stageNames: ['神王·常服', '神王·黑金觉醒', '神王·终焉双面'], evolve: { stage2Damage: 360, stage3HpPct: 30 }, palettes: [{ cloth: '#181014', clothDark: '#0a0608', lower: '#2a1a20', accent: '#ffd45e', hair: '#e898a0', hairDark: '#9c4c54', trim: '#ffd45e' }, { cloth: '#20140a', clothDark: '#0c0703', lower: '#3a2410', accent: '#ffb347', hair: '#ffd0b0', hairDark: '#d98a5a', trim: '#ffe08a' }, { cloth: '#0a0610', clothDark: '#030206', lower: '#1a0c20', accent: '#ff5a3c', hair: '#fff0e0', hairDark: '#ff6a4a', trim: '#ffd45e' }] }
  };
  SKINS.forEach(s => { if (TREASURES[s.id]) Object.assign(s, TREASURES[s.id]); });
  // 李季风专属执剑皮肤：仍是原版 RIG 素体与动作，只把武器临时切换为原版 katana，并配上银发玄衣金纹。
  const JF_SWORD = SKINS.find(s => s.id === 'jifeng_ink_legend');
  if (JF_SWORD) {
    JF_SWORD.name = '一念山河·执剑宗主';
    JF_SWORD.acquire = 'v0.23.0 新增 · 皮肤面板直接装备';
    JF_SWORD.desc = '银发束带，玄衣金纹，掌中一柄寒锋长刀。四季风起，剑意随行。';
    JF_SWORD.story = '【水墨江湖·一念山河】执剑宗主。原版 RIG 绘制的持剑姿态：银白长发、墨色衣衫、冰蓝暗纹与金色刀镡；出招时随原版拔刀、挥斩与收势动作显现剑光。';
    JF_SWORD.fx = '原版 RIG 武士刀 · 银发玄衣 · 金纹刀镡 · 冰蓝衣饰。';
    JF_SWORD.rig = {
      weapon: 'katana', atk: 'slash', katanaGrip: '#ffd45e',
      hair: '#e8f1ff', hairDark: '#9fb4cf', bandColor: '#ffd45e',
      cloth: '#202b3c', clothDark: '#101724', lower: '#1b2638',
      accent: '#8fe8ff', trim: '#ffd45e', collar: '#eef7ff', cuff: '#ffd45e', pin: '#ffd45e'
    };
  }
  // 全角色满级专属典藏：为尚未拥有典藏的角色补齐「黄金典藏·208之王」系列（可进化）
  const EXTRA_T = { todo: '不存在的王座', nanami: '七三·黄金契约', nobara: '鎏金·共鸣钉', fuzhu: '十影·黄金王朝', yuta: '纯爱·黄金星王', toji: '天与·黄金王者', higuruma: '天平·黄金庭王', meng: '幻梦·黄金之王' };
  Object.keys(EXTRA_T).forEach((ch, idx) => {
    const id = ch + '_king_treasure'; if (byId[id]) return;
    const hairPal = [['#f0d0a0', '#1a1420', '#ffd45e'], ['#ffe6a8', '#241a0c', '#ffb347'], ['#fff4d8', '#12081a', '#ff6a3c']][idx % 3];
    add({ id, char: ch, series: 'king', quality: 'treasure', name: '黄金典藏·' + EXTRA_T[ch], acquire: '熟练度 100 级专属 / 200 抽保底 / 680 星辉兑换', desc: SERIES.king.desc, story: `【黄金典藏·208之王】${EXTRA_T[ch]}。当 ${ch} 走到第 100 级，王座为其亮起：这是只属于满级者的典藏衣装。`, fx: SERIES.king.fx + ' 三阶段进化：普通 → 觉醒（累计伤害）→ 终极（低血量/充能）。', palette: ['#ffe08a', '#1a140a', '#ffb347'], evolving: true, stageNames: ['黄金·常服', '黄金·觉醒', '黄金·终焉之王'], evolve: { stage2Damage: 360, stage3HpPct: 30 }, palettes: [{ cloth: '#1c1622', clothDark: '#0c0812', lower: '#2e2238', accent: '#ffd45e', hair: hairPal[0], hairDark: '#c8a050', trim: '#ffd45e' }, { cloth: '#2a1c0c', clothDark: '#120b04', lower: '#3e2a10', accent: '#ffb347', hair: hairPal[1], hairDark: '#ffb04a', trim: '#ffe08a' }, { cloth: '#160a10', clothDark: '#07030a', lower: '#2a1020', accent: '#ff6a3c', hair: hairPal[2], hairDark: '#ff6a4a', trim: '#ffd45e' }] });
  });
  // 隐藏皮肤（8 款）：未解锁前大厅显示神秘剪影
  const HIDDEN = [
    { id: 'hidden_break', char: 'todo', name: '破防了', quality: 'epic', series: 'meme', hint: '听说连续输掉很多局的人，会看见一个痛哭的壮汉……', cond: '连续失败 10 次', palette: ['#ff9a9a', '#5a2a3a', '#ffd45e'], seriesName: '隐藏限定·精神状态彻底失控' },
    { id: 'hidden_thick', char: 'toji', name: '命真硬', quality: 'mythic', series: 'abyss', hint: '只剩最后一点生命时仍然站着的人，才配穿上它。', cond: '以剩余 1 点生命赢得一局', palette: ['#ff5a3a', '#120608', '#ffcf5a'], seriesName: '隐藏限定·死线' },
    { id: 'hidden_pressure', char: 'nanami', name: '抗压之王', quality: 'legend', series: 'meme', hint: '被击倒一百次，依然按时打卡上班。', cond: '累计被击败 100 次', palette: ['#9fb7d8', '#18202c', '#ffd45e'], seriesName: '隐藏限定·社畜之王' },
    { id: 'hidden_basic', char: 'yuji', name: '平A战神', quality: 'mythic', series: 'meme', hint: '不使用任何技能赢下一场战斗？真的假的？', cond: '整场不释放技能并取得胜利', palette: ['#ffd0a0', '#1a2438', '#ff7a5a'], seriesName: '隐藏限定·返璞归真' },
    { id: 'hidden_allround', char: 'gojo', name: '208全能王', quality: 'legend', series: 'campus', hint: '每个同学都赢过一次，包括最不服输的那位。', cond: '使用全部 11 名角色各取得一次胜利', palette: ['#fff2c8', '#24345c', '#ffd45e'], seriesName: '隐藏限定·全能学委' },
    { id: 'hidden_dodge', char: 'yuta', name: '摸不到我', quality: 'mythic', series: 'cosmos', hint: '连续五次完美闪避，衣角都没有被碰到。', cond: '连续完成 5 次完美闪避', palette: ['#b8a8ff', '#14102a', '#7fe0ff'], seriesName: '隐藏限定·残影' },
    { id: 'hidden_night', char: 'nobara', name: '明天还要上课', quality: 'epic', series: 'meme', hint: '在深夜打开游戏的人，会被这套睡衣记住。', cond: '当地 23:00–05:00 之间进入战斗', palette: ['#ffd7e8', '#2a2440', '#9f8cff'], seriesName: '隐藏限定·深夜特供' },
    { id: 'hidden_graduate', char: 'meng', name: '毕业快乐', quality: 'treasure', series: 'campus', hint: '完成所有角色的专属挑战之后，黑板上会留下四个字。', cond: '完成全部角色专属挑战', palette: ['#fff5d8', '#2a2448', '#ffd45e'], seriesName: '隐藏限定·毕业典礼', evolving: true, stageNames: ['毕业礼服', '青春觉醒', '208 永恒'], evolve: { stage2Damage: 320, stage3HpPct: 30 }, palettes: [{ cloth: '#2a2440', clothDark: '#141024', lower: '#3a3050', accent: '#ffd45e', hair: '#fff3d8', hairDark: '#d9b86a', trim: '#ffd45e' }, { cloth: '#3a2c50', clothDark: '#1a1230', lower: '#4a3a68', accent: '#9fdcff', hair: '#ffffff', hairDark: '#9fdcff', trim: '#ffe89a' }, { cloth: '#fff2d8', clothDark: '#d8b87a', lower: '#ffe8b8', accent: '#ffb347', hair: '#fff8e8', hairDark: '#ffd45e', trim: '#ffd45e' }] }
  ];
  const REAL_HIDDEN = HIDDEN.map(h => ({ ...h, hidden: true, acquire: '隐藏条件解锁：' + h.cond, desc: h.hint, story: `【${h.seriesName}】${h.name}。${h.hint}`, fx: '隐藏专属衣装：随品质附带专属光效与粒子。', evolve: h.evolve, stageNames: h.stageNames, palettes: h.palettes }));
  const ALL = SKINS.concat(REAL_HIDDEN);
  ALL.forEach(s => byId[s.id] = s);
  window.SKIN_DB = { QUALITY: Q, QR, SERIES: Object.assign({}, SERIES, { hidden: { name: '隐藏限定', short: '隐藏限定', pal: ['#ffffff', '#d694ff', '#ffd45e'], desc: '满足隐藏条件后才会显形的专属衣装。', fx: '神秘剪影、解锁后专属光效。' } }), CHARS: LIST, SKINS: ALL, HIDDEN: REAL_HIDDEN, byId };
})();
