// 속도 계산 방식 비교: 합(지금) / 최대 숫자 / 평균.   node speed_variants.js <core.js 경로> [판 수]
// core.js는 고치지 않고 소스 글의 orderKey 한 줄만 바꿔 끼워 평가한다.
const fs = require('fs');
const SRC = fs.readFileSync(process.argv[2], 'utf8');
const N = parseInt(process.argv[3] || '1000', 10);
const BONUS = [5, 3, 1, 0], pct = (a, b) => (b ? (100 * a / b).toFixed(1) : '0.0') + '%';
function build(mode) {
  let s = SRC;
  const a = "    return sum;                                                  // 규칙 B: 숫자 합이 작을수록 먼저";
  if (s.indexOf(a) < 0) throw new Error('orderKey 줄을 못 찾음');
  const b = mode === 'max' ? "    { const reg = tiles.filter(t => !t.j); return Math.max.apply(null, reg.map(t => t.n)); }"
    : mode === 'avg' ? "    return Math.round(100 * sum / tiles.length);" : a;
  s = s.replace(a, () => b);
  s = s.replace("if (typeof module !== 'undefined') module.exports = Core;", () => "return Core;");
  return new Function(s)();
}
function handCut(Core, h) {
  for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length; j++) for (let k = j + 1; k < h.length; k++)
    if (Core.kinds([h[i], h[j], h[k]]).kinds.indexOf('cut') >= 0) return true;
  return false;
}
function play(Core, seats, seed) {
  const s = Core.newGame({ rule: 'B', fish: { gain: 1, chain: true }, seed, players: seats.map((x, i) => ({ name: 'P' + i, bot: true, style: x.style, allow: x.allow })) });
  const F = s.players.map(() => ({ turns: 0, cutTurns: 0 }));
  const st = { turns: 0, tieTurns: 0, tie3: 0, first: 0, cutActs: 0, cutLast: 0, cutFirst: 0, cutVoid: 0, causes: {}, acts: {} };
  let guard = 0;
  while (!s.over && guard++ < 80) {
    const acts = [], keys = {}, alive = s.players.filter(p => p.alive);
    for (const p of alive) {
      const f = F[p.id]; f.turns++; if (handCut(Core, p.hand)) f.cutTurns++;
      const a = Core.botChoose(s, p.id); acts[p.id] = a;
      st.acts[a.kind] = (st.acts[a.kind] || 0) + 1;
      if (a.kind !== 'pass') { const k = Core.orderKey(s, a.kind, a.tiles.map(id => p.hand.find(h => h.id === id))); a.__k = k; keys[k] = (keys[k] || 0) + 1; }
    }
    st.turns++;
    const mx = Math.max.apply(null, Object.keys(keys).map(k => keys[k]).concat([0]));
    if (mx >= 2) st.tieTurns++; if (mx >= 3) st.tie3++;
    // 절단을 낸 펭귄이 그 턴에 몇 번째로 움직였나, 행동 전에 빠졌나
    const ks = alive.filter(p => acts[p.id].kind !== 'pass').map(p => acts[p.id].__k);
    const cutters = alive.filter(p => acts[p.id].kind === 'cut');
    for (const p of cutters) {
      st.cutActs++;
      const k = acts[p.id].__k;
      if (ks.every(x => x <= k) && ks.some(x => x < k)) st.cutLast++;
      if (ks.every(x => x >= k)) st.cutFirst++;
    }
    const before = s.players.map(p => p.alive);
    const ev = Core.resolve(s, acts, false);
    // 절단을 냈는데 행동이 나가지 못한(그 전에 빠진) 경우: act 이벤트가 없다
    for (const p of cutters) { const did = ev.some(e => e.t === 'act' && e.pid === p.id); if (!did) st.cutVoid++; }
    for (const p of s.players) if (before[p.id] && !p.alive && p.out) st.causes[p.out.cause] = (st.causes[p.out.cause] || 0) + 1;
    if (!st.first && s.players.some(p => !p.alive)) st.first = st.turns;
  }
  const rank = s.players.slice().sort((a, b) => (a.alive ? 1e9 : a.out.turn * 1000 + a.out.seq) - (b.alive ? 1e9 : b.out.turn * 1000 + b.out.seq)).reverse();
  let best = -1, bid = -1; rank.forEach((p, i) => { const sc = p.fish + BONUS[i]; if (sc > best) { best = sc; bid = p.id; } });
  return { s, F, win: bid, st };
}
const rot = (a, g) => a.map((_, i) => a[(i + g) % a.length]);
const med = a => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)];
const BASE = { style: 'base', allow: null, tag: '보통' };
for (const mode of ['sum', 'max', 'avg']) {
  const Core = build(mode);
  const name = { sum: '합 (지금 규칙)', max: '최대 숫자', avg: '평균' }[mode];
  console.log('\n===== 속도 = ' + name + ' =====');
  // 1. 같은 봇 넷
  const rows = [], T = { turns: 0, tie: 0, tie3: 0, cutActs: 0, cutLast: 0, cutFirst: 0, cutVoid: 0 }, lens = [], firsts = [], causes = {}, acts = {};
  let fishSum = 0;
  for (let g = 0; g < N; g++) {
    const r = play(Core, [BASE, BASE, BASE, BASE], 9000 + g * 7919);
    r.s.players.forEach(p => { const f = r.F[p.id]; rows.push({ win: r.win === p.id ? 1 : 0, cut: f.cutTurns / f.turns }); fishSum += p.fish; });
    T.turns += r.st.turns; T.tie += r.st.tieTurns; T.tie3 += r.st.tie3; T.cutActs += r.st.cutActs; T.cutLast += r.st.cutLast; T.cutFirst += r.st.cutFirst; T.cutVoid += r.st.cutVoid;
    lens.push(r.st.turns); firsts.push(r.st.first);
    for (const k in r.st.causes) causes[k] = (causes[k] || 0) + r.st.causes[k];
    for (const k in r.st.acts) acts[k] = (acts[k] || 0) + r.st.acts[k];
  }
  const ct = Object.keys(causes).reduce((a, k) => a + causes[k], 0), at = Object.keys(acts).reduce((a, k) => a + acts[k], 0);
  console.log('같은 봇 넷, ' + N + '판');
  console.log('  판 길이 중앙 ' + med(lens) + '턴, 첫 탈락 중앙 ' + med(firsts) + '턴, 한 사람 물고기 평균 ' + (fishSum / (4 * N)).toFixed(1));
  console.log('  같은 속도가 둘 이상 나온 턴: ' + pct(T.tie, T.turns) + ', 셋 이상: ' + pct(T.tie3, T.turns));
  console.log('  낸 행동: ' + Object.keys(acts).map(k => k + ' ' + pct(acts[k], at)).join(', '));
  console.log('  탈락 원인: ' + Object.keys(causes).sort((a, b) => causes[b] - causes[a]).map(k => k + ' ' + pct(causes[k], ct)).join(', '));
  console.log('  절단 ' + T.cutActs + '번: 그 턴에 맨 먼저(동률 포함) ' + pct(T.cutFirst, T.cutActs) + ', 맨 나중(단독 꼴찌 또는 공동 꼴찌이며 더 빠른 쪽이 있음) ' + pct(T.cutLast, T.cutActs) + ', 내기 전에 빠져서 못 냄 ' + pct(T.cutVoid, T.cutActs));
  const v = rows.slice().sort((a, b) => a.cut - b.cut), n = v.length;
  console.log('  세트가 손에 있던 턴의 비율별 승률: ' + [0, 1, 2].map(i => { const part = v.slice(Math.floor(n * i / 3), Math.floor(n * (i + 1) / 3)); return ['적은 1/3', '가운데', '많은 1/3'][i] + ' ' + pct(part.filter(r => r.win).length, part.length); }).join(', '));
  // 2. 대결
  const duel = (t, a, b, games) => {
    const w = {}; w[a.tag] = 0; w[b.tag] = 0;
    for (let g = 0; g < games; g++) { const seats = rot([a, b, a, b], g), r = play(Core, seats, 9000 + g * 7919); w[seats[r.win].tag]++; }
    console.log('  ' + t + ' (' + games + '판): ' + a.tag + ' ' + pct(w[a.tag], games * 2) + ' 대 ' + b.tag + ' ' + pct(w[b.tag], games * 2) + ' (한 사람 기준, 25%가 기준)');
  };
  duel('조합 쓰는 봇 대 한 장만 내는 봇', BASE, { style: 'base', allow: { move: 1, break: 1 }, tag: '한 장만' }, Math.round(N * 0.6));
  duel('보통 대 절단을 안 쓰는 봇', BASE, { style: 'base', allow: { move: 1, break: 1, slide: 1 }, tag: '절단 없음' }, Math.round(N * 0.6));
  duel('보통 대 판단이 많이 흐린 봇', BASE, { style: 'sloppy', allow: null, tag: '많이 흐림' }, Math.round(N * 0.8));
}
