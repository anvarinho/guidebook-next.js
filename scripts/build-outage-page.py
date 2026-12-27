# Builds the static nginx outage page (/var/www/html/guidebook-outage.html on the server) from the app's
# 500 page: ServicePage error text in all locales + its styles + the flag sun. Usage:
#   python3 scripts/build-outage-page.py . /tmp/guidebook-outage.html && scp /tmp/guidebook-outage.html root@central-asia.live:/var/www/html/
import json, re, base64, sys
repo = sys.argv[1]; out = sys.argv[2]
src = open(f"{repo}/src/app/[lang]/ServicePage.tsx", encoding="utf-8").read()
copy = json.load(open(f"{repo}/src/translations/ui/app-lang-ServicePage-tsx-copy.json", encoding="utf-8"))
q = r"'((?:[^'\\]|\\.)*)'"
for m in re.finditer(r"^\s+(\w+): \{ notFound: .*?error: \{ eyebrow: "+q+r", title: "+q+r", description: "+q+r" \}.*?home: "+q+r", places: "+q+r", retry: "+q+r" \},?$", src, re.M):
    lang, eb, t, d, home, places, retry = m.groups()
    copy[lang] = {"error": {"eyebrow": eb, "title": t, "description": d}, "home": home, "retry": retry}
locales = json.loads(re.search(r"locales: (\[.*?\])", open(f"{repo}/src/lib/i18n.config.tsx").read()).group(1))
T = {}
for l in locales:
    c = copy.get(l)
    assert c, l
    T[l] = [c["error"]["title"], c["error"]["description"], c["retry"], c["home"]]
