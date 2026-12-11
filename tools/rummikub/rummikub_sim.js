'use strict';
// 루미큐브 봇 대전 시뮬레이터.
// 사용: node rummikub_sim.js <전략 문자열> <조커 수 0|2> <판 수> <씨앗> <출력 csv>
//   전략 문자열은 자리 수만큼의 글자다. 예: CCCC, GGGG, CCGG, CCHH, CC
//   C = 판 전체를 다시 짜서 가장 많이 내는 봇, 조커는 일반 타일을 더 낼 수 있을 때만 씀
//   G = 같은 봇인데 조커도 낼 수 있으면 바로 냄
//   H = 판 위 타일을 건드리지 않고 손에서 새 묶음만 내는 봇
//   N, M = C와 같지만 턴의 50%, 25%에서는 H처럼 판을 못 읽는 봇 (실력 차이 비교용)
// 판 위 타일은 묶음의 목록이 아니라 타일 더미로만 기억한다. 표준 규칙은 판 전체를
// 자유롭게 다시 짤 수 있으므로 "더미 전체를 유효한 묶음으로 나눌 수 있는가"만 맞으면 된다.
// 최적 수는 van Rijn, Takes, Vis (2016)의 숫자별 동적 계획법으로 찾는다.

const NS = 30000; // 런 상태 10^4 x 쓴 조커 수 3
const POW = [1, 10, 100, 1000];
const P3 = [1, 3, 9, 27];

// 한 색에서 진행 중인 런 두 개의 길이 쌍 (0..3, 3은 3 이상)
const PAIRS = [];
const PIDX = [];
for (let a = 0; a <= 3; a++) { PIDX.push([]); }
for (let a = 0; a <= 3; a++) for (let b = a; b <= 3; b++) {
  PIDX[a][b] = PAIRS.length; PIDX[b][a] = PAIRS.length; PAIRS.push([a, b]);
}
const inc = x => (x >= 3 ? 3 : x + 1);
const fin = x => x === 0 || x === 3;
// TR[p*3+t] = 이 숫자에서 타일 t장이 런에 들어갈 때 가능한 다음 쌍들
const TR = [];
for (let p = 0; p < 10; p++) {
  const [a, b] = PAIRS[p];
  const t0 = []; if (fin(a) && fin(b)) t0.push(PIDX[0][0]);
  const t1 = [];
  if (fin(b)) t1.push(PIDX[inc(a)][0]);
  if (fin(a)) { const x = PIDX[inc(b)][0]; if (!t1.includes(x)) t1.push(x); }
  const t2 = [PIDX[inc(a)][inc(b)]];
  TR.push(Int32Array.from(t0), Int32Array.from(t1), Int32Array.from(t2));
}
const OKT = new Uint8Array(10000);
for (let s = 0; s < 10000; s++) {
  let ok = 1, x = s;
  for (let c = 0; c < 4; c++) { const p = x % 10; x = (x / 10) | 0; const [a, b] = PAIRS[p]; if (!fin(a) || !fin(b)) ok = 0; }
  OKT[s] = ok;
}
// GV[q*3+j] = 색별 q장(0..2)과 조커 j장을 그룹들로 남김없이 나눌 수 있는가
const GV = new Uint8Array(81 * 3);
(function () {
  const memo = new Map();
  function can(q, j) {
    if (q[0] + q[1] + q[2] + q[3] === 0) return j === 0;
    const key = q.join('') + j;
    if (memo.has(key)) return memo.get(key);
    let res = false;
    for (let m = 1; m < 16 && !res; m++) {
      let n = 0, ok = true;
      for (let c = 0; c < 4; c++) if (m >> c & 1) { n++; if (q[c] === 0) ok = false; }
      if (!ok) continue;
      for (let k = 0; k <= j && !res; k++) {
        if (n + k !== 3 && n + k !== 4) continue;
        const q2 = q.slice();
        for (let c = 0; c < 4; c++) if (m >> c & 1) q2[c]--;
        if (can(q2, j - k)) res = true;
      }
    }
    memo.set(key, res);
    return res;
  }
  for (let qi = 0; qi < 81; qi++) {
    const q = [qi % 3, ((qi / 3) | 0) % 3, ((qi / 9) | 0) % 3, ((qi / 27) | 0) % 3];
    for (let j = 0; j < 3; j++) GV[qi * 3 + j] = can(q, j) ? 1 : 0;
  }
})();

