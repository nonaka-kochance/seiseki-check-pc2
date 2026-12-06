
/* ===== Apps Script 用の小さな実行基盤（dash）：データ取得・再描画・フィルタ状態 ===== */
window.dash = (() => {
  const SRC = ['g3_tests', 'g2_tests', 'g1_tests', 'class_lessons', 'kobetsu_lessons', 'roster'];
  const loaders = {}, calcs = {}, draws = {}, listeners = [], cache = {};
  let raw = null, state = 'loading', errMsg = '';
  const params = {};
  function data(id) {
    if (state !== 'ok') return { status: state, data: [], columns: [], message: errMsg };
    if (cache[id]) return cache[id];
    let r;
    try {
      if (SRC.includes(id)) {
        const o = loaders[id].fn({ answer: { values: raw[id] } });
        r = { status: 'ok', data: Array.isArray(o) ? o : o.rows };
      } else if (calcs[id]) {
        const c = calcs[id];
        const ins = c.inputs.map((i) => { const d = data(i); if (d.status !== 'ok') throw new Error(i + ': ' + (d.message || d.status)); return d.data; });
        r = { status: 'ok', data: c.fn(...ins) };
      } else r = { status: 'missing', data: [] };
    } catch (e) { r = { status: 'error', data: [], message: String((e && e.message) || e) }; console.error(id, e); }
    return (cache[id] = r);
  }
  function runDraw(name) {
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => { try { draws[name](el); } catch (e) { console.error(name, e); } });
  }
  function run() {
    listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    Object.keys(draws).forEach(runDraw);
  }
  let timer = null;
  const later = () => { clearTimeout(timer); timer = setTimeout(run, 60); };
  
  return {
    loader: (id, o) => { loaders[id] = o; },
    calc: (id, o) => { calcs[id] = o; },
    data,
    onData: (fn) => { listeners.push(fn); },
    draw: (name, fn) => { if (fn) draws[name] = fn; else if (draws[name]) runDraw(name); },
    params: () => Object.assign({}, params),
    setParams: (o) => { Object.keys(o).forEach((k) => { if (o[k] == null) delete params[k]; else params[k] = o[k]; }); run(); },
    resetParams: () => { Object.keys(params).forEach((k) => delete params[k]); run(); },
    setLink: () => {},
    refresh: () => {},
    colors: ['#2f6fed', '#e07b39', '#2a9d8f', '#9b5de5', '#d6a100', '#6c757d', '#c2185b', '#00838f'],
    _set: (r) => { raw = r; state = 'ok'; Object.keys(cache).forEach((k) => delete cache[k]); },
    _fail: (m) => { state = 'error'; errMsg = m; },
    _run: run,
  };
})();
