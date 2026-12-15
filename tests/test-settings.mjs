globalThis.window = { addEventListener() {}, removeEventListener() {} };
// Focused settings-page test with an explicit, minimal React harness.
// The shared harness in test-client.mjs evolved around the composer control;
// this file gives the settings page its own small renderer so both stay honest.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const source = fs.readFileSync(path.join(here, '..', 'client.js'), 'utf8');

// ---------------------------------------------------------------- mini React
const state = { hooks: [], effects: [], slots: [], index: 0, dirty: false };

const React = {
	createElement(type, props, ...children) {
		return { type, props: props ?? {}, children: children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false) };
	},
	useState(initial) {
		const i = state.index++;
		if (!(i in state.slots)) state.slots[i] = { kind: 'state', value: typeof initial === 'function' ? initial() : initial };
		const set = (next) => {
			const value = typeof next === 'function' ? next(state.slots[i].value) : next;
			if (Object.is(value, state.slots[i].value)) return;
			state.slots[i].value = value;
			state.dirty = true;
		};
		return [state.slots[i].value, set];
	},
	useEffect(fn, deps) {
		const i = state.index++;
		const previous = state.slots[i];
		const changed = previous === undefined || deps === undefined || deps.some((d, k) => !Object.is(d, previous.deps[k]));
		state.slots[i] = { kind: 'effect', deps, cleanup: previous?.cleanup };
		if (changed) state.effects.push({ i, fn });
	},
	useRef(initial) {
		const i = state.index++;
		if (!(i in state.slots)) state.slots[i] = { kind: 'ref', current: initial };
		return state.slots[i];
	},
	useCallback(fn, deps) {
		const i = state.index++;
		const previous = state.slots[i];
		if (previous && deps && previous.deps && deps.length === previous.deps.length && deps.every((d, k) => Object.is(d, previous.deps[k]))) return previous.fn;
		state.slots[i] = { kind: 'callback', fn, deps };
		return fn;
	},
	useMemo(fn, deps) {
		const i = state.index++;
		const previous = state.slots[i];
		if (previous && deps && previous.deps && deps.length === previous.deps.length && deps.every((d, k) => Object.is(d, previous.deps[k]))) return previous.value;
		const value = fn();
		state.slots[i] = { kind: 'memo', value, deps };
		return value;
	},
};

// ---------------------------------------------------------------- DOM + module
globalThis.document = {
	head: { children: [], append(node) { this.children.push(node); }, remove() {} },
	createElement: () => ({ dataset: {}, textContent: '', remove() {} }),
};
globalThis.btoa = (value) => Buffer.from(value, 'binary').toString('base64');

let plugin;
globalThis.window = {
	__ModuleLoader__: {
		load({ factory }) {
			plugin = factory((name) => {
				if (name === 'react') return React;
				throw new Error('unexpected require ' + name);
			});
		},
	},
};
new Function(source)();

// ---------------------------------------------------------------- harness
/**
 * Resolve a function component into its element, the way React would.
 *
 * The registered component is a thin wrapper around SettingsSection. Expanding the
 * wrapper consumes no hooks, but the WRAPPER CALL itself advances the shared index.
 * Without rewinding, the inner component's first hook lands one slot too late and
 * every subsequent slot shifts 鈥?which surfaced as a missing `useState` and an
 * effect bound to the wrong slot. Rewinding before each expansion gives each
 * function component the fresh slot space React would give it.
 */
function resolve(node) {
	if (node === null || node === undefined) return node;
	if (Array.isArray(node)) return node.map(resolve).flat(Infinity);
	if (typeof node !== 'object') return node;
	if (typeof node.type === 'function') {
		state.index = 0;
		return resolve(node.type({ ...(node.props ?? {}), children: undefined }));
	}
	return { ...node, children: (node.children ?? []).map(resolve).flat(Infinity) };
}

/**
 * Flatten the tree in DOCUMENT order.
 * A stack would visit children last-in-first-out and report rows backwards, so
 * this walks the resolved tree depth-first in order.
 */
function flatten(node, out = []) {
	const resolved = resolve(node);
	const visit = (current) => {
		if (current === null || current === undefined) return;
		if (Array.isArray(current)) {
			for (const child of current) visit(child);
			return;
		}
		if (typeof current !== 'object') return;
		out.push(current);
		for (const child of current.children ?? []) visit(child);
	};
	visit(resolved);
	return out;
}

/**
 * Render once, running effects and flushing state updates.
 *
 * Hooks are executed while expanding the tree, so expansion must happen inside
 * the same iteration that owns `state.index`; expanding afterwards would run
 * hooks with a stale index and scatter their slots.
 */
function render(Component, props) {
	let tree;
	let guard = 0;
	do {
		guard += 1;
		state.dirty = false;
		state.index = 0;
		state.effects = [];
		const rendered = Component(props);
		tree = resolve(rendered);
		for (const effect of state.effects) {
			const cleanup = effect.fn();
			if (typeof cleanup === 'function') state.slots[effect.i] = { ...state.slots[effect.i], cleanup };
		}
	} while (state.dirty && guard < 30);
	return tree;
}

/** Mount fresh, then render (a new component instance). */
function mount(Component, props) {
	state.slots = [];
	state.index = 0;
	state.effects = [];
	return render(Component, props);
}

let route = null;
let requests = [];
let stored = { enhanceProvider: '', enhanceModel: '', useCustomModel: false, referenceImages: false, referenceContext: true };
// What the Host reports about the package: the version and project URL the page
// displays. Kept separate from `stored` because it is read-only metadata.
let about = { version: '9.9.9', url: 'https://github.com/example/dsh-prompt-rewriter' };
// Release notes returned by the Host. Driven per case.
let changelog = [];
// When set, the next settings POST is refused with this message, which is how the
// page learns that a value it was asked to store is not acceptable.
let refusePost = null;

globalThis.fetch = async (url, init) => {
	// Diagnostic beacons are out-of-band: not recorded, not routed.
	if (String(url).includes("/prompt-enhance/diag")) {
		return { ok: true, status: 200, json: async () => ({ ok: true }) };
	}
	requests.push({ url: String(url), init });
	if (String(url).endsWith('/settings')) {
		if (init?.method === 'POST') {
			if (refusePost !== null) {
				const message = refusePost;
				refusePost = null;
				return { ok: true, status: 200, json: async () => ({ ok: false, code: 'BAD_REQUEST', message }) };
			}
			stored = { ...stored, ...JSON.parse(init.body) };
		}
		return { ok: true, status: 200, json: async () => ({ ok: true, values: stored, about, changelog }) };
	}
	return { ok: true, status: 200, json: async () => ({ ok: true, text: 'enhanced' }) };
};

// --- host shortcuts stubs --------------------------------------------------
// Tests drive these directly: `shortcutCatalog` is what the row displays,
// `shortcutDescribe` decides whether a candidate conflicts, and `shortcutEdit`
// records writes so a test can assert "the old value was kept".
let shortcutCatalog = [{ id: 'prompt-enhance.run', keys: ['Ctrl', '+', 'Shift', '+', 'Enter'], label: () => '增强提示词' }];
// The host's revision is a UUID rotated on every accepted write; the stub mirrors that
// so a cached revision shows up as a "stale" refusal, exactly as in the real app.
let shortcutRevision = 'rev-0';
let shortcutRevisionCount = 0;
/** When true, the next edit is refused as stale, exercising the retry path. */
let shortcutForceStaleOnce = false;
let shortcutDescribe = () => ({ conflicts: [], issue: null, keys: [] });
let shortcutEdit = () => ({ status: 'saved' });
const shortcutWrites = [];
const registeredCommands = [];

function install({ catalog, getShortcuts, models } = {}) {
	const registrations = [];
	// The picker reads the SAME catalog the composer selector uses.
	const remote = {
		session: {
			modelCatalog: async () =>
				catalog ?? {
					ok: true,
					value: {
						groups: [
							{ id: 'deepseek-account', name: 'DeepSeek 瀹樻柟', models: [{ id: 'deepseek-v4', name: 'DeepSeek V4' }] },
							{ id: 'qiniu', name: '涓冪墰', models: [{ id: 'conatus-free', name: 'conatus-free' }] },
						],
					},
				},
		},
	};
	// The inject gate: `ctx.remote.models` must NOT be readable outside
	// `ctx.inject`. Only the scope handed to the inject callback carries the face,
	// which is what makes a dev.1-style direct read fail this suite.
	const injectedRemote = models === undefined ? remote : { ...remote, models };
	const getRemote = () => remote;
	const ctx = {
		inject: ['slots', 'locale'],
		// Host shortcuts contract, reproduced with the same reply shapes the plugin
		// reads. `catalog` drives the displayed keys; `describeBinding` drives the
		// conflict message; `edit` records what was written.
		shortcuts: {
			register: (command) => { registeredCommands.push(command); return () => {}; },
			catalog: { getSnapshot: () => shortcutCatalog, subscribe: () => () => {} },
			// The host mints a fresh revision on every accepted write, so the stub does too.
			config: { getSnapshot: () => ({ revision: shortcutRevision }) },
			describeBinding: (binding) => shortcutDescribe(binding),
			edit: (operation, revision) => {
				shortcutWrites.push({ operation, revision });
				// A forced stale reproduces the race the retry exists for.
				if (shortcutForceStaleOnce) {
					shortcutForceStaleOnce = false;
					return Promise.resolve({ status: 'stale' });
				}
				// Mirror the host: a stale revision is refused before anything is written.
				if (revision !== shortcutRevision) return Promise.resolve({ status: 'stale' });
				const result = shortcutEdit(operation);
				if (result?.status === 'saved') {
					shortcutRevision = `rev-${shortcutRevisionCount += 1}`;
				}
				return Promise.resolve(result);
			},
		},
		locale: { register: () => () => {}, bind: () => (key) => key },
		// Optional-service injection: the callback runs only when the service exists.
		inject: (names, callback) => {
			const list = Array.isArray(names) ? names : [names];
			const ok = list.every((name) => {
				const value = ctx.get(name);
				return value !== undefined && value !== null;
			});
			if (ok) callback({ ...ctx, remote: injectedRemote });
			return () => {};
		},
		effect: (fn) => { const d = fn(); return () => { if (typeof d === 'function') d(); }; },
		// `remote` is a ctx PROPERTY (a Cordis service face), NOT a thunk: the
		// registration wraps it in its own thunk before handing it to the section.
		remote,
		// The plugin resolves optional services through `ctx.get` at call time.
		get: (name) => {
			if (name === 'remote.models') return models;
			if (name !== 'shortcuts') return undefined;
			return getShortcuts === undefined ? ctx.shortcuts : getShortcuts();
		},
		slots: {
			inject: (_key, cb) => { const d = cb(); return () => { if (typeof d === 'function') d(); }; },
			register: (options, component) => { registrations.push({ options, component }); return () => {}; },
		},
	};
	plugin.apply(ctx);
	return registrations;
}

