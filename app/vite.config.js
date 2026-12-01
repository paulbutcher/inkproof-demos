// Copyright (c) 2026 Paul Butcher. All rights reserved.
// Released under Apache 2.0 license as described in the file LICENSE.
import lasm from '@lasm/cli/vite';
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';

const web = new URL('./web/', import.meta.url).pathname;
const pages = ['index.html', ...readdirSync(web, { withFileTypes: true }).filter(d => d.isDirectory() && d.name !== 'public').map(d => `${d.name}/index.html`),
  'bench/10m/index.html', 'bench/600-series/index.html'];

// The reference page runs uPlot from npm, which is a development dependency and so is copied beside it, not bundled.
const uplot = {
  name: 'uplot-reference',
  writeBundle() {
    mkdirSync(new URL('./dist/bench/', import.meta.url), { recursive: true });
    for (const f of ['uPlot.iife.min.js', 'uPlot.min.css'])
      copyFileSync(new URL(`./node_modules/uplot/dist/${f}`, import.meta.url), new URL(`./dist/bench/${f}`, import.meta.url));
  },
};

export default {
  root: 'web',
  base: './',
  plugins: [lasm(), uplot],
  build: { rollupOptions: { input: pages.map(p => web + p) }, outDir: '../dist', emptyOutDir: true },
  server: { fs: { allow: ['..', '../..'] } },
};
