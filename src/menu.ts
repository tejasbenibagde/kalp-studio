export type MenuCommand =
  | 'nav:home'
  | 'nav:editor'
  | 'file:new-landscape'
  | 'file:new-square'
  | 'file:new-portrait'
  | 'file:clear'
  | 'edit:undo'
  | 'edit:redo'
  | 'edit:brush'
  | 'edit:eraser'
  | 'view:zoom-in'
  | 'view:zoom-out'
  | 'view:fit'
  | 'view:actual-size'
  | 'view:rotate-left'
  | 'view:rotate-right'
  | 'view:reset-rotation'
  | 'view:flip-h'
  | 'view:flip-v'
  | 'view:reset'
  | 'view:shortcuts';

export interface KalpMenuBridge {
  onCommand: (handler: (command: MenuCommand) => void) => () => void;
}

declare global {
  interface Window {
    kalpMenu?: KalpMenuBridge;
  }
}

interface MenuActionItem {
  type: 'item';
  label: string;
  command: MenuCommand;
  shortcut?: string;
  editorOnly?: boolean;
}

interface MenuSeparatorItem {
  type: 'separator';
}

type MenuItem = MenuActionItem | MenuSeparatorItem;

interface MenuDefinition {
  id: 'file' | 'edit' | 'view' | 'window';
  label: string;
  items: readonly MenuItem[];
}

const MENUS: readonly MenuDefinition[] = [
  {
    id: 'file',
    label: 'File',
    items: [
      {
        type: 'item',
        label: 'New Landscape (1280 x 720)',
        command: 'file:new-landscape',
      },
      {
        type: 'item',
        label: 'New Square (1024 x 1024)',
        command: 'file:new-square',
      },
      {
        type: 'item',
        label: 'New Portrait (900 x 1200)',
        command: 'file:new-portrait',
      },
      { type: 'separator' },
      {
        type: 'item',
        label: 'Clear Canvas',
        command: 'file:clear',
        editorOnly: true,
      },
      { type: 'separator' },
      { type: 'item', label: 'Back to Home', command: 'nav:home' },
    ],
  },
  {
    id: 'edit',
    label: 'Edit',
    items: [
      {
        type: 'item',
        label: 'Undo',
        command: 'edit:undo',
        shortcut: 'Ctrl+Z',
        editorOnly: true,
      },
      {
        type: 'item',
        label: 'Redo',
        command: 'edit:redo',
        shortcut: 'Ctrl+Y',
        editorOnly: true,
      },
      { type: 'separator' },
      {
        type: 'item',
        label: 'Brush',
        command: 'edit:brush',
        shortcut: 'B',
        editorOnly: true,
      },
      {
        type: 'item',
        label: 'Eraser',
        command: 'edit:eraser',
        shortcut: 'E',
        editorOnly: true,
      },
    ],
  },
  {
    id: 'view',
    label: 'View',
    items: [
      {
        type: 'item',
        label: 'Zoom In',
        command: 'view:zoom-in',
        shortcut: '+',
        editorOnly: true,
      },
      {
        type: 'item',
        label: 'Zoom Out',
        command: 'view:zoom-out',
        shortcut: '-',
        editorOnly: true,
      },
      {
        type: 'item',
        label: 'Fit to Screen',
        command: 'view:fit',
        shortcut: '0',
        editorOnly: true,
      },
      {
        type: 'item',
        label: 'Actual Size (100%)',
        command: 'view:actual-size',
        shortcut: '1',
        editorOnly: true,
      },
      { type: 'separator' },
      {
        type: 'item',
        label: 'Rotate Left 15°',
        command: 'view:rotate-left',
        editorOnly: true,
      },
      {
        type: 'item',
        label: 'Rotate Right 15°',
        command: 'view:rotate-right',
        editorOnly: true,
      },
      {
        type: 'item',
        label: 'Reset Rotation',
        command: 'view:reset-rotation',
        editorOnly: true,
      },
      { type: 'separator' },
      {
        type: 'item',
        label: 'Flip Horizontal',
        command: 'view:flip-h',
        shortcut: 'H',
        editorOnly: true,
      },
      {
        type: 'item',
        label: 'Flip Vertical',
        command: 'view:flip-v',
        shortcut: 'V',
        editorOnly: true,
      },
      { type: 'separator' },
      {
        type: 'item',
        label: 'Reset View',
        command: 'view:reset',
        editorOnly: true,
      },
      {
        type: 'item',
        label: 'Keyboard Shortcuts',
        command: 'view:shortcuts',
        shortcut: '?',
        editorOnly: true,
      },
    ],
  },
  {
    id: 'window',
    label: 'Window',
    items: [
      { type: 'item', label: 'Home', command: 'nav:home' },
      { type: 'item', label: 'Editor', command: 'nav:editor' },
    ],
  },
];

