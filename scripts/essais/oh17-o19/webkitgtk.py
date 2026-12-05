# OH17 (O19, essai réel) : même essai que chromium.mjs dans WebKitGTK 4.1 du système (moteur de la coque Linux), sur
# l'écran virtuel de GTK (broadwayd), sans installation. Usage :
#   SERVIR=1 node scripts/essais/oh17-o19/chromium.mjs &   # affiche l'adresse
#   broadwayd :7 & GDK_BACKEND=broadway BROADWAY_DISPLAY=:7 python3 scripts/essais/oh17-o19/webkitgtk.py <adresse> scripts/essais/oh17-o19/page.js
import base64, json, sys, gi
gi.require_version("Gtk", "3.0"); gi.require_version("WebKit2", "4.1")
from gi.repository import Gtk, GLib, WebKit2
url, page_js = sys.argv[1], open(sys.argv[2]).read()
STROKE = """
(() => { const t = document.elementFromPoint(400, 400); const ev = (type, x, y) => t.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y, buttons: type === 'pointerup' ? 0 : 1, button: 0, pressure: 0.5 }));
ev('pointerdown', 400, 400); for (let i = 0; i < 30; i++) ev('pointermove', 400 + i * 15, 400 + Math.sin(i / 4) * 80); ev('pointerup', 850, 400); return t.id || t.tagName; })()
"""
win = Gtk.Window(); win.set_default_size(1280, 900)
view = WebKit2.WebView(); s = view.get_settings()
s.set_enable_media_stream(True); s.set_enable_webgl(True); s.set_enable_developer_extras(True)
print("WebKitGTK", WebKit2.get_major_version(), WebKit2.get_minor_version(), WebKit2.get_micro_version(), flush=True)
win.add(view); win.show_all()
state = {"n": 0}
def js(code, cb=None):
    def done(v, res):
        try:
            val = v.evaluate_javascript_finish(res); out = val.to_string() if val is not None else None
        except Exception as e:
            out = "ERREUR " + str(e)
        if cb: cb(out)
    view.evaluate_javascript(code, -1, None, None, None, done)
def poll():
    state["n"] += 1
    def got(out):
        if out and out not in ("null", "undefined"):
            r = json.loads(out); b = r.pop("base64", None)
            print(json.dumps(r, indent=1, ensure_ascii=False), flush=True)
            if b: open("webkitgtk.webm", "wb").write(base64.b64decode(b)); print("fichier : webkitgtk.webm", flush=True)
            Gtk.main_quit(); return
        if state["n"] > 80: print("délai dépassé", flush=True); Gtk.main_quit(); return
        GLib.timeout_add(500, poll)
    js("JSON.stringify(window.__o19)", got)
    return False
def start():
    js(STROKE, lambda out: print("trait sur :", out, flush=True))
    GLib.timeout_add(500, lambda: (js(page_js), GLib.timeout_add(500, poll), False)[-1])
    return False
def loaded(v, ev):
    if ev == WebKit2.LoadEvent.FINISHED: GLib.timeout_add(3000, start)
view.connect("load-changed", loaded)
view.load_uri(url)
GLib.timeout_add(120000, lambda: (print("arrêt de garde", flush=True), Gtk.main_quit()))
Gtk.main()
