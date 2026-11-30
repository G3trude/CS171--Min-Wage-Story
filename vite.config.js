import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-static';
import { defineConfig } from 'vite';

// SvelteKit 3 takes its configuration through the Vite plugin (no svelte.config.js).
export default defineConfig({
	plugins: [
		sveltekit({
			// Static build (GitHub Pages / any file host). `npm run build` -> build/
			adapter: adapter({ pages: 'build', assets: 'build' }),
			paths: { relative: true, base: process.env.BASE_PATH ?? '' }
		})
	]
});