export interface MenuBarController {
  element: HTMLElement;
  setEditorActive: (active: boolean) => void;
  destroy: () => void;
}

export function createMenuBar(
  onCommand: (command: MenuCommand) => void,
): MenuBarController {
  const bar = document.createElement('nav');
  bar.className = 'menubar';
  bar.setAttribute('role', 'menubar');
  bar.setAttribute('aria-label', 'Application menu');

  let openMenuId: MenuDefinition['id'] | null = null;
  let editorActive = false;

  const triggers = new Map<MenuDefinition['id'], HTMLButtonElement>();
  const panels = new Map<MenuDefinition['id'], HTMLDivElement>();
  const editorOnlyButtons: HTMLButtonElement[] = [];

  const closeAll = (): void => {
    openMenuId = null;
    for (const [id, trigger] of triggers) {
      trigger.setAttribute('aria-expanded', 'false');
      const panel = panels.get(id);
      if (panel) {
        panel.hidden = true;
      }
    }
  };

  const openMenu = (id: MenuDefinition['id']): void => {
    openMenuId = id;
    for (const [menuId, trigger] of triggers) {
      const isOpen = menuId === id;
      trigger.setAttribute('aria-expanded', String(isOpen));
      const panel = panels.get(menuId);
      if (panel) {
        panel.hidden = !isOpen;
      }
    }
  };

  for (const menu of MENUS) {
    const group = document.createElement('div');
    group.className = 'menubar-group';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'menubar-trigger';
    trigger.textContent = menu.label;
    trigger.setAttribute('role', 'menuitem');
    trigger.setAttribute('aria-haspopup', 'menu');
    trigger.setAttribute('aria-expanded', 'false');

    const panel = document.createElement('div');
    panel.className = 'menubar-dropdown';
    panel.hidden = true;
    panel.setAttribute('role', 'menu');
    panel.setAttribute('aria-label', menu.label);

    for (const item of menu.items) {
      if (item.type === 'separator') {
        const sep = document.createElement('div');
        sep.className = 'menubar-separator';
        sep.setAttribute('role', 'separator');
        panel.append(sep);
        continue;
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'menubar-item';
      btn.setAttribute('role', 'menuitem');

      const labelSpan = document.createElement('span');
      labelSpan.textContent = item.label;
      btn.append(labelSpan);

      if (item.shortcut) {
        const shortcutSpan = document.createElement('span');
        shortcutSpan.className = 'menubar-shortcut';
        shortcutSpan.textContent = item.shortcut;
        btn.append(shortcutSpan);
      }

      if (item.editorOnly) {
        editorOnlyButtons.push(btn);
      }

      btn.addEventListener('click', () => {
        closeAll();
        onCommand(item.command);
      });

      panel.append(btn);
    }

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      if (openMenuId === menu.id) {
        closeAll();
      } else {
        openMenu(menu.id);
      }
    });

    trigger.addEventListener('pointerenter', () => {
      if (openMenuId !== null && openMenuId !== menu.id) {
        openMenu(menu.id);
      }
    });

    triggers.set(menu.id, trigger);
    panels.set(menu.id, panel);
    group.append(trigger, panel);
    bar.append(group);
  }

  const handleDocClick = (e: MouseEvent): void => {
    if (openMenuId === null) {
      return;
    }
    if (e.target instanceof Node && !bar.contains(e.target)) {
      closeAll();
    }
  };

  const handleKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && openMenuId !== null) {
      closeAll();
    }
  };

  document.addEventListener('click', handleDocClick);
  window.addEventListener('keydown', handleKeyDown);

  const setEditorActive = (active: boolean): void => {
    editorActive = active;
    for (const btn of editorOnlyButtons) {
      btn.disabled = !editorActive;
    }
  };

  setEditorActive(false);

  return {
    element: bar,
    setEditorActive,
    destroy: () => {
      document.removeEventListener('click', handleDocClick);
      window.removeEventListener('keydown', handleKeyDown);
      bar.remove();
    },
  };
}
