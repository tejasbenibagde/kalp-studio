import { Canvas } from 'fuderu';

export interface EditorDimensions {
  width: number;
  height: number;
}

export function renderEditorPage(
  container: HTMLElement,
  dimensions: EditorDimensions,
): () => void {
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
  brushBtn.setAttribute('aria-pressed', 'true');

  const eraserBtn = document.createElement('button');
  eraserBtn.type = 'button';
  eraserBtn.className = 'tool-btn';
  eraserBtn.textContent = 'Eraser';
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

  const redoBtn = document.createElement('button');
  redoBtn.type = 'button';
  redoBtn.className = 'action-btn';
  redoBtn.textContent = 'Redo';

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'action-btn';
  clearBtn.textContent = 'Clear';

  rightGroup.append(dimsLabel, undoBtn, redoBtn, clearBtn);
  toolbar.append(leftGroup, rightGroup);

  const stage = document.createElement('div');
  stage.className = 'editor-stage';

  const frame = document.createElement('div');
  frame.className = 'canvas-frame';

  const canvasEl = document.createElement('canvas');
  canvasEl.className = 'editor-canvas';
  canvasEl.width = width;
  canvasEl.height = height;
  canvasEl.setAttribute('aria-label', 'Drawing canvas');

  frame.append(canvasEl);
  stage.append(frame);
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

  let lastWidth = '';
  const syncFrameSize = (): void => {
    if (stage.clientWidth === 0 || stage.clientHeight === 0) {
      return;
    }
    const style = window.getComputedStyle(stage);
    const padX =
      Number.parseFloat(style.paddingLeft || '0') +
      Number.parseFloat(style.paddingRight || '0');
    const padY =
      Number.parseFloat(style.paddingTop || '0') +
      Number.parseFloat(style.paddingBottom || '0');
    const availW = Math.max(1, stage.clientWidth - padX);
    const availH = Math.max(1, stage.clientHeight - padY);
    const scale = Math.min(availW / width, availH / height, 1);
    const nextWidth = `${Math.max(1, Math.floor(width * scale))}px`;
    if (nextWidth !== lastWidth) {
      lastWidth = nextWidth;
      frame.style.width = nextWidth;
      painter.applyDisplaySize('responsive');
    }
  };

  syncFrameSize();

  const resizeObserver = new ResizeObserver(syncFrameSize);
  resizeObserver.observe(stage);

  const handleBrushClick = (): void => {
    painter.setEraser(false);
    brushBtn.setAttribute('aria-pressed', 'true');
    eraserBtn.setAttribute('aria-pressed', 'false');
  };

  const handleEraserClick = (): void => {
    painter.setEraser(true);
    brushBtn.setAttribute('aria-pressed', 'false');
    eraserBtn.setAttribute('aria-pressed', 'true');
  };

  const handleColorInput = (): void => {
    painter.loadConfig({ color: colorInput.value });
  };

  const handleSizeInput = (): void => {
    const size = Number.parseInt(sizeInput.value, 10);
    sizeValue.textContent = `${size} px`;
    painter.loadConfig({ size });
  };

  const handleUndo = (): void => {
    painter.undo();
  };

  const handleRedo = (): void => {
    painter.redo();
  };

  const handleClear = (): void => {
    painter.clear();
  };

  brushBtn.addEventListener('click', handleBrushClick);
  eraserBtn.addEventListener('click', handleEraserClick);
  colorInput.addEventListener('input', handleColorInput);
  sizeInput.addEventListener('input', handleSizeInput);
  undoBtn.addEventListener('click', handleUndo);
  redoBtn.addEventListener('click', handleRedo);
  clearBtn.addEventListener('click', handleClear);

  return () => {
    resizeObserver.disconnect();
    brushBtn.removeEventListener('click', handleBrushClick);
    eraserBtn.removeEventListener('click', handleEraserClick);
    colorInput.removeEventListener('input', handleColorInput);
    sizeInput.removeEventListener('input', handleSizeInput);
    undoBtn.removeEventListener('click', handleUndo);
    redoBtn.removeEventListener('click', handleRedo);
    clearBtn.removeEventListener('click', handleClear);
    painter.destroy();
    page.remove();
  };
}
