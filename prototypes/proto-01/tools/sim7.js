// 웅크리기(쉬기 대신 직접 버티기) 측정.   node tools/sim7.js [판 수] [threat|pick|shape|skill] [조합 이름]
// 규칙: 쉬기 자리에 "웅크리기"를 둔다. 웅크린 턴에는 밀려도 움직이지 않는다. 타일은 내지 않는다. 턴이 시작될 때부터 끝날 때까지 듣는다.
//   all    : 그 턴의 밀치기를 전부 버틴다
//   once   : 그 턴의 첫 밀치기만 버틴다
//   bounce : 전부 버티고, 밀친 펭귄이 온 쪽으로 한 칸 튕겨 나간다(그 칸이 바다면 빠진다)
//   cycle  : 웅크릴 때 손패 1~3장을 버린다. 턴 끝에 다섯 장으로 다시 채우므로 버린 만큼 새로 뽑는다(패 갈이)
//   passCycle: 비교용. 웅크리기 없이 쉬기에서 1~3장을 버린다(지금 규칙에 이미 있는 것. 원래 봇은 쓰지 않는다)
// 손패 보는 봇(handV): 후보마다 "이 타일을 내거나 버리고 다시 채웠을 때 세트가 손에 있을 확률" × handV를 더한다. 측정 01에서 패 운이 세트에 몰려 있었기 때문이다.
// 읽는 공격자(readP): 밀치기에 맞을 펭귄이 위협을 보고 있으면 "그 펭귄이 웅크렸을 때의 결과"를 readP만큼 섞어 평가한다.
// 2026-12-11부터 웅크리기는 core.js의 선택 사항이다(newGame의 brace·braceBounce·braceDiscard·passDiscard, 펭귄의 braceW·readP·handV·turtle). 여기서는 그 선택 사항만 켠다.
// 그 전에는 core.js 소스 글을 읽어 몇 줄을 바꿔 끼웠다. 옮긴 뒤에도 같은 시드에서 출력이 한 글자도 다르지 않은 것을 확인했다.
// 봇: 원래 봇은 남의 수를 읽지 않아 웅크리기의 값을 알 수 없다. 그래서 "밀려 빠질 위협"만 따로 센다.
//   위협 = 내 바로 뒤가 바다이고, 그 반대쪽 일직선 위에 밀치기 조합을 손에 든 펭귄이 닿는 거리 안에 있다(이름 옆 조합 표시로 누구나 아는 정보).
//   웅크리기의 값 = 쉬기의 값 + 위협 수(둘까지) × braceW.  braceW가 클수록 위협만 보이면 웅크린다.
const CORE = require('../src/core.js');
const N = parseInt(process.argv[2] || '400', 10), mode = process.argv[3] || 'shape', only = process.argv[4] || '';
const BONUS = [5, 3, 1, 0];

// opt: brace('all'|'once'), bounce(튕겨냄), cycle(웅크릴 때 1~3장 버리기), passCycle(쉬기에서 버리기도 따지는 봇). handAware는 예전 이름이고 이제 handV가 0보다 크면 손패를 본다
function build(opt) {
  opt = opt || {};
  const extra = { brace: opt.brace || null, braceBounce: !!opt.bounce, braceDiscard: !!opt.cycle, passDiscard: !!opt.passCycle };
  return Object.assign({}, CORE, { newGame: o => CORE.newGame(Object.assign({}, o, extra)) });
}

