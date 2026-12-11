import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve('C:/Users/roids/.gemini/antigravity/scratch/copa-hilario-reyes-2026');

// Minimal DOM harness for exercising js/app.js end-to-end in Node
class FakeClassList {
  constructor(el) {
    this.el = el;
    this.set = new Set();
  }
  _syncFromAttr(str) {
    this.set = new Set((str || '').split(/\s+/).filter(Boolean));
  }
  _syncToAttr() {
    this.el.attrs.class = Array.from(this.set).join(' ');
  }
  add(...cls) {
    cls.forEach((c) => this.set.add(c));
    this._syncToAttr();
  }
  remove(...cls) {
    cls.forEach((c) => this.set.delete(c));
    this._syncToAttr();
  }
  toggle(c, force) {
    if (force === undefined) {
      if (this.set.has(c)) this.set.delete(c);
      else this.set.add(c);
    } else if (force) {
      this.set.add(c);
    } else {
      this.set.delete(c);
    }
    this._syncToAttr();
    return this.set.has(c);
  }
  contains(c) {
    return this.set.has(c);
  }
}

class FakeElement {
  constructor(tag, doc) {
    this.tagName = tag.toUpperCase();
    this.doc = doc;
    this.attrs = {};
    this.children = [];
    this.parentNode = null;
    this.listeners = new Map();
    this.classList = new FakeClassList(this);
    this._text = '';
    this.value = '';
    this.checked = false;
    this.selectionStart = 0;
    this.dataset = new Proxy(
      {},
      {
        get: (_, key) => {
          const attr = 'data-' + String(key).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
          return this.attrs[attr];
        }
      }
    );
  }

  get id() {
    return this.attrs.id || '';
  }
  set id(v) {
    this.attrs.id = v;
  }

  setAttribute(k, v) {
    this.attrs[k] = String(v);
    if (k === 'class') this.classList._syncFromAttr(String(v));
    if (k === 'value') this.value = String(v);
    if (k === 'checked') this.checked = true;
  }
  getAttribute(k) {
    return this.attrs[k] ?? null;
  }

  appendChild(child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  remove() {
    if (this.parentNode) {
      this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
    }
  }

  get textContent() {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => c.textContent).join('');
  }
  set textContent(v) {
    this.children = [];
    this._text = String(v ?? '');
  }

  set innerHTML(html) {
    this.children = [];
    this._text = '';
    parseHtmlInto(html, this, this.doc);
  }
  get innerHTML() {
    return this._rawHtml || '';
  }

  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }

  dispatchEvent(evt) {
    evt.target = evt.target || this;
    evt.preventDefault = evt.preventDefault || (() => {});
    let cur = this;
    while (cur) {
      const fns = cur.listeners.get(evt.type) || [];
      for (const fn of fns) fn(evt);
      cur = cur.parentNode;
    }
  }

  click() {
    if (this.attrs.type === 'radio') this.checked = true;
    this.dispatchEvent({ type: 'click', target: this });
  }

  focus() {}
  setSelectionRange() {}

  matches(selector) {
    if (selector.startsWith('#')) return this.id === selector.slice(1);
    if (selector.startsWith('.')) return this.classList.contains(selector.slice(1));
    const attrMatch = /^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(selector);
    if (attrMatch) {
      const [, attr, val] = attrMatch;
      if (val !== undefined) return this.attrs[attr] === val;
      return attr in this.attrs;
    }
    const inputMatch = /^input\[name="([^"]+)"\]\[value="([^"]+)"\]$/.exec(selector);
    if (inputMatch) {
      return this.tagName === 'INPUT' && this.attrs.name === inputMatch[1] && this.attrs.value === inputMatch[2];
    }
    return this.tagName.toLowerCase() === selector.toLowerCase();
  }

  closest(selector) {
    let cur = this;
    while (cur) {
      if (cur.matches && cur.matches(selector)) return cur;
      cur = cur.parentNode;
    }
    return null;
  }

  querySelectorAll(selector) {
    const out = [];
    const walk = (n) => {
      for (const ch of n.children) {
        if (ch.matches(selector)) out.push(ch);
        walk(ch);
      }
    };
    walk(this);
    return out;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
}

const VOID_TAGS = new Set(['meta', 'link', 'input', 'br', 'hr', 'img']);

