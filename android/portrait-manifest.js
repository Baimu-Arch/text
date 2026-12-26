/* ============================================================================
 *  全角色立绘映射与布局清单（v0.15.0）
 *  ---------------------------------------------------------------------------
 *  · 覆盖所有已有 kard 角色卡 / 可选角色 / 剧情卡图角色 / 5 个 CAST NPC / 尸潮敌人与真人 Boss 形态
 *  · 字段：id, name, aliases, kind, src, fallback, upgraded, width/height, focus, scale, x, bottom, facing, source
 *  · upgraded:true 表示使用 por/ 下新制作或升级的透明立绘；false 表示仍使用旧 kard 卡图（已知缺口）
 *  · 未制作新主立绘的主战角色统一回退旧卡图，不伪造“已完成”
 * ========================================================================== */
(function (global) {
  'use strict';
  var E = {};
  function add(o) { E[o.id] = o; return o; }

  // ---- 现有 kard 卡图（1600×900 不透明 JPG）对应的全部角色 / 形态 ----
  var KARD = {
    nobara: ['钉崎野蔷薇', 'nobara.jpg', 'playable', '刍灵咒法 · 锤与钉'],
    gojo: ['五条悟', 'gojo.jpg', 'playable', '现代最强 · 六眼'],
    yuji: ['虎杖悠仁', 'itadori.jpg', 'playable', '黑闪 · 宿傩容器'],
    fuzhu: ['腐竹', 'fuzhu.jpg', 'playable', '208班 · 班主任'],
    yuta: ['乙骨忧太', 'okkotsu.jpg', 'playable', '纯爱 · 里香'],
    toji: ['伏黑甚尔', 'toji.jpg', 'playable', '天与咒缚 · 暴君'],
    meng: ['蒙命龙', 'meng.jpg', 'playable', '208班 · 雪人'],
    higuruma: ['日车宽见', 'higuruma.jpg', 'playable', '诛伏赐死 · 律师'],
    ryomen: ['两面宿傩', 'sukuna.jpg', 'playable', '诅咒之王'],
    todo: ['东堂葵', 'todo.jpg', 'playable', '不义游戏 · 京都校'],
    nanami: ['七海建人', 'nanami.jpg', 'playable', '十划咒法 · 一级术师'],
    // 非可选但有 CHARS / 剧情卡图的角色与形态
    megumi: ['伏黑惠', 'megumi.jpg', 'story', '十种影法术'],
    geto: ['夏油杰', 'geto.jpg', 'story', '咒灵操术'],
    choso: ['胀相', 'choso.jpg', 'story', '赤血操术'],
    jogo: ['漏瑚', 'jogo.jpg', 'enemy', '火山咒灵'],
    mahito: ['真人', 'mahito.jpg', 'enemy', '无为转变'],
    kashimo: ['鹿紫云一', 'kashimo.jpg', 'story', '幻兽琥珀'],
    kinji: ['秤金次', 'kinji.jpg', 'story', '坐杀博徒'],
    kasumi: ['三轮霞', 'kasumi.jpg', 'story', '简易领域'],
    naoya: ['禅院直哉', 'naoya.jpg', 'enemy', '投射咒法'],
    uraume: ['里梅', 'uraume.jpg', 'enemy', '冰凝咒法'],
    yuki: ['九十九由基', 'yuki.jpg', 'story', '星之怒'],
    yuji68: ['虎杖悠仁·68年后', 'yuji68.jpg', 'form', '68年后 / 赤血操术'],
    yuji68_alt: ['虎杖悠仁·68年后（另一姿态）', 'yuji68_alt.jpg', 'form', '68年后 / 备用卡图'],
    uraume_story: ['里梅（剧情）', 'uraume.jpg', 'story', '冰凝咒法']
  };
  Object.keys(KARD).forEach(function (k) {
    var v = KARD[k];
    add({ id: k, name: v[0], aliases: [v[0]], kind: v[2], note: v[3], src: 'kard/' + v[1], fallback: 'kard/' + v[1], upgraded: false, width: 1600, height: 900, focus: [0.5, 0.42], scale: 1, x: '50%', bottom: '0%', facing: 1, source: 'kard' });
  });

  // ---- 剧情 NPC：原有透明 PNG（500×1000）→ 升级为 por/ 下 1024×2048 透明立绘 ----
  add({ id: 'gojo_teen', name: '五条悟（高专）', aliases: ['五条悟'], kind: 'npc', note: '怀玉篇 / 高专时期', src: 'por/npc_gojo_teen.png', fallback: 'npc/高专五条悟.png', upgraded: true, width: 1024, height: 2048, focus: [0.5, 0.32], scale: 1, x: '50%', bottom: '0%', facing: 1, source: 'upscale-2048' });
  add({ id: 'geto_teen', name: '夏油杰（高专）', aliases: ['夏油杰'], kind: 'npc', note: '怀玉篇 / 高专时期', src: 'por/npc_geto_teen.png', fallback: 'npc/高专夏油杰.png', upgraded: true, width: 1024, height: 2048, focus: [0.5, 0.32], scale: 1, x: '50%', bottom: '0%', facing: 1, source: 'upscale-2048' });
  add({ id: 'riko', name: '天内理子', aliases: ['天内理子'], kind: 'npc', note: '怀玉篇 / 星浆体', src: 'por/npc_riko.png', fallback: 'npc/天内理子.png', upgraded: true, width: 1024, height: 2048, focus: [0.5, 0.32], scale: 1, x: '50%', bottom: '0%', facing: 1, source: 'upscale-2048' });
  add({ id: 'kuroi', name: '黑井美里', aliases: ['黑井美里'], kind: 'npc', note: '怀玉篇 / 理子护卫', src: 'por/npc_kuroi.png', fallback: 'npc/黑井美里.png', upgraded: true, width: 1024, height: 2048, focus: [0.5, 0.32], scale: 1, x: '50%', bottom: '0%', facing: 1, source: 'upscale-2048' });
  add({ id: 'toji_npc', name: '伏黑甚尔（剧情）', aliases: ['伏黑甚尔'], kind: 'npc', note: '怀玉 / 涩谷剧情 CAST', src: 'por/npc_toji.png', fallback: 'npc/伏黑甚尔.png', upgraded: true, width: 1024, height: 2048, focus: [0.5, 0.32], scale: 1, x: '50%', bottom: '0%', facing: 1, source: 'upscale-2048' });
  // 蒙命龙透明立绘旧图升级为 2048 长边（原 748×1359，风格仍为旧简笔，不冒充新绘）
  add({ id: 'meng_por', name: '蒙命龙（透明立绘）', aliases: [], kind: 'playable', note: '旧透明简笔立绘，仅提升分辨率', src: 'por/meng.png', fallback: 'img/meng.png', upgraded: true, width: 1127, height: 2048, focus: [0.5, 0.3], scale: 1, x: '50%', bottom: '0%', facing: 1, source: 'upscale-2048-legacy-simple' });

  // ---- 尸潮普通敌人 / 真人 Boss 形态：新绘透明立绘（风格化替代，非高精手绘） ----
  add({ id: 'horde_crossroads', name: '改造人·尸潮', aliases: ['改造人·尸潮', '改造人·尸潮（第一战）'], kind: 'enemy', note: '第一战：多个人形改造体聚集 / 南瓜与女巫面具', src: 'por/enemy_horde_crossroads.png', fallback: 'kard/mahito.jpg', upgraded: true, width: 1408, height: 2048, focus: [0.5, 0.55], scale: 1.0, x: '50%', bottom: '-6%', facing: 1, source: 'new-procedural-stylized' });
  add({ id: 'horde_underground', name: '尸潮·人海', aliases: ['尸潮·人海', '尸潮·人海（第二战）'], kind: 'enemy', note: '第二战：地下防线前的密集改造体群', src: 'por/enemy_horde_underground.png', fallback: 'kard/mahito.jpg', upgraded: true, width: 1408, height: 2048, focus: [0.5, 0.58], scale: 1.0, x: '50%', bottom: '-6%', facing: 1, source: 'new-procedural-stylized' });
  add({ id: 'mahito_nightwalk', name: '真人·万尸夜行', aliases: ['真人·万尸夜行'], kind: 'boss', note: '第三战：多臂巨兽 + 真人上半身', src: 'por/boss_mahito_nightwalk.png', fallback: 'kard/mahito.jpg', upgraded: true, width: 1408, height: 2048, focus: [0.5, 0.30], scale: 1.02, x: '50%', bottom: '-5%', facing: 1, source: 'new-procedural-stylized' });
  add({ id: 'mahito_onemillion', name: '真人·万尸归一', aliases: ['真人·万尸归一'], kind: 'boss', note: '第四战：尸山巨体 + 暴露核心', src: 'por/boss_mahito_onemillion.png', fallback: 'kard/mahito.jpg', upgraded: true, width: 1408, height: 2048, focus: [0.5, 0.27], scale: 1.05, x: '50%', bottom: '-5%', facing: 1, source: 'new-procedural-stylized' });

  // 战斗卡 / 剧情显示名 → 条目（按精确名字匹配；避免把 伏黑甚尔 剧情 NPC 与可选角色混淆）
  var BYNAME = {};
  Object.keys(E).forEach(function (k) {
    var e = E[k];
    if (e.id === 'toji_npc') BYNAME['伏黑甚尔（剧情）'] = k;
    else BYNAME[e.name] = k;
    if (e.id === 'gojo' || e.id === 'geto') { /* 别名不抢占高专剧情立绘 */ }
    else if (e.aliases) e.aliases.forEach(function (a) { if (!BYNAME[a]) BYNAME[a] = k; });
  });
  BYNAME['改造人·尸潮'] = 'horde_crossroads';
  BYNAME['尸潮·人海'] = 'horde_underground';
  BYNAME['真人·万尸夜行'] = 'mahito_nightwalk';
  BYNAME['真人·万尸归一'] = 'mahito_onemillion';
  BYNAME['钉崎野蔷薇'] = 'nobara'; BYNAME['日车宽见'] = 'higuruma'; BYNAME['虎杖悠仁'] = 'yuji';

  global.PORTRAIT_MANIFEST = {
    version: '0.15.0',
    entries: E,
    byName: BYNAME,
    resolve: function (nameOrId) {
      if (!nameOrId) return null;
      if (E[nameOrId]) return E[nameOrId];
      var k = BYNAME[String(nameOrId).trim()];
      return k ? E[k] : null;
    },
    stats: function () {
      var keys = Object.keys(E), up = 0, byKind = {};
      keys.forEach(function (k) { var e = E[k]; if (e.upgraded) up++; byKind[e.kind] = (byKind[e.kind] || 0) + 1; });
      return { total: keys.length, upgraded: up, legacy: keys.length - up, byKind: byKind };
    }
  };
})(window);
