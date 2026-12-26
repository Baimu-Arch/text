/* ============================================================================
 *  涩谷尸潮 · 独立轻量战斗模块（v0.13.0）
 *  ---------------------------------------------------------------------------
 *  · 只接管 shibuya_horde 的四场战斗，不改动其他章节 / 训练 / 乱斗 / 联机逻辑
 *  · 主角仍由主引擎的 1v1 乱斗角色控制；本模块用叠加画布 + DOM HUD 实现：
 *      第一战  分批改造体（4 只上限）+ 里香屏障 + 撤离通道
 *      第二战  波次 + 防线耐久 + 失守失败
 *      第三战  真人·万尸夜行：可躲避预警（跳 / 移出红圈）+ 反击窗口
 *      第四战  真人·万尸归一：打断恢复 → 核心暴露 → 队友支援 → 黑闪终结 ×3
 *  · 主引擎只需要配合 HY_DUEL.hideFoe / HY_DUEL.foeLabel 两个只读显示接口
 *  · ES2018 / 旧 WebView 兼容；所有计时、粒子、画布、监听均随战斗清理
 * ========================================================================== */
(function (global) {
  'use strict';
  if (global.HordeCombat && global.HordeCombat.__installed) return;

  var STYLE_ID = 'hcStyle', WCD = 960, HCD = 540;

  /* ============================================================
     一、关卡定义
     ============================================================ */
  var STAGES = {
    battle1: {
      no: 1, id: 'battle1', hiddenBoss: true,
      kicker: 'STAGE 01 · CROSSROADS RESCUE',
      name: '十字路口救援', operator: '钉崎野蔷薇',
      cardKicker: 'CROSSROADS RESCUE / WAVE DEFENSE',
      objective: '清空三波改造体，守住撤离通道，直到最后一名幸存者安全撤离。',
      fail: '幸存者安全度降到 0（撤离通道被突破）。',
      cardHint: 'J / 普攻清近身；Q 三钉、E 共鸣、F 锤击、R 簪·钉雨可同时清理多只。里香屏障会替你挡下前 2 次突破。',
      winReason: '三波改造体全部清除，撤离通道打开，幸存者安全转移。',
      failDefault: '撤离通道被突破，幸存者没能全部撤出。',
      waveHint: '敌人会从右侧街道涌向左侧撤离通道；别让它们越过里香屏障。'
    },
    battle2: {
      no: 2, id: 'battle2', hiddenBoss: true,
      kicker: 'STAGE 02 · UNDERPASS DEFENSE',
      name: '地下防线', operator: '日车宽见',
      cardKicker: 'UNDERPASS DEFENSE / HOLD THE LINE',
      objective: '守住地下防线耐久，撑过三波尸潮，保护身后的十七名幸存者。',
      fail: '防线耐久降到 0（尸潮越过防线）。',
      cardHint: '敌人到达防线后会持续啃噬耐久；用 J / Q / E / F / R 在它们靠近前清掉。第三波开始前钉崎会削弱来袭敌人，乙骨会修复部分防线。',
      winReason: '三波尸潮全部挡在防线之外，地下防线守住了。',
      failDefault: '防线失守，地下防线被尸潮淹没。',
      waveHint: '优先处理改造巨体与疾走体；防线耐久归零立即失败。'
    },
    battle3: {
      no: 3, id: 'battle3', hiddenBoss: false, bossHp: 2600,
      kicker: 'STAGE 03 · SHIDEN / MAHITO',
      name: '观景台 · 万尸夜行', operator: '虎杖悠仁',
      cardKicker: 'SHIDEN · MANY-CORPSE PROCESSION',
      objective: '击败真人·万尸夜行：看清预警，躲开横扫 / 穿刺，抓住反击窗口重创他。',
      fail: '虎杖生命值归零。',
      cardHint: '红色预警亮起时：横扫要跳起来，穿刺要离开红圈（或闪身无敌）。成功躲开后真人会露出破绽，靠近攻击触发反击。',
      winReason: '真人·万尸夜行被击溃，观景台咒力失控。',
      failDefault: '虎杖倒下了，观景台被尸潮吞没。',
      waveHint: '趁预警间隙清理爬来的改造体；反击窗口是主要伤害来源。'
    },
    battle4: {
      no: 4, id: 'battle4', hiddenBoss: false, bossHp: 6000,
      kicker: 'STAGE 04 · FINAL LOOP / CORE BREAK',
      name: '塔顶决战 · 万尸归一', operator: '虎杖悠仁',
      cardKicker: 'FINAL LOOP · BREAK · EXPOSE · SUPPORT · FINISH',
      objective: '完成三轮「打断恢复 → 暴露核心 → 队友支援 → 黑闪终结」，彻底祓除真人。',
      fail: '虎杖生命值归零。',
      cardHint: '真人吸收尸潮恢复时，靠近用任意攻击打断；核心暴露后靠近按 J（普攻或鼠标左键）打出黑闪终结。队友支援会实际造成伤害或治疗。',
      winReason: '第三记黑闪贯穿核心，真人·万尸归一被彻底祓除。',
      failDefault: '虎杖倒下了，万尸归一失去制衡。',
      waveHint: '恢复阶段会出现红圈「尸潮之手」预警，移动或跳起躲避；核心窗口只有 6 秒。'
    }
  };

  var KINDS = {
    zombie: { key: 'zombie', name: '咒尸', hp: 78, speed: 46, dmg: 5, size: 1.0, color: '#789c88', dark: '#2c443d', eye: '#ffcf6a' },
    runner: { key: 'runner', name: '疾走体', hp: 56, speed: 72, dmg: 7, size: 0.86, color: '#c78060', dark: '#56332a', eye: '#ff7a5a' },
    brute:  { key: 'brute',  name: '改造巨体', hp: 190, speed: 31, dmg: 13, size: 1.42, color: '#9c5560', dark: '#43232b', eye: '#ffcf6a' }
  };

  var WAVES = {
    battle1: [
      ['zombie', 'zombie', 'zombie', 'zombie'],
      ['runner', 'zombie', 'runner', 'zombie', 'zombie'],
      ['zombie', 'runner', 'zombie', 'brute', 'runner', 'zombie']
    ],
    battle2: [
      ['zombie', 'zombie', 'zombie', 'runner'],
      ['runner', 'zombie', 'runner', 'zombie', 'brute'],
      ['zombie', 'runner', 'brute', 'zombie', 'runner', 'zombie']
    ]
  };

  var SUPPORTS = [
    { id: 'nobara', name: '钉崎野蔷薇', move: '簪·钉雨 · 共鸣', color: '#ff9a7a' },
    { id: 'gojo',   name: '五条悟',     move: '术式剥壳 · 虚式·茈', color: '#8fc9ff' },
    { id: 'yuta',   name: '乙骨忧太',   move: '里香 · 反转术式', color: '#a8d8ff' }
  ];

  /* ============================================================
     二、状态与 DOM 缓存
     ============================================================ */
  var H = {
    installed: true, token: 0, active: false, inStory: false, node: null,
    stageId: null, def: null, A: null, B: null, prevCd: null,
    raf: 0, lastTs: 0, started: false, elapsed: 0, timeScale: 1,
    enemies: [], nextEid: 1, particles: [], floats: [],
    waveIndex: -1, waveActive: false, waveDelay: 0, spawnQueue: [], spawnTimer: 0, waveTotal: 3, waveWeak: false,
    rescue: 100, barrier: 2, defense: 100, kills: 0, breaches: 0,
    gateX: 0, defX: 0, center: 0, zoneL: 0, zoneR: 0,
    boss: null, loop: null,
    finishing: false, finishWin: false, finishAt: 0, finishReason: '', requestedWin: null,
    baseEndRequested: false, baseEnded: false, pending: null, resultShown: false,
    banner: { title: '', sub: '', color: '#ffb36a', t: 0, dur: 0 },
    promptText: '', promptSub: '',
    pauseSwapped: false, errors: [], supportLog: [], lastResult: null,
    debug: {}
  };

  var D = {
    cv: null, ctx: null, hud: null, banner: null, prompt: null, result: null,
    pauseBox: null, els: {}
  };

  function $(id) { return document.getElementById(id); }
  function clampN(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function fmt(n) { return Math.max(0, Math.round(n)); }

  /* ============================================================
     三、样式与 DOM
     ============================================================ */
  function injectStyle() {
    if ($(STYLE_ID)) return;
    var st = document.createElement('style'); st.id = STYLE_ID;
    st.textContent = [
      '#hcCv{position:fixed;left:0;top:0;width:960px;height:540px;pointer-events:none;z-index:22;display:none;background:transparent !important;background-image:none !important;}',
      '#hcHud{position:fixed;left:50%;top:116px;transform:translateX(-50%);width:780px;max-width:calc(100vw - 36px);box-sizing:border-box;display:none;z-index:60;pointer-events:none;font-family:"Microsoft YaHei","PingFang SC",sans-serif;color:#f5eadf;background:linear-gradient(180deg,rgba(14,10,18,.92),rgba(8,6,12,.84));border:1px solid rgba(255,158,100,.42);border-left:4px solid #ff8a4a;border-radius:10px;padding:9px 14px 9px 16px;box-shadow:0 10px 30px rgba(0,0,0,.55);}',
      '#hcHud.hc-on{display:flex;align-items:stretch;gap:12px;}',
      '.hc-main{flex:1;min-width:0;}',
      '.hc-kicker{font:700 10px/1.2 Consolas,monospace;letter-spacing:.22em;color:#ffb36a;opacity:.95;}',
      '.hc-titlerow{display:flex;align-items:baseline;gap:10px;margin-top:3px;flex-wrap:wrap;}',
      '.hc-title{font:900 19px/1.25 "Microsoft YaHei",sans-serif;color:#fff3df;letter-spacing:.04em;}',
      '.hc-op{font:700 11px/1.2 "Microsoft YaHei",sans-serif;color:#ffcf9a;opacity:.9;}',
      '.hc-goal{font:600 12px/1.45 "Microsoft YaHei",sans-serif;color:#e6d8c8;margin-top:3px;}',
      '.hc-bars{display:flex;gap:14px;margin-top:5px;flex-wrap:wrap;align-items:center;}',
      '.hc-bar{display:flex;align-items:center;gap:6px;min-width:190px;flex:1;}',
      '.hc-bar-label{font:700 11px/1.2 "Microsoft YaHei",sans-serif;color:#d8c6b4;white-space:nowrap;}',
      '.hc-bar-track{position:relative;flex:1;height:9px;background:rgba(255,255,255,.11);border-radius:2px;overflow:hidden;min-width:70px;border:1px solid rgba(255,255,255,.1);}',
      '.hc-bar-fill{position:absolute;left:0;top:0;bottom:0;width:100%;background:linear-gradient(90deg,#ff8a4a,#ffd27a);transition:width .15s linear;}',
      '.hc-bar-val{font:700 11px/1.2 Consolas,monospace;color:#fff0d5;white-space:nowrap;min-width:44px;text-align:right;}',
      '.hc-pips{display:flex;align-items:center;gap:4px;margin-left:2px;}',
      '.hc-pip{width:12px;height:12px;border-radius:50%;border:1px solid rgba(255,180,110,.55);background:rgba(255,255,255,.06);display:inline-block;}',
      '.hc-pip.on{background:radial-gradient(circle at 35% 35%,#fff3c4,#ff9a4a);box-shadow:0 0 8px rgba(255,170,90,.65);}',
      '.hc-hint{font:500 11px/1.4 "Microsoft YaHei",sans-serif;color:#cdbfb2;margin-top:4px;}',
      '.hc-actions{display:flex;flex-direction:column;justify-content:center;gap:5px;flex:0 0 88px;pointer-events:auto;}',
      '.hc-btn{appearance:none;-webkit-appearance:none;border:1px solid rgba(255,170,110,.48);background:rgba(32,20,24,.88);color:#ffe8cf;border-radius:6px;padding:5px 7px;font:700 11px/1.2 "Microsoft YaHei",sans-serif;cursor:pointer;letter-spacing:.04em;}',
      '.hc-btn:hover{background:rgba(92,48,36,.95);}',
      '.hc-btn.pri{background:linear-gradient(135deg,#c24e3b,#ff9a4a);color:#1b0c09;border-color:#ffbf86;}',
      '#hcBanner{position:fixed;left:50%;top:35%;transform:translate(-50%,-50%);z-index:62;display:none;pointer-events:none;text-align:center;min-width:320px;max-width:82vw;padding:12px 30px 13px;background:linear-gradient(180deg,rgba(12,8,14,.94),rgba(16,9,12,.86));border-top:2px solid #ffb36a;border-bottom:2px solid rgba(255,170,110,.45);box-shadow:0 12px 42px rgba(0,0,0,.6);font-family:"Microsoft YaHei","PingFang SC",sans-serif;}',
      '#hcBanner.hc-on{display:block;animation:hcBanIn .18s ease-out both;}',
      '@keyframes hcBanIn{from{opacity:0;transform:translate(-50%,-50%) scale(.94)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}',
      '#hcBanner .t{font:900 25px/1.25 "Microsoft YaHei",sans-serif;color:#ffd9a8;letter-spacing:.08em;text-shadow:0 2px 12px rgba(255,120,70,.35);}',
      '#hcBanner .s{font:600 13px/1.5 "Microsoft YaHei",sans-serif;color:#eedbcf;margin-top:4px;letter-spacing:.02em;}',
      '#hcPrompt{position:fixed;left:50%;bottom:132px;transform:translateX(-50%);z-index:61;display:none;pointer-events:none;text-align:center;padding:8px 22px 9px;background:rgba(12,8,12,.88);border:1px solid rgba(255,190,120,.55);border-radius:8px;box-shadow:0 8px 26px rgba(0,0,0,.45);font-family:"Microsoft YaHei","PingFang SC",sans-serif;max-width:84vw;}',
      '#hcPrompt.hc-on{display:block;}',
      '#hcPrompt .t{font:900 17px/1.25 "Microsoft YaHei",sans-serif;color:#ffe0a8;letter-spacing:.04em;}',
      '#hcPrompt .s{font:600 12px/1.4 "Microsoft YaHei",sans-serif;color:#e7d8c8;margin-top:2px;}',
      '#hcResult{position:fixed;left:0;top:0;right:0;bottom:0;z-index:9000;display:none;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 42%,rgba(28,14,18,.82),rgba(4,3,7,.94));font-family:"Microsoft YaHei","PingFang SC",sans-serif;}',
      '#hcResult.hc-on{display:flex;}',
      '#hcResult .card{width:min(560px,88vw);box-sizing:border-box;padding:24px 28px 22px;background:linear-gradient(180deg,rgba(20,14,22,.97),rgba(10,8,14,.97));border:1px solid rgba(255,176,112,.5);border-top:4px solid #ff9a5a;border-radius:12px;box-shadow:0 24px 80px rgba(0,0,0,.75);text-align:center;color:#f5eadf;}',
      '#hcResult.lose .card{border-color:rgba(255,110,100,.55);border-top-color:#ff5a4a;}',
      '#hcResult .k{font:700 11px/1.2 Consolas,monospace;letter-spacing:.32em;color:#ffb36a;}',
      '#hcResult.lose .k{color:#ff7a6a;}',
      '#hcResult .t{font:900 34px/1.28 "Microsoft YaHei",sans-serif;color:#fff2db;letter-spacing:.1em;margin-top:8px;text-shadow:0 3px 18px rgba(255,130,70,.3);}',
      '#hcResult.lose .t{color:#ffd7cf;text-shadow:0 3px 18px rgba(255,80,70,.32);}',
      '#hcResult .sub{font:600 13px/1.6 "Microsoft YaHei",sans-serif;color:#e6d4c2;margin-top:8px;}',
      '#hcResult .stats{display:grid;grid-template-columns:1fr 1fr;gap:6px 18px;margin:15px auto 0;max-width:430px;text-align:left;font:600 12px/1.5 "Microsoft YaHei",sans-serif;color:#d9c7b6;}',
      '#hcResult .stats b{color:#ffe0b0;font-family:Consolas,monospace;}',
      '#hcResult .acts{display:flex;gap:10px;justify-content:center;margin-top:18px;flex-wrap:wrap;}',
      '#hcResult .hc-btn{font-size:14px;padding:10px 22px;border-radius:8px;letter-spacing:.08em;}',
      '#hcResult .hc-btn.ghost{background:rgba(20,14,20,.9);color:#ecd4bd;}',
      '#hcPauseBox{display:none;flex-direction:column;gap:8px;width:100%;}',
      '#hcPauseBox .hcp-k{font:700 10px/1.2 Consolas,monospace;letter-spacing:.24em;color:#ffb36a;}',
      '#hcPauseBox .hcp-t{font:900 18px/1.3 "Microsoft YaHei",sans-serif;color:#fff0dc;}',
      '#hcPauseBox .hcp-g{font:600 12px/1.55 "Microsoft YaHei",sans-serif;color:#e3d1be;background:rgba(255,150,90,.08);border-left:3px solid #ff9a5a;padding:7px 10px;border-radius:4px;margin-bottom:2px;}',
      '#hcPauseBox .hc-btn{font-size:13px;padding:10px 12px;width:100%;text-align:left;border-radius:7px;}',
      '.hc-card-obj{position:absolute;left:2.8%;bottom:6%;z-index:10;width:34%;min-width:280px;max-width:430px;box-sizing:border-box;padding:11px 14px 12px;background:linear-gradient(180deg,rgba(14,9,14,.93),rgba(8,6,11,.9));border:1px solid rgba(255,170,105,.42);border-left:4px solid #ff8a4a;border-radius:8px;font-family:"Microsoft YaHei","PingFang SC",sans-serif;color:#f2e4d5;box-shadow:0 10px 30px rgba(0,0,0,.5);}',
      '.hc-card-obj .k{font:700 10px/1.2 Consolas,monospace;letter-spacing:.18em;color:#ffb36a;}',
      '.hc-card-obj .t{font:900 15px/1.3 "Microsoft YaHei",sans-serif;color:#fff0db;margin-top:3px;}',
      '.hc-card-obj .m{font:600 12px/1.55 "Microsoft YaHei",sans-serif;color:#ecdccc;margin-top:4px;}',
      '.hc-card-obj .f{font:600 11px/1.5 "Microsoft YaHei",sans-serif;color:#ff9a88;margin-top:4px;}',
      '.hc-card-obj .h{font:500 11px/1.5 "Microsoft YaHei",sans-serif;color:#bda998;margin-top:5px;border-top:1px dashed rgba(255,170,110,.25);padding-top:5px;}'
    ].join('\n');
    // ---- 画布锚定 + 手机横屏 / 矮屏紧凑适配（后置规则覆盖上面的桌面尺寸） ----
    st.textContent += '\n' + [
      '#hcHud{left:var(--hc-cv-center,50%) !important;top:calc(var(--hc-cv-top,0px) + 88px) !important;width:calc(var(--hc-cv-width,100vw) - 36px) !important;max-width:780px !important;transform:translateX(-50%) !important;}',
      '@media (max-width:900px), (max-height:520px), (pointer:coarse){',
      '  #hcHud{top:calc(var(--hc-cv-top,0px) + 54px) !important;width:calc(var(--hc-cv-width,100vw) - 10px) !important;max-width:none !important;padding:4px 6px 5px 8px !important;border-left-width:3px !important;border-radius:6px !important;gap:4px !important;}',
      '  #hcHud .hc-main{min-width:0 !important;}',
      '  #hcHud .hc-kicker{font-size:7.5px !important;letter-spacing:.06em !important;line-height:1.1 !important;}',
      '  #hcHud .hc-titlerow{gap:5px !important;margin-top:1px !important;flex-wrap:nowrap !important;overflow:hidden !important;}',
      '  #hcHud .hc-title{font-size:14px !important;line-height:1.15 !important;white-space:nowrap !important;}',
      '  #hcHud .hc-op{font-size:9px !important;white-space:nowrap !important;}',
      '  #hcHud .hc-goal{font-size:10px !important;line-height:1.3 !important;margin-top:1px !important;white-space:nowrap !important;overflow:hidden !important;text-overflow:ellipsis !important;}',
      '  #hcHud .hc-bars{gap:6px !important;margin-top:2px !important;flex-wrap:nowrap !important;}',
      '  #hcHud .hc-bar{min-width:0 !important;gap:3px !important;flex:1 1 0 !important;}',
      '  #hcHud .hc-bar-label{font-size:9px !important;}',
      '  #hcHud .hc-bar-track{height:6px !important;min-width:24px !important;}',
      '  #hcHud .hc-bar-fill{border-radius:1px !important;}',
      '  #hcHud .hc-bar-val{font-size:9px !important;min-width:24px !important;}',
      '  #hcHud .hc-pips{display:none !important;}',
      '  #hcHud .hc-hint{display:none !important;}',
      '  #hcHud .hc-actions{flex:0 0 46px !important;gap:3px !important;}',
      '  #hcHud .hc-btn{font-size:9px !important;line-height:1.1 !important;padding:4px 2px !important;border-radius:4px !important;white-space:nowrap !important;letter-spacing:0 !important;}',
      '  #hcBanner{top:43% !important;min-width:0 !important;width:max-content !important;max-width:76vw !important;padding:6px 13px 7px !important;}',
      '  #hcBanner .t{font-size:16px !important;line-height:1.2 !important;letter-spacing:.04em !important;}',
      '  #hcBanner .s{font-size:10px !important;line-height:1.35 !important;margin-top:2px !important;}',
      '  #hcPrompt{bottom:8px !important;max-width:46vw !important;padding:4px 10px 5px !important;border-radius:6px !important;}',
      '  #hcPrompt .t{font-size:12px !important;line-height:1.2 !important;letter-spacing:.02em !important;}',
      '  #hcPrompt .s{font-size:9.5px !important;line-height:1.3 !important;margin-top:1px !important;}',
      '  #hcResult{align-items:center !important;justify-content:center !important;}',
      '  #hcResult .card{width:88vw !important;max-width:520px !important;max-height:92vh !important;overflow:auto !important;padding:12px 14px 12px !important;border-radius:9px !important;}',
      '  #hcResult .k{font-size:9px !important;letter-spacing:.2em !important;}',
      '  #hcResult .t{font-size:22px !important;margin-top:4px !important;letter-spacing:.06em !important;}',
      '  #hcResult .sub{font-size:11px !important;line-height:1.45 !important;margin-top:4px !important;}',
      '  #hcResult .stats{gap:3px 10px !important;margin-top:8px !important;font-size:10px !important;line-height:1.35 !important;max-width:100% !important;}',
      '  #hcResult .acts{margin-top:10px !important;gap:6px !important;}',
      '  #hcResult .hc-btn{font-size:12px !important;padding:7px 14px !important;letter-spacing:.04em !important;}',
      '  #hcPauseBox{gap:5px !important;}',
      '  #hcPauseBox .hcp-t{font-size:15px !important;}',
      '  #hcPauseBox .hcp-g{font-size:11px !important;padding:5px 7px !important;}',
      '  #hcPauseBox .hc-btn{font-size:12px !important;padding:7px 9px !important;}',
      '  .hc-card-obj{left:8px !important;bottom:62px !important;width:44% !important;min-width:0 !important;max-width:none !important;padding:6px 8px !important;}',
      '  .hc-card-obj .k{font-size:8px !important;letter-spacing:.08em !important;}',
      '  .hc-card-obj .t{font-size:12px !important;margin-top:1px !important;}',
      '  .hc-card-obj .m{font-size:10px !important;line-height:1.35 !important;margin-top:2px !important;}',
      '  .hc-card-obj .f{font-size:9px !important;line-height:1.3 !important;margin-top:2px !important;}',
      '  .hc-card-obj .h{display:none !important;}',
      '}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function ensureDom() {
    injectStyle();
    if (!D.cv) {
      D.cv = $('hcCv');
      if (!D.cv) {
        D.cv = document.createElement('canvas'); D.cv.id = 'hcCv'; D.cv.width = WCD; D.cv.height = HCD;
        document.body.appendChild(D.cv);
      }
      D.ctx = D.cv.getContext('2d');
    }
    if (!D.hud) {
      D.hud = $('hcHud');
      if (!D.hud) {
        D.hud = document.createElement('div'); D.hud.id = 'hcHud';
        D.hud.innerHTML =
          '<div class="hc-main">' +
            '<div class="hc-kicker" id="hcKicker"></div>' +
            '<div class="hc-titlerow"><div class="hc-title" id="hcTitle"></div><div class="hc-op" id="hcOp"></div></div>' +
            '<div class="hc-goal" id="hcGoal"></div>' +
            '<div class="hc-bars">' +
              '<div class="hc-bar"><span class="hc-bar-label" id="hcBar1Label"></span><div class="hc-bar-track"><div class="hc-bar-fill" id="hcBar1Fill"></div></div><span class="hc-bar-val" id="hcBar1Val"></span></div>' +
              '<div class="hc-bar"><span class="hc-bar-label" id="hcBar2Label"></span><div class="hc-bar-track"><div class="hc-bar-fill" id="hcBar2Fill"></div></div><span class="hc-bar-val" id="hcBar2Val"></span><span class="hc-pips" id="hcPips"></span></div>' +
            '</div>' +
            '<div class="hc-hint" id="hcHint"></div>' +
          '</div>' +
          '<div class="hc-actions"><button type="button" class="hc-btn" id="hcPauseBtn">暂停 ESC</button><button type="button" class="hc-btn" id="hcLeaveBtn">返回章节</button></div>';
        document.body.appendChild(D.hud);
        $('hcPauseBtn').addEventListener('click', function () { if (H.active) { try { if (typeof setPaused === 'function') setPaused(true); } catch (e) {} } });
        $('hcLeaveBtn').addEventListener('click', function () { if (H.active || H.resultShown) leaveToChapter(); });
      }
      ['Kicker','Title','Op','Goal','Bar1Label','Bar1Fill','Bar1Val','Bar2Label','Bar2Fill','Bar2Val','Hint','Pips'].forEach(function (k) { D.els[k] = $('hc' + k); });
    }
    if (!D.banner) {
      D.banner = $('hcBanner');
      if (!D.banner) {
        D.banner = document.createElement('div'); D.banner.id = 'hcBanner';
        D.banner.innerHTML = '<div class="t"></div><div class="s"></div>'; document.body.appendChild(D.banner);
      }
    }
    if (!D.prompt) {
      D.prompt = $('hcPrompt');
      if (!D.prompt) {
        D.prompt = document.createElement('div'); D.prompt.id = 'hcPrompt';
        D.prompt.innerHTML = '<div class="t"></div><div class="s"></div>'; document.body.appendChild(D.prompt);
      }
    }
    if (!D.result) {
      D.result = $('hcResult');
      if (!D.result) {
        D.result = document.createElement('div'); D.result.id = 'hcResult';
        D.result.innerHTML =
          '<div class="card"><div class="k" id="hcResKicker"></div><div class="t" id="hcResTitle"></div><div class="sub" id="hcResSub"></div>' +
          '<div class="stats" id="hcResStats"></div>' +
          '<div class="acts"><button type="button" class="hc-btn pri" id="hcResPrimary"></button><button type="button" class="hc-btn ghost" id="hcResSecondary">返回章节页</button></div></div>';
        document.body.appendChild(D.result);
        $('hcResPrimary').addEventListener('click', onResultPrimary);
        $('hcResSecondary').addEventListener('click', function () { H.pending = null; hideResult(); leaveToChapter(); });
      }
    }
    if (!D.pauseBox) {
      var pm = document.querySelector('#pausePanel .pause-menu');
      if (pm && !$('hcPauseBox')) {
        D.pauseBox = document.createElement('div'); D.pauseBox.id = 'hcPauseBox';
        D.pauseBox.innerHTML =
          '<div class="hcp-k">HORDE COMBAT · PAUSED</div><div class="hcp-t" id="hcPauseTitle">涩谷尸潮</div><div class="hcp-g" id="hcPauseGoal"></div>' +
          '<button type="button" class="hc-btn pri" id="hcPauseResume">继 续 战 斗 →</button>' +
          '<button type="button" class="hc-btn" id="hcPauseRetry">重 新 挑 战 本 场</button>' +
          '<button type="button" class="hc-btn" id="hcPauseLeave">返 回 章 节 页</button>';
        var foot = pm.querySelector('.pause-foot');
        if (foot) pm.insertBefore(D.pauseBox, foot); else pm.appendChild(D.pauseBox);
        $('hcPauseResume').addEventListener('click', function () { try { if (typeof resumeBattle === 'function') resumeBattle(); else if (typeof setPaused === 'function') setPaused(false); } catch (e) {} });
        $('hcPauseRetry').addEventListener('click', function () { restartStage(); });
        $('hcPauseLeave').addEventListener('click', function () { H.pending = null; hideResult(); leaveToChapter(); });
      } else { D.pauseBox = $('hcPauseBox'); }
    }
  }

  function showHud(def) {
    ensureDom(); if (!D.hud) return;
    D.hud.classList.add('hc-on');
    if (D.els.Kicker) D.els.Kicker.textContent = def.kicker;
    if (D.els.Title) D.els.Title.textContent = def.name;
    if (D.els.Op) D.els.Op.textContent = '操作：' + def.operator;
    if (D.els.Goal) D.els.Goal.textContent = def.objective;
    if (D.cv) D.cv.style.display = 'block';
    resizeCanvas();
  }
  function hideHud() {
    if (D.hud) D.hud.classList.remove('hc-on');
    if (D.banner) D.banner.classList.remove('hc-on');
    if (D.prompt) D.prompt.classList.remove('hc-on');
    if (D.cv) { D.cv.style.display = 'none'; if (D.ctx) D.ctx.clearRect(0, 0, WCD, HCD); }
    restorePauseCols();
  }
  function resizeCanvas() {
    if (!D.cv) return;
    var c = $('cv'); if (!c) return;
    var r = c.getBoundingClientRect();
    if (!r.width || !r.height) return;
    D.cv.style.left = r.left + 'px'; D.cv.style.top = r.top + 'px';
    D.cv.style.width = r.width + 'px'; D.cv.style.height = r.height + 'px';
    // 手机/窄屏：HUD 跟着实际画布位置和宽度走，不再用视口固定宽度压住战场
    try {
      var de = document.documentElement.style;
      de.setProperty('--hc-cv-left', r.left + 'px');
      de.setProperty('--hc-cv-top', r.top + 'px');
      de.setProperty('--hc-cv-width', r.width + 'px');
      de.setProperty('--hc-cv-center', (r.left + r.width / 2) + 'px');
    } catch (e) {}
  }
  function restorePauseCols() {
    var ps = $('pauseStory'), pb = $('pauseBrawl');
    if (ps) ps.style.display = '';
    if (pb) pb.style.display = '';
    if (D.pauseBox) D.pauseBox.style.display = 'none';
    H.pauseSwapped = false;
  }
  function isPausedNow() {
    var panel = $('pausePanel');
    var p = false; try { p = (typeof paused !== 'undefined' && paused); } catch (e) {}
    if (panel) { try { var cs = getComputedStyle(panel); if (cs.display === 'flex') p = true; } catch (e) {} }
    return p;
  }
  function syncPauseUI() {
    var panel = $('pausePanel'); if (!panel) return;
    var shown = false; try { shown = getComputedStyle(panel).display !== 'none'; } catch (e) {}
    if (H.active && shown) {
      var ps = $('pauseStory'), pb = $('pauseBrawl');
      if (ps && ps.style.display !== 'none') ps.style.display = 'none';
      if (pb && pb.style.display !== 'none') pb.style.display = 'none';
      if (D.pauseBox) {
        D.pauseBox.style.display = 'flex';
        var t = $('hcPauseTitle'), g = $('hcPauseGoal');
        if (t && H.def) t.textContent = H.def.name + ' · ' + H.def.operator;
        if (g && H.def) g.textContent = '作战目标：' + H.def.objective + '　失败条件：' + H.def.fail;
      }
      H.pauseSwapped = true;
    } else if (H.pauseSwapped) { restorePauseCols(); }
  }

  /* ============================================================
     四、通用提示 / 粒子 / 音效
     ============================================================ */
  function sfxTry(name, arg) {
    try { if (typeof sfx !== 'undefined' && sfx && typeof sfx[name] === 'function') sfx[name](arg); } catch (e) {}
  }
  function flashScreen(color, alpha) { try { if (typeof doFlash === 'function') doFlash(color, alpha); } catch (e) {} }
  function shake(n) { try { if (typeof doShake === 'function') doShake(n); } catch (e) {} }
  function showBanner(title, sub, color, dur) {
    H.banner.title = title || ''; H.banner.sub = sub || ''; H.banner.color = color || '#ffb36a'; H.banner.t = dur || 1.5; H.banner.dur = dur || 1.5;
  }
  function setPrompt(t, s) { H.promptText = t || ''; H.promptSub = s || ''; }
  function addBurst(wx, wy, color, count, speed) {
    count = Math.min(count || 8, 18); if (H.particles.length > 90) return;
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2, sp = (speed || 120) * rnd(.3, 1);
      H.particles.push({ x: wx, y: wy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: rnd(.28, .6), max: .6, color: color || '#ffb36a', size: rnd(1.6, 3.8) });
    }
  }
  function addFloat(wx, wy, text, color) {
    if (H.floats.length > 18) H.floats.shift();
    H.floats.push({ x: wx, y: wy, text: text, color: color || '#ffe0a8', life: 0.85, max: 0.85 });
  }
  function updateFx(dt) {
    var i;
    for (i = H.particles.length - 1; i >= 0; i--) {
      var p = H.particles[i]; p.life -= dt; if (p.life <= 0) { H.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 360 * dt; p.vx *= .98;
    }
    for (i = H.floats.length - 1; i >= 0; i--) {
      var f = H.floats[i]; f.life -= dt; if (f.life <= 0) { H.floats.splice(i, 1); continue; }
      f.y -= 42 * dt;
    }
  }

  /* ============================================================
     五、战斗开始 / 清理 / 结算
     ============================================================ */
  function stageFromCfg(cfg) {
    if (!cfg) return null;
    if (cfg.map === 'horde-1' || (cfg.map === 'shibuya-1' && cfg.my === 'nobara')) return 'battle1';
    if (cfg.map === 'horde-2' || (cfg.map === 'shibuya-2' && cfg.my === 'higuruma')) return 'battle2';
    if (cfg.map === 'horde-3') return 'battle3';
    if (cfg.map === 'horde-4') return 'battle4';
    if (cfg.map === 'shibuya-3' && cfg.my === 'yuji') return (cfg.aiKey && cfg.aiKey !== 'megumi') ? 'battle4' : 'battle3';
    return null;
  }

  function resetStateForBattle(stageId) {
    var def = STAGES[stageId];
    H.token++;
    H.stageId = stageId; H.def = def; H.A = null; H.B = null; H.prevCd = null;
    H.started = false; H.elapsed = 0; H.enemies = []; H.nextEid = 1; H.particles = []; H.floats = [];
    H.waveIndex = -1; H.waveActive = false; H.waveDelay = 0; H.spawnQueue = []; H.spawnTimer = 0; H.waveTotal = 3; H.waveWeak = false;
    H.rescue = 100; H.barrier = 2; H.defense = 100; H.kills = 0; H.breaches = 0;
    H.boss = null; H.loop = null; H.supportLog = [];
    H.finishing = false; H.finishWin = false; H.finishAt = 0; H.finishReason = ''; H.requestedWin = null;
    H.baseEndRequested = false; H.baseEnded = false; H.pending = null; H.resultShown = false; H.lastResult = null;
    H.banner = { title: '', sub: '', color: '#ffb36a', t: 0, dur: 0 };
    H.promptText = ''; H.promptSub = ''; H.errors = [];
  }

  function cleanupRuntime() {
    if (H.raf) { try { global.cancelAnimationFrame(H.raf); } catch (e) {} H.raf = 0; }
    H.active = false; H.started = false;
    H.enemies = []; H.particles = []; H.floats = []; H.spawnQueue = [];
    H.prevCd = null; H.finishing = false; H.finishAt = 0;
    H.promptText = ''; H.promptSub = ''; H.banner.t = 0;
    try { if (typeof HY_DUEL !== 'undefined') { HY_DUEL.hideFoe = false; HY_DUEL.foeLabel = ''; } } catch (e) {}
    hideHud();
  }

  function startHordeBattle(stageId, cfg, orig) {
    cleanupRuntime(); hideResult();
    ensureDom();
    resetStateForBattle(stageId);
    H.active = true;
    var token = H.token;
    var originalOnEnd = cfg.onEnd;
    var wrapped = {};
    for (var k in cfg) { if (Object.prototype.hasOwnProperty.call(cfg, k)) wrapped[k] = cfg[k]; }
    wrapped.onEnd = function (rawWin) { onBaseEnd(token, rawWin, originalOnEnd); };
    var ret;
    try { ret = orig.call(global, wrapped); } catch (e) { H.errors.push('start:' + e); cleanupRuntime(); throw e; }
    H.A = (typeof A !== 'undefined') ? A : null; H.B = (typeof B !== 'undefined') ? B : null;
    H.center = (typeof HY_DUEL !== 'undefined' && HY_DUEL.wide) ? HY_DUEL.wide / 2 : W / 2;
    H.zoneL = H.center - 320; H.zoneR = H.center + 324;
    if (H.def.hiddenBoss) {
      try { HY_DUEL.hideFoe = true; HY_DUEL.foeLabel = ''; } catch (e) {}
      if (H.B) { H.B.x = (HY_DUEL.wide || W) + 2000; H.B.y = (typeof GROUND !== 'undefined' ? GROUND : 470); H.B.onGround = true; H.B.hp = H.B.maxHp = H.B.maxHpBase = 99999999; H.B.stun = 999999; H.B.aiTimer = 999999; }
    } else {
      try { HY_DUEL.hideFoe = false; HY_DUEL.foeLabel = (global.ShibuyaHordeStory && ShibuyaHordeStory.NODES[stageId] && ShibuyaHordeStory.NODES[stageId].foeName) || '真人'; } catch (e) {}
      if (H.B) { var hp = H.def.bossHp || 2600; H.B.maxHpBase = hp; H.B.maxHp = hp; H.B.hp = hp; H.B.aiTimer = 999999; H.B.stun = 0; }
    }
    showHud(H.def);
    H.lastTs = 0;
    try { H.raf = global.requestAnimationFrame(loop); } catch (e) { H.raf = 0; }
    return ret;
  }

  function loop(ts) {
    if (!H.active) return;
    H.raf = global.requestAnimationFrame(loop);
    var dt = H.lastTs ? Math.min(.05, (ts - H.lastTs) / 1000) : 0;
    H.lastTs = ts;
    syncPauseUI();
    var paused = isPausedNow();
    if (H.banner.t > 0 && !paused) H.banner.t -= dt;
    if (!paused) updateFx(dt);
    try {
      if (H.started && !H.baseEnded && !paused) {
        if (H.finishing) {
          H.finishAt -= dt;
          if (H.finishAt <= 0 && !H.baseEndRequested) doBaseEnd(H.finishWin);
        } else if (typeof state !== 'undefined' && state === 'play' && HY_DUEL && HY_DUEL.on) {
          update(dt * H.timeScale);
        }
      } else if (!H.started && !paused && typeof state !== 'undefined' && state === 'play') {
        if (HY_DUEL && HY_DUEL.on && typeof BRAWL !== 'undefined' && BRAWL.phase === 'fight') startStage();
      }
    } catch (e) { H.errors.push('loop:' + e); }
    try { draw(); } catch (e) { /* 绘制异常不拖垮主循环 */ }
    try { updateHud(); } catch (e) {}
  }

  function startStage() {
    if (H.started) return;
    H.started = true; H.elapsed = 0; H.prevCd = snapshotCds();
    H.enemies = []; H.spawnQueue = []; H.waveActive = false; H.waveIndex = -1;
    if (H.stageId === 'battle1') {
      H.gateX = H.center - 270; H.zoneL = H.center - 330; H.zoneR = H.center + 320;
      H.rescue = 100; H.barrier = 2; H.waveDelay = 0.9;
      showBanner('十字路口救援', '清空三波改造体 · 别让它们越过撤离通道', '#ffb36a', 2.1);
    } else if (H.stageId === 'battle2') {
      H.defX = H.center - 236; H.zoneL = H.center - 300; H.zoneR = H.center + 320;
      H.defense = 100; H.waveDelay = 0.9; H.waveWeak = false;
      showBanner('地下防线', '守住防线耐久 · 撑过三波尸潮', '#ffd76a', 2.1);
    } else if (H.stageId === 'battle3') {
      H.zoneL = H.center - 330; H.zoneR = H.center + 326;
      H.boss = { mode: 'idle', timer: 2.1, tele: '', teleT: 0, teleDur: 1.35, zoneX: H.center, zoneR: 112, counterT: 0, phase2: false, counters: 0, addTimer: 4.6, attackCount: 0, baseTele: 1.35 };
      showBanner('真人 · 万尸夜行', '看预警：横扫跳起，穿刺离开红圈；躲开后抓住反击窗口！', '#ff7a6a', 2.6);
    } else if (H.stageId === 'battle4') {
      H.zoneL = H.center - 360; H.zoneR = H.center + 340;
      H.loop = { state: 'intro', t: 1.35, finishers: 0, need: 3, hazard: null, hazardT: 2.2, regenAcc: 0, coreDur: 6.0, supportIdx: 0, supportCount: 0, introDone: false };
      if (H.B) { H.B.x = H.center + 150; H.B.hp = H.B.maxHp = H.B.maxHpBase = H.def.bossHp || 6000; }
      showBanner('万尸归一 · 终结循环', '打断恢复 → 暴露核心 → 队友支援 → 按 J 打出黑闪终结（共 3 轮）', '#ffb36a', 2.9);
    }
  }

  function snapshotCds() {
    var a = H.A || (typeof A !== 'undefined' ? A : null); if (!a || !a.cds) return null;
    return { q: a.cds.q || 0, e: a.cds.e || 0, f: a.cds.f || 0, r: a.cds.r || 0, atk: a.cds.atk || 0 };
  }
  function cdChanged(prev, now) {
    if (!prev || !now) return false;
    var keys = ['atk', 'q', 'e', 'f', 'r'];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], p = prev[k] || 0, n = now[k] || 0;
      if (n > p + 1.2 && n >= 3) return k;
    }
    return false;
  }

  /* ============================================================
     六、玩家攻击判定 / 敌人操作
     ============================================================ */
  function getA() { return (typeof A !== 'undefined') ? A : null; }
  function getB() { return (typeof B !== 'undefined') ? B : null; }

  function handleCasts() {
    var now = snapshotCds(); if (!now) return;
    var changed;
    // 一帧内可能连按多个键：逐槽比较，全部处理
    var keys = ['r', 'f', 'e', 'q', 'atk'];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], p = H.prevCd ? (H.prevCd[k] || 0) : (now[k] || 0), n = now[k] || 0;
      if (H.prevCd && n > p + 1.2 && n >= 3) handlePlayerCast(k);
      else if (H.prevCd && k === 'atk' && p <= 2 && n >= 4) handlePlayerCast(k);
    }
    H.prevCd = now;
  }

  function handlePlayerCast(slot) {
    if (H.finishing || H.baseEnded) return;
    var a = H.A || getA(), b = H.B || getB(); if (!a) return;
    var dir = a.facing || 1;
    var wx = a.x, gy = (typeof GROUND !== 'undefined' ? GROUND : 470);

    // —— 第四战特殊交互 ——
    if (H.stageId === 'battle4' && H.loop && b) {
      var d4 = Math.abs(b.x - a.x);
      if (H.loop.state === 'regen' && !H.loop.coreLocked) {
        if (d4 <= 540) { interruptBoss(); }
      } else if (H.loop.state === 'core') {
        if (slot === 'atk') {
          if (d4 <= 270) { finisherSuccess(); return; }
          else { showBanner('距离太远', '靠近核心再按 J 打出黑闪终结！', '#ffb36a', 0.9); }
        } else {
          // 其他技能只打普通伤害，不算终结
          addFloat(b.x, b.y - b.h - 22, '要用黑闪（J）终结！', '#ffd0a0');
        }
      }
    }
    // —— 第三战反击窗口 ——
    if (H.stageId === 'battle3' && H.boss && b) {
      var rangeMap = { atk: 200, q: 470, e: 320, f: 250, r: 470 };
      if (H.boss.mode === 'recover' && Math.abs(b.x - a.x) <= (rangeMap[slot] || 220)) { bossCounter(); }
    }

    // —— 对尸潮小怪的技能命中（四战通用，第三战打杂兵也生效） ——
    if (!H.enemies.length) return;
    var dmg = 0, maxTargets = 1, rangeMin = -9999, rangeMax = 9999, stun = 0, knock = 0, radius = 0;
    if (slot === 'atk') { dmg = (a.key === 'higuruma') ? 38 : (a.key === 'yuji' ? 46 : 44); maxTargets = 2; rangeMin = -24; rangeMax = 174; }
    else if (slot === 'q') { dmg = (a.key === 'higuruma') ? 42 : (a.key === 'yuji' ? 40 : 34); maxTargets = 3; rangeMin = -60; rangeMax = 460; }
    else if (slot === 'e') { dmg = (a.key === 'higuruma') ? 62 : (a.key === 'yuji' ? 58 : 56); maxTargets = 4; radius = 236; stun = 0.9; }
    else if (slot === 'f') { dmg = (a.key === 'higuruma') ? 95 : (a.key === 'yuji' ? 92 : 88); maxTargets = 5; radius = 242; knock = 44; stun = 1.1; }
    else if (slot === 'r') { dmg = (a.key === 'higuruma') ? 132 : (a.key === 'yuji' ? 128 : 120); maxTargets = 8; rangeMin = -9999; rangeMax = 9999; }
    if (!dmg) return;
    var cands = [];
    for (var i = 0; i < H.enemies.length; i++) {
      var e = H.enemies[i]; if (e.dead) continue;
      var dx = e.x - wx, adx = Math.abs(dx);
      var ok = false;
      if (slot === 'e' || slot === 'f') ok = adx <= radius;
      else if (slot === 'r') ok = true;
      else { var rel = dx * dir; ok = rel >= rangeMin && rel <= rangeMax; }
      if (ok) { e._sort = adx; cands.push(e); }
    }
    cands.sort(function (p, q) { return p._sort - q._sort; });
    var hitCount = 0;
    for (var j = 0; j < cands.length && j < maxTargets; j++) {
      var en = cands[j]; if (en.dead) continue;
      damageEnemy(en, dmg, { stun: stun, knock: (knock ? dir * knock : 0) });
      if (yijiInRange(en, a)) hitCount++;
    }
    if (cands.length) { sfxTry('melee'); }
  }
  function yijiInRange(e, a) { return e && a && Math.abs(e.x - a.x) < 600 && Math.abs(e.y - a.y) < 200; }

  function spawnEnemy(kind, spawnX, hpScale, speedScale) {
    var def = KINDS[kind] || KINDS.zombie;
    var hp = Math.round(def.hp * (hpScale || 1));
    var e = { id: H.nextEid++, kind: kind, x: spawnX, y: (typeof GROUND !== 'undefined' ? GROUND : 470), hp: hp, maxHp: hp, speed: def.speed * (speedScale || 1) * rnd(.92, 1.08), dmg: def.dmg, size: def.size, state: 'walk', stun: 0, flash: 0, attackT: rnd(.4, 1.0), walk: Math.random() * 6, dead: false };
    H.enemies.push(e);
    return e;
  }
  function killEnemy(e, silent) {
    if (!e || e.dead) return;
    e.dead = true; H.kills++;
    addBurst(e.x, e.y - 26, (KINDS[e.kind] && KINDS[e.kind].color) || '#ffb36a', 8, 110);
    if (!silent) addFloat(e.x, e.y - 46, '祓除', '#ffe0a8');
    sfxTry('enemySlash');
  }
  function damageEnemy(e, dmg, opts) {
    if (!e || e.dead) return;
    opts = opts || {};
    e.hp -= dmg; e.flash = 0.14;
    if (opts.stun) e.stun = Math.max(e.stun || 0, opts.stun);
    if (opts.knock) e.x += opts.knock;
    addFloat(e.x, e.y - 42, '-' + Math.round(dmg), '#ffd8a0');
    addBurst(e.x, e.y - 24, '#ffcf8a', 3, 80);
    if (e.hp <= 0) killEnemy(e);
  }
  function damageAllOnField(dmg, stun) {
    for (var i = 0; i < H.enemies.length; i++) { if (!H.enemies[i].dead) damageEnemy(H.enemies[i], dmg, { stun: stun || 0 }); }
  }
  function enemiesAlive() { var n = 0; for (var i = 0; i < H.enemies.length; i++) if (!H.enemies[i].dead) n++; return n; }

  function beginWave(n) {
    var list = WAVES[H.stageId] && WAVES[H.stageId][n];
    if (!list) return;
    H.waveIndex = n; H.waveActive = true; H.spawnQueue = list.slice(); H.spawnTimer = 0.15;
    var titles = ['第一波 · 试探', '第二波 · 疾走体', '第三波 · 改造巨体'];
    var subs = H.stageId === 'battle1' ? '清掉它们，别让它们接近撤离通道！' : '守住防线，别让任何一只越过日车！';
    showBanner(titles[n] || ('第 ' + (n + 1) + ' 波'), subs, '#ffb36a', 1.45);
    // 第二战第三波：钉崎 + 乙骨的支援（实际效果：削弱本波敌人 / 修复防线）
    if (H.stageId === 'battle2' && n === 2 && !H.waveWeak) {
      H.waveWeak = true;
      var before = H.defense; H.defense = Math.min(100, H.defense + 14);
      showBanner('钉崎野蔷薇 · 簪·钉雨 / 乙骨忧太 · 里香', '钉子削弱了第三波敌人，里香修复防线 +' + Math.round(H.defense - before) + '%', '#ffb8a0', 2.2);
      addBurst(H.defX, (typeof GROUND !== 'undefined' ? GROUND : 470) - 70, '#8fc9ff', 10, 90);
      H.supportLog.push('battle2:nobara+yuta');
    }
  }
  function spawnFromQueue() {
    var kind = H.spawnQueue.shift();
    var sx = H.center + rnd(318, 392);
    var weakScale = (H.stageId === 'battle2' && H.waveWeak) ? 0.72 : 1;
    var speedScale = (H.stageId === 'battle2' && H.waveWeak) ? 0.78 : 1;
    return spawnEnemy(kind, sx, weakScale, speedScale);
  }

  /* ============================================================
     七、伤害 / 治疗
     ============================================================ */
  function damageBoss(amount, type) {
    var b = H.B || getB(); if (!b || b.hp <= 0) return 0;
    var before = b.hp;
    try {
      if (typeof brawlStrike === 'function') brawlStrike(b, amount, type || 'horde', 0, { pierceInvuln: true });
      else b.hp = Math.max(0, b.hp - amount);
    } catch (e) { b.hp = Math.max(0, b.hp - amount); }
    // 真人被动会把伤害先记成「虚血」（3 秒后 / 下次受伤才结算）。
    // 本章的终结、队友支援、反击都需要即时可见的反馈，因此统一立即结算虚血；
    // 主引擎自己的普攻 / 技能仍然按原规则排队，不影响其它模式。
    try {
      if (b.key === 'mahito' && b.mahitoVoid > 0 && typeof mahitoSettleVoid === 'function') mahitoSettleVoid(b, true);
    } catch (e) {}
    var dealt = Math.max(0, before - b.hp);
    return dealt;
  }
  function hurtPlayer(dmg, type, src) {
    var a = H.A || getA(); if (!a || a.hp <= 0) return;
    try {
      if (typeof playerHit === 'function') playerHit(a, dmg, type || 'slash', { pierceInvuln: true, source: src || H.B || getB() });
      else a.hp = Math.max(0, a.hp - dmg);
    } catch (e) { a.hp = Math.max(0, a.hp - dmg); }
    flashScreen('#ff5a4a', .16);
  }
  function healPlayer(amount) {
    var a = H.A || getA(); if (!a || a.hp <= 0) return 0;
    var before = a.hp; var cap = (typeof a.maxHp === 'number') ? a.maxHp : 1000;
    a.hp = Math.min(cap, a.hp + Math.max(0, Math.round(amount)));
    var got = Math.round(a.hp - before);
    if (got > 0) { addFloat(a.x, a.y - a.h - 26, '+' + got, '#9dffb0'); addBurst(a.x, a.y - a.h * .5, '#9dffb0', 8, 70); }
    return got;
  }

  /* ============================================================
     八、各阶段更新
     ============================================================ */
  function update(dt) {
    if (dt <= 0 || H.finishing || H.baseEnded) return;
    var a = H.A || getA(), b = H.B || getB();
    if (!a) return;
    H.elapsed += dt;

    // 舞台边界：保证我方与防线 / 交火点同屏，不跑出关卡
    if (typeof a.x === 'number') a.x = clampN(a.x, H.zoneL, H.zoneR);
    if (H.def.hiddenBoss && b) { b.x = ((typeof HY_DUEL !== 'undefined' && HY_DUEL.wide) ? HY_DUEL.wide : 1920) + 2000; b.aiTimer = 999999; b.hp = b.maxHp = 99999999; }
    if (!H.def.hiddenBoss && b) { b.aiTimer = 999999; b.x = clampN(b.x, H.center + 80, H.center + 300); }

    // 玩家已倒下：立刻走失败结算（不让主引擎先弹旧提示）
    if (typeof a.hp === 'number' && a.hp <= 0) { requestFinish(false, H.def.operator + '倒下了……'); return; }
    // 首领被击杀：主引擎会自行结算；这里只标记不再更新
    if (!H.def.hiddenBoss && b && typeof b.hp === 'number' && b.hp <= 0) {
      if (!H.finishing) { H.finishing = true; H.finishWin = true; H.requestedWin = true; H.finishAt = 0.35; H.finishReason = H.def.winReason; }
      return;
    }

    handleCasts();

    if (H.stageId === 'battle1' || H.stageId === 'battle2') updateWaveStage(dt);
    else if (H.stageId === 'battle3') updateBossStage(dt);
    else if (H.stageId === 'battle4') updateLoopStage(dt);

    // 敌人通用状态推进（移动 / 攻击由各阶段处理）
    for (var i = H.enemies.length - 1; i >= 0; i--) {
      var e = H.enemies[i]; if (e.dead) { H.enemies.splice(i, 1); continue; }
      if (e.flash > 0) e.flash -= dt;
      if (e.stun > 0) { e.stun -= dt; continue; }
      e.walk += dt * (e.speed / 28);
    }
  }

  function updateWaveStage(dt) {
    var a = H.A || getA(); var g = (typeof GROUND !== 'undefined' ? GROUND : 470);
    if (!H.waveActive && !H.finishing) {
      if (H.waveDelay > 0) {
        H.waveDelay -= dt;
        if (H.waveDelay <= 0 && H.waveIndex < H.waveTotal - 1) beginWave(H.waveIndex + 1);
      }
    }
    if (H.waveActive) {
      H.spawnTimer -= dt;
      if (H.spawnQueue.length && enemiesAlive() < 4 && H.spawnTimer <= 0) { spawnFromQueue(); H.spawnTimer = 0.82; }
    }
    // 敌人向目标推进
    var gateX = H.stageId === 'battle1' ? H.gateX : H.defX;
    var stopX = H.stageId === 'battle1' ? gateX + 30 : gateX + 26 + (0);
    for (var i = 0; i < H.enemies.length; i++) {
      var e = H.enemies[i]; if (e.dead || e.stun > 0) continue;
      var sideStop = H.stageId === 'battle1' ? 30 : (26 + (e.kind === 'brute' ? 14 : 0));
      var sx = gateX + sideStop;
      if (e.x > sx) {
        e.x -= e.speed * dt;
        if (e.x < sx) e.x = sx;
      }
      if (e.x <= sx + 2) {
        if (H.stageId === 'battle1') {
          // 抵达撤离通道：先消耗里香屏障，否则冲击幸存者安全度
          killEnemy(e, true);
          if (H.barrier > 0) {
            H.barrier--;
            showBanner('里香屏障挡下一次冲击', '剩余屏障 ' + H.barrier + ' 次 · 快清掉后面的！', '#8fc9ff', 1.35);
            addBurst(H.gateX, g - 70, '#8fc9ff', 14, 150); flashScreen('#8fc9ff', .12);
          } else {
            var loss = e.kind === 'brute' ? 22 : (e.kind === 'runner' ? 14 : 16);
            H.rescue = Math.max(0, H.rescue - loss); H.breaches++;
            showBanner('撤离通道被突破！', '幸存者安全度 -' + loss + '% · 别让它们再靠近！', '#ff6a5a', 1.5);
            addBurst(H.gateX, g - 60, '#ff6a5a', 12, 130); flashScreen('#ff5a4a', .18); shake(7); sfxTry('blocked');
            if (H.rescue <= 0) { requestFinish(false, H.def.failDefault); return; }
          }
        } else {
          // 第二战：到达防线后持续攻击耐久
          e.attackT -= dt;
          if (e.attackT <= 0) {
            e.attackT = 1.25;
            H.defense = Math.max(0, H.defense - e.dmg);
            addBurst(H.defX, g - 70, '#ffd76a', 6, 80);
            addFloat(H.defX, g - 128, '-' + e.dmg, '#ffab8a');
            flashScreen('#ff6a4a', .08);
            if (H.defense <= 0) { requestFinish(false, H.def.failDefault); return; }
          }
        }
      }
    }
    // 整理已死亡敌人并判定波次推进
    for (var j = H.enemies.length - 1; j >= 0; j--) if (H.enemies[j].dead) H.enemies.splice(j, 1);
    if (H.waveActive && !H.spawnQueue.length && !H.enemies.length && !H.finishing) {
      H.waveActive = false;
      if (H.waveIndex >= H.waveTotal - 1) {
        requestFinish(true, H.def.winReason);
      } else {
        H.waveDelay = 1.15;
        showBanner('第 ' + (H.waveIndex + 1) + ' 波清除', '下一波正在逼近……', '#bfe6cf', 1.15);
      }
    }
  }

  /* ---------------- 第三战 · 真人·万尸夜行 ---------------- */
  function updateBossStage(dt) {
    var a = H.A || getA(), b = H.B || getB(), boss = H.boss; if (!boss || !a || !b) return;
    var g = (typeof GROUND !== 'undefined' ? GROUND : 470);
    boss.addTimer -= dt;
    if (boss.addTimer <= 0 && enemiesAlive() < 2 && !H.finishing) {
      var kd = (boss.phase2 && Math.random() < .5) ? 'runner' : 'zombie';
      var sx = (Math.random() < .5) ? clampN(a.x + rnd(240, 300), H.zoneL - 60, H.zoneR + 120) : clampN(a.x - rnd(240, 300), H.zoneL - 80, H.zoneR + 60);
      var e = spawnEnemy(kd, sx, .72, .95); e.state = 'add';
      boss.addTimer = boss.phase2 ? 5.2 : 6.4;
    }
    // 爬来的改造体：靠近虎杖就扑咬
    for (var i = 0; i < H.enemies.length; i++) {
      var en = H.enemies[i]; if (en.dead || en.stun > 0) continue;
      var dx = a.x - en.x;
      if (Math.abs(dx) > 56) { en.x += Math.sign(dx) * en.speed * dt; }
      else if (en.state !== 'bite') {
        en.state = 'bite'; en.attackT = 0.35;
      }
      if (en.state === 'bite') {
        en.attackT -= dt;
        if (en.attackT <= 0) {
          hurtPlayer(en.dmg + 8, 'slash', en); addFloat(a.x, a.y - a.h - 22, '-' + (en.dmg + 8), '#ff9a8a');
          en.dead = true; addBurst(en.x, en.y - 24, '#ff8a6a', 8, 110); shake(4);
          if (typeof a.hp === 'number' && a.hp <= 0) { requestFinish(false, H.def.operator + '倒下了……'); return; }
        }
      }
    }
    if (H.finishing) return;
    if (boss.mode === 'idle') {
      boss.timer -= dt;
      if (boss.timer <= 0) {
        boss.attackCount++;
        boss.tele = (boss.attackCount % 2 === 1) ? 'sweep' : 'impale';
        boss.teleT = boss.phase2 ? 1.05 : 1.35; boss.teleDur = boss.teleT;
        if (boss.tele === 'impale') boss.zoneX = clampN(a.x, H.zoneL, H.zoneR);
        boss.mode = 'telegraph';
        if (boss.tele === 'sweep') showBanner('⚠ 万尸之手 · 横扫', '红色地面亮起 —— 跳起来躲开！跳起后靠近可反击', '#ff6a5a', 1.5);
        else showBanner('⚠ 万尸之手 · 穿刺', '红圈锁定脚下 —— 离开红圈，或闪身！', '#ff6a5a', 1.5);
        flashScreen('#ff5a4a', .1); sfxTry('blocked');
      }
    } else if (boss.mode === 'telegraph') {
      boss.teleT -= dt;
      if (boss.teleT <= 0) {
        var dodged = false;
        var blinkInv = (a.blinkInvuln || 0) > 0;
        var airborne = (!a.onGround) || (typeof a.y === 'number' && a.y < g - 34);
        if (boss.tele === 'sweep') dodged = airborne || blinkInv;
        else dodged = (Math.abs(a.x - boss.zoneX) > boss.zoneR + 6) || airborne || blinkInv;
        if (dodged) {
          boss.mode = 'recover'; boss.counterT = boss.phase2 ? 2.9 : 3.3; boss.timer = 0;
          showBanner('躲开了！', '真人露出破绽 —— 趁现在靠近攻击，打出黑闪反击！', '#ffd76a', 1.45);
          addBurst(b.x, b.y - b.h * .55, '#ffd76a', 12, 130); sfxTry('blink');
        } else {
          boss.mode = 'idle'; boss.timer = 1.55;
          hurtPlayer(boss.tele === 'sweep' ? 118 : 104, 'slash', b); shake(10);
          addBurst(a.x, a.y - a.h * .5, '#ff6a5a', 12, 120);
          showBanner(boss.tele === 'sweep' ? '被横扫击中！' : '被穿刺击中！', '看清预警再躲 —— 下一下会更疼', '#ff5a4a', 1.25);
        }
      }
    } else if (boss.mode === 'recover') {
      boss.counterT -= dt;
      if (boss.counterT <= 0) {
        boss.mode = 'idle'; boss.timer = 1.25;
        showBanner('错过反击窗口', '真人重新稳住了核心……', '#c7ada0', 1.05);
      }
    }
    if (!boss.phase2 && b.hp > 0 && b.hp <= b.maxHp * .52) {
      boss.phase2 = true; boss.baseTele = 1.05;
      showBanner('真人 · 第二阶段', '「万尸夜行」加速！预警更短，反击更关键', '#ff6a5a', 1.9);
      spawnEnemy('zombie', clampN(a.x + 270, H.zoneL, H.zoneR + 80), .72, .95);
      spawnEnemy('runner', clampN(a.x - 270, H.zoneL - 40, H.zoneR), .72, .95);
    }
  }
  function bossCounter() {
    var boss = H.boss; if (!boss || boss.mode !== 'recover' || H.finishing) return;
    boss.mode = 'idle'; boss.timer = boss.phase2 ? 1.15 : 1.55; boss.counterT = 0; boss.counters++;
    var dmg = 400;
    var dealt = damageBoss(dmg, 'horde_counter_' + boss.counters);
    showBanner('反击成功！', '虎杖抓住破绽，黑闪命中真人 -' + Math.round(dealt) + '！', '#ffd76a', 1.55);
    var b = H.B || getB(); if (b) addBurst(b.x, b.y - b.h * .55, '#ffd76a', 16, 160);
    flashScreen('#ffd76a', .14); shake(8); sfxTry('blocked');
  }

  /* ---------------- 第四战 · 终结循环 ---------------- */
  function updateLoopStage(dt) {
    var a = H.A || getA(), b = H.B || getB(), lp = H.loop; if (!lp || !a || !b) return;
    var g = (typeof GROUND !== 'undefined' ? GROUND : 470);
    if (lp.state === 'intro') {
      lp.t -= dt;
      setPrompt('准备迎战', '真人正在聚合万尸外壳……');
      if (lp.t <= 0) enterRegen();
      return;
    }
    if (lp.state === 'regen') {
      lp.t -= dt;
      // 尸潮之手：红圈延迟落下，可移出或跳起躲避
      if (!lp.hazard) {
        lp.hazardT -= dt;
        if (lp.hazardT <= 0) {
          lp.hazard = { x: clampN(a.x, H.zoneL, H.zoneR), t: 1.08, dur: 1.08 };
          showBanner('尸潮之手', '红圈锁定脚下 —— 移动或跳起躲开！', '#ff7a5a', 1.0); sfxTry('blocked');
        }
      } else {
        lp.hazard.t -= dt;
        if (lp.hazard.t <= 0) {
          var safe = (Math.abs(a.x - lp.hazard.x) > 116) || (!a.onGround && typeof a.y === 'number' && a.y < g - 32) || (a.blinkInvuln || 0) > 0;
          if (!safe) {
            hurtPlayer(74, 'slash', b); addBurst(a.x, a.y - a.h * .4, '#ff6a5a', 10, 120); shake(7);
            showBanner('被尸潮之手击中！', '离开红圈或跳起来就能躲开', '#ff5a4a', 1.0);
            if (typeof a.hp === 'number' && a.hp <= 0) { requestFinish(false, H.def.operator + '倒下了……'); return; }
          }
          lp.hazard = null; lp.hazardT = 1.7;
        }
      }
      // 恢复：每 0.5 秒回血 36（可被打断）
      lp.regenAcc += dt;
      if (lp.regenAcc >= .5) {
        lp.regenAcc -= .5;
        if (b.hp > 0 && b.hp < b.maxHp) b.hp = Math.min(b.maxHp, b.hp + 36);
      }
      if (lp.t <= 0) {
        if (b.hp > 0) b.hp = Math.min(b.maxHp, b.hp + 260);
        showBanner('恢复完成', '真人吸收了一大口尸潮，外壳重新凝实……打断下一次！', '#ff8a6a', 1.55);
        lp.t = 4.8; lp.regenAcc = 0; lp.hazard = null; lp.hazardT = 1.8;
      }
      setPrompt('① 打断恢复', '真人正在吸收尸潮恢复！靠近并攻击他（J / Q / E / F / R 任意命中）');
      return;
    }
    if (lp.state === 'core') {
      lp.t -= dt; lp.hazard = null;
      setPrompt('② 核心暴露 · ③ 队友支援', '靠近核心，按 J（普攻 / 鼠标左键）打出黑闪终结！剩余 ' + Math.max(0, lp.t).toFixed(1) + 's');
      if (lp.t <= 0) {
        lp.state = 'regen'; lp.t = 4.9; lp.hazard = null; lp.hazardT = 1.85;
        if (b.hp > 0) b.hp = Math.min(b.maxHp, b.hp + 180);
        showBanner('核心重新闭合', '错过了终结窗口 —— 再打断一次恢复！', '#ff8a6a', 1.65);
      }
      return;
    }
    if (lp.state === 'stagger') {
      lp.t -= dt;
      setPrompt('黑闪命中！', '核心受创 —— 真人正在重组外壳……');
      if (lp.t <= 0) enterRegen();
      return;
    }
  }
  function enterRegen() {
    var lp = H.loop; if (!lp) return;
    lp.state = 'regen'; lp.t = 5.6; lp.hazard = null; lp.hazardT = 2.0; lp.regenAcc = 0;
    var b = H.B || getB(); if (b && b.hp > 0) { b.hp = b.maxHp; }
    setPrompt('① 打断恢复', '真人开始吸收尸潮恢复 —— 靠近攻击，打断他！');
  }
  function interruptBoss() {
    var lp = H.loop; if (!lp || lp.state !== 'regen' || H.finishing) return;
    lp.state = 'core'; lp.t = lp.coreDur; lp.hazard = null;
    var b = H.B || getB();
    showBanner('恢复被打断！', '核心暴露 —— 队友支援就位！', '#ffd76a', 1.45);
    if (b) addBurst(b.x, b.y - b.h * .55, '#ffd76a', 16, 150);
    flashScreen('#ffd76a', .13); sfxTry('blocked');
    applySupport(lp.finishers);
  }
  function applySupport(idx) {
    var lp = H.loop, a = H.A || getA(), b = H.B || getB(); if (!lp) return;
    var s = SUPPORTS[idx % SUPPORTS.length]; if (!s) return;
    lp.supportIdx = idx % SUPPORTS.length; lp.supportCount++;
    if (s.id === 'nobara') {
      var d1 = damageBoss(150, 'horde_nobara_pin');
      showBanner('钉崎野蔷薇 · 簪·钉雨', '六枚钉子钉住核心（-' + Math.round(d1) + '）— 核心无法闭合！', '#ff9a7a', 1.7);
      if (b) addBurst(b.x + 20, b.y - b.h * .6, '#ff9a7a', 14, 140);
    } else if (s.id === 'gojo') {
      var d2 = damageBoss(220, 'horde_gojo_peel'); var h1 = healPlayer(100);
      showBanner('五条悟 · 术式剥壳', '外壳被剥离（-' + Math.round(d2) + '），虎杖恢复 ' + h1 + ' 体力！', '#8fc9ff', 1.7);
      if (b) addBurst(b.x, b.y - b.h * .55, '#8fc9ff', 16, 150);
    } else if (s.id === 'yuta') {
      var h2 = healPlayer(Math.round((a && a.maxHp ? a.maxHp : 1000) * .24)); var d3 = damageBoss(120, 'horde_rika');
      showBanner('乙骨忧太 · 里香反转术式', '里香治好了虎杖的伤（+' + h2 + '），里香撕扯核心（-' + Math.round(d3) + '）', '#a8d8ff', 1.7);
      if (a) addBurst(a.x, a.y - a.h * .5, '#a8d8ff', 14, 110);
    }
    H.supportLog.push('battle4:' + s.id + ':' + (lp.finishers + 1));
  }
  function finisherSuccess() {
    var lp = H.loop, a = H.A || getA(), b = H.B || getB(); if (!lp || lp.state !== 'core' || H.finishing) return;
    lp.finishers++;
    if (b) { addBurst(b.x, b.y - b.h * .55, '#ffe0a0', 18, 180); }
    if (lp.finishers >= lp.need) {
      showBanner('黑闪 · 终结！', '第三记黑闪贯穿核心 —— 万尸归一，祓除！', '#ffe0a0', 1.8);
      flashScreen('#ffe0a0', .22); shake(12); sfxTry('win');
      if (b) {
        try { if (typeof brawlStrike === 'function') brawlStrike(b, b.hp + 99999, 'horde_final_blackflash', 0, { pierceInvuln: true }); else b.hp = 0; } catch (e) { b.hp = 0; }
        // 真人被动会先把致命伤记成虚血：最终黑闪立即结算，保证血条清零 + 正常走主引擎 KO
        try { if (b.mahitoVoid > 0 && typeof mahitoSettleVoid === 'function') mahitoSettleVoid(b, true); } catch (e) { try { b.hp = 0; } catch (e2) {} }
      }
      requestFinish(true, H.def.winReason);
    } else {
      lp.state = 'stagger'; lp.t = 1.25; lp.hazard = null;
      damageBoss(1000, 'horde_blackflash'); shake(8); flashScreen('#ffd76a', .18); sfxTry('blocked');
      if (b) addFloat(b.x, b.y - b.h - 26, '黑闪！', '#ffe0a0');
      showBanner('黑闪命中核心！', '终结进度 ' + lp.finishers + ' / ' + lp.need + ' —— 真人正在重组外壳……', '#ffd76a', 1.6);
    }
  }

  /* ---------------- 请求结束 / 主引擎回调 ---------------- */
  function requestFinish(win, reason) {
    if (H.finishing || H.baseEnded) return;
    H.finishing = true; H.finishWin = !!win; H.requestedWin = !!win; H.finishReason = reason || (win ? H.def.winReason : H.def.failDefault);
    H.finishAt = 0.55; setPrompt('', '');
    showBanner(win ? '阶段完成' : '作战失败', H.finishReason, win ? '#ffd76a' : '#ff6a5a', 1.3);
    if (!win) sfxTry('lose'); else sfxTry('win');
  }
  function doBaseEnd(win) {
    if (H.baseEndRequested || H.baseEnded) return;
    H.baseEndRequested = true; H.requestedWin = !!win;
    try {
      if (typeof HY_DUEL !== 'undefined' && HY_DUEL.on && !HY_DUEL.over && typeof BRAWL !== 'undefined' && BRAWL.phase !== 'matchEnd' && typeof state !== 'undefined' && state === 'play') {
        BRAWL.matchWinner = win ? 'A' : 'B';
        brawlMatchEnd();
      }
    } catch (e) { H.errors.push('doBaseEnd:' + e); }
  }
  function buildStats() {
    var def = H.def || {}, s = {};
    s.stage = def.name || ''; s.operator = def.operator || ''; s.time = Math.max(0, H.elapsed).toFixed(1) + ' 秒';
    s.kills = String(H.kills);
    if (H.stageId === 'battle1') { s.rescue = Math.round(H.rescue) + '%'; s.barrier = H.barrier + ' / 2'; s.breaches = String(H.breaches); s.wave = (Math.max(0, H.waveIndex) + 1) + ' / ' + H.waveTotal; }
    else if (H.stageId === 'battle2') { s.defense = Math.round(H.defense) + '%'; s.wave = (Math.max(0, H.waveIndex) + 1) + ' / ' + H.waveTotal; s.breaches = String(H.breaches); s.support = (H.supportLog && H.supportLog.length) ? '钉崎钉雨 + 乙骨修复' : '未触发'; }
    else if (H.stageId === 'battle3') { s.counters = H.boss ? String(H.boss.counters) : '0'; s.phase = (H.boss && H.boss.phase2) ? '第二阶段' : '第一阶段'; s.bossHp = fmt((H.B && H.B.hp) || 0) + ' / ' + fmt((H.B && H.B.maxHp) || 0); s.hits = String(H.boss ? H.boss.attackCount : 0); }
    else if (H.stageId === 'battle4') {
      s.finishers = H.loop ? (H.loop.finishers + ' / ' + H.loop.need) : '0 / 3';
      var order = [], counts = {};
      var nameMap = { nobara: '钉崎野蔷薇', gojo: '五条悟', yuta: '乙骨忧太' };
      var logs = H.supportLog || [];
      for (var li = 0; li < logs.length; li++) {
        var parts = logs[li].split(':'); var who = nameMap[parts[1]] || parts[1];
        if (!counts[who]) { counts[who] = 0; order.push(who); } counts[who]++;
      }
      var supTxt = '';
      for (var oi = 0; oi < order.length; oi++) { if (oi) supTxt += ' · '; supTxt += order[oi] + (counts[order[oi]] > 1 ? '×' + counts[order[oi]] : ''); }
      s.supports = supTxt || '无'; s.loops = H.loop ? String(H.loop.supportCount || 0) : '0'; s.bossHp = fmt((H.B && H.B.hp) || 0) + ' / ' + fmt((H.B && H.B.maxHp) || 0);
    }
    s.totalKills = String(H.kills);
    return s;
  }

  function onBaseEnd(token, rawWin, originalOnEnd) {
    if (token !== H.token || H.baseEnded) return;
    H.baseEnded = true;
    var win = !!rawWin;
    if (H.baseEndRequested && H.requestedWin !== null) win = !!H.requestedWin;
    var reason = H.finishReason || (win ? H.def.winReason : H.def.failDefault);
    var stats = buildStats();
    var res = { win: win, stageId: H.stageId, stageName: H.def ? H.def.name : '', operator: H.def ? H.def.operator : '', reason: reason, stats: stats, errors: H.errors.slice(0) };
    H.lastResult = res; H.resultShown = true;
    H.pending = { win: win, originalOnEnd: originalOnEnd, token: token, result: res };
    cleanupRuntime();
    showResult(res);
  }

  function showResult(res) {
    ensureDom(); if (!D.result) return;
    var win = !!res.win;
    D.result.classList.toggle('lose', !win); D.result.classList.add('hc-on');
    var k = $('hcResKicker'), t = $('hcResTitle'), sub = $('hcResSub'), st = $('hcResStats'), prim = $('hcResPrimary');
    if (k) k.textContent = win ? ('STAGE CLEAR · STAGE 0' + ((H.def && H.def.no) || '')) : ('STAGE FAILED · STAGE 0' + ((H.def && H.def.no) || ''));
    if (t) t.textContent = win ? '阶 段 完 成' : '作 战 失 败';
    if (sub) sub.textContent = (H.def ? H.def.name + ' · ' + H.def.operator : '') + ' —— ' + res.reason;
    if (prim) prim.textContent = win ? '继 续 剧 情 →' : '重 新 挑 战 ↻';
    if (st) {
      var rows = [], s = res.stats || {};
      rows.push(['阶段', s.stage || '']); rows.push(['操作角色', s.operator || '']);
      rows.push(['用时', s.time || '']); rows.push(['祓除改造体', s.kills || '0']);
      if (res.stageId === 'battle1') { rows.push(['幸存者安全度', s.rescue || '']); rows.push(['里香屏障剩余', s.barrier || '']); rows.push(['波次', s.wave || '']); rows.push(['被突破次数', s.breaches || '0']); }
      else if (res.stageId === 'battle2') { rows.push(['防线耐久', s.defense || '']); rows.push(['到达波次', s.wave || '']); rows.push(['队友支援', s.support || '未触发']); rows.push(['被突破次数', s.breaches || '0']); }
      else if (res.stageId === 'battle3') { rows.push(['反击成功', s.counters || '0']); rows.push(['首领阶段', s.phase || '']); rows.push(['真人生命', s.bossHp || '']); rows.push(['预警次数', s.hits || '0']); }
      else if (res.stageId === 'battle4') { rows.push(['黑闪终结', s.finishers || '0 / 3']); rows.push(['队友支援次数', s.loops || '0']); rows.push(['支援记录', s.supports || '无']); rows.push(['真人生命', s.bossHp || '']); }
      var html = '';
      for (var i = 0; i < rows.length; i++) html += '<div><span>' + rows[i][0] + '：</span><b>' + rows[i][1] + '</b></div>';
      st.innerHTML = html;
    }
  }
  function hideResult() { if (D.result) D.result.classList.remove('hc-on'); H.resultShown = false; }
  function onResultPrimary() {
    var p = H.pending; if (!p) return;
    H.pending = null; hideResult();
    cleanupRuntime();
    var stageId = H.stageId;
    try {
      p.originalOnEnd(p.win);
    } catch (e) { H.errors.push('result:' + e); }
    // 失败重试：剧情节点 lose 指回同一场战斗 → 重新注入目标说明
    if (!p.win && STAGES[stageId]) {
      try { injectCardObjective(STAGES[stageId].no); } catch (e) {}
    }
  }

  /* ============================================================
     九、退出 / 重试 / 章节页
     ============================================================ */
  function leaveToChapter() {
    var sid = H.stageId;
    H.token++; H.pending = null; hideResult(); cleanupRuntime();
    try { if (typeof setPaused === 'function') setPaused(false); } catch (e) {}
    try { if (global.HuaiyuStory && typeof HuaiyuStory.close === 'function') HuaiyuStory.close(); } catch (e) {}
    try { if (typeof backToMenu === 'function') backToMenu(); } catch (e) {}
    try {
      if (typeof titleChapter === 'function') titleChapter();
      if (typeof CHAPTERS !== 'undefined' && typeof chapterGo === 'function') {
        var idx = -1; for (var i = 0; i < CHAPTERS.length; i++) if (CHAPTERS[i].id === 'shibuya_horde') { idx = i; break; }
        if (idx >= 0) chapterGo(idx);
      }
    } catch (e) { H.errors.push('leave:' + e); }
    H.inStory = false; H.node = null;
  }

  function restartStage() {
    var sid = H.stageId; if (!sid) return;
    H.token++; H.pending = null; hideResult(); cleanupRuntime();
    try { if (typeof setPaused === 'function') setPaused(false); } catch (e) {}
    try { if (global.HuaiyuStory && typeof HuaiyuStory.close === 'function') HuaiyuStory.close(); } catch (e) {}
    try { if (typeof backToMenu === 'function') backToMenu(); } catch (e) {}
    try {
      if (global.HuaiyuStory) {
        HuaiyuStory.start('shibuya_horde');
        if (STAGES[sid]) HuaiyuStory.go(sid);
      }
    } catch (e) { H.errors.push('restart:' + e); }
  }

  /* ============================================================
     十、绘制（960×540 叠加画布）
     ============================================================ */
  function draw() {
    if (!D.ctx || !H.active || !H.def) return;
    resizeCanvas();
    var ctx = D.ctx; ctx.clearRect(0, 0, WCD, HCD);
    if (typeof HY_DUEL === 'undefined' || !HY_DUEL.on) return;
    var a = H.A || getA(), b = H.B || getB();
    var ox = (WCD / 2) - (HY_DUEL.camX || 0);
    var gy = (typeof GROUND !== 'undefined' ? GROUND : 470);

    if (H.stageId === 'battle1' || H.stageId === 'battle2') drawObjectiveStructure(ctx, ox, gy);
    if (H.stageId === 'battle3' && H.boss) drawBossTelegraph(ctx, ox, gy, a, b);
    if (H.stageId === 'battle4' && H.loop) drawLoopFx(ctx, ox, gy, a, b);

    // 敌人
    for (var i = 0; i < H.enemies.length; i++) drawEnemy(ctx, H.enemies[i], ox, gy);

    // 粒子
    for (var p = 0; p < H.particles.length; p++) {
      var q = H.particles[p], al = clampN(q.life / q.max, 0, 1);
      ctx.globalAlpha = al; ctx.fillStyle = q.color;
      ctx.beginPath(); ctx.arc(q.x + ox, q.y, q.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // 飘字
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (var f = 0; f < H.floats.length; f++) {
      var fl = H.floats[f], al2 = clampN(fl.life / fl.max, 0, 1);
      ctx.globalAlpha = al2; ctx.font = 'bold 15px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillText(fl.text, fl.x + ox + 1, fl.y + 1);
      ctx.fillStyle = fl.color; ctx.fillText(fl.text, fl.x + ox, fl.y);
    }
    ctx.globalAlpha = 1;
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }

  function drawObjectiveStructure(ctx, ox, gy) {
    if (H.stageId === 'battle1') {
      var sx = H.gateX + ox; if (sx < -120 || sx > WCD + 120) return;
      // 地面撤离标记
      ctx.save();
      ctx.fillStyle = 'rgba(255,170,90,.12)'; ctx.fillRect(sx - 42, gy - 120, 84, 126);
      var grd = ctx.createLinearGradient(0, gy - 150, 0, gy); grd.addColorStop(0, 'rgba(255,192,110,0)'); grd.addColorStop(1, 'rgba(255,170,90,.36)');
      ctx.fillStyle = grd; ctx.fillRect(sx - 28, gy - 150, 56, 150);
      // 里香屏障
      if (H.barrier > 0) {
        ctx.strokeStyle = 'rgba(143,201,255,' + (0.55 + 0.2 * Math.sin(H.elapsed * 4)) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(sx, gy - 8, 62, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
        ctx.strokeStyle = 'rgba(190,225,255,.35)'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(sx, gy - 8, 72, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(255,100,90,.8)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(sx, gy - 8, 62, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
      }
      ctx.fillStyle = '#ffd9a8'; ctx.font = 'bold 13px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('撤离通道', sx, gy - 158);
      ctx.fillStyle = '#b9e0ff'; ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
      ctx.fillText('里香屏障 ' + H.barrier + '/2', sx, gy - 140);
      ctx.restore();
    } else if (H.stageId === 'battle2') {
      var dx = H.defX + ox; if (dx < -120 || dx > WCD + 120) return;
      ctx.save();
      // 里香护盾光
      if (H.defense > 0) {
        var pulse = .18 + .08 * Math.sin(H.elapsed * 3.2);
        var gg = ctx.createLinearGradient(dx - 40, 0, dx + 34, 0); gg.addColorStop(0, 'rgba(143,201,255,0)'); gg.addColorStop(.5, 'rgba(143,201,255,' + pulse + ')'); gg.addColorStop(1, 'rgba(143,201,255,0)');
        ctx.fillStyle = gg; ctx.fillRect(dx - 40, gy - 172, 74, 176);
      }
      // 防线本体（金色咒力墙）
      var hpP = clampN(H.defense / 100, 0, 1);
      var wg = ctx.createLinearGradient(0, gy - 156, 0, gy); wg.addColorStop(0, 'rgba(255,225,150,.1)'); wg.addColorStop(.35, 'rgba(255,208,120,' + (0.35 + .5 * hpP) + ')'); wg.addColorStop(1, 'rgba(255,160,80,' + (0.25 + .55 * hpP) + ')');
      ctx.fillStyle = wg; roundRect(ctx, dx - 7, gy - 156, 14, 160, 5); ctx.fill();
      ctx.strokeStyle = hpP > .5 ? '#ffe0a0' : (hpP > .25 ? '#ffb36a' : '#ff5a4a'); ctx.lineWidth = 1.5;
      roundRect(ctx, dx - 7, gy - 156, 14, 160, 5); ctx.stroke();
      // 裂痕
      if (H.defense < 66) {
        ctx.strokeStyle = 'rgba(40,14,10,.75)'; ctx.lineWidth = 2; ctx.beginPath();
        ctx.moveTo(dx - 4, gy - 140); ctx.lineTo(dx + 3, gy - 116); ctx.lineTo(dx - 3, gy - 88); ctx.lineTo(dx + 2, gy - 58);
        if (H.defense < 33) { ctx.moveTo(dx + 4, gy - 130); ctx.lineTo(dx - 2, gy - 100); ctx.lineTo(dx + 3, gy - 72); }
        ctx.stroke();
      }
      // 地面光带
      ctx.fillStyle = 'rgba(255,190,110,.16)'; ctx.fillRect(dx - 22, gy - 4, 46, 8);
      // 防线另一侧的幸存者方向箭头
      ctx.fillStyle = '#ffe3b0'; ctx.font = 'bold 13px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('地下防线', dx - 40, gy - 172);
      ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
      ctx.fillText('耐久 ' + Math.round(H.defense) + '%', dx - 40, gy - 155);
      ctx.restore();
    }
  }

  function drawBossTelegraph(ctx, ox, gy, a, b) {
    var boss = H.boss; if (!boss) return; var bx = b ? b.x + ox : 0;
    // BOSS 脚下警戒圈（存在感）
    if (b) {
      ctx.save(); ctx.globalAlpha = .35; ctx.strokeStyle = '#ff7a5a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(bx, gy - 3, 86, 12, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    if (boss.mode === 'telegraph') {
      var prog = clampN(1 - boss.teleT / (boss.teleDur || 1.35), 0, 1);
      if (boss.tele === 'sweep') {
        ctx.save();
        var grd = ctx.createLinearGradient(0, gy - 56, 0, gy + 14); grd.addColorStop(0, 'rgba(255,70,50,0)'); grd.addColorStop(.55, 'rgba(255,80,50,' + (0.22 + .32 * prog) + ')'); grd.addColorStop(1, 'rgba(255,110,60,' + (0.42 + .4 * prog) + ')');
        ctx.fillStyle = grd; ctx.fillRect(0, gy - 56, WCD, 72);
        ctx.strokeStyle = 'rgba(255,190,120,' + (0.5 + .35 * Math.sin(H.elapsed * 22)) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, gy - 42); ctx.lineTo(WCD, gy - 42); ctx.stroke();
        // 条纹
        ctx.strokeStyle = 'rgba(255,140,90,.35)'; ctx.lineWidth = 2;
        for (var x = -40 + ((H.elapsed * 160) % 56); x < WCD + 40; x += 56) { ctx.beginPath(); ctx.moveTo(x, gy + 8); ctx.lineTo(x + 26, gy - 44); ctx.stroke(); }
        ctx.fillStyle = '#ffe2c0'; ctx.font = 'bold 18px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('⚠ 横扫预警 · 跳！', WCD / 2, gy - 78);
        // 进度条
        ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(WCD / 2 - 90, gy - 62, 180, 6); ctx.fillStyle = '#ff8a4a'; ctx.fillRect(WCD / 2 - 90, gy - 62, 180 * prog, 6);
        ctx.restore();
      } else {
        var zx = boss.zoneX + ox, r = boss.zoneR;
        ctx.save();
        var rg = ctx.createRadialGradient(zx, gy - 2, 4, zx, gy - 2, r); rg.addColorStop(0, 'rgba(255,110,70,' + (.28 + .3 * prog) + ')'); rg.addColorStop(.7, 'rgba(255,70,50,' + (.16 + .25 * prog) + ')'); rg.addColorStop(1, 'rgba(255,60,40,0)');
        ctx.fillStyle = rg; ctx.beginPath(); ctx.ellipse(zx, gy - 2, r, r * .42, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,170,110,' + (0.7 + .25 * Math.sin(H.elapsed * 18)) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(zx, gy - 2, r, r * .42, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,220,180,.7)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(zx - 14, gy - 2); ctx.lineTo(zx + 14, gy - 2); ctx.moveTo(zx, gy - 16); ctx.lineTo(zx, gy + 12); ctx.stroke();
        ctx.fillStyle = '#ffe2c0'; ctx.font = 'bold 17px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('⚠ 穿刺预警 · 离开红圈！', WCD / 2, gy - 104);
        ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(WCD / 2 - 90, gy - 88, 180, 6); ctx.fillStyle = '#ff8a4a'; ctx.fillRect(WCD / 2 - 90, gy - 88, 180 * prog, 6);
        ctx.restore();
      }
    } else if (boss.mode === 'recover') {
      ctx.save();
      var rr = 74 + 8 * Math.sin(H.elapsed * 10);
      ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 4; ctx.globalAlpha = .85;
      ctx.beginPath(); ctx.arc(bx, gy - 74, rr, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,235,180,.55)'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(bx, gy - 74, rr + 10, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffe0a0'; ctx.font = 'bold 17px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('反击窗口！', bx, gy - 168);
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(bx - 56, gy - 154, 112, 6); ctx.fillStyle = '#ffd76a'; ctx.fillRect(bx - 56, gy - 154, 112 * clampN(boss.counterT / (boss.phase2 ? 2.9 : 3.3), 0, 1), 6);
      ctx.restore();
    }
  }

  function drawLoopFx(ctx, ox, gy, a, b) {
    var lp = H.loop; if (!lp || !b) return; var bx = b.x + ox, by = gy - 82;
    // 真人身后的万尸光环
    ctx.save();
    var pulse = .45 + .15 * Math.sin(H.elapsed * 3.5);
    var ae = ctx.createRadialGradient(bx, by, 8, bx, by, 140); ae.addColorStop(0, 'rgba(160,40,50,' + (.24 * pulse) + ')'); ae.addColorStop(.6, 'rgba(90,20,35,.12)'); ae.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ae; ctx.beginPath(); ctx.arc(bx, by, 140, 0, Math.PI * 2); ctx.fill();
    if (lp.state === 'regen') {
      // 恢复中：黑红光环与恢复条
      ctx.strokeStyle = 'rgba(255,100,90,' + (0.45 + .25 * Math.sin(H.elapsed * 8)) + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(bx, by, 56 + 5 * Math.sin(H.elapsed * 6), 0, Math.PI * 2); ctx.stroke();
      for (var i = 0; i < 8; i++) {
        var ang = H.elapsed * 1.7 + i * Math.PI / 4, rad = 48 + 12 * Math.sin(H.elapsed * 3 + i);
        ctx.fillStyle = 'rgba(255,150,100,.75)'; ctx.beginPath(); ctx.arc(bx + Math.cos(ang) * rad, by + Math.sin(ang) * rad * .82, 2.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ffd0b0'; ctx.font = 'bold 13px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('恢复中 · 打断他！', bx, gy - 182);
      var prog = clampN(lp.t / 5.6, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(bx - 62, gy - 169, 124, 6); ctx.fillStyle = '#ff8a6a'; ctx.fillRect(bx - 62, gy - 169, 124 * prog, 6);
    } else if (lp.state === 'core') {
      // 核心暴露：黑红球体 + 金环
      var cr = 24 + 4 * Math.sin(H.elapsed * 10);
      var cg = ctx.createRadialGradient(bx - 5, by - 5, 2, bx, by, cr + 15); cg.addColorStop(0, '#fff3c0'); cg.addColorStop(.35, '#ffb04a'); cg.addColorStop(.75, '#ff5a3a'); cg.addColorStop(1, 'rgba(160,20,30,0)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(bx, by, cr + 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffe0a0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bx, by, cr + 8, 0, Math.PI * 2); ctx.stroke();
      // 六枚钉子（钉崎支援时）
      if (lp.supportIdx === 0) {
        for (var n = 0; n < 6; n++) {
          var an = -Math.PI + n * Math.PI / 5;
          var nx = bx + Math.cos(an) * 48, ny = by + Math.sin(an) * 48;
          ctx.strokeStyle = '#ffd0a0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(bx + Math.cos(an) * 25, by + Math.sin(an) * 25); ctx.stroke();
          ctx.fillStyle = '#ff9a5a'; ctx.beginPath(); ctx.arc(nx, ny, 3.4, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.fillStyle = '#ffe8b0'; ctx.font = 'bold 15px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('核 心 暴 露 !', bx, gy - 190);
      var cp = clampN(lp.t / (lp.coreDur || 6), 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(bx - 68, gy - 176, 136, 7); ctx.fillStyle = '#ffd76a'; ctx.fillRect(bx - 68, gy - 176, 136 * cp, 7);
    } else if (lp.state === 'stagger') {
      ctx.strokeStyle = 'rgba(255,225,160,.8)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(bx, by, 44 + 14 * (1 - lp.t / 1.25), 0, Math.PI * 2); ctx.stroke();
    }
    // 尸潮之手红圈预警
    if (lp.hazard) {
      var hx = lp.hazard.x + ox, hr = 118, rt = clampN(lp.hazard.t / lp.hazard.dur, 0, 1);
      var hg = ctx.createRadialGradient(hx, gy - 2, 6, hx, gy - 2, hr); hg.addColorStop(0, 'rgba(255,100,70,.24)'); hg.addColorStop(.75, 'rgba(255,70,50,.2)'); hg.addColorStop(1, 'rgba(255,60,40,0)');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(hx, gy - 2, hr, hr * .4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ff9a6a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(hx, gy - 2, hr, hr * .4, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffe0b0'; ctx.font = 'bold 15px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('⚠ 尸潮之手', hx, gy - 62);
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(hx - 46, gy - 48, 92, 6); ctx.fillStyle = '#ff8a6a'; ctx.fillRect(hx - 46, gy - 48, 92 * (1 - rt), 6);
    }
    ctx.restore();
  }

  function drawEnemy(ctx, e, ox, gy) {
    if (!e || e.dead) return;
    var def = KINDS[e.kind] || KINDS.zombie;
    var sx = e.x + ox; if (sx < -90 || sx > WCD + 90) return;
    var sz = def.size || 1, h = 46 * sz, w = 22 * sz;
    var bob = Math.sin(e.walk * 2.4) * 2.2 * sz;
    var y = gy - 4 + bob;
    ctx.save();
    // 影子
    ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.beginPath(); ctx.ellipse(sx, gy - 1, w * 1.05, 6 * sz, 0, 0, Math.PI * 2); ctx.fill();
    if (e.flash > 0) { ctx.globalAlpha = 1; }
    var bodyCol = e.flash > 0 ? '#fff4e4' : def.color;
    var darkCol = e.flash > 0 ? '#ffd8c0' : def.dark;
    // 腿
    var step = Math.sin(e.walk * 2.4) * 5 * sz;
    ctx.strokeStyle = darkCol; ctx.lineWidth = 5 * sz; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx - 4 * sz, y - 15 * sz); ctx.lineTo(sx - 7 * sz + step, y - 1); ctx.moveTo(sx + 4 * sz, y - 15 * sz); ctx.lineTo(sx + 7 * sz - step, y - 1); ctx.stroke();
    // 身体（前倾）
    ctx.fillStyle = bodyCol; ctx.strokeStyle = darkCol; ctx.lineWidth = 1.6;
    roundRect(ctx, sx - w * .62 - 2 * sz, y - h * .74, w * 1.24, h * .5, 8 * sz); ctx.fill(); ctx.stroke();
    // 破烂衣服
    ctx.fillStyle = darkCol; ctx.beginPath(); ctx.moveTo(sx - w * .58, y - h * .74 + 3); ctx.lineTo(sx - w * .2, y - h * .74 + 12 * sz); ctx.lineTo(sx + w * .15, y - h * .74 + 4); ctx.lineTo(sx + w * .55, y - h * .74 + 11 * sz); ctx.lineTo(sx + w * .58, y - h * .74 + 9); ctx.lineTo(sx + w * .58, y - h * .74 + 1); ctx.closePath(); ctx.fill();
    // 前伸的手臂（朝左走）
    ctx.strokeStyle = bodyCol; ctx.lineWidth = 5.5 * sz;
    ctx.beginPath(); ctx.moveTo(sx - w * .45, y - h * .62); ctx.lineTo(sx - w * 1.45, y - h * .52 + Math.sin(e.walk * 2.4 + .6) * 3 * sz); ctx.stroke();
    ctx.strokeStyle = darkCol; ctx.lineWidth = 1.2; ctx.stroke();
    // 头
    var hy = y - h * .86;
    ctx.fillStyle = bodyCol; ctx.strokeStyle = darkCol; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(sx - 2 * sz, hy, 9.4 * sz, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // 南瓜面具 / 改造缝线（brute 或 runner）
    if (e.kind === 'brute') {
      ctx.fillStyle = '#e08a3c'; ctx.strokeStyle = '#5a2a12'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(sx - 3 * sz, hy, 11.8 * sz, 10.2 * sz, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3a1408'; ctx.beginPath(); ctx.moveTo(sx - 9 * sz, hy - 1 * sz); ctx.lineTo(sx - 4 * sz, hy - 4 * sz); ctx.lineTo(sx - 4 * sz, hy + 1 * sz); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(sx + 1 * sz, hy - 1 * sz); ctx.lineTo(sx + 6 * sz, hy - 4 * sz); ctx.lineTo(sx + 6 * sz, hy + 1 * sz); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#3a1408'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(sx - 9 * sz, hy + 4 * sz); ctx.lineTo(sx - 4 * sz, hy + 6 * sz); ctx.lineTo(sx + 1 * sz, hy + 3 * sz); ctx.lineTo(sx + 6 * sz, hy + 6 * sz); ctx.stroke();
    } else {
      // 眼睛
      ctx.fillStyle = def.eye; ctx.beginPath(); ctx.arc(sx - 6 * sz, hy - 1 * sz, 1.8 * sz, 0, Math.PI * 2); ctx.arc(sx + 1.2 * sz, hy - 1 * sz, 1.8 * sz, 0, Math.PI * 2); ctx.fill();
      // 缝合嘴
      ctx.strokeStyle = '#1c1518'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(sx - 8 * sz, hy + 4.2 * sz); ctx.lineTo(sx + 3 * sz, hy + 4.6 * sz); ctx.stroke();
      for (var s = 0; s < 3; s++) { ctx.beginPath(); ctx.moveTo(sx - 6 * sz + s * 3.2 * sz, hy + 2 * sz); ctx.lineTo(sx - 6.2 * sz + s * 3.2 * sz, hy + 6.6 * sz); ctx.stroke(); }
    }
    // 改造黑线（身体上的紫色筋络）
    ctx.strokeStyle = 'rgba(70,20,60,.75)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(sx - 6 * sz, y - h * .45); ctx.quadraticCurveTo(sx, y - h * .36, sx + 7 * sz, y - h * .42); ctx.stroke();
    // 血条
    var hpP = clampN(e.hp / e.maxHp, 0, 1), bw = 44 * sz, bh = 4;
    ctx.fillStyle = 'rgba(6,4,8,.78)'; ctx.fillRect(sx - bw / 2 - 1, y - h * 1.2 - 12, bw + 2, bh + 2);
    ctx.fillStyle = hpP > .5 ? '#ff9a6a' : '#ff5a4a'; ctx.fillRect(sx - bw / 2, y - h * 1.2 - 11, bw * hpP, bh);
    ctx.strokeStyle = 'rgba(255,200,160,.45)'; ctx.lineWidth = 1; ctx.strokeRect(sx - bw / 2 - 1, y - h * 1.2 - 12, bw + 2, bh + 2);
    // 状态标记
    if (e.stun > 0) { ctx.fillStyle = '#ffe0a0'; ctx.font = 'bold 11px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('钉住', sx, y - h * 1.2 - 24); }
    ctx.restore();
  }

  /* ============================================================
     十一、HUD 更新
     ============================================================ */
  function setBar(idx, label, pct, val, color) {
    var lab = D.els['Bar' + idx + 'Label'], fill = D.els['Bar' + idx + 'Fill'], v = D.els['Bar' + idx + 'Val'];
    if (lab) lab.textContent = label; if (v) v.textContent = val;
    if (fill) { fill.style.width = clampN(pct, 0, 100).toFixed(1) + '%'; if (color) fill.style.background = color; }
  }
  function updateHud() {
    if (!D.hud || !H.def) return;
    var def = H.def, a = H.A || getA(), b = H.B || getB();
    var hint = '';
    if (H.stageId === 'battle1') {
      setBar(1, '幸存者安全', H.rescue, Math.round(H.rescue) + '%', H.rescue > 50 ? 'linear-gradient(90deg,#5fb2ff,#9de0ff)' : 'linear-gradient(90deg,#ff6a4a,#ffb36a)');
      setBar(2, '里香屏障', H.barrier / 2 * 100, H.barrier + ' / 2', 'linear-gradient(90deg,#5fb2ff,#c8e8ff)');
      var pips = D.els.Pips; if (pips) pips.innerHTML = '<span style="font:700 11px Consolas,monospace;color:#ffcf9a">波次 ' + (Math.max(0, H.waveIndex) + 1) + '/' + H.waveTotal + ' · 场上 ' + enemiesAlive() + '</span>';
      hint = H.waveActive ? '清掉场上的改造体；它们走到左侧撤离通道会先消耗里香屏障，再扣幸存者安全度。' : '准备下一波……';
    } else if (H.stageId === 'battle2') {
      setBar(1, '防线耐久', H.defense, Math.round(H.defense) + '%', H.defense > 50 ? 'linear-gradient(90deg,#ffc85a,#ffe6a0)' : (H.defense > 25 ? 'linear-gradient(90deg,#ff9a4a,#ffd76a)' : 'linear-gradient(90deg,#ff4a3a,#ff8a6a)'));
      setBar(2, '当前波次', ((Math.max(0, H.waveIndex) + 1) / H.waveTotal) * 100, (Math.max(0, H.waveIndex) + 1) + ' / ' + H.waveTotal, 'linear-gradient(90deg,#c07aff,#e0b8ff)');
      var pips2 = D.els.Pips; if (pips2) pips2.innerHTML = '<span style="font:700 11px Consolas,monospace;color:#ffcf9a">场上 ' + enemiesAlive() + ' · 已祓除 ' + H.kills + '</span>';
      hint = H.waveActive ? '别让改造体停在防线前啃耐久；耐久归零立即失败。' : '准备下一波……';
    } else if (H.stageId === 'battle3') {
      var hp = b ? Math.max(0, b.hp) : 0, mx = b ? (b.maxHp || 1) : 1, boss = H.boss || {};
      setBar(1, '真人·万尸夜行', hp / mx * 100, Math.round(hp) + ' / ' + Math.round(mx), 'linear-gradient(90deg,#ff5a4a,#ffb06a)');
      var cw = boss.mode === 'recover' ? clampN(boss.counterT / (boss.phase2 ? 2.9 : 3.3), 0, 1) * 100 : 0;
      setBar(2, '反击窗口', cw, boss.mode === 'recover' ? boss.counterT.toFixed(1) + 's' : '—', 'linear-gradient(90deg,#ffd76a,#ffeeb8)');
      var pips3 = D.els.Pips; if (pips3) pips3.innerHTML = '<span style="font:700 11px Consolas,monospace;color:#ffcf9a">' + (boss.phase2 ? '第二阶段' : '第一阶段') + ' · 反击 ' + (boss.counters || 0) + ' · 场上 ' + enemiesAlive() + '</span>';
      if (boss.mode === 'telegraph') hint = boss.tele === 'sweep' ? '⚠ 横扫预警：跳起来躲避（或闪身无敌）！躲开后靠近真人攻击触发反击。' : '⚠ 穿刺预警：离开红圈（或跳起 / 闪身）！躲开后靠近真人攻击触发反击。';
      else if (boss.mode === 'recover') hint = '★ 反击窗口：趁现在靠近真人，用任意技能 / 普攻命中他！';
      else hint = '看准预警躲避；窗外的改造体会扑上来，趁间隙清掉或躲开。';
    } else if (H.stageId === 'battle4') {
      var lp = H.loop || {}, hp4 = b ? Math.max(0, b.hp) : 0, mx4 = b ? (b.maxHp || 1) : 1;
      setBar(1, '万尸外壳', hp4 / mx4 * 100, Math.round(hp4) + ' / ' + Math.round(mx4), 'linear-gradient(90deg,#ff5a4a,#ffb06a)');
      var fin = lp.finishers || 0, need = lp.need || 3;
      setBar(2, '终结进度', fin / need * 100, fin + ' / ' + need, 'linear-gradient(90deg,#ffd76a,#fff0b8)');
      var pips4 = D.els.Pips; if (pips4) {
        var s = ''; for (var i = 0; i < need; i++) s += '<span class="hc-pip' + (i < fin ? ' on' : '') + '"></span>';
        pips4.innerHTML = s + '<span style="font:700 11px Microsoft YaHei,sans-serif;color:#ffcf9a;margin-left:5px;">' + (lp.state === 'regen' ? '恢复中' : lp.state === 'core' ? '核心暴露' : lp.state === 'stagger' ? '黑闪命中' : '准备') + '</span>';
      }
      if (lp.state === 'regen') hint = '真人在吸收尸潮恢复：靠近用任意攻击打断他；红圈「尸潮之手」要移出或跳起。';
      else if (lp.state === 'core') hint = '核心暴露：靠近核心按 J（普攻/鼠标左键）打出黑闪终结！窗口剩余 ' + Math.max(0, lp.t || 0).toFixed(1) + ' 秒。';
      else if (lp.state === 'stagger') hint = '黑闪命中！真人正在重组外壳，下一轮即将开始……';
      else hint = '准备迎战……';
    }
    if (D.els.Hint) D.els.Hint.textContent = def.waveHint ? (hint + ' ' + def.waveHint) : hint;
    // banner
    if (D.banner) {
      if (H.banner.t > 0 && !H.resultShown) {
        var bt = D.banner.querySelector('.t'), bs = D.banner.querySelector('.s');
        if (bt) { bt.textContent = H.banner.title; bt.style.color = H.banner.color; }
        if (bs) bs.textContent = H.banner.sub;
        D.banner.classList.add('hc-on');
      } else D.banner.classList.remove('hc-on');
    }
    // prompt
    if (D.prompt) {
      if (H.promptText && H.active && !H.resultShown) {
        var pt = D.prompt.querySelector('.t'), ps = D.prompt.querySelector('.s');
        if (pt) pt.textContent = H.promptText; if (ps) ps.textContent = H.promptSub;
        D.prompt.classList.add('hc-on');
      } else D.prompt.classList.remove('hc-on');
    }
  }

  /* ============================================================
     十二、战斗卡目标注入 / 安装钩子
     ============================================================ */
  function injectCardObjective(stageNo) {
    var def = STAGES['battle' + stageNo]; if (!def) return;
    var root = document.querySelector('.hy-battle'); if (!root || root.querySelector('.hc-card-obj')) return;
    var el = document.createElement('div'); el.className = 'hc-card-obj';
    el.innerHTML = '<div class="k">' + def.cardKicker + '</div><div class="t">作战目标 · ' + def.name + '</div><div class="m">' + def.objective + '</div><div class="f">失败条件：' + def.fail + '</div><div class="h">' + def.cardHint + '</div>';
    root.appendChild(el);
  }

  function installHooks() {
    if (!global.HuaiyuStory || global.HuaiyuStory.__hcHooked) return;
    var hs = global.HuaiyuStory;
    var origStart = hs.start, origGo = hs.go, origClose = hs.close;
    hs.start = function (storyKey) {
      H.inStory = (storyKey === 'shibuya_horde');
      hideResult(); H.pending = null; cleanupRuntime();
      return origStart.apply(this, arguments);
    };
    hs.go = function (id) {
      H.node = id || null;
      if (!origGo) return;
      return origGo.apply(this, arguments);
    };
    hs.close = function () {
      H.inStory = false; H.node = null; H.pending = null; hideResult(); cleanupRuntime();
      return origClose.apply(this, arguments);
    };
    hs.__hcHooked = true;
    var origDuel = global.startHuaiyuDuel;
    if (typeof origDuel === 'function') {
      global.startHuaiyuDuel = function (cfg) {
        var stageId = stageFromCfg(cfg);
        if (stageId && H.inStory) return startHordeBattle(stageId, cfg, origDuel);
        return origDuel.apply(this, arguments);
      };
    }
  }
  installHooks();

  /* ============================================================
     十三、调试 / 验证接口（仅本机，不依赖它进行正常玩法）
     ============================================================ */
  H.debug = {
    state: function () { return { active: H.active, started: H.started, stageId: H.stageId, elapsed: H.elapsed, enemies: H.enemies.length, waveIndex: H.waveIndex, waveActive: H.waveActive, rescue: H.rescue, barrier: H.barrier, defense: H.defense, kills: H.kills, breaches: H.breaches, boss: H.boss ? { mode: H.boss.mode, tele: H.boss.tele, teleT: H.boss.teleT, counterT: H.boss.counterT, phase2: H.boss.phase2, counters: H.boss.counters, attackCount: H.boss.attackCount } : null, loop: H.loop ? { state: H.loop.state, t: H.loop.t, finishers: H.loop.finishers, need: H.loop.need, hazard: !!H.loop.hazard, supportIdx: H.loop.supportIdx, supportCount: H.loop.supportCount } : null, B_hp: H.B ? H.B.hp : null, B_max: H.B ? H.B.maxHp : null, A_hp: H.A ? H.A.hp : null, A_max: H.A ? H.A.maxHp : null, resultShown: H.resultShown, pending: H.pending ? { win: H.pending.win } : null, errors: H.errors.slice() }; },
    setTimeScale: function (n) { H.timeScale = Math.max(.1, Math.min(20, +n || 1)); },
    // 测试用：直接触发一次玩家技能判定（不修改游戏内冷却也可走真实 castSkill）
    cast: function (slot) { handlePlayerCast(slot); },
    hurtGate: function (n) { H.rescue = Math.max(0, H.rescue - (n || 0)); },
    hurtDefense: function (n) { H.defense = Math.max(0, H.defense - (n || 0)); },
    hurtBoss: function (n) { if (H.B) { H.B.hp = Math.max(0, H.B.hp - (n || 0)); } },
    forceNextTele: function (kind) { if (H.boss) { H.boss.mode = 'idle'; H.boss.timer = 0.05; H.boss.nextTele = kind; } },
    spawn: function (kind) { return spawnEnemy(kind || 'zombie', H.center + 320, 1, 1); },
    clearEnemies: function () { for (var i = 0; i < H.enemies.length; i++) killEnemy(H.enemies[i], true); },
    result: function () { return H.lastResult; }
  };

  global.HordeCombat = {
    __installed: true,
    state: H,
    debug: H.debug,
    stages: STAGES,
    injectCardObjective: injectCardObjective,
    leaveToChapter: leaveToChapter,
    restartStage: restartStage
  };
})(window);
