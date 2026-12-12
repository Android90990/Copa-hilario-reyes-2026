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

const runScenario = async (searchStr) => {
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
    URLSearchParams,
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
  sandbox.window.location = { protocol: 'file:', search: searchStr };
  sandbox.window.confirm = () => true;

  vm.createContext(sandbox);
  for (const scriptRel of ['js/tournament-data.js', 'js/standings.js', 'js/xlsx-importer.js', 'js/app.js']) {
    const code = fs.readFileSync(path.join(root, scriptRel), 'utf8');
    vm.runInContext(code, sandbox, { filename: scriptRel });
  }

  for (const fn of doc.listeners.get('DOMContentLoaded') || []) {
    await fn();
  }
  return doc;
};

// Public View Check: Modo Organizador completely hidden when no ?admin=1 & FMB ANEXO I badge removed
const publicDoc = await runScenario('');
assert.equal(publicDoc.querySelector('.brand-badge'), null, 'FMB ANEXO I badge must be removed from header');
assert.equal(publicDoc.querySelectorAll('.nav-tab').length, 6, 'Expected 6 navigation tabs');
assert.equal(publicDoc.getElementById('toggle-admin-btn').classList.contains('hidden'), true, 'Public page must hide Modo Organizador button');
assert.equal(publicDoc.getElementById('admin-toolbar').classList.contains('hidden'), true, 'Public page must hide admin toolbar');
publicDoc.getElementById('toggle-admin-btn').click();
assert.equal(publicDoc.getElementById('admin-toolbar').classList.contains('hidden'), true, 'Public page must not activate admin toolbar');

// Organizer Mode Check (?admin=1) for full interactive suite
const doc = await runScenario('?admin=1');
assert.equal(doc.getElementById('toggle-admin-btn').classList.contains('hidden'), false, 'Organizer mode (?admin=1) should expose Modo Organizador');

// Check 1: Initial Resumen (clean, no standings grid inline) & clickable KPI cards (both inline mobile & desktop panel)
assert.equal(doc.getElementById('header-progress-text').textContent, '0 / 130 combates');
const resumenText = doc.getElementById('view-resumen').textContent;
assert.ok(resumenText.includes('Calendario Día a Día'));
assert.ok(resumenText.includes('¿Cómo funciona el torneo?'));
assert.ok(resumenText.includes('Grupos y Finales (70 kg)'), 'Only 70 kg should be listed as Groups+Playoff');
assert.ok(resumenText.includes('domingo 13'), 'Sunday single session must be noted in Resumen');
assert.equal(doc.getElementById('view-resumen').querySelector('.division-summary-grid'), null, 'Standings cards must be moved out of Resumen');

// Click KPI card -> opens both inline mobile accordion and desktop detail panel
doc.querySelector('[data-select-kpi="progress"]').click();
assert.ok(doc.getElementById('kpi-detail-panel'));
assert.ok(doc.querySelector('.kpi-detail-inline'), 'Expected inline KPI detail directly inside kpi-slot for mobile');
assert.ok(doc.getElementById('kpi-detail-panel').textContent.includes('Detalle de Avance del Torneo'));
assert.ok(doc.querySelector('[data-select-kpi="progress"]').textContent.includes('Ocultar'));
doc.getElementById('close-kpi-detail-btn').click();
assert.equal(doc.getElementById('kpi-detail-panel'), null);
assert.equal(doc.querySelector('.kpi-detail-inline'), null);

// Check 2: Toggle Admin & Simular Días 1-2 (31 + 14 = 45 bouts)
doc.getElementById('toggle-admin-btn').click();
assert.equal(doc.getElementById('admin-toolbar').classList.contains('hidden'), false);
doc.getElementById('load-demo-btn').click();
assert.equal(doc.getElementById('header-progress-text').textContent, '45 / 130 combates');

// Check 3: Posiciones tab
doc.querySelector('[data-view="posiciones"]').click();
const posText = doc.getElementById('view-posiciones').textContent;
assert.ok(posText.includes('Tabla de Posiciones'));
assert.ok(posText.includes('Rama Femenil'));
assert.ok(posText.includes('Rama Varonil'));
assert.ok(posText.includes('¿Cómo se leen las posiciones?'));
assert.ok(posText.includes('Grupos y Finales (70 kg)'));
const posSearch = doc.getElementById('posiciones-search-input');
posSearch.value = 'PATINO';
posSearch.dispatchEvent({ type: 'input', target: posSearch });
assert.ok(doc.getElementById('view-posiciones').textContent.includes('W51 kg Femenil Mosca'));
posSearch.value = '';
posSearch.dispatchEvent({ type: 'input', target: posSearch });

