/* ============================================================================
 *  立绘展示适配层（v0.15.0）
 *  ---------------------------------------------------------------------------
 *  · 读取 PORTRAIT_MANIFEST；仅对 upgraded:true 的条目在战前对阵中叠加 por/ 透明立绘
 *  · 每名角色独立 scale / x / bottom / facing；内容加载失败自动移除叠加层，回退原 kard 卡图
 *  · 不修改战斗模型、技能或命中；只影响战前卡面展示（剧情 CAST 由 huaiyu-story.js 的图片路径接入）
 * ========================================================================== */
(function (global) {
  'use strict';
  if (global.PortraitSys && global.PortraitSys.__installed) return;
  var P = global.PORTRAIT_MANIFEST;
  if (!P) return;

  function ensureCss() {
    if (document.getElementById('porStyle')) return;
    var st = document.createElement('style'); st.id = 'porStyle';
    st.textContent = [
      '.b-vs .side.por-carded::before,.b-vs .side.por-carded::after{display:none !important;}',
      '.b-vs .side.por-carded img.por-standee{position:absolute !important;left:var(--por-x,50%) !important;right:auto !important;bottom:var(--por-bottom,-5%) !important;top:auto !important;height:var(--por-h,108%) !important;width:auto !important;max-width:none !important;max-height:none !important;transform:translateX(-50%) scaleX(var(--por-fx,1)) scale(var(--por-scale,1)) !important;transform-origin:50% 100% !important;z-index:3 !important;pointer-events:none !important;filter:drop-shadow(0 14px 30px rgba(0,0,0,.55));}',
      '.b-vs .side.por-carded span{z-index:5 !important;}',
      '.b-vs .side.por-carded{background:radial-gradient(ellipse at 50% 62%,rgba(80,36,44,.36) 0%,rgba(8,6,14,0) 68%);}',
      '.por-cast-img{image-rendering:auto;}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function applySide(side, name) {
    if (!side) return;
    // clear previous injected standee
    var old = side.querySelector('img.por-standee'); if (old) old.remove();
    side.classList.remove('por-carded');
    var e = P.resolve(name);
    if (!e || !e.upgraded) return;           // 旧 kard 卡图保持原样
    var img = document.createElement('img');
    img.className = 'por-standee'; img.alt = ''; img.decoding = 'async';
    var isRight = /\br\b/.test(side.className);
    var fx = (e.facing || 1) * (isRight ? -1 : 1);   // 面向中央 VS
    side.style.setProperty('--por-scale', e.scale || 1);
    side.style.setProperty('--por-x', e.x || '50%');
    side.style.setProperty('--por-bottom', e.bottom || '-5%');
    side.style.setProperty('--por-h', e.h || '108%');
    side.style.setProperty('--por-fx', fx);
    img.onload = function () { if (img.parentNode === side) side.classList.add('por-carded'); };
    img.onerror = function () { side.classList.remove('por-carded'); if (img.parentNode) img.parentNode.removeChild(img); };
    img.src = e.src;
    side.appendChild(img);
  }

  function applyBattleCard(n) {
    ensureCss();
    var root = document.querySelector('.hy-battle'); if (!root) return;
    var sides = root.querySelectorAll('.b-vs .side');
    if (!sides.length) return;
    var names = [n && n.mateName, n && n.foeName];
    for (var i = 0; i < sides.length && i < 2; i++) {
      var span = sides[i].querySelector('span');
      var nm = names[i] || (span ? span.textContent : '');
      applySide(sides[i], nm);
    }
  }

  function preload(ids) {
    (ids || []).forEach(function (id) { var e = P.resolve(id); if (e && e.upgraded && e.src) { var im = new Image(); im.src = e.src; } });
  }

  global.PortraitSys = {
    __installed: true,
    manifest: P,
    resolve: P.resolve,
    applyBattleCard: applyBattleCard,
    applySide: applySide,
    preload: preload,
    stats: P.stats
  };
})(window);
