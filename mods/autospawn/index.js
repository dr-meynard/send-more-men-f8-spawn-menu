// F8 Spawn Point Menu — independent auto-spawn mod for SEND MORE MEN.
// Two sides (left / right), each with its own army ("兵团"), unit rules
// (interval seconds + count per refresh), an auto-spawn start/stop switch and a
// one-click clear button. Spawn origin is chosen automatically at the centre of
// each side's initial spawn area and snapped to walkable nav cells so the first
// waves do not get stuck inside walls.
// Optional victory delay (default 30 s) can keep the battle going after a side is
// wiped and keep feeding the winning side. `victory.waves` is reserved for future
// multi-wave scripts; window.__smmAutoSpawn exposes the API for other mods/tests.

function tr(s) {
  try {
    const M = window.__smmMod;
    if (M && typeof M.tr === 'function') return M.tr(s);
  } catch (_) {}
  return s;
}
function isZh() {
  try { return String(document.documentElement.lang || '').toLowerCase().startsWith('zh'); } catch (_) { return true; }
}
function L(zh, en) { return isZh() ? zh : en; }
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

const CFG_KEY = 'smm-autospawn-cfg';

function defaultCfg() {
  return {
    sides: [
      { armyKey: '', entries: [], auto: false },
      { armyKey: '', entries: [], auto: false },
    ],
    victory: { enabled: false, delay: 30, spawnWinner: false, interval: 0, count: 0 },
    // Reserved for future multi-wave scripts. Each: { at: seconds after victory, side: 'winner'|'loser'|0|1, armyKey, unitKey, count }
    waves: [],
  };
}

function loadCfg() {
  const cfg = defaultCfg();
  try {
    const raw = localStorage.getItem(CFG_KEY);
    if (!raw) return cfg;
    const obj = JSON.parse(raw);
    for (let s = 0; s < 2; s++) {
      const src = obj && obj.sides && obj.sides[s];
      if (src) {
        if (typeof src.armyKey === 'string') cfg.sides[s].armyKey = src.armyKey;
        if (Array.isArray(src.entries)) {
          cfg.sides[s].entries = src.entries.filter(e => e && e.unitKey).map(e => ({
            uid: String(e.uid || ('e' + Math.random().toString(36).slice(2, 7))),
            armyKey: String(e.armyKey || ''),
            unitKey: String(e.unitKey),
            name: String(e.name || e.unitKey),
            interval: Number.isFinite(+e.interval) ? Math.max(1, Math.min(3600, +e.interval)) : 10,
            count: Number.isFinite(+e.count) ? Math.max(1, Math.min(500, Math.floor(+e.count))) : 10,
          }));
        }
      }
    }
    if (obj && obj.victory) {
      if (typeof obj.victory.enabled === 'boolean') cfg.victory.enabled = obj.victory.enabled;
      if (Number.isFinite(+obj.victory.delay)) cfg.victory.delay = Math.max(1, Math.min(600, +obj.victory.delay));
      if (typeof obj.victory.spawnWinner === 'boolean') cfg.victory.spawnWinner = obj.victory.spawnWinner;
      if (Number.isFinite(+obj.victory.interval)) cfg.victory.interval = Math.max(0, Math.min(3600, +obj.victory.interval));
      if (Number.isFinite(+obj.victory.count)) cfg.victory.count = Math.max(0, Math.min(500, Math.floor(+obj.victory.count)));
    }
    if (Array.isArray(obj && obj.waves)) {
      cfg.waves = obj.waves.filter(w => w && w.unitKey && Number.isFinite(+w.at)).map(w => ({
        at: Math.max(0, +w.at), side: (w.side === 'loser' || w.side === 'winner') ? w.side : (Number(w.side) === 1 ? 1 : 0),
        armyKey: String(w.armyKey || ''), unitKey: String(w.unitKey), count: Math.max(1, Math.min(500, Math.floor(+w.count || 1))),
      }));
    }
  } catch (_) {}
  return cfg;
}
function saveCfg(cfg) {
  try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (_) {}
}