function mkBuf() {
  return { val: new Int32Array(NS), st: new Int32Array(NS), list: new Int32Array(NS), n: 0, cur: 0, org: new Int32Array(NS), usd: new Uint8Array(NS) };
}
const B0 = mkBuf(), B1 = mkBuf(), TMP = [mkBuf(), mkBuf(), mkBuf()];
const PREV = new Int32Array(14 * NS);
const USEDP = new Uint8Array(14 * NS);
const RES_USED = new Uint8Array(56); // 마지막 solve가 쓴 타일 수 (색*14+숫자)
const ZERO = new Uint8Array(56);
let solveCalls = 0;

// T: 판 위 타일 수, H: 손 타일 수, TJ: 판 위 조커, HJ: 쓸 수 있는 손 조커
// 점수 = 일반 타일마다 wA + wB*숫자, 조커마다 wJ + wJD*(대신하는 숫자). 판 위 타일은 모두 써야 한다.
// 돌려주는 값: 최고 점수(불가능하면 -1e9). RES_USED와 solve.jUsed에 쓴 타일이 남는다.
function solve(T, H, TJ, HJ, wA, wB, wJ, wJD) {
  solveCalls++;
  const J = TJ + HJ;
  let cur = B0, out = B1;
  cur.cur++; cur.n = 0;
  cur.st[0] = cur.cur; cur.list[cur.n++] = 0; cur.val[0] = 0;
  const av = [0, 0, 0, 0], tm = [0, 0, 0, 0], q = [0, 0, 0, 0];
  for (let v = 1; v <= 13; v++) {
    out.cur++; out.n = 0;
    for (let c = 0; c < 4; c++) { tm[c] = T[c * 14 + v]; av[c] = tm[c] + H[c * 14 + v]; }
    const wr = wA + wB * v, wj = wJ + wJD * v;
    for (q[0] = 0; q[0] <= av[0]; q[0]++) for (q[1] = 0; q[1] <= av[1]; q[1]++)
      for (q[2] = 0; q[2] <= av[2]; q[2]++) for (q[3] = 0; q[3] <= av[3]; q[3]++) {
        const qi = q[0] + 3 * q[1] + 9 * q[2] + 27 * q[3];
        const nq = q[0] + q[1] + q[2] + q[3];
        for (let jg = 0; jg <= J; jg++) {
          if (!GV[qi * 3 + jg]) continue;
          const gscore = nq * wr + jg * wj;
          let src = cur;
          for (let c = 0; c < 4; c++) {
            const dst = c === 3 ? out : TMP[c];
            if (c < 3) { dst.cur++; dst.n = 0; }
            const qc = q[c];
            const rmin = tm[c] - qc > 0 ? tm[c] - qc : 0, rmax = av[c] - qc;
            const pw = POW[c], uadd = P3[c];
            const sl = src.list, sn = src.n, sv = src.val, so = src.org, su = src.usd;
            const dstamp = dst.cur, dst_st = dst.st, dv = dst.val, dorg = dst.org, dusd = dst.usd, dl = dst.list;
            for (let i = 0; i < sn; i++) {
              let idx = sl[i];
              let score, org, usd;
              if (c === 0) {
                if (((idx / 10000) | 0) + jg > J) continue;
                score = sv[idx] + gscore; org = idx; usd = 0; idx += jg * 10000;
              } else { score = sv[idx]; org = so[idx]; usd = su[idx]; }
              const ju = (idx / 10000) | 0;
              const p = ((idx % 10000) / pw | 0) % 10;
              for (let r = rmin; r <= rmax; r++) {
                const jrMax = (2 - r) < (J - ju) ? (2 - r) : (J - ju);
                for (let jr = 0; jr <= jrMax; jr++) {
                  const trs = TR[p * 3 + r + jr];
                  const sc = score + r * wr + jr * wj;
                  const u2 = usd + (r + qc) * uadd;
                  for (let k = 0; k < trs.length; k++) {
                    const nidx = idx + (trs[k] - p) * pw + jr * 10000;
                    if (dst_st[nidx] !== dstamp) {
                      dst_st[nidx] = dstamp; dl[dst.n++] = nidx; dv[nidx] = sc; dorg[nidx] = org; dusd[nidx] = u2;
                    } else if (sc > dv[nidx]) { dv[nidx] = sc; dorg[nidx] = org; dusd[nidx] = u2; }
                  }
                }
              }
            }
            src = dst;
            if (c < 3 && dst.n === 0) break;
          }
        }
      }
    const base = v * NS;
    for (let i = 0; i < out.n; i++) { const idx = out.list[i]; PREV[base + idx] = out.org[idx]; USEDP[base + idx] = out.usd[idx]; }
    const t = cur; cur = out; out = t;
    if (cur.n === 0) return -1e9;
  }
  let best = -1e9, bi = -1;
  for (let i = 0; i < cur.n; i++) {
    const idx = cur.list[i];
    if (((idx / 10000) | 0) < TJ) continue;
    if (!OKT[idx % 10000]) continue;
    if (cur.val[idx] > best) { best = cur.val[idx]; bi = idx; }
  }
  if (bi < 0) return -1e9;
  solve.jUsed = (bi / 10000) | 0;
  let idx = bi;
  for (let v = 13; v >= 1; v--) {
    const u = USEDP[v * NS + idx];
    RES_USED[v] = u % 3; RES_USED[14 + v] = ((u / 3) | 0) % 3; RES_USED[28 + v] = ((u / 9) | 0) % 3; RES_USED[42 + v] = ((u / 27) | 0) % 3;
    idx = PREV[v * NS + idx];
  }
  return best;
}
solve.jUsed = 0;

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const JOKER = 255;
function makeDeck(nJokers) {
  const d = [];
  for (let k = 0; k < 2; k++) for (let c = 0; c < 4; c++) for (let v = 1; v <= 13; v++) d.push(c * 14 + v);
  for (let j = 0; j < nJokers; j++) d.push(JOKER);
  return d;
}
function shuffle(a, rng) {
  for (let i = a.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; const t = a[i]; a[i] = a[j]; a[j] = t; }
}

