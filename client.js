window.__ModuleLoader__.load({
  id: 'dsh-toolkit-sidebar-manager',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const ns = 'toolkitSidebarManager';
    const key = 'dsh-toolkit-sidebar-manager:v1';
    const slot = 'sidebar.panellist.actions';
    const zh = {
      title: '管理侧栏', local: '所有工作区 · 本机自动保存', failed: '未能保存，仅本页生效',
      limited: '仅可调整固定状态', up: '上移', down: '下移', reset: '恢复默认顺序并显示全部',
    };
    const en = {
      title: 'Manage sidebar', local: 'All workspaces · Saved locally', failed: 'Not saved · This page only',
      limited: 'Pin controls only', up: 'Move up', down: 'Move down', reset: 'Reset order and show all',
    };
    const editable = id => typeof id === 'string' && id !== '' && id !== 'plugins';
    const clean = ids => Array.isArray(ids) ? [...new Set(ids.filter(editable))] : [];

    function createPreferences(ctx) {
      let face, original, previousHidden, hidden, order, updating = false;
      let status = { ready: false, saved: true };
      const listeners = new Set();
      const stops = [];
      function notify(change) {
        status = { ...status, ...change };
        for (const listener of listeners) listener();
      }
      function load() {
        try {
          const data = JSON.parse(window.localStorage.getItem(key) || 'null');
          hidden = data == null ? clean(previousHidden) : clean(data.hidden);
          order = clean(data?.order);
          notify({ saved: true });
        } catch {
          hidden = clean(previousHidden);
          order = [];
          notify({ saved: false });
        }
      }
      function save() {
        try {
          window.localStorage.setItem(key, JSON.stringify({ hidden, order }));
          notify({ saved: true });
        } catch { notify({ saved: false }); }
      }
      function syncPins(target, rows, ids) {
        const current = new Set(target.hooks.entryPins.getSnapshot());
        const wanted = new Set(ids);
        for (const { id } of rows) {
          if (editable(id) && current.has(id) !== wanted.has(id)) target.setPinned(id, !wanted.has(id));
        }
      }
      function display() {
        if (!face || updating) return;
        updating = true;
        try {
          const { panels } = face.hooks;
          const rank = new Map(order.map((id, i) => [id, i]));
          const rows = original.filter(p => editable(p.id)).sort((a, b) =>
            (rank.get(a.id) ?? rank.size) - (rank.get(b.id) ?? rank.size));
          let i = 0;
          const next = original.map(row => editable(row.id) ? rows[i++] : row);
          const current = panels.getSnapshot();
          if (next.some((row, index) => row !== current[index])) panels.set(next);
          syncPins(face, next, hidden);
        } finally { updating = false; }
      }
      function pinsChanged() {
        if (updating || !face) return;
        const known = new Set(original.map(row => row.id));
        hidden = [...hidden.filter(id => !known.has(id)),
          ...clean(face.hooks.entryPins.getSnapshot()).filter(id => known.has(id))];
        save();
      }
      function detach() {
        for (const stop of stops.splice(0)) stop();
        if (!face) return;
        const old = face;
        face = undefined;
        old.hooks.panels.set(original);
        syncPins(old, original, previousHidden);
        notify({ ready: false });
      }
      function attach() {
        const next = ctx.slots.entriesOfSlot?.('sidebar')?.[0]?.inject?.();
        const { panels, entryPins } = next?.hooks ?? {};
        if (face && face.hooks.panels === panels && face.hooks.entryPins === entryPins) return;
        detach();
        if (!panels?.set || !panels.subscribe || !panels.getSnapshot || !entryPins?.subscribe ||
            !entryPins.getSnapshot || !next.setPinned) return;
        face = next;
        original = panels.getSnapshot();
        previousHidden = [...entryPins.getSnapshot()];
        load();
        stops.push(panels.subscribe(() => {
          if (updating) return;
          original = panels.getSnapshot();
          display();
        }), entryPins.subscribe(pinsChanged));
        display();
        notify({ ready: true });
      }
      function storage(event) {
        if (face && (event.key === key || event.key === null)) { load(); display(); }
      }
      function start() {
        const stop = ctx.slots.subscribe?.('sidebar', attach);
        window.addEventListener('storage', storage);
        attach();
        return () => {
          window.removeEventListener('storage', storage);
          stop?.();
          detach();
        };
      }
      function move(id, step) {
        if (!face) return;
        const ids = face.hooks.panels.getSnapshot().map(row => row.id).filter(editable);
        const i = ids.indexOf(id), j = i + step;
        if (i < 0 || j < 0 || j >= ids.length) return;
        [ids[i], ids[j]] = [ids[j], ids[i]];
        // Keep the positions of temporarily unavailable panels.
        const all = [...order, ...ids.filter(id => !order.includes(id))];
        let index = 0;
        order = all.map(id => ids.includes(id) ? ids[index++] : id);
        save();
        display();
      }
      return {
        start, move, get: () => status,
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
        reset() { hidden = []; order = []; save(); display(); },
      };
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(ns, { zh, en }));
        const t = ctx.locale.bind(ns);
        const prefs = createPreferences(ctx);
        ctx.effect(prefs.start);
        function Controls({ entries, onPinnedChange }) {
          const state = React.useSyncExternalStore(prefs.subscribe, prefs.get, prefs.get);
          const action = { border: 0, background: 'transparent', color: 'inherit', padding: '5px 7px', cursor: 'pointer' };
          const status = !state.ready ? 'limited' : state.saved ? 'local' : 'failed';
          return h('details', { style: { padding: '6px 10px', fontSize: 13, minWidth: 180, whiteSpace: 'normal' },
            onClick: e => e.stopPropagation() },
            h('summary', { style: { cursor: 'pointer' } }, `${t('title')} · ${entries.filter(x => x.pinned).length}/${entries.length}`),
            h('small', { role: 'status', style: { display: 'block', padding: '6px 0' } }, t(status)),
            h('div', { style: { maxHeight: '38vh', overflowY: 'auto' } }, entries.map((entry, i) =>
              h('div', { key: entry.id, style: { display: 'flex', alignItems: 'center' } },
                h('label', { style: { flex: 1, minWidth: 0, padding: '6px 0', cursor: 'pointer', overflowWrap: 'anywhere' } },
                  h('input', { type: 'checkbox', checked: entry.pinned,
                    onChange: e => onPinnedChange(entry.id, e.currentTarget.checked) }), ' ', entry.label),
                state.ready && [-1, 1].map(step => {
                  const disabled = i + step < 0 || i + step >= entries.length;
                  const title = `${t(step < 0 ? 'up' : 'down')} ${entry.label}`;
                  return h('button', { key: step, type: 'button', title, 'aria-label': title, disabled,
                    style: { ...action, opacity: disabled ? 0.3 : 1 },
                    onClick: () => prefs.move(entry.id, step) }, step < 0 ? '↑' : '↓');
                })))),
            state.ready && h('button', { type: 'button', style: action, onClick: prefs.reset }, t('reset')));
        }
        ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, id: ns, order: -10 }, Controls));
      },
    };
  },
});
