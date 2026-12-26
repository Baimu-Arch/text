/* ============================================================================
 * 咒物争夺战：208班夺指行动  (v0.16.0)
 * 本地玩家(A) vs AI(B)，沿用 3V3 角色型乱斗引擎：三人编队 / 每队同时 1 人上场 /
 * 阵亡轮换 / 现有技能、伤害、硬直与平台。共享引擎只加少量必要钩子。
 * ES2018 经典脚本；所有规则集中在 CFG，逻辑时间统一走 RELAY.tick（暂停冻结）。
 * ========================================================================== */
(function (global) {
  'use strict';

  var CFG = {
    targetScore: 3,
    regFrames: 180 * 60,          // 单局限时 180 秒
    overtimeFrames: 60 * 60,      // 突然死亡最多 60 秒
    carrierSpeed: 0.85,           // 携带者移速 -15%
    pickupRadius: 66,
    sealRadius: 62,
    sealFrames: 2 * 60,           // 按住交互键连续封印 2 秒
    fingerRespawnFrames: 2 * 60,  // 得分后中央重新刷新倒计时
    recoverFrames: 60,            // 掉落地图外 → 返回中央的提示倒计时
    dropLockFrames: 90,           // 主动丢弃/被击落后原携带者短暂不可重拾
    dropValueMax: 100,
    dropGain: 24,                 // 造成硬直的普通有效攻击
    dropGainBlow: 18,             // 额外击飞/击倒加成
    dropIntervalFrames: 12,       // 多段攻击最小累计间隔（0.2s）
    dropDecayDelay: 100,          // 约 1.67s 未受有效攻击后开始衰减
    dropDecayPerSec: 14,
    pendingHardFrames: 9,         // 有效伤害后等待硬直/击飞状态挂上的窗口
    teleportDx: 120,              // 单帧水平真实位移超过此值且非冲刺/击退 → 瞬移
    centerX: 480, centerY: 470,
    sealStartA: 268, sealStartB: 692,
    sealAdvance: 24, sealAdvanceCap: 96,
    spawnA: 112, spawnB: 848,
    spawnSafeRadius: 128,
    spawnInvFrames: 150,          // 2.5 秒登场保护，执行动作立即结束
    respawnBase: 180, respawnStep: 24, respawnMax: 360,
    aiLowHp: 0.34,
    interactKeys: ['g', 'h', 't', 'v', 'b', 'n'],
    interactStore: 'relayInteractKey.v1'
  };

  // 地面近路（GROUND=470）+ 五块单向平台：左右对称，普通跳跃可上
  var PLATS = [
    { x: 60,  y: 378, w: 190, h: 13 },
    { x: 140, y: 296, w: 160, h: 13 },
    { x: 400, y: 224, w: 160, h: 13 },
    { x: 660, y: 296, w: 160, h: 13 },
    { x: 710, y: 378, w: 190, h: 13 }
  ];

  var R = global.RELAY = {
    CFG: CFG,
    plats: PLATS,
    on: false, active: false, started: false, enter: false, over: false,
    tick: 0, mode: 'regulation', winner: null, endReason: '',
    remaining: CFG.regFrames, overtimeRemaining: 0,
    score: { A: 0, B: 0 },
    finger: { state: 'gone', x: CFG.centerX, y: CFG.centerY, holder: null, lockFighter: null, lockUntil: 0, respawnAt: 0 },
    sealProgress: 0, sealHolder: null, sealSide: null,
    dropValue: 0, lastEffectiveHitTick: -9999, lastAccumTick: -9999,
    pending: [],
    deaths: { A: 0, B: 0 }, dead: { A: false, B: false }, respawnAt: { A: 0, B: 0 }, spawnInv: { A: 0, B: 0 },
    prev: { A: null, B: null },
    interactHeld: false, aiSealing: false, aiRetreatUntil: 0,
    events: [], teams: { A: [], B: [] }, matchMeta: {},
    interactKey: 'g', keySource: 'default',
    view: { x0: 0, x1: 960 }
  };

  function $(id) { return document.getElementById(id); }
  function num(v, d) { return (typeof v === 'number' && isFinite(v)) ? v : d; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function nowW() { return (typeof W === 'number') ? W : 960; }
  function nowH() { return (typeof H === 'number') ? H : 540; }
  function groundY() { return (typeof GROUND === 'number') ? GROUND : 470; }
  function getA() { try { return A; } catch (e) { return null; } }
  function getB() { try { return B; } catch (e) { return null; } }
  function fighterOf(side) { return side === 'A' ? getA() : getB(); }
  function sideOf(f) { if (!f) return null; if (f === getA()) return 'A'; if (f === getB()) return 'B'; return null; }
  function otherSide(side) { return side === 'A' ? 'B' : 'A'; }
  function sideName(side) { return side === 'A' ? '我方' : '敌方'; }
  function colorOf(side) { return side === 'A' ? '#7fd4ff' : '#ff8f82'; }
  function nameOf(f) { try { return (CHARS[f.key] && CHARS[f.key].name) || f.key || '？'; } catch (e) { return f && f.key || '？'; } }
  function keyName(k) { return String(k || 'g').toUpperCase(); }
  function isFight() {
    try { return !!(R.on && R.active && R.started && state === 'play' && BRAWL.phase === 'fight' && !paused && !R.over); }
    catch (e) { return false; }
  }
  function sfxTry(name) { try { if (global.sfx && typeof sfx[name] === 'function') sfx[name](); } catch (e) {} }
  function announceSafe(title, sub, color, dur) { try { if (typeof announce === 'function') announce(title, sub, color, dur || 140); } catch (e) {} }
  function floaterSafe(x, y, text, color, size) { try { if (typeof floater === 'function') floater(x, y, text, color, size || 18); } catch (e) {} }
  function flashSafe(color, a) { try { if (typeof doFlash === 'function') doFlash(color, a); } catch (e) {} }
  function shakeSafe(n) { try { if (typeof doShake === 'function') doShake(n); } catch (e) {} }
  function burstSafe(x, y, n, color, size, speed) { try { if (typeof burst === 'function') burst(x, y, n, color, size, speed); } catch (e) {} }
  function ringSafe(x, y, color, r1) { try { if (typeof fxRings !== 'undefined' && fxRings && fxRings.push) fxRings.push({ x: x, y: y, t: 0, dur: 26, r0: 8, r1: r1 || 90, color: color, w: 4 }); } catch (e) {} }

  // ---------------------------------------------------------------- 交互键
  function keyConflicts(k) {
    if (!k || k.length !== 1) return true;
    if ('wasdqerjhgftvbnm kl'.indexOf(k) < 0 && !/[a-z0-9]/.test(k)) return true;
    try { for (var a in KEYMAP) if (KEYMAP[a] === k) return true; } catch (e) {}
    try { if (typeof KEYMAP2 !== 'undefined') for (var b in KEYMAP2) if (KEYMAP2[b] === k) return true; } catch (e2) {}
    return false;
  }
  function loadKey() {
    var saved = '';
    try { saved = global.localStorage.getItem(CFG.interactStore) || ''; } catch (e) {}
    saved = String(saved).toLowerCase();
    if (saved && !keyConflicts(saved)) { R.interactKey = saved; R.keySource = 'saved'; return; }
    for (var i = 0; i < CFG.interactKeys.length; i++) {
      var k = CFG.interactKeys[i];
      if (!keyConflicts(k)) { R.interactKey = k; R.keySource = 'default'; return; }
    }
    R.interactKey = 'g';
  }
  R.setInteractKey = function (k) {
    k = String(k || '').toLowerCase();
    if (k.length !== 1 || keyConflicts(k)) return { ok: false, reason: '与现有技能键冲突或非法键位', key: R.interactKey };
    R.interactKey = k; R.keySource = 'custom';
    try { global.localStorage.setItem(CFG.interactStore, k); } catch (e) {}
    updateHud(); return { ok: true, key: k };
  };
  R.cycleKey = function () {
    for (var i = 0; i < CFG.interactKeys.length; i++) {
      var k = CFG.interactKeys[i];
      if (!keyConflicts(k) && k !== R.interactKey) { R.setInteractKey(k); feedback('交互键已切换', '当前交互键：' + keyName(k) + '（已保存）', '#ffd76a'); return k; }
    }
    return R.interactKey;
  };

  // ---------------------------------------------------------------- 状态工具
  function fingerHolder() { var h = R.finger.holder; if (!h) return null; if (h.hp <= 0 || (h !== getA() && h !== getB())) { return null; } return h; }
  function sealX(side) {
    var adv = Math.min(CFG.sealAdvanceCap, (R.score[side] || 0) * CFG.sealAdvance);
    return side === 'A' ? CFG.sealStartA + adv : CFG.sealStartB - adv;
  }
  function inOwnSealRange(side, f) {
    if (!f || f.hp <= 0) return false;
    if (f.y < groundY() - 6) return false;
    return Math.abs(f.x - sealX(side)) <= CFG.sealRadius;
  }
  function canPickupFinger(side, f) {
    if (!f || f.hp <= 0 || R.finger.state !== 'ground') return false;
    if (R.finger.lockFighter === f && R.tick < R.finger.lockUntil) return false;
    if (Math.abs(f.x - R.finger.x) > CFG.pickupRadius) return false;
    if (f.y < groundY() - 86) return false;
    return true;
  }
  function feedback(title, sub, color) {
    color = color || '#ffd76a';
    R.events.push({ t: R.tick, title: title, sub: sub || '', color: color });
    if (R.events.length > 50) R.events.shift();
    var el = $('relayFeed');
    if (el) {
      el.innerHTML = '<b style="color:' + color + '">' + esc(title) + '</b>' + (sub ? '<span> · ' + esc(sub) + '</span>' : '');
      el.style.opacity = '1';
      try { clearTimeout(el._relayT); el._relayT = setTimeout(function () { el.style.opacity = '0'; }, 1500); } catch (e) {}
    }
  }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function endSpawnInv(f) {
    var side = sideOf(f); if (!side) return;
    if (R.spawnInv[side] > 0) {
      R.spawnInv[side] = 0; try { f.relaySpawnInv = 0; } catch (e) {}
      floaterSafe(f.x, f.y - (f.h || 80) - 34, '登场保护结束', '#ffe6a8', 14);
    }
  }
  R.onAction = function (f, slot) { if (!isFight() || !f) return; if (f === getA() || f === getB()) endSpawnInv(f); };
  R.speedMul = function (f) { var h = fingerHolder(); if (h && f === h) return CFG.carrierSpeed; return 1; };

  // ---------------------------------------------------------------- 手指生命周期
  function resetFingerSpawn(atCenter, immediate) {
    R.finger.state = immediate ? 'ground' : 'spawning';
    R.finger.x = CFG.centerX; R.finger.y = CFG.centerY;
    R.finger.holder = null; R.finger.lockFighter = null; R.finger.lockUntil = 0;
    R.finger.respawnAt = R.tick + (immediate ? 0 : CFG.fingerRespawnFrames);
    R.dropValue = 0; R.lastEffectiveHitTick = -9999; R.lastAccumTick = -9999;
    R.sealProgress = 0; R.sealHolder = null; R.sealSide = null; R.pending.length = 0;
  }
  function pickupFinger(side, f) {
    if (!isFight() || !canPickupFinger(side, f)) return false;
    R.finger.state = 'carried'; R.finger.holder = f; R.finger.lockFighter = null; R.finger.lockUntil = 0;
    R.dropValue = 0; R.lastEffectiveHitTick = -9999; R.lastAccumTick = -9999; R.pending.length = 0;
    R.sealProgress = 0; R.sealHolder = null; R.sealSide = null; R.aiSealing = false; R.sealNeedRelease = false;
    endSpawnInv(f);
    feedback('夺指', nameOf(f) + '（' + sideName(side) + '）抢到了宿傩手指！', colorOf(side));
    announceSafe('咒 物 争 夺', nameOf(f) + ' 夺得宿傩手指 · 送回' + sideName(side) + '封印台', colorOf(side), 100);
    floaterSafe(f.x, f.y - (f.h || 80) - 40, '宿傩手指 · 到手', '#ffd76a', 20);
    ringSafe(f.x, f.y - 34, '#ffd76a', 80); sfxTry('clashTap');
    return true;
  }
  function dropFinger(reason, f, atX) {
    var h = fingerHolder(); if (!h) return false;
    if (!f) f = h;
    var dropX = num(atX, f.x);
    var lock = (reason === 'active' || reason === 'hit' || reason === 'teleport') ? f : null;
    R.finger.state = 'ground'; R.finger.holder = null;
    R.finger.x = clamp(dropX, 36, nowW() - 36); R.finger.y = groundY();
    R.finger.lockFighter = lock; R.finger.lockUntil = lock ? R.tick + CFG.dropLockFrames : 0;
    R.finger.respawnAt = 0;
    R.dropValue = 0; R.sealProgress = 0; R.sealHolder = null; R.sealSide = null; R.aiSealing = false; R.pending.length = 0;
    var side = sideOf(h);
    var label = reason === 'active' ? '主动丢下' : reason === 'hit' ? '受击脱手' : reason === 'teleport' ? '瞬移失指（留在起点）' : reason === 'ko' ? '阵亡掉落' : '掉落';
    feedback(label, nameOf(h) + ' 的宿傩手指掉在场上', '#ffb36a');
    announceSafe('咒 物 脱 手', nameOf(h) + ' · ' + label + ' · 任何一方都可争夺', '#ffb36a', 95);
    floaterSafe(R.finger.x, groundY() - 54, '宿傩手指 · 落地', '#ffd76a', 18);
    burstSafe(R.finger.x, groundY() - 20, 18, '#ffd76a', 5, 36); ringSafe(R.finger.x, groundY() - 24, '#ffd76a', 74); sfxTry('blocked');
    if (!isFinite(R.finger.x) || R.finger.x < 46 || R.finger.x > nowW() - 46) recoverFinger('手指落出场地边界');
    return true;
  }
  function recoverFinger(reason) {
    if (!isFight() && !R.active) return;
    if (R.finger.state === 'spawning' || R.finger.state === 'gone') return;
    R.finger.state = 'spawning'; R.finger.holder = null; R.finger.lockFighter = null; R.finger.lockUntil = 0;
    R.finger.x = CFG.centerX; R.finger.y = CFG.centerY; R.finger.respawnAt = R.tick + CFG.recoverFrames;
    R.dropValue = 0; R.sealProgress = 0; R.sealHolder = null; R.sealSide = null; R.aiSealing = false; R.pending.length = 0;
    feedback('咒物回收', (reason || '手指处于不可达位置') + ' · 即将返回中央刷新点', '#ffd76a');
    announceSafe('咒 物 回 收', (reason || '不可达') + ' · 宿傩手指返回中央', '#ffd76a', 110);
  }
  R.recoverFinger = recoverFinger;
  R.pickup = function (side) { var f = fighterOf(side); return pickupFinger(side, f); };
  R.drop = function (side, reason) { var f = fighterOf(side); if (fingerHolder() !== f) return false; return dropFinger(reason || 'active', f, f.x); };

  // ---------------------------------------------------------------- 计分/计时/结束
  function resetSealPositions() { R.sealProgress = 0; R.sealHolder = null; R.sealSide = null; R.aiSealing = false; }
  function completeSeal(side, f) {
    if (!isFight() || R.over) return;
    R.score[side]++;
    R.finger.state = 'spawning'; R.finger.holder = null; R.finger.lockFighter = null; R.finger.lockUntil = 0;
    R.finger.x = CFG.centerX; R.finger.y = CFG.centerY; R.finger.respawnAt = R.tick + CFG.fingerRespawnFrames;
    R.dropValue = 0; R.lastEffectiveHitTick = -9999; R.lastAccumTick = -9999; resetSealPositions(); R.pending.length = 0;
    feedback('封印成功！', '我方 ' + R.score.A + ' : ' + R.score.B + ' 敌方 · ' + sideName(side) + '封印台向中央前移', colorOf(side));
    announceSafe('封 印 成 功  +1', nameOf(f) + ' 将宿傩手指封入' + sideName(side) + '封印台！ ' + R.score.A + ' : ' + R.score.B, colorOf(side), 130);
    flashSafe(colorOf(side), 0.35); shakeSafe(8); burstSafe(f.x, f.y - 50, 38, '#ffd76a', 7, 60); ringSafe(f.x, f.y - 34, '#ffd76a', 170); sfxTry('clash');
    if (R.mode === 'overtime') { endMatch(side, '突然死亡 · 封印得分'); return; }
    if (R.score[side] >= CFG.targetScore) { endMatch(side, '先得 ' + CFG.targetScore + ' 分'); return; }
    R.matchMeta.lastScoreAt = R.tick;
  }
  function startOvertime() {
    R.mode = 'overtime'; R.overtimeRemaining = CFG.overtimeFrames;
    R.finger.state = 'spawning'; R.finger.holder = null; R.finger.respawnAt = R.tick + CFG.fingerRespawnFrames;
    resetSealPositions();
    feedback('突然死亡', '加时开始 · 先得分者获胜 · 最多 60 秒', '#ff6a7a');
    announceSafe('SUDDEN  DEATH', '突然死亡 · 先得分者获胜 · 最多 60 秒', '#ff8a8a', 180);
    flashSafe('#ffd76a', 0.5); shakeSafe(12); sfxTry('domain');
  }
  function endMatch(winner, reason) {
    if (!R.active || R.over) return;
    R.over = true; R.mode = 'ended'; R.winner = winner || null; R.endReason = reason || '';
    R.finger.state = 'gone'; R.finger.holder = null; R.finger.lockFighter = null; R.finger.lockUntil = 0;
    resetSealPositions(); R.dropValue = 0; R.interactHeld = false; R.pending.length = 0;
    R.matchMeta.endedAt = R.tick;
    try {
      BRAWL.phase = 'matchEnd'; BRAWL.matchWinner = winner || null;
      state = 'win';
      if (typeof clearEndTimer === 'function') clearEndTimer();
    } catch (e) {}
    if (winner === 'A') { flashSafe('#9fd8ff', 0.55); sfxTry('win'); }
    else if (winner === 'B') { flashSafe('#ff5a5a', 0.5); sfxTry('lose'); }
    else flashSafe('#ffffff', 0.35);
    feedback(winner === 'A' ? '我方胜利' : winner === 'B' ? '敌方胜利' : '平局', reason || '', winner === 'A' ? '#7fd4ff' : winner === 'B' ? '#ff8f82' : '#ffffff');
    showResult(winner, reason);
  }
  R.endMatch = endMatch;

  // ---------------------------------------------------------------- 受击 / 脱手值
  function isDotType(type) {
    var t = String(type || '').toLowerCase();
    return /(burn|bleed|dot|poison|frostbite|fuga_fire|jogo_fire|melt|acid|drown|fire_tick|flame_tick)/.test(t);
  }
  function afterStrike(t, dealt, type, before) {
    if (!isFight() || R.over) return;
    if (!t || !(dealt > 0)) return;                      // 被无敌/格挡/护盾完全抵消：dealt=0
    if (t.relaySpawnInv > 0) return;
    var h = fingerHolder(); if (h !== t) return;
    if (isDotType(type)) {
      // 持续伤害不累积脱手值，但有效伤害仍会打断本次封印
      if (R.sealProgress > 0) {
        R.sealProgress = 0; R.sealHolder = null; R.sealSide = null; R.aiSealing = false;
        R.sealNeedRelease = (sideOf(h) === 'A');
        feedback('封印中断', '受到持续伤害 · 封印进度清零，需松开后重新按住', '#ffb36a');
      }
      return;
    }
    if (R.pending.length > 28) R.pending.shift();
    R.pending.push({ target: t, dealt: dealt, type: String(type || ''), at: R.tick, checked: 0 });
  }
  function processPending() {
    var h = fingerHolder();
    for (var i = 0; i < R.pending.length; i++) {
      var ev = R.pending[i]; if (!ev || ev.done) continue;
      var f = ev.target;
      if (!h || f !== h) { ev.done = true; continue; }
      // 任何有效伤害都会打断本次封印
      if (R.sealProgress > 0) {
        R.sealProgress = 0; R.sealHolder = null; R.sealSide = null; R.aiSealing = false; R.sealNeedRelease = (sideOf(h) === 'A');
        feedback('封印中断', '受到有效伤害 · 需要重新按住 ' + keyName(R.interactKey) + ' 2 秒', '#ffb36a');
        floaterSafe(f.x, f.y - (f.h || 80) - 44, '封印被打断！', '#ffb36a', 16);
      }
      var hardNow = (f.blown > 0 || f.redPin > 0 || f.stun > 0 || f.paralyze > 0 || f.bind > 0 || f.kotodamaLock > 0 || f.domainStun > 0);
      if (hardNow) {
        if (R.tick - R.lastAccumTick >= CFG.dropIntervalFrames) {
          var gain = CFG.dropGain + ((f.blown > 0 || f.redPin > 0) ? CFG.dropGainBlow : 0);
          R.dropValue = Math.min(CFG.dropValueMax, R.dropValue + gain);
          R.lastAccumTick = R.tick; R.lastEffectiveHitTick = R.tick;
          feedback('脱手值 +' + gain + '%', '硬直/击飞有效命中 · 当前 ' + Math.round(R.dropValue) + '%', '#ffb36a');
          floaterSafe(f.x, f.y - (f.h || 80) - 30, '脱手值 +' + gain + '%', '#ffb36a', 16);
          if (R.dropValue >= CFG.dropValueMax) { dropFinger('hit', f, f.x); }
        }
        ev.done = true;
      } else {
        ev.checked++;
        if (R.tick - ev.at > CFG.pendingHardFrames) ev.done = true;
      }
    }
    // 清理已处理事件
    if (R.pending.length > 0) {
      var keep = [];
      for (var j = 0; j < R.pending.length; j++) if (!R.pending[j].done) keep.push(R.pending[j]);
      R.pending = keep;
    }
    // 一段时间未受有效攻击：脱手值逐渐降低
    if (R.dropValue > 0 && R.tick - R.lastEffectiveHitTick > CFG.dropDecayDelay) {
      R.dropValue = Math.max(0, R.dropValue - CFG.dropDecayPerSec / 60);
    }
  }
  R.onStrike = function (t, dealt, type) { afterStrike(t, dealt, type, null); };

  // ---------------------------------------------------------------- 阵亡与轮换
  function nextMemberName(side) {
    var team = side === 'A' ? BRAWL.myTeam : BRAWL.foeTeam;
    var idx = side === 'A' ? BRAWL.myIdx : BRAWL.foeIdx;
    var k = team[(idx + 1) % 3];
    try { return (CHARS[k] && CHARS[k].name) || k; } catch (e) { return k || '下一名队员'; }
  }
  R.onKo = function (f) {
    if (!R.active || R.over) return;
    var side = sideOf(f); if (!side || R.dead[side]) return;
    if (fingerHolder() === f) dropFinger('ko', f, f.x);
    if (R.sealHolder === f || R.sealSide === side) resetSealPositions();
    R.deaths[side]++;
    var delay = Math.min(CFG.respawnMax, CFG.respawnBase + (R.deaths[side] - 1) * CFG.respawnStep);
    R.dead[side] = true; R.respawnAt[side] = R.tick + delay;
    try { f.hp = 0; f.vx = 0; f.vy = 0; } catch (e) {}
    flashSafe('#ffffff', 0.5); shakeSafe(14);
    feedback(nameOf(f) + ' 阵亡', sideName(side) + ' 下一名「' + nextMemberName(side) + '」' + (delay / 60).toFixed(1) + ' 秒后登场', colorOf(side));
    announceSafe(nameOf(f) + ' · 阵 亡', sideName(side) + '等待 ' + (delay / 60).toFixed(1) + ' 秒 · 下一名 ' + nextMemberName(side) + ' 登场', colorOf(side), 100);
    R.matchMeta.deaths = (R.matchMeta.deaths || 0) + 1;
  };
  function respawnSide(side) {
    if (!R.active || R.over || !R.dead[side]) return;
    var other = otherSide(side);
    var survivor = (!R.dead[other] && fighterOf(other) && fighterOf(other).hp > 0) ? fighterOf(other) : null;
    var snap = null;
    if (survivor) {
      snap = { hp: survivor.hp, maxHp: survivor.maxHp, maxHpBase: survivor.maxHpBase, x: survivor.x, y: survivor.y, facing: survivor.facing, onGround: survivor.onGround, vx: survivor.vx, vy: survivor.vy, cds: survivor.cds ? JSON.parse(JSON.stringify(survivor.cds)) : null, cdMax: survivor.cdMax };
      var holderSide = fingerHolder() ? other : null;
      var sealHolderOther = (R.sealHolder === survivor) ? other : null;
    }
    if (side === 'A') BRAWL.myIdx = (BRAWL.myIdx + 1) % 3; else BRAWL.foeIdx = (BRAWL.foeIdx + 1) % 3;
    var oldCarry = BRAWL.carry, oldCarryOver = BRAWL.carryOver;
    BRAWL.carry = null; BRAWL.carryOver = false;
    try { if (typeof brawlResetWorld === 'function') brawlResetWorld(); else throw new Error('no brawlResetWorld'); }
    catch (e) { BRAWL.carry = oldCarry; BRAWL.carryOver = oldCarryOver; return; }
    BRAWL.carry = null; BRAWL.carryOver = oldCarryOver;
    try { BRAWL.phase = 'fight'; BRAWL.overtime = 0; } catch (e) {}
    // 恢复存活一方的生命与位置；旧角色的技能、召唤物、弹道由 resetWorld 清空
    if (snap) {
      var sf = fighterOf(other);
      if (sf) {
        sf.hp = snap.hp; sf.maxHp = snap.maxHp; sf.maxHpBase = snap.maxHpBase;
        sf.x = clamp(snap.x, 34, nowW() - 34); sf.y = snap.y; sf.facing = snap.facing; sf.onGround = snap.onGround; sf.vx = snap.vx; sf.vy = snap.vy;
        if (snap.cds && sf.cds) for (var k in snap.cds) sf.cds[k] = snap.cds[k];
        if (fingerHolder() === null && holderSide) {
          // 手指仍由存活方持有：在 reset 之后把引用更新到新实体
          if (R.finger.state === 'carried') { R.finger.holder = sf; R.finger.lockFighter = null; }
        }
        if (sealHolderOther && R.sealHolder === survivor) R.sealHolder = sf;
      }
    }
    var nf = fighterOf(side);
    if (nf) {
      nf.x = side === 'A' ? CFG.spawnA : CFG.spawnB; nf.y = groundY(); nf.vx = 0; nf.vy = 0; nf.onGround = true; nf.platY = undefined;
      nf.facing = side === 'A' ? 1 : -1; nf.hp = nf.maxHp;
      R.spawnInv[side] = CFG.spawnInvFrames; nf.relaySpawnInv = CFG.spawnInvFrames;
    }
    R.dead[side] = false; R.prev[side] = null; R.pending.length = 0;
    if (R.sealSide === side) resetSealPositions();
    feedback('队员登场', nameOf(nf) + ' 在' + sideName(side) + '基地登场 · ' + (CFG.spawnInvFrames / 60).toFixed(1) + ' 秒保护（行动即结束）', colorOf(side));
    announceSafe(nameOf(nf) + ' · 登 场', sideName(side) + ' · 登场保护中 · 攻击 / 拾取 / 封印立即解除保护', colorOf(side), 100);
    try { if (typeof applyCharLabels === 'function') applyCharLabels(); } catch (e2) {}
    ringSafe(nf ? nf.x : CFG.centerX, groundY() - 30, colorOf(side), 120); flashSafe(colorOf(side), 0.2);
  }
  R.respawnNow = function (side) { R.respawnAt[side] = R.tick + 1; };

  // ---------------------------------------------------------------- 主机交互
  function tryHumanInteractDown() {
    if (!isFight()) return;
    var a = getA(); if (!a || R.dead.A || a.hp <= 0) return;
    endSpawnInv(a);
    if (fingerHolder() === a) {
      if (inOwnSealRange('A', a)) {
        if (R.sealHolder !== a) { R.sealProgress = 0; R.sealHolder = a; R.sealSide = 'A'; }
        return; // 封印台范围内优先封印，不主动丢弃
      }
      dropFinger('active', a, a.x);
      return;
    }
    if (canPickupFinger('A', a)) { pickupFinger('A', a); return; }
    if (R.finger.state === 'ground' && R.finger.lockFighter === a && R.tick < R.finger.lockUntil) {
      feedback('短暂不可重拾', '脱手保护 ' + Math.max(0.1, (R.finger.lockUntil - R.tick) / 60).toFixed(1) + ' 秒 · 可让队友或重新争夺', '#ffb36a');
    } else if (R.finger.state === 'ground') {
      feedback('距离不足', '靠近地上的宿傩手指再按 ' + keyName(R.interactKey) + ' 拾取', '#b9c4dc');
    } else if (R.finger.state === 'spawning') {
      feedback('咒物未现', '宿傩手指 ' + Math.max(0, (R.finger.respawnAt - R.tick) / 60).toFixed(1) + ' 秒后在中央刷新', '#ffd76a');
    } else if (fingerHolder() === getB()) {
      feedback('敌方携带', '攻击敌方携带者或逼其脱手，再争夺掉落的手指', '#ffb36a');
    }
  }
  function onKeyDown(e) {
    if (!isFight()) return;
    var k = String(e.key || '').toLowerCase();
    if (k !== R.interactKey) return;
    try { if (e.ctrlKey || e.metaKey || e.altKey) return; } catch (e2) {}
    try { e.preventDefault(); e.stopPropagation(); } catch (e3) {}
    if (e.repeat) return;
    R.interactHeld = true;
    tryHumanInteractDown();
  }
  function onKeyUp(e) {
    var k = String(e.key || '').toLowerCase();
    if (k !== R.interactKey) return;
    R.interactHeld = false; R.sealNeedRelease = false;
    if (R.finger.holder === getA() && R.sealHolder === getA() && R.sealProgress > 0) {
      R.sealProgress = 0; R.sealHolder = null; R.sealSide = null;
      if (isFight()) feedback('封印中断', '松开了交互键 · 需重新按住 ' + keyName(R.interactKey) + ' 连续 2 秒', '#ffb36a');
    }
  }
  function onBlur() { R.interactHeld = false; }

  // ---------------------------------------------------------------- AI
  function aiTryCast(f, slot) {
    try { if (typeof castSkill === 'function') return !!castSkill(f, slot); } catch (e) {}
    return false;
  }
  R.aiTick = function (f, foe) {
    if (!isFight() || R.over || !f || f.hp <= 0) return;
    R.aiSealing = false;
    try { if (typeof brawlDisabled === 'function' && brawlDisabled(f)) return; } catch (e) {}
    if (f.charging > 0) return;
    try { if (typeof brawlVoidDomain === 'function' && brawlVoidDomain(f)) return; } catch (e2) {}
    try {
      if (typeof beamOf === 'function' && (beamOf(f, 'amber') || beamOf(f, 'purity') || beamOf(f, 'geto'))) { f.vx = 0; return; }
    } catch (e3) {}
    var side = 'B', mySeal = sealX(side), gy = groundY(), holder = fingerHolder();
    var sp0 = 4.6; try { sp0 = (CHARS[f.key] && CHARS[f.key].speed) || 4.6; } catch (e4) {}
    var foeX = foe ? foe.x : CFG.centerX;
    var dFoe = Math.abs(foeX - f.x);
    var hpPct = f.hp / Math.max(1, f.maxHp);
    var carrying = (holder === f);
    var dir = 1, goalX = CFG.centerX, targetGround = true;
    var jumping = false;
    if (carrying) {
      goalX = mySeal;
      var distSeal = Math.abs(f.x - mySeal);
      var onGroundAtSeal = f.onGround && f.y >= gy - 5;
      if (distSeal <= CFG.sealRadius * 0.62 && onGroundAtSeal) {
        // 到达己方封印台：停下并交付（frameTick 会自动推进 AI 的连续封印）
        f.vx = 0;
        if (R.sealHolder !== f) { R.sealProgress = 0; R.sealHolder = f; R.sealSide = side; }
        R.aiSealing = true;
        return;
      }
      // 若在平台上而目标封印台在下方：朝目标/边缘移动并主动下板（避免站桩）
      if (f.platY !== undefined) {
        targetGround = false;
        if (distSeal < 120 && Math.abs(f.vx) < 8 && R.tick % 12 === 0) { try { if (typeof tryPlatDrop === 'function') tryPlatDrop(f); } catch (e5) {} }
      }
      // 低血量：争取交付；被近身时用跳跃回避（不用瞬移，避免把手指丢在起点）
      if (foe && foe.hp > 0 && dFoe < 125 && f.onGround && R.tick % 42 === 0 && distSeal > 90) {
        try { if (typeof brawlJump === 'function') brawlJump(f); } catch (e6) {}
        jumping = true;
      }
      // 携带时只做近身普攻骚扰，不因追人偏离封印台
      if (!jumping && foe && foe.hp > 0 && dFoe < 92 && R.tick % 16 === 0 && Math.abs(foe.y - f.y) < 110) aiTryCast(f, 'atk');
      dir = goalX >= f.x ? 1 : -1;
      if (Math.abs(goalX - f.x) < 3) { f.vx = 0; return; }
      f.vx = dir * sp0 * CFG.carrierSpeed;
      return;
    }
    // 不携带：按场面切换目标
    if (holder) {
      // 敌方携带：追击拦截（贴近后攻击，争取打出硬直/击飞脱手）
      goalX = holder.x;
      if (foe && foe.hp > 0) {
        var lunge = Math.abs(goalX - f.x) < 95;
        if (lunge) {
          if (R.tick % 7 === 0) aiTryCast(f, 'atk');
          if (R.tick % 46 === 0) { aiTryCast(f, 'e'); }
          if (R.tick % 74 === 0) { aiTryCast(f, 'q'); }
        }
        // 低血量且不是紧急拦截（携带者离敌方封印台尚远）：先回避拉开
        var nearTheirSeal = Math.abs(holder.x - sealX('B')) < 150;
        if (hpPct < CFG.aiLowHp && dFoe < 125 && !nearTheirSeal) {
          dir = f.x < foeX ? -1 : 1; // 远离敌方
          f.vx = dir * sp0 * 0.92;
          if (f.onGround && R.tick % 50 === 0) { try { if (typeof brawlJump === 'function') brawlJump(f); } catch (e7) {} }
          return;
        }
      }
      dir = goalX >= f.x ? 1 : -1;
      if (Math.abs(goalX - f.x) < 28) { f.vx = 0; return; }
      f.vx = dir * sp0;
      if (f.platY !== undefined && Math.abs(foe.y - f.y) > 40 && R.tick % 20 === 0) { try { if (typeof tryPlatDrop === 'function') tryPlatDrop(f); } catch (e8) {} }
      return;
    }
    // 无人携带：争抢地上的宿傩手指（刷新中则先占据中央附近）
    goalX = (R.finger.state === 'ground') ? R.finger.x : CFG.centerX;
    var dGoal = Math.abs(goalX - f.x);
    if (R.finger.state === 'ground' && dGoal < 26) { f.vx = 0; return; }
    if (dGoal < 3 && R.finger.state !== 'ground') { f.vx = 0; return; }
    // 顺路自卫：最近敌人贴身时偶尔还手，但不停止争抢
    if (foe && foe.hp > 0 && dFoe < 78 && R.tick % 18 === 0 && hpPct > 0.22) aiTryCast(f, 'atk');
    dir = goalX >= f.x ? 1 : -1;
    f.vx = dir * sp0;
    // 若被平台挡在上方目标却在下方，主动下板
    if (f.platY !== undefined && R.finger.state === 'ground' && Math.abs(f.x - goalX) < 90 && R.tick % 14 === 0) {
      try { if (typeof tryPlatDrop === 'function') tryPlatDrop(f); } catch (e9) {}
    }
  };

  // ---------------------------------------------------------------- 每逻辑帧
  R.frameTick = function () {
    if (!R.on || !R.active || !R.started) return;
    if (R.over || R.mode === 'ended') return;
    try { if (paused || state !== 'play' || BRAWL.phase !== 'fight') return; } catch (e) { return; }
    R.tick++;
    // [v0.16.1 修复] 新玩法接管 brawlFrameTick 后，必须保留原生对玩家侧受控状态的逐帧递减：
    // stun / bind / paralyze / kotodamaLock / domainStun / daze / 术式封印等。否则被东堂等打出硬直/束缚后会永久动不了。
    try {
      if (typeof brawlTickVictim === 'function' && getA()) {
        var controlFrozen = false;
        try {
          controlFrozen = (typeof timeFrozen === 'function' && timeFrozen()) ||
            (typeof slotActive === 'function' && slotActive()) ||
            (typeof courtLocked === 'function' && courtLocked()) ||
            (typeof domainOpeningNow === 'function' && domainOpeningNow());
        } catch (eCtrl0) {}
        if (!controlFrozen) brawlTickVictim(getA());
      }
    } catch (eCtrl) {}
    var a = getA(), b = getB(), gy = groundY();
    // 阵亡轮换计时
    for (var si = 0; si < 2; si++) {
      var sd = si === 0 ? 'A' : 'B';
      if (R.dead[sd] && R.tick >= R.respawnAt[sd]) respawnSide(sd);
    }
    a = getA(); b = getB();
    // 登场保护倒计时 + 动作立即解除保护
    for (var sj = 0; sj < 2; sj++) {
      var sd2 = sj === 0 ? 'A' : 'B'; var f0 = fighterOf(sd2);
      if (R.spawnInv[sd2] > 0 && f0) {
        R.spawnInv[sd2]--;
        f0.relaySpawnInv = R.spawnInv[sd2];
        if (R.spawnInv[sd2] === 0) floaterSafe(f0.x, f0.y - (f0.h || 80) - 32, '登场保护结束', '#ffe6a8', 14);
        else if (f0.swing > 0 || f0.charging > 0 || f0.dash > 0 || f0.attacking > 0) endSpawnInv(f0);
      } else if (f0 && f0.relaySpawnInv) { f0.relaySpawnInv = 0; }
    }
    // 手指刷新 / 回收倒计时
    var fh = fingerHolder();
    if (R.finger.state === 'spawning') {
      if (R.tick >= R.finger.respawnAt) {
        R.finger.state = 'ground'; R.finger.x = CFG.centerX; R.finger.y = CFG.centerY; R.finger.lockFighter = null; R.finger.lockUntil = 0;
        feedback('咒物显现', '宿傩手指已在中央刷新点出现 · 双方争夺！', '#ffd76a');
        announceSafe('宿 傩 手 指 · 显 现', '中央刷新点 · 接近后按 ' + keyName(R.interactKey) + ' 拾取', '#ffd76a', 95);
        ringSafe(CFG.centerX, groundY() - 26, '#ffd76a', 130); sfxTry('clashTap');
      }
    } else if (R.finger.state === 'carried') {
      if (!fh) { // 携带者失效但未走 onKo（例如被强制替换）：安全掉落
        R.finger.state = 'ground'; R.finger.holder = null; R.finger.x = clamp(R.finger.x, 46, nowW() - 46); R.finger.y = gy;
      } else {
        R.finger.x = fh.x; R.finger.y = fh.y;
        // 真实位置跳变检测：非冲刺/击退/滑翔的一帧大位移视为瞬移，手指掉在起点
        var side = sideOf(fh); var pv = R.prev[side];
        var dashLikeNow = !!(fh.dash > 0 || fh.naoyaRush || fh.blown > 0 || fh.redPin > 0 || fh.ryoThrow > 0 || fh.mgRide || fh.todoBroSequence || fh.todoDuelCaught);
        if (pv && !dashLikeNow && !pv.dashLike && Math.abs(fh.x - pv.x) > CFG.teleportDx) {
          var startX = pv.x;
          dropFinger('teleport', fh, startX);
          fh = null;
        }
      }
    } else if (R.finger.state === 'ground') {
      // 地图外/不可达自检
      if (!isFinite(R.finger.x) || !isFinite(R.finger.y) || R.finger.x < 40 || R.finger.x > nowW() - 40 || R.finger.y < groundY() - 150 || R.finger.y > nowH() - 10) {
        recoverFinger('手指落出地图或处于不可达位置');
      } else if (R.finger.lockFighter && R.tick >= R.finger.lockUntil) {
        R.finger.lockFighter = null; R.finger.lockUntil = 0;
      }
      // AI 自动拾取（人类须按交互键）
      if (R.finger.state === 'ground' && canPickupFinger('B', b)) pickupFinger('B', b);
    }
    // 记录当前起点，供下一帧比较真实跳变（放在帧尾）
    for (var sk = 0; sk < 2; sk++) {
      var s = sk === 0 ? 'A' : 'B'; var ff = fighterOf(s);
      if (!ff) { R.prev[s] = null; continue; }
      R.lastDx = R.lastDx || { A: 0, B: 0 };
      R.lastDx[s] = R.prev[s] ? Math.abs(ff.x - R.prev[s].x) : 0;
      R.prev[s] = { x: ff.x, dashLike: !!(ff.dash > 0 || ff.naoyaRush || ff.blown > 0 || ff.redPin > 0 || ff.ryoThrow > 0 || ff.mgRide || ff.todoBroSequence || ff.todoDuelCaught) };
    }
    // 受击事件 → 脱手值 / 打断封印
    processPending();
    // 封印进度
    fh = fingerHolder();
    if (fh) {
      var hs = sideOf(fh);
      if (R.sealHolder && R.sealHolder !== fh) resetSealPositions();
      var inRange = inOwnSealRange(hs, fh);
      var still = !(R.lastDx && R.lastDx[hs] > 0.8) && Math.abs(fh.vx) < 0.35;
      var moved = !still;
      var disabledSeal = false; try { if (typeof brawlDisabled === 'function') disabledSeal = !!brawlDisabled(fh); } catch (e) {}
      var holding = (hs === 'A') ? (R.interactHeld && !R.sealNeedRelease && R.finger.holder === getA()) : (R.aiSealing && R.finger.holder === getB());
      holding = holding && !disabledSeal;
      if (inRange && still && !moved && holding) {
        if (R.sealHolder !== fh) { R.sealHolder = fh; R.sealSide = hs; R.sealProgress = 0; }
        endSpawnInv(fh);
        R.sealProgress++;
        if (R.sealProgress >= CFG.sealFrames) {
          var sealSideNow = hs; completeSeal(sealSideNow, fh);
        }
      } else if (R.sealProgress > 0) {
        var why = !inRange ? '离开封印台范围' : (!holding ? '松开交互键' : '移动打断了封印');
        R.sealProgress = 0; R.sealHolder = null; R.sealSide = null;
        if (hs === 'A' || R.events.length === 0 || R.tick - (R.matchMeta.lastInterruptFeed || -999) > 20) { feedback('封印中断', why + ' · 需重新按住连续 2 秒', '#ffb36a'); R.matchMeta.lastInterruptFeed = R.tick; }
      }
    } else {
      if (R.sealProgress > 0) resetSealPositions();
      if (R.aiSealing) R.aiSealing = false;
    }
    // 计时（逻辑帧）
    if (R.mode === 'regulation') {
      R.remaining--;
      if (R.remaining <= 0) {
        R.remaining = 0;
        if (R.score.A === R.score.B) startOvertime();
        else endMatch(R.score.A > R.score.B ? 'A' : 'B', '时间到 · 得分领先');
      }
    } else if (R.mode === 'overtime') {
      R.overtimeRemaining--;
      if (R.overtimeRemaining <= 0) { R.overtimeRemaining = 0; endMatch(null, '加时结束 · 双方仍未得分'); }
    }
    // 让乱斗原生顶栏显示同口径比分/时间（不改其绘制）
    try {
      BRAWL.scoreMy = R.score.A; BRAWL.scoreFoe = R.score.B;
      BRAWL.timerMax = R.mode === 'overtime' ? CFG.overtimeFrames : CFG.regFrames;
      BRAWL.timerFrames = R.mode === 'overtime' ? R.overtimeRemaining : R.remaining;
    } catch (e10) {}
    updateHud();
  };

  // ---------------------------------------------------------------- 初始化 / 进入 / 退出
  function resetMatchState() {
    R.tick = 0; R.mode = 'regulation'; R.over = false; R.winner = null; R.endReason = '';
    R.remaining = CFG.regFrames; R.overtimeRemaining = 0;
    R.score.A = 0; R.score.B = 0;
    R.deaths.A = 0; R.deaths.B = 0; R.dead.A = false; R.dead.B = false; R.respawnAt.A = 0; R.respawnAt.B = 0; R.spawnInv.A = 0; R.spawnInv.B = 0;
    R.prev.A = null; R.prev.B = null; R.pending.length = 0; R.events.length = 0;
    R.dropValue = 0; R.lastEffectiveHitTick = -9999; R.lastAccumTick = -9999;
    R.interactHeld = false; R.aiSealing = false; R.aiRetreatUntil = 0;
    R.sealNeedRelease = false; R.lastDx = { A: 0, B: 0 };
    R.matchMeta = { startedAt: 0, endedAt: 0, deaths: 0 };
    resetFingerSpawn(true, true);
  }
  R.beforeBrawlSetup = function () {
    if (!R.enter) { R.on = false; R.active = false; R.started = false; R.over = false; hideUI(); }
    R.enter = false;
    updateSetupTip();
  };
  R.afterLabels = function () { updateSetupTip(); };
  R.validateStart = function () {
    if (!R.on) return;
    function fill(side) {
      var rnd = side === 'my' ? BRAWL.myRnd : BRAWL.foeRnd; if (rnd) return;
      var arr = side === 'my' ? BRAWL.myTeam : BRAWL.foeTeam;
      if (!Array.isArray(arr)) arr = side === 'my' ? (BRAWL.myTeam = []) : (BRAWL.foeTeam = []);
      while (arr.length < 3) arr.push(null);
      arr.length = 3;
      var defaults = side === 'my' ? ['nobara', 'higuruma', 'yuji'] : ['gojo', 'todo', 'nanami'];
      var used = {}; for (var u = 0; u < 3; u++) if (arr[u]) used[arr[u]] = 1;
      for (var i = 0; i < 3; i++) {
        if (!arr[i]) {
          var pick = '';
          for (var d = 0; d < defaults.length; d++) { var k = defaults[d]; var ok = true; try { if (typeof bwCanPick === 'function' && !bwCanPick(k)) ok = false; if (typeof charLockedKey === 'function' && charLockedKey(k)) ok = false; } catch (e) {} if (ok && !used[k]) { pick = k; break; } }
          if (!pick) { try { var pool = BW_KEYS.filter(function (kk) { return bwCanPick(kk) && !COMING_SOON_CHARS[kk] && (!charLockedKey || !charLockedKey(kk)); }); pick = pool[0] || 'gojo'; } catch (e2) { pick = defaults[i] || 'gojo'; } }
          arr[i] = pick; used[pick] = 1;
        }
      }
    }
    fill('my'); fill('foe');
    try { if (typeof bwCleanTeams === 'function') bwCleanTeams(); } catch (e) {}
    fill('my'); fill('foe');
  };
  R.beforeStart = function () {
    if (!R.on) return;
    R.active = true; R.started = false; R.over = false;
    hideResult(); updateSetupTip();
  };
  R.afterEnter = function (n) {
    if (!R.on) return;
    R.active = true; R.started = true;
    resetMatchState();
    try {
      BRAWL.phase = 'fight'; BRAWL.introT = 0; BRAWL.carry = null; BRAWL.carryOver = false;
      BRAWL.myTeam = (BRAWL.myTeam || []).slice(0, 3); BRAWL.foeTeam = (BRAWL.foeTeam || []).slice(0, 3);
      while (BRAWL.myTeam.length < 3) BRAWL.myTeam.push('gojo'); while (BRAWL.foeTeam.length < 3) BRAWL.foeTeam.push('gojo');
      R.teams.A = BRAWL.myTeam.slice(); R.teams.B = BRAWL.foeTeam.slice();
    } catch (e) {}
    var a = getA(), b = getB(), gy = groundY();
    if (a) { a.x = CFG.spawnA; a.y = gy; a.vx = 0; a.vy = 0; a.onGround = true; a.platY = undefined; a.facing = 1; a.cd?0:0; }
    if (b) { b.x = CFG.spawnB; b.y = gy; b.vx = 0; b.vy = 0; b.onGround = true; b.platY = undefined; b.facing = -1; }
    R.spawnInv.A = CFG.spawnInvFrames; R.spawnInv.B = CFG.spawnInvFrames;
    if (a) a.relaySpawnInv = CFG.spawnInvFrames; if (b) b.relaySpawnInv = CFG.spawnInvFrames;
    R.matchMeta.startedAt = R.tick;
    hideResult(); hideAllTip(); showHud(true);
    announceSafe('咒 物 争 夺 战', '208班夺指行动 · 先封印 3 次获胜 · 限时 180 秒 · 互动键 ' + keyName(R.interactKey), '#ffd76a', 150);
    feedback('开局', '中央宿傩手指已刷新 · 双方争夺！', '#ffd76a');
    updateHud();
  };
  R.restartHook = function () {
    if (!R.on) return;
    R.active = true; R.started = false; R.over = false;
    hideResult(); hideAllTip(); resetMatchState();
  };
  R.onExit = function () {
    R.on = false; R.active = false; R.started = false; R.over = false; R.enter = false;
    R.finger.state = 'gone'; R.finger.holder = null; R.pending.length = 0; R.interactHeld = false;
    hideUI();
  };
  R.onPauseSetup = function () {
    R.active = false; R.started = false; R.over = false; R.finger.holder = null; R.interactHeld = false; R.pending.length = 0;
    hideUI(); updateSetupTip();
  };
  R.titleEnter = function () {
    try {
      if (typeof NET !== 'undefined' && typeof netLeave === 'function' && (NET.on || NET.room || NET.state === 'ready' || (typeof NETG !== 'undefined' && NETG.room))) netLeave();
    } catch (e) {}
    try { if (typeof P2 !== 'undefined' && P2.on && typeof brawlSetP2 === 'function') brawlSetP2(false); } catch (e2) {}
    if (!R._seeded) {
      R._seeded = true;
      try {
        var my = ['nobara', 'higuruma', 'yuji'], foe = ['gojo', 'todo', 'nanami'];
        if (typeof bwCanPick === 'function') {
          my = my.filter(function (k) { return bwCanPick(k) && !(typeof charLockedKey === 'function' && charLockedKey(k)); });
          foe = foe.filter(function (k) { return bwCanPick(k) && !COMING_SOON_CHARS[k]; });
        }
        if (my.length) { BRAWL.myTeam = [my[0] || 'gojo', my[1] || my[0] || 'gojo', my[2] || my[0] || 'gojo']; }
        if (foe.length) { BRAWL.foeTeam = [foe[0] || 'gojo', foe[1] || foe[0] || 'gojo', foe[2] || foe[0] || 'gojo']; }
      } catch (e3) {}
    }
    R.enter = true; R.on = true; R.active = false; R.started = false; R.over = false;
    resetMatchState();
    try { if (typeof titleBrawl === 'function') titleBrawl(); } catch (e4) {}
    try { if (typeof bwSyncLabels === 'function') bwSyncLabels(); } catch (e5) {}
    updateSetupTip();
  };
  global.titleCursedRelay = R.titleEnter;

  // ---------------------------------------------------------------- 绘制：专属地图（背景层）
  function drawRoundRect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  R.drawBackground = function (c) {
    var Wd = nowW(), Hd = nowH(), gy = groundY();
    try {
      // 夜空/地下祭场：冷紫 + 朱红，呼应乱斗美术风格
      var sky = c.createLinearGradient(0, 0, 0, gy);
      sky.addColorStop(0, '#130c24'); sky.addColorStop(0.5, '#241136'); sky.addColorStop(1, '#3a1734');
      c.fillStyle = sky; c.fillRect(0, 0, Wd, gy);
      // 月轮与薄雾
      var mg = c.createRadialGradient(480, 108, 8, 480, 108, 210);
      mg.addColorStop(0, 'rgba(255,214,160,.42)'); mg.addColorStop(0.3, 'rgba(255,170,120,.14)'); mg.addColorStop(1, 'rgba(255,170,120,0)');
      c.fillStyle = mg; c.beginPath(); c.arc(480, 108, 210, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,230,198,.82)'; c.beginPath(); c.arc(480, 104, 36, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(120,72,120,.42)'; c.beginPath(); c.arc(468, 98, 33, 0, Math.PI * 2); c.fill();
      // 远景：涩谷楼群剪影 + 中央封印祠堂/鸟居
      c.fillStyle = 'rgba(16,10,30,.9)';
      var bld = [[20, 250, 70, 220], [92, 300, 52, 170], [150, 232, 64, 238], [690, 246, 76, 224], [770, 292, 60, 178], [834, 240, 86, 230]];
      for (var bi = 0; bi < bld.length; bi++) { var bb = bld[bi]; c.fillRect(bb[0], gy - bb[3], bb[2], bb[3]); }
      c.fillStyle = 'rgba(255,200,120,.22)';
      for (var wi = 0; wi < 42; wi++) { var wx = 28 + (wi * 37) % 860, wy = gy - 40 - (wi * 29) % 190; if (wx > 330 && wx < 630) continue; c.fillRect(wx, wy, 4, 6); }
      // 鸟居
      c.fillStyle = '#6e2230'; c.strokeStyle = '#2a0d18'; c.lineWidth = 3;
      c.fillRect(420, gy - 202, 12, 202); c.fillRect(528, gy - 202, 12, 202);
      c.fillStyle = '#8a2a38'; drawRoundRect(c, 390, gy - 216, 180, 14, 4); c.fill(); c.stroke();
      c.fillStyle = '#6e2230'; drawRoundRect(c, 404, gy - 188, 152, 11, 3); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,215,110,.8)'; c.fillRect(466, gy - 208, 28, 26);
      // 地面
      var gr = c.createLinearGradient(0, gy, 0, Hd); gr.addColorStop(0, '#352d44'); gr.addColorStop(1, '#171220');
      c.fillStyle = gr; c.fillRect(0, gy, Wd, Hd - gy);
      c.strokeStyle = 'rgba(255,214,150,.28)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, gy); c.lineTo(Wd, gy); c.stroke();
      c.strokeStyle = 'rgba(160,150,200,.14)'; c.lineWidth = 1;
      for (var gx = 0; gx <= Wd; gx += 60) { c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + (gx - 480) * 0.25, Hd); c.stroke(); }
      for (var gy2 = 18; gy2 < 70; gy2 += 16) { c.beginPath(); c.moveTo(0, gy + gy2); c.lineTo(Wd, gy + gy2); c.stroke(); }
      // 中央刷新点法阵
      var pulse = 0.55 + 0.35 * Math.sin(R.tick * 0.08);
      c.save(); c.globalAlpha = 0.55;
      c.fillStyle = 'rgba(255,180,90,' + (0.08 + 0.06 * pulse).toFixed(3) + ')'; c.beginPath(); c.ellipse(480, gy + 2, 92, 18, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(255,215,120,' + (0.5 + 0.3 * pulse).toFixed(3) + ')'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(480, gy + 2, 68, 13, 0, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.ellipse(480, gy + 2, 46, 8.5, 0, 0, Math.PI * 2); c.stroke();
      c.restore();
      // 单向平台：石/木台面 + 金边 + 符纸
      for (var pi = 0; pi < PLATS.length; pi++) {
        var p = PLATS[pi];
        c.save();
        c.fillStyle = 'rgba(12,8,22,.45)'; c.fillRect(p.x + 4, p.y + p.h, p.w - 8, 6);
        var pg = c.createLinearGradient(0, p.y, 0, p.y + p.h);
        pg.addColorStop(0, '#9b7c64'); pg.addColorStop(0.5, '#5d4652'); pg.addColorStop(1, '#2e2236');
        c.fillStyle = pg; drawRoundRect(c, p.x, p.y, p.w, p.h, 4); c.fill();
        c.strokeStyle = 'rgba(255,222,150,.55)'; c.lineWidth = 1.6; c.stroke();
        c.strokeStyle = 'rgba(14,8,20,.55)'; c.lineWidth = 1;
        for (var px = p.x + 24; px < p.x + p.w - 14; px += 32) { c.beginPath(); c.moveTo(px, p.y + 3); c.lineTo(px - 5, p.y + p.h - 2); c.stroke(); }
        // 平台底下的护符
        c.fillStyle = 'rgba(255,215,120,.78)'; c.fillRect(p.x + p.w / 2 - 6, p.y + 3, 12, 22);
        c.fillStyle = '#5a1c2c'; c.font = 'bold 10px "Microsoft YaHei",sans-serif'; c.textAlign = 'center'; c.fillText('封', p.x + p.w / 2, p.y + 17);
        c.restore();
      }
      // 左右封印台（位置随得分向中央移动；画在平台之后避免台名被遮住）
      drawAltar(c, sealX('A'), 'A'); drawAltar(c, sealX('B'), 'B');
      // 地面宿傩手指
      if (R.finger.state === 'ground') drawFingerWorld(c, R.finger.x, groundY());
      // 细节：漂浮余烬
      for (var ei = 0; ei < 18; ei++) {
        var ex = (ei * 131 + R.tick * (0.15 + (ei % 3) * 0.05)) % Wd, ey = 80 + ((ei * 67 + R.tick * 0.25) % 350);
        c.fillStyle = 'rgba(255,180,110,' + (0.16 + (ei % 4) * 0.05).toFixed(2) + ')'; c.beginPath(); c.arc(ex, ey, 1.4 + (ei % 3) * 0.5, 0, Math.PI * 2); c.fill();
      }
    } catch (e) { try { c.fillStyle = '#1a1028'; c.fillRect(0, 0, Wd, Hd); } catch (e2) {} }
  };
  function drawAltar(c, x, side) {
    var gy = groundY(), col = colorOf(side); var pulse = 0.5 + 0.5 * Math.sin(R.tick * 0.07 + (side === 'A' ? 0 : 1.7));
    c.save();
    // 范围圈
    c.globalAlpha = 0.5; c.strokeStyle = col; c.lineWidth = 1.6; c.setLineDash([6, 5]);
    c.beginPath(); c.ellipse(x, gy + 3, CFG.sealRadius, 12, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    var g = c.createRadialGradient(x, gy - 30, 4, x, gy - 30, 88);
    g.addColorStop(0, side === 'A' ? 'rgba(110,210,255,' + (0.26 + 0.12 * pulse).toFixed(2) + ')' : 'rgba(255,120,110,' + (0.26 + 0.12 * pulse).toFixed(2) + ')');
    g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 1; c.fillStyle = g; c.fillRect(x - 92, gy - 120, 184, 144);
    // 台阶基座
    c.fillStyle = '#221a2e'; c.strokeStyle = 'rgba(255,222,170,.45)'; c.lineWidth = 1.5;
    drawRoundRect(c, x - 34, gy - 14, 68, 14, 3); c.fill(); c.stroke();
    drawRoundRect(c, x - 25, gy - 28, 50, 16, 3); c.fill(); c.stroke();
    // 符柱 + 结界
    c.fillStyle = '#3b2a3c'; c.fillRect(x - 32, gy - 62, 9, 50); c.fillRect(x + 23, gy - 62, 9, 50);
    c.fillStyle = '#8a2a38'; c.fillRect(x - 36, gy - 68, 72, 9);
    c.fillStyle = 'rgba(255,232,180,.9)'; c.fillRect(x - 15, gy - 52, 30, 26);
    c.fillStyle = '#5a1c2c'; c.font = 'bold 14px "Microsoft YaHei",sans-serif'; c.textAlign = 'center'; c.fillText('封', x, gy - 33);
    c.strokeStyle = col; c.globalAlpha = 0.4 + 0.35 * pulse; c.lineWidth = 2; c.beginPath(); c.ellipse(x, gy - 36, 30, 36, 0, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = 1; c.font = 'bold 11px "Microsoft YaHei",sans-serif'; c.fillStyle = col; c.fillText((side === 'A' ? '我方' : '敌方') + '封印台', x, gy - 80);
    c.restore();
  }
  function drawFingerWorld(c, x, gy) {
    var bob = Math.sin(R.tick * 0.1) * 3; var y = gy - 22 + bob;
    c.save();
    var g = c.createRadialGradient(x, y, 2, x, y, 52);
    g.addColorStop(0, 'rgba(255,210,110,.75)'); g.addColorStop(0.45, 'rgba(255,120,60,.32)'); g.addColorStop(1, 'rgba(255,90,60,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, 52, 0, Math.PI * 2); c.fill();
    // 手指：弯曲的肉色指节 + 金环封印 + 黑红光晕
    c.translate(x, y); c.rotate(-0.38);
    c.fillStyle = '#e6b58f'; c.strokeStyle = '#3a1820'; c.lineWidth = 2.2;
    drawRoundRect(c, -6, -6, 26, 15, 7); c.fill(); c.stroke();
    c.fillStyle = '#d39a7a'; drawRoundRect(c, 13, -5, 11, 13, 5); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(120,50,40,.65)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(4, -5); c.lineTo(5, 7); c.moveTo(10, -5); c.lineTo(11, 8); c.stroke();
    // 金环 + 符纸
    c.strokeStyle = '#ffd76a'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(0, -4, 7, 9, 0.2, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#ffe7a0'; c.fillRect(-1, -13, 8, 14); c.fillStyle = '#8a1f2a'; c.fillRect(1, -10, 4, 8);
    c.restore();
    // 地面阴影
    c.save(); c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, gy + 2, 20, 4, 0, 0, Math.PI * 2); c.fill(); c.restore();
    // 提示文字
    c.save(); c.font = 'bold 11px "Microsoft YaHei",sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(255,230,160,.92)'; c.fillText('宿傩手指', x, gy - 52 + bob * 0.3); c.restore();
  }
  // 世界叠加层（在角色之后、HUD 之前）
  R.drawOverlay = function (c) {
    if (!R.active || R.over) return;
    var fh = fingerHolder(); var gy = groundY();
    try {
      if (fh) {
        // 携带者脚下金环 + 头顶标记（DOM 徽章同步定位）
        c.save(); c.strokeStyle = 'rgba(255,215,120,.9)'; c.lineWidth = 2.4; c.setLineDash([5, 4]);
        c.beginPath(); c.ellipse(fh.x, gy + 2, 34, 9, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
        var bob = Math.sin(R.tick * 0.13) * 4; var topY = fh.y - (fh.h || 84) - 52 + bob;
        c.fillStyle = '#ffd76a'; c.strokeStyle = '#3a1820'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(fh.x, topY + 14); c.lineTo(fh.x - 12, topY - 2); c.lineTo(fh.x, topY - 12); c.lineTo(fh.x + 12, topY - 2); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#5a1c2c'; c.font = 'bold 10px "Microsoft YaHei",sans-serif'; c.textAlign = 'center'; c.fillText('指', fh.x, topY + 2);
        c.restore();
        // 封印进度环 + 条
        if (R.sealProgress > 0 && R.sealHolder === fh) {
          var p = clamp(R.sealProgress / CFG.sealFrames, 0, 1);
          c.save();
          c.strokeStyle = 'rgba(10,8,18,.7)'; c.lineWidth = 6; c.beginPath(); c.arc(fh.x, fh.y - (fh.h || 84) - 72, 22, 0, Math.PI * 2); c.stroke();
          c.strokeStyle = '#ffd76a'; c.lineWidth = 5; c.beginPath(); c.arc(fh.x, fh.y - (fh.h || 84) - 72, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); c.stroke();
          c.fillStyle = 'rgba(18,10,18,.86)'; drawRoundRect(c, fh.x - 62, fh.y - (fh.h || 84) - 34, 124, 9, 4); c.fill();
          c.fillStyle = '#ffd76a'; drawRoundRect(c, fh.x - 60, fh.y - (fh.h || 84) - 32, 120 * p, 5, 2); c.fill();
          c.fillStyle = '#fff0c2'; c.font = 'bold 12px "Microsoft YaHei",sans-serif'; c.textAlign = 'center'; c.fillText('封印中 ' + Math.round(p * 100) + '%', fh.x, fh.y - (fh.h || 84) - 40);
          c.restore();
        }
      }
    } catch (e) {}
    positionDom();
  };

  // ---------------------------------------------------------------- HUD / DOM
  function injectStyles() {
    if ($('relayStyle')) return;
    var st = document.createElement('style'); st.id = 'relayStyle';
    st.textContent = [
      '.title-menu.has-relay{grid-template-columns:repeat(3,minmax(0,1fr)) !important;}',
      '.title-menu.has-relay .title-btn.primary{grid-column:1/-1 !important;}',
      '.title-menu.has-relay .title-btn.utility{grid-column:1/-1 !important;}',
      '#titleRelayBtn{border-color:rgba(255,196,110,.55);}',
      '#titleRelayBtn .lbl{letter-spacing:.02em !important;}',
      '#titleRelayBtn .rl-new{margin-left:3px;padding:0 3px;border:1px solid rgba(255,196,110,.6);border-radius:3px;font-size:calc(var(--title-unit,1px)*6);letter-spacing:0;color:#ffd28a;vertical-align:middle;}',
      '#relayHud{position:fixed;left:50%;top:168px;transform:translateX(-50%);z-index:9400;display:none;width:min(700px,calc(100vw - 24px));box-sizing:border-box;pointer-events:none;',
      'padding:8px 14px 9px;border:1px solid rgba(255,196,110,.55);border-radius:9px;background:linear-gradient(180deg,rgba(22,12,26,.93),rgba(12,9,20,.9));',
      'color:#f3e6d2;font-family:"Microsoft YaHei","PingFang SC",Consolas,sans-serif;box-shadow:0 8px 26px rgba(0,0,0,.45);text-shadow:0 1px 2px rgba(0,0,0,.6);}',
      '#relayHud .rl-top{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px;line-height:1.2;}',
      '#relayHud .rl-team{display:flex;align-items:center;gap:6px;font-weight:800;letter-spacing:.06em;white-space:nowrap;}',
      '#relayHud .rl-team.a{color:#8fdcff;}#relayHud .rl-team.b{color:#ff9c8f;}',
      '#relayHud .rl-team b{font:900 23px/1 "Bahnschrift",Consolas,sans-serif;min-width:18px;text-align:center;}',
      '#relayHud .rl-center{text-align:center;flex:1;min-width:0;}',
      '#relayHud .rl-title{font-size:11px;font-weight:800;letter-spacing:.12em;color:#ffd88a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '#relayHud .rl-time{font:800 14px/1.2 Consolas,monospace;color:#fff3d6;letter-spacing:.05em;}',
      '#relayHud .rl-time.ot{color:#ff9d8f;animation:relayPulse .7s infinite alternate;}',
      '@keyframes relayPulse{from{opacity:.65}to{opacity:1}}',
      '#relayHud .rl-mid{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:5px;font-size:12px;line-height:1.4;color:#e9d8c2;}',
      '#relayHud .rl-status{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '#relayHud .rl-status b{color:#ffd76a;}',
      '#relayHud .rl-hint{color:#ffe6b0;font-weight:700;white-space:nowrap;}',
      '#relayHud .rl-gauges{display:flex;gap:10px;margin-top:4px;align-items:center;}',
      '#relayHud .rl-gauge{flex:1;display:flex;align-items:center;gap:6px;font-size:11px;color:#d6c8e2;min-width:0;}',
      '#relayHud .rl-gauge span{white-space:nowrap;}',
      '#relayHud .rl-track{flex:1;height:7px;border-radius:4px;background:rgba(255,255,255,.11);overflow:hidden;min-width:30px;border:1px solid rgba(0,0,0,.4);}',
      '#relayHud .rl-fill{height:100%;width:0%;border-radius:3px;transition:width .06s linear;}',
      '#relayGrip .rl-fill{background:linear-gradient(90deg,#ff9a5a,#ffd76a);}',
      '#relaySealGauge .rl-fill{background:linear-gradient(90deg,#7fd4ff,#ffe08a);}',
      '#relayHud .rl-val{font:700 10px/1 Consolas,monospace;color:#ffe0a0;min-width:30px;text-align:right;}',
      '#relayFeed{position:fixed;left:50%;top:262px;transform:translateX(-50%);z-index:9401;display:block;pointer-events:none;opacity:0;transition:opacity .25s;',
      'padding:3px 12px;border-radius:14px;background:rgba(13,8,18,.85);border:1px solid rgba(255,200,120,.35);color:#fff1d8;font:600 11px/1.45 "Microsoft YaHei",sans-serif;white-space:nowrap;max-width:94vw;overflow:hidden;text-overflow:ellipsis;}',
      '#relayBadge{position:fixed;z-index:9402;display:none;transform:translate(-50%,-100%);padding:2px 9px;border-radius:12px;pointer-events:none;white-space:nowrap;',
      'border:1px solid rgba(255,232,160,.95);background:linear-gradient(180deg,#ffd56a,#d85536);color:#2a1208;font:900 12px/1.55 "Microsoft YaHei",sans-serif;letter-spacing:.04em;box-shadow:0 0 18px rgba(255,160,80,.8),0 2px 6px rgba(0,0,0,.5);}',
      '#relayArrow{position:fixed;z-index:9403;display:none;padding:3px 9px;border-radius:6px;pointer-events:none;background:rgba(18,10,20,.9);border:1px solid rgba(255,205,120,.7);color:#ffe2a6;font:800 12px/1.4 "Microsoft YaHei",sans-serif;white-space:nowrap;box-shadow:0 2px 10px rgba(0,0,0,.5);}',
      '#relayTouchBtn{position:fixed;left:auto;right:10px;bottom:92px;z-index:9405;display:none;align-items:center;justify-content:center;text-align:center;',
      'width:74px;height:74px;border-radius:50%;border:2px solid rgba(255,222,150,.92);background:radial-gradient(circle at 35% 30%,rgba(255,190,100,.95),rgba(138,44,48,.95));color:#fff6dc;',
      'font:900 13px/1.25 "Microsoft YaHei",sans-serif;letter-spacing:.03em;box-shadow:0 0 20px rgba(255,150,80,.55),inset 0 2px 6px rgba(255,240,200,.35);touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;padding:4px;}',
      '#relayTouchBtn.show{display:flex;}#relayTouchBtn:active{filter:brightness(1.15);transform:scale(.96);}',
      '#relayTouchBtn.hold{background:radial-gradient(circle at 35% 30%,rgba(150,225,255,.95),rgba(40,84,140,.95));border-color:#b8eaff;}',
      '@media (pointer:coarse),(max-width:900px),(max-height:520px){#relayTouchBtn.show{display:flex;}}',
      '#relayResult{position:fixed;inset:0;z-index:9700;display:none;align-items:center;justify-content:center;background:radial-gradient(ellipse at center,rgba(36,16,36,.78),rgba(4,3,10,.93));padding:14px;box-sizing:border-box;}',
      '#relayResult.show{display:flex;}',
      '#relayResult .card{width:min(560px,92vw);max-height:92vh;overflow:auto;box-sizing:border-box;padding:20px 24px;border-radius:12px;border:1px solid rgba(255,205,130,.55);background:linear-gradient(180deg,rgba(28,15,28,.97),rgba(10,8,18,.97));color:#f6e8d6;text-align:center;box-shadow:0 16px 50px rgba(0,0,0,.65);}',
      '#relayResult .rk{font:700 10px/1.2 Consolas,monospace;letter-spacing:.24em;color:#ffbd7a;}',
      '#relayResult .rt{font:900 30px/1.2 "Microsoft YaHei",sans-serif;letter-spacing:.1em;margin-top:6px;color:#ffe2a6;}',
      '#relayResult .rs{font:800 22px/1.3 "Microsoft YaHei",sans-serif;margin-top:8px;color:#fff3da;letter-spacing:.08em;}',
      '#relayResult .rr{font:500 12px/1.6 "Microsoft YaHei",sans-serif;color:#cbbbd5;margin-top:4px;}',
      '#relayResult .stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 14px;margin:12px auto 0;max-width:430px;padding:10px 12px;border-radius:8px;background:rgba(255,255,255,.05);font-size:12px;text-align:left;color:#e8d9ca;}',
      '#relayResult .acts{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin-top:14px;}',
      '#relayResult .rb{cursor:pointer;padding:9px 16px;border-radius:8px;border:1px solid rgba(255,205,130,.55);background:rgba(255,190,110,.12);color:#ffe3b2;font:700 13px/1.2 "Microsoft YaHei",sans-serif;letter-spacing:.04em;}',
      '#relayResult .rb.primary{background:linear-gradient(180deg,#ffd56a,#d85536);color:#2a1208;border-color:#ffe6a6;}',
      '#relayResult .rb:active{transform:translateY(1px);}',
      '#relaySetupTip{position:fixed;left:8px;bottom:8px;z-index:9600;display:none;max-width:min(520px,72vw);padding:6px 10px;border-radius:8px;background:rgba(16,10,22,.92);border:1px solid rgba(255,196,110,.5);color:#ffe6c2;font:600 11px/1.5 "Microsoft YaHei",sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.4);}',
      '#relaySetupTip b{color:#ffd76a;}#relaySetupTip .rkey{display:inline-block;cursor:pointer;margin-left:5px;padding:1px 7px;border-radius:4px;border:1px solid rgba(255,220,150,.8);background:rgba(255,190,110,.16);color:#fff2cf;font-weight:800;pointer-events:auto;}',
      '@media (max-width:900px),(max-height:520px),(pointer:coarse){#relayHud{top:64px;width:calc(100vw - 12px);padding:4px 7px 5px;border-radius:7px;}#relayHud .rl-top{font-size:10px;gap:4px;}#relayHud .rl-team b{font-size:17px;}#relayHud .rl-title{font-size:9px;letter-spacing:.06em;}#relayHud .rl-time{font-size:12px;}#relayHud .rl-mid{font-size:9.5px;margin-top:2px;}#relayHud .rl-gauges{margin-top:2px;gap:5px;}#relayHud .rl-gauge{font-size:8.5px;gap:3px;}#relayHud .rl-track{height:5px;}#relayFeed{top:128px;font-size:10px;padding:2px 8px;}#relayBadge{font-size:10px;padding:1px 6px;}#relaySetupTip{font-size:10px;padding:4px 7px;max-width:86vw;}#titleScreen #titleRelayBtn .lbl{font-size:calc(var(--title-unit,1px)*10.2) !important;letter-spacing:.02em !important;}#titleScreen #titleRelayBtn .rl-new{font-size:calc(var(--title-unit,1px)*5.6) !important;margin-left:2px !important;padding:0 2px !important;letter-spacing:0 !important;}}'
    ].join('\n');
    document.head.appendChild(st);
  }
  function injectUI() {
    injectStyles();
    // 主菜单入口：插在「游戏设置」之前，并标记 .has-relay 让 6 个玩法 + 设置按钮保持 3 列整齐排布
    if (!$('titleRelayBtn')) {
      var menu = document.querySelector('.title-menu');
      if (menu) {
        var b = document.createElement('button'); b.id = 'titleRelayBtn'; b.type = 'button';
        b.className = 'title-btn mode relay-entry';
        b.innerHTML = '<span class="tb-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M9 14V6a2 2 0 0 1 4 0v5M13 11V5a2 2 0 0 1 4 0v8M17 9a2 2 0 0 1 4 0v5c0 5-3 8-8 8h-1c-3 0-5-2-7-4L2 14c-1-1.5 1-3 2.5-1.5L9 17" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
          '<span class="tb-text"><span class="lbl">咒物争夺战<span class="rl-new">NEW</span></span><em>208班夺指行动 · 3V3 玩家对AI</em></span>' +
          '<span class="tb-arrow" aria-hidden="true">↗</span>';
        b.addEventListener('click', function (e) { e.preventDefault(); if (typeof titleCursedRelay === 'function') titleCursedRelay(); });
        var keysBtn = $('titleKeysBtn');
        if (keysBtn && keysBtn.parentNode === menu) menu.insertBefore(b, keysBtn); else menu.appendChild(b);
        menu.classList.add('has-relay');
        try { if (typeof fitTitleScale === 'function') fitTitleScale(); } catch (e) {}
      }
    }
    if (!$('relayHud')) {
      var h = document.createElement('div'); h.id = 'relayHud';
      h.innerHTML = '<div class="rl-top"><div class="rl-team a"><span>我方</span><b id="relayScoreA">0</b></div><div class="rl-center"><div class="rl-title" id="relayModeTitle">咒物争夺战 · 208班夺指行动</div><div class="rl-time" id="relayTime">03:00</div></div><div class="rl-team b"><b id="relayScoreB">0</b><span>敌方</span></div></div>' +
        '<div class="rl-mid"><div class="rl-status" id="relayStatus">宿傩手指即将显现…</div><div class="rl-hint" id="relayHint"></div></div>' +
        '<div class="rl-gauges"><div class="rl-gauge" id="relayGrip"><span>脱手值</span><div class="rl-track"><div class="rl-fill" id="relayGripFill"></div></div><span class="rl-val" id="relayGripVal">0%</span></div>' +
        '<div class="rl-gauge" id="relaySealGauge"><span>封印进度</span><div class="rl-track"><div class="rl-fill" id="relaySealFill"></div></div><span class="rl-val" id="relaySealVal">0%</span></div></div>';
      document.body.appendChild(h);
    }
    if (!$('relayFeed')) { var fd = document.createElement('div'); fd.id = 'relayFeed'; document.body.appendChild(fd); }
    if (!$('relayBadge')) { var bd = document.createElement('div'); bd.id = 'relayBadge'; bd.textContent = '☝ 宿傩手指 · 携带中'; document.body.appendChild(bd); }
    if (!$('relayArrow')) { var ar = document.createElement('div'); ar.id = 'relayArrow'; document.body.appendChild(ar); }
    if (!$('relayTouchBtn')) {
      var tb = document.createElement('div'); tb.id = 'relayTouchBtn'; tb.setAttribute('role', 'button'); tb.textContent = '拾取';
      var down = function (e) { try { e.preventDefault(); e.stopPropagation(); } catch (e2) {} if (!isFight()) return; R.interactHeld = true; tb.classList.add('hold'); tryHumanInteractDown(); };
      var up = function (e) { try { e.preventDefault(); e.stopPropagation(); } catch (e2) {} tb.classList.remove('hold'); onKeyUp({ key: R.interactKey }); };
      tb.addEventListener('pointerdown', down, { passive: false }); tb.addEventListener('pointerup', up, { passive: false });
      tb.addEventListener('pointercancel', up, { passive: false }); tb.addEventListener('pointerleave', function (e) { if (R.interactHeld) up(e); }, { passive: false });
      document.body.appendChild(tb);
    }
    if (!$('relayResult')) {
      var rs = document.createElement('div'); rs.id = 'relayResult';
      rs.innerHTML = '<div class="card"><div class="rk">CURSED RELIC CLASH · 208 CLASS</div><div class="rt" id="relayResTitle">我方胜利</div><div class="rs" id="relayResScore">0 : 0</div><div class="rr" id="relayResReason"></div><div class="stats" id="relayResStats"></div><div class="acts"><button type="button" class="rb primary" id="relayAgainBtn">再来一局</button><button type="button" class="rb" id="relaySetupBtn">返回编成</button><button type="button" class="rb" id="relayMenuBtn">返回主菜单</button></div></div>';
      document.body.appendChild(rs);
      var ag = $('relayAgainBtn'), sb = $('relaySetupBtn'), mb = $('relayMenuBtn');
      if (ag) ag.addEventListener('click', function (e) { e.preventDefault(); try { if (typeof brawlRestartMatch === 'function') brawlRestartMatch(); } catch (er) {} });
      if (sb) sb.addEventListener('click', function (e) { e.preventDefault(); try { if (typeof brawlBackToSetup === 'function') brawlBackToSetup(); } catch (er2) {} });
      if (mb) mb.addEventListener('click', function (e) { e.preventDefault(); try { if (typeof brawlQuitToTitle === 'function') brawlQuitToTitle(); } catch (er3) {} });
    }
    if (!$('relaySetupTip')) {
      var tip = document.createElement('div'); tip.id = 'relaySetupTip';
      tip.innerHTML = '<b>咒物争夺战</b>：双方各 3 人独立编队 · 拾取中央手指送回己方封印台，按住交互键 2 秒封印，先得 3 分 / 180 秒（平分加时 60 秒先得分胜）<span class="rkey" id="relayKeyChip">交互键 G</span>';
      document.body.appendChild(tip);
      var chip = $('relayKeyChip');
      if (chip) chip.addEventListener('click', function (e) { e.preventDefault(); R.cycleKey(); updateSetupTip(); });
    }
    loadKey();
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
  }
  function showHud(on) { var h = $('relayHud'); if (h) h.style.display = on ? 'block' : 'none'; var f = $('relayFeed'); if (f) f.style.display = on ? 'block' : 'none'; var tb = $('relayTouchBtn'); if (tb) { if (!on) { tb.classList.remove('show'); tb.classList.remove('hold'); } } var ar = $('relayArrow'); if (ar && !on) ar.style.display = 'none'; var bd = $('relayBadge'); if (bd && !on) bd.style.display = 'none'; }
  function hideUI() { showHud(false); hideResult(); hideAllTip(); }
  function hideResult() { var r = $('relayResult'); if (r) r.classList.remove('show'); }
  function hideAllTip() { var t = $('relaySetupTip'); if (t) t.style.display = 'none'; }
  function updateSetupTip() {
    var t = $('relaySetupTip'); if (!t) return;
    var setupOpen = false; try { setupOpen = !!(typeof brawlSetupVisible === 'function' && brawlSetupVisible()); } catch (e) {}
    t.style.display = (R.on && setupOpen && !R.active) ? 'block' : 'none';
    var chip = $('relayKeyChip'); if (chip) chip.textContent = '交互键 ' + keyName(R.interactKey) + '（点击切换）';
  }
  function showResult(winner, reason) {
    var r = $('relayResult'); if (!r) return;
    $('relayResTitle').textContent = winner === 'A' ? '我 方 胜 利' : winner === 'B' ? '敌 方 胜 利' : '平 局';
    $('relayResTitle').style.color = winner === 'A' ? '#8fdcff' : winner === 'B' ? '#ff9c8f' : '#f6e8d6';
    $('relayResScore').textContent = R.score.A + ' : ' + R.score.B;
    $('relayResReason').textContent = (reason || '') + ' · 比赛时间 ' + (R.tick / 60).toFixed(1) + ' 秒' + (R.mode === 'ended' && CFG.regFrames - R.remaining >= CFG.regFrames ? '（含加时）' : '');
    var stats = $('relayResStats');
    if (stats) {
      var dA = R.deaths.A, dB = R.deaths.B;
      stats.innerHTML = '<div>我方封印得分：<b>' + R.score.A + '</b></div><div>敌方封印得分：<b>' + R.score.B + '</b></div>' +
        '<div>我方阵亡轮换：' + dA + ' 次</div><div>敌方阵亡轮换：' + dB + ' 次</div>' +
        '<div>我方编队：' + esc(R.teams.A.map(function (k) { try { return CHARS[k].name; } catch (e) { return k; } }).join(' / ')) + '</div>' +
        '<div>敌方编队：' + esc(R.teams.B.map(function (k) { try { return CHARS[k].name; } catch (e) { return k; } }).join(' / ')) + '</div>';
    }
    r.classList.add('show');
    showHud(false);
    var tb = $('relayTouchBtn'); if (tb) tb.classList.remove('show');
  }
  function fmtTime(frames) { var s = Math.max(0, Math.ceil(frames / 60)); var m = Math.floor(s / 60); var ss = s % 60; return (m < 10 ? '0' : '') + m + ':' + (ss < 10 ? '0' : '') + ss; }
  function updateHud() {
    if (!R.on) return;
    var h = $('relayHud'); if (!h) return;
    if (!R.active || R.over || R.mode === 'ended') { h.style.display = 'none'; var tb0 = $('relayTouchBtn'); if (tb0) tb0.classList.remove('show'); var bd0 = $('relayBadge'); if (bd0) bd0.style.display = 'none'; var ar0 = $('relayArrow'); if (ar0) ar0.style.display = 'none'; return; }
    h.style.display = 'block';
    var a = getA(), b = getB(), gy = groundY();
    var sa = $('relayScoreA'), sb = $('relayScoreB'); if (sa) sa.textContent = R.score.A; if (sb) sb.textContent = R.score.B;
    var tEl = $('relayTime');
    if (tEl) {
      tEl.textContent = R.mode === 'overtime' ? '加时 ' + fmtTime(R.overtimeRemaining) : fmtTime(R.remaining);
      tEl.className = 'rl-time' + (R.mode === 'overtime' || R.remaining <= 600 ? ' ot' : '');
    }
    var titleEl = $('relayModeTitle'); if (titleEl) titleEl.textContent = R.mode === 'overtime' ? 'SUDDEN DEATH · 先得分者胜' : '咒物争夺战 · 208班夺指行动';
    var fh = fingerHolder(), hs = sideOf(fh);
    var status = '', hint = '', touch = '交互', canHoldSeal = false;
    if (R.dead.A && (!a || a.hp <= 0)) {
      status = '我方等待换人 · 下一名「' + nextMemberName('A') + '」' + Math.max(0, (R.respawnAt.A - R.tick) / 60).toFixed(1) + 's';
      touch = '等待\n登场';
    } else if (fh) {
      status = '携带者：<b>' + esc(nameOf(fh)) + '</b>（' + sideName(hs) + '）';
      if (hs === 'A') {
        if (inOwnSealRange('A', a)) { hint = '按住 [' + keyName(R.interactKey) + '] 封印 2 秒'; touch = '按住\n封印'; canHoldSeal = true; }
        else { hint = '按 [' + keyName(R.interactKey) + '] 丢下手指'; touch = '丢下'; }
      } else {
        hint = '追击敌方携带者 · 打脱手！';
        if (canPickupFinger('A', a)) { hint = '按 [' + keyName(R.interactKey) + '] 拾取'; touch = '拾取'; }
      }
    } else if (R.finger.state === 'spawning') {
      status = '宿傩手指：<b>' + Math.max(0, (R.finger.respawnAt - R.tick) / 60).toFixed(1) + 's</b> 后在中央刷新';
      hint = '前往中央刷新点';
      touch = '等待\n刷新';
    } else {
      status = '宿傩手指：<b>地上 · 中央争夺中</b>';
      if (canPickupFinger('A', a)) { hint = '按 [' + keyName(R.interactKey) + '] 拾取'; touch = '拾取'; }
      else if (R.finger.lockFighter === a && R.tick < R.finger.lockUntil) { hint = '短暂不可重拾 ' + ((R.finger.lockUntil - R.tick) / 60).toFixed(1) + 's'; touch = '争夺中'; }
      else { hint = '靠近中央宿傩手指 · [' + keyName(R.interactKey) + '] 拾取'; touch = '靠近\n拾取'; }
    }
    // 封印中状态覆盖提示
    if (R.sealProgress > 0 && R.sealHolder === fh) {
      hint = '封印中 ' + Math.round(R.sealProgress / CFG.sealFrames * 100) + '% · 不要移动/松键';
      touch = '封印中\n' + Math.round(R.sealProgress / CFG.sealFrames * 100) + '%';
    }
    var stEl = $('relayStatus'); if (stEl) stEl.innerHTML = status;
    var hiEl = $('relayHint'); if (hiEl) hiEl.textContent = hint;
    var gripFill = $('relayGripFill'), gripVal = $('relayGripVal'), sealFill = $('relaySealFill'), sealVal = $('relaySealVal');
    var grip = Math.round(clamp(R.dropValue, 0, 100));
    if (gripFill) gripFill.style.width = grip + '%'; if (gripVal) gripVal.textContent = grip + '%';
    var sealPct = Math.round(clamp(R.sealProgress / CFG.sealFrames, 0, 1) * 100);
    if (sealFill) sealFill.style.width = sealPct + '%'; if (sealVal) sealVal.textContent = sealPct + '%';
    // 触屏按钮
    var tb = $('relayTouchBtn');
    if (tb) {
      var showTouch = isFight() && (R.active);
      var coarse = false; try { coarse = (typeof mobileCtl !== 'undefined' && mobileCtl) || (global.matchMedia && global.matchMedia('(pointer:coarse)').matches) || global.innerWidth <= 900; } catch (e) {}
      // CSS 的媒体查询决定是否显示；这里仅维护 .show 与文字/状态
      if (showTouch && coarse) tb.classList.add('show'); else tb.classList.remove('show');
      tb.textContent = touch;
      tb.classList.toggle('hold', R.interactHeld && R.finger.holder === a);
    }
    // 携带者徽章 / 出视野方向提示 / 触屏按钮位置跟随画布
    positionDom();
  }
  function positionDom() {
    var cvEl = $('cv'); var rect = null; try { rect = cvEl ? cvEl.getBoundingClientRect() : null; } catch (e) {}
    var bd = $('relayBadge'), ar = $('relayArrow'), tb = $('relayTouchBtn');
    if (!rect || !rect.width) { if (bd) bd.style.display = 'none'; if (ar) ar.style.display = 'none'; return; }
    // HUD 跟随画布宽度（手机横屏不会铺到两侧黑边/压住血条）
    try {
      var hEl = $('relayHud');
      if (hEl && R.active && !R.over) {
        hEl.style.left = (rect.left + rect.width / 2).toFixed(1) + 'px';
        hEl.style.width = Math.max(280, Math.min(700, rect.width - 10)).toFixed(1) + 'px';
      }
    } catch (eH) {}
    var Wd = nowW(), Hd = nowH(); var fh = (R.active && !R.over) ? fingerHolder() : null;
    if (bd) {
      if (fh && isFight()) {
        var sx = rect.left + (fh.x / Wd) * rect.width;
        var sy = rect.top + ((fh.y - (fh.h || 84) - 54) / Hd) * rect.height;
        bd.style.left = sx.toFixed(1) + 'px'; bd.style.top = sy.toFixed(1) + 'px'; bd.style.display = 'block';
        bd.textContent = '☝ 宿傩手指 · ' + nameOf(fh) + ' 携带中';
      } else bd.style.display = 'none';
    }
    if (ar) {
      // 咒物离开当前可见范围（视野窗口 R.view；默认整幅 0..W，可被镜头行为收窄）→ 屏幕边缘方向提示
      var fx = R.finger.x, fy = R.finger.y; var show = false, dir = '';
      var visible = R.active && !R.over && R.finger.state !== 'gone' && (isFight() || R.mode === 'overtime');
      if (visible) {
        var leftBound = num(R.view.x0, 0), rightBound = num(R.view.x1, Wd);
        if (fx < leftBound - 10) { show = true; dir = 'left'; }
        else if (fx > rightBound + 10) { show = true; dir = 'right'; }
        // 画布本身不在可视区域时也给方向提示
        var psx = rect.left + (fx / Wd) * rect.width;
        if (psx < rect.left + 4) { show = true; dir = 'left'; } else if (psx > rect.right - 4) { show = true; dir = 'right'; }
      }
      if (show) {
        ar.style.display = 'block';
        ar.textContent = (dir === 'left' ? '◀ ' : '▶ ') + (fh ? nameOf(fh) + ' 携带手指' : '宿傩手指') + ' ' + Math.round(fx) + 'px';
        ar.style.top = Math.round(rect.top + rect.height * 0.56) + 'px';
        if (dir === 'left') { ar.style.left = Math.round(rect.left + 8) + 'px'; ar.style.right = 'auto'; }
        else { ar.style.right = Math.round(global.innerWidth - rect.right + 8) + 'px'; ar.style.left = 'auto'; }
      } else ar.style.display = 'none';
    }
  }

  // ---------------------------------------------------------------- 引擎钩子 / 包装
  function wrapEngine() {
    // 伤害 / 脱手值 / 打断：包装 brawlStrike，保留原结算
    try {
      if (typeof global.brawlStrike === 'function' && !global.brawlStrike.__relayWrapped) {
        var orig = global.brawlStrike;
        var wrapped = function (t, amount, type, extraTrue, opts) {
          if (R.on && R.active && t && t.relaySpawnInv > 0) return 0;
          var before = { stun: t ? t.stun : 0, blown: t ? t.blown : 0 };
          var ret = orig.apply(this, arguments);
          try { afterStrike(t, ret, type, before); } catch (e) {}
          return ret;
        };
        wrapped.__relayWrapped = true; global.brawlStrike = wrapped;
      }
    } catch (e) {}
    // 角色技能施放 → 结束登场保护
    try {
      if (typeof global.castSkill === 'function' && !global.castSkill.__relayWrapped) {
        var origCast = global.castSkill;
        var wrappedCast = function (f, slot) {
          if (R.on && R.active && (f === getA() || f === getB())) { try { endSpawnInv(f); } catch (e) {} }
          return origCast.apply(this, arguments);
        };
        wrappedCast.__relayWrapped = true; global.castSkill = wrappedCast;
      }
    } catch (e2) {}
  }
  // 暴露调试/验证辅助（只读快照 + 受控场景构造；不改变正常玩法路径）
  R.debug = {
    snapshot: function () {
      var fh = fingerHolder();
      return {
        on: R.on, active: R.active, started: R.started, over: R.over, tick: R.tick, mode: R.mode, winner: R.winner, endReason: R.endReason,
        remaining: R.mode === 'overtime' ? R.overtimeRemaining : R.remaining, overtimeRemaining: R.overtimeRemaining,
        score: { A: R.score.A, B: R.score.B }, holder: fh ? nameOf(fh) : null, holderSide: fh ? sideOf(fh) : null, holderKey: fh ? fh.key : null,
        finger: { state: R.finger.state, x: Math.round(R.finger.x || 0), y: Math.round(R.finger.y || 0), lock: R.finger.lockFighter ? nameOf(R.finger.lockFighter) : null, lockLeft: Math.max(0, R.finger.lockUntil - R.tick), respawnIn: Math.max(0, R.finger.respawnAt - R.tick) },
        seal: { progress: R.sealProgress, pct: Math.round(R.sealProgress / CFG.sealFrames * 100), side: R.sealSide, holder: R.sealHolder ? nameOf(R.sealHolder) : null },
        dropValue: Math.round(R.dropValue), deaths: { A: R.deaths.A, B: R.deaths.B }, dead: { A: R.dead.A, B: R.dead.B }, respawnIn: { A: Math.max(0, R.respawnAt.A - R.tick), B: Math.max(0, R.respawnAt.B - R.tick) },
        spawnInv: { A: R.spawnInv.A, B: R.spawnInv.B }, idx: { A: BRAWL.myIdx, B: BRAWL.foeIdx },
        keys: { A: getA() ? getA().key : null, B: getB() ? getB().key : null, A_hp: getA() ? Math.round(getA().hp) : 0, B_hp: getB() ? Math.round(getB().hp) : 0, A_x: getA() ? Math.round(getA().x) : 0, B_x: getB() ? Math.round(getB().x) : 0 },
        sealX: { A: sealX('A'), B: sealX('B') }, interactKey: R.interactKey, events: R.events.slice(-10)
      };
    },
    giveFinger: function (side, x) { if (!isFight()) return false; var f = fighterOf(side); if (!f) return false; if (x !== undefined) f.x = x; R.finger.state = 'ground'; R.finger.x = (x !== undefined ? x : f.x); R.finger.y = groundY(); R.finger.lockFighter = null; R.finger.lockUntil = 0; R.finger.holder = null; return pickupFinger(side, f); },
    setPos: function (side, x, y) { var f = fighterOf(side); if (!f) return; f.x = x; if (y !== undefined) { f.y = y; f.onGround = (y >= groundY() - 1); } f.vx = 0; f.vy = 0; },
    setTime: function (frames, mode) { if (mode === 'overtime') { R.mode = 'overtime'; R.overtimeRemaining = Math.max(0, frames | 0); } else { R.remaining = Math.max(0, frames | 0); } },
    setScore: function (a, b) { R.score.A = a | 0; R.score.B = b | 0; },
    hardHit: function (side, dmg, stun, blown) {
      var f = fighterOf(side); if (!f || f.hp <= 0) return 0;
      var d = 0; try { d = global.brawlStrike(f, dmg || 20, 'relay_debug_hard', 0, {}) || 0; } catch (e) {}
      if (d > 0) { try { f.stun = Math.max(f.stun || 0, stun || 24); if (blown) f.blown = Math.max(f.blown || 0, blown); } catch (e2) {} }
      return d;
    },
    softHit: function (side, dmg, type) { var f = fighterOf(side); if (!f || f.hp <= 0) return 0; try { return global.brawlStrike(f, dmg || 5, type || 'relay_debug_soft', 0, {}) || 0; } catch (e) { return 0; } },
    ko: function (side) { var f = fighterOf(side); if (!f) return false; try { f.hp = 0; R.onKo(f); return true; } catch (e) { return false; } },
    forceRespawn: function (side) { R.respawnAt[side] = R.tick + 1; },
    dropOut: function () { if (fingerHolder()) { R.finger.state = 'ground'; R.finger.holder = null; R.finger.x = -80; R.finger.y = 700; } else { R.finger.state = 'ground'; R.finger.x = -80; R.finger.y = 700; } },
    resetKey: function () { try { global.localStorage.removeItem(CFG.interactStore); } catch (e) {} loadKey(); updateHud(); },
    helpers: { pickupFinger: pickupFinger, dropFinger: dropFinger, completeSeal: completeSeal, startOvertime: startOvertime, endMatch: endMatch }
  };

  // 共享引擎钩子名
  global.relayBeforeBrawlSetup = function () { R.beforeBrawlSetup(); };
  global.relayAfterLabels = function () { R.afterLabels(); };
  global.relayValidateStart = function () { R.validateStart(); };
  global.relayBeforeStart = function () { R.beforeStart(); };
  global.relayAfterEnter = function (n) { R.afterEnter(n); };
  global.relayRestartHook = function () { R.restartHook(); };
  global.relayOnExit = function () { R.onExit(); };
  global.relayOnPauseSetup = function () { R.onPauseSetup(); };

  function init() {
    try {
      injectUI(); wrapEngine();
      if (global.matchMedia) { try { global.matchMedia('(pointer:coarse)').addEventListener && global.matchMedia('(pointer:coarse)').addEventListener('change', updateHud); } catch (e) {} }
    } catch (e) { try { console.error('[RELAY] init error', e); } catch (e2) {} }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
