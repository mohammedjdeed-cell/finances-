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

    // Salaries: incomes marked "salary" that haven't ended (salaryEnd = last month paid, 'YYYY-MM').
    const salaryItems = (state, ym = null) => (state?.categories?.incomes || []).filter(c => {
      const m = state.meta?.incomes?.[c];
      return m && m.salary && !m.oneTime && (!ym || !m.salaryEnd || m.salaryEnd >= ym);
    });
    // Days of the month salaries arrive on (each salary's own day).
    const salaryDays = (state, ym = null) => [...new Set(salaryItems(state, ym).map(c => state.meta.incomes[c].payDay).filter(d => Number.isInteger(d)))].sort((a, b) => a - b);
    // Main payday: set by hand, else the day of the biggest salary, else the 24th. Planned one-off costs are
    // due the day before, and from payday on an unpaid plan belongs to the next month's money.
    const paydayOf = (state) => {
      if (Number.isInteger(state?.payday)) return state.payday;
      const yr = String(new Date().getFullYear());
      const amountOf = (c) => Math.max(0, ...Object.values(state.values?.[yr]?.incomes?.[c] || {}).map(n => Math.max(n?.budget || 0, n?.actual || 0)));
      const best = salaryItems(state).filter(c => Number.isInteger(state.meta.incomes[c].payDay)).sort((a, b) => amountOf(b) - amountOf(a))[0];
      return best ? state.meta.incomes[best].payDay : 24;
    };
    // The next money day after today: the next salary to arrive (this month, or the first one next month).
    // off = 0 this month, 1 next month. With no salaries marked it is the main payday.
    // A pay day of 29-31 falls on the month's last day in shorter months (salary "on the 31st" comes on 28 Feb).
    const dayIn = (day, yr, mIdx) => Math.min(day, new Date(yr, mIdx + 1, 0).getDate());
    const nextPayOf = (state, today = new Date()) => {
      const d = today.getDate(), yr = today.getFullYear(), mi = today.getMonth();
      const ym = `${yr}-${String(mi + 1).padStart(2, '0')}`;
      const days = salaryDays(state, ym);
      if (!days.length) { const pd = paydayOf(state); return d >= dayIn(pd, yr, mi) ? { day: pd, off: 1 } : { day: pd, off: 0 }; }
      const later = days.filter(x => dayIn(x, yr, mi) > d);
      return later.length ? { day: later[0], off: 0 } : { day: days[0], off: 1 };
    };
    // Payday has come this month (on or after the main payday, as this month has it).
    const paydayReached = (state, today = new Date()) => today.getDate() >= dayIn(paydayOf(state), today.getFullYear(), today.getMonth());
    const planDueDay = (state) => paydayOf(state) - 1;
    // The day a plan for month ym ('YYYY-MM') is due: the day before that month's payday.
    const planDueDate = (state, ym) => { const yr = +ym.slice(0, 4), mi = +ym.slice(5, 7) - 1; return new Date(yr, mi, Math.max(1, dayIn(paydayOf(state), yr, mi) - 1)); };
    // Salaries run until they're stopped: every month from now on without a plan or a payment gets the
    // usual amount (median of the last 3 received, so a bonus month doesn't count), up to salaryEnd.
    // Months planned by hand (a raise from some month on, a known extra) are left as they are.
    const fillSalaries = (state, timeline, nowIdx) => {
      if (nowIdx < 0) return state;
      const node = (i, c) => state.values?.[String(timeline[i].yr)]?.incomes?.[c]?.[timeline[i].m];
      salaryItems(state).forEach(c => {
        const end = state.meta.incomes[c].salaryEnd || null;
        const got = [];
        for (let i = nowIdx - 1; i >= Math.max(0, nowIdx - 8) && got.length < 3; i--) { const n = node(i, c); if (n && n.actual > 0) got.push(n.actual); }
        let typical = got.length ? got.slice().sort((a, b) => a - b)[Math.floor((got.length - 1) / 2)] : 0;
        if (got.length === 2) typical = got[0]; // of two, the latest
        if (!typical) for (let i = nowIdx; i >= 0 && !typical; i--) { const n = node(i, c); if (n && n.budget > 0) typical = n.budget; }
        if (!typical) return;
        for (let i = nowIdx; i < timeline.length; i++) {
          const n = node(i, c);
          if (!n) continue;
          const ym = `${timeline[i].yr}-${String(ALL_MONTHS.indexOf(timeline[i].m) + 1).padStart(2, '0')}`;
          if (end && ym > end) { if (!(n.actual > 0)) n.budget = 0; continue; }
          if (!(n.budget > 0) && !(n.actual > 0)) n.budget = Math.round(typical * 100) / 100;
        }
      });
      return state;
    };
    // A day of the month as people say it: 24th, 24., 24.
    const dayOrd = (n, lang) => lang === 'en' ? n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th') : lang === 'de' ? n + '.' : String(n);
    // Index of the month plans are made for today: this month, or the next one from payday on.
    const planMonthIdx = (state, nowIdx, today = new Date()) => (nowIdx >= 0 && paydayReached(state, today) ? nowIdx + 1 : nowIdx);

    // ---- Planned spending ----
    // A plan is a note on top of the normal items: "about €900 at MediaMarkt in January". It is not an
    // item of its own and books nothing until it is paid: then a normal entry goes on the item and the
    // plan keeps it as `paid` (so over/under shows). state.plans = [{ id, cat, amount, ym: 'YYYY-MM',
    // note, paid: null | { txId, amount, date } }].
    const ymOf = (yr, m) => `${yr}-${pad2(ALL_MONTHS.indexOf(m) + 1)}`;
    const ymPos = (ym) => ({ yr: +ym.slice(0, 4), m: ALL_MONTHS[+ym.slice(5, 7) - 1] });
    const ymAdd = (ym, n) => { const k = +ym.slice(0, 4) * 12 + (+ym.slice(5, 7) - 1) + n; return `${Math.floor(k / 12)}-${pad2(k % 12 + 1)}`; };
    // Paid only while its entry still exists: deleting the entry opens the plan again.
    const planIsOpen = (state, p) => !p.paid || !(state.tx || []).some(x => x.id === p.paid.txId);
    // What paid plans put on each item, by 'YYYY-MM|item' (from the entries themselves, so edits and moves follow).
    // This money was planned on its own: it counts as spent, but never against the category's monthly limit.
    const paidPlanAmounts = (state) => {
      const ids = new Set((state.plans || []).map(p => p.paid && p.paid.txId).filter(Boolean));
      const out = {};
      if (ids.size) (state.tx || []).forEach(x => {
        if (x.type !== 'expenses' || !ids.has(x.id)) return;
        const k = `${x.date.slice(0, 7)}|${x.cat}`;
        out[k] = round2((out[k] || 0) + x.amount);
      });
      return out;
    };
    const openPlansIn = (state, ym) => (state.plans || []).filter(p => p.ym === ym && planIsOpen(state, p));
    // Unpaid plans from the last three months move to `toYm` (the month plans are made for now),
    // so nothing silently drops out of view. Returns the plans moved.
    const carryPlans = (state, toYm, lookback = 3) => {
      const from = ymAdd(toYm, -lookback);
      const moved = (state.plans || []).filter(p => p.ym < toYm && p.ym >= from && planIsOpen(state, p));
      moved.forEach(p => { p.ym = toYm; });
      return moved;
    };
    // Once: plans that earlier builds kept as an unpaid budget on one-time items become plans, and the
    // "<item> one-off" items they made from a shop go back onto the shop.
    const ONE_OFF_SUFFIX = / (one-off|einmalig|لمرة واحدة)$/;
    const migratePlans = (state, fromYm, newId = (i) => 'pl' + i) => {
      if (state.plansV >= 1) return state;
      state.plans = state.plans || [];
      const ex = state.categories?.expenses || [];
      const lower = new Map(ex.map(c => [c.toLowerCase(), c]));
      const moveTo = {};
      ex.forEach(c => { const mm = c.match(ONE_OFF_SUFFIX); const base = mm && lower.get(c.slice(0, mm.index).toLowerCase()); if (base && base !== c) moveTo[c] = base; });
      let n = 0;
      ex.forEach(cat => {
        if (!state.meta?.expenses?.[cat]?.oneTime) return;
        Object.entries(state.values || {}).forEach(([yr, byType]) => Object.entries(byType?.expenses?.[cat] || {}).forEach(([m, node]) => {
          if (!node || !(node.budget > 0) || (node.actual || 0) > 0.004 || !ALL_MONTHS.includes(m)) return;
          const ym = ymOf(+yr, m);
          if (ym < fromYm) return;
          state.plans.push({ id: newId(n++), cat: moveTo[cat] || cat, amount: round2(node.budget), ym, note: '', paid: null });
          node.budget = 0;
        }));
      });
      Object.entries(moveTo).forEach(([from, to]) => {
        (state.tx || []).forEach(x => { if (x.type === 'expenses' && x.cat === from) x.cat = to; });
        Object.values(state.values || {}).forEach(byType => {
          const src = byType?.expenses?.[from], dst = byType?.expenses?.[to];
          if (src && dst) Object.entries(src).forEach(([m, node]) => {
            if (!node || !dst[m]) return;
            dst[m].actual = round2((dst[m].actual || 0) + (node.actual || 0));
            if (node.receipts) dst[m].receipts = (dst[m].receipts || 0) + node.receipts;
          });
          if (byType?.expenses) delete byType.expenses[from];
        });
        state.categories.expenses = state.categories.expenses.filter(c => c !== from);
        if (state.meta?.expenses) delete state.meta.expenses[from];
        if (state.icons) delete state.icons[from];
      });
      state.plansV = 1;
      return state;
    };
