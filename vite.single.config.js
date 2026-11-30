import { svelte } from '@sveltejs/vite-plugin-svelte';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig } from 'vite';

// One self-contained HTML file (JS, CSS, fonts and data inlined):
//   npm run build:single  ->  build-single/index.html
// Useful for sharing the site as a single attachment or opening it from disk.
// Shorter scoped class names than Svelte's default `svelte-` + 6–7 characters: they appear about
// 2,000 times in the file, so this saves about 15 KB of the 600 KB budget (tests/perf.cjs). Each
// component still gets its own name (5 base-36 characters of the same hash of its file name).
const cssHash = ({ css, filename, hash }) => 's' + hash(filename === '(unknown)' ? css : (filename ?? css)).slice(-5);

export default defineConfig({
	root: 'single',
	plugins: [svelte({ configFile: false, compilerOptions: { cssHash } }), viteSingleFile()],
	build: { outDir: '../build-single', emptyOutDir: true }
});
