const mounts = [];
const root0 = document
	.getElementById('cookie-persistence')
	?.querySelector(
		':scope > .code-demo-pair > .demo, :scope > .code-demo-pair > tabbed-interface[data-demo-tabs] > .demo',
	);
if (root0) {
	mounts.push(
		import('../examples/cookie-persistence/behavior.js')
			.then(({ mountFrame: mount0 }) => {
				if (root0.isConnected) mount0(root0);
			})
			.catch((error) =>
				console.error(
					'Example behavior could not load:',
					'cookie-persistence',
					error,
				),
			),
	);
}
await Promise.all(mounts);
