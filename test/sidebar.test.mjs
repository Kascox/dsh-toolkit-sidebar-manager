import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

function store(value) {
  const listeners = new Set();
  return {
    getSnapshot: () => value,
    set(next) { value = next; for (const listener of listeners) listener(); },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    count: () => listeners.size,
  };
}
function mount({ saved = null, available = true, blocked = false, language = 'en' } = {}) {
  const panels = store(['a', 'plugins', 'b', 'c'].map(id => ({ id })));
  const entryPins = store(['c']);
  const face = {
    hooks: { panels, entryPins },
    setPinned(id, pin) {
      assert.notEqual(id, 'plugins');
      const ids = new Set(entryPins.getSnapshot());
      if (pin) ids.delete(id); else ids.add(id);
      entryPins.set([...ids]);
    },
  };
  const key = 'dsh-toolkit-sidebar-manager:v1';
  let plugin, controls, storage, strings;
  const cleanup = [];
  const window = {
    __ModuleLoader__: { load(mod) { plugin = mod; } },
    localStorage: {
      getItem(k) { assert.equal(k, key); if (blocked) throw Error(); return saved; },
      setItem(k, data) { assert.equal(k, key); if (blocked) throw Error(); saved = data; },
    },
    addEventListener(_, fn) { storage = fn; },
    removeEventListener(_, fn) { assert.equal(fn, storage); storage = null; },
  };
  runInNewContext(readFileSync(new URL('../client.js', import.meta.url), 'utf8'), { window });
  assert.equal(plugin.id, 'dsh-toolkit-sidebar-manager');
  plugin.factory(() => ({
    createElement: (type, props, ...children) => ({ type, props, children }),
    useSyncExternalStore: (_, get) => get(),
  })).apply({
    effect(fn) { cleanup.push(fn()); },
    locale: { register(_, dict) { strings = dict[language]; }, bind: () => k => strings[k] },
    slots: {
      inject: (_, fn) => fn(),
      register(options, component) { assert.equal(options.name, 'sidebar.panellist.actions'); controls = component; },
      entriesOfSlot: () => available ? [{ inject: () => face }] : [],
    },
  });
  const ids = () => Array.from(panels.getSnapshot(), row => row.id);
  function nodes(type) {
    const entries = ids().filter(id => id !== 'plugins').map(id => ({ id, label: id, pinned: !entryPins.getSnapshot().includes(id) }));
    const root = controls({ entries, onPinnedChange: face.setPinned });
    function walk(node) { return node?.children ? [node, ...node.children.flat().flatMap(walk)] : []; }
    return walk(root).filter(node => node.type === type);
  }
  return {
    ids, nodes, entryPins, panels, saved: () => JSON.parse(saved),
    click(title) { nodes('button').find(n => n.props.title === title).props.onClick(); },
    update(data) { saved = JSON.stringify(data); storage({ key }); },
    close() { cleanup.reverse().forEach(fn => fn?.()); assert.equal(storage, null); },
  };
}

test('inherits pins, saves a move and a checkbox, restores host on disposal', () => {
  const m = mount();
  assert.equal(m.nodes('input')[2].props.checked, false);
  assert.ok(m.nodes('button')[0].props.disabled);
  m.click('Move down a');
  assert.deepEqual(m.ids(), ['b', 'plugins', 'a', 'c']);
  m.nodes('input')[0].props.onChange({ currentTarget: { checked: false } });
  assert.deepEqual(m.saved(), { hidden: ['c', 'b'], order: ['b', 'a', 'c'] });
  m.close();
  assert.deepEqual(m.ids(), ['a', 'plugins', 'b', 'c']);
  assert.deepEqual(m.entryPins.getSnapshot(), ['c']);
  assert.equal(m.panels.count() + m.entryPins.count(), 0);
});

test('cleans stored IDs, accepts cross-tab changes, resets in Chinese', () => {
  const m = mount({ language: 'zh', saved: '{"order":["plugins","c","c",3],"hidden":["plugins","b"]}' });
  assert.deepEqual(m.ids(), ['c', 'plugins', 'a', 'b']);
  assert.deepEqual(m.entryPins.getSnapshot(), ['b']);
  m.update({ order: ['b'], hidden: ['a'] });
  assert.deepEqual(m.ids(), ['b', 'plugins', 'a', 'c']);
  assert.deepEqual(m.entryPins.getSnapshot(), ['a']);
  assert.match(m.nodes('summary')[0].children[0], /管理侧栏/);
  m.click();
  assert.deepEqual(m.ids(), ['a', 'plugins', 'b', 'c']);
  assert.deepEqual(m.saved(), { hidden: [], order: [] });
  assert.deepEqual(m.entryPins.getSnapshot(), []);
  m.close();
});

test('keeps missing panels in the saved layout when other entries move', () => {
  const m = mount({ saved: '{"order":["b","x","a"],"hidden":["x"]}' });
  m.click('Move down b');
  assert.deepEqual(m.saved().order, ['a', 'x', 'b', 'c']);
  m.panels.set([...m.panels.getSnapshot(), { id: 'x' }]);
  assert.deepEqual(m.ids(), ['a', 'plugins', 'x', 'b', 'c']);
  assert.deepEqual(m.entryPins.getSnapshot(), ['x']);
  m.close();
});

test('storage failure still allows temporary moves; missing hooks only offer pins', () => {
  const m = mount({ blocked: true });
  m.click('Move up b');
  assert.equal(m.ids()[0], 'b');
  assert.match(m.nodes('small')[0].children[0], /Not saved/);
  m.close();
  const limited = mount({ available: false });
  assert.equal(limited.nodes('button').length, 0);
  assert.equal(limited.nodes('input').length, 3);
  limited.close();
});