function handFeatures(pl) {
  const H = pl.h, hj = pl.j;
  let s = solve(ZERO, H, 0, hj, 1000, 1, 1000, 1);
  const tilesJ = s < 0 ? 0 : (s / 1000) | 0;
  s = solve(ZERO, H, 0, hj, 0, 1, 0, 1);
  const valJ = s < 0 ? 0 : s;
  let tilesNJ = tilesJ, valNJ = valJ;
  if (hj > 0) {
    s = solve(ZERO, H, 0, 0, 1000, 1, 0, 0); tilesNJ = (s / 1000) | 0;
    s = solve(ZERO, H, 0, 0, 0, 1, 0, 0); valNJ = s;
  }
  let sumVal = 0, partner = 0;
  for (let c = 0; c < 4; c++) for (let v = 1; v <= 13; v++) {
    const n = H[c * 14 + v]; if (!n) continue;
    sumVal += n * v;
    let has = false;
    for (let c2 = 0; c2 < 4; c2++) if (c2 !== c && H[c2 * 14 + v]) has = true;
    for (let d = -2; d <= 2; d++) { const v2 = v + d; if (d !== 0 && v2 >= 1 && v2 <= 13 && H[c * 14 + v2]) has = true; }
    if (has) partner += n;
  }
  return { tilesJ, valJ, tilesNJ, valNJ, sumVal, partner };
}

// 첫 등록(30점 이상, 손에서만). 성공하면 RES_USED / solve.jUsed에 낼 타일이 있다.
function tryMeld(pl, conserve) {
  const from = conserve ? 0 : pl.j;
  for (let ja = from; ja <= pl.j; ja++) {
    let s = solve(ZERO, pl.h, 0, ja, 1000, 1, 1000, 1);
    if (s >= 0 && s % 1000 >= 30) return true;
    s = solve(ZERO, pl.h, 0, ja, 0, 1, 0, 1);
    if (s >= 30) return true;
  }
  return false;
}

