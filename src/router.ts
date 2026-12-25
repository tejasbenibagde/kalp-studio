export type RouteName = 'home' | 'editor';

export interface RouteState {
  name: RouteName;
  width: number;
  height: number;
}

const DEFAULT_WIDTH = 1280;
const DEFAULT_HEIGHT = 720;

function parseDimension(value: string | null, fallback: number): number {
  if (!value) {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 100 || parsed > 4096) {
    return fallback;
  }
  return parsed;
}

export function parseRoute(hash: string): RouteState {
  const normalized = hash.startsWith('#') ? hash.slice(1) : hash;
  const [rawPath = '/', rawQuery = ''] = normalized.split('?');
  const path = rawPath.toLowerCase();

  if (path === '/editor' || path === 'editor') {
    const params = new URLSearchParams(rawQuery);
    return {
      name: 'editor',
      width: parseDimension(params.get('w'), DEFAULT_WIDTH),
      height: parseDimension(params.get('h'), DEFAULT_HEIGHT),
    };
  }

  return {
    name: 'home',
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
  };
}

export function navigateTo(path: string): void {
  const targetHash = path.startsWith('#') ? path : `#${path}`;
  if (window.location.hash !== targetHash) {
    window.location.hash = targetHash;
  }
}

export function subscribeRoute(
  onChange: (route: RouteState) => void,
): () => void {
  const handler = (): void => {
    onChange(parseRoute(window.location.hash));
  };
  window.addEventListener('hashchange', handler);
  return () => {
    window.removeEventListener('hashchange', handler);
  };
}
