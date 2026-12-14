import { FormMultiSwitchElement } from '@aarongustafson/form-multi-switch';

const documents = new WeakMap();
const themes = ['system', 'light', 'dark'];
const labelAttributes = ['system-label', 'light-label', 'dark-label'];
const storageModes = ['local', 'none'];
const configurationProperties = [
	'name',
	'label',
	'disabled',
	'readOnly',
	'required',
	'iconOnly',
	'script',
	'storageKey',
	'storage',
	'cookie',
	'cookieMaxAge',
	'systemLabel',
	'lightLabel',
	'darkLabel',
	'value',
];
const cookieName = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
let sequence = 0;

/**
 * A light-DOM theme preference control with native radio semantics.
 * Primitive configuration replays during upgrade without enhancing detached
 * elements. Generated text updates preserve native controls and reset defaults.
 * Theme notifications bubble, but are neither composed nor cancelable.
 * @element theme-switcher
 * @extends FormMultiSwitchElement
 */
export class ThemeSwitcherElement extends FormMultiSwitchElement {
	static get observedAttributes() {
		return [
			...super.observedAttributes,
			...labelAttributes,
			'storage-key',
			'storage',
			'cookie',
			'cookie-max-age',
		];
	}

	constructor() {
		super();
		this._themeSession = null;
		this._themeStarted = false;
		this._themePreparing = false;
		this._themeConfiguring = false;
		this._themeDefaultChoices = false;
		this._themeWritingChoices = false;
		this._themeGeneratedGroup = null;
		this._themeGenerating = false;
		this._themeReloadStorage = false;
		this._themeCookieSnapshot = undefined;
		this._themeMedia = null;
		this._themeDocument = null;
		this._themeSelection = null;
		this._themeResolved = null;
		this._themePendingValue = undefined;
		this._themePersistPendingValue = false;
		this._themePendingStorage = null;
		this._themeError = null;
		this._themeInitialization = 0;
		this._themeTextUpdate = false;
		this._themeUpgradeProperties();
		this.addEventListener('form-multi-switch:ready', (event) => {
			if (event.target === this) this._themeInitialize();
		});
		this.addEventListener('form-multi-switch:change', (event) => {
			if (event.target === this && this.state === 'ready') {
				this._themeCommit(event.detail.value, 'user', true);
			}
		});
	}

	connectedCallback() {
		this._themeDocument = this.ownerDocument;
		this._themeSession = new AbortController();
		const { signal } = this._themeSession;
		const start = () => {
			this._themePreparing = true;
			this._themeUpgradeProperties();
			if (!this.querySelector('fieldset')) {
				this._themeGenerating = true;
				if (!this.hasAttribute('name'))
					this.name = `theme-switcher-${++sequence}`;
				if (!this.hasAttribute('label')) this.label = 'Theme';
				if (!this.hasAttribute('choices')) {
					this._themeDefaultChoices = true;
					this._themeSetChoices();
				}
				if (!this.hasAttribute('value'))
					this.setAttribute('value', 'system');
			}
			this._themePreparing = false;
			this._themeStarted = true;
			this._themeMedia = this.ownerDocument.defaultView.matchMedia(
				'(prefers-color-scheme: dark)',
			);
			this._themeMedia.addEventListener(
				'change',
				() => {
					if (
						this.state === 'ready' &&
						this._themeSelection === 'system'
					)
						this._themeUpdate('system', 'system');
				},
				{ signal },
			);
			this.ownerDocument.defaultView.addEventListener(
				'storage',
				(event) => {
					if (
						this.storage !== 'local' ||
						(event.key !== null && event.key !== this.storageKey)
					)
						return;
					try {
						if (
							event.storageArea &&
							event.storageArea !==
								this.ownerDocument.defaultView.localStorage
						)
							return;
					} catch (error) {
						this._themeReport(error, 'storage');
						return;
					}
					const value = event.newValue ?? 'system';
					if (super.state !== 'ready' || this._themeConfiguring) {
						this._themePendingStorage = {
							key: this.storageKey,
							value,
						};
						return;
					}
					if (this.state !== 'ready') return;
					if (!this._themeSupports(value)) {
						this._themeReport(
							new RangeError(`Unsupported saved theme: ${value}`),
							'storage',
						);
						return;
					}
					this._themeCommit(value, 'storage', false);
				},
				{ signal },
			);
			const checkCookie = () => this._themeCheckCookie();
			this.ownerDocument.defaultView.addEventListener(
				'focus',
				checkCookie,
				{ signal },
			);
			this.ownerDocument.addEventListener(
				'visibilitychange',
				() => {
					if (this.ownerDocument.visibilityState === 'visible')
						checkCookie();
				},
				{ signal },
			);
			this.ownerDocument.defaultView.cookieStore?.addEventListener(
				'change',
				(event) => {
					if (
						[...event.changed, ...event.deleted].some(
							(cookie) => cookie.name === this.cookie,
						)
					)
						checkCookie();
				},
				{ signal },
			);
			this.getRootNode().addEventListener(
				'reset',
				(event) => {
					if (
						![...this.querySelectorAll('input[type="radio"]')].some(
							(input) => input.form === event.target,
						)
					)
						return;
					setTimeout(() => {
						if (
							!signal.aborted &&
							this.state === 'ready' &&
							!event.defaultPrevented
						)
							this._themeCommit(
								super.value ?? 'system',
								'reset',
								true,
							);
					}, 0);
				},
				{ signal },
			);
			super.connectedCallback();
		};
		// Wait for authored children before deciding whether to generate choices.
		if (this.ownerDocument.readyState === 'loading') {
			this.ownerDocument.addEventListener('DOMContentLoaded', start, {
				once: true,
				signal,
			});
		} else {
			start();
		}
	}

