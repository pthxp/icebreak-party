# 손패 5장에서 각 조합이 나올 확률 (몬테카를로)
import random, itertools, sys
random.seed(7)
def analyze(hand):
    jok = sum(1 for t in hand if t == "J")
    tiles = [t for t in hand if t != "J"]
    by_color = {}
    for c, n in tiles: by_color.setdefault(c, set()).add(n)
    run = 0
    for c, ns in by_color.items():
        for n in ns:
            L = 1
            while n + L in ns: L += 1
            run = max(run, L)
    by_num = {}
    for c, n in tiles: by_num.setdefault(n, set()).add(c)
    setmax = max((len(v) for v in by_num.values()), default=0)
    pair = len(tiles) != len(set(tiles))
    return jok, run, setmax, pair
def sim(colors, nums, copies, jokers, hand, N=200000):
    deck = [(c, n) for c in range(colors) for n in range(1, nums + 1)] * copies + ["J"] * jokers
    r = dict(j=0, run2=0, run3=0, set3=0, pair=0, nothing=0, only_single=0)
    for _ in range(N):
        h = random.sample(deck, hand)
        jok, run, sm, pair = analyze(h)
        r["j"] += jok > 0; r["run2"] += run >= 2; r["run3"] += run >= 3; r["set3"] += sm >= 3; r["pair"] += pair
        r["only_single"] += (run < 2 and sm < 3)           # 초안 규칙: 런/세트 없음 → 단일만 가능
        r["nothing"] += (run < 2 and sm < 3 and not pair)  # 페어를 넣어도 콤보 없음
    return {k: round(100 * v / N, 1) for k, v in r.items()}, len(deck)
print("colors nums copies jokers hand | deck | joker run2+ run3 set3 pair | 콤보없음(초안) 콤보없음(페어포함)")
for cfg in [(3,5,2,2,5),(3,5,3,2,5),(3,5,4,2,5),(3,5,4,4,5),(3,5,3,2,6),(3,7,3,2,5),(3,7,3,2,6),(4,5,3,2,5),(3,6,3,3,5)]:
    r, n = sim(*cfg)
    print("%d %d %d %d %d | %3d | %5.1f %5.1f %5.1f %5.1f %5.1f | %5.1f %5.1f" % (*cfg, n, r["j"], r["run2"], r["run3"], r["set3"], r["pair"], r["only_single"], r["nothing"]))
print()
print("필요 타일 수: 인원 x 손패 5 =", {p: p*5 for p in (4,6,8)})
# 조커가 8인 판에서 첫 손패에 누군가에게 들어갈 확률, 한 판(약 9턴) 동안 한 사람이 조커를 한 번이라도 볼 확률
def joker_seen(deck_n, jokers, draws, N=200000):
    c = 0
    for _ in range(N):
        s = random.sample(range(deck_n), draws)
        c += any(x < jokers for x in s)
    return round(100*c/N, 1)
for deck_n, jk in ((47,2),(62,2),(62,4),(64,4)):
    print("덱 %d장, 조커 %d: 첫 손패 5장에 조커 %s%% / 한 판에 14장 볼 때 %s%% / 20장 볼 때 %s%%" % (deck_n, jk, joker_seen(deck_n,jk,5), joker_seen(deck_n,jk,14), joker_seen(deck_n,jk,20)))
