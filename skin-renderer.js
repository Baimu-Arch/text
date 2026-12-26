/* 皮肤绘制（精简版）：仅临时替换角色配色并恢复；不绘制光环/羽翼/粒子/残影等额外特效 */
(function () {
  const R = {}; const PAL_KEYS = ['hair', 'hairDark', 'cloth', 'clothDark', 'lower', 'accent', 'skin', 'skinDark', 'trim', 'collar', 'cuff', 'pattern', 'patternColor', 'outfit', 'pin', 'eye', 'marks', 'skinFace', 'skinCloth', 'weapon', 'atk', 'katanaGrip'];
  // 用较深的衣装底色衬托发色与少量点缀色。
  const STYLES = {
    campus: ['#e6e8f0', '#34445e', '#b8d6eb', 'school'],
    cyber:  ['#b8e4ed', '#253047', '#d67caf', 'highneck'],
    east:   ['#e6c58c', '#792e37', '#edc77e', 'kimono'],
    abyss:  ['#ac9bcb', '#282237', '#b879b9', 'highneck'],
    ink:    ['#e2ded2', '#343b3d', '#c09c60', 'kimono'],
    cosmos: ['#b6c9ec', '#30345d', '#a5caff', 'hoodie'],
    meme:   ['#e5c4a0', '#44665f', '#e8b0ad', 'tee'],
    king:   ['#ead7aa', '#302719', '#e9bc68', 'kimono']
  };
  function paletteOf(skin) {
    if (!skin) return null;
    if (skin.palettes && skin.palettes[0]) return skin.palettes[0];
    const pal = skin.palette || ['#ffffff', '#888888', '#ffd45e']; const out = { cloth: pal[1], hair: pal[0], accent: pal[2], trim: pal[2] };
    const sh = (hex, k) => { try { const c = parseInt(hex.slice(1), 16); let r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255; r = Math.max(0, Math.min(255, Math.round(r + 255 * k))); g = Math.max(0, Math.min(255, Math.round(g + 255 * k))); b = Math.max(0, Math.min(255, Math.round(b + 255 * k))); return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1); } catch (e) { return hex; } };
    out.clothDark = sh(pal[1], -0.35); out.lower = sh(pal[1], -0.16); out.hairDark = sh(pal[0], -0.25); return out;
  }
  R.styleOf = function (skin) {
    if (!skin || skin.id === 'base') return null;
    if (!skin.palette && !skin.palettes && !skin.rig) return {};
    const original = paletteOf(skin) || {}, style = STYLES[skin.series];
    // 专属皮肤的绘制覆写（例如李季风执剑皮肤的原版 katana 武器 / 挥斩姿态 / 银发玄衣配色）
    const extra = skin.rig || {};
    if (!style || skin.palettes) return { ...original, pattern: 'none', ...extra };
    const [hair, cloth, accent, outfit] = style;
    const darken = (hex, factor) => {
      const n = parseInt(hex.slice(1), 16);
      return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255]
        .map(v => Math.round(v * factor).toString(16).padStart(2, '0')).join('');
    };
    return { hair, hairDark: darken(hair, .76), cloth, clothDark: darken(cloth, .64),
      lower: darken(cloth, .83), accent, trim: accent, collar: darken(cloth, .80),
      cuff: accent, pin: accent, pattern: 'none', outfit, ...extra };
  };
  function skinOf(g) {
    if (!g || !window.SKIN_SYSTEM) return null;
    if (g._skinId) return SKIN_DB.byId[g._skinId] || null;
    const side = (typeof A !== 'undefined' && g === A) ? 'A' : (typeof B !== 'undefined' && g === B ? 'B' : null); if (!side) return null;
    return SKIN_DB.byId[SKIN_SYSTEM.equippedForSide(g.key, side)] || null;
  }
  R.beforeDraw = function (cx, g, key) {
    const skin = skinOf(g); if (!skin || skin.hidden) return null;
    if (typeof RIG === 'undefined' || !RIG.CHARS || !RIG.CHARS[key]) return null;
    const pal = R.styleOf(skin); const rc = RIG.CHARS[key]; const gc = (typeof CHARS !== 'undefined' && CHARS[key] && CHARS[key] !== rc) ? CHARS[key] : null; const old = {}, oldG = {};
    // 保留角色原有服装结构，普通素体使用系列领型。
    if (rc.outfit || rc.robe || rc.openChest || !['gojo','yuji','fuzhu'].includes(key)) delete pal.outfit;
    if (key === 'gojo') { pal.eye = '#83d9ff'; pal.marks = '#3a475e'; }
    if (skin.palette || skin.palettes) {
      if (!rc.skull && !rc.muscle && !rc.stitches && !rc.openChest) pal.skinFace = true;
      if (pal.skinFace && ['gojo','yuji','fuzhu'].includes(key)) pal.skinCloth = true;
    }
    PAL_KEYS.forEach(k => { if (pal[k] !== undefined) { old[k] = [Object.hasOwn(rc,k), rc[k]]; rc[k] = pal[k]; if (gc) { oldG[k] = [Object.hasOwn(gc,k), gc[k]]; gc[k] = pal[k]; } } });
    return { key, old, oldG, gc };
  };
  R.afterDraw = function (cx, g, key, pose, token) {
    if (!token) return;
    function restore(obj, values) {
      for (const k in values) { const [had, value] = values[k]; if (had) obj[k] = value; else delete obj[k]; }
    }
    restore(RIG.CHARS[token.key], token.old);
    if (token.gc) restore(token.gc, token.oldG);
  };
  // 非刺猬头的皮肤（如李季风·执剑宗主的银发低马尾）需要自己的额发/发帽层。
  // 原理：原版骨架已经画了后发与马尾，这里只补被皮肤绘制覆盖掉的前发与高光。
  function drawStyledHairCap(c, ch, y, r) {
    const main = ch.hair || '#e8edf5', dark = ch.hairDark || '#9aa9bd';
    c.save();
    const gr = c.createLinearGradient(0, y - r * 1.46, 0, y + r * .38);
    gr.addColorStop(0, main); gr.addColorStop(.52, main); gr.addColorStop(1, dark);
    c.fillStyle = gr; c.strokeStyle = dark; c.lineWidth = r * .085; c.lineJoin = 'round';
    // 发帽外轮廓与斜分额发；保持原版 RIG 的扁平色块 + 轻渐变。
    c.beginPath();
    c.moveTo(-r * .98, y + r * .20);
    c.bezierCurveTo(-r * 1.24, y - r * .34, -r * 1.10, y - r * 1.02, -r * .56, y - r * 1.29);
    c.bezierCurveTo(-r * .18, y - r * 1.53, r * .56, y - r * 1.54, r * .93, y - r * .89);
    c.bezierCurveTo(r * 1.12, y - r * .52, r * 1.08, y - r * .15, r * .98, y + r * .06);
    c.quadraticCurveTo(r * .91, y - r * .42, r * .63, y - r * .62);
    c.quadraticCurveTo(r * .46, y - r * .30, r * .16, y - r * .46);
    c.quadraticCurveTo(r * .12, y - r * .34, r * .02, y - r * .29);
    c.quadraticCurveTo(-r * .18, y - r * .25, -r * .36, y - r * .52);
    c.quadraticCurveTo(-r * .64, y - r * .24, -r * .86, y - r * .10);
    c.quadraticCurveTo(-r * .90, y + r * .12, -r * .98, y + r * .20);
    c.closePath(); c.fill(); c.stroke();
    // 发束高光：冰银至浅蓝的细微提亮。
    c.strokeStyle = '#ffffff'; c.globalAlpha = .42; c.lineWidth = r * .065; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-r * .62, y - r * 1.00); c.quadraticCurveTo(-r * .16, y - r * 1.30, r * .35, y - r * 1.18); c.stroke();
    c.globalAlpha = .25;
    c.beginPath(); c.moveTo(-r * .76, y - r * .78); c.quadraticCurveTo(-r * .53, y - r * 1.06, -r * .08, y - r * 1.17); c.stroke();
    c.restore();
  }
  // 皮肤面部使用曲线眼形、虹膜高光和分层发束。
  R.drawStyledHead = function (c, ch, y, r) {
    if (!ch.skinFace) return false;
    c.save();
    for (const side of [-1, 1]) {
      c.save(); c.scale(side, 1);
      c.fillStyle = ch.skinDark || '#c99f8a';
      c.beginPath(); c.ellipse(r*.94, y+r*.14, r*.10, r*.19, -.15, 0, Math.PI*2); c.fill();
      c.fillStyle = '#f5ebe2';
      c.beginPath(); c.moveTo(r*.12,y+r*.05);
      c.quadraticCurveTo(r*.43,y-r*.20,r*.77,y-r*.02);
      c.quadraticCurveTo(r*.49,y+r*.22,r*.12,y+r*.05); c.fill();
      c.save(); c.clip();
      c.fillStyle = ch.eye || ch.accent || '#7289ad';
      c.beginPath(); c.ellipse(r*.45,y+r*.01,r*.13,r*.19,0,0,Math.PI*2); c.fill();
      c.fillStyle = '#283044';
      c.beginPath(); c.ellipse(r*.45,y+r*.01,r*.055,r*.13,0,0,Math.PI*2); c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(r*.49,y-r*.055,r*.045,0,Math.PI*2); c.fill(); c.restore();
      c.strokeStyle = ch.hairDark || '#403441'; c.lineWidth = r*.065; c.lineCap = 'round';
      c.beginPath(); c.moveTo(r*.12,y+r*.05);
      c.quadraticCurveTo(r*.43,y-r*.20,r*.77,y-r*.02); c.stroke();
      c.lineWidth = r*.055;
      c.beginPath(); c.moveTo(r*.20,y-r*.26);
      c.quadraticCurveTo(r*.44,y-r*.38,r*.70,y-r*.28); c.stroke();
      c.restore();
    }
    c.strokeStyle = ch.skinDark || '#bc8f7d'; c.lineWidth = r*.045; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0,y+r*.23); c.lineTo(-r*.035,y+r*.32); c.stroke();
    c.beginPath(); c.moveTo(-r*.15,y+r*.55);
    c.quadraticCurveTo(0,y+r*.57,r*.15,y+r*.53); c.stroke();
    c.restore();
    if (ch.hairType !== 'spike') { if (ch.hairType) drawStyledHairCap(c, ch, y, r); return true; }
    c.save();
    const hair = c.createLinearGradient(0,y-r*1.45,0,y-r*.1);
    hair.addColorStop(0,ch.hair); hair.addColorStop(.65,ch.hair); hair.addColorStop(1,ch.hairDark);
    c.fillStyle = hair;
    c.beginPath(); c.moveTo(-r*.98,y+r*.10);
    c.quadraticCurveTo(-r*1.12,y-r*.34,-r*.91,y-r*.65);
    c.quadraticCurveTo(-r*.97,y-r*.96,-r*.70,y-r*1.16);
    c.quadraticCurveTo(-r*.76,y-r*.90,-r*.64,y-r*.85);
    c.quadraticCurveTo(-r*.57,y-r*1.26,-r*.23,y-r*1.47);
    c.quadraticCurveTo(-r*.36,y-r*1.16,-r*.29,y-r*.98);
    c.quadraticCurveTo(-r*.04,y-r*1.35,r*.30,y-r*1.51);
    c.quadraticCurveTo(r*.13,y-r*1.21,r*.17,y-r*1.00);
    c.quadraticCurveTo(r*.43,y-r*1.32,r*.76,y-r*1.36);
    c.quadraticCurveTo(r*.54,y-r*1.11,r*.57,y-r*.92);
    c.quadraticCurveTo(r*.81,y-r*1.08,r*1.02,y-r*1.04);
    c.quadraticCurveTo(r*.80,y-r*.77,r*.94,y-r*.55);
    c.quadraticCurveTo(r*1.10,y-r*.17,r*.94,y+r*.07);
    c.lineTo(r*.76,y-r*.25);
    c.quadraticCurveTo(r*.51,y-r*.33,r*.36,y-r*.57);
    c.quadraticCurveTo(r*.16,y-r*.29,-r*.12,y-r*.30);
    c.quadraticCurveTo(r*.04,y-r*.48,-r*.01,y-r*.58);
    c.quadraticCurveTo(-r*.40,y-r*.23,-r*.75,y-r*.21);
    c.closePath(); c.fill();
    c.strokeStyle = '#ffffff'; c.globalAlpha *= .27; c.lineWidth = r*.035; c.lineCap = 'round';
    for(let i=0;i<4;i++){
      const x=-r*.64+i*r*.33;
      c.beginPath(); c.moveTo(x,y-r*.65);
      c.quadraticCurveTo(x-r*.03,y-r*.92,x+r*.18,y-r*(1.12+(i%2)*.12)); c.stroke();
    }
    c.restore(); return true;
  };
  R.drawCloth = function (c, ch, t, key) {
    if (!ch.skinFace || !['gojo','yuji','fuzhu'].includes(key)) return;
    const w=t.chest*.5, h=t.torso;
    c.save();
    c.beginPath(); c.moveTo(-w,-h); c.lineTo(w,-h);
    c.lineTo(w*.88,0); c.lineTo(-w*.88,0); c.closePath(); c.clip();
    const shade=c.createLinearGradient(-w,0,w,0);
    shade.addColorStop(0,ch.clothDark||ch.cloth);
    shade.addColorStop(.52,ch.cloth); shade.addColorStop(1,ch.cloth);
    c.fillStyle=shade; c.fillRect(-w,-h,w*2,h);
    c.fillStyle=ch.clothDark||ch.cloth;
    c.beginPath(); c.moveTo(-w*.78,-h); c.lineTo(-w*.36,-h);
    c.lineTo(-w*.14,-h*.33); c.lineTo(-w*.70,0); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(w*.77,-h); c.lineTo(w*.45,-h);
    c.lineTo(w*.22,-h*.43); c.lineTo(w*.67,0); c.closePath(); c.fill();
    c.strokeStyle=ch.accent; c.globalAlpha=.72; c.lineWidth=.55;
    c.beginPath(); c.moveTo(-w*.36,-h+2); c.lineTo(-w*.14,-h*.33); c.lineTo(-w*.58,-1); c.stroke();
    c.beginPath(); c.moveTo(w*.45,-h+2); c.lineTo(w*.22,-h*.43); c.lineTo(w*.57,-1); c.stroke();
    c.globalAlpha=1; c.fillStyle=ch.clothDark||ch.cloth;
    c.beginPath(); c.moveTo(-w*.54,-h-1); c.lineTo(w*.54,-h-1);
    c.lineTo(w*.39,-h+3.5); c.lineTo(-w*.39,-h+3.5); c.closePath(); c.fill();
    c.fillStyle=ch.accent; c.beginPath(); c.arc(w*.48,-h*.68,.85,0,Math.PI*2); c.fill();
    c.restore();
  };
  R.drawLeg = function (c, ch, t, hipY, side, ang) {
    if (!ch.skinCloth) return false;
    const w=t.legW, l=t.leg;
    c.save(); c.translate(side*t.hipSpread,hipY); c.rotate(-ang);
    const g=c.createLinearGradient(-w/2,0,w/2,0);
    g.addColorStop(0,ch.clothDark); g.addColorStop(.55,ch.lower||ch.cloth); g.addColorStop(1,ch.clothDark);
    c.fillStyle=g; c.beginPath(); c.moveTo(-w*.48,-1);
    c.quadraticCurveTo(-w*.54,l*.46,-w*.35,l-2);
    c.lineTo(w*.35,l-2); c.quadraticCurveTo(w*.55,l*.44,w*.48,-1); c.closePath(); c.fill();
    c.strokeStyle=ch.accent; c.globalAlpha=.35; c.lineWidth=.45;
    c.beginPath(); c.moveTo(w*.32,1); c.quadraticCurveTo(w*.38,l*.55,w*.23,l-4); c.stroke();
    c.globalAlpha=1; c.fillStyle=ch.clothDark;
    c.beginPath(); c.moveTo(-w*.39,l-4);
    c.quadraticCurveTo(-w*.43,l-1,-w*.47,l+.4);
    c.quadraticCurveTo(w*.16,l+1.2,w*.70,l+.2);
    c.quadraticCurveTo(w*.75,l-1.1,w*.39,l-2.3);
    c.lineTo(w*.30,l-4); c.closePath(); c.fill();
    c.strokeStyle=ch.accent; c.globalAlpha=.65; c.lineWidth=.6;
    c.beginPath(); c.moveTo(-w*.43,l+.1); c.quadraticCurveTo(w*.18,l+.8,w*.67,l+.05); c.stroke();
    c.restore(); return true;
  };
  R.drawArm = function (c, ch, t, x, y, ang, dark, short, lenMul) {
    if (!ch.skinCloth) return false;
    const w=t.armW*(short?.94:1), l=t.armL*(lenMul||1);
    c.save(); c.translate(x,y); c.rotate(-ang);
    const g=c.createLinearGradient(-w/2,0,w/2,0);
    g.addColorStop(0,ch.clothDark); g.addColorStop(.65,ch.cloth); g.addColorStop(1,ch.clothDark);
    c.fillStyle=g; c.beginPath(); c.moveTo(-w*.45,-w*.3);
    c.quadraticCurveTo(0,-w*.63,w*.45,-w*.3);
    c.quadraticCurveTo(w*.54,l*.4,w*.40,l*.76);
    c.lineTo(-w*.40,l*.76); c.quadraticCurveTo(-w*.55,l*.30,-w*.45,-w*.3); c.fill();
    c.fillStyle=ch.accent; c.globalAlpha=.8; c.fillRect(-w*.40,l*.68,w*.80,l*.075);
    c.globalAlpha=1; c.fillStyle=ch.skin;
    c.beginPath(); c.moveTo(-w*.33,l*.75); c.lineTo(w*.33,l*.75);
    c.lineTo(w*.30,l*.94); c.quadraticCurveTo(0,l*1.02,-w*.31,l*.94); c.closePath(); c.fill();
    c.fillStyle=ch.skinDark||ch.skin; c.beginPath(); c.ellipse(0,l*1.01,w*.39,w*.48,0,0,Math.PI*2); c.fill();
    c.fillStyle=ch.skin; c.beginPath(); c.ellipse(w*.07,l*1.01,w*.31,w*.39,0,0,Math.PI*2); c.fill();
    c.restore(); return true;
  };
  R.drawPreview = function (cv, skin) {
    if (!cv || !skin) return; const ctx = cv.getContext('2d'); const W = cv.width, H = cv.height; ctx.clearRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#171326'); g.addColorStop(1, '#0a0812'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const pal = R.styleOf(skin), accent = pal?.accent || '#a994d8';
    ctx.save();
    const light = ctx.createRadialGradient(W / 2, H * .44, 0, W / 2, H * .44, Math.max(W,H) * .48);
    light.addColorStop(0, accent + '32'); light.addColorStop(1, accent + '00');
    ctx.fillStyle = light; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    // 地面阴影
    ctx.save(); ctx.globalAlpha = .4; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(W * .5, H * .9 + 4, W * .16, H * .015, 0, 0, 6.283); ctx.fill(); ctx.restore();
    const custom = GameRoster.get(skin.char)?.draw;
    if (custom) return custom(ctx, W, H, skin);
    const sc = Math.min(W / 340, H / 430) * 3.15; const fake = { key: skin.char, facing: 1, _skinId: skin.id };
    try { drawCharBody(ctx, fake, W * .5, H * .9, sc, false); } catch (e) {}
  };
  window.SKIN_RENDERER = R;
})();
