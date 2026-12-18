import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { cwd } from 'node:process';
import { describe, expect, it, vi } from 'vitest';
import { buildExamples } from '../scripts/build-examples.js';

describe('authored example contracts', () => {
	it('builds every public walkthrough and isolated document from declared sources', async () => {
		const outputs = await buildExamples({ write: false });
		const catalog = JSON.parse(outputs.get('examples/catalog.json'));
		expect(catalog.examples).toHaveLength(19);
		for (const example of catalog.examples) {
			expect(example.storybook).toBe(false);
			expect(example.storybookReason.trim()).not.toBe('');
		}
		for (const name of [
			'index',
			'esm',
			'unpkg',
			'documents',
			'extra',
			'early',
			'storage',
			'cookie',
			'fallback',
		])
			expect(outputs.has(`demo/${name}.html`)).toBe(true);
		const early = outputs.get('demo/early.html');
		expect(early.indexOf('theme-switcher-early-demo')).toBeLessThan(
			early.indexOf('<style>'),
		);
		expect(outputs.get('demo/fallback.html')).not.toContain('<script');
		expect(JSON.stringify(catalog.publicFiles)).not.toContain(
			'node_modules',
		);
		expect(outputs.get('demo/index.html')).toContain(
			'https://unpkg.com/@aarongustafson/form-multi-switch@1.0.0/index.js',
		);
	});

	it('mounts translated status and refresh behavior only inside its root and cleans up', async () => {
		const { mountExample } =
			await import('../examples/generated-control/behavior.js');
		const root = document.createElement('div');
		root.innerHTML = `<theme-switcher></theme-switcher>
<output data-theme-status data-message="Choix : {value}. Résultat : {resolvedTheme}. Source : {source}."></output>
<output data-theme-error data-theme-message="Thème ({phase}) : {message}" data-enhancement-message="Contrôle ({phase}) : {message}"></output>`;
		const other = root.cloneNode(true);
		const control = root.querySelector('theme-switcher');
		const cleanup = mountExample(root);
		const detail = { value: 'dark', resolvedTheme: 'dark', source: 'user' };
		control.dispatchEvent(
			new CustomEvent('theme-switcher:change', { detail }),
		);
		expect(root.querySelector('[data-theme-status]').textContent).toBe(
			'Choix : dark. Résultat : dark. Source : user.',
		);
		expect(other.querySelector('output').textContent).toBe('');
		cleanup();
		control.dispatchEvent(
			new CustomEvent('theme-switcher:change', {
				detail: { ...detail, value: 'light' },
			}),
		);
		expect(root.querySelector('[data-theme-status]').textContent).toContain(
			'dark',
		);
		const { mountFrame } =
			await import('../examples/cookie-persistence/behavior.js');
		const frameRoot = document.createElement('div');
		frameRoot.innerHTML =
			'<iframe src="./cookie.html"></iframe><button disabled type="button">Actualiser</button>';
		const frame = frameRoot.querySelector('iframe');
		const button = frameRoot.querySelector('button');
		const reload = vi.spyOn(frame, 'src', 'set');
		const dispose = mountFrame(frameRoot);
		button.click();
		expect(reload).toHaveBeenCalledOnce();
		dispose();
		button.click();
		expect(reload).toHaveBeenCalledOnce();
		expect(button.disabled).toBe(true);
	});

	it('keeps translated walkthrough diagnostics document-scoped, literal, and removable', async () => {
		const { mountDiagnostics } =
			await import('../examples/generated-control/behavior.js');
		const root = document.createElement('main');
		root.innerHTML = `<output data-theme-error data-theme-message="Thème ({phase}) : {message}" data-enhancement-message="Contrôle ({phase}) : {message}"></output><theme-switcher></theme-switcher>`;
		document.body.append(root);
		let cleanup;
		try {
			cleanup = mountDiagnostics(document);
			const control = root.querySelector('theme-switcher');
			const output = root.querySelector('output');
			const report = () =>
				control.dispatchEvent(
					new CustomEvent('theme-switcher:error', {
						bubbles: true,
						detail: {
							phase: 'storage',
							error: new Error('<img src=x onerror=alert(1)>'),
						},
					}),
				);
			report();
			expect(output.textContent).toBe(
				'Thème (storage) : <img src=x onerror=alert(1)>',
			);
			expect(output.querySelector('img')).toBeNull();
			cleanup();
			output.textContent = '';
			report();
			expect(output.textContent).toBe('');
		} finally {
			cleanup?.();
			root.remove();
		}
	});

	it('publishes the catalog without changing release identity or disabling publishing', async () => {
		const pkg = JSON.parse(
			await readFile(resolve(cwd(), 'package.json'), 'utf8'),
		);
		const catalog = JSON.parse(
			await readFile(resolve(cwd(), 'examples/catalog.json'), 'utf8'),
		);
		expect(catalog.component.version).toBe(pkg.version);
		expect(pkg.exports['./examples/catalog.json']).toBe(
			'./examples/catalog.json',
		);
		expect(pkg.files).toContain('examples/catalog.json');
		expect(pkg.scripts.version).toContain('examples:build -- --stage');
		expect(pkg.scripts.postversion).toBe('git push --follow-tags');
	});

	it('redeploys changes to every declared runtime file and the staged license', async () => {
		const index = JSON.parse(
			await readFile(resolve(cwd(), 'examples/index.json'), 'utf8'),
		);
		const workflow = await readFile(
			resolve(cwd(), '.github/workflows/pages.yml'),
			'utf8',
		);
		const lines = workflow.split('\n').map((line) => line.trim());
		for (const file of [...index.publicFiles, 'LICENSE'])
			expect(lines).toContain(`- '${file}'`);
	});

	it('shows the authored early-restoration head script before its body without demo stylesheet URLs', async () => {
		const outputs = await buildExamples({ write: false });
		const example = JSON.parse(
			outputs.get('examples/catalog.json'),
		).examples.find(({ id }) => id === 'early-document');
		const head = await readFile(
			resolve(cwd(), 'examples/early-document/head.html'),
			'utf8',
		);
		const script = head.slice(
			0,
			head.indexOf('</script>') + '</script>'.length,
		);
		const normalize = (value) => value.replace(/\s+/g, ' ').trim();
		expect(normalize(example.sources[0].code)).toBe(normalize(script));
		expect(example.sources[1].code).toContain('<theme-switcher');
		expect(example.sources[1].code).toContain(
			'storage-key="theme-switcher-early-demo"',
		);
		expect(
			example.sources.map(({ code }) => code).join('\n'),
		).not.toContain('./demo-shell.css');
	});

	it('keeps the copyable prepaint source independent of unstaged demo styles', async () => {
		const source = await readFile(
			resolve(cwd(), 'examples/prepaint-restoration/snippet.html'),
			'utf8',
		);
		expect(source).not.toContain('./embedded.css');
		expect(source).toContain('after the restoration script');
	});
});
