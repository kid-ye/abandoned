// The dev server compiles each route on its first visit, which can take longer than a test's 5 s expectation.
// Visit every route once before the suite so tests measure the app, not the compiler.
export default async function warmup() {
  const base = 'http://localhost:3100';
  const routes = ['/', '/area/r62422', '/place/kolmanskop-q819123', '/directions', '/here?at=52.5,13.4',
    '/nearby?at=52.5,13.4', '/saved', '/place/kolmanskop-q819123/photos'];
  for (const r of routes) {
    try { await fetch(base + r); } catch { /* server not up yet: webServer will start it */ }
  }
}
