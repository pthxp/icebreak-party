import json, os, sys, time, re, html, urllib.request, urllib.parse
sys.path.insert(0, os.path.join(os.path.expanduser("~"), "game-direction-research", "tools"))   # steam_reviews.py는 방향성 조사 폴더에 있다
import steam_reviews as sr
full = "--full" in sys.argv
ids = [int(a) for a in sys.argv[1:] if a.isdigit()]
def strip(s): return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()
for i in ids:
    try:
        req = urllib.request.Request("https://store.steampowered.com/api/appdetails?l=english&cc=US&appids=%d" % i, headers={"User-Agent": "store-research-script/1.0"})
        with urllib.request.urlopen(req, timeout=30) as r:
            d = json.loads(r.read().decode("utf-8"))[str(i)]
    except Exception as e:
        print("##", i, "ERR", e); continue
    if not d.get("success"):
        print("##", i, "no data"); continue
    d = d["data"]
    po = d.get("price_overview") or {}
    try:
        t = sr.totals(i)["all_purchase"]
    except Exception as e:
        t = {"err": str(e)}
    print("## %d | %s | %s | free=%s price=%s | release=%s (coming_soon=%s)" % (i, d.get("name"), d.get("type"), d.get("is_free"), po.get("final_formatted"), d.get("release_date", {}).get("date"), d.get("release_date", {}).get("coming_soon")))
    print("   dev:", d.get("developers"), "| genres:", [g["description"] for g in d.get("genres", [])])
    print("   cats:", [c["description"] for c in d.get("categories", [])][:12])
    print("   reviews(all lang, all purchase): total=%s pos=%s neg=%s score=%s" % (t.get("total_reviews"), t.get("total_positive"), t.get("total_negative"), t.get("review_score_desc")))
    print("   short:", strip(d.get("short_description")))
    if full: print("   about:", strip(d.get("about_the_game"))[:1800])
    time.sleep(1.0)
