import { mountExample } from './generated-control.js';

const root = document.querySelector('#generated-control .demo');
const cleanup = mountExample(root);
window.addEventListener('pagehide', ({ persisted }) => {
	if (!persisted) cleanup();
});
try {
	await import('../../define.js');
} catch (error) {
	root.dispatchEvent(
		new CustomEvent('form-multi-switch:error', {
			detail: { phase: 'load', error },
		}),
	);
}