function play(Core, game, seats, seed) {
  const s = Core.newGame(Object.assign({ rule: 'B', fish: { gain: 1, chain: true }, seed, players: seats.map((x, i) => ({ name: 'P' + i, bot: true, style: x.style, allow: x.allow, braceW: x.braceW, readP: x.readP, turtle: x.turtle, handV: x.handV })) }, game));
  const st = { falls: {}, collapses: 0, collapseCells: 0, hangs: 0, acts: {}, firstOut: 0, braces: 0, braceHit: 0, braceSave: 0, pushTry: 0, pushBlocked: 0, bounceKill: 0, thrTurns: 0, thrDeaths: 0, thrBrace: 0, thrPushed: 0, braceNoThr: 0, braceTiles: 0, passTiles: 0, passDisc: 0, noThrTurns: 0, noThrDeaths: 0, big: [0, 0, 0, 0] };
  const HF = s.players.map(() => ({ turns: 0, cut: 0 }));
  const hasCut = h => { for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length; j++) for (let k = j + 1; k < h.length; k++) if (Core.kinds([h[i], h[j], h[k]]).kinds.indexOf('cut') >= 0) return true; return false; };
  let guard = 0;
  while (!s.over && guard++ < 150) {
    const acts = [], thr = [];
    for (const p of s.players) if (p.alive) { HF[p.id].turns++; if (hasCut(p.hand)) HF[p.id].cut++; }
    for (const p of s.players) if (p.alive) { thr[p.id] = Core.lethalThreats(s, p.id); acts[p.id] = Core.botChoose(s, p.id); st.acts[acts[p.id].kind] = (st.acts[acts[p.id].kind] || 0) + 1; }
    const t = s.turn, ev = Core.resolve(s, acts, false), hitP = {}, saveP = {};
    for (const e of ev) {
      if (e.t === 'fall') {   // 튕겨 나가 빠진 것(bounce)은 밀려 빠진 것에 넣어 세고 따로도 센다
        const cause = e.cause === 'bounce' ? 'push' : e.cause;
        st.falls[cause] = (st.falls[cause] || 0) + 1; if (!st.firstOut) st.firstOut = t;
        if (e.cause === 'bounce') st.bounceKill++;
        if (cause === 'push') { if (thr[e.pid] > 0) st.thrDeaths++; else st.noThrDeaths++; }
      }
      else if (e.t === 'collapse') { st.collapses++; st.collapseCells += e.cells.length; }
      else if (e.t === 'hang') st.hangs++;
      else if (e.t === 'bump') st.pushTry++;
      else if (e.t === 'braced') { hitP[e.pid] = 1; if (e.lethal) saveP[e.pid] = 1; st.pushBlocked++; }
      else if (e.t === 'fish' && e.n > 1) st.big[e.pid] = Math.max(st.big[e.pid], e.n);
    }
    for (const id in acts) if (acts[id] && acts[id].kind === 'brace') { st.braces++; if (hitP[id]) st.braceHit++; if (saveP[id]) st.braceSave++; if (!(thr[id] > 0)) st.braceNoThr++; st.braceTiles += acts[id].tiles.length; }
    for (const id in acts) if (acts[id] && acts[id].kind === 'pass' && acts[id].tiles.length) { st.passDisc++; st.passTiles += acts[id].tiles.length; }
    const pushedAt = {}; for (const e of ev) if (e.t === 'bump') pushedAt[e.other] = 1;
    for (const id in thr) { if (thr[id] > 0) { st.thrTurns++; if (acts[id].kind === 'brace') st.thrBrace++; if (pushedAt[id]) st.thrPushed++; } else st.noThrTurns++; }
  }
  const turns = s.turn;
  const rank = s.players.slice().sort((a, b) => (a.alive ? 1e9 : a.out.turn * 1000 + a.out.seq) - (b.alive ? 1e9 : b.out.turn * 1000 + b.out.seq)).reverse();
  let wait = 0; for (const p of s.players) if (!p.alive) wait += turns - p.out.turn;
  let best = -1, win = -1; rank.forEach((p, i) => { const sc = p.fish + BONUS[i]; if (sc > best) { best = sc; win = p.id; } });
  return { turns, st, win, last: rank[0].id, lastId: rank[0].id, cutShare: HF.map(f => f.cut / f.turns), fish: s.players.map(p => p.fish), wait: wait / (4 * turns), unfinished: !s.over };
}
const q = (a, f) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * f)];
const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) : '0.0') + '%';
const rot = (a, g) => a.map((_, i) => a[(i + g) % a.length]);
const seed = g => 9000 + g * 7919;

