/* 《班规失控》Class Rules Gone Wild — 独立娱乐模式模块
   复用原版角色/技能/动画/特效/AI/P2；原版与存档不受影响。 */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const RAR = { common: { n: '普通', c: '#9ec7d8', w: 45, stars: 1 }, rare: { n: '稀有', c: '#7fb0ff', w: 30, stars: 2 }, epic: { n: '史诗', c: '#d694ff', w: 20, stars: 3 }, legend: { n: '传说', c: '#ffd76a', w: 5, stars: 4 } };
  const RARITY_PRESETS = {
    standard: { common: 45, rare: 30, epic: 20, legend: 5 },
    rareplus: { common: 25, rare: 38, epic: 27, legend: 10 },
    legend: { common: 15, rare: 27, epic: 34, legend: 24 }
  };
  const RULES = [
    { id: 'pe', name: '体育课', rarity: 'common', icon: '🏃', fx: '移动速度 +35%，跳跃高度 +40%。', desc: '操场就在前方！双方都像听到下课铃一样健步如飞。' },
    { id: 'late', name: '早读迟到', rarity: 'common', icon: '⏰', fx: '原地不动超过 3 秒，每秒损失 2% 最大生命。', desc: '站着不动会被纪律委员记名字，动起来或出招即可清零计时。' },
    { id: 'homework', name: '作业减负', rarity: 'common', icon: '📚', fx: 'Q / E / F 技能冷却缩短 35%。', desc: '今天的作业只有一半，技能也转得飞快。' },
    { id: 'snack', name: '禁止吃零食', rarity: 'common', icon: '🍬', fx: '所有回复效果降低 70%。', desc: '小卖部关门了，回血手段大打折扣。' },
    { id: 'chase', name: '课间追逐', rarity: 'common', icon: '💨', fx: '连续奔跑每秒叠加 7% 移速，最多 +35%；停下 0.6 秒后清零。', desc: '跑得越久越快，但记得及时刹车。' },
    { id: 'discipline', name: '班级纪律', rarity: 'common', icon: '📏', fx: '连续使用同一个技能，该技能本次冷却额外 +0.5 秒（最多叠到 +2.0 秒）。', desc: '换着用技能，别让纪律委员盯上你。' },
    { id: 'chalk', name: '粉笔大战', rarity: 'rare', icon: '🖍️', fx: '每第 3 次普通攻击，额外发射一枚追踪粉笔，造成 28 点伤害。', desc: '老师转身写板书的瞬间，粉笔头已经飞了出去。' },
    { id: 'quiz', name: '随堂测验', rarity: 'rare', icon: '📝', fx: '每 12 秒随机封印双方同一个普通技能 3 秒。', desc: '被抽到的技能暂时不能用，看到提示就换招吧。' },
    { id: 'buzz', name: '抢答时间', rarity: 'rare', icon: '🔔', fx: '每 12 秒场地中央出现抢答按钮；先碰到者获得 3 秒无敌护盾。', desc: '手快有，手慢无。' },
    { id: 'swap', name: '交换座位', rarity: 'rare', icon: '🔄', fx: '每 10 秒双方交换位置；交换前 1.5 秒出现「调座预警」。', desc: '预警响起后别乱放必杀技，否则容易打空。' },
    { id: 'blackflash', name: '黑闪课堂', rarity: 'rare', icon: '⚡', fx: '双方黑闪概率 +25%（对拥有黑闪判定的角色生效）。', desc: '这一节课，人人都想打出黑闪。' },
    { id: 'nojump', name: '不许跳跃', rarity: 'rare', icon: '🚫', fx: '跳跃落地产生半径 95 的冲击波（对方落地时受到 32 伤害）；落地者自身减速 45% 持续 0.8 秒。', desc: '想跳？可以，但落地的动静会很大。' },
    { id: 'teacher', name: '班主任来了', rarity: 'epic', icon: '👁️', fx: '老师每隔 18 秒巡视 5 秒；巡视期间主动攻击/施放技能者，罚站 1.3 秒并受到 35 点伤害。', desc: '黄色警告亮起时停手！提前收招，别被抓现行。' },
    { id: 'standup', name: '全班起立', rarity: 'epic', icon: '🧍', fx: '每 8 秒全班起立冲击波；1 秒预警后仍站在地面者受到 55 点伤害并击飞。跳跃/滞空可躲避。', desc: '听到「起立」就跳起来！' },
    { id: 'copyhw', name: '偷抄作业', rarity: 'epic', icon: '✏️', fx: '成功瞬移闪避（无敌帧开启时）会获得 2 秒护盾，并把下一次技能伤害提高 25%。', desc: '闪避成功后抓紧反击。' },
    { id: 'blackout', name: '教室停电', rarity: 'epic', icon: '💡', fx: '每 17 秒熄灯 4 秒；熄灯时画面变暗，但仍可凭角色轮廓与技能光效辨认位置。', desc: '灯灭了，手别停。' },
    { id: 'canteen', name: '食堂开饭', rarity: 'epic', icon: '🍱', fx: '每 11 秒随机位置掉落 2 份鸡腿；先碰到者回复 22% 最大生命（受禁零食影响）。', desc: '抢到就是赚到。' },
    { id: 'backseat', name: '最后一排', rarity: 'epic', icon: '🪑', fx: '生命首次低于 25% 时，获得 5 秒强化：攻击 +30%、移速 +20%、冷却加速 30%（每局限一次）。', desc: '被逼到墙角的人最危险。' },
    { id: 'principal', name: '校长亲临', rarity: 'legend', icon: '🎓', fx: '战场左右两侧持续向内收缩：边界从 70px 逐步压到 250px，强制近距离交战。', desc: '无处可退，正面刚吧。' },
    { id: 'studyhall', name: '无限自习', rarity: 'legend', icon: '🕯️', fx: 'Q / E / F 冷却减半；每次释放消耗 2.5% 最大生命（至少保留 1 点生命，不能因此自杀）。', desc: '用血量换输出，算好账再放技能。' },
    { id: 'clone', name: '全班复制', rarity: 'legend', icon: '👥', fx: '双方获得一个延迟 0.4 秒的分身：模仿你的每次普通攻击/技能，对范围内对手造成原动作 25% 的伤害。', desc: '影子会重复你 0.4 秒前的动作。' },
    { id: 'reverse', name: '反向课堂', rarity: 'legend', icon: '↩️', fx: '每 15 秒左右移动方向反转 3 秒，提前 1 秒出现明显预警。', desc: '方向乱了，脑子要清醒。' },
    { id: 'exam', name: '期末考试', rarity: 'legend', icon: '🧾', fx: '开场 5 秒后随机出现限时任务（累计造成 120 伤害 / 命中 8 次技能）；先完成者获得 20 秒攻击 +25% 与冷却加速。', desc: '边打边做题，先交卷的人有奖励。' },
    { id: 'bell', name: '放学铃响', rarity: 'legend', icon: '🛎️', fx: '每局最后 15 秒进入狂暴状态：双方攻击 +40%，技能冷却加速 35%。', desc: '铃响之后，没有留堂。' }
  ];
  const RMAP = {}; RULES.forEach(r => RMAP[r.id] = r);
  const EVENTS = [
    { id: 'inspect', name: '班主任突然查岗', hint: '5 秒内别攻击、别放技能！违规罚站并扣 35 血。', icon: '👁️' },
    { id: 'papers', name: '天降试卷', hint: '1.6 秒后试卷落在你当前位置：立刻离开红圈！', icon: '📄' },
    { id: 'broadcast', name: '校园广播干扰', hint: '广播响起后 2.5 秒内双方普通技能被封印。', icon: '📢' },
    { id: 'desk', name: '神秘课桌空投', hint: '1.8 秒后课桌砸向预警位置：躲开红色落点！', icon: '🪑' },
    { id: 'run', name: '操场集体跑步', hint: '4 秒内大家被一起推着向右跑，稳住站位！', icon: '🏃' },
    { id: 'overtime', name: '突然拖堂', hint: '老师拖堂：本局倒计时暂停 4 秒，别慌。', icon: '⏱️' }
  ];
  // ---------- 状态 ----------
  const CR = window.CLASS_RULES = {
    active: false, on: false, phase: 'idle', pendingStart: false, frozen: false,
    cfg: { mode: 'ai', maxRules: 3, events: true, roundSecs: 60, rarity: 'standard' },
    rules: [], scores: { A: 0, B: 0 }, reported: { A: false, B: false }, stats: null, roundStats: null, round: 0,
    tick: 0, rngTick: 0, rng: null, seed: 1, lastLoser: 'B', lastWinner: 'A', lastRoundEnd: -1,
    draft: null, stampT: 0, pendingNext: -1, event: null, eventFlags: {}, fx: [], timers: {}, bases: {}, endShown: false,
    version: '1.1.0', RULES, RAR, EVENTS,
    online: false, isHost: false, rngDraft: null, rngEvent: null, netStart: null, netQueue: {}, onlineMode: false
  };
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  CR.rand = () => CR.rng ? CR.rng() : Math.random();
  CR.randDraft = () => CR.rngDraft ? CR.rngDraft() : CR.rand();
  CR.randEvent = () => CR.rngEvent ? CR.rngEvent() : CR.rand();
  const has = id => CR.rules.some(r => r.id === id);
  function bf() { return typeof brawl === 'function' && brawl(); }
  function liveF(side) { const f = side === 'A' ? A : B; return f && f.hp > 0 ? f : null; }
  function other(f) { return f === A ? B : A; }
  function sideOf(f) { return f === A ? 'A' : 'B'; }
  function fname(f) { try { return CHARS[f.key].name; } catch (e) { return '??'; } }
  function sfxTry(n, ...a) { try { if (window.sfx && sfx[n]) sfx[n](...a); } catch (e) {} }
  function announceTry(t, s, c, d) { try { announce(t, s, c || '#ffd76a', d || 90); } catch (e) {} }
  function flashTry(c, t) { try { doFlash(c, t || .45); } catch (e) {} }
  function hit(f, amount, type, extra) {
    if (!f || f.hp <= 0 || amount <= 0) return;
    try { brawlStrike(f, amount, type || 'rule', 0, extra || {}); } catch (e) { try { f.hp = Math.max(0, f.hp - amount); } catch (e2) {} }
  }
  function W() { return (typeof WIDTH !== 'undefined' && WIDTH) || (window.W || 960); }
  function H() { return (typeof HEIGHT !== 'undefined' && HEIGHT) || (window.H || 540); }
  function groundY() { return (typeof GROUND !== 'undefined' ? GROUND : H() - 100); }
  function maxHp(f) { try { return brawlMaxOf(f); } catch (e) { return f.maxHp || 1000; } }

  // ---------- 样式注入 DOM ----------
  let el = {};
  function buildDOM() {
    if (el.root) return;
    const root = document.createElement('div'); root.id = 'crRoot';
    root.innerHTML = `
      <div id="crLobby" class="cr-hide">
        <div class="cr-board cr-lobby-card">
          <div class="cr-kicker">208班 · 娱乐模式 · 全新玩法</div>
          <h2 class="cr-title">班规失控 <small>CLASS RULES GONE WILD</small></h2>
          <p class="cr-sub">五局三胜 · 每局 60 秒 · 败者制定班规 · 24 张课表随机组合。今天，班主任也管不住这个班。</p>
          <div class="cr-form">
            <label>对战方式<select id="crMode"><option value="ai">单人对战 AI</option><option value="local">本地双人（同屏 2P）</option></select></label>
            <label>生效班规上限<select id="crMaxRules"><option value="3">3 条（默认）</option><option value="2">2 条</option><option value="1">1 条</option></select></label>
            <label>每局时长<select id="crSecs"><option value="60">60 秒（默认）</option><option value="45">45 秒</option><option value="30">30 秒</option><option value="90">90 秒</option></select></label>
            <label>稀有度权重<select id="crRarity"><option value="standard">标准（45/30/20/5）</option><option value="rareplus">稀有提升</option><option value="legend">传说狂欢</option></select></label>
            <label class="cr-check"><input type="checkbox" id="crEvents" checked> 开启随机事件（40s / 20s）</label>
            <label class="cr-check"><input type="checkbox" id="crHonor" checked> 显示结算称号与数据面板</label>
          </div>
          <div class="cr-lobby-note">单机 / 本地双人：从这里「进入角色编成」直接开战。<br>双设备联机：请从标题进入原版「乱斗」→ 联机房间，在编成界面的「房间玩法」选择「班规失控」。联机由房主统一确认抽卡、举报、事件与开局帧，沿用原版锁步/补帧/重同步；联机模式使用默认房规（3 条 / 60 秒 / 标准权重 / 事件开启）。</div>
          <div class="cr-row"><button class="cr-btn ghost" id="crLobbyCancel">返回标题</button><button class="cr-btn gold" id="crLobbyGo">进入角色编成 →</button></div>
        </div>
      </div>
      <div id="crHud" class="cr-hide">
        <div id="crHudTop"><span class="cr-seal-mini">班规失控</span><span id="crScore">0 : 0</span><span id="crRound">第 1 局</span><span id="crTimer">60</span><span id="crRules"></span></div>
        <div id="crEventBanner" class="cr-hide"></div>
        <div id="crMarkers"></div>
        <button id="crRulesBtn" type="button">查看班规</button>
      </div>
      <div id="crDraft" class="cr-hide">
        <div class="cr-draft-head"><div class="cr-kicker">班规失控 · 课间草案</div><h3 id="crDraftTitle">上一局的失败者，将制定一条新班规</h3><div id="crDraftSub"></div></div>
        <div id="crCards"></div>
        <div class="cr-draft-foot"><span id="crDraftTimer">12</span><button id="crReportBtn" class="cr-btn danger" type="button">📣 向班主任举报 · 重抽候选（每人每场 1 次）</button><span id="crDraftHint">点击卡牌选择；超时系统自动选择</span></div>
        <div id="crStamp" class="cr-hide"><div class="cr-stamp-text">新班规正式生效</div><small id="crStampName"></small></div>
      </div>
      <div id="crRulesPanel" class="cr-modal cr-hide"><div class="cr-board"><button class="cr-x" id="crRulesClose">✕</button><h3>生效中的班规</h3><div id="crRulesList"></div></div></div>
      <div id="crResult" class="cr-modal cr-hide"><div class="cr-board cr-result-card"><div class="cr-kicker">放学后 · 本场结算</div><h2 id="crResultTitle">胜利</h2><div id="crResultSub"></div><div id="crTitles"></div><div id="crStats"></div><div id="crBest"></div><div class="cr-row"><button class="cr-btn ghost" id="crResultTitleBtn">返回标题</button><button class="cr-btn gold" id="crAgainBtn">再来一局 →</button></div></div></div>
      <div id="crToast" class="cr-hide"></div>`;
    document.body.appendChild(root);
    el.root = root; el.lobby = $('#crLobby'); el.hud = $('#crHud'); el.draft = $('#crDraft'); el.cards = $('#crCards'); el.stamp = $('#crStamp'); el.rulesPanel = $('#crRulesPanel'); el.result = $('#crResult'); el.toast = $('#crToast'); el.markers = $('#crMarkers'); el.banner = $('#crEventBanner');
    $('#crLobbyCancel').onclick = closeLobby; $('#crLobbyGo').onclick = startFromLobby; $('#crRulesBtn').onclick = openRulesPanel; $('#crRulesClose').onclick = () => el.rulesPanel.classList.add('cr-hide');
    $('#crReportBtn').onclick = reportRedraw; $('#crAgainBtn').onclick = againMatch; $('#crResultTitleBtn').onclick = () => { hideResult(); try { brawlQuitToTitle(); } catch (e) {} };
    // 标题页入口
    const tb = $('#titleScreen .title-btn.mode');
    if (tb && !$('#crEntry')) {
      const b = document.createElement('button'); b.id = 'crEntry'; b.type = 'button'; b.className = 'title-btn mode cr-entry'; b.innerHTML = '<span class="cr-entry-ic">📋</span><strong>班规失控</strong><em>五局三胜 · 败者立法 · 24 张随机班规</em>';
      b.onclick = openLobby; tb.parentNode.insertBefore(b, tb.nextSibling);
    }
  }
  // ---------- 大厅 ----------
  function openLobby() { buildDOM(); const t = $('#titleScreen'); if (t) t.style.display = 'none'; CR.pendingStart = false; el.lobby.classList.remove('cr-hide'); el.lobby.classList.add('cr-show'); }
  function closeLobby() { buildDOM(); el.lobby.classList.add('cr-hide'); el.lobby.classList.remove('cr-show'); try { showTitle(); } catch (e) {} }
  function startFromLobby() {
    buildDOM(); CR.cfg.mode = $('#crMode').value; CR.cfg.maxRules = clamp(parseInt($('#crMaxRules').value, 10) || 3, 1, 3); CR.cfg.roundSecs = parseInt($('#crSecs').value, 10) || 60; CR.cfg.rarity = $('#crRarity').value || 'standard'; CR.cfg.events = $('#crEvents').checked; CR.cfg.honor = $('#crHonor').checked;
    if (CR.cfg.mode === 'local' && typeof brawlSetP2 === 'function') { try { brawlSetP2(true); } catch (e) {} } else if (typeof brawlSetP2 === 'function') { try { brawlSetP2(false); } catch (e) {} }
    CR.pendingStart = true; el.lobby.classList.add('cr-hide'); el.lobby.classList.remove('cr-show');
    try { titleBrawl(); } catch (e) { CR.pendingStart = false; showCrToast('无法打开编成：' + e.message); }
  }
  function beforeBrawlSetup() {
    if (CR.pendingStart) { buildDOM(); CR.on = true; CR.active = true; CR.phase = 'setup'; document.body.classList.add('cr-on'); el.lobby.classList.add('cr-hide'); el.result.classList.add('cr-hide'); el.draft.classList.add('cr-hide'); el.hud.classList.add('cr-hide'); normalizeTeams(); addSetupBadge(); }
    else { CR.on = false; CR.active = false; document.body.classList.remove('cr-on'); }
  }
  function normalizeTeams() {
    // 新模式每方恰好 3 人：若玩家只选 1~2 人，用可用角色按原版规则补齐（不改存档选择）
    try {
      const pool = (typeof BW_KEYS !== 'undefined' ? BW_KEYS : Object.keys(CHARS)).filter(k => typeof bwCanPick !== 'function' || bwCanPick(k));
      const fill = arr => { const out = []; for (const k of (arr || [])) if (k && CHARS[k] && out.indexOf(k) < 0 && out.length < 3) out.push(k); for (const k of pool) { if (out.length >= 3) break; if (out.indexOf(k) < 0) out.push(k); } return out; };
      const my = fill(BRAWL.myTeam), foe = fill((BRAWL.foeTeam && (CR.cfg.mode === 'ai' || CR.cfg.mode === 'local')) ? BRAWL.foeTeam : BRAWL.foeTeam);
      if (my.length === 3) BRAWL.myTeam = my; if (foe.length === 3) BRAWL.foeTeam = foe; BRAWL.myTeam = BRAWL.myTeam.slice(0, 3); BRAWL.foeTeam = BRAWL.foeTeam.slice(0, 3);
    } catch (e) {}
  }
  function addSetupBadge() { const h = $('#brawlSetup'); if (!h) return; let b = $('#crSetupBadge'); if (!b) { b = document.createElement('div'); b.id = 'crSetupBadge'; b.innerHTML = '<b>📋 班规失控</b><span>五局三胜 · 每局 60 秒 · 双方各 3 人 · 败者立法</span>'; h.appendChild(b); } b.style.display = 'block'; }
  function afterLabels() {
    if (CR.on) { const b = $('#crSetupBadge'); if (b) b.style.display = 'block'; }
    try { if (typeof NETG !== 'undefined' && NETG.room && NETG.netMode === 'class') { addSetupBadge(); const b = $('#crSetupBadge'); if (b) { b.innerHTML = '<b>📋 班规失控 · ONLINE</b><span>房主在「房间玩法」选择本模式 · 双方各 3 人 · 五局三胜 · 默认 3 条班规/60 秒/标准权重/事件开启</span>'; b.style.display = 'block'; } } } catch (e) {}
  }
  function beforeStart() {
    if (!CR.on) return; CR.active = true; CR.phase = 'intro'; CR.rules = []; CR.scores = { A: 0, B: 0 }; CR.reported = { A: false, B: false }; CR.round = 0; CR.tick = 0; CR.lastRoundEnd = -1; CR.lastLoser = 'B'; CR.lastWinner = 'A'; CR.eventFlags = {}; CR.event = null; CR.draft = null; CR.pendingNext = -1; CR.endShown = false; CR.fx = []; CR.timers = {}; CR.best = '';
    CR.online = false; CR.isHost = false; CR.netStart = null; CR.netQueue = {}; CR.seed = ((typeof Date !== 'undefined') ? (Date.now() & 0x7fffffff) : 1) ^ (CR.cfg.roundSecs * 97); CR.rng = mulberry32(CR.seed); CR.rngDraft = mulberry32((CR.seed ^ 0x9e3779b9) >>> 0); CR.rngEvent = mulberry32((CR.seed ^ 0x85ebca6b) >>> 0);
    CR.stats = { A: newStats(), B: newStats() }; CR.roundStats = newStats(true); CR.history = []; CR.roundDealt = { A: 0, B: 0 };
    el.result.classList.add('cr-hide'); el.draft.classList.add('cr-hide'); el.stamp.classList.add('cr-hide'); el.hud.classList.remove('cr-hide'); document.body.classList.add('cr-playing');
  }
  function newStats(roundOnly) { return { dmg: 0, hits: 0, casts: 0, skillCasts: 0, ruleTriggers: 0, maxCombo: 0, combo: 0, taken: 0, blocked: 0 }; }
  function restartHook() { if (!CR.on) return; restoreAll(); CR.rules = []; CR.scores = { A: 0, B: 0 }; CR.reported = { A: false, B: false }; CR.round = 0; CR.tick = 0; CR.endShown = false; CR.lastRoundEnd = -1; CR.lastWinner = 'A'; CR.lastLoser = 'B'; CR.nextIdx = null; CR.history = []; CR.draft = null; CR.pendingNext = -1; CR.fx = []; CR.timers = {}; CR.event = null; CR.eventFlags = {}; CR.netStart = null; CR.netQueue = {}; CR.online = false; CR.isHost = false; CR.seed = (Date.now() & 0x7fffffff) ^ 0x5f3a; CR.rng = mulberry32(CR.seed); CR.rngDraft = mulberry32((CR.seed ^ 0x9e3779b9) >>> 0); CR.rngEvent = mulberry32((CR.seed ^ 0x85ebca6b) >>> 0); CR.stats = { A: newStats(), B: newStats() }; CR.best=''; CR.bestThis=''; el.result.classList.add('cr-hide'); el.draft.classList.add('cr-hide'); el.hud.classList.remove('cr-hide'); document.body.classList.add('cr-playing'); }
  function initOnlineMatch() {
    CR.on = true; CR.active = true; CR.online = true; CR.isHost = (typeof NET !== 'undefined' && NET.mySide === 'A');
    CR.cfg = { mode: 'online', maxRules: 3, events: true, roundSecs: 60, rarity: 'standard', honor: true };
    CR.rules = []; CR.scores = { A: 0, B: 0 }; CR.reported = { A: false, B: false }; CR.round = 0; CR.stats = { A: newStats(), B: newStats() }; CR.roundStats = newStats(true); CR.history = []; CR.best = ''; CR.bestThis = ''; CR.lastRoundEnd = -1; CR.lastLoser = 'B'; CR.lastWinner = 'A'; CR.endShown = false; CR.draft = null; CR.pendingNext = -1; CR.nextIdx = null; CR.event = null; CR.eventFlags = {}; CR.timers = {}; CR.fx = []; CR.netStart = null; CR.netQueue = {};
    CR.seed = (((typeof NETG !== 'undefined' && NETG.seed) ? NETG.seed : 1) | 0) ^ 0x3c6ef372; CR.tick = 0;
    CR.rng = mulberry32(CR.seed >>> 0); CR.rngDraft = mulberry32((CR.seed ^ 0x9e3779b9) >>> 0); CR.rngEvent = mulberry32((CR.seed ^ 0x85ebca6b) >>> 0);
    el.result.classList.add('cr-hide'); el.draft.classList.add('cr-hide'); el.stamp.classList.add('cr-hide'); el.hud.classList.remove('cr-hide'); document.body.classList.add('cr-on', 'cr-playing');
  }
  function afterEnter(n) {
    if (!CR.on && typeof NETG !== 'undefined' && NETG.on && NETG.netMode === 'class') initOnlineMatch();
    if (!CR.active) return; CR.round = n; CR.phase = 'intro'; CR.lastRoundEnd = -1; CR.frozen = false; CR.pendingNext = -1; CR.roundStats = newStats(true); CR.roundDealt = { A: 0, B: 0 }; CR.event = null; CR.eventFlags = {}; CR.timers = {}; CR.fx = []; CR.bestThis = '';
    try { BRAWL.carryOver = false; BRAWL.carry = null; BRAWL.timerMax = CR.cfg.roundSecs * 60; BRAWL.timerFrames = CR.cfg.roundSecs * 60; BRAWL.phase = 'intro'; if (CR.online) NETG.hashMute = Math.max(NETG.hashMute || 0, battleFrame + 100); } catch (e) {}
    captureBases(); hideDraft(); el.stamp.classList.add('cr-hide'); el.hud.classList.remove('cr-hide'); updateHud(); clearMarkers();
    try { if (typeof setMobileCtl === 'function') {} } catch (e) {}
  }
  function captureBases() {
    restoreAll();
    ['A', 'B'].forEach(side => { const f = liveF(side); if (!f) return; const ch = CHARS[f.key]; CR.bases[side] = { key: f.key, speed: ch.speed, jump: ch.jumpSpeed, cd: {} }; ['q', 'e', 'f'].forEach(k => { CR.bases[side].cd[k] = (f.cdMax && f.cdMax[k]) || 1; }); f._cr = { lastSlot: '', sameCount: 0, idle: 0, lastX: f.x, lastY: f.y, hpPrev: f.hp, lastHp: f.hp, wasAir: !f.onGround, chalk: 0, runT: 0, backUsed: false, buffT: 0, buffKind: '', cdPenalty: { q: 0, e: 0, f: 0 }, invert: 0, guardHit: 0 }; });
  }
  function restoreAll() { ['A', 'B'].forEach(side => { const b = CR.bases[side]; if (!b) return; try { if (CHARS[b.key]) { CHARS[b.key].speed = b.speed; CHARS[b.key].jumpSpeed = b.jump; } } catch (e) {} }); CR.bases = {}; document.body.classList.remove('cr-blackout', 'cr-reverse', 'cr-alert'); }
  function onExit() { if (!CR.on) return; CR.active = false; CR.on = false; CR.phase = 'idle'; CR.pendingStart = false; CR.frozen = false; CR.draft = null; CR.event = null; CR.rules = []; restoreAll(); document.body.classList.remove('cr-on', 'cr-playing', 'cr-blackout', 'cr-reverse', 'cr-alert'); [el.hud, el.draft, el.result, el.lobby, el.rulesPanel].forEach(x => x && x.classList.add('cr-hide')); el.stamp && el.stamp.classList.add('cr-hide'); clearMarkers(); const b = $('#crSetupBadge'); if (b) b.style.display = 'none'; }
  function onPauseSetup() { onExit(); }
  // ---------- 抽卡 ----------
  function pickCandidates(exclude) {
    const w = RARITY_PRESETS[CR.cfg.rarity] || RARITY_PRESETS.standard; const excludeIds = CR.rules.map(r => r.id).concat(exclude || []); const out = []; let guard = 0;
    while (out.length < 3 && guard++ < 80) {
      const avail = RULES.filter(r => excludeIds.indexOf(r.id) < 0 && !out.some(o => o.id === r.id)); if (!avail.length) break;
      let total = 0; avail.forEach(r => total += w[r.rarity] || 0); let roll = CR.randDraft() * total, chosen = avail[avail.length - 1];
      for (const r of avail) { roll -= (w[r.rarity] || 0); if (roll <= 0) { chosen = r; break; } }
      out.push(chosen); excludeIds.push(chosen.id);
    }
    return out;
  }
  function aiScore(r) {
    // AI 依据自身角色、对手与当前班规评估卡牌
    let sc = CR.randDraft() * 6; const me = liveF('A'), foe = liveF('B'); const myKey = me ? me.key : 'yuji'; const foeKey = foe ? foe.key : 'todo';
    const add = (id, v) => { if (r.id === id) sc += v; };
    const jumpers = myKey === 'yuji' || myKey === 'todo' || myKey === 'megumi'; add('pe', jumpers ? 8 : 4); add('late', (myKey === 'gojo' || myKey === 'todo') ? 6 : 2); add('homework', 7); add('snack', (myKey === 'hakari' || myKey === 'shoko' || myKey === 'yuta') ? 5 : -1); add('chase', 5); add('discipline', (myKey === 'gojo') ? 3 : 0);
    add('chalk', myKey === 'yuji' ? 8 : 5); add('quiz', 4); add('buzz', (myKey === 'toji' || myKey === 'naoya' || myKey === 'sukuna') ? 8 : 4); add('swap', 3); add('blackflash', myKey === 'yuji' ? 10 : -2); add('nojump', (foeKey === 'yuji' || foeKey === 'todo' || foeKey === 'megumi') ? 7 : 3);
    add('teacher', 3); add('standup', jumpers ? 7 : 2); add('copyhw', (myKey === 'gojo' || myKey === 'toji' || myKey === 'kashimo') ? 8 : 3); add('blackout', 2); add('canteen', 5); add('backseat', 6); add('principal', (myKey === 'toji' || myKey === 'sukuna' || myKey === 'naoya' || myKey === 'yuji') ? 9 : 4); add('studyhall', (myKey === 'hakari') ? 6 : 3); add('clone', 4); add('reverse', 1); add('exam', 5); add('bell', (myKey === 'sukuna' || myKey === 'yuji' || myKey === 'kashimo') ? 8 : 4);
    if (CR.rules.some(x => x.id === 'reverse') && r.id === 'reverse') sc -= 20; if (has('studyhall') && r.id === 'snack') sc += 6; if (has('backseat') && r.id === 'snack') sc += 4;
    return sc;
  }
  function openDraft(loser) {
    CR.frozen = true; CR.phase = 'ruleSelect'; try { BRAWL.phase = 'ruleSelect'; } catch (e) {}
    let cards = [], waiting = false;
    if (!CR.online) cards = pickCandidates([]);
    else if (!CR.isHost) waiting = true;
    else cards = pickCandidates([]);
    if (!CR.online && !cards.length) { CR.pendingNext = CR.round + 1; startNextRoundNow(); return; }
    if (CR.online && CR.isHost && !cards.length) { CR.pendingNext = CR.round + 1; startNextRoundNow(); return; }
    // 只有败者这一侧能看到并操作选卡界面；胜者只会在生效时看到盖章提示。
    const showUI = CR.online ? ((CR.isHost && loser === 'A') || (!CR.isHost && loser === 'B')) : (CR.cfg.mode === 'local' ? true : (loser === 'A'));
    const aiLose = !CR.online && CR.cfg.mode === 'ai' && loser === 'B';
    CR.draft = { loser, cards, showUI, reportUsed: !!CR.reported[loser], chosen: -1, startTick: CR.tick, deadline: CR.tick + 12 * 60, aiAt: aiLose ? CR.tick + 55 : -1, aiSide: aiLose ? 'B' : null, stampAt: 0, timer: 12, waiting: waiting, stamped: false, round: CR.round + 1, pendingPick: false };
    if (CR.online && CR.isHost) { CR.netQueue = {}; CR.netSend({ k: 'draft', round: CR.round + 1, loser, cards: cards.map(c => c.id), deadline: CR.draft.deadline, report: { A: !!CR.reported.A, B: !!CR.reported.B } }); }
    if (CR.online && !CR.isHost && CR.netQueue.draft) { CR.applyNetDraft(CR.netQueue.draft); CR.netQueue.draft = null; }
    if (CR.draft.showUI) { renderDraft(); el.draft.classList.remove('cr-hide'); el.draft.classList.add('cr-show'); el.hud.classList.add('cr-hide'); }
    else { el.draft.classList.add('cr-hide'); el.draft.classList.remove('cr-show'); el.stamp.classList.add('cr-hide'); }
    if (CR.online) try { if (typeof NETG !== 'undefined') NETG.hashMute = Math.max(NETG.hashMute || 0, battleFrame + 200); } catch (e) {}
    try { if (loser === 'A' && CR.cfg.mode !== 'ai') {} } catch (e) {}
    if (CR.cfg.mode === 'ai' && loser === 'B' && !CR.online) { announceTry('AI 正在制定班规', '对手正在翻看自己的课表……', '#ffd76a', 80); showCrToast('对手正在制定班规…', 2600); }
    if (CR.online && !CR.draft.showUI) showCrToast(loser === (CR.isHost ? 'B' : 'A') ? '对手正在制定班规…' : '等待班规草案…', 2600);
    sfxTry('clashTap');
  }
  function renderDraft() {
    const d = CR.draft; if (!d) return;
    const who = CR.online ? ((CR.isHost && d.loser === 'A') || (!CR.isHost && d.loser === 'B') ? '你' : '对手') : (CR.cfg.mode === 'local' ? (d.loser === 'A' ? '玩家 1' : '玩家 2') : '你');
    $('#crDraftTitle').textContent = `${who} 是上一局失败者 · 请选择一张新班规`;
    $('#crDraftSub').textContent = `当前生效 ${CR.rules.length}/${CR.cfg.maxRules} 条${CR.rules.length >= CR.cfg.maxRules ? ' · 新班规会替换最早生效的一条' : ''}`;
    const r = $('#crReportBtn'); r.disabled = d.reportUsed; r.textContent = d.reportUsed ? '📣 本场举报机会已用完' : '📣 向班主任举报 · 重新抽取候选（每场 1 次）';
    el.cards.innerHTML = '';
    if (!d.cards.length) { el.cards.innerHTML = '<div class="cr-waiting">⏳ 等待房主确认班规候选……</div>'; return; }
    d.cards.forEach((card, i) => {
      const rar = RAR[card.rarity]; const c = document.createElement('button'); c.type = 'button'; c.className = 'cr-card r-' + card.rarity; c.style.setProperty('--rc', rar.c); c.dataset.idx = i; c.style.animationDelay = (i * .14) + 's';
      c.innerHTML = `<div class="cr-card-back"><span>208</span><small>班规草案</small></div><div class="cr-card-face"><div class="cr-card-top"><span class="cr-rar">${rar.n} ${'★'.repeat(rar.stars)}</span><span class="cr-card-ic">${card.icon}</span></div><h4>${card.name}</h4><div class="cr-card-fx">${card.fx}</div><p>${card.desc}</p><div class="cr-card-id">NO.${String(RULES.indexOf(card) + 1).padStart(2, '0')} · 全班同时生效</div></div>`;
      c.onclick = () => chooseCard(i); el.cards.appendChild(c);
      if (card.rarity === 'legend') { setTimeout(() => { if (CR.draft === d) { shake(); sfxTry('win'); flashTry('#ffe08a', .35); } }, 600 + i * 140); }
    });
  }
  function reportRedraw(fromNetSide) {
    const d = CR.draft; if (!d || d.chosen >= 0 || d.reportUsed) return; if (CR.reported[d.loser]) return;
    if (CR.online) {
      if (fromNetSide === 'B') { if (!CR.isHost || d.loser !== 'B' || d.pendingPick) return; }
      else if (!CR.isHost) { if (d.loser !== 'B' || d.pendingPick) return; d.pendingPick = true; CR.netSend({ k: 'report', round: d.round }); return; }
      else if (d.loser !== 'A') return;
    }
    CR.reported[d.loser] = true; d.reportUsed = true; const old = d.cards.map(c => c.id); let cards = pickCandidates(old); if (cards.length < 3) cards = pickCandidates([]); d.cards = cards; d.startTick = CR.tick; d.deadline = CR.tick + 12 * 60; d.timer = 12; d.chosen = -1; if (d.aiSide) d.aiAt = CR.tick + 80;
    renderDraft(); sfxTry('clashTap'); announceTry('向班主任举报！', `${d.loser === 'A' ? '玩家 1' : '玩家 2'} 用掉了本场唯一一次举报机会，三张候选班规重新抽取。`, '#ff9a6a', 100); showCrToast('举报成功：候选班规已重新抽取');
    if (CR.online && CR.isHost) CR.netSend({ k: 'redraft', round: d.round, loser: d.loser, cards: cards.map(c => c.id), deadline: d.deadline });
  }
  function chooseCard(i, fromNet) {
    const d = CR.draft; if (!d || d.chosen >= 0 || !d.cards.length) return; if (i < 0 || i >= d.cards.length) return;
    if (CR.online && fromNet !== true) {
      if (!CR.isHost) {
        if (d.loser !== 'B' || d.pendingPick) return;
        d.pendingPick = true; $$('.cr-card', el.cards).forEach((n, k) => { n.classList.add('picked-off'); if (k === i) n.classList.add('picked'); });
        CR.netSend({ k: 'pick', round: d.round, idx: i, id: d.cards[i].id }); sfxTry('clashTap'); return;
      }
      if (d.loser !== 'A') return;
    }
    if (CR.online && fromNet === true && CR.isHost && d.loser !== 'B') return;
    d.chosen = i; const card = d.cards[i]; d.stampAt = CR.tick + 46; d.picked = card;
    const nodes = $$('.cr-card', el.cards); nodes.forEach((n, k) => { n.classList.add('picked-off'); if (k === i) n.classList.add('picked'); });
    $('#crStampName').textContent = `${RAR[card.rarity].n}班规 ·「${card.name}」`;
    if (card.rarity === 'legend') { shake(); flashTry('#ffe08a', .55); sfxTry('win'); } else sfxTry('clashTap');
    if (CR.online && CR.isHost) CR.netSend({ k: 'chosen', round: d.round, idx: i, id: card.id });
  }
  function applyRule(card) {
    if (!card) return; const existing = CR.rules.findIndex(r => r.id === card.id); if (existing >= 0) CR.rules.splice(existing, 1);
    CR.rules.push({ id: card.id, at: CR.round + 1, triggers: 0 }); while (CR.rules.length > CR.cfg.maxRules) CR.rules.shift();
    if (CR.stats) { CR.stats[CR.draft ? CR.draft.loser : 'A'].ruleTriggers++; } CR.lastRule = card.id; CR.lastRuleTick = CR.tick;
    // 移除规则后的即时清理由 preTick 统一恢复；这里只处理规则新增时的基础值
    sfxTry('clashTap');
  }
  function stampAndContinue() {
    const d = CR.draft; if (!d) return; el.stamp.classList.remove('cr-hide'); el.stamp.classList.add('show'); sfxTry('win'); shake();
    setTimeout(() => { if (CR.draft !== d) return; el.stamp.classList.remove('show'); el.stamp.classList.add('cr-hide'); hideDraft(); CR.draft = null; CR.pendingNext = CR.round + 1; startNextRoundNow(); }, 1150);
  }
  function hideDraft() { el.draft.classList.add('cr-hide'); el.draft.classList.remove('cr-show'); el.stamp.classList.add('cr-hide'); }
  function nextRound() {
    if (!CR.active) return false; if (CR.phase === 'select' || CR.phase === 'ruleSelect') return true;
    if (CR.round >= 4 || CR.scores.A >= 3 || CR.scores.B >= 3) { endMatch(); return true; }
    const n = CR.round + 1; CR.pendingNext = n;
    // 败者轮换下一位角色；胜者保持当前角色不变（满血进入下一局）。
    const w = CR.lastWinner === 'B' ? 'B' : 'A'; let myI = BRAWL.myIdx | 0, foeI = BRAWL.foeIdx | 0;
    if (w === 'A') foeI = Math.min(2, foeI + 1); else myI = Math.min(2, myI + 1);
    CR.nextIdx = { A: myI, B: foeI };
    if (n >= 1 && CR.rules.length >= 0) { openDraft(CR.lastLoser); return true; }
    return false;
  }
  function startNextRoundNow() {
    const n = CR.pendingNext; if (n < 0) return; CR.pendingNext = -1; CR.frozen = false; CR.phase = 'intro';
    restoreAll(); CR.bases = {};
    try {
      const ni = CR.nextIdx || { A: BRAWL.myIdx | 0, B: BRAWL.foeIdx | 0 }; CR.nextIdx = null;
      BRAWL.myIdx = ni.A; BRAWL.foeIdx = ni.B; BRAWL.carryOver = false; BRAWL.carry = null; BRAWL.lastWinner = null; BRAWL.round = n - 1;
      // 让原版 brawlEnterRound 接管：它会切人、重置世界并进入 intro；我们只负责确保索引与满血
      brawlEnterRound(n, undefined);
    } catch (e) { showCrToast('进入下一局失败：' + e.message); CR.phase = 'roundEnd'; }
  }
  // ---------- 每帧 ----------
  CR.preTick = function () {
    if (!CR.active || !bf()) return; CR.tick++; const phase = BRAWL.phase;
    if (phase === 'roundEnd' && CR.lastRoundEnd !== BRAWL.round && !CR.frozen) {
      CR.lastRoundEnd = BRAWL.round; CR.phase = 'roundEnd'; const win = BRAWL.lastWinner === 'B' ? 'B' : 'A'; CR.lastWinner = win; CR.lastLoser = win === 'A' ? 'B' : 'A'; CR.scores[win]++;
      CR.history.push({ n: CR.round + 1, winner: win, reason: BRAWL.lastReason || '', a: A ? A.key : '', b: B ? B.key : '' }); restoreAll(); updateHud();
    }
    if (CR.draft) { tickDraft(); return; }
    if (phase !== 'fight' || CR.frozen) return;
    ensureBases(); applyGlobalRules(); tickRules(); tickEvents(); tickFx(); updateHud(); if (CR.cfg.honor !== false) { const r = $('#crScore'); if (r) r.textContent = `${CR.scores.A} : ${CR.scores.B}`; }
  };
  CR.postTick = function () { if (!CR.active || !bf() || BRAWL.phase !== 'fight' || CR.frozen) return; tickPost(); };
  function ensureBases() { ['A', 'B'].forEach(s => { const f = liveF(s); if (f && (!CR.bases[s] || CR.bases[s].key !== f.key)) { const b = CR.bases[s]; if (b) { try { CHARS[b.key].speed = b.speed; CHARS[b.key].jumpSpeed = b.jump; } catch (e) {} } const ch = CHARS[f.key]; CR.bases[s] = { key: f.key, speed: ch.speed, jump: ch.jumpSpeed, cd: {} }; ['q', 'e', 'f'].forEach(k => { CR.bases[s].cd[k] = (f.cdMax && f.cdMax[k]) || 1; }); f._cr = f._cr || { lastSlot: '', sameCount: 0, idle: 0, lastX: f.x, lastY: f.y, hpPrev: f.hp, lastHp: f.hp, wasAir: !f.onGround, chalk: 0, runT: 0, backUsed: false, buffT: 0, buffKind: '', cdPenalty: { q: 0, e: 0, f: 0 } }; } }); }
  function tickDraft() {
    const d = CR.draft; const left = Math.max(0, Math.ceil((d.deadline - CR.tick) / 60)); d.timer = left; const te = $('#crDraftTimer'); if (te) te.textContent = left;
    if (CR.online) { try { NETG.hashMute = Math.max(NETG.hashMute || 0, battleFrame + 30); } catch (e) {} }
    if (CR.netStart && CR.tick >= CR.netStart.atTick) { const ns = CR.netStart; CR.netStart = null; el.stamp.classList.remove('show'); el.stamp.classList.add('cr-hide'); hideDraft(); CR.draft = null; CR.pendingNext = ns.round; startNextRoundNow(); return; }
    if (!CR.online && CR.event) {}
    if (d.waiting) return;
    if (d.chosen >= 0) {
      if (CR.tick >= d.stampAt && !d.stamped) {
        d.stamped = true; applyRule(d.picked); el.stamp.classList.remove('cr-hide'); el.stamp.classList.add('show'); sfxTry('win'); shake();
        if (CR.online) { if (CR.isHost) { CR.netSend({ k: 'stamped', round: d.round, rule: d.picked.id }); if (CR.netQueue.ack === d.round) CR.sendBegin(d); } else { CR.netSend({ k: 'ack', round: d.round }); } }
        else stampAndContinue();
      }
      return;
    }
    if (d.aiAt > 0 && CR.tick >= d.aiAt) { let best = 0, bs = -1e9; d.cards.forEach((c, i) => { const sc = aiScore(c); if (sc > bs) { bs = sc; best = i; } }); chooseCard(best); return; }
    if (CR.tick >= d.deadline && (!CR.online || CR.isHost)) { const idx = Math.floor(CR.randDraft() * d.cards.length); CR.lastAutoPick = true; chooseCard(idx); }
  }
  function applyGlobalRules() {
    const pe = has('pe'), hw = has('homework'), study = has('studyhall'), bell = has('bell'), back = has('backseat'), chase = has('chase'), copyhw = has('copyhw');
    ['A', 'B'].forEach(side => {
      const f = liveF(side); const b = CR.bases[side]; if (!f || !b) return; if (!f._cr) f._cr = { lastSlot: '', sameCount: 0, idle: 0, lastX: f.x, lastY: f.y, hpPrev: f.hp, lastHp: f.hp, wasAir: !f.onGround, chalk: 0, runT: 0, backUsed: false, buffT: 0, buffKind: '', cdPenalty: { q: 0, e: 0, f: 0 } }; const st = f._cr;
      let speedMul = 1; if (pe) speedMul *= 1.35; if (chase) speedMul *= 1 + Math.min(0.35, st.runT / 60 * 0.07); if (st.buffT > 0 && st.buffKind === 'back') speedMul *= 1.2; if (st.slowT > 0) speedMul *= 0.55;
      try { CHARS[f.key].speed = b.speed * speedMul; } catch (e) {}
      const cdMulQ = (hw ? 0.65 : 1) * (study ? 0.5 : 1) * (bell && remaining() <= 15 ? 0.65 : 1) * (st.buffT > 0 && st.buffKind === 'back' ? 0.7 : 1) * (st.buffT > 0 && st.buffKind === 'exam' ? 0.8 : 1);
      ['q', 'e', 'f'].forEach(k => { if (f.cdMax) { const base = b.cd[k] || 1; f.cdMax[k] = Math.max(1, Math.round(base * cdMulQ)); if (f.cds && f.cds[k] > f.cdMax[k]) f.cds[k] = f.cdMax[k]; } });
      if (st.buffT > 0) { st.buffT--; const m = st.buffKind === 'back' ? 1.3 : st.buffKind === 'exam' ? 1.25 : 1; if (f.atkMult !== undefined) f.atkMult = m; if (st.buffT === 0 && f.atkMult !== undefined) f.atkMult = 1; } else { st.buffT = 0; }
      if (f.slowT > 0) f.slowT--;
      if (f.cdPenaltyBoost && f.cdPenaltyBoost > 0) { f.cdPenaltyBoost--; }
      // 速度/跳跃恢复在 restoreAll；PE 的跳跃倍率由 jumpMul 返回
      if (copyhw && f.key === 'gojo' && f.blinkInvuln > 0 && !(st.guardT > 0)) { st.guardT = Math.round(f.blinkInvuln); }
    });
  }
  CR.jumpMul = function (f) { return (has('pe') ? 1.4 : 1) * (has('nojump') ? 1.0 : 1); };
  CR.onCast = function (f, slot) {
    if (!CR.active || CR.phase !== 'fight' || !f || f.hp <= 0) return; const side = sideOf(f); const st = f._cr || {}; const stats = CR.stats && CR.stats[side]; if (!stats) return; stats.casts++; if (slot === 'q' || slot === 'e' || slot === 'f') stats.skillCasts++;
    // 无限自习：消耗 2.5% 最大生命，至少留 1 点，绝不自杀
    if (has('studyhall') && (slot === 'q' || slot === 'e' || slot === 'f')) { const cost = Math.max(1, Math.round(maxHp(f) * 0.025)); if (f.hp > 1) { f.hp = Math.max(1, f.hp - cost); stats.ruleTriggers++; } }
    if (has('teacher') && CR.patrol) { punishPatrol(f, '课堂违规'); }
    if (has('discipline') && (slot === 'q' || slot === 'e' || slot === 'f' || slot === 'atk' || slot === 'r')) { if (st.lastSlot === slot) st.sameCount = (st.sameCount || 0) + 1; else { st.lastSlot = slot; st.sameCount = 0; } if (st.sameCount > 0 && f.cds && f.cds[slot] !== undefined) { const extra = Math.min(120, 30 * st.sameCount); f.cds[slot] = Math.min((f.cdMax[slot] || 120) + extra, f.cds[slot] + extra); stats.ruleTriggers++; spawnFx('纪律', f.x, f.y - 120, '#ffd76a'); } }
    if (has('chalk') && slot === 'atk') { st.chalk = (st.chalk || 0) + 1; if (st.chalk % 3 === 0) { const foe = other(f); if (foe && foe.hp > 0) { CR.fx.push({ kind: 'chalk', side, x: f.x, y: f.y - 80, tx: foe.x, ty: foe.y - 70, life: 16, max: 16, dmg: 28 }); stats.ruleTriggers++; } } }
    if (has('clone') && ['atk', 'q', 'e', 'f', 'r'].includes(slot)) { const foe = other(f); const dmg = slot === 'atk' ? 10 : slot === 'q' ? 18 : slot === 'e' ? 20 : 24; CR.fx.push({ kind: 'clone', side, x: f.x, y: f.y, tx: foe ? foe.x : f.x, ty: foe ? foe.y : f.y, life: 24, max: 24, dmg, slot }); stats.ruleTriggers++; }
    if (has('copyhw') && (slot === 'blink' || slot === 'dodge') && f.blinkInvuln > 0) { f.fateInvuln = Math.max(f.fateInvuln || 0, 120); stats.ruleTriggers++; CR.bestThis = `${fname(f)} 用闪避触发了「偷抄作业」护盾`; }
  };
  function punishPatrol(f, why) { if (f.hp <= 0) return; f.stun = Math.max(f.stun || 0, 78); hit(f, 35, 'patrol', {}); const side = sideOf(f); if (CR.stats) CR.stats[side].ruleTriggers++; CR.bestThis = `${fname(f)} 被班主任抓了个正着（罚站 1.3 秒）`; spawnFx('罚站', f.x, f.y - 130, '#ff5a5a'); announceTry('罚 站', `${fname(f)}：${why}！`, '#ff9a6a', 70); }
  function remaining() { try { return Math.max(0, (BRAWL.timerFrames || 0) / 60); } catch (e) { return 60; } }
  function tickRules() {
    if (!A || !B) return;
    // 早读迟到
    if (has('late')) ['A', 'B'].forEach(side => { const f = liveF(side); if (!f) return; const st = f._cr; const moved = Math.abs(f.x - st.lastX) > 1.2 || Math.abs(f.y - st.lastY) > 1.6 || f.stun > 0; if (moved) st.idle = 0; else st.idle++; if (st.idle > 180 && st.idle % 60 === 0) { hit(f, maxHp(f) * 0.02, 'late', {}); if (CR.stats) CR.stats[side].ruleTriggers++; spawnFx('迟到', f.x, f.y - 130, '#ffb36a'); } st.lastX = f.x; st.lastY = f.y; });
    // 黑闪课堂
    if (has('blackflash')) ['A', 'B'].forEach(side => { const f = liveF(side); if (!f) return; if (f.bfChance !== undefined) f.bfChance = Math.min(0.85, (CR.bases[side] && CR.bases[side].bfChance !== undefined ? CR.bases[side].bfChance : 0.12) + 0.25); });
    // 铃响狂暴
    if (has('bell')) { const rem = remaining(); if (rem <= 15 && !CR.timers.bell) { CR.timers.bell = 1; announceTry('放学铃响 · 狂暴', '最后 15 秒：攻击 +40%、冷却加速 35%！', '#ffd76a', 100); sfxTry('clash'); } if (rem <= 15) ['A', 'B'].forEach(s => { const f = liveF(s); if (f && f.atkMult !== undefined && f._cr.buffT <= 0) f.atkMult = 1.4; }); }
    // 最后一排
    if (has('backseat')) ['A', 'B'].forEach(side => { const f = liveF(side); if (!f) return; const st = f._cr; if (!st.backUsed && f.hp > 0 && f.hp / maxHp(f) < 0.25) { st.backUsed = true; st.buffT = 300; st.buffKind = 'back'; CR.bestThis = `${fname(f)} 退到最后一排，绝地强化！`; spawnFx('最后一排', f.x, f.y - 130, '#d694ff'); announceTry('最后一排 · 觉醒', `${fname(f)} 生命低于 25%，攻击 +30%、移速 +20%（5 秒）`, '#d694ff', 80); } });
    // 班主任巡视
    const tsec = CR.tick / 60; if (has('teacher')) { const cyc = tsec % 18; const active = cyc >= 13; if (active && !CR.patrol) { CR.patrol = true; document.body.classList.add('cr-alert'); announceTry('班主任来了 · 停手！', '巡视 5 秒：不要攻击、不要施放技能，违规罚站！', '#ffd76a', 90); sfxTry('clashTap'); CR.bestThis = CR.bestThis || '班主任巡视时屏住呼吸，没人被抓'; } if (!active && CR.patrol) { CR.patrol = false; document.body.classList.remove('cr-alert'); } if (!active && cyc > 11.8 && !CR.timers.teacherWarn) { CR.timers.teacherWarn = 1; spawnFx('老师接近', W() / 2, 120, '#ffd76a'); } if (cyc < 1) CR.timers.teacherWarn = 0; }
    // 全班起立
    if (has('standup')) { const cyc = tsec % 8; const left = 8 - cyc; if (cyc >= 7 && !CR.timers.standWarn) { CR.timers.standWarn = 1; announceTry('起 立 ！', '1 秒后全班起立冲击波 —— 跳起来躲避！', '#ffd76a', 60); sfxTry('clashTap'); } if (cyc < 1) CR.timers.standWarn = 0; if (left <= 0.04 && !CR.timers.standFire) { CR.timers.standFire = 1; CR.fx.push({ kind: 'ring', x: W() / 2, y: groundY(), life: 22, max: 22, color: '#d694ff', dmg: 55, knock: true, label: '全班起立' }); ['A', 'B'].forEach(side => { const f = liveF(side); if (f && f.onGround) { hit(f, 55, 'standup', {}); if (f.vy !== undefined) f.vy = -6; if (CR.stats) CR.stats[side].ruleTriggers++; spawnFx('没跳起来', f.x, f.y - 140, '#ff8a8a'); } }); if (CR.stats) CR.stats.A.ruleTriggers++; } if (cyc < 1 && CR.timers.standFire && cyc < 0.2) { CR.timers.standFire = 0; } }
    // 随堂测验
    if (has('quiz')) { CR.timers.quiz = (CR.timers.quiz || 0) + 1; if (CR.timers.quiz >= 720) { CR.timers.quiz = 0; const slot = ['q', 'e', 'f'][Math.floor(CR.rand() * 3)]; ['A', 'B'].forEach(side => { const f = liveF(side); if (f) { f.jutsuSealed = Math.max(f.jutsuSealed || 0, 180); if (CR.stats) CR.stats[side].ruleTriggers++; } }); const nm = { q: 'Q 技能', e: 'E 技能', f: 'F 技能' }[slot]; announceTry('随堂测验', `双方 ${nm} 被封印 3 秒！`, '#7fb0ff', 80); spawnFx('封印 ' + nm, W() / 2, 150, '#7fb0ff'); CR.bestThis = `随堂测验封印了 ${nm}，双方被迫换招`; } }
    // 抢答时间
    if (has('buzz')) { CR.timers.buzz = (CR.timers.buzz || 0) + 1; if (CR.timers.buzz >= 720) { CR.timers.buzz = 0; CR.fx.push({ kind: 'pickup', type: 'buzz', x: W() / 2, y: groundY() - 6, life: 360, max: 360, r: 46, color: '#ffd76a', label: '抢答' }); spawnFx('抢 答 ！', W() / 2, groundY() - 80, '#ffd76a'); } }
    // 交换座位
    if (has('swap')) { CR.timers.swap = (CR.timers.swap || 0) + 1; const left = 600 - CR.timers.swap; if (left === 90 && !CR.timers.swapWarn) { CR.timers.swapWarn = 1; announceTry('交换座位 · 1.5 秒预警', '马上互换位置，准备好你的技能方向！', '#7fb0ff', 80); spawnFx('调座预警', (A.x + B.x) / 2, groundY() - 100, '#7fb0ff'); } if (CR.timers.swap >= 600) { CR.timers.swap = 0; CR.timers.swapWarn = 0; const xa = A.x, xb = B.x; A.x = xb; B.x = xa; A.vx = 0; B.vx = 0; spawnFx('交换！', xa, A.y - 100, '#7fb0ff'); spawnFx('交换！', xb, B.y - 100, '#7fb0ff'); if (CR.stats) CR.stats.A.ruleTriggers++; sfxTry('clashTap'); } }
    // 教室停电
    if (has('blackout')) { const cyc = tsec % 17; const dark = cyc >= 13; if (dark && !CR.dark) { CR.dark = true; document.body.classList.add('cr-blackout'); announceTry('教 室 停 电', '熄灯 4 秒：凭轮廓与技能光效辨认位置', '#9ec7d8', 70); } if (!dark && CR.dark) { CR.dark = false; document.body.classList.remove('cr-blackout'); } }
    // 食堂开饭
    if (has('canteen')) { CR.timers.canteen = (CR.timers.canteen || 0) + 60; if (CR.timers.canteen % 660 === 0) { for (let k = 0; k < 2; k++) { const x = 120 + CR.rand() * (Math.max(200, W() - 240)); CR.fx.push({ kind: 'pickup', type: 'food', x, y: groundY() - 6, life: 480, max: 480, r: 40, color: '#ffb36a', label: '🍗' }); } } }
    // 校长亲临：两侧收缩
    if (has('principal')) { const p = clamp((tsec - 2) / 45, 0, 1); const margin = 70 + (250 - 70) * p; CR.margin = margin; ['A', 'B'].forEach(side => { const f = liveF(side); if (!f) return; if (f.x < margin) { f.x = margin; if (f.vx < 0) f.vx = 0; } if (f.x > W() - margin) { f.x = W() - margin; if (f.vx > 0) f.vx = 0; } }); if (p >= 1 && !CR.timers.principal) { CR.timers.principal = 1; announceTry('校长亲临 · 战场压缩', '两侧边界已压到最近，无法再拉开距离！', '#ffd76a', 70); } } else CR.margin = 0;
    // 期末考试
    if (has('exam')) { CR.timers.exam = CR.timers.exam || { started: false }; const ex = CR.timers.exam; if (!ex.started && tsec >= 5) { ex.started = true; ex.type = CR.rand() < 0.5 ? 'dmg' : 'cast'; ex.need = ex.type === 'dmg' ? 120 : 8; ex.a = 0; ex.b = 0; ex.deadline = CR.tick + 70 * 60; ex.done = false; ex.baseA = CR.stats.A.dmg; ex.baseB = CR.stats.B.dmg; ex.baseCA = CR.stats.A.skillCasts; ex.baseCB = CR.stats.B.skillCasts; announceTry('期末考试', ex.type === 'dmg' ? '限时 25 秒：率先累计造成 120 点伤害者获得强化！' : '限时 25 秒：率先施放 8 次技能者获得强化！', '#ffd76a', 95); } if (ex.started && !ex.done) { const sa = ex.type === 'dmg' ? CR.stats.A.dmg - ex.baseA : CR.stats.A.skillCasts - ex.baseCA; const sb = ex.type === 'dmg' ? CR.stats.B.dmg - ex.baseB : CR.stats.B.skillCasts - ex.baseCB; ex.a = Math.max(0, Math.round(sa)); ex.b = Math.max(0, Math.round(sb)); const winner = ex.a >= ex.need ? 'A' : ex.b >= ex.need ? 'B' : null; if (winner || CR.tick > ex.deadline) { ex.done = true; if (winner) { const f = liveF(winner); if (f) { f._cr.buffT = 1200; f._cr.buffKind = 'exam'; } if (CR.stats) CR.stats[winner].ruleTriggers++; CR.bestThis = `${winner === 'A' ? '我方' : '敌方'} 率先交卷，获得期末考试强化`; announceTry('期末考试 · 交卷', `${winner === 'A' ? fname(liveF('A')) : fname(liveF('B'))} 率先完成任务，20 秒攻击与冷却强化！`, '#ffd76a', 90); } else announceTry('期末考试 · 收卷', '时间到，无人完成 —— 下次再来。', '#9ec7d8', 70); } } }
    // 反向课堂
    if (has('reverse')) { CR.timers.reverse = (CR.timers.reverse || 0) + 1; const left = 900 - CR.timers.reverse; if (left === 60 && !CR.timers.revWarn) { CR.timers.revWarn = 1; document.body.classList.add('cr-reverse'); announceTry('反向课堂 · 1 秒后反转', '左右方向即将颠倒 3 秒，注意脚下！', '#d694ff', 80); sfxTry('clashTap'); } if (CR.timers.reverse >= 900) { CR.timers.reverse = 0; CR.timers.revWarn = 0; document.body.classList.remove('cr-reverse'); } }
  }
  function tickEvents() {
    if (CR.online && !CR.isHost) return;
    if (!CR.cfg.events) return; const rem = remaining(); const e40 = rem <= 40 && rem > 20, e20 = rem <= 20 && rem > 0;
    if ((e40 && !CR.eventFlags['40']) || (e20 && !CR.eventFlags['20'])) { const key = e40 ? '40' : '20'; CR.eventFlags[key] = 1; startEvent(); }
  }
  function startEvent() {
    const ev = EVENTS[Math.floor(CR.randEvent() * EVENTS.length)]; CR.event = { id: ev.id, name: ev.name, hint: ev.hint, icon: ev.icon, t: 0, warn: 90, stage: 'warn', startTick: CR.tick }; const e = CR.event;
    if (ev.id === 'papers' || ev.id === 'desk') { e.warn = ev.id === 'papers' ? 96 : 108; e.targets = [{ side: 'A', x: A.x }, { side: 'B', x: B.x }]; e.marker = true; renderEventMarkers(); }
    if (ev.id === 'broadcast' || ev.id === 'run' || ev.id === 'inspect' || ev.id === 'overtime') e.warn = 66;
    e.fireTick = e.startTick + e.warn; e.endTick = e.fireTick + (ev.id === 'inspect' ? 300 : ev.id === 'run' ? 240 : 90);
    if (ev.id === 'run') e.dir = CR.online ? (CR.isHost ? (CR.randEvent() < .5 ? -1 : 1) : 1) : (CR.randEvent() < .5 ? -1 : 1);
    if (CR.online && CR.isHost) { CR.netSend({ k: 'event', ev: { id: e.id, icon: e.icon, name: e.name, hint: e.hint, warn: e.warn, startTick: e.startTick, fireTick: e.fireTick, endTick: e.endTick, targets: e.targets || null, dir: e.dir || 0 } }); try { NETG.hashMute = Math.max(NETG.hashMute || 0, battleFrame + 45); } catch (e2) {} }
    announceTry('随机事件 · ' + ev.name, ev.hint, '#ffb36a', 95); sfxTry('clashTap'); flashTry('#ffd76a', .25); CR.bestThis = CR.bestThis || `随机事件「${ev.name}」突然降临`;
    el.banner.classList.remove('cr-hide'); el.banner.innerHTML = `<b>${ev.icon} 随机事件 · ${ev.name}</b><span>${ev.hint}</span>`;
  }
  function renderEventMarkers() {
    if (!el.markers) return; el.markers.innerHTML = ''; const ev = CR.event; if (!ev || !ev.targets) return; const w = W(), h = H();
    ev.targets.forEach((t, i) => { const d = document.createElement('div'); d.className = 'cr-zone cr-zone-' + ev.id; d.style.left = (t.x / w * 100) + '%'; d.style.top = ((groundY() - h * 0.42) / h * 100) + '%'; d.innerHTML = `<span>${ev.id === 'papers' ? '📄 落点' : '🪑 空投'} ${t.side === 'A' ? '1P' : (CR.cfg.mode === 'ai' ? 'AI' : '2P')}</span>`; el.markers.appendChild(d); });
  }
  function clearMarkers() { if (el.markers) el.markers.innerHTML = ''; if (el.banner) el.banner.classList.add('cr-hide'); }
  function tickFx() {
    // 随机事件状态机
    const ev = CR.event; if (ev) { ev.t = Math.max(0, CR.tick - ev.startTick); const left = Math.max(0, Math.ceil((ev.endTick - CR.tick) / 60));
      if (!el.banner.classList.contains('cr-hide')) { const sp = el.banner.querySelector('span'); if (sp) sp.textContent = `${ev.hint}（${left} 秒）`; }
      if (ev.stage === 'warn' && CR.tick >= ev.fireTick) { ev.stage = 'active'; fireEvent(ev); }
      if (ev.stage === 'active' && CR.tick >= ev.endTick) endEvent(ev);
    }
    // 自定义特效对象（粉笔 / 分身 / 冲击波 / 拾取）
    for (let i = CR.fx.length - 1; i >= 0; i--) { const o = CR.fx[i]; o.life--; if (o.kind === 'chalk') { const p = 1 - o.life / o.max; const x = o.x + (o.tx - o.x) * p, y = o.y + (o.ty - o.y) * p; if (o.life <= 0) { const foe = liveF(o.side === 'A' ? 'B' : 'A'); if (foe && Math.abs(foe.x - o.tx) < 140) { hit(foe, o.dmg, 'chalk', {}); if (CR.stats) { CR.stats[o.side].dmg += o.dmg; CR.stats[o.side].hits++; } spawnFx('粉笔命中', foe.x, foe.y - 110, '#fff'); } CR.fx.splice(i, 1); } } else if (o.kind === 'clone') { if (o.life <= 0) { const foe = liveF(o.side === 'A' ? 'B' : 'A'); const f = liveF(o.side); if (foe && f && Math.abs(foe.x - f.x) < 175) { hit(foe, o.dmg, 'clone', {}); if (CR.stats) { CR.stats[o.side].dmg += o.dmg; CR.stats[o.side].hits++; } spawnFx('分身命中', foe.x, foe.y - 110, '#d694ff'); } CR.fx.splice(i, 1); } } else if (o.kind === 'ring') { if (o.life <= 0) CR.fx.splice(i, 1); } else if (o.kind === 'pickup') { const fa = liveF('A'), fb = liveF('B'); const pick = (fa && Math.abs(fa.x - o.x) < o.r) ? fa : (fb && Math.abs(fb.x - o.x) < o.r) ? fb : null; if (pick) { if (o.type === 'food') { const heal = Math.round(maxHp(pick) * 0.22 * (has('snack') ? 0.3 : 1)); pick.hp = Math.min(maxHp(pick), pick.hp + heal); const side = sideOf(pick); if (CR.stats) CR.stats[side].ruleTriggers++; spawnFx('+' + heal, pick.x, pick.y - 140, '#8affc0'); if (CR.bestThis === '') CR.bestThis = `${fname(pick)} 抢到了食堂鸡腿，回复 ${heal} 生命`; } else if (o.type === 'buzz') { pick.fateInvuln = Math.max(pick.fateInvuln || 0, 180); const side = sideOf(pick); if (CR.stats) CR.stats[side].ruleTriggers++; spawnFx('抢答成功 · 护盾 3 秒', pick.x, pick.y - 140, '#ffd76a'); CR.bestThis = `${fname(pick)} 抢到答题按钮，获得 3 秒无敌护盾`; announceTry('抢答成功！', `${fname(pick)} 获得 3 秒无敌护盾`, '#ffd76a', 65); } CR.fx.splice(i, 1); continue; } if (o.life <= 0) CR.fx.splice(i, 1); } else if (o.life <= 0) CR.fx.splice(i, 1); }
  }
  function fireEvent(ev) {
    if (ev.id === 'inspect') { CR.eventPatrol = true; CR.patrol = true; document.body.classList.add('cr-alert'); announceTry('班主任查岗中 · 停手！', '5 秒内攻击或施放技能会被罚站并扣血！', '#ffd76a', 80); }
    else if (ev.id === 'broadcast') { ['A', 'B'].forEach(side => { const f = liveF(side); if (f) f.jutsuSealed = Math.max(f.jutsuSealed || 0, 150); }); announceTry('校园广播干扰', '双方普通技能被封印 2.5 秒！', '#9ec7d8', 70); }
    else if (ev.id === 'papers' || ev.id === 'desk') { ev.targets.forEach(t => { const f = liveF(t.side); if (f && Math.abs(f.x - t.x) < 72) { hit(f, ev.id === 'papers' ? 52 : 70, ev.id, {}); if (f.stun !== undefined) f.stun = Math.max(f.stun || 0, 20); if (CR.stats) CR.stats[t.side].ruleTriggers++; spawnFx(ev.id === 'papers' ? '试卷砸中' : '课桌砸中', f.x, f.y - 130, '#ff8a8a'); } else { spawnFx('漂亮闪避！', t.x, groundY() - 120, '#8affc0'); } }); clearMarkers(); }
    else if (ev.id === 'run') { if (!ev.dir) ev.dir = 1; announceTry('操场集体跑步', '4 秒内大家一起被推着跑！', '#7fb0ff', 70); }
    else if (ev.id === 'overtime') { try { BRAWL.timerFrames += 240; if (BRAWL.timerMax < BRAWL.timerFrames) BRAWL.timerMax = BRAWL.timerFrames; } catch (e) {} announceTry('突然拖堂', '老师又讲了两分钟 —— 倒计时 +4 秒！', '#ffb36a', 70); }
  }
  function endEvent(ev) { if (ev.id === 'inspect') { CR.eventPatrol = false; CR.patrol = false; document.body.classList.remove('cr-alert'); } el.banner.classList.add('cr-hide'); clearMarkers(); CR.event = null; }
  function tickPost() {
    // 帧末：统计、禁止零食（延迟一帧削回 70% 回复）、跑步推力、反向预警、落地冲击、未处理的外壳逻辑
    const ev = CR.event; if (ev && ev.id === 'run' && ev.stage === 'active') { ['A', 'B'].forEach(s => { const f = liveF(s); if (f) { f.vx = (f.vx || 0) + (ev.dir || 1) * 0.45; } }); }
    ['A', 'B'].forEach(side => { const f = liveF(side); if (!f) return; const st = f._cr || (f._cr = {}); const foe = liveF(side === 'A' ? 'B' : 'A');
      if (!st.prv) st.prv = { hp: f.hp, foeHp: foe ? foe.hp : 0 };
      // 禁止吃零食：上一帧若血量上涨，则只保留 30%
      if (has('snack')) { if (f.hp > st.prv.hp + 0.01) { f.hp = Math.min(maxHp(f), st.prv.hp + (f.hp - st.prv.hp) * 0.3); } }
      // 伤害统计
      const dmgTaken = Math.max(0, st.prv.hp - f.hp); if (dmgTaken > 0) { const opp = side === 'A' ? 'B' : 'A'; if (CR.stats) { CR.stats[opp].dmg += dmgTaken; CR.stats[opp].hits++; CR.stats[opp].combo++; CR.stats[opp].maxCombo = Math.max(CR.stats[opp].maxCombo, CR.stats[opp].combo); CR.stats[side].taken += dmgTaken; } }
      // 课间追逐
      if (has('chase')) { if (Math.abs(f.vx) > 1.5 && f.onGround) st.runT = (st.runT || 0) + 1; else st.runT = Math.max(0, (st.runT || 0) - 36); }
      // 不许跳跃：落地冲击波
      if (has('nojump')) { if (!f.onGround) st.wasAir = true; if (f.onGround && st.wasAir) { st.wasAir = false; st.slowT = 48; if (foe && Math.abs(foe.x - f.x) < 95 && foe.onGround) { hit(foe, 32, 'nojump', {}); if (CR.stats) CR.stats[side].ruleTriggers++; spawnFx('落地冲击波', f.x, f.y - 40, '#ffd76a'); } } }
      // 偷抄作业：简单检测无敌闪烁后的短暂护盾
      if (has('copyhw')) { if ((f.blinkInvuln > 0 || f.fateInvuln > 0) && !(st.guardT > 0) && !st.copyUsed) { st.copyUsed = true; f.fateInvuln = Math.max(f.fateInvuln || 0, 120); if (CR.stats) CR.stats[side].ruleTriggers++; spawnFx('偷抄成功 · 护盾', f.x, f.y - 130, '#d694ff'); CR.bestThis = `${fname(f)} 成功防御，偷抄到护盾`; } if ((f.blinkInvuln || 0) <= 0 && (st.guardT > 0)) st.guardT--; if (!(f.blinkInvuln > 0) && !(f.fateInvuln > 0)) st.copyUsed = false; }
      st.prv.hp = f.hp; st.prv.foeHp = foe ? foe.hp : 0;
    });
  }
  // 外部 hook：模式事件里的班主任查岗也拦截施法
  const origOnCast = CR.onCast;
  CR.onCast = function (f, slot) { if (CR.eventPatrol && f && f.hp > 0) { punishPatrol(f, '班主任查岗时违规出手'); return; } origOnCast(f, slot); };
  // ---------- HUD ----------
  function updateHud() {
    if (!CR.active || !el.hud) return; const rem = Math.ceil(remaining()); const tm = $('#crTimer'); if (tm) tm.textContent = String(rem); $('#crRound').textContent = `第 ${CR.round + 1} 局 / 5`;
    $('#crScore').textContent = `${CR.scores.A} : ${CR.scores.B}`; const holder = $('#crRules'); if (!holder) return; const sig = CR.rules.map(r => r.id).join(','); if (holder.dataset.sig === sig) return; holder.dataset.sig = sig; holder.innerHTML = CR.rules.length ? CR.rules.map(r => `<button class="cr-rule-chip r-${r.rarity}" data-id="${r.id}" title="${RMAP[r.id].name}：${RMAP[r.id].fx}"><span>${RMAP[r.id].icon}</span><b>${RMAP[r.id].name}</b></button>`).join('') : '<span class="cr-no-rule">暂无班规 · 第一局正常战斗</span>';
    $$('.cr-rule-chip', holder).forEach(b => b.onclick = () => showRuleDetail(b.dataset.id));
    el.hud.classList.toggle('cr-ai', CR.cfg.mode === 'ai');
  }
  function openRulesPanel() { const list = $('#crRulesList'); if (!CR.rules.length) list.innerHTML = '<div class="cr-empty">当前没有生效班规。第一局正常战斗，第二局起由上一局败者制定班规。</div>'; else list.innerHTML = CR.rules.map((r, i) => { const d = RMAP[r.id], ra = RAR[d.rarity]; return `<div class="cr-rule-detail r-${d.rarity}" style="--rc:${ra.c}"><div class="cr-rd-head"><span class="cr-rd-ic">${d.icon}</span><h4>${d.name}</h4><span class="cr-rar">${ra.n} ${'★'.repeat(ra.stars)}</span>${i === 0 ? '<span class="cr-oldest">最早生效</span>' : ''}</div><div class="cr-rd-fx">${d.fx}</div><p>${d.desc}</p></div>`; }).join(''); el.rulesPanel.classList.remove('cr-hide'); }
  function showRuleDetail(id) { if (!el.rulesPanel) buildDOM(); openRulesPanel(); }
  function spawnFx(text, x, y, color) { CR.floats = CR.floats || []; CR.floats.push({ text, x, y, color, life: 70, max: 70 }); }
  function shake() { const c = document.getElementById('cv') || document.querySelector('canvas'); if (!c) return; c.classList.remove('cr-shake'); void c.offsetWidth; c.classList.add('cr-shake'); setTimeout(() => c.classList.remove('cr-shake'), 520); }
  function showCrToast(t) { if (!el.toast) buildDOM(); el.toast.textContent = t; el.toast.classList.remove('cr-hide'); clearTimeout(CR._tt); CR._tt = setTimeout(() => el.toast.classList.add('cr-hide'), 2400); }
  // 浮字渲染（独立 DOM 层，不依赖引擎内部绘制）
  function tickFloats() { if (!CR.active) return; if (!el.floatLayer) { el.floatLayer = document.createElement('div'); el.floatLayer.id = 'crFloatLayer'; document.body.appendChild(el.floatLayer); } if (!CR.floats || !CR.floats.length) { if (el.floatLayer.childElementCount) el.floatLayer.innerHTML = ''; return; } const w = W(), h = H(); el.floatLayer.innerHTML = CR.floats.map((f, i) => `<span class="cr-float" style="left:${(f.x / w * 100).toFixed(1)}%;top:${((f.y - (f.max - f.life) * 0.9) / h * 100).toFixed(1)}%;color:${f.color}">${f.text}</span>`).join(''); CR.floats.forEach(f => f.life--); CR.floats = CR.floats.filter(f => f.life > 0); }
  setInterval(() => { try { tickFloats(); if (CR.active && CR.draft) { const d = CR.draft; if (d.chosen >= 0) return; } } catch (e) {} }, 60);
  // ---------- 结算 ----------
  function endMatch() {
    if (CR.endShown) return; CR.endShown = true; CR.phase = 'result'; CR.frozen = true; restoreAll(); try { BRAWL.phase = 'matchEnd'; } catch (e) {} hideDraft(); el.hud.classList.add('cr-hide'); clearMarkers();
    const localPvp = !CR.online && CR.cfg.mode === 'local';
    const st = CR.stats || { A: newStats(), B: newStats() };
    let firstSide, secondSide, leftName, rightName, selfWin, title, sub;
    if (localPvp) {
      firstSide = 'A'; secondSide = 'B'; leftName = '玩家 1'; rightName = '玩家 2'; selfWin = CR.scores.A > CR.scores.B;
      title = CR.scores.A > CR.scores.B ? '玩家 1 胜利' : '玩家 2 胜利';
      sub = `玩家 1 ${CR.scores.A} : ${CR.scores.B} 玩家 2 · 共 ${CR.history.length} 局 · 生效班规 ${CR.rules.length} 条`;
    } else {
      const mySide = (typeof NET !== 'undefined' && NET && NET.mySide === 'B') ? 'B' : 'A';
      firstSide = CR.online ? mySide : 'A'; secondSide = firstSide === 'A' ? 'B' : 'A'; leftName = '你'; rightName = CR.online ? '对手' : 'AI 对手';
      selfWin = CR.scores[firstSide] > CR.scores[secondSide];
      title = selfWin ? '胜利 · 班规由你掌控' : '惜败 · 下一局翻盘';
      sub = `${leftName} ${CR.scores[firstSide]} : ${CR.scores[secondSide]} ${rightName} · 共 ${CR.history.length} 局 · 生效班规 ${CR.rules.length} 条`;
    }
    try { sfxTry(localPvp ? 'win' : (selfWin ? 'win' : 'lose')); } catch (e) {}
    $('#crResultTitle').textContent = title; $('#crResultTitle').className = (localPvp || selfWin) ? 'win' : 'lose';
    $('#crResultSub').textContent = sub;
    const titleFor = (side, name) => {
      const me = st[side], op = st[side === 'A' ? 'B' : 'A'], out = [];
      if (CR.scores[side] >= 3 && me.dmg >= op.dmg) out.push('🏆 全年级第一');
      if (me.ruleTriggers >= 6) out.push('📋 班主任的噩梦');
      if (me.taken > op.dmg * 1.05) out.push('🧍 罚站专业户');
      if (has('copyhw') && me.ruleTriggers > 0) out.push('✏️ 抄作业大师');
      if (has('blackflash')) out.push('⚡ 黑闪之王');
      if (me.taken < op.dmg * 0.55) out.push('🏃 逃课冠军');
      if (CR.scores[side] >= 3 && CR.scores[side === 'A' ? 'B' : 'A'] >= 2) out.push('🔥 绝境翻盘王');
      if (CR.scores[side] >= 3 && CR.scores[side === 'A' ? 'B' : 'A'] === 0) out.push('👑 208班真正的班长');
      if (!out.length) out.push(me.dmg > me.taken ? '📚 勤学苦练' : '😅 快乐陪跑');
      return { name, titles: out.slice(0, 4) };
    };
    if (CR.cfg.honor !== false) {
      const rows = [titleFor(firstSide, leftName), titleFor(secondSide, rightName)];
      $('#crTitles').innerHTML = rows.map(t => `<div class="cr-title-row"><b>${t.name}</b>${t.titles.map(x => `<span class="cr-title-badge">${x}</span>`).join('')}</div>`).join('');
    }
    const s1 = st[firstSide], s2 = st[secondSide];
    const pct = s => s.casts ? Math.round(s.hits / Math.max(1, s.casts) * 100) : 0;
    const row = (label, a, b) => `<tr><td>${a}</td><th>${label}</th><td>${b}</td></tr>`;
    $('#crStats').innerHTML = `<table><thead><tr><th>${leftName}</th><th>本场数据</th><th>${rightName}</th></tr></thead><tbody>${row('造成伤害', Math.round(s1.dmg), Math.round(s2.dmg))}${row('承受伤害', Math.round(s1.taken), Math.round(s2.taken))}${row('命中率（估算）', pct(s1) + '%', pct(s2) + '%')}${row('技能施放次数', s1.skillCasts, s2.skillCasts)}${row('班规触发次数', s1.ruleTriggers, s2.ruleTriggers)}${row('最大连击', s1.maxCombo, s2.maxCombo)}${row('胜局', CR.scores[firstSide], CR.scores[secondSide])}${row('举报次数', CR.reported[firstSide] ? 1 : 0, CR.reported[secondSide] ? 1 : 0)}</tbody></table>`;
    $('#crBest').innerHTML = `<b>✨ 本场最佳操作：</b>${CR.best || CR.bestThis || '在混乱的班规里活到了放学。'}`;
    $('#crAgainBtn').textContent = CR.online ? '结束联机 · 返回标题 →' : '再来一局 →';
    el.result.classList.remove('cr-hide');
  }
  function hideResult() { el.result.classList.add('cr-hide'); }
  function againMatch() { hideResult(); if (CR.online) { try { brawlQuitToTitle(); } catch (e) {} return; } CR.active = true; CR.on = true; try { brawlRestartMatch(); } catch (e) { showCrToast('重开失败：' + e.message); } }
  // ---------- 联机：房主统一确认抽卡/举报/揭牌/事件/开局帧 ----------
  CR.netSend = function (msg) {
    if (typeof netSend !== 'function') return false;
    try { return netSend(Object.assign({ t: 'cr' }, msg)); } catch (e) { return false; }
  };
  CR.applyNetDraft = function (m) {
    if (!m || !Array.isArray(m.cards)) return; const cards = m.cards.map(id => RMAP[id]).filter(Boolean); if (cards.length !== 3) return;
    const d = CR.draft;
    if (!d) { CR.netQueue.draft = m; return; }
    if (d.round !== m.round) return;
    d.loser = m.loser === 'A' ? 'A' : 'B'; d.cards = cards; d.deadline = m.deadline | 0; d.waiting = false; d.pendingPick = false; d.startTick = CR.tick;
    if (m.report) { CR.reported.A = !!m.report.A; CR.reported.B = !!m.report.B; }
    if (d.showUI) { renderDraft(); el.draft.classList.remove('cr-hide'); el.draft.classList.add('cr-show'); }
  };
  CR.sendBegin = function (d) {
    if (!CR.online || !CR.isHost || !d || CR.netStart) return;
    const atTick = CR.tick + 110; CR.netStart = { round: d.round, atTick };
    CR.netSend({ k: 'begin', round: d.round, rule: d.picked ? d.picked.id : '', atTick });
    try { NETG.hashMute = Math.max(NETG.hashMute || 0, battleFrame + 220); } catch (e) {}
  };
  CR.applyNetEvent = function (ev) {
    if (!ev || !ev.id) return; const def = EVENTS.find(x => x.id === ev.id); if (!def) return;
    CR.event = { id: ev.id, name: def.name, hint: def.hint, icon: def.icon, t: Math.max(0, CR.tick - (ev.startTick | 0)), warn: ev.warn | 0, stage: 'warn', startTick: ev.startTick | 0, fireTick: ev.fireTick | 0, endTick: ev.endTick | 0, targets: ev.targets || null, dir: ev.dir || 0 };
    if (CR.event.targets && CR.event.targets.length) renderEventMarkers();
    el.banner.classList.remove('cr-hide'); el.banner.innerHTML = `<b>${def.icon} 随机事件 · ${def.name}</b><span>${def.hint}</span>`;
    try { NETG.hashMute = Math.max(NETG.hashMute || 0, battleFrame + 50); } catch (e) {}
  };
  window.classRulesNetRecv = function (m) {
    if (!m || m.t !== 'cr') return false;
    if (typeof NETG === 'undefined' || !NETG.on || NETG.netMode !== 'class' || !CR.online) return true;
    const isHost = CR.isHost; const k = m.k;
    if (k === 'draft') { if (!isHost) { CR.applyNetDraft(m); if (!CR.draft) CR.netQueue.draft = m; } return true; }
    if (k === 'redraft') {
      if (isHost) return true; const d = CR.draft; if (!d) { CR.netQueue.redraft = m; return true; }
      if (d.round !== m.round) return true; const cards = (m.cards || []).map(id => RMAP[id]).filter(Boolean); if (cards.length !== 3) return true;
      d.cards = cards; d.deadline = m.deadline | 0; d.reportUsed = true; d.pendingPick = false; d.chosen = -1; d.stamped = false; d.startTick = CR.tick; CR.reported[d.loser] = true; if (d.showUI) renderDraft(); sfxTry('clashTap'); showCrToast('房主已举报重抽，等待新的选择'); return true;
    }
    if (k === 'pick') {
      if (!isHost) return true; const d = CR.draft; if (!d || d.round !== m.round || d.loser !== 'B' || d.chosen >= 0 || d.waiting) return true;
      const i = m.idx | 0; if (i < 0 || i >= d.cards.length || d.cards[i].id !== m.id) return true; chooseCard(i, true); return true;
    }
    if (k === 'report') {
      if (!isHost) return true; const d = CR.draft; if (!d || d.round !== m.round || d.loser !== 'B' || d.chosen >= 0 || CR.reported.B) return true; reportRedraw('B'); return true;
    }
    if (k === 'chosen') {
      if (isHost) return true; const d = CR.draft; if (!d || d.round !== m.round || d.chosen >= 0) return true; const i = m.idx | 0; if (i < 0 || i >= d.cards.length || d.cards[i].id !== m.id) return true; chooseCard(i, true); return true;
    }
    if (k === 'ack') {
      if (!isHost) return true; const d = CR.draft; if (!d || d.round !== m.round) return true; CR.netQueue.ack = d.round; if (d.stamped) CR.sendBegin(d); return true;
    }
    if (k === 'begin') {
      if (isHost) return true; const d = CR.draft; if (!d || d.round !== m.round) return true; CR.netStart = { round: m.round, atTick: m.atTick | 0 }; try { NETG.hashMute = Math.max(NETG.hashMute || 0, battleFrame + 220); } catch (e) {} return true;
    }
    if (k === 'event') { if (!isHost) CR.applyNetEvent(m.ev); return true; }
    if (k === 'stamped') { return true; }
    return true;
  };
  CR.hashMix = function (mix) {
    if (!CR.active) { mix(0x51a7); return; }
    let h = 5381; for (const r of CR.rules) { h = ((h * 33) ^ r.id.charCodeAt(0) ^ (r.id.charCodeAt(r.id.length - 1) << 8)) | 0; }
    mix(h); mix(CR.round); mix(CR.scores.A); mix(CR.scores.B); mix(CR.reported.A ? 1 : 0); mix(CR.reported.B ? 1 : 0);
    if (CR.draft) { mix(0x0d4a); mix(CR.draft.round); mix(CR.draft.chosen); mix(CR.draft.stamped ? 1 : 0); } else mix(0x0);
    if (CR.event) { let eh = 7; for (const ch of CR.event.id) eh = (eh * 31 + ch.charCodeAt(0)) | 0; mix(eh); mix(CR.event.fireTick | 0); mix(CR.event.stage === 'active' ? 1 : 0); } else mix(0x0e);
  };
  window.classRulesNetModeOff = function () { if (CR.online || CR.on) { onExit(); } };
  window.classRulesNetEnd = function () { if (CR.online) { CR.online = false; onExit(); } };
  CR.netSetupInfo = function () { return { online: CR.online, host: CR.isHost, tick: CR.tick, netStart: CR.netStart, queue: Object.keys(CR.netQueue || {}), seed: CR.seed }; };
  // ---------- 引擎钩子绑定 ----------
  CR.beforeBrawlSetup = beforeBrawlSetup;
  CR.beforeStart = beforeStart;
  CR.afterEnter = afterEnter;
  CR.afterLabels = afterLabels;
  CR.nextRound = nextRound;
  CR.restartHook = restartHook;
  CR.onExit = onExit;
  CR.onPauseSetup = onPauseSetup;
  // ---------- 调试 ----------
  CR.debug = { openLobby, chooseCard, reportRedraw, endMatch, rules: RULES, getState: () => ({ active: CR.active, phase: CR.phase, round: CR.round, scores: { ...CR.scores }, rules: CR.rules.map(r => r.id), draft: CR.draft ? { cards: CR.draft.cards.map(c => c.id), chosen: CR.draft.chosen, loser: CR.draft.loser, showUI: !!CR.draft.showUI, waiting: !!CR.draft.waiting } : null, nextIdx: CR.nextIdx || null, tick: CR.tick, event: CR.event && { id: CR.event.id, stage: CR.event.stage, t: CR.event.t }, bases: CR.bases, stats: CR.stats, history: CR.history }), forceDraft: (ids) => { if (CR.draft) { CR.draft.cards = ids.map(id => RMAP[id]).filter(Boolean); if (CR.draft.showUI) renderDraft(); } }, forceEvent: (id) => { const ev = EVENTS.find(e => e.id === id); if (ev && CR.active && bf()) { CR.event = { id: ev.id, name: ev.name, hint: ev.hint, icon: ev.icon, t: 0, warn: 1, stage: 'warn', startTick: CR.tick, fireTick: CR.tick + 1, endTick: CR.tick + 1 + 90 }; if (ev.id === 'papers' || ev.id === 'desk') { CR.event.targets = [{ side: 'A', x: A.x }, { side: 'B', x: B.x }]; renderEventMarkers(); } announceTry('随机事件 · ' + ev.name, ev.hint, '#ffb36a', 95); } }, addRule: (id) => { const c = RMAP[id]; if (!c || !CR.active) return false; applyRule(c); updateHud(); return true; }, clearRules: () => { CR.rules = []; updateHud(); }, setRule: (id, on) => { if (on) CR.debug.addRule(id); else { CR.rules = CR.rules.filter(r => r.id !== id); updateHud(); } } };
  // 窗口初始化
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildDOM); else buildDOM();
})();
