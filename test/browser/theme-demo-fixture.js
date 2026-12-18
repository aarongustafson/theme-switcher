import { readFile } from 'node:fs/promises';
import { serveDemo as serveSharedDemo } from './demo-fixture.js';

export { expectNativeFocus } from './demo-fixture.js';

export async function serveDemo(page, options) {
	await serveSharedDemo(page, options);
	await page.route(
		'https://unpkg.com/@aarongustafson/form-multi-switch@1.0.0/*',
		async (route) => {
			const name = new URL(route.request().url()).pathname
				.split('/')
				.at(-1);
			if (!['index.js', 'form-multi-switch.js'].includes(name))
				return route.abort();
			return route.fulfill({
				contentType: 'text/javascript',
				body: await readFile(
					new URL(
						`../../node_modules/@aarongustafson/form-multi-switch/${name}`,
						import.meta.url,
					),
				),
				headers: { 'Access-Control-Allow-Origin': '*' },
			});
		},
	);
}
