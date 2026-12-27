import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src',
  plugins: [
    {
      name: 'inject-renderer-entry',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          if (html.includes('renderer.ts')) {
            return html;
          }
          return html.replace(
            '</head>',
            '    <script type="module" src="./renderer.ts"></script>\n  </head>',
          );
        },
      },
    },
  ],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    hmr: false,
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
});