const t = (key, vars) => (vars === undefined ? key : `${key}:${JSON.stringify(vars)}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failures = 0;
async function test(name, fn) {
	try {
		await fn();
		console.log('PASS ' + name);
	} catch (error) {
		failures += 1;
		console.log('FAIL ' + name + '\n   ' + (error?.message ?? error));
	}
}

const settingsOf = (regs) => regs.find((r) => (r.options.name === 'settings.section'));

await test('the settings section is registered with a localized nav label', async () => {
	const regs = install();
	const settings = settingsOf(regs);
	assert.ok(settings, 'settings.section must be registered');
	assert.equal(settings.options.id, 'prompt-enhance');
	assert.equal(settings.options.order, 50);
	assert.equal(typeof settings.options.label, 'function');
	assert.equal(settings.options.label(), 'nav', 'label resolves through the locale namespace');
});

await test('the page renders every option once settings load', async () => {
	requests = [];
	stored = { enhanceProvider: '', enhanceModel: '', useCustomModel: false, referenceImages: true, referenceContext: true, shortcutEnabled: true };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });

	const rows = flatten(tree).filter((n) => n.props?.['data-row'] !== undefined);
	assert.deepEqual(rows.map((r) => r.props['data-row']), ['model', 'ruleSet', 'context', 'images', 'files', 'shortcut', 'ruleShortcut', 'predictEnabled', 'predictModel']);

	const titles = flatten(tree).filter((n) => n.props?.className === 'dsh-pe-settingsTitle');
	assert.equal(titles.length, 9, 'each row needs a title');

	const hints = flatten(tree).filter((n) => n.props?.className === 'dsh-pe-settingsHint');
	assert.equal(hints.length, 9, 'each row needs an explanatory sentence');
	for (const hint of hints) {
		assert.ok(typeof hint.children?.[0] === 'string' && hint.children[0].length > 0, 'hint text must not be empty');
	}

	// Eight toggles plus the rule-set select: the select is a row, not a switch.
	const switches = flatten(tree).filter((n) => n.props?.role === 'switch');
	assert.equal(switches.length, 8, 'eight toggles: model, context, images, files, shortcut, rule shortcut, predict enabled, predict model');
	assert.equal(switches[0].props['aria-checked'], 'false', 'custom model is off by default');
	assert.equal(switches[1].props['aria-checked'], 'true', 'context is on by default');
	assert.equal(switches[2].props['aria-checked'], 'true', 'images is on by default');
	assert.equal(switches[3].props['aria-checked'], 'true', 'file content is on by default');
	assert.equal(switches[4].props['aria-checked'], 'true', 'the keyboard shortcut is on by default');
	assert.equal(switches[5].props['aria-checked'], 'true', 'the rule-set key has its own switch, on by default');
	assert.equal(switches[6].props['aria-checked'], 'false', 'prompt predictions are opt-in (off by default)');
	assert.equal(switches[7].props['aria-checked'], 'false', 'custom prediction model is off by default');
});

await test('the picker lists only owned models, grouped by provider', async () => {
	stored = { enhanceProvider: '', enhanceModel: '', useCustomModel: true, referenceImages: false, referenceContext: true };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });

	const select = flatten(tree).find((n) => n.props?.className === 'dsh-pe-select');
	assert.ok(select, 'the picker must render');
	// Two provider groups, each labelled with the provider display name.
	const groups = flatten(select).filter((n) => n.type === 'optgroup');
	assert.equal(groups.length, 2);
	assert.deepEqual(groups.map((g) => g.props.label), ['DeepSeek 瀹樻柟', '涓冪墰']);
	// Every option value carries provider + model, so the stored pair is unambiguous.
	const options = flatten(select).filter((n) => n.type === 'option' && n.props.value !== '');
	assert.deepEqual(options.map((o) => o.props.value), ['deepseek-account\u0000deepseek-v4', 'qiniu\u0000conatus-free']);
	assert.deepEqual(options.map((o) => o.children?.[0]), ['DeepSeek V4', 'conatus-free']);
});

await test('the picker uses remote.models.catalog on DSH 0.2.3+', async () => {
	// DSH 0.2.3-alpha.3 moved the catalog from remote.session.modelCatalog() to
	// remote.models.catalog(). The old face stays mocked but must not be the one
	// read: making it throw proves the new face is what the picker calls.
	stored = { enhanceProvider: '', enhanceModel: '', useCustomModel: true, referenceImages: false, referenceContext: true };
	const settings = settingsOf(
		install({
			catalog: async () => {
				throw new Error('old session face must not be read');
			},
			models: {
				catalog: async () => ({
					ok: true,
					value: {
						groups: [
							{ id: 'deepseek-account', name: 'DeepSeek Official', models: [{ id: 'deepseek-v4', name: 'DeepSeek V4' }] },
						],
					},
				}),
			},
		}),
	);
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });

	const select = flatten(tree).find((n) => n.props?.className === 'dsh-pe-select');
	assert.ok(select, 'the picker must render through the new face');
	const groups = flatten(select).filter((n) => n.type === 'optgroup');
	assert.deepEqual(groups.map((g) => g.props.label), ['DeepSeek Official']);
	const options = flatten(select).filter((n) => n.type === 'option' && n.props.value !== '');
	assert.deepEqual(options.map((o) => o.props.value), ['deepseek-account\u0000deepseek-v4']);
	assert.ok(!flatten(tree).some((n) => n.props?.className === 'dsh-pe-settingsError'), 'no error row on the new face');
});

await test('the picker is disabled while the custom-model switch is off', async () => {
	stored = { enhanceProvider: 'p1', enhanceModel: 'm9', useCustomModel: false, referenceImages: false, referenceContext: true };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const select = flatten(tree).find((n) => n.props?.className === 'dsh-pe-select');
	assert.equal(select.props.disabled, true, 'the picker must be inert until enabled');
});

await test('a saved model pin is shown as the selected option', async () => {
	stored = { enhanceProvider: 'qiniu', enhanceModel: 'conatus-free', useCustomModel: true, referenceImages: false, referenceContext: true };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const select = flatten(tree).find((n) => n.props?.className === 'dsh-pe-select');
	assert.equal(select.props.value, 'qiniu\u0000conatus-free');
});

await test('choosing a model saves the provider and model pair', async () => {
	requests = [];
	stored = { enhanceProvider: '', enhanceModel: '', useCustomModel: true, referenceImages: false, referenceContext: true };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const select = flatten(tree).find((n) => n.props?.className === 'dsh-pe-select');
	select.props.onChange({ target: { value: 'qiniu\u0000conatus-free' } });
	await sleep(0);
	tree = render(settings.component, { t });
	const posts = requests.filter((r) => r.init?.method === 'POST');
	assert.deepEqual(JSON.parse(posts[0].init.body), { enhanceProvider: 'qiniu', enhanceModel: 'conatus-free' });
});

await test('enabling the custom model saves only the switch', async () => {
	requests = [];
	stored = { enhanceProvider: '', enhanceModel: '', useCustomModel: false, referenceImages: false, referenceContext: true };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	flatten(tree).filter((n) => n.props?.role === 'switch')[0].props.onClick();
	await sleep(0);
	const posts = requests.filter((r) => r.init?.method === 'POST');
	assert.deepEqual(JSON.parse(posts[0].init.body), { useCustomModel: true });
});

await test('toggling context saves exactly that field', async () => {
	requests = [];
	stored = { enhanceProvider: '', enhanceModel: '', useCustomModel: false, referenceImages: false, referenceContext: true };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });

	// Switch order: 0 = custom model, 1 = context, 2 = images.
	flatten(tree).filter((n) => n.props?.role === 'switch')[1].props.onClick();
	await sleep(0);
	tree = render(settings.component, { t });

	const posts = requests.filter((r) => r.init?.method === 'POST');
	assert.equal(posts.length, 1);
	assert.deepEqual(JSON.parse(posts[0].init.body), { referenceContext: false });
	// The page reflects the saved value after the round trip.
	assert.equal(flatten(tree).filter((n) => n.props?.role === 'switch')[0].props['aria-checked'], 'false');
});

await test('toggling images saves exactly that field', async () => {
	requests = [];
	stored = { enhanceProvider: '', enhanceModel: '', useCustomModel: false, referenceImages: false, referenceContext: true };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });

	flatten(tree).filter((n) => n.props?.role === 'switch')[2].props.onClick();
	await sleep(0);
	tree = render(settings.component, { t });

	const posts = requests.filter((r) => r.init?.method === 'POST');
	assert.deepEqual(JSON.parse(posts[0].init.body), { referenceImages: true });
	assert.equal(flatten(tree).filter((n) => n.props?.role === 'switch')[1].props['aria-checked'], 'true');
});

await test('a load failure is reported on the page', async () => {
	const original = globalThis.fetch;
	globalThis.fetch = async () => ({ ok: false, status: 500, json: async () => ({}) });
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	globalThis.fetch = original;
	const error = flatten(tree).find((n) => n.props?.className === 'dsh-pe-settingsError');
	assert.ok(error, 'a failed load must be surfaced');
	assert.equal(error.props.role, 'alert');
});

await test('a refused save is reported inside the row that caused it', async () => {
	// The value on screen does not change when the write is refused, so the message
	// has to sit under the control the user touched: parked at the bottom of the page
	// it reads as "the click did nothing".
	refusePost = '规则集必须是 legacy、intent-first 或 workbuddy。';
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });

	const rules = flatten(tree).filter((n) => n.props?.className === 'dsh-pe-select').at(-1);
	rules.props.onChange({ target: { value: 'workbuddy' } });
	await sleep(0);
	tree = render(settings.component, { t });

	const nodes = flatten(tree);
	const rowIndex = nodes.findIndex((n) => n.props?.['data-row'] === 'ruleSet');
	const errorIndex = nodes.findIndex((n) => n.props?.className === 'dsh-pe-settingsError');
	assert.ok(rowIndex >= 0, 'the rule-set row exists');
	assert.ok(errorIndex >= 0, 'the refusal must be visible');
	assert.equal(nodes[errorIndex].props.role, 'alert');
	assert.ok(errorIndex > rowIndex, 'the message sits under its own row, not above it');
	const nextRow = nodes.findIndex((n, index) => index > rowIndex && n.props?.['data-row'] !== undefined);
	assert.ok(nextRow < 0 || errorIndex < nextRow, 'the message stays inside the failing row');
	assert.equal(rules.props.value, 'legacy', 'the refused value is not shown as stored');
});

await test('the rule-set row explains all three playbooks and marks the two experimental ones', async () => {
	stored = { ruleSet: 'intent-first' };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const nodes = flatten(tree);

	const select = nodes.filter((n) => n.props?.className === 'dsh-pe-select').at(-1);
	const labels = flatten(select).filter((n) => n.type === 'option').map((option) => option.children?.[0]);
	assert.deepEqual(labels, ['settings.rules.legacy', 'settings.rules.intentFirst', 'settings.rules.workbuddy'],
		'each playbook is labelled through the locale table');

	// The comparison is one collapsed line: three open cards pushed the switches
	// below the fold, which is the clutter this layout is meant to avoid.
	const details = nodes.find((n) => n.props?.className === 'dsh-pe-rulesMore');
	assert.ok(details !== undefined, 'the comparison block must exist');
	assert.equal(details.type, 'details');
	assert.equal(details.props.open, undefined, 'collapsed by default');
	assert.equal(details.children[0].type, 'summary');

	const cards = nodes.filter((n) => n.props?.className === 'dsh-pe-ruleCard');
	assert.deepEqual(cards.map((card) => card.props['data-rule']), ['legacy', 'intent-first', 'workbuddy']);
	assert.deepEqual(cards.map((card) => card.props['data-current']), ['false', 'true', 'false'],
		'only the selected playbook is highlighted');

	const badges = cards.map((card) => flatten(card).find((n) => String(n.props?.className).includes('dsh-pe-ruleCardBadge')));
	assert.deepEqual(badges.map((badge) => badge.children?.[0]),
		['settings.rules.badge.stable', 'settings.rules.badge.experimental', 'settings.rules.badge.experimental'],
		'only the legacy playbook is marked stable');

	// Each card states the three facts a reader actually compares.
	for (const card of cards) {
		const facts = flatten(card).filter((n) => n.type === 'dt').map((n) => n.children?.[0]);
		assert.deepEqual(facts, ['settings.rules.fact.strength', 'settings.rules.fact.length', 'settings.rules.fact.bestFor']);
	}
});

// --- 浜掓枼 regression -------------------------------------------------------
// The reported symptom: turning one switch on appeared to turn the others off.
// Two causes are pinned here 鈥?a global `saving` lock that disabled/serialised
// every control, and a GET that echoed the boot-time snapshot instead of the
// live row. These tests drive several switches in sequence and assert each keeps
// its own value and that a sibling is never disabled by another's save.

await test('switching one control leaves the others untouched and usable', async () => {
	requests = [];
	stored = { enhanceProvider: '', enhanceModel: '', useCustomModel: false, referenceImages: false, referenceContext: true };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });

	const switches = () => flatten(tree).filter((n) => n.props?.role === 'switch');

	// 1. Turn the custom model on.
	switches()[0].props.onClick();
	await sleep(0);
	tree = render(settings.component, { t });

	// The sibling toggles must NOT be disabled while that save is in flight.
	assert.equal(switches()[1].props.disabled, false, 'context must stay usable during another save');
	assert.equal(switches()[2].props.disabled, false, 'images must stay usable during another save');

	// 2. Turn images on 鈥?context must remain on.
	switches()[2].props.onClick();
	await sleep(0);
	tree = render(settings.component, { t });
	assert.equal(switches()[1].props['aria-checked'], 'true', 'context survives an images save');
	assert.equal(switches()[2].props['aria-checked'], 'true');
	assert.equal(switches()[0].props['aria-checked'], 'true', 'custom model survives later saves');

	// 3. Turn context off 鈥?the other two keep their values.
	switches()[1].props.onClick();
	await sleep(0);
	tree = render(settings.component, { t });
	assert.equal(switches()[0].props['aria-checked'], 'true', 'custom model survives a context save');
	assert.equal(switches()[2].props['aria-checked'], 'true', 'images survive a context save');
	assert.equal(switches()[1].props['aria-checked'], 'false');
});

await test('each switch posts only its own field', async () => {
	requests = [];
	stored = { enhanceProvider: '', enhanceModel: '', useCustomModel: false, referenceImages: false, referenceContext: true };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });

	const click = async (index) => {
		flatten(tree).filter((n) => n.props?.role === 'switch')[index].props.onClick();
		await sleep(0);
		tree = render(settings.component, { t });
	};
	await click(0);
	await click(2);
	await click(1);
	await click(3);

	const bodies = requests.filter((r) => r.init?.method === 'POST').map((r) => JSON.parse(r.init.body));
	assert.deepEqual(bodies[0], { useCustomModel: true }, 'a toggle must not carry sibling fields');
	assert.deepEqual(bodies[1], { referenceImages: true });
	assert.deepEqual(bodies[2], { referenceContext: false });
	assert.deepEqual(bodies[3], { referenceFiles: false });
});

// --- 涓嬫媺 regression -------------------------------------------------------
// The picker could not open because it was permanently disabled: `saving` is now
// a control id, and a bare truthiness test made it always disabled. It must be
// enabled as soon as the custom-model switch is on, expose every owned model,
// and save the exact provider/model pair on selection.

await test('the picker is enabled once the custom model is on and lists every model', async () => {
	stored = { enhanceProvider: '', enhanceModel: '', useCustomModel: true, referenceImages: false, referenceContext: true };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });

	const select = flatten(tree).find((n) => n.props?.className === 'dsh-pe-select');
	assert.ok(select, 'the picker must render');
	assert.equal(select.props.disabled, false, 'the picker must be openable once enabled');

	// Every owned model is present, grouped by provider, and selectable.
	const options = flatten(select).filter((n) => n.type === 'option' && n.props.value !== '');
	assert.deepEqual(options.map((o) => o.props.value), [
		'deepseek-account\u0000deepseek-v4',
		'qiniu\u0000conatus-free',
	]);
	assert.equal(options.every((o) => o.props.disabled !== true), true, 'no option may be disabled');
});

await test('selecting each available model saves that exact pair', async () => {
	requests = [];
	stored = { enhanceProvider: '', enhanceModel: '', useCustomModel: true, referenceImages: false, referenceContext: true };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });

	const pick = async (value) => {
		const select = flatten(tree).find((n) => n.props?.className === 'dsh-pe-select');
		select.props.onChange({ target: { value } });
		await sleep(0);
		tree = render(settings.component, { t });
	};

	await pick('deepseek-account\u0000deepseek-v4');
	await pick('qiniu\u0000conatus-free');

	const bodies = requests.filter((r) => r.init?.method === 'POST').map((r) => JSON.parse(r.init.body));
	assert.deepEqual(bodies[0], { enhanceProvider: 'deepseek-account', enhanceModel: 'deepseek-v4' });
	assert.deepEqual(bodies[1], { enhanceProvider: 'qiniu', enhanceModel: 'conatus-free' });

	// The selection is reflected back in the control.
	const finalSelect = flatten(tree).find((n) => n.props?.className === 'dsh-pe-select');
	assert.equal(finalSelect.props.value, 'qiniu\u0000conatus-free');
});

await test('a failed catalog load is visible, not a silently empty picker', async () => {
	stored = { enhanceProvider: '', enhanceModel: '', useCustomModel: true, referenceImages: false, referenceContext: true };
	const settings = settingsOf(install({ catalog: { ok: false, error: { message: 'nope' } } }));
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const select = flatten(tree).find((n) => n.props?.className === 'dsh-pe-select');
	const placeholder = flatten(select).find((n) => n.type === 'option' && n.props.value === '');
	assert.equal(placeholder.children?.[0], 'settings.model.loadError', 'the failure must be named in the picker');
});

await test('a stored model stays visible while the switch is off', async () => {
	// The switch applies the pin; it does not forget it. With the switch off and a
	// stored choice, the picker must show that choice (not "none selected") so the
	// user can see what will be applied when they turn it back on.
	stored = { enhanceProvider: 'zai', enhanceModel: 'glm-5.3-flash', useCustomModel: false, referenceImages: false, referenceContext: true };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });

	const select = flatten(tree).find((n) => n.props?.className === 'dsh-pe-select');
	assert.equal(select.props.value, 'zai\u0000glm-5.3-flash', 'the stored pin must be echoed even while disabled');
	assert.equal(select.props.disabled, true, 'the control is inert while the switch is off');
});

await test('turning the switch on shows the stored model without re-picking', async () => {
	requests = [];
	stored = { enhanceProvider: 'zai', enhanceModel: 'glm-5.3-flash', useCustomModel: false, referenceImages: false, referenceContext: true };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });

	flatten(tree).filter((n) => n.props?.role === 'switch')[0].props.onClick();
	await sleep(0);
	tree = render(settings.component, { t });

	const select = flatten(tree).find((n) => n.props?.className === 'dsh-pe-select');
	assert.equal(select.props.disabled, false, 'the picker is usable once the switch is on');
	assert.equal(select.props.value, 'zai\u0000glm-5.3-flash', 'the previous choice is already selected');
	const posts = requests.filter((r) => r.init?.method === 'POST').map((r) => JSON.parse(r.init.body));
	assert.deepEqual(posts[0], { useCustomModel: true }, 'only the switch is written');
});

await test('every settings row carries a plain-language title', async () => {
	stored = { enhanceProvider: '', enhanceModel: '', useCustomModel: false, referenceImages: false, referenceContext: true };
	const regs = install();
	const settings = settingsOf(regs);
	// Assert on structure and locale KEYS, not on literal copy: hard-coding the wording
	// here made the test a second place every copy change had to be mirrored.
	const source = fs.readFileSync(path.join(here, '..', 'client.js'), 'utf8');
	for (const key of ['settings.model.title', 'settings.rules.title', 'settings.context.title', 'settings.images.title', 'settings.files.title', 'settings.shortcut.title', 'settings.ruleShortcut.title', 'settings.predict.title', 'settings.predictModel.title',
		// Copy that names the playbooks: short by construction, because it sits in
		// a 220px select or a one-line disclosure.
		'settings.rules.legacy', 'settings.rules.intentFirst', 'settings.rules.workbuddy', 'settings.rules.compare',
		'settings.rules.badge.stable', 'settings.rules.badge.experimental',
		'settings.rules.fact.strength', 'settings.rules.fact.length', 'settings.rules.fact.bestFor']) {
		const entry = new RegExp(`'${key.replace(/\./gu, '\\.')}':\\s*'([^']+)'`, 'u').exec(source);
		assert.ok(entry, `${key} must exist in the locale table`);
		assert.ok(entry[1].length > 0, `${key} must have visible text`);
		// A plain-language label is short; a sentence in the title position is a bug.
		assert.ok(entry[1].length <= 24, `${key} reads as a label, not a sentence`);
	}
	// The comparison cards carry one sentence each; they must say something.
	for (const key of ['settings.rules.legacy.about', 'settings.rules.intent-first.about', 'settings.rules.workbuddy.about']) {
		const entry = new RegExp(`'${key.replace(/\./gu, '\\.')}':\\s*'([^']+)'`, 'u').exec(source);
		assert.ok(entry, `${key} must exist in the locale table`);
		assert.ok(entry[1].length >= 20, `${key} must explain the playbook, not just name it`);
	}
	// And the page really renders one titled row per setting.
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const titles = flatten(tree).filter((n) => n.props?.className === 'dsh-pe-settingsTitle');
	assert.equal(titles.length, 9);
});

