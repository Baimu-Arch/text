/* 李季风 · 猪咪宗宗主 · 冰火季风体质
 * 独立角色模块：数据注册、冬季/夏季形态、技能、状态、自绘与全部特效。
 * 依赖 game.js 暴露的全局角色接口（CHARS / SKILL / RIG / CAST / damageSukuna 等）。
 */
(function () {
  'use strict';
  if (window.JIFENG_CHARACTER) return;
  const J = window.JIFENG_CHARACTER = {
    version: '1.0.0', victims: [], _fx: [],
  };
  const safe = (fn, fallback) => { try { return fn(); } catch (e) { return fallback; } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const SEC = 60;
  const ICE_COLOR = '#79e6ff', FIRE_COLOR = '#ff9a4d';
  function jfOnline() { return typeof NETG !== 'undefined' && !!(NETG && NETG.on); }

  /* ====================== 角色数据注册 ====================== */
  const CHAR_DATA = {
    name: '李季风', tag: '猪咪宗宗主 · 冰火季风', hp: 1320, speed: 5.0, jumps: 2, color: '#69ddf7',
    passive: '特性「四季轮回」：冬季使用极寒武技，开启领域 2 秒后转为夏季火形态。季节只由玩家按 R 自主切换，领域结束或大招结束都不会自动变回冬季，方便叠加安全隐患。特性「常年的不良饮食」：因常年饮食不规律使不出普通第一段跳，但可以直接蹬地使出一段跳得较低的「二段跳」；每次腾空只能使用一次，落地后恢复。',
    skills: {
      q: { name: '猪咪拳 / 烈火猪咪拳', cd: 300, desc: '【冬·猪咪拳】冲刺，150 伤害、眩晕 3 秒；极冰印记破坏 +200，冰龙长剑强化时破碎 +250 并施加 5 秒易伤。\n【夏·烈火猪咪拳】原地蓄力 2 秒（不可移动），随后远距离突进造成 198 伤害；命中施加 2 秒灼烧（每 0.5 秒 67 伤害，每跳叠加 1 层安全隐患）。命中带极冰印记的敌人触发「融化」额外 150。蓄力或刚释放时按 R 可释放组合技1「借过一下」。' },
      e: { name: '极寒之戟一型 / 鬼火', cd: 360, desc: '【冬·极寒之戟一型】五把冰矛，每把 48.7（共 243.5），减速 3 秒、极冰印记 5 秒；冰龙长剑强化时每把 78（共 390）、冻结 2 秒、印记 11 秒。\n【夏·鬼火】一段凝聚 10 枚，二段齐射；每发 15 伤害并叠加 10 层安全隐患。命中带极冰印记的敌人时每枚额外 +5 伤害、+0.5 层。技能结束无论是否命中都会解除极冰印记。\n【领域＋鬼火】「冰火两重天」：五冰矛加五鬼火。' },
      f: { name: '极寒之剑二式 / 淬火工艺', cd: 900, desc: '【冬·极寒之剑二式】冰龙长剑强化 15 秒：普攻 60、减速 2 秒、范围提升，结束后飞剑造成 60 伤害、冻结 2 秒并施加 10 秒极冰印记。\n【夏·淬火工艺】通常不可单独使用：烈火猪咪拳蓄力时按 F，使其命中额外 +5 层安全隐患；鬼火一段时按 F，使每发额外 +2 层，并在鬼火结束后消耗全部安全隐患引爆【纵火】（每层 20 伤害）。\n【夏·转冬窗口】F 变为「滚木」；按 R→Q（蓄力中暂缓转冬）→Q 释放后按 F 触发大招「猪咪的荣誉」。' },
      r: { name: '领域展开 · 四时轮转', cd: 1800, desc: '展开季风领域，2 秒后切换季节：冬季展开转夏季；夏季展开转回冬季；领域结束也会回归冬季。夏季转冬的 2 秒窗口内：E 暂变为「冰火两重天」，F 暂变为「滚木」，可衔接大招。' },
      atk: { name: '冰火普攻', cd: 16, desc: '普通状态 30 伤害；冬季冰龙长剑强化时 60 伤害并减速 2 秒。夏季普攻附加 8 点/秒、持续 3 秒的灼烧。' },
      blink: { name: '季风身法', cd: 150, desc: '朝移动方向闪身，短暂无敌；烈火猪咪拳蓄力与大招期间不可闪身。' },
    },
    win: { t: '四 季 归 一', s: '「猪咪宗，今日重开山门。」' },
    lose: { t: '寒 冬 未 尽', s: '「季风……还会再起。」' },
    lose2: { t: '山 门 暂 闭', s: '「下一季，再分高下。」' },
  };
  const PANEL_DATA = {
    passive: '「四季轮回」：冬季极寒武技，夏季火形态。火形态核心资源为敌人的「安全隐患」：灼烧每跳叠 1 层，鬼火每发叠 10 层；纵火每层造成 20 点火焰伤害。',
    q: '「烈火猪咪拳」：站立蓄力 2 秒后远距离突进，198 伤害，施加 2 秒灼烧（每 0.5 秒 67 伤害并叠 1 层安全隐患）；命中极冰印记额外 150「融化」。蓄力中按 R：组合技1「借过一下」。',
    e: '「鬼火」：一段凝聚 10 枚，二段齐射，每发 15 伤害、+10 层安全隐患；打带极冰印记目标每发 +5 伤害、+0.5 层；技能结束必清极冰印记。转冬过渡窗口变为「冰火两重天」。',
    f: '「淬火工艺」：本身不可用。Q 蓄力或鬼火一段时按 F 强化该技能；鬼火强化后结束引爆纵火。转冬窗口变为「滚木」，可接大招。',
    r: '「四时轮转」：冬季展开 2 秒后转夏；夏季按 R 开始转回冬季。转冬尚未完成时 E→冰火两重天、F→滚木。依次 R→Q（蓄力期间暂缓转冬）→Q 释放后按 F：大招「猪咪的荣誉」——蒙命龙三连猪咪拳（每拳 40）＋李季风强化烈火猪咪拳、额外 10 层安全隐患并引爆全部隐患，结束强制回冬。',
    atk: '普通 30 伤害；夏季普攻附带持续灼烧。',
    blink: '朝移动方向闪身，短暂无敌。',
  };
  // 夏季火形态 HUD：基础为烈火猪咪拳 / 鬼火 / 淬火工艺，界面按当前连招状态动态换名
  const SUMMER_SKILLS = {
    q: { name: '烈火猪咪拳', short: '烈火拳', desc: '蓄力两秒：198 伤害、灼烧每 0.5 秒 67、每跳 +1 安全隐患；极冰印记融化 +150。' },
    e: { name: '鬼火', short: '鬼火', desc: '一段凝聚 10 枚，二段齐射；每发 15 伤害 +10 层安全隐患，印记目标 +5 伤害 +0.5 层，结束清除极冰印记。' },
    f: { name: '淬火工艺', short: '淬火', desc: '配合 Q 蓄力或 E 一段使用：Q 命中额外 +5 层；鬼火每发 +2 层，结束时引爆纵火。' },
  };
  const SUMMER_SPECIAL = {
    ePending: { name: '冰火两重天', short: '冰火', desc: '领域切换窗口：五冰矛与五鬼火同时轰击。' },
    fRoll: { name: '滚木', short: '滚木', desc: '领域转冬窗口：向前滚出燃木，80 伤害并眩晕 1.5 秒。' },
    ult: { name: '猪咪的荣誉', short: '猪咪荣誉', desc: '蒙命龙三连猪咪拳每拳 40；李季风强化烈火猪咪拳额外 +10 层安全隐患并引爆全部隐患。' },
  };
  J.skillInfo = function (slot, actor) {
    const st = actor && actor._jf;
    if (st && st.summer) {
      if (slot === 'q' || slot === 'e' || slot === 'f') {
        if (slot === 'e' && pendingToWinter(st)) return SUMMER_SPECIAL.ePending;
        if (slot === 'f') {
          if (pendingToWinter(st)) return st.ultSeq === 'await_roll' ? SUMMER_SPECIAL.ult : SUMMER_SPECIAL.fRoll;
          return SUMMER_SKILLS.f;
        }
        return SUMMER_SKILLS[slot];
      }
    }
    const sk = CHAR_DATA.skills[slot];
    return sk ? { name: sk.name, desc: sk.desc } : null;
  };
  J.hudShort = function (slot, actor, fallback) {
    const info = J.skillInfo(slot, actor);
    if (info && info.short) return info.short;
    if (actor && actor._jf && actor._jf.summer && slot === 'atk') return '冰火普攻';
    return fallback;
  };
  J.isSummer = function (actor) { return !!(actor && actor._jf && actor._jf.summer); };
  J.SUMMER_SKILLS = SUMMER_SKILLS;

  if (typeof CHARS !== 'undefined') CHARS.jifeng = CHAR_DATA;
  if (typeof PANEL !== 'undefined') PANEL.jifeng = PANEL_DATA;
  if (typeof RIG !== 'undefined' && RIG.CHARS) {
    /* 原版画风：不再使用自绘人物，直接沿用游戏原生 RIG 素体 / 五官 / 衣装绘制。
       以原版乙骨忧太的偏襟立领制服素体为基底，换成李季风的玄蓝长发、冰蓝镶边与金饰。 */
    RIG.CHARS.jifeng = Object.assign({}, RIG.CHARS.yuta, {
      name: '李季风', tag: '猪咪宗宗主 / 冰火双修 / 季风体质',
      hair: '#1b2c4a', hairDark: '#0a1426', hairType: 'longpony', hairLen: 1.42, bandColor: '#ffd166',
      skin: '#f2d7c0', skinDark: '#d3ad92',
      cloth: '#172b48', clothDark: '#0b182b', lower: '#18283e', accent: '#77e4ff',
      outfit: 'offsetJacket', collar: '#eef8ff', cuff: '#c5f1ff', pin: '#ffb45c',
      shoe: 'boot', shoeColor: '#15263a', soleColor: '#091321',
      weapon: 'none', atk: 'punch',
      gameScale: 1.15, height: 60,
    });
    /* 夏季形态：仍是同一套原版 RIG 绘制、同一张脸型与衣装，只换成夏季（火）配色。
       冬季 = 玄蓝长发 + 冰蓝镶边；夏季 = 赤栗长发 + 焰金镶边 + 绯红深衣。 */
    RIG.CHARS.jifengSummer = Object.assign({}, RIG.CHARS.jifeng, {
      name: '李季风 · 夏季形态',
      hair: '#3a202d', hairDark: '#1b0d18', bandColor: '#ffe08a',
      skin: '#f7d9bd', skinDark: '#d9ae8e',
      cloth: '#4d1c26', clothDark: '#2a0e18', lower: '#341722', accent: '#ffad5a',
      collar: '#fff0d2', cuff: '#ffd08a', pin: '#ffe08a',
      shoeColor: '#30161a', soleColor: '#140709',
    });
  }
  if (typeof PLAYER_BOX !== 'undefined') PLAYER_BOX.jifeng = { w: 36, h: 74 };
  if (typeof CHAR_RAIL_ORDER !== 'undefined' && CHAR_RAIL_ORDER.indexOf('jifeng') < 0) CHAR_RAIL_ORDER.push('jifeng');
  // 分类归入「208班」（与腐竹、蒙命龙同组），不再单开「猪咪宗」阵营
  if (typeof CHAR_FACTIONS !== 'undefined') {
    const class208 = CHAR_FACTIONS.find(f => f.name === '208班') || CHAR_FACTIONS.find(f => Array.isArray(f.keys) && f.keys.indexOf('fuzhu') >= 0);
    if (class208 && class208.keys.indexOf('jifeng') < 0) class208.keys.push('jifeng');
  }
  if (typeof SKILL !== 'undefined') {
    SKILL.jifeng = {
      q: function () { J.q(); }, e: function () { J.e(); }, f: function () { J.f(); },
      r: function () { J.r(); }, atk: function () { J.atk(); }, blink: function () { J.blink(); },
    };
  }

  /* ====================== 每名战士的独立状态 ====================== */
  function stateOf(g) {
    if (!g) return null;
    if (!g._jf) g._jf = { summer: false, swordT: 0, swordKind: null, swordReady: false, domainT: 0, domainStart: 0, summerAt: 0, domainTarget: true, formSwitched: false, summerFx: -999, winterFx: -999, swordFx: -999, shots: [], hang: null, melee: [], dashFx: null, formFx: -999, qCharge: null, ghost: null, ghostPending: 0, ultSeq: null, ultDeadline: -1, ult: null, fireQRecentUntil: -1 };
    return g._jf;
  }
  function actorKey(g) { return g && g.key === 'jifeng'; }
  function targetOf(g) { return safe(() => (g === A ? B : A), null) || (typeof sukuna !== 'undefined' ? sukuna : null); }
  function inRange(g, t, range, vertical) {
    if (!t || t.hp <= 0) return false;
    const dir = g.facing || 1;
    const ahead = (t.x - g.x) * dir;
    return ahead >= -20 && ahead <= range + (t.w || 34) * 0.5 && Math.abs((t.y || 0) - (g.y || 0)) <= (vertical || 150);
  }
  function hitOnce(g, amount, type, opts) {
    const t = targetOf(g);
    if (!t || t.hp <= 0) return 0;
    // [v0.24.0 联机平衡] 逐个技能单独削弱；单机 / 训练保持原数值。
    if (jfOnline() && amount > 0) {
      const key = String(type || '');
      let k = 0.6;
      if (key === 'jifeng_atk' || key === 'jifeng_sword_atk' || key === 'jifeng_dragon_sword') k = 0.6;      // 普攻 / 冰龙普攻 / 飞剑：60%→36、30%→18
      else if (key === 'jifeng_q') k = 0.6;                                                               // 猪咪拳 150→90
      else if (key === 'jifeng_destroy' || key === 'jifeng_shatter') k = 0.55;                             // 破坏 / 破碎：200→110、250→137.5
      else if (key === 'jifeng_spear') k = 0.6;                                                            // 冰矛 48.7→29.2
      else if (key === 'jifeng_spear_empowered') k = 0.6;                                                  // 强化冰矛 78→46.8
      else if (key === 'jifeng_fire_q') k = 0.55;                                                          // 烈火猪咪拳 198→108.9
      else if (key === 'jifeng_melt') k = 0.5;                                                             // 融化 150→75
      else if (key === 'jifeng_ghost' || key === 'jifeng_ghost_enhanced') k = 0.6;                         // 鬼火每发 15→9（印记额外另算）
      else if (key === 'jifeng_arson') k = 0.55;                                                           // 纵火每层实际 20→11
      else if (key === 'jifeng_borrow') k = 0.55;                                                          // 借过一下 400→220
      else if (key === 'jifeng_rolling_log') k = 0.6;                                                      // 滚木 80→48
      else if (key === 'jifeng_ult_meng_punch') k = 0.55;                                                  // 蒙命龙每拳 40→22
      else if (key === 'jifeng_summer_phoenix_detonate') k = 0.5;
      else k = 0.6;
      amount *= k;
    }
    return safe(() => withCast({ caster: g, target: t }, () => damageSukuna(amount, type || 'jifeng_skill', 0, false, opts || {})), 0) || 0;
  }
  function trackVictim(t) {
    if (t && J.victims.indexOf(t) < 0) J.victims.push(t);
  }
  function applyMark(t, frames) {
    if (!t) return;
    t._jfFrostT = Math.max(t._jfFrostT || 0, frames);
    trackVictim(t);
  }
  function consumeMark(t) { if (t) t._jfFrostT = 0; }
  function applySlow(t, frames) { if (t) t.slowT = Math.max(t.slowT || 0, frames); }
  function applyFreeze(t, frames) {
    if (!t) return;
    t.stun = Math.max(t.stun || 0, frames);
    t._jfFreezeT = Math.max(t._jfFreezeT || 0, frames);
    trackVictim(t);
  }
  function applyVuln(t, frames) {
    if (!t) return;
    t._jfVulnT = Math.max(t._jfVulnT || 0, frames);
    trackVictim(t);
  }
  function applyBurn(t, owner, frames) {
    if (!t) return;
    t._jfBurnT = Math.max(t._jfBurnT || 0, frames || 3 * SEC);
    t._jfBurnTick = SEC;
    t._jfBurnOwner = owner;
    trackVictim(t);
  }
  // 夏季专属印记「灼夏印记」：本身不增伤，由流火连珠 / 金乌命中时引爆【爆燃】
  function applySunMark(t, frames) {
    if (!t) return;
    t._jfSunT = Math.max(t._jfSunT || 0, frames);
    trackVictim(t);
  }
  function consumeSunMark(t) { if (t) t._jfSunT = 0; }
  /* ===== v0.24.0 火形态重做：安全隐患 / 灼烧 / 肉饼(zip) / 愤怒 ===== */
  function addHazard(t, n) {
    if (!t || !n) return;
    if (jfOnline()) n *= 0.5;             // 联机：所有安全隐患获取减半
    t._jfHazard = Math.round(((t._jfHazard || 0) + n) * 10) / 10;
    trackVictim(t);
  }
  function applyBlaze(t, owner) {
    if (!t) return;
    t._jfBlazeT = 2 * SEC; t._jfBlazeTick = 30; t._jfBlazeOwner = owner; trackVictim(t);
  }
  function pendingToWinter(s) { return !!(s && s.summer && s.domainT > 0 && !s.formSwitched && s.domainTarget === false); }
  function fireBuff(s) { return !!(s && s.summer && s.swordT > 0 && s.swordKind === 'fire'); }
  function applyPatty(t) {
    if (!t) return;
    t._jfPattyT = (jfOnline() ? 1.2 : 2) * SEC; t.stun = Math.max(t.stun || 0, t._jfPattyT); t._jfAnger = false; trackVictim(t);
  }
  function detonateHazards(g, t, label) {
    if (!t) return 0;
    const layers = Math.max(0, t._jfHazard || 0);
    if (layers <= 0) { floatText(t, '纵 火 · 无 隐 患', '#ffb15c', 16, 54); return 0; }
    t._jfHazard = 0;
    const dmg = layers * 20;
    hitOnce(g, dmg, 'jifeng_arson');
    safe(() => sfx.jfSunExplode(true));
    sparks(t.x, t.y - (t.h || 74) * 0.52, 46, '#ffb15c', 11, 52);
    ring(t.x, t.y - (t.h || 74) * 0.5, 145, '#ffd36a', 20, 5);
    floatText(t, (label || '纵 火') + ' · ' + layers + ' 层 = ' + (jfOnline() ? layers * 11 : dmg), '#ffd36a', 22, 58);
    safe(() => { doShake(11); doFlash('#ff9b42', .2); });
    return dmg;
  }
  function floatText(t, text, color, size, dy) {
    if (!t) return;
    safe(() => floater(t.x, t.y - (t.h || 70) - (dy || 34), text, color, size || 18));
  }
  function ring(x, y, r1, color, dur, w) {
    safe(() => fxRings.push({ x, y, t: 0, dur: dur || 14, r0: 8, r1: r1 || 70, color: color || ICE_COLOR, w: w || 3 }));
  }
  function sparks(x, y, n, color, spd, life) { safe(() => burst(x, y, n || 10, color || ICE_COLOR, spd || 5, life || 28)); }

  /* ====================== 技能：普攻 ====================== */
  J.atk = function () {
    const g = gojo; if (!actorKey(g) || g.hp <= 0) return;
    const s = stateOf(g);
    if (s.qCharge || (s.ult && frame < s.ult.end)) return;
    const buff = s.swordT > 0;
    const kind = s.swordKind || 'ice';
    // 夏季专属 F「离火金乌式」：普攻化为远程金乌火羽，不再近身挥砍
    if (buff && kind === 'fire') {
      setCd('atk', 18);
      s.formFx = frame;
      launchFireFeather(g);
      safe(() => sfx.jfFeather());
      return;
    }
    const sword = buff && kind === 'ice';
    const dmg = sword ? 60 : 30;
    const range = sword ? 190 : 112;
    setCd('atk', sword ? 18 : 15);
    s.melee.push({ due: frame + 6, dmg, range, sword, dir: g.facing || 1 });
    safe(() => sfx.jfAtk(sword, s.summer || (buff && kind === 'fire')));
    // 剑已离手化作飞行物：用普攻把它放出去
    if (s.swordReady) launchDragonSword(g);
    if (sword) {
      s.formFx = frame;
      safe(() => { doShake(1.5); });
    }
  };

  function launchFireFeather(g) {
    const s = stateOf(g);
    const dir = g.facing || 1;
    s.shots.push({ kind: 'fireFeather', born: frame, due: frame + 5, sx: g.x + dir * 26, sy: g.y - (g.h || 74) * 0.68, dir });
  }

  function resolveFireFeather(g, shot) {
    const t = targetOf(g);
    if (!t || t.hp <= 0) return;
    const dir = shot.dir || g.facing || 1;
    const ahead = (t.x - g.x) * dir;
    if (ahead < -30 || ahead > 390) { sparks(shot.sx + dir * 80, shot.sy, 5, '#ffb45c', 3, 16); return; }
    const dealt = hitOnce(g, 54, 'jifeng_fire_feather');
    if (dealt <= 0 && !train()) return;
    applyBurn(t, g);
    safe(() => sfx.jfHit(false, true));
    sparks(t.x, t.y - (t.h || 74) * 0.55, 12, '#ffb45c', 6, 26);
    ring(t.x, t.y - (t.h || 74) * 0.5, 36, '#ffd36a', 9, 2.2);
  }

  function resolveMelee(g, ev) {
    const s = stateOf(g);
    const t = targetOf(g);
    const dir = ev.dir || g.facing || 1;
    const ahead = t ? (t.x - g.x) * dir : -999;
    const hit = t && t.hp > 0 && ahead >= -24 && ahead <= ev.range + (t.w || 34) * 0.5 && Math.abs((t.y || 0) - (g.y || 0)) <= 150;
    const cx = g.x + dir * Math.min(ev.range * 0.62, 110), cy = g.y - (g.h || 74) * 0.5;
    if (!hit) return;
    const dealt = hitOnce(g, ev.dmg, ev.sword ? 'jifeng_sword_atk' : 'jifeng_atk');
    if (dealt > 0 || train()) {
      safe(() => sfx.jfHit(ev.sword, s.summer));
      if (ev.sword) applySlow(t, (jfOnline() ? 1 : 2) * SEC);
      if (s.summer) applyBurn(t, g);
      sparks(t.x, t.y - (t.h || 74) * 0.55, ev.sword ? 14 : 8, s.summer ? FIRE_COLOR : (ev.sword ? '#b8f4ff' : '#8fe8ff'), ev.sword ? 6 : 4, 24);
      if (ev.sword) ring(cx, cy + 12, 54, s.summer ? '#ffd28a' : '#a8efff', 10, 2.6);
    }
  }

  /* ====================== v0.24.0 火形态 · 技能一「烈火猪咪拳」 ====================== */
  function fireQStart(g, s) {
    if (s.qCharge || s.ghost || s.ult) return;
    s.qCharge = { start: frame, end: frame + 2 * SEC, enhanced: false };
    setCd('q', 480);
    g.vx = 0; safe(() => sfx.jfSunEcast(true));
    floatText(g, '烈火猪咪拳 · 蓄力', '#ffb15c', 17, 42);
    // 在「夏季按 R」的转冬窗口里接着蓄力：暂缓转冬，保证后续还能接 F 滚木放大招
    if (pendingToWinter(s)) { s.ultSeq = 'charging'; s.summerAt = Math.max(s.summerAt, s.qCharge.end + 2.2 * SEC); }
  }
  function releaseFireQ(g, s, q) {
    s.qCharge = null; s.fireQRecentUntil = frame + 30;
    const dir = g.facing || 1, fromX = g.x, dist = (q.enhanced ? 360 : 330) * (jfOnline() ? 0.8 : 1);
    const right = safe(() => duelRight(30), W - 30) || (W - 30);
    g.x = clamp(g.x + dir * dist, 28, right); g.vx = 0; g.blinkInvuln = Math.max(g.blinkInvuln || 0, 10);
    safe(() => sfx.jfQ(true, true));
    s.dashFx = { t: frame, fromX, toX: g.x, dir, enhanced: q.enhanced };
    const col = q.enhanced ? '#fff0a8' : '#ff9b42';
    for (let i = 0; i < 14; i++) { const p = i / 13; safe(() => particles.push({ x: fromX + (g.x - fromX) * p, y: g.y - 18 - (i % 4) * 13 - Math.sin(i) * 6, vx: -dir * (1.4 + (i % 3) * .4), vy: -.7 - (i % 3) * .3, t: 0, life: 20 + (i % 5) * 2, color: i % 3 === 0 ? '#fff5c0' : (i % 3 === 1 ? col : '#ff6a3d'), size: 3 + (i % 4) })); }
    const t = targetOf(g), lo = Math.min(fromX, g.x) - 38, hi = Math.max(fromX, g.x) + 38;
    const hit = t && t.hp > 0 && t.x >= lo && t.x <= hi && Math.abs((t.y || 0) - (g.y || 0)) <= 168;
    if (hit) resolveFireQHit(g, t, q.enhanced, false);
    if (s.ultSeq === 'charging') { s.ultSeq = 'await_roll'; s.ultDeadline = frame + 3.2 * SEC; s.summerAt = Math.max(s.summerAt, s.ultDeadline + 20); }
  }
  function resolveFireQHit(g, t, enhanced, ultBonus) {
    if (!t || t.hp <= 0) return false;
    const dealt = hitOnce(g, 198, 'jifeng_fire_q');
    if (dealt <= 0 && !train()) return false;
    const frozen = (t._jfFrostT || 0) > 0;
    if (frozen) { hitOnce(g, 150, 'jifeng_melt'); floatText(t, '融 化 +150', '#ffd36a', 21, 74); }
    applyBlaze(t, g);
    if (enhanced) addHazard(t, 5);
    if (ultBonus) { addHazard(t, 10); floatText(t, '猪咪的荣誉 · +10 安全隐患', '#ffe08a', 18, 92); }
    safe(() => sfx.jfSunQHit(enhanced));
    sparks(t.x, t.y - (t.h || 74) * .55, enhanced ? 34 : 26, enhanced ? '#ffe08a' : '#ffb15c', enhanced ? 10 : 8, 44);
    ring(t.x, t.y - (t.h || 74) * .5, enhanced ? 112 : 92, enhanced ? '#fff0a8' : '#ff9b42', 16, 4.2);
    safe(() => { doShake(enhanced ? 10 : 7); doFlash('#ffb15c', enhanced ? .18 : .1); });
    floatText(t, enhanced ? '烈 火 猪 咪 拳 · 淬 火' : '烈 火 猪 咪 拳', '#ffd36a', enhanced ? 21 : 19, 52);
    return true;
  }

  /* ============ 火形态 · 技能二「鬼火」 / 领域过渡期「冰火两重天」 ============ */
  function startGhost(g, s) {
    if (s.ghost || s.qCharge || s.ult) return;
    s.ghost = { stage: 1, enhanced: false, launched: 0, start: frame }; setCd('e', 0);
    safe(() => sfx.jfSunEcast(false));
    floatText(g, '鬼火 · 凝聚十枚', '#8ff5d2', 17, 42);
  }
  function launchGhostVolley(g, s) {
    const gh = s.ghost; if (!gh || gh.stage !== 1) return;
    gh.stage = 2; gh.start = frame; gh.launched = 0; setCd('e', jfOnline() ? 660 : 480);
    floatText(g, gh.enhanced ? '鬼火 · 淬火齐射' : '鬼火 · 齐射', '#9fffe0', 17, 42);
  }
  function launchOneGhost(g, gh, idx) {
    const dir = g.facing || 1, ang = idx * Math.PI * 2 / 10, obj = g._jf || g;
    sGhostPendingInc(g);
    (g._jf.shots).push({ kind: 'ghostFire', idx, enhanced: gh.enhanced, born: frame, due: frame + 6, sx: g.x + Math.cos(ang) * 30 - dir * 8, sy: g.y - (g.h || 74) * .58 + Math.sin(ang) * 22 });
    safe(() => sfx.jfSunOrb(idx, gh.enhanced));
    if (idx === 0) gh.fireStart = frame;
  }
  function sGhostPendingInc(g) { const s = stateOf(g); s.ghostPending = (s.ghostPending || 0) + 1; }
  function resolveGhostFire(g, shot) {
    const t = targetOf(g), marked = !!(t && (t._jfFrostT || 0) > 0);
    let layers = 10 + (marked ? .5 : 0) + (shot.enhanced ? 2 : 0);
    if (t && t.hp > 0) {
      const dmg = 15 + (marked ? 5 : 0), dealt = hitOnce(g, dmg, shot.enhanced ? 'jifeng_ghost_enhanced' : 'jifeng_ghost');
      if (dealt > 0 || train()) {
        addHazard(t, layers);
        safe(() => sfx.jfSunOrbHit(shot.idx, shot.enhanced));
        sparks(t.x, t.y - (t.h || 74) * .55, shot.enhanced ? 10 : 7, shot.enhanced ? '#fff0a8' : '#8ff5d2', 5, 24);
        ring(t.x, t.y - (t.h || 74) * .5, shot.enhanced ? 44 : 32, shot.enhanced ? '#ffd36a' : '#8ff5d2', 8, 2);
      }
    }
    sGhostPendingDec(g, shot.enhanced);
  }
  function sGhostPendingDec(g, enhanced) {
    const s = stateOf(g); s.ghostPending = Math.max(0, (s.ghostPending || 0) - 1);
    if (s.ghostPending > 0) return;
    const t = targetOf(g);
    // 鬼火技能结束：四周温度升高，无论是否命中都解除极冰印记
    if (t && (t._jfFrostT || 0) > 0) { t._jfFrostT = 0; floatText(t, '极冰印记 · 蒸散', '#ffd36a', 16, 72); }
    if (enhanced && t) detonateHazards(g, t, '纵 火');
  }
  // 领域＋技能二：与冬季共用同一组合技——冰火两重天（五冰矛 + 五鬼火）
  function castIceFireTwice(g, s) {
    if (s.ghost || s.qCharge || s.ult) return;
    setCd('e', jfOnline() ? 660 : 480); safe(() => sfx.jfSunEcast(true));
    s.hang = { castFrame: frame, enhanced: false, launched: 0, dmg: 48.7, fire: false, mixed: true };
    s.iceFireExtra = { start: frame, launched: 0 };
    floatText(g, '冰火两重天 · 组合技', '#bff6ff', 18, 42);
  }

  /* ============ 火形态 · 技能三「淬火工艺」/ 过渡「滚木」/ 组合技 / 大招 ============ */
  function castBorrow(g, s) {
    const q = s.qCharge; s.qCharge = null; s.ultSeq = null; s.ultDeadline = -1;
    setCd('r', jfOnline() ? 2700 : 1800); setCd('q', Math.max(480, g.cds.q || 0));
    const dir = g.facing || 1, fromX = g.x, right = safe(() => duelRight(30), W - 30) || (W - 30);
    g.x = clamp(g.x + dir * (jfOnline() ? 470 : 620), 28, right); g.vx = 0; g.blinkInvuln = Math.max(g.blinkInvuln || 0, 16);
    safe(() => sfx.jfQ(true, true)); safe(() => doShake(8));
    s.dashFx = { t: frame, fromX, toX: g.x, dir, enhanced: true };
    for (let i = 0; i < 18; i++) { const p = i / 17; safe(() => particles.push({ x: fromX + (g.x - fromX) * p, y: g.y - 18 - (i % 5) * 11, vx: -dir * (2 + (i % 4) * .5), vy: -.6 - (i % 3) * .4, t: 0, life: 22 + i % 6, color: i % 2 ? '#ffd36a' : '#ff8a3d', size: 3 + i % 4 })); }
    floatText(g, '借 过 一 下 !', '#ffe08a', 24, 48);
    const t = targetOf(g), lo = Math.min(fromX, g.x) - 42, hi = Math.max(fromX, g.x) + 42;
    if (t && t.hp > 0 && t.x >= lo && t.x <= hi && Math.abs((t.y || 0) - (g.y || 0)) <= 175) {
      hitOnce(g, 400, 'jifeng_borrow'); applyPatty(t);
      safe(() => sfx.jfSunExplode(true));
      sparks(t.x, t.y - (t.h || 74) * .5, 44, '#ffe08a', 11, 54); ring(t.x, t.y - (t.h || 74) * .5, 150, '#ffd36a', 20, 5);
      floatText(t, '肉 饼 · zip. 2秒', '#ffd36a', 22, 58);
      safe(() => { doShake(12); doFlash('#ffd36a', .24); });
    }
  }
  function castRollingLog(g, s) {
    setCd('f', 900); safe(() => sfx.jfDragonLaunch());
    s.shots.push({ kind: 'rollingLog', born: frame, due: frame + 9, sx: g.x + (g.facing || 1) * 26, sy: g.y - 30, dir: g.facing || 1 });
    sparks(g.x, g.y - 28, 16, '#d9a55a', 6, 32); floatText(g, '滚 木', '#ffd36a', 19, 42);
  }
  function resolveRollingLog(g) {
    const t = targetOf(g); if (!t || t.hp <= 0) return;
    const dir = g.facing || 1, ahead = (t.x - g.x) * dir; if (ahead < -30 || ahead > 560) return;
    const dealt = hitOnce(g, 80, 'jifeng_rolling_log');
    if (dealt <= 0 && !train()) return;
    applyBurn(t, g, 3 * SEC); t.stun = Math.max(t.stun || 0, (jfOnline() ? 0.8 : 1.5) * SEC);
    safe(() => sfx.jfHit(false, true)); sparks(t.x, t.y - 34, 22, '#d9a55a', 8, 36); ring(t.x, t.y - 34, 74, '#ffd36a', 14, 4);
    floatText(t, '滚 木 · 80', '#ffd36a', 18, 54);
  }
  function castUlt(g, s) {
    s.ultSeq = null; s.ultDeadline = -1; s.qCharge = null; s.ghost = null;
    setCd('f', 1200); setCd('r', 1800);
    s.ult = { start: frame, end: frame + 86, punchFrames: [frame + 18, frame + 32, frame + 46], punched: 0, hitDone: false };
    safe(() => sfx.jfR()); safe(() => sfx.jfPhoenixLaunch());
    safe(() => announce('猪咪的荣誉', '蒙命龙 · 三连猪咪拳 —— 李季风：淬火烈火猪咪拳！', '#ffe08a', 150));
    safe(() => { doFlash('#ffd36a', .3); doShake(10); });
    sparks(g.x, g.y - (g.h || 74) * .55, 42, '#ffe08a', 10, 58); ring(g.x, g.y - 38, 180, '#ffd36a', 24, 6);
  }
  function tickUlt(g, s) {
    const u = s.ult; if (!u) return;
    const t = targetOf(g);
    while (u.punched < 3 && frame >= u.punchFrames[u.punched]) {
      u.punched++;
      if (t && t.hp > 0) { hitOnce(g, 40, 'jifeng_ult_meng_punch'); sparks(t.x, t.y - (t.h || 74) * .55, 18, '#8ff5d2', 8, 34); ring(t.x, t.y - 36, 60, '#8ff5d2', 11, 3.2); floatText(t, '蒙命龙 · 猪咪拳 40', '#a9ffe6', 17, 54 + u.punched * 13); safe(() => sfx.jfQ(false, false)); }
    }
    if (!u.hitDone && frame >= u.punchFrames[2] + 10) {
      u.hitDone = true;
      if (t && t.hp > 0) { resolveFireQHit(g, t, true, true); detonateHazards(g, t, '猪咪的荣誉 · 纵火'); }
    }
    if (frame >= u.end) { s.ult = null; }   // 大招结束不强制转冬：是否回到冬季由玩家按 R 自主选择
  }

  /* ====================== 夏季专属 Q：炎凰冲拳 ====================== */
  function summerQ(g, s) {
    const enhanced = s.swordT > 0 && s.swordKind === 'fire';
    const dir = g.facing || 1;
    const fromX = g.x;
    const dist = enhanced ? 295 : 275;
    const right = safe(() => duelRight(30), W - 30) || (W - 30);
    g.x = clamp(g.x + dir * dist, 28, right);
    g.vx = 0;
    g.blinkInvuln = Math.max(g.blinkInvuln || 0, 11);
    setCd('q', 300);
    safe(() => sfx.jfQ(enhanced, true));
    s.dashFx = { t: frame, fromX, toX: g.x, dir, enhanced };
    for (let i = 0; i < 11; i++) {
      const p = i / 10;
      safe(() => particles.push({ x: fromX + (g.x - fromX) * p, y: g.y - 16 - (i % 4) * 13 - Math.sin(i * 1.7) * 5, vx: -dir * (1.6 + (i % 3) * .45), vy: -0.8 - (i % 3) * .35, t: 0, life: 18 + (i % 6) * 2, color: i % 3 === 0 ? '#fff3b0' : (i % 3 === 1 ? '#ffb15c' : '#ff6a3d'), size: 3 + (i % 4) }));
    }
    const t = targetOf(g);
    const lo = Math.min(fromX, g.x) - 36, hi = Math.max(fromX, g.x) + 36;
    const hits = t && t.hp > 0 && t.x >= lo && t.x <= hi && Math.abs((t.y || 0) - (g.y || 0)) <= 165;
    if (hits) resolveSummerQ(g, t, enhanced);
  }

  function resolveSummerQ(g, t, enhanced) {
    const s = stateOf(g);
    const base = hitOnce(g, enhanced ? 240 : 180, enhanced ? 'jifeng_summer_q_empowered' : 'jifeng_summer_q');
    if (base <= 0 && !train()) return;
    safe(() => sfx.jfSunQHit(enhanced));
    t.stun = Math.max(t.stun || 0, enhanced ? 150 : 120);
    safe(() => { t.vx = (g.facing || 1) * 6; });
    applyBurn(t, g, enhanced ? 240 : 180);
    applySunMark(t, enhanced ? 8 * SEC : 6 * SEC);
    sparks(t.x, t.y - (t.h || 74) * 0.55, enhanced ? 30 : 22, enhanced ? '#ffe08a' : '#ffb15c', 9, 40);
    ring(t.x, t.y - (t.h || 74) * 0.5, enhanced ? 108 : 88, enhanced ? '#fff0a8' : '#ffb15c', 15, 4);
    floatText(t, enhanced ? '炎 凰 · 裂 空' : '灼 夏 印 记', enhanced ? '#fff0a8' : '#ffc66e', enhanced ? 21 : 18, 54);
    safe(() => { doShake(enhanced ? 8 : 5); doFlash('#ffc078', enhanced ? .14 : .08); });
  }

  /* ====================== 冬季 Q：猪咪拳（冲刺） ====================== */
  J.q = function () {
    const g = gojo; if (!actorKey(g) || g.hp <= 0) return;
    const s = stateOf(g);
    if (s.summer) { fireQStart(g, s); return; }
    const enhanced = s.swordT > 0 && (s.swordKind || 'ice') === 'ice';
    const dir = g.facing || 1;
    const fromX = g.x;
    const dist = 250;
    const right = safe(() => duelRight(30), W - 30) || (W - 30);
    g.x = clamp(g.x + dir * dist, 28, right);
    g.vx = 0;
    g.blinkInvuln = Math.max(g.blinkInvuln || 0, 9);
    setCd('q', 300);
    safe(() => sfx.jfQ(enhanced, s.summer));
    s.dashFx = { t: frame, fromX, toX: g.x, dir, enhanced };
    const col = enhanced ? (s.summer ? '#ffd36a' : '#c8f6ff') : (s.summer ? '#ff9a4d' : '#7de8ff');
    // 冲刺沿线冰/火残影
    for (let i = 0; i < 7; i++) {
      const p = i / 7;
      safe(() => particles.push({ x: fromX + (g.x - fromX) * p, y: g.y - 20 - (i % 3) * 16 - Math.sin(i) * 8, vx: -dir * (1 + i * .2), vy: -0.6 - (i % 2) * .5, t: 0, life: 18 + i, color: i % 2 ? col : '#ffffff', size: 3 + (i % 3) }));
    }
    const t = targetOf(g);
    const lo = Math.min(fromX, g.x) - 34, hi = Math.max(fromX, g.x) + 34;
    const hits = t && t.hp > 0 && t.x >= lo && t.x <= hi && Math.abs((t.y || 0) - (g.y || 0)) <= 165;
    if (hits) resolvePigFist(g, t, enhanced);
  };

  function resolvePigFist(g, t, enhanced) {
    const s = stateOf(g);
    const hadMark = (t._jfFrostT || 0) > 0;
    const base = hitOnce(g, 150, 'jifeng_q');
    if (base <= 0 && !train()) return;
    safe(() => sfx.jfQHit(enhanced ? 'shatter' : (hadMark ? 'destroy' : 'normal'), s.summer));
    t.stun = Math.max(t.stun || 0, (jfOnline() ? 2 : 3) * SEC);
    safe(() => { t.vx = (g.facing || 1) * 5; });
    const col = s.summer ? '#ffb15c' : '#8eeaff';
    sparks(t.x, t.y - (t.h || 74) * 0.55, 22, col, 8, 38);
    ring(t.x, t.y - (t.h || 74) * 0.5, 96, enhanced ? '#ffe7a8' : '#a9efff', 16, 4);
    safe(() => { doShake(enhanced ? 9 : 6); doFlash(enhanced ? '#ffe0a0' : '#b8f2ff', enhanced ? .16 : .1); });
    if (enhanced) {
      // 破碎：无视印记直接追加 250，并施加 5 秒易伤
      hitOnce(g, 250, 'jifeng_shatter');
      consumeMark(t);
      applyVuln(t, (jfOnline() ? 3 : 5) * SEC);
      floatText(t, '破 碎', '#ffe7a8', 24, 54);
    } else if (hadMark) {
      // 破坏：消耗极冰印记追加 200
      hitOnce(g, 200, 'jifeng_destroy');
      consumeMark(t);
      floatText(t, '破 坏', '#9ceeff', 24, 54);
    }
    if (s.summer) applyBurn(t, g);
  }

  /* ====================== 技能二：极寒之戟一型 ====================== */
  // 夏季专属 E「流火连珠」：头顶凝聚五颗离火珠，悬挂 0.5 秒后依次轰向敌人
  function summerE(g, s) {
    const enhanced = s.swordT > 0 && s.swordKind === 'fire';
    setCd('e', 360);
    safe(() => sfx.jfSunEcast(enhanced));
    s.hang = { castFrame: frame, enhanced, launched: 0, dmg: enhanced ? 82 : 55, fire: true };
    s.formFx = frame;
    safe(() => { doFlash('#ffd08a', .1); });
    floatText(g, enhanced ? '流火连珠 · 金乌' : '流火连珠', enhanced ? '#ffe08a' : '#ffb15c', 17, 42);
  }

  J.e = function () {
    const g = gojo; if (!actorKey(g) || g.hp <= 0) return;
    const s = stateOf(g);
    if (s.summer) {
      if (pendingToWinter(s)) { castIceFireTwice(g, s); return; }
      if (s.qCharge || s.ult) return;
      if (s.ghost && s.ghost.stage === 1) launchGhostVolley(g, s); else startGhost(g, s);
      return;
    }
    const enhanced = s.swordT > 0 && (s.swordKind || 'ice') === 'ice';
    setCd('e', jfOnline() ? 480 : 360);
    safe(() => sfx.jfEcast(enhanced));
    s.hang = { castFrame: frame, enhanced, launched: 0, dmg: enhanced ? 78 : 48.7 };
    s.formFx = frame;
    safe(() => { doFlash('#b9f3ff', .08); });
    floatText(g, enhanced ? '极寒之戟 · 强化' : '极寒之戟', enhanced ? '#ffe7a8' : '#9ceeff', 17, 42);
  };

  function launchSpearShot(g, h, idx) {
    const s = stateOf(g);
    const offsets = [-30, -15, 0, 15, 30];
    if (h.fire) {
      safe(() => sfx.jfSunOrb(idx, h.enhanced));
      s.shots.push({
        kind: 'fireOrb', idx, enhanced: h.enhanced, dmg: h.dmg, born: frame, due: frame + 6,
        sx: g.x + offsets[idx] * (g.facing || 1) * -1, sy: g.y - (g.h || 74) - (h.enhanced ? 48 : 42) - (idx % 2) * 5,
      });
      return;
    }
    safe(() => sfx.jfSpear(idx, h.enhanced));
    s.shots.push({
      kind: 'iceSpear', idx, enhanced: h.enhanced, dmg: h.dmg, born: frame, due: frame + 6,
      sx: g.x + offsets[idx] * (g.facing || 1) * -1, sy: g.y - (g.h || 74) - 40 - (idx % 2) * 5,
    });
  }

  function resolveIceSpear(g, shot) {
    const s = stateOf(g);
    const t = targetOf(g);
    if (!t || t.hp <= 0) return;
    const dealt = hitOnce(g, shot.dmg, shot.enhanced ? 'jifeng_spear_empowered' : 'jifeng_spear');
    if (dealt <= 0 && !train()) return;
    safe(() => sfx.jfSpearHit(shot.idx, shot.enhanced, s.summer));
    if (shot.enhanced) {
      applyFreeze(t, (jfOnline() ? 1 : 2) * SEC);
      applyMark(t, (jfOnline() ? 6 : 11) * SEC);
    } else {
      applySlow(t, (jfOnline() ? 1.5 : 3) * SEC);
      applyMark(t, (jfOnline() ? 3 : 5) * SEC);
    }
    if (s.summer) applyBurn(t, g);
    const col = s.summer ? '#ffd08a' : (shot.enhanced ? '#d8fbff' : '#8deaff');
    sparks(t.x, t.y - (t.h || 74) * 0.55, shot.enhanced ? 12 : 8, col, shot.enhanced ? 7 : 5, 24);
    ring(t.x, t.y - (t.h || 74) * 0.5, shot.enhanced ? 48 : 34, col, 9, 2);
    if (shot.idx === 4) {
      safe(() => sfx.jfMark());
      floatText(t, shot.enhanced ? '冰 封' : '极冰印记', shot.enhanced ? '#e2fbff' : '#8eeaff', 16, 56);
    }
  }

  function resolveFireOrb(g, shot) {
    const t = targetOf(g);
    if (!t || t.hp <= 0) return;
    const enhanced = !!shot.enhanced;
    const dealt = hitOnce(g, shot.dmg, enhanced ? 'jifeng_summer_e_empowered' : 'jifeng_summer_e');
    if (dealt <= 0 && !train()) return;
    safe(() => sfx.jfSunOrbHit(shot.idx, enhanced));
    // 第一颗离火珠命中时引爆「灼夏印记」：额外伤害并消耗印记
    if (shot.idx === 0 && (t._jfSunT || 0) > 0) {
      hitOnce(g, enhanced ? 240 : 180, 'jifeng_summer_detonate');
      consumeSunMark(t);
      safe(() => sfx.jfSunExplode(enhanced));
      sparks(t.x, t.y - (t.h || 74) * 0.55, enhanced ? 34 : 26, '#ffe08a', enhanced ? 10 : 8, 44);
      ring(t.x, t.y - (t.h || 74) * 0.5, enhanced ? 118 : 92, enhanced ? '#fff0a8' : '#ffc15c', 16, 4.2);
      floatText(t, enhanced ? '爆 燃 · 烈' : '爆 燃', '#ffe08a', 23, 55);
      safe(() => { doShake(enhanced ? 9 : 6); doFlash('#ffb15c', enhanced ? .16 : .1); });
    }
    applyBurn(t, g, enhanced ? 240 : 180);
    const col = enhanced ? '#ffe08a' : '#ffb15c';
    sparks(t.x, t.y - (t.h || 74) * 0.55, enhanced ? 13 : 9, col, enhanced ? 7 : 5, 26);
    ring(t.x, t.y - (t.h || 74) * 0.5, enhanced ? 46 : 34, col, 9, 2);
    if (shot.idx === 4) floatText(t, enhanced ? '金 乌 余 烬' : '离 火 灼 烧', '#ffd36a', 16, 57);
  }

  /* ====================== 技能三：极寒之剑二式 ====================== */
  J.f = function () {
    const g = gojo; if (!actorKey(g) || g.hp <= 0) return;
    const s = stateOf(g);
    if (s.summer) {
      // 淬火工艺：本身不攻击，只能在技能一蓄力 / 技能二一段凝聚时作为强化键
      if (s.qCharge) {
        s.qCharge.enhanced = true; setCd('f', 60); safe(() => sfx.jfF(true));
        sparks(g.x, g.y - 40, 22, '#ffd36a', 7, 36); ring(g.x, g.y - 36, 72, '#ffd36a', 15, 4);
        floatText(g, '淬火工艺 · 烈火猪咪拳强化', '#ffe08a', 18, 46); return;
      }
      if (s.ghost && s.ghost.stage === 1) {
        s.ghost.enhanced = true; setCd('f', 60); safe(() => sfx.jfF(true));
        sparks(g.x, g.y - 42, 22, '#8ff5d2', 7, 36); ring(g.x, g.y - 36, 70, '#ffd36a', 15, 4);
        floatText(g, '淬火工艺 · 鬼火激活纵火', '#ffe08a', 18, 46); return;
      }
      // 夏季按 R 的转冬过渡窗口：F 变为滚木；若已按 R→Q 则接 F 触发大招
      if (pendingToWinter(s)) {
        if (s.ultSeq === 'await_roll' && frame <= s.ultDeadline) { castUlt(g, s); return; }
        castRollingLog(g, s); return;
      }
      floatText(g, '淬火工艺 · 需配合技能一或技能二', '#ffd36a', 16, 42);
      return;
    }
    setCd('f', 900);
    safe(() => sfx.jfF(s.summer));
    s.swordT = (jfOnline() ? 10 : 15) * SEC;
    s.swordKind = 'ice';
    s.swordReady = false;
    s.swordFx = frame;
    s.formFx = frame;
    safe(() => { doFlash('#bff3ff', .2); doShake(4); });
    sparks(g.x, g.y - (g.h || 74) * 0.6, 26, '#aeefff', 6, 40);
    ring(g.x, g.y - (g.h || 74) * 0.55, 78, '#9ceeff', 16, 4);
    safe(() => announce('极寒之剑 · 二式', '冰龙长剑入手 —— 15 秒内强化普攻与一、二技能。', '#a9efff', 120));
  };

  function launchDragonSword(g) {
    const s = stateOf(g);
    const kind = s.swordKind || 'ice';
    s.swordReady = false;
    if (kind === 'fire') {
      safe(() => sfx.jfPhoenixLaunch());
      s.shots.push({ kind: 'firePhoenix', born: frame, due: frame + 8, sx: g.x + (g.facing || 1) * 24, sy: g.y - (g.h || 74) * 0.66 });
      safe(() => { doFlash('#ffbd6b', .14); doShake(4); });
      floatText(g, '金乌 · 离手', '#ffd36a', 15, 38);
      return;
    }
    safe(() => sfx.jfDragonLaunch());
    s.shots.push({ kind: 'dragonSword', born: frame, due: frame + 8, sx: g.x + (g.facing || 1) * 24, sy: g.y - (g.h || 74) * 0.62 });
    safe(() => { doFlash('#c8f6ff', .12); doShake(3); });
    floatText(g, '冰龙长剑 · 离手', '#d7fbff', 15, 38);
  }

  function resolveDragonSword(g, shot) {
    const s = stateOf(g);
    const t = targetOf(g);
    if (!t || t.hp <= 0) return;
    const dealt = hitOnce(g, 60, 'jifeng_dragon_sword');
    if (dealt <= 0 && !train()) return;
    safe(() => sfx.jfDragonHit(s.summer));
    applyFreeze(t, (jfOnline() ? 1 : 2) * SEC);
    applyMark(t, (jfOnline() ? 5 : 10) * SEC);
    if (s.summer) applyBurn(t, g);
    sparks(t.x, t.y - (t.h || 74) * 0.55, 26, '#c8f7ff', 9, 42);
    ring(t.x, t.y - (t.h || 74) * 0.5, 105, '#d5f8ff', 18, 5);
    floatText(t, '冰 封 · 极冰印记', '#d8fbff', 17, 58);
    safe(() => { doShake(8); });
  }

  // 夏季金乌离手后，由下一次普攻释放的火系飞行物
  function resolvePhoenix(g) {
    const s = stateOf(g);
    const t = targetOf(g);
    if (!t || t.hp <= 0) return;
    const dealt = hitOnce(g, 90, 'jifeng_summer_phoenix');
    if (dealt <= 0 && !train()) return;
    safe(() => sfx.jfPhoenixHit());
    applyBurn(t, g, 5 * SEC);
    let burstMark = false;
    if ((t._jfSunT || 0) > 0) {
      hitOnce(g, 180, 'jifeng_summer_phoenix_detonate');
      consumeSunMark(t);
      burstMark = true;
    }
    sparks(t.x, t.y - (t.h || 74) * 0.55, burstMark ? 44 : 32, '#ffd36a', burstMark ? 11 : 9, 50);
    ring(t.x, t.y - (t.h || 74) * 0.5, burstMark ? 135 : 108, '#ffe08a', 19, 5);
    floatText(t, burstMark ? '金乌 · 爆燃' : '金 乌 降 世', '#ffe08a', burstMark ? 23 : 19, 58);
    safe(() => { doShake(burstMark ? 11 : 8); doFlash('#ffb15c', burstMark ? .2 : .12); });
  }

  /* ====================== 领域：四时轮转 ====================== */
  J.r = function () {
    const g = gojo; if (!actorKey(g) || g.hp <= 0) return;
    const s = stateOf(g);
    // 组合技1「技能1＋领域」：烈火猪咪拳蓄力中按 R → 借过一下（先Q后R）
    if (s.summer && s.qCharge) { castBorrow(g, s); return; }
    setCd('r', jfOnline() ? 2700 : 1800);
    safe(() => sfx.jfR());
    const toSummer = !s.summer;              // 冬季展开转夏，夏季展开则转回冬季
    s.domainT = 15 * SEC;
    s.domainStart = frame;
    s.summerAt = frame + 2 * SEC;
    s.domainTarget = toSummer;
    s.formSwitched = false;
    s.formFx = frame;
    safe(() => { doFlash(toSummer ? '#d8f6ff' : '#ffe0b8', .36); doShake(10); });
    sparks(g.x, g.y - (g.h || 74) * 0.55, 40, toSummer ? '#c8f4ff' : '#ffc078', 9, 55);
    ring(g.x, g.y - (g.h || 74) * 0.5, 200, toSummer ? '#d6f8ff' : '#ffd49a', 26, 6);
    safe(() => announce('领域展开 · 四时轮转', toSummer ? '寒冬蓄势 —— 2 秒后转换为夏季形态。' : '夏季将尽 —— 2 秒后转回冬季形态。', toSummer ? '#bdeeff' : '#ffd49a', 150));
  };

  function enterSummer(g) {
    const s = stateOf(g);
    if (s.summer) return;
    s.summer = true;
    s.summerFx = frame;
    s.formFx = frame;
    safe(() => sfx.jfSummer());
    safe(() => { doFlash('#ffb15c', .24); doShake(8); });
    sparks(g.x, g.y - (g.h || 74) * 0.55, 38, FIRE_COLOR, 8, 52);
    ring(g.x, g.y - (g.h || 74) * 0.5, 170, '#ffd36a', 24, 5);
    if (g.hp > 0) safe(() => announce('夏季形态 · 觉醒', '季风转暖，火之力苏醒 —— 接下来攻击附带灼烧。', '#ffc66e', 130));
  }

  // 回归冬季：夏季展开领域满 2 秒，或自然领域收起时触发
  function enterWinter(g, natural) {
    const s = stateOf(g);
    if (!s.summer) return;
    s.summer = false;
    s.winterFx = frame;
    s.formFx = frame;
    safe(() => sfx.jfWinter());
    safe(() => { doFlash('#bfeaff', .2); doShake(natural ? 5 : 8); });
    sparks(g.x, g.y - (g.h || 74) * 0.55, natural ? 24 : 38, ICE_COLOR, 7, 46);
    ring(g.x, g.y - (g.h || 74) * 0.5, natural ? 120 : 170, '#b8f1ff', 22, 4);
    if (g.hp > 0) safe(() => announce('冬季形态 · 霜归', natural ? '领域收起，夏热散去 —— 回归冬季形态。' : '季风转寒，冰之力重临 —— 回归冬季形态。', '#a9efff', 120));
  }

  /* ====================== 闪身 ====================== */
  J.blink = function () {
    const g = gojo; if (!actorKey(g) || g.hp <= 0) return;
    const s = stateOf(g);
    if (s.qCharge || s.ult) return;
    setCd('blink', 150);
    safe(() => blinkMove(jfOnline() ? 105 : 145, jfOnline() ? 8 : 14, jfOnline() ? 46 : 64, s.summer ? FIRE_COLOR : ICE_COLOR, s.summer ? '季风 · 炎步' : '季风 · 冰步', 'jfBlink'));
  };

  /* ====================== 每帧推进 ====================== */
  function tickActor(g) {
    if (!actorKey(g)) return;
    const s = stateOf(g);
    if (g.hp <= 0) { s.melee.length = 0; s.shots.length = 0; s.hang = null; s.qCharge = null; s.ghost = null; s.ult = null; s.ultSeq = null; return; }
    if (s.qCharge && frame >= s.qCharge.end) releaseFireQ(g, s, s.qCharge);
    if (s.qCharge) { g.vx = 0; }
    if (s.ult) tickUlt(g, s);
    if (s.swordT > 0) {
      s.swordT--;
      if (s.swordT === 0) {
        s.swordReady = true;
        if (s.swordKind === 'fire') {
          safe(() => sfx.jfSunReady());
          floatText(g, '金乌 · 待发', '#ffe08a', 16, 40);
          ring(g.x, g.y - (g.h || 74) * 0.6, 72, '#ffd36a', 15, 3.4);
          sparks(g.x, g.y - (g.h || 74) * 0.6, 14, '#ffcf70', 5, 30);
        } else {
          safe(() => sfx.jfSwordReady());
          floatText(g, '冰龙长剑 · 待发', '#c9f7ff', 16, 40);
          ring(g.x, g.y - (g.h || 74) * 0.6, 62, '#9ceeff', 14, 3);
        }
      }
    }
    if (s.domainT > 0) {
      s.domainT--;
      if (!s.formSwitched && frame >= s.summerAt) {
        s.formSwitched = true;
        if (s.domainTarget) enterSummer(g); else enterWinter(g, false);
      }
    }
    // 已排队的近战普攻
    for (let i = s.melee.length - 1; i >= 0; i--) {
      if (frame >= s.melee[i].due) { const ev = s.melee.splice(i, 1)[0]; resolveMelee(g, ev); }
    }
    // 头顶悬挂的冰矛：0.5 秒后依次发射
    if (s.hang) {
      while (s.hang.launched < 5 && frame >= s.hang.castFrame + 30 + s.hang.launched * 6) {
        const idx = s.hang.launched++;
        launchSpearShot(g, s.hang, idx);
      }
      if (s.hang.launched >= 5) s.hang = null;
    }
    // 鬼火二段：依次发射十枚；一段仅凝聚时不消耗冷却
    if (s.ghost && s.ghost.stage === 2) {
      while (s.ghost.launched < 10 && frame >= s.ghost.start + s.ghost.launched * 3) {
        const idx = s.ghost.launched++;
        launchOneGhost(g, s.ghost, idx);
      }
      if (s.ghost.launched >= 10) s.ghost = null;
    }
    // 冰火两重天：冰矛五连之后追加五枚鬼火
    if (s.iceFireExtra && s.iceFireExtra.launched < 5 && frame >= s.iceFireExtra.start + 36 + s.iceFireExtra.launched * 6) {
      launchOneGhost(g, { enhanced: false }, s.iceFireExtra.launched++);
    }
    // 飞行物 / 冰龙长剑
    for (let i = s.shots.length - 1; i >= 0; i--) {
      if (frame >= s.shots[i].due) {
        const shot = s.shots.splice(i, 1)[0];
        if (shot.kind === 'iceSpear') resolveIceSpear(g, shot);
        else if (shot.kind === 'ghostFire') resolveGhostFire(g, shot);
        else if (shot.kind === 'rollingLog') resolveRollingLog(g);
        else if (shot.kind === 'fireOrb') resolveFireOrb(g, shot);
        else if (shot.kind === 'fireFeather') resolveFireFeather(g, shot);
        else if (shot.kind === 'firePhoenix') resolvePhoenix(g, shot);
        else if (shot.kind === 'dragonSword') resolveDragonSword(g, shot);
      }
    }
  }

  function tickVictims() {
    for (let i = J.victims.length - 1; i >= 0; i--) {
      const t = J.victims[i];
      if (!t) { J.victims.splice(i, 1); continue; }
      if ((t._jfFrostT || 0) > 0) t._jfFrostT--;
      if ((t._jfSunT || 0) > 0) t._jfSunT--;
      if ((t._jfVulnT || 0) > 0) t._jfVulnT--;
      if ((t._jfFreezeT || 0) > 0) t._jfFreezeT--;
      // 烈火猪咪拳的「灼烧」：每 0.5 秒 67 点，并在每次跳伤时叠加 1 层安全隐患
      if ((t._jfBlazeT || 0) > 0) {
        const wasTick = (t._jfBlazeTick == null ? 30 : t._jfBlazeTick) <= 1;
        t._jfBlazeT--;
        t._jfBlazeTick = (t._jfBlazeTick == null ? 30 : t._jfBlazeTick) - 1;
        if (wasTick) {
          t._jfBlazeTick = 30;
          const owner = t._jfBlazeOwner;
          if (owner && owner.hp > 0 && t.hp > 0) {
            const blazeDmg = (typeof NETG !== 'undefined' && NETG && NETG.on) ? 40 : 67;
            safe(() => withCast({ caster: owner, target: t }, () => damageSukuna(blazeDmg, 'jifeng_blaze', 0, false, { dot: true })));
            addHazard(t, 1);
            safe(() => sfx.jfSunOrbHit(0, false));
          }
        }
        if (t._jfBlazeT <= 0) t._jfBlazeOwner = null;
      }
      // 肉饼 / zip. 形态：2 秒无敌且不能行动，复原时给敌人叠加「愤怒」
      if ((t._jfPattyT || 0) > 0) {
        t._jfPattyT--; t.stun = Math.max(t.stun || 0, 1);
        if (t._jfPattyT === 0) {
          t._jfAnger = true;
          floatText(t, '愤 怒 · 下次伤害 ×3', '#ff7a5a', 20, 68);
          sparks(t.x, t.y - (t.h || 74) * .55, 26, '#ff6a4d', 8, 40); ring(t.x, t.y - 40, 100, '#ff6a4d', 18, 4);
          safe(() => sfx.jfSunExplode(true));
        }
      }
      if ((t._jfBurnT || 0) > 0 && t.hp > 0) {
        t._jfBurnT--;
        if (t._jfBurnTick == null) t._jfBurnTick = SEC;
        t._jfBurnTick--;
        if (t._jfBurnTick <= 0) {
          t._jfBurnTick = SEC;
          const owner = t._jfBurnOwner;
          if (owner && owner.hp > 0) {
            const burnDmg = (typeof NETG !== 'undefined' && NETG && NETG.on) ? 6 : 8;
            safe(() => withCast({ caster: owner, target: t }, () => damageSukuna(burnDmg, 'jifeng_burn', 0, false, { dot: true })));
          } else if (t._jfBurnT === 0) { t._jfBurnOwner = null; }
        }
      }
      if (t._jfBurnT <= 0) t._jfBurnOwner = null;
      if (!((t._jfFrostT || 0) > 0) && !((t._jfSunT || 0) > 0) && !((t._jfVulnT || 0) > 0) && !((t._jfFreezeT || 0) > 0) && !((t._jfBurnT || 0) > 0) && !((t._jfBlazeT || 0) > 0) && !((t._jfPattyT || 0) > 0) && !((t._jfHazard || 0) > 0)) J.victims.splice(i, 1);
    }
  }

  J.tickAll = function () {
    if (typeof frame === 'undefined') return;
    const list = [];
    safe(() => { if (A) list.push(A); if (B) list.push(B); });
    for (const g of list) if (actorKey(g)) tickActor(g);
    tickVictims();
  };
  J.stateOf = stateOf;
  J.moveLocked = function (g) { return !!(g && g._jf && (g._jf.qCharge || g._jf.ult)); };

  /* ====================== 自绘：李季风 ====================== */
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function limb(c, x1, y1, x2, y2, w, color, outline, ow) {
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = outline || '#0b1424'; c.lineWidth = w + (ow == null ? 3 : ow);
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    c.strokeStyle = color; c.lineWidth = w;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    c.restore();
  }

  function drawJifeng(c, pose) {
    const g = pose && pose._jfActor;
    const s = actorKey(g) ? stateOf(g) : { summer: false, swordT: 0, swordReady: false };
    const summer = !!s.summer;
    const swordOn = s.swordT > 0;
    const fr = typeof frame !== 'undefined' ? frame : 0;
    const lean = pose ? (pose.lean || 0) : 0, bob = pose ? (pose.bob || 0) : 0;
    const legA = pose ? (pose.legA || 0) : 0, legB = pose ? (pose.legB || 0) : 0, strike = pose ? (pose.strike || 0) : 0;
    const step = legA - legB;
    const breath = 1 + Math.sin(fr * 0.075) * 0.012;
    const sway = Math.sin(fr * 0.065 + (g ? (g.walkT || 0) : 0) * 0.11) * 2.6;
    const P = summer ? {
      hair: '#2c1b2a', hairMid: '#6b2c28', hairTip: '#ffb347', dark: '#351622', robe: '#412034', robeDark: '#24101e',
      ice: '#ffb85c', ice2: '#ffe4a6', fire: '#ff6a3d', fire2: '#ffd36a', edge: '#ffe9b8', glow: '#ff9a4d', irisA: '#ff9a4d', irisB: '#ffe36a',
    } : {
      hair: '#17243b', hairMid: '#274a6c', hairTip: '#79e6ff', dark: '#0b1424', robe: '#16283f', robeDark: '#0d1a2c',
      ice: '#7ce7ff', ice2: '#e0fbff', fire: '#ff6b52', fire2: '#ffb199', edge: '#ffe4a6', glow: '#6fdcff', irisA: '#55dcff', irisB: '#ff9a4d',
    };

    c.save();
    // 脚底影
    c.fillStyle = 'rgba(0,0,0,.24)'; c.beginPath(); c.ellipse(0, 1.6, 25, 4.3, 0, 0, Math.PI * 2); c.fill();
    c.translate(strike * 4.2, bob * 0.75 + Math.abs(step) * 1.5 - strike * 1.4);
    c.rotate(lean * 0.52 + step * 0.045 + strike * 0.06);
    c.scale(1 - Math.abs(step) * 0.012, breath);

    // 夏季形态：身后的火焰气息
    if (summer) {
      const aura = c.createRadialGradient(-2, -36, 4, -2, -36, 46);
      aura.addColorStop(0, 'rgba(255,170,80,.30)'); aura.addColorStop(.55, 'rgba(255,105,60,.13)'); aura.addColorStop(1, 'rgba(255,105,60,0)');
      c.fillStyle = aura; c.beginPath(); c.ellipse(-2, -38, 42, 46, 0, 0, Math.PI * 2); c.fill();
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const ph = fr * 0.08 + i * 1.7, fx = -23 + i * 15 + Math.sin(ph) * 3.2, fy = -26 - (i % 2) * 13;
        const fg = c.createLinearGradient(0, fy, 0, fy - 30);
        fg.addColorStop(0, 'rgba(255,205,95,.0)'); fg.addColorStop(.35, 'rgba(255,160,72,.42)'); fg.addColorStop(1, 'rgba(255,95,55,0)');
        c.fillStyle = fg; c.beginPath(); c.moveTo(fx - 5, fy); c.quadraticCurveTo(fx - 8 + Math.sin(ph) * 3, fy - 15, fx + Math.sin(ph + 1) * 3, fy - 34); c.quadraticCurveTo(fx + 8, fy - 15, fx + 5, fy); c.closePath(); c.fill();
      }
      c.restore();
    }

    // 长马尾：自后脑垂落，发梢染上当前季节的颜色
    const hg = c.createLinearGradient(-30, -72, 2, -18);
    hg.addColorStop(0, P.hair); hg.addColorStop(.55, P.hairMid); hg.addColorStop(1, P.hairTip);
    c.fillStyle = hg; c.strokeStyle = P.dark; c.lineWidth = 1.7; c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-3, -76);
    c.bezierCurveTo(-16, -76, -22, -65, -23, -53);
    c.bezierCurveTo(-25, -44, -31 + sway, -34, -37 + sway, -21);
    c.bezierCurveTo(-28 + sway, -25, -22, -32, -17, -40);
    c.bezierCurveTo(-12, -48, -7, -53, 2, -56);
    c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = P.ice; c.globalAlpha = .55; c.lineWidth = 1.3;
    c.beginPath(); c.moveTo(-18, -45); c.bezierCurveTo(-22, -36, -27 + sway, -29, -32 + sway, -23); c.stroke(); c.globalAlpha = 1;

    // 后摆衣袂：一冰一火
    let bg = c.createLinearGradient(-30, -33, -6, -12); bg.addColorStop(0, P.ice); bg.addColorStop(1, P.ice2);
    c.fillStyle = bg; c.strokeStyle = P.dark; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(-7, -34); c.bezierCurveTo(-16, -35, -26 + sway * .6, -28, -41 + sway, -13); c.bezierCurveTo(-31 + sway, -17, -22 + sway * .5, -17, -13, -20); c.closePath(); c.fill(); c.stroke();
    bg = c.createLinearGradient(8, -34, 20, -15); bg.addColorStop(0, P.fire); bg.addColorStop(1, P.fire2);
    c.fillStyle = bg; c.beginPath(); c.moveTo(6, -33); c.bezierCurveTo(15, -33, 22, -29, 31 + sway * .4, -18); c.bezierCurveTo(23, -20, 17, -18, 11, -21); c.closePath(); c.fill(); c.stroke();

    // 双腿：深色长裤 + 翘头短靴
    const la = legA * 3.8, lb = legB * 3.8;
    limb(c, -6, -24, -8 - la * .45, -6, 8.2, '#24354d', P.dark, 3);
    c.fillStyle = '#1b2a40'; c.strokeStyle = P.dark; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(-13 - la * .45, -7); c.quadraticCurveTo(-12 - la * .45, -2, -5 - la * .45, -1.5); c.lineTo(4 - la * .3, -1.5); c.quadraticCurveTo(7 - la * .3, -4, 2 - la * .45, -7); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = P.edge; c.fillRect(-10 - la * .45, -7.2, 10, 1.6);
    limb(c, 6, -24, 8 + lb * .45, -6, 8.6, '#2c405e', P.dark, 3);
    c.fillStyle = '#21324c'; c.beginPath(); c.moveTo(3 + lb * .45, -7); c.quadraticCurveTo(4 + lb * .45, -2, 11 + lb * .45, -1.5); c.lineTo(20 + lb * .3, -1.5); c.quadraticCurveTo(23 + lb * .3, -4, 18 + lb * .45, -7); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = summer ? P.fire2 : P.edge; c.fillRect(6 + lb * .45, -7.2, 11, 1.7);

    // 后臂
    limb(c, -11, -49, -17, -39, 7.4, summer ? '#5b2630' : '#1d3652', P.dark, 3);
    limb(c, -17, -39, -13, -32, 6.6, '#253a54', P.dark, 2.8);
    c.fillStyle = '#f0cfb4'; c.strokeStyle = P.dark; c.lineWidth = 1.4; c.beginPath(); c.arc(-13, -31.2, 3.4, 0, Math.PI * 2); c.fill(); c.stroke();

    // 躯干外袍
    c.save();
    c.beginPath(); c.moveTo(-13, -52); c.quadraticCurveTo(-15, -43, -10, -29); c.lineTo(9, -29); c.quadraticCurveTo(15, -43, 13, -52); c.quadraticCurveTo(0, -56, -13, -52); c.closePath();
    const tg = c.createLinearGradient(0, -54, 0, -28); tg.addColorStop(0, P.robe); tg.addColorStop(1, P.robeDark);
    c.fillStyle = tg; c.fill(); c.strokeStyle = P.dark; c.lineWidth = 2; c.stroke();
    c.save(); c.clip();
    // 左襟：冰
    let pg = c.createLinearGradient(-13, -53, 1, -29); pg.addColorStop(0, P.ice2); pg.addColorStop(.42, P.ice); pg.addColorStop(1, summer ? '#b54b2c' : '#2679b5');
    c.fillStyle = pg; c.beginPath(); c.moveTo(-15, -55); c.lineTo(-1.5, -56); c.lineTo(3, -28); c.lineTo(-11, -28); c.closePath(); c.fill();
    // 右襟：火
    pg = c.createLinearGradient(1, -53, 14, -29); pg.addColorStop(0, P.fire2); pg.addColorStop(.5, P.fire); pg.addColorStop(1, summer ? '#ffb24d' : '#b52e4f');
    c.fillStyle = pg; c.beginPath(); c.moveTo(1.5, -56); c.lineTo(15, -55); c.lineTo(11, -28); c.lineTo(3, -28); c.closePath(); c.fill();
    // 中央深色衣缝 + 金边
    c.strokeStyle = P.edge; c.lineWidth = 1.15; c.globalAlpha = .9;
    c.beginPath(); c.moveTo(1.5, -53); c.lineTo(3, -29); c.stroke();
    c.globalAlpha = .45; c.strokeStyle = '#ffffff'; c.lineWidth = .9;
    c.beginPath(); c.moveTo(-10.5, -50); c.lineTo(-5.5, -32); c.moveTo(10.5, -50); c.lineTo(7.5, -32); c.stroke();
    c.restore();
    c.restore();

    // 金边腰带与双色玉扣
    rr(c, -10.5, -36.3, 21, 5, 2.2); c.fillStyle = summer ? '#ffcf6e' : '#e8c26a'; c.fill(); c.strokeStyle = P.dark; c.lineWidth = 1.4; c.stroke();
    c.fillStyle = summer ? '#fff1bd' : '#bff4ff'; c.beginPath(); c.moveTo(1.4, -36.5); c.lineTo(4.6, -33.8); c.lineTo(1.4, -31.1); c.lineTo(-1.8, -33.8); c.closePath(); c.fill(); c.strokeStyle = P.dark; c.lineWidth = 1; c.stroke();
    // 腰带垂穗
    c.strokeStyle = '#d8a94a'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-6, -31.5); c.quadraticCurveTo(-8 + sway * .2, -26, -9 + sway * .25, -21); c.stroke();
    c.fillStyle = P.ice; c.beginPath(); c.ellipse(-9 + sway * .25, -20, 1.8, 3.1, .25, 0, Math.PI * 2); c.fill();

    // 前臂 + 手（随挥击前伸）
    const hx = 25 + strike * 8 + Math.sin((g ? g.walkT || 0 : 0) * .1) * .8, hy = -42 - strike * 2.2;
    limb(c, 11, -49, 20 + strike * 2, -39, 7.8, summer ? '#7a2c24' : '#214465', P.dark, 3);
    limb(c, 20 + strike * 2, -39, hx, hy, 6.8, summer ? '#a43a28' : '#2f5b7d', P.dark, 2.8);
    // 袖口金边
    c.strokeStyle = P.edge; c.lineWidth = 1.6; c.beginPath(); c.moveTo(hx - 2.3, hy + 2.2); c.lineTo(hx + 2.2, hy - 2.3); c.stroke();

    // 脖颈与头部
    c.fillStyle = '#e9c3a8'; c.strokeStyle = P.dark; c.lineWidth = 1.3; rr(c, -3.3, -58, 6.6, 7, 2.5); c.fill(); c.stroke();
    const face = c.createRadialGradient(-4, -68, 2, 0, -64, 18); face.addColorStop(0, '#fff0e0'); face.addColorStop(.72, '#f3d3ba'); face.addColorStop(1, '#d8ac90');
    c.fillStyle = face; c.strokeStyle = P.dark; c.lineWidth = 1.7;
    c.beginPath(); c.ellipse(-0.6, -64.5, 12.4, 14.2, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    // 耳朵
    c.fillStyle = '#efcdb2'; c.beginPath(); c.ellipse(-12.2, -63.5, 2.7, 4, -.15, 0, Math.PI * 2); c.fill(); c.stroke();
    // 半睁异色瞳：左冰右火
    function eye(x, y, col, dir) {
      c.save();
      c.fillStyle = '#fbfdff'; c.strokeStyle = P.dark; c.lineWidth = 1.1;
      c.beginPath(); c.moveTo(x - 3.6 * dir, y + .4); c.quadraticCurveTo(x, y - 2.8, x + 3.9 * dir, y + .2); c.quadraticCurveTo(x, y + 3.5, x - 3.6 * dir, y + .4); c.closePath(); c.fill(); c.stroke();
      const ig = c.createRadialGradient(x, y, .3, x, y, 2.7); ig.addColorStop(0, '#ffffff'); ig.addColorStop(.28, col); ig.addColorStop(1, P.dark);
      c.fillStyle = ig; c.beginPath(); c.arc(x + .3 * dir, y + .25, 2.35, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#111827'; c.beginPath(); c.arc(x + .5 * dir, y + .25, 1.05, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x - .45 * dir, y - .45, .55, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    eye(-5.3, -63.6, P.irisA, 1); eye(6.1, -63.8, P.irisB, 1);
    // 剑眉 + 自信嘴角
    c.strokeStyle = P.hair; c.lineWidth = 1.55; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-9.2, -67.3); c.lineTo(-2.5, -68.1); c.moveTo(3.3, -68.2); c.lineTo(9.9, -67.2); c.stroke();
    c.strokeStyle = '#8f4b43'; c.lineWidth = 1.15; c.beginPath(); c.moveTo(-1.2, -56.9); c.quadraticCurveTo(2.6, -55.5, 6.2, -57.3); c.stroke();
    c.strokeStyle = 'rgba(180,105,95,.45)'; c.lineWidth = .8; c.beginPath(); c.moveTo(5.3, -57); c.lineTo(6.6, -57.8); c.stroke();

    // 前发：玄色长发、冰火发梢与侧刘海
    c.fillStyle = P.hair; c.strokeStyle = P.dark; c.lineWidth = 1.6; c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-13.5, -66); c.bezierCurveTo(-15.5, -75, -9, -81.3, -.6, -81.2); c.bezierCurveTo(8, -81.4, 15.2, -75, 13.2, -64.2);
    c.lineTo(10.8, -67.5); c.quadraticCurveTo(10, -71.3, 7.3, -73.2); c.quadraticCurveTo(5.2, -69, 1.6, -68); c.quadraticCurveTo(-1.3, -68.5, -3.4, -73.8);
    c.quadraticCurveTo(-6.7, -68.9, -10.3, -68.2); c.quadraticCurveTo(-11.7, -66.8, -13.5, -66); c.closePath(); c.fill(); c.stroke();
    // 两侧长鬓
    let hl = c.createLinearGradient(-14, -72, -12, -45); hl.addColorStop(0, P.hair); hl.addColorStop(.7, P.hairMid); hl.addColorStop(1, P.hairTip);
    c.fillStyle = hl; c.beginPath(); c.moveTo(-12.6, -70); c.bezierCurveTo(-17, -62, -17.4, -52, -14.6 + sway * .25, -42.5); c.bezierCurveTo(-12.2, -50, -10.3, -58, -10.8, -68); c.closePath(); c.fill(); c.stroke();
    let hr = c.createLinearGradient(12, -72, 13, -52); hr.addColorStop(0, P.hair); hr.addColorStop(1, P.hairTip);
    c.fillStyle = hr; c.beginPath(); c.moveTo(11.2, -70.5); c.bezierCurveTo(15.2, -65, 15.2, -56, 13.1 + sway * .15, -49.5); c.bezierCurveTo(11.4, -56, 10.5, -62, 10.2, -67.5); c.closePath(); c.fill(); c.stroke();
    // 发丝高光
    c.strokeStyle = P.glow; c.lineWidth = 1.35; c.lineCap = 'round'; c.globalAlpha = .8;
    c.beginPath(); c.moveTo(-7, -77.5); c.quadraticCurveTo(0, -79.2, 6.5, -76.4); c.moveTo(-15, -64); c.quadraticCurveTo(-16, -56, -14.8, -48); c.stroke(); c.globalAlpha = 1;
    // 发间金饰
    c.fillStyle = summer ? '#ffe08a' : '#ffd166'; c.strokeStyle = P.dark; c.lineWidth = 1; c.beginPath(); c.arc(-9.5, -74.2, 2.15, 0, Math.PI * 2); c.fill(); c.stroke();

    // 冰龙长剑（F 强化期间握在手里）
    if (swordOn) drawSword(c, hx, hy, pose ? strike : 0, summer, true);
    else if (s.swordReady) {
      // 剑已化作待发飞行物：掌边留一点寒光
      c.save(); c.globalAlpha = .75 + .2 * Math.sin(fr * .3); c.fillStyle = P.glow; c.shadowColor = P.glow; c.shadowBlur = 9;
      for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(hx + 1 + i * 2.4, hy - 3 - i * 2.1, 1.1, 0, Math.PI * 2); c.fill(); }
      c.restore();
    }
    c.restore();
  }

  function drawSword(c, hx, hy, strike, summer, full) {
    c.save();
    c.translate(hx, hy);
    c.rotate(-0.76 + strike * 0.22);
    // 剑柄
    c.strokeStyle = '#0b1424'; c.lineCap = 'round'; c.lineWidth = 5.2; c.beginPath(); c.moveTo(-8, 0); c.lineTo(5, 0); c.stroke();
    c.strokeStyle = '#d9a94c'; c.lineWidth = 2.8; c.beginPath(); c.moveTo(-8, 0); c.lineTo(5, 0); c.stroke();
    c.fillStyle = summer ? '#ffe08a' : '#c8f3ff'; c.strokeStyle = '#0b1424'; c.lineWidth = 1.4;
    c.beginPath(); c.arc(-9, 0, 2.6, 0, Math.PI * 2); c.fill(); c.stroke();
    // 护手：龙角形
    c.fillStyle = summer ? '#ffb347' : '#8fe9ff'; c.strokeStyle = '#11263a'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(4, -7.5); c.lineTo(8.3, 0); c.lineTo(4, 7.5); c.lineTo(6.2, 0); c.closePath(); c.fill(); c.stroke();
    if (!full) { c.restore(); return; }
    // 剑身：冰蓝（夏季时带金橙边光）
    const glowCol = summer ? '#ffb24d' : '#62e1ff';
    c.save(); c.shadowColor = glowCol; c.shadowBlur = 11 + Math.sin((typeof frame !== 'undefined' ? frame : 0) * .25) * 2;
    const bg = c.createLinearGradient(8, -3.5, 53, 2.5); bg.addColorStop(0, '#ffffff'); bg.addColorStop(.35, summer ? '#ffe3a3' : '#b9f3ff'); bg.addColorStop(.8, summer ? '#ffae55' : '#61d8ff'); bg.addColorStop(1, '#ffffff');
    c.fillStyle = bg; c.strokeStyle = '#102b43'; c.lineWidth = 1.55; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(8, -4.2); c.lineTo(31, -4.6); c.lineTo(36, -7.3); c.lineTo(38, -3); c.lineTo(54, 0); c.lineTo(40, 3.1); c.lineTo(37, 5.6); c.lineTo(33, 3.8); c.lineTo(8, 4.2); c.closePath(); c.fill(); c.stroke();
    c.restore();
    // 剑脊高光与冰纹
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.15; c.lineCap = 'round'; c.beginPath(); c.moveTo(11, -1.1); c.lineTo(49, -.2); c.stroke();
    c.strokeStyle = summer ? 'rgba(255,240,190,.75)' : 'rgba(210,250,255,.85)'; c.lineWidth = .9; c.beginPath(); c.moveTo(16, 2.3); c.lineTo(23, -1.7); c.lineTo(27, 1.8); c.lineTo(31, -2.2); c.stroke();
    // 龙首护手
    c.fillStyle = summer ? '#ffe3a3' : '#d8f8ff'; c.strokeStyle = '#102b43'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(8, -5.2); c.lineTo(15, -8.2); c.lineTo(13.2, -3.5); c.lineTo(20, -4.2); c.lineTo(12.6, 1); c.lineTo(10, 5.5); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#ffd166'; c.beginPath(); c.arc(13.6, -2.4, 1.05, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  /* ====================== 世界层：领域 / 状态 / 冰矛与飞剑 ====================== */
  function actors() {
    const out = [];
    safe(() => { if (A && A.key === 'jifeng' && A.hp > 0) out.push(A); if (B && B.key === 'jifeng' && B.hp > 0 && B !== A) out.push(B); });
    return out;
  }

  function drawDomain(c, g, s) {
    if (s.domainT <= 0) return;
    const elapsed = 15 * SEC - s.domainT;
    const fadeIn = clamp(elapsed / 24, 0, 1), fadeOut = clamp(s.domainT / 40, 0, 1), a = Math.min(fadeIn, fadeOut);
    const summer = s.summer;
    c.save();
    // 天幕：冬蓝 / 夏橙
    const gr = c.createLinearGradient(0, 0, 0, H);
    if (summer) { gr.addColorStop(0, 'rgba(255,119,62,' + (.115 * a) + ')'); gr.addColorStop(.55, 'rgba(255,159,84,' + (.07 * a) + ')'); gr.addColorStop(1, 'rgba(255,92,60,' + (.16 * a) + ')'); }
    else { gr.addColorStop(0, 'rgba(71,170,255,' + (.14 * a) + ')'); gr.addColorStop(.55, 'rgba(111,225,255,' + (.075 * a) + ')'); gr.addColorStop(1, 'rgba(164,241,255,' + (.19 * a) + ')'); }
    c.fillStyle = gr; c.fillRect(-120, -120, W + 240, H + 240);
    // 季风环绕气旋
    c.save(); c.translate(g.x, g.y - 44);
    for (let k = 0; k < 3; k++) {
      const rr0 = 56 + k * 31 + Math.sin(frame * .04 + k) * 4;
      c.strokeStyle = summer ? 'rgba(255,190,100,' + ((.28 - k * .06) * a) + ')' : 'rgba(150,237,255,' + ((.3 - k * .06) * a) + ')';
      c.lineWidth = 2.3 - k * .4; c.beginPath(); c.ellipse(0, 0, rr0, rr0 * .38, Math.sin(frame * .02 + k) * .2, 0, Math.PI * 2); c.stroke();
    }
    c.restore();
    // 冬季飘雪 / 夏季升腾的火星
    for (let i = 0; i < 36; i++) {
      const seed = i * 97.31, sp = 1 + (i % 5) * .32;
      if (!summer) {
        const x = ((seed * 3.7 + frame * (0.35 + (i % 3) * .12)) % (W + 80)) - 40;
        const y = ((seed * 5.3 + frame * sp * .95) % (H + 60)) - 30;
        c.globalAlpha = (.25 + .35 * ((i % 4) / 3)) * a; c.fillStyle = i % 3 ? '#ecfbff' : '#9ceeff';
        c.beginPath(); c.arc(x, y + Math.sin(frame * .05 + i) * 7, 1.3 + (i % 3) * .7, 0, Math.PI * 2); c.fill();
      } else {
        const x = ((seed * 4.1 + Math.sin(frame * .035 + i) * 22 + W) % (W + 40)) - 20;
        const y = H - ((seed * 6.7 + frame * sp * 1.55) % (H + 80));
        c.globalAlpha = (.3 + .4 * ((i % 4) / 3)) * a; c.fillStyle = i % 3 ? '#ffb45c' : '#fff0a8';
        c.beginPath(); c.ellipse(x, y, 1.5 + (i % 3) * .6, 2.6 + (i % 4) * .8, Math.sin(i) * .5, 0, Math.PI * 2); c.fill();
      }
    }
    c.restore();
  }

  function drawIceSpear(c, x, y, ang, sc, enhanced) {
    c.save(); c.translate(x, y); c.rotate(ang); c.scale(sc, sc);
    c.shadowColor = enhanced ? '#d9fbff' : '#68ddff'; c.shadowBlur = enhanced ? 14 : 10;
    const gr = c.createLinearGradient(-18, 0, 18, 0); gr.addColorStop(0, 'rgba(97,208,255,.15)'); gr.addColorStop(.45, enhanced ? '#dffaff' : '#8fe9ff'); gr.addColorStop(1, '#ffffff');
    c.fillStyle = gr; c.strokeStyle = '#1a6a96'; c.lineWidth = .9; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(19, 0); c.lineTo(3, -4); c.lineTo(-5, -5); c.lineTo(-11, -8.2); c.lineTo(-9, -2); c.lineTo(-19, 0); c.lineTo(-9, 2); c.lineTo(-11, 8.2); c.lineTo(-5, 5); c.lineTo(3, 4); c.closePath(); c.fill(); c.stroke();
    c.shadowBlur = 0; c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1; c.beginPath(); c.moveTo(16, -.3); c.lineTo(-6, -.1); c.stroke();
    c.restore();
  }

  function drawHangingSpears(c, g, s) {
    if (!s.hang) return;
    const h = s.hang; const offsets = [-30, -15, 0, 15, 30];
    if (h.fire) { drawHangingFlames(c, g, h, offsets); return; }
    for (let i = h.launched; i < 5; i++) {
      const bob = Math.sin(frame * .24 + i * 1.3) * 3;
      const x = g.x - offsets[i] * (g.facing || 1) * -1, y = g.y - (g.h || 74) - 40 - bob - (i % 2) * 5;
      // 矛尖朝下悬停，外带冰环
      c.save(); c.translate(x, y); c.rotate(Math.PI + (i - 2) * .07);
      c.shadowColor = h.enhanced ? '#fff3c4' : '#70e4ff'; c.shadowBlur = h.enhanced ? 15 : 11;
      const sc = h.enhanced ? 1.24 : 1.06;
      c.scale(sc, sc);
      const gr = c.createLinearGradient(-18, 0, 18, 0); gr.addColorStop(0, 'rgba(97,208,255,.12)'); gr.addColorStop(.55, h.enhanced ? '#fff0bd' : '#9beaff'); gr.addColorStop(1, '#ffffff');
      c.fillStyle = gr; c.strokeStyle = h.enhanced ? '#8a4d17' : '#165a86'; c.lineWidth = 1; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(22, 0); c.lineTo(5, -4.8); c.lineTo(-5, -5.2); c.lineTo(-12, -9.2); c.lineTo(-9, -2); c.lineTo(-20, 0); c.lineTo(-9, 2); c.lineTo(-12, 9.2); c.lineTo(-5, 5.2); c.lineTo(5, 4.8); c.closePath(); c.fill(); c.stroke();
      c.restore();
      // 星屑
      c.save(); c.globalAlpha = .55 + .3 * Math.sin(frame * .2 + i); c.fillStyle = h.enhanced ? '#fff0bd' : '#c3f5ff';
      c.beginPath(); c.arc(x + Math.sin(frame * .1 + i) * 7, y + 18 + (i % 2) * 3, 1.3, 0, Math.PI * 2); c.fill(); c.restore();
    }
    // 汇聚阵
    c.save(); c.globalAlpha = .5; c.strokeStyle = h.enhanced ? '#ffe4a0' : '#a9efff'; c.lineWidth = 1.4; c.setLineDash([3, 5]);
    c.beginPath(); c.ellipse(g.x, g.y - (g.h || 74) - 39, 42, 10 + Math.sin(frame * .15) * 1.5, 0, 0, Math.PI * 2); c.stroke(); c.restore();
  }

  // 夏季 E：头顶凝聚的五颗离火珠（与冬季冰矛完全不同的火焰造型）
  function drawHangingFlames(c, g, h, offsets) {
    const baseY = g.y - (g.h || 74) - (h.enhanced ? 48 : 42);
    for (let i = h.launched; i < 5; i++) {
      const bob = Math.sin(frame * .25 + i * 1.35) * 3.2;
      const x = g.x + offsets[i] * (g.facing || 1) * -1, y = baseY - bob - (i % 2) * 5;
      const r = h.enhanced ? 10.2 : 8.2, flick = 1 + .08 * Math.sin(frame * .42 + i * 1.8);
      c.save(); c.globalCompositeOperation = 'lighter';
      // 外层火焰拖尾
      const tail = c.createLinearGradient(x, y - 25, x, y + 8); tail.addColorStop(0, 'rgba(255,90,45,0)'); tail.addColorStop(.5, h.enhanced ? 'rgba(255,224,130,.48)' : 'rgba(255,150,70,.46)'); tail.addColorStop(1, 'rgba(255,220,120,.08)');
      c.fillStyle = tail; c.beginPath(); c.moveTo(x - r * .52, y + 3); c.quadraticCurveTo(x - r * .9 + Math.sin(frame * .3 + i) * 2.5, y - 14, x + Math.sin(frame * .24 + i * 2) * 3, y - (h.enhanced ? 28 : 23)); c.quadraticCurveTo(x + r * .86, y - 12, x + r * .52, y + 3); c.closePath(); c.fill();
      // 光晕
      const glow = c.createRadialGradient(x, y, 1, x, y, r * 2.4); glow.addColorStop(0, 'rgba(255,246,190,.95)'); glow.addColorStop(.28, h.enhanced ? 'rgba(255,215,105,.85)' : 'rgba(255,180,82,.78)'); glow.addColorStop(.62, 'rgba(255,105,55,.27)'); glow.addColorStop(1, 'rgba(255,90,40,0)');
      c.fillStyle = glow; c.beginPath(); c.arc(x, y, r * 2.4 * flick, 0, Math.PI * 2); c.fill();
      // 炽白内核
      c.fillStyle = '#fff7cf'; c.beginPath(); c.ellipse(x, y + 1, r * .46, r * .62 * flick, 0, 0, Math.PI * 2); c.fill();
      // 旋转的金乌纹火舌
      c.strokeStyle = h.enhanced ? '#fff0a8' : '#ffd36a'; c.lineWidth = 1.3; c.globalAlpha = .8;
      c.beginPath(); c.arc(x, y + 1, r * 1.02, frame * .09 + i, frame * .09 + i + 2.1); c.stroke();
      c.beginPath(); c.arc(x, y + 1, r * 1.28, -frame * .07 + i * 2, -frame * .07 + i * 2 + 1.3); c.stroke();
      c.restore();
    }
    c.save(); c.globalAlpha = .55; c.strokeStyle = '#ffd36a'; c.lineWidth = 1.5; c.setLineDash([3, 5]); c.lineDashOffset = frame * .2;
    c.beginPath(); c.ellipse(g.x, baseY + (h.enhanced ? 9 : 3), 44, 11 + Math.sin(frame * .15) * 1.5, 0, 0, Math.PI * 2); c.stroke(); c.restore();
  }

  function drawFireOrb(c, x, y, r, sc, alpha) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= (alpha == null ? 1 : alpha);
    const g = c.createRadialGradient(x - r * .18, y - r * .2, r * .08, x, y, r * 2.25);
    g.addColorStop(0, '#fffbe0'); g.addColorStop(.22, '#fff0a0'); g.addColorStop(.46, '#ffc050'); g.addColorStop(.72, 'rgba(255,110,45,.62)'); g.addColorStop(1, 'rgba(255,70,35,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 2.25, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,232,150,.8)'; c.lineWidth = 1.1; c.beginPath(); c.arc(x, y, r * (.86 + .08 * Math.sin(frame * .3)), frame * .16, frame * .16 + 2.3); c.stroke();
    c.restore();
  }

  function drawFireFeather(c, x, y, ang, p) {
    c.save(); c.translate(x, y); c.rotate(ang); const sc = 1 + p * .18; c.scale(sc, sc);
    c.shadowColor = '#ff9b42'; c.shadowBlur = 12;
    const gr = c.createLinearGradient(-17, 0, 19, 0); gr.addColorStop(0, 'rgba(255,120,50,.1)'); gr.addColorStop(.45, '#ff9b42'); gr.addColorStop(.8, '#ffe08a'); gr.addColorStop(1, '#fffbe0');
    c.fillStyle = gr; c.strokeStyle = '#a84421'; c.lineWidth = .9; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(20, 0); c.lineTo(7, -3.2); c.lineTo(1, -7.2); c.lineTo(-1, -3.4); c.lineTo(-7, -6.3); c.lineTo(-6, -2); c.lineTo(-18, -1.2); c.lineTo(-12, 0); c.lineTo(-18, 1.2); c.lineTo(-6, 2); c.lineTo(-7, 6.3); c.lineTo(-1, 3.4); c.lineTo(1, 7.2); c.lineTo(7, 3.2); c.closePath(); c.fill(); c.stroke();
    c.shadowBlur = 0; c.strokeStyle = 'rgba(255,250,215,.9)'; c.lineWidth = 1.05; c.beginPath(); c.moveTo(17, 0); c.lineTo(-12, 0); c.stroke();
    c.restore();
  }

  function drawFirePhoenix(c, x, y, ang, p) {
    const flap = Math.sin(frame * .55), fr = typeof frame !== 'undefined' ? frame : 0;
    c.save(); c.translate(x, y); c.rotate(ang);
    c.globalCompositeOperation = 'lighter';
    // 光焰长尾
    const trail = c.createLinearGradient(-58, 0, 12, 0); trail.addColorStop(0, 'rgba(255,90,45,0)'); trail.addColorStop(.5, 'rgba(255,156,64,.54)'); trail.addColorStop(1, 'rgba(255,238,165,.92)');
    c.strokeStyle = trail; c.lineCap = 'round';
    for (let i = 0; i < 4; i++) { c.lineWidth = 6 - i * 1.15; c.beginPath(); c.moveTo(-60 - i * 5, Math.sin(fr * .25 + i) * 4 * (i - 1)); c.quadraticCurveTo(-26, (i - 1.5) * 6, 4, (i - 1.5) * 2.2); c.stroke(); }
    c.shadowColor = '#ff9b42'; c.shadowBlur = 18;
    // 双翼：金乌展翅
    let wing = c.createLinearGradient(-24, -34, 12, 0); wing.addColorStop(0, '#ff6a3d'); wing.addColorStop(.55, '#ffb347'); wing.addColorStop(1, '#fff3b0');
    c.fillStyle = wing; c.globalAlpha = .95;
    c.beginPath(); c.moveTo(-5, -2); c.quadraticCurveTo(-26, -15 - flap * 5, -43, -29 - flap * 9); c.quadraticCurveTo(-22, -25 - flap * 4, -10, -18); c.quadraticCurveTo(-2, -25 - flap * 2, 4, -34 - flap * 6); c.quadraticCurveTo(8, -14, 8, -2); c.closePath(); c.fill();
    c.save(); c.scale(1, -1); c.beginPath(); c.moveTo(-5, -2); c.quadraticCurveTo(-26, -15 - flap * 5, -43, -29 - flap * 9); c.quadraticCurveTo(-22, -25 - flap * 4, -10, -18); c.quadraticCurveTo(-2, -25 - flap * 2, 4, -34 - flap * 6); c.quadraticCurveTo(8, -14, 8, -2); c.closePath(); c.fill(); c.restore();
    // 躯干 / 头喙 / 冠羽
    const body = c.createLinearGradient(-14, 0, 24, 0); body.addColorStop(0, '#ff7b3d'); body.addColorStop(.55, '#ffd36a'); body.addColorStop(1, '#fffbe0');
    c.fillStyle = body; c.beginPath(); c.ellipse(0, 0, 16, 6.7, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(13, -4); c.quadraticCurveTo(22, -5.5, 29, 0); c.quadraticCurveTo(22, 3.6, 13, 3.2); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(29, 0); c.lineTo(37, 1.6); c.lineTo(29, 3); c.closePath(); c.fill();
    c.strokeStyle = '#ffe7a0'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(13, -4); c.quadraticCurveTo(7, -11 - flap * 2, 1, -10); c.moveTo(11, -5); c.quadraticCurveTo(4, -14 + flap * 2, -2, -12); c.stroke();
    c.shadowBlur = 0; c.fillStyle = '#fff'; c.beginPath(); c.arc(21, -1.1, 1.08, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  function drawShots(c, g, s) {
    const t = targetOf(g);
    const fr = typeof frame !== 'undefined' ? frame : 0;
    for (const shot of s.shots) {
      const p = clamp((frame - shot.born) / Math.max(1, shot.due - shot.born), 0, 1);
      const tx = t && t.hp > 0 ? t.x : g.x + (g.facing || 1) * 180;
      const ty = t && t.hp > 0 ? t.y - (t.h || 74) * .55 : g.y - 54;
      const x = shot.sx + (tx - shot.sx) * p, y = shot.sy + (ty - shot.sy) * p;
      const ang = Math.atan2(ty - shot.sy, tx - shot.sx);
      if (shot.kind === 'iceSpear') {
        // 寒冰尾迹
        c.save(); const trail = c.createLinearGradient(shot.sx, shot.sy, x, y); trail.addColorStop(0, 'rgba(111,227,255,0)'); trail.addColorStop(1, shot.enhanced ? 'rgba(255,238,180,.72)' : 'rgba(137,235,255,.72)');
        c.strokeStyle = trail; c.lineWidth = shot.enhanced ? 3.4 : 2.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(shot.sx, shot.sy); c.lineTo(x, y); c.stroke(); c.restore();
        drawIceSpear(c, x, y, ang, (shot.enhanced ? 1.32 : 1.12) + p * .12, shot.enhanced);
      } else if (shot.kind === 'dragonSword') {
        c.save(); const trail = c.createLinearGradient(shot.sx, shot.sy, x, y); trail.addColorStop(0, 'rgba(120,232,255,0)'); trail.addColorStop(.55, s.summer ? 'rgba(255,196,110,.55)' : 'rgba(135,236,255,.55)'); trail.addColorStop(1, 'rgba(230,252,255,.9)');
        c.strokeStyle = trail; c.lineWidth = 9; c.lineCap = 'round'; c.shadowColor = s.summer ? '#ffb85c' : '#76e5ff'; c.shadowBlur = 14; c.beginPath(); c.moveTo(shot.sx, shot.sy); c.lineTo(x, y); c.stroke(); c.restore();
        c.save(); c.translate(x, y); c.rotate(ang); c.scale(1.05 + p * .15, 1.05 + p * .15);
        c.shadowColor = s.summer ? '#ffb24d' : '#62e1ff'; c.shadowBlur = 13;
        const bg = c.createLinearGradient(-22, 0, 31, 0); bg.addColorStop(0, 'rgba(111,225,255,.2)'); bg.addColorStop(.45, s.summer ? '#ffe3a3' : '#b9f3ff'); bg.addColorStop(1, '#ffffff');
        c.fillStyle = bg; c.strokeStyle = '#102b43'; c.lineWidth = 1.4; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(32, 0); c.lineTo(12, -4.2); c.lineTo(5, -8); c.lineTo(2, -4.2); c.lineTo(-10, -4.4); c.lineTo(-15, -8.4); c.lineTo(-21, -3.2); c.lineTo(-18, 0); c.lineTo(-21, 3.2); c.lineTo(-15, 8.4); c.lineTo(-10, 4.4); c.lineTo(2, 4.2); c.lineTo(5, 8); c.lineTo(12, 4.2); c.closePath(); c.fill(); c.stroke();
        c.shadowBlur = 0; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(26, -.4); c.lineTo(-12, -.3); c.stroke();
        c.restore();
      } else if (shot.kind === 'fireOrb') {
        // 离火珠：金橙彗尾 + 炽白火核
        c.save(); const trail = c.createLinearGradient(shot.sx, shot.sy, x, y); trail.addColorStop(0, 'rgba(255,105,55,0)'); trail.addColorStop(.55, shot.enhanced ? 'rgba(255,201,105,.62)' : 'rgba(255,153,76,.58)'); trail.addColorStop(1, 'rgba(255,245,190,.96)');
        c.strokeStyle = trail; c.lineWidth = shot.enhanced ? 7.5 : 5.8; c.lineCap = 'round'; c.shadowColor = '#ff9b42'; c.shadowBlur = 16; c.beginPath(); c.moveTo(shot.sx, shot.sy); c.lineTo(x, y); c.stroke(); c.restore();
        drawFireOrb(c, x, y, (shot.enhanced ? 9 : 7) + p * 1.2, 1, 1);
      } else if (shot.kind === 'fireFeather') {
        // 远程普攻火羽
        c.save(); const trail = c.createLinearGradient(shot.sx, shot.sy, x, y); trail.addColorStop(0, 'rgba(255,140,60,0)'); trail.addColorStop(1, 'rgba(255,222,135,.85)');
        c.strokeStyle = trail; c.lineWidth = 3.4; c.lineCap = 'round'; c.shadowColor = '#ff9b42'; c.shadowBlur = 8; c.beginPath(); c.moveTo(shot.sx, shot.sy); c.lineTo(x, y); c.stroke(); c.restore();
        drawFireFeather(c, x, y, ang, p);
      } else if (shot.kind === 'firePhoenix') {
        const sc = 1.12 + p * .22;
        c.save(); c.translate(x, y); c.scale(sc, sc); drawFirePhoenix(c, 0, 0, ang, p); c.restore();
      } else if (shot.kind === 'ghostFire') {
        // 鬼火：青绿色阴火，与离火/灼烧的橙红区分；淬火强化后带金边
        c.save(); const trail = c.createLinearGradient(shot.sx, shot.sy, x, y); trail.addColorStop(0, 'rgba(80,255,200,0)'); trail.addColorStop(1, shot.enhanced ? 'rgba(255,225,130,.9)' : 'rgba(143,245,210,.88)');
        c.strokeStyle = trail; c.lineWidth = shot.enhanced ? 5 : 3.6; c.lineCap = 'round'; c.shadowColor = shot.enhanced ? '#ffd36a' : '#62ffd2'; c.shadowBlur = 12; c.beginPath(); c.moveTo(shot.sx, shot.sy); c.lineTo(x, y); c.stroke(); c.restore();
        c.save(); c.globalCompositeOperation = 'lighter'; const gg = c.createRadialGradient(x - 1.5, y - 2, .5, x, y, shot.enhanced ? 15 : 11); gg.addColorStop(0, '#ffffff'); gg.addColorStop(.25, shot.enhanced ? '#fff0a8' : '#b9ffe9'); gg.addColorStop(.55, shot.enhanced ? 'rgba(255,180,80,.8)' : 'rgba(68,238,190,.75)'); gg.addColorStop(1, 'rgba(40,200,160,0)'); c.fillStyle = gg; c.beginPath(); c.arc(x, y, shot.enhanced ? 15 : 11, 0, Math.PI * 2); c.fill(); c.restore();
      } else if (shot.kind === 'rollingLog') {
        c.save(); c.translate(x, g.y - 27); c.rotate((fr * .38) * (shot.dir || 1));
        const lg = c.createLinearGradient(-24, 0, 24, 0); lg.addColorStop(0, '#5a321d'); lg.addColorStop(.5, '#c98b4d'); lg.addColorStop(1, '#5a321d'); c.fillStyle = lg; c.strokeStyle = '#2e160d'; c.lineWidth = 2;
        rr(c, -25, -13, 50, 26, 11); c.fill(); c.stroke();
        c.strokeStyle = 'rgba(255,221,160,.55)'; c.lineWidth = 1.4; for (let k = -15; k <= 15; k += 10) { c.beginPath(); c.moveTo(k, -10); c.quadraticCurveTo(k + 5, 0, k, 10); c.stroke(); }
        c.fillStyle = '#ffb15c'; c.globalAlpha = .65; c.beginPath(); c.arc(-22, -4, 5, 0, 7); c.fill(); c.restore();
      }
    }
  }

  function drawVictimStatus(c, t, fr) {
    if (!t || t.hp <= 0) return;
    const w = t.w || 34, h = t.h || 74;
    // 冻结：半透明冰晶方棺
    if ((t._jfFreezeT || 0) > 0) {
      const a = clamp(t._jfFreezeT / 12, 0, 1);
      c.save(); c.globalAlpha = a;
      rr(c, t.x - w * .72, t.y - h - 8, w * 1.44, h + 10, 6);
      const ig = c.createLinearGradient(t.x - w * .72, t.y - h, t.x + w * .72, t.y); ig.addColorStop(0, 'rgba(205,248,255,.42)'); ig.addColorStop(.5, 'rgba(104,211,255,.22)'); ig.addColorStop(1, 'rgba(230,252,255,.38)');
      c.fillStyle = ig; c.fill(); c.strokeStyle = 'rgba(220,250,255,.88)'; c.lineWidth = 2; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.62)'; c.lineWidth = 1.3;
      c.beginPath(); c.moveTo(t.x - w * .45, t.y - h + 6); c.lineTo(t.x - w * .15, t.y - h * .62); c.lineTo(t.x - w * .34, t.y - h * .35); c.moveTo(t.x + w * .5, t.y - h * .42); c.lineTo(t.x + w * .23, t.y - h * .2); c.stroke();
      // 冰棱高光
      c.fillStyle = 'rgba(255,255,255,.48)'; c.beginPath(); c.moveTo(t.x - w * .6, t.y - h * .78); c.lineTo(t.x - w * .38, t.y - h * .88); c.lineTo(t.x - w * .25, t.y - h * .12); c.lineTo(t.x - w * .52, t.y - h * .05); c.closePath(); c.fill();
      c.restore();
    }
    // 极冰印记：环绕的冰晶雪环
    if ((t._jfFrostT || 0) > 0) {
      const cy = t.y - h * .56, pulse = .72 + .28 * Math.sin(fr * .15);
      c.save(); c.translate(t.x, cy); c.globalAlpha = .9;
      c.strokeStyle = 'rgba(121,230,255,.62)'; c.lineWidth = 1.6; c.setLineDash([4, 5]); c.lineDashOffset = -fr * .12;
      c.beginPath(); c.ellipse(0, h * .28, w * .82, h * .2, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
      for (let i = 0; i < 3; i++) {
        const ang = fr * .035 + i * Math.PI * 2 / 3, x = Math.cos(ang) * (w * .85 + 5), y = Math.sin(ang) * (h * .2) + h * .25;
        c.save(); c.translate(x, y); c.rotate(fr * .03 + i); c.shadowColor = '#72e2ff'; c.shadowBlur = 8; c.strokeStyle = '#ccf8ff'; c.lineWidth = 1.8; c.lineCap = 'round';
        for (let k = 0; k < 3; k++) { c.save(); c.rotate(k * Math.PI / 3); c.beginPath(); c.moveTo(-4.6, 0); c.lineTo(4.6, 0); c.stroke(); c.restore(); }
        c.restore();
      }
      c.fillStyle = 'rgba(180,241,255,.95)'; c.shadowColor = '#67dcff'; c.shadowBlur = 8; c.font = 'bold 11px "Microsoft YaHei",sans-serif'; c.textAlign = 'center';
      c.fillText('极冰印记 ' + Math.ceil(t._jfFrostT / SEC) + 's', t.x, t.y - h - 12);
      c.restore();
    }
    // 夏季专属「灼夏印记」：旋绕的金乌日轮，由流火连珠 / 金乌引爆【爆燃】
    if ((t._jfSunT || 0) > 0) {
      const cy = t.y - h * .56, orbit = fr * .055;
      c.save(); c.translate(t.x, cy);
      c.strokeStyle = 'rgba(255,186,90,.72)'; c.lineWidth = 1.8; c.shadowColor = '#ffad4d'; c.shadowBlur = 10; c.setLineDash([5, 4]); c.lineDashOffset = -fr * .16;
      c.beginPath(); c.ellipse(0, h * .27, w * .86, h * .2, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
      for (let i = 0; i < 4; i++) {
        const a = orbit + i * Math.PI / 2, sr = (w * .86 + 4) * Math.cos(a), sy = h * .27 + (h * .2) * Math.sin(a);
        const rr = 5.2 + Math.sin(fr * .21 + i) * .7;
        c.save(); c.translate(sr, sy); c.rotate(fr * .03 + i);
        c.fillStyle = '#ffd36a'; c.shadowColor = '#ff983d'; c.shadowBlur = 9;
        c.beginPath(); c.arc(0, 0, rr * .62, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#ffe7a0'; c.lineWidth = 1.3; c.lineCap = 'round';
        for (let k = 0; k < 8; k++) { const ra = k * Math.PI / 4; c.beginPath(); c.moveTo(Math.cos(ra) * rr, Math.sin(ra) * rr); c.lineTo(Math.cos(ra) * (rr + 3.2), Math.sin(ra) * (rr + 3.2)); c.stroke(); }
        c.restore();
      }
      c.fillStyle = 'rgba(255,211,130,.97)'; c.shadowColor = '#ff9a3d'; c.shadowBlur = 8; c.font = 'bold 11px "Microsoft YaHei",sans-serif'; c.textAlign = 'center';
      c.fillText('灼夏印记 ' + Math.ceil(t._jfSunT / SEC) + 's', t.x, t.y - h - ((t._jfFrostT || 0) > 0 ? 25 : 12));
      c.restore();
    }
    // 易伤：橙红警告标记 + 胸口破碎标记
    if ((t._jfVulnT || 0) > 0) {
      const cy = t.y - h * .58, pulse = 1 + .08 * Math.sin(fr * .25);
      c.save(); c.translate(t.x, cy);
      c.strokeStyle = 'rgba(255,138,92,.72)'; c.lineWidth = 2.2; c.shadowColor = '#ff8558'; c.shadowBlur = 9;
      c.beginPath(); c.arc(0, 0, 23 * pulse, -.75, .75); c.stroke(); c.beginPath(); c.arc(0, 0, 23 * pulse, Math.PI - .75, Math.PI + .75); c.stroke();
      c.fillStyle = '#ffb06e'; c.font = 'bold 12px "Microsoft YaHei",sans-serif'; c.textAlign = 'center'; c.shadowBlur = 6; c.fillText('易伤 ×2  ' + Math.ceil(t._jfVulnT / SEC) + 's', 0, -h * .53);
      c.restore();
    }
    // 灼烧：身周跳动的火舌
    if ((t._jfBurnT || 0) > 0) {
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const ph = fr * .18 + i * 1.1, x = t.x + Math.sin(ph) * (w * .48), y = t.y - 4 - ((fr * 1.4 + i * 19) % (h * .8));
        c.globalAlpha = .35 + .3 * Math.sin(ph * .7); const fg = c.createRadialGradient(x, y, 0, x, y, 8 + (i % 3)); fg.addColorStop(0, '#fff3b0'); fg.addColorStop(.4, '#ffad4d'); fg.addColorStop(1, 'rgba(255,90,50,0)');
        c.fillStyle = fg; c.beginPath(); c.ellipse(x, y, 5 + (i % 3) * 2, 9 + (i % 2) * 4, Math.sin(ph) * .35, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }
    // v0.24.0 火形态：灼烧（高频67）、安全隐患层数、肉饼zip.、愤怒
    if ((t._jfBlazeT || 0) > 0) {
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 11; i++) { const ph = fr * .23 + i * .93, x = t.x + Math.sin(ph) * w * .58, y = t.y - 3 - ((fr * 1.9 + i * 23) % (h * .98)); c.globalAlpha = .42 + .32 * Math.sin(ph * .8); const fg = c.createRadialGradient(x, y, 0, x, y, 10 + i % 4); fg.addColorStop(0, '#fff8c8'); fg.addColorStop(.35, '#ffb347'); fg.addColorStop(.72, 'rgba(255,96,45,.72)'); fg.addColorStop(1, 'rgba(255,70,35,0)'); c.fillStyle = fg; c.beginPath(); c.ellipse(x, y, 6 + i % 4 * 2, 12 + i % 3 * 4, Math.sin(ph) * .32, 0, Math.PI * 2); c.fill(); }
      c.restore();
    }
    if ((t._jfHazard || 0) > 0) {
      c.save(); c.textAlign = 'center'; c.font = 'bold 13px "Microsoft YaHei",sans-serif';
      const txt = '安全隐患 ×' + (Math.round((t._jfHazard || 0) * 10) / 10) + '  (纵火 ' + Math.round((t._jfHazard || 0) * 20) + ')';
      const yy = t.y - h - ((t._jfFrostT || 0) > 0 ? 40 : 28);
      c.fillStyle = 'rgba(24,10,6,.78)'; rr(c, t.x - 95, yy - 14, 190, 20, 7); c.fill();
      c.fillStyle = '#ffd36a'; c.shadowColor = '#ff7a2a'; c.shadowBlur = 8; c.fillText(txt, t.x, yy); c.restore();
    }
    if ((t._jfPattyT || 0) > 0) {
      c.save(); c.globalAlpha = .9; const zx = t.x - w * .72, zy = t.y - h * .82, zw = w * 1.44, zh = h * .8;
      const zg = c.createLinearGradient(zx, zy, zx + zw, zy + zh); zg.addColorStop(0, '#8a4b2a'); zg.addColorStop(.48, '#d78b45'); zg.addColorStop(1, '#6b2f1e');
      rr(c, zx, zy, zw, zh, 10); c.fillStyle = zg; c.fill(); c.strokeStyle = '#ffe0a0'; c.lineWidth = 2; c.stroke();
      c.fillStyle = 'rgba(255,240,190,.3)'; for (let i = 0; i < 4; i++) c.fillRect(zx + 6 + i * (zw - 12) / 4, zy + 5, 5, zh - 10);
      c.fillStyle = '#fff4cf'; c.font = 'bold 16px "Microsoft YaHei",sans-serif'; c.textAlign = 'center'; c.shadowColor = '#ff9b42'; c.shadowBlur = 8; c.fillText('zip.', t.x, zy + zh * .55);
      c.font = 'bold 12px "Microsoft YaHei",sans-serif'; c.fillText('肉饼 · 无敌 ' + Math.ceil(t._jfPattyT / SEC) + 's', t.x, zy - 9); c.restore();
    }
    if (t._jfAnger) {
      c.save(); c.textAlign = 'center'; c.font = 'bold 13px "Microsoft YaHei",sans-serif'; c.fillStyle = '#ff7a5a'; c.shadowColor = '#ff3b2a'; c.shadowBlur = 10; c.fillText('愤怒 · 下次伤害 ×3', t.x, t.y - h - 54); c.restore();
    }
  }

  // 夏季形态的常驻火焰气息：即使领域结束、夏季形态仍保留时也一直可见
  function drawSummerAura(c, g, s) {
    const fr = typeof frame !== 'undefined' ? frame : 0;
    const cx = g.x, cy = g.y - (g.h || 74) * 0.54;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const pulse = 0.8 + 0.2 * Math.sin(fr * 0.11 + (g.x || 0) * 0.03);
    const gr = c.createRadialGradient(cx, cy + 6, 3, cx, cy + 6, 72);
    gr.addColorStop(0, 'rgba(255,178,88,' + (0.27 * pulse) + ')');
    gr.addColorStop(0.5, 'rgba(255,112,58,' + (0.125 * pulse) + ')');
    gr.addColorStop(1, 'rgba(255,90,48,0)');
    c.fillStyle = gr; c.beginPath(); c.ellipse(cx, cy + 6, (g.w || 36) * 1.65, (g.h || 74) * 0.98, 0, 0, Math.PI * 2); c.fill();
    for (let i = 0; i < 9; i++) {
      const ph = (fr * 0.032 + i * 0.137) % 1;
      const ex = g.x + Math.sin(fr * 0.065 + i * 2.17) * (g.w || 36) * 1.02;
      const ey = g.y - 4 - ph * (g.h || 74) * 1.24;
      c.globalAlpha = (1 - ph) * (0.42 + 0.22 * Math.sin(fr * 0.19 + i));
      c.fillStyle = i % 3 === 0 ? '#fff0a8' : (i % 3 === 1 ? '#ffb45c' : '#ff7c47');
      c.beginPath(); c.ellipse(ex, ey, 1.25 + (i % 3) * 0.62, 2.2 + (i % 4) * 0.72, Math.sin(i + fr * 0.04) * 0.5, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  // 夏季 F「离火金乌式」：角色背后展开的金乌火翼（只持续 12 秒）
  function drawGoldenCrowWings(c, g, s) {
    const fr = typeof frame !== 'undefined' ? frame : 0;
    const cx = g.x, cy = g.y - (g.h || 74) * 0.62;
    const flap = Math.sin(fr * 0.24), fade = clamp(s.swordT / 24, 0, 1);
    c.save(); c.translate(cx, cy); c.globalCompositeOperation = 'lighter'; c.globalAlpha = fade;
    for (const side of [-1, 1]) {
      c.save(); c.scale(side, 1);
      const wg = c.createLinearGradient(4, 2, 64, -40); wg.addColorStop(0, 'rgba(255,96,48,.72)'); wg.addColorStop(.48, 'rgba(255,170,72,.62)'); wg.addColorStop(1, 'rgba(255,236,155,.16)');
      c.fillStyle = wg; c.shadowColor = '#ff9b42'; c.shadowBlur = 12;
      c.beginPath(); c.moveTo(3, 4); c.bezierCurveTo(15, -6 - flap * 2, 35, -20 - flap * 4, 64, -43 - flap * 8);
      c.bezierCurveTo(55, -26 - flap * 4, 50, -14 - flap * 2, 41, -6); c.bezierCurveTo(52, -13 - flap * 2, 48, 1, 33, 4);
      c.bezierCurveTo(46, -1, 42, 10, 25, 12); c.bezierCurveTo(24, 15, 14, 14, 6, 8); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,226,138,.55)'; c.shadowBlur = 8;
      c.beginPath(); c.moveTo(5, 4); c.bezierCurveTo(16, 0, 30, -6 - flap * 2, 48, -18 - flap * 4); c.bezierCurveTo(34, -3, 24, 4, 8, 7); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,244,190,.75)'; c.lineWidth = 1.5; c.lineCap = 'round'; c.shadowBlur = 0;
      c.beginPath(); c.moveTo(10, 3); c.quadraticCurveTo(29, -9 - flap * 2, 54, -33 - flap * 6); c.stroke();
      // 飘散的火羽
      for (let i = 0; i < 3; i++) {
        const ph = (fr * .028 + i * .29 + side * .13) % 1;
        c.globalAlpha = fade * (1 - ph) * .7; c.fillStyle = i % 2 ? '#ffd36a' : '#ff9b42';
        c.beginPath(); c.ellipse(18 + i * 10 + ph * 20, -4 - ph * 32 - i * 3, 2.2, 4.6, -.5 - ph * .4, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }
    c.restore();
  }

  J.drawUnder = function (c) {
    for (const g of actors()) {
      const s = stateOf(g);
      if (s.summer) drawSummerAura(c, g, s);
      if (s.swordT > 0 && s.swordKind === 'fire') drawGoldenCrowWings(c, g, s);
      drawDomain(c, g, s);
    }
  };

  function drawFireChargeFx(c, g, s, fr) {
    const q = s.qCharge; if (!q) return;
    const p = clamp((frame - q.start) / Math.max(1, q.end - q.start), 0, 1), cx = g.x, cy = g.y - 34;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) { c.strokeStyle = (q.enhanced ? 'rgba(255,232,150,' : 'rgba(255,142,72,') + (0.28 + .42 * p) + ')'; c.lineWidth = 2 + p * 1.4; c.beginPath(); c.ellipse(cx, cy + 20, 28 + p * 42 + i * 7, 9 + p * 12 + i * 3, 0, 0, Math.PI * 2); c.stroke(); }
    for (let i = 0; i < 10; i++) { const ph = (fr * .09 + i * .137) % 1, x = cx + Math.sin(i * 2.3 + fr * .05) * (24 + p * 20), y = g.y - ph * (80 + p * 26); c.globalAlpha = (1 - ph) * .8; c.fillStyle = q.enhanced ? '#fff0a8' : (i % 2 ? '#ffb15c' : '#ff7a3d'); c.beginPath(); c.ellipse(x, y, 2.4 + p * 1.6, 5 + p * 2, 0, 0, Math.PI * 2); c.fill(); }
    c.restore(); c.save(); c.textAlign = 'center'; c.font = 'bold 13px "Microsoft YaHei",sans-serif'; c.fillStyle = q.enhanced ? '#ffe08a' : '#ffc66e'; c.shadowColor = '#ff7a2a'; c.shadowBlur = 8; c.fillText((q.enhanced ? '淬火 · ' : '') + '蓄力 ' + ((q.end - frame) / 60).toFixed(1) + 's', cx, g.y - (g.h || 74) - 28); c.restore();
  }
  function drawGhostOrbs(c, g, s, fr) {
    const gh = s.ghost; if (!gh) return; const n = gh.stage === 1 ? 10 : Math.max(0, 10 - gh.launched);
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) { const a = fr * .045 + i * Math.PI * 2 / 10, rx = 30 + (i % 2) * 9, x = g.x + Math.cos(a) * rx, y = g.y - (g.h || 74) * .57 + Math.sin(a) * 23, r = gh.enhanced ? 8.8 : 7.2; const gg = c.createRadialGradient(x - 1, y - 2, .5, x, y, r * 1.9); gg.addColorStop(0, '#ffffff'); gg.addColorStop(.24, gh.enhanced ? '#fff2ad' : '#b8ffe9'); gg.addColorStop(.55, gh.enhanced ? 'rgba(255,176,72,.8)' : 'rgba(72,242,191,.78)'); gg.addColorStop(1, 'rgba(30,180,150,0)'); c.fillStyle = gg; c.beginPath(); c.arc(x, y, r * 1.9, 0, Math.PI * 2); c.fill(); const tg = c.createLinearGradient(0, y - 24, 0, y); tg.addColorStop(0, 'rgba(50,220,180,0)'); tg.addColorStop(1, gh.enhanced ? 'rgba(255,200,100,.55)' : 'rgba(100,255,215,.56)'); c.fillStyle = tg; c.beginPath(); c.moveTo(x - 4, y + 2); c.quadraticCurveTo(x + Math.sin(fr * .2 + i) * 4, y - 15, x + 1, y - 25); c.quadraticCurveTo(x + 6, y - 9, x + 4, y + 2); c.closePath(); c.fill(); }
    c.restore();
  }
  function drawUltFx(c, g, s, fr) {
    const u = s.ult; if (!u) return; const p = clamp((frame - u.start) / Math.max(1, u.end - u.start), 0, 1), dir = g.facing || 1, t = targetOf(g);
    const tx = t ? t.x : g.x + dir * 260, ty = t ? t.y - 42 : g.y - 44;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 3; k++) { if (u.punched <= k) continue; const age = clamp((frame - u.punchFrames[k]) / 18, 0, 1), x = g.x + dir * 35 + (tx - g.x - dir * 35) * age; drawFireOrb(c, x, g.y - 44 - k * 5, 15, 1, (1 - age * .55));
      c.strokeStyle = 'rgba(160,255,225,' + (1 - age) * .8 + ')'; c.lineWidth = 4; c.beginPath(); c.moveTo(g.x + dir * 25, g.y - 44); c.quadraticCurveTo((g.x + x) / 2, g.y - 94 - Math.sin(fr * .2 + k) * 12, x, g.y - 44 - k * 5); c.stroke(); }
    for (let i = 0; i < 8; i++) { const ph = (fr * .05 + i * .13) % 1, x = g.x + dir * (30 + p * 280) + Math.sin(i * 2.1 + fr * .12) * 20, y = g.y - 28 - ph * 72; c.globalAlpha = (1 - ph) * .7; c.fillStyle = i % 2 ? '#8ff5d2' : '#ffd36a'; c.beginPath(); c.arc(x, y, 2 + (i % 3), 0, Math.PI * 2); c.fill(); }
    c.restore();
  }

  J.drawOver = function (c) {
    const fr = typeof frame !== 'undefined' ? frame : 0;
    for (const g of actors()) {
      const s = stateOf(g);
      // 冲刺残影带
      if (s.dashFx && fr - s.dashFx.t < 13) {
        const d = s.dashFx, a = 1 - (fr - d.t) / 13;
        c.save(); c.globalAlpha = a * .75; c.lineCap = 'round';
        c.strokeStyle = s.summer ? '#ffb15c' : '#8eeaff'; c.shadowColor = s.summer ? '#ff9a4d' : '#62e0ff'; c.shadowBlur = 12; c.lineWidth = d.enhanced ? 8 : 5.5;
        c.beginPath(); c.moveTo(d.fromX, g.y - 34); c.lineTo(d.toX, g.y - 34); c.stroke(); c.strokeStyle = '#ffffff'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(d.fromX, g.y - 36); c.lineTo(d.toX, g.y - 36); c.stroke(); c.restore();
      }
      drawHangingSpears(c, g, s);
      drawShots(c, g, s);
      if (s.qCharge) drawFireChargeFx(c, g, s, fr);
      if (s.ghost) drawGhostOrbs(c, g, s, fr);
      if (s.ult) drawUltFx(c, g, s, fr);
    }
    for (const t of J.victims.slice()) drawVictimStatus(c, t, fr);
  };

  /* ====================== 绘制：使用游戏原版 RIG.draw ======================
     李季风不接替原版画法；原版素体、描线、五官、衣服、动作姿态全部保留。
     这里只在「夏季形态」时切到同一原版 RIG 的暖色色板（jifengSummer），
     让形态切换在角色本体上也能一眼看出来。上面的 drawJifeng 自绘已停用。 */
  safe(() => {
    if (typeof RIG !== 'undefined' && RIG && typeof RIG.draw === 'function' && !RIG.draw.__jifengPaletteWrapped) {
      const orig = RIG.draw;
      const wrapped = function (c, key, rig, pose) {
        if (key === 'jifeng') {
          const actor = pose && pose._jfActor;
          if (actor && actor._jf && actor._jf.summer) {
            // 专属皮肤的配色与执剑造型优先：执剑宗主皮肤在夏季仍保持银发玄衣 + 金柄长刀，
            // 季节变化继续通过火焰气息、技能特效与 HUD 表达，不把皮肤强行染成另一套色板。
            const skinId = actor._skinId || (window.SKIN_SYSTEM && SKIN_SYSTEM.equippedForSide ? SKIN_SYSTEM.equippedForSide('jifeng', actor === A ? 'A' : 'B') : null);
            const skin = skinId && skinId !== 'base' && window.SKIN_DB && SKIN_DB.byId ? SKIN_DB.byId[skinId] : null;
            if (skin && skin.rig) return orig.apply(this, arguments);
            // 夏季用暖色色板，但皮肤的武器覆写（执剑皮肤的 katana / 挥斩姿态 / 金色刀柄）继续生效
            const baseSpec = RIG.CHARS.jifeng, summerSpec = RIG.CHARS.jifengSummer, saved = {};
            for (const prop of ['weapon', 'atk', 'katanaGrip']) {
              saved[prop] = summerSpec[prop];
              summerSpec[prop] = baseSpec[prop];
            }
            try { return orig.call(this, c, 'jifengSummer', rig, pose); }
            finally { for (const prop in saved) summerSpec[prop] = saved[prop]; }
          }
        }
        return orig.apply(this, arguments);
      };
      wrapped.__jifengPaletteWrapped = true;
      RIG.draw = wrapped;
    }
  });

  // 数据注册发生在 game.js 初始 buildCharButtons 之后：立即重建选人界面
  safe(() => { if (typeof buildCharButtons === 'function') buildCharButtons(); });
  // 皮肤目录（roster.js）早于本模块加载：把已经登记的李季风显示名补成正式姓名
  safe(() => { if (typeof GameRoster !== 'undefined' && GameRoster.get('jifeng')) GameRoster.get('jifeng').name = CHAR_DATA.name; });
  // [v0.24.0] 加入联机 / 3v3 乱斗 / 无尽等共用 BW_KEYS 的编成池；单机主线不受影响
  safe(() => {
    if (typeof BW_KEYS !== 'undefined' && BW_KEYS.indexOf('jifeng') < 0) BW_KEYS.push('jifeng');
    if (typeof BRAWL_HP !== 'undefined') BRAWL_HP.jifeng = 1200;
    if (typeof BW_RANGE !== 'undefined') BW_RANGE.jifeng = 155;
    if (typeof J_DMG !== 'undefined' && !J_DMG.jifeng) J_DMG.jifeng = 24;
    if (typeof CHAR_OPERATION_DIFFICULTY !== 'undefined' && !CHAR_OPERATION_DIFFICULTY.jifeng) CHAR_OPERATION_DIFFICULTY.jifeng = 5;
    if (typeof BW_KARD !== 'undefined') BW_KARD.jifeng = 'jifeng';
  });
})();
