/* 皮肤预览与穿戴面板。选择只改变预览，确认后才写入存档。 */
(function () {
  const $ = s => document.querySelector(s);
  const DB = window.SKIN_DB, S = window.SKIN_SYSTEM;
  if (!DB || !S) return;
  const U = { char: S.CH_KEYS[0], skinId: 'base', open: false, compare: false };
  const baseName = () => U.char === 'obito' ? '白面具（原皮）' : '原始外观';
  const current = () => U.skinId === 'base'
    ? { id: 'base', char: U.char, name: baseName() }
    : DB.byId[U.skinId] || { id: 'base', char: U.char, name: baseName() };

  function toast(text) {
    const el = $('#sknToast'); if (!el) return;
    el.textContent = text; el.classList.add('show');
    clearTimeout(el._timer); el._timer = setTimeout(() => el.classList.remove('show'), 1800);
  }
  function build() {
    if ($('#sknRoot')) return;
    const root = document.createElement('div'); root.id = 'sknRoot';
    root.innerHTML = `<div id="sknPicker" class="skn-hide" role="dialog" aria-label="皮肤选择">
      <div class="skn-panel">
        <div class="skn-head"><h2>皮肤 <small>SKIN</small></h2>
          <button type="button" id="sknReset" class="skn-close">恢复原皮</button>
          <button type="button" id="sknClose" class="skn-close">关闭 ✕</button></div>
        <div class="skn-main">
          <div id="sknChars" class="skn-chars"></div>
          <div class="skn-stage"><canvas id="sknStage"></canvas>
            <div class="skn-stage-tools"><span id="sknStageLabel"></span>
              <button type="button" id="sknCompare" class="skn-close">对比原皮</button></div></div>
          <div class="skn-side"><div id="sknCur"></div><div id="sknPalette" aria-label="皮肤配色"></div>
            <div id="sknList" class="skn-list"></div><button type="button" id="sknEquip" class="skn-equip">穿戴</button></div>
        </div>
      </div></div><div id="sknToast" role="status"></div>`;
    document.body.appendChild(root);
    const anchor = $('#sknEntry') || $('#crEntry') || $('#titleScreen .title-btn.mode');
    if (anchor && !$('#sknEntryBtn')) {
      const b = document.createElement('button'); b.id = 'sknEntryBtn'; b.type = 'button';
      b.className = 'title-btn mode';
      b.innerHTML = '<span>🎨</span><strong style="letter-spacing:3px">皮肤</strong><em style="display:block;font-style:normal;font-size:10px;opacity:.65">预览与穿戴衣装</em>';
      b.onclick = open; anchor.parentNode.insertBefore(b, anchor.nextSibling);
    }
    $('#sknClose').onclick = close;
    $('#sknReset').onclick = () => {
      const saved = S.equip(U.char, 'base');
      U.skinId = 'base'; U.compare = false;
      toast(saved ? '已恢复原皮' : '已恢复原皮，本次未能保存'); render();
    };
    $('#sknCompare').onclick = () => { U.compare = !U.compare; updateStage(); preview(); };
    $('#sknEquip').onclick = () => {
      const sk = current(), saved = S.equip(U.char, sk.id);
      toast((saved ? '已穿戴：' : '已应用，未能保存：') + sk.name); render();
    };
  }
  function open() {
    build(); U.skinId = S.effectiveEquipped(U.char); U.compare = false;
    const title = $('#titleScreen'); if (title) title.style.display = 'none';
    $('#sknPicker').classList.remove('skn-hide'); U.open = true; render();
  }
  function close() {
    if (!U.open) return;
    $('#sknPicker').classList.add('skn-hide'); U.open = false;
    try { showTitle(); } catch (e) {}
  }
  function updateStage() {
    $('#sknStageLabel').textContent = U.compare ? '原皮对比' : '外观预览';
    $('#sknCompare').textContent = U.compare ? '查看所选' : '对比原皮';
    $('#sknCompare').disabled = U.skinId === 'base';
  }
  function preview() {
    if (!U.open) return;
    const cv = $('#sknStage'), w = cv.clientWidth, h = cv.clientHeight;
    if (w < 10 || h < 10) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
    SKIN_RENDERER.drawPreview(cv, U.compare ? { id: 'base', char: U.char } : current());
  }
  function render() {
    const chars = $('#sknChars'), list = $('#sknList'), sk = current();
    const equipped = S.effectiveEquipped(U.char);
    chars.replaceChildren();
    for (const key of S.CH_KEYS) {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'skn-char' + (key === U.char ? ' active' : '');
      b.textContent = GameRoster.get(key).name;
      b.setAttribute('aria-pressed', String(key === U.char));
      b.onclick = () => {
        U.char = key; U.skinId = S.effectiveEquipped(key); U.compare = false;
        list.scrollTop = 0; render();
      };
      chars.appendChild(b);
    }
    const scroll = list.scrollTop; list.replaceChildren();
    function item(id, name, quality, color) {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'skn-item' + (id === sk.id ? ' active' : '') + (id === equipped ? ' equipped' : '');
      b.setAttribute('aria-pressed', String(id === sk.id));
      const dot = document.createElement('span'); dot.className = 'skn-dot'; dot.style.background = color;
      const title = document.createElement('span'); title.className = 'skn-item-name'; title.textContent = name;
      const sub = document.createElement('small'); sub.textContent = quality + (id === equipped ? ' · 已穿戴' : '');
      b.append(dot, title, sub);
      b.onclick = () => { U.skinId = id; U.compare = false; render(); };
      list.appendChild(b);
    }
    item('base', baseName(), '原皮', '#e2e5ee');
    for (const s of GameRoster.get(U.char).skins) {
      const q = DB.QUALITY[s.quality];
      item(s.id, s.name, q?.n || '皮肤', q?.color || '#9ec7d8');
    }
    list.scrollTop = scroll;
    const info = $('#sknCur'); info.replaceChildren();
    const name = document.createElement('div'); name.className = 'skn-cur-name'; name.textContent = sk.name;
    const detail = document.createElement('div'); detail.className = 'skn-cur-q';
    if (sk.id === 'base') detail.textContent = '原皮' + (equipped === 'base' ? ' · 已穿戴' : '');
    else {
      const q = DB.QUALITY[sk.quality];
      detail.style.color = q?.color || '#ddd';
      detail.textContent = (q?.n || '皮肤') + ' · ' + (DB.SERIES[sk.series]?.short || '') + (equipped === sk.id ? ' · 已穿戴' : '');
    }
    info.append(name, detail);
    if (sk.desc) { const p = document.createElement('p'); p.textContent = sk.desc; info.appendChild(p); }
    const palette = $('#sknPalette'); palette.replaceChildren();
    const style = SKIN_RENDERER.styleOf(sk);
    for (const [label, color] of [['头发', style?.hair], ['衣装', style?.cloth], ['点缀', style?.accent]]) {
      if (!color) continue;
      const chip = document.createElement('span'); chip.className = 'skn-chip';
      const dot = document.createElement('i'); dot.style.backgroundColor = color;
      chip.append(dot, document.createTextNode(label)); palette.appendChild(chip);
    }
    const equip = $('#sknEquip'), done = sk.id === equipped;
    equip.disabled = done; equip.classList.toggle('done', done);
    equip.textContent = done ? '当前已穿戴' : sk.id === 'base' ? '穿戴原皮' : '穿戴';
    updateStage(); requestAnimationFrame(preview);
  }
  window.addEventListener('resize', preview);
  document.addEventListener('keydown', e => {
    if (U.open && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); }
  }, true);
  window.SKIN_UI = { open, close, refresh: () => { if (U.open) render(); }, toast };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