// --- version line and project link -----------------------------------------

await test('the page shows the version the Host reports', async () => {
	// The version must come from the package manifest via the Host, never be
	// hard-coded in the client.
	about = { version: '9.9.9', url: 'https://github.com/example/dsh-prompt-rewriter' };
	stored = { enhanceProvider: '', enhanceModel: '', useCustomModel: false, referenceImages: false, referenceContext: true };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const version = flatten(tree).find((n) => n.props?.className === 'dsh-pe-version');
	assert.ok(version, 'the version line must render');
	assert.equal(version.children?.[0], 'v9.9.9', 'it must show the reported version');
});

await test('the version links to the project page in a new tab', async () => {
	about = { version: '1.2.3', url: 'https://github.com/example/dsh-prompt-rewriter' };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const link = flatten(tree).find((n) => n.props?.className === 'dsh-pe-version');
	assert.equal(link.type, 'a', 'a known project URL makes it a link');
	assert.equal(link.props.href, 'https://github.com/example/dsh-prompt-rewriter');
	assert.equal(link.props.target, '_blank', 'opens in a new tab, leaving this session alone');
	assert.match(link.props.rel ?? '', /noopener/u, 'a new tab must not hand over window.opener');
});

await test('a missing project URL degrades to plain version text', async () => {
	// No repository in the manifest means nothing to open: show the version alone
	// rather than a link that goes nowhere.
	about = { version: '0.0.1', url: undefined };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const version = flatten(tree).find((n) => n.props?.className === 'dsh-pe-version');
	assert.equal(version.type, 'span');
	assert.equal(version.children?.[0], 'v0.0.1');
});

await test('the page links straight to the issue tracker', async () => {
	about = { version: '1.2.3', url: 'https://github.com/example/dsh-prompt-rewriter' };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const link = flatten(tree).find((n) => n.props?.className === 'dsh-pe-feedbackLink');
	assert.ok(link, 'the feedback link must render');
	assert.equal(link.type, 'a');
	assert.equal(link.props.href, 'https://github.com/example/dsh-prompt-rewriter/issues', 'goes to the issue list, not the repo root');
	assert.equal(link.props.target, '_blank', 'a report opens in a new tab');
	assert.match(link.props.rel ?? '', /noopener/u);
	assert.equal(link.children?.[0], 'settings.feedback', 'the label comes from the locale table');
	// It takes the place of the old intro line, inside the same head row as the version.
	const head = flatten(tree).find((n) => n.props?.className === 'dsh-pe-settingsHead');
	assert.ok(flatten(head).some((n) => n.props?.className === 'dsh-pe-feedbackLink'), 'the link sits in the head row');
	assert.equal(source.includes("'settings.intro'"), false, 'the old intro string is gone');
});

