    // Plan › Ahead: how are we doing, and how will we be doing. The next 24 months in three cases (worst, mid,
    // best) from the real balance, with what-if sliders (a future income, going over the limits, a raise),
    // this month's spending pace, surplus or deficit per month, which incomes run until when, and what's coming.
    // Numbers come from moneyView in 08 (runScenario in 03); sliders redraw at once and save after a pause.
    const useBoxWidth = (fallback = 640) => {
      const ref = useRef(null);
      const [w, setW] = useState(fallback);
      useEffect(() => {
        const el = ref.current; if (!el) return;
        const on = () => setW(Math.max(260, el.clientWidth || fallback));
        on();
        if (typeof ResizeObserver === 'undefined') return;
        const ro = new ResizeObserver(on); ro.observe(el);
        return () => ro.disconnect();
      }, []);
      return [ref, w];
    };
    const ymLabelOf = (ym, lang, long) => {
      const dt = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 1);
      return dt.toLocaleDateString(LOC_OF[lang] || 'de-DE', { month: long ? 'long' : 'short', year: 'numeric' });
    };
    // Axis labels that would run into each other are left out: the first and last always stay, the ones between
    // only where there is room (Arabic month names are long). labels = [{ x, text, anchor }], left to right.
    const fitLabels = (labels) => {
      const box = (l) => { const w = l.text.length * 6.4 + 6; return l.anchor === 'start' ? [l.x, l.x + w] : l.anchor === 'end' ? [l.x - w, l.x] : [l.x - w / 2, l.x + w / 2]; };
      const free = (l, kept) => kept.every(k => { const a = box(l), b = box(k); return a[1] <= b[0] || a[0] >= b[1]; });
      const kept = labels.slice(0, 1);
      if (labels.length > 1) kept.push(labels[labels.length - 1]);
      labels.slice(1, -1).forEach(l => { if (free(l, kept)) kept.push(l); });
      return kept;
    };
    const ymShortOf = (ym, lang) => new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 1).toLocaleDateString(LOC_OF[lang] || 'de-DE', { month: 'short' });

    function AheadScreen() {
      const app = useContext(AppContext);
      const { t, lang, fmt, data, mutate, moneyView: mv, untilPayday, accountsTotal, savingsTotal, health, incomeEndings, nowIdx,
        forwardTimeline, setView, setAsides, getNode, getMeta, getTarget, setAskModal, setAskInput, setAskError, showToast } = app;
      const [advOpen, setAdvOpen] = useState(false);
      const w = data.whatIf;
      const [draft, setDraft] = useState(null); // slider values while dragging, saved after a pause
      const k = w.active;
      const caseOf = (key) => ({ ...whatIfCase(w, key, mv ? mv.autoOver : 0), ...(draft && key === k ? draft : {}) });
      // A change waits here until it's saved: after the pause, or at once when another case is picked or the screen is left.
      const pending = useRef(null);
      const patch = (fields) => {
        const f = { ...(pending.current ? pending.current.f : {}), ...fields };
        pending.current = { k, f };
        setDraft(f);
      };
      const saveDraft = () => {
        const p = pending.current;
        if (!p) return;
        pending.current = null;
        mutate(d => { Object.assign(d.whatIf.cases[p.k], p.f); });
      };
      const saveRef = useRef(saveDraft);
      saveRef.current = saveDraft;
      useEffect(() => {
        if (!draft) return;
        const id = setTimeout(() => { saveRef.current(); setDraft(null); }, 700);
        return () => clearTimeout(id);
      }, [draft]);
      useEffect(() => () => saveRef.current(), []);
      const [sel, setSel] = useState(null);
      const [boxRef, W] = useBoxWidth();
      const [paceRef, PW] = useBoxWidth(420);
      const [barRef, BW] = useBoxWidth(420);
      if (!mv) return null;

      const ymNow = mv.months.length ? ymAdd(mv.months[0], -1) : '';
      const lab = (ym, long) => ymLabelOf(ym, lang, long);
      const runOf = (key, noJob) => {
        const c = caseOf(key);
        return { ...runScenario({ start: mv.start, months: mv.months, nets: mv.nets, pay: noJob ? 0 : c.pay, payFrom: c.start, over: c.over, raise: c.raise, raiseFrom: mv.raiseFrom, salaryBase: mv.salaryBase, ...mv.sv }), c };
      };
      const runs = { worst: runOf('worst'), mid: runOf('mid'), best: runOf('best') };
      const live = runs[k] || runs.mid;
      const noJob = w.on ? runOf(k, true) : null;
      const c = live.c;
      const monthAt = (i) => (i <= 0 ? ymNow : mv.months[i - 1]);
      const lastsText = (r) => r.zero == null ? t('mvLastsAll', { n: mv.months.length }) : t('mvLastsUntil', { month: lab(monthAt(r.zero)) });
      const ends = (incomeEndings.rows || []).filter(r => timelineIndex(r.from.yr, r.from.m) <= nowIdx + mv.months.length);
      const lost = ends.reduce((a, r) => a + r.amount, 0);

      const headline = live.zero != null ? t('mvHeadOut', { month: lab(monthAt(live.zero), true) })
        : noJob && noJob.zero != null ? t('mvHeadJob', { name: w.name || t('mvJobDefault') })
        : live.low > 0 && live.bal[live.low] < mv.start ? t('mvHeadDip', { month: lab(monthAt(live.low), true), amount: fmt(live.bal[live.low]) })
        : t('mvHeadOk', { n: mv.months.length });
      const sub = [
        untilPayday ? t('mvSubToday', { amount: fmt(untilPayday.free), date: untilPayday.payDate.toLocaleDateString(LOC_OF[lang] || 'de-DE', { weekday: 'short', day: 'numeric', month: 'short' }) }) : '',
        ends.length ? t('mvSubEnds', { list: ends.map(r => `\u2068${r.cat} (${lab(ymOf(r.last.yr, r.last.m))})\u2069`).join(', ') }) : '',
        noJob && noJob.zero != null ? t('mvSubNoJob', { month: lab(monthAt(noJob.zero)) }) : ''
      ].filter(Boolean).join(' ');

      const kpis = [
        [t('mvKpiFree'), untilPayday ? fmt(untilPayday.free) : '–', untilPayday ? t('mvKpiFreeSub', { n: untilPayday.daysLeft }) : '', untilPayday && untilPayday.free < 0 ? 'text-expense-ink' : 'text-primary'],
        [t('mvKpiNow'), fmt(accountsTotal), savingsTotal > 0 ? t('mvKpiNowSub', { amount: fmt(savingsTotal) }) : '', 'text-primary'],
        [t('mvKpiEnd', { month: lab(ymNow, true) }), fmt(mv.start), t('mvKpiEndSub'), 'text-primary'],
        [t('mvKpiNet'), health && health.months != null ? t('mvMonthsN', { n: health.months.toFixed(1).replace('.', lang === 'en' ? '.' : ',') }) : '–',
          mv.goal ? t('mvKpiNetSub', { have: fmt(health.saved), goal: fmt(mv.goal) }) : '', health && health.months != null && health.months < 1 ? 'text-warning-ink' : 'text-primary']
      ];

      // ---- Balance chart ----
      const H = W < 520 ? 240 : 300, padL = W < 520 ? 44 : 56, padR = 12, padT = 18 + Math.max(1, Math.min(4, ends.length + (w.on ? 1 : 0))) * 14 + 8, padB = 26;
      // Axis: short labels (−€30k) so the minus sign never gets cut off.
      const fmtAx = (v) => { const a = Math.abs(v); return (v < 0 ? '−' : '') + '€' + (a >= 1000 ? (a / 1000).toLocaleString(LOC_OF[lang] || 'de-DE', { maximumFractionDigits: 1 }) + 'k' : a); };
      const all = [].concat(live.bal, runs.worst.bal, runs.best.bal, noJob ? noJob.bal : [], [0]);
      const span0 = Math.max(...all) - Math.min(...all) || 1000;
      const step = [500, 1000, 2500, 5000, 10000, 25000, 50000].find(s => span0 / s <= 6) || 100000;
      const lo = Math.floor(Math.min(...all) / step) * step, hi = Math.ceil(Math.max(...all) * 1.05 / step) * step;
      const n = mv.months.length;
      const X = (i) => padL + i * (W - padL - padR) / n;
      const Y = (v) => H - padB - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo || 1) * (H - padT - padB);
      const path = (a) => a.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
      const band = path(runs.best.bal) + ' ' + runs.worst.bal.map((_, i) => i).reverse().map(i => `L${X(i).toFixed(1)} ${Y(runs.worst.bal[i]).toFixed(1)}`).join(' ') + ' Z';
      const ticks = []; for (let v = lo; v <= hi + 0.5; v += step) ticks.push(v);
      const idxOfYm = (ym) => mv.months.indexOf(ym) + 1; // balance point at the end of that month
      const events = [
        ...ends.map(r => ({ i: idxOfYm(ymOf(r.last.yr, r.last.m)), label: t('mvEvEnds', { name: '\u2068' + (r.cat.length > 22 ? r.cat.slice(0, 21) + '…' : r.cat) + '\u2069' }), tone: 'expense' })),
        ...(w.on && c.start && idxOfYm(c.start) > 0 ? [{ i: idxOfYm(c.start) - 1, label: t('mvEvStart', { name: w.name || t('mvJobDefault') }), tone: 'accent' }] : [])
      ].filter(e => e.i >= 0).sort((a, b) => a.i - b.i).slice(0, 4);
      const tickMonths = [0, 3, 6, 9, 12, 15, 18, 21, 24].filter(i => i <= n && (W >= 520 || i % 6 === 0));
      const pick = sel != null && sel <= n ? sel : live.low;
      const onMove = (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width * W;
        setSel(Math.max(0, Math.min(n, Math.round((x - padL) / ((W - padL - padR) / n)))));
      };

      // ---- Sliders ----
      const setF = (f) => (e) => patch({ [f]: Number(e.target.value) });
      const startIdx = c.start ? Math.max(1, idxOfYm(c.start) || 1) : 1;
      const turnOn = () => mutate(d => {
        const base = mv.months[0] || ymNow;
        const cur = d.whatIf.cases;
        const seed = { worst: [800, 5], mid: [1000, 3], best: [1200, 1] };
        Object.keys(seed).forEach(key => { if (!cur[key].pay) cur[key].pay = seed[key][0]; if (!cur[key].start) cur[key].start = ymAdd(base, seed[key][1]); });
        if (!cur.mid.raise) cur.mid.raise = 5; if (!cur.best.raise) cur.best.raise = 10;
        d.whatIf.on = true;
      });
      const sliders = w.on ? [
        { id: 'pay', label: t('mvSlPay', { name: w.name || t('mvJobDefault') }), show: fmt(c.pay) + t('mvPerMonth'), min: 0, max: 3000, step: 50, value: c.pay, change: setF('pay') },
        { id: 'start', label: t('mvSlStart'), show: c.start ? lab(c.start) : '–', min: 1, max: n, step: 1, value: startIdx,
          change: (e) => patch({ start: mv.months[Number(e.target.value) - 1] }) },
        { id: 'over', label: t('mvSlOver'), show: fmt(c.over), min: 0, max: 600, step: 25, value: c.over, change: setF('over'), hint: t('mvSlOverHint', { amount: fmt(mv.autoOver) }) },
        { id: 'raise', label: t('mvSlRaise', { month: lab(mv.raiseFrom) }), show: c.raise + ' %', min: 0, max: 25, step: 1, value: c.raise, change: setF('raise'), hint: mv.salaryBase > 0 ? '' : t('mvNoSalary') }
      ] : [
        { id: 'over', label: t('mvSlOver'), show: fmt(c.over), min: 0, max: 600, step: 25, value: c.over, change: setF('over'), hint: t('mvSlOverHint', { amount: fmt(mv.autoOver) }) }
      ];
      const efBy = mv.efByOf(live);
      const readout = [
        [t('mvLow'), `${fmt(live.bal[live.low])} · ${lab(monthAt(live.low))}`, live.bal[live.low] < 0 ? 'text-expense-ink' : 'text-primary'],
        [t('mvEnd', { month: lab(mv.months[n - 1] || ymNow) }), fmt(live.end), live.end < 0 ? 'text-expense-ink' : 'text-income-ink'],
        ...(mv.hasSav ? [[t('mvSavEnd', { month: lab(mv.months[n - 1] || ymNow) }), fmt(live.sav[live.sav.length - 1]), 'text-primary']] : []),
        [t('mvLasts'), lastsText(live), live.zero == null ? 'text-income-ink' : 'text-expense-ink'],
        ...(noJob ? [[t('mvWithoutJob'), lastsText(noJob), noJob.zero == null ? 'text-income-ink' : 'text-expense-ink']] : [])
      ];

      // ---- The read: what the numbers say, in words ----
      const read = [
        w.on ? t('mvReadCase', { pay: fmt(c.pay), month: c.start ? lab(c.start) : '–', over: fmt(c.over) }) : t('mvReadNoCase', { over: fmt(c.over) }),
        live.zero == null ? t('mvReadOk', { low: fmt(live.bal[live.low]), lowMonth: lab(monthAt(live.low)), end: fmt(live.end) }) : t('mvReadOut', { month: lab(monthAt(live.zero)) }),
        live.zero != null && mv.hasSav && live.sav[live.zero] > 0 ? t('mvReadSavThen', { amount: fmt(live.sav[live.zero]) }) : '',
        mv.hasSav && data.health.savePct > 0 ? t('mvReadSave', { pct: data.health.savePct }) : '',
        mv.hasSav && mv.savePlan.some(v => v > 0) ? t('mvReadSavePlan', { amount: fmt(mv.savePlan.reduce((a, v) => a + v, 0)), n }) : '',
        w.on && c.pay > 0 ? t('mvReadEarlier', { amount: fmt(c.pay) }) : '',
        c.over > 0 ? t('mvReadOver', { amount: fmt(c.over * n), n }) : '',
        // The safety net is on the savings accounts, not in this balance: it's reached by what goes in there.
        mv.goal && health.efLeft > 0 ? (efBy ? t('mvReadGoal', { goal: fmt(mv.goal), month: lab(efBy) }) : t('mvReadNoGoal', { left: fmt(health.efLeft), goal: fmt(mv.goal) })) : ''
      ].filter(Boolean).join(' ');
      const asks = [
        ...(w.on ? [[t('mvAskEarlier'), () => patch({ start: mv.months[Math.max(0, startIdx - 3)] })],
          [t('mvAskLess', { amount: fmt(800) }), () => patch({ pay: 800 })]] : []),
        [t('mvAskNoOver'), () => patch({ over: 0 })],
        ...(w.on && mv.salaryBase > 0 ? [[t('mvAskRaise'), () => patch({ raise: 10 })]] : [])
      ];
      const askAi = () => {
        setAskError('');
        setAskInput(t('mvAskAiText', { read }));
        setAskModal(true);
      };

      // ---- This month's pace (everyday spending against an even pace) ----
      const pace = (() => {
        const pos = TIMELINE[nowIdx];
        const vars = data.groups.filter(g => g.kind === 'variable');
        const limit = vars.reduce((a, g) => a + getTarget(g.id, pos.yr, pos.m), 0);
        if (limit <= 0) return null;
        const ids = new Set(vars.map(g => g.id));
        const today = new Date(), dIn = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate(), d0 = today.getDate();
        const prefix = todayISO().slice(0, 8);
        const byDay = Array(dIn + 1).fill(0);
        const planned = new Set((data.plans || []).map(p => p.paid && p.paid.txId).filter(Boolean)); // paid plans are outside the limits
        (data.tx || []).forEach(x => {
          if (planned.has(x.id) || x.type !== 'expenses' || !x.date.startsWith(prefix)) return;
          const m = getMeta('expenses', x.cat);
          if (!ids.has(m.bracket) || m.oneTime || m.move) return;
          const d = +x.date.slice(8, 10); if (d <= d0) byDay[d] += x.amount;
        });
        const cum = []; let s = 0; for (let d = 1; d <= d0; d++) { s += byDay[d]; cum.push([d, s]); }
        const even = limit * d0 / dIn, end = d0 > 0 ? s / d0 * dIn : 0;
        return { limit, cum, spent: s, even, end, dIn, d0 };
      })();
      const PH = 190;

      // ---- Surplus or deficit per month ----
      const past = forwardTimeline.slice(Math.max(0, nowIdx - 6), nowIdx).filter(r => monthStatus(r.year, r.month) === 'past');
      const nowRow = forwardTimeline[nowIdx];
      const barsAll = [...past.map(r => ({ v: r.actualNet, done: true, ym: ymOf(r.year, r.month) })), { v: nowRow.projectedNet, done: false, ym: ymNow },
        ...live.net.map((v, i) => ({ v, done: false, ym: mv.months[i] }))];
      const BH = 190, bmax = Math.max(500, ...barsAll.map(b => Math.abs(b.v)));
      const bw = (BW - 8) / barsAll.length;

      // ---- Income timeline ----
      const incomeRows = data.categories.incomes.filter(cat => { const m = getMeta('incomes', cat); return !m.oneTime && !m.move; }).map(cat => {
        const amounts = TIMELINE.slice(nowIdx, nowIdx + n + 1).map(p => expectedIncome(getNode('incomes', cat, p.yr, p.m)));
        if (!amounts.slice(0, 2).some(v => v > 0)) return null;
        // Regular only: paid in at least 3 of the last 6 months (a one-off gift isn't an income line).
        const back = TIMELINE.slice(Math.max(0, nowIdx - 5), nowIdx + 1).filter(p => getNode('incomes', cat, p.yr, p.m).actual > 0 || getNode('incomes', cat, p.yr, p.m).budget > 0).length;
        if (back < 3) return null;
        let last = 0; amounts.forEach((v, i) => { if (v > 0) last = i; });
        const meta = getMeta('incomes', cat);
        return { cat, last, amount: Math.max(...amounts.slice(0, 2)), open: last >= n, salary: !!meta.salary };
      }).filter(Boolean).sort((a, b) => b.last - a.last || b.amount - a.amount);
      const keepGoing = (cat) => mutate(d => { d.meta.incomes[cat] = { ...d.meta.incomes[cat], salary: true }; delete d.meta.incomes[cat].salaryEnd; fillSalaries(d, TIMELINE, nowIdx); });

      // ---- Coming up: open plans and bills every few months ----
      const upcoming = [
        ...(data.plans || []).filter(p => planIsOpen(data, p) && p.ym >= ymNow).map(p => ({ key: p.id, ym: p.ym, name: p.cat + (p.note ? ' · ' + p.note : ''), amount: p.amount, plan: true })),
        ...(setAsides.rows || []).filter(r => r.kind === 'irregular').map(r => ({ key: 'sa' + r.cat, ym: ymOf(r.next.yr, r.next.m), name: r.cat, amount: r.amount }))
      ].sort((a, b) => a.ym.localeCompare(b.ym)).slice(0, 7);
      const nextYm = mv.months[0];

      const chip = (key, label) => (
        <button key={key} type="button" onClick={() => { saveDraft(); setDraft(null); mutate(d => { d.whatIf.active = key; }); }} aria-pressed={k === key}
          className={`min-h-[36px] px-3.5 rounded-full text-small font-semibold border ${k === key ? 'bg-primary text-surface border-primary' : 'bg-surface text-primary border-subtle hover:border-strong'}`}>{label}</button>
      );
      const toneCss = (tone) => tone === 'accent' ? 'rgb(var(--accent))' : 'rgb(var(--expense-ink))';

      return (
        <div className="space-y-4">
          <section className="space-y-1">
            <h2 className="text-heading lg:text-[34px] font-bold text-primary leading-tight tracking-tight">{headline}</h2>
            {sub && <p className="text-body text-secondary max-w-3xl">{sub}</p>}
          </section>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {kpis.map(([l, v, s, cls]) => (
              <div key={l} className="card px-4 py-3 min-w-0">
                <div className="text-small text-secondary truncate">{l}</div>
                <div className={`text-[26px] lg:text-[30px] font-bold tracking-tight font-mono ${cls}`}>{v}</div>
                {s && <div className="text-small text-tertiary truncate">{s}</div>}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] gap-4 items-start">
            <section className="card p-4 min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-title font-semibold text-primary">{t('mvChartTitle', { n })}</h3>
                <span className="text-small text-secondary">{t('mvChartFrom', { amount: fmt(mv.start), month: lab(ymNow) })}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-3">{chip('worst', t('mvWorst'))}{chip('mid', t('mvMid'))}{chip('best', t('mvBest'))}</div>
              <div ref={boxRef} className="mt-2">
                <svg direction="ltr" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('mvChartTitle', { n })} onPointerMove={onMove} onPointerDown={onMove} style={{ direction: 'ltr', touchAction: 'pan-y', display: 'block' }}>
                  {ticks.map(v => (
                    <g key={v}>
                      <line x1={padL} x2={W - padR} y1={Y(v)} y2={Y(v)} style={{ stroke: v === 0 ? 'rgb(var(--text-tertiary))' : 'rgb(var(--border-subtle))' }} />
                      <text x={padL - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" style={{ fill: 'rgb(var(--text-secondary))' }}>{fmtAx(v)}</text>
                    </g>
                  ))}
                  <path d={band} style={{ fill: 'rgb(var(--accent))', fillOpacity: 0.1 }} />
                  {noJob && <path d={path(noJob.bal)} fill="none" strokeWidth="2" strokeDasharray="5 4" style={{ stroke: 'rgb(var(--text-tertiary))' }} />}
                  {events.map((e, r) => (
                    <g key={e.label + r}>
                      <line x1={X(e.i)} x2={X(e.i)} y1={18 + r * 14 + 4} y2={H - padB} strokeDasharray="3 3" style={{ stroke: toneCss(e.tone) }} />
                      <text x={Math.min(X(e.i) + 4, W - padR - 4)} y={18 + r * 14} textAnchor={X(e.i) > W * 0.62 ? 'end' : 'start'} fontSize="11" style={{ fill: toneCss(e.tone) }}>{e.label}</text>
                    </g>
                  ))}
                  <path d={path(live.bal)} fill="none" strokeWidth="3.5" strokeLinejoin="round" style={{ stroke: 'rgb(var(--accent))' }} />
                  <line x1={X(pick)} x2={X(pick)} y1={padT - 6} y2={H - padB} style={{ stroke: 'rgb(var(--text-primary))', strokeOpacity: 0.18 }} />
                  <circle cx={X(pick)} cy={Y(live.bal[pick])} r="5" strokeWidth="2.5" style={{ fill: 'rgb(var(--surface))', stroke: 'rgb(var(--accent))' }} />
                  {fitLabels(tickMonths.map(i => ({ x: X(i), anchor: i === 0 ? 'start' : i === n ? 'end' : 'middle',
                    text: i === 0 || monthAt(i).endsWith('-01') || i === n ? `${ymShortOf(monthAt(i), lang)} ${monthAt(i).slice(2, 4)}` : ymShortOf(monthAt(i), lang) }))).map(l => (
                    <text key={l.x} x={l.x} y={H - 8} fontSize="11" textAnchor={l.anchor} style={{ fill: 'rgb(var(--text-secondary))' }}>{l.text}</text>
                  ))}
                </svg>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
                <div className="text-small text-primary">
                  <span className="font-semibold">{lab(monthAt(pick), true)}</span>: {t('mvPointBal', { amount: fmt(live.bal[pick]) })}
                  {pick > 0 && <span className={live.net[pick - 1] < 0 ? 'text-expense-ink' : 'text-income-ink'}> · {live.net[pick - 1] >= 0 ? '+' : ''}{fmt(live.net[pick - 1])} {t('mvPointMonth')}</span>}
                  {mv.hasSav && <span className="text-secondary"> · {t('mvPointSav', { amount: fmt(live.sav[pick]) })}</span>}
                </div>
                <div className="flex flex-wrap gap-3 text-small text-secondary">
                  <span><span className="inline-block w-4 h-[3px] align-middle bg-accent me-1"></span>{t('mvLegCase')}</span>
                  <span><span className="inline-block w-4 h-2.5 align-middle bg-accent/15 me-1"></span>{t('mvLegBand')}</span>
                  {noJob && <span><span className="inline-block w-4 align-middle border-t-2 border-dashed border-strong me-1"></span>{t('mvLegNoJob', { name: w.name || t('mvJobDefault') })}</span>}
                </div>
              </div>
            </section>

            <section className="card p-4 space-y-4 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-title font-semibold text-primary">{t('mvWhatIf')}</h3>
                {w.on && <button type="button" onClick={() => mutate(d => { d.whatIf.on = false; })} className="text-small text-secondary hover:text-primary">{t('mvRemoveIncome')}</button>}
              </div>
              {!w.on && (
                <div className="rounded-xl bg-subtle p-3 space-y-2">
                  <p className="text-small text-secondary leading-snug">{t('mvAddIncomeHint')}</p>
                  <button type="button" onClick={turnOn} className="min-h-[40px] px-3 rounded-lg bg-primary text-surface text-small font-semibold"><i className="fa-solid fa-plus me-1.5"></i>{t('mvAddIncome')}</button>
                </div>
              )}
              {w.on && (
                <label className="block">
                  <span className="text-small text-secondary">{t('mvIncomeName')}</span>
                  <input data-free defaultValue={w.name} placeholder={t('mvJobDefault')} onBlur={(e) => { const v = e.target.value.trim().slice(0, 40); if (v !== w.name) mutate(d => { d.whatIf.name = v; }); }}
                    className="mt-1 w-full bg-subtle border border-subtle rounded-lg px-3 py-2 text-body text-primary outline-none focus:border-strong" />
                </label>
              )}
              {sliders.map(s => (
                <div key={s.id}>
                  <div className="flex items-baseline justify-between gap-2 text-body"><label htmlFor={'mv-' + s.id} className="text-primary">{s.label}</label><b className="font-mono text-primary">{s.show}</b></div>
                  <input id={'mv-' + s.id} type="range" min={s.min} max={s.max} step={s.step} value={s.value} onChange={s.change} className="w-full h-7 accent-[rgb(var(--accent))]" />
                  {s.hint && <div className="text-small text-tertiary">{s.hint}</div>}
                </div>
              ))}
              <div className="rounded-xl bg-subtle p-3 grid grid-cols-2 gap-3">
                {readout.map(([l, v, cls]) => (
                  <div key={l} className="min-w-0"><div className="text-small text-secondary">{l}</div><div className={`text-body font-bold ${cls}`}>{v}</div></div>
                ))}
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            {pace && (
              <section className="card p-4 min-w-0">
                <h3 className="text-title font-semibold text-primary">{t(pace.spent > pace.even + 1 ? 'mvPaceFast' : 'mvPaceOk', { month: lab(ymNow, true) })}</h3>
                <p className="text-small text-secondary mt-1 leading-snug">{t('mvPaceText', { spent: fmt(pace.spent), day: pace.d0, diff: fmt(Math.abs(pace.spent - pace.even)), side: t(pace.spent > pace.even ? 'mvAhead' : 'mvBehind'), end: fmt(pace.end), limit: fmt(pace.limit) })}</p>
                <div ref={paceRef} className="mt-2">
                  {(() => {
                    const pl = 8, pr = 8, PX = (d) => pl + (d - 1) * (PW - pl - pr) / Math.max(1, pace.dIn - 1);
                    const top = Math.max(pace.limit, pace.end, pace.spent) * 1.1, PY = (v) => PH - 22 - v / top * (PH - 40);
                    return (
                      <svg direction="ltr" width={PW} height={PH} viewBox={`0 0 ${PW} ${PH}`} role="img" aria-label={t('mvPaceAria')} style={{ direction: 'ltr', display: 'block' }}>
                        <line x1={pl} x2={PW - pr} y1={PY(0)} y2={PY(0)} style={{ stroke: 'rgb(var(--border-subtle))' }} />
                        <line x1={pl} x2={PW - pr} y1={PY(pace.limit)} y2={PY(pace.limit)} strokeDasharray="3 3" style={{ stroke: 'rgb(var(--warning))' }} />
                        <text x={pl} y={PY(pace.limit) - 5} fontSize="11" style={{ fill: 'rgb(var(--warning-ink))' }}>{t('mvPaceLimit', { amount: fmt(pace.limit) })}</text>
                        <path d={`M${PX(1)} ${PY(0)} L${PX(pace.dIn)} ${PY(pace.limit)}`} fill="none" strokeWidth="2" strokeDasharray="5 4" style={{ stroke: 'rgb(var(--text-tertiary))' }} />
                        {pace.d0 > 0 && <path d={`M${PX(pace.d0)} ${PY(pace.spent)} L${PX(pace.dIn)} ${PY(pace.end)}`} fill="none" strokeWidth="2" strokeDasharray="2 4" style={{ stroke: 'rgb(var(--expense))' }} />}
                        <path d={`M${PX(1)} ${PY(0)} ` + pace.cum.map(([d, v]) => `L${PX(d).toFixed(1)} ${PY(v).toFixed(1)}`).join(' ')} fill="none" strokeWidth="3" strokeLinejoin="round" style={{ stroke: 'rgb(var(--expense))' }} />
                        <text x={pl} y={PH - 6} fontSize="11" style={{ fill: 'rgb(var(--text-secondary))' }}>1.</text>
                        <text x={PW - pr} y={PH - 6} fontSize="11" textAnchor="end" style={{ fill: 'rgb(var(--text-secondary))' }}>{pace.dIn}.</text>
                      </svg>
                    );
                  })()}
                </div>
                <div className="flex flex-wrap gap-3 text-small text-secondary"><span className="text-expense-ink">━ {t('mvPaceSpent')}</span><span>┅ {t('mvPaceEven')}</span><span className="text-expense-ink">┄ {t('mvPaceRate')}</span></div>
              </section>
            )}
            <section className="card p-4 min-w-0">
              <h3 className="text-title font-semibold text-primary">{t('mvBarsTitle')}</h3>
              <p className="text-small text-secondary mt-1 leading-snug">{t('mvBarsText')}</p>
              <div ref={barRef} className="mt-2">
                <svg direction="ltr" width={BW} height={BH} viewBox={`0 0 ${BW} ${BH}`} role="img" aria-label={t('mvBarsTitle')} style={{ direction: 'ltr', display: 'block' }}>
                  <line x1="4" x2={BW - 4} y1={(BH - 20) / 2} y2={(BH - 20) / 2} style={{ stroke: 'rgb(var(--text-tertiary))' }} />
                  {barsAll.map((b, i) => {
                    const z = (BH - 20) / 2, h = Math.max(1, Math.abs(b.v) / bmax * (z - 6));
                    return <rect key={b.ym} x={4 + i * bw + 1} width={Math.max(2, bw - 2)} y={b.v >= 0 ? z - h : z} height={h} rx="2"
                      style={{ fill: b.v >= 0 ? 'rgb(var(--income))' : 'rgb(var(--expense))', fillOpacity: b.done ? 1 : 0.45 }}><title>{lab(b.ym)}: {fmt(b.v)}</title></rect>;
                  })}
                  {fitLabels(barsAll.map((b, i) => (i === 0 || b.ym.endsWith('-01') || i === barsAll.length - 1) && {
                    x: i === 0 ? 4 : i === barsAll.length - 1 ? BW - 4 : 4 + i * bw + bw / 2, anchor: i === 0 ? 'start' : i === barsAll.length - 1 ? 'end' : 'middle',
                    text: `${ymShortOf(b.ym, lang)} ${b.ym.slice(2, 4)}` }).filter(Boolean)).map(l => (
                    <text key={l.x} x={l.x} y={BH - 4} fontSize="11" textAnchor={l.anchor} style={{ fill: 'rgb(var(--text-secondary))' }}>{l.text}</text>
                  ))}
                </svg>
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-4 items-start">
            <section className="rounded-card bg-[#111827] text-white p-4 space-y-3 min-w-0">
              <h3 className="text-title font-semibold">{t('mvReadTitle')}</h3>
              <p className="text-body leading-relaxed text-white/90">{read}</p>
              <div className="flex flex-wrap gap-1.5">
                {asks.map(([label, fn]) => (
                  <button key={label} type="button" onClick={fn} className="min-h-[40px] px-3 rounded-xl border border-white/20 bg-white/10 text-small text-white text-start hover:bg-white/15">{label}</button>
                ))}
              </div>
              <button type="button" onClick={askAi} className="min-h-[40px] px-3 rounded-xl bg-white text-[#111827] text-small font-semibold"><i className="fa-solid fa-wand-magic-sparkles me-1.5"></i>{t('mvAskAi')}</button>
              <p className="text-small text-white/60">{t('mvAskAiHint')}</p>
            </section>

            <section className="card p-4 space-y-3 min-w-0">
              <h3 className="text-title font-semibold text-primary">{t('mvIncomes')}</h3>
              {incomeRows.map(r => (
                <div key={r.cat} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-small">
                    <span className="text-primary font-medium truncate">{r.cat}</span>
                    <span className={r.open ? 'text-secondary' : 'text-expense-ink'}>{r.open ? t('mvIncOpen') : t('mvIncEnds', { month: lab(monthAt(r.last)) })}</span>
                  </div>
                  <div className="h-2 rounded-full bg-subtle"><div className="h-2 rounded-full bg-income" style={{ width: `${Math.max(3, Math.min(100, (r.last + 1) / (n + 1) * 100))}%` }}></div></div>
                  {!r.open && !r.salary && <button type="button" onClick={() => keepGoing(r.cat)} className="text-small text-accent hover:underline">{t('mvKeepGoing')}</button>}
                </div>
              ))}
              {w.on && c.start && (
                <div className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-small"><span className="text-accent font-medium truncate">{w.name || t('mvJobDefault')}</span><span className="text-secondary">{t('mvIncFrom', { month: lab(c.start), amount: fmt(c.pay) })}</span></div>
                  <div className="h-2 rounded-full bg-subtle relative"><div className="absolute inset-y-0 end-0 rounded-full" style={{ insetInlineStart: `${Math.min(100, (startIdx - 1) / (n + 1) * 100)}%`, background: 'repeating-linear-gradient(90deg, rgb(var(--accent) / .6) 0 6px, transparent 6px 10px)' }}></div></div>
                </div>
              )}
              <div className="pt-2 border-t border-subtle space-y-1.5">
                <div className="flex items-baseline justify-between"><h4 className="text-body font-semibold text-primary">{t('mvComing')}</h4>
                  <button type="button" onClick={() => setView('book')} className="text-small text-accent hover:underline">{t('mvPlanSpend')}</button></div>
                {upcoming.length === 0 && <p className="text-small text-tertiary">{t('mvComingNone')}</p>}
                {upcoming.map(u => (
                  <div key={u.key} className="flex items-baseline justify-between gap-2 text-small">
                    <span className="min-w-0 truncate text-primary"><span className="text-secondary">{ymShortOf(u.ym, lang)} · </span>{u.name}{u.plan && <i className="fa-solid fa-flag text-warning ms-1.5"></i>}</span>
                    <span className="font-mono text-primary">{fmt(u.amount)}</span>
                  </div>
                ))}
              </div>
              {nextYm && (
                <button type="button" onClick={() => setAdvOpen(true)} className="w-full min-h-[44px] flex items-center justify-between gap-2 rounded-xl bg-subtle px-3 text-small text-primary hover:bg-subtle/70">
                  <span><i className="fa-solid fa-user-tie me-2 text-secondary"></i>{t('mvAdviser', { month: lab(nextYm, true) })}</span><i className="fa-solid fa-chevron-right text-tertiary"></i>
                </button>
              )}
            </section>
          </div>
          <p className="text-small text-tertiary">{t('mvModelNote')}</p>
          {advOpen && <AdviserSheet onClose={() => setAdvOpen(false)} />}
        </div>
      );
    }