// Check 4: Día a Día view ordering (Day 1: Men -> Women; Day 2: 15:00 hrs Women -> Men) & snapshot panel + filters
doc.querySelector('[data-view="dia"]').click();
const day1Text = doc.getElementById('view-dia').textContent;
assert.ok(day1Text.includes('Así van quedando al cierre del Día 1 · Sábado 12 Dic'));
assert.ok(day1Text.includes('31 de 31 peleas'));
assert.ok(day1Text.includes('31 de 31 peleas registradas'));
const day1GroupHeads = doc.getElementById('view-dia').querySelectorAll('.bouts-group-head').map((el) => el.textContent);
const idx60 = day1GroupHeads.findIndex((t) => t.includes('60 kg Ligero'));
const idxW51 = day1GroupHeads.findIndex((t) => t.includes('W51 kg Femenil Mosca'));
const idx55 = day1GroupHeads.findIndex((t) => t.includes('55 kg Gallo'));
const idxW54 = day1GroupHeads.findIndex((t) => t.includes('W54 kg Femenil Gallo'));
assert.ok(idx60 !== -1 && idxW51 !== -1 && idx60 < idxW51, 'Day 1 Session 12:00 must show Varonil (60 kg) before Femenil (W51 kg)');
assert.ok(idx55 !== -1 && idxW54 !== -1 && idx55 < idxW54, 'Day 1 Session 17:00 must show Varonil (55 kg) before Femenil (W54 kg)');

// Switch to Día 2 after selecting a Day 1-only session filter -> resets to ALL, shows 15:00 hrs, Femenil before Varonil
const sessSel = doc.getElementById('day-session-filter');
sessSel.value = '12:00 hrs';
sessSel.dispatchEvent({ type: 'change', target: sessSel });
doc.querySelector('[data-select-day="2026-12-13"]').click();
assert.ok(doc.getElementById('view-dia').textContent.includes('Día 2 · Domingo 13 Dic'));
assert.equal(doc.getElementById('day-session-filter').value, 'ALL');
assert.ok(!doc.getElementById('day-session-filter').textContent.includes('12:00 hrs'));
assert.ok(doc.getElementById('day-session-filter').textContent.includes('15:00 hrs'));
const day2GroupHeads = doc.getElementById('view-dia').querySelectorAll('.bouts-group-head').map((el) => el.textContent);
const idxW57_d2 = day2GroupHeads.findIndex((t) => t.includes('W57 kg Femenil Pluma'));
const idx55_d2 = day2GroupHeads.findIndex((t) => t.includes('55 kg Gallo'));
assert.ok(idxW57_d2 !== -1 && idx55_d2 !== -1 && idxW57_d2 < idx55_d2, 'Day 2 must show Femenil (W57 kg) before Varonil (55 kg)');

// Filter by Femenil
const genderSel = doc.getElementById('day-gender-filter');
genderSel.value = 'Femenil';
genderSel.dispatchEvent({ type: 'change', target: genderSel });
assert.ok(!doc.getElementById('view-dia').textContent.includes('55 kg Gallo'));
genderSel.value = 'ALL';
genderSel.dispatchEvent({ type: 'change', target: genderSel });

// Check 5: Categorías (selector dropdown, 60 kg is Round Robin, 70 kg is Groups+Playoff)
doc.querySelector('[data-view="categorias"]').click();
assert.equal(doc.getElementById('division-maxday-select'), null, 'Historial Día a Día must be removed from Categorías');
assert.ok(doc.getElementById('division-select'), 'Expected division dropdown selector');
assert.ok(doc.getElementById('view-categorias').textContent.includes('W51 KG'));
assert.ok(doc.getElementById('view-categorias').textContent.includes('DESEMPATE (WORLD BOXING)'));
assert.ok(doc.getElementById('view-categorias').textContent.includes('Tabla de Cruces (Todos contra Todos)'));
assert.ok(doc.querySelector('.matrix-sticky-col'), 'Expected sticky boxer column in upgraded matrix');
assert.ok(doc.querySelector('.matrix-chip'), 'Expected styled pills in upgraded matrix');

const divSel = doc.getElementById('division-select');
divSel.value = '60';
divSel.dispatchEvent({ type: 'change', target: divSel });
const div60Text = doc.getElementById('view-categorias').textContent;
assert.ok(div60Text.includes('Tabla de Cruces (Todos contra Todos)'), '60 kg must be Round Robin');
assert.equal(doc.getElementById('view-categorias').querySelector('.playoff-grid'), null, '60 kg must not have playoff bracket');

const divSel70 = doc.getElementById('division-select');
divSel70.value = '70';
divSel70.dispatchEvent({ type: 'change', target: divSel70 });
const div70Text = doc.getElementById('view-categorias').textContent;
assert.ok(div70Text.includes('Grupo A · MEDIO LIGERO'));
assert.ok(div70Text.includes('Grupo B · MEDIO LIGERO'));
assert.ok(div70Text.includes('Fase Final · Semifinales y Gran Final'));
assert.ok(div70Text.includes('Calendario Completo de Jornadas'));

