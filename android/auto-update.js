/* 208班大作战 · 手机端自动更新
 *
 * 在线托管版（GitHub Pages：https://baimu-arch.github.io/text/ 或 /android/）：
 *   点标题页的「↻ 更新」会读取线上 version.js；有新版就清掉 Service Worker / 缓存并强制刷新。
 * 本地安装版（安卓 APK 的本地 file:// 页面）：
 *   启动约 1 秒后自动读取线上 version.js；线上版本更高就跳到 GitHub Release 下载新版 APK；
 *   也可以直接点标题页「↻ 更新」。下载地址不可用时继续用本地内置版本。
 * 电脑端本地版检测到新版则打开 GitHub Pages 在线版；在线版在页面内清缓存刷新。
 */
(function () {
  'use strict';
  if (window.__autoUpdateLoaded) return;
  window.__autoUpdateLoaded = true;

  var channel = (window.__UPDATE_CHANNEL__ === 'android') ? 'android' : (window.__UPDATE_CHANNEL__ === 'desktop' ? 'desktop' : 'ios');
  /* GitHub Pages 更新源：
     根目录 /text/          → 电脑端在线版
     /text/android/        → 安卓在线版（带 mobile.css 与触屏适配）
     /text/android/version.js 为安卓安装包检查的版本入口。 */
  var ORIGIN = 'https://baimu-arch.github.io/text';
  var remoteBase = ORIGIN + (channel === 'android' ? '/android/' : '/');
  var hereRemote = ((location.protocol === 'https:' || location.protocol === 'http:')
    && location.hostname === 'baimu-arch.github.io'
    && location.pathname.indexOf('/text/') === 0);
  var RELEASE_ORIGIN = 'https://github.com/Baimu-Arch/text/releases/download/v';
  var checking = false;

  function parseVer(v) {
    return String(v || '').replace(/^v/i, '').split('.').map(function (x) { return parseInt(x, 10) || 0; });
  }
  function cmpVer(a, b) {
    var A = parseVer(a), B = parseVer(b), n = Math.max(A.length, B.length);
    for (var i = 0; i < n; i++) {
      var x = A[i] || 0, y = B[i] || 0;
      if (x !== y) return x > y ? 1 : -1;
    }
    return 0;
  }
  function currentVersion() {
    var el = document.querySelector('.title-version');
    var t = el ? String(el.textContent || '').trim() : '';
    return (t || window.__APP_VERSION__ || '').replace(/^v/i, '');
  }
  function toast(msg) {
    try { if (typeof window.titleToast === 'function') { window.titleToast(msg); return; } } catch (e) {}
    try {
      var t = document.getElementById('auToast');
      if (!t) {
        t = document.createElement('div');
        t.id = 'auToast';
        t.style.cssText = 'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 16px);transform:translateX(-50%);z-index:99999;padding:10px 18px;border:1px solid rgba(143,234,255,.5);border-radius:6px;background:rgba(10,10,22,.94);color:#dff8ff;font:14px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;pointer-events:none;white-space:nowrap;transition:opacity .25s';
        document.body.appendChild(t);
      }
      t.textContent = msg;
      t.style.opacity = '1';
      clearTimeout(toast._t);
      toast._t = setTimeout(function () { t.style.opacity = '0'; }, 2200);
    } catch (e) {}
  }
  function fetchRemoteVersion(cb) {
    var done = false;
    try { window.__REMOTE_VERSION__ = null; } catch (e) { window.__REMOTE_VERSION__ = undefined; }
    var s = document.createElement('script');
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      try { s.remove(); } catch (e) {}
      cb(null);
    }, 4500);
    s.onload = function () {
      if (done) return;
      done = true;
      clearTimeout(timer);
      var v = window.__REMOTE_VERSION__ || null;
      try { s.remove(); } catch (e) {}
      cb(v);
    };
    s.onerror = function () {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { s.remove(); } catch (e) {}
      cb(null);
    };
    s.src = remoteBase + 'version.js?t=' + Date.now();
    (document.head || document.documentElement).appendChild(s);
  }
  function go(url) { location.href = url; }

  /* 在线托管版：清缓存 / 注销旧 SW 后带时间戳重载，确保拿到最新 HTML/JS。 */
  function refreshHosted(remote) {
    var went = false;
    function finish() {
      if (went) return;
      went = true;
      location.replace(remoteBase + '?v=' + encodeURIComponent(remote) + '&t=' + Date.now());
    }
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
        navigator.serviceWorker.getRegistrations().then(function (regs) {
          return Promise.all(regs.map(function (r) { return r.unregister().catch(function () {}); }));
        }).catch(function () {}).then(function () {
          if (window.caches && window.caches.keys) {
            return window.caches.keys().then(function (ks) {
              return Promise.all(ks.map(function (k) { return window.caches.delete(k).catch(function () {}); }));
            }).catch(function () {});
          }
        }).catch(function () {}).then(finish, finish);
        setTimeout(finish, 1500);
        return;
      }
    } catch (e) {}
    try {
      if (window.caches && window.caches.keys) {
        window.caches.keys().then(function (ks) {
          return Promise.all(ks.map(function (k) { return window.caches.delete(k).catch(function () {}); }));
        }).catch(function () {}).then(finish, finish);
        setTimeout(finish, 900);
        return;
      }
    } catch (e) {}
    finish();
  }

  function check(manual) {
    if (checking) return;
    checking = true;
    var btn = document.getElementById('titleUpdateBtn');
    if (manual && btn) { btn.disabled = true; btn.textContent = '↻ 检查中…'; }
    var local = currentVersion();
    fetchRemoteVersion(function (remote) {
      checking = false;
      if (btn) { btn.disabled = false; btn.textContent = '↻ 更新'; }
      if (!remote) {
        if (manual) toast('连不上更新服务器，先用当前版本');
        return;
      }
      // 0.x 与旧的 1.x 是两套版本线：线上旧站仍写着 1.15，
      // 不能拿它和 0.1.1 比较后把新版误判成旧版、跳回旧站。
      var localParts = parseVer(local), remoteParts = parseVer(remote);
      if (localParts[0] !== remoteParts[0]) {
        if (manual) toast('已是最新版本 v' + local);
        return;
      }
      var c = cmpVer(remote, local);
      if (c > 0) {
        if (hereRemote) {
          toast('发现新版 v' + remote + '，正在更新…');
          setTimeout(function () { refreshHosted(remote); }, 350);
        } else if (channel === 'android') {
          /* 本地 APK：直接去 GitHub Release 下载新版安装包。
             Release 资产名固定为 208Game-Android-v<版本号>.apk。 */
          var apkUrl = RELEASE_ORIGIN + remote + '/208Game-Android-v' + remote + '.apk';
          toast('发现新版 v' + remote + '，正在前往下载 APK…');
          setTimeout(function () { go(apkUrl); }, 350);
        } else {
          toast('发现新版 v' + remote + '，正在打开在线版…');
          setTimeout(function () {
            go(remoteBase + '?from=update&v=' + encodeURIComponent(remote) + '&t=' + Date.now());
          }, 350);
        }
      } else if (manual) {
        toast('已是最新版本 v' + local);
      }
    });
  }

  function addButton() {
    if (document.getElementById('titleUpdateBtn')) return;
    var eyebrow = document.querySelector('.title-eyebrow');
    if (!eyebrow) return;
    var ver = eyebrow.querySelector('.title-version');
    var button = document.createElement('button');
    button.id = 'titleUpdateBtn';
    button.type = 'button';
    button.className = 'title-update';
    button.textContent = '↻ 更新';
    button.title = '检查游戏更新';
    button.setAttribute('aria-label', '检查游戏更新');
    button.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      check(true);
    });
    if (ver && ver.parentNode === eyebrow && ver.nextSibling) eyebrow.insertBefore(button, ver.nextSibling);
    else eyebrow.appendChild(button);
    var st = document.createElement('style');
    st.id = 'titleUpdateCss';
    st.textContent = [
      '.title-update{display:inline-flex;align-items:center;gap:4px;',
      'padding:calc(var(--title-unit,1px)*3) calc(var(--title-unit,1px)*8);',
      'border:1px solid rgba(143,234,255,.45);border-radius:2px;',
      'background:rgba(143,234,255,.08);color:#9fe8ff;font:inherit;',
      'font-size:calc(var(--title-unit,1px)*8.5);letter-spacing:.08em;cursor:pointer;',
      'white-space:nowrap;pointer-events:auto;touch-action:manipulation;',
      '-webkit-tap-highlight-color:transparent;transition:background .15s,border-color .15s}',
      '.title-update:hover{background:rgba(143,234,255,.16);border-color:rgba(143,234,255,.8)}',
      '.title-update:disabled{opacity:.55;cursor:default}'
    ].join('');
    (document.head || document.documentElement).appendChild(st);
  }

  function boot() {
    addButton();
    /* 本地安装版（IPA/APK 的 file:// 页面）启动后自动检查：线上有更高版本就自动跳在线版。
       在线托管版（Surge）不需要自动跳转；按钮负责更新。 */
    if (!hereRemote) {
      setTimeout(function () { check(false); }, 1000);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.__checkGameUpdate = check;
  window.__gameUpdateInfo = { origin: ORIGIN, channel: channel, remoteBase: remoteBase, hereRemote: hereRemote };
})();
