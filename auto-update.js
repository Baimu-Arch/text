/* 208班大作战 · 自动更新
 *
 * 在线托管版（GitHub Pages：https://baimu-arch.github.io/text/ 或 /android/）：
 *   点标题页的「↻ 更新」会读取线上 version.js；有新版就清掉 Service Worker / 缓存并强制刷新。
 * 本地安装版（安卓 APK 的本地 file:// 页面）：
 *   启动约 1 秒后自动读取线上 version.js；线上版本更高就跳到 GitHub Release 下载新版 APK；
 *   也可以直接点标题页「↻ 更新」。下载地址不可用时继续用本地内置版本。
 * 电脑端本地版检测到新版：从 GitHub Pages 的 /updates/ 下载完整 PC 更新包，弹窗显示实时下载进度；
 * 下载完成后交给浏览器保存为 zip，解压运行新版即可。在线版仍在页面内清缓存刷新。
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

  /* ================= 电脑端更新包下载：进度弹窗 ================= */
  var dlBusy = false, dlController = null, dlObjectUrl = null, dlRemote = '';

  function fmtSize(n) {
    if (n == null || isNaN(n)) return '—';
    if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
    if (n >= 1024) return Math.round(n / 1024) + ' KB';
    return Math.round(n) + ' B';
  }

  function ensureDownloadUi() {
    if (document.getElementById('auDlOverlay')) return;
    var st = document.createElement('style');
    st.id = 'auDlCss';
    st.textContent = `
#auDlOverlay{position:fixed;inset:0;z-index:100000;display:none;align-items:center;justify-content:center;padding:24px;background:rgba(3,8,18,.76);-webkit-backdrop-filter:blur(9px);backdrop-filter:blur(9px);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:#eaf7ff}
#auDlOverlay .audl-card{position:relative;width:min(510px,100%);box-sizing:border-box;padding:26px 28px 22px;border-radius:18px;background:linear-gradient(155deg,rgba(17,31,54,.985),rgba(7,12,25,.992));border:1px solid rgba(143,234,255,.38);box-shadow:0 26px 90px rgba(0,0,0,.68),0 0 0 1px rgba(255,255,255,.035) inset;overflow:hidden}
#auDlOverlay .audl-card:before{content:"";position:absolute;left:0;right:0;top:0;height:3px;background:linear-gradient(90deg,#35c8ff,#6ef0cf 52%,#ffd76a);opacity:.95}
#auDlOverlay .audl-card:after{content:"";position:absolute;right:-70px;top:-90px;width:230px;height:230px;border-radius:50%;background:radial-gradient(circle,rgba(53,200,255,.16),rgba(53,200,255,0) 68%);pointer-events:none}
#auDlOverlay .audl-head{display:flex;align-items:center;gap:14px}
#auDlOverlay .audl-icon{flex:0 0 48px;width:48px;height:48px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:25px;font-weight:800;color:#052235;background:linear-gradient(135deg,#63e0ff,#7ff1c9);box-shadow:0 8px 24px rgba(67,212,255,.3)}
#auDlOverlay .audl-kicker{font-size:10px;font-weight:700;letter-spacing:.24em;color:#74d9ff;margin-bottom:4px}
#auDlOverlay .audl-title{font-size:22px;font-weight:750;letter-spacing:.03em;line-height:1.25;color:#f4fbff}
#auDlOverlay .audl-title span{color:#ffd76a}
#auDlOverlay .audl-file{margin-top:17px;display:inline-flex;align-items:center;gap:8px;max-width:100%;box-sizing:border-box;padding:6px 11px;border-radius:999px;background:rgba(143,234,255,.075);border:1px solid rgba(143,234,255,.2);font:12px/1.4 Consolas,"Cascadia Mono",Menlo,monospace;color:#a9dced;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#auDlOverlay .audl-dot{flex:0 0 7px;width:7px;height:7px;border-radius:50%;background:#6ef0cf;box-shadow:0 0 9px #6ef0cf}
#auDlOverlay .audl-track{position:relative;height:13px;margin-top:17px;border-radius:999px;background:rgba(255,255,255,.075);box-shadow:0 0 0 1px rgba(255,255,255,.055) inset;overflow:hidden}
#auDlOverlay .audl-fill{height:100%;width:0;border-radius:inherit;background:linear-gradient(90deg,#31bdf6,#63e8d0 58%,#ffe27a);background-size:220% 100%;box-shadow:0 0 18px rgba(86,224,255,.48);transition:width .09s linear;animation:audlFlow 1.7s linear infinite}
#auDlOverlay .audl-row{display:flex;align-items:baseline;justify-content:space-between;gap:14px;margin-top:10px}
#auDlOverlay .audl-pct{font-size:27px;line-height:1;font-weight:800;letter-spacing:.01em;color:#fff;font-variant-numeric:tabular-nums}
#auDlOverlay .audl-bytes{font:12px/1.4 Consolas,"Cascadia Mono",Menlo,monospace;color:#93bdd4;font-variant-numeric:tabular-nums}
#auDlOverlay .audl-status{margin-top:13px;min-height:40px;padding:9px 11px;border-radius:9px;background:rgba(3,10,20,.48);border:1px solid rgba(143,234,255,.1);font-size:13px;line-height:1.65;color:#b9d9ea}
#auDlOverlay .audl-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:16px}
#auDlOverlay .audl-btn{appearance:none;border-radius:9px;padding:9px 19px;font:600 14px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;cursor:pointer;transition:transform .12s,filter .12s,background .12s}
#auDlOverlay .audl-btn:hover{filter:brightness(1.1)}
#auDlOverlay .audl-btn:active{transform:translateY(1px)}
#auDlOverlay .audl-ghost{color:#b7d3e4;background:rgba(255,255,255,.045);border:1px solid rgba(143,234,255,.24)}
#auDlOverlay .audl-primary{color:#042030;font-weight:750;border:1px solid transparent;background:linear-gradient(135deg,#5fdcff,#72f0c9);box-shadow:0 7px 22px rgba(69,211,230,.26)}
#auDlOverlay[data-state="done"] .audl-fill{background:linear-gradient(90deg,#37d6a0,#7af0b8);animation:none;box-shadow:0 0 18px rgba(90,240,180,.45)}
#auDlOverlay[data-state="done"] .audl-status{color:#8ff3c9;border-color:rgba(111,240,195,.22);background:rgba(19,74,59,.28)}
#auDlOverlay[data-state="error"] .audl-fill{background:linear-gradient(90deg,#ff6b7c,#ff9f7a);animation:none;box-shadow:0 0 18px rgba(255,120,130,.38)}
#auDlOverlay[data-state="error"] .audl-status{color:#ffadb7;border-color:rgba(255,140,155,.24);background:rgba(92,24,38,.28)}
#auDlOverlay[data-state="connecting"] .audl-fill{width:32%;animation:audlIndet 1.25s ease-in-out infinite,audlFlow 1.7s linear infinite}
@keyframes audlFlow{from{background-position:0% 0}to{background-position:220% 0}}
@keyframes audlIndet{0%{margin-left:-35%}100%{margin-left:103%}}
`;
    (document.head || document.documentElement).appendChild(st);
    var box = document.createElement('div');
    box.id = 'auDlOverlay';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'audlTitle');
    box.innerHTML =
      '<div class="audl-card">' +
        '<div class="audl-head"><div class="audl-icon">↓</div><div>' +
          '<div class="audl-kicker">DESKTOP UPDATE · 电脑端更新</div>' +
          '<div class="audl-title" id="audlTitle">发现新版本 <span id="audlVer"></span></div>' +
        '</div></div>' +
        '<div class="audl-file"><span class="audl-dot"></span><span id="audlFile"></span></div>' +
        '<div class="audl-track"><div class="audl-fill" id="audlFill"></div></div>' +
        '<div class="audl-row"><span class="audl-pct" id="audlPct">0%</span><span class="audl-bytes" id="audlBytes">正在连接…</span></div>' +
        '<div class="audl-status" id="audlStatus">正在连接 GitHub 下载服务器…</div>' +
        '<div class="audl-actions">' +
          '<button type="button" class="audl-btn audl-ghost" id="audlCancel">取消下载</button>' +
          '<button type="button" class="audl-btn audl-primary" id="audlRetry" style="display:none">重新下载</button>' +
          '<button type="button" class="audl-btn audl-primary" id="audlDone" style="display:none">知道了</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(box);
    document.getElementById('audlCancel').addEventListener('click', function () {
      if (dlBusy && dlController) { try { dlController.abort(); } catch (e) {} }
      closeDownloadUi();
    });
    document.getElementById('audlRetry').addEventListener('click', function () {
      if (dlRemote) startDesktopDownload(dlRemote);
    });
    document.getElementById('audlDone').addEventListener('click', closeDownloadUi);
  }

  function closeDownloadUi() {
    var box = document.getElementById('auDlOverlay');
    if (box) box.style.display = 'none';
    dlBusy = false; dlController = null;
  }

  function setDownloadUi(state, pct, bytesText, status) {
    var box = document.getElementById('auDlOverlay');
    if (!box) return;
    box.dataset.state = state;
    var fill = document.getElementById('audlFill');
    if (state !== 'connecting' && state !== 'error') fill.style.width = Math.max(0, Math.min(100, pct)).toFixed(1) + '%';
    document.getElementById('audlPct').textContent = (state === 'connecting') ? '连接中' : (Math.max(0, Math.min(100, pct)).toFixed(0) + '%');
    document.getElementById('audlBytes').textContent = bytesText;
    document.getElementById('audlStatus').textContent = status;
  }

  function saveUpdateBlob(blob, filename) {
    if (dlObjectUrl) { try { URL.revokeObjectURL(dlObjectUrl); } catch (e) {} }
    dlObjectUrl = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = dlObjectUrl;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { try { a.remove(); } catch (e) {} }, 1500);
  }

  async function startDesktopDownload(remote) {
    if (dlBusy) return;
    ensureDownloadUi();
    dlBusy = true; dlRemote = remote;
    var asset = '208Game-PC-v' + remote + '.zip';
    /* 进度条需要能读取字节流：更新包放在 GitHub Pages 的 /updates/ 下，支持 CORS 与 Content-Length。 */
    var url = ORIGIN + '/updates/' + asset;
    var box = document.getElementById('auDlOverlay');
    document.getElementById('audlVer').textContent = 'v' + remote;
    document.getElementById('audlFile').textContent = asset;
    document.getElementById('audlCancel').style.display = '';
    document.getElementById('audlCancel').textContent = '取消下载';
    document.getElementById('audlRetry').style.display = 'none';
    document.getElementById('audlDone').style.display = 'none';
    var fill = document.getElementById('audlFill'); fill.style.width = '0%';
    box.style.display = 'flex';
    setDownloadUi('connecting', 0, '正在连接 GitHub 下载服务器…', '正在读取更新包信息，请稍候…');
    var controller = new AbortController();
    dlController = controller;
    var total = 0, loaded = 0;
    try {
      var resp = await fetch(url + '?t=' + Date.now(), { method: 'GET', cache: 'no-store', signal: controller.signal });
      if (!resp.ok) throw new Error('下载服务器返回 HTTP ' + resp.status);
      total = parseInt(resp.headers.get('Content-Length') || '0', 10) || 0;
      if (!resp.body || !resp.body.getReader) {
        var buf = await resp.arrayBuffer();
        loaded = buf.byteLength; total = loaded;
        setDownloadUi('downloading', 100, fmtSize(loaded) + ' / ' + fmtSize(total), '下载完成，正在保存更新包…');
        saveUpdateBlob(new Blob([buf], { type: 'application/zip' }), asset);
      } else {
        var reader = resp.body.getReader();
        var chunks = [];
        var lastPaint = 0;
        setDownloadUi('downloading', 0, '0 B / ' + (total ? fmtSize(total) : '大小未知'), '正在下载更新包…');
        while (true) {
          var part = await reader.read();
          if (part.done) break;
          chunks.push(part.value);
          loaded += part.value.byteLength;
          var now = performance.now();
          if (now - lastPaint > 55 || (total && loaded >= total)) {
            lastPaint = now;
            var pct = total ? (loaded / total * 100) : 0;
            setDownloadUi('downloading', pct, fmtSize(loaded) + ' / ' + (total ? fmtSize(total) : '大小未知'), '正在下载更新包… ' + (total ? pct.toFixed(0) + '%' : ''));
          }
        }
        setDownloadUi('downloading', 100, fmtSize(loaded) + ' / ' + fmtSize(total || loaded), '下载完成，正在保存更新包…');
        saveUpdateBlob(new Blob(chunks, { type: 'application/zip' }), asset);
      }
      setDownloadUi('done', 100, fmtSize(loaded) + ' / ' + fmtSize(total || loaded), '下载完成！更新包已交给浏览器保存到下载目录（通常是「下载 / Downloads」文件夹）。解压后运行里面的新版 exe 即可。');
      document.getElementById('audlCancel').style.display = 'none';
      document.getElementById('audlDone').style.display = '';
      document.getElementById('audlDone').textContent = '知道了';
      dlBusy = false; dlController = null;
    } catch (err) {
      if (err && err.name === 'AbortError') { closeDownloadUi(); return; }
      var msg = (err && err.message) ? err.message : String(err);
      setDownloadUi('error', 0, loaded ? fmtSize(loaded) + ' / ' + (total ? fmtSize(total) : '?') : '未开始', '下载失败：' + msg + '。请检查网络后重试。');
      document.getElementById('audlCancel').style.display = 'none';
      document.getElementById('audlRetry').style.display = '';
      document.getElementById('audlDone').style.display = '';
      document.getElementById('audlDone').textContent = '关闭';
      dlBusy = false; dlController = null;
    }
  }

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
          /* 电脑端本地版（desktop 通道）：下载完整更新包，并显示实时进度。 */
          startDesktopDownload(remote);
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
