/* ============================================================================
 *  涩谷尸潮 · 专属背景主题（horde-1 .. horde-4）  v0.14.0
 *  ---------------------------------------------------------------------------
 *  · 不改共享的 shibuya-1/2/3 / ShibuyaBg（涩谷事变保持原样）
 *  · 每个地点两张专属插画：horde_N_battle.jpg（实战宽景，地面线对齐）/ horde_N_story.jpg（对白构图）
 *  · 实战背景按镜头横向平移，与新宿/怀玉/涩谷共享同一套 1440×810 逻辑地图坐标（地面 y=740）
 *  · 中/高画质追加轻量雨丝、灯光呼吸、薄雾、远景人影/漂浮碎屑；低画质 / 减少动态时纯静态
 *  · 新图未加载完成时回退到已有的旧涩谷图（SHIBUYA_STREET / SHIBUYA_STATION / SHIBUYA_RUIN）
 * ========================================================================== */
(function (global) {
  'use strict';
  if (global.HordeBg && global.HordeBg.__installed) return;

  var LW = 1440, LH = 810, ARTW = 1920, ARTH = 1080, K = 0.75; // 1920→1440 / 1080→810
  var IMG = {};

  var MAPS = [
    { id: 'horde-1', theme: 'horde', v: 1, map: '涩谷尸潮', name: '十字路口 · 救援',
      img: 'bg/horde_1_battle.jpg', bg: 'bg/horde_1_story.jpg', fallback: 'bg/SHIBUYA_STREET.jpg',
      desc: '万圣节雨夜的涩谷十字路口：失灵广告屏、八公口、湿滑斑马线与街区远处的尸潮。', platforms: [] },
    { id: 'horde-2', theme: 'horde', v: 2, map: '涩谷尸潮', name: '地下防线',
      img: 'bg/horde_2_battle.jpg', bg: 'bg/horde_2_story.jpg', fallback: 'bg/SHIBUYA_STATION.jpg',
      desc: '地下商场与车站连接通道：卷帘门、破损灯箱、临时路障、清晰的绿色地面出口与远处人影。', platforms: [] },
    { id: 'horde-3', theme: 'horde', v: 3, map: '涩谷尸潮', name: '109 观景台',
      img: 'bg/horde_3_battle.jpg', bg: 'bg/horde_3_story.jpg', fallback: 'bg/SHIBUYA_RUIN.jpg',
      desc: '109 塔观景台：弧形玻璃幕墙、破碎窗面与倾倒的商业设施；黑红咒力沿墙柱与地板侵蚀。', platforms: [] },
    { id: 'horde-4', theme: 'horde', v: 4, map: '涩谷尸潮', name: '109 塔顶',
      img: 'bg/horde_4_battle.jpg', bg: 'bg/horde_4_story.jpg', fallback: 'bg/SHIBUYA_RUIN.jpg',
      desc: '109 塔顶开放平台：设备机房、天线、护栏与受损楼板；脚下是涩谷灯海，核心的咒力裂纹在楼板蔓延。', platforms: [] }
  ];

  if (global.HuaiyuMaps && global.HuaiyuMaps.MAPS) {
    MAPS.forEach(function (m) {
      if (!global.HuaiyuMaps.MAPS.some(function (x) { return x.id === m.id; })) global.HuaiyuMaps.MAPS.push(m);
    });
  }

  function getImg(src) {
    if (!src) return null;
    var im = IMG[src];
    if (!im) { im = new Image(); im.src = src; IMG[src] = im; }
    return im;
  }
  function isReady(im) { return !!(im && im.complete && im.naturalWidth > 0); }

  // 低画质 / 用户静态开关 / 系统减少动态 → 纯静态背景
  function isLowQuality() {
    if (global.HORDE_BG_STATIC === true) return true;
    try {
      if (typeof qualityNow === 'function' && qualityNow() === 'low') return true;
    } catch (e) {}
    try { if (global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches) return true; } catch (e) {}
    return false;
  }

  // 每场专属的轻量动效锚点（美术像素坐标 1920×1080）
  var ANIM = {
    1: {
      rain: { n: 26, alpha: 34, len: [22, 72], slant: -0.24 },
      glows: [
        { x: 330, y: 470, r: 130, c: [255, 150, 80], speed: 1.6, alpha: 30 },
        { x: 1505, y: 410, r: 150, c: [255, 95, 150], speed: 1.15, alpha: 26 },
        { x: 995, y: 665, r: 100, c: [255, 80, 90], speed: 2.1, alpha: 22 }
      ],
      smoke: [{ x: 960, y: 755, w: 760, h: 100, c: [120, 140, 210], a: 12 }],
      crowd: { x0: 790, x1: 1120, y: 748, yJit: 26, n: 14, size: 17, sway: 5 }
    },
    2: {
      rain: null,
      glows: [
        { x: 560, y: 742, r: 150, c: [100, 240, 215], speed: 1.25, alpha: 26 },
        { x: 735, y: 586, r: 44, c: [255, 72, 62], speed: 2.6, alpha: 48 },
        { x: 1204, y: 588, r: 40, c: [255, 72, 62], speed: 2.2, alpha: 42 },
        { x: 1430, y: 690, r: 95, c: [255, 150, 80], speed: 1.8, alpha: 24 }
      ],
      smoke: [{ x: 960, y: 650, w: 420, h: 80, c: [100, 150, 180], a: 12 }],
      crowd: { x0: 898, x1: 1022, y: 650, yJit: 14, n: 10, size: 22, sway: 4 }
    },
    3: {
      rain: { n: 12, alpha: 22, len: [16, 48], slant: -0.16, y0: 150, y1: 760 },
      glows: [
        { x: 192, y: 244, r: 58, c: [255, 72, 62], speed: 2.5, alpha: 48 },
        { x: 1740, y: 566, r: 54, c: [255, 72, 62], speed: 2.1, alpha: 42 },
        { x: 960, y: 640, r: 180, c: [130, 130, 240], speed: 0.8, alpha: 14 },
        { x: 1400, y: 842, r: 70, c: [255, 70, 100], speed: 1.4, alpha: 22 }
      ],
      smoke: [{ x: 960, y: 720, w: 650, h: 70, c: [120, 130, 200], a: 9 }],
      crowd: null
    },
    4: {
      rain: { n: 22, alpha: 28, len: [22, 66], slant: -0.3 },
      glows: [
        { x: 960, y: 838, r: 70, c: [255, 70, 110], speed: 1.7, alpha: 30 },
        { x: 188, y: 910, r: 52, c: [255, 76, 86], speed: 1.3, alpha: 26 },
        { x: 1720, y: 910, r: 52, c: [255, 76, 86], speed: 1.5, alpha: 24 },
        { x: 1872, y: 40, r: 30, c: [255, 70, 60], speed: 2.4, alpha: 56 }
      ],
      smoke: [
        { x: 960, y: 720, w: 840, h: 100, c: [120, 116, 190], a: 13 },
        { x: 520, y: 655, w: 620, h: 90, c: [86, 108, 190], a: 11 }
      ],
      crowd: null,
      debris: { n: 14, c: [255, 120, 90] }
    }
  };

  function radial(ctx, x, y, r, color, alpha) {
    if (alpha <= 0.004 || r <= 0) return;
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + color[0] + ',' + color[1] + ',' + color[2] + ',' + alpha.toFixed(3) + ')');
    g.addColorStop(0.45, 'rgba(' + color[0] + ',' + color[1] + ',' + color[2] + ',' + (alpha * 0.42).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(' + color[0] + ',' + color[1] + ',' + color[2] + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  function drawAnim(ctx, v, camx, t) {
    var A = ANIM[v]; if (!A) return;
    var i, a, x, y;
    // --- soft smoke / mist bands ---
    if (A.smoke) {
      for (i = 0; i < A.smoke.length; i++) {
        a = A.smoke[i];
        var drift = Math.sin(t * 0.22 + i * 1.7) * 34;
        var sx = (a.x - 420 + drift) * K - camx, sy = a.y * K, rw = a.w * K, rh = a.h * K;
        ctx.save();
        ctx.translate(sx + rw * 0.5, sy); ctx.scale(rw / rh, 1);
        radial(ctx, 0, 0, rh, a.c, (a.a / 255) * (0.78 + 0.22 * Math.sin(t * 0.35 + i)));
        ctx.restore();
      }
    }
    // --- breathing neon / alarm glows ---
    if (A.glows) {
      for (i = 0; i < A.glows.length; i++) {
        a = A.glows[i];
        var pulse = 0.55 + 0.45 * Math.sin(t * a.speed + i * 1.9);
        if (i === 1 && v === 1) pulse = (Math.sin(t * 9.0) > 0.86 ? 0.28 : 0.92) * (0.8 + 0.2 * Math.sin(t * 1.3)); // 广告屏闪烁
        var gx = a.x * K - camx, gy = a.y * K;
        if (gx < -160 || gx > LW + 160) continue;
        radial(ctx, gx, gy, a.r * K, a.c, (a.alpha / 255) * pulse);
      }
    }
    // --- distant silhouettes moving in the crowd zone ---
    if (A.crowd) {
      var C = A.crowd;
      ctx.save();
      for (i = 0; i < C.n; i++) {
        var seed = (i * 9301 + 49297 + v * 233) % 233280 / 233280;
        var u = (i + 0.5) / C.n;
        var ax = C.x0 + (C.x1 - C.x0) * u + Math.sin(t * 0.55 + i * 2.1) * C.sway + Math.sin(t * 0.21 + i) * 2;
        var ay = C.y + ((i * 37) % 10) / 10 * C.yJit;
        var hgt = C.size * (0.82 + seed * 0.42);
        var sx = ax * K - camx, sy = ay * K;
        if (sx < -30 || sx > LW + 30) continue;
        ctx.globalAlpha = 0.62;
        ctx.fillStyle = '#070b16';
        ctx.beginPath(); ctx.ellipse(sx, sy - hgt * 0.85, hgt * 0.17, hgt * 0.18, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(sx, sy - hgt * 0.36, hgt * 0.25, hgt * 0.48, 0, 0, Math.PI * 2); ctx.fill();
        if (i % 4 === 1) { ctx.globalAlpha = 0.5; ctx.strokeStyle = '#070b16'; ctx.lineWidth = Math.max(1.4, hgt * 0.1); ctx.beginPath(); ctx.moveTo(sx + hgt * 0.14, sy - hgt * 0.52); ctx.lineTo(sx + hgt * 0.42, sy - hgt * 0.78); ctx.stroke(); }
      }
      ctx.restore();
    }
    // --- light rain streaks (deterministic, no allocation of arrays) ---
    if (A.rain) {
      var R = A.rain, rn = R.n, y0 = (R.y0 || 0) * K, y1 = (R.y1 || ARTH) * K - y0;
      ctx.save(); ctx.strokeStyle = 'rgb(170,205,255)'; ctx.lineWidth = 1;
      for (i = 0; i < rn; i++) {
        var hs = (i * 7919 + 13) % 1000 / 1000;
        var hs2 = (i * 104729 + 71) % 1000 / 1000;
        var ln = (R.len[0] + (R.len[1] - R.len[0]) * hs2) * K;
        x = ((hs * (LW + 120) + t * 26 * (0.5 + hs2)) % (LW + 140)) - 70;
        y = y0 + ((hs2 * y1 + t * 235 * (0.7 + hs * 0.6)) % Math.max(1, y1));
        ctx.globalAlpha = (R.alpha / 255) * (0.45 + 0.55 * hs2);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + ln * R.slant, y + ln); ctx.stroke();
      }
      ctx.restore();
    }
    // --- drifting debris / embers (rooftop) ---
    if (A.debris) {
      var D = A.debris;
      ctx.save();
      for (i = 0; i < D.n; i++) {
        var s1 = (i * 5101 + 97) % 997 / 997, s2 = (i * 3301 + 41) % 991 / 991;
        var dx = 260 + s1 * 1420 + Math.sin(t * (0.3 + s2 * 0.3) + i * 1.3) * 34;
        var dy = 330 + s2 * 430 + Math.cos(t * (0.24 + s1 * 0.25) + i) * 22 - ((t * (7 + s2 * 9)) % 70);
        var sxp = dx * K - camx, syp = dy * K;
        if (sxp < -20 || sxp > LW + 20) continue;
        if (i % 3 === 0) {
          ctx.globalAlpha = 0.45 + 0.3 * Math.sin(t * 2 + i);
          ctx.fillStyle = 'rgb(' + D.c[0] + ',' + D.c[1] + ',' + D.c[2] + ')';
          ctx.beginPath(); ctx.arc(sxp, syp, 1.3 + s1 * 1.6, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.save(); ctx.translate(sxp, syp); ctx.rotate(t * (0.3 + s1 * 0.5) + i);
          ctx.globalAlpha = 0.55; ctx.fillStyle = '#12172a'; ctx.strokeStyle = 'rgba(255,120,110,0.5)'; ctx.lineWidth = 1;
          var sz = 2.2 + s2 * 3.2;
          ctx.beginPath(); ctx.moveTo(0, -sz); ctx.lineTo(sz * 0.7, 0); ctx.lineTo(0, sz); ctx.lineTo(-sz * 0.7, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
      }
      ctx.restore();
    }
  }

  function draw(ctx, map, cam, t) {
    var v = (map && map.v) || 1, def = MAPS[v - 1] || MAPS[0], camx = (cam && cam.x) || 0;
    var low = isLowQuality();
    // 1) dedicated battle image
    var im = getImg(def.img);
    if (isReady(im)) {
      ctx.drawImage(im, -camx, 0, LW, LH);
      if (!low) { drawAnim(ctx, v, camx, (typeof t === 'number' && isFinite(t)) ? t : 0); }
      return;
    }
    // 2) fallback: existing shibuya asset (kept as rollback / while loading)
    var fb = getImg(def.fallback);
    if (isReady(fb)) { ctx.drawImage(fb, -camx, 0, LW, LH); return; }
    // 3) final fallback: dark gradient (never blank / never missing file)
    var g = ctx.createLinearGradient(0, 0, 0, LH);
    g.addColorStop(0, '#0a0d24'); g.addColorStop(0.55, '#1c1840'); g.addColorStop(1, '#060812');
    ctx.fillStyle = g; ctx.fillRect(0, 0, LW, LH);
    // subtle horizon glow so the fallback still reads as a place
    ctx.fillStyle = 'rgba(255,120,90,.10)'; ctx.fillRect(-camx, LH * 0.62, LW, 70);
  }

  global.HordeBg = {
    __installed: true,
    draw: draw,
    maps: MAPS,
    lowQuality: isLowQuality,
    preload: function () { MAPS.forEach(function (m) { getImg(m.img); getImg(m.fallback); }); }
  };
})(window);