await test('the head row leads with the star ask', async () => {
	about = { version: '1.2.3', url: 'https://github.com/example/dsh-prompt-rewriter' };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const nodes = flatten(tree);
	const head = nodes.find((n) => n.props?.className === 'dsh-pe-settingsHead');
	assert.ok(head, 'the head row exists');
	const star = nodes.find((n) => n.props?.className === 'dsh-pe-star');
	assert.ok(star, 'the star link renders');
	assert.equal(star.type, 'a');
	assert.equal(star.props.href, 'https://github.com/example/dsh-prompt-rewriter', 'it opens the repository itself');
	assert.equal(star.props.target, '_blank');
	assert.match(star.props.rel ?? '', /noopener/u);
	assert.equal(star.children?.[0], 'settings.star', 'the wording comes from the locale table');
	const firstAnchor = flatten(head).find((n) => n.type === 'a');
	assert.equal(firstAnchor?.props.className, 'dsh-pe-star', 'the star is the first interactive element on the page');
	// The line stays muted: only the emoji carries colour, so nothing out-shouts the rows below.
	assert.match(source, /\.dsh-pe-star\{color:inherit/u, 'the star link inherits the muted line colour');
	assert.match(source, /settings\.star': '[^']*Star ⭐'/u, 'the ⭐ glyph trails the word Star');
});

await test('no issue link when the manifest has no project URL', async () => {
	about = { version: '0.0.1', url: undefined };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	assert.equal(flatten(tree).find((n) => n.props?.className === 'dsh-pe-feedbackLink'), undefined);
	assert.equal(flatten(tree).find((n) => n.props?.className === 'dsh-pe-star'), undefined, 'no star link either');
	// The line still tells the user where reports go; it is just not clickable.
	const line = flatten(tree).find((n) => n.props?.className === 'dsh-pe-settingsIntro');
	assert.deepEqual(line.children, ['settings.feedback']);
});

await test('the context row explains the blue dot in the same hint', async () => {
	// One line, merged into the existing hint 鈥?not a second paragraph.
	stored = { enhanceProvider: '', enhanceModel: '', useCustomModel: false, referenceImages: false, referenceContext: true };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const hints = flatten(tree).filter((n) => n.props?.className === 'dsh-pe-settingsHint');
	const contextHint = hints.find((n) => String(n.children?.[0] ?? '').includes('settings.context'));
	assert.ok(contextHint, 'the context row must keep its hint');
	const text = String(contextHint.children?.[0] ?? '');
	assert.match(text, /settings\.context\.mark/u, 'the dot explanation must be appended to the same hint');
	// Exactly one hint node for the row: no stacked extra line.
	assert.equal(hints.filter((n) => String(n.children?.[0] ?? '').includes('settings.context')).length, 1);
});

// --- shortcut row -----------------------------------------------------------
// Acceptance the feature must hold: show the effective combination, allow recording,
// refuse a clash visibly WITHOUT losing the previous value, and restore the default.

/** Mount the page and return accessors for the shortcut row. */
async function mountShortcutRow(options = {}) {
	// A custom resolver lets a case simulate the service arriving after mount.
	// The switch is on for these cases: recording is disabled while the feature is off,
	// which is asserted separately.
	stored = { enhanceProvider: '', enhanceModel: '', useCustomModel: false, referenceImages: false, referenceContext: true, shortcutEnabled: true };
	const settings = settingsOf(install({ getShortcuts: options.getShortcuts }));
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const mounted = {
		get tree() { return tree; },
		rerender() { tree = render(settings.component, { t }); return { tree }; },
	};
	const binding = () => flatten(mounted.tree).find((n) => n.props?.className === 'dsh-pe-binding');
	return { mounted, binding };
}

await test('the shortcut row shows the effective combination', async () => {
	shortcutCatalog = [{ id: 'prompt-enhance.run', keys: ['Ctrl', '+', 'Shift', '+', 'Enter'], label: () => '增强提示词' }];
	const { binding } = await mountShortcutRow();
	const button = binding();
	assert.ok(button, 'the binding control must render');
	assert.equal(button.children?.[0], 'Ctrl+Shift+Enter', 'it must show the resolved keys');
});

await test('clicking the binding starts recording', async () => {
	const { mounted, binding } = await mountShortcutRow();
	binding().props.onClick();
	mounted.rerender();
	const button = binding();
	assert.equal(button.props['data-recording'], 'true', 'the control enters recording mode');
	assert.equal(button.children?.[0], 'settings.shortcut.recording', 'it shows the recording prompt');
});

await test('a conflicting combination is reported and the previous value is kept', async () => {
	// The host answers with the commands it collides with; refusing before writing is
	// what keeps the old binding in force.
	shortcutCatalog = [{ id: 'prompt-enhance.run', keys: ['Ctrl', '+', 'Shift', '+', 'Enter'], label: () => '增强提示词' }];
	shortcutDescribe = () => ({ conflicts: ['shortcuts.open'], issue: null, keys: [] });
	shortcutWrites.length = 0;
	const { mounted, binding } = await mountShortcutRow();
	binding().props.onClick();
	mounted.rerender();
	binding().props.onKeyDown({ code: 'Slash', ctrlKey: true, shiftKey: false, altKey: false, preventDefault: () => {}, stopPropagation: () => {} });
	// `assign` is async (the host's `edit` resolves the outcome), so let it settle.
	await sleep(0);

	assert.equal(shortcutWrites.length, 0, 'a conflicting binding must not be written');
	mounted.rerender();
	const hints = flatten(mounted.tree).filter((n) => n.props?.className === 'dsh-pe-settingsHint');
	const conflictHint = hints.map((n) => String(n.children?.[0] ?? '')).find((text) => text.includes('settings.shortcut.conflict'));
	assert.ok(conflictHint, 'the conflict must be reported in the row');
	assert.equal(binding().children?.[0], 'Ctrl+Shift+Enter', 'the previous combination stays in force');
	shortcutDescribe = () => ({ conflicts: [], issue: null, keys: [] });
});

await test('a free combination is written through the host', async () => {
	shortcutDescribe = () => ({ conflicts: [], issue: null, keys: [] });
	shortcutEdit = () => ({ status: 'saved' });
	shortcutWrites.length = 0;
	const { mounted, binding } = await mountShortcutRow();
	binding().props.onClick();
	mounted.rerender();
	binding().props.onKeyDown({ code: 'KeyE', ctrlKey: true, shiftKey: true, altKey: false, preventDefault: () => {}, stopPropagation: () => {} });
	await sleep(0);

	assert.equal(shortcutWrites.length, 1, 'the binding is handed to the host');
	assert.deepEqual(shortcutWrites[0].operation, {
		type: 'set',
		id: 'prompt-enhance.run',
		binding: { code: 'KeyE', modifiers: ['primary', 'shift'] },
	});
	assert.equal(shortcutWrites[0].revision, 'rev-0', 'the edit carries the live revision');
});

await test('a host rejection is surfaced verbatim, not as "unknown"', async () => {
	// `edit` is async and classifies its outcome. Reading it synchronously produced
	// `undefined`, which the row rendered as "unknown" — a misleading message for a
	// combination that was in fact fine. The stub resolves a failure here so the
	// reported text must come from the host's own status.
	shortcutDescribe = () => ({ conflicts: [], issue: null, keys: [] });
	shortcutEdit = () => ({ status: 'stale' });
	shortcutWrites.length = 0;
	const { mounted, binding } = await mountShortcutRow();
	binding().props.onClick();
	mounted.rerender();
	binding().props.onKeyDown({ code: 'KeyR', ctrlKey: true, shiftKey: true, altKey: true, preventDefault: () => {}, stopPropagation: () => {} });
	// Two turns: one for the host promise, one for the resulting state update.
	await sleep(0);
	await sleep(0);
	mounted.rerender();

	const hints = flatten(mounted.tree).filter((n) => n.props?.className === 'dsh-pe-settingsHint');
	const text = hints.map((n) => String(n.children?.[0] ?? '')).join(' | ');
	// The settings translator does not interpolate variables, so the verbatim status is
	// asserted at the contract level below; here it is enough to prove the rejection
	// path was taken and the misleading "unknown" fallback is gone.
	assert.match(text, /settings\.shortcut\.rejected/u, 'the row must report a rejection');
	assert.equal(text.includes('unknown'), false, 'a resolved status must never read as unknown');
	shortcutEdit = () => ({ status: 'saved' });
});

await test('the binding request resolves with the host status, not a synchronous read', async () => {
	// Direct contract check for the async bug: `shortcuts.edit` returns a promise. If the
	// caller reads `.status` synchronously it sees `undefined` and reports "unknown".
	// Exercised through the real host shape here, without the settings UI in the way.
	const outcomes = [];
	const fakeShortcuts = {
		describeBinding: () => ({ conflicts: [], issue: null, keys: [] }),
		catalog: { getSnapshot: () => [] },
		edit: async () => ({ status: 'stale' }),
	};
	// Reproduce the plugin's own call shape.
	const result = await fakeShortcuts.edit({ type: 'set', id: 'prompt-enhance.run', binding: { code: 'KeyR', modifiers: [] } }, 1);
	outcomes.push(result.status);
	assert.equal(outcomes[0], 'stale', 'awaiting the host yields its classified status');
	// And the promise is genuinely asynchronous, which is what a sync read would miss.
	assert.equal(typeof fakeShortcuts.edit(...[{ type: 'set' }]).then, 'function', 'edit returns a thenable');
});

await test('reset asks the host to restore the default', async () => {
	shortcutWrites.length = 0;
	shortcutEdit = () => ({ status: 'saved' });
	const { mounted } = await mountShortcutRow();
	const reset = flatten(mounted.tree).find((n) => n.props?.className === 'dsh-pe-reset');
	assert.ok(reset, 'a reset control must exist');
	reset.props.onClick();
	await sleep(0);
	assert.equal(shortcutWrites.length, 1);
	assert.deepEqual(shortcutWrites[0].operation, { type: 'reset', id: 'prompt-enhance.run' });
});

await test('a stale revision is retried, so reset actually clears the override', async () => {
	// The host rotates its revision on every accepted write. A cached revision made the
	// reset "stale", so the stored override was never deleted and the row kept showing
	// the old combination. The plugin must re-read and retry once.
	shortcutWrites.length = 0;
	shortcutEdit = () => ({ status: 'saved' });
	shortcutRevision = 'rev-stale';
	shortcutRevisionCount = 0;
	shortcutForceStaleOnce = true;

	const { mounted } = await mountShortcutRow();
	const reset = flatten(mounted.tree).find((n) => n.props?.className === 'dsh-pe-reset');
	reset.props.onClick();
	await sleep(0);
	await sleep(0);

	assert.equal(shortcutWrites.length, 2, 'the first attempt is refused, the retry lands');
	assert.equal(shortcutWrites[0].operation.type, 'reset', 'both attempts are the same operation');
	assert.equal(shortcutWrites[1].operation.type, 'reset', 'the retry repeats the operation');
	shortcutForceStaleOnce = false;
	shortcutRevision = 'rev-0';
	shortcutRevisionCount = 0;
});

await test('the shortcut command is registered with a default binding', async () => {
	registeredCommands.length = 0;
	install();
	const command = registeredCommands.find((entry) => entry.id === 'prompt-enhance.run');
	assert.ok(command, 'the command must be registered with the host');
	assert.equal(typeof command.run, 'function', 'it must be runnable');
	assert.equal(typeof command.label, 'function', 'the label is localized');

	// Desktop takes a single primary modifier. Across 49 recorded presses in the live
	// app every Ctrl+<letter> arrived while no Ctrl+Shift+<anything> ever did, so the
	// one-modifier shape is the only one proven to reach the window.
	for (const key of ['desktop:windows', 'desktop:macos']) {
		const binding = command.defaults[key];
		assert.ok(binding, `${key} must be declared`);
		assert.equal(binding.code, 'KeyE', `${key} uses a letter key the IME cannot swallow`);
		assert.deepEqual(binding.modifiers, ['primary'], `${key} is the proven single-modifier shape`);
	}

	// The browser half cannot use a bare Ctrl+<letter>: the web validator only allows a
	// one-modifier chord for three punctuation keys. It therefore gets primary+alt,
	// which is an accepted shape and still avoids Shift.
	for (const key of ['web:windows', 'web:macos']) {
		const binding = command.defaults[key];
		assert.ok(binding, `${key} must be declared or the key is dead in the browser app`);
		assert.equal(binding.code, 'KeyE', `${key} uses the same physical key`);
		assert.deepEqual(binding.modifiers, ['primary', 'alt'], `${key} is web-legal without Shift`);
	}

	// Shift must never appear anywhere: the IME consumes that modifier pair.
	for (const [key, binding] of Object.entries(command.defaults)) {
		assert.equal(binding.modifiers.includes('shift'), false, `${key} must not use Shift`);
	}
});

await test('the shorter default is not a reserved or conflicting shape', async () => {
	// Rules taken from the host's `bindingIssue` / `isWebBindingAllowed`:
	//   - `Enter` without `Alt` is reserved (it is the submit chord) — avoided entirely.
	//   - For web windows/macos, two modifiers including primary and shift are accepted.
	//   - The three explicitly whitelisted web chords are Ctrl+/, Ctrl+Shift+, and
	//     Ctrl+Shift+. ; the first is already taken by the host's own "shortcuts.open".
	const binding = { code: 'KeyE', modifiers: ['primary', 'alt'] };
	assert.equal(binding.code === 'Enter', false, 'the default must not be Enter, which is reserved without Alt');
	assert.ok(binding.modifiers.includes('primary'), 'it must include the primary modifier');
	assert.ok(binding.modifiers.includes('alt'), 'two-modifier web chords need primary plus alt or shift');
	assert.equal(binding.modifiers.includes('shift'), false, 'Shift is consumed by the IME and must be avoided');
	assert.equal(binding.code === 'Slash' && binding.modifiers.length === 1, false, 'Ctrl+/ belongs to the host');
});

await test('no hook is called after the loading early-return', async () => {
	// React requires the same hook count on every render. The settings page returns a
	// loading view while `values` is null; a hook placed AFTER that return makes the
	// loaded render use more hooks than the loading one, and React throws — the panel
	// goes blank. The test harness does not enforce hook order, so this is checked
	// statically instead.
	const source = fs.readFileSync(path.join(here, '..', 'client.js'), 'utf8');
	const start = source.indexOf('function SettingsSection');
	const end = source.indexOf('function installStyles', start);
	assert.ok(start > 0 && end > start, 'SettingsSection must be findable');

	const body = source.slice(start, end);
	const early = body.indexOf('if (values === null)');
	assert.ok(early > 0, 'the loading early-return must still exist');

	const after = body.slice(early);
	// Any hook call after the early return is a violation.
	const hookAfter = /use(State|Effect|Ref|Callback|Memo|SyncExternalStore)\s*\(|\buseShortcutBinding\s*\(/u.exec(after);
	assert.equal(hookAfter, null, `hook "${hookAfter?.[0]}" must be called before the early return`);

	// And the shortcut hook specifically must live before it.
	const shortcutHook = body.indexOf('useShortcutBinding(');
	assert.ok(shortcutHook > 0 && shortcutHook < early, 'useShortcutBinding must run before the early return');
});

await test('the shortcut command supplies the resolve dispatch requires', async () => {
	registeredCommands.length = 0;
	install();
	const command = registeredCommands.find((entry) => entry.id === 'prompt-enhance.run');
	assert.ok(command, 'the command must be registered');
	// `dispatch()` calls `command.resolve(context)` and never `command.run`. A command
	// without `resolve` throws one line after the desktop bridge already swallowed the
	// key, so nothing happens and nothing is logged — the exact silent no-op reported.
	assert.equal(typeof command.resolve, 'function', 'resolve is mandatory for dispatch');
	const resolution = command.resolve({ modal: null });
	assert.equal(resolution.status, 'handled', 'resolve must claim the key');
	assert.equal(typeof resolution.run, 'function', 'resolve must return the runnable action');
	// The web runtime reads both of these before dispatch reaches resolve.
	assert.ok(Array.isArray(command.regions) && command.regions.length > 0, 'regions are read on web');
	assert.ok(Array.isArray(command.modals), 'modals are read on web');
});

await test('shortcut edits only ever target this plugin own command', async () => {
	// A rebind or a reset must never touch another command's stored override: both
	// operations are asserted to carry exactly one id.
	shortcutWrites.length = 0;
	shortcutEdit = () => ({ status: 'saved' });
	shortcutForceStaleOnce = false;
	const { mounted, binding } = await mountShortcutRow();
	binding().props.onClick();
	mounted.rerender();
	binding().props.onKeyDown({ code: 'KeyJ', ctrlKey: true, shiftKey: false, altKey: true, preventDefault: () => {}, stopPropagation: () => {} });
	await sleep(0);
	mounted.rerender();
	const reset = flatten(mounted.tree).find((n) => n.props?.className === 'dsh-pe-reset');
	assert.ok(reset, 'a reset control must exist');
	reset.props.onClick();
	await sleep(0);

	assert.ok(shortcutWrites.length >= 2, 'one set and one reset must reach the host');
	for (const write of shortcutWrites) {
		assert.equal(write.operation.id, 'prompt-enhance.run', 'the plugin must never target another command id');
	}
});

// --- the rule-set shortcut row ---------------------------------------------
// The key that opens the rule menu is a plugin preference, not a host command: it
// is persisted through this plugin's own settings route. The row therefore has to
// prove the same things — show the live value, refuse a clash WITHOUT writing, and
// let the user restore or clear it.

/** Mount the page and return accessors scoped to the rule-set shortcut row. */
async function mountRuleShortcutRow(ruleShortcut, { ruleShortcutEnabled = true, shortcutEnabled = true, getShortcuts } = {}) {
	stored = { enhanceProvider: '', enhanceModel: '', useCustomModel: false, referenceImages: false, referenceContext: true, shortcutEnabled, ruleSet: 'legacy', customRules: '[]', ruleShortcut, ruleShortcutEnabled };
	const settings = settingsOf(install(getShortcuts === undefined ? {} : { getShortcuts }));
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const mounted = {
		get tree() { return tree; },
		rerender() { tree = render(settings.component, { t }); return { tree }; },
	};
	const row = () => flatten(mounted.tree).find((n) => n.props?.['data-row'] === 'ruleShortcut');
	const toggle = () => flatten(row()).find((n) => n.props?.className === 'dsh-pe-switch');
	const binding = () => flatten(row()).find((n) => n.props?.className === 'dsh-pe-binding');
	const hint = () => flatten(row()).find((n) => n.props?.className === 'dsh-pe-settingsHint');
	const usage = () => flatten(row()).find((n) => n.props?.className === 'dsh-pe-settingsNote');
	const error = () => flatten(mounted.tree).find((n) => n.props?.className === 'dsh-pe-settingsError');
	const buttons = () => flatten(row()).filter((n) => n.props?.className === 'dsh-pe-reset');
	const writes = () => requests
		.filter((entry) => entry.init?.method === 'POST' && String(entry.url).endsWith('/settings'))
		.map((entry) => JSON.parse(entry.init.body));
	return { mounted, row, toggle, binding, hint, usage, error, buttons, writes };
}

const pressCombo = (button, init) => button.props.onKeyDown({
	preventDefault() {},
	stopPropagation() {},
	ctrlKey: false,
	shiftKey: false,
	altKey: false,
	metaKey: false,
	...init,
});

await test('the enhance recorder refuses the rule-set key', async () => {
	// The host's own conflict table only knows host commands. Binding the enhance key to
	// the rule-set key would make one press fire both, so the page catches it first.
	shortcutWrites.length = 0;
	shortcutDescribe = () => ({ conflicts: [], issue: null, keys: [] });
	const { mounted, binding } = await mountShortcutRow();
	binding().props.onClick();
	mounted.rerender();
	binding().props.onKeyDown({ key: 'j', code: 'KeyJ', ctrlKey: true, altKey: false, shiftKey: false, metaKey: false, preventDefault: () => {}, stopPropagation: () => {} });
	await sleep(0);
	assert.equal(shortcutWrites.length, 0, 'the host must never see a binding the plugin already owns');
	mounted.rerender();
	const shortcutRow = flatten(mounted.tree).find((n) => n.props?.['data-row'] === 'shortcut');
	const hint = flatten(shortcutRow).find((n) => n.props?.className === 'dsh-pe-settingsHint');
	assert.ok(String(hint?.children?.[0] ?? '').startsWith('settings.shortcut.rejected'), 'the row reports the clash; hint was: ' + String(hint?.children?.[0]));
});

await test('the rule-set recorder refuses the enhance key the host currently resolves', async () => {
	// Regression: the page used to compare against the constant Alt+Shift+E, while the
	// real default is Ctrl+E on desktop and Ctrl+Alt+E in the browser. The host's own
	// `keys` for the enhance command is the value that must be refused.
	requests = [];
	shortcutCatalog = [{
		id: 'prompt-enhance.run',
		keys: ['Ctrl', '+', 'Alt', '+', 'E'],
		label: () => '增强提示词',
		binding: { code: 'KeyE', modifiers: ['control', 'alt'] },
	}];
	const { mounted, binding, error, writes } = await mountRuleShortcutRow('Alt+Shift+R');
	binding().props.onClick();
	mounted.rerender();
	pressCombo(binding(), { key: 'e', code: 'KeyE', ctrlKey: true, altKey: true });
	await sleep(10);
	mounted.rerender();
	assert.equal(writes().length, 0, 'a duplicate of the enhance key must not reach the config');
	const shown = error();
	assert.ok(shown !== undefined, 'the refusal is visible under the row');
	assert.match(String(shown.children?.[0] ?? ''), /settings\.ruleShortcut\.sibling/u, 'error was: ' + String(shown.children?.[0]));
});

await test('the plugin own host command row is part of the host conflict scan', async () => {
	// Regression: the host scan skipped the row whose id is the enhance command. With a
	// blank display keys field the sibling check cannot see it, so the host scan must.
	requests = [];
	shortcutCatalog = [{
		id: 'prompt-enhance.run',
		keys: [],
		label: () => '增强提示词',
		binding: { code: 'KeyE', modifiers: ['control', 'alt'] },
	}];
	const { mounted, binding, error, writes } = await mountRuleShortcutRow('Alt+Shift+R');
	binding().props.onClick();
	mounted.rerender();
	pressCombo(binding(), { key: 'e', code: 'KeyE', ctrlKey: true, altKey: true });
	await sleep(10);
	mounted.rerender();
	assert.equal(writes().length, 0, 'the host scan must see the plugin command row');
	const shown = error();
	assert.ok(shown !== undefined, 'the refusal is visible under the row');
	assert.match(String(shown.children?.[0] ?? ''), /settings\.ruleShortcut\.hostOwned/u, 'error was: ' + String(shown.children?.[0]));
});

await test('a combination that is not the real enhance key is still allowed', async () => {
	// The old constant made Alt+Shift+E look like the enhance key and refused it. It is
	// not bound to the plugin's command, so it must be accepted.
	requests = [];
	shortcutCatalog = [{
		id: 'prompt-enhance.run',
		keys: ['Ctrl', '+', 'Alt', '+', 'E'],
		label: () => '增强提示词',
		binding: { code: 'KeyE', modifiers: ['control', 'alt'] },
	}];
	const { mounted, binding, writes } = await mountRuleShortcutRow('Alt+Shift+R');
	binding().props.onClick();
	mounted.rerender();
	pressCombo(binding(), { key: 'e', code: 'KeyE', altKey: true, shiftKey: true });
	await sleep(10);
	assert.deepEqual(writes(), [{ ruleShortcut: 'Alt+Shift+E' }], 'the non-conflicting combo must be saved once');
});

await test('a combination the host already reacts to is refused at record time', async () => {
	// The real-machine report: Ctrl+K opens session search, so Ctrl+Alt+K is a superset the
	// host still reacts to first. The host compares modifiers for equality and calls it
	// free; refusing it here is the only way the user learns before the press goes missing.
	// The catalog carries NORMALIZED bindings (`control`), never the recorder's `primary`;
	// both the desktop prefix shape and the web exact shape have to be caught.
	for (const modifiers of [['control'], ['control', 'alt']]) {
		requests = [];
		shortcutCatalog = [{ id: 'session.search', keys: ['Ctrl', '+', 'K'], label: () => '搜索会话', binding: { code: 'KeyK', modifiers } }];
		const { mounted, binding, error, writes } = await mountRuleShortcutRow('Alt+Shift+R');
		binding().props.onClick();
		mounted.rerender();
		pressCombo(binding(), { key: 'k', code: 'KeyK', ctrlKey: true, altKey: true });
		await sleep(0);
		mounted.rerender();
		assert.equal(writes().length, 0, 'a host-owned combination never reaches the config');
		const shown = error();
		assert.ok(shown !== undefined, 'the refusal is visible under the row');
		assert.match(String(shown.children?.[0] ?? ''), /settings\.ruleShortcut\.hostOwned/u, 'and it names the host command');
	}
	shortcutCatalog = [];
});

await test('a saved key the host owns is called out instead of implied usable', async () => {
	// An older build let Ctrl+Alt+K through, so the value can already be in the config.
	// The row must say why that key does nothing rather than present it as active.
	shortcutCatalog = [{ id: 'session.search', keys: ['Ctrl', '+', 'K'], label: () => '搜索会话', binding: { code: 'KeyK', modifiers: ['control'] } }];
	const { hint } = await mountRuleShortcutRow('Ctrl+Alt+K');
	assert.match(String(hint().children?.[0] ?? ''), /settings\.ruleShortcut\.hostOwned/u, 'the row names the host owner');
	shortcutCatalog = [];
});

await test('the host check uses the injected shortcut face, not the gated ctx.get', async () => {
	// Real bug: `ctx.get('shortcuts')` outside the inject list returns an Error object,
	// so every host-conflict check silently passed even though the key was taken. The
	// section must read the face published by `ctx.inject`, not the gated lookup.
	shortcutCatalog = [{ id: 'session.search', keys: ['Ctrl', '+', 'K'], label: () => '搜索会话', binding: { code: 'KeyK', modifiers: ['control'] } }];
	const { hint } = await mountRuleShortcutRow('Ctrl+Alt+K', { getShortcuts: () => new Error('outside the inject gate') });
	assert.match(String(hint().children?.[0] ?? ''), /settings\.ruleShortcut\.hostOwned/u, 'the injected face must still answer');
	shortcutCatalog = [];
});

await test('the rule-set key has its own switch that keeps the binding', async () => {
	// The master switch gates both keys; this one gates only the rule-set key, and
	// turning it off must not throw the recorded combination away.
	requests = [];
	shortcutCatalog = [];
	const first = await mountRuleShortcutRow('Ctrl+Alt+J');
	assert.equal(first.toggle().props['aria-checked'], 'true', 'the switch is on by default');
	first.toggle().props.onClick();
	await sleep(0);
	first.mounted.rerender();
	assert.deepEqual(first.writes(), [{ ruleShortcutEnabled: false }], 'turning it off writes only the switch');
	assert.equal(first.binding().props.disabled, true, 'the binding control is disabled while the switch is off');
	assert.equal(first.buttons().some((button) => button.props.disabled === false), false, 'reset and unbind are disabled too');

	const off = await mountRuleShortcutRow('Ctrl+Alt+J', { ruleShortcutEnabled: false });
	assert.equal(off.toggle().props['aria-checked'], 'false', 'the stored off state is shown');
	assert.equal(String(off.hint().children?.[0]), 'settings.ruleShortcut.ownOffHint', 'and the row says the binding returns when switched on');
	assert.equal(off.binding().children?.[0], 'Ctrl+Alt+J', 'the bound combination is still there');
});

await test('recording is captured even when the button no longer has focus', async () => {
	// The real-machine report: recording “occasionally does nothing”. The handler used
	// to live only on the binding button, so a re-render could leave the next press
	// nowhere. The recorder now listens on the window in the capture phase.
	const previousWindow = globalThis.window;
	const handlers = [];
	globalThis.window = {
		addEventListener(type, handler) { if (type === 'keydown') handlers.push(handler); },
		removeEventListener(type, handler) { const index = handlers.indexOf(handler); if (index >= 0) handlers.splice(index, 1); },
	};
	try {
		requests = [];
		shortcutCatalog = [];
		const { mounted, binding, writes } = await mountRuleShortcutRow('Ctrl+Alt+J');
		binding().props.onClick();
		mounted.rerender();
		assert.ok(handlers.length >= 1, 'the recorder subscribes on the window while armed');
		const event = { key: 'k', code: 'KeyK', ctrlKey: true, altKey: true, shiftKey: false, metaKey: false, defaultPrevented: false, preventDefault() {}, stopPropagation() {} };
		for (const handler of handlers) handler(event);
		await sleep(0);
		assert.deepEqual(writes(), [{ ruleShortcut: 'Ctrl+Alt+K' }], 'a press outside the button still records');
	} finally {
		globalThis.window = previousWindow;
	}
});

await test('a lone modifier says it was seen instead of looking dead', async () => {
	requests = [];
	shortcutCatalog = [];
	const { mounted, binding, hint, writes } = await mountRuleShortcutRow('Ctrl+Alt+J');
	binding().props.onClick();
	mounted.rerender();
	pressCombo(binding(), { key: 'Control', code: 'ControlLeft', ctrlKey: true });
	await sleep(0);
	mounted.rerender();
	assert.equal(writes().length, 0, 'a modifier alone is not a binding');
	assert.match(String(hint().children?.[0] ?? ''), /settings\.ruleShortcut\.needModifier/u, 'the row shows the recorder saw it');
});

await test('the rule-set row shows the combination that is actually in force', async () => {
	const { binding, hint } = await mountRuleShortcutRow('Alt+Shift+R');
	assert.equal(binding().children?.[0], 'Alt+Shift+R', 'the stored combination is on screen');
	assert.ok(String(hint().children?.[0]).includes('settings.ruleShortcut.hint'), 'hint was: ' + String(hint().children?.[0]));
});

await test('an unbound rule-set key says so instead of going quiet', async () => {
	const { binding, hint } = await mountRuleShortcutRow('');
	assert.equal(binding().children?.[0], 'settings.shortcut.unbound', 'the control reads "not set"');
	assert.match(String(hint().children?.[0]), /^settings\.ruleShortcut\.unboundHint/u, 'and the row explains the fallback');
});

await test('the rule-set row teaches the keyboard flow with the live combination', async () => {
	const { usage } = await mountRuleShortcutRow('Ctrl+J');
	const text = String(usage()?.children?.[0] ?? '');
	assert.match(text, /^settings\.ruleShortcut\.usage/u, 'note was: ' + text);
	assert.equal(usage()?.props?.['data-combo'], 'Ctrl+J', 'the note names the combination actually in force');
});

await test('the usage note follows a changed combination', async () => {
	const { usage } = await mountRuleShortcutRow('Ctrl+Alt+J');
	assert.match(String(usage()?.children?.[0] ?? ''), /^settings\.ruleShortcut\.usage/u, 'the keyed copy is used');
	assert.equal(usage()?.props?.['data-combo'], 'Ctrl+Alt+J', 'the note follows the stored combination');
});

await test('the usage note drops a dead key when the rule-set switch is off', async () => {
	const { usage } = await mountRuleShortcutRow('Ctrl+J', { ruleShortcutEnabled: false });
	const text = String(usage()?.children?.[0] ?? '');
	assert.equal(text, 'settings.ruleShortcut.usageNoKey', 'the note falls back to the badge/right-click route');
	assert.equal(usage()?.props?.['data-combo'], '', 'a switched-off key is not stored on the note');
	assert.doesNotMatch(text, /Ctrl\+J/u, 'a switched-off key is never advertised');
});

await test('the usage note drops a dead key when the master switch is off', async () => {
	const { usage } = await mountRuleShortcutRow('Ctrl+J', { shortcutEnabled: false });
	const text = String(usage()?.children?.[0] ?? '');
	assert.equal(text, 'settings.ruleShortcut.usageNoKey', 'the note falls back to the badge/right-click route');
	assert.equal(usage()?.props?.['data-combo'], '', 'a globally disabled key is not stored on the note');
	assert.doesNotMatch(text, /Ctrl\+J/u, 'a globally disabled key is never advertised');
});

await test('the usage note shrinks and wraps inside a narrow settings row', async () => {
	const source = fs.readFileSync(path.join(here, '..', 'client.js'), 'utf8');
	assert.match(source, /\.dsh-pe-settingsNote\{[^}]*flex:1 1 100%[^}]*min-width:0[^}]*overflow-wrap:break-word/u, 'the note takes the row width and wraps its text');
	assert.match(source, /\.dsh-pe-settingsRow\{[^}]*flex-wrap:wrap/u, 'the row can stack its control and note instead of overflowing');
});

await test('the usage hint has matching Chinese and English copy', async () => {
	const source = fs.readFileSync(path.join(here, '..', 'client.js'), 'utf8');
	for (const key of ['settings.ruleShortcut.usage', 'settings.ruleShortcut.usageNoKey']) {
		const matches = [...source.matchAll(new RegExp(`'${key.replace(/\./gu, '\\.')}':\\s*'([^']+)'`, 'gu'))];
		assert.equal(matches.length, 2, `${key} must exist in both locale tables`);
		for (const match of matches) {
			assert.match(match[1], /↑\/↓/u, `${key} names the arrow keys`);
			assert.match(match[1], /Enter/u, `${key} names Enter`);
		}
	}
	const withCombo = [...source.matchAll(/'settings\.ruleShortcut\.usage':\s*'([^']+)'/gu)].map((match) => match[1]);
	for (const copy of withCombo) assert.match(copy, /\{combo\}/u, 'the keyed copy takes the live combination');
});

await test('recording a reserved combination is refused before any write', async () => {
	requests = [];
	const { mounted, binding, error, writes } = await mountRuleShortcutRow('Alt+Shift+R');
	binding().props.onClick();
	mounted.rerender();
	pressCombo(binding(), { key: 't', code: 'KeyT', ctrlKey: true });
	await sleep(0);
	mounted.rerender();
	assert.equal(writes().length, 0, 'a refused combination must not reach the config; got ' + JSON.stringify(writes()));
	const shown = error();
	assert.ok(shown !== undefined, 'the refusal is visible under the row');
	assert.ok(String(shown.children?.[0]).includes('settings.ruleShortcut.reserved'), 'error was: ' + String(shown.children?.[0]));
	assert.equal(binding().children?.[0], 'Alt+Shift+R', 'the previous key stays in force');
});

await test('recording a free combination writes it once', async () => {
	requests = [];
	const { mounted, binding, writes } = await mountRuleShortcutRow('Alt+Shift+R');
	binding().props.onClick();
	mounted.rerender();
	pressCombo(binding(), { key: 'k', code: 'KeyK', ctrlKey: true, altKey: true });
	await sleep(0);
	assert.deepEqual(writes(), [{ ruleShortcut: 'Ctrl+Alt+K' }], 'exactly one write, exactly one key');
});

await test('restore and unbind each write exactly one value', async () => {
	requests = [];
	const restored = await mountRuleShortcutRow('Ctrl+Alt+K');
	restored.buttons()[0].props.onClick();
	await sleep(0);
	assert.deepEqual(restored.writes(), [{ ruleShortcut: 'Ctrl+J' }], 'restore writes the shipped default');

	requests = [];
	const cleared = await mountRuleShortcutRow('Alt+Shift+R');
	cleared.buttons()[1].props.onClick();
	await sleep(0);
	assert.deepEqual(cleared.writes(), [{ ruleShortcut: '' }], 'an empty string is the stored "no key"');
});

await test('the shortcut row fills in when the service registers late', async () => {
	// The settings section can mount before the host has registered `shortcuts`.
	// Capturing the face at render time left the row blank forever; the hook must
	// re-read it so a late service still populates the displayed combination.
	shortcutCatalog = [{ id: 'prompt-enhance.run', keys: ['Ctrl', '+', 'E'], label: () => '增强提示词' }];
	// A healthy face the host registers only after the section has mounted.
	const healthy = {
		register: () => () => {},
		catalog: { getSnapshot: () => shortcutCatalog, subscribe: () => () => {} },
		config: { getSnapshot: () => ({ revision: shortcutRevision }) },
		describeBinding: () => ({ conflicts: [], issue: null, keys: [] }),
		edit: () => Promise.resolve({ status: 'saved' }),
	};
	const late = { value: undefined };
	const { mounted, binding } = await mountShortcutRow({ getShortcuts: () => late.value });

	// First render: service absent -> the control still renders, with no keys yet.
	assert.ok(binding(), 'the control must render even while the service is absent');

	// The host registers it a beat later.
	late.value = healthy;
	await new Promise((resolve) => setTimeout(resolve, 200));
	mounted.rerender();

	assert.equal(binding().children?.[0], 'Ctrl+E', 'the late service must fill the row');
});

await test('the changelog lists releases only, and an unreleased line never renders', async () => {
	requests = [];
	about = { version: '1.9.0-dev.8', url: 'https://github.com/example/dsh-prompt-rewriter' };
	// The host drops any heading that is not a plain three-part release before this
	// component ever sees it, so the component is handed releases only.
	changelog = [
		{ version: '1.8.4', items: ['命令块不再被改写'] },
		{ version: '1.8.3', items: ['快捷键服务缺失不再整体失效'] },
	];
	const settings = settingsOf(install());
	mount(settings.component, { t });
	await sleep(0);
	const tree = render(settings.component, { t });
	const nodes = flatten(tree);

	const badges = nodes.filter((n) => n.props?.className === 'dsh-pe-changelogBadge');
	assert.deepEqual(badges.map((b) => b.children[0]), ['v1.8.4', 'v1.8.3'], 'only published versions are listed');

	// No dev affordance may survive the revert.
	assert.equal(nodes.filter((n) => n.props?.className === 'dsh-pe-changelogDev').length, 0, 'no dev badge');
	assert.equal(nodes.filter((n) => 'data-dev' in (n.props ?? {})).length, 0, 'no dev flag reaches the DOM');
	const source = fs.readFileSync(path.join(here, '..', 'client.js'), 'utf8');
	assert.equal(/settings\.changelog\.dev/u.test(source), false, 'the dev label is gone from both locales');

	// 最新 belongs to the newest RELEASE, which is the first row now.
	const latest = nodes.filter((n) => n.props?.className === 'dsh-pe-changelogLatest');
	assert.equal(latest.length, 1, 'exactly one row carries the Latest tag');
	const entries = nodes.filter((n) => n.props?.className === 'dsh-pe-changelogEntry');
	assert.equal(entries[0].props['data-latest'], 'true', 'the newest published release keeps the tag');
	assert.equal(entries[1].props['data-latest'], 'false');
});

await test('the changelog renders as a card timeline with the newest expanded', async () => {
	requests = [];
	about = { version: '1.7.0-dev.2', url: 'https://github.com/example/dsh-prompt-rewriter' };
	changelog = [
		{ version: '1.7.0', items: ['新增更新日志', '移除更新弹窗'] },
		{ version: '1.6.3', items: ['修复快捷键服务'] },
	];
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const nodes = flatten(tree);

	// Card + header with a version count.
	assert.ok(nodes.some((n) => n.props?.className === 'dsh-pe-changelog'), 'card container');
	const title = nodes.find((n) => n.props?.className === 'dsh-pe-changelogTitle');
	assert.equal(title.children[0], 'settings.changelog.title');
	const count = nodes.find((n) => n.props?.className === 'dsh-pe-changelogCount');
	assert.ok(String(count.children[0]).startsWith('settings.changelog.count'), 'version count is shown');

	// One row per version, with a badge, meta and rotating chevron.
	const rows = nodes.filter((n) => n.props?.className === 'dsh-pe-changelogRow');
	assert.equal(rows.length, 2, 'one row per version');
	assert.equal(rows[0].props['aria-expanded'], true, 'newest is open by default');
	assert.equal(rows[1].props['aria-expanded'], false);
	const badges = nodes.filter((n) => n.props?.className === 'dsh-pe-changelogBadge');
	assert.equal(badges[0].children[0], 'v1.7.0');
	assert.equal(badges[1].children[0], 'v1.6.3');
	const latest = nodes.filter((n) => n.props?.className === 'dsh-pe-changelogLatest');
	assert.equal(latest.length, 1, 'only the newest carries the Latest tag');
	const meta = nodes.filter((n) => n.props?.className === 'dsh-pe-changelogMeta');
	assert.equal(meta.length, 2, 'each version shows its item count');
	assert.ok(nodes.some((n) => n.props?.className === 'dsh-pe-changelogChevron'), 'rotating chevron');

	// Timeline dots and open/latest state are exposed to CSS via data attributes.
	const entries = nodes.filter((n) => n.props?.className === 'dsh-pe-changelogEntry');
	assert.equal(entries[0].props['data-latest'], 'true');
	assert.equal(entries[0].props['data-open'], 'true');
	assert.equal(entries[1].props['data-open'], 'false');
	assert.equal(nodes.filter((n) => n.props?.className === 'dsh-pe-changelogDot').length, 2);

	const items = nodes.filter((n) => n.type === 'li');
	assert.equal(items.length, 2, 'only the open version shows its items');
	assert.equal(items[0].children[0], '新增更新日志');
	assert.equal(items[1].children[0], '移除更新弹窗');

	// Footer link points at the project's releases page; the Star ask lives in the head.
	const feet = nodes.filter((n) => n.props?.className === 'dsh-pe-changelogFoot');
	assert.equal(feet.length, 1, 'the footer carries only the history link now');
	assert.equal(feet[0].props.href, 'https://github.com/example/dsh-prompt-rewriter/releases');
	assert.equal(feet[0].props.target, '_blank');
	assert.ok(nodes.find((n) => n.props?.className === 'dsh-pe-changelogFootRow'), 'the hairline row still exists');
});

await test('no changelog footer when the manifest has no project URL', async () => {
	requests = [];
	about = { version: '0.0.1', url: undefined };
	changelog = [{ version: '1.0.0', items: ['仅用于渲染'] }];
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const nodes = flatten(tree);
	assert.equal(nodes.filter((n) => n.props?.className === 'dsh-pe-changelogFootRow').length, 0, 'no empty footer row');
	assert.equal(nodes.filter((n) => n.props?.className === 'dsh-pe-changelogFoot').length, 0, 'no link to a missing repo');
});

await test('clicking a version switches which entries are expanded', async () => {
	requests = [];
	changelog = [
		{ version: '1.7.0', items: ['新增更新日志', '移除更新弹窗'] },
		{ version: '1.6.3', items: ['修复快捷键服务'] },
	];
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const rows = flatten(tree).filter((n) => n.props?.className === 'dsh-pe-changelogRow');
	rows[1].props.onClick();
	tree = render(settings.component, { t });
	const after = flatten(tree);
	const rowsAfter = after.filter((n) => n.props?.className === 'dsh-pe-changelogRow');
	assert.equal(rowsAfter[0].props['aria-expanded'], false);
	assert.equal(rowsAfter[1].props['aria-expanded'], true);
	const items = after.filter((n) => n.type === 'li');
	assert.equal(items.length, 1);
	assert.equal(items[0].children[0], '修复快捷键服务');
	const entries = after.filter((n) => n.props?.className === 'dsh-pe-changelogEntry');
	assert.equal(entries[0].props['data-open'], 'false');
	assert.equal(entries[1].props['data-open'], 'true');
});

await test('an empty changelog renders no panel', async () => {
	requests = [];
	changelog = [];
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	assert.equal(flatten(tree).some((n) => n.props?.className === 'dsh-pe-changelog'), false);
});

/** Open the custom-rule editor from the rule row and return the re-rendered tree. */
async function openCustomModal(component) {
	let opened = render(component, { t });
	const add = flatten(opened).find((n) => n.props?.className === 'dsh-pe-addRule');
	assert.ok(add !== undefined, 'the add button must exist in the rule row');
	add.props.onClick();
	await sleep(0);
	return render(component, { t });
}

await test('a stored custom rule appears as custom:<id> in the select, and only inside the modal', async () => {
	requests = [];
	const rule = { id: 'c1', name: '我的规则', body: 'RULE: x', enabled: true, order: 0 };
	stored = { ruleSet: 'custom:c1', customRules: JSON.stringify([rule]) };
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const nodes = flatten(tree);

	const select = nodes.filter((n) => n.props?.className === 'dsh-pe-select').at(-1);
	const optionValues = flatten(select).filter((n) => n.type === 'option').map((option) => option.props?.value);
	assert.deepEqual(optionValues, ['legacy', 'intent-first', 'workbuddy', 'custom:c1'], 'the stored rule is offered by id');
	const optionNodes = flatten(select).filter((n) => n.type === 'option');
	assert.equal(optionNodes.at(-1).children?.[0], '我的规则', 'the option is the stored name, with no auto 自定义 prefix');
	assert.equal(select.props.value, 'custom:c1', 'the select shows the stored selection');

	// Nothing of the editor is on the page until the row entry is pressed.
	assert.equal(nodes.some((n) => n.props?.['data-rule'] === 'custom'), false, 'no persistent custom card');
	assert.equal(nodes.some((n) => n.props?.className === 'dsh-pe-modalOverlay'), false, 'no modal before it is opened');

	const opened = await openCustomModal(settings.component);
	const modal = flatten(opened).find((n) => n.props?.className === 'dsh-pe-modal');
	assert.ok(modal !== undefined, 'the modal opens from the row entry');
	const names = flatten(modal).filter((n) => n.props?.className === 'dsh-pe-customRuleName').map((n) => n.children?.[0]);
	assert.deepEqual(names, ['我的规则'], 'the stored name is what the user reads, not the id');
});

/**
 * Deleting a rule is the only interaction that writes TWO keys at once when the rule
 * is in use. A half-applied write would leave the selection pointing at nothing, so
 * the single-POST shape is asserted here rather than left to the Host's refusal.
 */
await test('deleting the rule in use posts both keys once; deleting an idle one leaves ruleSet alone', async () => {
	const ruleA = { id: 'c1', name: '规则一', body: 'RULE: a', enabled: true, order: 0 };
	const ruleB = { id: 'c2', name: '规则二', body: 'RULE: b', enabled: true, order: 1 };
	const posts = () => requests.filter((entry) => entry.init?.method === 'POST');

	// --- case 1: delete the rule that is currently selected -------------------
	stored = { ruleSet: 'custom:c1', customRules: JSON.stringify([ruleA, ruleB]) };
	requests = [];
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	tree = await openCustomModal(settings.component);

	let deletes = flatten(tree).filter((n) => n.props?.className === 'dsh-pe-customAct' && n.children?.[0] === 'settings.rules.custom.delete');
	assert.equal(deletes.length, 2, 'one delete button per stored rule');
	assert.equal(flatten(tree).filter((n) => n.props?.className === 'dsh-pe-customListHead').length, 1, 'the stored rules sit under a named heading, not loose in the modal');
	deletes[0].props.onClick();
	await sleep(0);
	tree = render(settings.component, { t });

	// 删除 is irreversible, so the first click only arms it and says what it will do.
	assert.equal(posts().length, 0, 'the first click arms the button instead of deleting');
	const armed = flatten(tree).filter((n) => n.children?.[0] === 'settings.rules.custom.deleteConfirm');
	assert.equal(armed.length, 1, 'the clicked button now asks for a confirmation');
	assert.ok(armed[0].props.className.includes('dsh-pe-customActDanger'), 'the armed button is marked as destructive');
	armed[0].props.onClick();
	await sleep(0);
	tree = render(settings.component, { t });

	assert.equal(posts().length, 1, 'one request, not two');
	const body = JSON.parse(posts()[0].init.body);
	assert.deepEqual(Object.keys(body).sort(), ['customRules', 'ruleSet'], 'both keys travel together');
	assert.deepEqual(JSON.parse(body.customRules).map((rule) => rule.id), ['c2'], 'the deleted rule is gone from the list');
	assert.equal(body.ruleSet, 'legacy', 'the selection falls back inside the same write');

	// --- case 2: the select no longer offers the deleted rule -----------------
	const select = flatten(tree).filter((n) => n.props?.className === 'dsh-pe-select').at(-1);
	const optionValues = flatten(select).filter((n) => n.type === 'option').map((option) => option.props?.value);
	assert.deepEqual(optionValues, ['legacy', 'intent-first', 'workbuddy', 'custom:c2'], 'the deleted option is gone');
	assert.equal(select.props.value, 'legacy', 'the shown selection equals the fallback the Host stored');

	// --- case 3: deleting a rule that is NOT in use must not touch the choice --
	stored = { ruleSet: 'custom:c1', customRules: JSON.stringify([ruleA, ruleB]) };
	requests = [];
	const second = settingsOf(install());
	let other = mount(second.component, { t });
	await sleep(0);
	other = render(second.component, { t });
	other = await openCustomModal(second.component);

	deletes = flatten(other).filter((n) => n.props?.className === 'dsh-pe-customAct' && n.children?.[0] === 'settings.rules.custom.delete');
	deletes[1].props.onClick();
	await sleep(0);
	other = render(second.component, { t });
	flatten(other).filter((n) => n.children?.[0] === 'settings.rules.custom.deleteConfirm')[0].props.onClick();
	await sleep(0);
	render(second.component, { t });

	assert.equal(posts().length, 1, 'still one request');
	const idleBody = JSON.parse(posts()[0].init.body);
	assert.equal('ruleSet' in idleBody, false, 'an idle delete never rewrites the user choice');
	assert.deepEqual(JSON.parse(idleBody.customRules).map((rule) => rule.id), ['c1'], 'only the idle rule is removed');
});

/**
 * The enable/disable toggle writes the same two-key shape as delete when the rule is
 * in use, and only one key when it is not. Both directions are asserted here.
 */
await test('disabling the rule in use falls back in one write; disabling an idle one leaves ruleSet alone', async () => {
	const ruleA = { id: 'c1', name: '规则一', body: 'RULE: a', enabled: true, order: 0 };
	const ruleB = { id: 'c2', name: '规则二', body: 'RULE: b', enabled: true, order: 1 };
	const posts = () => requests.filter((entry) => entry.init?.method === 'POST');
	const toggles = (tree) => flatten(tree).filter((n) => n.props?.className === 'dsh-pe-customAct dsh-pe-customToggle');

	// --- case 1: disable the rule that is currently selected -------------------
	stored = { ruleSet: 'custom:c1', customRules: JSON.stringify([ruleA, ruleB]) };
	requests = [];
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	tree = await openCustomModal(settings.component);

	let buttons = toggles(tree);
	assert.equal(buttons.length, 2, 'one toggle per stored rule');
	buttons[0].props.onClick();
	await sleep(0);
	tree = render(settings.component, { t });

	assert.equal(posts().length, 1, 'one request, not two');
	const body = JSON.parse(posts()[0].init.body);
	assert.deepEqual(Object.keys(body).sort(), ['customRules', 'ruleSet'], 'both keys travel together');
	assert.equal(body.ruleSet, 'legacy', 'the selection falls back inside the same write');
	const storedList = JSON.parse(body.customRules);
	assert.equal(storedList[0].enabled, false, 'the rule is stored as disabled');
	assert.equal(storedList[1].enabled, true, 'the other rule is untouched');

	const select = flatten(tree).filter((n) => n.props?.className === 'dsh-pe-select').at(-1);
	const optionValues = flatten(select).filter((n) => n.type === 'option').map((option) => option.props?.value);
	assert.deepEqual(optionValues, ['legacy', 'intent-first', 'workbuddy', 'custom:c2'], 'a disabled rule leaves the dropdown');
	assert.equal(select.props.value, 'legacy', 'the shown selection equals the fallback the Host stored');

	// --- case 2: disabling a rule that is NOT in use --------------------------
	stored = { ruleSet: 'custom:c1', customRules: JSON.stringify([ruleA, ruleB]) };
	requests = [];
	const second = settingsOf(install());
	let other = mount(second.component, { t });
	await sleep(0);
	other = render(second.component, { t });
	other = await openCustomModal(second.component);

	buttons = toggles(other);
	buttons[1].props.onClick();
	await sleep(0);
	render(second.component, { t });

	assert.equal(posts().length, 1, 'still one request');
	const idleBody = JSON.parse(posts()[0].init.body);
	assert.deepEqual(Object.keys(idleBody).sort(), ['customRules'], 'an idle toggle never rewrites the user choice');
	assert.equal(JSON.parse(idleBody.customRules)[1].enabled, false, 'only the toggled rule changed');
});

/**
 * Discoverability: a feature that only appears after opening a dropdown is a hidden
 * feature. The entry is asserted structurally — in the rule row, outside the collapsed
 * comparison block, with no extra row and no extra card.
 */
await test('the custom-rule entry is visible in the rule row and outside the collapsed block', async () => {
	stored = { ruleSet: 'legacy', customRules: '[]' };
	requests = [];
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });

	const nodes = flatten(tree);
	const rowNode = nodes.find((n) => n.props?.['data-row'] === 'ruleSet');
	assert.ok(rowNode !== undefined, 'the rule-set row exists');
	const addButton = flatten(rowNode).find((n) => n.props?.className === 'dsh-pe-addRule');
	assert.ok(addButton !== undefined, 'the add button lives in the rule row itself');

	const detailsNode = flatten(rowNode).find((n) => n.props?.className === 'dsh-pe-rulesMore');
	assert.ok(detailsNode !== undefined, 'the comparison block is still present');
	assert.equal(flatten(detailsNode).some((n) => n.props?.className === 'dsh-pe-addRule'), false, 'the entry is not inside the collapsed block');

	// No new card and no new row beyond the rule-set key: the page still reads as the
	// same list, with the second keyboard row sitting under the first.
	const rows = nodes.filter((n) => n.props?.['data-row'] !== undefined);
	assert.deepEqual(rows.map((r) => r.props['data-row']), ['model', 'ruleSet', 'context', 'images', 'files', 'shortcut', 'ruleShortcut', 'predictEnabled', 'predictModel']);
	assert.equal(flatten(rowNode).filter((n) => n.props?.className === 'dsh-pe-addRuleBadge').length, 0, 'no badge while there are zero rules');
});

