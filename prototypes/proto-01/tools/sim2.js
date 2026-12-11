// 규칙 후보 비교 2.   node tools/sim2.js [판 수] [hp2|score|load]
// hp2: 모든 칸이 두 번 맞아야 깨진다.  score: 물고기를 점수로만 쓴다(올라오기 없음, 등수 보너스).  load: 손패 하나에서 따져야 할 조합 수.
const path = require('path');
const Core = require(path.join(__dirname, '..', 'src', 'core.js'));
const N = parseInt(process.argv[2] || '500', 10), mode = process.argv[3] || 'hp2';
const NOBREAK = { move: 1, slide: 1, cut: 1, joker: 1 };
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) : '0.0') + '%';
const med = a => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)];
function play(opt, seats, seed) {
  const s = Core.newGame(Object.assign({ rule: 'A', seed, players: seats.map((x, i) => ({ name: 'P' + i, bot: true, style: x.style, allow: x.allow })) }, opt));
  let guard = 0, col = 0, colCells = 0;
  while (!s.over) {
    const acts = [], keys = {}; let tie = false;
    for (const p of s.players) if (p.alive) { const a = Core.botChoose(s, p.id); acts[p.id] = a; if (a.kind !== 'pass') { const k = Core.orderKey(s, a.kind, a.tiles.map(id => p.hand.find(h => h.id === id))); if (keys[k]) tie = true; keys[k] = 1; } }
    s._turns = (s._turns || 0) + 1; if (tie) s._ties = (s._ties || 0) + 1;
    for (const e of Core.resolve(s, acts, false)) if (e.t === 'collapse') { col++; colCells += e.cells.length; }
    if (++guard > 80) throw new Error('끝나지 않는 판 ' + seed);
  }
  s._col = col; s._colCells = colCells; return s;
}
function batch(title, opt, mk, bonus) {
  const turns = [], first = [], causes = {}, surv = {}, scoreWin = {}, games = {}; let tieT = 0, allT = 0, early = 0, col = 0, colG = 0, same = 0, fishSum = 0, breaks = 0, acts = 0, firstOutWins = 0;
  for (let g = 0; g < N; g++) {
    const seats = mk(g), s = play(opt, seats, 1000 + g * 7919);
    turns.push(s.turn); const fo = Math.min.apply(null, s.players.filter(p => p.out).map(p => p.out.turn)); first.push(fo); early += (s.turn - fo) / s.turn;
    col += s._col; if (s._col) colG++; tieT += s._ties || 0; allT += s._turns || 0;
    // 등수: 살아남은 쪽이 1등, 나머지는 늦게 빠진 순
    const rank = s.players.slice().sort((a, b) => (a.alive ? 1e9 : a.out.turn * 1000 + a.out.seq) - (b.alive ? 1e9 : b.out.turn * 1000 + b.out.seq)).reverse();
    let best = -1, bestIds = [];
    rank.forEach((p, i) => { p._score = p.fish + (bonus ? bonus[i] : 0); if (p._score > best) { best = p._score; bestIds = [p.id]; } else if (p._score === best) bestIds.push(p.id); });
    s.players.forEach((p, i) => {
      const tag = seats[i].tag; games[tag] = (games[tag] || 0) + 1; fishSum += p.fish;
      if (s.winners.length === 1 && s.winners[0] === i) surv[tag] = (surv[tag] || 0) + 1;
      if (bonus && bestIds.length === 1 && bestIds[0] === i) scoreWin[tag] = (scoreWin[tag] || 0) + 1;
      if (p.out) causes[p.out.cause] = (causes[p.out.cause] || 0) + 1;
      breaks += p.stats.break + p.stats.cut; acts += p.stats.move + p.stats.break + p.stats.slide + p.stats.cut + p.stats.joker + p.stats.pass;
    });
    if (bonus && bestIds.length === 1) { if (s.winners.length === 1 && s.winners[0] === bestIds[0]) same++; const w = s.players[bestIds[0]]; if (w.out && w.out.turn === fo) firstOutWins++; }
  }
  const outs = Object.values(causes).reduce((a, b) => a + b, 0), tags = Object.keys(games);
  console.log('\n== ' + title + ' (' + N + '판)');
  console.log('  판 길이 중앙 ' + med(turns) + '턴, 첫 탈락 중앙 ' + med(first) + '턴, 첫 탈락자가 구경하는 비율 ' + pct(early, N) + ', 연쇄 붕괴가 나온 판 ' + pct(colG, N) + ' (판당 ' + (col / N).toFixed(2) + '번)');
  console.log('  같은 순서가 둘 이상 나온 턴 ' + pct(tieT, allT));
  console.log('  깨기·절단 비율 ' + pct(breaks, acts) + '   탈락 원인: ' + Object.keys(causes).sort((a, b) => causes[b] - causes[a]).slice(0, 3).map(k => k + ' ' + pct(causes[k], outs)).join(', '));
  console.log('  끝까지 남은 비율: ' + tags.map(k => k + ' ' + pct(surv[k] || 0, games[k])).join(', '));
  if (bonus) console.log('  점수 1등 비율: ' + tags.map(k => k + ' ' + pct(scoreWin[k] || 0, games[k])).join(', ') + '   점수 1등이 끝까지 남은 펭귄인 판 ' + pct(same, N) + ', 맨 먼저 빠진 펭귄인 판 ' + pct(firstOutWins, N) + '   한 사람 평균 물고기 ' + (fishSum / N / 4).toFixed(1));
}
const rot = (a, g) => a.map((_, i) => a[(i + g) % a.length]);
const vs = (A, B) => g => rot([A, B, A, B], g);
const FULL = { style: 'base', allow: null, tag: '전부' }, NB = { style: 'base', allow: NOBREAK, tag: '깨기 없음' };
if (mode === 'hp2') {
  batch('지금 규칙 (빈 칸은 한 번에 깨짐)', {}, vs(FULL, NB));
  batch('모든 칸이 두 번 맞아야 깨짐', { cellHp: 2 }, vs(FULL, NB));
  batch('모든 칸 두 번, 금 내는 것을 좋아하는 봇 넷', { cellHp: 2 }, vs({ style: 'cracker', allow: null, tag: '금 좋아함' }, { style: 'cracker', allow: null, tag: '금 좋아함' }));
  batch('모든 칸 두 번, 금 좋아하는 봇 대 깨기 없는 봇', { cellHp: 2 }, vs({ style: 'cracker', allow: null, tag: '금 좋아함' }, NB));
} else if (mode === 'ab') {
  const Bn = [5, 3, 1, 0], STY = ['aggro', 'safe', 'trick', 'base'];
  const BASE = { style: 'base', allow: null, tag: '보통' };
  for (const rule of ['A', 'B']) {
    const o = { rule, fish: { gain: 1, chain: true } }, t = (rule === 'A' ? '조합 순위' : '숫자 속도') + ': ';
    batch(t + '성향 넷', o, g => rot(STY.map(st => ({ style: st, allow: null, tag: st })), g), Bn);
    batch(t + '전부 대 깨기 없음', o, vs(FULL, NB), Bn);
    batch(t + '조합 쓰는 봇 대 한 장만 내는 봇', o, vs(Object.assign({}, FULL, { tag: '조합' }), { style: 'base', allow: { move: 1, break: 1, joker: 1 }, tag: '한 장만' }), Bn);
    batch(t + '보통 대 물고기만 노림', o, vs(BASE, { style: 'fisher', allow: null, tag: '물고기만 노림' }), Bn);
    batch(t + '보통 대 물고기 무시', o, vs(BASE, { style: 'nofish', allow: null, tag: '물고기 무시' }), Bn);
  }
} else if (mode === 'run') {
  // 낮은 숫자로 도망만 다니는 봇(이동만, 낮은 수부터)이 이득인가
  const RUN = { style: 'runner', allow: { move: 1, joker: 1 }, tag: '도망만' }, BASE = { style: 'base', allow: null, tag: '보통' };
  const FISHER = { style: 'fisher', allow: null, tag: '물고기만 노림' }, NOF = { style: 'nofish', allow: null, tag: '물고기 무시' };
  const B = [5, 3, 1, 0];
  batch('조합 순위 + 점수(연쇄 제외) 5/3/1/0: 보통 대 도망만', { rule: 'A', fish: { gain: 1 } }, vs(BASE, RUN), B);
  batch('숫자 속도 + 점수(연쇄 제외) 5/3/1/0: 보통 대 도망만', { rule: 'B', fish: { gain: 1 } }, vs(BASE, RUN), B);
  for (const b of [[5, 3, 1, 0], [8, 5, 2, 0], [10, 6, 3, 0], [12, 7, 3, 0]]) {
    const o = { rule: 'B', fish: { gain: 1, chain: true } }, t = '숫자 속도 + 점수(연쇄 포함) ' + b.join('/');
    batch(t + ': 보통 대 도망만', o, vs(BASE, RUN), b);
    batch(t + ': 보통 대 물고기만 노림', o, vs(BASE, FISHER), b);
    batch(t + ': 보통 대 물고기 무시', o, vs(BASE, NOF), b);
  }
} else if (mode === 'score') {
  const F = { fish: { gain: 1 } };
  const FISHER = { style: 'fisher', allow: null, tag: '물고기만 노림' }, NOF = { style: 'nofish', allow: null, tag: '물고기 무시' };
  for (const b of [[3, 2, 1, 0], [5, 3, 1, 0], [8, 4, 2, 0]]) {
    batch('물고기 = 점수, 등수 보너스 ' + b.join('/') + ': 전부 대 깨기 없음', F, vs(FULL, NB), b);
    batch('물고기 = 점수, 등수 보너스 ' + b.join('/') + ': 보통 대 물고기만 노림', F, vs(Object.assign({}, FULL, { tag: '보통' }), FISHER), b);
    batch('물고기 = 점수, 등수 보너스 ' + b.join('/') + ': 보통 대 물고기 무시', F, vs(Object.assign({}, FULL, { tag: '보통' }), NOF), b);
  }
  batch('두 번 맞아야 깨짐 + 물고기 = 점수, 보너스 5/3/1/0: 전부 대 깨기 없음', { fish: { gain: 1 }, cellHp: 2 }, vs(FULL, NB), [5, 3, 1, 0]);
} else {
  // 손패 하나에서 낼 수 있는 타일 묶음의 가짓수 (같은 모양은 한 번만 센다)
  let sumAll = 0, sumCombo = 0, mx = 0, n = 0;
  for (let g = 0; g < N; g++) {
    const s = Core.newGame({ rule: 'A', seed: 77 + g * 31, players: [0, 1, 2, 3].map(i => ({ name: 'P' + i, bot: true })) });
    for (const p of s.players) {
      const h = p.hand, seen = {}; let all = 0, combo = 0;
      const tryIds = t => { const sig = t.map(x => x.j ? 'J' : x.c + ':' + x.n).sort().join('|'); if (seen[sig]) return; seen[sig] = 1; const k = Core.kinds(t); if (k.kinds.length) { all++; if (t.length > 1) combo++; } };
      for (let i = 0; i < h.length; i++) { tryIds([h[i]]); for (let j = i + 1; j < h.length; j++) { tryIds([h[i], h[j]]); for (let k = j + 1; k < h.length; k++) tryIds([h[i], h[j], h[k]]); } }
      sumAll += all; sumCombo += combo; mx = Math.max(mx, all); n++;
    }
  }
  console.log('손패 5장에서 낼 수 있는 묶음: 평균 ' + (sumAll / n).toFixed(1) + '가지 (그중 조합 ' + (sumCombo / n).toFixed(1) + '가지), 최대 ' + mx + '가지. 넷의 손패를 다 보면 평균 ' + (4 * sumAll / n).toFixed(0) + '가지, 타일 20장');
}