const SHORT = {}, MID = { refreeze: 2, freezeAhead: true }, LONG = { size: 4, refreeze: 2, freezeAhead: true };
// W는 pick에서 고른 값(아래 BESTW)을 쓴다
const READP = parseFloat(process.env.READP || '0'), HANDV = parseFloat(process.env.HANDV || '40');
const BESTW = { all: parseFloat(process.env.W_ALL || '30'), once: parseFloat(process.env.W_ONCE || '30'), bounce: parseFloat(process.env.W_BOUNCE || '30') };
const CONFIGS = {
  '짧은 판: 쉬기 그대로 (기준)': { game: SHORT },
  '짧은 판: 벼랑 버티기 (자동, 제한 없음)': { game: Object.assign({ edgeHang: true }, SHORT) },
  '짧은 판: 벼랑 버티기 (자동, 6턴까지)': { game: Object.assign({ edgeHang: true, hangUntil: 'shrink' }, SHORT) },
  '짧은 판: 웅크리기 (전부 버팀)': { game: SHORT, opt: { brace: 'all' }, w: 'all' },
  '짧은 판: 웅크리기 (한 번만)': { game: SHORT, opt: { brace: 'once' }, w: 'once' },
  '짧은 판: 웅크리기 (튕겨냄)': { game: SHORT, opt: { brace: 'all', bounce: true }, w: 'bounce' },
  '61칸만: 쉬기 그대로': { game: { size: 4 } },
  '61칸만: 웅크리기 (전부 버팀)': { game: { size: 4 }, opt: { brace: 'all' }, w: 'all' },
  '61칸만: 웅크리기 (튕겨냄)': { game: { size: 4 }, opt: { brace: 'all', bounce: true }, w: 'bounce' },
  '37칸: 쉬기 그대로 (손패 보는 봇)': { game: SHORT, opt: { handAware: true }, hv: true },
  '37칸: 웅크리기, 버리기 없음 (손패 보는 봇, 전부 버팀)': { game: SHORT, opt: { brace: 'all', handAware: true }, w: 'all', hv: true },
  '61칸: 쉬기 그대로 (손패 보는 봇)': { game: { size: 4 }, opt: { handAware: true }, hv: true },
  '37칸: 벼랑 버티기 자동 6턴까지 (손패 보는 봇)': { game: Object.assign({ edgeHang: true, hangUntil: 'shrink' }, SHORT), opt: { handAware: true }, hv: true },
  '37칸: 벼랑 버티기 자동 제한 없음 (손패 보는 봇)': { game: Object.assign({ edgeHang: true }, SHORT), opt: { handAware: true }, hv: true },
  '37칸: 쉬기 + 버리기 (손패 보는 봇)': { game: SHORT, opt: { passCycle: true, handAware: true }, hv: true },
  '37칸: 웅크리기 + 버리기 (전부 버팀)': { game: SHORT, opt: { brace: 'all', cycle: true, handAware: true }, w: 'all', hv: true },
  '37칸: 웅크리기 + 버리기 (튕겨냄)': { game: SHORT, opt: { brace: 'all', bounce: true, cycle: true, handAware: true }, w: 'bounce', hv: true },
  '61칸: 쉬기 + 버리기 (손패 보는 봇)': { game: { size: 4 }, opt: { passCycle: true, handAware: true }, hv: true },
  '61칸: 웅크리기 + 버리기 (전부 버팀)': { game: { size: 4 }, opt: { brace: 'all', cycle: true, handAware: true }, w: 'all', hv: true },
  '61칸: 웅크리기 + 버리기 (튕겨냄)': { game: { size: 4 }, opt: { brace: 'all', bounce: true, cycle: true, handAware: true }, w: 'bounce', hv: true },
  '중간 판: 벼랑 버티기 6턴까지 (지금)': { game: Object.assign({ edgeHang: true, hangUntil: 'shrink' }, MID) },
  '중간 판: 버티기 없음': { game: MID },
  '중간 판: 웅크리기 (전부 버팀)': { game: MID, opt: { brace: 'all' }, w: 'all' },
  '중간 판: 웅크리기 (튕겨냄)': { game: MID, opt: { brace: 'all', bounce: true }, w: 'bounce' },
  '합친 중간 판: 벼랑 버티기 6턴까지 + 웅크리기 (전부 버팀)': { game: Object.assign({ edgeHang: true, hangUntil: 'shrink' }, MID), opt: { brace: 'all' }, w: 'all' },
  '합친 중간 판: 벼랑 버티기 6턴까지 + 웅크리기 (튕겨냄)': { game: Object.assign({ edgeHang: true, hangUntil: 'shrink' }, MID), opt: { brace: 'all', bounce: true }, w: 'bounce' },
  '긴 판: 벼랑 버티기 (지금)': { game: Object.assign({ edgeHang: true }, LONG) },
  '긴 판: 버티기 없음': { game: LONG },
  '긴 판: 웅크리기 (전부 버팀)': { game: LONG, opt: { brace: 'all' }, w: 'all' },
  '긴 판: 웅크리기 (튕겨냄)': { game: LONG, opt: { brace: 'all', bounce: true }, w: 'bounce' },
};
const names = Object.keys(CONFIGS).filter(n => !only || n.indexOf(only) >= 0);

