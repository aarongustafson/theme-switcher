# Editing examples

Edit the HTML, CSS, modules, and metadata in `examples/`, then run
`npm run examples:build`.
The compiler generates the demo pages, `demo/styles.css`,
`demo/example-behaviors.js`, and `examples/catalog.json`. `npm run examples:check`
checks for drift without rewriting files.

The main walkthrough keeps its shared document theme and storage key. The
independent examples retain their existing URLs under `demo/`; the
[independent examples page](demo/documents.html) gathers those documents.
The early-restoration example declares `live.head` so its classic restoration
script runs before the first stylesheet. Registration follows the child’s main
content. The storage-failure example mounts its diagnostic listener and
restriction before importing the component; its cleanup restores the original
storage descriptor.

Behavior exports receive an example root and return cleanup functions. Keep
queries and listeners inside that root. Author labels and message templates in
HTML, not in the modules, so translations can replace them without changing
behavior. Catalog source, `head`, and behavior strings are inspection data:
never evaluate them as source or inject document head content into a parent.

Every current example explicitly opts out of inline Storybook mounting.
Theme pickers change document-level state, framed examples require independent
documents, and the CDN pages show postpublication source only. An isolated
document adapter needs its own validation before enabling these examples.

## Public output and publishing

`npm run pages:build` verifies generated output and stages only the declared
runtime files, shared shell, pages, example modules, and explicitly mapped SVGs.
It never copies `node_modules` or discovers dependencies. Browser registration
maps the base package to the official pinned
`https://unpkg.com/@aarongustafson/form-multi-switch@1.0.0/index.js`.
That external service must be reachable for enhancement; authored radios and
the native-only document remain usable if it fails.

The npm package exports only the compiled catalog, not this authoring tree or
the Pages site. The version lifecycle updates the authored CDN snippets,
regenerates and stages outputs, and retains the existing publishing
`postversion` hook. Do not bump versions or publish as part of example edits.

The builders are exact copies from
`web-component-starter@8de8e060b9e937c66800005c3aacdc807732118b`.
Fix generic compiler behavior there rather than patching consumer copies.
