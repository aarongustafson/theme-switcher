function message(pattern, values) {
	return pattern.replace(/\{(\w+)\}/g, (token, key) =>
		Object.hasOwn(values, key) ? String(values[key]) : token,
	);
}

export function mountExample(root) {
	const control = root.querySelector('theme-switcher');
	const status = root.querySelector('[data-theme-status]');
	const errors = root.querySelector('[data-theme-error]');
	const update = ({ detail }) => {
		status.textContent = message(status.dataset.message, detail);
	};
	const report = (event) => {
		const { phase, error } = event.detail;
		errors.textContent = message(
			event.type === 'theme-switcher:error'
				? errors.dataset.themeMessage
				: errors.dataset.enhancementMessage,
			{ phase, message: error.message },
		);
	};
	control.addEventListener('theme-switcher:change', update);
	root.addEventListener('theme-switcher:error', report);
	root.addEventListener('form-multi-switch:error', report);
	return () => {
		control.removeEventListener('theme-switcher:change', update);
		root.removeEventListener('theme-switcher:error', report);
		root.removeEventListener('form-multi-switch:error', report);
	};
}
