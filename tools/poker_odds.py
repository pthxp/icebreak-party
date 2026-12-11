# 작은 타일 덱에서 손패에 포커 족보가 들어 있을 확률 (몬테카를로)
# 실행: python poker_odds.py [시행 수]
# "들어 있다"는 손패 중 일부를 골라 그 족보를 만들 수 있다는 뜻이다.
import random, sys
from collections import Counter

N = int(sys.argv[1]) if len(sys.argv) > 1 else 200000
random.seed(11)

def feats(hand):
    nums = Counter(n for c, n in hand)
    cols = Counter(c for c, n in hand)
    cnt = sorted(nums.values(), reverse=True)
    f = {}
    f['pair'] = cnt[0] >= 2
    f['two_pair'] = len(cnt) > 1 and cnt[0] >= 2 and cnt[1] >= 2
    f['trips'] = cnt[0] >= 3
    f['full'] = len(cnt) > 1 and cnt[0] >= 3 and cnt[1] >= 2
    f['quads'] = cnt[0] >= 4
    ns = sorted(nums)
    def run_len(vals):
        best = cur = 1 if vals else 0
        for a, b in zip(vals, vals[1:]):
            cur = cur + 1 if b == a + 1 else 1
            best = max(best, cur)
        return best
    rl = run_len(ns)
    f['str3'] = rl >= 3; f['str4'] = rl >= 4; f['str5'] = rl >= 5
    mc = max(cols.values())
    f['fl3'] = mc >= 3; f['fl4'] = mc >= 4; f['fl5'] = mc >= 5
    # 같은 색으로 이어진 수 (지금 규칙의 런)
    sf = 0
    for c in cols:
        sf = max(sf, run_len(sorted(set(n for cc, n in hand if cc == c))))
    f['sf2'] = sf >= 2; f['sf3'] = sf >= 3
    f['nothing_poker5'] = not (f['pair'] or f['str5'] or f['fl5'])   # 정통 5장 포커로는 "하이 카드"
    f['nothing_small'] = not (f['pair'] or f['str3'] or f['fl3'])    # 3장 스트레이트·플러시를 허용해도 아무것도 없음
    return f

def deck(colors, nums, copies):
    return [(c, n) for c in range(colors) for n in range(1, nums + 1) for _ in range(copies)]

CASES = [
    ('지금 덱: 3색 x 1~5 x 3장, 손패 5', deck(3, 5, 3), 5),
    ('4색 x 1~5 x 2장, 손패 5', deck(4, 5, 2), 5),
    ('4색 x 1~7 x 2장, 손패 5', deck(4, 7, 2), 5),
    ('4색 x 1~7 x 2장, 손패 7', deck(4, 7, 2), 7),
    ('4색 x 1~13 x 1장 (트럼프), 손패 5', deck(4, 13, 1), 5),
    ('4색 x 1~13 x 1장 (트럼프), 손패 8', deck(4, 13, 1), 8),
]
KEYS = ['pair', 'two_pair', 'trips', 'str3', 'str4', 'str5', 'fl3', 'fl4', 'fl5', 'full', 'quads', 'sf2', 'sf3', 'nothing_poker5', 'nothing_small']
NAMES = {'pair': '페어', 'two_pair': '투페어', 'trips': '트리플', 'str3': '스트레이트3', 'str4': '스트레이트4', 'str5': '스트레이트5',
         'fl3': '플러시3', 'fl4': '플러시4', 'fl5': '플러시5', 'full': '풀하우스', 'quads': '포카드', 'sf2': '같은색 런2', 'sf3': '같은색 런3',
         'nothing_poker5': '5장 포커로는 무족보', 'nothing_small': '3장 족보 허용해도 없음'}
for name, d, h in CASES:
    tot = Counter()
    for _ in range(N):
        f = feats(random.sample(d, h))
        for k in KEYS:
            if f[k]: tot[k] += 1
    print('== ' + name + ' (덱 %d장)' % len(d))
    print('   ' + ', '.join('%s %.1f%%' % (NAMES[k], 100.0 * tot[k] / N) for k in KEYS))
