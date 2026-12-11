// 낮은 숫자로 먼저 움직이는 것이 얼마나 안전한가.   node tools/sim3.js [판 수]
// (1) 그 턴에 낸 행동별로 그 턴에 빠진 비율  (2) 도망만 다니는 봇 하나 대 보통 봇 셋
const path = require('path');
const Core = require(path.join(__dirname, '..', 'src', 'core.js'));
const N = parseInt(process.argv[2] || '400', 10);
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) : '0.0') + '%';
function run(title, rule, fish, seatsOf, bonus) {
  const B = {}, tag = {}, add = (k, d) => { B[k] = B[k] || [0, 0]; B[k][0]++; if (d) B[k][1]++; };
  for (let g = 0; g < N; g++) {
    const seats = seatsOf(g);
    const s = Core.newGame({ rule, fish, seed: 500 + g * 104729, players: seats.map((x, i) => ({ name: 'P' + i, bot: true, style: x.style, allow: x.allow })) });
    let guard = 0;
    while (!s.over && guard++ < 80) {
      const acts = [], info = [];
      for (const p of s.players) if (p.alive) { const a = Core.botChoose(s, p.id); acts[p.id] = a; const sum = a.tiles.reduce((x, id) => { const t = p.hand.find(h => h.id === id); return x + (t && !t.j ? t.n : 0); }, 0); info[p.id] = { kind: a.kind, sum }; }
      Core.resolve(s, acts, false);
      for (const p of s.players) if (info[p.id]) { const i = info[p.id], dead = !p.alive; if (i.kind === 'move') add(i.sum <= 2 ? '이동, 숫자 1~2' : i.sum === 3 ? '이동, 숫자 3' : '이동, 숫자 4~5', dead); else add({ break: '깨기', slide: '미끄러지기', cut: '절단', joker: '조커', pass: '쉬기' }[i.kind], dead); }
    }
    const rank = s.players.slice().sort((a, b) => (a.alive ? 1e9 : a.out.turn * 1000 + a.out.seq) - (b.alive ? 1e9 : b.out.turn * 1000 + b.out.seq)).reverse();
    let best = -1, bid = -1; rank.forEach((p, i) => { const sc = p.fish + bonus[i]; if (sc > best) { best = sc; bid = p.id; } });
    s.players.forEach((p, i) => { const t = seats[i].tag; tag[t] = tag[t] || [0, 0, 0, 0]; tag[t][0]++; if (p.alive) tag[t][1]++; if (p.id === bid) tag[t][2]++; tag[t][3] += p.fish; });
  }
  console.log('\n== ' + title + ' (' + N + '판)');
  console.log('  그 턴에 빠진 비율: ' + Object.keys(B).sort().map(k => k + ' ' + pct(B[k][1], B[k][0]) + ' (' + B[k][0] + '번)').join(', '));
  console.log('  ' + Object.keys(tag).map(t => t + ': 끝까지 남음 ' + pct(tag[t][1], tag[t][0]) + ', 점수 1등 ' + pct(tag[t][2], tag[t][0]) + ', 평균 물고기 ' + (tag[t][3] / tag[t][0]).toFixed(1)).join(' / '));
}
const BASE = { style: 'base', allow: null, tag: '보통' }, RUN = { style: 'runner', allow: { move: 1, joker: 1 }, tag: '도망만' };
const rot = (a, g) => a.map((_, i) => a[(i + g) % a.length]);
const four = g => [BASE, BASE, BASE, BASE], one = g => rot([RUN, BASE, BASE, BASE], g);
const Bn = [5, 3, 1, 0];
run('조합 순위, 보통 봇 넷', 'A', { gain: 1, chain: true }, four, Bn);
run('숫자 속도, 보통 봇 넷', 'B', { gain: 1, chain: true }, four, Bn);
run('숫자 속도, 연쇄 점수 제외: 도망만 하나 대 보통 셋', 'B', { gain: 1 }, one, Bn);
run('숫자 속도, 연쇄 점수 포함: 도망만 하나 대 보통 셋', 'B', { gain: 1, chain: true }, one, Bn);
