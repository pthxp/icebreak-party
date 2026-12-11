# 동시 행동 선택(simultaneous action selection)·행동 예약(programming) 보드게임의 설계 원칙

조사 한계 먼저: 이번 조사는 웹 검색·페이지 가져오기 도구만 썼고 호출 횟수가 한계(약 30회)에 닿았다. 디자이너 본인의 글을 원문으로 확인한 것은 Sirlin, Engelstein(트윗), Faidutti(블로그 문장), Calhamer(문장 하나)뿐이다. Garfield, Chvátil, Raimbault, Colt Express 디자이너 인터뷰, Frozen Synapse·HUSTLE 개발자 발언, Ludology 회차, Engelstein & Shalev 책의 논의 본문은 확인하지 못했다. 각 절의 Gaps에 적었다. 기억으로 채우지 않았다.

---

## 1. RoboRally (Richard Garfield): 예약이 남에게 밀려 틀어지는 구조, 우선순위, 개정판

### Takeaway
충돌 해소는 "카드 숫자(초판) 또는 안테나까지 거리(2016 이후)로 정한 순서대로, 한 레지스터씩 차례로" 푸는 구조이고 로봇이 다른 로봇을 밀어낸다. 이 순서 규칙은 확인했지만 Garfield가 "밀려서 틀어짐"을 왜 재미로 봤는지에 대한 본인 발언은 찾지 못했다(미확인).