export function init(M, registry) {
  const cfg = loadCfg();
  let ready = false; // set after DOM is usable (loader awaits init after DOMContentLoaded in practice)
  const ui = {
    open: false,
    side: 0,
    armyKey: ['', ''],
    unitKey: ['', ''],
    filter: ['', ''],
    interval: 10,
    count: 10,
    msg: '',
  };
  const runtime = {
    clock: 0,
    lastBattle: -1,
    timers: new Map(),     // uid -> seconds accumulated
    centers: { 0: null, 1: null },
    centersReady: false,
    waveSeq: { 0: 0, 1: 0 },
    hold: null,            // { start, winner, lastFightT }
    holdAllowed: false,
    holdWaveIdx: 0,
    lastFightT: 0,
    liveT: 0,
  };

  const core = window.__smmMod || M;

  // ---------------------------------------------------------------- helpers
  function getTer() {
    try { return (window.__dbg && window.__dbg.ter) || {}; } catch (_) { return {}; }
  }
  function getNav() {
    try { return (window.__dbg && window.__dbg.nav) || null; } catch (_) { return null; }
  }
  function bounds() {
    const Ed = (core.Ed || 112) - 4;
    const cd = (core.cd || 70) - 4;
    const czArena = Number.isFinite(getTer().cz) ? getTer().cz : 0;
    return { Ed, cd, czArena };
  }
  function walkableAt(x, z) {
    const nav = getNav();
    if (!nav || !nav.cost || !nav.W || !nav.H) return true;
    const cs = nav.cs || 0.5;
    const cx = Math.floor((x - nav.x0) / cs), cz = Math.floor((z - nav.z0) / cs);
    if (cx < 1 || cz < 1 || cx >= nav.W - 1 || cz >= nav.H - 1) return false;
    const c = nav.cost[cz * nav.W + cx];
    return c > 0;
  }
  function clearSpot(x, z) {
    if (!walkableAt(x, z)) return false;
    const r = 0.8;
    return walkableAt(x + r, z) && walkableAt(x - r, z) && walkableAt(x, z + r) && walkableAt(x, z - r);
  }
  function findWalkable(x, z, maxR) {
    const b = bounds();
    let bx = clamp(x, -b.Ed, b.Ed), bz = clamp(z, b.czArena - b.cd, b.czArena + b.cd);
    if (clearSpot(bx, bz)) return { x: bx, z: bz };
    const step = 0.5;
    const R = maxR || 16;
    for (let r = step; r <= R; r += step) {
      const n = Math.max(8, Math.ceil((2 * Math.PI * r) / 0.7));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + (r * 0.37);
        const px = clamp(bx + Math.cos(a) * r, -b.Ed, b.Ed);
        const pz = clamp(bz + Math.sin(a) * r, b.czArena - b.cd, b.czArena + b.cd);
        if (clearSpot(px, pz)) return { x: px, z: pz };
      }
    }
    return { x: bx, z: bz };
  }
  function teamOf(i) {
    const ub = core.ub || [];
    for (const t of ub) if (t && (t.team != null ? t.team : i) === i) return t;
    return ub[i];
  }
  function computeCenters() {
    const units = core.Sb || [];
    const b = bounds();
    let ok = false;
    for (let s = 0; s < 2; s++) {
      const team = teamOf(s);
      let n = 0, minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (!u || u.gone || u.team !== s || !u.alive) continue;
        if (!Number.isFinite(u.x) || !Number.isFinite(u.z)) continue;
        n++;
        if (u.x < minx) minx = u.x;
        if (u.x > maxx) maxx = u.x;
        if (u.z < minz) minz = u.z;
        if (u.z > maxz) maxz = u.z;
      }
      let c;
      if (n > 0) c = { x: (minx + maxx) / 2, z: (minz + maxz) / 2 };
      else if (team && Number.isFinite(team.ax) && Number.isFinite(team.cz)) c = { x: team.ax, z: team.cz };
      else c = { x: 0, z: b.czArena };
      c.x = clamp(c.x, -b.Ed, b.Ed);
      c.z = clamp(c.z, b.czArena - b.cd, b.czArena + b.cd);
      c = findWalkable(c.x, c.z, 24);
      runtime.centers[s] = c;
      ok = true;
    }
    runtime.centersReady = ok;
    return ok;
  }
  function getArmiesList() {
    const wt = core.wt || {};
    const keys = Object.keys(wt).filter(k => {
      const a = wt[k];
      return a && Array.isArray(a.units) && a.units.some(u => u && u.rank !== 'gun' && u.rank !== 'crew');
    });
    keys.sort((a, b) => String(wt[a].name || a).localeCompare(String(wt[b].name || b)));
    return keys;
  }
  function sideDefaultArmy(teamIdx) {
    const t = teamOf(teamIdx);
    return (t && t.D && t.D.key) || '';
  }
  function getUnits(armyKey, filter) {
    const wt = core.wt || {};
    const army = wt[armyKey];
    if (!army || !Array.isArray(army.units)) return [];
    const q = String(filter || '').trim().toLowerCase();
    return army.units.filter(u => {
      if (!u || u.rank === 'gun' || u.rank === 'crew') return false;
      if (!q) return true;
      const name = String(u.name || u.key || '');
      return name.toLowerCase().includes(q) || String(u.key || '').toLowerCase().includes(q) || String(tr(name)).toLowerCase().includes(q);
    });
  }
  function unitTag(uDef) {
    if (!uDef) return L('步兵', 'Infantry');
    if (uDef.mount) return L('骑兵', 'Cavalry');
    if (uDef.rank === 'standard' || (uDef.gear && uDef.gear.banner)) return L('旗手', 'Bannerman');
    if ((uDef.G && uDef.G.officer) || uDef.key === 'officer') return L('军官', 'Officer');
    if (uDef.rank === 'skirm') return L('散兵', 'Skirmisher');
    if (uDef.ranged) return L('远程', 'Ranged');
    return L('步兵', 'Infantry');
  }
  function findUnit(armyKey, unitKey) {
    const wt = core.wt || {};
    const army = wt[armyKey];
    if (!army || !Array.isArray(army.units)) return null;
    return army.units.find(u => u && u.key === unitKey) || null;
  }

  // ---------------------------------------------------------------- spawning
  function spawnAt(teamIdx, armyKey, uDef, x, z) {
    const Bb = core.Bb, Sb = core.Sb, ub = core.ub;
    if (!Bb || !Sb || !ub || !ub[teamIdx]) return false;
    const team = teamOf(teamIdx) || ub[teamIdx];
    const tpl = Object.assign({}, uDef);
    if (!tpl.src) tpl.src = armyKey;
    try {
      const u = new Bb(tpl, teamIdx, x, z, null);
      const f = team.f != null ? team.f : (teamIdx === 0 ? 1 : -1);
      u.face = f > 0 ? 0 : Math.PI;
      u.fteam = teamIdx;
      u.engaged = true;
      Sb.push(u);
      team.total = (team.total || 0) + 1;
      return true;
    } catch (err) {
      console.error('[SMM-AutoSpawn] spawn failed:', err);
      return false;
    }
  }
  // Pick `count` free positions around a centre: walkable nav cells, not on top of
  // other living units, moving outward in rings. Rotates per wave so successive
  // waves do not stack on the first row (avoids wall-stuck clusters).
  function pickPositions(teamIdx, center, count, mount) {
    const b = bounds();
    const sp = mount ? 2.2 : 1.5;
    const units = core.Sb || [];
    const blockers = [];
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u && !u.gone && u.alive && Number.isFinite(u.x) && Number.isFinite(u.z)) blockers.push(u);
    }
    const offsets = [{ dx: 0, dz: 0 }];
    for (let ring = 1; ring <= 40; ring++) {
      const r = ring * sp;
      const n = Math.max(6, Math.ceil((2 * Math.PI * r) / sp));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        offsets.push({ dx: Math.cos(a) * r, dz: Math.sin(a) * r });
      }
    }
    const seq = runtime.waveSeq[teamIdx] || 0;
    const start = (seq * 7) % offsets.length;
    const out = [];
    for (let k = 0; k < offsets.length && out.length < count; k++) {
      const o = offsets[(start + k) % offsets.length];
      const x = clamp(center.x + o.dx, -b.Ed, b.Ed);
      const z = clamp(center.z + o.dz, b.czArena - b.cd, b.czArena + b.cd);
      if (!clearSpot(x, z)) continue;
      let crowded = false;
      for (let i = 0; i < blockers.length && !crowded; i++) {
        const u = blockers[i];
        const dx = u.x - x, dz = u.z - z;
        if (dx * dx + dz * dz < 1.1 * 1.1) crowded = true;
      }
      if (crowded) continue;
      for (let i = 0; i < out.length; i++) {
        const dx = out[i].x - x, dz = out[i].z - z;
        if (dx * dx + dz * dz < 1.1 * 1.1) { crowded = true; break; }
      }
      if (crowded) continue;
      out.push({ x, z });
    }
    // Fallback: fill remaining with (clamped) centre-offset positions.
    for (let k = out.length; k < count; k++) {
      const o = offsets[k % offsets.length];
      const x = clamp(center.x + o.dx, -b.Ed, b.Ed);
      const z = clamp(center.z + o.dz, b.czArena - b.cd, b.czArena + b.cd);
      out.push({ x, z });
    }
    runtime.waveSeq[teamIdx] = (seq + 1) % 100000;
    return out;
  }
  function spawnRuleWave(teamIdx, rule, countOverride) {
    const uDef = findUnit(rule.armyKey, rule.unitKey);
    if (!uDef) return 0;
    if (!runtime.centersReady) computeCenters();
    const center = runtime.centers[teamIdx] || { x: 0, z: bounds().czArena };
    const count = Math.max(1, Math.floor(countOverride || rule.count || 1));
    const pos = pickPositions(teamIdx, center, count, uDef.mount);
    let n = 0;
    for (let i = 0; i < pos.length; i++) {
      if (spawnAt(teamIdx, rule.armyKey, uDef, pos[i].x, pos[i].z)) n++;
    }
    return n;
  }
  function spawnNowFor(s) {
    if (!runtime.centersReady) computeCenters();
    let n = 0;
    for (const r of cfg.sides[s].entries) n += spawnRuleWave(s, r);
    return n;
  }
  function countSide(s) {
    const units = core.Sb || [];
    let n = 0;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u && u.team === s && !u.gone && u.alive) n++;
    }
    return n;
  }
  function liveText() {
    let t = L(`场上：${sideLabel(0)} ${countSide(0)} · ${sideLabel(1)} ${countSide(1)}`,
              `On field: ${sideLabel(0)} ${countSide(0)} · ${sideLabel(1)} ${countSide(1)}`);
    if (runtime.hold) {
      const left = Math.max(0, (Number(cfg.victory.delay) || 0) - (runtime.clock - runtime.hold.start));
      t += L(` · 胜利延迟中：剩余 ${left.toFixed(1)} 秒（胜方：${sideLabel(runtime.hold.winner)}）`,
             ` · Victory hold: ${left.toFixed(1)}s left (winner: ${sideLabel(runtime.hold.winner)})`);
    }
    return t;
  }
  function updateLive() {
    try {
      const el = panel && panel.querySelector('#as-live');
      if (el) el.textContent = liveText();
    } catch (_) {}
  }

  function clearSide(teamIdx) {
    const units = core.Sb || [];
    let n = 0;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u || u.team !== teamIdx || u.gone) continue;
      try {
        if (u.chObst) u.chObst = null;
        u.gone = true;
        u.alive = false;
        u.down = true;
        u.hp = 0;
        n++;
      } catch (_) {}
    }
    return n;
  }

  // ---------------------------------------------------------------- victory delay
  function startHold(bX) {
    runtime.hold = { start: runtime.clock, winner: bX.winner };
    runtime.holdAllowed = false;
    runtime.holdWaveIdx = 0;
    runtime.holdTimers = new Map();
    for (const e of cfg.sides[0].entries.concat(cfg.sides[1].entries)) runtime.holdTimers.set(e.uid, 0);
    try { if (window.__smmAutoSpawnHooks && window.__smmAutoSpawnHooks.onVictoryHoldStart) window.__smmAutoSpawnHooks.onVictoryHoldStart(); } catch (_) {}
  }
  function endHold() {
    runtime.hold = null;
    runtime.holdAllowed = true;
    try { if (window.__smmAutoSpawnHooks && window.__smmAutoSpawnHooks.onVictoryHoldEnd) window.__smmAutoSpawnHooks.onVictoryHoldEnd(); } catch (_) {}
  }
  function victoryTick(dt) {
    const bX = core.bX;
    if (!bX) return false;
    if (bX.n !== runtime.lastBattle) {
      runtime.lastBattle = bX.n;
      runtime.hold = null;
      runtime.holdAllowed = false;
      runtime.holdWaveIdx = 0;
      runtime.centersReady = false;
      runtime.centers[0] = runtime.centers[1] = null;
      runtime.waveSeq[0] = runtime.waveSeq[1] = 0;
      runtime.lastFightT = 0;
      runtime.timers.clear();
      runtime.holdTimers = new Map();
    }
    if (bX.phase === 'fight') runtime.lastFightT = Number.isFinite(bX.t) ? bX.t : runtime.lastFightT;
    const v = cfg.victory;
    if (v.enabled && !runtime.holdAllowed) {
      if (bX.phase === 'victory' && !runtime.hold) {
        // begin holding the victory
        startHold(bX);
      }
      if (runtime.hold) {
        const held = runtime.clock - runtime.hold.start;
        if (held < v.delay) {
          // keep the battle running in fight phase
          const prevPhase = bX.phase;
          bX.phase = 'fight';
          bX.winner = -1;
          if (prevPhase === 'victory') bX.t = runtime.lastFightT || bX.t;
          // fall through to the spawn block below while still holding
        } else {
          // delay elapsed: let victory happen
          endHold();
          try { if (window.__smmAutoSpawnHooks && window.__smmAutoSpawnHooks.onVictoryWave) window.__smmAutoSpawnHooks.onVictoryWave(); } catch (_) {}
          return false;
        }
      }
    }
    // victory spawns during hold
    if (runtime.hold) {
      const winner = runtime.hold.winner;
      if (v.spawnWinner && (winner === 0 || winner === 1)) {
        const list = cfg.sides[winner].entries;
        runtime.dbg = runtime.dbg || { vs: 0, vt: 0 };
        runtime.dbg.vt++;
        for (const rule of list) {
          const iv = v.interval > 0 ? v.interval : rule.interval;
          let t = (runtime.holdTimers.get(rule.uid) || 0) + dt;
          if (t >= iv) { t %= iv; runtime.dbg.vs += spawnRuleWave(winner, rule, v.count > 0 ? v.count : 0); }
          runtime.holdTimers.set(rule.uid, t);
        }
      }
      // Reserved multi-wave scripts (cfg.waves): fire once each at `at` seconds into the hold.
      const held = runtime.clock - runtime.hold.start;
      for (let i = 0; i < cfg.waves.length; i++) {
        const w = cfg.waves[i];
        if (w.at <= held && !w.fired) {
          const side = w.side === 'winner' ? winner : w.side === 'loser' ? 1 - winner : (w.side === 1 ? 1 : 0);
          if (side === 0 || side === 1) spawnRuleWave(side, { armyKey: w.armyKey, unitKey: w.unitKey, count: w.count }, w.count);
          w.fired = true;
        }
      }
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- main step
  function onStep(dt) {
    const d = Number.isFinite(dt) && dt > 0 ? dt : 0;
    runtime.clock += d;
    if (ui.open) {
      runtime.liveT += d;
      if (runtime.liveT >= 0.25) { runtime.liveT = 0; updateLive(); }
    }
    const bX = core.bX;
    if (!bX) return;
    const holding = victoryTick(d);
    if (bX.phase !== 'fight') return;
    if (!runtime.centersReady && d > 0) computeCenters();
    if (holding) return; // during a victory hold only the winner feeding rules run above
    for (let s = 0; s < 2; s++) {
      if (!cfg.sides[s].auto) continue;
      for (const rule of cfg.sides[s].entries) {
        let t = (runtime.timers.get(rule.uid) || 0) + d;
        if (t >= rule.interval) { t %= rule.interval; spawnRuleWave(s, rule); }
        runtime.timers.set(rule.uid, t);
      }
    }
  }

  // ---------------------------------------------------------------- UI
  function ensureUiDefaults() {
    for (let s = 0; s < 2; s++) {
      const t = teamOf(s);
      const def = sideDefaultArmy(s);
      if (!cfg.sides[s].armyKey && def) cfg.sides[s].armyKey = def;
      if (!ui.armyKey[s]) ui.armyKey[s] = cfg.sides[s].armyKey || def || '';
      if (!core.wt || !core.wt[ui.armyKey[s]]) ui.armyKey[s] = cfg.sides[s].armyKey || def || getArmiesList()[0] || '';
    }
  }
  function setMsg(t) {
    ui.msg = t;
    if (ui.timer) clearTimeout(ui.timer);
    render();
    ui.timer = setTimeout(() => { ui.msg = ''; if (ui.open) render(); }, 2000);
  }
  function addRule(teamIdx) {
    const armyKey = ui.armyKey[teamIdx];
    const uDef = findUnit(armyKey, ui.unitKey[teamIdx]) || getUnits(armyKey, ui.filter[teamIdx])[0];
    if (!uDef) { setMsg(L('请先选择兵种', 'Select a unit first')); return; }
    const interval = clamp(Math.floor(+ui.interval || 10), 1, 3600);
    const count = clamp(Math.floor(+ui.count || 10), 1, 500);
    cfg.sides[teamIdx].entries.push({
      uid: 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      armyKey, unitKey: uDef.key, name: uDef.name || uDef.key, interval, count,
    });
    saveCfg(cfg);
    setMsg(L(`已添加 ${tr(uDef.name || uDef.key)}（每 ${interval} 秒 × ${count}）`, `Added ${tr(uDef.name || uDef.key)} (${count} / ${interval}s)`));
  }
  function headerHtml() {
    return `<div class="as-hd"><span>${L('F8刷兵点菜单', 'F8 Spawn Point Menu')}</span><button class="as-btn close" data-act="close">X</button></div>`;
  }
  function sideLabel(s) {
    const t = teamOf(s);
    return tr((t && t.D && (t.D.short || t.D.name)) || L('阵营 ' + (s + 1), 'Side ' + (s + 1)));
  }
  function render() {
    if (!panel) return;
    panel.style.display = ui.open ? 'flex' : 'none';
    if (!ui.open) { panel.innerHTML = ''; return; }
    ensureUiDefaults();
    const s = ui.side;
    const team = teamOf(s);
    const sideCfg = cfg.sides[s];
    const armies = getArmiesList();
    const armyKey = ui.armyKey[s] || sideCfg.armyKey || armies[0] || '';
    const units = getUnits(armyKey, ui.filter[s]);
    if (!units.some(u => u.key === ui.unitKey[s])) ui.unitKey[s] = units[0] ? units[0].key : '';
    const tabs = [0, 1].map(i => {
      const t = teamOf(i);
      const col = (t && t.D && t.D.hud) || (i === 0 ? '#6a8ad8' : '#d8604a');
      const autoMark = cfg.sides[i].auto ? '<span style="color:#8fb862;"> ●</span>' : '';
      return `<button class="as-btn ${s === i ? 'on' : ''}" data-side="${i}" style="border-left:3px solid ${col};">${sideLabel(i)}${autoMark}</button>`;
    }).join('');
    const armyOpts = armies.map(k => `<option value="${k}" ${k === armyKey ? 'selected' : ''}>${tr((core.wt[k] && core.wt[k].name) || k)}</option>`).join('');
    const unitRows = units.length ? units.map(u => `<div class="as-it ${u.key === ui.unitKey[s] ? 'sel' : ''}" data-unit="${u.key}"><span class="as-un">${tr(u.name || u.key)}</span><span class="as-tag">${unitTag(u)}</span></div>`).join('')
      : `<div class="as-it" style="justify-content:center;color:#787664;">${L('没有兵种', 'No units')}</div>`;
    const rules = sideCfg.entries.length ? sideCfg.entries.map((e, idx) => {
      const ea = core.wt && core.wt[e.armyKey];
      const armyShort = ea ? tr(ea.short || ea.name || e.armyKey) : e.armyKey;
      return `
      <div class="as-rule" data-uid="${e.uid}">
        <span class="as-rn" title="${tr(e.name)} · ${armyShort}">${tr(e.name)} <span class="as-rarmy">${armyShort}</span></span>
        <input class="as-num" type="number" min="1" max="3600" value="${e.interval}" data-rint="${idx}" title="${L('刷新间隔（秒）', 'Interval (s)')}" />
        <input class="as-num" type="number" min="1" max="500" value="${e.count}" data-rcnt="${idx}" title="${L('每次数量', 'Count')}" />
        <button class="as-del" data-rdel="${idx}" title="${L('删除', 'Remove')}">×</button>
      </div>`;
    }).join('')
      : `<div class="as-empty">${L('还没有单位规则。选好单位后点“添加单位”。', 'No rules yet. Pick a unit and press Add.')}</div>`;
    const c = runtime.centers[s];
    const cText = runtime.centersReady && c ? `(${c.x.toFixed(1)}, ${c.z.toFixed(1)})` : L('战斗开始后自动选取', 'auto after battle starts');
    const v = cfg.victory;
    panel.innerHTML = headerHtml() + `
      <div class="as-bd">
        <div class="as-row as-tabs">${tabs}</div>
        <div class="as-lbl">${L('兵团', 'Army')} · ${L('左/右方可分别切换', 'each side can pick its own')}</div>
        <select class="as-sel" id="as-army">${armyOpts}</select>
        <input class="as-in" id="as-q" type="text" placeholder="${L('筛选兵种…', 'Filter units…')}" value="${String(ui.filter[s] || '').replace(/"/g, '&quot;')}" />
        <div class="as-list">${unitRows}</div>
        <div class="as-row as-add">
          <span class="as-lbl2">${L('间隔(秒)', 'Every(s)')}</span>
          <input class="as-num" id="as-int" type="number" min="1" max="3600" value="${ui.interval}" />
          <span class="as-lbl2">${L('数量', 'Count')}</span>
          <input class="as-num" id="as-cnt" type="number" min="1" max="500" value="${ui.count}" />
          <button class="as-btn" id="as-add">${L('添加单位', 'Add')}</button>
        </div>
        <div class="as-lbl">${L('刷新规则（每个单位可单独设置间隔与数量）', 'Rules (per-unit interval & count)')}</div>
        <div class="as-rules">${rules}</div>
        <div class="as-row">
          <button class="as-btn ${sideCfg.auto ? 'place-on' : ''}" id="as-auto">${sideCfg.auto ? L('自动刷兵: 开', 'Auto: ON') : L('自动刷兵: 关', 'Auto: OFF')}</button>
          <button class="as-btn" id="as-now">${L('立即刷一次', 'Spawn now')}</button>
        </div>
        <div class="as-row">
          <button class="as-btn" id="as-clear">${L('清除本阵营单位', 'Clear this side')}</button>
          <button class="as-btn" id="as-clear-both">${L('双方全部清除', 'Clear both sides')}</button>
        </div>
        <div class="as-info" id="as-live">${liveText()}</div>
        <div class="as-info">${L('出生点', 'Spawn point')}: ${cText}</div>
        <div class="as-div"></div>
        <div class="as-lbl">${L('胜利延迟（默认 30 秒）', 'Victory delay (default 30 s)')}</div>
        <label class="as-chk"><input type="checkbox" id="as-venable" ${v.enabled ? 'checked' : ''} /> ${L('开启：胜利后延迟', 'Enable: delay victory by')}
          <input class="as-num" id="as-vdelay" type="number" min="1" max="600" value="${v.delay}" /> ${L('秒', 's')}</label>
        <label class="as-chk"><input type="checkbox" id="as-vspawn" ${v.spawnWinner ? 'checked' : ''} /> ${L('延迟期间为胜利方刷兵（使用该方规则）', 'Feed the winning side during the delay (uses its rules)')}</label>
        <div class="as-row as-add">
          <span class="as-lbl2">${L('胜利间隔(秒,0=按规则)', 'Victory every (s,0=rules)')}</span>
          <input class="as-num" id="as-vint" type="number" min="0" max="3600" value="${v.interval}" />
          <span class="as-lbl2">${L('数量(0=按规则)', 'Count(0=rules)')}</span>
          <input class="as-num" id="as-vcnt" type="number" min="0" max="500" value="${v.count}" />
        </div>
        <div class="as-hint">${L('规则中的间隔/数量可直接修改，立即生效并自动保存', 'Interval & count are editable inline and save instantly')}</div>
        <div class="as-msg">${ui.msg}</div>
        <div class="as-hint">${L('F8: 开关菜单 ｜ 菜单内不拦截战斗输入', 'F8: toggle menu ｜ battle input passes through')}</div>
      </div>`;

    // bind
    const $ = sel => panel.querySelector(sel);
    const closeBtn = $('[data-act="close"]'); if (closeBtn) closeBtn.onclick = () => { ui.open = false; render(); };
    panel.querySelectorAll('[data-side]').forEach(b => b.onclick = () => { ui.side = Number(b.dataset.side) || 0; ui.msg = ''; render(); });
    const armySel = $('#as-army'); if (armySel) armySel.onchange = e => {
      ui.armyKey[s] = e.target.value; sideCfg.armyKey = e.target.value; ui.filter[s] = ''; saveCfg(cfg); render();
    };
    const q = $('#as-q'); if (q) q.oninput = e => {
      ui.filter[s] = e.target.value; const pos = q.selectionStart; render();
      const nq = $('#as-q'); if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (_) {} }
    };
    panel.querySelectorAll('[data-unit]').forEach(el => el.onclick = () => { ui.unitKey[s] = el.dataset.unit; render(); });
    const intI = $('#as-int'); if (intI) intI.onchange = e => { ui.interval = clamp(Math.floor(+e.target.value || 10), 1, 3600); render(); };
    const cntI = $('#as-cnt'); if (cntI) cntI.onchange = e => { ui.count = clamp(Math.floor(+e.target.value || 10), 1, 500); render(); };
    const addBtn = $('#as-add'); if (addBtn) addBtn.onclick = () => addRule(s);
    panel.querySelectorAll('[data-rint]').forEach(inp => inp.onchange = e => {
      const idx = Number(inp.dataset.rint); const r = sideCfg.entries[idx]; if (!r) return;
      r.interval = clamp(Math.floor(+e.target.value || 1), 1, 3600); runtime.timers.set(r.uid, 0); saveCfg(cfg); render();
    });
    panel.querySelectorAll('[data-rcnt]').forEach(inp => inp.onchange = e => {
      const idx = Number(inp.dataset.rcnt); const r = sideCfg.entries[idx]; if (!r) return;
      r.count = clamp(Math.floor(+e.target.value || 1), 1, 500); saveCfg(cfg); render();
    });
    panel.querySelectorAll('[data-rdel]').forEach(btn => btn.onclick = () => {
      const idx = Number(btn.dataset.rdel); const r = sideCfg.entries.splice(idx, 1)[0];
      if (r) { runtime.timers.delete(r.uid); saveCfg(cfg); render(); }
    });
    const autoBtn = $('#as-auto'); if (autoBtn) autoBtn.onclick = () => {
      sideCfg.auto = !sideCfg.auto;
      if (sideCfg.auto) { runtime.timers.clear(); for (const r of sideCfg.entries) runtime.timers.set(r.uid, r.interval); }
      saveCfg(cfg); setMsg(sideCfg.auto ? L('自动刷兵已开启', 'Auto spawn ON') : L('自动刷兵已关闭', 'Auto spawn OFF'));
    };
    const clearBtn = $('#as-clear'); if (clearBtn) clearBtn.onclick = () => {
      const n = clearSide(s); setMsg(n ? L(`已清除 ${n} 个单位`, `Cleared ${n} units`) : L('场上没有该阵营单位', 'No units on this side'));
    };
    const clearBothBtn = $('#as-clear-both'); if (clearBothBtn) clearBothBtn.onclick = () => {
      const n = clearSide(0) + clearSide(1); setMsg(n ? L(`已清除双方 ${n} 个单位`, `Cleared both sides (${n} units)`) : L('场上没有单位', 'No units on the field'));
    };
    const nowBtn = $('#as-now'); if (nowBtn) nowBtn.onclick = () => {
      const n = spawnNowFor(s);
      setMsg(n ? L(`已刷出 ${n} 个单位`, `Spawned ${n} units`) : L('请先添加单位规则', 'Add a unit rule first'));
    };
    const vEn = $('#as-venable'); if (vEn) vEn.onchange = e => { cfg.victory.enabled = e.target.checked; saveCfg(cfg); render(); };
    const vDe = $('#as-vdelay'); if (vDe) vDe.onchange = e => { cfg.victory.delay = clamp(+e.target.value || 30, 1, 600); saveCfg(cfg); render(); };
    const vSp = $('#as-vspawn'); if (vSp) vSp.onchange = e => { cfg.victory.spawnWinner = e.target.checked; saveCfg(cfg); render(); };
    const vIn = $('#as-vint'); if (vIn) vIn.onchange = e => { cfg.victory.interval = clamp(+e.target.value || 0, 0, 3600); saveCfg(cfg); render(); };
    const vCo = $('#as-vcnt'); if (vCo) vCo.onchange = e => { cfg.victory.count = clamp(Math.floor(+e.target.value || 0), 0, 500); saveCfg(cfg); render(); };
  }

  // ---------------------------------------------------------------- DOM setup
  let style = document.createElement('style');
  style.id = 'smm-autospawn-style';
  style.textContent = `
    #smm-as { position: fixed; right: 12px; top: 52px; width: 356px; max-height: calc(100vh - 84px);
      display: none; flex-direction: column; background: #0e110c; border: 1px solid #6e6346;
      box-shadow: inset 0 0 0 1px #1d211a, 0 0 0 2px #050705, 0 8px 20px rgba(0,0,0,0.72);
      color: #e6deca; font-family: Silkscreen, "Microsoft YaHei", "Noto Sans CJK SC", ui-monospace, Consolas, monospace;
      font-size: 10px; letter-spacing: 0.04em; z-index: 9600; user-select: none; }
    #smm-as * { box-sizing: border-box; font-family: inherit; }
    .as-hd { display: flex; justify-content: space-between; align-items: center; padding: 7px 9px; background: #171b14;
      border-bottom: 1px solid #3c3a2f; color: #d8ba68; font-size: 11px; letter-spacing: 0.08em; }
    .as-bd { padding: 8px 9px; display: flex; flex-direction: column; gap: 6px; overflow-y: auto; }
    .as-lbl { color: #8f8d7a; font-size: 9px; letter-spacing: 0.08em; margin-bottom: -3px; }
    .as-lbl2 { color: #8f8d7a; font-size: 9px; white-space: nowrap; }
    .as-row { display: flex; gap: 4px; align-items: center; }
    .as-tabs { gap: 4px; }
    .as-in, .as-sel { width: 100%; background: #090b08; color: #e6deca; border: 1px solid #3b392e; padding: 5px 6px; font-size: 10px; outline: none; }
    .as-in:focus, .as-sel:focus { border-color: #c8a855; }
    .as-btn { flex: 1; background: #1a1e16; color: #d8d0ba; border: 1px solid #3d3b30; padding: 5px 4px; font-size: 9px;
      letter-spacing: 0.05em; cursor: pointer; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .as-btn:hover { background: #262b20; border-color: #8d7a4a; color: #f2ead4; }
    .as-btn.on { background: #2f2a1a; border-color: #c8a855; color: #f3d680; }
    .as-btn.place-on { background: #27321d; border-color: #8fb862; color: #d6f0b0; }
    .as-btn.close { flex: none; width: 22px; padding: 2px 0; }
    .as-list { max-height: 132px; overflow-y: auto; background: #090b08; border: 1px solid #333228; }
    .as-list::-webkit-scrollbar { width: 6px; } .as-list::-webkit-scrollbar-track { background: #090b08; }
    .as-list::-webkit-scrollbar-thumb { background: #3f3d30; }
    .as-it { display: flex; justify-content: space-between; align-items: center; gap: 6px; padding: 4px 6px; border-bottom: 1px solid #161914; cursor: pointer; font-size: 9px; color: #cfc7b2; }
    .as-it:hover { background: #191d16; color: #f0e8d2; }
    .as-it.sel { background: #2d2718; color: #f3d680; border-left: 2px solid #c8a855; padding-left: 4px; }
    .as-un { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .as-tag { flex: none; color: #8b8770; font-size: 8px; border: 1px solid #343328; padding: 1px 3px; }
    .as-it.sel .as-tag { color: #d8ba68; border-color: #8a743b; }
    .as-num { width: 52px; background: #090b08; color: #e6deca; border: 1px solid #3b392e; padding: 3px 4px; font-size: 9px; outline: none; }
    .as-num:focus { border-color: #c8a855; }
    .as-add { gap: 4px; }
    .as-add .as-btn { flex: 0.9; }
    .as-rules { display: flex; flex-direction: column; gap: 3px; max-height: 150px; overflow-y: auto; background: #0b0d0a; border: 1px solid #2c2e24; padding: 3px; }
    .as-rule { display: flex; align-items: center; gap: 3px; }
    .as-rn { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 9px; color: #d6cfba; }
    .as-rarmy { color: #7e7a63; font-size: 8px; margin-left: 2px; }
    .as-del { flex: none; width: 20px; height: 20px; padding: 0; background: #241a16; color: #e0a08a; border: 1px solid #4a3028; cursor: pointer; font-size: 11px; line-height: 1; }
    .as-del:hover { background: #3a211a; color: #ffd0c0; }
    .as-empty { color: #7b796a; font-size: 9px; padding: 4px 2px; text-align: center; }
    .as-info { color: #8f8d7a; font-size: 9px; }
    .as-div { height: 1px; background: #2a2c24; }
    .as-chk { display: flex; align-items: center; gap: 4px; font-size: 9px; color: #cfc7b2; flex-wrap: wrap; }
    .as-chk input[type=checkbox] { accent-color: #c8a855; }
    .as-msg { min-height: 12px; font-size: 9px; color: #d8ba68; text-align: center; }
    .as-hint { font-size: 8px; color: #7c7a69; text-align: center; line-height: 1.4; }
  `;
  document.head.appendChild(style);

  const panel = document.createElement('div');
  panel.id = 'smm-as';
  panel.addEventListener('pointerdown', e => e.stopPropagation());
  panel.addEventListener('click', e => e.stopPropagation());
  panel.addEventListener('wheel', e => e.stopPropagation());
  panel.addEventListener('keydown', e => e.stopPropagation());
  document.body.appendChild(panel);

  function onMenuKey(e) {
    const ae = document.activeElement;
    const tag = ae && ae.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || (ae && ae.isContentEditable);
    if (e.code === 'F8') {
      e.preventDefault();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      ui.open = !ui.open;
      if (ui.open) {
        try { if (window.__smmMenu && window.__smmMenu.close) window.__smmMenu.close(); } catch (_) {}
        try { if (window.__smmToolboxAPI && window.__smmToolboxAPI.close) window.__smmToolboxAPI.close(); } catch (_) {}
        render();
      } else render();
      return true;
    }
    if (ui.open && e.code === 'Escape') {
      e.preventDefault();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      ui.open = false; render(); return true;
    }
    if (typing) return false;
    return false;
  }
  if (window.__smmKeyHook) {
    const prev = window.__smmEarlyKey;
    window.__smmEarlyKey = function (e) {
      if (onMenuKey(e)) return;
      if (typeof prev === 'function') prev(e);
    };
  } else {
    window.addEventListener('keydown', onMenuKey);
  }

  if (registry && Array.isArray(registry.stepHooks)) {
    registry.stepHooks.push(function autoSpawnStep(dt) {
      if (dt > 0) onStep(dt);
    });
  }

  // ---------------------------------------------------------------- public API
  window.__smmAutoSpawnHooks = window.__smmAutoSpawnHooks || {};
  window.__smmAutoSpawn = {
    open() { ui.open = true; render(); },
    close() { ui.open = false; render(); },
    isOpen() { return ui.open; },
    config() { return JSON.parse(JSON.stringify(cfg)); },
    save() { saveCfg(cfg); },
    side(s) { return cfg.sides[s]; },
    setAuto(s, on) { cfg.sides[s].auto = !!on; if (on) { runtime.timers.clear(); for (const r of cfg.sides[s].entries) runtime.timers.set(r.uid, r.interval); } saveCfg(cfg); render(); },
    addRule(s, armyKey, unitKey, interval, count) {
      const uDef = findUnit(armyKey, unitKey); if (!uDef) return null;
      const r = { uid: 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), armyKey, unitKey: uDef.key, name: uDef.name || uDef.key,
        interval: clamp(Math.floor(+interval || 10), 1, 3600), count: clamp(Math.floor(+count || 10), 1, 500) };
      cfg.sides[s].entries.push(r); saveCfg(cfg); return r;
    },
    removeRule(s, uid) { const i = cfg.sides[s].entries.findIndex(r => r.uid === uid); if (i >= 0) { cfg.sides[s].entries.splice(i, 1); runtime.timers.delete(uid); saveCfg(cfg); return true; } return false; },
    setVictory(v) { Object.assign(cfg.victory, v || {}); saveCfg(cfg); return Object.assign({}, cfg.victory); },
    clearSide,
    spawnNow(s) { return spawnNowFor(s); },
    centers() { return JSON.parse(JSON.stringify(runtime.centers)); },
    waves: cfg.waves,
    addWave(w) { cfg.waves.push(Object.assign({}, w)); saveCfg(cfg); return cfg.waves.length - 1; },
    removeWave(i) { if (i >= 0 && i < cfg.waves.length) { cfg.waves.splice(i, 1); saveCfg(cfg); return true; } return false; },
    holding() { return runtime.hold ? { winner: runtime.hold.winner, elapsed: runtime.clock - runtime.hold.start, dbg: runtime.dbg || null } : null; },
    stepHooks: registry && registry.stepHooks,
    rerender: render,
  };

  console.log('[SMM-AutoSpawn] Ready (F8 auto spawn menu).');
}
