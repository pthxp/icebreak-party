// 긴 판 조합의 등수 보너스 맞추기와 밸런스 비교.   node tools/sim6.js [판 수] [shape|bonus] [조합 이름] [대결 이름]
// shape: 같은 봇 넷으로 판의 모양(길이, 붕괴, 밀치기, 점수가 벌어지는 정도)을 잰다.
// bonus: 대결마다 등수 보너스 후보 전부로 점수 1등을 다시 매긴다. 봇은 보너스를 모르므로 한 번 돌린 판을 후보마다 다시 채점한다.
// 판 크기, 벼랑 버티기(횟수 제한 포함), 다시 얼기와 얼 칸 미리 표시는 core.js의 선택 사항이다. 시험용 둘(밀치면 물고기 뺏기, 얼기를 판 줄이기 전까지만)은 소스 글을 바꿔 끼운다.
const fs = require('fs'), path = require('path');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'src', 'core.js'), 'utf8');
const N = parseInt(process.argv[2] || '300', 10), mode = process.argv[3] || 'shape', onlyCfg = process.argv[4] || '', onlyMatch = process.argv[5] || '';

function rep(src, a, b) { if (src.indexOf(a) < 0) throw new Error('바꿀 자리를 못 찾음: ' + a.slice(0, 50)); return src.replace(a, () => b); }
function build(opt) {
  let s = SRC;
  s = rep(s, "'use strict';", "'use strict'; const OPT = " + JSON.stringify(opt) + ";");
  // 밀치면 물고기 뺏기: 벼랑에서 버틴 펭귄의 물고기를 밀친 쪽이 가져간다
  s = rep(s, "p.hung++; if (!dry) p.stats.hung++;", "p.hung++; if (!dry) p.stats.hung++;\n        if (OPT.steal && by >= 0 && by !== p.id) { const n = Math.min(OPT.steal, p.fish); if (n > 0) { p.fish -= n; s.players[by].fish += n; ev.push({ t: 'steal', pid: by, from: p.id, n }); } }");
  // 다시 얼기는 판 줄이기가 시작되면 멈춘다
  s = rep(s, "if (!dry && s.refreeze && !s.ahead) {", "if (!dry && s.refreeze && !s.ahead && !(OPT.refreezeStop && s.turn >= s.shrinkStart)) {");
  // 연쇄 붕괴 한 번으로 받는 물고기에 상한을 두거나(chainCap) 두 칸에 한 마리로 줄인다(chainHalf)
  s = rep(s, "for (const w in cnt) gainFish(s, +w, cnt[w] * s.fish.gain, ev, dry);", "for (const w in cnt) gainFish(s, +w, Math.min(OPT.chainCap || 999, OPT.chainHalf ? Math.ceil(cnt[w] / 2) : cnt[w]) * s.fish.gain, ev, dry);");
  s = rep(s, "if (typeof module !== 'undefined') module.exports = Core;", "return Core;");
  return new Function(s)();
}

