/* 빙판 파티 프로토타입의 규칙 엔진. 화면 코드가 없고 node에서도 돈다(tools/sim.js).
   규칙의 글 설명은 "프로토타입 지시서 수정판.md"에 있다. 여기를 고치면 그 문서의 규칙 표도 고친다. */
const Core = (function () {
  'use strict';
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  const R = 3;                       // 기본 판 반지름. 37칸. 큰 판은 newGame의 size 4 (61칸)
  const COLORS = 3, NUMS = 5, COPIES = 3, JOKERS = 2, HAND = 5;
  const SHRINK_START = 6, SHRINK_N = 3;   // 6턴 끝부터 매 턴 바깥쪽 3칸에 금 (기본 판)
  const RANGE_A = 2;                 // 규칙 A의 깨기·절단 사거리
  const CORES = [[0, 0]], CORE_HP = 2;
  const STARTS = [[3, -2], [-3, 2], [1, 2], [-1, -2]];
  /* 판 크기별 시작 자리와 판 줄이기. 큰 판은 8턴 끝부터 4칸씩 */
  const BOARDS = { 3: { starts: STARTS, shrinkStart: SHRINK_START, shrinkN: SHRINK_N }, 4: { starts: [[4, -2], [-4, 2], [2, 2], [-2, -2]], shrinkStart: 8, shrinkN: 4 } };
  const K = (q, r) => q + ',' + r;
  const hexDist = (q1, r1, q2, r2) => { const dq = q1 - q2, dr = r1 - r2; return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr)); };
  const inBoard = (s, q, r) => hexDist(q, r, 0, 0) <= s.R;
  const coordCache = {};
  function coordsFor(R) { if (!coordCache[R]) { const a = []; for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) if (hexDist(q, r, 0, 0) <= R) a.push([q, r]); coordCache[R] = a; } return coordCache[R]; }
  const allCoords = coordsFor(R);

  function rnd(s) { let t = (s.rs = (s.rs + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  function shuffle(s, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* 선택 사항: size(판 반지름 3 또는 4), edgeHang(벼랑 버티기. true면 횟수 제한 없음, 숫자면 펭귄마다 그 횟수까지),
     hangUntil('shrink'면 가장자리에 금이 가기 시작한 다음 턴부터는 버티지 못한다. 숫자면 그 턴부터),
     refreeze(턴 끝마다 다시 어는 칸 수), freezeAhead(true면 얼 칸을 한 턴 먼저 표시한다. s.marks에 [q, r, 색]으로 들어 있다),
     starts·shrinkStart·shrinkN(실험용 덮어쓰기),
     brace(웅크리기. 'all'이면 웅크린 턴의 밀치기를 전부 버티고 'once'면 첫 밀치기만 버틴다), braceBounce(true면 웅크린 펭귄을 밀친 펭귄이 온 쪽으로 한 칸 튕겨 나간다. 그 칸이 바다면 빠진다),
     braceDiscard(true면 웅크릴 때 손패 1~3장을 반드시 버린다. 턴 끝에 다섯 장으로 채우므로 버린 만큼 새로 뽑는다. false면 타일을 내지 않는다),
     passDiscard(비교용. 봇이 쉬기에서 1~3장 버리는 것도 따진다).
     펭귄마다: braceW(봇이 밀려 빠질 위협 하나에 매기는 웅크리기 값), readP(봇이 "맞을 펭귄이 웅크린다"고 보는 정도 0~1), handV(봇이 다음 손패의 세트 확률에 매기는 값), turtle(늘 웅크리는 비교용 봇) */
  function newGame(o) {
    const size = o.size || R, B = BOARDS[size] || BOARDS[R], coords = coordsFor(size), starts = o.starts || B.starts;
    const s = { R: size, coords, shrinkStart: o.shrinkStart || B.shrinkStart, shrinkN: o.shrinkN || B.shrinkN, hang: o.edgeHang === true ? 99 : (o.edgeHang || 0), hangUntil: 0, refreeze: o.refreeze || 0, ahead: !!o.freezeAhead, marks: [],
      brace: o.brace || null, bounce: !!o.braceBounce, braceDiscard: !!o.braceDiscard, passDiscard: !!o.passDiscard,
      rule: o.rule || 'B', rs: (o.seed >>> 0) || 1, turn: 1, cells: {}, players: [], deck: [], discard: [], initiative: 0, over: false, winners: [], removed: [], removedBy: {}, lastBreaker: -1, seq: 0, fish: o.fish || null };
    s.hangUntil = o.hangUntil === 'shrink' ? s.shrinkStart + 1 : (o.hangUntil || 0);
    const cores = o.cores || CORES, coreHp = o.coreHp || CORE_HP, cellHp = o.cellHp || 1;
    const cols = shuffle(s, coords.map((_, i) => i % COLORS));
    coords.forEach(([q, r], i) => {
      const core = cores.some(c => c[0] === q && c[1] === r);
      s.cells[K(q, r)] = { q, r, color: cols[i], core, hp: core ? coreHp : cellHp, doom: 0, doomBy: -1, temp: false };
    });
    let id = 0;
    for (let c = 0; c < COLORS; c++) for (let n = 1; n <= NUMS; n++) for (let k = 0; k < COPIES; k++) s.deck.push({ id: id++, c, n, j: false });
    for (let k = 0; k < JOKERS; k++) s.deck.push({ id: id++, c: -1, n: 0, j: true });
    shuffle(s, s.deck);
    o.players.forEach((p, i) => s.players.push({
      id: i, name: p.name, bot: !!p.bot, style: p.style || 'base', allow: p.allow || null, braceW: p.braceW || 0, readP: p.readP || 0, turtle: !!p.turtle, handV: p.handV || 0, braced: false, braceUsed: 0,
      q: starts[i][0], r: starts[i][1], alive: true, hand: [], out: null, fish: 0, hung: 0,
      stats: { move: 0, break: 0, slide: 0, cut: 0, joker: 0, pass: 0, brace: 0, kills: 0, rescued: 0, caught: 0, hung: 0 }
    }));
    refill(s);
    return s;
  }
  function drawTile(s) { if (!s.deck.length) { s.deck = shuffle(s, s.discard); s.discard = []; } return s.deck.pop(); }
  function refill(s) { for (const p of s.players) if (p.alive) while (p.hand.length < HAND) { const t = drawTile(s); if (!t) break; p.hand.push(t); } }

  /* 시험 삼아 돌려 볼 때 쓰는 가벼운 복사. 덱은 복사하지 않는다 */
  function cloneLite(s) {
    const c = { R: s.R, coords: s.coords, shrinkStart: s.shrinkStart, shrinkN: s.shrinkN, hang: s.hang, hangUntil: s.hangUntil, refreeze: s.refreeze, ahead: s.ahead, marks: s.marks.slice(), brace: s.brace, bounce: s.bounce, braceDiscard: s.braceDiscard, passDiscard: s.passDiscard, rule: s.rule, rs: s.rs, turn: s.turn, cells: {}, players: [], deck: [], discard: [], initiative: s.initiative, over: s.over, winners: [], removed: [], removedBy: {}, lastBreaker: -1, seq: 0, fish: s.fish };
    for (const k in s.cells) { const x = s.cells[k]; c.cells[k] = { q: x.q, r: x.r, color: x.color, core: x.core, hp: x.hp, doom: x.doom, doomBy: x.doomBy, temp: x.temp }; }
    for (const p of s.players) c.players.push({ id: p.id, name: p.name, bot: p.bot, style: p.style, allow: p.allow, q: p.q, r: p.r, alive: p.alive, hand: p.hand.slice(), out: p.out, fish: p.fish, hung: p.hung, stats: p.stats });
    return c;
  }

  const at = (s, q, r) => { for (const p of s.players) if (p.alive && p.q === q && p.r === r) return p; return null; };

  /* 고른 타일로 할 수 있는 행동 종류 */
  function kinds(tiles) {
    const n = tiles.length, reg = tiles.filter(t => !t.j);
    const low = reg.length ? Math.min.apply(null, reg.map(t => t.n)) : 0;
    const sum = reg.reduce((a, t) => a + t.n, 0) + (n - reg.length) * low, out = [];
    if (n === 1) { if (!tiles[0].j) out.push('move', 'break'); }
    else if ((n === 2 || n === 3) && reg.length) {
      const sameC = reg.every(t => t.c === reg[0].c), ns = reg.map(t => t.n);
      const run = sameC && new Set(ns).size === ns.length && Math.max.apply(null, ns) - Math.min.apply(null, ns) <= n - 1;
      const pair = n === 2 && reg.every(t => t.c === reg[0].c && t.n === reg[0].n);
      const set = n === 3 && reg.every(t => t.n === reg[0].n);
      if (run || pair) out.push('slide');
      if (set) out.push('cut');
    }
    return { kinds: out, sum, n, num: reg.length ? reg[0].n : 0, color: reg.length ? reg[0].c : -1 };
  }
  const TIER = { joker: 0, move: 1, break: 1, slide: 2, cut: 3 };
  function orderKey(s, kind, tiles) {
    if (kind === 'pass') return 99;
    if (kind === 'brace') return -1;                             // 웅크리기는 턴이 시작될 때부터 듣는다
    const sum = kinds(tiles).sum;
    if (s.rule === 'A') return TIER[kind];
    if (s.rule === 'C') return TIER[kind] * 100 + sum;          // 규칙 C: 조합 순위가 먼저, 같은 순위끼리는 숫자 합이 작은 쪽
    return sum;                                                  // 규칙 B: 숫자 합이 작을수록 먼저
  }
  function reach(s, k) { return s.rule === 'A' ? RANGE_A : Math.max(1, k.num); }   // 규칙 B·C: 숫자가 사거리

  /* 고른 타일로 지금 낼 수 있는 행동 전부 */
  function actionsFor(s, pid, tileIds) {
    const p = s.players[pid], tiles = tileIds.map(id => p.hand.find(t => t.id === id)).filter(Boolean), out = [];
    if (tiles.length !== tileIds.length || !tiles.length) return out;
    const k = kinds(tiles), base = { pid, tiles: tileIds.slice() };
    for (const kind of k.kinds) {
      if (kind === 'move') {
        for (let d = 0; d < 6; d++) { const q = p.q + DIRS[d][0], r = p.r + DIRS[d][1]; if (s.cells[K(q, r)]) out.push(Object.assign({ kind, dir: d, n: 1, tq: q, tr: r }, base)); }
      } else if (kind === 'break') {
        const rg = reach(s, k);
        for (const key in s.cells) { const c = s.cells[key], dd = hexDist(p.q, p.r, c.q, c.r); if (c.color === k.color && dd >= 1 && dd <= rg) out.push(Object.assign({ kind, tq: c.q, tr: c.r }, base)); }
      } else if (kind === 'slide') {
        for (let d = 0; d < 6; d++) for (let n = 1; n <= k.n; n++) {
          const q = p.q + DIRS[d][0] * n, r = p.r + DIRS[d][1] * n;
          if (!s.cells[K(q, r)]) break;
          out.push(Object.assign({ kind, dir: d, n, tq: q, tr: r }, base));
        }
      } else if (kind === 'cut') {
        const rg = reach(s, k);
        for (const key in s.cells) { const c = s.cells[key]; if (hexDist(p.q, p.r, c.q, c.r) <= rg) for (let ax = 0; ax < 3; ax++) out.push(Object.assign({ kind, tq: c.q, tr: c.r, axis: ax }, base)); }
      } else if (kind === 'joker') {
        for (let d = 0; d < 6; d++) { const q = p.q + DIRS[d][0], r = p.r + DIRS[d][1]; if (inBoard(s, q, r) && !s.cells[K(q, r)]) out.push(Object.assign({ kind, dir: d, tq: q, tr: r }, base)); }
      }
    }
    return out;
  }
  function legalActions(s, pid, allow) {
    const p = s.players[pid], h = p.hand, seen = {}, out = [];
    const tryIds = ids => {
      const sig = ids.map(id => { const t = h.find(x => x.id === id); return t.j ? 'J' : t.c + ':' + t.n; }).sort().join('|');
      if (seen[sig]) return; seen[sig] = 1;
      for (const a of actionsFor(s, pid, ids)) if (!allow || allow[a.kind]) out.push(a);
    };
    for (let i = 0; i < h.length; i++) {
      tryIds([h[i].id]);
      for (let j = i + 1; j < h.length; j++) {
        tryIds([h[i].id, h[j].id]);
        for (let k = j + 1; k < h.length; k++) tryIds([h[i].id, h[j].id, h[k].id]);
      }
    }
    return out;
  }

  /* ---- 한 턴 풀기 ---- */
  function gainFish(s, pid, n, ev, dry) {
    if (!s.fish || pid < 0 || !n) return;
    const P = s.players[pid], cap = s.fish.cap || 99; n = Math.min(n, cap - P.fish); if (n <= 0) return;
    P.fish += n; if (!dry) P.stats.caught += n;
    ev.push({ t: 'fish', pid, n });
  }
  function fall(s, p, cause, by, ev, dry, from) {
    if (s.fish && s.fish.cost && p.fish >= s.fish.cost) {      // 물고기를 내고 가까운 얼음으로 올라온다
      let best = null, bk = 1e9;
      for (const key in s.cells) {
        const c = s.cells[key], d = hexDist(p.q, p.r, c.q, c.r);
        if (d > s.fish.reach || key === from || at(s, c.q, c.r)) continue;
        const k = d * 100 + (c.doom ? 50 : 0) + hexDist(c.q, c.r, 0, 0);
        if (k < bk) { bk = k; best = c; }
      }
      if (best) { p.fish -= s.fish.cost; if (!dry) p.stats.rescued++; ev.push({ t: 'rescue', pid: p.id, cause, by }); step(s, p, best.q, best.r, ev); return; }
    }
    p.alive = false; p.out = { turn: s.turn, cause, by, seq: s.seq };
    if (!dry && by >= 0 && by !== p.id) s.players[by].stats.kills++;
    ev.push({ t: 'fall', pid: p.id, cause, by });
  }
  function step(s, p, q, r, ev, pushed) { p.q = q; p.r = r; ev.push({ t: 'move', pid: p.id, q, r, pushed: !!pushed }); }
  /* 밀린 펭귄이 실제로 한 칸 움직였으면 true. 벼랑에서 버텼으면 false이고, 그 뒤에 줄지어 있던 펭귄과 밀친 펭귄도 제자리에 남는다 */
  const canHang = (s, p) => !!s.hang && p.hung < s.hang && !(s.hangUntil && s.turn >= s.hangUntil);
  /* 웅크린 펭귄은 밀리지 않는다. 줄지어 밀릴 때 가운데 펭귄이 웅크렸으면 그 앞의 펭귄과 밀친 펭귄도 제자리에 남는다.
     튕겨냄(s.bounce)이면 밀친 펭귄이 온 쪽으로 한 칸 밀린다. 튕겨 나간 펭귄이 다시 웅크린 펭귄에 닿아도 또 튕기지는 않는다 */
  function pushP(s, p, d, by, ev, dry, cause) {
    const q = p.q + DIRS[d][0], r = p.r + DIRS[d][1];
    if (p.braced && (s.brace !== 'once' || !p.braceUsed)) {
      p.braceUsed++;
      ev.push({ t: 'braced', pid: p.id, by, q: p.q, r: p.r, dir: d, lethal: !s.cells[K(q, r)] });
      if (s.bounce && !s._bounce && by >= 0 && by !== p.id && s.players[by].alive) { s._bounce = true; ev.push({ t: 'bounce', pid: by, by: p.id }); pushP(s, s.players[by], (d + 3) % 6, p.id, ev, dry, 'bounce'); s._bounce = false; }
      return false;
    }
    if (!s.cells[K(q, r)]) {
      if (canHang(s, p)) {   // 벼랑 버티기: 빠지지 않고 선 칸에 금이 간다 (코어와 이미 금 간 칸은 그대로)
        const c = s.cells[K(p.q, p.r)], crack = !!(c && !c.doom && !c.core);
        if (crack) { c.doom = 2; c.doomBy = by; }
        p.hung++; if (!dry) p.stats.hung++;
        ev.push({ t: 'hang', pid: p.id, by, q: p.q, r: p.r, dir: d, crack, left: canHang(s, p) ? s.hang - p.hung : 0 });
        return false;
      }
      const from = K(p.q, p.r); step(s, p, q, r, ev, true); fall(s, p, cause || 'push', by, ev, dry, from); return true;
    }
    const o = at(s, q, r); if (o && pushP(s, o, d, by, ev, dry, cause) === false) return false;
    step(s, p, q, r, ev, true); return true;
  }
  function hit(s, q, r, by, ev) {
    const key = K(q, r), c = s.cells[key];
    if (!c) { ev.push({ t: 'miss', q, r }); return; }
    if (c.temp) { ev.push({ t: 'miss', q, r }); return; }
    if (c.hp > 1) { c.hp--; ev.push({ t: 'crack', q, r, by }); return; }
    if (at(s, q, r)) { if (!c.doom) { c.doom = 2; c.doomBy = by; } ev.push({ t: 'doom', q, r, by }); return; }
    delete s.cells[key]; s.removed.push([q, r]); s.removedBy[key] = by; s.lastBreaker = by;
    ev.push({ t: 'break', q, r, by });
    gainFish(s, by, s.fish ? s.fish.gain : 0, ev, s._dry);
    markCut(s, by);
  }
  function dest(s, a) {   // 박치기 판정용: 막힘이 없다면 닿을 칸
    const p = s.players[a.pid];
    if (a.kind === 'move') { const q = p.q + DIRS[a.dir][0], r = p.r + DIRS[a.dir][1]; return s.cells[K(q, r)] ? K(q, r) : null; }
    if (a.kind === 'slide') {
      let q = p.q, r = p.r;
      for (let i = 0; i < a.n; i++) { q += DIRS[a.dir][0]; r += DIRS[a.dir][1]; if (!s.cells[K(q, r)] || at(s, q, r)) return null; }
      return K(q, r);
    }
    return null;
  }
  function slideSteps(s, p, d, n, ev, dry) {
    for (let i = 0; i < n && p.alive; i++) {
      const q = p.q + DIRS[d][0], r = p.r + DIRS[d][1], key = K(q, r);
      if (!s.cells[key]) { const from = K(p.q, p.r); step(s, p, q, r, ev); fall(s, p, 'slip', s.removedBy[key] === undefined ? -1 : s.removedBy[key], ev, dry, from); return true; }
      const o = at(s, q, r);
      if (o) { ev.push({ t: 'bump', pid: p.id, other: o.id }); if (pushP(s, o, d, p.id, ev, dry) !== false) step(s, p, q, r, ev); return true; }
      step(s, p, q, r, ev);
    }
    return false;
  }
  function exec(s, a, ev, dry) {
    const p = s.players[a.pid];
    if (!p.alive) return;
    ev.push({ t: 'act', pid: a.pid, kind: a.kind });
    if (a.kind === 'move') {
      const q = p.q + DIRS[a.dir][0], r = p.r + DIRS[a.dir][1], key = K(q, r);
      if (!s.cells[key]) { const from = K(p.q, p.r); step(s, p, q, r, ev); fall(s, p, 'slip', s.removedBy[key] === undefined ? -1 : s.removedBy[key], ev, dry, from); }
      else if (at(s, q, r)) ev.push({ t: 'blocked', pid: p.id });
      else step(s, p, q, r, ev);
    } else if (a.kind === 'slide') {
      slideSteps(s, p, a.dir, a.n, ev, dry);
    } else if (a.kind === 'break') {
      hit(s, a.tq, a.tr, p.id, ev);
    } else if (a.kind === 'cut') {
      const d = DIRS[a.axis];
      hit(s, a.tq, a.tr, p.id, ev); hit(s, a.tq + d[0], a.tr + d[1], p.id, ev); hit(s, a.tq - d[0], a.tr - d[1], p.id, ev);
    } else if (a.kind === 'joker') {
      const key = K(a.tq, a.tr);
      if (!s.cells[key] && inBoard(s, a.tq, a.tr)) { s.cells[key] = { q: a.tq, r: a.tr, color: -1, core: false, hp: 1, doom: 2, doomBy: -1, temp: true }; ev.push({ t: 'tempice', q: a.tq, r: a.tr }); }
      if (s.cells[key] && !at(s, a.tq, a.tr)) step(s, p, a.tq, a.tr, ev); else ev.push({ t: 'blocked', pid: p.id });
    }
  }
  function components(s) {
    const seen = {}, comps = [];
    for (const k0 in s.cells) {
      if (seen[k0]) continue;
      const comp = [], st = [s.cells[k0]]; seen[k0] = 1;
      while (st.length) {
        const c = st.pop(); comp.push(c);
        for (const d of DIRS) { const k = K(c.q + d[0], c.r + d[1]); if (s.cells[k] && !seen[k]) { seen[k] = 1; st.push(s.cells[k]); } }
      }
      comps.push(comp);
    }
    return comps;
  }
  function deadCells(s) {   // 코어와 끊긴 칸들. 코어가 하나도 없으면 가장 큰 덩어리만 남는다
    const comps = components(s); let dead;
    if (comps.some(c => c.some(x => x.core))) dead = comps.filter(c => !c.some(x => x.core));
    else { const mx = Math.max.apply(null, comps.map(c => c.length).concat([0])); dead = comps.filter(c => c.length < mx); }
    return [].concat.apply([], dead);
  }
  function markCut(s, by) {   // 방금 끊긴 칸에 끊은 펭귄을 적어 둔다 (연쇄 붕괴의 물고기가 이 펭귄에게 간다)
    if (!s.fish || !s.fish.chain) return;
    for (const c of deadCells(s)) { const k = K(c.q, c.r); if (s.cutBy[k] === undefined) s.cutBy[k] = by; }
  }
  function endTurn(s, ev, dry) {
    const fellNow = [];
    // 1. 금 간 얼음과 임시 얼음이 무너진다
    const drop = []; s.seq++;
    for (const k in s.cells) { const c = s.cells[k]; if (c.doom > 0 && --c.doom === 0) drop.push(c); }
    if (drop.length) {
      ev.push({ t: 'doomfall', cells: drop.map(c => [c.q, c.r]) });
      for (const c of drop) {
        delete s.cells[K(c.q, c.r)]; s.removed.push([c.q, c.r]);
        if (c.doomBy >= 0) { s.lastBreaker = c.doomBy; if (!c.temp) gainFish(s, c.doomBy, s.fish ? s.fish.gain : 0, ev, dry); }
        markCut(s, c.doomBy);
      }
      for (const c of drop) {
        const p = at(s, c.q, c.r); if (p) { fall(s, p, c.temp ? 'melt' : (c.doomBy < 0 ? 'shrink' : 'crack'), c.doomBy, ev, dry); fellNow.push(p.id); }
      }
    }
    // 2. 코어와 끊긴 덩어리가 무너진다. 코어가 하나도 없으면 가장 큰 덩어리만 남는다
    s.seq++;
    const cells = deadCells(s);
    if (cells.length) {
      const src = s.removed.length ? s.removed : [[0, 0]];
      let list = cells.map(c => [c.q, c.r, Math.min.apply(null, src.map(x => hexDist(c.q, c.r, x[0], x[1])))]);
      const mn = Math.min.apply(null, list.map(x => x[2]));
      list = list.map(x => [x[0], x[1], x[2] - mn]).sort((a, b) => a[2] - b[2]);
      ev.push({ t: 'collapse', cells: list, by: s.lastBreaker });
      for (const c of cells) delete s.cells[K(c.q, c.r)];
      if (s.fish && s.fish.chain) {
        const cnt = {}; for (const c of cells) { const o = s.cutBy[K(c.q, c.r)], w = o === undefined ? s.lastBreaker : o; if (w >= 0) cnt[w] = (cnt[w] || 0) + 1; }
        for (const w in cnt) gainFish(s, +w, cnt[w] * s.fish.gain, ev, dry);
      }
      for (const c of cells) {
        const p = at(s, c.q, c.r); if (p) { fall(s, p, 'collapse', s.lastBreaker, ev, dry); fellNow.push(p.id); }
      }
    }
    // 3. 다시 얼기 (미리 표시): 지난 턴 끝에 표시한 칸이 보통 얼음으로 언다. 그사이 옆의 얼음이 다 없어진 칸은 얼지 않는다.
    //    무엇이 얼지 정해져 있으므로 미리 보기(dry)에서도 얼린다. 옆에 얼음이 있는지는 얼리기 전의 판으로 한꺼번에 따진다
    if (s.ahead && s.marks.length) {
      const ok = m => !s.cells[K(m[0], m[1])] && DIRS.some(d => s.cells[K(m[0] + d[0], m[1] + d[1])]);
      const made = s.marks.filter(ok), lost = s.marks.filter(m => !ok(m));
      for (const m of made) s.cells[K(m[0], m[1])] = { q: m[0], r: m[1], color: m[2], core: false, hp: 1, doom: 0, doomBy: -1, temp: false };
      s.marks = [];
      ev.push({ t: 'freeze', cells: made, lost });
    }
    // 3. 다시 얼기 (표시 없이): 얼음에 붙은 빈 바다 가운데 무작위 몇 칸이 보통 얼음으로 언다
    if (!dry && s.refreeze && !s.ahead) {
      const cand = s.coords.filter(([q, r]) => !s.cells[K(q, r)] && DIRS.some(d => s.cells[K(q + d[0], r + d[1])])), made = [];
      for (let i = 0; i < s.refreeze && cand.length; i++) {
        const j = Math.floor(rnd(s) * cand.length), qr = cand.splice(j, 1)[0], color = Math.floor(rnd(s) * COLORS);
        s.cells[K(qr[0], qr[1])] = { q: qr[0], r: qr[1], color, core: false, hp: 1, doom: 0, doomBy: -1, temp: false }; made.push([qr[0], qr[1], color]);
      }
      if (made.length) ev.push({ t: 'freeze', cells: made });
    }
    // 4. 판 줄이기: 바깥쪽부터 금이 간다. 다음 턴이 끝날 때 무너진다
    if (!dry && s.turn >= s.shrinkStart) {
      const cand = Object.keys(s.cells).map(k => s.cells[k]).filter(c => c.doom === 0)
        .map(c => ({ c, d: hexDist(c.q, c.r, 0, 0) + rnd(s) * 0.9 })).sort((a, b) => b.d - a.d).slice(0, s.shrinkN);
      for (const x of cand) { x.c.doom = 1; x.c.doomBy = -1; }
      if (cand.length) ev.push({ t: 'shrink', cells: cand.map(x => [x.c.q, x.c.r]) });
    }
    // 5. 다음 턴 끝에 얼 칸을 표시한다: 다음 턴 끝까지 남을 얼음에 붙은 빈 바다 가운데 무작위 몇 칸. 색도 이때 정한다.
    //    금 간 얼음과, 금 간 칸이 무너지면 코어와 끊길 얼음은 남을 얼음으로 치지 않는다. 그 옆의 칸은 어차피 얼지 못한다.
    //    그래서 아무도 움직이지 않으면 표시는 전부 얼고, 표시가 사라지는 것은 누가 옆의 얼음을 없앴을 때뿐이다
    if (!dry && s.refreeze && s.ahead) {
      const fut = { cells: {} }, gone = {};
      for (const k in s.cells) if (!s.cells[k].doom) fut.cells[k] = s.cells[k];
      for (const c of deadCells(fut)) gone[K(c.q, c.r)] = 1;
      const solid = (q, r) => !!fut.cells[K(q, r)] && !gone[K(q, r)];
      const cand = s.coords.filter(([q, r]) => !s.cells[K(q, r)] && DIRS.some(d => solid(q + d[0], r + d[1])));
      for (let i = 0; i < s.refreeze && cand.length; i++) {
        const j = Math.floor(rnd(s) * cand.length), qr = cand.splice(j, 1)[0];
        s.marks.push([qr[0], qr[1], Math.floor(rnd(s) * COLORS)]);
      }
      if (s.marks.length) ev.push({ t: 'mark', cells: s.marks.slice() });
    }
    return fellNow;
  }
  function resolve(s, acts, dry) {
    const ev = [], N = s.players.length, list = [], fellBefore = s.players.filter(p => !p.alive).length;
    s.removed = []; s.removedBy = {}; s.cutBy = {}; s.lastBreaker = -1; s.seq = 0; s._dry = !!dry;
    for (const p of s.players) {
      if (!p.alive) continue;
      const src = acts[p.id] || { pid: p.id, kind: 'pass', tiles: [] }, a = Object.assign({}, src), used = [];
      if (a.kind === 'brace') {   // 웅크리기가 없는 판이거나 버릴 장수가 맞지 않으면 쉬기로 친다
        const n = (a.tiles || []).length;
        if (!s.brace || (s.braceDiscard && (n < 1 || n > 3))) a.kind = 'pass'; else if (!s.braceDiscard) a.tiles = [];
      }
      for (const id of (a.tiles || [])) { const i = p.hand.findIndex(t => t.id === id); if (i >= 0) used.push(p.hand.splice(i, 1)[0]); }
      if (!dry) { for (const t of used) s.discard.push(t); p.stats[a.kind]++; }
      p.braced = a.kind === 'brace'; p.braceUsed = 0;
      a._used = used; a._key = orderKey(s, a.kind, used); a._ini = (p.id - s.initiative + N) % N;
      list.push(a);
    }
    list.sort((x, y) => x._key - y._key || x._ini - y._ini);
    ev.push({ t: 'reveal', order: list.map(a => ({ pid: a.pid, kind: a.kind, key: a._key, tiles: a._used, n: a.n, dir: a.dir, tq: a.tq, tr: a.tr, axis: a.axis })) });
    const fallers = [];
    for (let i = 0; i < list.length;) {
      let j = i; while (j < list.length && list[j]._key === list[i]._key) j++;
      const g = list.slice(i, j).filter(a => a.kind !== 'pass'); i = j;
      // 박치기: 같은 순서의 펭귄들이 같은 빈칸으로 들어가려 하거나 서로 자리를 맞바꾸려 하면,
      // 그 칸 앞까지 가서 부딪히고 있던 칸에 그대로 남는다. 아무도 그 칸에 들어가지 못한다.
      for (const a of g) {
        if (a._done) continue;
        a._done = true;
        const p = s.players[a.pid];
        if (!p.alive) continue;
        s.seq++;
        const isMover = x => !x._done && s.players[x.pid].alive && (x.kind === 'move' || x.kind === 'slide');
        let mates = [], swap = false;
        if (a.kind === 'move' || a.kind === 'slide') {
          const da = dest(s, a);
          if (da) mates = g.filter(x => isMover(x) && dest(s, x) === da);
          if (!mates.length && a.kind === 'move' && da) {
            const b = g.find(x => isMover(x) && x.kind === 'move' && K(s.players[x.pid].q, s.players[x.pid].r) === da && dest(s, x) === K(p.q, p.r));
            if (b) { mates = [b]; swap = true; }
          }
        }
        if (!mates.length) { exec(s, a, ev, dry); continue; }
        const all = [a].concat(mates), spot = dest(s, a).split(',').map(Number);
        for (const x of all) {
          x._done = true;
          ev.push({ t: 'act', pid: x.pid, kind: x.kind });
          if (x.kind === 'slide' && x.n > 1) slideSteps(s, s.players[x.pid], x.dir, x.n - 1, ev, dry);
        }
        ev.push({ t: 'clash', pids: all.map(x => x.pid), q: spot[0], r: spot[1], swap });
      }
    }
    endTurn(s, ev, dry);
    const alive = s.players.filter(p => p.alive);
    if (alive.length <= 1) {
      s.over = true;
      if (alive.length) s.winners = [alive[0].id];
      else { const last = s.players.filter(p => p.out.turn === s.turn), mx = Math.max.apply(null, last.map(p => p.out.seq)); s.winners = last.filter(p => p.out.seq === mx).map(p => p.id); }
      ev.push({ t: 'over', winners: s.winners.slice(), draw: s.winners.length !== 1 });
    } else {
      do { s.initiative = (s.initiative + 1) % N; } while (!s.players[s.initiative].alive);
      s.turn++;
      if (!dry) refill(s);
      ev.push({ t: 'next', turn: s.turn });
    }
    return ev;
  }
  /* 이 행동만 나갔을 때 무슨 일이 생기는지 미리 본다 (다른 펭귄은 쉰다고 가정) */
  function dryRun(s, action) {
    const c = cloneLite(s), acts = []; if (action) acts[action.pid] = action;
    const ev = resolve(c, acts, true);
    return { state: c, ev };
  }

  /* ---- 봇 ---- */
  const STYLES = { base: { agg: 1, safe: 1, noise: 6 }, aggro: { agg: 1.5, safe: 0.8, noise: 6 }, safe: { agg: 0.7, safe: 1.4, noise: 5 }, trick: { agg: 1.2, safe: 1, noise: 10 }, fisher: { agg: 0.8, safe: 0.7, noise: 6, fishW: 25 }, nofish: { agg: 1, safe: 1, noise: 6, fishW: 0 }, cracker: { agg: 1, safe: 1, noise: 6, crackW: 6 }, runner: { agg: 0, safe: 1.5, noise: 3, fishW: 0, lowW: 2 }, careless: { agg: 1, safe: 1, noise: 30 }, sloppy: { agg: 1, safe: 1, noise: 80 }, random: { agg: 0, safe: 0, noise: 1, random: true } };
  function exits(s, p) { let n = 0; for (const d of DIRS) { const c = s.cells[K(p.q + d[0], p.r + d[1])]; if (c && !c.doom && !at(s, c.q, c.r)) n++; } return n; }
  function evalState(s0, s1, pid, W) {
    const me = s1.players[pid]; if (!me.alive) return -1000;
    let v = 0;
    for (const o of s1.players) {
      if (o.id === pid) continue;
      if (s0.players[o.id].alive && !o.alive) { v += 120 * W.agg; continue; }
      if (s1.hang && s1.hang < 99 && o.hung > s0.players[o.id].hung) v += 50 * W.agg;   // 횟수가 정해진 버티기를 쓰게 만들었다
      if (!o.alive) continue;
      const c = s1.cells[K(o.q, o.r)], c0 = s0.cells[K(o.q, o.r)];
      if (c && c.doom > 0 && !(c0 && c0.doom > 0)) v += 24 * W.agg;
      v += (6 - exits(s1, o)) * 2.5 * W.agg;
    }
    if (s1.fish) v += Math.min(me.fish, s1.fish.cap || (s1.fish.cost ? s1.fish.cost * 2 : 99)) * (W.fishW === undefined ? 10 : W.fishW);
    if (W.crackW) { let h0 = 0, h1 = 0; for (const k in s0.cells) if (!s0.cells[k].core) h0 += s0.cells[k].hp; for (const k in s1.cells) if (!s1.cells[k].core) h1 += s1.cells[k].hp; v += (h0 - h1) * W.crackW; }
    const c = s1.cells[K(me.q, me.r)];
    if (c && c.doom > 0) v -= 70;
    v += exits(s1, me) * 4 * W.safe;
    let nc = 9; for (const k in s1.cells) if (s1.cells[k].core) nc = Math.min(nc, hexDist(me.q, me.r, s1.cells[k].q, s1.cells[k].r));
    v -= nc * 3 * W.safe;
    for (let d = 0; d < 6; d++) {    // 내 뒤가 바다이고 앞에 남이 붙어 있으면 밀려 빠진다
      const o = at(s1, me.q + DIRS[d][0], me.r + DIRS[d][1]), back = s1.cells[K(me.q - DIRS[d][0], me.r - DIRS[d][1])];
      if (o && !back) v -= 12 * W.safe;
    }
    if (s1.turn >= s1.shrinkStart - 1) v -= hexDist(me.q, me.r, 0, 0) * 3;
    return v;
  }
  /* 웅크리기용. 원래 봇은 남의 수를 읽지 않아 웅크리기의 값을 알 수 없다. 그래서 "밀려 빠질 위협"만 따로 센다.
     위협 = 내 바로 뒤가 바다이고, 그 반대쪽 일직선 위에 밀치기 조합을 손에 든 펭귄이 닿는 거리 안에 있다 (이름 옆 조합 표시로 누구나 아는 정보) */
  function maxSlide(h) { let m = 0; for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length; j++) { if (kinds([h[i], h[j]]).kinds.indexOf('slide') >= 0) m = Math.max(m, 2); for (let k = j + 1; k < h.length; k++) if (kinds([h[i], h[j], h[k]]).kinds.indexOf('slide') >= 0) m = 3; } return m; }
  function lethalThreats(s, pid) {
    const me = s.players[pid]; let n = 0;
    if (canHang(s, me)) return 0;
    for (const o of s.players) {
      if (o.id === pid || !o.alive) continue;
      const ms = maxSlide(o.hand); if (!ms) continue;
      for (let d = 0; d < 6; d++) {
        if (s.cells[K(me.q + DIRS[d][0], me.r + DIRS[d][1])]) continue;
        for (let k = 1; k <= ms; k++) { const q = me.q - k * DIRS[d][0], r = me.r - k * DIRS[d][1]; if (!s.cells[K(q, r)]) break; const x = at(s, q, r); if (x) { if (x.id === o.id) n++; break; } }
      }
    }
    return n;
  }
  /* drop을 내거나 버리고 다섯 장으로 다시 채웠을 때 세트(같은 숫자 석 장, 조커 포함)가 손에 있을 확률. 안 보이는 타일은 내 손패 밖 전부로 어림한다 */
  function setProb(hand, drop) {
    const keep = hand.filter(t => drop.indexOf(t.id) < 0), m = hand.length - keep.length, c = [0, 0, 0, 0, 0, 0], u = [9, 9, 9, 9, 9, 2];
    for (const t of hand) u[t.j ? 5 : t.n - 1]--;
    for (const t of keep) c[t.j ? 5 : t.n - 1]++;
    const has = () => { for (let i = 0; i < 5; i++) if (c[i] >= 1 && c[i] + c[5] >= 3) return true; return false; };
    if (!m) return has() ? 1 : 0;
    const C = (n, k) => k > n ? 0 : k === 0 ? 1 : k === 1 ? n : k === 2 ? n * (n - 1) / 2 : n * (n - 1) * (n - 2) / 6;
    let tot = 0, ok = 0;
    (function rec(i, left, w) { if (i === 6) { if (left) return; tot += w; if (has()) ok += w; return; } for (let x = 0; x <= Math.min(left, u[i]); x++) { c[i] += x; rec(i + 1, left - x, w * C(u[i], x)); c[i] -= x; } })(0, m, 1);
    return ok / tot;
  }
  /* 내 행동에 맞을 펭귄(oid)이 웅크렸을 때를 미리 본다 */
  function dryRun2(s, action, oid) {
    const c = cloneLite(s), acts = []; acts[action.pid] = action;
    acts[oid] = { pid: oid, kind: 'brace', tiles: s.braceDiscard ? [s.players[oid].hand[0].id] : [] };
    const ev = resolve(c, acts, true); return { state: c, ev };
  }
  function botChoose(s, pid) {
    const p = s.players[pid], W = STYLES[p.style] || STYLES.base;
    const cands = legalActions(s, pid, p.allow); cands.push({ pid, kind: 'pass', tiles: [] });
    const threats = s.brace && p.braceW ? lethalThreats(s, pid) : 0;
    const subsets = () => { const ids = p.hand.map(t => t.id), out = []; for (let i = 0; i < ids.length; i++) { out.push([ids[i]]); for (let j = i + 1; j < ids.length; j++) { out.push([ids[i], ids[j]]); for (let k = j + 1; k < ids.length; k++) out.push([ids[i], ids[j], ids[k]]); } } return out; };
    if (s.brace && p.braceW) { if (s.braceDiscard) for (const d of subsets()) cands.push({ pid, kind: 'brace', tiles: d }); else cands.push({ pid, kind: 'brace', tiles: [] }); }
    if (s.passDiscard) for (const d of subsets()) cands.push({ pid, kind: 'pass', tiles: d });
    const memo = {};   // 웅크리기와 쉬기는 무엇을 버리든 판 위의 결과가 같다
    if (W.random) return cands[Math.floor(rnd(s) * cands.length)];   // 아무거나 내는 봇 (비교용)
    let best = null, bv = -1e9;
    for (const a of cands) {
      const r = (a.kind === 'brace' || a.kind === 'pass') ? (memo[a.kind] || (memo[a.kind] = dryRun(s, a))) : dryRun(s, a);
      let v0 = evalState(s, r.state, pid, W);
      // 읽는 공격자: 내 밀치기에 맞을 펭귄이 위협을 보고 있으면 "그 펭귄이 웅크렸을 때의 결과"를 readP만큼 섞는다
      if (s.brace && p.readP && a.kind === 'slide') { const b = r.ev.find(e => e.t === 'bump' && e.pid === pid); if (b && lethalThreats(s, b.other) > 0) v0 = (1 - p.readP) * v0 + p.readP * evalState(s, dryRun2(s, a, b.other).state, pid, W); }
      let v = v0 - (a.tiles.length || 0) * 1.2 + rnd(s) * W.noise;
      if (W.lowW) v -= a.tiles.reduce((x, id) => { const t = p.hand.find(h => h.id === id); return x + (t && !t.j ? t.n : 0); }, 0) * W.lowW;
      if (a.kind === 'joker') v -= 12;
      if (p.handV) v += p.handV * setProb(p.hand, a.tiles || []);
      if (a.kind === 'pass') v -= 4;
      if (a.kind === 'brace') v += -4 + p.braceW * Math.min(2, threats) + (p.turtle ? 1e5 : 0);
      if (p.style === 'trick' && a.kind === 'slide') v += 6;
      if (v > bv) { bv = v; best = a; }
    }
    return best;
  }

  return { DIRS, R, HAND, SHRINK_START, CORES, BOARDS, K, hexDist, inBoard, allCoords, coordsFor, canHang, newGame, kinds, orderKey, reach, actionsFor, legalActions, resolve, dryRun, botChoose, lethalThreats, setProb, at, rnd };
})();
if (typeof module !== 'undefined') module.exports = Core;