	disconnectedCallback() {
		this._themeSession?.abort();
		documents.get(this._themeDocument)?.delete(this);
		this._themeStarted = false;
		this._themeSelection = null;
		this._themeResolved = null;
		this._themeReloadStorage = false;
		this._themePendingStorage = null;
		super.disconnectedCallback();
	}

	attributeChangedCallback(name, oldValue, newValue) {
		if (oldValue === newValue || this._themePreparing) return;
		if (name === 'choices' && !this._themeWritingChoices)
			this._themeDefaultChoices = this._themeTextUpdate = false;
		if (['name', 'label'].includes(name)) this._themeTextUpdate = true;
		if (labelAttributes.includes(name)) {
			if (this._themeDefaultChoices && !this._themeAuthored()) {
				this._themeTextUpdate = true;
				if (!this._themePersistPendingValue)
					this._themePendingValue =
						this.value ??
						this._themeSelection ??
						this._themePendingValue;
				this._themeSetChoices();
			}
			return;
		}
		if (
			['storage-key', 'storage', 'cookie', 'cookie-max-age'].includes(
				name,
			)
		) {
			if (name !== 'cookie-max-age')
				this._themeReloadStorage =
					this._themeSelection !== null && this.storage !== 'none';
			if (this._themeStarted && super.state === 'ready')
				this._themeInitialize();
			return;
		}
		if (
			['choices', 'name', 'label'].includes(name) &&
			!this._themeAuthored()
		)
			this._themeGenerating = true;
		if (!this.isConnected) {
			if (name === 'disabled') this._disabledControlled = true;
			if (name === 'required') this._requiredControlled = true;
			if (name === 'value') this._defaultApplied = false;
			return;
		}
		if (!this._themeStarted) return;
		if (
			['name', 'label'].includes(name) &&
			!this._themeConfiguring &&
			this._themeSelection !== null &&
			!this._themeAuthored()
		) {
			if (!this._themePersistPendingValue)
				this._themePendingValue =
					this.value ??
					this._themeSelection ??
					this._themePendingValue;
		}
		super.attributeChangedCallback(name, oldValue, newValue);
		if (
			name === 'value' &&
			this._themeStarted &&
			!this._themeConfiguring &&
			this._themeSelection === null &&
			super.state === 'ready' &&
			this._themeAuthored()
		)
			this._themeInitialize();
		if (
			name === 'value' &&
			this._themeStarted &&
			!this._themeConfiguring &&
			this.state === 'ready' &&
			!this._themeAuthored()
		) {
			this._themeCommit(super.value ?? 'system', 'attribute', true);
		}
	}

