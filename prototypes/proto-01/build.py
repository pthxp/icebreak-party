# src/core.js(규칙)와 src/ui.html(화면)을 합쳐 한 파일짜리 demo-penguin-party.html을 만든다.
# 고친 뒤 다시 돌린다:  python build.py
import io, os
HERE = os.path.dirname(os.path.abspath(__file__))
core = io.open(os.path.join(HERE, "src", "core.js"), encoding="utf-8").read()
ui = io.open(os.path.join(HERE, "src", "ui.html"), encoding="utf-8").read()
assert "</script" not in core
out = ui.replace("@@CORE@@", core)
io.open(os.path.join(HERE, "demo-penguin-party.html"), "w", encoding="utf-8", newline="\n").write(out)
print("demo-penguin-party.html %d자" % len(out))
