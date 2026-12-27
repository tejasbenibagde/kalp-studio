import { Canvas } from 'fuderu';

export interface EditorDimensions {
  width: number;
  height: number;
}

export interface EditorActions {
  undo: () => void;
  redo: () => void;
  clear: () => void;
  setBrush: () => void;
  setEraser: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  fit: () => void;
  actualSize: () => void;
  rotateLeft: () => void;
  rotateRight: () => void;
  resetRotation: () => void;
  flipH: () => void;
  flipV: () => void;
  resetView: () => void;
  toggleShortcuts: () => void;
}

export interface EditorPageHandle {
  actions: EditorActions;
  destroy: () => void;
}

interface ViewState {
  zoom: number;
  rotationDeg: number;
  panX: number;
  panY: number;
  flipX: boolean;
  flipY: boolean;
}

interface ShortcutDef {
  label: string;
  key: string;
}

interface FuderuPoint {
  x: number;
  y: number;
  pressure: number;
}

type FuderuGetPointHost = {
  getPoint: (e: PointerEvent, rect?: DOMRect) => FuderuPoint;
};

const ZOOM_STEPS: readonly number[] = [
  0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4, 6, 8,
];
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 8;
const ROTATE_STEP_DEG = 15;

const ROTATE_DRAG_SENSITIVITY = 0.4;

const SHORTCUTS: readonly ShortcutDef[] = [
  { label: 'Zoom in', key: '+' },
  { label: 'Zoom out', key: '-' },
  { label: 'Fit to screen', key: '0' },
  { label: 'Actual size (100%)', key: '1' },
  { label: 'Rotate canvas', key: 'Ctrl/Cmd + Space + Drag' },
  { label: 'Flip horizontal', key: 'H' },
  { label: 'Flip vertical', key: 'V' },
  { label: 'Pan canvas', key: 'Space + Drag' },
  { label: 'Brush tool', key: 'B' },
  { label: 'Eraser tool', key: 'E' },
  { label: 'Undo', key: 'Ctrl/Cmd + Z' },
  { label: 'Redo', key: 'Ctrl/Cmd + Y' },
  { label: 'Toggle shortcuts', key: '?' },
];

function createIcon(pathData: string): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', pathData);
  svg.append(path);
  return svg;
}

function clampZoom(value: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
}

