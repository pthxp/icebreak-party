// 판 길이를 늘리는 방법 비교.   node tools/sim5.js [판 수] [len|skill|match] [변형 이름...]
// 판 크기, 벼랑 버티기, 다시 얼기는 core.js의 선택 사항으로 들어갔다(2026-12-11). 여기서는 newGame에 넘기기만 한다.
// 나머지 변형(목숨, 두꺼운 얼음, 사거리 상한, 팀전)은 core.js를 고치지 않고 소스 글을 읽어 몇 줄을 바꿔 끼운 뒤 따로 평가한다.
// 기준 규칙: 숫자 속도 + 물고기 점수(연쇄 포함, 등수 보너스 5/3/1/0), 조커는 조합 전용.
const fs = require('fs'), path = require('path');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'src', 'core.js'), 'utf8');
const N = parseInt(process.argv[2] || '1000', 10), mode = process.argv[3] || 'len', only = process.argv.slice(4);
const BONUS = [5, 3, 1, 0];
const NP = parseInt(process.env.PLAYERS || '4', 10), TEAMS = process.env.TEAMS === '1';

function rep(src, a, b) { if (src.indexOf(a) < 0) throw new Error('바꿀 자리를 못 찾음: ' + a.slice(0, 50)); return src.replace(a, () => b); }
function build(opt) {
  opt = Object.assign({ teams: TEAMS }, opt);
  let s = SRC;
  s = rep(s, "'use strict';", "'use strict'; const OPT = " + JSON.stringify(opt) + ";");
  // 목숨: 빠져도 정해진 횟수만큼은 가까운 얼음으로 올라온다
  s = rep(s, "    if (s.fish && s.fish.cost && p.fish >= s.fish.cost) {",
    "    if (OPT.lives && (p.used || 0) < OPT.lives - 1) {\n      let best = null, bk = 1e9;\n      for (const key in s.cells) { const c = s.cells[key]; if (key === from || c.temp || at(s, c.q, c.r)) continue; const d = hexDist(p.q, p.r, c.q, c.r), k = d * 100 + (c.doom ? 1000 : 0) + hexDist(c.q, c.r, 0, 0); if (k < bk) { bk = k; best = c; } }\n" +
    "      if (best) { p.used = (p.used || 0) + 1; if (OPT.lifeCost) p.fish = Math.max(0, p.fish - OPT.lifeCost); ev.push({ t: 'rescue', pid: p.id, cause, by }); step(s, p, best.q, best.r, ev); return; }\n    }\n    if (s.fish && s.fish.cost && p.fish >= s.fish.cost) {");
  s = rep(s, "out: p.out, fish: p.fish, hung: p.hung, stats: p.stats });", "out: p.out, fish: p.fish, hung: p.hung, stats: p.stats, used: p.used });");
  s = rep(s, "const me = s1.players[pid]; if (!me.alive) return -1000;\n    let v = 0;", "const me = s1.players[pid]; if (!me.alive) return -1000;\n    let v = 0;\n    if ((me.used || 0) > (s0.players[pid].used || 0)) v -= 300;");
  s = rep(s, "if (s0.players[o.id].alive && !o.alive) { v += 120 * W.agg; continue; }", "if (s0.players[o.id].alive && !o.alive) { v += 120 * W.agg; continue; }\n      if ((o.used || 0) > (s0.players[o.id].used || 0)) v += 80 * W.agg;");
  // 두꺼운 얼음: 일부 칸만 두 번 쳐야 깨진다
  s = rep(s, "hp: core ? coreHp : cellHp,", "hp: core ? coreHp : (OPT.thick && rnd(s) < OPT.thick ? 2 : (OPT.thickRing !== undefined && hexDist(q, r, 0, 0) <= OPT.thickRing ? 2 : cellHp)),");
  // 사거리 상한
  s = rep(s, "return s.rule === 'A' ? RANGE_A : Math.max(1, k.num); }", "return s.rule === 'A' ? RANGE_A : Math.min(OPT.reachCap || 99, Math.max(1, k.num)); }");
  s = rep(s, "if (o.id === pid) continue;\n      if (s0.players[o.id].alive && !o.alive)", "if (o.id === pid) continue;\n      if (OPT.teams && o.id % 2 === pid % 2) { if (s0.players[o.id].alive && !o.alive) v -= 100; continue; }\n      if (s0.players[o.id].alive && !o.alive)");
  s = rep(s, "if (alive.length <= 1) {", "if (alive.length <= 1 || (OPT.teams && new Set(alive.map(p => p.id % 2)).size <= 1)) {");
  s = rep(s, "if (typeof module !== 'undefined') module.exports = Core;", "return Core;");
  return new Function(s)();
}

