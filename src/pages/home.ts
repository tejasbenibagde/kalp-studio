interface CanvasPreset {
  id: 'landscape' | 'square' | 'portrait';
  label: string;
  width: number;
  height: number;
}

const PRESETS: readonly CanvasPreset[] = [
  { id: 'landscape', label: 'Landscape', width: 1280, height: 720 },
  { id: 'square', label: 'Square', width: 1024, height: 1024 },
  { id: 'portrait', label: 'Portrait', width: 900, height: 1200 },
];

export function renderHomePage(container: HTMLElement): () => void {
  const page = document.createElement('section');
  page.className = 'home-page';

  const hero = document.createElement('div');
  hero.className = 'home-hero';

  const title = document.createElement('h1');
  title.className = 'home-title';
  title.textContent = 'A quiet studio for drawing and canvas work.';

  const subtitle = document.createElement('p');
  subtitle.className = 'home-subtitle';
  subtitle.textContent =
    'Start with a blank artboard or choose a canvas size below to open the editor.';

  const cta = document.createElement('a');
  cta.className = 'home-cta';
  cta.href = '#/editor';
  cta.textContent = 'Open Editor';

  hero.append(title, subtitle, cta);

  const presetsSection = document.createElement('div');
  presetsSection.className = 'home-presets-section';

  const heading = document.createElement('h2');
  heading.className = 'section-heading';
  heading.textContent = 'Start from a canvas size';

  const grid = document.createElement('div');
  grid.className = 'preset-grid';

  for (const preset of PRESETS) {
    const card = document.createElement('a');
    card.className = 'preset-card';
    card.href = `#/editor?w=${preset.width}&h=${preset.height}`;

    const preview = document.createElement('div');
    preview.className = 'preset-preview';
    preview.setAttribute('aria-hidden', 'true');

    const frame = document.createElement('div');
    frame.className = `preset-frame preset-frame--${preset.id}`;
    preview.append(frame);

    const meta = document.createElement('div');
    meta.className = 'preset-meta';

    const presetTitle = document.createElement('span');
    presetTitle.className = 'preset-title';
    presetTitle.textContent = preset.label;

    const dims = document.createElement('span');
    dims.className = 'preset-dims';
    dims.textContent = `${preset.width} x ${preset.height} px`;

    meta.append(presetTitle, dims);
    card.append(preview, meta);
    grid.append(card);
  }

  presetsSection.append(heading, grid);
  page.append(hero, presetsSection);
  container.replaceChildren(page);

  return () => {
    page.remove();
  };
}
