#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');

// Read the current version from package.json
const packageJson = JSON.parse(
	readFileSync(join(rootDir, 'package.json'), 'utf-8'),
);
const version = packageJson.version;
const packageName = packageJson.name;
const escapedName = packageName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

for (const provider of ['esm', 'unpkg']) {
	const file = `examples/${provider}/snippet.html`;
	const path = join(rootDir, file);
	const content = readFileSync(path, 'utf-8').replace(
		new RegExp(
			`${escapedName}@\\d+\\.\\d+\\.\\d+(?:-[\\da-zA-Z.-]+)?(?:\\+[\\da-zA-Z.-]+)?/`,
			'g',
		),
		`${packageName}@${version}/`,
	);
	writeFileSync(path, content, 'utf-8');
	console.log(`✓ Updated ${file} to version ${version}`);
}
