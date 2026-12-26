// 皮肤面板和篇章共用角色目录。战斗模式的选人限制仍由各模式决定。
const GameRoster = (() => {
  const entries = new Map();
  function register(key, name, skins, draw) {
    if (entries.has(key)) throw Error('重复角色 ' + key);
    for (const skin of skins) {
      if (skin.char !== key || skin.hidden) throw Error('皮肤归属错误 ' + skin.id);
      const old = SKIN_DB.byId[skin.id];
      if (old && old !== skin) throw Error('重复皮肤 ' + skin.id);
      if (!old) {
        SKIN_DB.byId[skin.id] = skin;
        SKIN_DB.SKINS.push(skin);
      }
    }
    entries.set(key, {key, name, skins, draw});
  }
  for (const key of Object.keys(SKIN_DB.CHARS)) {
    const skins = SKIN_DB.SKINS.filter(s => !s.hidden && s.char === key);
    if (skins.length) register(key, CHARS[key]?.name || key, skins);
  }
  return {register, get: key => entries.get(key), keys: () => [...entries.keys()]};
})();
