import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { cwd, pid } from 'node:process';
import { describe, expect, it } from 'vitest';
import { buildExamples } from '../scripts/build-examples.js';

describe('authored early-restoration migration', () => {
	it.each(['script', 'SCRIPT'])(
		'preserves restoration before the first stylesheet with %s tags',
		async (tag) => {
			const original = (
				await readFile(resolve(cwd(), 'demo/early.html'), 'utf8')
			)
				.replaceAll('<script>', `<${tag}>`)
				.replaceAll('</script>', `</${tag}>`);
			const restoration = original.match(
				/<script>[\s\S]*?<\/script>/i,
			)?.[0];
			expect(restoration).toContain('theme-switcher-early-demo');
			expect(original.indexOf(restoration)).toBeLessThan(
				original.indexOf('<link rel="stylesheet"'),
			);

			const directory = resolve(cwd(), `.workspace/early-head-${pid}`);
			const files = {
				'package.json': JSON.stringify({
					name: '@aarongustafson/theme-switcher',
					version: '1.1.1',
				}),
				'examples/index.json': JSON.stringify({
					schemaVersion: 1,
					repository: 'aarongustafson/theme-switcher',
					component: {
						package: '@aarongustafson/theme-switcher',
						tagName: 'theme-switcher',
					},
					publicFiles: [],
					styles: ['styles.css'],
					pages: [
						{
							output: 'demo/index.html',
							title: 'Theme examples',
							eyebrow: 'Examples',
							registration: 'register.html',
							sections: [{ example: 'early/example.json' }],
						},
					],
				}),
				'examples/page.html':
					'<!doctype html><html lang="en"><head><title>{{title}}</title></head><body>{{content}}{{registration}}</body></html>',
				'examples/register.html': '',
				'examples/styles.css':
					':root[data-theme="dark"] { color-scheme: dark; }',
				'examples/early/example.json': JSON.stringify({
					id: 'prepaint-restoration',
					title: 'Restore before styles load',
					lang: 'en',
					dir: 'ltr',
					description: 'description.html',
					labels: {
						code: 'Restoration code',
						live: 'Saved appearance',
					},
					frame: {
						title: 'Early theme restoration',
						openLabel: 'Open early restoration',
						height: 240,
					},
					live: {
						context: 'document',
						html: 'live.html',
						head: 'head.html',
						registration: 'registration.html',
						output: 'demo/early.html',
					},
					sources: [],
				}),
				'examples/early/description.html':
					'<p>Restore the saved choice before styles load.</p>',
				'examples/early/live.html':
					'<theme-switcher storage-key="theme-switcher-early-demo" label="Saved appearance"></theme-switcher>',
				'examples/early/head.html': restoration,
				'examples/early/registration.html': '',
			};

			try {
				await mkdir(resolve(directory, 'examples/early'), {
					recursive: true,
				});
				for (const [file, contents] of Object.entries(files))
					await writeFile(resolve(directory, file), contents);
				const outputs = await buildExamples({
					cwd: directory,
					write: false,
				});
				const generated = outputs.get('demo/early.html');
				const restoredAt = generated.indexOf('<script>');
				expect(restoredAt).toBeGreaterThan(-1);
				expect(
					restoredAt,
					'Saved theme restoration must run in the head before CSS, not in late body registration.',
				).toBeLessThan(generated.indexOf('<style>'));
			} finally {
				await rm(directory, { recursive: true, force: true });
			}
		},
	);
});