if (mode === 'threat') {
  // 지금 규칙에서 "밀려 빠질 위협"이 얼마나 자주 있고, 있을 때 실제로 얼마나 빠지나
  for (const [nm, game] of [['짧은 판', SHORT], ['중간 판(버티기 없음)', MID], ['긴 판(버티기 없음)', LONG]]) {
    const Core = build({}), B = { bot: { style: 'base' } }; let a = 0, b = 0, c = 0, d = 0, pk = 0;
    for (let g = 0; g < N; g++) { const r = play(Core, game, [B.bot, B.bot, B.bot, B.bot], seed(g)); a += r.st.thrTurns; b += r.st.thrDeaths; c += r.st.noThrTurns; d += r.st.noThrDeaths; pk += r.st.falls.push || 0; }
    console.log(nm + ' (' + N + '판): 한 펭귄의 한 턴 가운데 위협이 있던 턴 ' + pct(a, a + c) + '. 위협이 있던 턴에 그 턴 안에 밀려 빠진 비율 ' + pct(b, a) + ', 없던 턴에 ' + pct(d, c) + '. 밀려 빠진 ' + pk + '번 가운데 위협이 미리 보였던 것 ' + pct(b, b + d));
  }
} else if (mode === 'pick') {
  // 웅크리는 봇 둘 대 절대 안 웅크리는 봇 둘. braceW마다 점수 1등 비율(25%가 기준)
  for (const [nm, opt] of [['전부 버팀', { brace: 'all' }], ['한 번만', { brace: 'once' }], ['튕겨냄', { brace: 'all', bounce: true }]]) {
    if (only && nm.indexOf(only) < 0) continue;
    const Core = build(opt);
    console.log('\n== 짧은 판, 웅크리기 ' + nm + ' (' + N + '판씩)');
    for (const W of [8, 15, 30, 60, 120, 1000]) {
      for (const [onm, opp] of [['안 웅크리는 보통 봇', { style: 'base', tag: 'B' }], ['밀치기를 아예 안 쓰는 봇', { style: 'base', allow: { move: 1, break: 1, cut: 1 }, tag: 'B' }]]) {
        const A = { style: 'base', braceW: W, tag: 'A' }, w = { A: 0, B: 0 }, f = { A: 0, B: 0 }, l = { A: 0, B: 0 }; let br = 0, hit = 0, sv = 0, turnsA = 0;
        for (let g = 0; g < N; g++) { const seats = rot([A, opp, A, opp], g), r = play(Core, SHORT, seats, seed(g)); w[seats[r.win].tag]++; l[seats[r.last].tag]++; seats.forEach((x, i) => { f[x.tag] += r.fish[i]; }); br += r.st.braces; hit += r.st.braceHit; sv += r.st.braceSave; }
        console.log('  braceW ' + String(W).padEnd(4) + ' 대 ' + onm + ': 점수 1등 ' + pct(w.A, 2 * N) + ' 대 ' + pct(w.B, 2 * N) + ', 끝까지 남음 ' + pct(l.A, 2 * N) + ' 대 ' + pct(l.B, 2 * N) + ', 물고기 ' + (f.A / (2 * N)).toFixed(1) + ' 대 ' + (f.B / (2 * N)).toFixed(1) + ', 웅크린 횟수 한 사람 판당 ' + (br / (2 * N)).toFixed(2) + ' (밀치기를 실제로 막음 ' + pct(hit, br) + ', 빠질 것을 막음 ' + pct(sv, br) + ')');
      }
    }
  }
} else if (mode === 'shape') {
  for (const name of names) {
    const cfg = CONFIGS[name], Core = build(cfg.opt), W = cfg.w ? BESTW[cfg.w] : 0, bot = { style: 'base', braceW: W, readP: cfg.w ? READP : 0, handV: cfg.hv ? HANDV : 0 };
    const T = [], F = [], causes = {}, acts = {}, BIG = []; const LUCK = []; let bNo = 0, bTiles = 0, pDisc = 0, pTiles = 0, thrT = 0, thrB = 0, thrP = 0, col = 0, colCells = 0, wait = 0, fish = 0, hang = 0, br = 0, hit = 0, sv = 0, tryN = 0, blk = 0, bk = 0, last = 0, unf = 0;
    for (let g = 0; g < N; g++) {
      const r = play(Core, cfg.game, [bot, bot, bot, bot], seed(g));
      T.push(r.turns); F.push(r.st.firstOut || r.turns); col += r.st.collapses; colCells += r.st.collapseCells; wait += r.wait; fish += mean(r.fish); hang += r.st.hangs;
      br += r.st.braces; hit += r.st.braceHit; sv += r.st.braceSave; tryN += r.st.pushTry; blk += r.st.pushBlocked; bk += r.st.bounceKill; if (r.last === r.win) last++; if (r.unfinished) unf++;
      BIG.push(Math.max.apply(null, r.st.big)); thrT += r.st.thrTurns; thrB += r.st.thrBrace; thrP += r.st.thrPushed; bNo += r.st.braceNoThr; bTiles += r.st.braceTiles; pDisc += r.st.passDisc; pTiles += r.st.passTiles; r.cutShare.forEach((c, i) => LUCK.push({ c, win: r.win === i ? 1 : 0 }));
      for (const c in r.st.falls) causes[c] = (causes[c] || 0) + r.st.falls[c];
      for (const k in r.st.acts) acts[k] = (acts[k] || 0) + r.st.acts[k];
    }
    const tot = Object.values(causes).reduce((a, b) => a + b, 0), at = Object.values(acts).reduce((a, b) => a + b, 0), cz = k => pct(causes[k] || 0, tot);
    console.log('\n== ' + name + '  (보통 봇 넷, ' + N + '판' + (cfg.w ? ', braceW ' + W : '') + ')');
    console.log('  판 길이: 중앙 ' + q(T, .5) + '턴, 평균 ' + mean(T).toFixed(1) + ', 첫 탈락 중앙 ' + q(F, .5) + '턴, 구경 ' + pct(wait, N) + (unf ? ', 안 끝난 판 ' + unf : ''));
    console.log('  연쇄 붕괴: 판당 ' + (col / N).toFixed(2) + '번, 한 번에 ' + (col ? colCells / col : 0).toFixed(1) + '칸.  한 사람 물고기 ' + (fish / N).toFixed(1) + ', 가장 큰 붕괴 평균 ' + mean(BIG).toFixed(1));
    console.log('  빠진 원인: 밀려서 ' + cz('push') + ', 붕괴 ' + cz('collapse') + ', 발밑의 금 ' + cz('crack') + ', 헛디딤 ' + cz('slip') + ', 가장자리 ' + cz('shrink') + '.  밀려서 빠진 펭귄 판당 ' + ((causes.push || 0) / N).toFixed(2) + (bk ? ' (그중 튕겨 나가 빠진 것 ' + (bk / N).toFixed(2) + ')' : '') + (hang ? ', 벼랑에서 버틴 횟수 판당 ' + (hang / N).toFixed(2) : ''));
    console.log('  행동: 이동 ' + pct(acts.move || 0, at) + ', 깨기 ' + pct(acts.break || 0, at) + ', 밀치기 ' + pct(acts.slide || 0, at) + ', 절단 ' + pct(acts.cut || 0, at) + ', 웅크리기 ' + pct(acts.brace || 0, at) + ', 쉬기 ' + pct(acts.pass || 0, at));
    console.log('  밀치기가 펭귄에 닿은 횟수 판당 ' + (tryN / N).toFixed(2) + (cfg.w ? ', 그중 웅크리기에 막힌 것 ' + pct(blk, tryN) + '.  웅크린 횟수 판당 ' + (br / N).toFixed(2) + ' (밀치기를 실제로 막음 ' + pct(hit, br) + ', 빠질 것을 막음 ' + pct(sv, br) + ', 헛 웅크리기 ' + pct(br - hit, br) + ')' : ''));
    { const v = LUCK.slice().sort((a, b) => a.c - b.c), n = v.length, part = i => v.slice(Math.floor(n * i / 3), Math.floor(n * (i + 1) / 3)), wr = a => a.filter(x => x.win).length / a.length;
      console.log('  세트가 손에 있던 턴의 비율 평균 ' + pct(mean(LUCK.map(x => x.c)), 1) + '.  세트 운: 적은 1/3 ' + pct(wr(part(0)), 1) + ', 많은 1/3 ' + pct(wr(part(2)), 1) + ' (격차 ' + (100 * (wr(part(2)) - wr(part(0)))).toFixed(1) + '점)' + (cfg.opt && cfg.opt.cycle ? '.  웅크리기 가운데 위협 없이 낸 것 ' + pct(bNo, br) + ', 웅크릴 때 버린 장수 평균 ' + (br ? bTiles / br : 0).toFixed(2) : '') + (pDisc ? '.  버리는 쉬기 판당 ' + (pDisc / N).toFixed(2) + '번, 평균 ' + (pTiles / pDisc).toFixed(2) + '장' : '')); }
    console.log('  이긴 펭귄이 끝까지 남은 펭귄인 판 ' + pct(last, N) + '.  판 길이 90% ' + q(T, .9) + '턴, 가장 긴 판 ' + q(T, 1) + '턴' + (cfg.w ? '.  위협이 있던 턴에 웅크린 비율 ' + pct(thrB, thrT) + ', 그 턴에 실제로 밀치기가 온 비율 ' + pct(thrP, thrT) + (READP ? ' (readP ' + READP + ')' : '') : ''));
  }
} else if (mode === 'skill') {
  // 보통 봇 둘 대 판단이 많이 흐린 봇 둘. 넷 다 같은 braceW
  for (const name of names) {
    const cfg = CONFIGS[name], Core = build(cfg.opt), W = cfg.w ? BESTW[cfg.w] : 0;
    const RP = cfg.w ? READP : 0, HV = cfg.hv ? HANDV : 0, A = { style: 'base', braceW: W, readP: RP, handV: HV, tag: 'A' }, B = { style: 'sloppy', braceW: W, readP: RP, handV: HV, tag: 'B' }, w = { A: 0, B: 0 };
    for (let g = 0; g < N; g++) { const seats = rot([A, B, A, B], g), r = play(Core, cfg.game, seats, seed(g)); w[seats[r.win].tag]++; }
    console.log(name + ' (' + N + '판): 보통 ' + pct(w.A, 2 * N) + ' 대 흐린 ' + pct(w.B, 2 * N) + ', 실력 차이 ' + (100 * (w.A - w.B) / (2 * N)).toFixed(1) + '점');
  }
}

