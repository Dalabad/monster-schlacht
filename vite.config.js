import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// The version shown in the game is the number of commits. A build in a container has no git and gets it as VERSION.
function readVersion() {
  if (process.env.VERSION) return process.env.VERSION;
  try {
    return execSync('git rev-list --count HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'dev';
  }
}

export default defineConfig({
  base: './', // GitHub Pages serves the game from a subfolder
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 700, // three.js alone has 600 kB
    assetsInlineLimit: 0, // sounds load in the background and do not make the script larger
    rollupOptions: {
      output: { manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined) }, // changes far less often than the game
    },
  },
  server: {
    proxy: { '/api': 'http://127.0.0.1:8080' },
  },
  plugins: [
    {
      name: 'game-version',
      transformIndexHtml: (html) => html.replace('Version dev', `Version ${readVersion()}`),
    },
    {
      // Vite does not read the manifest, so the icons it names are placed next to it here, under the names it uses.
      // Browsers keep files in assets/ for good: a changed icon needs a new name.
      name: 'manifest-icons',
      generateBundle() {
        const { icons } = JSON.parse(readFileSync('src/images/app.webmanifest', 'utf8'));
        for (const src of new Set(icons.map((icon) => icon.src)))
          this.emitFile({
            type: 'asset',
            fileName: `assets/${src}`,
            source: readFileSync(`src/images/${src}`),
          });
      },
    },
  ],
  test: { include: ['tests/**/*.test.js'] },
});