const S4 = [[4, -2], [-4, 2], [2, 2], [-2, -2]], S5 = [[5, -2], [-5, 2], [2, 3], [-2, -3]];
const VARIANTS = {
  '기준': {},
  '줄이기 늦춤(10턴부터 2칸)': { shrinkStart: 10, shrinkN: 2 },
  '사거리 2까지': { reachCap: 2 },
  '사거리 3까지': { reachCap: 3 },
  '두꺼운 얼음 1/3': { thick: 0.34 },
  '두꺼운 얼음 안쪽 두 겹': { thickRing: 2 },
  '모든 칸 두 번': { cellHp: 2 },
  '다시 얼기 1칸': { refreeze: 1 },
  '다시 얼기 2칸': { refreeze: 2 },
  '벼랑 버티기': { edgeHang: true },
  '목숨 2': { lives: 2 },
  '목숨 2, 빠지면 물고기 -2': { lives: 2, lifeCost: 2 },
  '목숨 3': { lives: 3 },
  '큰 판(61칸)': { R: 4, starts: S4 },
  '큰 판(61칸), 줄이기 8턴부터 4칸': { R: 4, starts: S4, shrinkStart: 8, shrinkN: 4 },
  '벼랑 버티기 + 목숨 2': { edgeHang: true, lives: 2 },
  '벼랑 버티기 + 큰 판': { edgeHang: true, R: 4, starts: S4, shrinkStart: 8, shrinkN: 4 },
  '벼랑 버티기 + 두꺼운 얼음 1/3': { edgeHang: true, thick: 0.34 },
  '큰 판 + 목숨 2': { R: 4, starts: S4, shrinkStart: 8, shrinkN: 4, lives: 2 },
  '아주 큰 판(91칸), 줄이기 10턴부터 5칸': { R: 5, starts: S5, shrinkStart: 10, shrinkN: 5 },
  '다시 얼기 3칸': { refreeze: 3 },
  '다시 얼기 2칸 + 벼랑 버티기': { refreeze: 2, edgeHang: true },
  '모든 칸 두 번 + 벼랑 버티기': { cellHp: 2, edgeHang: true },
  '큰 판 + 두꺼운 얼음 1/3 + 벼랑 버티기': { R: 4, starts: S4, shrinkStart: 8, shrinkN: 4, thick: 0.34, edgeHang: true },
  '큰 판 + 다시 얼기 2칸 + 벼랑 버티기': { R: 4, starts: S4, shrinkStart: 8, shrinkN: 4, refreeze: 2, edgeHang: true },
  '큰 판 + 다시 얼기 2칸': { R: 4, starts: S4, shrinkStart: 8, shrinkN: 4, refreeze: 2 },
  '작은 판(19칸)': { R: 2, starts: [[2, -1], [-2, 1], [1, 1], [-1, -1]] },
};

