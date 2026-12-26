/* 白面具斑（“宇智波·斑” / 宇智波带土）—— 移植自 BVN 标准版 obito.swf
   普攻五段：20/30/40/40/60；Q 神威虚化；E 火遁·豪火球；F 神威·吸入；R 通灵术·外道魔像：天变地异。 */
(function () {
  'use strict';
  const O = window.OBITO_CHARACTER = { queue: [], combo: 0, comboExpire: 0, rHits: 0, rNext: 0, rTotal: 0, img: null, curAnim: '站立', animStart: 0, actionLabel: '', actionUntil: 0, actionStart: 0, sprites: {}, sndQueue: [],  gedo: { el: null, ctx: null, active: false, start: 0, dur: 2350, hitAt: 0, raf: 0 } };
  const safe = fn => { try { return fn(); } catch (e) { return undefined; } };
  O.img = new Image(); O.img.src = 'img/obito_w.png';
  // ---------- 原版音效（BVN 标准版 obito.swf 内嵌 DefineSound 导出） ----------
  // 白面具的动作标签和声音由 SWF 第一个形态单独导出。
  function queueSounds(label) {
    const labels=label==='招3'?['招3','招32','招2']:[label==='防御'?'招1':label];
    for(const key of labels)for(const event of window.MaskAudio?.events[key]||[]){
      let offset=event.offset*2;
      if(label==='招3')offset=Math.ceil((event.frame-273)*75/109);
      if(label==='必杀')offset=Math.ceil(event.offset*93/100);
      if(label==='超必杀'){
        // 现有魔像演出只有 2.35 秒，末两次雷击发生在第 129、138 帧。
        offset=event.frame<889?Math.round(event.offset*75/119):event.frame===889?129:138;
      }
      O.sndQueue.push({due:frame+offset,event});
    }
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // ---------- 原版逐帧动画（BVN 标准版 obito.swf · DefineSprite_449 · 1310 帧 / 41 个动作） ----------
  function animFrame(label) {
    try { const L = window.OBITO_ANIM && OBITO_ANIM.labels && OBITO_ANIM.labels[label]; return L || null; } catch (e) { return null; }
  }
  // 单张精灵图集（2048×2864，1028 帧角色本体）：开局一次性加载，战斗中零读盘/零解码
  O.atlases = [new Image()]; O.atlases[0].src = (window.OBITO_ATLAS_DATA || 'obito/atlas_0.png');
  O.sprite = function (idx) {
    let i = idx; while (i > 1 && !(window.OBITO_ANIM && OBITO_ANIM.frames[i - 1])) i--;
    if (!window.OBITO_ANIM || !OBITO_ANIM.frames[i - 1]) return null;
    const m = OBITO_ANIM.frames[i - 1], im = O.atlases[m[4] || 0];
    if (!im || !im.complete || !im.naturalWidth) return null;
    O._spriteIdx = i; return im;
  };
  function setAnim(label, hold) {
    // hold：动作持续帧数；不传则按原版 30fps→208 60fps 的 0.5 倍速播放完整长度
    const L = animFrame(label); if (!L) return;
    O.curAnim = label; O.animStart = frame;
    queueSounds(label);
    if (hold) { O.actionLabel = label; O.actionUntil = frame + hold; }
  }
  O.play = function (label, hold) { setAnim(label, hold || 0); };
  function enemy() { return (typeof sukuna !== 'undefined') ? sukuna : null; }
  function canHit() { return safe(() => state === 'play' && gojo && gojo.key === 'obito' && gojo.hp > 0) === true; }
  function hit(dmg, range, opts) {
    const g = gojo, s = enemy(); if (!g || !s || s.hp <= 0) return 0;
    const dx = (s.x - g.x) * (g.facing || 1), dy = Math.abs(s.y - g.y);
    if (dx < -25 || dx > range || dy > 118) return 0;
    const dealt = safe(() => damageSukuna(dmg, 'obito_skill', 0, false, opts || {})) || 0;
    if (dealt > 0) {
      try { burst(s.x, s.y - s.h * 0.55, 10, '#b39ddb', 5, 30); } catch (e) {}
    }
    return dealt;
  }
  // ---------- 绘制：Q版白面具带土（白底黑纹螺旋面具 + 深紫斗篷 + 锁链团扇） ----------
  // 神威起落点使用游戏帧计时，暂停时效果同步冻结。
  O.startBlinkFx = function (ox, oy) {
    O.blinkFx = { start: frame, ox, oy, x: gojo.x, y: gojo.y };
  };
  O.drawBlinkFx = function (c) {
    const b = O.blinkFx;
    if (!b || !gojo || gojo.key !== 'obito') return;
    const age = frame - b.start;
    if (age < 0 || age >= 30) { O.blinkFx = null; return; }
    const dir = gojo.facing || 1;
    function portal(x, y, p, reverse) {
      if (p <= 0 || p >= 1) return;
      const strength = Math.sin(Math.PI * p);
      c.save();
      c.translate((x - gojo.x) * dir, y - gojo.y - (gojo.h || 66) * 0.5);
      c.scale(0.32 + strength * 0.42, 1);
      c.globalAlpha *= strength * 0.85;
      const r = 27 + strength * 24;
      c.fillStyle = '#160e28';
      c.beginPath(); c.arc(0, 0, r * 0.78, 0, Math.PI * 2); c.fill();
      c.lineCap = 'round';
      for (let arm = 0; arm < 5; arm++) {
        c.strokeStyle = arm % 2 ? '#a98aff' : '#e0d0ff';
        c.lineWidth = arm % 2 ? 2.2 : 3.2;
        c.beginPath();
        for (let j = 0; j <= 22; j++) {
          const u = j / 22, a = arm * Math.PI * 2 / 5 + (reverse ? -1 : 1) * (p * 4 + u * 3.1);
          const rr = r * (0.12 + u * 0.88);
          if (j === 0) c.moveTo(rr * Math.cos(a), rr * Math.sin(a));
          else c.lineTo(rr * Math.cos(a), rr * Math.sin(a));
        }
        c.stroke();
      }
      c.restore();
    }
    portal(b.ox, b.oy, age / 22, true);
    portal(b.x, b.y, (age - 2) / 28, false);
    if (age < 15) {
      const dx = (b.ox - b.x) * dir, dy = b.oy - b.y;
      const fade = 1 - age / 15;
      c.save();
      c.globalAlpha *= fade * 0.65;
      c.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const y = -18 - i * 6;
        c.strokeStyle = i % 2 ? '#c8aaff' : '#7255bb';
        c.lineWidth = i % 2 ? 2 : 3;
        c.beginPath();
        c.moveTo(dx * 0.9, dy + y);
        c.quadraticCurveTo(dx * 0.5, y + Math.sin(i * 2 + age * 0.3) * 22, dx * 0.08, y);
        c.stroke();
      }
      c.restore();
    }
  };
  function drawBlinkSprite(c) {
    const b = O.blinkFx;
    if (!b) return false;
    const age = frame - b.start;
    if (age < 0 || age >= 20) return false;
    const label = animFrame('瞬步'), im = O.atlases[0];
    if (!label || !im || !im.complete || !im.naturalWidth) return false;
    const idx = label.start + Math.min(label.end - label.start, Math.floor(age * (label.end - label.start + 1) / 20));
    const sprite = O.sprite(idx), m = window.OBITO_ANIM?.frames[idx - 1];
    if (!sprite || !m) return false;
    const [ox, oy, w, h, , sx, sy] = m, s = 1.18;
    c.save(); c.imageSmoothingEnabled = false;
    c.globalAlpha *= 0.6 + 0.4 * Math.min(1, age / 6);
    c.drawImage(sprite, sx, sy, w, h, (ox - w / 2) * s, (-oy - h) * s, w * s, h * s);
    c.restore();
    return true;
  }
  function drawBody(c, pose) {
    if (window.ObitoS2?.active()) return ObitoS2.draw(c);
    if (drawBlinkSprite(c)) return;
    // 外道魔像直接画在角色层：位于白面具斑身后，不遮挡血条与技能栏
    try { if (O.drawGedoWorld) O.drawGedoWorld(c); } catch (e) {}
    // 原版超必杀帧里已经画好了站在魔像上的白面具斑，播放原版魔像时不再重复画一个本体
    try { if (O.gedo.active && O.gedoImg && O.gedoImg.complete && O.gedoImg.naturalWidth) return; } catch (e) {}
    // 原版第三技能帧（招3/招32/招2 274–382）已经画好了白面具斑与神威吸入特效，播放时不再重复画本体
    try { if (O.drawFWorld && O.drawFWorld(c)) return; } catch (e) {}
    // Q 神威虚化：原版 296–302 帧黑色神威漩涡（循环）
    try { if (O.drawPhaseWorld && O.drawPhaseWorld(c)) return; } catch (e) {}
    // 原版必杀帧（500–599）已经画好了白面具斑与整段火焰吐息，播放时不再重复画本体
    try { if (O.drawEWorld && O.drawEWorld(c)) return; } catch (e) {}
    // 优先绘制从标准版 SWF 导出的原版白面具斑逐帧精灵
    try {
      const L = animFrame(O.curAnim || '站立');
      if (L) {
        const oneShot = !(O.curAnim === '站立' || O.curAnim === '走' || O.curAnim === '防御');
        let off = Math.floor((frame - O.animStart) * 0.5);
        let idx = L.start + off; if (idx > L.end) idx = oneShot ? L.end : L.start + (off % Math.max(1, L.end - L.start + 1));
        if (O.curAnim === '被打') {
          // 普通受击：短促踉跄（被打帧 + 轻微震动），不倒地；重击/空中/强控才播 击飞→倒地→起身
          const dt = Math.max(0, Math.round((typeof frame !== 'undefined' ? frame : 0) - O.animStart));
          let HS;
          if (O.hurtHeavy) HS = [1042,1043,1044,1045,1054,1055,1056,1057,1058,1059,1060,1064,1068,1070,1074,1079,1083,1087,1088,1092,1096,1100,1102,1104,1106,1110,1114,1118];
          else { HS = [1042,1043,1044,1045,1044,1043,1044,1045,1044,1043,1042,1042]; c.save(); c.translate(Math.sin(dt * 1.9) * 3.2 * Math.max(0, 1 - dt / 12), -Math.abs(Math.sin(dt * 1.1)) * 1.6); }
          idx = HS[Math.min(HS.length - 1, dt)];
          if (!O.hurtHeavy) { /* 在下面绘制完恢复 */ }
        }
        const im = O.sprite(idx);
        if (im) {
          const m = window.OBITO_ANIM.frames[(O._spriteIdx || idx) - 1];
          if (m) {
            const s = 1.18, ox = m[0], oy = m[1], w = m[2], h = m[3];
            const phasing = !!(gojo && gojo._obitoPhase > 0);
            c.save();
            c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 1.5, 22, 3.6, 0, 0, Math.PI * 2); c.fill();
            if (phasing) c.globalAlpha = 0.42 + 0.22 * (0.5 + 0.5 * Math.sin(((typeof frame !== 'undefined' ? frame : 0)) * 0.35));
            c.imageSmoothingEnabled = false;
            c.drawImage(im, m[5], m[6], w, h, (ox - w / 2) * s, (-oy - h) * s, w * s, h * s);
            if (O.curAnim === '被打' && !O.hurtHeavy) { try { c.restore(); } catch (e) {} }
            c.restore();
            return;
          }
        }
      }
    } catch (e) {}
    // 回退：原版帧尚未加载时使用引擎内 Q 版绘制
    const lean = pose ? (pose.lean || 0) : 0, bob = pose ? (pose.bob || 0) : 0, legA = pose ? (pose.legA || 0) : 0, legB = pose ? (pose.legB || 0) : 0, strike = pose ? (pose.strike || 0) : 0;
    const step = legA - legB, fr = (typeof frame !== 'undefined' ? frame : 0), breath = 1 + Math.sin(fr * 0.075) * 0.012;
    const phasing = !!(gojo && gojo._obitoPhase > 0);
    c.save();
    c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(0, 1.5, 24, 4, 0, 0, Math.PI * 2); c.fill();
    c.translate(strike * 5, bob * 0.7 + Math.abs(step) * 1.7 - strike * 1.2);
    c.rotate(lean * 0.5 + step * 0.04 + strike * 0.06);
    c.scale(1 - Math.abs(step) * 0.01, breath * (1 + Math.abs(step) * 0.018));
    c.globalAlpha = phasing ? (0.42 + 0.22 * (0.5 + 0.5 * Math.sin(fr * 0.35))) : 1;
    // 腿 / 忍靴
    c.strokeStyle = '#1a1622'; c.lineCap = 'round'; c.lineWidth = 9;
    c.beginPath(); c.moveTo(-5, -22); c.lineTo(-5 - step * 4, -2); c.stroke();
    c.beginPath(); c.moveTo(5, -22); c.lineTo(5 + step * 4, -2); c.stroke();
    c.strokeStyle = '#453a5e'; c.lineWidth = 3.2;
    c.beginPath(); c.moveTo(-8 - step * 4, -1); c.lineTo(-1 - step * 4, -1); c.stroke();
    c.beginPath(); c.moveTo(2 + step * 4, -1); c.lineTo(9 + step * 4, -1); c.stroke();
    // 深紫长袍下摆
    c.fillStyle = '#4b3e6e'; c.beginPath(); c.moveTo(-15, -40); c.lineTo(15, -40); c.lineTo(20, -13); c.lineTo(7, -9); c.lineTo(0, -14); c.lineTo(-7, -9); c.lineTo(-20, -13); c.closePath(); c.fill();
    c.fillStyle = '#3a2f58'; c.beginPath(); c.moveTo(-20, -13); c.lineTo(-7, -9); c.lineTo(-11, -28); c.lineTo(-15, -40); c.closePath(); c.fill();
    c.fillStyle = '#62518f'; c.beginPath(); c.moveTo(-4, -42); c.lineTo(2, -42); c.lineTo(4, -14); c.lineTo(0, -11); c.lineTo(-4, -16); c.closePath(); c.fill();
    // 腰带与锁链
    c.fillStyle = '#cab97f'; c.fillRect(-16, -28, 32, 4.5);
    c.fillStyle = '#8f7f4f'; c.fillRect(-4, -29, 8, 7);
    // 手臂 / 黑手套
    c.strokeStyle = '#514277'; c.lineWidth = 8;
    c.beginPath(); c.moveTo(-12, -39); c.lineTo(-17 - strike * 10, -24 - strike * 12); c.stroke();
    c.beginPath(); c.moveTo(12, -39); c.lineTo(17 + strike * 14, -25 - strike * 12); c.stroke();
    c.strokeStyle = '#18141f'; c.lineWidth = 6.5;
    c.beginPath(); c.moveTo(-17 - strike * 10, -24 - strike * 12); c.lineTo(-18 - strike * 11, -20 - strike * 13); c.stroke();
    c.beginPath(); c.moveTo(17 + strike * 14, -25 - strike * 12); c.lineTo(19 + strike * 15, -21 - strike * 13); c.stroke();
    // 高领与头部
    c.fillStyle = '#2a213d'; c.beginPath(); c.ellipse(0, -46, 15, 8, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#f3f0ea'; c.beginPath(); c.ellipse(0, -55, 13.5, 14.5, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#bfb8ae'; c.lineWidth = 1; c.stroke();
    // 面具螺旋纹（同心弧 + 三勾玉）
    c.strokeStyle = '#5b5360'; c.lineWidth = 1.45;
    for (let r = 3; r <= 11; r += 3.2) { c.beginPath(); c.arc(0.5, -55, r, -2.5, 1.5); c.stroke(); }
    c.fillStyle = '#15121a'; c.beginPath(); c.arc(4.2, -57, 1.7, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(6, -52.5, 1.25, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(-1.5, -63, 1.1, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#9b1c23'; c.beginPath(); c.arc(0, -55, 2.3, 0, Math.PI * 2); c.fill();
    // 锁链 / 团扇背饰
    c.strokeStyle = '#9b8f76'; c.lineWidth = 1.6; c.beginPath(); c.arc(-4, -39, 11, 0.25, 2.75); c.stroke();
    c.strokeStyle = '#6e5f9b'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-16, -38); c.lineTo(-26, -7); c.stroke();
    c.restore();
  }
  O.draw = function (c, pose) {
    O.drawBlinkFx(c);
    const b = O.blinkFx, age = b ? frame - b.start : -1;
    c.save();
    try {
      if (b && age >= 0 && age < 10) {
        const t = age / 10, ease = t * t * (3 - 2 * t);
        c.translate((b.ox - b.x) * (gojo.facing || 1) * (1 - ease), (b.oy - b.y) * (1 - ease));
        c.globalAlpha *= 0.35 + 0.65 * ease;
      }
      return drawBody(c, pose);
    } finally { c.restore(); }
  };
  // ---------- R 超必杀演出：通灵术·外道魔像（独立全屏覆盖层） ----------
  function ensureGedo() {
    const g = O.gedo; if (g.el && document.body.contains(g.el)) return;
    const cv = document.createElement('canvas'); cv.id = 'obitoGedoOverlay';
    cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:1;opacity:0;';
    (document.getElementById('wrap') || document.body).appendChild(cv); g.el = cv; g.ctx = cv.getContext('2d');
  }
  function bolt(c, x1, y1, x2, y2, seed, lw, color) {
    c.save(); c.strokeStyle = color; c.lineWidth = lw; c.shadowColor = color; c.shadowBlur = 14; c.beginPath();
    const seg = 9; c.moveTo(x1, y1);
    for (let i = 1; i <= seg; i++) {
      const t = i / seg, r = Math.sin((i * 12.9898 + seed * 78.233) * 43758.5453) % 1;
      const j = i === seg ? 0 : (Math.abs(r) - 0.5) * 46 * Math.sin(t * Math.PI);
      c.lineTo(x1 + (x2 - x1) * t + j, y1 + (y2 - y1) * t);
    }
    c.stroke(); c.restore();
  }
  function drawGedoStatue(c, now, hit) {
    // 紫黑查克拉/地底阴影
    let gr = c.createRadialGradient(0, -300, 30, 0, -300, 390);
    gr.addColorStop(0, 'rgba(145,92,235,.30)'); gr.addColorStop(.55, 'rgba(75,35,130,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gr; c.beginPath(); c.ellipse(0, -300, 380, 400, 0, 0, Math.PI * 2); c.fill();
    // 地裂
    c.strokeStyle = '#120a18'; c.lineWidth = 9; c.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 150, Math.sin(a) * 34); c.stroke(); }
    c.strokeStyle = 'rgba(170,110,255,.45)'; c.lineWidth = 2.5;
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3; c.beginPath(); c.moveTo(Math.cos(a) * 25, Math.sin(a) * 6); c.lineTo(Math.cos(a) * 135, Math.sin(a) * 30); c.stroke(); }
    // 躯干（巨型枯木魔像）
    c.fillStyle = '#2a1f24'; c.strokeStyle = '#120b12'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(-95, 0); c.bezierCurveTo(-120, -120, -85, -260, -92, -380); c.bezierCurveTo(-60, -420, 60, -420, 92, -380); c.bezierCurveTo(85, -260, 120, -120, 95, 0); c.closePath(); c.fill(); c.stroke();
    // 树皮高光纹理
    c.strokeStyle = '#5a4148'; c.lineWidth = 4;
    for (const dx of [-55, -20, 22, 58]) { c.beginPath(); c.moveTo(dx * .7, -20); c.bezierCurveTo(dx * 1.3, -150, dx * .7, -270, dx, -370); c.stroke(); }
    c.strokeStyle = 'rgba(190,130,110,.28)'; c.lineWidth = 2;
    for (const dx of [-38, 5, 40]) { c.beginPath(); c.moveTo(dx, -80); c.lineTo(dx - 10, -190); c.lineTo(dx + 8, -310); c.stroke(); }
    // 双臂
    c.strokeStyle = '#2a1f24'; c.lineWidth = 62; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(-84, -345); c.lineTo(-190, -300); c.lineTo(-236, -165); c.stroke();
    c.beginPath(); c.moveTo(84, -345); c.lineTo(190, -300); c.lineTo(236, -165); c.stroke();
    c.strokeStyle = '#4c353d'; c.lineWidth = 12;
    c.beginPath(); c.moveTo(-110, -350); c.lineTo(-190, -310); c.lineTo(-230, -180); c.stroke();
    c.beginPath(); c.moveTo(110, -350); c.lineTo(190, -310); c.lineTo(230, -180); c.stroke();
    // 手腕锁链
    c.strokeStyle = '#9b8a68'; c.lineWidth = 7;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(side * (232 + (i % 2) * 6), -135 + i * 24, 9, 0, Math.PI * 2); c.stroke(); }
    }
    // 头颈
    c.save(); c.translate(0, -470);
    c.fillStyle = '#33252a'; c.beginPath(); c.ellipse(0, -88, 78, 96, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#120b12'; c.lineWidth = 6; c.stroke();
    // 头顶骨刺
    c.fillStyle = '#3e2b30';
    for (const [x, y, w, h] of [[-68, -145, 24, 58], [-34, -168, 26, 72], [0, -178, 30, 86], [34, -168, 26, 72], [68, -145, 24, 58]]) { c.beginPath(); c.moveTo(x - w / 2, y + 16); c.lineTo(x, y - h); c.lineTo(x + w / 2, y + 16); c.closePath(); c.fill(); c.stroke(); }
    // 下颚与巨口
    c.fillStyle = '#24171c'; c.beginPath(); c.ellipse(0, -22, 61, 46, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#09050b'; c.beginPath(); c.ellipse(0, -18, 42, 33, 0, 0, Math.PI * 2); c.fill();
    // 尖牙
    c.fillStyle = '#d9c9b0';
    for (let i = -3; i <= 3; i++) { const tx = i * 11; c.beginPath(); c.moveTo(tx - 5, -45); c.lineTo(tx, -24); c.lineTo(tx + 5, -45); c.closePath(); c.fill(); c.beginPath(); c.moveTo(tx - 4, 7); c.lineTo(tx, -9); c.lineTo(tx + 4, 7); c.closePath(); c.fill(); }
    // 九只眼（三排，随呼吸闪红/金）
    const eyePos = [[-52, -80], [-26, -94], [0, -99], [26, -94], [52, -80], [-38, -64], [-13, -72], [13, -72], [38, -64]];
    const pulse = 0.72 + 0.28 * Math.sin(now / 120);
    for (let i = 0; i < eyePos.length; i++) {
      const [ex, ey] = eyePos[i]; c.save(); c.shadowColor = '#ffb347'; c.shadowBlur = 18 * pulse; c.fillStyle = hit ? '#fff1b8' : '#ffbe55';
      c.beginPath(); c.ellipse(ex, ey, 9, 11, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#2a0f0f'; c.beginPath(); c.ellipse(ex, ey, 2.2, 7, 0, 0, Math.PI * 2); c.fill(); c.restore();
    }
    // 额头裂纹
    c.strokeStyle = 'rgba(190,140,120,.45)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-20, -140); c.lineTo(-8, -118); c.lineTo(-18, -104); c.moveTo(22, -142); c.lineTo(10, -120); c.lineTo(18, -108); c.stroke();
    c.restore();
    // 魔像周身飘散的紫黑查克拉粒子
    for (let i = 0; i < 18; i++) {
      const ph = (now / 900 + i * 0.37) % 1, a = i * 2.4 + ph * 1.4, r = 90 + ph * 190;
      c.fillStyle = i % 2 ? 'rgba(175,125,255,.5)' : 'rgba(255,150,80,.35)';
      c.beginPath(); c.arc(Math.cos(a) * r, -150 - ph * 330, 3 + (i % 3) * 2, 0, Math.PI * 2); c.fill();
    }
  }
  O.gedoImg = new Image(); O.gedoImg.src = (window.OBITO_GEDO && OBITO_GEDO.atlas) || 'obito/gedo_atlas.png';
  O.gedofxImg = new Image(); O.gedofxImg.src = (window.OBITO_GEDO_FX && OBITO_GEDO_FX.atlas) || 'obito/gedo_fx_atlas.png';
  O.eImg = new Image(); O.eImg.src = (window.OBITO_E && OBITO_E.atlas) || 'obito/e_atlas.png';
  O.eActive = false; O.eStart = 0; O.eDur = 1550;
  O.fImg = new Image(); O.fImg.src = (window.OBITO_F && OBITO_F.atlas) || 'obito/f_atlas.png';
  O.qAnimStart = 0;
  O.drawPhaseWorld = function (c) {
    if (!(typeof gojo !== 'undefined' && gojo && gojo.key === 'obito' && (gojo._obitoPhase || 0) > 0)) return false;
    const fd = window.OBITO_F, img = O.fImg; if (!fd || !fd.frames || !img || !img.complete || !img.naturalWidth) return false;
    const seq = [296, 297, 298, 299, 300, 301, 302, 301, 300, 299, 298, 297];
    const idx = seq[Math.floor(Math.max(0, (typeof frame !== 'undefined' ? frame : 0) - (O.qAnimStart || 0)) * 0.5) % seq.length], m = fd.frames[String(idx)];
    if (!m) return false;
    const ox = m[0], oy = m[1], w = m[2], h = m[3], sx = m[4], sy = m[5], s = 1.18;
    c.save(); c.imageSmoothingEnabled = false; c.globalAlpha = 0.92;
    c.drawImage(img, sx, sy, w, h, (ox - w / 2) * s, (-oy - h) * s, w * s, h * s);
    c.restore(); return true;
  };
  O.fActive = false; O.fStart = 0; O.fDur = 1250;
  O.drawFWorld = function (c) {
    if (!O.fActive) return false;
    const now = performance.now(), t = now - O.fStart; if (t > O.fDur) { O.fActive = false; return false; }
    const fd = window.OBITO_F, img = O.fImg; if (!fd || !fd.frames || !img || !img.complete || !img.naturalWidth) return false;
    const prog = Math.max(0, Math.min(0.9999, t / O.fDur)), seq = fd.seq, fi = seq[Math.min(seq.length - 1, Math.floor(prog * seq.length))], m = fd.frames[String(fi)];
    if (!m) return false;
    const ox = m[0], oy = m[1], w = m[2], h = m[3], sx = m[4], sy = m[5], s = 1.18;
    c.save(); c.imageSmoothingEnabled = false; c.drawImage(img, sx, sy, w, h, (ox - w / 2) * s, (-oy - h) * s, w * s, h * s); c.restore();
    return true;
  };
  O.drawEWorld = function (c) {
    if (!O.eActive) return false;
    const now = performance.now(), t = now - O.eStart; if (t > O.eDur) { O.eActive = false; return false; }
    const ed = window.OBITO_E, img = O.eImg; if (!ed || !ed.frames || !img || !img.complete || !img.naturalWidth) return false;
    const prog = Math.max(0, Math.min(0.9999, t / O.eDur)), seq = ed.seq, fi = seq[Math.min(seq.length - 1, Math.floor(prog * seq.length))], m = ed.frames[String(fi)];
    if (!m) return false;
    const ox = m[0], oy = m[1], w = m[2], h = m[3], sx = m[4], sy = m[5], s = 1.18;
    c.save(); c.imageSmoothingEnabled = false; c.drawImage(img, sx, sy, w, h, (ox - w / 2) * s, (-oy - h) * s, w * s, h * s); c.restore();
    return true;
  };
  O.drawGedoWorld = function (c) {
    const g = O.gedo; if (!g.active) return;
    const now = performance.now(), t = now - g.start; if (t > g.dur) { g.active = false; return; }
    const gd = window.OBITO_GEDO, himg = O.gedoImg;
    // 优先使用标准版 obito.swf 原版超必杀 833–890 / 942–950 的外道魔像帧
    if (gd && gd.frames && himg && himg.complete && himg.naturalWidth) {
      const seq = gd.seq;
      // 0~1.25s：魔像蓄力（原版 833–890 帧）；1.25s 后：保持原版 942–950 帧的魔像姿态
      const fi = (t < 1250) ? seq[Math.min(57, Math.floor(Math.max(0, t) / 1250 * 58))] : seq[58 + (Math.floor((t - 1250) / 120) % 9)];
      const m = gd.frames[String(fi)];
      if (m) {
        const ox = m[0], oy = m[1], w = m[2], h = m[3], sx = m[4], sy = m[5], s = 1.18;
        c.save(); c.globalAlpha = 0.97; c.imageSmoothingEnabled = false;
        c.drawImage(himg, sx, sy, w, h, (ox - w / 2) * s, (-oy - h) * s, w * s, h * s);
        c.restore();
        // 原版“外道魔像发射物”：889–903 弹体飞行，904–936 命中爆炸（仅在对应时段播放）
        try {
          const fx = window.OBITO_GEDO_FX, fimg = O.gedofxImg, s0 = (typeof sukuna !== 'undefined') ? sukuna : null;
          if (fx && fx.frames && fimg && fimg.complete && fimg.naturalWidth) {
            const fdir = gojo.facing || 1;
            const tx = Math.max(85, Math.min(430, s0 ? (s0.x - gojo.x) * fdir : 170));
            const ty = Math.max(-140, Math.min(20, s0 ? (s0.y - gojo.y) : 0));
            // 弹体：从魔像口部飞向敌人
            if (t >= 1120 && t <= 1660) {
              const p = (t - 1120) / 540, pfi = 889 + Math.min(14, Math.floor(p * 15)), pm = fx.frames[String(pfi)];
              if (pm) {
                const pw = pm[4], ph = pm[5], sc = 0.9, cx = -12 + (tx + 12) * p, cy = -112 + ((ty - 32) + 112) * p;
                c.save(); c.translate(cx, cy); c.rotate(Math.atan2((ty - 32) + 112, tx + 12));
                c.globalAlpha = 0.96; c.drawImage(fimg, pm[2], pm[3], pw, ph, -pw * sc / 2, -ph * sc / 2, pw * sc, ph * sc); c.restore();
              }
            }
            // 爆炸：落在敌人身上
            if (t >= 1540 && t <= 2350) {
              const p = (t - 1540) / 810, efi = 904 + Math.min(32, Math.floor(p * 33)), em = fx.frames[String(efi)];
              if (em) {
                const ew = em[4], eh = em[5], sc = 0.64, dw = ew * sc, dh = eh * sc;
                c.save(); c.globalAlpha = p > 0.86 ? Math.max(0.1, (1 - p) / 0.14) : 1;
                c.drawImage(fimg, em[2], em[3], ew, eh, tx - dw / 2, (ty - 8) - dh * 0.78, dw, dh); c.restore();
              }
            }
          }
        } catch (e) {}
        // 魔像打击时的紫/金雷击（叠在原版魔像上）
        const ht = now - g.hitAt;
        if (ht >= 0 && ht < 190) {
          const a = 1 - ht / 190;
          bolt(c, 150, -430, 105, -8, now * .01, 4.5 * a + 1.2, 'rgba(170,205,255,' + (0.9 * a) + ')');
          bolt(c, 20, -400, 120, -16, now * .013 + 2, 2.8 * a + 1, 'rgba(255,225,170,' + (0.85 * a) + ')');
        }
        return;
      }
    }
    // 回退：原版魔像图集尚未解码时的手绘魔像
    const rise = 1 - Math.pow(1 - Math.min(1, t / 700), 3);
    c.save();
    let sh = c.createRadialGradient(60, -110, 10, 60, -110, 200);
    sh.addColorStop(0, 'rgba(80,35,140,.32)'); sh.addColorStop(.6, 'rgba(40,14,70,.18)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = sh; c.beginPath(); c.ellipse(60, -110, 210, 230, 0, 0, Math.PI * 2); c.fill();
    c.globalAlpha = 0.86; c.translate(62, (1 - rise) * 250); c.scale(0.56, 0.56); drawGedoStatue(c, now, now - g.hitAt < 170); c.restore();
    const ht = now - g.hitAt;
    if (ht >= 0 && ht < 190) {
      const a = 1 - ht / 190;
      bolt(c, 140, -460, 100, -8, now * .01, 5 * a + 1.5, 'rgba(205,170,255,' + (0.85 * a) + ')');
      bolt(c, 15, -430, 125, -16, now * .013 + 2, 3 * a + 1, 'rgba(255,220,160,' + (0.8 * a) + ')');
    }
  };
  function drawGedo(now) {
    const g = O.gedo; if (!g.active) { g.raf = 0; return; }
    const cv = g.el, c = g.ctx, wrap = document.getElementById('wrap'), w = (wrap && wrap.clientWidth) || window.innerWidth, h = (wrap && wrap.clientHeight) || window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    const t = now - g.start; if (t > g.dur) { g.active = false; cv.style.opacity = '0'; g.raf = 0; return; }
    const fade = t > g.dur - 480 ? Math.max(0, (g.dur - t) / 480) : 1;
    cv.style.opacity = String(fade);
    // 压暗全场（紫黑）
    let vg = c.createRadialGradient(w * .48, h * .63, h * .12, w * .48, h * .63, Math.max(w, h) * .78);
    vg.addColorStop(0, 'rgba(35,12,55,.03)'); vg.addColorStop(.58, 'rgba(23,8,38,.24)'); vg.addColorStop(1, 'rgba(4,2,10,.64)');
    c.fillStyle = vg; c.fillRect(0, 0, w, h);
    // 魔像从地底升起的缓动
    const rise = 1 - Math.pow(1 - Math.min(1, t / 700), 3);
    const cx = w * .5, baseY = h * .86 + (1 - rise) * h * .62, sc = Math.min(w / 1280, h / 720) * 0.82;
    // 地面烟尘
    for (let i = 0; i < 16; i++) { const dx = (i - 7.5) * w * .035, rad = 80 + Math.sin(now / 180 + i) * 24; c.fillStyle = 'rgba(12,6,16,' + (0.30 * rise) + ')'; c.beginPath(); c.ellipse(cx + dx, h * .86 + 8, rad, rad * .22, 0, 0, Math.PI * 2); c.fill(); }
    c.save(); c.globalAlpha = 0.88; c.translate(cx, baseY); c.scale(sc, sc); drawGedoStatue(c, now, now - g.hitAt < 170); c.restore();
    // 雷击（每次魔像打击）
    const ht = now - g.hitAt; if (ht >= 0 && ht < 180) {
      const a = 1 - ht / 180, tx = cx + (Math.sin(now * .023) * w * .035), ty = h * .80;
      bolt(c, w * .47 + 20, 0, tx, ty, now * .01, 6 * a + 2, 'rgba(205,170,255,' + (0.85 * a) + ')');
      bolt(c, w * .47 - 90, 10, tx - 24, ty - 30, now * .013 + 3, 3.5 * a + 1, 'rgba(255,220,160,' + (0.85 * a) + ')');
      c.fillStyle = 'rgba(175,135,255,' + (0.12 * a) + ')'; c.fillRect(0, 0, w, h);
    }
    // 开场闪光
    if (t < 280) { c.fillStyle = 'rgba(195,160,255,' + (0.32 * (1 - t / 280)) + ')'; c.fillRect(0, 0, w, h); }
    g.raf = requestAnimationFrame(drawGedo);
  }
  O.startGedo = function () { try { const g = O.gedo; g.active = true; g.start = performance.now(); g.hitAt = 0; if (g.el) { g.el.style.display = 'none'; g.el.style.opacity = '0'; } } catch (e) {} };
  O.stopGedo = function () { try { const g = O.gedo; g.active = false; if (g.el) { g.el.style.display = 'none'; g.el.style.opacity = '0'; } } catch (e) {} };
  safe(() => {
    if (typeof RIG !== 'undefined' && RIG && typeof RIG.draw === 'function' && !RIG.draw.__obitoWrapped) {
      const orig = RIG.draw;
      const wrapped = function (c, key, rig, pose) { if (key === 'obito') { O.draw(c, pose); return; } return orig.apply(this, arguments); };
      wrapped.__obitoWrapped = true; RIG.draw = wrapped;
    }
  });
  // ---------- 普攻五段（source: k1~k5 = 20/30/40/40/60） ----------
  O.atk = function () {
    if (window.ObitoS2?.active()) return ObitoS2.cast('atk');
    if (!canHit()) return;
    const g = gojo; if (frame > O.comboExpire) O.combo = 0;
    O.combo = (O.combo % 5) + 1; const idx = O.combo, power = [20, 30, 40, 40, 60][idx - 1], range = idx >= 4 ? 112 : 84, kb = idx === 5 ? 9 : (idx >= 3 ? 4 : 2);
    O.comboExpire = frame + 40; setCd('atk', idx === 5 ? 26 : 12);
    setAnim(['砍1', '砍2', '砍3', '砍4', '砍5'][idx - 1], 34);
    O.queue.push({ due: frame + [8, 8, 10, 10, 14][idx - 1], kind: 'melee', power, range, kb, idx });
    try { fxRings.push({ x: g.x + g.facing * 38, y: g.y - 34, t: 0, dur: 11, r0: 8, r1: range * 0.85, color: idx === 5 ? '#b39ddb' : '#d6c7ff', w: idx === 5 ? 4 : 2.5 }); } catch (e) {}

  };
  // ---------- Q：神威虚化（穿透） ----------
  O.q = function () {
    if (window.ObitoS2?.active()) return ObitoS2.cast('q');
    if (!canHit()) return; const g = gojo; g._obitoPhase = 180; setCd('q', 480);
    O.qAnimStart = frame;
    // 虚化使用独立音效，不播放招式采样。
    O.curAnim = '防御'; O.animStart = frame;
    O.actionLabel = '防御'; O.actionUntil = frame + 40;
    window.S2Sound?.phase?.();
    safe(() => announce('神威 · 虚化', '身形没入时空间 —— 持续期间不会受到伤害。', '#c7b3ff', 110));
    try { burst(g.x, g.y - 38, 20, '#8f7bd8', 5, 36); doFlash('#8f7bd8', .18); doShake(4); } catch (e) {}

  };
  // ---------- E：火遁·豪火球之术 ----------
  O.e = function () {
    if (window.ObitoS2?.active()) return ObitoS2.cast('e');
    if (!canHit()) return; const g = gojo; setCd('e', 240);
    setAnim('必杀', 96);
    O.eActive = true; O.eStart = performance.now(); O.eDur = 1550;
    // 多段灼烧：5 段 × 26 = 130（与原单段总伤害一致）
    [28, 36, 44, 52, 60].forEach((off, i) => O.queue.push({ due: frame + off, kind: 'fire', power: 26, range: 480, idx: i, last: i === 4 }));
    try { doFlash('#ff9a4a', .16); doShake(4); fxRings.push({ x: g.x + g.facing * 32, y: g.y - 40, t: 0, dur: 12, r0: 6, r1: 44, color: '#ffb35a', w: 3 }); } catch (e) {}

  };
  // ---------- F：神威·吸入 ----------
  O.f = function () {
    if (window.ObitoS2?.active()) return ObitoS2.cast('f');
    if (!canHit()) return; const g = gojo; setCd('f', 480);
    setAnim('招3', 78);
    O.fActive = true; O.fStart = performance.now(); O.fDur = 1250;
    // 起手捕捉：范围内锁定目标，防止敌人在演出前 55 帧内跑出抓取范围
    O.fGuaranteed = false;
    try { const s = enemy(); if (s && s.hp > 0) { const dx = (s.x - g.x) * (g.facing || 1), dy = Math.abs(s.y - g.y); if (dx > -60 && dx < 320 && dy < 160) { O.fGuaranteed = true; s.stun = Math.max(s.stun || 0, 62); s.attacking = 0; s.telegraph = 0; s.vx = 0; } } } catch (e) {}
    O.queue.push({ due: frame + 55, kind: 'grab', power: 160, range: 180, guaranteed: O.fGuaranteed });
    try { announce('神威 · 吸入', '将身前目标拽入时空间。', '#b39ddb', 95); fxRings.push({ x: g.x + g.facing * 55, y: g.y - 40, t: 0, dur: 18, r0: 10, r1: 70, color: '#a78bfa', w: 4 }); } catch (e) {}

  };
  // ---------- R：通灵术·外道魔像：天变地异 ----------
  O.r = function () {
    if (window.ObitoS2?.active()) return ObitoS2.cast('r');
    if (!canHit()) return; const g = gojo; setCd('r', 1800); O.rHits = 7; O.rTotal = 7; O.rNext = frame + 84;
    setAnim('超必杀', 84);
    O.startGedo();
    safe(() => announce('通灵术 · 外道魔像', '天变地异 —— 外道魔像自地底升起，连环雷击！', '#b39ddb', 210));
    try { doFlash('#b39ddb', .35); doShake(14); burst(g.x, g.y - 30, 34, '#7e57c2', 7, 48); } catch (e) {}

  };
  O.blink = function () {
    if (window.ObitoS2?.active()) return ObitoS2.cast('blink');
    if (!canHit() || typeof blinkMove !== 'function') return;
    const ox = gojo.x, oy = gojo.y;
    setCd('blink', gojo.cdMax.blink);
    blinkMove(360, 25, 100, '#b69aff', '神威 · 瞬步');
    O.startBlinkFx(ox, oy);
    setAnim('瞬步', 20);
  };
  // 技能/普攻期间锁定左右移动；只有 Q 神威虚化期间允许移动
  O.moveLocked = function () {
    if (window.ObitoS2?.active()) return ObitoS2.locked();
    if (typeof gojo === 'undefined' || !gojo || gojo.key !== 'obito') return false;
    if ((gojo._obitoPhase || 0) > 0) return false;
    if (O.rHits > 0 || (O.gedo && O.gedo.active)) return true;
    if (O.actionLabel && typeof frame !== 'undefined' && frame < O.actionUntil) return true;
    if (O.queue && O.queue.length > 0) return true;
    return false;
  };
  O.isFireGuard = function () {
    if (window.ObitoS2?.active()) return false;
    if (typeof gojo === 'undefined' || !gojo || gojo.key !== 'obito') return false;
    if (!O.eActive) return false;
    const t = performance.now() - O.eStart;
    return t >= 0 && t <= O.eDur + 40;
  };
  O.isInvincible = function () {
    if (window.ObitoS2?.active()) return ObitoS2.invincible();
    if (typeof gojo === 'undefined' || !gojo || gojo.key !== 'obito') return false;
    if ((gojo._obitoPhase || 0) > 0) return true;
    return !!(O.gedo && O.gedo.active);
  };
  // ---------- 每帧推进 ----------
  O.tick = function () {
    if (window.ObitoS2?.active()) return ObitoS2.tick();
    const ok = canHit();
    if (!ok) { O.blinkFx = null; O.queue.length = 0; O.sndQueue.length = 0; O.rHits = 0; O.rTotal = 0; O.eActive = false; O.fActive = false; O.hurtAnimUntil = 0; O.lastHp = undefined; O.stopGedo(); if (typeof gojo !== 'undefined' && gojo && gojo._obitoPhase) gojo._obitoPhase = 0; return; }
    const g = gojo;
    if (g._obitoPhase > 0) { g._obitoPhase--; if (g._obitoPhase === 0) { try { floater(g.x, g.y - g.h - 24, '神威解除', '#c7b3ff', 14); } catch (e) {} } }
    // 火遁·豪火球（火焰吐息）抵挡全部远程：清除敌方弹道/光束/火斩
    if (O.isFireGuard()) {
      try {
        let blocked = 0;
        if (typeof projectiles !== 'undefined' && projectiles && projectiles.length) {
          for (let i = projectiles.length - 1; i >= 0; i--) {
            const p = projectiles[i]; if (p && (p.owner === g || (p.cast && p.cast.caster === g))) continue;
            const px = p && p.x !== undefined ? p.x : g.x + (g.facing || 1) * 120, py = p && p.y !== undefined ? p.y : g.y - 40;
            projectiles.splice(i, 1); blocked++;
            try { burst(px, py, 8, '#ffb35a', 4, 20); } catch (e) {}
          }
        }
        if (typeof BEAMS !== 'undefined' && BEAMS && BEAMS.length) {
          for (let i = BEAMS.length - 1; i >= 0; i--) {
            const b = BEAMS[i]; if (b && (b.owner === g || b.actor === g || (b.cast && b.cast.caster === g))) continue;
            BEAMS.splice(i, 1); blocked++;
          }
        }
        if (blocked > 0) { try { if (blocked >= 1 && (frame % 6 === 0)) floater(g.x + (g.facing || 1) * 60, g.y - 70, '火遁 · 抵消', '#ffb35a', 14); } catch (e) {} }
      } catch (e) {}
    }
    // 外道魔像演出期间：无敌（同时保留短帧无敌标记，覆盖其它判定路径）
    if (O.gedo && O.gedo.active) { g.blinkInvuln = Math.max(g.blinkInvuln || 0, 4); g.dodgeInvuln = Math.max(g.dodgeInvuln || 0, 4); }
    // 受击动画：用实际掉血检测代替 2 秒长的 hurtT，避免受击动作过长/错乱
    if (O.lastHp === undefined) O.lastHp = g.hp;
    if (g.hp < O.lastHp - 0.001) {
      const dmg = O.lastHp - g.hp;
      // 分级受击：小伤害只踉跄；重击（≥120）或空中受击/强控才击飞倒地
      const heavy = dmg >= 120 || !g.onGround || (g.stun || 0) >= 25 || (g.paralyze || 0) > 0 || (g.bind || 0) > 0;
      O.hurtHeavy = heavy;
      O.hurtAnimUntil = frame + (heavy ? 30 : 12);
      O.actionLabel = ''; O.actionUntil = 0;
      O.eActive = false; O.fActive = false;
      O.queue.length = 0; O.sndQueue.length = 0; O.fGuaranteed = false;
      O.curAnim = '被打'; O.animStart = frame;   // 每次受击都从头播放受击动作
    }
    O.lastHp = g.hp;
    // 原版时间轴音效触发
    O.sndQueue=O.sndQueue.filter(({due,event})=>{
      if(frame<due)return true;
      window.S2Sound?.play(event.id,0,event);
      return false;
    });
    // 动作状态机：出招动作优先，其次神威虚化/受击/空中/站立/行走
    let want = '';
    if (frame < (O.hurtAnimUntil || 0)) want = '被打';
    else if (g._obitoPhase > 0) want = '防御';
    else if (O.actionLabel && frame < O.actionUntil) want = O.actionLabel;
    else if (O.rHits > 0) want = '超必杀';
    else if (g.stun > 0 || g.paralyze > 0 || g.bind > 0) want = '被打';
    else if (!g.onGround) want = (g.vy || 0) < 0 ? '起跳' : '落';
    else if (Math.abs(g.vx || 0) > 0.35) want = '走';
    else want = '站立';
    if (want && want !== O.curAnim) { O.curAnim = want; O.animStart = frame; }
    for (let i = O.queue.length - 1; i >= 0; i--) {
      const q = O.queue[i]; if (frame < q.due) continue; O.queue.splice(i, 1);
      if (q.kind === 'melee') {
        const dealt = hit(q.power, q.range);
        const s = enemy(); if (dealt > 0 && s) { try { s.vx = (g.facing || 1) * q.kb; s.x += (g.facing || 1) * (q.idx === 5 ? 24 : 8); const stunT = [10, 12, 14, 16, 28][q.idx - 1] || 10; s.stun = Math.max(s.stun || 0, stunT); s.attacking = 0; s.telegraph = 0; floater(s.x, s.y - s.h - 12, dealt, '#e7d8ff', q.idx === 5 ? 22 : 16); } catch (e) {} }
      } else if (q.kind === 'fire') {
        const s = enemy(); const dealt = hit(q.power, q.range); const tx = g.x + (g.facing || 1) * Math.min(q.range, s ? Math.abs(s.x - g.x) : 300), ty = g.y - 40;
        try { const n = q.last ? 24 : 10; for (let k = 0; k < n; k++) burst(tx + (Math.random() - 0.5) * (q.last ? 90 : 60), ty + (Math.random() - 0.5) * 60, 2, k % 2 ? '#ff8a3a' : '#ffd36a', 5, q.last ? 44 : 30); if (q.last) doShake(8); } catch (e) {}
        if (dealt > 0 && s) { try { floater(s.x + (q.idx - 2) * 5, s.y - s.h - 10 - q.idx * 4, dealt, q.last ? '#ffd36a' : '#ffbf6a', q.last ? 20 : 15); s.stun = Math.max(s.stun || 0, q.last ? 20 : 4); s.attacking = 0; s.telegraph = 0; if (q.last) s.vx = (g.facing || 1) * 8; } catch (e) {} }
      } else if (q.kind === 'grab') {
        const s = enemy(); let dealt = 0;
        if (s && s.hp > 0 && q.guaranteed) {
          // 起手已锁定：原版神威漩涡到位时必定吸入，无论敌人中途移到哪里
          dealt = O.fGuaranteed ? safe(() => damageSukuna(q.power, 'obito_skill', 0, false, {})) || 0 : 0;
        }
        if (!dealt) dealt = hit(q.power, q.range);
        O.fGuaranteed = false;
        if (dealt > 0 && s) { try { const dir = g.facing || 1; s.x = g.x + dir * 58; s.vx = 0; s.stun = Math.max(s.stun || 0, 42); s.attacking = 0; s.telegraph = 0; floater(s.x, s.y - s.h - 12, dealt, '#d7c6ff', 22); burst(s.x, s.y - 40, 22, '#a78bfa', 7, 40); fxRings.push({ x: s.x, y: s.y - 36, t: 0, dur: 16, r0: 12, r1: 84, color: '#7ecbff', w: 4 }); } catch (e) {} }
        else { try { floater(g.x + g.facing * 75, g.y - 60, '神威 · 未命中', '#a78bfa', 13); } catch (e) {} }
      }
    }
    if (O.rHits > 0 && frame >= O.rNext) {
      const s = enemy(); const idx = O.rTotal - O.rHits; const power = idx === 6 ? 160 : 90; const dealt = hit(power, 900, { ignoreSpaceLock: false });
      O.gedo.hitAt = performance.now();
      const tx = s ? s.x : g.x + g.facing * 180, ty = s ? s.y - s.h * 0.5 : g.y - 80;
      try { burst(tx, ty, 26, idx % 2 ? '#b39ddb' : '#6d4c9f', 8, 48); doShake(idx === 6 ? 16 : 9); fxRings.push({ x: tx, y: ty, t: 0, dur: 16, r0: 14, r1: idx === 6 ? 150 : 90, color: '#c7b3ff', w: 4 }); } catch (e) {}
      if (dealt > 0) { try { floater(tx, ty - 24, dealt, '#e7d8ff', idx === 6 ? 26 : 18); if (s) { s.stun = Math.max(s.stun || 0, idx === 6 ? 36 : 10); s.attacking = 0; s.telegraph = 0; } } catch (e) {} }
      O.rHits--; O.rNext = frame + 9;
      if (O.rHits === 0) safe(() => announce('外道魔像 · 镇压', '', '#b39ddb', 60));
    }
  };
  O.state = function () { return { combo: O.combo, phase: (typeof gojo !== 'undefined' && gojo ? gojo._obitoPhase || 0 : 0), rHits: O.rHits, queue: O.queue.length }; };
})();
