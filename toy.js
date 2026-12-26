/* ============================================================================
 *  新宿决战 · B站 Toy 平台适配层（screen / rank / unlock 三合一）
 * ----------------------------------------------------------------------------
 *  原先拆成 toy-screen.js / toy-rank.js / toy-unlock.js 三个文件，
 *  现在合并成一个，index.html 只需引这一支。
 *
 *  三块各自是独立 IIFE，只通过 window 暴露：
 *    window.ToyScreen   —— 容器横屏
 *    window.ToyRank / openRank / closeRank
 *    window.ToyUnlock / openCharUnlock / openSukunaUnlock
 *  彼此不共享变量，也没有顶层声明，所以拼在一个文件里不会互相污染。
 *
 *  加载时机：必须在 game.js 之后（unlock 要用 game.js 的角色表与重绘接口）。
 * ============================================================================ */


/* ============================== toy-screen.js ============================== */
/* ==========================================================================
 * toy-screen.js —— 容器横屏（Toy JS SDK 的 setContainerMode）
 *
 * 干什么：**进页面就把「B站 App 的 WebView 容器」切成横屏 + 沉浸**，整局保持，
 *          只在离开页面时还原成跟随系统。
 *
 * 为什么只有这条路管用：
 *   手机开着「方向锁定」时，网页层拿不到横屏视口，而网页能做的三件事全都不够用 ——
 *     · screen.orientation.lock('landscape')：iOS 上根本没这个 API，App 的 WebView 里也常被拦；
 *     · requestFullscreen：WebView 里经常直接失败，而锁定方向本来就要求先全屏；
 *     · CSS 把 #wrap 转 90°：只是把画面拧过来，玩家**还是得物理把手机横过来**。
 *   容器层的方向由宿主决定（iOS 覆写 supportedInterfaceOrientations / 安卓
 *   setRequestedOrientation），系统的方向锁定管不到，这是唯一能「替玩家转」的通道。
 *
 * 约定（照 SDK 文档来，别自己发明）：
 *   · 仅 B站 App 内可用，端外调用直接抛错 → 先 isSupport('setContainerMode')，false 就静默放弃，
 *     让 game.js 那边现有的「竖屏提示 + CSS 兜底」继续兜着。
 *   · setContainerMode 的 Promise 只是「调用返回」，不是成功回执。要确认成功必须
 *     先 onContainerChange 挂监听、再调、再比对收到的 state.orientation；收不到变化
 *     就无法确认（旧客户端可能不支持或干脆不通知）。
 *   · 文档明确「手机不支持横屏且非沉浸组合」→ 传 landscape 时必须一起给 immersive: true。
 *   · 退出必须还原成 auto，否则玩家关掉 Toy 之后整个 App 还横着。
 * ==========================================================================*/