// Check 6: Edit bout via modal on W51-46 (Jornada 2) with RSC (and confirm RSC-I is not in dropdown)
const divSel2 = doc.getElementById('division-select');
divSel2.value = 'W51';
divSel2.dispatchEvent({ type: 'change', target: divSel2 });
const editW51_46 = doc.querySelector('[data-edit-bout="W51-46"]');
assert.ok(editW51_46, 'Expected W51-46 bout row to be editable in Admin mode');
editW51_46.click();
assert.equal(doc.getElementById('result-modal').classList.contains('hidden'), false);
const form = doc.getElementById('result-form');
form.querySelector('input[name="winner"][value="red"]').checked = true;
const methodSel = doc.getElementById('modal-method-select');
assert.ok(!methodSel.textContent.includes('RSC-I'), 'RSC-I must not be in modal method dropdown');
methodSel.value = 'RSC';
form.dispatchEvent({ type: 'submit', target: form });
assert.equal(doc.getElementById('header-progress-text').textContent, '46 / 130 combates');
assert.ok(doc.getElementById('view-categorias').textContent.includes('RSC'), 'Expected RSC decision pill in standings table');

// Check 7: Horarios tab (12:00, 15:00 Dom, 17:00 + official order + search)
doc.querySelector('[data-view="horarios"]').click();
const schedText = doc.getElementById('view-horarios').textContent;
assert.ok(schedText.includes('Horarios y Programa de Peleas'));
assert.ok(schedText.includes('12:00 hrs'));
assert.ok(schedText.includes('15:00 hrs'));
assert.ok(schedText.includes('17:00 hrs'));
assert.ok(schedText.includes('Función Única · 15:00 hrs'));
const schedRows = doc.getElementById('view-horarios').querySelectorAll('.schedule-bout-row').map((el) => el.textContent);
assert.ok(schedRows[0].includes('Pelea #1') && schedRows[0].includes('60 kg'), 'Schedule must open with official Bout #1 (60 kg Varonil)');
assert.ok(schedRows[31].includes('Pelea #32') && schedRows[31].includes('W57 kg'), 'Day 2 must open with Bout #32 (W57 kg Femenil)');

const schedSearch = doc.getElementById('schedule-search-input');
schedSearch.value = 'PATINO';
schedSearch.dispatchEvent({ type: 'input', target: schedSearch });
assert.ok(doc.getElementById('view-horarios').textContent.includes('ESMERALDA PATIÑO'));
assert.ok(doc.getElementById('view-horarios').textContent.includes('3 peleas'));

// Check 8: Boxeadores tab (no Estado filter, grouped by Rama & Division; 70 kg has Grupo A/B, 60 kg is single group)
doc.querySelector('[data-view="atletas"]').click();
assert.equal(doc.getElementById('athlete-state-select'), null, 'Estado filter must be removed');
const athletesInitText = doc.getElementById('view-atletas').textContent;
assert.ok(athletesInitText.includes('Rama Femenil'));
assert.ok(athletesInitText.includes('Rama Varonil'));
assert.ok(athletesInitText.includes('70 kg Medio Ligero · Grupo A'));
assert.ok(athletesInitText.includes('70 kg Medio Ligero · Grupo B'));
assert.ok(!athletesInitText.includes('60 kg Ligero · Grupo A'), '60 kg must not be split into groups');

const searchInput = doc.getElementById('athlete-search-input');
searchInput.value = 'PATINO';
searchInput.dispatchEvent({ type: 'input', target: searchInput });
const searchText = doc.getElementById('view-atletas').textContent;
assert.ok(searchText.includes('ESMERALDA PATIÑO'), 'Expected accent-insensitive search to match PATIÑO');
assert.ok(searchText.includes('1 boxeador'));
assert.ok(!searchText.includes('1 boxeadores'));

// Check 9: Reset back to 0-0 & verify 70 kg playoff bracket has no duplicate seed label
doc.getElementById('reset-results-btn').click();
assert.equal(doc.getElementById('header-progress-text').textContent, '0 / 130 combates');
doc.querySelector('[data-view="categorias"]').click();
const divSel3 = doc.getElementById('division-select');
divSel3.value = '70';
divSel3.dispatchEvent({ type: 'change', target: divSel3 });
const playoffText = doc.querySelector('.playoff-grid').textContent;
assert.equal(playoffText.split('1.º Lugar Grupo A').length - 1, 1, 'Expected 1.º Lugar Grupo A only once before groups finish');

console.log('ALL INTERACTIVE UI & WORKFLOW TESTS PASSED (9/9 scenarios verified)!');
