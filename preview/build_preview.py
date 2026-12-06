# 試し版（架空の生徒）：node preview/mock_gas.js → python3 preview/build_preview.py → preview/preview.html
# ID test@tosemi.in / 1234（かず家P・滝尾SP）、all@tosemi.in / 9999（全教室）
import os
here = os.path.dirname(os.path.abspath(__file__))
g = os.path.join(os.path.dirname(here), 'gas')
rd = lambda p: open(p, encoding='utf-8').read()
t = rd(os.path.join(g, 'Index.html'))
data = rd(os.path.join(here, 'mock_data.json')).replace('<', '\\u003c')
stub = """<script>
const MOCK = %s;
const PASS = { 'test@tosemi.in': '1234', 'all@tosemi.in': '9999' };
window.google = { script: { get run() {
  let ok = () => {}, ng = () => {};
  const r = { withSuccessHandler(f) { ok = f; return r; }, withFailureHandler(f) { ng = f; return r; },
    pcLogin(id, pw) { setTimeout(() => (PASS[id] === pw ? ok(Object.assign({ token: id }, MOCK[id].login)) : ng(new Error('IDかパスワードが違います'))), 200); },
    pcNaishin(t) { setTimeout(() => ok(JSON.parse(JSON.stringify(MOCK[t].naishin))), 300); },
    pcKako(t) { setTimeout(() => ok(JSON.parse(JSON.stringify(MOCK[t].kako))), 300); },
    pcKamoku(t) { setTimeout(() => ok(JSON.parse(JSON.stringify(MOCK[t].kamoku))), 300); },
    pcLogout() { setTimeout(() => ok(true), 10); } };
  return r; } } };
</script>
""" % data
i = t.index('<script>')
t = t[:i] + stub + t[i:]
t = t.replace('<base target="_top">\n', '').replace('<title>成績チェック（PC版2）</title>', '<title>成績チェック（PC版2）試し版</title>')
open(os.path.join(here, 'preview.html'), 'w', encoding='utf-8').write(t)
print('ok', len(t))