(function () {
  'use strict';

  var SDK_URL = 'https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js';

  var state = 'idle';       // idle | ready | unsupported
  var readyPromise = null;
  var listening = false;
  var want = false;         // 我们主动切过横屏吗（没切过就不去「还原」，免得开机就发一次无谓调用）
  var cur = { orientation: '', viewport: null, safeArea: null, immersive: false };
  var onChange = null;      // game.js 挂进来的重排回调

  function hasSdk() {
    return !!(window.toy && typeof window.toy.setContainerMode === 'function');
  }

  /* 等 SDK 就位并确认能力。toy-rank.js / toy-unlock.js 也会挂同一个脚本，
     浏览器按 URL 去重，重复挂不会有副作用；这里只是不依赖它们的加载时序。 */
  function ensure() {
    if (readyPromise) return readyPromise;
    readyPromise = new Promise(function (resolve) {
      var done = false;
      function finish(st) { if (done) return; done = true; state = st; resolve(st); }

      function ask() {
        Promise.resolve()
          .then(function () { return window.toy.isSupport('setContainerMode'); })
          .then(function (ok) { finish(ok ? 'ready' : 'unsupported'); })
          .catch(function () { finish('unsupported'); });
      }

      if (hasSdk()) { ask(); return; }

      // 本地双击打开的预览页（file://）、预览沙箱（about:srcdoc）永远不会有 Toy 容器，
      // 别去拉那份脚本 —— 拉下来也没用，只会在控制台留一条没必要的网络错误。
      if (location.protocol === 'file:' || location.protocol === 'about:') { finish('unsupported'); return; }

      try {
        var el = document.createElement('script');
        el.src = SDK_URL;
        el.async = true;
        el.onload = function () { hasSdk() ? ask() : finish('unsupported'); };
        el.onerror = function () { finish('unsupported'); };
        document.head.appendChild(el);
      } catch (e) { finish('unsupported'); return; }

      // 脚本下得下来、但宿主没注入 Toy 实例时 onload 也会响，再加一道兜底
      setTimeout(function () { finish('unsupported'); }, 5000);
    });
    return readyPromise;
  }

  function paintSafeArea() {
    // 容器给的 safeArea 比 env(safe-area-inset-*) 准（它知道自己的沉浸高度）。
    // 挂成 CSS 变量，index.html 里需要的地方直接读，不用改取值方式。
    var sa = cur.safeArea;
    if (!sa) return;
    var r = document.documentElement;
    try {
      r.style.setProperty('--toy-safe-top', (sa.top | 0) + 'px');
      r.style.setProperty('--toy-safe-right', (sa.right | 0) + 'px');
      r.style.setProperty('--toy-safe-bottom', (sa.bottom | 0) + 'px');
      r.style.setProperty('--toy-safe-left', (sa.left | 0) + 'px');
    } catch (e) {}
  }

  function apply(s) {
    if (!s) return;
    if (s.orientation) cur.orientation = s.orientation;
    if (s.viewport) cur.viewport = s.viewport;
    if (s.safeArea) cur.safeArea = s.safeArea;
    if (typeof s.immersive === 'boolean') cur.immersive = s.immersive;
    paintSafeArea();
    // 方向 / 尺寸变了：交给 game.js 重排画布与触控按键（它自己知道怎么重算）
    if (onChange) { try { onChange(cur); } catch (e) {} }
  }

  function listen() {
    if (listening) return;
    if (!hasSdk() || typeof window.toy.onContainerChange !== 'function') return;
    try {
      // 首次回调会带一份完整状态，正好用来取 safeArea / viewport。
      // 取消函数不保存：监听要活到页面关闭，没有需要停的时候。
      window.toy.onContainerChange(apply);
      listening = true;
    } catch (e) {}
  }

  function call(req) {
    try {
      var p = window.toy.setContainerMode(req);
      if (p && p.catch) p.catch(function () {});
      return true;
    } catch (e) { return false; }
  }

  /* 切横屏。幂等：进页面就会调一次，后面谁再调都直接返回，
     免得 setNameMode 被重复发（横屏不需要用户手势，SDK 文档里只有
     navigate / requestCamera / requestMicrophone 要求 userActivation）。 */
  function enter() {
    if (want) return;
    want = true;
    ensure().then(function (st) {
      if (st !== 'ready') { want = false; return; }   // 拿不到能力就放手，交给端外那套兜底
      listen();                       // 必须先挂监听，否则没法确认到底切没切成功
      call({ orientation: 'landscape', immersive: true });   // 手机不支持「横屏且非沉浸」
    });
  }

  /* 还原成跟随系统。只在真的切过的时候才发。 */
  function exit() {
    if (!want) return;
    want = false;
    if (state !== 'ready') return;
    call({ orientation: 'auto' });
  }

  /* 进游戏就横屏 —— 不等玩家开战。主界面 / 选人 / 结算都是按 960×540 设计的，
     竖着看本来就挤；更关键的是，卡在竖屏的那些人根本走不到「开战」那一步。
     SDK 可能还没到，ensure() 会等它；DOM 就绪后再发，免得和首屏布局抢时序。 */
  function autoStart() { enter(); }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoStart, { once: true });
  } else {
    autoStart();
  }
  // 离开页面时尽力还原：容器是宿主的，不还回去的话玩家退出 Toy 之后 App 可能还横着。
  // pagehide 只在导航 / 关闭时触发（切到后台不触发），正是我们要的时机。
  window.addEventListener('pagehide', function () { exit(); }, true);

  window.ToyScreen = {
    enter: enter,
    exit: exit,
    /* 当前容器状态（orientation / viewport / safeArea / immersive），拿不到时字段为空 */
    get: function () { return cur; },
    /* 能力确认结果：'idle' | 'ready' | 'unsupported' */
    status: function () { return state; },
    /* 方向 / 尺寸变化回调（game.js 用它重排画布） */
    onChange: function (fn) { onChange = fn; },
    /* 只在能力确认可用时才返回 true；同步判断，不等 Promise */
    active: function () { return state === 'ready'; }
  };
})();


/* ============================== toy-rank.js ============================== */
/* ============================== toy-unlock.js ============================== */
/* ============================================================================
 *  新宿决战 · 角色解锁模块
 * ----------------------------------------------------------------------------
 *  两个隐藏角色，各有一条解锁条件：
 *    ryomen 两面宿傩 —— 关注 UP 主      toy.getAuthorRelation()
 *    geto   夏油杰   —— 给指定视频三连  toy.getVideoUserActions()
 *                       三连判定 = liked && coinCount > 0 && favorited
 *                       ★ UP 主本人免三连：B站 不允许给自己的视频投币，
 *                         isAuthor === true 时直接解锁，跳过视频互动查询
 *
 *  平台接口（已按官方 SDK 文档核对）：
 *    toy.getAuthorRelation()
 *      → { status, data?: { isFollowing, isAuthor, isOldFan, hasFanMedal, ... } }
 *      isAuthor = 「当前访问用户就是该 Toy 作者本人」，服务端判定，唯一可信的作者依据
 *    toy.getUserProfile() 只给昵称 / 头像 / toyOpenId，SDK 明确不提供 UID；
 *      getAuthorProfile() 的返回里也没有 mid —— 所以 AUTHOR_MID 只用于主页跳转与展示，
 *      作者身份一律以 getAuthorRelation().data.isAuthor 为准，不做 UID 数值比对。
 *    toy.getVideoUserActions({ videos: [{ bvid }] })
 *      → { status, items: [{ aid, bvid, ref, status, liked, coinCount, favorited }] }
 *      顶层与 item 都可能带 status；未登录 / 端外分别返回 unauthorized / unsupported
 *    toy.navigate({ type:'space'|'video', id })  必须在用户手势里同步调用
 *    toy.setCloudStorage / getCloudStorage       按「用户 + Toy」隔离，跨设备记住解锁
 *
 *  两个查询接口都只校验登录态，不弹用户数据确认窗，也不消耗内容检测配额。
 *  注意：getVideoUserActions / getAuthorRelation 与其他 Toy 共享频率额度，
 *        所以只在「进游戏」和「玩家点验证」时查，不轮询。
 *
 *  不在 Toy 容器里（本地双击 html / localhost）时：本机直接解锁、不报错，
 *  面板里另有「临时解锁」按钮，方便开发时测两条路径。
 * ==========================================================================*/