### Cited Findings
- 초판 규칙: 각자 첫 카드를 동시에 공개하고 "The player with the highest numbered Program card moves first," 이후 내림차순. 동점 처리는 해당 요약에 없음. — [Wikipedia: RoboRally](https://en.wikipedia.org/wiki/RoboRally)
- 로봇 충돌: "If a robot hits another robot, it pushes the second robot in front of it." / "If the robot hits a wall, it cannot proceed." 밀린 로봇이 막혀 있을 때의 처리는 이 요약에 없음(미확인). — [Wikipedia: RoboRally](https://en.wikipedia.org/wiki/RoboRally)
- 입력 방식: 매 턴 9장을 받아 5장을 엎어서 레지스터에 놓음. "When all players but one have chosen their cards, the 30-second sand timer is started." 시간이 끝나면 "the player's cards are chosen at random from the player's hand." — [Wikipedia: RoboRally](https://en.wikipedia.org/wiki/RoboRally)
- 시간 초과 시 남은 레지스터는 무작위로 채움: "players who run out of time have remaining registers filled randomly." — [규칙 요약(lehi-innovation)](https://lehi-innovation.github.io/boardgame-rules/rules/roborally/)
- 개정판: 2005년 Avalon Hill판은 "minor rule revisions and cosmetic changes", 2016년판은 "substantial rules changes making the game incompatible with the previous editions". 개별 덱과 피해 체계가 크게 바뀌었고 우선순위는 "proximity to an antenna token"으로 정해진다. 보드 크기는 12x12에서 10x10이 됐다가, 2023년 Renegade판에서 12x12로 돌아왔고 규칙은 2016판에 가깝다. — [Wikipedia: RoboRally](https://en.wikipedia.org/wiki/RoboRally)
- 2016판 우선순위 문구: "Determined by counting spaces from each robot to the antenna (row-then-column)." / "Ties broken clockwise from an imaginary line extending from the antenna." — [규칙 요약(lehi-innovation)](https://lehi-innovation.github.io/boardgame-rules/rules/roborally/)
- 유머가 어디서 나오는지에 대한 평: James Ernest가 "it is genuinely funny", 웃음은 "comes from the play of the game itself"라고 썼다(Hobby Games: The 100 Best를 위키가 인용한 것, 2차 인용). — [Wikipedia: RoboRally](https://en.wikipedia.org/wiki/RoboRally)
- 같은 위키가 Garfield 본인의 직접 인용은 싣지 않음.

### Inferences
- 초판은 카드 숫자(플레이어가 고른 값)가 우선순위라서 "우선권을 얻으려는 선택"이 예약의 일부였고, 2016판은 위치(안테나 거리)로 바꿔 우선순위를 읽을 수 있는 공개 정보로 만들었다. 이유에 대한 디자이너 설명은 못 찾았으므로 이 해석은 추정이다.
- 우리 게임과 닮은 점: 동시 입력, 타이머, 시간 초과 시 무작위 보충. 다른 점: RoboRally는 5수를 예약하고 우리는 1수라서, "5수 뒤에 엉뚱해지는 억울함"은 구조상 훨씬 작다.

### Gaps
- Garfield가 "밀려서 틀어지는 구조"를 설명한 발언, 2016/2023 개정 이유 설명은 찾지 못했다. 첫 검색에서 Garfield 인터뷰(Opinionated Gamers 2012 등)가 나왔으나 RoboRally의 이 부분을 다룬다는 근거는 없었다(미확인).
- 밀림의 연쇄(chain push)·막힌 경우의 정확한 규칙은 규칙서 원문을 읽지 못했다.

---

## 2. 충돌·순서 규칙 표 (게임별)

### Takeaway
확인된 것은 Diplomacy(동률이면 아무도 못 감), RoboRally(우선순위 순서 + 밀기), Colt Express(놓은 순서대로 푸는 큐)다. 나머지 게임은 규칙서를 확인하지 못했다.

### Cited Findings
- Diplomacy: 명령을 동시에 공개하고 동시에 이동한다. "When orders are revealed, unit movement occurs simultaneously." 같은 지역으로 지원 수가 같은 최고치이면 "If two or more units have the same highest support, a standoff occurs and no units ordered to that region move." (검색 요약 문장이며 규칙서 원문 확인은 못 함. 공식 규칙 PDF는 용량 초과로 못 열었다.) — [Wikipedia: Diplomacy](https://en.wikipedia.org/wiki/Diplomacy_(game)) (검색 결과 요약에서 인용)
- Diplomacy의 박치기와 같은 규칙: 일부러 자기 말 둘을 같은 곳에 보내 막는 "self-bounce"가 전술로 쓰인다(검색 요약, 원문 미확인). — [Ewok Diplomacy](https://ewokdiplomacy.substack.com/p/advanced-diplomacy-maneuvers)
- Calhamer 본인의 규칙 서술 한 줄: "I never intended that a piece actually dislodged by an attacker coming from province A could still stand off" / "That is, however, the rule as written." 즉 standoff(박치기) 규칙의 모서리 사례는 디자이너 의도와 규칙이 어긋났고 1971년판에서 고쳤다(주석은 Calhamer 본문이 아님). — [Tom's Hardware 포럼이 인용한 Calhamer, "A Dozen Years of Diplomacy"](https://forums.tomshardware.com/threads/rule-clarification-by-calhamer-in-his-article.156383/) (원문 URL diplomacy-archive.com/resources/calhamer/dozen.htm은 404)
- Colt Express: 계획 단계에서 공용 더미에 카드를 놓고(앞면 또는 뒷면), "Cards are now resolved from top to bottom (i.e., in the order they were played)." 그리고 "each player must use their action if it is still possible." — [규칙 요약(lehi-innovation)](https://lehi-innovation.github.io/boardgame-rules/rules/colt-express/) (이 페이지 자체가 이벤트 표에 오류가 있다고 경고함). 공식 규칙 PDF 위치: [Ludonaute 2016 EN](https://www.data.ludonaute.fr/Colt_Express/RULES/Colt_Express_Rules_2016_EN.pdf) (텍스트 추출 못 해서 읽지 못함)
- Colt Express: "Move: You must move — you cannot stay in place." / Punch는 "move the targeted bandit to the same floor of an adjacent car". Fire에 대상이 없으면 총알 카드를 지킨다("If no valid target exists, keep your Bullet card."). — [규칙 요약(lehi-innovation)](https://lehi-innovation.github.io/boardgame-rules/rules/colt-express/)
- Junta(Engelstein 이전 위키 문장): "no units are removed until all have had a chance to move." 이동 단계와 전투 단계를 분리해 충돌을 피한다. — [Wikipedia: Simultaneous action selection](https://en.wikipedia.org/wiki/Simultaneous_action_selection)
- 분류: Engelstein & Shalev의 Action Queue 항목은 Batch Queue 예로 Colt Express, Mechs vs. Minions, RoboRally, Space Alert, Twin Tin Bots 등을 든다. — [Building Blocks 본문(vdoc.pub 사본)](https://vdoc.pub/documents/building-blocks-of-tabletop-game-design-an-encyclopedia-of-mechanisms-5l211bfv7ge0)

### Inferences
- 같은 칸 충돌의 처리는 세 갈래다: (a) 동률이면 아무도 못 감(Diplomacy), (b) 우선순위 순서로 한쪽이 먼저 가고 나머지는 밀리거나 막힘(RoboRally), (c) 놓은 순서가 곧 순서(Colt Express, 큐). 우리 "박치기"는 (a)다. (a)는 규칙이 단순하고 동시성에 충실하지만, Diplomacy는 지도 위에 명령 문서가 남아 사후 검증이 가능하다. 우리는 10초 안에 연출로 납득시켜야 한다는 차이가 있다.
- Calhamer가 standoff의 모서리 사례를 의도와 다르게 썼다고 인정한 점은 "박치기가 연쇄(내가 밀려나 못 간 칸을 다른 이가 노리는 경우)로 번질 때 처리 규칙이 가장 위험하다"는 근거로 쓸 수 있다.

### Gaps (확인하지 못한 게임)
- Space Alert, Galaxy Trucker, Mechs vs. Minions, Lords of Xidit / Himalaya, Wings of War, X-Wing(다이얼), Volt, Niagara, Jamaica, Libertalia, Captain Sonar, 5-Minute Dungeon, Frozen Synapse, HUSTLE의 같은 칸·같은 목표 처리는 규칙서를 확인하지 못했다. 표에 넣지 않는다. Diplomacy 공식 규칙 PDF(media.wizards.com 2015)는 파일이 너무 커서 못 읽었다.

---

## 3. Bruno Faidutti: 동시 선택, 블러핑, 혼돈

### Takeaway
Faidutti는 "결정은 적지만 영향이 크고 남의 결정에 크게 좌우되는" 설계를 자기 스타일로 설명하고, Diamant가 확률보다 심리 게임인 이유를 "동시에 결정한다"는 점에서 찾는다. "혼돈 vs 통제" 자체에 대한 에세이는 찾지 못했다.

### Cited Findings
- 자기 스타일: "des décisions peu nombreuses, dont l'impact est important mais dépend fortement des décisions prises par les joueurs rivaux", "de la psychologie, du bluff, des surprises". — [Faidutti, Question de style](https://faidutti.com/blog/blog/2026/03/27/question-de-style-a-question-of-style/)
- 첫 출판작 Baston(1984)이 이미 "un système de programmation simultanée"를 썼고 지금은 그런 게임을 설계할 수 없다고 말했다(원문 정확한 문장은 요약에서 확인, 전문 미확인). — 같은 글
- Diamant 글(영어 부분): Diamant가 "Can't Stop, Cloud 9 or even good old Blackjack"와 다른 점은 결정이 동시라는 것이고, 선택은 "based more ion double guessing opponents than on probabilities"이며 "It's more a game of psychology than of statistics." (원문 오탈자 그대로) — [Faidutti, Diamant](https://faidutti.com/blog/blog/2016/04/11/diamant/)
- "chaotic"은 Faidutti가 Wizardopolis 맥락에서 "great chaotic fun"이라 쓴 곳, Vabanque 글에서 남이 "too basic and chaotic"이라 평했다고 쓴 곳이 있으나, 설계 원칙으로 서술한 글은 아님. — [Faidutti 블로그 태그: bluff](https://faidutti.com/blog/blog/tag/bluff-bluffing/)
- 같은 태그 글 목록에 "Création de jeu et poker / Poker and Game Design"(2013)이 있으나 읽지 않음. — [링크](https://faidutti.com/blog/blog/2013/08/27/creation-de-jeu-et-poker-poker-and-game-design/)

### Inferences
- Faidutti의 기준은 "결과는 규칙으로 정해지고, 남의 결정이 불확실성의 원천"이라는 구조와 맞는다. 단, 이것을 명시한 문장은 확인하지 못했다.

### Gaps
- 사용자가 요청한 "double guessing", "chaos" 에세이 본문은 못 찾았다. 검색 도구가 faidutti.com의 개별 글 검색에 약했다. Poker and Game Design, Citadelles 글은 읽어 볼 가치가 있다(미확인).

---

## 4. Engelstein & Shalev, Building Blocks / Ludology

### Takeaway
책의 항목 정의와 예시 게임은 확인했다. 설계 논의(어떤 조건에서 읽기가 성립하는가)는 본문을 못 읽었다. 대신 Engelstein이 쓴 트윗이 "동시 선택은 무작위에 가깝다"는 관점을 직접 밝힌다.

### Cited Findings
- TRN-09 Simultaneous Action Selection: "Players plan their turn simultaneously and secretly. Then, they reveal their plans at the same time." 논의 일부: "Simultaneous Action Selection can also speed up games and reduce downtime, as players are acting simultaneously." 예: Diplomacy, A Game of Thrones, Incan Gold, Libertalia, Robo Rally. — [Building Blocks(vdoc.pub 사본)](https://vdoc.pub/documents/building-blocks-of-tabletop-game-design-an-encyclopedia-of-mechanisms-5l211bfv7ge0)
- ACT-06 Action Queue: "Players create Action Queues and perform them in sequence." 논의: "at its core, the idea is that players must plan their actions and commit to a specific sequence of execution." Rolling Queue(The Dragon & Flagon 등)와 Batch Queue(Colt Express, Mechs vs. Minions, Robo Rally, Space Alert 등)로 나뉜다. — 같은 출처
- MOV-10 Programmed Movement(제3자 위키의 정리, 책 직접 인용 아님): "Players simultaneously program their movement and then reveal and execute it." Action Queue의 하위 개념이고 "Another lever for the designer is the number of cards to be placed in the queue." 방향 전환 표현이 설계 문제로 언급됨. — [gamesushi 위키](https://gamesushi.github.io/quartz/Movement/Programmed-Movement)
- Engelstein 트윗(2020-02-16): "Simultaneous Action Selection is closer to Randomness than Player Unpredictability in his taxonomy." / "RPS is a random result generator." / "In SAS the best strategy will always be a weighted random selection between the choices." / "Weighted randomness is still randomness." 제안한 이름: "Simultaneous Choice Uncertainty". — [Thread Reader, Geoff Engelstein](https://threadreaderapp.com/thread/1229073131899424768.html)
- 위키 문서가 인용하는 2006년 블로그 글 제목: "Simultaneous Action Selection = Randomness" (Gamer's Mind). 본문은 못 읽음. — [Wikipedia: Simultaneous action selection](https://en.wikipedia.org/wiki/Simultaneous_action_selection)

### Inferences
- Engelstein의 틀에서는 동시 선택의 최적 전략이 "가중 무작위"다. 따라서 보상이 비대칭이어야 읽기·가중이 의미를 갖는다는 Sirlin 주장과 같은 방향이다.

### Gaps
- Ludology 팟캐스트 해당 회차는 찾지 못했다(미확인). 책의 TRN-09/ACT-06/MOV-10 논의 전문(충돌, 시간 압박, 무작위 혼합 평가)은 사본의 일부 구간만 읽었다.

---

## 5. David Sirlin: yomi 층위와 가위바위보 설계

### Takeaway
Sirlin의 핵심은 "승리 보상을 선택지마다 크게 다르게 하고, 그 값을 정확히 비교·계산하기 어렵게 하면" 가위바위보가 읽기 싸움이 된다는 것이다. 이것이 질문 (3)의 가장 직접적인 근거다.

### Cited Findings
- 평범한 가위바위보: "If you literally play a game of rock, paper, scissors, you have very little to go on when you decide which move to use." / "Every option is functionally the same." — [Sirlin, Designing Yomi](https://sirlin.net/articles/designing-yomi)
- 위험·보상 차이: "If you lose to the opponent's rock, it's worse than just losing $10: you also lose the entire game." / "But you can't just play scissors 0% of the time there either; that's predictable and exploitable." — 같은 글
- 보상을 불명확하게: "the payoffs should be extremely difficult to compare or even to compute in the first place." — 같은 글
- 층위: "Or will you go to the next Yomi layer and do the counter to the obvious thing?" — 같은 글
- 읽기가 가능해지는 조건: "Even though the payoffs are unclear, a definite pattern develops in how people tend to play." / "It explains exactly why high level Yomi play always involves reading the opponent" — 같은 글
- 검색 요약이 전하는 같은 글의 문장(직접 확인은 못 함): "The first step to making a rock, paper, scissors mechanic interesting is to have way different payoffs for winning with each option." 10/3/1 예시에서 직관적 혼합 전략이 착취당할 수 있다고 계산한다. — [Sirlin, Designing Yomi](https://sirlin.net/articles/designing-yomi) (검색 결과 요약)
- "Rock, Paper, Scissors in Strategy Games" 글은 리디렉션이 반복돼 열지 못했다. — [링크](https://sirlingames.squarespace.com/articles/rock-paper-scissors-in-strategy-games.html)

### Inferences
- 읽기 싸움이 생기려면 규칙이 (1) 선택지마다 보상·위험이 다르고 (2) 상대가 무엇을 고를지에 대해 "사람다운 패턴"이 생길 만큼 선택이 의미 있으며 (3) 보상 차이가 기억·계산 가능한 수준을 넘지 않아야 한다. 봇이 남을 읽지 않는 점은 (2)의 패턴 형성과 상충하므로, 봇 상대로는 읽기 싸움이 성립하기 어렵다는 가설이 생기지만 이것은 Sirlin이 말한 바가 아니라 이 글의 추정이다.

### Gaps
- yomi "layer 0~3" 정의 문장 자체는 위 인용 외에 확인하지 못했다. 두 번째 Sirlin 글(Rock, Paper, Scissors in Strategy Games)은 열지 못했다.

---

## 6. 파티 게임에서의 정보량·시간 제한, 해소 단계를 보는 재미

### Takeaway
Colt Express 평론은 "해소 단계가 곧 구경거리"라는 점을 확인해 준다. Chvátil과 Raimbault 본인의 말은 확인하지 못했다.

### Cited Findings
- Meeple Like Us의 Colt Express 평: "There are just enough opportunities to exert control over the unfolding chaos that you don't feel peripheral." / "There aren't enough though to let you slow down your own personal trainwreck before the crash." / "mostly you're committed to your plan regardless of how badly it goes wrong in execution" / "it does tend to emphasise serendipity over strategy" / "luck actually plays very little role in play" / "People are throwing punches in the air, swinging their guns around wildly at nobody" / "And then the cameras start rolling". 추천 인원은 3~6으로 표기. — [Meeple Like Us: Colt Express](https://www.meeplelikeus.co.uk/colt-express-2014/)
- Shut Up & Sit Down은 Colt Express를 RoboRally의 대체재로 비교한다는 검색 요약이 있으나, 페이지가 403이라 직접 확인하지 못했다. — [SU&SD](https://www.shutupandsitdown.com/?p=2782)
- 해소 순서가 곧 시간 순서: Colt Express는 플레이한 순서가 곧 해소 순서라서 관객도 결과를 순서대로 따라갈 수 있다. — [규칙 요약](https://lehi-innovation.github.io/boardgame-rules/rules/colt-express/)
- Galaxy Trucker에 대한 한 리뷰어 문장(검색 요약): 소행성 한 번에 배의 큰 부분이 우주로 떠내려가는 것을 지켜보는 것이 즐거움의 일부. 작성자와 URL은 확인하지 못함. — 검색 결과(출처 불명, 미확인)
- Space Alert는 실시간 10분 미션(위키 계열 요약). — [Nerdist](https://nerdist.com/article/5-fantastic-and-funny-games-from-vlaada-chvatil/)

### Inferences
- "웃긴 혼돈"의 한 기준: 계획이 틀어지더라도 (a) 틀어진 원인이 화면에서 보이고(구경 가능) (b) 내가 영향을 줄 수 있는 지점이 일부 있으며 (c) 결과가 결정적이라 "누가 그랬는지" 설명된다. Meeple Like Us의 "just enough opportunities to exert control" 문장이 (b)를 지지한다.

### Gaps
- Chvátil의 Space Alert/Galaxy Trucker 설계 글, Raimbault/Ludonaute의 설계 노트, "4인이 따라갈 수 있는 사건 수"에 대한 디자이너 발언은 찾지 못했다(미확인).

---

## 7. 예측 가능성: 결정적 결과 + 남의 선택만 불확실

### Takeaway
이 원칙을 명시한 디자이너 문장은 찾지 못했다. 근접 근거는 Meeple Like Us의 "luck actually plays very little role"과 Engelstein의 "weighted randomness" 틀이다.

### Cited Findings
- Colt Express는 주사위 없이 카드 순서로 해소되는데도 "serendipity over strategy"라고 평가된다(위 6절). — [Meeple Like Us](https://www.meeplelikeus.co.uk/colt-express-2014/)
- RoboRally는 시간 초과 시 레지스터를 무작위로 채우는 방식으로 무작위를 도입한다. — [규칙 요약](https://lehi-innovation.github.io/boardgame-rules/rules/roborally/)
- Engelstein: 동시 선택 자체가 "random result generator"에 가깝다. — [Thread Reader](https://threadreaderapp.com/thread/1229073131899424768.html)

### Inferences
- 결정적 규칙에서도 플레이어가 느끼는 혼돈은 클 수 있다("결정적 = 통제 가능"이 아님). 억울함의 척도는 무작위 여부보다 "내 입력과 결과 사이의 인과가 보이는가"에 가깝다는 가설이다. 근거 문장은 부족하다.

### Gaps
- 반례와 주사위 혼합 게임의 평가는 확인하지 못했다.

---

## 8. 동시 선택 게임의 흔한 실패 유형 (평론)

### Takeaway
평론 수준의 근거만 있다. "계획이 무의미", "가벼운 serendipity"는 Meeple Like Us가 언급하고, 오래된 프로그래밍 게임이 상대적으로 낡았다는 평은 Meeple Mountain이 낸다.

### Cited Findings
- "mostly you're committed to your plan regardless of how badly it goes wrong in execution" — [Meeple Like Us](https://www.meeplelikeus.co.uk/colt-express-2014/)
- Meeple Mountain Big Box 리뷰: 10년 넘어 다시 해본 평가가 "mixed bag"이고 "programming games have evolved since 2014"라는 요지(검색 요약, 본문 미확인). — [Meeple Mountain](https://www.meeplemountain.com/reviews/colt-express-big-box/)
- Faidutti도 Baston 같은 동시 프로그래밍 게임을 "지금은 설계할 수 없다"고 썼다(맥락 미확인). — [Faidutti, Question de style](https://faidutti.com/blog/blog/2026/03/27/question-de-style-a-question-of-style/)
- Diplomacy 규칙의 모서리 사례 불일치(Calhamer 본인 인정)는 충돌 규칙이 복잡해질 때의 위험 사례다. — [Calhamer 인용](https://forums.tomshardware.com/threads/rule-clarification-by-calhamer-in-his-article.156383/)

### Inferences
- 실패 유형 후보: (1) 계획이 길수록 중간의 변수가 누적돼 억울함이 커진다(RoboRally 5수 vs 우리 1수), (2) 시간 초과 무작위 보충은 "내 잘못"이어서 납득되지만 남의 행동에 의한 틀어짐은 연출 없이는 납득이 어렵다, (3) 인원이 늘수록 한 칸을 노리는 사람이 늘어 읽을 대상이 많아진다. (1)~(3)은 이 글의 추정이며 인용 근거 없음.

### Gaps
- "4인 이상에서 계획이 무의미"라는 비판의 원문은 확인하지 못했다. HUSTLE·Frozen Synapse 개발자 발언은 확인하지 못했다(Game*Spark 일본어 인터뷰, Designer Notes #92 Paul Kilduff-Taylor, GDC Vault "Relaxed Hardcore" 목록은 발견만 했고 읽지 않음).

---

## 후속 확인 후보 (읽지 못한 1차 자료 위치)
- Designer Notes #92 Paul Kilduff-Taylor (Frozen Synapse): https://www.designer-notes.com/designer-notes-92-paul-kilduff-taylor/
- Game*Spark HUSTLE 개발자 인터뷰(일본어): https://www.gamespark.jp/article/2023/03/06/127706.html
- Colt Express 공식 규칙 PDF: https://www.data.ludonaute.fr/Colt_Express/RULES/Colt_Express_Rules_2016_EN.pdf
- Colt Express 전체 규칙 텍스트(제3자 추출): https://lehi-innovation.github.io/boardgame-rules/extracted/colt-express-rules.txt
- Calhamer, "A Dozen Years of Diplomacy": http://www.diplomacy-archive.com/resources/calhamer/dozen.htm (현재 404)
- Building Blocks 사본의 MOV-10 구간(vdoc.pub offset 200000 이후, 확인 안 함)
