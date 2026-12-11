import json, sys, time, urllib.parse, urllib.request
terms = sys.argv[1:]
for t in terms:
    url = "https://store.steampowered.com/api/storesearch/?l=english&cc=US&term=" + urllib.parse.quote(t)
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "store-research-script/1.0"})
        with urllib.request.urlopen(req, timeout=30) as r:
            d = json.loads(r.read().decode("utf-8"))
    except Exception as e:
        print("##", t, "ERR", e); continue
    print("##", t, "total", d.get("total"))
    for it in d.get("items", [])[:8]:
        p = it.get("price") or {}
        print("   %s | %s | %s | %s" % (it.get("id"), it.get("name"), it.get("type"), (p.get("final")/100 if p else "free/none")))
    time.sleep(0.8)