function play(Core, opt, styles, seed) {
  const s = Core.newGame({ rule: 'B', fish: { gain: 1, chain: true }, seed, cellHp: opt.cellHp, size: opt.R, starts: opt.starts, shrinkStart: opt.shrinkStart || 6, shrinkN: opt.shrinkN || 3, edgeHang: opt.edgeHang, refreeze: opt.refreeze, players: styles.map((st, i) => ({ name: 'P' + i, bot: true, style: st })) });
  const st = { falls: {}, collapses: 0, collapseCells: 0, rescues: 0, hangs: 0, firstOut: 0, acts: {} };
  let guard = 0;
  while (!s.over && guard++ < 120) {
    const acts = [];
    for (const p of s.players) if (p.alive) { acts[p.id] = Core.botChoose(s, p.id); st.acts[acts[p.id].kind] = (st.acts[acts[p.id].kind] || 0) + 1; }
    const t = s.turn, ev = Core.resolve(s, acts, false);
    for (const e of ev) {
      if (e.t === 'fall') { st.falls[e.cause] = (st.falls[e.cause] || 0) + 1; if (!st.firstOut) st.firstOut = t; }
      else if (e.t === 'collapse') { st.collapses++; st.collapseCells += e.cells.length; }
      else if (e.t === 'rescue') st.rescues++;
      else if (e.t === 'hang') st.hangs++;
    }
  }
  const turns = s.turn;
  const rank = s.players.slice().sort((a, b) => (a.alive ? 1e9 : a.out.turn * 1000 + a.out.seq) - (b.alive ? 1e9 : b.out.turn * 1000 + b.out.seq)).reverse();
  let best = -1, bid = -1; const score = [];
  rank.forEach((p, i) => { const sc = p.fish + BONUS[i]; score[p.id] = sc; if (sc > best) { best = sc; bid = p.id; } });
  let wait = 0; for (const p of s.players) if (!p.alive) wait += turns - p.out.turn;
  if (TEAMS) { const ts = [0, 0]; s.players.forEach(p => ts[p.id % 2] += score[p.id]); bid = ts[0] > ts[1] ? 0 : ts[1] > ts[0] ? 1 : rank[0].id % 2; }
  return { turns, st, win: bid, score, lastIsWinner: TEAMS ? rank[0].id % 2 === bid : rank[0].id === bid, wait: wait / (NP * turns), fish: s.players.reduce((a, p) => a + p.fish, 0) / NP, unfinished: !s.over };
}
const q = (a, f) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * f)];
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) : '0.0') + '%';
const names = Object.keys(VARIANTS).filter(n => !only.length || only.some(o => n === o));