	/** Checked native selection; may remain readable while detached. */
	get value() {
		return super.value;
	}
	/** Apply an offered preference after setup; initial assignments stay ignored. */
	set value(value) {
		if (typeof value !== 'string' || !value.trim())
			throw new TypeError('A theme value must be a nonempty string.');
		if (!this._themeStarted || super.state !== 'ready') {
			this._themePendingValue = value;
			this._themePersistPendingValue = true;
			return;
		}
		if (this._themeError) throw this._themeError;
		if (!this._themeSupports(value))
			throw new RangeError(`Unsupported theme: ${value}`);
		this._themeCommit(value, 'api', true);
	}
	get resolvedTheme() {
		return this._themeResolved;
	}
	get disabled() {
		return !this.isConnected && this._disabledControlled
			? this.hasAttribute('disabled')
			: super.disabled;
	}
	set disabled(value) {
		super.disabled = value;
	}
	get required() {
		return !this.isConnected && this._requiredControlled
			? this.hasAttribute('required')
			: super.required;
	}
	set required(value) {
		super.required = value;
	}
	get storageKey() {
		return this.getAttribute('storage-key') ?? 'theme-switcher';
	}
	set storageKey(value) {
		if (value == null) this.removeAttribute('storage-key');
		else {
			if (typeof value !== 'string' || !value.trim())
				throw new TypeError('storageKey must be a nonempty string.');
			this.setAttribute('storage-key', value);
		}
	}
	get storage() {
		return this.getAttribute('storage') ?? 'local';
	}
	set storage(value) {
		if (value == null) this.removeAttribute('storage');
		else {
			if (!storageModes.includes(value))
				throw new TypeError('storage must be local or none.');
			this.setAttribute('storage', value);
		}
	}
	get cookie() {
		if (!this.hasAttribute('cookie')) return null;
		return this.getAttribute('cookie') || this.storageKey;
	}
	set cookie(value) {
		if (value == null || value === false) this.removeAttribute('cookie');
		else if (value === true) this.setAttribute('cookie', '');
		else if (typeof value === 'string') this.setAttribute('cookie', value);
		else
			throw new TypeError(
				'cookie must be a cookie name, true, false, or null.',
			);
	}
	get cookieMaxAge() {
		return this.hasAttribute('cookie-max-age')
			? Number(this.getAttribute('cookie-max-age'))
			: 31536000;
	}
	set cookieMaxAge(value) {
		if (!Number.isSafeInteger(value) || value <= 0)
			throw new TypeError(
				'cookieMaxAge must be a positive integer in seconds.',
			);
		this.setAttribute('cookie-max-age', String(value));
	}
	get systemLabel() {
		return this.getAttribute('system-label') ?? 'System';
	}
	set systemLabel(value) {
		this._themeLabel('system-label', value);
	}
	get lightLabel() {
		return this.getAttribute('light-label') ?? 'Light';
	}
	set lightLabel(value) {
		this._themeLabel('light-label', value);
	}
	get darkLabel() {
		return this.getAttribute('dark-label') ?? 'Dark';
	}
	set darkLabel(value) {
		this._themeLabel('dark-label', value);
	}
	get state() {
		return this._themeError ? 'error' : super.state;
	}
	get ready() {
		return super.ready.then(() => {
			if (this._themeError) throw this._themeError;
		});
	}

	configure(configuration) {
		this._themeConfiguring = true;
		try {
			super.configure(configuration);
			this._themeTextUpdate = false;
			this._themeGenerating = true;
		} finally {
			this._themeConfiguring = false;
		}
	}

	_themeUpgradeProperties() {
		for (const property of configurationProperties) {
			if (Object.prototype.hasOwnProperty.call(this, property)) {
				const value = this[property];
				delete this[property];
				this[property] = value;
			}
		}
	}

	_applyOptions() {
		if (this.isConnected) super._applyOptions();
	}

	_sync() {
		if (this.isConnected) super._sync();
	}

