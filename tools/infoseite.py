"""Schreibt die beiden Infoseiten für Suchmaschinen (public/skate-spiel.html, public/skate-game.html), dazu sitemap.xml und robots.txt.
Texte der Karten kommen aus src/data/maps.ts und src/core/woerterbuch.ts: python3 tools/infoseite.py"""
import html, json, re
from datetime import date
U = 'https://skate.fabiankuypers.com/'
W = open('src/core/woerterbuch.ts').read()
KARTEN = []
for z in open('src/data/maps.ts'):
    m = re.search(r"id: '([^']+)', name: '([^']+)', place: '([^']+)', text: '([^']+)'", z)
    if m:
        def w(k):
            q = re.search(r"'" + re.escape(k) + r"': \{ (.*?) \},?\n", W); a = dict(re.findall(r"(en|de): '((?:[^'\\]|\\.)*)'", q[1])) if q else {}
            return {'de': a.get('de', k), 'en': a.get('en', k)}
        KARTEN.append((m[1], w(m[2]), w(m[3]), w(m[4])))
T = {
 'de': dict(datei='skate-spiel.html', titel='Skate-Spiel im Browser: Skate Flow kostenlos spielen', beschr='Skate Flow ist ein kostenloses Skate-Spiel für den Browser. 13 Karten, Kombos, Grinds und eine Story mit Missionen. Ohne Download und ohne Anmeldung.',
  h1='Skate-Spiel im Browser', vor='Skate Flow ist ein kostenloses Arcade-Skateboard-Spiel in 3D. Du fährst über Dächer, grindest Seile und Geländer und verbindest alles zu einer einzigen langen Kombo. Es läuft direkt im Browser, ohne Download und ohne Anmeldung.',
  los='Jetzt spielen', karten='13 Karten', tasten='Steuerung', kombo='So hält die Kombo',
  kombotext=['Halte die Leertaste, um Tempo aufzubauen, und lass sie los, um zu springen.', 'Halte V in der Nähe einer Rail, dann grindest du sie. Links und rechts halten dich im Gleichgewicht.', 'Tipp kurz vor der Landung hoch und dann runter. Im Manual rollt die Kombo weiter bis zur nächsten Rail.', 'Katapulte und Portale werfen dich quer über die Karte. Halte im Flug V, dahinter liegt immer die nächste Rail.'],
  tab=[('Springen', 'Leertaste halten, dann loslassen'), ('Fliptrick', 'C'), ('Grind', 'V'), ('Grab', 'B'), ('Lenken und Balance', 'Pfeiltasten'), ('Absteigen und laufen', 'X')],
  fragen='Fragen', faq=[('Kostet Skate Flow etwas?', 'Nein. Das Spiel ist kostenlos, ohne Werbung und ohne Anmeldung.'), ('Worauf läuft es?', 'Auf einem Computer mit Tastatur oder Controller und einem aktuellen Browser. Auf Handy und Tablet läuft es nicht.'), ('Kann ich mit Freunden spielen?', 'Ja. Online schickst du einem Freund einen Link und ihr fahrt zwei Minuten lang um die meisten Punkte. An einem Bildschirm geht es mit bis zu vier Spielern und Controllern.'), ('Gibt es eine Story?', 'Ja. Neben dem freien Fahren gibt es eine Geschichte mit Missionen und Turnieren.')],
  andere=('English', 'skate-game.html'), rechte=[('Impressum', 'https://fabiankuypers.com/impressum.html'), ('Datenschutz', 'https://fabiankuypers.com/datenschutz.html'), ('Quellen', 'CREDITS.md')],
  daten='Spielstand und Einstellungen bleiben in deinem Browser. Im Online-Spiel verbinden sich zwei Browser direkt. Dein Freund kann dabei deine IP-Adresse sehen, und für den Aufbau werden Server von Cloudflare und Google gefragt. Unser Server löscht die Verbindungsdaten, sobald ihr verbunden seid, spätestens nach gut einer Stunde.'),
 'en': dict(datei='skate-game.html', titel='Free Skateboarding Game in Your Browser: Skate Flow', beschr='Skate Flow is a free 3D skateboarding game for your browser. 13 maps, long combos, grinds and a story with missions. No download, no sign-up.',
  h1='Free browser skateboarding game', vor='Skate Flow is a free arcade skateboarding game in 3D. Ride across rooftops, grind cables and handrails, and link it all into one long combo. It runs right in your browser with no download and no sign-up.',
  los='Play now', karten='13 maps', tasten='Controls', kombo='Keep the combo alive',
  kombotext=['Hold Space to build speed and release it to jump.', 'Hold V near a rail to grind it. Left and right keep your balance.', 'Tap up, then down just before you land. A manual carries the combo to the next rail.', 'Launchers and portals throw you across the map. Hold V in the air and the next rail is always there.'],
  tab=[('Jump', 'Hold Space, then release'), ('Flip trick', 'C'), ('Grind', 'V'), ('Grab', 'B'), ('Steer and balance', 'Arrow keys'), ('Step off and walk', 'X')],
  fragen='Questions', faq=[('Is Skate Flow free?', 'Yes. It is free, with no ads and no sign-up.'), ('What do I need?', 'A computer with a keyboard or controller and a current browser. It does not run on phones or tablets.'), ('Can I play with friends?', 'Yes. Online you send a friend a link and skate for the highest score in two minutes. On one screen, up to four players can join with controllers.'), ('Is there a story?', 'Yes. Besides free skate there is a story with missions and tournaments.')],
  andere=('Deutsch', 'skate-spiel.html'), rechte=[('Legal notice', 'https://fabiankuypers.com/impressum.html'), ('Privacy', 'https://fabiankuypers.com/datenschutz.html'), ('Credits', 'CREDITS.md')],
  daten='Your progress and settings stay in your browser. Online play connects two browsers directly. Your friend can see your IP address, and servers from Cloudflare and Google help set up the connection. Our server deletes the connection data once you are connected, at the latest after a little over an hour.'),
}
CSS = """@font-face{font-family:Anton;src:url(schrift/anton-latin-400-normal.woff2) format('woff2');font-display:swap}@font-face{font-family:Barlow;font-weight:500;src:url(schrift/barlow-condensed-latin-500-normal.woff2) format('woff2');font-display:swap}@font-face{font-family:Barlow;font-weight:700;src:url(schrift/barlow-condensed-latin-700-normal.woff2) format('woff2');font-display:swap}
*{box-sizing:border-box}body{margin:0;background:#17140f;color:#f6efe0;font:500 1.25rem/1.45 Barlow,sans-serif}a{color:#ffc52e}main,footer{max-width:68rem;margin:0 auto;padding:0 5vw}h1,h2{font-family:Anton,sans-serif;font-weight:400;line-height:1.1;margin:0}h1{font-size:clamp(2.6rem,7vw,5rem)}h2{font-size:2rem;margin:3.5rem 0 1rem}h3{margin:.6rem 0 0;font-size:1.35rem;line-height:1.2}p{max-width:42rem;margin:.6rem 0}
.kopf{background:linear-gradient(180deg,#17140f00 30%,#17140f),url(bild/vorschau.jpg) center/cover;padding:34vh 0 2rem}.kopf div{max-width:68rem;margin:0 auto;padding:0 5vw}.los{display:inline-block;margin-top:1rem;padding:.55rem 1.5rem;background:#ffc52e;color:#17140f;font-weight:700;font-size:1.5rem;text-decoration:none}.los:hover,.los:focus-visible{background:#fff}
.karten{display:grid;grid-template-columns:repeat(auto-fill,minmax(13rem,1fr));gap:1.5rem}.karten img{width:100%;height:auto;aspect-ratio:4/3;object-fit:cover;display:block}.karten p{font-size:1.1rem;line-height:1.35;margin:.2rem 0 0}.ort{color:#cbbfa6}table{border-collapse:collapse;width:100%;max-width:42rem}td{padding:.45rem 0;border-bottom:1px solid #4a4236}td:last-child{font-weight:700;text-align:right}li{margin:.4rem 0;max-width:42rem}footer{margin-top:4rem;padding-bottom:3rem;color:#cbbfa6;font-size:1.05rem}footer a{margin-right:1.2rem}"""
e = html.escape
def seite(s):
    d = T[s]; ld = {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': f, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for f, a in d['faq']]}
    return f"""<!doctype html>
<html lang="{s}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(d['titel'])}</title>
<meta name="description" content="{e(d['beschr'])}">
<link rel="canonical" href="{U}{d['datei']}"><link rel="alternate" hreflang="de" href="{U}skate-spiel.html"><link rel="alternate" hreflang="en" href="{U}skate-game.html"><link rel="alternate" hreflang="x-default" href="{U}skate-game.html">
<meta property="og:type" content="website"><meta property="og:title" content="{e(d['titel'])}"><meta property="og:description" content="{e(d['beschr'])}"><meta property="og:url" content="{U}{d['datei']}"><meta property="og:image" content="{U}bild/vorschau.jpg"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#17140f"><link rel="icon" href="data:,">
<style>{CSS}</style>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
</head>
<body>
<header class="kopf"><div><h1>{e(d['h1'])}</h1><p>{e(d['vor'])}</p><a class="los" href="./">{e(d['los'])}</a></div></header>
<main>
<h2>{e(d['karten'])}</h2>
<div class="karten">
""" + '\n'.join(f'<article><img src="bild/karte-{i}.jpg" alt="{e(n[s])}, {e(o[s])}" loading="lazy" width="480" height="360"><h3>{e(n[s])}</h3><span class="ort">{e(o[s])}</span><p>{e(x[s])}</p></article>' for i, n, o, x in KARTEN) + f"""
</div>
<h2>{e(d['kombo'])}</h2>
<ol>{''.join(f'<li>{e(x)}</li>' for x in d['kombotext'])}</ol>
<h2>{e(d['tasten'])}</h2>
<table>{''.join(f'<tr><td>{e(a)}</td><td>{e(b)}</td></tr>' for a, b in d['tab'])}</table>
<h2>{e(d['fragen'])}</h2>
{''.join(f'<h3>{e(f)}</h3><p>{e(a)}</p>' for f, a in d['faq'])}
<p><a class="los" href="./">{e(d['los'])}</a></p>
</main>
<footer><p>{e(d['daten'])}</p><a href="{d['andere'][1]}" hreflang="{'en' if s == 'de' else 'de'}">{d['andere'][0]}</a>{''.join(f'<a href="{b}">{e(a)}</a>' for a, b in d['rechte'])}</footer>
</body>
</html>
"""
for s in T: open('public/' + T[s]['datei'], 'w').write(seite(s))
h = date.today().isoformat()
open('public/sitemap.xml', 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{U}{p}</loc><lastmod>{h}</lastmod></url>\n' for p in ['', 'skate-spiel.html', 'skate-game.html']) + '</urlset>\n')
open('public/robots.txt', 'w').write(f'User-agent: *\nDisallow: /spur.php\n\nSitemap: {U}sitemap.xml\n')
print(len(KARTEN), 'Karten')
