(function () {
  'use strict';

  const DEFAULT_DATA = window.TOURNAMENT_DATA;
  const ENGINE = window.STANDINGS_ENGINE;
  const XLSX_IMPORTER = window.XLSX_IMPORTER;
  const STORAGE_KEY = 'copa_hilario_reyes_2026_oficial_v3';

  const state = {
    tournamentData: DEFAULT_DATA,
    hasCustomExcelStructure: false,
    activeView: 'resumen',
    selectedKpi: null, // null | 'progress' | 'divisions' | 'boxers' | 'days'
    posicionesGenderFilter: 'ALL',
    posicionesSearch: '',
    medalleroGenderFilter: 'ALL',
    medalleroStatusFilter: 'ALL',
    medalleroSearch: '',
    selectedDayId: DEFAULT_DATA.COMPETITION_DAYS[0].id,
    dayFilterGender: 'ALL',
    dayFilterSession: 'ALL',
    dayFilterStatus: 'ALL',
    showDayStandingsSnapshot: true,
    divisionGenderFilter: 'ALL',
    selectedDivisionId: DEFAULT_DATA.DIVISIONS[0].id,
    scheduleDayFilter: 'ALL',
    scheduleSessionFilter: 'ALL',
    scheduleGenderFilter: 'ALL',
    scheduleSearch: '',
    athleteSearch: '',
    athleteGenderFilter: 'ALL',
    athleteDivisionFilter: 'ALL',
    organizerEnabled: false,
    adminMode: false,
    results: {},
    dataSource: 'empty',
    modalBoutContext: null
  };

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3600);
  }

  function applyTournamentData(newData) {
    state.tournamentData = newData;
    if (!newData.COMPETITION_DAYS.some((d) => d.id === state.selectedDayId)) {
      state.selectedDayId = newData.COMPETITION_DAYS[0]?.id || '';
    }
    if (!newData.DIVISIONS.some((d) => d.id === state.selectedDivisionId)) {
      state.selectedDivisionId = newData.DIVISIONS[0]?.id || '';
    }
  }

  function loadLocalState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch (_) {
      return null;
    }
    return null;
  }

  function saveLocalState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          updatedAt: new Date().toISOString(),
          hasCustomExcelStructure: state.hasCustomExcelStructure,
          tournamentData: state.hasCustomExcelStructure ? state.tournamentData : null,
          results: state.results
        })
      );
    } catch (_) {
      // ignore quota errors
    }
  }

  function hasOrganizerAccess() {
    try {
      const params = new URLSearchParams(window.location.search || '');
      const adminVal = (params.get('admin') || '').toLowerCase();
      const orgVal = (params.get('organizador') || '').toLowerCase();
      return ['1', 'true', 'si', 'yes'].includes(adminVal) || ['1', 'true', 'si', 'yes'].includes(orgVal);
    } catch (_) {
      return false;
    }
  }

  async function initResults() {
    if (state.organizerEnabled) {
      const local = loadLocalState();
      if (local && ((local.results && Object.keys(local.results).length > 0) || local.hasCustomExcelStructure)) {
        if (local.hasCustomExcelStructure && local.tournamentData) {
          state.hasCustomExcelStructure = true;
          applyTournamentData(local.tournamentData);
        }
        state.results = local.results || {};
        state.dataSource = 'local';
        return;
      }
    }

    if (window.location.protocol !== 'file:') {
      try {
        const res = await fetch('./data/results.json', { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          if (json && json.tournamentData && Array.isArray(json.tournamentData.DIVISIONS)) {
            state.hasCustomExcelStructure = true;
            applyTournamentData(json.tournamentData);
          }
          if (json && json.results && (Object.keys(json.results).length > 0 || state.hasCustomExcelStructure)) {
            state.results = json.results;
            state.dataSource = 'remote';
            return;
          }
        }
      } catch (_) {
        // fallback cleanly
      }
    }
    state.results = {};
    state.dataSource = 'empty';
  }

  function getSnapshot(maxDayId = '') {
    return ENGINE.computeTournamentSnapshot(state.tournamentData, state.results, {
      maxDayId: maxDayId || undefined
    });
  }

  function formatCardDiff(val) {
    if (val > 0) return `+${val}`;
    return String(val);
  }

  function plural(count, singular, pluralWord) {
    return `${count} ${count === 1 ? singular : pluralWord}`;
  }

  function getSessionRank(session) {
    const norm = stripAccents(session);
    if (norm.includes('12:00')) return 1;
    if (norm.includes('13:00')) return 2;
    if (norm.includes('15:00')) return 3;
    if (norm.includes('17:00')) return 4;
    if (norm.includes('funcion')) return 5;
    if (norm.includes('semifinal')) return 6;
    if (norm.includes('final')) return 7;
    return 10;
  }

  function getPlayoffDivisionsLabel(DATA) {
    const playoffDivs = DATA.DIVISIONS.filter((d) => d.format === 'groups-playoff');
    return playoffDivs.map((d) => d.shortName).join(' y ');
  }

  function stripAccents(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function getDateRangeText(days) {
    if (!days || days.length === 0) return '';
    const normDate = (str) => String(str || '').toLowerCase().trim();
    const first = normDate(days[0].fullDate || days[0].shortLabel);
    const last = normDate(days[days.length - 1].fullDate || days[days.length - 1].shortLabel);
    if (!first) return '';
    if (first === last) return first;
    const mFirst = /^(.+?)\s+(de\s+[a-záéíóú]+)$/.exec(first);
    const mLast = /^(.+?)\s+(de\s+[a-záéíóú]+)$/.exec(last);
    if (mFirst && mLast && mFirst[2] === mLast[2]) {
      return `Del ${mFirst[1]} al ${mLast[1]} ${mLast[2]}`;
    }
    return `Del ${first} al ${last}`;
  }

  function renderHeaderMeta(snapshot) {
    const DATA = state.tournamentData;
    const meta = DATA.TOURNAMENT_META;
    document.getElementById('tournament-title').textContent = meta.title;
    const subtitleEl = document.getElementById('tournament-subtitle');
    if (subtitleEl) {
      const range = getDateRangeText(DATA.COMPETITION_DAYS);
      const yearMatch = /\b(20\d{2})\b/.exec(meta.title || '');
      const rangeWithYear = range && yearMatch && !range.includes(yearMatch[1]) ? `${range} de ${yearMatch[1]}` : range;
      subtitleEl.textContent = [meta.organization, meta.venue, rangeWithYear].filter(Boolean).join(' · ');
    }
    const catTab = document.querySelector('.nav-tab[data-view="categorias"]');
    if (catTab) {
      catTab.textContent = 'Categorías';
    }
    document.getElementById('footer-rule').textContent = meta.tiebreakerRule;
    document.getElementById('header-progress-text').textContent = `${snapshot.completedBouts} / ${snapshot.totalBouts} combates`;

    const sourceLabel = document.getElementById('admin-source-label');
    if (sourceLabel) {
      const sourceMsg =
        state.dataSource === 'local'
          ? 'Mostrando los resultados guardados en este dispositivo.'
          : state.dataSource === 'remote'
          ? 'Mostrando los resultados publicados en la página.'
          : 'Torneo listo para iniciar (0-0). Haz clic en una pelea para capturar o importa tu Excel (.xlsx).';
      sourceLabel.textContent = sourceMsg;
    }
  }

  function formatShortMethod(code) {
    if (!code) return '';
    if (code === 'DU (5-0)') return 'DU 5-0';
    if (code === 'DM (4-0)') return 'DM 4-0';
    if (code === 'DD (4-1)') return 'DD 4-1';
    if (code === 'DD (3-2)') return 'DD 3-2';
    return code;
  }

  function getRankBadgeClass(rank, division) {
    if (rank === 1) return 'rank-1';
    if (rank === 2) return 'rank-2';
    if (division && division.format === 'groups-playoff') return '';
    if (rank === 3 || rank === 4) return 'rank-3';
    return '';
  }

  function renderDecisionTagsHtml(row, options = {}) {
    const counts = row.methodCounts || {};
    const order = ['KO', 'RSC', 'ABD', 'DQ', 'TKO', 'DU (5-0)', 'DM (4-0)', 'DD (4-1)', 'DD (3-2)', 'W.O.'];
    const seen = new Set();
    const entries = [];

    for (const code of order) {
      if (counts[code] > 0) {
        entries.push([code, counts[code]]);
        seen.add(code);
      }
    }
    for (const [code, cnt] of Object.entries(counts)) {
      if (!seen.has(code) && cnt > 0) {
        entries.push([code, cnt]);
      }
    }

    const pills = entries.map(([code, cnt]) => {
      let cls = 'other';
      if (ENGINE.STOPPAGE_METHODS.has(code)) cls = 'stoppage';
      else if (code === 'DU (5-0)') cls = 'unanimous';
      else if (code === 'DM (4-0)' || code === 'DD (4-1)' || code === 'DD (3-2)') cls = 'split';
      else if (code === 'W.O.') cls = 'wo';
      const shortLabel = formatShortMethod(code);
      const text = cnt > 1 ? `${cnt} ${shortLabel}` : shortLabel;
      return `<span class="dec-pill ${cls}" title="${escapeHtml(code)}">${escapeHtml(text)}</span>`;
    });

    if (options.showCardDiff && row.cardDiff !== 0) {
      pills.push(
        `<span class="dec-pill card-diff" title="Diferencial acumulado en tarjetas">Tarj. ${escapeHtml(formatCardDiff(row.cardDiff))}</span>`
      );
    }

    if (pills.length === 0) {
      return '<span class="dec-empty">—</span>';
    }
    return `<div class="decision-tags ${options.compact ? 'compact' : ''}">${pills.join('')}</div>`;
  }

  function renderKpiDetailPanel(snapshot, kpiKey = state.selectedKpi, extraClass = '') {
    if (!kpiKey) return '';
    const DATA = state.tournamentData;

    let title = '';
    let plainExplanation = '';
    let bodyHtml = '';

    if (kpiKey === 'progress') {
      const pending = snapshot.totalBouts - snapshot.completedBouts;
      title = 'Detalle de Avance del Torneo';
      plainExplanation = `Se han terminado ${plural(snapshot.completedBouts, 'pelea', 'peleas')} y ${pending === 1 ? 'falta 1 pelea' : `faltan ${pending} peleas`} por realizarse.`;
      bodyHtml = `
        <div class="kpi-detail-grid">
          ${snapshot.daySummaries
            .map((d) => {
              const rem = d.total - d.completed;
              const remText = rem === 0 ? 'Día completado' : rem === 1 ? 'Falta 1 pelea' : `Faltan ${rem} peleas`;
              return `
            <div class="kpi-detail-item">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                <strong>${escapeHtml(d.label)}</strong>
                <span class="badge ${d.completed === d.total && d.total > 0 ? 'badge-green' : 'badge-navy'}">${d.completed} de ${d.total}</span>
              </div>
              <div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:6px;">${remText}</div>
              <button type="button" class="btn btn-sm btn-secondary" data-jump-day="${escapeHtml(d.id)}">Ver peleas del día →</button>
            </div>
          `;
            })
            .join('')}
        </div>
      `;
    } else if (kpiKey === 'divisions') {
      const rrCount = DATA.DIVISIONS.filter((d) => d.format !== 'groups-playoff').length;
      const playoffDivs = DATA.DIVISIONS.filter((d) => d.format === 'groups-playoff');
      title = 'Detalle de las Categorías por Peso';
      plainExplanation =
        playoffDivs.length > 0
          ? `Cada categoría junta a boxeadores del mismo peso (en kg). En ${rrCount} categorías pelean todos contra todos; en ${playoffDivs.map((d) => d.shortName).join(' y ')} primero hay 2 grupos y luego semifinales y final.`
          : `Cada categoría junta a boxeadores del mismo peso (en kg). En las ${rrCount} categorías pelean todos contra todos.`;
      bodyHtml = `
        <div class="kpi-detail-grid">
          ${DATA.DIVISIONS.map((d) => {
            const st = snapshot.divisionsState[d.id];
            return `
              <div class="kpi-detail-item">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                  <strong>${escapeHtml(d.name)}</strong>
                  <span class="badge ${d.gender === 'Femenil' ? 'badge-crimson' : 'badge-navy'}">${escapeHtml(d.gender)}</span>
                </div>
                <div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:6px;">
                  ${escapeHtml(d.system)} · ${plural(d.boxerCount, 'boxeador', 'boxeadores')} · ${st.totalCompleted}/${st.totalBouts} peleas
                </div>
                <button type="button" class="btn btn-sm btn-secondary" data-jump-division="${escapeHtml(d.id)}">Ver tabla →</button>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (kpiKey === 'boxers') {
      const femCount = DATA.DIVISIONS.filter((d) => d.gender === 'Femenil').reduce((s, d) => s + d.boxerCount, 0);
      const varCount = DATA.DIVISIONS.filter((d) => d.gender === 'Varonil').reduce((s, d) => s + d.boxerCount, 0);
      title = 'Detalle de Boxeadores Inscritos';
      plainExplanation = `Participan ${plural(DATA.TOURNAMENT_META.totals.boxers, 'boxeador', 'boxeadores')} (${plural(femCount, 'mujer', 'mujeres')} y ${plural(varCount, 'hombre', 'hombres')}). Cada pelea ganada da 3 puntos; si pierden suman 0 puntos.`;
      bodyHtml = `
        <div class="kpi-detail-grid">
          ${DATA.DIVISIONS.map(
            (d) => `
            <div class="kpi-detail-item">
              <strong>${escapeHtml(d.name)}</strong>
              <div style="font-size:0.8rem;color:var(--text-muted);margin-top:4px;">
                ${plural(d.boxerCount, 'boxeador', 'boxeadores')}${d.boutsPerAthlete ? ` · ${escapeHtml(d.boutsPerAthlete)} cada uno` : ''}
              </div>
            </div>
          `
          ).join('')}
        </div>
        <div style="margin-top:12px;">
          <button type="button" class="btn btn-sm btn-primary" data-jump-view="atletas">Ver todos los Boxeadores →</button>
        </div>
      `;
    } else if (kpiKey === 'days') {
      const range = getDateRangeText(DATA.COMPETITION_DAYS);
      title = `Detalle de los ${DATA.COMPETITION_DAYS.length} Días de Competencia`;
      plainExplanation = `${range ? `${range}. ` : ''}Cada categoría alterna días de pelea y de descanso para que todos compitan en las mismas condiciones.`;
      bodyHtml = `
        <div class="kpi-detail-grid">
          ${snapshot.daySummaries
            .map(
              (d) => `
            <div class="kpi-detail-item">
              <strong>${escapeHtml(d.label)}</strong>
              <div style="font-size:0.8rem;color:var(--text-muted);margin:4px 0 8px;">${escapeHtml(d.program)}</div>
              <button type="button" class="btn btn-sm btn-secondary" data-jump-day="${escapeHtml(d.id)}">Abrir ${escapeHtml(d.shortLabel)} →</button>
            </div>
          `
            )
            .join('')}
        </div>
      `;
    }

    const panelIdAttr = extraClass === 'kpi-detail-desktop' ? 'id="kpi-detail-panel"' : '';
    const closeIdAttr = extraClass === 'kpi-detail-desktop' ? 'id="close-kpi-detail-btn"' : '';

    return `
      <div class="kpi-detail-panel ${extraClass}" ${panelIdAttr}>
        <div class="section-header" style="margin-bottom:6px;">
          <div>
            <h3 class="section-title">${escapeHtml(title)}</h3>
            <p class="section-subtitle">${escapeHtml(plainExplanation)}</p>
          </div>
          <button type="button" ${closeIdAttr} data-close-kpi-detail="true" class="btn btn-sm btn-secondary">✕ Cerrar detalle</button>
        </div>
        ${bodyHtml}
      </div>
    `;
  }

  function renderResumenView(snapshot) {
    const DATA = state.tournamentData;
    const container = document.getElementById('view-resumen');
    const pct = snapshot.totalBouts > 0 ? Math.round((snapshot.completedBouts / snapshot.totalBouts) * 100) : 0;

    const dayCardsHtml = snapshot.daySummaries
      .map((day) => {
        const dayPct = day.total > 0 ? Math.round((day.completed / day.total) * 100) : 0;
        const badgeClass = day.completed === day.total && day.total > 0 ? 'badge-green' : day.completed > 0 ? 'badge-gold' : 'badge-navy';
        return `
          <button type="button" class="day-card" data-jump-day="${escapeHtml(day.id)}">
            <div class="day-card-top">
              <span class="day-card-title">${escapeHtml(day.label)}</span>
              <span class="badge ${badgeClass}">${day.completed} / ${day.total} peleas</span>
            </div>
            <p class="day-card-prog">${escapeHtml(day.program)}</p>
            <div class="progress-bar-wrap">
              <div class="progress-bar-fill" style="width: ${dayPct}%"></div>
            </div>
          </button>
        `;
      })
      .join('');

    const femDivsCount = DATA.DIVISIONS.filter((d) => d.gender === 'Femenil').length;
    const varDivsCount = DATA.DIVISIONS.filter((d) => d.gender === 'Varonil').length;
    const dateRangeShort = getDateRangeText(DATA.COMPETITION_DAYS).replace(/ de 20\d{2}/g, '');

    const renderKpiSlot = (key, extraCardClass, label, valueHtml, metaHtml, extraBody = '') => {
      const isSelected = state.selectedKpi === key;
      return `
        <div class="kpi-slot">
          <button type="button" class="kpi-card ${extraCardClass} ${isSelected ? 'selected' : ''}" data-select-kpi="${key}" aria-expanded="${isSelected}">
            <div class="kpi-top-row">
              <span class="kpi-label">${label}</span>
              <span class="kpi-hint">${isSelected ? 'Ocultar ▴' : 'Ver detalle ▾'}</span>
            </div>
            <div class="kpi-value">${valueHtml}</div>
            <div class="kpi-meta">${metaHtml}</div>
            ${extraBody}
          </button>
          ${isSelected ? renderKpiDetailPanel(snapshot, key, 'kpi-detail-inline') : ''}
        </div>
      `;
    };

    container.innerHTML = `
      <div class="kpi-grid">
        ${renderKpiSlot(
          'progress',
          '',
          'Avance del Torneo',
          `${snapshot.completedBouts} <span style="font-size:1rem;color:var(--text-muted)">/ ${snapshot.totalBouts}</span>`,
          `${pct}% de peleas terminadas`,
          `<div class="progress-bar-wrap"><div class="progress-bar-fill" style="width:${pct}%"></div></div>`
        )}
        ${renderKpiSlot('divisions', 'crimson', 'Categorías', `${DATA.TOURNAMENT_META.totals.divisions}`, `${femDivsCount} Femenil · ${varDivsCount} Varonil`)}
        ${renderKpiSlot('boxers', 'gold', 'Boxeadores', `${DATA.TOURNAMENT_META.totals.boxers}`, 'Participantes')}
        ${renderKpiSlot('days', 'green', 'Días de Combate', `${DATA.TOURNAMENT_META.totals.days}`, escapeHtml(dateRangeShort))}
      </div>

      ${state.selectedKpi ? renderKpiDetailPanel(snapshot, state.selectedKpi, 'kpi-detail-desktop') : ''}

      <div class="card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Calendario Día a Día</h2>
            <p class="section-subtitle">Toca cualquier día para ver sus peleas y cómo iban las posiciones al final de la jornada.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-primary" data-jump-view="posiciones">Ver Posiciones →</button>
            <button type="button" class="btn btn-sm btn-gold" data-jump-view="medallero">Ver Medallero →</button>
            <button type="button" class="btn btn-sm btn-secondary" data-jump-view="horarios">Ver Horarios →</button>
          </div>
        </div>
        <div class="days-grid">${dayCardsHtml}</div>
      </div>

      <div class="card">
        <div class="section-header" style="margin-bottom:8px;">
          <div>
            <h2 class="section-title">¿Cómo funciona el torneo?</h2>
            <p class="section-subtitle">Guía rápida para seguir cada combate y entender los puntajes.</p>
          </div>
        </div>
        <div class="footnote-box" style="margin-top:0;">
          <ul class="footnote-list" style="margin-top:0;">
            <li><strong>Puntos:</strong> Cada pelea ganada suma <strong>3 puntos</strong>; perder suma <strong>0 puntos</strong>.</li>
            <li><strong>Medallas:</strong> 1.º lugar gana Oro, 2.º Plata y dos 3.º lugares (3.º y 4.º en tabla) ganan Bronce.</li>
            ${
              getPlayoffDivisionsLabel(DATA)
                ? `<li><strong>Grupos y Finales (${escapeHtml(getPlayoffDivisionsLabel(DATA))}):</strong> Los 2 mejores del Grupo A y del Grupo B avanzan a Semifinales y Gran Final; el resto de las categorías se definen en todos contra todos.</li>`
                : `<li><strong>Formato:</strong> Todas las categorías se disputan en todos contra todos.</li>`
            }
            <li><strong>Horarios y orden:</strong> Sábado 12 en dos sesiones (<strong>12:00 hrs</strong> y <strong>17:00 hrs</strong>, Varonil primero y Femenil después). Del <strong>domingo 13 al miércoles 16</strong> en función única a las <strong>15:00 hrs</strong> (domingo 13: Femenil primero, Varonil después; lunes 14 a miércoles 16: categorías intercaladas Femenil / Varonil). <strong>Jueves 17 (Gran Cierre):</strong> función única a las <strong>13:00 hrs</strong> (categorías intercaladas Femenil / Varonil).</li>
          </ul>
        </div>
      </div>
    `;
  }

  function renderPosicionesView(snapshot) {
    const DATA = state.tournamentData;
    const container = document.getElementById('view-posiciones');
    const q = stripAccents(state.posicionesSearch.trim());

    let shownCount = 0;
    const sectionsHtml = ['Femenil', 'Varonil']
      .filter((rama) => state.posicionesGenderFilter === 'ALL' || state.posicionesGenderFilter === rama)
      .map((rama) => {
        const divs = DATA.DIVISIONS.filter((d) => {
          if (d.gender !== rama) return false;
          if (!q) return true;
          const divMatch = stripAccents(d.name).includes(q) || stripAccents(d.shortName).includes(q);
          if (divMatch) return true;
          return d.groups.some((g) => g.boxers.some((b) => stripAccents(b.name).includes(q)));
        });
        if (divs.length === 0) return '';
        shownCount += divs.length;

        const cardsHtml = divs
          .map((div) => {
            const divState = snapshot.divisionsState[div.id];
            const groupsHtml = div.groups
              .map((grp) => {
                const rows = divState.groupStandings[grp.id] || [];
                const completedGroupBouts = divState.jornadas
                  .flatMap((j) => j.bouts)
                  .filter((b) => b.group === grp.id && b.isCompleted);
                return `
                  <div class="pos-group-block">
                    ${div.groups.length > 1 ? `<div class="pos-group-title">${escapeHtml(grp.name)}</div>` : ''}
                    <ul class="mini-leader-list">
                      ${rows
                        .map((row) => {
                          const rankClass = getRankBadgeClass(row.rank, div);
                          const boxerMarks = completedGroupBouts
                            .filter((b) => b.red === row.name || b.blue === row.name)
                            .map((b) => {
                              const opp = b.red === row.name ? b.blue : b.red;
                              if (b.isDoubleWalkover) {
                                return `<span class="pos-form-mark loss" title="J${b.jornadaNumber} vs ${escapeHtml(opp)} · ${escapeHtml(b.method || 'DWO')}">✕</span>`;
                              }
                              const won = b.winnerName === row.name;
                              const label = won ? 'Ganó' : 'Perdió';
                              const methodTxt = b.method ? ` (${b.method})` : '';
                              return `<span class="pos-form-mark ${won ? 'win' : 'loss'}" title="J${b.jornadaNumber} vs ${escapeHtml(opp)} · ${label}${escapeHtml(methodTxt)}">${won ? '✓' : '✕'}</span>`;
                            })
                            .join('');
                          return `
                            <li>
                              <div class="pos-row-left">
                                <span class="rank-chip ${rankClass}">${row.rank}${row.tied ? '*' : ''}</span>
                                <div class="pos-row-info">
                                  <span class="pos-boxer-name">${escapeHtml(row.name)}</span>
                                  <div class="pos-row-sub">
                                    <span>${row.wins}G-${row.losses}P · ${row.played} ${row.played === 1 ? 'pelea' : 'peleas'}</span>
                                    ${boxerMarks ? `<span class="pos-form-marks" aria-label="Resultados de peleas">${boxerMarks}</span>` : ''}
                                  </div>
                                </div>
                              </div>
                              <div class="pos-row-right">
                                <span class="badge badge-slate pos-pts-badge">${row.points} pts</span>
                              </div>
                            </li>
                          `;
                        })
                        .join('')}
                    </ul>
                  </div>
                `;
              })
              .join('');

            return `
              <div class="div-mini-card" data-jump-division="${escapeHtml(div.id)}" role="button" tabindex="0">
                <div class="div-mini-head ${div.gender === 'Femenil' ? 'femenil' : ''}">
                  <h3>${escapeHtml(div.name)}</h3>
                  <span class="badge" style="background:rgba(255,255,255,0.2);color:#fff;">${divState.totalCompleted}/${divState.totalBouts}</span>
                </div>
                <div class="div-mini-body">
                  <div class="div-mini-meta">
                    <span>${escapeHtml(div.system)} · ${plural(div.boxerCount, 'boxeador', 'boxeadores')}</span>
                    <span class="pos-open-link">Ver detalle →</span>
                  </div>
                  ${groupsHtml}
                </div>
              </div>
            `;
          })
          .join('');

        return `
          <div class="boxer-rama-heading ${rama === 'Femenil' ? 'femenil' : ''}">
            <span>Rama ${escapeHtml(rama)}</span>
            <span class="badge" style="background:rgba(255,255,255,0.2);color:#fff;">${plural(divs.length, 'categoría', 'categorías')}</span>
          </div>
          <div class="division-summary-grid">${cardsHtml}</div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Tabla de Posiciones</h2>
            <p class="section-subtitle">Posiciones actuales de todas las divisiones. Toca cualquier tarjeta para ver su tabla completa y cruces.</p>
          </div>
        </div>
        <div class="filter-bar" style="margin-bottom:0;">
          <div class="filter-group">
            <input type="search" id="posiciones-search-input" class="text-input" placeholder="Buscar categoría o boxeador..." value="${escapeHtml(state.posicionesSearch)}" />
            <select id="posiciones-gender-select" class="select-input">
              <option value="ALL" ${state.posicionesGenderFilter === 'ALL' ? 'selected' : ''}>Todas las ramas</option>
              <option value="Femenil" ${state.posicionesGenderFilter === 'Femenil' ? 'selected' : ''}>Rama Femenil</option>
              <option value="Varonil" ${state.posicionesGenderFilter === 'Varonil' ? 'selected' : ''}>Rama Varonil</option>
            </select>
            <span class="badge badge-slate">${plural(shownCount, 'categoría', 'categorías')}</span>
          </div>
        </div>
        <div class="footnote-box">
          <strong>¿Cómo se leen las posiciones?</strong>
          <ul class="footnote-list">
            <li><strong>Puntos:</strong> 3 puntos por pelea ganada · 0 puntos si pierde.</li>
            <li><strong>Marcas rápidas:</strong> <span class="pos-form-mark win" style="vertical-align:middle;">✓</span> Pelea ganada · <span class="pos-form-mark loss" style="vertical-align:middle;">✕</span> Pelea perdida (en orden de jornadas).</li>
            <li><strong>Medallas:</strong> 1.º lugar es Oro, 2.º Plata y dos 3.º lugares (3.º y 4.º en tabla) son Bronce. Un <strong>*</strong> indica empate.</li>
            ${
              getPlayoffDivisionsLabel(DATA)
                ? `<li><strong>Grupos y Finales (${escapeHtml(getPlayoffDivisionsLabel(DATA))}):</strong> Los 2 primeros del Grupo A y del Grupo B avanzan a semifinales y gran final.</li>`
                : ''
            }
          </ul>
        </div>
      </div>

      ${
        shownCount === 0
          ? `<div class="card"><p style="margin:0;color:var(--text-muted);">No se encontraron categorías o boxeadores con ese filtro.</p></div>`
          : sectionsHtml
      }
    `;
  }

  function renderMedalleroView(snapshot) {
    const DATA = state.tournamentData;
    const container = document.getElementById('view-medallero');
    if (!container) return;

    const q = stripAccents(state.medalleroSearch.trim());
    const statusMap = new Map();
    let closedDivs = 0;
    let confirmedMedals = 0;
    let totalMedals = 0;
    let clinchedRangeCount = 0;

    for (const div of DATA.DIVISIONS) {
      const divState = snapshot.divisionsState[div.id];
      const ms = ENGINE.computeDivisionMedalStatus(div, divState, state.results);
      statusMap.set(div.id, ms);
      if (ms.isComplete) closedDivs += 1;
      totalMedals += ms.slots.length;
      confirmedMedals += ms.slots.filter((s) => s.confirmed).length;
      clinchedRangeCount += ms.clinchedAny.length;
    }

    let shownCount = 0;
    const sectionsHtml = ['Femenil', 'Varonil']
      .filter((rama) => state.medalleroGenderFilter === 'ALL' || state.medalleroGenderFilter === rama)
      .map((rama) => {
        const divs = DATA.DIVISIONS.filter((d) => {
          if (d.gender !== rama) return false;
          const ms = statusMap.get(d.id);
          if (state.medalleroStatusFilter === 'CLOSED' && !ms.isComplete) return false;
          if (state.medalleroStatusFilter === 'OPEN' && ms.isComplete) return false;
          if (!q) return true;
          if (stripAccents(d.name).includes(q) || stripAccents(d.shortName).includes(q)) return true;
          if (ms.slots.some((s) => s.confirmed && stripAccents(s.name).includes(q))) return true;
          if (ms.clinchedAny.some((c) => stripAccents(c.name).includes(q))) return true;
          return d.groups.some((g) => g.boxers.some((b) => stripAccents(b.name).includes(q)));
        });
        if (divs.length === 0) return '';
        shownCount += divs.length;

        const cardsHtml = divs
          .map((div) => {
            const divState = snapshot.divisionsState[div.id];
            const ms = statusMap.get(div.id);

            const slotsHtml = ms.slots
              .map((slot) => {
                const medalLabel = `${slot.placeLabel} ${slot.medal}`;
                if (slot.confirmed && slot.name) {
                  return `
                    <li class="medal-slot-row confirmed medal-${slot.medalKey}">
                      <div class="medal-slot-left">
                        <span class="medal-tag ${slot.medalKey}">${escapeHtml(medalLabel)}</span>
                        <div class="medal-slot-info">
                          <span class="medal-boxer-name">${escapeHtml(slot.name)}</span>
                        </div>
                      </div>
                      <span class="medal-confirm-chip">✓ Confirmado</span>
                    </li>
                  `;
                }
                const pendingText = slot.pendingHint && slot.pendingHint !== 'Por definir'
                  ? slot.pendingHint
                  : 'Se define en la última jornada';
                return `
                  <li class="medal-slot-row pending">
                    <div class="medal-slot-left">
                      <span class="medal-tag ${slot.medalKey}">${escapeHtml(medalLabel)}</span>
                      <div class="medal-slot-info">
                        <span class="medal-boxer-pending">${escapeHtml(pendingText)}</span>
                      </div>
                    </div>
                    <span class="medal-pending-chip">Por definir</span>
                  </li>
                `;
              })
              .join('');

            const clinchedHtml =
              ms.clinchedAny.length > 0
                ? `
                  <div class="medal-clinched-strip">
                    <div class="medal-clinched-title">🏅 Medalla asegurada (definen color en su última pelea)</div>
                    <div class="medal-clinched-list">
                      ${ms.clinchedAny
                        .map(
                          (c) => `
                            <span class="medal-clinched-item">
                              <strong>${escapeHtml(c.name)}</strong>
                              <span class="medal-clinched-range">· ${escapeHtml(c.rangeLabel)}</span>
                            </span>
                          `
                        )
                        .join('')}
                    </div>
                  </div>
                `
                : '';

            const notesHtml = ms.notes
              .map((n) => `<p class="medal-div-note">${escapeHtml(n)}</p>`)
              .join('');

            const statusBadge = ms.isComplete
              ? `<span class="medal-status-badge complete">✓ Podio definitivo</span>`
              : `<span class="medal-status-badge">${plural(ms.remaining, 'pelea pendiente', 'peleas pendientes')}</span>`;

            return `
              <article class="medal-div-card ${ms.isComplete ? 'is-complete' : ''}">
                <div class="medal-div-head ${div.gender === 'Femenil' ? 'femenil' : ''}">
                  <h3>${escapeHtml(div.name)}</h3>
                  ${statusBadge}
                </div>
                <div class="medal-div-body">
                  <ul class="medal-slot-list">${slotsHtml}</ul>
                  ${clinchedHtml}
                  ${notesHtml}
                  <div class="medal-div-footer">
                    <span>${divState.totalCompleted} / ${divState.totalBouts} combates</span>
                    <button type="button" class="medal-jump-btn" data-jump-division="${escapeHtml(div.id)}">Ver categoría →</button>
                  </div>
                </div>
              </article>
            `;
          })
          .join('');

        return `
          <div class="boxer-rama-heading ${rama === 'Femenil' ? 'femenil' : ''}">
            <span>Rama ${escapeHtml(rama)}</span>
            <span class="badge" style="background:rgba(255,255,255,0.2);color:#fff;">${plural(divs.length, 'categoría', 'categorías')}</span>
          </div>
          <div class="medallero-grid">${cardsHtml}</div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="card">
        <div class="section-header" style="margin-bottom:10px;">
          <div>
            <h2 class="section-title">Medallero por Categoría</h2>
            <p class="section-subtitle">Medallas confirmadas matemáticamente hasta el momento y lugares que se definen en el cierre del torneo.</p>
          </div>
        </div>
        <div class="medallero-summary-pills">
          <span class="medallero-summary-pill gold">🏆 ${closedDivs} / ${DATA.DIVISIONS.length} categorías cerradas</span>
          <span class="medallero-summary-pill green">✓ ${confirmedMedals} / ${totalMedals} medallas confirmadas</span>
          ${
            clinchedRangeCount > 0
              ? `<span class="medallero-summary-pill">🏅 ${plural(clinchedRangeCount, 'boxeador', 'boxeadores')} con medalla asegurada (color por definir)</span>`
              : ''
          }
        </div>
        <div class="filter-bar" style="margin-top:12px;margin-bottom:0;">
          <div class="filter-group">
            <input type="search" id="medallero-search-input" class="text-input" placeholder="Buscar categoría o boxeador..." value="${escapeHtml(state.medalleroSearch)}" />
            <select id="medallero-gender-select" class="select-input">
              <option value="ALL" ${state.medalleroGenderFilter === 'ALL' ? 'selected' : ''}>Todas las ramas</option>
              <option value="Femenil" ${state.medalleroGenderFilter === 'Femenil' ? 'selected' : ''}>Rama Femenil</option>
              <option value="Varonil" ${state.medalleroGenderFilter === 'Varonil' ? 'selected' : ''}>Rama Varonil</option>
            </select>
            <select id="medallero-status-select" class="select-input">
              <option value="ALL" ${state.medalleroStatusFilter === 'ALL' ? 'selected' : ''}>Todas las categorías</option>
              <option value="CLOSED" ${state.medalleroStatusFilter === 'CLOSED' ? 'selected' : ''}>Solo podios definitivos</option>
              <option value="OPEN" ${state.medalleroStatusFilter === 'OPEN' ? 'selected' : ''}>Con medallas por definir</option>
            </select>
            <span class="badge badge-slate">${plural(shownCount, 'categoría', 'categorías')}</span>
          </div>
        </div>
        <div class="footnote-box">
          <strong>¿Cómo se lee el Medallero?</strong>
          <ul class="footnote-list">
            <li><strong>Premiación oficial:</strong> En cada categoría se premia <strong>1.º Oro</strong>, <strong>2.º Plata</strong> y <strong>dos 3.º lugares de Bronce</strong> (3.º y 4.º en tabla). En categorías de 3 boxeadores se premian Oro, Plata y 1 Bronce.</li>
            <li><strong>✓ Confirmado:</strong> Ese lugar y color de medalla ya son matemáticamente definitivos, sin importar los resultados pendientes.</li>
            <li><strong>Medalla asegurada:</strong> El boxeador ya tiene garantizado subir al podio, pero su última pelea definirá el color de su medalla.</li>
          </ul>
        </div>
      </div>

      ${
        shownCount === 0
          ? `<div class="card"><p style="margin:0;color:var(--text-muted);">No se encontraron categorías o boxeadores con ese filtro.</p></div>`
          : sectionsHtml
      }
    `;
  }

  function renderBoutRowHtml(bout, division) {
    const redName = bout.red || 'Por definir';
    const blueName = bout.blue || 'Por definir';
    const redClass = bout.winnerSide === 'red' ? 'winner' : bout.winnerSide === 'blue' ? 'loser' : '';
    const blueClass = bout.winnerSide === 'blue' ? 'winner' : bout.winnerSide === 'red' ? 'loser' : '';
    const canEdit = state.adminMode && !bout.isBye && !bout.redMeta?.isPlaceholder && !bout.blueMeta?.isPlaceholder;

    let resultHtml = `<span class="badge badge-slate">Por pelear</span>`;
    if (bout.isBye) {
      resultHtml = bout.isCompleted
        ? `
          <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">
            <span class="badge badge-gold">Pase directo (BYE)</span>
          </div>
          <span style="font-size:0.78rem;font-weight:700;">${escapeHtml(bout.winnerName)} → Final</span>
        `
        : `
          <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">
            <span class="badge badge-gold">Pase directo (BYE)</span>
          </div>
          <span style="font-size:0.76rem;color:var(--text-muted);">Sin combate · Avanza a la Final</span>
        `;
    } else if (bout.isCompleted) {
      if (bout.isDoubleWalkover || bout.winnerSide === 'none') {
        const noWinLabel = bout.method === 'NC' ? 'No Contest' : 'Doble W.O.';
        resultHtml = `
          <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">
            <span class="badge badge-slate">${noWinLabel}</span>
            <span class="badge badge-slate">${escapeHtml(bout.method || 'DWO')}</span>
          </div>
          <span style="font-size:0.78rem;font-weight:700;color:var(--text-muted);">0 pts ambos</span>
        `;
      } else {
        const sideBadge =
          bout.winnerSide === 'red'
            ? '<span class="badge badge-red-corner">Ganó Roja</span>'
            : '<span class="badge badge-blue-corner">Ganó Azul</span>';
        resultHtml = `
          <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;">
            ${sideBadge}
            ${bout.method ? `<span class="badge badge-green">${escapeHtml(bout.method)}</span>` : ''}
          </div>
          <span style="font-size:0.78rem;font-weight:700;">${escapeHtml(bout.winnerName)}</span>
        `;
      }
    } else if (state.adminMode) {
      resultHtml = canEdit
        ? `<span class="badge badge-gold">✎ Capturar resultado</span>`
        : `<span class="badge badge-slate">Aún por definir</span>`;
    }

    const boutTitle = bout.phaseLabel ? bout.phaseLabel : `Pelea #${bout.number}`;
    const redSeed = bout.redMeta?.seedLabel
      ? `<small style="display:block;font-size:0.7rem;color:var(--text-muted);">${escapeHtml(bout.redMeta.seedLabel)}${bout.redMeta.confirmed === false ? ' (provisional)' : ''}</small>`
      : '';
    const blueSeed = bout.blueMeta?.seedLabel
      ? `<small style="display:block;font-size:0.7rem;color:var(--text-muted);">${escapeHtml(bout.blueMeta.seedLabel)}${bout.blueMeta.confirmed === false ? ' (provisional)' : ''}</small>`
      : '';

    return `
      <div class="bout-row ${canEdit ? 'admin-clickable' : ''}" ${canEdit ? `data-edit-bout="${escapeHtml(bout.id)}" data-edit-div="${escapeHtml(division.id)}"` : ''}>
        <div class="bout-num">
          <span>${escapeHtml(boutTitle)}</span>
          <span style="font-weight:600;opacity:0.75;">${escapeHtml(bout.session || '')}</span>
        </div>
        <div class="corner-box red ${redClass}">
          <div>
            ${redSeed}
            <span class="boxer-name ${bout.redMeta?.isPlaceholder ? 'placeholder' : ''}">${escapeHtml(redName)}</span>
          </div>
          <span class="state-tag">Roja</span>
        </div>
        <div class="vs-pill">VS</div>
        <div class="corner-box blue ${blueClass}">
          <div>
            ${blueSeed}
            <span class="boxer-name ${bout.blueMeta?.isPlaceholder ? 'placeholder' : ''}">${escapeHtml(blueName)}</span>
          </div>
          <span class="state-tag">Azul</span>
        </div>
        <div class="bout-result-col">${resultHtml}</div>
      </div>
    `;
  }

  function renderDayView(snapshot) {
    const DATA = state.tournamentData;
    const container = document.getElementById('view-dia');
    const selectedDay = snapshot.daySummaries.find((d) => d.id === state.selectedDayId) || snapshot.daySummaries[0];
    const daySnapshot = getSnapshot(selectedDay.id);

    const pillsHtml = snapshot.daySummaries
      .map(
        (d) => `
        <button type="button" class="day-pill ${d.id === selectedDay.id ? 'active' : ''}" data-select-day="${escapeHtml(d.id)}">
          <span class="dp-title">${escapeHtml(d.label)}</span>
          <span class="dp-sub">${d.completed} de ${d.total} peleas</span>
        </button>
      `
      )
      .join('');

    const availableSessions = [];
    for (const div of DATA.DIVISIONS) {
      for (const j of snapshot.divisionsState[div.id].jornadas) {
        if (j.dayId === selectedDay.id && j.session && !availableSessions.includes(j.session)) {
          availableSessions.push(j.session);
        }
      }
    }
    availableSessions.sort((a, b) => getSessionRank(a) - getSessionRank(b) || a.localeCompare(b));
    if (state.dayFilterSession !== 'ALL' && !availableSessions.includes(state.dayFilterSession)) {
      state.dayFilterSession = 'ALL';
    }
    const sessionOptionsHtml = availableSessions
      .map((s) => `<option value="${escapeHtml(s)}" ${state.dayFilterSession === s ? 'selected' : ''}>${escapeHtml(s)}</option>`)
      .join('');

    const activeDivGroups = [];
    for (const div of DATA.DIVISIONS) {
      if (state.dayFilterGender !== 'ALL' && div.gender !== state.dayFilterGender) continue;
      const divState = snapshot.divisionsState[div.id];
      for (const jornada of divState.jornadas) {
        if (jornada.dayId !== selectedDay.id) continue;
        if (state.dayFilterSession !== 'ALL' && jornada.session !== state.dayFilterSession) continue;

        const filteredBouts = jornada.bouts.filter((b) => {
          if (state.dayFilterStatus === 'COMPLETED') return b.isCompleted;
          if (state.dayFilterStatus === 'PENDING') return !b.isCompleted;
          return true;
        });

        if (filteredBouts.length > 0 || state.dayFilterStatus === 'ALL') {
          activeDivGroups.push({ division: div, jornada, bouts: filteredBouts });
        }
      }
    }

    // Order division groups in exact official ring order (Day 1: Men -> Women; Days 2-6: Women -> Men)
    const allDayNums = selectedDay.bouts.map((b) => Number(b.number));
    const dayHasGlobalOrder =
      allDayNums.length > 0 &&
      allDayNums.every((n) => Number.isFinite(n)) &&
      new Set(allDayNums).size === allDayNums.length;

    activeDivGroups.sort((a, b) => {
      const sessDiff = getSessionRank(a.jornada.session) - getSessionRank(b.jornada.session);
      if (sessDiff !== 0) return sessDiff;
      if (dayHasGlobalOrder) {
        const aMin = Math.min(...a.jornada.bouts.map((x) => Number(x.number)));
        const bMin = Math.min(...b.jornada.bouts.map((x) => Number(x.number)));
        if (Number.isFinite(aMin) && Number.isFinite(bMin) && aMin !== bMin) {
          return aMin - bMin;
        }
      }
      return 0;
    });

    const groupsHtml =
      activeDivGroups.length === 0
        ? `<div class="card"><p style="margin:0;color:var(--text-muted);">No hay combates que coincidan con los filtros seleccionados para este día.</p></div>`
        : activeDivGroups
            .map(
              ({ division, jornada, bouts }) => `
            <div class="bouts-group-card">
              <div class="bouts-group-head ${division.gender === 'Femenil' ? 'crimson' : ''}">
                <h3>${escapeHtml(division.name)} · ${escapeHtml(jornada.title)}</h3>
                <div style="display:flex;gap:8px;align-items:center;">
                  <span class="badge" style="background:rgba(255,255,255,0.2);color:#fff;">${jornada.completedCount}/${jornada.totalCount} completadas</span>
                  <button type="button" class="btn btn-sm btn-outline-light" data-jump-division="${escapeHtml(division.id)}">Ver tabla →</button>
                </div>
              </div>
              ${jornada.resting ? `<div class="resting-banner">Descansa en esta jornada (número impar de participantes): ${escapeHtml(jornada.resting)}</div>` : ''}
              <div class="bout-list">
                ${bouts.map((b) => renderBoutRowHtml(b, division)).join('')}
              </div>
            </div>
          `
            )
            .join('');

    const daySnapshotCardsHtml = activeDivGroups
      .map(({ division }) => {
        const divDayState = daySnapshot.divisionsState[division.id];
        const tablesHtml = division.groups
          .map((grp) => {
            const rows = divDayState.groupStandings[grp.id] || [];
            const completedGroupBouts = divDayState.jornadas
              .flatMap((j) => j.bouts)
              .filter((b) => b.group === grp.id && b.isCompleted);
            return `
              <div class="pos-group-block">
                ${division.groups.length > 1 ? `<div class="pos-group-title">${escapeHtml(grp.name)}</div>` : ''}
                <ul class="mini-leader-list">
                  ${rows
                    .map((r) => {
                      const rankClass = getRankBadgeClass(r.rank, division);
                      const boxerMarks = completedGroupBouts
                        .filter((b) => b.red === r.name || b.blue === r.name)
                        .map((b) => {
                          const opp = b.red === r.name ? b.blue : b.red;
                          if (b.isDoubleWalkover) {
                            return `<span class="pos-form-mark loss" title="J${b.jornadaNumber} vs ${escapeHtml(opp)} · ${escapeHtml(b.method || 'DWO')}">✕</span>`;
                          }
                          const won = b.winnerName === r.name;
                          const label = won ? 'Ganó' : 'Perdió';
                          const methodTxt = b.method ? ` (${b.method})` : '';
                          return `<span class="pos-form-mark ${won ? 'win' : 'loss'}" title="J${b.jornadaNumber} vs ${escapeHtml(opp)} · ${label}${escapeHtml(methodTxt)}">${won ? '✓' : '✕'}</span>`;
                        })
                        .join('');
                      return `
                        <li>
                          <div class="pos-row-left">
                            <span class="rank-chip ${rankClass}">${r.rank}${r.tied ? '*' : ''}</span>
                            <div class="pos-row-info">
                              <span class="pos-boxer-name">${escapeHtml(r.name)}</span>
                              <div class="pos-row-sub">
                                <span>${r.wins}G-${r.losses}P · ${r.played} ${r.played === 1 ? 'pelea' : 'peleas'}</span>
                                ${boxerMarks ? `<span class="pos-form-marks" aria-label="Resultados de peleas">${boxerMarks}</span>` : ''}
                              </div>
                            </div>
                          </div>
                          <div class="pos-row-right">
                            <span class="badge badge-slate pos-pts-badge">${r.points} pts</span>
                          </div>
                        </li>
                      `;
                    })
                    .join('')}
                </ul>
              </div>
            `;
          })
          .join('');

        return `
          <div class="div-mini-card" data-jump-division="${escapeHtml(division.id)}" data-jump-maxday="${escapeHtml(selectedDay.id)}">
            <div class="div-mini-head ${division.gender === 'Femenil' ? 'femenil' : ''}">
              <h3>${escapeHtml(division.name)}</h3>
              <span class="badge" style="background:rgba(255,255,255,0.2);color:#fff;">Al ${escapeHtml(selectedDay.shortLabel)}</span>
            </div>
            <div class="div-mini-body">${tablesHtml}</div>
          </div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="day-pills">${pillsHtml}</div>

      <div class="card">
        <div class="section-header">
          <div>
            <h2 class="section-title">${escapeHtml(selectedDay.label)} — ${escapeHtml(selectedDay.fullDate)}</h2>
            <p class="section-subtitle">${escapeHtml(selectedDay.program)} · ${selectedDay.completed} de ${selectedDay.total} peleas registradas</p>
          </div>
          <button type="button" id="toggle-day-snapshot-btn" class="btn btn-sm ${state.showDayStandingsSnapshot ? 'btn-primary' : 'btn-secondary'}">
            ${state.showDayStandingsSnapshot ? 'Ocultar posiciones al cierre del día' : 'Ver cómo quedaron las tablas este día'}
          </button>
        </div>

        <div class="filter-bar">
          <div class="filter-group">
            <label for="day-gender-filter" style="font-size:0.82rem;font-weight:700;">Rama:</label>
            <select id="day-gender-filter" class="select-input">
              <option value="ALL" ${state.dayFilterGender === 'ALL' ? 'selected' : ''}>Todas (Femenil y Varonil)</option>
              <option value="Femenil" ${state.dayFilterGender === 'Femenil' ? 'selected' : ''}>Femenil</option>
              <option value="Varonil" ${state.dayFilterGender === 'Varonil' ? 'selected' : ''}>Varonil</option>
            </select>

            <label for="day-session-filter" style="font-size:0.82rem;font-weight:700;">Sesión:</label>
            <select id="day-session-filter" class="select-input">
              <option value="ALL" ${state.dayFilterSession === 'ALL' ? 'selected' : ''}>Todas</option>
              ${sessionOptionsHtml}
            </select>

            <label for="day-status-filter" style="font-size:0.82rem;font-weight:700;">Estado:</label>
            <select id="day-status-filter" class="select-input">
              <option value="ALL" ${state.dayFilterStatus === 'ALL' ? 'selected' : ''}>Todas las peleas</option>
              <option value="PENDING" ${state.dayFilterStatus === 'PENDING' ? 'selected' : ''}>Por pelear</option>
              <option value="COMPLETED" ${state.dayFilterStatus === 'COMPLETED' ? 'selected' : ''}>Ya terminadas</option>
            </select>
          </div>
        </div>
      </div>

      ${
        state.showDayStandingsSnapshot && activeDivGroups.length > 0
          ? `
        <div class="card">
          <div class="section-header">
            <div>
              <h3 class="section-title">Así van quedando al cierre del ${escapeHtml(selectedDay.label)}</h3>
              <p class="section-subtitle">Puntos y peleas acumuladas hasta este día (G = Ganadas, P = Perdidas).</p>
            </div>
          </div>
          <div class="division-summary-grid">${daySnapshotCardsHtml}</div>
        </div>
      `
          : ''
      }

      ${groupsHtml}

      <div class="footnote-box">
        <strong>Guía rápida para entender los resultados del día:</strong>
        <ul class="footnote-list">
          <li><strong>Esquina Roja vs Esquina Azul:</strong> Color asignado a cada boxeador en el ring.</li>
          <li><strong>DU (5-0):</strong> Decisión Unánime (los 5 jueces vieron ganar al mismo boxeador).</li>
          <li><strong>DM (4-0) / DD (4-1) / DD (3-2):</strong> Decisión Mayoritaria o Dividida (ganó por mayoría de jueces).</li>
          <li><strong>KO / TKO / RSC / ABD / DQ:</strong> Pelea ganada antes de terminar los rounds. <strong>W.O.:</strong> Ganó porque el rival no se presentó. <strong>DWO:</strong> Doble W.O. (ninguno se presentó, 0 pts ambos). <strong>NC:</strong> No Contest (sin decisión, 0 pts ambos).</li>
        </ul>
      </div>
    `;
  }

  function renderStandingsTableHtml(title, rows, division) {
    const pointsFreq = new Map();
    for (const r of rows) {
      if (r.played > 0) {
        pointsFreq.set(r.points, (pointsFreq.get(r.points) || 0) + 1);
      }
    }

    const rowsHtml = rows
      .map((r) => {
        const rankClass = getRankBadgeClass(r.rank, division);
        const hasPointsTie = r.played > 0 && (pointsFreq.get(r.points) || 0) > 1;
        return `
          <tr>
            <td><span class="rank-chip ${rankClass}">${r.rank}${r.tied ? '*' : ''}</span></td>
            <td class="align-left"><strong>${escapeHtml(r.name)}</strong></td>
            <td><span class="badge badge-slate">${escapeHtml(r.state)}</span></td>
            <td>${r.played}</td>
            <td>${r.wins}</td>
            <td>${r.losses}</td>
            <td class="pts-col">${r.points}</td>
            <td class="align-left">${renderDecisionTagsHtml(r, { showCardDiff: hasPointsTie })}</td>
          </tr>
        `;
      })
      .join('');

    return `
      <div class="card">
        <div class="table-responsive">
          <table class="standings-table">
            <thead>
              <tr>
                <th colspan="7" class="group-banner-main">${escapeHtml(title)}</th>
                <th class="group-banner-tie">DESEMPATE (WORLD BOXING)</th>
              </tr>
              <tr>
                <th>Lugar</th>
                <th class="align-left">Boxeador</th>
                <th>Estado</th>
                <th title="Total de peleas jugadas">Peleas</th>
                <th>Ganadas</th>
                <th>Perdidas</th>
                <th>Puntos</th>
                <th class="align-left" title="Victorias por tipo de decisión oficial (World Boxing)">Decisiones</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        <div class="footnote-box">
          <strong>¿Cómo se ordena esta tabla?</strong>
          <ul class="footnote-list">
            <li><strong>Puntos:</strong> 3 puntos por cada pelea ganada · 0 puntos si pierde.</li>
            <li><strong>* (Asterisco):</strong> Significa que esos boxeadores están empatados en el mismo lugar.</li>
            <li><strong>Medallas:</strong> 1.º Oro, 2.º Plata y dos 3.º lugares (3.º y 4.º en tabla = Bronce; en categorías de grupos se define en Semifinales y Gran Final).</li>
            <li><strong>Desempates:</strong> Mientras la categoría sigue en curso, quienes tengan los mismos puntos aparecen empatados (<code>*</code>). Al concluir todas las peleas del grupo, se aplican los criterios oficiales: 1.º Quien ganó la pelea entre ambos · 2.º Más peleas por detención (KO / RSC / ABD / DQ / TKO; W.O. no cuenta) · 3.º Más decisiones unánimes (DU 5-0) · 4.º Más DM 4-0 / DD 4-1 sobre DD 3-2 · 5.º Mejor diferencia de tarjetas.</li>
          </ul>
        </div>
      </div>
    `;
  }

  function renderRoundRobinMatrix(group, divState) {
    const DATA = state.tournamentData;
    const boxers = group.boxers;
    const allGroupBouts = divState.jornadas
      .flatMap((j) => j.bouts)
      .filter((b) => b.group === group.id);

    const cellLookup = new Map();
    for (const b of allGroupBouts) {
      if (!b.red || !b.blue) continue;
      const keyAB = `${b.red}__${b.blue}`;
      const keyBA = `${b.blue}__${b.red}`;
      if (b.isCompleted) {
        if (b.isDoubleWalkover || b.winnerSide === 'none') {
          const shortM = formatShortMethod(b.method || 'DWO');
          cellLookup.set(keyAB, { won: false, method: shortM });
          cellLookup.set(keyBA, { won: false, method: shortM });
        } else {
          const redWon = b.winnerSide === 'red';
          const shortM = formatShortMethod(b.method);
          cellLookup.set(keyAB, { won: redWon, method: shortM });
          cellLookup.set(keyBA, { won: !redWon, method: shortM });
        }
      } else {
        const dayObj = DATA.COMPETITION_DAYS.find((d) => d.id === b.dayId);
        const shortDay = dayObj ? dayObj.shortLabel : '';
        const hour = /\d{1,2}:\d{2}/.test(b.session || '') ? b.session.replace(/\s*hrs?/i, '') : '';
        cellLookup.set(keyAB, { pending: true, day: shortDay, hour });
        cellLookup.set(keyBA, { pending: true, day: shortDay, hour });
      }
    }

    const formatHeaderName = (full) => {
      const parts = full.trim().split(/\s+/);
      if (parts.length <= 1) return `<span>${escapeHtml(full)}</span>`;
      return `<span>${escapeHtml(parts[0])}</span><small>${escapeHtml(parts[parts.length - 1])}</small>`;
    };

    const headerCols = boxers.map((b) => `<th class="matrix-col-head">${formatHeaderName(b.name)}</th>`).join('');
    const bodyRows = boxers
      .map((rowBoxer) => {
        const tds = boxers
          .map((colBoxer) => {
            if (rowBoxer.name === colBoxer.name) return `<td class="matrix-diag"><span>•</span></td>`;
            const info = cellLookup.get(`${rowBoxer.name}__${colBoxer.name}`);
            if (!info) return `<td class="matrix-empty">—</td>`;
            if (info.pending) {
              return `
                <td>
                  <div class="matrix-chip pending">
                    <span>${escapeHtml(info.day)}</span>
                    ${info.hour ? `<small>${escapeHtml(info.hour)}</small>` : ''}
                  </div>
                </td>
              `;
            }
            return `
              <td>
                <div class="matrix-chip ${info.won ? 'win' : 'loss'}">
                  <span>${info.won ? '✓' : '✕'} ${escapeHtml(info.method || (info.won ? 'Ganó' : 'Perdió'))}</span>
                </div>
              </td>
            `;
          })
          .join('');
        return `
          <tr>
            <th class="matrix-sticky-col">${escapeHtml(rowBoxer.name)}</th>
            ${tds}
          </tr>
        `;
      })
      .join('');

    return `
      <div class="card">
        <div class="section-header">
          <div>
            <h3 class="section-title">Tabla de Cruces (Todos contra Todos) · ${escapeHtml(group.name)}</h3>
            <p class="section-subtitle">Cruza la fila de un boxeador con la columna de su rival para ver cómo quedaron o qué día pelean.</p>
          </div>
          <div class="matrix-legend">
            <span class="matrix-chip win">✓ Ganó</span>
            <span class="matrix-chip loss">✕ Perdió</span>
            <span class="matrix-chip pending">Fecha = Por pelear</span>
          </div>
        </div>
        <div class="table-responsive matrix-scroll">
          <table class="matrix-table">
            <thead>
              <tr>
                <th class="matrix-sticky-col matrix-corner-head">Boxeador</th>
                ${headerCols}
              </tr>
            </thead>
            <tbody>${bodyRows}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderPlayoffBracket(division, divState) {
    const sf1 = divState.resolvedBoutsById[`${division.id}-SF1`];
    const sf2 = divState.resolvedBoutsById[`${division.id}-SF2`];
    const finalBout = divState.resolvedBoutsById[`${division.id}-FINAL`];

    const renderPlayoffCard = (bout, extraClass = '') => {
      if (!bout) return '';
      const canEdit = state.adminMode && !bout.isBye && !bout.redMeta?.isPlaceholder && !bout.blueMeta?.isPlaceholder;
      const headStatus = bout.isBye
        ? bout.isCompleted
          ? 'Pase directo (BYE)'
          : 'Sin combate · BYE'
        : bout.isCompleted
        ? bout.method || 'Finalizada'
        : 'Programada';
      return `
        <div class="playoff-card ${extraClass}">
          <div class="playoff-card-head">
            <span>${escapeHtml(bout.phaseLabel)}</span>
            <span>${escapeHtml(headStatus)}</span>
          </div>
          <div class="playoff-card-body">
            <div class="corner-box red ${bout.winnerSide === 'red' ? 'winner' : bout.winnerSide === 'blue' ? 'loser' : ''}">
              <div>
                ${!bout.redMeta?.isPlaceholder && bout.redMeta?.seedLabel ? `<small style="display:block;font-size:0.7rem;color:var(--text-muted);">${escapeHtml(bout.redMeta.seedLabel)}${bout.redMeta.confirmed === false ? ' (provisional)' : ''}</small>` : ''}
                <span class="boxer-name ${bout.redMeta?.isPlaceholder ? 'placeholder' : ''}">${escapeHtml(bout.red)}</span>
              </div>
              <span class="state-tag">${bout.redMeta?.isByeSlot ? 'BYE' : 'Roja'}</span>
            </div>
            <div class="corner-box blue ${bout.winnerSide === 'blue' ? 'winner' : bout.winnerSide === 'red' ? 'loser' : ''}">
              <div>
                ${!bout.blueMeta?.isPlaceholder && bout.blueMeta?.seedLabel ? `<small style="display:block;font-size:0.7rem;color:var(--text-muted);">${escapeHtml(bout.blueMeta.seedLabel)}${bout.blueMeta.confirmed === false ? ' (provisional)' : ''}</small>` : ''}
                <span class="boxer-name ${bout.blueMeta?.isPlaceholder ? 'placeholder' : ''}">${escapeHtml(bout.blue)}</span>
              </div>
              <span class="state-tag">${bout.blueMeta?.isByeSlot ? 'BYE' : 'Azul'}</span>
            </div>
            ${
              canEdit
                ? `<button type="button" class="btn btn-sm btn-primary" data-edit-bout="${escapeHtml(bout.id)}" data-edit-div="${escapeHtml(division.id)}">✎ Registrar resultado</button>`
                : ''
            }
          </div>
        </div>
      `;
    };

    const byeNotes = [sf1, sf2, finalBout]
      .filter((b) => b && b.isBye && b.byeNote)
      .map((b) => `<li><strong>${escapeHtml(b.phaseLabel)}:</strong> ${escapeHtml(b.byeNote)}</li>`)
      .join('');

    return `
      <div class="card">
        <div class="section-header">
          <div>
            <h3 class="section-title">Fase Final · Semifinales y Gran Final</h3>
            <p class="section-subtitle">Los clasificados de cada grupo disputan la fase final rumbo a la Gran Final del jueves 17.</p>
          </div>
        </div>
        <div class="playoff-grid">
          ${renderPlayoffCard(sf1)}
          ${renderPlayoffCard(sf2)}
          ${renderPlayoffCard(finalBout, 'final')}
        </div>
        ${
          byeNotes
            ? `<div class="footnote-box" style="margin-top:12px;"><strong>Nota oficial de la llave:</strong><ul class="footnote-list">${byeNotes}</ul></div>`
            : ''
        }
      </div>
    `;
  }

  function renderDivisionView() {
    const DATA = state.tournamentData;
    const container = document.getElementById('view-categorias');

    const visibleDivisions = DATA.DIVISIONS.filter(
      (d) => state.divisionGenderFilter === 'ALL' || d.gender === state.divisionGenderFilter
    );
    const division =
      visibleDivisions.find((d) => d.id === state.selectedDivisionId) ||
      visibleDivisions[0] ||
      DATA.DIVISIONS[0];
    state.selectedDivisionId = division.id;

    const currentIdx = visibleDivisions.findIndex((d) => d.id === division.id);
    const prevDiv = currentIdx > 0 ? visibleDivisions[currentIdx - 1] : null;
    const nextDiv = currentIdx >= 0 && currentIdx < visibleDivisions.length - 1 ? visibleDivisions[currentIdx + 1] : null;

    const divSnapshot = getSnapshot();
    const divState = divSnapshot.divisionsState[division.id];

    const buildDivisionOptions = () => {
      if (state.divisionGenderFilter !== 'ALL') {
        return visibleDivisions
          .map(
            (d) =>
              `<option value="${escapeHtml(d.id)}" ${d.id === division.id ? 'selected' : ''}>${escapeHtml(d.name)} (${plural(d.boxerCount, 'boxeador', 'boxeadores')})</option>`
          )
          .join('');
      }
      const fem = DATA.DIVISIONS.filter((d) => d.gender === 'Femenil');
      const varo = DATA.DIVISIONS.filter((d) => d.gender === 'Varonil');
      const optList = (arr) =>
        arr
          .map(
            (d) =>
              `<option value="${escapeHtml(d.id)}" ${d.id === division.id ? 'selected' : ''}>${escapeHtml(d.name)} (${plural(d.boxerCount, 'boxeador', 'boxeadores')})</option>`
          )
          .join('');
      return `
        <optgroup label="Rama Femenil (${fem.length})">${optList(fem)}</optgroup>
        <optgroup label="Rama Varonil (${varo.length})">${optList(varo)}</optgroup>
      `;
    };

    const tablesHtml = division.groups
      .map((grp) => renderStandingsTableHtml(`${grp.name} · ${division.divisionTitle}`, divState.groupStandings[grp.id] || [], division))
      .join('');

    const matricesHtml = division.groups.map((grp) => renderRoundRobinMatrix(grp, divState)).join('');

    const jornadasHtml = divState.jornadas
      .map(
        (j) => `
        <div class="bouts-group-card">
          <div class="bouts-group-head ${division.gender === 'Femenil' ? 'crimson' : ''}">
            <h3>${escapeHtml(j.title)}</h3>
            <span class="badge" style="background:rgba(255,255,255,0.2);color:#fff;">${j.completedCount}/${j.totalCount} peleas</span>
          </div>
          ${j.resting ? `<div class="resting-banner">Descansa en esta jornada (número impar de participantes): ${escapeHtml(j.resting)}</div>` : ''}
          <div class="bout-list">
            ${j.bouts.map((b) => renderBoutRowHtml(b, division)).join('')}
          </div>
        </div>
      `
      )
      .join('');

    container.innerHTML = `
      <div class="card">
        <div class="division-picker-bar">
          <div class="division-picker-controls">
            <div class="picker-field">
              <label for="division-gender-select">Rama</label>
              <select id="division-gender-select" class="select-input">
                <option value="ALL" ${state.divisionGenderFilter === 'ALL' ? 'selected' : ''}>Todas (${DATA.DIVISIONS.length})</option>
                <option value="Femenil" ${state.divisionGenderFilter === 'Femenil' ? 'selected' : ''}>Femenil</option>
                <option value="Varonil" ${state.divisionGenderFilter === 'Varonil' ? 'selected' : ''}>Varonil</option>
              </select>
            </div>
            <div class="picker-field picker-field-grow">
              <label for="division-select">División de peso</label>
              <select id="division-select" class="select-input">
                ${buildDivisionOptions()}
              </select>
            </div>
          </div>
          <div class="division-picker-nav">
            <button type="button" class="btn btn-sm btn-secondary" ${prevDiv ? `data-select-division="${escapeHtml(prevDiv.id)}"` : 'disabled'}>← Anterior</button>
            <button type="button" class="btn btn-sm btn-secondary" ${nextDiv ? `data-select-division="${escapeHtml(nextDiv.id)}"` : 'disabled'}>Siguiente →</button>
          </div>
        </div>

        <div class="section-header" style="margin-bottom:0;">
          <div>
            <h2 class="section-title">${escapeHtml(division.divisionTitle)}</h2>
            <p class="section-subtitle">
              ${[
                `Sistema: <strong>${escapeHtml(division.system)}</strong>`,
                plural(division.boxerCount, 'boxeador', 'boxeadores'),
                `${plural(division.totalBouts, 'combate', 'combates')}${division.boutsPerAthlete ? ` (${escapeHtml(division.boutsPerAthlete)})` : ''}`,
                division.combatDaysSummary ? `Días de pelea: ${escapeHtml(division.combatDaysSummary)}` : '',
                division.restDaysSummary ? `Descanso: ${escapeHtml(division.restDaysSummary)}` : ''
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <span class="badge badge-navy">${divState.totalCompleted} / ${divState.totalBouts} completados</span>
        </div>
      </div>

      ${tablesHtml}
      ${division.format === 'groups-playoff' ? renderPlayoffBracket(division, divState) : ''}
      ${matricesHtml}
      <div class="section-header" style="margin-top:8px;">
        <h3 class="section-title">Calendario Completo de Jornadas</h3>
      </div>
      ${jornadasHtml}
    `;
  }

  function renderScheduleView(snapshot) {
    const DATA = state.tournamentData;
    const container = document.getElementById('view-horarios');
    const q = stripAccents(state.scheduleSearch.trim());

    const allSessionLabels = [];
    for (const d of snapshot.daySummaries) {
      for (const b of d.bouts) {
        const s = b.session || 'Función única';
        if (!allSessionLabels.includes(s)) allSessionLabels.push(s);
      }
    }
    allSessionLabels.sort((a, b) => getSessionRank(a) - getSessionRank(b) || a.localeCompare(b));
    if (state.scheduleSessionFilter !== 'ALL' && !allSessionLabels.includes(state.scheduleSessionFilter)) {
      state.scheduleSessionFilter = 'ALL';
    }

    const sessionIcon = (s) => {
      const norm = stripAccents(s);
      if (norm.includes('12:00')) return '🕛 Sesión 1 · 12:00 hrs';
      if (norm.includes('13:00')) return '🕐 Función Única · 13:00 hrs';
      if (norm.includes('15:00')) return '🕒 Función Única · 15:00 hrs';
      if (norm.includes('17:00')) return '🕔 Sesión 2 · 17:00 hrs';
      if (norm.includes('semifinal')) return '🥊 Semifinales';
      if (norm.includes('final')) return '🏆 Gran Final';
      return `🥊 ${s}`;
    };

    const isSunday = (day) => stripAccents(`${day.label} ${day.fullDate}`).includes('domingo');

    let totalMatches = 0;
    const daysBlocksHtml = snapshot.daySummaries
      .filter((day) => state.scheduleDayFilter === 'ALL' || day.id === state.scheduleDayFilter)
      .map((day) => {
        const matchingBouts = day.bouts.filter((b) => {
          const sess = b.session || 'Función única';
          if (state.scheduleSessionFilter !== 'ALL' && sess !== state.scheduleSessionFilter) return false;
          if (state.scheduleGenderFilter !== 'ALL' && b.gender !== state.scheduleGenderFilter) return false;
          if (!q) return true;
          return (
            stripAccents(b.red || '').includes(q) ||
            stripAccents(b.blue || '').includes(q) ||
            stripAccents(b.divisionName || '').includes(q) ||
            stripAccents(b.divisionShort || '').includes(q)
          );
        });

        if (matchingBouts.length === 0) return '';
        totalMatches += matchingBouts.length;

        const sessionsMap = new Map();
        for (const b of matchingBouts) {
          const sess = b.session || 'Función única';
          if (!sessionsMap.has(sess)) sessionsMap.set(sess, []);
          sessionsMap.get(sess).push(b);
        }

        const orderedSessions = Array.from(sessionsMap.keys()).sort((a, b) => getSessionRank(a) - getSessionRank(b));
        const dayScheduleHint =
          day.dayNumber === 1
            ? 'Dos sesiones: 12:00 hrs y 17:00 hrs · Orden oficial del sorteo (Varonil primero, Femenil después)'
            : isSunday(day)
            ? 'Función única: 15:00 hrs · Femenil primero, Varonil después'
            : orderedSessions.length === 1 && /13:00/.test(orderedSessions[0])
            ? 'Gran Cierre · Función única: 13:00 hrs · Categorías intercaladas (Femenil / Varonil)'
            : orderedSessions.length === 1 && /15:00/.test(orderedSessions[0])
            ? 'Función única: 15:00 hrs · Categorías intercaladas (Femenil / Varonil)'
            : orderedSessions.some((s) => /12:00|17:00/.test(s))
            ? 'Dos sesiones: 12:00 hrs y 17:00 hrs · Femenil primero, Varonil después'
            : day.program || 'Horario oficial de la jornada';

        const sessionsHtml = orderedSessions
          .map((sess) => {
            const list = sessionsMap.get(sess);
            const rowsHtml = list
              .map((b) => {
                const redName = b.red || 'Por definir';
                const blueName = b.blue || 'Por definir';
                const redClass = b.winnerSide === 'red' ? 'winner' : b.winnerSide === 'blue' ? 'loser' : '';
                const blueClass = b.winnerSide === 'blue' ? 'winner' : b.winnerSide === 'red' ? 'loser' : '';
                const canEdit = state.adminMode && !b.isBye && !b.redMeta?.isPlaceholder && !b.blueMeta?.isPlaceholder;
                const boutLabel = b.phaseLabel ? b.phaseLabel : `Pelea #${b.number}`;

                let statusHtml = `<span class="badge badge-slate">Por pelear</span>`;
                if (b.isBye) {
                  statusHtml = `<span class="badge badge-gold">Pase directo (BYE)</span>`;
                } else if (b.isCompleted) {
                  if (b.isDoubleWalkover || b.winnerSide === 'none') {
                    const noWinLabel = b.method === 'NC' ? 'No Contest' : 'Doble W.O.';
                    statusHtml = `
                      <span class="badge badge-slate">${noWinLabel}</span>
                      <span class="badge badge-slate">${escapeHtml(formatShortMethod(b.method || 'DWO'))}</span>
                    `;
                  } else {
                    statusHtml = `
                      <span class="badge ${b.winnerSide === 'red' ? 'badge-red-corner' : 'badge-blue-corner'}">${b.winnerSide === 'red' ? 'Ganó Roja' : 'Ganó Azul'}</span>
                      ${b.method ? `<span class="badge badge-green">${escapeHtml(formatShortMethod(b.method))}</span>` : ''}
                    `;
                  }
                } else if (canEdit) {
                  statusHtml = `<span class="badge badge-gold">✎ Capturar</span>`;
                }

                return `
                  <div class="schedule-bout-row ${canEdit ? 'admin-clickable' : ''}" ${canEdit ? `data-edit-bout="${escapeHtml(b.id)}" data-edit-div="${escapeHtml(b.divisionId)}"` : ''}>
                    <div class="schedule-meta-col">
                      <button type="button" class="badge ${b.gender === 'Femenil' ? 'badge-crimson' : 'badge-navy'} schedule-div-btn" data-jump-division="${escapeHtml(b.divisionId)}">${escapeHtml(b.divisionShort)}</button>
                      <span class="schedule-bout-num">${escapeHtml(boutLabel)}</span>
                    </div>
                    <div class="schedule-matchup">
                      <div class="corner-box red ${redClass}">
                        <span class="boxer-name ${b.redMeta?.isPlaceholder ? 'placeholder' : ''}">${escapeHtml(redName)}</span>
                        <span class="state-tag">Roja</span>
                      </div>
                      <span class="vs-pill">VS</span>
                      <div class="corner-box blue ${blueClass}">
                        <span class="boxer-name ${b.blueMeta?.isPlaceholder ? 'placeholder' : ''}">${escapeHtml(blueName)}</span>
                        <span class="state-tag">Azul</span>
                      </div>
                    </div>
                    <div class="schedule-status-col">${statusHtml}</div>
                  </div>
                `;
              })
              .join('');

            return `
              <div class="schedule-session-block">
                <div class="schedule-session-head">
                  <strong>${escapeHtml(sessionIcon(sess))}</strong>
                  <span class="badge badge-slate">${plural(list.length, 'pelea', 'peleas')}</span>
                </div>
                <div class="bout-list">${rowsHtml}</div>
              </div>
            `;
          })
          .join('');

        return `
          <div class="bouts-group-card">
            <div class="bouts-group-head">
              <div>
                <h3>${escapeHtml(day.label)} · ${escapeHtml(day.fullDate.replace(/Diciembre/g, 'diciembre'))}</h3>
                <div style="font-size:0.76rem;opacity:0.86;margin-top:2px;">${escapeHtml(dayScheduleHint)}</div>
              </div>
              <span class="badge" style="background:rgba(255,255,255,0.2);color:#fff;">${plural(matchingBouts.length, 'pelea', 'peleas')}</span>
            </div>
            ${sessionsHtml}
          </div>
        `;
      })
      .join('');

    const dayOptionsHtml = snapshot.daySummaries
      .map(
        (d) => `<option value="${escapeHtml(d.id)}" ${state.scheduleDayFilter === d.id ? 'selected' : ''}>${escapeHtml(d.label)}</option>`
      )
      .join('');

    const sessionOptionsHtml = allSessionLabels
      .map(
        (s) => `<option value="${escapeHtml(s)}" ${state.scheduleSessionFilter === s ? 'selected' : ''}>${escapeHtml(s)}</option>`
      )
      .join('');

    container.innerHTML = `
      <div class="card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Horarios y Programa de Peleas</h2>
            <p class="section-subtitle">Consulta qué día y a qué hora sube cada boxeador al ring. Sábado 12 con dos sesiones (12:00 y 17:00 hrs); domingo 13 al miércoles 16 en función única a las 15:00 hrs; jueves 17 (Gran Cierre) en función única a las 13:00 hrs.</p>
          </div>
        </div>
        <div class="filter-bar" style="margin-bottom:0;">
          <div class="filter-group">
            <input type="search" id="schedule-search-input" class="text-input" placeholder="Buscar boxeador o categoría..." value="${escapeHtml(state.scheduleSearch)}" />
            <select id="schedule-day-select" class="select-input">
              <option value="ALL" ${state.scheduleDayFilter === 'ALL' ? 'selected' : ''}>Todos los días (${snapshot.daySummaries.length})</option>
              ${dayOptionsHtml}
            </select>
            <select id="schedule-session-select" class="select-input">
              <option value="ALL" ${state.scheduleSessionFilter === 'ALL' ? 'selected' : ''}>Todos los horarios</option>
              ${sessionOptionsHtml}
            </select>
            <select id="schedule-gender-select" class="select-input">
              <option value="ALL" ${state.scheduleGenderFilter === 'ALL' ? 'selected' : ''}>Todas las ramas</option>
              <option value="Femenil" ${state.scheduleGenderFilter === 'Femenil' ? 'selected' : ''}>Femenil</option>
              <option value="Varonil" ${state.scheduleGenderFilter === 'Varonil' ? 'selected' : ''}>Varonil</option>
            </select>
            <span class="badge badge-slate">${plural(totalMatches, 'pelea', 'peleas')}</span>
          </div>
        </div>
        <div class="footnote-box">
          <strong>Sobre los horarios y el orden de función:</strong>
          <ul class="footnote-list">
            <li><strong>Sábado 12 de diciembre:</strong> Dos sesiones — <strong>12:00 hrs</strong> (Sesión 1) y <strong>17:00 hrs</strong> (Sesión 2), Varonil primero y Femenil después.</li>
            <li><strong>Domingo 13 de diciembre:</strong> Función única a las <strong>15:00 hrs</strong> (Femenil primero, Varonil después).</li>
            <li><strong>Lunes 14 al miércoles 16 de diciembre:</strong> Función única a las <strong>15:00 hrs</strong> con categorías intercaladas (Femenil / Varonil).</li>
            <li><strong>Jueves 17 de diciembre (Gran Cierre):</strong> Función única a las <strong>13:00 hrs</strong> con categorías intercaladas (Femenil / Varonil).</li>
          </ul>
        </div>
      </div>

      ${
        totalMatches === 0
          ? `<div class="card"><p style="margin:0;color:var(--text-muted);">No hay peleas que coincidan con esa búsqueda o filtro.</p></div>`
          : daysBlocksHtml
      }
    `;
  }

  function renderAthletesView(snapshot) {
    const DATA = state.tournamentData;
    const container = document.getElementById('view-atletas');
    const q = stripAccents(state.athleteSearch.trim());

    const divisionOptionsHtml = DATA.DIVISIONS.filter(
      (d) => state.athleteGenderFilter === 'ALL' || d.gender === state.athleteGenderFilter
    )
      .map(
        (d) =>
          `<option value="${escapeHtml(d.id)}" ${state.athleteDivisionFilter === d.id ? 'selected' : ''}>${escapeHtml(d.name)}</option>`
      )
      .join('');

    const renderGroupBlock = (div, grp, divState) => {
      const standings = divState.groupStandings[grp.id] || [];
      const filteredBoxers = standings.filter((row) => {
        if (!q) return true;
        return stripAccents(row.name).includes(q) || stripAccents(div.name).includes(q);
      });
      if (filteredBoxers.length === 0) return { html: '', count: 0 };

      const cardsHtml = filteredBoxers
        .map((a) => {
          const rankClass = getRankBadgeClass(a.rank, div);
          const bouts = divState.jornadas.flatMap((j) =>
            j.bouts
              .filter((b) => b.red === a.name || b.blue === a.name)
              .map((b) => ({
                ...b,
                dayLabel: DATA.COMPETITION_DAYS.find((d) => d.id === b.dayId)?.shortLabel || b.dayId
              }))
          );

          const boutsHtml = bouts
            .map((b) => {
              const isRed = b.red === a.name;
              const opp = isRed ? b.blue : b.red;
              const sessionShort = b.session ? ` · ${b.session}` : '';
              let statusBadge = `<span class="badge badge-slate">${escapeHtml(b.dayLabel)}${escapeHtml(sessionShort)}</span>`;
              if (b.isBye) {
                statusBadge = `<span class="badge badge-gold">Pase directo · Final</span>`;
              } else if (b.isCompleted) {
                if (b.isDoubleWalkover || b.winnerSide === 'none') {
                  const noWinText = b.method === 'NC' ? 'No Contest · NC' : 'Doble W.O. · DWO';
                  statusBadge = `<span class="badge badge-slate">${noWinText}</span>`;
                } else {
                  const won = b.winnerName === a.name;
                  const methodSuffix = b.method ? ` · ${formatShortMethod(b.method)}` : '';
                  statusBadge = `<span class="badge ${won ? 'badge-green' : 'badge-slate'}">${won ? 'Ganó' : 'Perdió'}${escapeHtml(methodSuffix)}</span>`;
                }
              }
              return `
                <li>
                  <span class="athlete-bout-opp">
                    <span class="badge ${isRed ? 'badge-red-corner' : 'badge-blue-corner'}">${isRed ? 'Roja' : 'Azul'}</span>
                    <span class="athlete-opp-name">${b.isBye ? escapeHtml(opp) : `vs ${escapeHtml(opp)}`}</span>
                  </span>
                  ${statusBadge}
                </li>
              `;
            })
            .join('');

          return `
            <div class="athlete-card">
              <div class="athlete-card-head">
                <div class="pos-row-left">
                  <span class="rank-chip ${rankClass}">${a.rank}${a.tied ? '*' : ''}</span>
                  <div class="pos-row-info">
                    <strong class="athlete-name">${escapeHtml(a.name)}</strong>
                    <span class="pos-row-sub">${a.wins}G-${a.losses}P · ${plural(a.played, 'pelea', 'peleas')}</span>
                  </div>
                </div>
                <span class="badge badge-slate">${a.points} pts</span>
              </div>
              <ul class="athlete-bouts-mini">${boutsHtml}</ul>
            </div>
          `;
        })
        .join('');

      const groupTitle = div.groups.length > 1 ? `${div.name} · ${grp.name}` : div.name;
      return {
        count: filteredBoxers.length,
        html: `
          <div class="bouts-group-card">
            <div class="bouts-group-head ${div.gender === 'Femenil' ? 'crimson' : ''}">
              <div>
                <h3>${escapeHtml(groupTitle)}</h3>
                <div style="font-size:0.76rem;opacity:0.86;margin-top:2px;">${escapeHtml(div.system)} · ${plural(filteredBoxers.length, 'boxeador', 'boxeadores')}</div>
              </div>
              <button type="button" class="btn btn-sm btn-outline-light" data-jump-division="${escapeHtml(div.id)}">Ver tabla →</button>
            </div>
            <div class="athlete-grid">${cardsHtml}</div>
          </div>
        `
      };
    };

    let totalShown = 0;
    const sectionsHtml = ['Femenil', 'Varonil']
      .filter((rama) => state.athleteGenderFilter === 'ALL' || state.athleteGenderFilter === rama)
      .map((rama) => {
        const divs = DATA.DIVISIONS.filter(
          (d) => d.gender === rama && (state.athleteDivisionFilter === 'ALL' || state.athleteDivisionFilter === d.id)
        );
        let ramaCount = 0;
        const blocks = [];
        for (const div of divs) {
          const divState = snapshot.divisionsState[div.id];
          for (const grp of div.groups) {
            const res = renderGroupBlock(div, grp, divState);
            if (res.count > 0) {
              ramaCount += res.count;
              blocks.push(res.html);
            }
          }
        }
        if (ramaCount === 0) return '';
        totalShown += ramaCount;
        return `
          <div class="rama-section-block">
            <div class="rama-section-head">
              <h3>Rama ${escapeHtml(rama)}</h3>
              <span class="badge ${rama === 'Femenil' ? 'badge-crimson' : 'badge-navy'}">${plural(ramaCount, 'boxeador', 'boxeadores')}</span>
            </div>
            ${blocks.join('')}
          </div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Boxeadores Inscritos (${plural(DATA.TOURNAMENT_META.totals.boxers, 'participante', 'participantes')})</h2>
            <p class="section-subtitle">Agrupados por rama y categoría de peso para ubicar rápido a cada boxeador y sus peleas.</p>
          </div>
        </div>
        <div class="filter-bar" style="margin-bottom:0;">
          <div class="filter-group">
            <input type="search" id="athlete-search-input" class="text-input" placeholder="Buscar por nombre del boxeador..." value="${escapeHtml(state.athleteSearch)}" />
            <select id="athlete-gender-select" class="select-input">
              <option value="ALL" ${state.athleteGenderFilter === 'ALL' ? 'selected' : ''}>Todas las ramas</option>
              <option value="Femenil" ${state.athleteGenderFilter === 'Femenil' ? 'selected' : ''}>Rama Femenil</option>
              <option value="Varonil" ${state.athleteGenderFilter === 'Varonil' ? 'selected' : ''}>Rama Varonil</option>
            </select>
            <select id="athlete-division-select" class="select-input">
              <option value="ALL" ${state.athleteDivisionFilter === 'ALL' ? 'selected' : ''}>Todas las categorías</option>
              ${divisionOptionsHtml}
            </select>
            <span class="badge badge-slate">${totalShown} ${totalShown === 1 ? 'boxeador' : 'boxeadores'}</span>
          </div>
        </div>
        <div class="footnote-box">
          <strong>¿Cómo leer cada tarjeta?</strong>
          <ul class="footnote-list">
            <li><strong>Lugar y Puntos:</strong> Arriba a la derecha aparece su lugar en el grupo y sus puntos (3 por victoria). Un <strong>*</strong> indica empate exacto.</li>
            <li><strong>Roja / Azul:</strong> Indica en qué esquina del ring pelea en cada fecha.</li>
          </ul>
        </div>
      </div>

      ${
        totalShown === 0
          ? `<div class="card"><p style="margin:0;color:var(--text-muted);">No se encontraron boxeadores con ese nombre o filtro.</p></div>`
          : sectionsHtml
      }
    `;
  }

  function switchView(viewName) {
    state.activeView = viewName;
    document.querySelectorAll('.nav-tab').forEach((tab) => {
      const isActive = tab.dataset.view === viewName;
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-selected', String(isActive));
    });
    document.querySelectorAll('.view-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `view-${viewName}`);
    });
    render();
  }

  function render() {
    const snapshot = getSnapshot();
    renderHeaderMeta(snapshot);

    if (state.activeView === 'resumen') {
      renderResumenView(snapshot);
    } else if (state.activeView === 'posiciones') {
      renderPosicionesView(snapshot);
    } else if (state.activeView === 'medallero') {
      renderMedalleroView(snapshot);
    } else if (state.activeView === 'categorias') {
      renderDivisionView();
    } else if (state.activeView === 'dia') {
      renderDayView(snapshot);
    } else if (state.activeView === 'horarios') {
      renderScheduleView(snapshot);
    } else if (state.activeView === 'atletas') {
      renderAthletesView(snapshot);
    }
  }

  function openBoutModal(divisionId, boutId) {
    const DATA = state.tournamentData;
    const division = DATA.DIVISIONS.find((d) => d.id === divisionId);
    if (!division) return;
    const divState = getSnapshot().divisionsState[division.id];
    const bout = divState.resolvedBoutsById[boutId];
    if (!bout || bout.redMeta?.isPlaceholder || bout.blueMeta?.isPlaceholder) return;

    state.modalBoutContext = { division, bout };
    document.getElementById('modal-division-label').textContent = division.name;
    document.getElementById('modal-bout-meta').textContent = [bout.phaseLabel || `Pelea #${bout.number}`, bout.session]
      .filter(Boolean)
      .join(' · ');
    document.getElementById('modal-red-name').textContent = bout.red;
    document.getElementById('modal-red-state').textContent = bout.redState;
    document.getElementById('modal-blue-name').textContent = bout.blue;
    document.getElementById('modal-blue-state').textContent = bout.blueState;

    const form = document.getElementById('result-form');
    const redRadio = form.querySelector('input[name="winner"][value="red"]');
    const blueRadio = form.querySelector('input[name="winner"][value="blue"]');
    redRadio.checked = bout.winnerSide === 'red';
    blueRadio.checked = bout.winnerSide === 'blue';

    const methodSelect = document.getElementById('modal-method-select');
    methodSelect.innerHTML = DATA.DECISION_METHODS.map(
      (m) => `<option value="${escapeHtml(m.code)}">${escapeHtml(m.label)}</option>`
    ).join('');
    methodSelect.value = bout.method || 'DU (5-0)';

    const syncDwoState = () => {
      const isNoWinner = methodSelect.value === 'DWO' || methodSelect.value === 'NC';
      if (isNoWinner) {
        redRadio.checked = false;
        blueRadio.checked = false;
      }
      redRadio.required = !isNoWinner;
      redRadio.disabled = isNoWinner;
      blueRadio.disabled = isNoWinner;
    };
    methodSelect.onchange = syncDwoState;
    syncDwoState();

    document.getElementById('modal-clear-btn').classList.toggle('hidden', !bout.isCompleted);
    document.getElementById('result-modal').classList.remove('hidden');
  }

  function closeBoutModal() {
    state.modalBoutContext = null;
    document.getElementById('result-modal').classList.add('hidden');
  }

  function generateDemoResults() {
    const DATA = state.tournamentData;
    const methods = ['DU (5-0)', 'DD (4-1)', 'DD (3-2)', 'KO', 'RSC', 'DU (5-0)', 'DD (4-1)'];
    const day1Id = DATA.COMPETITION_DAYS[0]?.id;
    const day2Id = DATA.COMPETITION_DAYS[1]?.id;
    const demo = {};
    let idx = 0;
    for (const div of DATA.DIVISIONS) {
      for (const j of div.jornadas) {
        if (j.dayId === day1Id || j.dayId === day2Id) {
          for (const b of j.bouts) {
            const winner = idx % 3 === 1 ? 'blue' : 'red';
            const method = methods[idx % methods.length];
            demo[b.id] = { winner, method };
            idx += 1;
          }
        }
      }
    }
    return demo;
  }

  function exportResultsJson() {
    const payload = {
      tournament: state.tournamentData.TOURNAMENT_META.title,
      updatedAt: new Date().toISOString(),
      tournamentData: state.hasCustomExcelStructure ? state.tournamentData : undefined,
      results: state.results
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'results.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Archivo results.json descargado. Súbelo a la carpeta data/ para publicar los cambios.');
  }

  function exportAwardsDocx() {
    if (!window.AWARDS_DOCX) {
      showToast('No se encontró el módulo de exportación a Word.');
      return;
    }
    try {
      const snapshot = getSnapshot();
      const { bytes, awardsData } = window.AWARDS_DOCX.generateAwardsDocxBytes(state.tournamentData, snapshot, {
        results: state.results
      });
      const blob = new Blob([bytes], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const suffix = awardsData.closedDivisions === awardsData.totalDivisions ? 'Final' : 'Parcial';
      a.download = `Premiacion_Copa_Hilario_Reyes_2026_${suffix}.docx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(
        `Word de premiación descargado (${awardsData.closedDivisions}/${awardsData.totalDivisions} categorías cerradas).`
      );
    } catch (err) {
      showToast(`Error al generar Word: ${err.message}`);
    }
  }

  function bindGlobalEvents() {
    document.querySelectorAll('.nav-tab').forEach((tab) => {
      tab.addEventListener('click', () => switchView(tab.dataset.view));
    });

    const adminBtn = document.getElementById('toggle-admin-btn');
    const toolbar = document.getElementById('admin-toolbar');
    adminBtn.classList.toggle('hidden', !state.organizerEnabled);
    toolbar.classList.add('hidden');
    adminBtn.addEventListener('click', () => {
      if (!state.organizerEnabled) return;
      state.adminMode = !state.adminMode;
      adminBtn.setAttribute('aria-pressed', String(state.adminMode));
      toolbar.classList.toggle('hidden', !state.adminMode);
      showToast(state.adminMode ? 'Modo Organizador activado' : 'Modo Organizador desactivado');
      render();
    });

    document.getElementById('export-json-btn').addEventListener('click', exportResultsJson);
    const awardsBtn = document.getElementById('export-awards-btn');
    if (awardsBtn) awardsBtn.addEventListener('click', exportAwardsDocx);

    document.getElementById('load-demo-btn').addEventListener('click', () => {
      state.results = generateDemoResults();
      state.dataSource = 'local';
      saveLocalState();
      showToast(`Simulación de Días 1 y 2 cargada (${Object.keys(state.results).length} combates).`);
      render();
    });

    document.getElementById('reset-results-btn').addEventListener('click', () => {
      if (!window.confirm('¿Seguro que deseas borrar todos los resultados cargados?')) return;
      state.results = {};
      state.dataSource = 'empty';
      saveLocalState();
      showToast('Resultados reiniciados a 0-0.');
      render();
    });

    document.getElementById('xlsx-file-input').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const buffer = await file.arrayBuffer();
        const imported = await XLSX_IMPORTER.parseWorkbookBundle(buffer, DEFAULT_DATA);
        state.hasCustomExcelStructure = true;
        applyTournamentData(imported.tournamentData);
        state.results = imported.results;
        state.dataSource = 'local';
        saveLocalState();
        showToast(
          `Excel cargado: ${imported.sheetsMatched} categorías, ${imported.tournamentData.TOURNAMENT_META.totals.boxers} atletas y ${imported.matchedCount} resultados.`
        );
        render();
      } catch (err) {
        showToast(`Error al leer Excel: ${err.message}`);
      }
    });

    document.getElementById('json-file-input').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (parsed.tournamentData && Array.isArray(parsed.tournamentData.DIVISIONS)) {
          state.hasCustomExcelStructure = true;
          applyTournamentData(parsed.tournamentData);
        }
        const imported = parsed.results || parsed;
        if (!imported || typeof imported !== 'object') throw new Error('Formato JSON inválido');
        state.results = imported;
        state.dataSource = 'local';
        saveLocalState();
        showToast(`JSON importado (${Object.keys(imported).length} resultados).`);
        render();
      } catch (err) {
        showToast(`Error al importar JSON: ${err.message}`);
      }
    });

    document.getElementById('modal-close-btn').addEventListener('click', closeBoutModal);
    document.getElementById('modal-cancel-btn').addEventListener('click', closeBoutModal);
    document.getElementById('result-modal').addEventListener('click', (e) => {
      if (e.target.id === 'result-modal') closeBoutModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.modalBoutContext) {
        closeBoutModal();
      }
    });

    document.querySelector('.main-content').addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest('[data-jump-division]');
      if (card) {
        e.preventDefault();
        card.click();
      }
    });

    document.getElementById('modal-clear-btn').addEventListener('click', () => {
      if (!state.modalBoutContext) return;
      const { bout } = state.modalBoutContext;
      delete state.results[bout.id];
      state.dataSource = 'local';
      saveLocalState();
      closeBoutModal();
      showToast('Resultado eliminado.');
      render();
    });

    document.getElementById('result-form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!state.modalBoutContext) return;
      const formData = new FormData(e.target);
      const method = formData.get('method');
      const isNoWinner = method === 'DWO' || method === 'NC';
      const winnerSide = isNoWinner ? 'none' : formData.get('winner');
      if (!winnerSide) return;

      const { bout } = state.modalBoutContext;
      const winnerValue = isNoWinner
        ? 'none'
        : bout.group === 'PLAYOFF'
          ? winnerSide === 'red'
            ? bout.red
            : bout.blue
          : winnerSide;

      state.results[bout.id] = {
        winner: winnerValue,
        method
      };
      state.dataSource = 'local';
      saveLocalState();
      closeBoutModal();
      showToast(`Resultado guardado (${method}). Tablas actualizadas.`);
      render();
    });

    document.querySelector('.main-content').addEventListener('click', (e) => {
      const kpiBtn = e.target.closest('[data-select-kpi]');
      if (kpiBtn) {
        const key = kpiBtn.dataset.selectKpi;
        state.selectedKpi = state.selectedKpi === key ? null : key;
        render();
        return;
      }

      if (e.target.closest('[data-close-kpi-detail]') || e.target.id === 'close-kpi-detail-btn') {
        state.selectedKpi = null;
        render();
        return;
      }

      const jumpDiv = e.target.closest('[data-jump-division]');
      if (jumpDiv) {
        state.selectedDivisionId = jumpDiv.dataset.jumpDivision;
        state.divisionGenderFilter = 'ALL';
        switchView('categorias');
        return;
      }

      const editEl = e.target.closest('[data-edit-bout]');
      if (editEl && state.adminMode) {
        openBoutModal(editEl.dataset.editDiv, editEl.dataset.editBout);
        return;
      }

      const jumpDay = e.target.closest('[data-jump-day]');
      if (jumpDay) {
        state.selectedDayId = jumpDay.dataset.jumpDay;
        switchView('dia');
        return;
      }

      const jumpView = e.target.closest('[data-jump-view]');
      if (jumpView) {
        switchView(jumpView.dataset.jumpView);
        return;
      }

      const selectDay = e.target.closest('[data-select-day]');
      if (selectDay) {
        state.selectedDayId = selectDay.dataset.selectDay;
        render();
        return;
      }

      const selectDiv = e.target.closest('[data-select-division]');
      if (selectDiv) {
        state.selectedDivisionId = selectDiv.dataset.selectDivision;
        render();
        return;
      }

      if (e.target.id === 'toggle-day-snapshot-btn') {
        state.showDayStandingsSnapshot = !state.showDayStandingsSnapshot;
        render();
      }
    });

    document.querySelector('.main-content').addEventListener('change', (e) => {
      if (e.target.id === 'day-gender-filter') {
        state.dayFilterGender = e.target.value;
        render();
      } else if (e.target.id === 'day-session-filter') {
        state.dayFilterSession = e.target.value;
        render();
      } else if (e.target.id === 'day-status-filter') {
        state.dayFilterStatus = e.target.value;
        render();
      } else if (e.target.id === 'division-gender-select') {
        state.divisionGenderFilter = e.target.value;
        render();
      } else if (e.target.id === 'division-select') {
        state.selectedDivisionId = e.target.value;
        render();
      } else if (e.target.id === 'posiciones-gender-select') {
        state.posicionesGenderFilter = e.target.value;
        render();
      } else if (e.target.id === 'medallero-gender-select') {
        state.medalleroGenderFilter = e.target.value;
        render();
      } else if (e.target.id === 'medallero-status-select') {
        state.medalleroStatusFilter = e.target.value;
        render();
      } else if (e.target.id === 'schedule-day-select') {
        state.scheduleDayFilter = e.target.value;
        render();
      } else if (e.target.id === 'schedule-session-select') {
        state.scheduleSessionFilter = e.target.value;
        render();
      } else if (e.target.id === 'schedule-gender-select') {
        state.scheduleGenderFilter = e.target.value;
        render();
      } else if (e.target.id === 'athlete-gender-select') {
        state.athleteGenderFilter = e.target.value;
        state.athleteDivisionFilter = 'ALL';
        render();
      } else if (e.target.id === 'athlete-division-select') {
        state.athleteDivisionFilter = e.target.value;
        render();
      }
    });

    document.querySelector('.main-content').addEventListener('input', (e) => {
      if (
        e.target.id === 'athlete-search-input' ||
        e.target.id === 'posiciones-search-input' ||
        e.target.id === 'medallero-search-input' ||
        e.target.id === 'schedule-search-input'
      ) {
        const inputId = e.target.id;
        const cursorPos = e.target.selectionStart;
        if (inputId === 'athlete-search-input') state.athleteSearch = e.target.value;
        else if (inputId === 'posiciones-search-input') state.posicionesSearch = e.target.value;
        else if (inputId === 'medallero-search-input') state.medalleroSearch = e.target.value;
        else if (inputId === 'schedule-search-input') state.scheduleSearch = e.target.value;
        render();
        const fresh = document.getElementById(inputId);
        if (fresh) {
          fresh.focus();
          fresh.setSelectionRange(cursorPos, cursorPos);
        }
      }
    });
  }

  async function boot() {
    state.organizerEnabled = hasOrganizerAccess();
    await initResults();
    bindGlobalEvents();
    render();
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
