    // ---- The app's months ----
    // Plain helpers with no React, Firebase or browser: tests/run.mjs loads this file as it is.
    //
    // The months start in May 2026, the first month this household tracked; that start is fixed
    // because saved data is keyed by it. There is no last year: the end rolls forward with time,
    // always through December of the year two after today's, so the plan never runs out.
    const TYPES = ['incomes', 'expenses'];
    const ALL_MONTHS = ["Jan", "Feb", "Mrz", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
    const FIRST_MONTH = { yr: 2026, m: 'Mai' };
    const YEARS_AHEAD = 2;
    const OLD_LAST_KEY = '2028|Dez'; // where the range ended in builds before it rolled; data saved by them has no calendarEnd

    const buildCalendar = (today = new Date()) => {
      const lastYear = Math.max(FIRST_MONTH.yr, today.getFullYear() + YEARS_AHEAD);
      const years = [];
      for (let yr = FIRST_MONTH.yr; yr <= lastYear; yr++) years.push(yr);
      const monthsFor = (yr) => yr === FIRST_MONTH.yr ? ALL_MONTHS.slice(ALL_MONTHS.indexOf(FIRST_MONTH.m)) : ALL_MONTHS;
      return { years, monthsFor, timeline: years.flatMap(yr => monthsFor(yr).map(m => ({ yr, m }))) };
    };
    const CALENDAR = buildCalendar();

    const YEARS = CALENDAR.years;
    const getMonthsForYear = CALENDAR.monthsFor;
    const TIMELINE = CALENDAR.timeline;
    const timelineIndex = (yr, m) => TIMELINE.findIndex(x => x.yr === yr && x.m === m);
    const timelineKey = (yr, m) => `${yr}|${m}`;
    const LAST_TIMELINE_KEY = timelineKey(TIMELINE[TIMELINE.length - 1].yr, TIMELINE[TIMELINE.length - 1].m);
    const round2 = (n) => Math.round(n * 100) / 100;
    const pad2 = (n) => String(n).padStart(2, '0');
    const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
    // "2026-10-14" → { yr: 2026, m: 'Okt' }, or null outside the app's months.
    const dateToMonth = (iso) => {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
      if (!match) return null;
      const yr = +match[1], m = ALL_MONTHS[+match[2] - 1];
      return m && TIMELINE.some(x => x.yr === yr && x.m === m) ? { yr, m } : null;
    };
    const WHO = ['me', 'partner', 'joint'];

    // When the range has grown since the data was last saved (a new year rolled in), plans that ran
    // to the old last month carry on into the new months, in the same rhythm and at their usual
    // amount; so does each variable group's monthly target. One-time items and plans that end
    // earlier stay as they are, and nothing already planned in a new month is overwritten.
    // `state` is { values, targets, meta } as normalizeState builds it; changed in place.
    const extendOpenPlans = (state, timeline, prevEndIdx) => {
      if (prevEndIdx < 0 || prevEndIdx >= timeline.length - 1) return state;
      const mode = (arr) => { const c = new Map(); arr.forEach(v => c.set(v, (c.get(v) || 0) + 1)); return [...c.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0]; };
      TYPES.forEach(type => Object.keys(state.values?.[String(timeline[0].yr)]?.[type] || {}).forEach(cat => {
        if (state.meta?.[type]?.[cat]?.oneTime) return;
        const node = (i) => state.values[String(timeline[i].yr)]?.[type]?.[cat]?.[timeline[i].m];
        const pts = [];
        for (let i = 0; i <= prevEndIdx; i++) { const b = node(i)?.budget || 0; if (b > 0) pts.push({ idx: i, b }); }
        if (!pts.length) return;
        const every = pts.length > 1 ? mode(pts.slice(1).map((p, i) => p.idx - pts[i].idx)) : 1;
        const regular = mode(pts.length > 1 ? pts.slice(1).map(p => p.b) : pts.map(p => p.b));
        const last = pts[pts.length - 1].idx;
        if (last + every <= prevEndIdx) return; // the plan ends before the old last month
        for (let i = last + every; i < timeline.length; i += every) {
          const n = node(i);
          if (n && !(n.budget > 0)) n.budget = regular;
        }
      }));
      Object.values(state.targets || {}).forEach(byYear => {
        const at = (i) => byYear?.[String(timeline[i].yr)];
        const carry = at(prevEndIdx)?.[timeline[prevEndIdx].m] || 0;
        if (!(carry > 0)) return;
        for (let i = prevEndIdx + 1; i < timeline.length; i++) {
          const y = at(i);
          if (y && !(y[timeline[i].m] > 0)) y[timeline[i].m] = carry;
        }
      });
      return state;
    };

    // A one-time plan that wasn't paid in its month moves on, so it never silently drops out of view:
    // to the first later month where the item was paid (paid late, at a different price), else to
    // today's month. Only plans from the last `lookback` months are moved, so old, stale plans from
    // before this rule stay where they are. Returns the moves; moveOncePlans applies them in place.
    // Salary day (settings, 15–31; 24 if not set). Planned one-off costs are due the day before,
    // and from payday on an unpaid plan belongs to the next month's money.
    const paydayOf = (state) => (Number.isInteger(state?.payday) ? state.payday : 24);
    const planDueDay = (state) => paydayOf(state) - 1;
    // A day of the month as people say it: 24th, 24., 24.
    const dayOrd = (n, lang) => lang === 'en' ? n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th') : lang === 'de' ? n + '.' : String(n);
    // Index of the month plans are made for today: this month, or the next one from payday on.
    const planMonthIdx = (state, nowIdx, today = new Date()) => (nowIdx >= 0 && today.getDate() >= paydayOf(state) ? nowIdx + 1 : nowIdx);
    const unpaidOncePlans = (state, timeline, nowIdx, lookback = 3) => {
      const moves = [];
      if (!(nowIdx > 0)) return moves;
      const node = (cat, i) => state.values?.[String(timeline[i].yr)]?.expenses?.[cat]?.[timeline[i].m];
      (state.categories?.expenses || []).forEach(cat => {
        if (!state.meta?.expenses?.[cat]?.oneTime) return;
        for (let i = Math.max(0, nowIdx - lookback); i < nowIdx; i++) {
          const n = node(cat, i);
          if (!n || !(n.budget > 0) || (n.actual || 0) > 0.004) continue;
          let to = nowIdx;
          for (let k = i + 1; k < nowIdx; k++) if ((node(cat, k)?.actual || 0) > 0.004) { to = k; break; }
          if (!node(cat, to)) continue;
          moves.push({ cat, from: i, to, amount: n.budget });
        }
      });
      return moves;
    };
    const moveOncePlans = (state, timeline, moves) => {
      const node = (cat, i) => state.values[String(timeline[i].yr)].expenses[cat][timeline[i].m];
      moves.forEach(({ cat, from, to, amount }) => {
        node(cat, to).budget = round2((node(cat, to).budget || 0) + amount);
        node(cat, from).budget = 0;
      });
      return state;
    };
