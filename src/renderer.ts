import './index.css';
import { renderEditorPage } from './pages/editor';
import { renderHomePage } from './pages/home';
import {
  navigateTo,
  parseRoute,
  subscribeRoute,
  type RouteState,
} from './router';

function createTopBar(): {
  header: HTMLElement;
  updateActive: (route: RouteState) => void;
} {
  const header = document.createElement('header');
  header.className = 'topbar';

  const brand = document.createElement('a');
  brand.className = 'brand';
  brand.href = '#/';
  brand.textContent = 'KALP Studio';

  const nav = document.createElement('nav');
  nav.className = 'nav-links';
  nav.setAttribute('aria-label', 'Primary navigation');

  const homeLink = document.createElement('a');
  homeLink.className = 'nav-link';
  homeLink.href = '#/';
  homeLink.textContent = 'Home';

  const editorLink = document.createElement('a');
  editorLink.className = 'nav-link';
  editorLink.href = '#/editor';
  editorLink.textContent = 'Editor';

  nav.append(homeLink, editorLink);

  const action = document.createElement('button');
  action.type = 'button';
  action.className = 'topbar-action';

  let currentRoute: RouteState = { name: 'home', width: 1280, height: 720 };

  action.addEventListener('click', () => {
    navigateTo(currentRoute.name === 'home' ? '/editor' : '/');
  });

  header.append(brand, nav, action);

  const updateActive = (route: RouteState): void => {
    currentRoute = route;
    if (route.name === 'home') {
      homeLink.setAttribute('aria-current', 'page');
      editorLink.removeAttribute('aria-current');
      action.textContent = 'Open Editor';
      action.className = 'topbar-action';
      document.title = 'KALP Studio';
    } else {
      editorLink.setAttribute('aria-current', 'page');
      homeLink.removeAttribute('aria-current');
      action.textContent = 'Back to Home';
      action.className = 'topbar-action topbar-action--secondary';
      document.title = 'Editor · KALP Studio';
    }
  };

  return { header, updateActive };
}

function mountApp(): void {
  const root = document.getElementById('app');
  if (!root) {
    return;
  }

  const shell = document.createElement('div');
  shell.className = 'app-shell';

  const { header, updateActive } = createTopBar();
  const main = document.createElement('main');
  main.className = 'app-main';

  shell.append(header, main);
  root.replaceChildren(shell);

  let cleanupPage: (() => void) | null = null;

  const renderRoute = (route: RouteState): void => {
    if (cleanupPage) {
      cleanupPage();
      cleanupPage = null;
    }
    updateActive(route);
    if (route.name === 'editor') {
      cleanupPage = renderEditorPage(main, {
        width: route.width,
        height: route.height,
      });
    } else {
      cleanupPage = renderHomePage(main);
    }
  };

  renderRoute(parseRoute(window.location.hash));
  subscribeRoute(renderRoute);
}

mountApp();