function normalizeAngle(deg: number): number {
  const wrapped = ((deg % 360) + 360) % 360;
  return wrapped > 180 ? wrapped - 360 : wrapped;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export function renderEditorPage(
  container: HTMLElement,
  dimensions: EditorDimensions,
): EditorPageHandle {
  const { width, height } = dimensions;

  const page = document.createElement('section');
  page.className = 'editor-page';

  const toolbar = document.createElement('div');
  toolbar.className = 'editor-toolbar';
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', 'Editor tools');

  const leftGroup = document.createElement('div');
  leftGroup.className = 'toolbar-group';

  const modeGroup = document.createElement('div');
  modeGroup.className = 'segmented';

  const brushBtn = document.createElement('button');
  brushBtn.type = 'button';
  brushBtn.className = 'tool-btn';
  brushBtn.textContent = 'Brush';
  brushBtn.title = 'Brush (B)';
  brushBtn.setAttribute('aria-pressed', 'true');

  const eraserBtn = document.createElement('button');
  eraserBtn.type = 'button';
  eraserBtn.className = 'tool-btn';
  eraserBtn.textContent = 'Eraser';
  eraserBtn.title = 'Eraser (E)';
  eraserBtn.setAttribute('aria-pressed', 'false');

  modeGroup.append(brushBtn, eraserBtn);

  const colorLabel = document.createElement('label');
  colorLabel.className = 'control-label';
  colorLabel.textContent = 'Color';

  const colorInput = document.createElement('input');
  colorInput.type = 'color';
  colorInput.className = 'color-input';
  colorInput.value = '#121826';
  colorInput.setAttribute('aria-label', 'Brush color');
  colorLabel.append(colorInput);

  const sizeLabel = document.createElement('label');
  sizeLabel.className = 'control-label';
  sizeLabel.textContent = 'Size';

  const sizeInput = document.createElement('input');
  sizeInput.type = 'range';
  sizeInput.className = 'size-input';
  sizeInput.min = '1';
  sizeInput.max = '64';
  sizeInput.value = '8';
  sizeInput.setAttribute('aria-label', 'Brush size');

  const sizeValue = document.createElement('span');
  sizeValue.className = 'size-value';
  sizeValue.textContent = '8 px';
  sizeLabel.append(sizeInput, sizeValue);

  leftGroup.append(modeGroup, colorLabel, sizeLabel);

  const rightGroup = document.createElement('div');
  rightGroup.className = 'toolbar-group';

  const dimsLabel = document.createElement('span');
  dimsLabel.className = 'canvas-dims';
  dimsLabel.textContent = `${width} × ${height} px`;

  const undoBtn = document.createElement('button');
  undoBtn.type = 'button';
  undoBtn.className = 'action-btn';
  undoBtn.textContent = 'Undo';
  undoBtn.title = 'Undo (Ctrl/Cmd + Z)';

  const redoBtn = document.createElement('button');
  redoBtn.type = 'button';
  redoBtn.className = 'action-btn';
  redoBtn.textContent = 'Redo';
  redoBtn.title = 'Redo (Ctrl/Cmd + Y)';

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'action-btn';
  clearBtn.textContent = 'Clear';

  rightGroup.append(dimsLabel, undoBtn, redoBtn, clearBtn);
  toolbar.append(leftGroup, rightGroup);

  const stage = document.createElement('div');
  stage.className = 'editor-stage';

  const viewport = document.createElement('div');
  viewport.className = 'stage-viewport';

  const frame = document.createElement('div');
  frame.className = 'canvas-frame';
  frame.style.width = `${width}px`;

  const canvasEl = document.createElement('canvas');
  canvasEl.className = 'editor-canvas';
  canvasEl.width = width;
  canvasEl.height = height;
  canvasEl.setAttribute('aria-label', 'Drawing canvas');

  frame.append(canvasEl);
  viewport.append(frame);

  // Floating canvas view controls inside .editor-stage
  const viewBarWrap = document.createElement('div');
  viewBarWrap.className = 'view-bar-wrap';

  const shortcutsPopover = document.createElement('div');
  shortcutsPopover.className = 'shortcuts-popover';
  shortcutsPopover.hidden = true;
  shortcutsPopover.setAttribute('role', 'dialog');
  shortcutsPopover.setAttribute('aria-label', 'Keyboard shortcuts');

  const shortcutsTitle = document.createElement('h3');
  shortcutsTitle.className = 'shortcuts-title';
  shortcutsTitle.textContent = 'Keyboard shortcuts';

  const shortcutsList = document.createElement('ul');
  shortcutsList.className = 'shortcuts-list';
  for (const item of SHORTCUTS) {
    const li = document.createElement('li');
    li.className = 'shortcuts-item';

    const label = document.createElement('span');
    label.textContent = item.label;

    const kbd = document.createElement('kbd');
    kbd.className = 'shortcuts-key';
    kbd.textContent = item.key;

    li.append(label, kbd);
    shortcutsList.append(li);
  }
  shortcutsPopover.append(shortcutsTitle, shortcutsList);

  const viewBar = document.createElement('div');
  viewBar.className = 'view-bar';
  viewBar.setAttribute('role', 'toolbar');
  viewBar.setAttribute('aria-label', 'Canvas view controls');

  const zoomGroup = document.createElement('div');
  zoomGroup.className = 'view-group';

  const zoomOutBtn = document.createElement('button');
  zoomOutBtn.type = 'button';
  zoomOutBtn.className = 'view-btn view-btn--icon';
  zoomOutBtn.title = 'Zoom out (-)';
  zoomOutBtn.setAttribute('aria-label', 'Zoom out');
  zoomOutBtn.append(createIcon('M5 12h14'));

  const zoomReadout = document.createElement('button');
  zoomReadout.type = 'button';
  zoomReadout.className = 'view-readout';
  zoomReadout.title = 'Set actual size 100% (1)';
  zoomReadout.setAttribute('aria-label', 'Set zoom to 100%');
  zoomReadout.textContent = '100%';

  const zoomInBtn = document.createElement('button');
  zoomInBtn.type = 'button';
  zoomInBtn.className = 'view-btn view-btn--icon';
  zoomInBtn.title = 'Zoom in (+)';
  zoomInBtn.setAttribute('aria-label', 'Zoom in');
  zoomInBtn.append(createIcon('M12 5v14M5 12h14'));

  const fitBtn = document.createElement('button');
  fitBtn.type = 'button';
  fitBtn.className = 'view-btn';
  fitBtn.textContent = 'Fit';
  fitBtn.title = 'Fit to screen (0)';

  zoomGroup.append(zoomOutBtn, zoomReadout, zoomInBtn, fitBtn);

  const divider1 = document.createElement('span');
  divider1.className = 'view-divider';
  divider1.setAttribute('aria-hidden', 'true');

  const rotateGroup = document.createElement('div');
  rotateGroup.className = 'view-group';

  const rotateLeftBtn = document.createElement('button');
  rotateLeftBtn.type = 'button';
  rotateLeftBtn.className = 'view-btn view-btn--icon';
  rotateLeftBtn.title = 'Rotate left 15°';
  rotateLeftBtn.setAttribute('aria-label', 'Rotate left 15 degrees');
  rotateLeftBtn.append(createIcon('M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5'));

  const rotateReadout = document.createElement('button');
  rotateReadout.type = 'button';
  rotateReadout.className = 'view-readout';
  rotateReadout.title =
    'Reset rotation to 0° (Ctrl/Cmd + Space + Drag to rotate)';
  rotateReadout.setAttribute('aria-label', 'Reset rotation to 0 degrees');
  rotateReadout.textContent = '0°';

  const rotateRightBtn = document.createElement('button');
  rotateRightBtn.type = 'button';
  rotateRightBtn.className = 'view-btn view-btn--icon';
  rotateRightBtn.title = 'Rotate right 15°';
  rotateRightBtn.setAttribute('aria-label', 'Rotate right 15 degrees');
  rotateRightBtn.append(createIcon('M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5'));

  rotateGroup.append(rotateLeftBtn, rotateReadout, rotateRightBtn);

  const divider2 = document.createElement('span');
  divider2.className = 'view-divider';
  divider2.setAttribute('aria-hidden', 'true');

  const flipGroup = document.createElement('div');
  flipGroup.className = 'view-group';

  const flipHBtn = document.createElement('button');
  flipHBtn.type = 'button';
  flipHBtn.className = 'view-btn';
  flipHBtn.textContent = 'Flip H';
  flipHBtn.title = 'Flip horizontal (H)';
  flipHBtn.setAttribute('aria-pressed', 'false');

  const flipVBtn = document.createElement('button');
  flipVBtn.type = 'button';
  flipVBtn.className = 'view-btn';
  flipVBtn.textContent = 'Flip V';
  flipVBtn.title = 'Flip vertical (V)';
  flipVBtn.setAttribute('aria-pressed', 'false');

  flipGroup.append(flipHBtn, flipVBtn);

  const divider3 = document.createElement('span');
  divider3.className = 'view-divider';
  divider3.setAttribute('aria-hidden', 'true');

  const utilGroup = document.createElement('div');
  utilGroup.className = 'view-group';

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'view-btn';
  resetBtn.textContent = 'Reset';
  resetBtn.title = 'Reset view';

  const shortcutsBtn = document.createElement('button');
  shortcutsBtn.type = 'button';
  shortcutsBtn.className = 'view-btn';
  shortcutsBtn.textContent = 'Shortcuts';
  shortcutsBtn.title = 'Toggle shortcuts (?)';
  shortcutsBtn.setAttribute('aria-expanded', 'false');

  utilGroup.append(resetBtn, shortcutsBtn);

  viewBar.append(
    zoomGroup,
    divider1,
    rotateGroup,
    divider2,
    flipGroup,
    divider3,
    utilGroup,
  );
  viewBarWrap.append(shortcutsPopover, viewBar);

  stage.append(viewport, viewBarWrap);
  page.append(toolbar, stage);
  container.replaceChildren(page);

  const painter = new Canvas({
    canvas: canvasEl,
    document: { width, height },
    cssSizing: 'responsive',
    willReadFrequently: true,
    pressureSimulation: true,
    brush: {
      size: 8,
      color: '#121826',
      opacity: 1,
      flow: 1,
      spacing: 0.15,
      stabilizer: 0.2,
    },
  });

  const view: ViewState = {
    zoom: 1,
    rotationDeg: 0,
    panX: 0,
    panY: 0,
    flipX: false,
    flipY: false,
  };

  let initializedFit = false;
  let isSpaceHeld = false;
  let isModHeld = false;
  let dragMode: 'none' | 'pan' | 'rotate' = 'none';
  let panPointerId: number | null = null;
  let panStartX = 0;
  let panStartY = 0;
  let panOriginX = 0;
  let panOriginY = 0;
  let rotateOriginDeg = 0;

  const syncDragCursor = (): void => {
    stage.classList.toggle('is-panning', dragMode === 'pan');
    stage.classList.toggle('is-rotating', dragMode === 'rotate');
    stage.classList.toggle(
      'is-rotate-ready',
      dragMode === 'none' && isSpaceHeld && isModHeld,
    );
    stage.classList.toggle(
      'is-pan-ready',
      dragMode === 'none' && isSpaceHeld && !isModHeld,
    );
  };

  const getViewportCenter = (): {
    cx: number;
    cy: number;
    availW: number;
    availH: number;
  } => {
    const vpRect = viewport.getBoundingClientRect();
    const vpStyle = window.getComputedStyle(viewport);
    const padL = Number.parseFloat(vpStyle.paddingLeft || '0');
    const padR = Number.parseFloat(vpStyle.paddingRight || '0');
    const padT = Number.parseFloat(vpStyle.paddingTop || '0');
    const padB = Number.parseFloat(vpStyle.paddingBottom || '0');
    const availW = Math.max(1, vpRect.width - padL - padR);
    const availH = Math.max(1, vpRect.height - padT - padB);
    return {
      cx: vpRect.left + vpRect.width / 2 + view.panX,
      cy: vpRect.top + vpRect.height / 2 + view.panY,
      availW,
      availH,
    };
  };

  const getFitScale = (): number => {
    const { availW, availH } = getViewportCenter();
    const rad = (view.rotationDeg * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));
    const rotatedW = width * cos + height * sin;
    const rotatedH = width * sin + height * cos;
    return clampZoom(Math.min(availW / rotatedW, availH / rotatedH, 1));
  };

  const applyView = (): void => {
    const sx = view.zoom * (view.flipX ? -1 : 1);
    const sy = view.zoom * (view.flipY ? -1 : 1);
    frame.style.transform = `translate(-50%, -50%) translate(${view.panX}px, ${view.panY}px) rotate(${view.rotationDeg}deg) scale(${sx}, ${sy})`;
    zoomReadout.textContent = `${Math.round(view.zoom * 100)}%`;
    const roundedAngle = Math.round(view.rotationDeg);
    rotateReadout.textContent = `${roundedAngle}°`;
    flipHBtn.setAttribute('aria-pressed', String(view.flipX));
    flipVBtn.setAttribute('aria-pressed', String(view.flipY));
  };

  // Inverse-transform pointer coordinates so drawing stays aligned under zoom,
  // rotation, pan, and flip (fuderu's default getPoint uses axis-aligned rects).
  const getPointHost = painter as unknown as FuderuGetPointHost;
  getPointHost.getPoint = (e: PointerEvent): FuderuPoint => {
    const { cx, cy } = getViewportCenter();
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const rad = (-view.rotationDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const rx = dx * cos - dy * sin;
    const ry = dx * sin + dy * cos;
    const sx = view.zoom * (view.flipX ? -1 : 1);
    const sy = view.zoom * (view.flipY ? -1 : 1);
    const x = rx / sx + width / 2;
    const y = ry / sy + height / 2;
    const pressure =
      e.pointerType === 'pen' && e.pressure > 0
        ? e.pressure
        : painter.pressureSimulation
          ? painter.mousePressure.getPressure(x, y)
          : 1;
    painter.lastPressure = pressure;
    return { x, y, pressure };
  };

  const fitToScreen = (): void => {
    view.panX = 0;
    view.panY = 0;
    view.zoom = getFitScale();
    applyView();
  };

  const setActualSize = (): void => {
    view.zoom = 1;
    view.panX = 0;
    view.panY = 0;
    applyView();
  };

  const zoomAtPoint = (
    nextZoomRaw: number,
    clientX?: number,
    clientY?: number,
  ): void => {
    const nextZoom = clampZoom(nextZoomRaw);
    if (nextZoom === view.zoom) {
      return;
    }
    if (clientX !== undefined && clientY !== undefined) {
      const { cx, cy } = getViewportCenter();
      const dx = clientX - cx;
      const dy = clientY - cy;
      const ratio = nextZoom / view.zoom;
      view.panX += dx * (1 - ratio);
      view.panY += dy * (1 - ratio);
    }
    view.zoom = nextZoom;
    applyView();
  };

  const stepZoomIn = (): void => {
    const next = ZOOM_STEPS.find((step) => step > view.zoom + 0.001);
    zoomAtPoint(next ?? MAX_ZOOM);
  };

  const stepZoomOut = (): void => {
    for (let i = ZOOM_STEPS.length - 1; i >= 0; i -= 1) {
      const step = ZOOM_STEPS[i];
      if (step !== undefined && step < view.zoom - 0.001) {
        zoomAtPoint(step);
        return;
      }
    }
    zoomAtPoint(MIN_ZOOM);
  };

  const rotateBy = (deltaDeg: number): void => {
    view.rotationDeg = normalizeAngle(view.rotationDeg + deltaDeg);
    applyView();
  };

  const resetRotation = (): void => {
    view.rotationDeg = 0;
    applyView();
  };

  const toggleFlipH = (): void => {
    view.flipX = !view.flipX;
    applyView();
  };

  const toggleFlipV = (): void => {
    view.flipY = !view.flipY;
    applyView();
  };

  const resetView = (): void => {
    view.rotationDeg = 0;
    view.flipX = false;
    view.flipY = false;
    view.panX = 0;
    view.panY = 0;
    view.zoom = getFitScale();
    applyView();
  };

  const setBrushMode = (eraser: boolean): void => {
    painter.setEraser(eraser);
    brushBtn.setAttribute('aria-pressed', String(!eraser));
    eraserBtn.setAttribute('aria-pressed', String(eraser));
  };

  const setBrushSize = (sizeRaw: number): void => {
    const size = Math.min(64, Math.max(1, Math.round(sizeRaw)));
    sizeInput.value = String(size);
    sizeValue.textContent = `${size} px`;
    painter.loadConfig({ size });
  };

  const toggleShortcuts = (force?: boolean): void => {
    const nextOpen = force ?? shortcutsPopover.hidden;
    shortcutsPopover.hidden = !nextOpen;
    shortcutsBtn.setAttribute('aria-expanded', String(nextOpen));
  };

  const handleResize = (): void => {
    if (viewport.clientWidth === 0 || viewport.clientHeight === 0) {
      return;
    }
    if (!initializedFit) {
      initializedFit = true;
      fitToScreen();
    } else {
      applyView();
    }
  };

  handleResize();
  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(viewport);

  // Wheel zoom (centered smoothly on cursor; supports mouse wheel & trackpad pinch)
  const handleWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002));
    zoomAtPoint(view.zoom * factor, e.clientX, e.clientY);
  };

  // Panning via Space + Drag (or middle mouse button) and rotating via Ctrl/Cmd + Space + Drag
  const handlePanPointerDown = (e: PointerEvent): void => {
    const shouldRotate = isSpaceHeld && (e.ctrlKey || e.metaKey || isModHeld);
    const shouldPan = !shouldRotate && (isSpaceHeld || e.button === 1);
    if (!shouldRotate && !shouldPan) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    dragMode = shouldRotate ? 'rotate' : 'pan';
    panPointerId = e.pointerId;
    panStartX = e.clientX;
    panStartY = e.clientY;
    panOriginX = view.panX;
    panOriginY = view.panY;
    rotateOriginDeg = view.rotationDeg;
    syncDragCursor();
    viewport.setPointerCapture(e.pointerId);
  };

  const handlePanPointerMove = (e: PointerEvent): void => {
    if (dragMode === 'none' || e.pointerId !== panPointerId) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (dragMode === 'rotate') {
      const deltaX = e.clientX - panStartX;
      view.rotationDeg = normalizeAngle(
        rotateOriginDeg + deltaX * ROTATE_DRAG_SENSITIVITY,
      );
    } else {
      view.panX = panOriginX + (e.clientX - panStartX);
      view.panY = panOriginY + (e.clientY - panStartY);
    }
    applyView();
  };

  const endPan = (e?: PointerEvent): void => {
    if (dragMode === 'none') {
      return;
    }
    if (e && panPointerId !== null && e.pointerId !== panPointerId) {
      return;
    }
    if (panPointerId !== null && viewport.hasPointerCapture(panPointerId)) {
      viewport.releasePointerCapture(panPointerId);
    }
    dragMode = 'none';
    panPointerId = null;
    syncDragCursor();
  };

  const handleKeyDown = (e: KeyboardEvent): void => {
    if (isEditableTarget(e.target)) {
      return;
    }

    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();

    if (e.key === 'Control' || e.key === 'Meta') {
      isModHeld = true;
      syncDragCursor();
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      isSpaceHeld = true;
      isModHeld = mod;
      syncDragCursor();
      return;
    }

    if (key === 'escape' && !shortcutsPopover.hidden) {
      toggleShortcuts(false);
      return;
    }

    if (mod && key === 'z' && !e.shiftKey) {
      e.preventDefault();
      painter.undo();
      return;
    }

    if (mod && key === 'y') {
      e.preventDefault();
      painter.redo();
      return;
    }

    if (key === '=' || key === '+') {
      e.preventDefault();
      stepZoomIn();
      return;
    }

    if (key === '-' || key === '_') {
      e.preventDefault();
      stepZoomOut();
      return;
    }

    if (key === '0') {
      e.preventDefault();
      fitToScreen();
      return;
    }

    if (mod) {
      return;
    }

    if (key === '1') {
      setActualSize();
    } else if (key === 'h') {
      toggleFlipH();
    } else if (key === 'v') {
      toggleFlipV();
    } else if (key === 'b') {
      setBrushMode(false);
    } else if (key === 'e') {
      setBrushMode(true);
    } else if (e.key === '?') {
      toggleShortcuts();
    }
  };

  const handleKeyUp = (e: KeyboardEvent): void => {
    if (e.key === 'Control' || e.key === 'Meta') {
      isModHeld = false;
      syncDragCursor();
      return;
    }
    if (e.code === 'Space') {
      isSpaceHeld = false;
      endPan();
      syncDragCursor();
    }
  };

  const handleWindowBlur = (): void => {
    isSpaceHeld = false;
    isModHeld = false;
    endPan();
    syncDragCursor();
  };

  const handleDocumentClick = (e: MouseEvent): void => {
    if (shortcutsPopover.hidden) {
      return;
    }
    const target = e.target;
    if (
      target instanceof Node &&
      !shortcutsPopover.contains(target) &&
      !shortcutsBtn.contains(target)
    ) {
      toggleShortcuts(false);
    }
  };

  const handleBrushClick = (): void => setBrushMode(false);
  const handleEraserClick = (): void => setBrushMode(true);
  const handleColorInput = (): void => {
    painter.loadConfig({ color: colorInput.value });
  };
  const handleSizeInput = (): void => {
    setBrushSize(Number.parseInt(sizeInput.value, 10));
  };
  const handleUndo = (): void => painter.undo();
  const handleRedo = (): void => painter.redo();
  const handleClear = (): void => painter.clear();
  const handleRotateLeft = (): void => rotateBy(-ROTATE_STEP_DEG);
  const handleRotateRight = (): void => rotateBy(ROTATE_STEP_DEG);
  const handleShortcutsClick = (): void => toggleShortcuts();

  brushBtn.addEventListener('click', handleBrushClick);
  eraserBtn.addEventListener('click', handleEraserClick);
  colorInput.addEventListener('input', handleColorInput);
  sizeInput.addEventListener('input', handleSizeInput);
  undoBtn.addEventListener('click', handleUndo);
  redoBtn.addEventListener('click', handleRedo);
  clearBtn.addEventListener('click', handleClear);

  zoomOutBtn.addEventListener('click', stepZoomOut);
  zoomReadout.addEventListener('click', setActualSize);
  zoomInBtn.addEventListener('click', stepZoomIn);
  fitBtn.addEventListener('click', fitToScreen);
  rotateLeftBtn.addEventListener('click', handleRotateLeft);
  rotateReadout.addEventListener('click', resetRotation);
  rotateRightBtn.addEventListener('click', handleRotateRight);
  flipHBtn.addEventListener('click', toggleFlipH);
  flipVBtn.addEventListener('click', toggleFlipV);
  resetBtn.addEventListener('click', resetView);
  shortcutsBtn.addEventListener('click', handleShortcutsClick);

  viewport.addEventListener('wheel', handleWheel, { passive: false });
  viewport.addEventListener('pointerdown', handlePanPointerDown, {
    capture: true,
  });
  viewport.addEventListener('pointermove', handlePanPointerMove, {
    capture: true,
  });
  viewport.addEventListener('pointerup', endPan, { capture: true });
  viewport.addEventListener('pointercancel', endPan, { capture: true });
  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  window.addEventListener('blur', handleWindowBlur);
  document.addEventListener('click', handleDocumentClick);

  return {
    actions: {
      undo: handleUndo,
      redo: handleRedo,
      clear: handleClear,
      setBrush: handleBrushClick,
      setEraser: handleEraserClick,
      zoomIn: stepZoomIn,
      zoomOut: stepZoomOut,
      fit: fitToScreen,
      actualSize: setActualSize,
      rotateLeft: handleRotateLeft,
      rotateRight: handleRotateRight,
      resetRotation,
      flipH: toggleFlipH,
      flipV: toggleFlipV,
      resetView,
      toggleShortcuts: handleShortcutsClick,
    },
    destroy: () => {
      resizeObserver.disconnect();
      brushBtn.removeEventListener('click', handleBrushClick);
      eraserBtn.removeEventListener('click', handleEraserClick);
      colorInput.removeEventListener('input', handleColorInput);
      sizeInput.removeEventListener('input', handleSizeInput);
      undoBtn.removeEventListener('click', handleUndo);
      redoBtn.removeEventListener('click', handleRedo);
      clearBtn.removeEventListener('click', handleClear);

      zoomOutBtn.removeEventListener('click', stepZoomOut);
      zoomReadout.removeEventListener('click', setActualSize);
      zoomInBtn.removeEventListener('click', stepZoomIn);
      fitBtn.removeEventListener('click', fitToScreen);
      rotateLeftBtn.removeEventListener('click', handleRotateLeft);
      rotateReadout.removeEventListener('click', resetRotation);
      rotateRightBtn.removeEventListener('click', handleRotateRight);
      flipHBtn.removeEventListener('click', toggleFlipH);
      flipVBtn.removeEventListener('click', toggleFlipV);
      resetBtn.removeEventListener('click', resetView);
      shortcutsBtn.removeEventListener('click', handleShortcutsClick);

      viewport.removeEventListener('wheel', handleWheel);
      viewport.removeEventListener('pointerdown', handlePanPointerDown, {
        capture: true,
      });
      viewport.removeEventListener('pointermove', handlePanPointerMove, {
        capture: true,
      });
      viewport.removeEventListener('pointerup', endPan, { capture: true });
      viewport.removeEventListener('pointercancel', endPan, { capture: true });
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('click', handleDocumentClick);

      painter.destroy();
      page.remove();
    },
  };
}
