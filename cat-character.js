/* 猫咪角色 · 唯一技能「领域展开」：对在场所有敌人每帧 1 点真实伤害，直至敌人死亡；专属 BGM 循环播放。
   仅可在主篇「人外魔境·新宿决战」（打宿傩）与训练场使用；其他模式/联机不可选。 */
(function () {
  'use strict';
  const C = window.CAT_CHARACTER = { active: false, startedAt: 0, ticks: 0, img: null, audio: null, bgmWasPlaying: false, el: null, titleEl: null, retryArmed: false };
  const SRC_IMG = 'img/cat-character.png', SRC_AUDIO = 'audio/cat-domain.mp3';
  function safe(fn) { try { return fn(); } catch (e) { return undefined; } }
  C.selectable = function () {
    // 仅主篇选人界面（含训练场复用）可选；乱斗编成/怀玉/涩谷等其他模式一律不可选
    return safe(() => {
      if (state !== 'start' || hyDuelOn || (typeof HY_DUEL !== 'undefined' && HY_DUEL && HY_DUEL.on)) return false;
      const se = document.getElementById('start'); if (!se || se.style.display === 'none') return false;
      const bw = document.getElementById('brawlSetup'); if (bw && bw.style.display && bw.style.display !== 'none') return false;
      return true;
    }) === true;
  };
  C.battleAllowed = function () {
    return safe(() => {
      if (typeof mode === 'undefined') return false;
      if (mode === 'train') return true;
      if (typeof brawl === 'function' && brawl()) return false;
      if (typeof hyDuelOn !== 'undefined' && hyDuelOn) return false;
      if (typeof HY_DUEL !== 'undefined' && HY_DUEL && HY_DUEL.on) return false;
      return true;
    }) === true;
  };
  // ---------- 外观：用抠好的猫咪图片替代 RIG 绘制，仍复用原版姿态/翻转/受击晃动 ----------
  C.img = new Image(); C.img.onload = function () {}; C.img.src = SRC_IMG;
  C.draw = function (c, pose) {
    const img = C.img; if (!img || !img.complete || !img.naturalWidth) return;
    const H = 66, W = H * img.naturalWidth / img.naturalHeight;
    const lean = pose ? (pose.lean || 0) : 0, bob = pose ? (pose.bob || 0) : 0, legA = pose ? (pose.legA || 0) : 0, legB = pose ? (pose.legB || 0) : 0, strike = pose ? (pose.strike || 0) : 0;
    const step = legA - legB, fr = (typeof frame !== 'undefined' ? frame : 0), breath = 1 + Math.sin(fr * 0.075) * 0.01;
    c.save();
    c.fillStyle = 'rgba(0,0,0,.24)'; c.beginPath(); c.ellipse(0, 1.5, W * 0.31, 3.4, 0, 0, Math.PI * 2); c.fill();
    c.translate(strike * 5, bob * 0.8 + Math.abs(step) * 2.0 - strike * 1.5);
    c.rotate(lean * 0.55 + step * 0.05 + strike * 0.05);
    c.scale(1 - Math.abs(step) * 0.012, breath * (1 + Math.abs(step) * 0.02));
    c.drawImage(img, -W / 2, -H, W, H);
    c.restore();
  };
  safe(() => {
    if (typeof RIG !== 'undefined' && RIG && typeof RIG.draw === 'function' && !RIG.draw.__catWrapped) {
      const orig = RIG.draw;
      const wrapped = function (c, key, rig, pose) { if (key === 'cat') { C.draw(c, pose); return; } return orig.apply(this, arguments); };
      wrapped.__catWrapped = true; RIG.draw = wrapped;
    }
  });
  // ---------- 音频 ----------
  C.audio = new Audio(); C.audio.preload = 'none'; C.audio.src = SRC_AUDIO; C.audio.loop = true; C.audio.volume = 0.82;
  function duckBgm() {
    safe(() => { if (typeof bgmAudio !== 'undefined' && bgmAudio && !bgmAudio.paused) { C.bgmWasPlaying = true; bgmAudio.pause(); } else C.bgmWasPlaying = false; });
  }
  function restoreBgm() { if (C.bgmWasPlaying) { C.bgmWasPlaying = false; safe(() => { if (typeof bgmAudio !== 'undefined' && bgmAudio) { const p = bgmAudio.play(); if (p && p.catch) p.catch(() => {}); } }); } }
  function playDomainAudio() {
    try { C.audio.currentTime = 0; const p = C.audio.play(); if (p && p.catch) p.catch(() => armRetry()); } catch (e) { armRetry(); }
  }
  function armRetry() {
    if (C.retryArmed) return; C.retryArmed = true;
    const kick = () => { if (!C.active) return; try { const p = C.audio.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {} remove(); };
    const remove = () => { C.retryArmed = false; window.removeEventListener('pointerdown', kick, true); window.removeEventListener('keydown', kick, true); };
    window.addEventListener('pointerdown', kick, true); window.addEventListener('keydown', kick, true);
  }
  // ---------- 领域画面提示 ----------
  function ensureOverlay() {
    if (C.el && document.body.contains(C.el)) return;
    const st = document.createElement('style'); st.id = 'catDomainStyle';
    st.textContent = '#catDomainOverlay{position:fixed;inset:0;z-index:7;pointer-events:none;opacity:0;transition:opacity .55s ease;background:radial-gradient(ellipse at 50% 46%,rgba(255,196,110,0) 34%,rgba(38,18,6,.28) 72%,rgba(10,5,4,.6) 100%);}#catDomainOverlay.on{opacity:1}#catDomainOverlay .cd-title{position:absolute;left:50%;top:11%;transform:translateX(-50%);font:700 clamp(20px,2.8vw,40px) "Noto Serif SC","STSong","Microsoft YaHei",serif;letter-spacing:.22em;color:#ffe3a3;text-shadow:0 0 22px rgba(255,170,70,.7),0 2px 0 #5a2e0e;white-space:nowrap}#catDomainOverlay .cd-sub{position:absolute;left:50%;top:calc(11% + clamp(28px,3.6vw,52px));transform:translateX(-50%);font:11px "Microsoft YaHei",sans-serif;letter-spacing:.18em;color:#ffd08a;opacity:.88;white-space:nowrap}';
    document.head.appendChild(st);
    C.el = document.createElement('div'); C.el.id = 'catDomainOverlay';
    C.el.innerHTML = '<div class="cd-title">领域展开 · 喵之领域</div><div class="cd-sub">对在场所有敌人每帧造成 1 点伤害 · 直至敌人死亡</div>';
    document.body.appendChild(C.el);
  }
  // ---------- 技能 ----------
  C.castR = function () {
    if (!C.battleAllowed()) { safe(() => floater(gojo.x, gojo.y - gojo.h - 30, '此处无法使用', '#ffb36a', 16)); return false; }
    if (C.active) { if (safe(() => train()) === true) { C.end(); safe(() => announce('领域收起', '喵之领域暂时关闭。', '#ffd08a', 90)); } return true; }
    C.active = true; C.startedAt = (typeof frame !== 'undefined' ? frame : 0); C.ticks = 0;
    ensureOverlay(); C.el.classList.add('on');
    safe(() => { if (typeof sfx !== 'undefined' && sfx.domain) sfx.domain(); });
    safe(() => { doFlash('#ffbd6a', .5); doShake(10); });
    safe(() => { announce('领域展开 · 喵之领域', '对在场所有敌人每帧造成 1 点真实伤害，直至敌人死亡。', '#ffb36a', 190); });
    safe(() => { if (gojo) burst(gojo.x, gojo.y - 40, 28, '#ffb36a', 6, 40); });
    duckBgm(); playDomainAudio();
    return true;
  };
  C.end = function () {
    if (!C.active) return; C.active = false; C.ticks = 0;
    if (C.el) C.el.classList.remove('on');
    try { C.audio.pause(); C.audio.currentTime = 0; } catch (e) {}
    restoreBgm();
  };
  C.tick = function () {
    if (!C.active) return;
    const okGame = safe(() => state === 'play' && gojo && gojo.hp > 0 && gojo.key === 'cat' && C.battleAllowed()) === true;
    if (!okGame) { C.end(); return; }
    C.ticks++;
    const training = safe(() => train()) === true;
    let enemyAlive = false;
    // 主故事/训练场的敌人：宿傩（训练场木桩不掉血，仅记录伤害；切换成宿傩/暴君测试时同样生效）
    if (typeof sukuna !== 'undefined' && sukuna && sukuna.hp > 0) {
      enemyAlive = true;
      safe(() => damageSukuna(1, 'cat_domain', 0, true, { ignoreLock: true, ignoreSpaceLock: true, catDomainTrue: true }));
    }
    // 在场魔虚罗：同样每帧 1 点（无视适应）
    if (typeof mahoraga !== 'undefined' && mahoraga && mahoraga.hp > 0) {
      enemyAlive = true;
      safe(() => { const before = mahoraga.hp; damageMahoraga(1, 'cat_domain', true, true); if (mahoraga.hp >= before && !training) mahoraga.hp = Math.max(0, mahoraga.hp - 1); });
    }
    if (!enemyAlive) { C.end(); return; }
    if (!training && !(sukuna && sukuna.hp > 0) && !(typeof mahoraga !== 'undefined' && mahoraga && mahoraga.hp > 0)) C.end();
  };
  C.state = function () { return { active: C.active, ticks: C.ticks, audioPaused: C.audio.paused, audioTime: C.audio.currentTime, overlay: !!(C.el && C.el.classList.contains('on')) }; };
  // 暂停/结算/退出兜底：领域期间游戏暂停时暂停 BGM，离开战斗则结束领域
  setInterval(function () {
    if (!C.active) return;
    const st = safe(() => state);
    if (st !== 'play') { C.end(); return; }
    const ps = safe(() => paused) === true;
    try { if (ps && !C.audio.paused) C.audio.pause(); else if (!ps && C.audio.paused) { const p = C.audio.play(); if (p && p.catch) p.catch(() => {}); } } catch (e) {}
  }, 180);
})();