assert len(T) == len(locales) == 51, len(T)
flag = base64.b64encode(open(f"{repo}/public/intro/flag.png", "rb").read()).decode()
en = T["en"]
html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Central Asia Guide</title>
<style>
:root {{ --fg: 0, 0, 0; --bg-start: 214, 219, 220; --bg-end: 255, 255, 255; --accent: #FF6500; --flag: url(data:image/png;base64,{flag}); }}
@media (prefers-color-scheme: dark) {{ :root {{ --fg: 255, 255, 255; --bg-start: 0, 0, 0; --bg-end: 0, 0, 0; }} html {{ color-scheme: dark; }} }}
* {{ box-sizing: border-box; margin: 0; padding: 0; }}
html, body {{ max-width: 100vw; overflow-x: hidden; }}
body {{ color: rgb(var(--fg)); background: linear-gradient(to bottom, transparent, rgb(var(--bg-end))) rgb(var(--bg-start)); font-family: "Bai Jamjuree", "Exo 2", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }}
a {{ color: inherit; text-decoration: none; }}
.sunDecoration {{ position: fixed; inset: 0 0 auto; height: 480px; overflow: hidden; pointer-events: none; user-select: none; z-index: -1; }}
.sun {{ position: absolute; top: -90px; right: -85px; width: 380px; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(circle, color-mix(in srgb, var(--accent) 30%, transparent), color-mix(in srgb, var(--accent) 10%, transparent) 38%, transparent 70%); filter: blur(6px); }}
.sun::before, .sun::after {{ content: ''; position: absolute; border-radius: 50%; background: var(--accent); -webkit-mask-position: center; mask-position: center; -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; -webkit-mask-composite: source-in; mask-composite: intersect; }}
.sun::before {{ inset: -6%; -webkit-mask-image: var(--flag), radial-gradient(circle, transparent 42%, #000 43%); mask-image: var(--flag), radial-gradient(circle, transparent 42%, #000 43%); -webkit-mask-size: contain, 100% 100%; mask-size: contain, 100% 100%; opacity: .55; }}
.sun::after {{ inset: 0; -webkit-mask-image: var(--flag), radial-gradient(circle, #000 40%, transparent 44%); mask-image: var(--flag), radial-gradient(circle, #000 40%, transparent 44%); -webkit-mask-size: 124% 124%, 100% 100%; mask-size: 124% 124%, 100% 100%; opacity: .65; }}
.statusPage {{ position: relative; isolation: isolate; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100svh; padding: 112px 24px 48px; text-align: center; }}
.statusCode {{ display: block; color: var(--accent); font-size: clamp(116px, 23vw, 260px); font-weight: 600; line-height: .8; letter-spacing: -.1em; font-variant-numeric: tabular-nums; }}
.statusPage h1 {{ max-width: 18ch; margin-top: 34px; font-size: clamp(32px, 4.5vw, 58px); font-weight: 600; line-height: 1.1; letter-spacing: -.05em; text-wrap: balance; }}
.statusPage p {{ max-width: 54ch; margin-top: 18px; color: rgba(var(--fg), .65); font-size: 15px; line-height: 1.8; text-wrap: pretty; }}
.statusActions {{ display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin-top: 32px; }}
.orangeButton, .darkButton {{ display: inline-flex; align-items: center; justify-content: center; gap: 16px; min-height: 52px; padding: 12px 22px; border-radius: 12px; font: inherit; font-size: 14px; font-weight: 600; line-height: 1.4; cursor: pointer; }}
.orangeButton {{ border: 1px solid var(--accent); background: var(--accent); color: #171717; }}
.orangeButton:hover {{ transform: translateY(-2px); background: #ff7d29; }}
.darkButton {{ border: 1px solid #171717; background: #171717; color: #fff; }}
.darkButton:hover {{ transform: translateY(-2px); background: #303030; }}
.orangeButton span, .darkButton span {{ font-size: 21px; font-weight: 400; line-height: .8; }}
.orangeButton:focus-visible, .darkButton:focus-visible {{ outline: 3px solid var(--accent); outline-offset: 4px; }}
.statusPage[dir="rtl"] h1 {{ letter-spacing: 0; line-height: 1.25; }}
@media (max-width: 600px) {{ .sun {{ width: 260px; top: -65px; right: -70px; }} .sunDecoration {{ height: 320px; }} }}
@media (max-width: 480px) {{ .statusPage {{ padding-top: 100px; }} .statusPage h1 {{ margin-top: 28px; }} .statusPage p {{ font-size: 14px; }} }}
</style>
</head>
<body>
<div class="sunDecoration" aria-hidden="true"><div class="sun"></div></div>
<main class="statusPage" aria-labelledby="t">
<span class="statusCode" aria-hidden="true">503</span>
<h1 id="t">{en[0]}</h1>
<p id="d">{en[1]}</p>
<div class="statusActions">
<a id="r" class="orangeButton" href="">{en[2]}<span aria-hidden="true">↻</span></a>
<a id="h" class="darkButton" href="/en">{en[3]}<span aria-hidden="true">↗</span></a>
</div>
</main>
<script>
(function () {{
  // Shown by nginx while the site's app server is restarting or overloaded (HTTP 503).
  var T = {json.dumps(T, ensure_ascii=False, separators=(',', ':'))};
  var RTL = ["ae", "ar", "he", "fa", "ur"];
  var seg = location.pathname.split("/")[1], lang = T[seg] ? seg : "en", c = T[lang];
  var main = document.querySelector("main");
  document.documentElement.lang = lang;
  if (RTL.indexOf(lang) >= 0) main.dir = "rtl";
  document.getElementById("t").textContent = c[0];
  document.getElementById("d").textContent = c[1];
  var r = document.getElementById("r"), h = document.getElementById("h");
  r.firstChild.nodeValue = c[2]; h.firstChild.nodeValue = c[3];
  r.href = location.href; h.href = "/" + lang;
  r.addEventListener("click", function (e) {{ e.preventDefault(); location.reload(); }});
  // Outages are short (a restart takes seconds): try again by itself after 20 s.
  setTimeout(function () {{ location.reload(); }}, 20000);
}})();
</script>
</body>
</html>
"""
open(out, "w", encoding="utf-8").write(html)
print("langs", len(T), "bytes", len(html.encode()))
