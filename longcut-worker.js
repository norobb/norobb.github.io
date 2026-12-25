/* Longcut router off the main thread: the app's real core, loaded from the app's own page at /longcut/ (same origin). */
let engine;
async function load({ base, total }) {
  const [{ createEngine }, { at }] = await Promise.all([import(`${base}js/engine.js`), import(`${base}js/time.js`)]);
  let got = 0, sent = 0;
  const bytes = async (path) => {
    const r = await fetch(base + path);
    if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
    const reader = r.body.getReader(), parts = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      got += value.length;
      if (got - sent > 2e5) postMessage({ type: 'progress', got: (sent = got), total });
    }
    return new Uint8Array(await new Blob(parts).arrayBuffer());
  };
  const routes = await (await fetch(`${base}data/new-york/routes.json`)).json();
  const [wasm, graph, search] = await Promise.all(['wasm/longcut_wasm.wasm', 'data/new-york/graph.bin', 'data/new-york/search.bin'].map(bytes));
  const core = await createEngine(wasm);
  core.addRegion(routes.region, graph, search);
  postMessage({ type: 'ready' });
  return { core, time: at(routes.date, 12, routes.tz) };
}

onmessage = async ({ data }) => {
  if (data.load) {
    engine = load(data.load).catch((err) => { postMessage({ type: 'fail', message: err.message }); return null; });
    return;
  }
  const e = await engine;
  if (!e) return;
  const { id, req } = data;
  try {
    const res = e.core.call('route', { ...req, taste: Array(12).fill(0), time: e.time });
    postMessage({ type: 'routes', id, routes: res.routes });
  } catch (err) {
    postMessage({ type: 'error', id, code: err.message });
  }
};