if (mode === 'read') {
  // 서로 읽는 봇. 막는 쪽은 "위협이 있을 때 실제로 밀치기가 오는 비율"만큼, 미는 쪽은 "위협을 본 펭귄이 웅크리는 비율"만큼 값을 조정한다.
  // 한 바퀴 돌린 값으로 다음 바퀴의 braceW와 readP를 정한다. D는 braceW 60이 밀치기 비율 0.545에 맞도록 잡은 값이다.
  const D = parseFloat(process.env.D || '110'), ROUNDS = parseInt(process.env.ROUNDS || '6', 10);
  for (const [nm, opt, game] of [['37칸, 전부 버팀', { brace: 'all' }, SHORT], ['37칸, 튕겨냄', { brace: 'all', bounce: true }, SHORT], ['61칸, 전부 버팀', { brace: 'all' }, { size: 4 }], ['61칸, 튕겨냄', { brace: 'all', bounce: true }, { size: 4 }]]) {
    if (only && nm.indexOf(only) < 0) continue;
    const CY = process.env.CYCLE === '1';
    const Core = build(CY ? Object.assign({ cycle: true, handAware: true }, opt) : opt); let W = 60, RP = 0;
    console.log('\n== 서로 읽는 봇: ' + nm + (CY ? ' + 버리기 (handV ' + HANDV + ')' : '') + ' (' + N + '판씩, D ' + D + ')');
    for (let k = 0; k < ROUNDS; k++) {
      const bot = { style: 'base', braceW: W, readP: RP, handV: CY ? HANDV : 0 }, T = []; let tT = 0, tB = 0, tP = 0, push = 0, bk = 0, br = 0, hit = 0, tryN = 0, blk = 0, wait = 0, fish = 0, slide = 0, acts = 0;
      for (let g = 0; g < N; g++) { const r = play(Core, game, [bot, bot, bot, bot], seed(g)); T.push(r.turns); tT += r.st.thrTurns; tB += r.st.thrBrace; tP += r.st.thrPushed; push += r.st.falls.push || 0; bk += r.st.bounceKill; br += r.st.braces; hit += r.st.braceHit; tryN += r.st.pushTry; blk += r.st.pushBlocked; wait += r.wait; fish += mean(r.fish); slide += r.st.acts.slide || 0; acts += Object.values(r.st.acts).reduce((a, b) => a + b, 0); }
      console.log('  ' + (k + 1) + '바퀴 (braceW ' + W.toFixed(0) + ', readP ' + RP.toFixed(2) + '): 위협 턴에 웅크림 ' + pct(tB, tT) + ', 위협 턴에 밀치기가 옴 ' + pct(tP, tT) + ' | 판 길이 평균 ' + mean(T).toFixed(1) + ', 구경 ' + pct(wait, N) + ', 밀어 빠뜨림 판당 ' + (push / N).toFixed(2) + (bk ? ' (튕겨 빠짐 ' + (bk / N).toFixed(2) + ')' : '') + ', 닿은 밀치기 판당 ' + (tryN / N).toFixed(2) + ' (막힘 ' + pct(blk, tryN) + '), 웅크림 판당 ' + (br / N).toFixed(2) + ' (헛 ' + pct(br - hit, br) + '), 밀치기 행동 ' + pct(slide, acts) + ', 물고기 ' + (fish / N).toFixed(1));
      W = D * (tT ? tP / tT : 0); RP = tT ? tB / tT : 0;
    }
  }
} else if (mode === 'turtle') {
  // 매 턴 웅크리기만 하는 봇 하나 대 보통 봇 셋(braceW는 BESTW, readP는 환경 변수)
  for (const [nm, opt, game] of [['37칸, 전부 버팀', { brace: 'all' }, SHORT], ['37칸, 튕겨냄', { brace: 'all', bounce: true }, SHORT], ['61칸, 전부 버팀', { brace: 'all' }, { size: 4 }]]) {
    const Core = build(opt), Tt = { style: 'base', braceW: 1, turtle: true, tag: 'T' }, B = { style: 'base', braceW: BESTW.all, readP: READP, tag: 'B' }, w = { T: 0, B: 0 }, l = { T: 0, B: 0 }, f = { T: 0, B: 0 }, T = [];
    for (let g = 0; g < N; g++) { const seats = rot([Tt, B, B, B], g), r = play(Core, game, seats, seed(g)); w[seats[r.win].tag]++; l[seats[r.last].tag]++; seats.forEach((x, i) => { f[x.tag] += r.fish[i]; }); T.push(r.turns); }
    console.log(nm + ' (' + N + '판): 늘 웅크리는 봇 하나 대 보통 셋. 점수 1등 ' + pct(w.T, N) + ' 대 ' + pct(w.B, 3 * N) + ', 끝까지 남음 ' + pct(l.T, N) + ' 대 ' + pct(l.B, 3 * N) + ', 물고기 ' + (f.T / N).toFixed(1) + ' 대 ' + (f.B / (3 * N)).toFixed(1) + ', 판 길이 평균 ' + mean(T).toFixed(1));
  }
}

