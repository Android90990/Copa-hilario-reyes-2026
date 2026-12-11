(function () {
  'use strict';

  const DEFAULT_DATA = window.TOURNAMENT_DATA;
  const ENGINE = window.STANDINGS_ENGINE;
  const XLSX_IMPORTER = window.XLSX_IMPORTER;
  const STORAGE_KEY = 'copa_hilario_reyes_2026_state_v2';

  const state = {
    tournamentData: DEFAULT_DATA,
    hasCustomExcelStructure: false,
    activeView: 'resumen',
    selectedKpi: null, // null | 'progress' | 'divisions' | 'boxers' | 'days'
    selectedDayId: DEFAULT_DATA.COMPETITION_DAYS[0].id,
    dayFilterGender: 'ALL',
    dayFilterSession: 'ALL',
    dayFilterStatus: 'ALL',
    showDayStandingsSnapshot: true,
    selectedDivisionId: DEFAULT_DATA.DIVISIONS[0].id,
    divisionMaxDayId: '',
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
      subtitleEl.textContent = rangeWithYear ? `${meta.organization} · ${rangeWithYear}` : meta.organization;
    }
    const catTab = document.querySelector('.nav-tab[data-view="categorias"]');
    if (catTab) {
      catTab.textContent = `Categorías (${meta.totals.divisions})`;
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

  function renderKpiDetailPanel(snapshot) {
    if (!state.selectedKpi) return '';
    const DATA = state.tournamentData;

    let title = '';
    let plainExplanation = '';
    let bodyHtml = '';

    if (state.selectedKpi === 'progress') {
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
    } else if (state.selectedKpi === 'divisions') {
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
    } else if (state.selectedKpi === 'boxers') {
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
    } else if (state.selectedKpi === 'days') {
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

    return `
      <div class="kpi-detail-panel" id="kpi-detail-panel">
        <div class="section-header" style="margin-bottom:6px;">
          <div>
            <h3 class="section-title">${escapeHtml(title)}</h3>
            <p class="section-subtitle">${escapeHtml(plainExplanation)}</p>
          </div>
          <button type="button" id="close-kpi-detail-btn" class="btn btn-sm btn-secondary">✕ Cerrar detalle</button>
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

    const divCardsHtml = DATA.DIVISIONS.map((div) => {
      const divState = snapshot.divisionsState[div.id];
      const mainRows =
        div.format === 'groups-playoff'
          ? [...(divState.groupStandings.A || []).slice(0, 2), ...(divState.groupStandings.B || []).slice(0, 2)]
          : (divState.groupStandings.GENERAL || []).slice(0, 3);

      const leaderItems = mainRows
        .map((row, idx) => {
          const rankClass = row.rank === 1 ? 'rank-1' : row.rank === 2 ? 'rank-2' : row.rank === 3 ? 'rank-3' : '';
          const groupTag = div.format === 'groups-playoff' ? (idx < 2 ? 'A' : 'B') : '';
          return `
            <li>
              <span style="display:flex;align-items:center;gap:6px;min-width:0;">
                <span class="rank-chip ${rankClass}">${groupTag ? `${groupTag}${row.rank}` : row.rank}</span>
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;">${escapeHtml(row.name)}</span>
              </span>
              <span class="badge badge-slate">${row.points} pts</span>
            </li>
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
              <span>${escapeHtml(div.system)}</span>
              <span>${div.boxerCount} atletas</span>
            </div>
            <ul class="mini-leader-list">
              ${leaderItems}
            </ul>
          </div>
        </div>
      `;
    }).join('');

    const femDivsCount = DATA.DIVISIONS.filter((d) => d.gender === 'Femenil').length;
    const varDivsCount = DATA.DIVISIONS.filter((d) => d.gender === 'Varonil').length;
    const dateRangeShort = getDateRangeText(DATA.COMPETITION_DAYS).replace(/ de 20\d{2}/g, '');

    container.innerHTML = `
      <div class="kpi-grid">
        <button type="button" class="kpi-card ${state.selectedKpi === 'progress' ? 'selected' : ''}" data-select-kpi="progress">
          <div class="kpi-top-row">
            <span class="kpi-label">Avance del Torneo</span>
            <span class="kpi-hint">Ver detalle ▾</span>
          </div>
          <div class="kpi-value">${snapshot.completedBouts} <span style="font-size:1rem;color:var(--text-muted)">/ ${snapshot.totalBouts}</span></div>
          <div class="kpi-meta">${pct}% de peleas terminadas</div>
          <div class="progress-bar-wrap"><div class="progress-bar-fill" style="width:${pct}%"></div></div>
        </button>

        <button type="button" class="kpi-card crimson ${state.selectedKpi === 'divisions' ? 'selected' : ''}" data-select-kpi="divisions">
          <div class="kpi-top-row">
            <span class="kpi-label">Categorías</span>
            <span class="kpi-hint">Ver detalle ▾</span>
          </div>
          <div class="kpi-value">${DATA.TOURNAMENT_META.totals.divisions}</div>
          <div class="kpi-meta">${femDivsCount} Femenil · ${varDivsCount} Varonil</div>
        </button>

        <button type="button" class="kpi-card gold ${state.selectedKpi === 'boxers' ? 'selected' : ''}" data-select-kpi="boxers">
          <div class="kpi-top-row">
            <span class="kpi-label">Boxeadores</span>
            <span class="kpi-hint">Ver detalle ▾</span>
          </div>
          <div class="kpi-value">${DATA.TOURNAMENT_META.totals.boxers}</div>
          <div class="kpi-meta">Participantes</div>
        </button>

        <button type="button" class="kpi-card green ${state.selectedKpi === 'days' ? 'selected' : ''}" data-select-kpi="days">
          <div class="kpi-top-row">
            <span class="kpi-label">Días de Combate</span>
            <span class="kpi-hint">Ver detalle ▾</span>
          </div>
          <div class="kpi-value">${DATA.TOURNAMENT_META.totals.days}</div>
          <div class="kpi-meta">${escapeHtml(dateRangeShort)}</div>
        </button>
      </div>

      ${renderKpiDetailPanel(snapshot)}

      <div class="card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Calendario Día a Día</h2>
            <p class="section-subtitle">Toca cualquier día para ver sus peleas y cómo iban las posiciones al final de la jornada.</p>
          </div>
        </div>
        <div class="days-grid">${dayCardsHtml}</div>
      </div>

      <div class="card">
        <div class="section-header">
          <div>
            <h2 class="section-title">Posiciones Actuales por Categoría</h2>
            <p class="section-subtitle">Elige una categoría para consultar su tabla completa, sus cruces y sus peleas.</p>
          </div>
        </div>
        <div class="division-summary-grid">${divCardsHtml}</div>
        <div class="footnote-box">
          <strong>¿Cómo se leen las posiciones?</strong>
          <ul class="footnote-list">
            <li><strong>Puntos:</strong> Cada pelea ganada vale <strong>3 puntos</strong> y perder vale <strong>0 puntos</strong>.</li>
            <li><strong>Medallas:</strong> 1.º lugar es Oro, 2.º Plata y 3.º Bronce.</li>
            <li><strong>Grupos (60 kg y 70 kg):</strong> Se muestran los 2 mejores del Grupo A (A1, A2) y del Grupo B (B1, B2) que avanzan a semifinales.</li>
          </ul>
        </div>
      </div>
    `;
  }

  function renderBoutRowHtml(bout, division) {
    const redName = bout.red || 'Por definir';
    const blueName = bout.blue || 'Por definir';
    const redClass = bout.winnerSide === 'red' ? 'winner' : bout.winnerSide === 'blue' ? 'loser' : '';
    const blueClass = bout.winnerSide === 'blue' ? 'winner' : bout.winnerSide === 'red' ? 'loser' : '';
    const canEdit = state.adminMode && !bout.redMeta?.isPlaceholder && !bout.blueMeta?.isPlaceholder;

    let resultHtml = `<span class="badge badge-slate">Por pelear</span>`;
    if (bout.isCompleted) {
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
            return `
              <div style="margin-bottom:10px;">
                ${division.groups.length > 1 ? `<div style="font-size:0.76rem;font-weight:800;color:var(--navy);margin-bottom:4px;">${escapeHtml(grp.name)}</div>` : ''}
                <ul class="mini-leader-list">
                  ${rows
                    .map((r) => {
                      const rankClass = r.rank === 1 ? 'rank-1' : r.rank === 2 ? 'rank-2' : r.rank === 3 ? 'rank-3' : '';
                      return `
                        <li>
                          <span style="display:flex;align-items:center;gap:6px;min-width:0;">
                            <span class="rank-chip ${rankClass}">${r.rank}${r.tied ? '*' : ''}</span>
                            <span style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(r.name)}</span>
                          </span>
                          <span style="font-size:0.78rem;white-space:nowrap;"><strong>${r.points} pts</strong> (${r.wins}G-${r.losses}P)</span>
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
          <li><strong>DD (4-1) / DD (3-2):</strong> Decisión Dividida (ganó por mayoría de jueces).</li>
          <li><strong>KO / TKO / RSC / ABD / DQ:</strong> Pelea ganada antes de terminar los rounds. <strong>W.O.:</strong> Ganó porque el rival no se presentó.</li>
        </ul>
      </div>
    `;
  }

  function renderStandingsTableHtml(title, rows) {
    const rowsHtml = rows
      .map((r) => {
        const rankClass = r.rank === 1 ? 'rank-1' : r.rank === 2 ? 'rank-2' : r.rank === 3 ? 'rank-3' : '';
        return `
          <tr>
            <td><span class="rank-chip ${rankClass}">${r.rank}${r.tied ? '*' : ''}</span></td>
            <td class="align-left"><strong>${escapeHtml(r.name)}</strong></td>
            <td><span class="badge badge-slate">${escapeHtml(r.state)}</span></td>
            <td>${r.played}</td>
            <td>${r.wins}</td>
            <td>${r.losses}</td>
            <td class="pts-col">${r.points}</td>
            <td>${r.stoppages}</td>
            <td>${r.du50}</td>
            <td>${r.dd41}</td>
            <td>${r.dd32}</td>
            <td>${formatCardDiff(r.cardDiff)}</td>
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
                <th colspan="5" class="group-banner-tie">DESEMPATES (SI EMPATAN EN PUNTOS)</th>
              </tr>
              <tr>
                <th>Lugar</th>
                <th class="align-left">Boxeador</th>
                <th>Estado</th>
                <th title="Total de peleas jugadas">Peleas</th>
                <th>Ganadas</th>
                <th>Perdidas</th>
                <th>Puntos</th>
                <th title="KO / TKO / RSC / ABD / DQ (W.O. no cuenta)">Por Detención</th>
                <th title="Decisión Unánime 5-0">Unánime (5-0)</th>
                <th title="Decisión Dividida 4-1">Dividida (4-1)</th>
                <th title="Decisión Dividida 3-2">Dividida (3-2)</th>
                <th title="Ventaja acumulada en tarjetas">Dif. Tarjetas</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        <div class="footnote-box">
          <strong>¿Cómo se ordena esta tabla?</strong>
          <ul class="footnote-list">
            <li><strong>Puntos:</strong> 3 puntos por cada pelea ganada · 0 puntos si pierde.</li>
            <li><strong>* (Asterisco):</strong> Significa que esos boxeadores están empatados exactamente en el mismo lugar.</li>
            <li><strong>Si empatan en puntos, se desempata así:</strong> 1.º Quien ganó la pelea entre ambos · 2.º Más peleas por detención (KO/TKO/RSC/ABD/DQ; W.O. no cuenta) · 3.º Más decisiones unánimes (5-0) · 4.º Más 4-1 sobre 3-2 · 5.º Mejor diferencia de tarjetas.</li>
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
        const redWon = b.winnerSide === 'red';
        cellLookup.set(keyAB, { won: redWon, label: `${redWon ? 'Ganó' : 'Perdió'} · ${b.method || ''}` });
        cellLookup.set(keyBA, { won: !redWon, label: `${!redWon ? 'Ganó' : 'Perdió'} · ${b.method || ''}` });
      } else {
        const dayObj = DATA.COMPETITION_DAYS.find((d) => d.id === b.dayId);
        const shortDay = dayObj ? dayObj.shortLabel : '';
        cellLookup.set(keyAB, { pending: true, label: shortDay });
        cellLookup.set(keyBA, { pending: true, label: shortDay });
      }
    }

    const shortLastName = (full) => {
      const parts = full.split(' ');
      return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1]}` : full;
    };

    const headerCols = boxers.map((b) => `<th>${escapeHtml(shortLastName(b.name))}</th>`).join('');
    const bodyRows = boxers
      .map((rowBoxer) => {
        const tds = boxers
          .map((colBoxer) => {
            if (rowBoxer.name === colBoxer.name) return `<td class="matrix-diag">—</td>`;
            const info = cellLookup.get(`${rowBoxer.name}__${colBoxer.name}`);
            if (!info) return `<td>—</td>`;
            if (info.pending) return `<td style="color:var(--text-muted);">${escapeHtml(info.label)}</td>`;
            return `<td class="${info.won ? 'matrix-win' : 'matrix-loss'}">${escapeHtml(info.label)}</td>`;
          })
          .join('');
        return `
          <tr>
            <th style="text-align:left;">${escapeHtml(rowBoxer.name)}</th>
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
        </div>
        <div class="table-responsive">
          <table class="matrix-table">
            <thead>
              <tr>
                <th style="text-align:left;">Boxeador</th>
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
      const canEdit = state.adminMode && !bout.redMeta?.isPlaceholder && !bout.blueMeta?.isPlaceholder;
      return `
        <div class="playoff-card ${extraClass}">
          <div class="playoff-card-head">
            <span>${escapeHtml(bout.phaseLabel)}</span>
            <span>${bout.isCompleted ? escapeHtml(bout.method || 'Finalizada') : 'Programada'}</span>
          </div>
          <div class="playoff-card-body">
            <div class="corner-box red ${bout.winnerSide === 'red' ? 'winner' : bout.winnerSide === 'blue' ? 'loser' : ''}">
              <div>
                ${!bout.redMeta?.isPlaceholder && bout.redMeta?.seedLabel ? `<small style="display:block;font-size:0.7rem;color:var(--text-muted);">${escapeHtml(bout.redMeta.seedLabel)}${bout.redMeta.confirmed === false ? ' (provisional)' : ''}</small>` : ''}
                <span class="boxer-name ${bout.redMeta?.isPlaceholder ? 'placeholder' : ''}">${escapeHtml(bout.red)}</span>
              </div>
              <span class="state-tag">Roja</span>
            </div>
            <div class="corner-box blue ${bout.winnerSide === 'blue' ? 'winner' : bout.winnerSide === 'red' ? 'loser' : ''}">
              <div>
                ${!bout.blueMeta?.isPlaceholder && bout.blueMeta?.seedLabel ? `<small style="display:block;font-size:0.7rem;color:var(--text-muted);">${escapeHtml(bout.blueMeta.seedLabel)}${bout.blueMeta.confirmed === false ? ' (provisional)' : ''}</small>` : ''}
                <span class="boxer-name ${bout.blueMeta?.isPlaceholder ? 'placeholder' : ''}">${escapeHtml(bout.blue)}</span>
              </div>
              <span class="state-tag">Azul</span>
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

    return `
      <div class="card">
        <div class="section-header">
          <div>
            <h3 class="section-title">Fase Final · Semifinales y Gran Final</h3>
            <p class="section-subtitle">Los 2 primeros de cada grupo avanzan a Semifinales; los ganadores pasan a la Gran Final.</p>
          </div>
        </div>
        <div class="playoff-grid">
          ${renderPlayoffCard(sf1)}
          ${renderPlayoffCard(sf2)}
          ${renderPlayoffCard(finalBout, 'final')}
        </div>
      </div>
    `;
  }

  function renderDivisionView() {
    const DATA = state.tournamentData;
    const container = document.getElementById('view-categorias');
    const division = DATA.DIVISIONS.find((d) => d.id === state.selectedDivisionId) || DATA.DIVISIONS[0];
    const divSnapshot = getSnapshot(state.divisionMaxDayId);
    const divState = divSnapshot.divisionsState[division.id];

    const femenilPills = DATA.DIVISIONS.filter((d) => d.gender === 'Femenil')
      .map(
        (d) =>
          `<button type="button" class="div-pill femenil ${d.id === division.id ? 'active' : ''}" data-select-division="${escapeHtml(d.id)}">${escapeHtml(d.shortName)}</button>`
      )
      .join('');
    const varonilPills = DATA.DIVISIONS.filter((d) => d.gender === 'Varonil')
      .map(
        (d) =>
          `<button type="button" class="div-pill varonil ${d.id === division.id ? 'active' : ''}" data-select-division="${escapeHtml(d.id)}">${escapeHtml(d.shortName)}</button>`
      )
      .join('');

    const dayOptionsHtml = DATA.COMPETITION_DAYS.map(
      (d) => `<option value="${escapeHtml(d.id)}" ${state.divisionMaxDayId === d.id ? 'selected' : ''}>Al cierre del ${escapeHtml(d.label)}</option>`
    ).join('');

    const tablesHtml = division.groups
      .map((grp) => renderStandingsTableHtml(`${grp.name} · ${division.divisionTitle}`, divState.groupStandings[grp.id] || []))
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
        <div class="division-selector-wrap">
          <div class="division-group-row">
            <span class="division-group-label">Femenil</span>
            ${femenilPills}
          </div>
          <div class="division-group-row">
            <span class="division-group-label">Varonil</span>
            ${varonilPills}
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

      <div class="snapshot-bar">
        <div style="font-size:0.85rem;">
          <strong>Historial Día a Día:</strong> Elige una fecha para ver cómo iba la tabla al cierre de ese día.
        </div>
        <select id="division-maxday-select" class="select-input">
          <option value="" ${state.divisionMaxDayId === '' ? 'selected' : ''}>Posiciones Actuales (Todo el torneo)</option>
          ${dayOptionsHtml}
        </select>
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
          const rankClass = a.rank === 1 ? 'rank-1' : a.rank === 2 ? 'rank-2' : a.rank === 3 ? 'rank-3' : '';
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
              let statusText = `Pelea: ${b.dayLabel}`;
              if (b.isCompleted) {
                const won = b.winnerName === a.name;
                const methodSuffix = b.method ? ` (${b.method})` : '';
                statusText = won ? `✔ Ganó${methodSuffix}` : `✖ Perdió${methodSuffix}`;
              }
              return `
                <li>
                  <span>
                    <span class="badge ${isRed ? 'badge-red-corner' : 'badge-blue-corner'}">${isRed ? 'Roja' : 'Azul'}</span>
                    vs ${escapeHtml(opp)}
                  </span>
                  <span style="font-weight:700;white-space:nowrap;">${escapeHtml(statusText)}</span>
                </li>
              `;
            })
            .join('');

          return `
            <div class="athlete-card">
              <div class="athlete-card-head">
                <div>
                  <strong style="font-size:0.95rem;">${escapeHtml(a.name)}</strong>
                  <div style="font-size:0.78rem;color:var(--text-muted);margin-top:2px;">
                    ${plural(a.wins, 'ganada', 'ganadas')} · ${plural(a.losses, 'perdida', 'perdidas')} · ${plural(a.played, 'jugada', 'jugadas')}
                  </div>
                </div>
                <div style="text-align:right;">
                  <span class="rank-chip ${rankClass}">${a.rank}°${a.tied ? '*' : ''}</span>
                  <div style="font-size:0.82rem;font-weight:800;color:var(--navy);margin-top:4px;">${a.points} pts</div>
                </div>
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
          <div class="boxer-division-group">
            <div class="boxer-division-header">
              <div>
                <strong style="font-size:1rem;color:var(--navy);">${escapeHtml(groupTitle)}</strong>
                <span style="font-size:0.82rem;color:var(--text-muted);margin-left:8px;">${escapeHtml(div.system)} · ${plural(filteredBoxers.length, 'boxeador', 'boxeadores')}</span>
              </div>
              <button type="button" class="btn btn-sm btn-secondary" data-jump-division="${escapeHtml(div.id)}">Ver tabla de posiciones →</button>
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
          <div class="boxer-rama-heading ${rama === 'Femenil' ? 'femenil' : ''}">
            <span>Rama ${escapeHtml(rama)}</span>
            <span class="badge" style="background:rgba(255,255,255,0.2);color:#fff;">${plural(ramaCount, 'boxeador', 'boxeadores')}</span>
          </div>
          ${blocks.join('')}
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
    } else if (state.activeView === 'dia') {
      renderDayView(snapshot);
    } else if (state.activeView === 'categorias') {
      renderDivisionView();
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
      const winnerSide = formData.get('winner');
      const method = formData.get('method');
      if (!winnerSide) return;

      const { bout } = state.modalBoutContext;
      const winnerValue =
        bout.group === 'PLAYOFF'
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

      if (e.target.id === 'close-kpi-detail-btn') {
        state.selectedKpi = null;
        render();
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

      const jumpDiv = e.target.closest('[data-jump-division]');
      if (jumpDiv) {
        state.selectedDivisionId = jumpDiv.dataset.jumpDivision;
        state.divisionMaxDayId = jumpDiv.dataset.jumpMaxday || '';
        switchView('categorias');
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
      } else if (e.target.id === 'division-maxday-select') {
        state.divisionMaxDayId = e.target.value;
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
      if (e.target.id === 'athlete-search-input') {
        const cursorPos = e.target.selectionStart;
        state.athleteSearch = e.target.value;
        render();
        const fresh = document.getElementById('athlete-search-input');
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