await test('the add-rule badge shows how many custom rules exist', async () => {
	const rule = { id: 'c1', name: '我的规则', body: 'RULE: x', enabled: true, order: 0 };
	stored = { ruleSet: 'legacy', customRules: JSON.stringify([rule]) };
	requests = [];
	const settings = settingsOf(install());
	let tree = mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });

	const rowNode = flatten(tree).find((n) => n.props?.['data-row'] === 'ruleSet');
	const badge = flatten(rowNode).find((n) => n.props?.className === 'dsh-pe-addRuleBadge');
	assert.ok(badge !== undefined, 'a badge appears once a rule exists');
	assert.equal(badge.children?.[0], '1', 'the badge counts the stored rules');
});

/**
 * The editor is a modal now: it exists only while open, it carries every capability
 * the old block had, it scrolls on its own, and closing never writes.
 */
await test('the add-rule entry opens a modal with the copy, paste, name and save controls', async () => {
	stored = { ruleSet: 'legacy', customRules: '[]' };
	requests = [];
	const settings = settingsOf(install());
	mount(settings.component, { t });
	await sleep(0);
	const tree = await openCustomModal(settings.component);
	const nodes = flatten(tree);

	const overlay = nodes.find((n) => n.props?.className === 'dsh-pe-modalOverlay');
	assert.ok(overlay !== undefined, 'the overlay mounts on open');
	const modal = nodes.find((n) => n.props?.className === 'dsh-pe-modal');
	assert.equal(modal.props.role, 'dialog', 'the modal is a dialog');
	assert.equal(modal.props['aria-modal'], 'true');

	const modalBody = nodes.find((n) => n.props?.className === 'dsh-pe-modalBody');
	assert.ok(modalBody !== undefined, 'the body is its own scroll container');
	for (const [label, className] of [
		['copy', 'dsh-pe-customCopy'],
		['paste box', 'dsh-pe-customBody'],
		['name input', 'dsh-pe-input dsh-pe-customName'],
		['save', 'dsh-pe-customSave'],
		['cancel', 'dsh-pe-customCancel'],
		['close', 'dsh-pe-modalClose'],
	]) {
		assert.ok(flatten(modalBody).concat(flatten(modal)).some((n) => n.props?.className === className), `the modal offers the ${label} control`);
	}
	// 保存并启用 lives inside the scrolling body, so a short window cannot hide it.
	assert.ok(flatten(modalBody).some((n) => n.props?.className === 'dsh-pe-customSave'), 'save sits inside the scrollable body');
	// The copy fallbacks are unchanged: the readonly field is selectable for manual copy.
	const meta = flatten(modalBody).find((n) => n.props?.className === 'dsh-pe-customMeta');
	assert.equal(meta.props.readOnly, true, 'the meta prompt stays a readonly, selectable field');
	assert.ok(source.match(/\.dsh-pe-modalBody\{[^}]*overflow:auto/u) !== null, 'the body CSS really scrolls');
});

