export function mountStorage(root) {
	const view = root.ownerDocument.defaultView;
	const section = root.querySelector('[data-storage-blocked-message]');
	const status = root.querySelector('output');
	const original = Object.getOwnPropertyDescriptor(view, 'localStorage');
	const report = ({ detail }) => {
		status.textContent = status.dataset.message
			.replace('{phase}', detail.phase)
			.replace('{message}', detail.error.message);
	};
	root.addEventListener('theme-switcher:error', report);
	Object.defineProperty(view, 'localStorage', {
		configurable: true,
		get() {
			throw new DOMException(
				section.dataset.storageBlockedMessage,
				'SecurityError',
			);
		},
	});
	let disposed = false;
	import('../../define.js').catch((error) => {
		if (!disposed) report({ detail: { phase: 'load', error } });
	});
	return () => {
		disposed = true;
		root.removeEventListener('theme-switcher:error', report);
		if (original) Object.defineProperty(view, 'localStorage', original);
		else delete view.localStorage;
	};
}
