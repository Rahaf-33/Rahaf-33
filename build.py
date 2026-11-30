"""Assemble the published page: inject the logos and the report background into src/app.html."""
import sys, pathlib
root = pathlib.Path(__file__).parent
s = (root / "src/app.html").read_text(encoding="utf-8")
for n in ("BG_DAILY", "LOGO_MANHAL", "LOGO_COGNIA"):
    s = s.replace("«%s»" % n, (root / "assets" / (n + ".b64")).read_text().strip())
site = sys.argv[1] if len(sys.argv) > 1 else ""
s = s.replace("«SITE»", site)
out = root / "dist"; out.mkdir(exist_ok=True)
(out / "manhal.html").write_text(s, encoding="utf-8")
print("dist/manhal.html", len(s))