	_prepare() {
		if (
			this._themeTextUpdate &&
			this._generatedFieldset &&
			this._signature !== null &&
			!this._themeAuthored()
		) {
			const name = this.getAttribute('name');
			const label = this.getAttribute('label');
			let choices;
			try {
				choices = JSON.parse(this.getAttribute('choices'));
			} catch {
				// Let the base configuration path report malformed JSON.
			}
			const previous = JSON.parse(this._signature)[2];
			const legend = this._generatedFieldset.querySelector('legend');
			const labels = this._labels.map((node) =>
				node.querySelector('[data-multi-switch-label]'),
			);
			const inputs = new Set(
				this._generatedFieldset.querySelectorAll('input[type="radio"]'),
			);
			const values = new Set(this._inputs.map((input) => input.value));
			if (
				legend &&
				labels.every(Boolean) &&
				labels.length === previous.length &&
				this._inputs.length === previous.length &&
				inputs.size === previous.length &&
				values.size === previous.length &&
				this._inputs.every(
					(input, index) =>
						inputs.has(input) &&
						input.labels.length === 1 &&
						input.labels[0] === this._labels[index],
				) &&
				name?.trim() &&
				label?.trim() &&
				Array.isArray(choices) &&
				choices.length === previous.length &&
				choices.every(
					(choice, index) =>
						typeof choice?.label === 'string' &&
						choice.label.trim() &&
						(choice.value === undefined
							? choice.label
							: choice.value) === previous[index].value &&
						(choice.disabled === undefined ||
							typeof choice.disabled === 'boolean') &&
						(choice.disabled ?? false) ===
							previous[index].disabled &&
						values.has(previous[index].value),
				)
			) {
				const choicesByValue = new Map(
					choices.map((choice, index) => [
						previous[index].value,
						choice,
					]),
				);
				const updateText = (node, text) => {
					if (
						node.childNodes.length === 1 &&
						node.firstChild.nodeType === 3
					)
						node.firstChild.data = text;
					else node.textContent = text;
				};
				updateText(legend, label);
				this._inputs.forEach((input, index) => {
					input.name = name;
					updateText(
						labels[index],
						choicesByValue.get(input.value).label,
					);
				});
				this._signature = JSON.stringify([
					name,
					label,
					choices.map((choice, index) => ({
						...previous[index],
						label: choice.label,
					})),
				]);
			}
		}
		this._themeTextUpdate = false;
		super._prepare();
	}

	_themeLabel(attribute, value) {
		if (value == null) this.removeAttribute(attribute);
		else this.setAttribute(attribute, String(value));
	}

	_themeSetChoices() {
		this._themeWritingChoices = true;
		this.setAttribute(
			'choices',
			JSON.stringify(
				themes.map((value, index) => ({
					value,
					label: [this.systemLabel, this.lightLabel, this.darkLabel][
						index
					],
				})),
			),
		);
		this._themeWritingChoices = false;
	}

	_themeAuthored() {
		return [...this.querySelectorAll('fieldset')].some(
			(group) => group !== this._themeGeneratedGroup,
		);
	}

	_themeSupports(value) {
		return [...this.querySelectorAll('input[type="radio"]')].some(
			(input) => input.value === value,
		);
	}

