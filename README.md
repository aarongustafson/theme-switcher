# `<theme-switcher>`

[![npm version](https://img.shields.io/npm/v/@aarongustafson/theme-switcher.svg)](https://www.npmjs.com/package/@aarongustafson/theme-switcher)
[![CI status](https://img.shields.io/github/actions/workflow/status/aarongustafson/theme-switcher/ci.yml?branch=main&label=CI)](https://github.com/aarongustafson/theme-switcher/actions/workflows/ci.yml)
[![Minified + gzipped size](https://img.shields.io/bundlejs/size/@aarongustafson/theme-switcher?format=minzip&label=min%2Bgzip)](https://bundlejs.com/?q=@aarongustafson/theme-switcher)
[![License](https://img.shields.io/npm/l/@aarongustafson/theme-switcher)](https://github.com/aarongustafson/theme-switcher/blob/main/LICENSE)
[![Type definitions](https://img.shields.io/npm/types/@aarongustafson/theme-switcher)](https://github.com/aarongustafson/theme-switcher/blob/main/theme-switcher.d.ts)

`<theme-switcher>` creates a theme picker, sets `data-theme` on
`<html>`, and remembers the choice in `localStorage`. You supply the
themes’ colors in your CSS. Every control must offer `system`, `light`,
and `dark`; you can add other themes.

This component extends
[`<form-multi-switch>`](https://github.com/aarongustafson/form-multi-switch),
with the same styling hooks and native keyboard behavior. Drop in an empty
element to generate the controls, or supply your own radio markup.

## Demos

[Project site](https://aarongustafson.github.io/theme-switcher/)

- [Local demos](https://aarongustafson.github.io/theme-switcher/demo/) ([source](demo/index.html)): generated controls, authored radios, extra themes, labels, persistence, and styling.
- [esm.sh source example](https://aarongustafson.github.io/theme-switcher/demo/esm.html) ([source](demo/esm.html)).
- [unpkg source example](https://aarongustafson.github.io/theme-switcher/demo/unpkg.html) ([source](demo/unpkg.html)).

The CDN pages show postpublication integration source. They don’t execute
the displayed imports or provide live CDN pickers.

## Installation

```sh
npm install @aarongustafson/theme-switcher
```

Register the element:

```js
import '@aarongustafson/theme-switcher/define.js';
```

This module also exports `defineThemeSwitcher()`. It returns `true` when a
custom-element registry is available and `false` otherwise. Repeating the
same registration is safe; a different constructor under `theme-switcher`
throws.

The package root exports the class without registering it. To register it yourself:

```js
import { ThemeSwitcherElement } from '@aarongustafson/theme-switcher';

customElements.define('theme-switcher', ThemeSwitcherElement);
```

Use a bundler or an import map to resolve the `@aarongustafson/form-multi-switch`
dependency in a browser. The [local demo](demo/index.html) includes an import map;
follow [the development setup](CONTRIBUTING.md#development-setup) before serving the repository.

## Basic usage

### Generate the controls instead

Drop in an empty element:

```html
<theme-switcher></theme-switcher>
```

The component creates a `<fieldset>`, `<legend>`, and System, Light, and Dark
radios. Before upgrade, or if JavaScript fails, this version has no usable
controls. [Supply your own radios](#supply-the-markup-yourself) when you need
native selection and form submission without JavaScript.

### Supply the markup yourself

You can wrap a labeled radio group instead:

```html
<theme-switcher>
  <fieldset>
    <legend>Color theme</legend>
    <label
      ><input type="radio" name="theme" value="system" checked />System</label
    >
    <label><input type="radio" name="theme" value="light" />Light</label>
    <label><input type="radio" name="theme" value="dark" />Dark</label>
  </fieldset>
</theme-switcher>
```

The browser provides radio selection and form submission. The component adds
theme changes, persistence, synchronization, and segmented-control styles.
Put the group in a form when you need to submit it. Without JavaScript,
these radios still select and submit a value, but they don’t change the page’s
theme or save a preference. A server can validate the submitted preference
and apply it on the next page load.

Your radios define the choices, group name, and legend. See
[progressive enhancement](#progressive-enhancement) for configuration and
reset behavior.

## Give the page its colors

The component writes the selected value to the `<html>` element as `data-theme`:

```html
<html data-theme="system"></html>
```

It doesn’t add a `class`, set inline colors, or choose a palette for you. Here’s
a small starting point using the browser’s system colors:

```css
:root {
  color-scheme: light dark;
}

:root[data-theme='light'] {
  color-scheme: light;
}

:root[data-theme='dark'] {
  color-scheme: dark;
}

body {
  background: Canvas;
  color: CanvasText;
}
```

When authoring your themes, use `[data-theme='light']` and `[data-theme='dark']`
as your signals. The system-color example above lets the browser follow the
device preference for System, including before the component loads. If you
supply fixed palettes instead, scope your `prefers-color-scheme` rules to
`[data-theme='system']` (and your no-JavaScript default). Don’t let the media
query override an explicit choice.

### How preferences are loaded

The first control restores a valid saved site preference before using an author
default. It uses:

1. A valid localStorage preference, unless `storage="none"` is set.
2. A valid cookie preference, if `cookie` is enabled and localStorage is missing,
   unreadable, or invalid.
3. The component’s `value` attribute, including one set through
   `configure({ value })` for generated controls.
4. The checked authored radio, if the component wraps a radio group.
5. `system`.

With `storage="none"`, the first control skips both stores, not the author
defaults.
A value is valid if the control offers it. Each control must include `system`,
`light`, and `dark`.

Selecting `system` saves the literal string `system`, not the device’s current
light or dark preference. A saved System choice overrides every author default.

The component doesn’t read `<html data-theme>` as a preference; it writes the
result there. Additional controls join the page’s current preference rather than
loading their own saved choice.

An existing `<html data-theme>` is an early rendering result, not a separate
preference source. Any head script should use the same storage order and fall
back to System. Preference lookup stops at the first valid result, without
timestamps or comparison reads. Optional cookie mirroring can still write and
verify the cookie.

Checked radios and the generated `value` attribute keep their native reset
defaults even when a saved preference wins. Reset applies and saves that
default; it doesn’t restore the saved preference. Assignments to `.value` before
initial theme setup are ignored and aren’t saved, including assignments in a
behavior module’s first initializer. To make an explicit runtime change, await
`ready` first. During later reconfiguration or behavior loading, `.value`
assignments are still queued and applied when the control is ready.

## Configuration

| Attribute        | Property       | Default                         | What it does                                                                                                                              |
| ---------------- | -------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `label`          | `label`        | `Theme`                         | Names a generated group. Use the legend with authored markup.                                                                             |
| `system-label`   | `systemLabel`  | `System`                        | Labels the default System choice.                                                                                                         |
| `light-label`    | `lightLabel`   | `Light`                         | Labels the default Light choice.                                                                                                          |
| `dark-label`     | `darkLabel`    | `Dark`                          | Labels the default Dark choice.                                                                                                           |
| `storage-key`    | `storageKey`   | `theme-switcher`                | Names the localStorage entry and, with a bare `cookie` attribute, the cookie too.                                                         |
| `storage`        | `storage`      | `local`                         | Persistence is enabled by default. Set to `none` to disable all storage operations.                                                       |
| `cookie`         | `cookie`       | None                            | Adds a cookie mirror and fallback. A bare attribute uses `storage-key`; a value supplies a separate cookie name.                          |
| `cookie-max-age` | `cookieMaxAge` | `31536000`                      | Sets the cookie’s lifetime in seconds (one year by default).                                                                              |
| `name`           | `name`         | Unique generated name           | Names generated radios for form submission.                                                                                               |
| `value`          | `value`        | `system` for generated controls | Attribute supplies an initial choice and, for generated radios, the reset default; property changes the current preference after `ready`. |
| `choices`        | —              | System, Light, Dark             | JSON choices using the base component’s format.                                                                                           |
| `disabled`       | `disabled`     | `false`                         | Prevents user input and form submission without clearing the checked choice.                                                              |
| `readonly`       | `readOnly`     | `false`                         | Prevents user changes while keeping the checked choice enabled and included in form submission.                                           |
| `required`       | `required`     | `false`                         | Makes the native radio selection required.                                                                                                |
| `icon-only`      | `iconOnly`     | `false`                         | Visually hides label text; you supply the icons.                                                                                          |
| `script`         | `script`       | None                            | Loads an optional behavior module before enhancement completes.                                                                           |

See the
[`<form-multi-switch>` API](https://github.com/aarongustafson/form-multi-switch#attributes-and-properties)
for inherited configuration, choice formats, methods, and behavior modules.

All primitive configuration in the table has a getter and setter; `choices`
remains authored JSON or an array passed to `configure()`, not a serialized
array property. Properties reflect to their matching attributes, except `value`,
which changes the live selection. Boolean attributes use presence semantics:
`disabled="false"` still disables the control; assign `disabled = false` to
remove it.

`storageKey` and `storage` return their authored values or the defaults above.
Their setters accept `null` or `undefined` to restore those defaults; invalid
nonempty-key or storage-mode assignments throw. `cookie` returns the effective
cookie name or `null`. Assign a name, `true` for the storage key, or
`false`/`null`/`undefined` to disable it. `cookieMaxAge` accepts a positive safe
integer; remove the attribute to restore its default. Invalid persistence
attributes report configuration errors during setup when that setting is in use.

`name`, `label`, and `script` accept strings or `null`/`undefined` to remove
their attributes. Generated groups need a nonempty name and label; connection
supplies their defaults when those attributes are absent. With authored markup,
`name` and `label` read the native group instead. `script` returns its authored
URL or `null`; it follows the base component’s module validation and cleanup.

Properties assigned before definition replay through their setters during
upgrade, including a detached `customElements.upgrade(element)`. Detached
configuration changes reflect attributes without rendering, loading modules,
or emitting theme events. Explicit `disabled` and `required` overrides read
their reflected attributes while detached; retained native controls update on
connection. Enhancement starts on connection. The existing
startup rule for `value` still applies: assignments before initial theme setup
are ignored rather than overriding saved or authored preferences.
`choices` edits made while detached take effect on reconnection. The replacement
remains a generated group, including its live `value` attribute behavior.

Disabling a control preserves its selection and the applied page theme.
Re-enabling it restores native form submission of the checked value. An
individually disabled checked choice stays selected until you choose an enabled
alternative; you can’t return to the disabled choice until it’s enabled again.
API assignments and peer or storage updates can still change a disabled or
read-only control’s preference.

### Change or translate labels

The three choice `*-label` attributes apply only to the default generated choices.
Use them for your application’s vocabulary or translations. Change `label`
too. With authored markup, edit the legend and labels instead:

```html
<theme-switcher
  lang="fr"
  label="Thème"
  system-label="Appareil"
  light-label="Clair"
  dark-label="Sombre"
></theme-switcher>
```

Language and direction are inherited from the surrounding markup. With
`<html lang="ar" dir="rtl">`, the component and its native controls use RTL
without their own `dir` attribute. You can also scope language and direction to
a wrapper, or set them directly on the component to override its context:

```html
<div lang="ar" dir="rtl">
  <theme-switcher
    label="مظهر الموقع"
    system-label="النظام"
    light-label="فاتح"
    dark-label="داكن"
  ></theme-switcher>
</div>
```

The [label demos](demo/index.html#application-vocabulary) show application
vocabulary, French labels, and Arabic right-to-left layout.

The choice-label getters return the authored string or their English default.
Assign a string to change one, or `null`/`undefined` to remove the override.
Labels are plain text, never HTML. Empty or whitespace-only generated labels
fail configuration validation; correct the label and await `ready` to recover.
`lang` and `dir` don’t translate text, and the runtime has no language catalog.

Changing the generated group’s `label`, `name`, or default choice labels updates
the existing legend, text, and radios on the next enhancement pass. It preserves
nodes, keyboard focus, the current theme, and native reset defaults without
emitting a theme change solely for a text edit. Await the new `ready` promise.
Reordering generated labels keeps their text associated with each radio’s value.
Choice-label overrides don’t replace authored labels or custom `choices` labels.
Edit those labels directly, or update your explicit configuration instead.

### Extra themes

Include the three standard values and add your own using authored radios,
the `choices` JSON attribute, or `configure()`. Choice labels are text,
not HTML. Supply CSS for each extra palette. The
[reading-palette demo](demo/index.html#extra-themes) adds Sepia.

## Properties and methods

| Name                       | What it does                                                                                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value`                    | Gets the selected value, or `null` before setup or when the control lacks the page theme. Assign an offered nonempty string after `ready` to change the preference. |
| `resolvedTheme`            | Read-only resolved value: `system` becomes `light` or `dark`; custom theme values pass through.                                                                     |
| `state`                    | Read-only `pending`, `loading`, `ready`, or `error`. Nonfatal storage errors don’t set it to `error`.                                                               |
| `ready`                    | A promise that resolves after native enhancement and theme setup, or rejects on configuration/enhancement failure.                                                  |
| `configure(configuration)` | Configures generated groups using the base component’s format. Not supported for authored fieldsets.                                                                |
| `refresh()`                | Rechecks the connected group and returns its readiness promise. Use it after changing authored markup.                                                              |

The attribute table above lists reflected properties. Other inherited methods
and properties follow the [base API](https://github.com/aarongustafson/form-multi-switch#attributes-and-properties).

```js
const switcher = document.querySelector('theme-switcher');
await switcher.ready;

switcher.value = 'dark';
console.log(switcher.resolvedTheme); // "dark"
```

The setter accepts a nonempty offered value; `null` and empty values throw.
It applies the theme, saves it when persistence is enabled, and synchronizes
other connected controls. It doesn’t change the radio’s form-reset default or
emit the base component’s user-interaction events.

An optional `script` attribute piggybacks on the [base component’s module
contract](https://github.com/aarongustafson/form-multi-switch#behavior-modules):
`initialize(element, { signal })`, optionally returning a synchronous cleanup
function. That initializer runs before theme setup. Await
`ready` outside the initializer if you need the applied preference. Don’t await
`ready` inside it.

## Save and synchronize preferences

The component uses localStorage by default. Add `cookie` if your server also
needs the preference:

```html
<!-- Both stores use "theme-switcher". -->
<theme-switcher cookie></theme-switcher>

<!-- Rename both. -->
<theme-switcher storage-key="site-theme" cookie></theme-switcher>

<!-- Give the cookie its own name. -->
<theme-switcher storage-key="site-theme" cookie="server-theme"></theme-switcher>

<!-- Neither store is read or written, even with cookie present. -->
<theme-switcher storage="none" cookie></theme-switcher>
```

Cookie settings are also accessible imperatively via the element’s `cookie`
and `storageKey` properties.

On startup, a valid `localStorage` value wins over the cookie. A valid cookie is
the fallback when `localStorage` is missing, contains an unsupported theme, or
isn’t available. When a saved preference is restored with cookie backing
enabled, the component tries to align both stores. User changes update both
independently: if either fails, the other can still save the preference.
Failures emit diagnostic errors.

Cookies use `Path=/`, `SameSite=Lax`, and `Secure` on HTTPS, with no `Domain`.
Cookie names must be valid cookie-name tokens, and `cookie-max-age` must be a
positive safe integer when storage is enabled. The cookie is readable by
JavaScript, so it can’t be `HttpOnly`. It’s a display preference, not an
authorization or security signal. Your server must validate its value against
your themes and escape any rendered attribute value before setting the initial
`<html data-theme>`. The component doesn’t implement server-side handling.

With localStorage enabled, other tabs using the same key update through the
browser’s `storage` event. Storage events received while a control is
regenerating or booting are applied when the component is ready.
Cookie changes are checked on window focus, when the document becomes visible,
and through `cookieStore` change events when that API is available. A removed
preference returns to System.

Connected controls in the same document share the page preference even with
different storage settings. Peer updates don’t write each peer’s localStorage.
If a peer lacks an extra theme, its `value` becomes `null`, it reports a nonfatal
`synchronization` error, and the page retains that theme. Selecting an offered
theme restores its selection. Include the same choices in all page controls
when you need them to stay selected.

## Restore a saved choice before first paint

The component can’t apply a saved preference before its module loads. An early
head script can reduce a flash of the default palette. Place it before your
stylesheets, use the component’s preference order, and fall back to System:

```html
<script>
  let theme;
  try {
    theme = localStorage.getItem('theme-switcher');
  } catch (error) {
    console.warn('Could not restore the saved theme.', error);
  }
  document.documentElement.setAttribute(
    'data-theme',
    ['system', 'light', 'dark'].includes(theme) ? theme : 'system',
  );
</script>
```

If you’ve enabled cookie backing, read that cookie when `localStorage` doesn’t
provide a valid choice:

```html
<script>
  const key = 'theme-switcher';
  const allowed = ['system', 'light', 'dark'];
  let theme;
  try {
    theme = localStorage.getItem(key);
  } catch (error) {
    console.warn('Could not read the saved theme.', error);
  }
  if (!allowed.includes(theme)) {
    try {
      const prefix = `${key}=`;
      const cookie = document.cookie
        .split(';')
        .map((part) => part.trim())
        .find((part) => part.startsWith(prefix));
      theme =
        cookie === undefined
          ? null
          : decodeURIComponent(cookie.slice(prefix.length));
    } catch (error) {
      console.warn('Could not read the theme cookie.', error);
    }
  }
  document.documentElement.setAttribute(
    'data-theme',
    allowed.includes(theme) ? theme : 'system',
  );
</script>
```

Use your cookie’s name for `prefix` if it differs from the `localStorage` key.
Both snippets replace an existing `data-theme` with System when no valid saved
choice is available. That matches a control with no author default. If you
deliberately use a different author default, align the early script with it.
The component doesn’t treat server-rendered `data-theme` as a preference source.

Keep the storage key, cookie name, and allowed themes aligned with your
configuration. Don’t read either store when using `storage="none"`.
With a Content Security Policy, authorize the head script with a nonce or hash;
don’t relax the policy to permit arbitrary inline scripts. Also authorize
your module sources and import map as required by your policy.

## Progressive enhancement

The [authored example](#supply-the-markup-yourself) keeps useful native controls
before upgrade and when JavaScript fails. The component’s initial
`value` attribute can select an existing radio without changing its reset default.
Unsupported values report a configuration error. Later `value` attribute changes
are ignored; use `.value` after `ready` to change the selection.

Other behavior and persistence attributes still apply. `configure()` is only
for generated groups.

The [fallback demo](demo/fallback.html) shows native form submission without
loading the component module.

On disconnect, the component removes its document, storage, media-query, and
reset listeners and leaves the page’s last applied theme in place. The base
component cleans up its enhancement and behavior module. Reconnecting prepares
the group again and joins the page’s current preference or reloads storage.
`resolvedTheme` returns `null` before theme setup and after disconnection.
`value` reads the checked native radio, so authored or retained radios can
still supply a value while detached; an empty uninitialized control returns
`null`. `state` returns to `pending` on disconnect unless a theme configuration
error remains; that error clears when setup retries.

## Events

Theme events dispatch on the host with `bubbles: true`, `composed: false`, and
`cancelable: false`. They don’t cross an enclosing shadow root or provide a
cancellation hook. Inherited `form-multi-switch:*` events keep the base
component’s flags. Listen for `theme-switcher:change` when you need
access to theme switching behavior rather than radio control interaction:

```js
document.addEventListener('theme-switcher:change', ({ detail }) => {
  console.log(detail.value, detail.resolvedTheme, detail.source);
});
```

| Event                   | `detail`                                                                     |
| ----------------------- | ---------------------------------------------------------------------------- |
| `theme-switcher:change` | `value`, `previousValue`, `resolvedTheme`, `previousResolvedTheme`, `source` |
| `theme-switcher:ready`  | `value`, `resolvedTheme`                                                     |
| `theme-switcher:error`  | `error`, `phase`                                                             |

Change sources include `initial`, `user`, `api`, `attribute`, `configuration`,
`reset`, `storage`, `sync`, and `system`. Initialization emits a change.
Repeatedly applying the same preference and resolved theme doesn’t. Each
synchronized control emits its own event, so use a listener on one control if you
only need one notification.

Change events follow the native selection, styling hooks, and root `data-theme`
update; persistence and peer synchronization can follow the event. The previous
values are `null` on initialization. `theme-switcher:ready` follows each
successful theme setup, including reconfiguration, but not a superseded setup.
Synchronous persistence reconfiguration reports readiness only for the latest
setup. It also excludes a setup whose change
listener disconnected the control or started another enhancement pass. Its detail contains the current selection
(possibly `null` for an unsupported shared theme) and resolved theme.

Error phases include `configuration`, `storage`, and `synchronization`.
Diagnostics also go to `console.error`. Theme configuration failures reject
`ready` and set `state` to `error`; storage and synchronization errors are
nonfatal. Inherited enhancement/module failures use `form-multi-switch:error`.

Handle diagnostics without replacing working controls. Invalid saved values
fall through to the next preference source. Theme changes still work when
storage is blocked, and subsequent changes retry writes. Fix invalid
configuration, then await the new `ready` promise; an unsupported `.value`
assignment made while ready throws without applying that choice. See the
[storage-failure fixture](demo/storage.html) for a nonfatal storage diagnostic.

## Style it to match your site

The default component styles load automatically in the `<form-multi-switch>`
cascade layer.

The 1.x base defaults to Canvas text on a CanvasText selected background.
In forced colors, it uses CanvasText on Canvas with an underline to mark the
selection. Automatic color adjustment remains enabled.

Your unlayered CSS can override them:

```css
theme-switcher {
  --multi-switch-radius: 999px;
  --multi-switch-border: #173f63;
  --multi-switch-selected-background: #173f63;
  --multi-switch-selected-color: white;
}
```

The inherited CSS custom properties are `--multi-switch-border`, `--multi-switch-background`,
`--multi-switch-color`, `--multi-switch-selected-background`,
`--multi-switch-selected-color`, `--multi-switch-focus-color`,
`--multi-switch-outline`, `--multi-switch-outline-offset`,
`--multi-switch-radius`, and `--multi-switch-padding`.

Set `--multi-switch-outline` to replace the entire focus outline and
`--multi-switch-outline-offset` to adjust its spacing. These apply to the
label marked `[data-focus]` when its radio matches `:focus-visible`, including
in forced colors. Without an override, the outline is solid, 3px wide, and
offset by 3px.

Use

- `[data-multi-switch-choice]` to address all segments;
- `[data-value='{theme}']` for a particular theme’s segment; and
- `[data-selected]`, `[data-disabled]`, `[data-first]`, and
  `[data-last]` for state and endpoints.

The [demos](demo/index.html) show text, CSS icons, icon-only controls, and a
pill treatment. See the
[base component’s styling reference](https://github.com/aarongustafson/form-multi-switch#styling)
for shared defaults and hooks.

### Loading styles under a Content Security Policy

The base component injects a stylesheet. A strict `style-src` policy must allow
it, or you can load the base package’s external stylesheet instead. Give the
link `id="form-multi-switch-styles"` to prevent injection:

```html
<link
  id="form-multi-switch-styles"
  rel="stylesheet"
  href="/assets/form-multi-switch.css"
/>
```

Copy the base package’s `form-multi-switch.css` export to your chosen URL.

## Accessibility

Maintain text labels even when you hide them visually with `icon-only`. Decorative
SVGs should have `aria-hidden="true"`. Supply icons that remain distinguishable in
forced-colors mode. Don’t hide the entire `<label>` or remove its accessible text.

Native radios provide <kbd>Tab</kbd>, arrow-key, and <kbd>Space</kbd> interaction,
checked state, and form behavior. The default focus outline uses `:focus-visible`.
Preserve clear visual context, sufficient contrast, and a clear selected state when
you restyle it.

### Hiding the legend visually

If the surrounding content already makes the control’s purpose clear, you can
use your own CSS to hide the legend visually while keeping its text as the radio
group’s accessible name. For example:

```html
<theme-switcher class="hide-legend" label="Color theme"></theme-switcher>
```

```css
theme-switcher.hide-legend legend {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
```

This works with a generated legend or your own authored `<legend>`. Keep a
meaningful `label` for generated markup, or text in your authored `<legend>`.
Don’t remove the `<legend>` or use `hidden`, `aria-hidden="true"`,
`display: none`, or `visibility: hidden` to hide it from assistive technology.

## Browser support

Use a current browser with custom elements, ES modules, `:has()`, container
queries, cascade layers, and media-query change events. Review the component in
your supported browsers and assistive technologies before shipping.

## Development

Follow [the development setup](CONTRIBUTING.md#development-setup) for the
required Node.js/npm versions and a clean dependency install.

Author demos using [the example editing guide](EXAMPLES.md), then run
`npm run examples:build`. `npm run pages:build` stages the declared public site
under `_site/`; it does not copy dependencies or publish anything. The demos
resolve the base component through an explicit pinned unpkg import map.
The [published catalog](examples/catalog.json) describes examples, not runtime
API. Its document-level examples are excluded from inline Storybook mounting.

Browser CI uses the official Playwright image rather than downloading browser
engines and system packages on each run. Keep its version in
`.github/workflows/ci.yml` aligned with the locked Playwright packages;
`test/browser-ci.test.js` checks that match and the suite/job timeout ordering.
CI uses one worker with a 10-minute suite limit inside a 20-minute job.
Failed tests retain traces in `test-results/`, uploaded as
`browser-failure-evidence` for seven days. Inspect a downloaded trace with
`npx playwright show-trace path/to/trace.zip`. Traces can include page and
network data, so review their contents before sharing.

```sh
npm run test:run
npm run test:types
npm run lint
npm run test:coverage
npx playwright install chromium firefox webkit
npm run test:browser
python3 -m http.server 8765
```

Open `/demo/` for examples and `/test/browser.html` for browser-only checks.
Add `?native-reset` to the browser-check URL and activate **Reset appearance**
when it appears to test a real reset-button activation.

`test:browser` runs the existing browser checks and upgrade regressions in
Chromium, Firefox, and WebKit without a separate server. It covers keyboard and
focus behavior, disabled/read-only controls, form reset and submission,
same-document and cross-document synchronization, and the no-JavaScript
fallback. Forced-color emulation runs in Chromium only; Windows Contrast themes
and manual assistive-technology testing still need real-platform verification.

## License

MIT. See [LICENSE](LICENSE).
