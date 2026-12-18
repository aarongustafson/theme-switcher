import {
	readFileSync,
	existsSync,
	mkdirSync,
	cpSync,
	writeFileSync,
	rmSync,
} from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { cwd } from 'node:process';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { FormMultiSwitchElement } from '@aarongustafson/form-multi-switch';
import { ThemeSwitcherElement } from '../theme-switcher.js';

const root = pathToFileURL(`${cwd()}/`);
const manifest = JSON.parse(
	readFileSync(new URL('custom-elements.json', root), 'utf8'),
);
const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));

function fixtureGitEnvironment(inherited, globalConfig) {
	return {
		...Object.fromEntries(
			Object.entries(inherited).filter(
				([key]) => !key.startsWith('GIT_'),
			),
		),
		GIT_CONFIG_NOSYSTEM: '1',
		GIT_CONFIG_GLOBAL: globalConfig,
	};
}

function fixtureSigningSetting(file, directory, inherited) {
	return execFileSync(
		'git',
		['config', '--file', file, '--get', 'commit.gpgSign'],
		{
			cwd: directory,
			env: fixtureGitEnvironment(inherited, file),
			encoding: 'utf8',
		},
	).trim();
}

function fixtureNpmEnvironment(inherited, userConfig, globalConfig) {
	return {
		...Object.fromEntries(
			Object.entries(inherited).filter(
				([key]) => !/^npm_config_/i.test(key),
			),
		),
		npm_config_userconfig: userConfig,
		npm_config_globalconfig: globalConfig,
	};
}

