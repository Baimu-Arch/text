/* ============================================================================
 *  涩谷事变 · 剧本 + 战斗背景（第二套剧情数据）
 *  ---------------------------------------------------------------------------
 *  · 对白底图用原剧图（bg/SEGU.jpg、盘星长廊、最强之死、薨星宫）
 *  · 战斗背景自绘：window.ShibuyaBg（程序化雨夜十字路口，不新增美术资源）
 * ========================================================================== */
(function (global) {
  'use strict';

  /* ============================================================
     ① 战斗背景 · 自绘涩谷十字路口（雨夜）
     ============================================================ */
  function h01(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  function sky(ctx, vw, vh, t) {
    var g = ctx.createLinearGradient(0, 0, 0, vh * 0.86);
    g.addColorStop(0, '#05060d');
    g.addColorStop(0.35, '#101026');
    g.addColorStop(0.62, '#241a3c');
    g.addColorStop(0.86, '#3a2450');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, vw, vh);

    // 星
    for (var i = 0; i < 70; i++) {
      var sx = h01(i * 3.1) * vw;
      var sy = h01(i * 7.7) * vh * 0.42;
      ctx.globalAlpha = 0.15 + h01(i) * 0.5;
      ctx.fillStyle = '#dfe6ff';
      ctx.fillRect(sx, sy, 1.4, 1.4);
    }
    ctx.globalAlpha = 1;

    // 月晕
    var mg = ctx.createRadialGradient(vw * 0.78, vh * 0.14, 4, vw * 0.78, vh * 0.14, vh * 0.34);
    mg.addColorStop(0, 'rgba(220,225,255,.30)');
    mg.addColorStop(0.25, 'rgba(150,150,220,.10)');
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, vw, vh * 0.6);

    // 城市光污染（地平线暖紫）
    var rg = ctx.createRadialGradient(vw * 0.5, vh * 0.74, 30, vw * 0.5, vh * 0.74, vh * 0.95);
    rg.addColorStop(0, 'rgba(190,110,220,.26)');
    rg.addColorStop(0.45, 'rgba(90,50,140,.16)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, vw, vh);

    // 云带
    for (var c = 0; c < 5; c++) {
      var y = vh * (0.06 + c * 0.05);
      var off = ((t * (5 + c * 3)) % (vw + 500)) - 250;
      ctx.fillStyle = 'rgba(150,140,200,' + (0.035 + c * 0.01) + ')';
      ctx.beginPath();
      ctx.ellipse(off, y, vw * 0.5, 14 + c * 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function farLayer(ctx, vw, vh, cfg) {
    // cfg: {base, h, col, step, seed, win}
    for (var x = -80, i = 0; x < 2300; x += cfg.step, i++) {
      var r = h01(i * 1.7 + cfg.seed);
      var bh = cfg.h * (0.35 + r * 1.0);
      var bw = cfg.step * (0.66 + h01(i * 2.9 + cfg.seed) * 0.26);
      var top = cfg.base - bh;
      ctx.fillStyle = cfg.col;
      ctx.fillRect(x, top, bw, bh + vh * 0.4);

      // 楼顶天线 / 水箱
      if (r > 0.72) {
        ctx.fillRect(x + bw * 0.5, top - 16 - r * 12, 2, 16 + r * 12);
        ctx.fillRect(x + bw * 0.5 - 4, top - 20 - r * 12, 10, 4);
      }
      if (cfg.win) {
        for (var wy = top + 8; wy < cfg.base - 4; wy += 13) {
          for (var wx = x + 5; wx < x + bw - 5; wx += 11) {
            if (h01(wx * 0.71 + wy * 1.37) > 0.70) {
              var warm = h01(wx + wy * 0.3) > 0.45;
              ctx.fillStyle = warm ? 'rgba(255,214,140,' + (0.20 + h01(wx + wy) * 0.30) + ')'
                                   : 'rgba(130,200,255,' + (0.16 + h01(wx * 2 + wy) * 0.24) + ')';
              ctx.fillRect(wx, wy, 3, 6);
            }
          }
        }
      }
    }
  }

  function glyphBlock(ctx, x, y, size, col) {
    ctx.fillStyle = col;
    for (var i = 0; i < 4; i++) {
      var yy = y + i * size * 0.26;
      ctx.fillRect(x, yy, size * (0.52 + h01(i + x) * 0.42), Math.max(2, size * 0.10));
    }
    ctx.fillRect(x + size * 0.44, y, Math.max(2, size * 0.09), size * 0.86);
  }

  function neonSign(ctx, x, y, w, h, col, t, i) {
    ctx.save();
    ctx.shadowColor = col;
    ctx.shadowBlur = 22;
    ctx.fillStyle = 'rgba(8,6,14,.92)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 2.2 + i);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
    ctx.globalAlpha = 0.9;
    var n = Math.floor((h - 14) / 26);
    for (var g = 0; g < n; g++) glyphBlock(ctx, x + w * 0.28, y + 8 + g * 26, Math.min(w * 0.44, 15), col);
    ctx.restore();
  }

  function midBuildings(ctx, vw, vh, cam, t) {
    ctx.save();
    ctx.translate(-cam.x * 0.55, -cam.y);
    var baseY = vh * 0.82;
    var spots = [
      { x: 30,  w: 210, h: 330, c: '#141122', neon: '#ff5a7a', h2: 120 },
      { x: 268, w: 150, h: 250, c: '#100e1c', neon: '#5ad1ff', h2: 70 },
      { x: 446, w: 250, h: 300, c: '#13101f', neon: '#ffd76a', h2: 90 },
      { x: 726, w: 180, h: 380, c: '#0f0d1a', neon: '#8affc1', h2: 60 },
      { x: 936, w: 230, h: 280, c: '#121020', neon: '#c08aff', h2: 110 },
      { x: 1196, w: 250, h: 350, c: '#100e1b', neon: '#ff9f5a', h2: 80 }
    ];
    spots.forEach(function (b, i) {
      var top = baseY - b.h;
      var g = ctx.createLinearGradient(b.x, top, b.x, baseY);
      g.addColorStop(0, b.c);
      g.addColorStop(0.7, '#0b0913');
      g.addColorStop(1, '#06050b');
      ctx.fillStyle = g;
      ctx.fillRect(b.x, top, b.w, b.h + 40);

      // 窗
      for (var wy = top + 18; wy < baseY - 16; wy += 19) {
        for (var wx = b.x + 12; wx < b.x + b.w - 20; wx += 21) {
          if (h01(wx * 0.41 + wy * 0.83 + i * 3) > 0.63) {
            ctx.fillStyle = 'rgba(255,226,170,' + (0.09 + h01(wx + wy) * 0.15) + ')';
            ctx.fillRect(wx, wy, 8, 10);
          }
        }
      }

      // 底层店铺灯带
      ctx.fillStyle = b.neon;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(b.x + 8, baseY - 26, b.w - 16, 3);
      ctx.globalAlpha = 0.18;
      ctx.fillRect(b.x + 8, baseY - 18, b.w - 16, 10);
      ctx.globalAlpha = 1;

      // 竖招牌
      neonSign(ctx, b.x + (i % 2 ? b.w - 34 : 10), top + 22, 24, b.h2, b.neon, t, i);

      // 屋顶边光
      ctx.fillStyle = 'rgba(210,190,255,.12)';
      ctx.fillRect(b.x, top, b.w, 2);
    });

    // 大屏幕（色条 + 扫描线）
    var mx = 726 + 14, mw = 150, mh = 64, my = baseY - 380 + 34;
    ctx.fillStyle = '#04030a';
    ctx.fillRect(mx + 8, my + 8, mw - 16, mh - 16);
    var bars = ['#ff4d6d', '#ffd166', '#4dd6a1', '#4dabff', '#b46bff'];
    for (var bi = 0; bi < 5; bi++) {
      ctx.globalAlpha = 0.20 + 0.12 * Math.sin(t * 1.7 + bi * 0.9);
      ctx.fillStyle = bars[bi];
      ctx.fillRect(mx + 16 + bi * (mw - 32) / 5, my + 16, (mw - 32) / 5 - 4, mh - 32);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    for (var sy = my + 10; sy < my + mh - 10; sy += 5) ctx.fillRect(mx + 12, sy + ((t * 50) % 5), mw - 24, 1);

    ctx.restore();
  }

  function ground(ctx, vw, vh, cam, t) {
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    var gy = vh * 0.82;
    var W = 2000;

    // 路缘石
    ctx.fillStyle = '#232036';
    ctx.fillRect(-200, gy - 10, W + 400, 10);
    ctx.fillStyle = '#3a3550';
    ctx.fillRect(-200, gy - 10, W + 400, 2);

    // 沥青
    var g = ctx.createLinearGradient(0, gy, 0, gy + 320);
    g.addColorStop(0, '#181525');
    g.addColorStop(0.4, '#0e0c18');
    g.addColorStop(1, '#05040a');
    ctx.fillStyle = g;
    ctx.fillRect(-200, gy, W + 400, 400);

    // 人行道盲道（黄色导盲砖）
    ctx.fillStyle = 'rgba(255,205,80,.22)';
    for (var i = 0; i < 40; i++) ctx.fillRect(-200 + i * 52, gy + 8, 34, 4);

    // 斑马线
    ctx.fillStyle = 'rgba(232,234,255,.78)';
    for (var z = 0; z < 15; z++) ctx.fillRect(90 + z * 74 + ((t * 6) % 8), gy + 34, 42, 11);
    ctx.fillStyle = 'rgba(232,234,255,.30)';
    for (var z2 = 0; z2 < 15; z2++) ctx.fillRect(90 + z2 * 74 + ((t * 6) % 8), gy + 48, 42, 4);

    // 车道虚线
    ctx.fillStyle = 'rgba(255,215,106,.34)';
    for (var j = 0; j < 12; j++) ctx.fillRect(-160 + j * 190 + ((t * 26) % 190), gy + 128, 84, 3);

    // 湿地面霓虹倒影（竖向拉伸 + 抖动）
    var refl = ['rgba(255,90,122,', 'rgba(90,209,255,', 'rgba(255,215,106,', 'rgba(192,138,255,', 'rgba(138,255,193,'];
    for (var k = 0; k < 9; k++) {
      var rx = 60 + k * 190;
      var rg = ctx.createLinearGradient(rx, gy + 4, rx, gy + 190);
      rg.addColorStop(0, refl[k % 5] + '.20)');
      rg.addColorStop(0.5, refl[k % 5] + '.08)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      var wob = Math.sin(t * 2 + k) * 3;
      ctx.fillRect(rx + wob, gy + 6, 34, 190);
    }

    // 积水
    ctx.fillStyle = 'rgba(120,170,255,.05)';
    ctx.beginPath();
    ctx.ellipse(700, gy + 160, 150, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(1180, gy + 205, 110, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // 红绿灯（左侧前景）
    var lx = 20, ly = gy - 96;
    ctx.fillStyle = '#0a0912';
    ctx.fillRect(lx, ly, 5, 96);
    ctx.fillStyle = '#0d0b14';
    ctx.fillRect(lx - 7, ly - 22, 20, 26);
    var lights = ['#ff4d4d', '#ffc44d', '#4dff8a'];
    lights.forEach(function (col, i2) {
      ctx.beginPath();
      ctx.arc(lx + 3, ly - 16 + i2 * 8, 3, 0, Math.PI * 2);
      ctx.fillStyle = i2 === 0 ? col : 'rgba(60,55,80,.9)';
      ctx.globalAlpha = i2 === 0 ? (0.55 + 0.4 * Math.sin(t * 3)) : 1;
      ctx.fill();
      ctx.globalAlpha = 1;
    });

    // 远处行人剪影
    for (var p2 = 0; p2 < 11; p2++) {
      var px = 60 + p2 * 168 + h01(p2 * 5.3) * 50;
      var ph = 32 + h01(p2 * 2.7) * 18;
      ctx.fillStyle = 'rgba(5,4,10,.88)';
      ctx.beginPath();
      ctx.ellipse(px, gy - ph * 1.02, 7, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(px - 6, gy - ph * 0.92, 12, ph * 0.92);
    }

    ctx.restore();
  }

  function rain(ctx, vw, vh, t) {
    ctx.save();
    for (var i = 0; i < 110; i++) {
      var sp = 700 + h01(i * 3.7) * 700;
      var x = (h01(i * 1.7) * (vw + 200) + t * sp * 0.7) % (vw + 200) - 100;
      var y = (h01(i * 2.3) * (vh + 200) + t * sp) % (vh + 200) - 100;
      ctx.globalAlpha = 0.07 + h01(i * 5.1) * 0.16;
      ctx.strokeStyle = 'rgba(190,210,255,1)';
      ctx.lineWidth = h01(i * 9.1) > 0.8 ? 1.6 : 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 26);
      ctx.stroke();
    }
    ctx.restore();

    // 地面雾
    var fg = ctx.createLinearGradient(0, vh * 0.78, 0, vh);
    fg.addColorStop(0, 'rgba(60,50,90,0)');
    fg.addColorStop(1, 'rgba(40,30,70,.35)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, vh * 0.78, vw, vh * 0.22);
  }

  var IMG_CACHE = {};
  function drawPhoto(ctx, src, vw, vh) {
    var im = IMG_CACHE[src];
    if (!im) { im = new Image(); im.src = src; IMG_CACHE[src] = im; }
    if (im.complete && im.naturalWidth) {
      var k = Math.max(vw / im.naturalWidth, vh / im.naturalHeight);
      var w = im.naturalWidth * k, h = im.naturalHeight * k;
      ctx.drawImage(im, (vw - w) / 2, (vh - h) / 2, w, h);
      return true;
    }
    return false;
  }

  function draw(ctx, map, cam, t, vw, vh) {
    // 有整张底图的战斗场地（地铁站 / 废墟）
    if (map && map.img) {
      if (drawPhoto(ctx, map.img, vw, vh)) {
        var vv = ctx.createRadialGradient(vw / 2, vh * 0.5, vh * 0.36, vw / 2, vh * 0.5, vh * 1.05);
        vv.addColorStop(0, 'rgba(0,0,0,0)');
        vv.addColorStop(1, 'rgba(3,2,8,.62)');
        ctx.fillStyle = vv; ctx.fillRect(0, 0, vw, vh);
        return;
      }
      ctx.fillStyle = '#08070d'; ctx.fillRect(0, 0, vw, vh);
      return;
    }
    sky(ctx, vw, vh, t);
    ctx.save();
    ctx.translate(-cam.x * 0.22, -cam.y * 0.10);
    farLayer(ctx, vw, vh, { base: vh * 0.74, h: vh * 0.30, col: '#0b0a15', step: 74, seed: 5, win: true });
    farLayer(ctx, vw, vh, { base: vh * 0.80, h: vh * 0.22, col: '#08070f', step: 54, seed: 19, win: false });
    ctx.restore();
    midBuildings(ctx, vw, vh, cam, t);
    ground(ctx, vw, vh, cam, t);
    rain(ctx, vw, vh, t);

    var v = ctx.createRadialGradient(vw / 2, vh * 0.5, vh * 0.36, vw / 2, vh * 0.5, vh * 1.05);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(3,2,8,.66)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, vw, vh);
  }

  global.ShibuyaBg = { draw: draw };

  if (global.HuaiyuMaps && global.HuaiyuMaps.MAPS) {
    var extra = [
      { id: 'shibuya-1', theme: 'shibuya', v: 1, map: '涩谷', name: '十字路口',
        desc: '雨夜的涩谷十字路口，霓虹在积水里碎成一片', platforms: [] },
      { id: 'shibuya-2', theme: 'shibuya', v: 2, map: '涩谷', name: '地下站台',
        img: 'bg/SHIBUYA_STATION.jpg', desc: '涩谷站地下站台，荧光灯、瓷砖与列车', platforms: [] },
      { id: 'shibuya-3', theme: 'shibuya', v: 3, map: '涩谷', name: '废墟',
        img: 'bg/SHIBUYA_RUIN.jpg', desc: '被战斗摧毁的涩谷街道', platforms: [] }
    ];
    extra.forEach(function (m) {
      if (!global.HuaiyuMaps.MAPS.some(function (x) { return x.id === m.id; })) {
        global.HuaiyuMaps.MAPS.push(m);
      }
    });
  }

  /* ============================================================
     ② 剧本
     ============================================================ */
  function toLine(p) { return { who: p[0], text: p[1], cg: p[2] || null, bg: p[3] || null }; }

  var WHEELS = {
    prison: {
      title: '狱 门 疆', sub: '五 条 悟 · 察 觉 判 定',
      sectors: [
        { key: 'sealed', label: '未 察 觉', weight: '', a0: -144, a1: 144, fill: '#3a2328', on: true },
        { key: 'evade', label: '察 觉', weight: '', a0: 144, a1: 216, fill: '#28425e', on: true }
      ],
      pick: function () { return Math.random() < 0.2 ? 1 : 0; },
      odds: [0.8, 0.2],
      result: { sealed: ['未 察 觉', '方块的缝隙张开'], evade: ['察 觉', '擦肩而过'] },
      idle: '按中间「转」判定'
    },
    route: {
      title: '先 去 哪 边', sub: '虎 杖 悠 仁 · 抉 择',
      sectors: [
        { key: 'help', label: '救 平 民', weight: '', a0: -180, a1: 0, fill: '#3a2328', on: true },
        { key: 'station', label: '奔 站 台', weight: '', a0: 0, a1: 180, fill: '#28425e', on: true }
      ],
      pick: function () { return Math.random() < 0.5 ? 0 : 1; },
      odds: [0.5, 0.5],
      result: { help: ['救 平 民', '人群还在喊'], station: ['奔 站 台', '七海在下面'] },
      idle: '按中间「转」抉择'
    },
    nobara: {
      title: '介 入', sub: '钉 崎 · 来 得 及 吗',
      sectors: [
        { key: 'late', label: '来 不 及', weight: '', a0: -216, a1: 0, fill: '#3a2328', on: true },
        { key: 'block', label: '来 得 及', weight: '', a0: 0, a1: 144, fill: '#28425e', on: true }
      ],
      pick: function () { return Math.random() < 0.4 ? 1 : 0; },
      odds: [0.6, 0.4],
      result: { late: ['来 不 及', '指尖穿过胸口'], block: ['来 得 及', '拳头先到'] },
      idle: '按中间「转」判定'
    }
  };

  var P0 = [
    ['旁白', '令和某年，十月三十一日。'],
    ['旁白', '涩谷的人潮比往年更密，警笛被笑声和音乐盖住，谁也听不出那里面混着别的声音。'],
    ['旁白', '19:00，帐降下。'],
    ['五条悟', '「……真会挑日子。」'],
    ['五条悟', '「普通人出不去了。那正好——我也不打算让他们出去。」'],
    ['旁白', '他抬手，把眼罩往上推了一寸。'],
    ['五条悟', '「来了几个？三个……不，四个。」'],
    ['五条悟', '「一起上吧，省得我一个一个找。」'],
    ['旁白', '打头的那只咒灵没接招，转身就往地下通道里钻。'],
    ['五条悟', '「……跑什么。」'],
    ['旁白', '他跟着钻了进去。涩谷站的地下站台，灯只亮了一半。']
  ].map(toLine);

  var C1 = [
    ['漏瑚', '「……这就是，最强的……」'],
    ['五条悟', '「嗯，所以你才不该来。」']
  ].map(toLine);

  var A1 = [
    ['旁白', '五条悟追着最后一只咒灵，一路追进了涩谷站的地下站台。', 'bg/SB_STATION_WIDE.jpg'],
    ['旁白', '荧光灯只亮了一半，瓷砖墙上的水渍一直淌到脚边。'],
    ['旁白', '人群里走出来一个他不认识的男人。', 'bg/SB_KENJAKU.jpg'],
    ['旁白', '额头上有一道缝合线。'],
    ['羂索', '「悟。好久不见。」', 'bg/SB_KENJAKU_2.jpg'],
    ['五条悟', '「……你谁？」'],
    ['羂索', '「这样啊。你连我的脸都不记得了。」'],
    ['旁白', '男人抬起手，掌心里躺着一枚泛着青光的小方块。', 'bg/SB_PRISON.jpg'],
    ['旁白', '狱门疆。', 'bg/SB_PRISON_2.jpg']
  ].map(toLine);

  var A_SEALED = [
    ['旁白', '站台的灯管一根接一根地熄掉。', 'bg/SB_SEAL_EYE.jpg'],
    ['旁白', '方块的缝隙张开，像一只眼睛。', 'bg/SB_SEAL_IMPALE.jpg'],
    ['旁白', '五条悟的反应比任何人想象的都快——但他还是慢了一步。'],
    ['羂索', '「晚安，悟。接下来是大人的时间。」', 'bg/SB_SEAL_TOP.jpg'],
    ['旁白', '狱门疆合拢。涩谷上空的光，暗了一档。', 'bg/SB_LIGHT.jpg']
  ].map(toLine);

  var A_EVADE = [
    ['旁白', '方块擦着他的肩过去，把身后站台的立柱吞掉了半根。', 'bg/SB_SEAL_IMPALE.jpg'],
    ['五条悟', '「……原来不是来打架的。」', 'bg/SB_FACE_BLOOD.jpg'],
    ['羂索', '「被躲开了啊。无妨，时间还长。」'],
    ['旁白', '那一夜，有一半的人相信五条悟还在。', 'bg/SB_EYES.jpg']
  ].map(toLine);

  var B0 = [
    ['旁白', '涩谷站，地下四层。灯管一闪一闪。'],
    ['旁白', '虎杖悠仁蹲在断裂的闸机旁边，把一个人从混凝土下面拖出来。'],
    ['虎杖悠仁', '「还活着吗？喂——」'],
    ['旁白', '那人的半张脸已经变成了别的东西。'],
    ['真人', '「不是『还活着』哦。」'],
    ['真人', '「是『还在』。」']
  ].map(toLine);

  var B_LATE = [
    ['旁白', '站台尽头，七海建人靠着柱子坐着，西装已经被血浸透。'],
    ['七海建人', '「……虎杖。」'],
    ['虎杖悠仁', '「七海先生！等我，我马上——」'],
    ['七海建人', '「不用了。」'],
    ['七海建人', '「后面的事，就拜托你了。」'],
    ['旁白', '他说完这句话，像是终于可以下班了。'],
    ['旁白', '从那一刻起，虎杖悠仁的呼吸声变得很轻。']
  ].map(toLine);

  var B_SAVE = [
    ['旁白', '虎杖踹开站台的防火门时，七海正用最后一点咒力压着自己的伤口。'],
    ['七海建人', '「……你为什么先来这里。」'],
    ['虎杖悠仁', '「因为你在这里。」'],
    ['七海建人', '「……不成熟的判断。」'],
    ['七海建人', '「不过，谢谢。」']
  ].map(toLine);

  var C0 = [
    ['旁白', '地面上，伏黑惠撞见了一个不该再出现的人。'],
    ['伏黑甚尔', '「哟。长高了啊。」'],
    ['伏黑惠', '「……父亲。」'],
    ['伏黑甚尔', '「别叫得这么亲。我只是来接一单生意。」']
  ].map(toLine);

  var C_WIN = [
    ['旁白', '影子里伸出的手把甚尔按在钢筋上。'],
    ['伏黑甚尔', '「……不错。」'],
    ['伏黑甚尔', '「比我当年强。」'],
    ['旁白', '他说完就笑了，然后不再说话。']
  ].map(toLine);

  var C_LOSE = [
    ['旁白', '伏黑惠被一脚踹进废墟，肋骨断了两根。'],
    ['伏黑甚尔', '「还差得远。」'],
    ['旁白', '甚尔没有补第二下，转身走进了雨里。']
  ].map(toLine);

  var D0 = [
    ['旁白', '虎杖赶到的时候，钉崎野蔷薇还站着。'],
    ['钉崎野蔷薇', '「太慢了，笨蛋。」'],
    ['真人', '「两个人啊。那正好。」']
  ].map(toLine);

  var D_LATE = [
    ['旁白', '真人的指尖穿过钉崎胸口的一瞬间，虎杖才刚踏进战场。'],
    ['真人', '「你看，又是这样。」'],
    ['虎杖悠仁', '（住手——）']
  ].map(toLine);

  var D_BLOCK = [
    ['旁白', '虎杖的拳头先到，把真人的手臂打开。'],
    ['钉崎野蔷薇', '「喂！我还没——」'],
    ['虎杖悠仁', '「你先退后！」']
  ].map(toLine);

  var NODES = {
    prologue: { type: 'talk', scene: 'night', bg: 'bg/SHIBUYA_STREET.jpg', bgm: 'specialz', lines: P0, next: 'battle1' },

    battle1: {
      type: 'battle', map: 'shibuya-2', mapName: '涩谷·地下站台',
      sub: '五条悟 · 开战', bgm: 'attack',
      foeName: '漏瑚', foe: '漏瑚', foeKey: 'jogo', aiKey: 'jogo',
      my: 'gojo', mateName: '五条悟', mate: '五条悟',
      rules: { locked: [], herFail: 0, reverse: true, boss: false },
      win: 'c1', lose: 'c1'
    },
    c1: { type: 'talk', scene: 'night', bg: 'bg/SHIBUYA_STREET.jpg', lines: C1, next: 'a1' },

    a1: { type: 'talk', scene: 'night', bg: 'bg/SB_STATION_WIDE.jpg', lines: A1, next: 'wheelA' },
    wheelA: { type: 'wheel', wheel: 'prison', bg: 'bg/SHIBUYA_STATION.jpg',
              nextOf: { sealed: 'a_sealed', evade: 'a_evade' } },
    a_sealed: { type: 'talk', scene: 'night', bg: 'bg/SHIBUYA_STATION.jpg', lines: A_SEALED, next: 'b0' },
    a_evade: { type: 'talk', scene: 'night', bg: 'bg/SHIBUYA_STATION.jpg', lines: A_EVADE, next: 'b0' },

    b0: { type: 'talk', scene: 'night', bg: 'bg/SHIBUYA_STATION_DEEP.jpg', lines: B0, next: 'wheelB' },
    wheelB: { type: 'wheel', wheel: 'route', bg: 'bg/SHIBUYA_STATION_DEEP.jpg',
              nextOf: { help: 'b_late', station: 'b_save' } },
    b_late: { type: 'talk', scene: 'night', bg: 'bg/SHIBUYA_STATION_DEEP.jpg', lines: B_LATE, next: 'battle2' },
    b_save: { type: 'talk', scene: 'night', bg: 'bg/SHIBUYA_STATION_DEEP.jpg', lines: B_SAVE, next: 'battle2' },

    battle2: {
      type: 'battle', map: 'shibuya-2', mapName: '涩谷·地下站台',
      sub: '虎杖悠仁 · 改造人', bgm: 'attack',
      foeName: '真人', foe: '真人', foeKey: 'mahito', aiKey: 'mahito',
      my: 'yuji', mateName: '虎杖悠仁', mate: '虎杖悠仁',
      rules: { locked: [], herFail: 0, reverse: false, boss: false },
      win: 'c2', lose: 'c2'
    },
    c2: { type: 'talk', scene: 'night', bg: 'bg/SHIBUYA_RUIN.jpg', lines: C0, next: 'battle3' },

    battle3: {
      type: 'battle', map: 'shibuya-3', mapName: '涩谷·废墟',
      sub: '伏黑惠 · 父子', bgm: 'toji',
      foeName: '伏黑甚尔', foe: '伏黑甚尔', foeKey: 'toji', aiKey: 'toji',
      my: 'megumi', mateName: '伏黑惠', mate: '伏黑惠',
      rules: { locked: [], herFail: 0, reverse: false, boss: true },
      win: 'c3win', lose: 'c3lose'
    },
    c3win: { type: 'talk', scene: 'night', bg: 'bg/SHIBUYA_RUIN.jpg', lines: C_WIN, next: 'd0' },
    c3lose: { type: 'talk', scene: 'night', bg: 'bg/SHIBUYA_RUIN.jpg', lines: C_LOSE, next: 'd0' },

    d0: { type: 'talk', scene: 'night', bg: 'bg/SHIBUYA_STREET.jpg', lines: D0, next: 'wheelC' },
    wheelC: { type: 'wheel', wheel: 'nobara', bg: 'bg/SHIBUYA_STREET.jpg',
              nextOf: { late: 'd_late', block: 'd_block' } },
    d_late: { type: 'talk', scene: 'night', bg: 'bg/SHIBUYA_STREET.jpg', lines: D_LATE, next: 'battle4' },
    d_block: { type: 'talk', scene: 'night', bg: 'bg/SHIBUYA_STREET.jpg', lines: D_BLOCK, next: 'battle4' },

    battle4: {
      type: 'battle', map: 'shibuya-3', mapName: '涩谷·决战',
      sub: '虎杖悠仁 · 真人', bgm: 'attack',
      foeName: '真人', foe: '真人', foeKey: 'mahito', aiKey: 'mahito',
      my: 'yuji', mateName: '虎杖悠仁', mate: '虎杖悠仁',
      rules: { locked: [], herFail: 0, reverse: true, boss: true },
      win: 'eval', lose: 'ending1'
    },

    eval: {
      type: 'route',
      decide: function (st) {
        var a = st.prison, b = st.route, c = st.nobara;
        if (a === 'evade' && b === 'station' && c === 'block') return 'ending3';
        if (b === 'station' && c === 'block') return 'ending2';
        return 'ending1';
      }
    },

    ending1: {
      type: 'ending', kick: 'ENDING · E1', title: '涩 谷 陷 落', sub: '原作线 · 坏结局',
      bgm: 'toji', scene: 'blood', bg: 'bg/SB_LIGHT.jpg',
      line: '那一夜，涩谷被削掉了一块。<br>五条悟被封印，七海建人死了，钉崎没有醒来。'
    },
    ending2: {
      type: 'ending', kick: 'ENDING · E2', title: '残 响', sub: '分歧线 · 中结局',
      bgm: 'our', scene: 'night', bg: 'bg/SB_STATION_WIDE.jpg',
      line: '钉崎活了下来，七海活了下来。<br>五条悟还在狱门疆里 —— 但这一次，有人记得去救他。'
    },
    ending3: {
      type: 'ending', kick: 'ENDING · E3', title: '解 封', sub: '隐藏线 · 好结局',
      bgm: 'limit', scene: 'night', bg: 'bg/SB_EYES.jpg',
      line: '狱门疆没有闭合。帐在 23:47 被从内侧撕开 ——<br>那一夜，涩谷活了下来。'
    }
  };

  /* VS 界面用的卡牌立绘（kard/ 里的整张插画） */
  global.ShibuyaCards = {
    '五条悟':   'kard/gojo.jpg',
    '虎杖悠仁': 'kard/itadori.jpg',
    '伏黑惠':   'kard/megumi.jpg',
    '真人':     'kard/mahito.jpg',
    '漏瑚':     'kard/jogo.jpg',
    '两面宿傩': 'kard/sukuna.jpg',
    '东堂葵':   'kard/todo.jpg'
  };

  global.ShibuyaStory = {
    START: 'prologue',
    bgm: 'specialz',
    label: '涩谷 · 事变',
    WHEELS: WHEELS,
    NODES: NODES
  };
})(window);
