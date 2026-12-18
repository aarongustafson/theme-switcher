import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { serveDemo } from './theme-demo-fixture.js';

async function serveStaged(page, options) {
	await serveDemo(page, options);
	await page.route('http://code-demo.test/**', async (route) => {
		const path = new URL(route.request().url()).pathname;
		if (path.split('/').some((part) => part.startsWith('.')))
			return route.abort();
		try {
			const body = await readFile(
				new URL(`../../_site${path}`, import.meta.url),
			);
			const extension = path.split('.').at(-1);
			await route.fulfill({
				body,
				contentType:
					{
						html: 'text/html',
						js: 'text/javascript',
						css: 'text/css',
						svg: 'image/svg+xml',
					}[extension] || 'application/octet-stream',
			});
		} catch (error) {
			if (error.code !== 'ENOENT') throw error;
			await route.fulfill({ status: 404, body: 'Not staged' });
		}
	});
}

test('copied Sepia CSS paints the page and restores native colors for other themes', async ({
	page,
}) => {
	await page.setContent(
		'<!doctype html><html><head><style>body{background:Canvas;color:CanvasText}</style></head><body><p>Reading palette</p></body></html>',
	);
	const native = await page.locator('body').evaluate((element) => {
		const style = getComputedStyle(element);
		return { background: style.backgroundColor, color: style.color };
	});
	await page.addStyleTag({
		content: await readFile(
			new URL('../../examples/extra-themes/snippet.css', import.meta.url),
			'utf8',
		),
	});
	await page.locator('html').evaluate((element) => {
		element.dataset.theme = 'sepia';
	});
	await expect(page.locator('body')).toHaveCSS(
		'background-color',
		'rgb(246, 236, 214)',
	);
	await expect(page.locator('body')).toHaveCSS('color', 'rgb(73, 57, 33)');
	await page.locator('html').evaluate((element) => {
		element.dataset.theme = 'light';
	});
	await expect(page.locator('body')).toHaveCSS(
		'background-color',
		native.background,
	);
	await expect(page.locator('body')).toHaveCSS('color', native.color);
});

test('staged closure preserves keyboard, synchronization, reset, frames, and refresh', async ({
	page,
}) => {
	await serveStaged(page);
	const failures = [];
	page.on('requestfailed', (request) => failures.push(request.url()));
	page.on('response', (response) => {
		if (response.status() >= 400) failures.push(response.url());
	});
	page.on('pageerror', (error) => failures.push(error.message));
	await page.goto('http://code-demo.test/demo/index.html');
	const first = page.locator('#default');
	await expect(first).toHaveAttribute('data-multi-switch-state', 'ready');
	await first.getByRole('radio', { name: 'Light', exact: true }).focus();
	await page.keyboard.press('Space');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	await expect(page.locator('#native input[value="light"]')).toBeChecked();
	await page.locator('#native').locator('..').getByRole('button').click();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'system');
	const palette = page.frameLocator('iframe[src="./extra.html"]');
	await palette.getByRole('radio', { name: 'Sepia', exact: true }).focus();
	await page.keyboard.press('Space');
	await expect(palette.locator('html')).toHaveAttribute(
		'data-theme',
		'sepia',
	);
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'system');
	const cookie = page.frameLocator('#cookie-demo');
	await cookie.getByRole('radio', { name: 'Dark', exact: true }).focus();
	await page.keyboard.press('Space');
	await page.getByRole('button', { name: 'Refresh cookie example' }).click();
	await expect(
		cookie.getByRole('radio', { name: 'Dark', exact: true }),
	).toBeChecked();
	await expect(page.locator('#theme-status')).toContainText(
		'Preference: system',
	);
	expect(failures).toEqual([]);
});

test('staged head restores before styles, and storage failure remains nonfatal', async ({
	page,
}) => {
	await serveStaged(page);
	await page.addInitScript(() => {
		localStorage.setItem('theme-switcher-early-demo', 'dark');
		window.firstStyledTheme = null;
		new MutationObserver(() => {
			if (
				window.firstStyledTheme === null &&
				document.querySelector('style, link[rel="stylesheet"]')
			)
				window.firstStyledTheme =
					document.documentElement.dataset.theme;
		}).observe(document, { subtree: true, childList: true });
	});
	await page.goto('http://code-demo.test/demo/early.html');
	expect(await page.evaluate(() => window.firstStyledTheme)).toBe('dark');
	await expect(
		page.getByRole('radio', { name: 'Dark', exact: true }),
	).toBeChecked();
	await page.goto('http://code-demo.test/demo/storage.html');
	await expect(page.getByRole('status')).toContainText(
		'Storage intentionally blocked',
	);
	await page.getByRole('radio', { name: 'Light', exact: true }).focus();
	await page.keyboard.press('Space');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('staged native fallback submits without JavaScript at a narrow viewport', async ({
	browser,
}) => {
	const context = await browser.newContext({
		javaScriptEnabled: false,
		viewport: { width: 320, height: 800 },
	});
	try {
		const page = await context.newPage();
		await serveStaged(page);
		await page.goto('http://code-demo.test/demo/fallback.html');
		await expect(page.locator('body')).toHaveAttribute(
			'data-demo-page',
			'embedded',
		);
		const buttonStyle = await page
			.getByRole('button', { name: 'Submit to the URL' })
			.evaluate((button) => ({
				height: button.getBoundingClientRect().height,
				font: getComputedStyle(button).fontFamily,
				bodyFont: getComputedStyle(document.body).fontFamily,
			}));
		expect(buttonStyle.height).toBeGreaterThanOrEqual(44);
		expect(buttonStyle.font).toBe(buttonStyle.bodyFont);
		await page.getByRole('radio', { name: 'Dark', exact: true }).check();
		await page.getByRole('button', { name: 'Submit to the URL' }).click();
		await expect(page).toHaveURL(/fallback\.html\?theme=dark$/);
		expect(
			await page.evaluate(
				() => document.documentElement.scrollWidth <= window.innerWidth,
			),
		).toBe(true);
	} finally {
		await context.close();
	}
});

test('staged README tables scroll by keyboard at 320px', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 800 });
	await serveStaged(page);
	await page.goto('http://code-demo.test/index.html');
	const tables = page.locator('table');
	expect(await tables.count()).toBeGreaterThan(0);
	const regions = page.getByRole('region', {
		name: /^Scrollable table \d+$/,
	});
	await expect(regions).toHaveCount(await tables.count());
	await expect(tables.first()).toHaveCSS('display', 'table');
	expect(
		await regions.evaluateAll((elements) =>
			elements.every(
				(table) => getComputedStyle(table).overflowX === 'auto',
			),
		),
	).toBe(true);
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= innerWidth,
		),
	).toBe(true);
	const scroller = regions.first();
	for (let step = 0; step < 100; step++) {
		await page.keyboard.press('Tab');
		if (
			await scroller.evaluate(
				(element) => element === document.activeElement,
			)
		)
			break;
	}
	await expect(scroller).toBeFocused();
	await expect(scroller).toHaveCSS('outline-style', 'solid');
	await expect(scroller).toHaveCSS('outline-width', '2px');
	await page.keyboard.press('ArrowRight', { delay: 100 });
	await expect
		.poll(() => scroller.evaluate((element) => element.scrollLeft))
		.toBeGreaterThan(0);
});

