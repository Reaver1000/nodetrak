// True for the public demo build (VITE_DEMO_MODE=true) and for ?demo=1 when
// running locally, so the browser-only backend can be tried without a build.
const hasDemoParam = typeof window !== 'undefined'
  && new URLSearchParams(window.location.search).has('demo');

export const IS_DEMO = import.meta.env.VITE_DEMO_MODE === 'true' || hasDemoParam;