	_themeInitialize() {
		if (!this.isConnected || !this._themeStarted || super.state !== 'ready')
			return;
		const initialization = ++this._themeInitialization;
		this._themeError = null;
		try {
			if (!storageModes.includes(this.storage))
				throw new TypeError('storage must be local or none.');
			if (this.storage !== 'none' && !this.storageKey.trim())
				throw new TypeError('storage-key must be a nonempty string.');
			if (this.storage !== 'none' && this.cookie !== null) {
				if (!cookieName.test(this.cookie))
					throw new TypeError(
						'cookie must resolve to a valid cookie name.',
					);
				if (
					!Number.isSafeInteger(this.cookieMaxAge) ||
					this.cookieMaxAge <= 0
				)
					throw new TypeError(
						'cookie-max-age must be a positive integer in seconds.',
					);
			}
			if (!themes.every((value) => this._themeSupports(value))) {
				throw new TypeError(
					'Theme choices must include system, light, and dark.',
				);
			}
			if (
				[...this.querySelectorAll('input[type="radio"]')].some(
					(input) => !input.value.trim(),
				)
			) {
				throw new TypeError('Theme values must be nonempty strings.');
			}
			if (this._themeGenerating) {
				this._themeGeneratedGroup = this.querySelector('fieldset');
				this._themeGenerating = false;
			}
			let peers = documents.get(this.ownerDocument);
			if (!peers) {
				peers = new Set();
				documents.set(this.ownerDocument, peers);
			}
			const active = [...peers].find(
				(peer) => peer !== this,
			)?._themeSelection;
			const initializing = this._themeSelection === null;
			const configured = this.getAttribute('value');
			if (
				initializing &&
				configured !== null &&
				!this._themeSupports(configured)
			)
				throw new RangeError(`Unsupported theme: ${configured}`);
			const joiningPage = initializing && active != null;
			const saved =
				!joiningPage && (initializing || this._themeReloadStorage)
					? this._themeRead()
					: undefined;
			if (
				joiningPage &&
				this.storage !== 'none' &&
				this.cookie !== null
			) {
				try {
					this._themeCookieSnapshot = this._themeReadCookie();
				} catch (error) {
					this._themeReport(error, 'storage');
				}
			}
			let value = initializing ? undefined : this._themePendingValue;
			const persistPendingValue =
				!initializing && this._themePersistPendingValue;
			let sharedPreference = value !== undefined && !persistPendingValue;
			const pendingStorage = this._themePendingStorage;
			let applyStorage = false;
			this._themePendingStorage = null;
			if (
				!persistPendingValue &&
				this.storage === 'local' &&
				pendingStorage?.key === this.storageKey
			) {
				if (this._themeSupports(pendingStorage.value)) {
					value = pendingStorage.value;
					sharedPreference = false;
					applyStorage = true;
				} else {
					this._themeReport(
						new RangeError(
							`Unsupported saved theme: ${pendingStorage.value}`,
						),
						'storage',
					);
				}
			}
			this._themePendingValue = undefined;
			this._themePersistPendingValue = false;
			if (
				value !== undefined &&
				!sharedPreference &&
				!this._themeSupports(value)
			)
				throw new RangeError(`Unsupported theme: ${value}`);
			if (value === undefined) {
				sharedPreference = joiningPage;
				if (joiningPage) value = active;
				else if (initializing)
					value = saved ?? configured ?? super.value ?? 'system';
				else if (this._themeReloadStorage)
					value = saved ?? super.value ?? this._themeSelection;
				else value = super.value ?? this._themeSelection;
				if (!initializing && value === this._themeSelection)
					sharedPreference = true;
				if (!sharedPreference && !this._themeSupports(value))
					value = 'system';
			}
			this._themeReloadStorage = false;
			peers.add(this);
			this.setAttribute('data-multi-switch-state', super.state);
			const source = applyStorage
				? 'storage'
				: this._themeSelection === null
					? 'initial'
					: 'configuration';
			if (sharedPreference && !this._themeSupports(value))
				this._themeUpdate(value, source);
			else
				this._themeCommit(
					value,
					source,
					persistPendingValue ||
						(!applyStorage &&
							this.cookie !== null &&
							saved != null),
				);
			if (
				!this.isConnected ||
				!this._themeStarted ||
				this.state !== 'ready' ||
				initialization !== this._themeInitialization
			)
				return;
			this.dispatchEvent(
				new CustomEvent('theme-switcher:ready', {
					bubbles: true,
					detail: {
						value: this.value,
						resolvedTheme: this.resolvedTheme,
					},
				}),
			);
		} catch (error) {
			this._themeError = error;
			this.setAttribute('data-multi-switch-state', 'error');
			documents.get(this.ownerDocument)?.delete(this);
			this._themeReport(error, 'configuration');
		}
	}

	_themeRead() {
		if (this.storage === 'none') return null;
		try {
			const value = this.ownerDocument.defaultView.localStorage.getItem(
				this.storageKey,
			);
			if (value !== null) {
				if (this._themeSupports(value)) return value;
				this._themeReport(
					new RangeError(`Unsupported saved theme: ${value}`),
					'storage',
				);
			}
		} catch (error) {
			this._themeReport(error, 'storage');
		}
		if (this.cookie !== null) {
			try {
				const value = this._themeReadCookie();
				this._themeCookieSnapshot = value;
				if (value === null || this._themeSupports(value)) return value;
				this._themeReport(
					new RangeError(`Unsupported saved theme: ${value}`),
					'storage',
				);
			} catch (error) {
				this._themeReport(error, 'storage');
			}
		}
		return null;
	}

