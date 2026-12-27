import './index.css';
import { createMenuBar, type MenuCommand } from './menu';
import { renderEditorPage, type EditorActions } from './pages/editor';
import { renderHomePage } from './pages/home';
import {
  navigateTo,
  parseRoute,
  subscribeRoute,
  type RouteState,
} from './router';

function mountApp(): void {
  const root = document.getElementById('app');
  if (!root) {
    return;
  }

  const shell = document.createElement('div');
  shell.className = 'app-shell';

  const hasNativeMenu = Boolean(window.kalpMenu);
  if (hasNativeMenu) {
    shell.classList.add('is-native-menu');
  }

  const main = document.createElement('main');
  main.className = 'app-main';

  let cleanupPage: (() => void) | null = null;
  let editorActions: EditorActions | null = null;

  const handleCommand = (command: MenuCommand): void => {
    switch (command) {
      case 'nav:home':
        navigateTo('/');
        break;
      case 'nav:editor':
        navigateTo('/editor');
        break;
      case 'file:new-landscape':
        navigateTo('/editor?w=1280&h=720');
        break;
      case 'file:new-square':
        navigateTo('/editor?w=1024&h=1024');
        break;
      case 'file:new-portrait':
        navigateTo('/editor?w=900&h=1200');
        break;
      case 'file:clear':
        editorActions?.clear();
        break;
      case 'edit:undo':
        editorActions?.undo();
        break;
      case 'edit:redo':
        editorActions?.redo();
        break;
      case 'edit:brush':
        editorActions?.setBrush();
        break;
      case 'edit:eraser':
        editorActions?.setEraser();
        break;
      case 'view:zoom-in':
        editorActions?.zoomIn();
        break;
      case 'view:zoom-out':
        editorActions?.zoomOut();
        break;
      case 'view:fit':
        editorActions?.fit();
        break;
      case 'view:actual-size':
        editorActions?.actualSize();
        break;
      case 'view:rotate-left':
        editorActions?.rotateLeft();
        break;
      case 'view:rotate-right':
        editorActions?.rotateRight();
        break;
      case 'view:reset-rotation':
        editorActions?.resetRotation();
        break;
      case 'view:flip-h':
        editorActions?.flipH();
        break;
      case 'view:flip-v':
        editorActions?.flipV();
        break;
      case 'view:reset':
        editorActions?.resetView();
        break;
      case 'view:shortcuts':
        editorActions?.toggleShortcuts();
        break;
    }
  };

  const menuBar = hasNativeMenu ? null : createMenuBar(handleCommand);
  if (menuBar) {
    shell.append(menuBar.element);
  }
  shell.append(main);
  root.replaceChildren(shell);

  window.kalpMenu?.onCommand(handleCommand);

  const renderRoute = (route: RouteState): void => {
    if (cleanupPage) {
      cleanupPage();
      cleanupPage = null;
    }
    editorActions = null;

    if (route.name === 'editor') {
      shell.classList.add('is-editor');
      document.title = 'Editor · KALP Studio';
      const handle = renderEditorPage(main, {
        width: route.width,
        height: route.height,
      });
      editorActions = handle.actions;
      cleanupPage = handle.destroy;
      menuBar?.setEditorActive(true);
    } else {
      shell.classList.remove('is-editor');
      document.title = 'KALP Studio';
      cleanupPage = renderHomePage(main);
      menuBar?.setEditorActive(false);
    }
  };

  renderRoute(parseRoute(window.location.hash));
  subscribeRoute(renderRoute);
}

mountApp();
