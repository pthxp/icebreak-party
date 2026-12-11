// 봇끼리 여러 판을 돌려 규칙을 점검한다.   node tools/sim.js [판 수]
// 보는 것: 규칙이 깨지지 않는가(불변식), 판 길이, 행동 종류별 사용 비율, 탈락 원인, 조합을 못 쓰는 봇과의 승률 차이.
const path = require('path');
const Core = require(path.join(__dirname, '..', 'src', 'core.js'));
const N = parseInt(process.argv[2] || '1500', 10);
const FULL = null, SINGLES = { move: 1, break: 1, joker: 1 }, NOBREAK = { move: 1, slide: 1, cut: 1, joker: 1 };

function check(s, tag) {
  const seen = {};
  for (const p of s.players) {
    if (!p.alive) continue;
    const k = Core.K(p.q, p.r);
    if (!s.cells[k]) throw new Error(tag + ': 얼음 없는 칸에 살아 있는 펭귄 ' + p.id + ' @' + k);
    if (seen[k]) throw new Error(tag + ': 한 칸에 둘 ' + k);
    seen[k] = 1;
    if (p.hand.length > Core.HAND) throw new Error(tag + ': 손패 초과');
  }
  const tiles = s.deck.length + s.discard.length + s.players.reduce((a, p) => a + p.hand.length, 0);
  if (tiles !== 47) throw new Error(tag + ': 타일 수 ' + tiles);
}
let OPT = {};
function play(rule, seed, seats) {
  const s = Core.newGame({ rule, seed, cores: OPT.cores, coreHp: OPT.coreHp, fish: OPT.fish, players: seats.map((x, i) => ({ name: 'P' + i, bot: true, style: x.style, allow: x.allow })) });
  let guard = 0;
  while (!s.over) {
    const acts = [];
    for (const p of s.players) if (p.alive) acts[p.id] = Core.botChoose(s, p.id);
    const ev = Core.resolve(s, acts, false);
    for (const e of ev) if (e.t === 'collapse') { s._col = (s._col || 0) + 1; s._colCells = (s._colCells || 0) + e.cells.length; }
    check(s, rule + '#' + seed + ' t' + s.turn);
    if (++guard > 60) throw new Error('끝나지 않는 판 ' + seed);
  }
  return s;
}
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) : '0.0') + '%';
function batch(title, rule, mk) {
  const acts = { move: 0, break: 0, slide: 0, cut: 0, joker: 0, pass: 0 }, causes = {}, turns = [], firstOut = [];
  const winBy = {}, gamesBy = {}, seatWin = [0, 0, 0, 0];
  let draws = 0, total = 0, col = 0, colCells = 0, colGames = 0, resc = 0, caught = 0, early = 0;
  for (let g = 0; g < N; g++) {
    const seats = mk(g), s = play(rule, 1000 + g * 7919, seats);
    turns.push(s.turn); col += s._col || 0; colCells += s._colCells || 0; if (s._col) colGames++;
    firstOut.push(Math.min.apply(null, s.players.filter(p => p.out).map(p => p.out.turn)));
    if (s.winners.length !== 1) draws++;
    { const fo = firstOut[firstOut.length - 1]; early += (s.turn - fo) / s.turn; }
    for (const p of s.players) { resc += p.stats.rescued; caught += p.stats.caught; }
    s.players.forEach((p, i) => {
      const tag = seats[i].tag;
      gamesBy[tag] = (gamesBy[tag] || 0) + 1;
      if (s.winners.length === 1 && s.winners[0] === i) { winBy[tag] = (winBy[tag] || 0) + 1; seatWin[i]++; }
      if (seats[i].count !== false) for (const k in acts) { acts[k] += p.stats[k]; total += p.stats[k]; }
      if (p.out) causes[p.out.cause] = (causes[p.out.cause] || 0) + 1;
    });
  }
  turns.sort((a, b) => a - b); firstOut.sort((a, b) => a - b);
  const q = (a, f) => a[Math.floor((a.length - 1) * f)];
  const outs = Object.values(causes).reduce((a, b) => a + b, 0);
  console.log('\n== ' + title + ' (' + N + '판)');
  console.log('  판 길이(턴): 10% ' + q(turns, .1) + ' / 중앙 ' + q(turns, .5) + ' / 90% ' + q(turns, .9) + '   첫 탈락 턴 중앙 ' + q(firstOut, .5) + '   무승부 ' + pct(draws, N));
  console.log('  연쇄 붕괴: 판당 ' + (col / N).toFixed(2) + '번, 한 번에 ' + (col ? (colCells / col).toFixed(1) : 0) + '칸, 한 번이라도 나온 판 ' + pct(colGames, N));
  console.log('  첫 탈락자가 구경하는 비율(평균) ' + pct(early, N) + (OPT.fish ? '   물고기: 판당 ' + (caught / N).toFixed(1) + '마리 잡고 ' + (resc / N).toFixed(2) + '번 올라옴' : ''));
  console.log('  행동: ' + Object.keys(acts).map(k => k + ' ' + pct(acts[k], total)).join(', '));
  console.log('  탈락 원인: ' + Object.keys(causes).sort((a, b) => causes[b] - causes[a]).map(k => k + ' ' + pct(causes[k], outs)).join(', '));
  console.log('  승률: ' + Object.keys(gamesBy).map(k => k + ' ' + pct(winBy[k] || 0, gamesBy[k])).join(', ') + '   자리별 ' + seatWin.map(x => pct(x, N)).join(' / '));
}
const STY = ['aggro', 'safe', 'trick', 'base'];
const rot = (a, g) => a.map((_, i) => a[(i + g) % a.length]);
const four = g => rot(STY.map(st => ({ style: st, allow: FULL, tag: st })), g);
const versus = (allow, a, b) => g => rot([
  { style: 'base', allow: FULL, tag: a }, { style: 'base', allow, tag: b, count: false },
  { style: 'base', allow: FULL, tag: a }, { style: 'base', allow, tag: b, count: false }], g);
