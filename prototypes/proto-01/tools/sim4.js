// 운과 실력.   node tools/sim4.js [판 수] [luck|skill|count]
// 규칙: 숫자 속도 + 물고기 점수(연쇄 포함, 등수 보너스 5/3/1/0), 조커는 조합 전용.
const path = require('path');
const Core = require(path.join(__dirname, '..', 'src', 'core.js'));
const N = parseInt(process.argv[2] || '2000', 10), mode = process.argv[3] || 'luck';
const BONUS = [5, 3, 1, 0], pct = (a, b) => (b ? (100 * a / b).toFixed(1) : '0.0') + '%';
function handInfo(h) {
  let sl = 0, cut = false;
  for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length; j++) {
    if (Core.kinds([h[i], h[j]]).kinds.indexOf('slide') >= 0) sl = Math.max(sl, 2);
    for (let k = j + 1; k < h.length; k++) { const kk = Core.kinds([h[i], h[j], h[k]]).kinds; if (kk.indexOf('slide') >= 0) sl = 3; if (kk.indexOf('cut') >= 0) cut = true; }
  }
  return { sl, cut };
}
function play(seats, seed, count) {
  const s = Core.newGame({ rule: 'B', fish: { gain: 1, chain: true }, seed, players: seats.map((x, i) => ({ name: 'P' + i, bot: true, style: x.style, allow: x.allow })) });
  const F = s.players.map(() => ({ seen: {}, sum: 0, n: 0, jok: 0, turns: 0, comboTurns: 0, cutTurns: 0, low: 0, firstCombo: 0, firstCut: 0, firstAvg: 0, firstJok: 0 }));
  let guard = 0, logTree = 0, opts = [];
  while (!s.over && guard++ < 80) {
    const acts = []; let joint = 0;
    for (const p of s.players) if (p.alive) {
      const f = F[p.id], hi = handInfo(p.hand);
      for (const t of p.hand) if (!f.seen[t.id]) { f.seen[t.id] = 1; if (t.j) f.jok++; else { f.sum += t.n; f.n++; if (t.n <= 2) f.low++; } }
      f.turns++; if (hi.sl) f.comboTurns++; if (hi.cut) f.cutTurns++;
      if (s.turn === 1) { f.firstCombo = hi.sl ? 1 : 0; f.firstCut = hi.cut ? 1 : 0; f.firstJok = p.hand.some(t => t.j) ? 1 : 0; const r = p.hand.filter(t => !t.j); f.firstAvg = r.reduce((a, t) => a + t.n, 0) / r.length; }
      if (count) { const n = Core.legalActions(s, p.id, null).length + 1; opts.push(n); joint += Math.log10(n); }
      acts[p.id] = Core.botChoose(s, p.id);
    }
    logTree += joint;
    Core.resolve(s, acts, false);
  }
  const rank = s.players.slice().sort((a, b) => (a.alive ? 1e9 : a.out.turn * 1000 + a.out.seq) - (b.alive ? 1e9 : b.out.turn * 1000 + b.out.seq)).reverse();
  let best = -1, bid = -1; rank.forEach((p, i) => { const sc = p.fish + BONUS[i]; p._place = i; if (sc > best) { best = sc; bid = p.id; } });
  return { s, F, win: bid, logTree, opts };
}
function buckets(rows, key, names) {   // 값이 작은 순으로 셋으로 나눠 이긴 비율
  const v = rows.slice().sort((a, b) => a[key] - b[key]), n = v.length, out = [];
  for (let i = 0; i < 3; i++) { const part = v.slice(Math.floor(n * i / 3), Math.floor(n * (i + 1) / 3)); out.push(names[i] + ' ' + pct(part.filter(r => r.win).length, part.length) + ' (' + part[0][key].toFixed(2) + '~' + part[part.length - 1][key].toFixed(2) + ')'); }
  return out.join(', ');
}
function yesno(rows, key, a, b) { const y = rows.filter(r => r[key]), n = rows.filter(r => !r[key]); return a + ' ' + pct(y.filter(r => r.win).length, y.length) + ' (' + y.length + '명), ' + b + ' ' + pct(n.filter(r => r.win).length, n.length) + ' (' + n.length + '명)'; }
const rot = (a, g) => a.map((_, i) => a[(i + g) % a.length]);
const BASE = { style: 'base', allow: null, tag: '보통' };
if (mode === 'luck') {
  const rows = [];
  for (let g = 0; g < N; g++) { const r = play([BASE, BASE, BASE, BASE], 9000 + g * 7919); r.s.players.forEach(p => { const f = r.F[p.id]; rows.push({ win: r.win === p.id ? 1 : 0, avg: f.sum / f.n, lowShare: f.low / f.n, combo: f.comboTurns / f.turns, cut: f.cutTurns / f.turns, jok: f.jok > 0 ? 1 : 0, firstCombo: f.firstCombo, firstCut: f.firstCut, firstAvg: f.firstAvg, firstJok: f.firstJok, seat: p.id }); }); }
  console.log('같은 봇 넷, ' + N + '판 (한 사람 기준 ' + rows.length + '번). 운이 전혀 없으면 모두 25%.');
  console.log('  받은 타일의 평균 숫자: ' + buckets(rows, 'avg', ['낮은 쪽 1/3', '가운데', '높은 쪽 1/3']));
  console.log('  첫 손패의 평균 숫자: ' + buckets(rows, 'firstAvg', ['낮은 쪽 1/3', '가운데', '높은 쪽 1/3']));
  console.log('  조합(런·페어)이 손에 있던 턴의 비율: ' + buckets(rows, 'combo', ['적은 쪽 1/3', '가운데', '많은 쪽 1/3']));
  console.log('  세트가 손에 있던 턴의 비율: ' + buckets(rows, 'cut', ['적은 쪽 1/3', '가운데', '많은 쪽 1/3']));
  console.log('  첫 손패에 런·페어: ' + yesno(rows, 'firstCombo', '있음', '없음'));
  console.log('  첫 손패에 세트: ' + yesno(rows, 'firstCut', '있음', '없음'));
  console.log('  조커(판 전체): ' + yesno(rows, 'jok', '받음', '못 받음'));
  console.log('  첫 손패에 조커: ' + yesno(rows, 'firstJok', '있음', '없음'));
  console.log('  자리별: ' + [0, 1, 2, 3].map(i => pct(rows.filter(r => r.seat === i && r.win).length, N)).join(' / '));
} else if (mode === 'skill') {
  const W = (st, tag) => ({ style: st, allow: null, tag });
  const only = process.argv[4];
  for (const [t, a, b] of [['보통 2 대 조금 덜렁대는 봇 2', BASE, W('careless', '조금 덜렁')], ['보통 2 대 많이 덜렁대는 봇 2', BASE, W('sloppy', '많이 덜렁')], ['보통 2 대 아무거나 내는 봇 2', BASE, W('random', '아무거나')], ['많이 덜렁대는 봇 2 대 아무거나 내는 봇 2', W('sloppy', '많이 덜렁'), W('random', '아무거나')]]) {
    if (only && t.indexOf(only) < 0) continue;
    const rows = [];
    for (let g = 0; g < N; g++) { const seats = rot([a, b, a, b], g), r = play(seats, 9000 + g * 7919); r.s.players.forEach((p, i) => { const f = r.F[p.id]; rows.push({ tag: seats[i].tag, win: r.win === p.id ? 1 : 0, combo: f.cutTurns / f.turns, alive: p.alive ? 1 : 0 }); }); }
    const tags = [a.tag, b.tag];
    console.log('\n== ' + t + ' (' + N + '판)');
    console.log('  이긴 비율: ' + tags.map(x => { const r = rows.filter(q => q.tag === x); return x + ' ' + pct(r.filter(q => q.win).length, r.length) + ' (끝까지 남음 ' + pct(r.filter(q => q.alive).length, r.length) + ')'; }).join(', '));
    for (const x of tags) console.log('  ' + x + ', 세트가 손에 있던 턴의 비율별: ' + buckets(rows.filter(q => q.tag === x), 'combo', ['패가 나쁜 1/3', '가운데', '패가 좋은 1/3']));
  }
} else {
  let all = [], trees = [], turns = [];
  for (let g = 0; g < N; g++) { const r = play([BASE, BASE, BASE, BASE], 9000 + g * 7919, true); all = all.concat(r.opts); trees.push(r.logTree); turns.push(r.s.turn); }
  const q = (a, f) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * f)];
  console.log('우리 게임 (' + N + '판): 한 사람이 한 턴에 고를 수 있는 수 중앙 ' + q(all, .5) + ' (10% ' + q(all, .1) + ', 90% ' + q(all, .9) + ', 최대 ' + q(all, 1) + '), 판 길이 중앙 ' + q(turns, .5) + '턴');
  console.log('  한 판에서 넷의 선택이 만들 수 있는 갈래 수(타일 뽑기 제외): 10^' + q(trees, .5).toFixed(0) + ' (10% 10^' + q(trees, .1).toFixed(0) + ', 90% 10^' + q(trees, .9).toFixed(0) + ')');
}