test('walkthrough reports sibling failures once outside the selected Code tabs', async ({
	page,
}) => {
	await serveStaged(page, { tabs: true });
	await page.goto('http://code-demo.test/demo/index.html');
	const first = page.locator('#default');
	const sibling = page.locator('#native');
	await expect(sibling).toHaveAttribute('data-multi-switch-state', 'ready');
	const pair = page.locator('.code-demo-pair').filter({ has: first });
	const code = pair.getByRole('tab', { name: 'Code', exact: true });
	await code.click();
	await expect(code).toHaveAttribute('aria-selected', 'true');
	await expect(first).toBeHidden();
	const diagnostic = page.locator('#demo-errors');
	await diagnostic.evaluate((element) => {
		element.diagnosticUpdates = 0;
		element.diagnosticObserver = new MutationObserver((records) => {
			element.diagnosticUpdates += records.length;
		});
		element.diagnosticObserver.observe(element, { childList: true });
	});
	await sibling.evaluate((element) =>
		element.setAttribute('storage', 'unsupported'),
	);
	await expect(diagnostic).toHaveText(
		'Theme diagnostic (configuration): storage must be local or none.',
	);
	await expect(diagnostic).toBeVisible();
	await expect(diagnostic).toHaveAttribute('aria-live', 'polite');
	expect(
		await diagnostic.evaluate((element) => ({
			updates: element.diagnosticUpdates,
			insideTabs: Boolean(element.closest('tabbed-interface')),
		})),
	).toEqual({ updates: 1, insideTabs: false });
	await first.evaluate((element) =>
		element.dispatchEvent(
			new CustomEvent('form-multi-switch:error', {
				bubbles: true,
				detail: {
					phase: 'test',
					error: new Error('First picker failed'),
				},
			}),
		),
	);
	await expect(diagnostic).toHaveText(
		'Enhancement failed (test): First picker failed',
	);
	expect(
		await diagnostic.evaluate((element) => element.diagnosticUpdates),
	).toBe(2);
	await expect(code).toBeFocused();
});

for (const state of ['saved', 'blocked']) {
	test(`walkthrough captures ${state} startup state after a delayed behavior reload`, async ({
		page,
	}) => {
		await serveStaged(page);
		await page.goto('http://code-demo.test/demo/index.html');
		await expect(page.locator('#default')).toHaveAttribute(
			'data-multi-switch-state',
			'ready',
		);
		if (state === 'saved') {
			await page.evaluate(() =>
				localStorage.setItem('theme-switcher-demo', 'dark'),
			);
		} else {
			await page.addInitScript(() => {
				Object.defineProperty(window, 'localStorage', {
					configurable: true,
					get() {
						throw new DOMException(
							'Storage blocked for startup test.',
							'SecurityError',
						);
					},
				});
			});
		}
		let release;
		let requested = false;
		const gate = new Promise((resolve) => {
			release = resolve;
		});
		await page.route(
			/\/examples\/(?:generated-control\/behavior|assets\/generated-control)\.js$/,
			async (route) => {
				requested = true;
				await gate;
				await route.fallback();
			},
		);
		try {
			await page.reload({ waitUntil: 'commit' });
			await expect.poll(() => requested).toBe(true);
			await expect(page.locator('#default input')).toHaveCount(0);
			release();
			await expect(page.locator('#default')).toHaveAttribute(
				'data-multi-switch-state',
				'ready',
			);
			if (state === 'saved')
				await expect(page.locator('#theme-status')).toContainText(
					'Preference: dark. Resolved theme: dark.',
				);
			else
				await expect(page.locator('#demo-errors')).toContainText(
					'Theme diagnostic (storage): Storage blocked for startup test.',
				);
		} finally {
			release();
		}
	});
}
