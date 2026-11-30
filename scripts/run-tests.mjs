// `npm test`: runs every scripts/test-*.mjs file in name order. Each file checks
// its own numbers and throws on the first failure.
import { readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const dir = dirname(fileURLToPath(import.meta.url));
const files = readdirSync(dir).filter((f) => /^test-.*\.mjs$/.test(f)).sort();
for (const f of files) {
	console.log(`\n# ${f}`);
	await import(pathToFileURL(join(dir, f)).href);
}
console.log(`\nAll ${files.length} test files passed.`);
