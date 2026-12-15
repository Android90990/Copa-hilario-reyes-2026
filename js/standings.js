(function (global) {
  'use strict';

  const STOPPAGE_METHODS = new Set(['KO', 'TKO', 'RSC', 'ABD', 'DQ']);
  const CARD_DIFF_BY_METHOD = {
    'DU (5-0)': 5,
    'DD (4-1)': 3,
    'DD (3-2)': 1
  };

  function isDoubleWalkover(result) {
    return Boolean(result && (result.winner === 'none' || result.method === 'DWO'));
  }

  function isResultCompleted(result) {
    return Boolean(result && (isDoubleWalkover(result) || result.winner));
  }

  function getBoutWinnerName(bout, result, resolvedRed, resolvedBlue) {
    if (!result || !result.winner || isDoubleWalkover(result)) return null;
    if (result.winner === 'red') return resolvedRed || bout.red || null;
    if (result.winner === 'blue') return resolvedBlue || bout.blue || null;
    return result.winner;
  }

  function createEmptyStats(boxer, index) {
    return {
      name: boxer.name,
      state: boxer.state,
      originalIndex: index,
      played: 0,
      wins: 0,
      losses: 0,
      points: 0,
      stoppages: 0,
      du50: 0,
      dd41: 0,
      dd32: 0,
      woWins: 0,
      cardDiff: 0,
      sanctions: 0,
      methodCounts: {},
      rank: 1,
      tied: false
    };
  }

  function resolveHeadToHeadComparator(groupBouts, resultsMap, statsByName) {
    // Build pairwise results map: headToHead[a][b] = 1 if a beat b, -1 if b beat a
    const h2h = new Map();
    for (const name of statsByName.keys()) {
      h2h.set(name, new Map());
    }

    for (const bout of groupBouts) {
      const result = resultsMap[bout.id];
      if (!result || !result.winner || isDoubleWalkover(result)) continue;
      const winnerName = getBoutWinnerName(bout, result, bout.red, bout.blue);
      if (!winnerName) continue;
      const loserName = winnerName === bout.red ? bout.blue : winnerName === bout.blue ? bout.red : null;
      if (!loserName || !h2h.has(winnerName) || !h2h.has(loserName)) continue;
      h2h.get(winnerName).set(loserName, 1);
      h2h.get(loserName).set(winnerName, -1);
    }

    return h2h;
  }

  function compareBoxers(a, b, h2h, tiedPointsGroups) {
    if (b.points !== a.points) return b.points - a.points;

    // 1. Direct result (head-to-head)
    const tiedGroup = tiedPointsGroups.get(a.points);
    if (tiedGroup && tiedGroup.length === 2) {
      const direct = h2h.get(a.name)?.get(b.name);
      if (direct === 1) return -1;
      if (direct === -1) return 1;
    } else if (tiedGroup && tiedGroup.length > 2) {
      // Mini-league among tied boxers if all pairs have fought
      let allPlayed = true;
      for (let i = 0; i < tiedGroup.length; i++) {
        for (let j = i + 1; j < tiedGroup.length; j++) {
          if (!h2h.get(tiedGroup[i].name)?.has(tiedGroup[j].name)) {
            allPlayed = false;
            break;
          }
        }
        if (!allPlayed) break;
      }
      if (allPlayed) {
        const miniPts = (player) =>
          tiedGroup.reduce((sum, other) => {
            if (other.name === player.name) return sum;
            return sum + (h2h.get(player.name)?.get(other.name) === 1 ? 3 : 0);
          }, 0);
        const diff = miniPts(b) - miniPts(a);
        if (diff !== 0) return diff;
      }
    }

    // 2. Stoppage wins (KO/TKO/RSC/ABD/DQ; W.O. does not count)
    if (b.stoppages !== a.stoppages) return b.stoppages - a.stoppages;
    // 3. Unanimous decisions (5-0)
    if (b.du50 !== a.du50) return b.du50 - a.du50;
    // 4. Split decisions (4-1 over 3-2)
    if (b.dd41 !== a.dd41) return b.dd41 - a.dd41;
    if (b.dd32 !== a.dd32) return b.dd32 - a.dd32;
    // 5. Card differential
    if (b.cardDiff !== a.cardDiff) return b.cardDiff - a.cardDiff;
    // 6. Fewer sanctions
    if (a.sanctions !== b.sanctions) return a.sanctions - b.sanctions;

    return 0;
  }

  function computeGroupStandings(boxers, groupBouts, resultsMap, sanctionsMap) {
    const statsByName = new Map();
    boxers.forEach((boxer, idx) => {
      const entry = createEmptyStats(boxer, idx);
      if (sanctionsMap && sanctionsMap[boxer.name]) {
        entry.sanctions = sanctionsMap[boxer.name];
      }
      statsByName.set(boxer.name, entry);
    });

    for (const bout of groupBouts) {
      const result = resultsMap[bout.id];
      if (!result) continue;
      if (isDoubleWalkover(result)) {
        const redStats = statsByName.get(bout.red);
        const blueStats = statsByName.get(bout.blue);
        if (redStats) {
          redStats.played += 1;
          redStats.losses += 1;
        }
        if (blueStats) {
          blueStats.played += 1;
          blueStats.losses += 1;
        }
        continue;
      }
      if (!result.winner) continue;
      const winnerName = getBoutWinnerName(bout, result, bout.red, bout.blue);
      if (!winnerName || !statsByName.has(winnerName)) continue;
      const loserName = winnerName === bout.red ? bout.blue : winnerName === bout.blue ? bout.red : null;
      if (!loserName || !statsByName.has(loserName)) continue;

      const winnerStats = statsByName.get(winnerName);
      const loserStats = statsByName.get(loserName);
      const method = result.method || '';

      winnerStats.wins += 1;
      winnerStats.played += 1;
      winnerStats.points += 3;

      loserStats.losses += 1;
      loserStats.played += 1;

      if (method) {
        winnerStats.methodCounts[method] = (winnerStats.methodCounts[method] || 0) + 1;
      }

      if (STOPPAGE_METHODS.has(method)) {
        winnerStats.stoppages += 1;
      } else if (method === 'DU (5-0)') {
        winnerStats.du50 += 1;
      } else if (method === 'DD (4-1)') {
        winnerStats.dd41 += 1;
      } else if (method === 'DD (3-2)') {
        winnerStats.dd32 += 1;
      } else if (method === 'W.O.') {
        winnerStats.woWins += 1;
      }

      const cardDelta = CARD_DIFF_BY_METHOD[method] || 0;
      if (cardDelta > 0) {
        winnerStats.cardDiff += cardDelta;
        loserStats.cardDiff -= cardDelta;
      }
    }

    const list = Array.from(statsByName.values());
    const allGroupBoutsCompleted =
      groupBouts.length > 0 && groupBouts.every((b) => isResultCompleted(resultsMap[b.id]));
    const h2h = resolveHeadToHeadComparator(groupBouts, resultsMap, statsByName);

    const tiedPointsGroups = new Map();
    for (const item of list) {
      if (!tiedPointsGroups.has(item.points)) tiedPointsGroups.set(item.points, []);
      tiedPointsGroups.get(item.points).push(item);
    }

    const compareForCurrentPhase = (a, b) => {
      if (!allGroupBoutsCompleted) {
        return b.points - a.points;
      }
      return compareBoxers(a, b, h2h, tiedPointsGroups);
    };

    list.sort((a, b) => {
      const cmp = compareForCurrentPhase(a, b);
      if (cmp !== 0) return cmp;
      return a.originalIndex - b.originalIndex;
    });

    // Assign ranks: while the group is still in progress, boxers with equal points
    // share the same tied rank (*). Once all group bouts finish, official tiebreakers apply.
    for (let i = 0; i < list.length; i++) {
      if (i === 0) {
        list[i].rank = 1;
      } else {
        const prev = list[i - 1];
        const cmp = compareForCurrentPhase(prev, list[i]);
        if (cmp === 0) {
          list[i].rank = prev.rank;
          list[i].tied = true;
          prev.tied = true;
        } else {
          list[i].rank = i + 1;
        }
      }
    }

    return list;
  }

  function filterResultsByMaxDay(division, resultsMap, maxDayId) {
    if (!maxDayId) return resultsMap || {};
    const allowedBoutIds = new Set();
    for (const jornada of division.jornadas) {
      if (jornada.dayId <= maxDayId) {
        for (const bout of jornada.bouts) {
          allowedBoutIds.add(bout.id);
        }
      }
    }
    const filtered = {};
    for (const [boutId, res] of Object.entries(resultsMap || {})) {
      if (allowedBoutIds.has(boutId)) {
        filtered[boutId] = res;
      }
    }
    return filtered;
  }

  function computeDivisionState(division, resultsMap = {}, options = {}) {
    const activeResults = filterResultsByMaxDay(division, resultsMap, options.maxDayId);
    const sanctionsMap = options.sanctionsMap || {};

    const allBouts = [];
    for (const j of division.jornadas) {
      for (const b of j.bouts) {
        allBouts.push({ ...b, dayId: j.dayId, jornadaNumber: j.number, session: j.session });
      }
    }

    const groupStandings = {};
    const groupCompleted = {};

    for (const group of division.groups) {
      const groupBouts = allBouts.filter((b) => b.group === group.id);
      const completedCount = groupBouts.filter((b) => isResultCompleted(activeResults[b.id])).length;
      groupCompleted[group.id] = {
        completed: completedCount,
        total: groupBouts.length,
        isComplete: groupBouts.length > 0 && completedCount === groupBouts.length
      };
      groupStandings[group.id] = computeGroupStandings(group.boxers, groupBouts, activeResults, sanctionsMap);
    }

    // Resolve bouts (especially playoff bouts in 60 and 70 kg)
    const resolvedBoutsById = {};
    const boxerStateLookup = new Map();
    for (const group of division.groups) {
      for (const boxer of group.boxers) {
        boxerStateLookup.set(boxer.name, boxer.state);
      }
    }

    const resolveSource = (source, fallbackLabel) => {
      if (!source) return { name: fallbackLabel, state: '—', confirmed: false, isPlaceholder: true };
      if (source.type === 'bye') {
        return {
          name: source.label || fallbackLabel || 'Sin rival',
          state: '—',
          confirmed: true,
          isPlaceholder: true,
          isByeSlot: true
        };
      }
      if (source.type === 'groupRank') {
        const standings = groupStandings[source.group] || [];
        const candidate = standings[source.rank - 1];
        const grpDone = groupCompleted[source.group]?.isComplete || false;
        const anyPlayed = (groupCompleted[source.group]?.completed || 0) > 0;
        if (candidate && candidate.tied) {
          return {
            name: grpDone ? `${fallbackLabel} (empate por definir)` : fallbackLabel,
            state: '—',
            confirmed: false,
            isPlaceholder: true,
            seedLabel: fallbackLabel
          };
        }
        if (candidate && (grpDone || anyPlayed)) {
          return {
            name: candidate.name,
            state: candidate.state,
            confirmed: grpDone,
            isPlaceholder: false,
            seedLabel: fallbackLabel
          };
        }
        return { name: fallbackLabel, state: '—', confirmed: false, isPlaceholder: true };
      }
      if (source.type === 'boutWinner') {
        const refBout = resolvedBoutsById[source.boutId];
        if (refBout && refBout.winnerName) {
          return {
            name: refBout.winnerName,
            state: refBout.winnerState || '—',
            confirmed: true,
            isPlaceholder: false,
            seedLabel: fallbackLabel
          };
        }
        return { name: fallbackLabel, state: '—', confirmed: false, isPlaceholder: true };
      }
      return { name: fallbackLabel, state: '—', confirmed: false, isPlaceholder: true };
    };

    const resolvedJornadas = division.jornadas.map((jornada) => {
      const resolvedBouts = jornada.bouts.map((bout) => {
        let red = bout.red || null;
        let redState = bout.redState || '—';
        let blue = bout.blue || null;
        let blueState = bout.blueState || '—';
        let redMeta = { confirmed: true, isPlaceholder: false, seedLabel: null };
        let blueMeta = { confirmed: true, isPlaceholder: false, seedLabel: null };

        if (bout.group === 'PLAYOFF') {
          const rInfo = resolveSource(bout.redSource, bout.redPlaceholder);
          const bInfo = resolveSource(bout.blueSource, bout.bluePlaceholder);
          red = rInfo.name;
          redState = rInfo.state;
          redMeta = rInfo;
          blue = bInfo.name;
          blueState = bInfo.state;
          blueMeta = bInfo;
        }

        const isByeBout = Boolean(bout.isBye || bout.redSource?.type === 'bye' || bout.blueSource?.type === 'bye');
        const result = activeResults[bout.id] || null;
        const isDwo = !isByeBout && isDoubleWalkover(result);
        let winnerName = null;
        let winnerSide = null;
        let winnerState = null;
        let method = result?.method || (isDwo ? 'DWO' : null);

        if (isByeBout) {
          const advancingSide = bout.blueSource?.type === 'bye' ? 'red' : 'blue';
          const advMeta = advancingSide === 'red' ? redMeta : blueMeta;
          const advName = advancingSide === 'red' ? red : blue;
          const advState = advancingSide === 'red' ? redState : blueState;
          if (advName && !advMeta.isPlaceholder && advMeta.confirmed) {
            winnerName = advName;
            winnerSide = advancingSide;
            winnerState = boxerStateLookup.get(winnerName) || advState;
            method = 'BYE';
          }
        } else {
          winnerName = isDwo
            ? null
            : getBoutWinnerName(bout, result, redMeta.isPlaceholder ? null : red, blueMeta.isPlaceholder ? null : blue);
          winnerSide = isDwo
            ? 'none'
            : result && result.winner === 'red'
              ? 'red'
              : result && result.winner === 'blue'
              ? 'blue'
              : winnerName && winnerName === red
              ? 'red'
              : winnerName && winnerName === blue
              ? 'blue'
              : null;
          winnerState = winnerName ? boxerStateLookup.get(winnerName) || (winnerSide === 'red' ? redState : blueState) : null;
        }

        const resolved = {
          ...bout,
          dayId: jornada.dayId,
          jornadaNumber: jornada.number,
          session: jornada.session,
          red,
          redState,
          blue,
          blueState,
          redMeta,
          blueMeta,
          result,
          winnerName,
          winnerSide,
          winnerState,
          method,
          isBye: isByeBout,
          isDoubleWalkover: isDwo,
          isCompleted: Boolean(winnerName || isDwo)
        };
        resolvedBoutsById[bout.id] = resolved;
        return resolved;
      });

      const completedCount = resolvedBouts.filter((b) => b.isCompleted).length;
      return {
        ...jornada,
        bouts: resolvedBouts,
        completedCount,
        totalCount: resolvedBouts.length
      };
    });

    const totalCompleted = resolvedJornadas.reduce((acc, j) => acc + j.completedCount, 0);
    const totalBouts = resolvedJornadas.reduce((acc, j) => acc + j.totalCount, 0);

    return {
      division,
      groupStandings,
      groupCompleted,
      jornadas: resolvedJornadas,
      resolvedBoutsById,
      totalCompleted,
      totalBouts,
      isComplete: totalBouts > 0 && totalCompleted === totalBouts
    };
  }

  function computeTournamentSnapshot(data, resultsMap = {}, options = {}) {
    const divisionsState = {};
    let completedBouts = 0;
    let totalBouts = 0;

    for (const div of data.DIVISIONS) {
      const state = computeDivisionState(div, resultsMap, options);
      divisionsState[div.id] = state;
      completedBouts += state.totalCompleted;
      totalBouts += state.totalBouts;
    }

    const getSessionOrder = (session) => {
      const s = String(session || '').toLowerCase();
      if (s.includes('12:00')) return 1;
      if (s.includes('13:00')) return 2;
      if (s.includes('15:00')) return 3;
      if (s.includes('17:00')) return 4;
      if (s.includes('funci')) return 5;
      if (s.includes('semifinal')) return 6;
      if (s.includes('final')) return 7;
      return 10;
    };

    const daySummaries = data.COMPETITION_DAYS.map((day) => {
      const bouts = [];
      const restingList = [];
      for (const div of data.DIVISIONS) {
        const divState = divisionsState[div.id];
        for (const jornada of divState.jornadas) {
          if (jornada.dayId === day.id) {
            for (const bout of jornada.bouts) {
              bouts.push({
                ...bout,
                divisionId: div.id,
                divisionName: div.name,
                divisionShort: div.shortName,
                gender: div.gender,
                jornadaTitle: jornada.title
              });
            }
            if (jornada.resting) {
              restingList.push({
                divisionId: div.id,
                divisionShort: div.shortName,
                boxer: jornada.resting
              });
            }
          }
        }
      }

      // Preserve exact official ring order when bouts carry unique global numbers (#1..#130)
      const numericNums = bouts.map((b) => Number(b.number));
      const hasUniqueGlobalOrder =
        bouts.length > 0 &&
        numericNums.every((n) => Number.isFinite(n)) &&
        new Set(numericNums).size === bouts.length;

      bouts.sort((a, b) => {
        const sessDiff = getSessionOrder(a.session) - getSessionOrder(b.session);
        if (sessDiff !== 0) return sessDiff;
        if (hasUniqueGlobalOrder) {
          return Number(a.number) - Number(b.number);
        }
        return 0;
      });

      const completed = bouts.filter((b) => b.isCompleted).length;
      return {
        ...day,
        bouts,
        restingList,
        completed,
        total: bouts.length
      };
    });

    // Compute state leaderboard (total wins, points, boxers)
    const stateMap = new Map();
    for (const div of data.DIVISIONS) {
      const divState = divisionsState[div.id];
      for (const group of div.groups) {
        const rows = divState.groupStandings[group.id] || [];
        for (const row of rows) {
          if (!stateMap.has(row.state)) {
            stateMap.set(row.state, {
              state: row.state,
              boxers: 0,
              played: 0,
              wins: 0,
              losses: 0,
              points: 0,
              stoppages: 0
            });
          }
          const st = stateMap.get(row.state);
          st.boxers += 1;
          st.played += row.played;
          st.wins += row.wins;
          st.losses += row.losses;
          st.points += row.points;
          st.stoppages += row.stoppages;
        }
      }
      // Also include playoff wins in state totals
      if (div.format === 'groups-playoff') {
        for (const j of divState.jornadas) {
          if (!j.isPlayoff) continue;
          for (const b of j.bouts) {
            if (!b.isCompleted || !b.winnerState) continue;
            const winSt = stateMap.get(b.winnerState);
            if (winSt) {
              winSt.wins += 1;
              winSt.played += 1;
              winSt.points += 3;
              if (STOPPAGE_METHODS.has(b.method)) winSt.stoppages += 1;
            }
            const loserState = b.winnerSide === 'red' ? b.blueState : b.redState;
            const loseSt = stateMap.get(loserState);
            if (loseSt) {
              loseSt.losses += 1;
              loseSt.played += 1;
            }
          }
        }
      }
    }

    const stateLeaderboard = Array.from(stateMap.values()).sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.stoppages !== a.stoppages) return b.stoppages - a.stoppages;
      return b.boxers - a.boxers;
    });

    return {
      divisionsState,
      daySummaries,
      stateLeaderboard,
      completedBouts,
      totalBouts
    };
  }

  const ENGINE = {
    STOPPAGE_METHODS,
    CARD_DIFF_BY_METHOD,
    computeGroupStandings,
    computeDivisionState,
    computeTournamentSnapshot
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ENGINE;
  } else {
    global.STANDINGS_ENGINE = ENGINE;
  }
})(typeof window !== 'undefined' ? window : globalThis);
