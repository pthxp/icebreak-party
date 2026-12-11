# 세 게임의 "경우의 수" 어림. 실행: python case_counts.py
# 정확히 셀 수 있는 것은 세고, 못 세는 것은 어떤 가정으로 어림했는지 적는다.
import math, random, itertools
random.seed(5)
L = lambda x: math.log10(x)

print("== 루미큐브 (타일 106장: 4색 x 1~13 x 2벌 + 조커 2)")
runs = 4 * sum(14 - n for n in range(3, 14))          # 같은 색 이어진 수 3장 이상
groups = 13 * (math.comb(4, 3) + math.comb(4, 4))     # 같은 숫자, 색이 다른 3~4장
print("  조커 없이 만들 수 있는 묶음의 종류: 런 %d + 그룹 %d = %d" % (runs, groups, runs + groups))
# 첫 손패 14장의 가짓수: 종류 53가지(조커 포함), 종류당 최대 2장
poly = [1]
for _ in range(53):
    new = [0] * (len(poly) + 2)
    for i, c in enumerate(poly):
        for k in range(3): new[i + k] += c
    poly = new
print("  첫 손패 14장의 가짓수: 10^%.1f" % L(poly[14]))
print("  타일 106장을 섞는 순서(같은 타일 구분 안 함): 10^%.0f" % (L(math.factorial(106)) - 53 * L(2)))
# 손패만으로 낼 수 있는 묶음 수 (판 위 타일 재배열은 뺀 하한)
def melds(hand):
    s = set(hand); out = 0
    for c in range(4):
        for a in range(1, 12):
            n = 0
            while (c, a + n) in s: n += 1
            out += max(0, n - 2)          # a에서 시작하는 길이 3..n 런
    for v in range(1, 14):
        k = sum((c, v) in s for c in range(4))
        if k >= 3: out += math.comb(k, 3) + (1 if k == 4 else 0)
    return out
deck = [(c, v) for c in range(4) for v in range(1, 14)] * 2
T = 100000; tot = 0; zero = 0
for _ in range(T):
    m = melds(random.sample(deck, 14)); tot += m; zero += (m == 0)
print("  첫 손패 14장에서 바로 낼 수 있는 묶음(조커 제외): 평균 %.2f가지, 하나도 없는 손패 %.1f%%" % (tot / T, 100.0 * zero / T))
print("  판 위에 묶음이 깔린 뒤에는 그 타일을 풀어 다시 짜는 수가 더해져, 한 턴의 선택지를 정확히 세지 못한다")

print("\n== 펭귄 얼음깨기 (얼음 38칸, 돌림판 4칸: 아무 색/파랑/하양/쉬기)")
print("  얼음이 남은 모양: 2^38 = 10^%.1f" % (38 * L(2)))
print("  얼음을 빼는 순서의 상한: 38! = 10^%.1f (펭귄이 빠지면 끝나므로 실제는 훨씬 작다)" % L(math.factorial(38)))
print("  한 턴의 선택지: 남은 칸 가운데 지정된 색, 많아야 19~38가지. 실제 결과는 손힘과 얼음의 물림이 정한다")

print("\n== 우리 게임 (얼음 37칸, 펭귄 4, 타일 47장, 손패 5)")
ice = 36 * L(2); pos = L(37 * 36 * 35 * 34)
print("  얼음이 남은 모양: 2^36 = 10^%.1f (코어 제외), 펭귄 넷의 자리: 10^%.1f" % (ice, pos))
poly = [1]
for i in range(16):
    cap = 3 if i < 15 else 2            # 15종 x 3장 + 조커 2장
    new = [0] * (len(poly) + cap)
    for j, c in enumerate(poly):
        for k in range(cap + 1): new[j + k] += c
    poly = new
print("  손패 5장의 가짓수: %d (한 사람), 넷이면 대략 10^%.1f" % (poly[5], 4 * L(poly[5])))
print("  판 상태의 어림(얼음 x 자리 x 손패, 금·코어 내구도·덱 순서 제외): 10^%.0f" % (ice + pos + 4 * L(poly[5])))
