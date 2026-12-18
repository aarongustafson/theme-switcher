import { test, expect } from '@playwright/test';
import { serveDemo } from './theme-demo-fixture.js';

const origin = 'http://code-demo.test';
const tabsModule =
	'https://cdn.jsdelivr.net/npm/@aarongustafson/tabbed-interface@3.2.0/define.js';

async function rememberControl(control) {
	await control.evaluate((element) => {
		const radio = element.querySelector('input[value="dark"]');
		element.demoContinuity = {
			group: element.querySelector('fieldset'),
			legend: element.querySelector('legend'),
			radios: [...element.querySelectorAll('input')],
			text: [
				...element.querySelectorAll('[data-multi-switch-label]'),
			].map((node) => node.firstChild),
			session: element._themeSession,
			version: element._version,
			events: [],
		};
		for (const name of [
			'theme-switcher:ready',
			'theme-switcher:change',
			'form-multi-switch:ready',
			'form-multi-switch:change',
		])
			element.addEventListener(name, () =>
				element.demoContinuity.events.push(name),
			);
		radio.focus();
	});
}

async function expectContinuity(control) {
	expect(
		await control.evaluate((element) => {
			const previous = element.demoContinuity;
			return {
				group: previous.group === element.querySelector('fieldset'),
				legend: previous.legend === element.querySelector('legend'),
				radios: [...element.querySelectorAll('input')].every(
					(node, index) => node === previous.radios[index],
				),
				text: [
					...element.querySelectorAll('[data-multi-switch-label]'),
				].every(
					(node, index) => node.firstChild === previous.text[index],
				),
				session: previous.session === element._themeSession,
				version: previous.version === element._version,
				value: element.value,
				resolved: element.resolvedTheme,
				root: document.documentElement.dataset.theme,
				events: previous.events,
			};
		}),
	).toEqual({
		group: true,
		legend: true,
		radios: true,
		text: true,
		session: true,
		version: true,
		value: 'dark',
		resolved: 'dark',
		root: 'dark',
		events: [],
	});
}

for (const selector of ['#default', '#native']) {
	test(`presentation toggles preserve the actual ${selector} theme control`, async ({
		page,
	}) => {
		await serveDemo(page, { tabs: true });
		await page.goto(`${origin}/demo/index.html`);
		const control = page.locator(selector);
		const pair = page.locator('.code-demo-pair').filter({ has: control });
		const toggle = page.locator('#demo-tabs-controls button');
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await pair
			.getByRole('tab', { name: 'Live example', exact: true })
			.click();
		const dark = control.locator('input[value="dark"]');
		await dark.focus();
		await page.keyboard.press('Space');
		await rememberControl(control);
		await toggle.focus();
		await page.keyboard.press('Enter');
		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await expect(toggle).toBeFocused();
		await expectContinuity(control);
		await dark.focus();
		await toggle.evaluate((button) => button.click());
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(dark).toBeFocused();
		await expectContinuity(control);
		await expect(
			pair.getByRole('tab', { name: 'Live example', exact: true }),
		).toHaveAttribute('aria-selected', 'true');
	});

	test(`delayed initial tabs preserve the actual ${selector} theme control after DOMContentLoaded`, async ({
		page,
	}) => {
		await serveDemo(page, { tabs: true });
		let release;
		let requested = false;
		const gate = new Promise((resolve) => {
			release = resolve;
		});
		await page.route(tabsModule, async (route) => {
			requested = true;
			await gate;
			await route.fallback();
		});
		try {
			await page.goto(`${origin}/demo/index.html`, {
				waitUntil: 'domcontentloaded',
			});
			expect(await page.evaluate(() => document.readyState)).not.toBe(
				'loading',
			);
			await expect.poll(() => requested).toBe(true);
			const control = page.locator(selector);
			await control.evaluate((element) => element.ready);
			const pair = page
				.locator('.code-demo-pair')
				.filter({ has: control });
			await expect(
				pair.locator(':scope > tabbed-interface[data-demo-tabs]'),
			).toHaveAttribute('presentation', 'linear');
			const dark = control.locator('input[value="dark"]');
			await dark.focus();
			await page.keyboard.press('Space');
			await rememberControl(control);
			release();
			await expect(
				page.locator('#demo-tabs-controls button'),
			).toHaveAttribute('aria-pressed', 'true');
			await expect(
				pair.getByRole('tab', { name: 'Live example', exact: true }),
			).toHaveAttribute('aria-selected', 'true');
			await expect(dark).toBeFocused();
			await expectContinuity(control);
		} finally {
			release();
		}
	});
}