const CONFIGS = {
  '기준 37칸': {},
  '61칸': { size: 4 },
  '61칸 + 버티기': { size: 4, edgeHang: true },
  '61칸 + 버티기 1번': { size: 4, edgeHang: 1 },
  '61칸 + 버티기 + 얼기1': { size: 4, edgeHang: true, refreeze: 1 },
  '61칸 + 버티기 1번 + 얼기1': { size: 4, edgeHang: 1, refreeze: 1 },
  '권고: 61칸 + 버티기 + 얼기2': { size: 4, edgeHang: true, refreeze: 2 },
  '61칸 + 버티기 1번 + 얼기2': { size: 4, edgeHang: 1, refreeze: 2 },
  '61칸 + 버티기 2번 + 얼기2': { size: 4, edgeHang: 2, refreeze: 2 },
  '61칸 + 버티기 + 뺏기2 + 얼기2': { size: 4, edgeHang: true, refreeze: 2, steal: 2 },
  '61칸 + 버티기 1번 + 얼기2(줄이기 전까지)': { size: 4, edgeHang: 1, refreeze: 2, refreezeStop: true },
  '61칸 + 버티기 + 얼기2(줄이기 전까지)': { size: 4, edgeHang: true, refreeze: 2, refreezeStop: true },
  '61칸 + 얼기2': { size: 4, refreeze: 2 },
  '권고 + 연쇄 상한 5': { size: 4, edgeHang: true, refreeze: 2, chainCap: 5 },
  '권고 + 연쇄 상한 8': { size: 4, edgeHang: true, refreeze: 2, chainCap: 8 },
  '권고 + 연쇄 상한 12': { size: 4, edgeHang: true, refreeze: 2, chainCap: 12 },
  '권고 + 연쇄 절반': { size: 4, edgeHang: true, refreeze: 2, chainHalf: true },
  '61칸 + 버티기 1번 + 얼기2 + 연쇄 상한 8': { size: 4, edgeHang: 1, refreeze: 2, chainCap: 8 },
  '61칸 + 버티기 1번 + 얼기1 + 연쇄 상한 8': { size: 4, edgeHang: 1, refreeze: 1, chainCap: 8 },
  '61칸 + 버티기 1번 + 연쇄 상한 8': { size: 4, edgeHang: 1, chainCap: 8 },
  '기준 37칸 + 연쇄 상한 8': { chainCap: 8 },
  '37칸 + 얼기2': { refreeze: 2 },
  '37칸 + 버티기(줄이기 전까지) + 얼기2': { edgeHang: true, hangUntil: 'shrink', refreeze: 2 },
  '37칸 + 버티기(줄이기 전까지) + 얼기1': { edgeHang: true, hangUntil: 'shrink', refreeze: 1 },
  '37칸 + 버티기 1번(줄이기 전까지) + 얼기2': { edgeHang: 1, hangUntil: 'shrink', refreeze: 2 },
  '37칸 + 버티기 + 뺏기2 + 얼기2': { edgeHang: true, refreeze: 2, steal: 2 },
  '61칸 + 버티기(줄이기 전까지) + 얼기2': { size: 4, edgeHang: true, hangUntil: 'shrink', refreeze: 2 },
  '61칸 + 버티기(줄이기 전까지) + 얼기1': { size: 4, edgeHang: true, hangUntil: 'shrink', refreeze: 1 },
  '61칸 + 버티기(줄이기 전까지)': { size: 4, edgeHang: true, hangUntil: 'shrink' },
  '61칸 + 버티기(줄이기 전까지) + 얼기2 + 연쇄 상한 8': { size: 4, edgeHang: true, hangUntil: 'shrink', refreeze: 2, chainCap: 8 },
  '37칸 + 버티기 + 얼기2': { edgeHang: true, refreeze: 2 },
  '37칸 + 버티기 1번 + 얼기2': { edgeHang: 1, refreeze: 2 },
  '37칸 + 버티기 1번 + 얼기1': { edgeHang: 1, refreeze: 1 },
  // 얼 칸을 한 턴 먼저 표시한다 (core.js의 freezeAhead). 봇은 한 수를 돌려 볼 때 표시된 칸이 어는 것까지 본다
  '37칸 + 얼기2 표시': { refreeze: 2, ahead: true },
  '37칸 + 버티기(줄이기 전까지) + 얼기2 표시': { edgeHang: true, hangUntil: 'shrink', refreeze: 2, ahead: true },
  '37칸 + 버티기(줄이기 전까지) + 얼기3 표시': { edgeHang: true, hangUntil: 'shrink', refreeze: 3, ahead: true },
  '61칸 + 버티기 + 얼기2 표시': { size: 4, edgeHang: true, refreeze: 2, ahead: true },
};
const BONUSES = [[0, 0, 0, 0], [3, 2, 1, 0], [5, 3, 1, 0], [8, 5, 2, 0], [10, 6, 2, 0], [12, 7, 3, 0], [15, 9, 4, 0], [20, 12, 5, 0], [25, 15, 6, 0]];

