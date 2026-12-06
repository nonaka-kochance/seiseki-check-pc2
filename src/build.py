# 成績チェック（PC版2）を組み立てる：python3 src/build.py → gas/（Apps Script の6ファイル）と paste/（貼り付け用の3ファイル）
import os, re, base64, shutil
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(here)
rd = lambda n: open(os.path.join(here, n), encoding='utf-8').read()
def wr(p, s):
    p = os.path.join(root, p); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'w', encoding='utf-8').write(s)

kam = rd('Kamoku.gs')
m = re.search(r'const CONFIG = \{.*?\n\};', kam, re.S)
if not m: raise SystemExit('組み立てに失敗：Kamoku.gs に CONFIG が見つかりません')
kconfig = m.group(0)
app = '\n'.join([rd('app_core.js'), rd('app_kako.js'), rd('app_kamoku.js').replace('/*KCONFIG*/', kconfig), rd('app_naishin.js')])
app = '(() => {\n' + app + '\n})();'
img = base64.b64encode(open(os.path.join(here, 'tentori.png'), 'rb').read()).decode()
html = rd('index.html')
for k, v in [('/*CSS*/', rd('app.css')), ('<!--TENTORI-->', '<img class="tentori" alt="" src="data:image/png;base64,' + img + '">'),
             ('/*KAKO_DASH*/', rd('kako_dash.js')), ('/*KAKO_LOGIC*/', rd('kako_logic.js')), ('/*APP*/', app)]:
    if k not in html: raise SystemExit('組み立てに失敗：' + k)
    html = html.replace(k, lambda _m=None, v=v: v) if False else html.replace(k, v)
if '</script' in app.replace('</script>\n', ''):
    pass
wr('gas/Index.html', html)
gs = ['Code.gs', 'Naishin.gs', 'Kako.gs', 'Kamoku.gs']
for g in gs: wr('gas/' + g, rd(g))
wr('gas/appsscript.json', rd('appsscript.json'))
wr('paste/コード.gs', '\n\n'.join(rd(g) for g in gs))
wr('paste/Index.html', html)
wr('paste/appsscript.json', rd('appsscript.json'))
print('ok  Index.html', len(html), '字  コード.gs', len(open(os.path.join(root, 'paste/コード.gs'), encoding='utf-8').read()), '字')
