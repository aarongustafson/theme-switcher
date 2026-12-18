const root0 = document
	.getElementById('generated-control')
	?.querySelector(
		':scope > .code-demo-pair > .demo, :scope > .code-demo-pair > tabbed-interface[data-demo-tabs] > .demo',
	);
if (root0) {
	import('../examples/generated-control/behavior.js')
		.then(({ mountExample: mount0 }) => {
			if (root0.isConnected) mount0(root0);
		})
		.catch((error) =>
			console.error(
				'Example behavior could not load:',
				'generated-control',
				error,
			),
		);
}
const root1 = document
	.getElementById('cookie-persistence')
	?.querySelector(
		':scope > .code-demo-pair > .demo, :scope > .code-demo-pair > tabbed-interface[data-demo-tabs] > .demo',
	);
if (root1) {
	import('../examples/cookie-persistence/behavior.js')
		.then(({ mountFrame: mount1 }) => {
			if (root1.isConnected) mount1(root1);
		})
		.catch((error) =>
			console.error(
				'Example behavior could not load:',
				'cookie-persistence',
				error,
			),
		);
}