	_themeReadCookie() {
		if (this.ownerDocument.defaultView.navigator.cookieEnabled === false)
			throw new DOMException(
				'Cookie storage is disabled.',
				'SecurityError',
			);
		const prefix = `${this.cookie}=`;
		const cookie = this.ownerDocument.cookie
			.split(';')
			.map((part) => part.trim())
			.find((part) => part.startsWith(prefix));
		return cookie === undefined
			? null
			: decodeURIComponent(cookie.slice(prefix.length));
	}

	_themeCheckCookie() {
		if (
			this.storage === 'none' ||
			this.cookie === null ||
			this.state !== 'ready'
		)
			return;
		try {
			const value = this._themeReadCookie();
			if (value !== null && !this._themeSupports(value))
				throw new RangeError(`Unsupported saved theme: ${value}`);
			if (value === this._themeCookieSnapshot) return;
			this._themeCookieSnapshot = value;
			this._themeCommit(value ?? 'system', 'storage', true);
		} catch (error) {
			this._themeReport(error, 'storage');
		}
	}

	_themeCommit(value, source, persist) {
		if (!this._themeSupports(value)) {
			this._themeReport(
				new RangeError(`Unsupported theme: ${value}`),
				'configuration',
			);
			return;
		}
		if (
			this.ownerDocument.documentElement.getAttribute('data-theme') !==
			value
		)
			this.ownerDocument.documentElement.setAttribute(
				'data-theme',
				value,
			);
		this._themeUpdate(value, source);
		// A listener may have applied a newer preference synchronously.
		if (
			this.ownerDocument.documentElement.getAttribute('data-theme') !==
			value
		)
			return;
		if (persist && this.storage !== 'none') {
			try {
				this.ownerDocument.defaultView.localStorage.setItem(
					this.storageKey,
					value,
				);
			} catch (error) {
				this._themeReport(error, 'storage');
			}
		}
		if (
			this.ownerDocument.documentElement.getAttribute('data-theme') !==
			value
		)
			return;
		if (
			(persist || source === 'storage') &&
			this.storage !== 'none' &&
			this.cookie !== null
		) {
			try {
				const secure =
					this.ownerDocument.location.protocol === 'https:'
						? '; Secure'
						: '';
				this.ownerDocument.cookie = `${this.cookie}=${encodeURIComponent(value)}; Path=/; Max-Age=${this.cookieMaxAge}; SameSite=Lax${secure}`;
				if (this._themeReadCookie() !== value)
					throw new DOMException(
						'The theme cookie could not be saved.',
						'SecurityError',
					);
				this._themeCookieSnapshot = value;
				for (const peer of documents.get(this.ownerDocument) ?? []) {
					if (peer.storage !== 'none' && peer.cookie === this.cookie)
						peer._themeCookieSnapshot = value;
				}
			} catch (error) {
				this._themeReport(error, 'storage');
			}
		}
		for (const peer of documents.get(this.ownerDocument) ?? []) {
			if (
				this.ownerDocument.documentElement.getAttribute(
					'data-theme',
				) !== value
			)
				break;
			if (peer !== this) peer._themeUpdate(value, 'sync');
		}
	}

	_themeUpdate(value, source) {
		if (source === 'sync') this._themePendingStorage = null;
		if (
			this._themePendingValue !== undefined &&
			!this._themePersistPendingValue
		)
			this._themePendingValue = value;
		const previousValue = this._themeSelection;
		const previousResolvedTheme = this._themeResolved;
		const resolvedTheme =
			value === 'system'
				? this._themeMedia.matches
					? 'dark'
					: 'light'
				: value;
		const supported = this._themeSupports(value);
		super.value = supported ? value : null;
		this._themeSelection = value;
		this._themeResolved = resolvedTheme;
		if (!supported)
			this._themeReport(
				new RangeError(
					`This control does not offer the page theme: ${value}`,
				),
				'synchronization',
			);
		if (
			value !== previousValue ||
			resolvedTheme !== previousResolvedTheme
		) {
			this.dispatchEvent(
				new CustomEvent('theme-switcher:change', {
					bubbles: true,
					detail: {
						value,
						previousValue,
						resolvedTheme,
						previousResolvedTheme,
						source,
					},
				}),
			);
		}
	}

	_themeReport(error, phase) {
		console.error('[theme-switcher]', phase, error);
		this.dispatchEvent(
			new CustomEvent('theme-switcher:error', {
				bubbles: true,
				detail: { error, phase },
			}),
		);
	}
}
