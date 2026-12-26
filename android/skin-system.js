/* 皮肤系统（精简版）：只负责按角色装备皮肤与联机同步皮肤 ID；全部皮肤可直接选择，不含抽卡/货币/任务/熟练度/特效 */
(function () {
  const DB = window.SKIN_DB; const KEY = 'xxjz.skins.v1';
  const CH = GameRoster.keys();
  const S = { data: { ver: 2, equipped: {} } };
  function load() {
    try {
      const raw = localStorage.getItem(KEY); const p = raw ? JSON.parse(raw) : null;
      if (p && p.equipped) { CH.forEach(k => { const id = p.equipped[k]; const sk = DB.byId[id]; S.data.equipped[k] = (sk && sk.char === k) ? id : 'base'; }); }
    } catch (e) {}
    window.ObitoS2?.sync();
  }
  function save() {
    try {
      const old = JSON.parse(localStorage.getItem(KEY) || '{}');
      localStorage.setItem(KEY, JSON.stringify({ ...old, ...S.data }));
      return true;
    } catch (e) { return false; }
  }
  function valid(char, id) { if (id === 'base') return true; const sk = DB.byId[id]; return !!(sk && sk.char === char && !sk.hidden); }
  function effectiveEquipped(char) { const id = S.data.equipped[char] || 'base'; return valid(char, id) ? id : 'base'; }
  function equip(char, id) { if (!CH.includes(char) || !valid(char, id)) return false; S.data.equipped[char] = id || 'base'; if (char==='obito') window.ObitoS2?.sync(); const saved = save(); sendSkins(true); return saved; }
  function equippedMap() { const o = {}; CH.forEach(k => { const id = effectiveEquipped(k); if (id !== 'base') o[k] = id; }); return o; }
  // 联机：只发皮肤 ID + 版本号；缺失/不匹配回退原皮
  const sync = { peer: {}, sent: '', ver: 1 };
  let channel = null;
  function connected() {
    const next = typeof NET !== 'undefined' && NET.on ? NET.dc : null;
    if (channel !== next) {
      channel = next;
      sync.peer = {};
      sync.sent = '';
    }
    return !!channel && channel.readyState === 'open';
  }
  function sendSkins(force) {
    if (!connected()) return;
    const e = equippedMap();
    const sig = JSON.stringify(e);
    if (!force && sig === sync.sent) return;
    if (netSend({ t: 'skn', v: sync.ver, side: NET.mySide, e })) sync.sent = sig;
  }
  function peerSkin(char) {
    return connected() && sync.peer[char] || 'base';
  }
  function equippedForSide(char, side) {
    if (typeof NETG === 'undefined' || !NETG.on)
      return side === 'A' ? effectiveEquipped(char) : 'base';
    return side === NETG.mySide ? effectiveEquipped(char) : peerSkin(char);
  }
  window.skinNetRecv = function (m) {
    if (!m || m.t !== 'skn') return false;
    if (!connected() || m.side !== (NET.mySide === 'A' ? 'B' : 'A')) return true;
    sync.peer = {};
    if (m.v !== sync.ver || !m.e || typeof m.e !== 'object') return true;
    for (const k of CH) {
      const id = m.e[k];
      if (typeof id === 'string' && valid(k, id)) sync.peer[k] = id;
    }
    return true;
  };
  setInterval(() => sendSkins(false), 1500);
  window.SKIN_SYSTEM = { data: S.data, DB, CH_KEYS: CH, load, save, effectiveEquipped, equip, equippedMap, equippedForSide, peerSkin, sendSkins, tick: () => {}, onCast: () => {}, getDev: () => false, owns: () => true, setDev: () => false };
  window.SKIN_NET = sync;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load); else load();
})();