function decodeHtmlEntities(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function parseHtmlInto(html, rootEl, doc) {
  const stack = [rootEl];
  const tokenRegex = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z0-9-]+)([^>]*?)(\/?)>|([^<]+)/g;
  let m;
  while ((m = tokenRegex.exec(html)) !== null) {
    if (m[0].startsWith('<!--')) continue;
    if (m[5] !== undefined) {
      const parent = stack[stack.length - 1];
      const txt = decodeHtmlEntities(m[5]);
      if (parent.children.length === 0) parent._text += txt;
      else {
        const span = new FakeElement('#text', doc);
        span._text = txt;
        parent.appendChild(span);
      }
      continue;
    }
    const isClose = m[1] === '/';
    const tag = m[2].toLowerCase();
    const attrStr = m[3];
    const selfClose = m[4] === '/' || VOID_TAGS.has(tag);

    if (isClose) {
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tagName.toLowerCase() === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }

    const el = new FakeElement(tag, doc);
    const attrRe = /([a-zA-Z0-9:-]+)(?:="([^"]*)")?/g;
    let am;
    while ((am = attrRe.exec(attrStr)) !== null) {
      if (am[2] !== undefined) el.setAttribute(am[1], decodeHtmlEntities(am[2]));
      else el.setAttribute(am[1], '');
    }
    stack[stack.length - 1].appendChild(el);
    if (tag === 'option' && el.attrs.selected !== undefined) {
      // keep track for select
    }
    if (!selfClose) {
      stack.push(el);
    }
  }
  // Sync <select> value from selected <option>
  for (const sel of rootEl.querySelectorAll('select')) {
    const opts = sel.querySelectorAll('option');
    const selectedOpt = opts.find((o) => 'selected' in o.attrs) || opts[0];
    if (selectedOpt) sel.value = selectedOpt.value || selectedOpt.textContent;
  }
}

const doc = {
  listeners: new Map(),
  body: null,
  createElement(tag) {
    return new FakeElement(tag, this);
  },
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  },
  getElementById(id) {
    return this.body.querySelector(`#${id}`);
  },
  querySelector(sel) {
    return this.body.querySelector(sel);
  },
  querySelectorAll(sel) {
    return this.body.querySelectorAll(sel);
  }
};
doc.body = new FakeElement('body', doc);

const htmlText = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const bodyMatch = /<body>([\s\S]*)<\/body>/i.exec(htmlText);
parseHtmlInto(bodyMatch[1], doc.body, doc);

const storageMap = new Map();
const sandbox = {
  window: null,
  document: doc,
  localStorage: {
    getItem: (k) => storageMap.get(k) ?? null,
    setItem: (k, v) => storageMap.set(k, String(v))
  },
  URL: {
    createObjectURL: () => 'blob:mock',
    revokeObjectURL: () => {}
  },
  Blob: class FakeBlob {},
  FormData: class FakeFormData {
    constructor(form) {
      this.form = form;
    }
    get(name) {
      const inputs = this.form.querySelectorAll('input');
      const radio = inputs.find((i) => i.attrs.name === name && i.checked);
      if (radio) return radio.value;
      const sel = this.form.querySelectorAll('select').find((s) => s.attrs.name === name);
      return sel ? sel.value : null;
    }
  },
  setTimeout: (fn) => 0,
  console
};
sandbox.window = sandbox;
sandbox.window.location = { protocol: 'file:' };
sandbox.window.confirm = () => true;

vm.createContext(sandbox);
for (const scriptRel of ['js/tournament-data.js', 'js/standings.js', 'js/xlsx-importer.js', 'js/app.js']) {
  const code = fs.readFileSync(path.join(root, scriptRel), 'utf8');
  vm.runInContext(code, sandbox, { filename: scriptRel });
}

// Boot DOMContentLoaded
for (const fn of doc.listeners.get('DOMContentLoaded') || []) {
  await fn();
}

// Check 1: Initial Resumen General & clickable KPI cards
assert.equal(doc.getElementById('header-progress-text').textContent, '0 / 139 combates');
assert.ok(doc.getElementById('view-resumen').textContent.includes('Calendario Día a Día'));
assert.ok(doc.getElementById('view-resumen').textContent.includes('¿Cómo se leen las posiciones?'));

// Click KPI card -> opens clean detail panel
doc.querySelector('[data-select-kpi="progress"]').click();
assert.ok(doc.getElementById('kpi-detail-panel'));
assert.ok(doc.getElementById('kpi-detail-panel').textContent.includes('Detalle de Avance del Torneo'));
doc.getElementById('close-kpi-detail-btn').click();
assert.equal(doc.getElementById('kpi-detail-panel'), null);

// Check 2: Toggle Admin & Simular Días 1-2
doc.getElementById('toggle-admin-btn').click();
assert.equal(doc.getElementById('admin-toolbar').classList.contains('hidden'), false);
doc.getElementById('load-demo-btn').click();
assert.equal(doc.getElementById('header-progress-text').textContent, '53 / 139 combates');

// Check 3: Día a Día view & snapshot panel + filters
doc.querySelector('[data-view="dia"]').click();
const dayViewText = doc.getElementById('view-dia').textContent;
assert.ok(dayViewText.includes('Así van quedando al cierre del Día 1 · Sábado 12 Dic'));
assert.ok(dayViewText.includes('33 de 33 peleas'));
assert.ok(dayViewText.includes('33 de 33 peleas registradas'));

