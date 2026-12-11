# 검토 글과 원본 초안(md)을 읽어 읽기 화면(index.html)을 만든다.
# md를 고친 뒤 다시 돌린다:  python build.py
# 그림 세 개의 수치는 template.html 안에 있다. 검토 글의 표를 고치면 그쪽도 같이 고친다.
import io, json, os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DOCS = [
    ("review", "Icebreak Party 기획 초안 검토.md"),
    ("rules5", "규칙안 05 웅크리기.md"),
    ("rules4", "규칙안 04 판 길이 늘리기.md"),
    ("measure2", "측정 02 루미큐브의 패 운.md"),
    ("measure1", "측정 01 운과 실력 그리고 경우의 수.md"),
    ("rules3", "규칙안 03 물고기는 점수.md"),
    ("rules", "규칙안 02 깨면 물고기.md"),
    ("research", "reports/얼음깨기 게임 규칙 설계 조사.md"),
    ("proto", "prototypes/proto-01/프로토타입 지시서 수정판.md"),
    ("draft", "원본/Icebreak Party 기획 초안.md"),
]

docs = {}
for id_, path in DOCS:
    md = io.open(os.path.join(ROOT, path), encoding="utf-8").read()
    md = md.replace(os.path.expanduser("~") + "\\", "~\\")   # 내 컴퓨터의 사용자 폴더 이름은 페이지에 싣지 않는다
    docs[id_] = {"file": path, "md": md}

blob = json.dumps(docs, ensure_ascii=False).replace("</", "<\\/")
tpl = io.open(os.path.join(HERE, "template.html"), encoding="utf-8").read()
out = tpl.replace("@@DOCS@@", blob)
assert "@@" not in out
io.open(os.path.join(HERE, "index.html"), "w", encoding="utf-8", newline="\n").write(out)
print("문서 %d편 -> index.html %d자" % (len(docs), len(out)))