if (mode === 'len') {
  console.log('같은 봇 ' + NP + (TEAMS ? ' (2대2 팀전)' : '') + ', ' + N + '판씩. 판 길이는 턴 수.');
  for (const name of names) {
    const opt = VARIANTS[name], Core = build(opt);
    const T = [], F = [], causes = {}; let col = 0, colCells = 0, colGames = 0, last = 0, wait = 0, fish = 0, unf = 0, resc = 0, hang = 0, seat = [0, 0, 0, 0], acts = {};
    for (let g = 0; g < N; g++) {
      const r = play(Core, opt, ['base', 'base', 'base', 'base'].slice(0, NP), 9000 + g * 7919);
      T.push(r.turns); F.push(r.st.firstOut || r.turns); col += r.st.collapses; colCells += r.st.collapseCells; if (r.st.collapses) colGames++;
      for (const c in r.st.falls) causes[c] = (causes[c] || 0) + r.st.falls[c];
      for (const k in r.st.acts) acts[k] = (acts[k] || 0) + r.st.acts[k];
      if (r.lastIsWinner) last++; wait += r.wait; fish += r.fish; if (r.unfinished) unf++; resc += r.st.rescues; hang += r.st.hangs; seat[r.win]++;
    }
    const tot = Object.values(causes).reduce((a, b) => a + b, 0), at = Object.values(acts).reduce((a, b) => a + b, 0);
    const cz = k => pct(causes[k] || 0, tot);
    console.log('\n== ' + name);
    console.log('  판 길이: 중앙 ' + q(T, .5) + '턴 (10% ' + q(T, .1) + ', 90% ' + q(T, .9) + '), 평균 ' + (T.reduce((a, b) => a + b, 0) / N).toFixed(1) + ', 첫 탈락 중앙 ' + q(F, .5) + '턴' + (unf ? ', 120턴 안에 안 끝난 판 ' + unf : ''));
    console.log('  연쇄 붕괴: 판당 ' + (col / N).toFixed(2) + '번, 한 번에 ' + (col ? colCells / col : 0).toFixed(1) + '칸, 나온 판 ' + pct(colGames, N));
    console.log('  빠진 원인: 밀려서 ' + cz('push') + ', 붕괴 ' + cz('collapse') + ', 발밑의 금 ' + cz('crack') + ', 헛디딤 ' + cz('slip') + ', 가장자리 ' + cz('shrink'));
    console.log('  행동: 이동 ' + pct(acts.move || 0, at) + ', 깨기 ' + pct(acts.break || 0, at) + ', 밀치기 ' + pct(acts.slide || 0, at) + ', 절단 ' + pct(acts.cut || 0, at) + ', 쉬기 ' + pct(acts.pass || 0, at));
    console.log('  구경한 시간 ' + pct(wait, N) + ', 한 사람 평균 물고기 ' + (fish / N).toFixed(1) + ', 이긴 펭귄이 끝까지 남은 펭귄 ' + pct(last, N) + (resc ? ', 다시 올라온 횟수 판당 ' + (resc / N).toFixed(2) : '') + (hang ? ', 벼랑에서 버틴 횟수 판당 ' + (hang / N).toFixed(2) : ''));
    console.log('  자리별 승률: ' + seat.map(x => pct(x, N)).join(' / '));
  }
} else if (mode === 'skill') {
  console.log('보통 봇 2 대 판단이 많이 흐린 봇 2, ' + N + '판씩. 25%가 기준.');
  for (const name of names) {
    const opt = VARIANTS[name], Core = build(opt); const w = { base: 0, sloppy: 0 };
    for (let g = 0; g < N; g++) { const base = ['base', 'sloppy', 'base', 'sloppy'], styles = base.map((_, i) => base[(i + g) % 4]); const r = play(Core, opt, styles, 9000 + g * 7919); w[styles[r.win]]++; }
    console.log('  ' + name + ': 보통 ' + pct(w.base / 2, N) + ' 대 흐린 ' + pct(w.sloppy / 2, N) + '  (차이 ' + (100 * (w.base - w.sloppy) / 2 / N).toFixed(1) + '점)');
  }
} else if (mode === 'match') {
  // 여러 판을 묶어 점수를 더하면 실력이 얼마나 더 드러나는가 (기준 규칙)
  const Core = build({});
  console.log('기준 규칙으로 여러 판의 점수(물고기 + 등수 보너스)를 더해 승부. 보통 봇 2 대 판단이 많이 흐린 봇 2, 묶음 ' + N + '번씩.');
  for (const K of [1, 3, 5]) {
    const w = { base: 0, sloppy: 0 }; let turns = 0;
    for (let m = 0; m < N; m++) {
      const tot = [0, 0, 0, 0];
      for (let k = 0; k < K; k++) { const base = ['base', 'sloppy', 'base', 'sloppy'], rot = (m + k) % 4, styles = base.map((_, i) => base[(i + rot) % 4]); const r = play(Core, {}, styles, 500000 + (m * 7 + k) * 7919); for (let i = 0; i < 4; i++) tot[(i + rot) % 4] += r.score[i]; turns += r.turns; }
      const mx = Math.max.apply(null, tot), ws = tot.map((x, i) => x === mx ? i : -1).filter(i => i >= 0);
      for (const i of ws) w[i % 2 === 0 ? 'base' : 'sloppy'] += 1 / ws.length;
    }
    console.log('  ' + K + '판 묶음: 보통 ' + pct(w.base / 2, N) + ' 대 흐린 ' + pct(w.sloppy / 2, N) + ', 묶음당 ' + (turns / N).toFixed(1) + '턴');
  }
}
