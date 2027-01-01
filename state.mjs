export const DEMO_PATH = '/mandarin-moo-tutorial-demo/';
export const STATE_KEY = `mandarin-moo-tutorial-demo:${DEMO_PATH}:v1:state`;
export const CACHE_NAME = `mandarin-moo-tutorial-demo:${DEMO_PATH}:v1:sample`;

export function freshState() {
  return { guide: null, speed: 'normal', bells: 0 };
}

export function readState(platform, fallback = freshState()) {
  try {
    const stored = JSON.parse(platform.localStorage.getItem(STATE_KEY));
    if (stored === null) return freshState();
    return {
      guide: ['completed', 'skipped'].includes(stored.guide) ? stored.guide : null,
      speed: ['slow', 'normal', 'fast'].includes(stored.speed) ? stored.speed : 'normal',
      bells: Number.isInteger(stored.bells) && stored.bells >= 0 && stored.bells <= 20 ? stored.bells : 0,
    };
  } catch {
    return fallback;
  }
}

export function writeState(platform, state) {
  try {
    platform.localStorage.setItem(STATE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export async function putSampleMarker(platform, demoURL) {
  if (!platform.caches) return;
  const cache = await platform.caches.open(CACHE_NAME);
  await cache.put(new URL('synthetic-cache-marker', demoURL), new Response('Synthetic tutorial demo marker.'));
}

export async function clearDemoData(platform) {
  // Names are exact allowlists, not prefixes. No enumeration, site-data header,
  // origin-wide clear, browser caches, service workers, cookies or databases.
  if (platform.caches) await platform.caches.delete(CACHE_NAME);
  platform.localStorage.removeItem(STATE_KEY);
}