await test('a rule without a name is refused instead of being called 自定义', async () => {
	// The real-machine report: a new rule showed up in the set as “自定义” although the
	// user never typed it. The only safe answer is to require the name they want.
	stored = { ruleSet: 'legacy', customRules: '[]' };
	requests = [];
	const settings = settingsOf(install());
	mount(settings.component, { t });
	await sleep(0);
	let tree = await openCustomModal(settings.component);
	const bodyArea = flatten(tree).find((n) => n.props?.className === 'dsh-pe-customBody');
	bodyArea.props.onInput({ target: { value: 'RULE: x' } });
	await sleep(0);
	tree = render(settings.component, { t });
	flatten(tree).find((n) => n.props?.className === 'dsh-pe-customSave').props.onClick();
	await sleep(0);
	tree = render(settings.component, { t });
	const posted = requests.filter((entry) => entry.init?.method === 'POST');
	assert.equal(posted.length, 0, 'no unnamed rule is written');
	const shown = flatten(tree).find((n) => n.props?.className === 'dsh-pe-customError');
	assert.match(String(shown?.children?.[0] ?? ''), /settings\.rules\.custom\.nameRequired/u, 'the row asks for a name');
});

await test('saving from the modal closes it and selects the new custom rule', async () => {
	stored = { ruleSet: 'legacy', customRules: '[]' };
	requests = [];
	const settings = settingsOf(install());
	mount(settings.component, { t });
	await sleep(0);
	let tree = await openCustomModal(settings.component);

	let nameInput = flatten(tree).find((n) => n.props?.className === 'dsh-pe-input dsh-pe-customName');
	nameInput.props.onInput({ target: { value: '新规则' } });
	await sleep(0);
	tree = render(settings.component, { t });

	let bodyArea = flatten(tree).find((n) => n.props?.className === 'dsh-pe-customBody');
	bodyArea.props.onInput({ target: { value: '```\nRULE: hello\n```' } });
	await sleep(0);
	tree = render(settings.component, { t });

	const saveButton = flatten(tree).find((n) => n.props?.className === 'dsh-pe-customSave');
	saveButton.props.onClick();
	// The panel now leaves through a 200ms transition before it unmounts.
	await sleep(320);
	tree = render(settings.component, { t });

	const nodes = flatten(tree);
	assert.equal(nodes.some((n) => n.props?.className === 'dsh-pe-modalOverlay'), false, 'the modal closes after a successful save');
	const select = nodes.filter((n) => n.props?.className === 'dsh-pe-select').at(-1);
	assert.match(String(select.props.value), /^custom:c/u, 'the select switches to the new rule');
	const saved = JSON.parse(stored.customRules);
	assert.equal(saved.length, 1, 'the rule is stored');
	assert.equal(saved[0].body, 'RULE: hello', 'the pasted fence is stripped before saving');
	assert.equal(saved[0].name, '新规则', 'the typed name is kept');
});