describe('package contracts', () => {
	it('trims block-edge margins inside demo sections', () => {
		expect(
			readFileSync(new URL('demo/demo-shell.css', root), 'utf8'),
		).toMatch(
			/\.demo-section(?:,\s*\.api-reference)?\s*\{[^}]*\bmargin-trim:\s*block;/,
		);
	});

	it('keeps class-only exports separate from guarded registration', async () => {
		const registration = vi.spyOn(customElements, 'define');
		const { ThemeSwitcherElement: exported } = await import('../index.js');
		expect(exported).toBe(ThemeSwitcherElement);
		expect(registration).not.toHaveBeenCalled();
		const { defineThemeSwitcher } = await import('../define.js');
		expect(defineThemeSwitcher()).toBe(true);
		expect(defineThemeSwitcher()).toBe(true);
		expect(registration).not.toHaveBeenCalled();
		registration.mockRestore();
	});

	it('ships every declared export and declaration', () => {
		for (const target of Object.values(pkg.exports)) {
			for (const path of typeof target === 'string'
				? [target]
				: Object.values(target)) {
				expect(existsSync(new URL(path, root)), path).toBe(true);
				expect(pkg.files).toContain(path.replace(/^\.\//, ''));
			}
		}
		expect(pkg.dependencies['@aarongustafson/form-multi-switch']).toBe(
			'^1.0.0',
		);
	});

	it('pins the CDN example to the stable base and current theme-switcher version', () => {
		const demo = readFileSync(new URL('demo/unpkg.html', root), 'utf8');
		expect(demo).toContain(
			'https://unpkg.com/@aarongustafson/form-multi-switch@1.0.0/index.js',
		);
		expect(demo).toContain(
			`https://unpkg.com/@aarongustafson/theme-switcher@${pkg.version}/define.js`,
		);
		expect(readFileSync(new URL('demo/esm.html', root), 'utf8')).toContain(
			`https://esm.sh/${pkg.name}@${pkg.version}/theme-switcher.js`,
		);
	});

	it('isolates fixture children from inherited Git redirection and config injection', () => {
		const fixtureRoot = join(
			cwd(),
			'.workspace',
			`theme-git-env-${process.pid}`,
		);
		const directory = join(fixtureRoot, 'checkout');
		const decoy = join(fixtureRoot, 'decoy');
		const emptyConfig = join(fixtureRoot, 'empty.gitconfig');
		const developerConfig = join(fixtureRoot, 'developer.gitconfig');
		const sentinel = join(decoy, 'index.sentinel');
		try {
			mkdirSync(directory, { recursive: true });
			mkdirSync(decoy, { recursive: true });
			writeFileSync(emptyConfig, '');
			writeFileSync(developerConfig, '[commit]\n\tgpgSign = true\n');
			writeFileSync(sentinel, 'synthetic index sentinel\n');
			// Bootstrap decoys independently of the environment helper under test.
			const ordinaryEnvironment = Object.fromEntries(
				Object.entries(process.env).filter(
					([key]) => !key.startsWith('GIT_'),
				),
			);
			const bootstrap = {
				...ordinaryEnvironment,
				GIT_CONFIG_NOSYSTEM: '1',
				GIT_CONFIG_GLOBAL: emptyConfig,
			};
			for (const cwd of [directory, decoy]) {
				execFileSync('git', ['init', '--quiet'], {
					cwd,
					env: bootstrap,
				});
				execFileSync('git', ['config', 'commit.gpgSign', 'false'], {
					cwd,
					env: bootstrap,
				});
			}
			expect(
				fixtureSigningSetting(
					developerConfig,
					directory,
					ordinaryEnvironment,
				),
			).toBe('true');
			const environment = fixtureGitEnvironment(
				{
					...ordinaryEnvironment,
					GIT_DIR: join(decoy, '.git'),
					GIT_WORK_TREE: decoy,
					GIT_INDEX_FILE: sentinel,
					GIT_CONFIG_GLOBAL: developerConfig,
					GIT_CONFIG_SYSTEM: developerConfig,
					GIT_CONFIG_COUNT: '2',
					GIT_CONFIG_KEY_0: 'commit.gpgSign',
					GIT_CONFIG_VALUE_0: 'true',
					GIT_CONFIG_KEY_1: 'gpg.program',
					GIT_CONFIG_VALUE_1: 'unavailable-release-fixture-gpg',
					GIT_CONFIG_PARAMETERS: "'tag.gpgSign=true'",
					GIT_FUTURE_FIXTURE: 'must not leak',
					RELEASE_FIXTURE_ORDINARY: 'preserved',
				},
				emptyConfig,
			);
			expect(
				execFileSync('git', ['rev-parse', '--show-toplevel'], {
					cwd: directory,
					env: environment,
					encoding: 'utf8',
				}).trim(),
			).toBe(directory);
			const child = JSON.parse(
				execFileSync(
					process.execPath,
					[
						'-p',
						'JSON.stringify({git: Object.keys(process.env).filter(key => key.startsWith("GIT_")).sort(), path: process.env.PATH, ordinary: process.env.RELEASE_FIXTURE_ORDINARY})',
					],
					{ cwd: directory, env: environment, encoding: 'utf8' },
				),
			);
			expect(child).toEqual({
				git: ['GIT_CONFIG_GLOBAL', 'GIT_CONFIG_NOSYSTEM'],
				path: process.env.PATH,
				ordinary: 'preserved',
			});
			writeFileSync(join(directory, 'tracked.txt'), 'fixture only\n');
			execFileSync('git', ['add', 'tracked.txt'], {
				cwd: directory,
				env: environment,
			});
			expect(
				execFileSync('git', ['diff', '--cached', '--name-only'], {
					cwd: directory,
					env: environment,
					encoding: 'utf8',
				}),
			).toBe('tracked.txt\n');
			expect(readFileSync(sentinel, 'utf8')).toBe(
				'synthetic index sentinel\n',
			);
		} finally {
			rmSync(fixtureRoot, { recursive: true, force: true });
		}
	});

	it.each([
		{ starting: '8.7.6', next: '9.8.7' },
		{ starting: '9.8.7-beta.1+build.1', next: '9.8.7-beta.2' },
	])(
		'updates authored pins, generated demos, and release hooks from $starting to $next despite inherited signing settings',
		({ starting, next }) => {
			const fixtureRoot = join(
				cwd(),
				'.workspace',
				`theme-version-${process.pid}`,
			);
			const directory = join(fixtureRoot, 'checkout');
			const remote = join(fixtureRoot, 'remote.git');
			try {
				mkdirSync(directory, { recursive: true });
				const developerConfig = join(
					fixtureRoot,
					'developer.gitconfig',
				);
				writeFileSync(
					developerConfig,
					'[commit]\n\tgpgSign = true\n[tag]\n\tgpgSign = true\n[user]\n\tsigningKey = release-fixture-test-key\n[gpg]\n\tprogram = unavailable-release-fixture-gpg\n',
				);
				const inheritedEnvironment = {
					...process.env,
					GIT_CONFIG_GLOBAL: developerConfig,
				};
				expect(
					fixtureSigningSetting(
						developerConfig,
						directory,
						inheritedEnvironment,
					),
				).toBe('true');
				const emptyConfig = join(fixtureRoot, 'empty.gitconfig');
				writeFileSync(emptyConfig, '');
				const environment = fixtureGitEnvironment(
					inheritedEnvironment,
					emptyConfig,
				);
				const home = join(fixtureRoot, 'npm-home');
				const developerNpmConfig = join(home, '.npmrc');
				const developerGlobalNpmConfig = join(
					fixtureRoot,
					'developer-global.npmrc',
				);
				mkdirSync(home, { recursive: true });
				writeFileSync(
					developerNpmConfig,
					'ignore-scripts=true\ngit-tag-version=false\n',
				);
				writeFileSync(
					developerGlobalNpmConfig,
					'ignore-scripts=true\ngit-tag-version=false\n',
				);
				const npmInheritedEnvironment = {
					...environment,
					HOME: home,
					npm_config_ignore_scripts: 'true',
					NPM_CONFIG_GIT_TAG_VERSION: 'false',
					npm_config_userconfig: developerNpmConfig,
					NPM_CONFIG_GLOBALCONFIG: developerGlobalNpmConfig,
				};
				const userNpmConfig = join(fixtureRoot, 'empty-user.npmrc');
				const globalNpmConfig = join(fixtureRoot, 'empty-global.npmrc');
				writeFileSync(userNpmConfig, '');
				writeFileSync(globalNpmConfig, '');
				const npmEnvironment = fixtureNpmEnvironment(
					npmInheritedEnvironment,
					userNpmConfig,
					globalNpmConfig,
				);
				const run = (command, args, options) =>
					execFileSync(command, args, {
						env: command === 'npm' ? npmEnvironment : environment,
						...options,
					});
				for (const file of [
					'scripts',
					'examples',
					'demo',
					'.prettierrc',
					'index.js',
					'define.js',
					'theme-switcher.js',
					'custom-elements.json',
					'test',
					'vitest.config.js',
					'.github',
					'.gitignore',
				])
					cpSync(new URL(file, root), join(directory, file), {
						recursive: true,
					});
				writeFileSync(
					join(directory, 'package.json'),
					JSON.stringify({
						...pkg,
						version: starting,
					}),
				);
				for (const provider of ['esm', 'unpkg']) {
					const path = join(
						directory,
						'examples',
						provider,
						'snippet.html',
					);
					writeFileSync(
						path,
						readFileSync(path, 'utf8').replaceAll(
							`${pkg.name}@${pkg.version}/`,
							`${pkg.name}@${starting}/`,
						),
					);
				}
				writeFileSync(
					join(directory, 'demo/early.html'),
					'<!-- Previous generated child output -->',
				);
				run('git', ['init', '--quiet', '-b', 'main'], {
					cwd: directory,
				});
				run('git', ['config', 'user.name', 'Release fixture'], {
					cwd: directory,
				});
				run('git', ['config', 'user.email', 'release@example.test'], {
					cwd: directory,
				});
				run('git', ['init', '--bare', '--quiet', remote]);
				run('git', ['remote', 'add', 'origin', remote], {
					cwd: directory,
				});
				run('git', ['add', '.'], { cwd: directory });
				run('git', ['commit', '--quiet', '-m', 'Fixture baseline'], {
					cwd: directory,
				});
				run('git', ['push', '--quiet', '-u', 'origin', 'main'], {
					cwd: directory,
				});
				for (const [setting, expected] of [
					['userconfig', userNpmConfig],
					['globalconfig', globalNpmConfig],
				])
					expect(
						run('npm', ['config', 'get', setting], {
							cwd: directory,
							encoding: 'utf8',
						}).trim(),
					).toBe(expected);
				run('npm', ['version', next], {
					cwd: directory,
					stdio: 'pipe',
				});
				for (const file of ['esm.html', 'unpkg.html']) {
					const demo = readFileSync(
						join(directory, 'demo', file),
						'utf8',
					);
					expect(demo).toContain(`${pkg.name}@${next}/`);
				}
				for (const provider of ['esm', 'unpkg']) {
					const authored = readFileSync(
						join(directory, 'examples', provider, 'snippet.html'),
						'utf8',
					);
					expect(authored).toContain(`${pkg.name}@${next}/`);
					expect(authored).not.toContain(`${pkg.name}@${starting}/`);
				}
				expect(
					readFileSync(join(directory, 'demo/unpkg.html'), 'utf8'),
				).toContain('@aarongustafson/form-multi-switch@1.0.0/index.js');
				const staged = run(
					'git',
					['show', '--pretty=format:', '--name-only', 'HEAD'],
					{
						cwd: directory,
						encoding: 'utf8',
					},
				);
				for (const file of [
					'demo/esm.html',
					'demo/unpkg.html',
					'examples/catalog.json',
					'examples/esm/snippet.html',
					'examples/unpkg/snippet.html',
					'demo/early.html',
				])
					expect(staged.split('\n')).toContain(file);
				expect(
					JSON.parse(
						readFileSync(
							join(directory, 'examples/catalog.json'),
							'utf8',
						),
					).component.version,
				).toBe(next);
				run(
					'npm',
					[
						'run',
						'test:run',
						'--',
						'test/example-catalog.test.js',
						'--reporter=dot',
					],
					{ cwd: directory, stdio: 'pipe' },
				);
				expect(
					run('git', ['status', '--porcelain'], {
						cwd: directory,
						encoding: 'utf8',
					}),
				).toBe('');
				expect(
					run(
						'git',
						['ls-remote', '--tags', 'origin', `refs/tags/v${next}`],
						{ cwd: directory, encoding: 'utf8' },
					),
				).toContain(`refs/tags/v${next}`);
				expect(
					run(
						'git',
						['--git-dir', remote, 'rev-parse', 'refs/heads/main'],
						{
							encoding: 'utf8',
						},
					).trim(),
				).toBe(
					run('git', ['rev-parse', 'HEAD'], {
						cwd: directory,
						encoding: 'utf8',
					}).trim(),
				);
				expect(pkg.scripts.postversion).toBe('git push --follow-tags');
			} finally {
				rmSync(fixtureRoot, { recursive: true, force: true });
			}
		},
		20000,
	);

	const restorationScripts = [
		...readFileSync(new URL('README.md', root), 'utf8').matchAll(
			/```html\n<script>([\s\S]*?)<\/script>\n```/g,
		),
	].map((match) => match[1]);

	describe('documented early restoration scripts', () => {
		it.each([
			['localStorage', 0, 'dark', '', 'dark'],
			['literal System', 0, 'system', '', 'system'],
			['cookie fallback', 1, null, 'theme-switcher=dark', 'dark'],
			[
				'localStorage precedence',
				1,
				'light',
				'theme-switcher=dark',
				'light',
			],
			[
				'unsupported local value',
				1,
				'unknown',
				'theme-switcher=dark',
				'dark',
			],
			[
				'blocked localStorage',
				1,
				new Error('Blocked'),
				'theme-switcher=dark',
				'dark',
			],
			['malformed cookie', 1, null, 'theme-switcher=%broken', 'system'],
			[
				'no valid saved choice',
				1,
				'unknown',
				'theme-switcher=unknown',
				'system',
			],
		])(
			'restores %s with System as the fallback for invalid data',
			(_name, index, saved, cookie, expected) => {
				const setAttribute = vi.fn();
				const diagnostics = { warn: vi.fn() };
				const readCookie = vi.fn(() => cookie);
				runInNewContext(restorationScripts[index], {
					document: {
						get cookie() {
							return readCookie();
						},
						documentElement: { setAttribute },
					},
					localStorage: {
						getItem: () => {
							if (saved instanceof Error) throw saved;
							return saved;
						},
					},
					console: diagnostics,
				});
				expect(setAttribute).toHaveBeenCalledWith(
					'data-theme',
					expected,
				);
				if (['system', 'light', 'dark'].includes(saved))
					expect(readCookie).not.toHaveBeenCalled();
				if (saved instanceof Error || cookie.includes('%broken'))
					expect(diagnostics.warn).toHaveBeenCalled();
			},
		);
	});

	it('rejects conflicting custom-element registrations explicitly', async () => {
		const { defineThemeSwitcher } = await import('../define.js');
		const registration = vi
			.spyOn(customElements, 'get')
			.mockReturnValue(class extends HTMLElement {});
		try {
			expect(() => defineThemeSwitcher()).toThrow(/already registered/);
		} finally {
			registration.mockRestore();
		}
	});

	it('keeps demos paired and documents the current storage API', () => {
		const html = readFileSync(new URL('demo/index.html', root), 'utf8');
		const template = document.createElement('template');
		template.innerHTML = html;
		const pairs = template.content.querySelectorAll('.code-demo-pair');
		expect(pairs.length).toBeGreaterThanOrEqual(9);
		for (const pair of pairs) {
			const host = pair.firstElementChild;
			expect(host.tagName).toBe('TABBED-INTERFACE');
			expect(host.hasAttribute('data-demo-tabs')).toBe(true);
			expect(host.getAttribute('presentation')).toBe('linear');
			expect(
				host.querySelector(':scope > micro-lighter > pre > code'),
			).not.toBeNull();
			expect(host.querySelector(':scope > .demo')).not.toBeNull();
			expect(
				[...host.querySelectorAll(':scope > [data-demo-tab]')].map(
					(node) => node.dataset.demoTab,
				),
			).toEqual(['code', 'live']);
		}
		for (const frame of template.content.querySelectorAll('iframe')) {
			expect(frame.title.trim()).not.toBe('');
		}
		for (const file of [
			'README.md',
			'demo/index.html',
			'demo/extra.html',
		]) {
			const text = readFileSync(new URL(file, root), 'utf8');
			expect(text).not.toContain('no-persist');
			expect(text).toContain('storage="none"');
		}
		expect(html).toContain('cookie');
		expect(
			template.content.querySelector('script[type="importmap"]')
				.textContent,
		).toContain('@aarongustafson/form-multi-switch');
	});

	it('keeps the manual alternative’s authored radio defaults after enhancement and API changes', async () => {
		const template = document.createElement('template');
		template.innerHTML = readFileSync(
			new URL('demo/index.html', root),
			'utf8',
		);
		const control = template.content.querySelector(
			'#native-radios theme-switcher',
		);
		const fieldset = control.querySelector('fieldset');
		expect(fieldset).not.toBeNull();
		document.body.append(control);
		await control.ready;
		expect(control.querySelector('fieldset')).toBe(fieldset);
		expect(control.label).toBe('Color theme');
		expect(control.name).toBe('theme');
		control.value = 'dark';
		expect(control.value).toBe('dark');
		expect(
			[...control.querySelectorAll('input')].map((input) => [
				input.value,
				input.defaultChecked,
			]),
		).toEqual([
			['system', true],
			['light', false],
			['dark', false],
		]);
		control.remove();
	});

	it('leads the demo with an empty control and retains authored and native-only alternatives', () => {
		const template = document.createElement('template');
		template.innerHTML = readFileSync(
			new URL('demo/index.html', root),
			'utf8',
		);
		const controls = template.content.querySelectorAll('theme-switcher');
		expect(controls[0].id).toBe('default');
		expect(controls[0].childElementCount).toBe(0);
		expect(controls[0].textContent.trim()).toBe('');
		expect(controls[0].closest('.demo-section').id).toBe(
			'generated-control',
		);
		expect(
			template.content.querySelector(
				'#native-radios theme-switcher fieldset',
			),
		).not.toBeNull();
		expect(
			template.content.querySelector('iframe[src="./fallback.html"]'),
		).not.toBeNull();
		expect(
			template.content.querySelector(
				'a[href="https://github.com/aarongustafson/form-multi-switch"]',
			),
		).not.toBeNull();
	});

	it('keeps forced-color paint overrides on masks that inherit label colors', () => {
		const css = readFileSync(new URL('demo/styles.css', root), 'utf8');
		const mask = css.match(
			/@media \(forced-colors: active\) \{\s*(\.icons \[data-multi-switch-choice\]::before \{[^}]+\})/,
		)?.[0];
		expect(mask).toContain('background: currentColor;');
		expect(mask).toContain('forced-color-adjust: none;');
		expect(css).not.toContain('.icons [data-selected]::before');
	});

	it('demonstrates Arabic icon labels with inherited language and direction', () => {
		const template = document.createElement('template');
		template.innerHTML = readFileSync(
			new URL('demo/index.html', root),
			'utf8',
		);
		const control = template.content.querySelector('#arabic');
		expect(control).not.toBeNull();
		expect(control.closest('.demo').lang).toBe('ar');
		expect(control.parentElement.dir).toBe('rtl');
		expect(control.hasAttribute('dir')).toBe(false);
		expect(control.classList.contains('icons')).toBe(true);
		expect(control.getAttribute('label')).toBe('مظهر الموقع');
		expect(
			['system-label', 'light-label', 'dark-label'].map((name) =>
				control.getAttribute(name),
			),
		).toEqual(['النظام', 'فاتح', 'داكن']);
		const readme = readFileSync(new URL('README.md', root), 'utf8');
		expect(readme).toContain('<html lang="ar" dir="rtl">');
		for (const [id, language, codeLabel] of [
			['french-labels', 'fr', 'Code des libellés français'],
			['arabic-rtl', 'ar', 'شفرة التسميات العربية'],
		]) {
			const example = template.content.querySelector(`#${id}`);
			expect(example.querySelector('pre').lang).toBe(language);
			expect(example.querySelector('pre').dataset.language).toBe('html');
			expect(
				example.querySelector('pre').getAttribute('aria-label'),
			).toBe(codeLabel);
			expect(example.querySelector('.demo').lang).toBe(language);
			expect(example.querySelector('pre code').textContent).not.toContain(
				'lang=',
			);
		}
	});

	it('documents the same visually hidden legend CSS used by the icon-only demo', () => {
		const template = document.createElement('template');
		template.innerHTML = readFileSync(
			new URL('demo/index.html', root),
			'utf8',
		);
		const control = template.content.querySelector('#icon-only');
		expect(control.classList.contains('hide-legend')).toBe(true);
		expect(control.getAttribute('label')).toBe('Icon-only appearance');
		const css = readFileSync(new URL('demo/styles.css', root), 'utf8');
		const rule = css.match(
			/theme-switcher\.hide-legend legend \{[^}]+\}/,
		)?.[0];
		expect(rule).toBeDefined();
		expect(rule).toContain('clip-path: inset(50%)');
		expect(rule).not.toMatch(/display:\s*none|visibility:\s*hidden/);
		const readme = readFileSync(new URL('README.md', root), 'utf8');
		expect(readme.replace(/\s+/g, '')).toContain(rule.replace(/\s+/g, ''));
		const example = control.closest('.demo-section');
		expect(
			example.querySelector('pre code').textContent.replace(/\s+/g, ''),
		).toContain(rule.replace(/\s+/g, ''));
		expect(example.querySelector('p').textContent).toContain(
			'your own CSS',
		);
		expect(readme).toContain('use your own CSS to hide the legend');
	});

	it('provides a working refresh button below the cookie iframe', async () => {
		const template = document.createElement('template');
		template.innerHTML = readFileSync(
			new URL('demo/index.html', root),
			'utf8',
		);
		const frame = template.content.querySelector(
			'iframe[src="./cookie.html"]',
		);
		const button = frame.nextElementSibling;
		expect(button?.tagName).toBe('BUTTON');
		expect(button.type).toBe('button');
		expect(button.getAttribute('aria-controls')).toBe(frame.id);
		expect(button.textContent.trim()).toBe('Refresh cookie example');
		expect(button.disabled).toBe(true);
		const reload = vi.spyOn(frame, 'src', 'set');
		const source = frame.src;
		const { mountFrame } =
			await import('../examples/cookie-persistence/behavior.js');
		const { mountDiagnostics, mountExample } =
			await import('../examples/generated-control/behavior.js');
		const cleanFrame = mountFrame(frame.parentElement);
		const cleanExample = mountExample(
			template.content.querySelector('#default').closest('.demo'),
		);
		const cleanDiagnostics = mountDiagnostics(template.content);
		expect(button.disabled).toBe(false);
		const first = template.content.querySelector('#default');
		first.dispatchEvent(
			new CustomEvent('theme-switcher:change', {
				detail: {
					value: 'system',
					resolvedTheme: 'dark',
					source: 'user',
				},
			}),
		);
		expect(
			template.content.querySelector('#theme-status').textContent,
		).toBe('Preference: system. Resolved theme: dark. Source: user.');
		for (const [type, message] of [
			['theme-switcher:error', 'Theme diagnostic (storage): Blocked'],
			[
				'form-multi-switch:error',
				'Enhancement failed (storage): Blocked',
			],
		]) {
			first.dispatchEvent(
				new CustomEvent(type, {
					bubbles: true,
					detail: { phase: 'storage', error: new Error('Blocked') },
				}),
			);
			expect(
				template.content.querySelector('#demo-errors').textContent,
			).toBe(message);
		}
		button.click();
		expect(reload).toHaveBeenCalledExactlyOnceWith(source);
		cleanFrame();
		cleanExample();
		cleanDiagnostics();
		reload.mockRestore();
	});

	it('ends the demo with a live early-restoration iframe, without an extra behavior-module example', () => {
		const template = document.createElement('template');
		template.innerHTML = readFileSync(
			new URL('demo/index.html', root),
			'utf8',
		);
		expect(
			template.content.querySelector('theme-switcher[script]'),
		).toBeNull();
		expect(
			template.content.querySelector(
				'.demo-section:last-child iframe[src="./early.html"]',
			),
		).not.toBeNull();
		expect(template.content.querySelector('#demo-errors')).not.toBeNull();
	});

	it.each(['dark', 'system', 'unknown', null, new Error('Blocked')])(
		'runs the iframe head restoration before CSS and component registration for %s',
		(saved) => {
			const template = document.createElement('template');
			template.innerHTML = readFileSync(
				new URL('demo/early.html', root),
				'utf8',
			);
			const script = template.content.querySelector('script:not([type])');
			const stylesheet = template.content.querySelector(
				'link[rel="stylesheet"]',
			);
			const registration = template.content.querySelector(
				'script[type="module"]',
			);
			const nodes = [
				...template.content.querySelectorAll('script, link'),
			];
			expect(nodes.indexOf(script)).toBeLessThan(
				nodes.indexOf(stylesheet),
			);
			expect(nodes.indexOf(stylesheet)).toBeLessThan(
				nodes.indexOf(registration),
			);
			expect(registration.getAttribute('src')).toBe('../define.js');
			const control = template.content.querySelector('theme-switcher');
			const setAttribute = vi.fn();
			const warn = vi.fn();
			const getItem = vi.fn(() => {
				if (saved instanceof Error) throw saved;
				return saved;
			});
			runInNewContext(script.textContent, {
				document: { documentElement: { setAttribute } },
				localStorage: { getItem },
				console: { warn },
			});
			expect(getItem).toHaveBeenCalledWith(
				control.getAttribute('storage-key'),
			);
			expect(setAttribute).toHaveBeenCalledWith(
				'data-theme',
				saved === 'dark' || saved === 'system' ? saved : 'system',
			);
			if (saved instanceof Error) expect(warn).toHaveBeenCalled();
			expect(
				template.content.querySelector('a[href="./early.html"]'),
			).not.toBeNull();
		},
	);

	it('describes inherited behavior and every added observed attribute', () => {
		const declaration = manifest.modules[0].declarations[0];
		expect(declaration.superclass).toMatchObject({
			name: 'FormMultiSwitchElement',
			package: '@aarongustafson/form-multi-switch',
		});
		expect(declaration.tagName).toBeUndefined();
		const added = ThemeSwitcherElement.observedAttributes.filter(
			(name) => !FormMultiSwitchElement.observedAttributes.includes(name),
		);
		expect(declaration.attributes.map(({ name }) => name).sort()).toEqual(
			added.sort(),
		);
		const registrations = manifest.modules
			.flatMap((module) => module.exports ?? [])
			.filter(({ kind }) => kind === 'custom-element-definition');
		expect(registrations.map(({ name }) => name)).toEqual([
			'theme-switcher',
		]);
	});

	it.each(['disabled', 'required'])(
		'describes the overridden %s accessor as an own manifest member',
		(name) => {
			const declaration = manifest.modules[0].declarations[0];
			const member = declaration.members.find(
				(candidate) => candidate.name === name,
			);
			expect(member).toMatchObject({
				kind: 'field',
				name,
				attribute: name,
				type: { text: 'boolean' },
			});
			expect(member).not.toHaveProperty('inheritedFrom');
		},
	);

	it('keeps the manifest and declarations aligned for new events and properties', () => {
		const declaration = manifest.modules[0].declarations[0];
		const types = readFileSync(
			new URL('theme-switcher.d.ts', root),
			'utf8',
		);
		for (const { name } of [
			...declaration.members,
			...declaration.events,
		]) {
			expect(types).toContain(name);
		}
	});

	it('describes the actual inherited CSS defaults and focus hooks', () => {
		const base = JSON.parse(
			readFileSync(
				new URL(
					'node_modules/@aarongustafson/form-multi-switch/custom-elements.json',
					root,
				),
				'utf8',
			),
		)
			.modules.flatMap(({ declarations = [] }) => declarations)
			.find(({ name }) => name === 'FormMultiSwitchElement');
		const properties = manifest.modules[0].declarations[0].cssProperties;
		for (const property of base.cssProperties) {
			expect(
				properties.find(({ name }) => name === property.name),
			).toMatchObject({ name: property.name, default: property.default });
		}
	});
});