if (mode === 'pickhand') {
  // 손패 보는 봇 둘(handV) 대 손패를 안 보는 봇 둘. 넷 다 웅크리기는 같은 값으로 쓴다. 규칙: 37칸, 웅크리기 + 버리기
  for (const [nm, opt, wk] of [['전부 버팀', { brace: 'all', cycle: true, handAware: true }, 'all'], ['쉬기 + 버리기(웅크리기 없음)', { passCycle: true, handAware: true }, null]]) {
    const Core = build(opt);
    console.log('\n== 37칸, ' + nm + ' (' + N + '판씩)');
    for (const HV of [10, 20, 40, 80, 160]) {
      const W = wk ? BESTW[wk] : 0, RP = wk ? READP : 0, A = { style: 'base', braceW: W, readP: RP, handV: HV, tag: 'A' }, B = { style: 'base', braceW: W, readP: RP, handV: 0, tag: 'B' }, w = { A: 0, B: 0 }, f = { A: 0, B: 0 }, l = { A: 0, B: 0 }, cs = { A: 0, B: 0 };
      for (let g = 0; g < N; g++) { const seats = rot([A, B, A, B], g), r = play(Core, SHORT, seats, seed(g)); w[seats[r.win].tag]++; l[seats[r.last].tag]++; seats.forEach((x, i) => { f[x.tag] += r.fish[i]; cs[x.tag] += r.cutShare[i]; }); }
      console.log('  handV ' + String(HV).padEnd(4) + ': 점수 1등 ' + pct(w.A, 2 * N) + ' 대 ' + pct(w.B, 2 * N) + ', 끝까지 남음 ' + pct(l.A, 2 * N) + ' 대 ' + pct(l.B, 2 * N) + ', 물고기 ' + (f.A / (2 * N)).toFixed(1) + ' 대 ' + (f.B / (2 * N)).toFixed(1) + ', 세트가 손에 있던 턴 ' + pct(cs.A, 2 * N) + ' 대 ' + pct(cs.B, 2 * N));
    }
  }
}