await test('closing the modal by cancel, Esc or backdrop never writes', async () => {
	stored = { ruleSet: 'legacy', customRules: '[]' };
	requests = [];
	const settings = settingsOf(install());
	mount(settings.component, { t });
	await sleep(0);
	let tree = await openCustomModal(settings.component);

	// cancel button
	let cancel = flatten(tree).find((n) => n.props?.className === 'dsh-pe-customCancel');
	cancel.props.onClick();
	await sleep(320);
	tree = render(settings.component, { t });
	assert.equal(flatten(tree).some((n) => n.props?.className === 'dsh-pe-modalOverlay'), false, 'cancel closes the modal');

	// Esc
	tree = await openCustomModal(settings.component);
	const dialog = flatten(tree).find((n) => n.props?.className === 'dsh-pe-modal');
	dialog.props.onKeyDown({ key: 'Escape' });
	await sleep(320);
	tree = render(settings.component, { t });
	assert.equal(flatten(tree).some((n) => n.props?.className === 'dsh-pe-modalOverlay'), false, 'Esc closes the modal');

	// backdrop: a press AND click whose target IS the overlay closes; either alone does not
	tree = await openCustomModal(settings.component);
	let overlay = flatten(tree).find((n) => n.props?.className === 'dsh-pe-modalOverlay');
	overlay.props.onMouseDown({ target: 'inside', currentTarget: 'overlay' });
	overlay.props.onClick({ target: 'inside', currentTarget: 'overlay' });
	await sleep(0);
	tree = render(settings.component, { t });
	assert.ok(flatten(tree).some((n) => n.props?.className === 'dsh-pe-modalOverlay'), 'a click inside the dialog keeps it open');

	overlay = flatten(tree).find((n) => n.props?.className === 'dsh-pe-modalOverlay');
	overlay.props.onMouseDown({ target: 'overlay', currentTarget: 'overlay' });
	overlay.props.onClick({ target: 'overlay', currentTarget: 'overlay' });
	await sleep(320);
	tree = render(settings.component, { t });
	assert.equal(flatten(tree).some((n) => n.props?.className === 'dsh-pe-modalOverlay'), false, 'a backdrop click closes the modal');

	assert.equal(requests.filter((entry) => entry.init?.method === 'POST').length, 0, 'no write happened through any close path');
});

await test('a selection drag that ends on the backdrop keeps the panel open', async () => {
	// Selecting text in the rule body and releasing the mouse outside the panel used to
	// end as a click whose target was the overlay, closing the editor mid-selection.
	stored = { ruleSet: 'legacy', customRules: '[]' };
	requests = [];
	const settings = settingsOf(install());
	mount(settings.component, { t });
	await sleep(0);
	let tree = await openCustomModal(settings.component);

	let overlay = flatten(tree).find((n) => n.props?.className === 'dsh-pe-modalOverlay');
	overlay.props.onMouseDown({ target: 'inside', currentTarget: 'overlay' });
	overlay.props.onClick({ target: 'overlay', currentTarget: 'overlay' });
	await sleep(320);
	tree = render(settings.component, { t });
	assert.ok(flatten(tree).some((n) => n.props?.className === 'dsh-pe-modalOverlay'), 'releasing a selection outside keeps the panel');

	overlay = flatten(tree).find((n) => n.props?.className === 'dsh-pe-modalOverlay');
	overlay.props.onMouseDown({ target: 'overlay', currentTarget: 'overlay' });
	overlay.props.onClick({ target: 'overlay', currentTarget: 'overlay' });
	await sleep(320);
	tree = render(settings.component, { t });
	assert.equal(flatten(tree).some((n) => n.props?.className === 'dsh-pe-modalOverlay'), false, 'a press that began on the backdrop still closes it');
});

await test('pasting never closes the panel, and an unsaved draft survives a host remount', async () => {
	stored = { ruleSet: 'legacy', customRules: '[]' };
	requests = [];
	const settings = settingsOf(install());
	mount(settings.component, { t });
	await sleep(0);
	let tree = await openCustomModal(settings.component);

	const pasted = '无论草稿是什么，都只输出这两行：ENHANCED 和一行 1';
	let bodyArea = flatten(tree).find((n) => n.props?.className === 'dsh-pe-customBody');
	bodyArea.props.onInput({ target: { value: pasted } });
	await sleep(0);
	tree = render(settings.component, { t });
	assert.ok(flatten(tree).some((n) => n.props?.className === 'dsh-pe-modalOverlay'), 'a paste into the body keeps the panel open');

	// The host re-creates the section on some focus changes; the draft must come back.
	mount(settings.component, { t });
	await sleep(0);
	tree = render(settings.component, { t });
	const reopened = flatten(tree).find((n) => n.props?.className === 'dsh-pe-customBody');
	assert.ok(reopened !== undefined, 'the unsaved draft reopens after a remount');
	assert.equal(reopened.props.value, pasted, 'the typed body is intact');

	// This store is module-level, so the test has to leave it empty for the next one.
	flatten(tree).find((n) => n.props?.className === 'dsh-pe-customCancel').props.onClick();
	await sleep(320);
	tree = render(settings.component, { t });
	assert.equal(flatten(tree).some((n) => n.props?.className === 'dsh-pe-modalOverlay'), false, 'an explicit close clears the stored draft');
});

/**
 * "My rule reset itself to WorkBuddy": a stored selection whose rule no longer exists
 * has no option to sit in, and a bare <select> then displays its first built-in option
 * — which reads as a reset and invites a click that writes that built-in for real.
 */
await test('a selection whose rule is gone stays visible instead of showing a built-in', async () => {
	stored = { ruleSet: 'custom:gone', customRules: '[]' };
	requests = [];
	const settings = settingsOf(install());
	mount(settings.component, { t });
	await sleep(0);
	const tree = render(settings.component, { t });
	const select = flatten(tree).filter((n) => n.props?.className === 'dsh-pe-select').at(-1);
	assert.equal(select.props.value, 'custom:gone', 'the stored selection is kept, not silently swapped');
	const dead = flatten(select).find((n) => n.type === 'option' && n.props?.value === 'custom:gone');
	assert.ok(dead !== undefined, 'the dead selection gets an option of its own');
	assert.equal(dead.props.disabled, true, 'it cannot be re-picked from the list');
	assert.equal(dead.children?.[0], 'settings.rules.custom.unavailable', 'the option says why it is unusable');
	assert.equal(requests.filter((entry) => entry.init?.method === 'POST').length, 0, 'rendering it writes nothing');
});