(function () {
  'use strict';

  // ---------- 常量 ----------
  const AUTHOR_MID = '282585016';                                   // UP 主 UID
  const SDK_URL = 'https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js';
  const DAILY_CHECK_KEY = 'xxjz.unlock.dailyReview';

  // ---------- 角色解锁配置 ----------
  // 新增解锁角色：这里和 game.js 的 LOCKED_CHARS 各加一项。
  const ITEMS = {
    ryomen: {
      key: 'ryomen',
      name: '两面宿傩',
      seal: '封',
      kicker: '隐 藏 角 色',
      lockedDesc: '诅咒之王，默认封印。<br>关注 UP 主后<b>永久解锁</b>，剧情模式与死灭洄游都能使用。',
      doneDesc: '诅咒之王已解封。<br>剧情模式与死灭洄游都能选择他出战。',
      goText: '前往关注 UP 主',
      verifyText: '我已关注 · 验证解锁',
      goHint: '已跳转 UP 主主页，点「关注」后回到这里点「验证解锁」。',
      goFail: '无法直接跳转：请在 B站 搜索 UID ' + AUTHOR_MID + ' 并关注。',
      navType: 'space',
      navId: AUTHOR_MID,
      webUrl: 'https://space.bilibili.com/' + AUTHOR_MID,
      tagText: 'B站 UID ' + AUTHOR_MID + ' · 点此复制',
      copyText: AUTHOR_MID,
      lsKey: 'xxjz.sukuna.unlock.v1',
      cloudKey: 'sukuna_unlock',
      probe: probeRelation
    },
    geto: trioUnlock('geto', '夏油杰', '咒灵操术使', 'BV1JU4H6PEWh'),
    naoya: trioUnlock('naoya', '禅院直哉', '投射咒法使', 'BV1tDypzkEYF'),
    miwa: trioUnlock('miwa', '三轮霞', '新阴流剑士', 'BV1eKyLz8E5h'),
    todo: trioUnlock('todo', '东堂葵', '不义游戏', 'BV1fY1JznE4D')
  };

  function trioUnlock(key, name, label, bvid) {
    return {
      key,
      name,
      seal: '封',
      kicker: '视 频 福 利',
      lockedDesc: label + '，默认封印。<br>给 UP 主这条视频<b>一键三连</b>（点赞 + 投币 + 收藏）后<b>永久解锁</b>。',
      doneDesc: '术式解封。<br>剧情模式与死灭洄游都能选择' + name + '出战。',
      authorDesc: 'UP 主本人，无需给自己投币。<br>' + name + '已直接解封，剧情与死灭洄游都能使用。',
      goText: '前往视频 · 一键三连',
      verifyText: '我已三连 · 验证解锁',
      goHint: '已打开视频，点赞 + 投币 + 收藏后回到这里点「验证解锁」。',
      goFail: '无法直接跳转：请在 B站 搜索 ' + bvid + ' 观看。',
      navType: 'video',
      navId: bvid,
      webUrl: 'https://www.bilibili.com/video/' + bvid,
      tagText: '视频 ' + bvid + ' · 点此复制',
      copyText: bvid,
      lsKey: 'xxjz.' + key + '.unlock.v1',
      cloudKey: key + '_unlock',
      probe: () => probeTrio(bvid, name)
    };
  }
  const ORDER = Object.keys(ITEMS);

  // ---------- 状态 ----------
  let sdkState = 'idle';        // idle | loading | ready | offline
  let sdkPromise = null;
  const unlocked = {};    // 真实解锁
  for (const key of ORDER) {
    unlocked[key] = false;
  }
  let currentKey = 'ryomen';
  let opened = false;
  let verifyP = null;
  let busy = false;                       // 核对中（面板按钮态）
  let dailyCheck = null;
  let checkedDay = null;
  let cloudTried = false;
  let relationP = null;          // getAuthorRelation 结果缓存（一次会话共用）
  let authorSelf = false;        // 本次会话是否确认「当前用户 = UP 主本人」
  const ui = { hint: '', kind: 'info', trio: null };

  const $ = (id) => document.getElementById(id);

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (m) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]
    ));
  }

  function withTimeout(p, ms, tag) {
    return new Promise((resolve, reject) => {
      let done = false;
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        reject(new Error(tag + ' 超时'));
      }, ms);
      Promise.resolve(p).then(
        (v) => { if (done) return; done = true; clearTimeout(timer); resolve(v); },
        (e) => { if (done) return; done = true; clearTimeout(timer); reject(e); }
      );
    });
  }

  // ---------- 本地存档 ----------
  function readLS(key) {
    try { return localStorage.getItem(key) === '1'; } catch (e) { return false; }
  }
  function writeLS(key, on) {
    try { if (on) localStorage.setItem(key, '1'); else localStorage.removeItem(key); } catch (e) {}
  }

  // ---------- SDK ----------
  function sdkReady() {
    return !!(window.toy && typeof window.toy.getAuthorRelation === 'function');
  }

  function ensureSDK() {
    if (sdkState === 'offline' && sdkReady()) { sdkPromise = null; sdkState = 'idle'; }
    if (sdkPromise) return sdkPromise;
    sdkState = 'loading';

    sdkPromise = new Promise((resolve) => {
      let settled = false;
      const finish = (st) => {
        if (settled) return;
        settled = true;
        sdkState = st;
        resolve(st);
        if (st === 'offline') syncGameUI();   // 离线态才允许「临时解锁」生效
      };
      const probe = () => {
        if (!sdkReady()) { finish('offline'); return; }
        // 只有 toy 对象在、但方法缺失时才算能力不可用
        withTimeout(window.toy.isSupport ? window.toy.isSupport('getAuthorRelation') : true, 2500, 'isSupport')
          .then((ok) => finish(ok === false ? 'offline' : 'ready'))
          .catch(() => finish('ready'));      // isSupport 本身报错不代表接口不可用
      };

      if (sdkReady()) { probe(); return; }

      // 本地打开永远没有 Toy 容器，别拉那份 CDN 脚本（排行榜那边同理）
      try {
        const p = location.protocol;
        if (p === 'file:' || p === 'blob:' || p === 'about:') { finish('offline'); return; }
      } catch (e) {}

      // 排行榜模块可能已经注入过同一个脚本，别重复插
      const exist = document.querySelector('script[src="' + SDK_URL + '"]');
      const el = exist || document.createElement('script');
      if (!exist) {
        el.src = SDK_URL;
        el.async = true;
        document.head.appendChild(el);
      }
      el.addEventListener('load', probe);
      el.addEventListener('error', () => finish('offline'));

      setTimeout(() => finish('offline'), 4500);
    });

    return sdkPromise;
  }

  // ---------- 解锁状态判定 ----------
  // 本机调试图标只对 file:// 和 localhost 开放 ——
  // 发布到 B站 后哪怕 SDK 挂了（网络异常），也不会冒出「临时解锁」这个后门。
  function isLocalPreview() {
    try {
      const p = location.protocol;
      if (p === 'file:' || p === 'blob:') return true;
      return /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/.test(location.hostname);
    } catch (e) { return false; }
  }

  function isUnlocked(k) {
    const key = (typeof k === 'string' && ITEMS[k]) ? k : 'ryomen';
    return isLocalPreview() || !!unlocked[key];
  }

  function applyUnlock(key) {
    if (!unlocked[key]) {
      unlocked[key] = true;
      writeLS(ITEMS[key].lsKey, true);
      saveCloud(key);
      syncGameUI();
    }
    paintPanel();      // 面板没开时 paintPanel 自己会早退
  }

  function syncGameUI() {
    try {
      if (window.applyCharLock) window.applyCharLock();
      else if (window.applySukunaLock) window.applySukunaLock();
    } catch (e) {}
  }

  function saveCloud(key, on = true) {
    if (sdkState !== 'ready') return;
    try {
      window.toy.setCloudStorage({ [ITEMS[key].cloudKey]: on ? '1' : '0' }).catch(() => {});
    } catch (e) {}
  }

  // 另一台设备上解过锁：登录状态下静默读一次云存档（一次读全部 key，省配额）
  async function loadCloud() {
    if (cloudTried || sdkState !== 'ready') return;
    cloudTried = true;
    const keys = ORDER.map((k) => ITEMS[k].cloudKey);
    try {
      const r = await withTimeout(window.toy.getCloudStorage(keys), 6000, 'getCloudStorage');
      if (!r) return;
      for (const k of ORDER) {
        if (r[ITEMS[k].cloudKey] === '1' && !unlocked[k]) {
          unlocked[k] = true;
          writeLS(ITEMS[k].lsKey, true);
        }
      }
    } catch (e) { /* 未登录 / 无存档，忽略 */ }
  }

  // ---------- 条件探测 ----------
  // 统一返回 { ok, toast?, hint?, trio? }，永不抛出业务异常（网络异常由调用方 catch）

  // getAuthorRelation 一次会话缓存：宿傩的关注判定与「UP 主本人」判定共用同一次结果，
  // autoCheckAll 串行跑两个角色时不会重复打接口（全 Toy 共享频率额度）。
  // 只有拿到 data 才长期缓存；未登录 / 端外 / 空响应都不缓存，保证「验证解锁」能重试。
  function getRelation() {
    if (relationP) return relationP;
    if (!window.toy || typeof window.toy.getAuthorRelation !== 'function') {
      return Promise.resolve(null);
    }
    const p = withTimeout(window.toy.getAuthorRelation(), 10000, 'getAuthorRelation')
      .then((r) => {
        if (!r || !r.data) relationP = null;
        return r || null;
      }, (e) => { relationP = null; throw e; });
    relationP = p;
    return p;
  }

  // UP 主本人免三连。SDK 不暴露任何 UID（见文件头注释），唯一权威依据是
  // 服务端返回的 AuthorRelation.isAuthor —— 「当前访问用户就是该 Toy 作者本人」。
  // ★ 查不到 / 未登录 / 端外 / 接口异常一律 false，绝不当成通过；
  //   异常必须吞掉，否则 getAuthorRelation 挂掉会连普通玩家的三连解锁一起挡住。
  async function checkAuthorSelf() {
    let r = null;
    try { r = await getRelation(); } catch (e) { r = null; }
    authorSelf = !!(r && r.data && r.data.isAuthor === true);
    return authorSelf;
  }

  async function probeRelation() {
    if (!window.toy || typeof window.toy.getAuthorRelation !== 'function') {
      return { ok: false, hint: '当前环境不支持关注状态查询。\n请把 B站 App 更新到最新版本后再试。' };
    }
    const r = await getRelation();
    const d = (r && r.data) || null;
    const status = (r && r.status) || '';

    if (d && (d.isFollowing || d.isAuthor)) {
      return { ok: true, toast: d.isAuthor ? '作者本人：宿傩已解锁' : '关注成功 · 宿傩已解锁' };
    }
    if (status === 'unauthorized') {
      return { ok: false, hint: '还没登录 B站账号。\n请先在 App 内登录，再回来点「验证解锁」。' };
    }
    if (status === 'unsupported') {
      return { ok: false, hint: '当前环境无法读取关注状态。\n请用 B站 App 打开本游戏。' };
    }
    if (status === 'ok' || d) {
      return { ok: false, confirmedMissing: status === 'ok' && !!d && d.isFollowing === false && d.isAuthor === false, hint: '还没检测到关注。\n关注后再点一次「验证解锁」就行。' };
    }
    return { ok: false, hint: '暂时读不到关注状态（' + (status || '未知') + '），稍后再试。' };
  }

  async function probeTrio(bvid, name) {
    // ★ UP 主本人免三连：B站 不给自己的视频投币，三连会永远差「投币」这一项。
    //   必须在查视频互动之前短路，否则作者会一直卡在「还差 投币」。
    if (await checkAuthorSelf()) {
      return {
        ok: true, author: true,
        toast: 'UP 主本人 · ' + name + '已解锁',
        trio: { liked: true, coined: true, faved: true }
      };
    }
    if (!window.toy || typeof window.toy.getVideoUserActions !== 'function') {
      return { ok: false, hint: '当前环境不支持视频互动查询。\n请把 B站 App 更新到最新版本后再试。' };
    }
    const r = await withTimeout(
      window.toy.getVideoUserActions({ videos: [{ bvid }] }),
      10000, 'getVideoUserActions'
    );
    const top = (r && r.status) || '';
    const item = (r && Array.isArray(r.items) && r.items[0]) || null;
    const st = (item && item.status) || top;

    if (!item || (st && st !== 'ok')) {
      if (st === 'unauthorized') {
        return { ok: false, hint: '还没登录 B站账号。\n请先在 App 内登录，再回来点「验证解锁」。' };
      }
      if (st === 'unsupported') {
        return { ok: false, hint: '当前环境读不到视频互动数据。\n请用 B站 App 打开本游戏。' };
      }
      return { ok: false, hint: '暂时读不到这条视频的互动状态（' + (st || '未知') + '），稍后再试。' };
    }

    const trio = {
      liked: !!item.liked,
      coined: Number(item.coinCount || 0) > 0 || !!item.coined,
      faved: !!item.favorited
    };
    if (trio.liked && trio.coined && trio.faved) {
      return { ok: true, toast: '三连达成 · ' + name + '已解锁', trio };
    }
    const lack = [];
    if (!trio.liked) lack.push('点赞');
    if (!trio.coined) lack.push('投币');
    if (!trio.faved) lack.push('收藏');
    return {
      ok: false, trio, confirmedMissing: (!top || top === 'ok') &&
        (item.liked === false || item.favorited === false ||
         ((item.coinCount === 0 || item.coined === false) && !trio.coined)),
      hint: '还差 ' + lack.join(' + ') + '。\n回到视频补齐后，再点一次「验证解锁」。'
    };
  }

  // ---------- 验证 ----------
  // silent=true：进入游戏时后台自动查一次，失败不作提示
  function verify(silent) {
    if (verifyP) return verifyP;
    if (isUnlocked(currentKey)) return Promise.resolve(true);

    const key = currentKey;
    const it = ITEMS[key];

    busy = true;
    if (!silent) { ui.hint = '正在核对……'; ui.kind = 'info'; paintPanel(); }

    verifyP = (async () => {
      const st = await ensureSDK();
      if (st !== 'ready') {
        if (!silent) {
          ui.hint = '当前不在 B站 App 内，无法核对。\n请从 B站 App 打开本游戏后再试。';
          ui.kind = 'err';
          paintPanel();
        }
        return false;
      }

      let res = null;
      try {
        res = await it.probe();
      } catch (e) {
        if (!silent) {
          ui.hint = '网络不太稳定，没能核对成功，稍后再试一次。';
          ui.kind = 'err';
          paintPanel();
        }
        return false;
      }

      if (res && res.ok) {
        applyUnlock(key);
        if (!silent) {
          toast(res.toast || (it.name + ' 已解锁'));
          setTimeout(close, 900);
        }
        return true;
      }
      if (!silent) {
        ui.hint = (res && res.hint) || '还没达成条件，再来一次。';
        ui.kind = 'err';
        ui.trio = (res && res.trio) || null;
      } else if (res && res.trio) {
        // 静默核对也把三连进度画出来：一打开面板就知道还差哪一项
        ui.trio = res.trio;
      }
      paintPanel();
      return false;
    })().then((v) => { verifyP = null; busy = false; return v; }, (e) => { verifyP = null; busy = false; return false; });

    return verifyP;
  }

  // 进入游戏时静默核对所有还没解锁的角色（串行，避免并发打接口）
  async function reviewUnlocksDaily() {
    if (sdkState !== 'ready') return;
    const date = new Date();
    const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
    if (checkedDay === day) return;
    try { if (localStorage.getItem(DAILY_CHECK_KEY) === day) return; } catch (e) {}
    checkedDay = day;
    try { localStorage.setItem(DAILY_CHECK_KEY, day); } catch (e) {}
    relationP = null;
    authorSelf = false;
    for (const k of ORDER) {
      try {
        const result = await ITEMS[k].probe();
        if (result.ok) applyUnlock(k);
        else if (result.confirmedMissing && unlocked[k]) {
          const relation = await getRelation();
          if (!relation || relation.status !== 'ok' || !relation.data || relation.data.isAuthor !== false) continue;
          unlocked[k] = false;
          writeLS(ITEMS[k].lsKey, false);
          saveCloud(k, false);
        }
      } catch (e) { /* 查询失败时保留上次确认的状态 */ }
    }
    syncGameUI();
    paintPanel();
  }

  // ---------- 跳转 ----------
  function goTarget() {
    const it = ITEMS[currentKey];
    // navigate 要求用户手势，这里必须同步调用，不能先 await
    if (sdkState === 'ready' && window.toy && typeof window.toy.navigate === 'function') {
      try {
        const p = window.toy.navigate({ type: it.navType, id: it.navId });
        // 端外 / iPad / 旧版 App 里 navigate 会返回一个 reject("[ToySDK] not support") 的 Promise。
        // 必须在这里接住，否则会冒成未处理拒绝，被游戏的全局兜底弹成「运行异常」。
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            ui.hint = it.goFail;
            ui.kind = 'err';
            paintPanel();
          });
        }
        ui.hint = it.goHint;
        ui.kind = 'info';
        paintPanel();
        return;
      } catch (e) { /* 落到下面的兜底 */ }
    }
    try {
      const w = window.open(it.webUrl, '_blank');
      if (!w) throw new Error('blocked');
      ui.hint = it.goHint;
      ui.kind = 'info';
    } catch (e) {
      ui.hint = it.goFail;
      ui.kind = 'err';
    }
    paintPanel();
  }

  function copyTag() {
    const it = ITEMS[currentKey];
    const txt = it.copyText;
    const done = () => toast((it.navType === 'video' ? 'BV 号已复制：' : 'UID 已复制：') + txt);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done, fallback);
    } else fallback();
    function fallback() {
      const ta = document.createElement('textarea');
      ta.value = txt;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (e) {}
      document.body.removeChild(ta);
    }
  }

  // ---------- 面板 ----------
  const CSS = `
  #unlockPanel {
    z-index:32; display:none;
    /* 盖掉 .overlay 的 padding / overflow：.su-fit 是 inset:0 的整块自适应，
       留着 padding 会多出十几像素横向滚动条 */
    padding:0; overflow:hidden;
    background:radial-gradient(circle at 50% 30%, rgba(52,12,18,.975) 0%, rgba(10,5,12,.99) 62%, rgba(3,2,6,.995) 100%);
    backdrop-filter:blur(3px);
  }
  #unlockPanel .su-fit {
    position:absolute; inset:0; top:0; right:0; bottom:0; left:0; display:flex; align-items:center; justify-content:center;
    padding:14px 22px; box-sizing:border-box; text-align:left;
  }
  #unlockPanel .su-card {
    position:relative; width:760px; max-width:100%; box-sizing:border-box;
    display:flex; align-items:center; gap:26px; padding:24px 28px;
    background:linear-gradient(158deg, rgba(44,18,26,.94) 0%, rgba(14,9,20,.96) 100%);
    border:1px solid rgba(255,120,100,.30); border-radius:16px;
    box-shadow:0 0 46px rgba(255,60,40,.14), inset 0 0 70px rgba(120,20,30,.12);
  }
  #unlockPanel .su-visual { position:relative; flex:0 0 auto; width:132px; }
  #unlockPanel .su-visual canvas { width:132px; height:164px; display:block;
    filter:grayscale(.55) contrast(1.05) brightness(.9); }
  #unlockPanel .su-seal {
    position:absolute; inset:0; top:0; right:0; bottom:0; left:0; display:flex; align-items:center; justify-content:center;
    font-size:44px; font-weight:bold; color:rgba(255,90,74,.85);
    letter-spacing:4px; text-shadow:0 0 22px rgba(255,60,40,.65);
    border:2px solid rgba(255,90,74,.35); border-radius:10px;
    background:rgba(20,4,8,.28); pointer-events:none;
  }
  #unlockPanel .su-body { flex:1 1 auto; min-width:0; }
  #unlockPanel .su-kicker {
    font-size:11px; letter-spacing:.34em; color:#ff8a7a; margin-bottom:5px;
  }
  #unlockPanel .su-name {
    font-size:30px; font-weight:bold; letter-spacing:6px; margin-bottom:8px;
    background:linear-gradient(90deg,#ffb199,#ff5a4a,#c58cff);
    -webkit-background-clip:text; background-clip:text; color:transparent;
  }
  #unlockPanel .su-desc {
    font-size:13px; line-height:1.85; color:#cbb6c6; margin-bottom:16px;
  }
  #unlockPanel .su-desc b { color:#ffd76a; font-weight:normal; }
  #unlockPanel .su-trio { display:none; gap:8px; margin:-6px 0 14px; }
  #unlockPanel .su-trio i {
    font-style:normal; font-size:11.5px; letter-spacing:.12em;
    padding:3px 11px; border-radius:20px;
    border:1px solid rgba(200,150,180,.32); color:#8b7f96;
  }
  #unlockPanel .su-trio i.on {
    color:#ffd76a; border-color:rgba(255,200,90,.62); background:rgba(255,200,90,.10);
    box-shadow:0 0 12px rgba(255,200,90,.14);
  }
  #unlockPanel .su-actions { display:flex; gap:10px; flex-wrap:wrap; }
  #unlockPanel .su-btn {
    font-family:inherit; font-size:14px; letter-spacing:.06em; cursor:pointer;
    padding:9px 20px; border-radius:9px; transition:.15s;
    background:rgba(255,255,255,.06); color:#e6dcf0;
    border:1px solid rgba(200,150,180,.4);
  }
  #unlockPanel .su-btn:hover { background:rgba(255,255,255,.12); border-color:rgba(255,170,150,.7); }
  #unlockPanel .su-btn.gold {
    background:linear-gradient(180deg,#ff8f6e,#c9382a); color:#fff;
    border-color:#ffb199; box-shadow:0 0 16px rgba(255,80,60,.35);
  }
  #unlockPanel .su-btn.gold:hover { filter:brightness(1.1); }
  #unlockPanel .su-btn[disabled] { opacity:.5; cursor:default; }
  #unlockPanel .su-hint {
    margin-top:12px; font-size:12.5px; line-height:1.7; min-height:18px;
    white-space:pre-line; color:#a99bb0;
  }
  #unlockPanel .su-update { margin-top:6px; font-size:12.5px; line-height:1.7; color:#d7c6dc; }
  #unlockPanel .su-hint.err { color:#ff9a9a; }
  #unlockPanel .su-hint.ok { color:#8ee6a8; }
  #unlockPanel .su-uid {
    margin-top:10px; font-size:11.5px; color:#7f7388; cursor:pointer;
    text-decoration:underline; text-underline-offset:3px; display:inline-block;
  }
  #unlockPanel .su-uid:hover { color:#c9b7d8; }
  #unlockPanel .su-x {
    position:absolute; top:12px; right:12px; width:30px; height:30px; border-radius:50%;
    background:rgba(255,255,255,.06); border:1px solid rgba(200,150,160,.4);
    color:#d8ccd8; font-size:17px; line-height:1; cursor:pointer; font-family:inherit;
  }
  #unlockPanel .su-x:hover { background:rgba(255,90,74,.28); }
  #unlockPanel .su-card.done { border-color:rgba(140,240,170,.5); box-shadow:0 0 46px rgba(80,220,140,.18); }
  #unlockPanel .su-card.done .su-seal { display:none; }
  #unlockPanel .su-card.done .su-visual canvas { filter:none; }
  #unlockPanel .su-card.done .su-kicker { color:#8ee6a8; }

  .char-btn.locked, .bw-rb.locked { position:relative; }
  .char-btn.locked canvas, .bw-rb.locked canvas { filter:grayscale(1) brightness(.42) contrast(1.1); }
  .char-btn.locked .char-name, .bw-rb.locked div { color:#7d7590 !important; }
  .ck-mask {
    position:absolute; left:0; right:0; top:0; bottom:22px;
    display:flex; flex-direction:column; gap:3px;
    align-items:center; justify-content:center; pointer-events:none;
  }
  .ck-mask svg { width:17px; height:17px; stroke:#ffd76a; fill:none; stroke-width:1.8;
    filter:drop-shadow(0 0 6px rgba(255,200,90,.6)); }
  .ck-tip { font-size:8.5px; color:#ffd76a; letter-spacing:0; white-space:nowrap;
    text-shadow:0 1px 3px rgba(0,0,0,.85); }
  .bw-rb .ck-mask { bottom:14px; }
  .bw-rb .ck-mask svg { width:13px; height:13px; }
  .bw-rb .ck-tip { display:none; }

  #suToast {
    position:absolute; left:50%; bottom:11%; transform:translate(-50%,10px);
    background:rgba(10,5,14,.95); border:1px solid rgba(255,150,120,.6);
    color:#ffe6dc; font-size:13px; letter-spacing:.06em;
    padding:9px 20px; border-radius:22px; white-space:nowrap;
    box-shadow:0 8px 26px rgba(0,0,0,.6); z-index:41;
    opacity:0; pointer-events:none; transition:opacity .22s, transform .22s;
  }
  #suToast.show { opacity:1; transform:translate(-50%,0); }
  `;

  const PANEL_HTML = `
  <div class="su-fit">
    <div class="su-card" id="suCard">
      <div class="su-visual">
        <canvas id="suPortrait" width="132" height="164"></canvas>
        <div class="su-seal" id="suSeal">封</div>
      </div>
      <div class="su-body">
        <div class="su-kicker" id="suKicker">隐 藏 角 色</div>
        <div class="su-name" id="suName">两面宿傩</div>
        <div class="su-desc" id="suDesc"></div>
        <div class="su-trio" id="suTrio"></div>
        <div class="su-actions">
          <button class="su-btn gold" id="suGo">前往关注 UP 主</button>
          <button class="su-btn" id="suVerify">我已关注 · 验证解锁</button>
        </div>
        <div class="su-hint" id="suHint"></div>
        <div class="su-update" id="suUpdate">如果已经关注或三连后还是无法解锁，请更新 B 站 App 版本。</div>
        <span class="su-uid" id="suTag"></span>
      </div>
      <button class="su-x" id="suClose" title="关闭">×</button>
    </div>
  </div>
  `;

  function injectDOM() {
    if ($('unlockPanel')) return;

    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    const wrap = $('wrap') || document.body;
    const panel = document.createElement('div');
    panel.className = 'overlay';
    panel.id = 'unlockPanel';
    panel.innerHTML = PANEL_HTML;
    wrap.appendChild(panel);

    const toastEl = document.createElement('div');
    toastEl.id = 'suToast';
    wrap.appendChild(toastEl);

    $('suClose').addEventListener('click', close);
    panel.addEventListener('click', (e) => { if (e.target === panel) close(); });
    $('suGo').addEventListener('click', goTarget);
    $('suTag').addEventListener('click', copyTag);

    window.addEventListener('resize', () => { if (opened) fitScale(); });
  }

  function toast(msg, ms) {
    const el = $('suToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), ms || 2400);
  }

  function fitScale() {
    const panel = $('unlockPanel');
    if (!panel || !panel.clientWidth) return;
    const fit = panel.querySelector('.su-fit');
    if (!fit) return;
    // 面板跟画布同尺寸；画布比视口宽时（竖屏手机）按视口再收一次
    const w = Math.min(panel.clientWidth, window.innerWidth || panel.clientWidth);
    const h = Math.min(panel.clientHeight || window.innerHeight || 540, window.innerHeight || 540);
    const s = Math.max(0.38, Math.min(1.25, Math.min(w / 900, h / 480)));
    fit.style.zoom = s.toFixed(4);
  }

  function paintTrio(it, on) {
    const el = $('suTrio');
    if (!el) return;
    const t = ui.trio;
    if (it.navType !== 'video' || on || !t) { el.style.display = 'none'; return; }
    el.style.display = 'flex';
    el.innerHTML =
      '<i class="' + (t.liked ? 'on' : '') + '">点赞</i>' +
      '<i class="' + (t.coined ? 'on' : '') + '">投币</i>' +
      '<i class="' + (t.faved ? 'on' : '') + '">收藏</i>';
  }

  function paintPanel() {
    if (!opened) return;
    const it = ITEMS[currentKey];
    const card = $('suCard');
    const hint = $('suHint');
    const kicker = $('suKicker');
    const name = $('suName');
    const desc = $('suDesc');
    const go = $('suGo');
    const verifyBtn = $('suVerify');
    const tag = $('suTag');

    const on = isUnlocked(currentKey);

    if (card) card.classList.toggle('done', on);
    const updateHint = $('suUpdate');
    if (updateHint) updateHint.hidden = on;
    if (name) name.textContent = it.name;
    if (kicker) kicker.textContent = on ? '已 解 锁' : it.kicker;
    if (desc) desc.innerHTML = on ? (authorSelf && it.authorDesc ? it.authorDesc : it.doneDesc) : it.lockedDesc;
    paintTrio(it, on);
    if (go) { go.textContent = it.goText; go.style.display = on ? 'none' : ''; }
    if (verifyBtn) {
      verifyBtn.textContent = on ? '返 回' : (busy ? '正在核对……' : it.verifyText);
      verifyBtn.disabled = busy;
      verifyBtn.classList.toggle('gold', on);
      verifyBtn.onclick = on ? close : () => verify(false);
    }
    if (tag) { tag.textContent = it.tagText; tag.style.display = on ? 'none' : ''; }

    if (hint) {
      let txt = ui.hint, kind = ui.kind;
      if (on && !txt) {
        txt = (isLocalPreview() && !unlocked[currentKey])
          ? '本机预览：' + it.name + ' 已自动解锁。\n发布到 B站 后，玩家需要达成条件才会解锁。'
          : (authorSelf && it.navType === 'video')
            ? 'UP 主本人已识别，自动跳过投币校验。'
            : it.name + ' 已加入可选角色。';
        kind = 'ok';
      }
      if (!on && !txt && sdkState === 'offline') {
        txt = isLocalPreview()
          ? '当前不在 B站 App 内（本地预览），无法核对解锁条件。\n发布后玩家需要达成条件才能解锁。'
          : '连接不到 B站 服务，请检查网络后重试。';
        kind = 'info';
      }
      hint.textContent = txt || '';
      hint.className = 'su-hint' + (kind === 'err' ? ' err' : kind === 'ok' ? ' ok' : '');
    }
  }

  function drawPortrait() {
    const cv = $('suPortrait');
    if (!cv || !window.drawCharPortrait) return;
    try { window.drawCharPortrait(cv, currentKey); } catch (e) {}
  }

  function open(k) {
    currentKey = (typeof k === 'string' && ITEMS[k]) ? k : 'ryomen';
    injectDOM();
    const panel = $('unlockPanel');
    if (!panel) return;
    opened = true;
    ui.hint = '';
    ui.kind = 'info';
    ui.trio = null;
    panel.style.display = 'flex';
    fitScale();
    paintPanel();
    drawPortrait();
    // 打开顺手复核一次（不发弹窗、不占用户手势）
    verify(true).then(() => { if (!isUnlocked(currentKey)) paintPanel(); });
  }

  function close() {
    const panel = $('unlockPanel');
    if (panel) panel.style.display = 'none';
    opened = false;
    ui.hint = '';
    ui.kind = 'info';
    ui.trio = null;
  }

  // ---------- 对外接口 ----------
  window.ToyUnlock = {
    isUnlocked: isUnlocked,                 // isUnlocked() 默认查宿傩（兼容旧调用）
    isLocked(k) { return !isUnlocked(k); },
    keys: ORDER.slice(),
    open: open,
    close: close,
    // 每天首次进入选角时复核，合并重复进入触发的请求。
    onEnterGame() {
      if (isLocalPreview() || dailyCheck) return;
      dailyCheck = ensureSDK()
        .then(() => loadCloud())
        .then(reviewUnlocksDaily)
        .catch(() => {})
        .then(() => { dailyCheck = null; });
    },
  };
  // game.js 里的入口：openCharUnlock('geto')
  window.openCharUnlock = open;
  window.openSukunaUnlock = () => open('ryomen');   // 旧名字保留

  // ---------- 启动 ----------
  for (const k of ORDER) {
    unlocked[k] = readLS(ITEMS[k].lsKey);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { injectDOM(); syncGameUI(); });
  } else {
    injectDOM();
    syncGameUI();
  }

  // 页面加载就取回 SDK：脚本注入不需要手势，提前备好能让「验证」和「进游戏」都不用等
  // 本机预览已经自动解锁，没必要再去拉 SDK（file:// 下必然失败，白等 4.5 秒）
  if (!isLocalPreview()) {
    ensureSDK()
      .then((st) => { if (st === 'ready') return loadCloud(); })
      .then(() => syncGameUI())
      .catch(() => {});
  }
})();