function play(Core, cfg, seats, seed) {
  const s = Core.newGame({ rule: 'B', fish: { gain: 1, chain: true }, seed, size: cfg.size, edgeHang: cfg.edgeHang, hangUntil: cfg.hangUntil, refreeze: cfg.refreeze, freezeAhead: cfg.ahead, players: seats.map((x, i) => ({ name: 'P' + i, bot: true, style: x.style, allow: x.allow })) });
  const st = { falls: {}, collapses: 0, collapseCells: 0, hangs: 0, steals: 0, firstOut: 0, acts: {}, big: [0, 0, 0, 0], chainFish: [0, 0, 0, 0], snaps: [], pushKill: 0 };
  let guard = 0;
  while (!s.over && guard++ < 150) {
    const acts = [];
    for (const p of s.players) if (p.alive) { acts[p.id] = Core.botChoose(s, p.id); st.acts[acts[p.id].kind] = (st.acts[acts[p.id].kind] || 0) + 1; }
    const t = s.turn, ev = Core.resolve(s, acts, false);
    for (const e of ev) {
      if (e.t === 'fall') { st.falls[e.cause] = (st.falls[e.cause] || 0) + 1; if (!st.firstOut) st.firstOut = t; }
      else if (e.t === 'collapse') { st.collapses++; st.collapseCells += e.cells.length; }
      else if (e.t === 'hang') st.hangs++;
      else if (e.t === 'steal') st.steals++;
      else if (e.t === 'fish' && e.n > 1) { st.big[e.pid] = Math.max(st.big[e.pid], e.n); st.chainFish[e.pid] += e.n; }
    }
    st.snaps.push(s.players.map(p => p.fish));
  }
  const turns = s.turn;
  const rank = s.players.slice().sort((a, b) => (a.alive ? 1e9 : a.out.turn * 1000 + a.out.seq) - (b.alive ? 1e9 : b.out.turn * 1000 + b.out.seq)).reverse();
  let wait = 0; for (const p of s.players) if (!p.alive) wait += turns - p.out.turn;
  return { turns, st, rank: rank.map(p => p.id), fish: s.players.map(p => p.fish), wait: wait / (4 * turns), firstOutId: rank[3].id, unfinished: !s.over };
}
// 등수 보너스를 더한 점수와 1등. 같으면 더 오래 남은 쪽 (화면의 끝 화면과 같은 규칙)
function score(r, bonus) {
  const tot = []; let best = -1, bid = -1;
  r.rank.forEach((id, i) => { tot[id] = r.fish[id] + bonus[i]; if (tot[id] > best) { best = tot[id]; bid = id; } });
  return { tot, win: bid };
}
const q = (a, f) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * f)];
const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) : '0.0') + '%';
const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) * (x - m)))); };

const BASE = { style: 'base', tag: '보통' }, FISHER = { style: 'fisher', tag: '물고기만 노림' }, NOF = { style: 'nofish', tag: '물고기 무시' };
const SLOPPY = { style: 'sloppy', tag: '흐린' }, RUN = { style: 'runner', allow: { move: 1, joker: 1 }, tag: '도망만' }, NOSLIDE = { style: 'base', allow: { move: 1, break: 1, cut: 1 }, tag: '밀치기 없음' };
const rot = (a, g) => a.map((_, i) => a[(i + g) % a.length]);
const MATCHES = {
  '보통 넷': g => [BASE, BASE, BASE, BASE],
  '보통 대 물고기만 노림': g => rot([BASE, FISHER, BASE, FISHER], g),
  '보통 대 물고기 무시': g => rot([BASE, NOF, BASE, NOF], g),
  '보통 대 흐린': g => rot([BASE, SLOPPY, BASE, SLOPPY], g),
  '도망만 하나 대 보통 셋': g => rot([RUN, BASE, BASE, BASE], g),
  '보통 대 밀치기 없음': g => rot([BASE, NOSLIDE, BASE, NOSLIDE], g),
};
const cfgNames = Object.keys(CONFIGS).filter(n => !onlyCfg || n === onlyCfg);
if (!cfgNames.length) throw new Error('조합 이름이 없다: ' + onlyCfg);