// 한 판. 돌려주는 값: 자리별 기록
function playGame(rng, strats, nJokers, check) {
  const n = strats.length;
  const deck = makeDeck(nJokers);
  shuffle(deck, rng);
  const players = [];
  for (let i = 0; i < n; i++) {
    const pl = { h: new Uint8Array(56), j: 0, cnt: 0, melded: false, meldTurn: 0, turns: 0, strat: strats[i], win: 0 };
    for (let k = 0; k < 14; k++) { const t = deck.pop(); if (t === JOKER) pl.j++; else pl.h[t]++; pl.cnt++; }
    pl.feat = handFeatures(pl);
    pl.jok0 = pl.j;
    players.push(pl);
  }
  const T = new Uint8Array(56); let TJ = 0;
  let passes = 0, winner = -1, turnCount = 0, stale = 0;
  const applyPlay = (pl, tableBased) => {
    // RES_USED는 tableBased면 판+손에서 쓴 전체, 아니면 손에서 낸 것만
    let played = 0;
    for (let i = 0; i < 56; i++) {
      const d = tableBased ? RES_USED[i] - T[i] : RES_USED[i];
      if (d > 0) { pl.h[i] -= d; T[i] += d; played += d; }
    }
    const dj = tableBased ? solve.jUsed - TJ : solve.jUsed;
    if (dj > 0) { pl.j -= dj; TJ += dj; played += dj; }
    pl.cnt -= played;
    return played;
  };
  for (let cur = 0; ; cur = (cur + 1) % n) {
    const pl = players[cur];
    pl.turns++; turnCount++;
    let played = 0;
    let st = pl.strat;
    if (st === 'N') st = rng() < 0.5 ? 'H' : 'C';       // 두 턴에 한 번은 판을 못 읽는 봇
    else if (st === 'M') st = rng() < 0.25 ? 'H' : 'C'; // 네 턴에 한 번은 판을 못 읽는 봇
    if (!pl.melded) {
      if (tryMeld(pl, st !== 'G')) { played = applyPlay(pl, false); pl.melded = true; pl.meldTurn = pl.turns; }
    } else if (st === 'H') {
      const real = pl.cnt - pl.j;
      let s = solve(ZERO, pl.h, 0, pl.j, 1000, 1, -1, 0);
      let nReal = 0; for (let i = 0; i < 56; i++) nReal += RES_USED[i];
      if (pl.j > 0 && nReal === real) {
        const s2 = solve(ZERO, pl.h, 0, pl.j, 1000, 1, 1000, 0);
        let n2 = 0; for (let i = 0; i < 56; i++) n2 += RES_USED[i];
        if (!(n2 === real && solve.jUsed === pl.j)) s = solve(ZERO, pl.h, 0, pl.j, 1000, 1, -1, 0);
      }
      played = applyPlay(pl, false);
    } else if (st === 'G') {
      solve(T, pl.h, TJ, pl.j, 1000, 1, 1000, 0);
      played = applyPlay(pl, true);
    } else {
      const real = pl.cnt - pl.j;
      solve(T, pl.h, TJ, pl.j, 1000, 1, -1, 0);
      let nReal = 0; for (let i = 0; i < 56; i++) nReal += RES_USED[i] - T[i];
      if (pl.j > 0 && nReal === real) {
        solve(T, pl.h, TJ, pl.j, 1000, 1, 1000, 0);
        let n2 = 0; for (let i = 0; i < 56; i++) n2 += RES_USED[i] - T[i];
        if (!(n2 === real && solve.jUsed - TJ === pl.j)) solve(T, pl.h, TJ, pl.j, 1000, 1, -1, 0);
      }
      played = applyPlay(pl, true);
    }
    if (check && played > 0) {
      if (solve(T, ZERO, TJ, 0, 1, 0, 1, 0) < 0) throw new Error('판이 유효하지 않음');
      let c = 0; for (let i = 0; i < 56; i++) c += pl.h[i];
      if (c + pl.j !== pl.cnt) throw new Error('손패 수 불일치');
    }
    if (pl.cnt === 0) { winner = cur; pl.win = 1; break; }
    if (played > 0) { passes = 0; continue; }
    if (deck.length > 0) {
      const t = deck.pop(); if (t === JOKER) pl.j++; else pl.h[t]++; pl.cnt++;
      passes = 0;
    } else {
      passes++;
      if (passes >= n) { stale = 1; break; }
    }
  }
  if (winner < 0) {
    // 더미가 떨어지고 아무도 못 내면 남은 숫자 합이 가장 낮은 쪽이 이긴다 (조커 30점)
    const sums = players.map(pl => { let s = pl.j * 30; for (let c = 0; c < 4; c++) for (let v = 1; v <= 13; v++) s += pl.h[c * 14 + v] * v; return s; });
    const m = Math.min(...sums);
    const k = sums.filter(x => x === m).length;
    players.forEach((pl, i) => { if (sums[i] === m) pl.win = 1 / k; });
  }
  return { players, turnCount, stale };
}

module.exports = { solve, RES_USED, ZERO, playGame, mulberry32, handFeatures };

if (require.main === module) {
  const [strStr, jokStr, nStr, seedStr, outFile] = process.argv.slice(2);
  const fs = require('fs');
  const nGames = +nStr, seed = +seedStr, nJ = +jokStr;
  const rng = mulberry32(seed);
  const base = strStr.split('');
  const mixed = new Set(base).size > 1;
  const lines = [];
  const t0 = Date.now();
  for (let g = 0; g < nGames; g++) {
    const strats = base.slice();
    if (mixed) shuffle(strats, rng);
    const r = playGame(rng, strats, nJ, false);
    r.players.forEach((pl, seat) => {
      const f = pl.feat;
      lines.push([seed * 1000000 + g, seat, pl.strat, pl.jok0, f.tilesJ, f.valJ, f.tilesNJ, f.valNJ, f.sumVal, f.partner, pl.meldTurn, pl.win.toFixed(3), pl.cnt, r.turnCount, r.stale].join(','));
    });
  }
  fs.writeFileSync(outFile, lines.join('\n') + '\n');
  console.error(`${strStr} j${nJ} seed ${seed}: ${nGames}판 ${((Date.now() - t0) / 1000).toFixed(1)}초, solve ${solveCalls}번`);
}