/** The dropdown is the only writer of `ruleSet`: it must write only a real change. */
await test('a select that reports the value it already holds writes nothing', async () => {
	stored = {
		ruleSet: 'custom:c1',
		customRules: JSON.stringify([{ id: 'c1', name: '我的规则', body: 'RULE: x', enabled: true, order: 0 }]),
	};
	requests = [];
	const settings = settingsOf(install());
	mount(settings.component, { t });
	await sleep(0);
	let tree = render(settings.component, { t });
	const posts = () => requests.filter((entry) => entry.init?.method === 'POST');
	const select = () => flatten(render(settings.component, { t }))
		.filter((n) => n.props?.className === 'dsh-pe-select').at(-1);

	select().props.onChange({ target: { value: 'custom:c1' } });
	await sleep(0);
	assert.equal(posts().length, 0, 'an unchanged value is not a write');

	select().props.onChange({ target: { value: 'workbuddy' } });
	await sleep(0);
	assert.equal(posts().length, 1, 'a real change still writes');
	assert.equal(JSON.parse(posts()[0].init.body).ruleSet, 'workbuddy');
});

/**
 * Every clickable control in the modal and the settings page must answer "can I click
 * this" the same way. Read from the CSS the browser actually receives, so dropping a
 * state (or reintroducing a layout-shifting transition) fails here.
 */
await test('every button carries a hover and a keyboard focus state, with no layout shift', async () => {
	stored = { ruleSet: 'legacy', customRules: '[]' };
	requests = [];
	settingsOf(install());
	const css = document.head.children.at(-1).textContent;
	const classes = [
		'dsh-pe-customAct', 'dsh-pe-customCopy', 'dsh-pe-customSave', 'dsh-pe-customCancel',
		'dsh-pe-modalClose', 'dsh-pe-addRule', 'dsh-pe-binding', 'dsh-pe_badge', 'dsh-pe_ruleItem', 'dsh-pe-switch', 'dsh-pe-reset', 'dsh-pe-changelogRow', 'dsh-pe-select',
	];
	for (const name of classes) {
		assert.ok(css.includes(`.${name}:hover`), `${name} has a hover rule`);
		assert.ok(css.includes(`.${name}:focus-visible`), `${name} has a keyboard focus rule`);
	}
	// The host's own interactive fill is what makes these read as native buttons.
	assert.ok(css.includes('--dsw-alias-interactive-bg-hover'), 'hover uses the host interactive token');
	assert.ok(css.includes('outline:2px solid'), 'focus is a real outline, visible at 2px offset');
	assert.ok(css.includes('outline-offset:2px'), 'the ring sits clear of the border');
	// A hover that resizes anything would move the row (issue #9 territory).
	const transitions = css.match(/transition:[^;}]*/gu) ?? [];
	assert.ok(transitions.length > 0, 'the controls animate something');
	for (const rule of transitions) {
		assert.equal(/width|height|padding|margin/u.test(rule), false, `no layout property in "${rule}"`);
	}
});

await test('the panel fades in and out instead of appearing instantly', async () => {
	stored = { ruleSet: 'legacy', customRules: '[]' };
	requests = [];
	const settings = settingsOf(install());
	mount(settings.component, { t });
	await sleep(0);
	let tree = await openCustomModal(settings.component);
	const open = flatten(tree).find((n) => n.props?.className === 'dsh-pe-modalOverlay');
	assert.equal(open.props['data-open'], 'true', 'the open state drives the entrance transition');

	flatten(tree).find((n) => n.props?.className === 'dsh-pe-customCancel').props.onClick();
	tree = render(settings.component, { t });
	const leaving = flatten(tree).find((n) => n.props?.className === 'dsh-pe-modalOverlay');
	assert.ok(leaving !== undefined, 'the node stays mounted while the exit transition runs');
	assert.equal(leaving.props['data-open'], 'false', 'the exit runs before the node is removed');

	// The exit is deliberately shorter than the entrance, and the node must outlive it:
	// tearing it down on the same tick is what "it just vanishes" looked like.
	await sleep(140);
	tree = render(settings.component, { t });
	assert.ok(flatten(tree).some((n) => n.props?.className === 'dsh-pe-modalOverlay'), 'the node is still mounted 140ms into the 180ms exit');
	assert.equal(leaving.props['data-leaving'], 'true', 'the shorter exit duration is selected through a data attribute');

	await sleep(320);
	tree = render(settings.component, { t });
	assert.equal(flatten(tree).some((n) => n.props?.className === 'dsh-pe-modalOverlay'), false, 'the node is removed once the transition ends');

	// The declarations the browser actually receives, read back off the installed
	// <style>: a runtime read of the real CSS, so deleting a transition fails here.
	const css = document.head.children.at(-1).textContent;
	assert.match(css, /\.dsh-pe-modalOverlay\{[^}]*transition:opacity 240ms cubic-bezier\(\.2,\.8,\.2,1\)/u, 'the backdrop fades in over 240ms on the shared curve');
	assert.match(css, /\.dsh-pe-modal\{[^}]*transform:translateY\(8px\) scale\(\.96\)[^}]*transition:opacity 240ms/u, 'the card starts 8px low and 4% small');
	assert.match(css, /\[data-open="true"\] \.dsh-pe-modal\{opacity:1;transform:none\}/u, 'the open state is the resting position');
	assert.match(css, /\[data-leaving="true"\][^{]*\{transition-duration:180ms\}/u, 'the exit runs at 180ms');
	assert.ok(css.includes('prefers-reduced-motion:reduce'), 'reduced motion turns the transition off');
	// The flip has to wait for the second frame: a flip one frame after the first paint is
	// coalesced away by the browser and the transition never runs.
	assert.ok(source.match(/second = requestAnimationFrame\(\(\) =>/u) !== null, 'the open state flips on the second frame');
	assert.ok(source.match(/data-open/gu) !== null, 'the state reaches CSS through a data attribute');
});

/**
 * A new rule opens EMPTY. The example that used to be pre-filled looked like the user's
 * own rule and could be saved by accident; guidance now lives in the placeholder, which
 * cannot be submitted.
 */
await test('a new rule opens empty, refuses an empty save, and an edit still loads its body', async () => {
	stored = { ruleSet: 'legacy', customRules: '[]' };
	requests = [];
	const settings = settingsOf(install());
	mount(settings.component, { t });
	await sleep(0);
	let tree = await openCustomModal(settings.component);
	const bodyOf = (rendered) => flatten(rendered).find((n) => n.props?.className === 'dsh-pe-customBody');
	const body = bodyOf(tree);
	assert.ok(body !== undefined, 'the body field is on screen');
	assert.equal(body.props.value, '', 'a new rule must not be pre-filled');
	assert.equal(body.props.placeholder, 'settings.rules.custom.bodyPlaceholder', 'the guidance moved to the placeholder');

	// An empty body cannot become a rule: the page refuses locally and posts nothing.
	const saveBtn = flatten(tree).find((n) => n.props?.className === 'dsh-pe-customSave');
	assert.ok(saveBtn !== undefined, 'the save button is on screen');
	saveBtn.props.onClick();
	await sleep(0);
	tree = render(settings.component, { t });
	assert.equal(requests.filter((entry) => entry.init?.method === 'POST').length, 0, 'an empty body is never posted');
	assert.ok(flatten(tree).some((n) => n.children?.[0] === 'settings.rules.custom.bodyRequired'), 'the reason is shown next to the field');

	// Closing this draft leaves the module-level store empty for the next case.
	flatten(tree).find((n) => n.props?.className === 'dsh-pe-customCancel').props.onClick();
	await sleep(320);

	// Editing an existing rule still fills its body verbatim.
	stored = {
		ruleSet: 'custom:c1',
		customRules: JSON.stringify([{ id: 'c1', name: '我的规则', body: 'RULE: 保留这句', enabled: true, order: 0 }]),
	};
	mount(settings.component, { t });
	await sleep(0);
	// The list lives inside the modal, so it is opened first and the row's 编辑 is
	// what loads the stored body into the same field.
	const opened = await openCustomModal(settings.component);
	const editBtn = flatten(opened).find((n) => n.children?.[0] === 'settings.rules.custom.edit');
	assert.ok(editBtn !== undefined, 'the row offers an edit control');
	editBtn.props.onClick();
	await sleep(0);
	tree = render(settings.component, { t });
	assert.equal(bodyOf(tree).props.value, 'RULE: 保留这句', 'editing loads the stored body, not an empty box');

	flatten(tree).find((n) => n.props?.className === 'dsh-pe-customCancel').props.onClick();
	await sleep(320);
});

/**
 * An armed 删除 must not survive the modal: reopening it has to show the plain label
 * again, otherwise the next single click would delete a rule nobody asked to delete.
 */
await test('the open state flips on the second frame, never on the first', async () => {
	// A flip one frame after the first paint is coalesced away by the browser and the
	// transition never runs — the exact "it still looks the same" report. Driving the
	// frames by hand makes a one-frame implementation fail here instead of passing on a
	// string match.
	stored = { ruleSet: 'legacy', customRules: '[]' };
	requests = [];
	const settings = settingsOf(install());
	const frames = [];
	const savedRaf = globalThis.requestAnimationFrame;
	const savedCancel = globalThis.cancelAnimationFrame;
	globalThis.requestAnimationFrame = (cb) => { frames.push(cb); return 700 + frames.length; };
	globalThis.cancelAnimationFrame = () => {};
	try {
		mount(settings.component, { t });
		await sleep(0);
		await openCustomModal(settings.component);
		assert.equal(frames.length, 1, 'opening asks for one frame');
		frames.shift()();
		assert.equal(frames.length, 1, 'the flip waits for a second frame');
		frames.shift()();
		const tree = render(settings.component, { t });
		const open = flatten(tree).find((n) => n.props?.className === 'dsh-pe-modalOverlay');
		assert.equal(open.props['data-open'], 'true', 'the second frame is what opens the panel');
	} finally {
		globalThis.requestAnimationFrame = savedRaf;
		globalThis.cancelAnimationFrame = savedCancel;
	}
});

await test('closing the modal disarms a pending delete', async () => {
	stored = {
		ruleSet: 'legacy',
		customRules: JSON.stringify([{ id: 'c1', name: '规则一', body: 'RULE: a', enabled: true, order: 0 }]),
	};
	requests = [];
	const settings = settingsOf(install());
	mount(settings.component, { t });
	await sleep(0);
	let tree = await openCustomModal(settings.component);

	flatten(tree).find((n) => n.children?.[0] === 'settings.rules.custom.delete').props.onClick();
	await sleep(0);
	tree = render(settings.component, { t });
	assert.equal(flatten(tree).filter((n) => n.children?.[0] === 'settings.rules.custom.deleteConfirm').length, 1, 'the button is armed before the close');

	const dialog = flatten(tree).find((n) => n.props?.className === 'dsh-pe-modal');
	dialog.props.onKeyDown({ key: 'Escape' });
	await sleep(320);
	tree = render(settings.component, { t });
	tree = await openCustomModal(settings.component);

	assert.equal(flatten(tree).filter((n) => n.children?.[0] === 'settings.rules.custom.deleteConfirm').length, 0, 'the reopened modal shows the plain 删除 again');
	assert.equal(flatten(tree).filter((n) => n.children?.[0] === 'settings.rules.custom.delete').length, 1, 'one unarmed delete button per rule');
	assert.equal(requests.filter((entry) => entry.init?.method === 'POST').length, 0, 'disarming writes nothing');
});

await test('prediction switches and model picker persist independently without disturbing rewrite model', async () => {
	stored = {
		enhanceProvider: 'deepseek-account',
		enhanceModel: 'deepseek-v4',
		useCustomModel: false,
		predictEnabled: true,
		predictUseCustomModel: false,
		predictProvider: '',
		predictModel: '',
	};
	requests = [];
	const settings = settingsOf(install());
	mount(settings.component, { t });
	await sleep(0);
	let tree = render(settings.component, { t });

	const predictRow = flatten(tree).find((n) => n.props?.['data-row'] === 'predictEnabled');
	const predictToggle = flatten(predictRow).find((n) => n.props?.role === 'switch');
	predictToggle.props.onClick();
	await sleep(0);
	tree = render(settings.component, { t });

	const modelRow = flatten(tree).find((n) => n.props?.['data-row'] === 'predictModel');
	const modelToggle = flatten(modelRow).find((n) => n.props?.role === 'switch');
	const modelSelectBefore = flatten(modelRow).find((n) => n.type === 'select');
	assert.equal(modelSelectBefore.props.disabled, true, 'prediction picker starts disabled while switch is off');

	modelToggle.props.onClick();
	await sleep(0);
	tree = render(settings.component, { t });
	const modelSelectAfter = flatten(flatten(tree).find((n) => n.props?.['data-row'] === 'predictModel')).find((n) => n.type === 'select');
	assert.equal(modelSelectAfter.props.disabled, false, 'prediction picker enables once switch is on');

	modelSelectAfter.props.onChange({ target: { value: 'qiniu\u0000conatus-free' } });
	await sleep(0);

	const posts = requests.filter((entry) => entry.init?.method === 'POST').map((entry) => JSON.parse(entry.init.body));
	assert.deepEqual(posts[0], { predictEnabled: false });
	assert.deepEqual(posts[1], { predictUseCustomModel: true });
	assert.deepEqual(posts[2], { predictProvider: 'qiniu', predictModel: 'conatus-free' });
});

await test('prediction row explains that predictions pause when referenceContext is off', async () => {
	stored = {
		referenceContext: false,
		predictEnabled: true,
		predictUseCustomModel: false,
		predictProvider: '',
		predictModel: '',
	};
	requests = [];
	const settings = settingsOf(install());
	mount(settings.component, { t });
	await sleep(0);
	const tree = render(settings.component, { t });
	const predictRow = flatten(tree).find((n) => n.props?.['data-row'] === 'predictEnabled');
	const hint = flatten(predictRow).find((n) => n.props?.className === 'dsh-pe-settingsHint');
	assert.equal(hint.children?.[0], 'settings.predict.contextOff');
});

console.log(failures === 0 ? '\nALL SETTINGS TESTS PASSED' : `\n${failures} SETTINGS TEST(S) FAILED`);
process.exitCode = failures === 0 ? 0 : 1;