if (mode === 'shape') {
  const bonusFor = n => (process.env.BONUS ? process.env.BONUS.split('/').map(Number) : [5, 3, 1, 0]);
  for (const name of cfgNames) {
    const cfg = CONFIGS[name], Core = build(cfg), B = bonusFor(name);
    const T = [], F = [], causes = {}, acts = {}, SD = [], REL = [], M1 = [], M1b = [], BIG = [], WBIG = [], LC = [], seat = [0, 0, 0, 0];
    let col = 0, colCells = 0, colGames = 0, wait = 0, fish = 0, hang = 0, steal = 0, last = 0, firstWin = 0, halfLead = 0, halfGames = 0, unf = 0, bigDecides = 0;
    for (let g = 0; g < N; g++) {
      const r = play(Core, cfg, MATCHES['보통 넷'](g), 9000 + g * 7919), sc = score(r, B);
      T.push(r.turns); F.push(r.st.firstOut || r.turns); col += r.st.collapses; colCells += r.st.collapseCells; if (r.st.collapses) colGames++;
      for (const c in r.st.falls) causes[c] = (causes[c] || 0) + r.st.falls[c];
      for (const k in r.st.acts) acts[k] = (acts[k] || 0) + r.st.acts[k];
      wait += r.wait; fish += mean(r.fish); hang += r.st.hangs; steal += r.st.steals; if (r.unfinished) unf++;
      SD.push(sd(r.fish)); REL.push(sd(r.fish) / (mean(r.fish) || 1));
      const fs2 = r.fish.slice().sort((a, b) => b - a), ts = sc.tot.slice().sort((a, b) => b - a);
      M1.push(fs2[0] - fs2[1]); M1b.push(ts[0] - ts[1]); BIG.push(Math.max.apply(null, r.st.big)); WBIG.push(r.st.big[sc.win]);
      if (r.st.big[sc.win] >= ts[0] - ts[1] && r.st.big[sc.win] > 0) bigDecides++;   // 이긴 펭귄의 가장 큰 붕괴 한 번이 없었다면 1등이 아니었을 판
      if (r.rank[0] === sc.win) last++; if (r.firstOutId === sc.win) firstWin++; seat[sc.win]++;
      // 판의 절반 시점에 물고기가 가장 많던 펭귄(혼자일 때)이 끝내 이겼는가, 물고기 선두가 몇 번 바뀌었는가
      const h = r.st.snaps[Math.max(0, Math.floor(r.st.snaps.length / 2) - 1)], hm = Math.max.apply(null, h), hl = h.map((x, i) => x === hm ? i : -1).filter(i => i >= 0);
      if (hl.length === 1) { halfGames++; if (hl[0] === sc.win) halfLead++; }
      let lc = 0, cur = -1; for (const sn of r.st.snaps) { const m = Math.max.apply(null, sn), l = sn.map((x, i) => x === m ? i : -1).filter(i => i >= 0); if (l.length === 1 && l[0] !== cur) { if (cur >= 0) lc++; cur = l[0]; } } LC.push(lc);
    }
    const tot = Object.values(causes).reduce((a, b) => a + b, 0), at = Object.values(acts).reduce((a, b) => a + b, 0), cz = k => pct(causes[k] || 0, tot);
    console.log('\n== ' + name + '  (보통 봇 넷, ' + N + '판, 등수 보너스 ' + B.join('/') + ')');
    console.log('  판 길이: 중앙 ' + q(T, .5) + '턴 (10% ' + q(T, .1) + ', 90% ' + q(T, .9) + '), 평균 ' + mean(T).toFixed(1) + ', 첫 탈락 중앙 ' + q(F, .5) + '턴, 구경 ' + pct(wait, N) + (unf ? ', 안 끝난 판 ' + unf : ''));
    console.log('  연쇄 붕괴: 판당 ' + (col / N).toFixed(2) + '번, 한 번에 ' + (col ? colCells / col : 0).toFixed(1) + '칸, 나온 판 ' + pct(colGames, N));
    console.log('  빠진 원인: 밀려서 ' + cz('push') + ', 붕괴 ' + cz('collapse') + ', 발밑의 금 ' + cz('crack') + ', 헛디딤 ' + cz('slip') + ', 가장자리 ' + cz('shrink') + '   밀려서 빠진 펭귄 판당 ' + ((causes.push || 0) / N).toFixed(2) + ', 버틴 횟수 판당 ' + (hang / N).toFixed(2) + (steal ? ', 뺏은 횟수 판당 ' + (steal / N).toFixed(2) : ''));
    console.log('  행동: 이동 ' + pct(acts.move || 0, at) + ', 깨기 ' + pct(acts.break || 0, at) + ', 밀치기 ' + pct(acts.slide || 0, at) + ', 절단 ' + pct(acts.cut || 0, at));
    console.log('  물고기: 한 사람 평균 ' + (fish / N).toFixed(1) + ', 판 안의 표준편차 ' + mean(SD).toFixed(1) + ' (평균 대비 ' + mean(REL).toFixed(2) + '), 물고기 1등과 2등의 차이 중앙 ' + q(M1, .5) + ' (점수로는 ' + q(M1b, .5) + ')');
    console.log('  가장 큰 붕괴 한 번의 물고기: 평균 ' + mean(BIG).toFixed(1) + ' (90% ' + q(BIG, .9) + '), 그 한 번이 승부를 가른 판 ' + pct(bigDecides, N));
    console.log('  이긴 펭귄: 끝까지 남은 펭귄 ' + pct(last, N) + ', 맨 먼저 빠진 펭귄 ' + pct(firstWin, N) + ', 절반 시점 물고기 선두가 그대로 이긴 판 ' + pct(halfLead, halfGames) + ', 물고기 선두가 바뀐 횟수 평균 ' + mean(LC).toFixed(2));
    console.log('  자리별 승률: ' + seat.map(x => pct(x, N)).join(' / '));
  }
} else if (mode === 'bonus') {
  for (const name of cfgNames) {
    const cfg = CONFIGS[name], Core = build(cfg);
    for (const mname of Object.keys(MATCHES).filter(m => !onlyMatch || m === onlyMatch)) {
      const mk = MATCHES[mname], games = [];
      for (let g = 0; g < N; g++) { const seats = mk(g); games.push({ seats, r: play(Core, cfg, seats, 9000 + g * 7919) }); }
      const tags = [...new Set(mk(0).map(x => x.tag))], cnt = {}, surv = {}, fsum = {};
      for (const G of games) G.seats.forEach((x, i) => { cnt[x.tag] = (cnt[x.tag] || 0) + 1; fsum[x.tag] = (fsum[x.tag] || 0) + G.r.fish[i]; if (G.r.rank[0] === i) surv[x.tag] = (surv[x.tag] || 0) + 1; });
      console.log('\n== ' + name + ' | ' + mname + ' (' + N + '판, 판 길이 중앙 ' + q(games.map(G => G.r.turns), .5) + '턴)');
      console.log('  끝까지 남은 비율: ' + tags.map(t => t + ' ' + pct(surv[t] || 0, cnt[t])).join(', ') + '   평균 물고기: ' + tags.map(t => t + ' ' + (fsum[t] / cnt[t]).toFixed(1)).join(', '));
      for (const B of BONUSES) {
        const w = {}; let last = 0, first = 0;
        for (const G of games) { const sc = score(G.r, B), t = G.seats[sc.win].tag; w[t] = (w[t] || 0) + 1; if (G.r.rank[0] === sc.win) last++; if (G.r.firstOutId === sc.win) first++; }
        console.log('  보너스 ' + B.join('/').padEnd(10) + ' 점수 1등: ' + tags.map(t => t + ' ' + pct(w[t] || 0, cnt[t])).join(' 대 ') + '   이긴 펭귄이 끝까지 남은 펭귄 ' + pct(last, N) + ', 맨 먼저 빠진 펭귄 ' + pct(first, N));
      }
    }
  }
}