const mode = process.argv[3] || 'main';
if (mode === 'cores') {
  for (const [name, o] of [['코어 넷(중앙+셋)', { cores: [[0, 0], [2, 0], [0, -2], [-2, 2]] }], ['코어 중앙 하나, 내구도 2', {}], ['코어 중앙 하나, 내구도 3', { coreHp: 3 }]]) {
    OPT = o;
    for (const rule of ['A', 'B']) batch(name + ' / 규칙 ' + rule, rule, four);
  }
} else if (mode === 'fish') {
  const F = (cost, cap) => ({ gain: 1, cost, cap, reach: 2 });
  const sets = [['값 2, 최대 2마리', { fish: F(2, 2) }], ['값 2, 최대 3마리', { fish: F(2, 3) }], ['값 2, 최대 4마리', { fish: F(2, 4) }],
    ['값 2, 최대 2마리, 코어 내구도 3', { fish: F(2, 2), coreHp: 3 }], ['값 2, 최대 4마리, 코어 내구도 3', { fish: F(2, 4), coreHp: 3 }],
    ['값 3, 최대 3마리', { fish: F(3, 3) }]];
  for (const [name, o] of sets) {
    OPT = o;
    batch('규칙 A + 물고기(' + name + '): 성향 넷', 'A', four);
    batch('규칙 A + 물고기(' + name + '): 다 쓰는 봇 2 대 깨기를 안 쓰는 봇 2', 'A', versus(NOBREAK, '전부', '깨기 없음'));
  }
} else if (mode === 'v2') {
  const sets = [['규칙 A (지금 기본)', 'A', {}], ['규칙 C (같은 순위는 작은 수 먼저, 숫자=사거리)', 'C', {}],
    ['규칙 A + 물고기(칸당 1, 올라오는 값 2)', 'A', { fish: { gain: 1, cost: 2, reach: 2 } }],
    ['규칙 A + 물고기(칸당 1, 올라오는 값 3)', 'A', { fish: { gain: 1, cost: 3, reach: 2 } }],
    ['규칙 C + 물고기(칸당 1, 올라오는 값 3)', 'C', { fish: { gain: 1, cost: 3, reach: 2 } }]];
  for (const [name, rule, o] of sets) {
    OPT = o;
    batch(name + ': 성향 넷', rule, four);
    batch(name + ': 다 쓰는 봇 2 대 깨기를 안 쓰는 봇 2', rule, versus(NOBREAK, '전부', '깨기 없음'));
    batch(name + ': 조합 쓰는 봇 2 대 한 장만 내는 봇 2', rule, versus(SINGLES, '조합', '한 장만'));
  }
} else {
  for (const rule of ['A', 'B']) {
    batch('규칙 ' + rule + ': 성향 넷', rule, four);
    batch('규칙 ' + rule + ': 조합 쓰는 봇 2 대 한 장만 내는 봇 2', rule, versus(SINGLES, '조합', '한 장만'));
    batch('규칙 ' + rule + ': 다 쓰는 봇 2 대 깨기를 안 쓰는 봇 2', rule, versus(NOBREAK, '전부', '깨기 없음'));
  }
}