// Switch to Día 2 after selecting a Day 1-only session filter -> session filter resets to ALL and hides Day-1-only hours
const sessSel = doc.getElementById('day-session-filter');
sessSel.value = '12:00 hrs';
sessSel.dispatchEvent({ type: 'change', target: sessSel });
doc.querySelector('[data-select-day="2026-12-13"]').click();
assert.ok(doc.getElementById('view-dia').textContent.includes('Día 2 · Domingo 13 Dic'));
assert.equal(doc.getElementById('day-session-filter').value, 'ALL');
assert.ok(!doc.getElementById('day-session-filter').textContent.includes('12:00 hrs'));

// Filter by Femenil
const genderSel = doc.getElementById('day-gender-filter');
genderSel.value = 'Femenil';
genderSel.dispatchEvent({ type: 'change', target: genderSel });
assert.ok(!doc.getElementById('view-dia').textContent.includes('55 kg Gallo'));
genderSel.value = 'ALL';
genderSel.dispatchEvent({ type: 'change', target: genderSel });

// Check 4: Categorías (W51 & 60 kg + Historial Día a Día)
doc.querySelector('[data-view="categorias"]').click();
assert.ok(doc.getElementById('view-categorias').textContent.includes('FEMENIL MOSCA (W51 KG)'));
assert.ok(doc.getElementById('view-categorias').textContent.includes('Tabla de Cruces (Todos contra Todos)'));

doc.querySelector('[data-select-division="60"]').click();
const div60Text = doc.getElementById('view-categorias').textContent;
assert.ok(div60Text.includes('Grupo A · LIGERO (60 KG)'));
assert.ok(div60Text.includes('Grupo B · LIGERO (60 KG)'));
assert.ok(div60Text.includes('Fase Final · Semifinales y Gran Final'));

// Historial Día a Día -> Día 1
const maxDaySel = doc.getElementById('division-maxday-select');
maxDaySel.value = '2026-12-12';
maxDaySel.dispatchEvent({ type: 'change', target: maxDaySel });
assert.ok(doc.getElementById('view-categorias').textContent.includes('4 / 15 completados'));
maxDaySel.value = '';
maxDaySel.dispatchEvent({ type: 'change', target: maxDaySel });
assert.ok(doc.getElementById('view-categorias').textContent.includes('8 / 15 completados'));

// Check 5: Edit bout via modal on W51-3 (Día 3)
doc.querySelector('[data-select-division="W51"]').click();
const editW51_3 = doc.querySelector('[data-edit-bout="W51-3"]');
assert.ok(editW51_3, 'Expected W51-3 bout row to be editable in Admin mode');
editW51_3.click();
assert.equal(doc.getElementById('result-modal').classList.contains('hidden'), false);
const form = doc.getElementById('result-form');
form.querySelector('input[name="winner"][value="red"]').checked = true;
doc.getElementById('modal-method-select').value = 'KO';
form.dispatchEvent({ type: 'submit', target: form });
assert.equal(doc.getElementById('header-progress-text').textContent, '54 / 139 combates');

// Check 6: Boxeadores tab (no Estado filter, grouped by Rama & Division)
doc.querySelector('[data-view="atletas"]').click();
assert.equal(doc.getElementById('athlete-state-select'), null, 'Estado filter must be removed');
const athletesInitText = doc.getElementById('view-atletas').textContent;
assert.ok(athletesInitText.includes('Rama Femenil'));
assert.ok(athletesInitText.includes('Rama Varonil'));
assert.ok(athletesInitText.includes('60 kg Ligero · Grupo A'));

const searchInput = doc.getElementById('athlete-search-input');
searchInput.value = 'PATINO';
searchInput.dispatchEvent({ type: 'input', target: searchInput });
const searchText = doc.getElementById('view-atletas').textContent;
assert.ok(searchText.includes('ESMERALDA PATIÑO'), 'Expected accent-insensitive search to match PATIÑO');
assert.ok(searchText.includes('1 boxeador'));
assert.ok(!searchText.includes('1 boxeadores'));

// Check 7: Reset back to 0-0 & verify playoff bracket has no duplicate seed label
doc.getElementById('reset-results-btn').click();
assert.equal(doc.getElementById('header-progress-text').textContent, '0 / 139 combates');
doc.querySelector('[data-view="categorias"]').click();
doc.querySelector('[data-select-division="60"]').click();
const playoffText = doc.querySelector('.playoff-grid').textContent;
assert.equal(playoffText.split('1.º Lugar Grupo A').length - 1, 1, 'Expected 1.º Lugar Grupo A only once before groups finish');

console.log('ALL INTERACTIVE UI & WORKFLOW TESTS PASSED (7/7 scenarios verified)!');
