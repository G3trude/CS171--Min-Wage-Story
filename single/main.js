// Entry for the single-file build (`npm run build:single`): mounts the same page
// component SvelteKit uses, without the router, so the whole site is one HTML file.
import { mount } from 'svelte';
import '../src/app.css';
import Page from '../src/routes/+page.svelte';

mount(Page, { target: document.getElementById('app') });
