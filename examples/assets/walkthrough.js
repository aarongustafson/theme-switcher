import { mountDiagnostics, mountExample } from './generated-control.js';

const root = document.querySelector('#generated-control .demo');
const cleanups = [mountExample(root), mountDiagnostics(document)];
let disposed = false;
window.addEventListener('pagehide', ({ persisted }) => {
	if (!persisted) {
		disposed = true;
		for (const cleanup of cleanups) cleanup();
	}
});
try {
	await import('../../define.js');
} catch (error) {
	if (!disposed)
		document.dispatchEvent(
			new CustomEvent('form-multi-switch:error', {
				detail: { phase: 'load', error },
			}),
		);
}
