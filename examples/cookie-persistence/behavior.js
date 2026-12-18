export function mountFrame(root) {
	const frame = root.querySelector('iframe');
	const button = root.querySelector('button');
	const refresh = () => {
		frame.src = frame.src;
	};
	button.addEventListener('click', refresh);
	button.disabled = false;
	return () => {
		button.removeEventListener('click', refresh);
		button.disabled = true;
	};
}
