    // "Where the money went": ranked group bars for one finished month (vs last month and the plan),
    // a tap opens a group's items and an item opens its sheet; then the month's income split into what it went to.
    function WhereMoneyWent({ h }) {
      const { lang, t, fmt, showItemIn } = useContext(AppContext);
      const months = h.whereMonths;
      const [back, setBack] = useState(0); // months back from the newest finished month
      const [open, setOpen] = useState(null);
      const [all, setAll] = useState(false);
      const idx = Math.max(0, months.length - 1 - back);
      const w = useMemo(() => h.whereOf(months[idx]), [h, idx]);
      const mName = (p) => `${formatMonth(p.m, lang)} ${p.yr}`;
      const go = (d) => { setBack(b => Math.max(0, Math.min(months.length - 1, b - d))); setOpen(null); setAll(false); };
      const pct = (v, of) => `${Math.round(of > 0 ? v / of * 100 : 0)}%`;
      // A change against last month: more spent reads red with an up arrow, less reads green with a down arrow.
      const delta = (v, prev, cls = '') => {
        const d = v - prev;
        if (Math.abs(d) < 0.5) return <span className={`text-secondary ${cls}`}>±0</span>;
        return (
          <span className={`inline-flex items-center gap-1 font-mono ${d > 0 ? 'text-expense-ink' : 'text-income-ink'} ${cls}`}>
            <i className={`fa-solid ${d > 0 ? 'fa-arrow-up' : 'fa-arrow-down'} text-micro`}></i>{fmt(Math.abs(d))}
          </span>
        );
      };
      const TOP = 5;
      const many = w.groups.length > TOP + 1;
      const shown = many && !all ? w.groups.slice(0, TOP) : w.groups;
      const rest = many ? w.groups.slice(TOP) : [];
      const max = Math.max(1, ...w.groups.map(g => Math.max(g.v, g.plan || 0)));
      // Against the plan: only groups that have one (a group without a plan can't be over it).
      const planned = w.groups.filter(g => g.plan > 0);
      const planTotal = planned.reduce((s, g) => s + g.plan, 0);
      const planSpent = planned.reduce((s, g) => s + g.v, 0);
      const hasPrev = !!w.prevPos;
      const hasPlan = w.groups.some(g => g.plan > 0);

      const bar = (v, plan, color) => (
        <div className="relative h-2 rounded-full bg-subtle">
          <div className="absolute inset-y-0 start-0 rounded-full transition-all" style={{ width: `${Math.max(2, v / max * 100)}%`, background: color }}></div>
          {plan > 0 && <div className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-primary/70" style={{ insetInlineStart: `calc(${Math.min(100, plan / max * 100)}% - 1px)` }}></div>}
        </div>
      );
      const row = (g) => {
        const isOpen = open === g.id;
        const over = g.plan > 0 && g.v > g.plan + 0.5;
        return (
          <div key={g.id} className={`rounded-2xl transition-colors ${isOpen ? 'bg-subtle/60' : ''}`}>
            <button type="button" onClick={() => setOpen(isOpen ? null : g.id)} aria-expanded={isOpen}
              className="w-full text-start px-2 py-2 rounded-2xl active:scale-[.99] transition">
              <div className="flex items-start gap-2">
                <span className="w-2.5 h-2.5 mt-1 rounded-full shrink-0" style={{ background: g.color }}></span>
                <span className="flex-1 min-w-0 text-body font-medium text-primary leading-snug break-words">{g.name}</span>
                <span className="font-mono text-body font-semibold text-primary">{fmt(g.v)}</span>
                <i className={`fa-solid fa-chevron-down text-micro text-secondary mt-1.5 transition-transform ${isOpen ? 'rotate-180' : ''}`}></i>
              </div>
              <div className="ps-[18px] pe-5 pt-1.5">{bar(g.v, g.plan, 'rgb(var(--accent))')}</div>
              <div className="ps-[18px] pe-5 pt-1 flex items-center gap-2 text-small text-secondary">
                <span className="font-mono">{pct(g.v, w.total)}</span>
                {g.plan > 0 && <span className={over ? 'text-expense-ink' : ''}>· {over ? t('wgOverBy', { amount: fmt(g.v - g.plan) }) : t('wgOfPlan', { amount: fmt(g.plan) })}</span>}
                {hasPrev && <span className="ms-auto">{delta(g.v, g.prev)}</span>}
              </div>
            </button>
            {isOpen && (
              <div className="px-2 pb-2 space-y-0.5">
                {g.items.map(x => (
                  <button key={x.cat} type="button" onClick={() => showItemIn(w.pos, x.cat)}
                    className="w-full flex items-center gap-2 ps-[18px] pe-1 py-1.5 rounded-xl text-start hover:bg-subtle active:bg-subtle">
                    <span className="flex-1 min-w-0 text-small text-primary break-words">{x.cat}</span>
                    {hasPrev && <span className="text-small">{delta(x.v, x.prev)}</span>}
                    <span className="font-mono text-small font-medium text-primary w-16 text-end">{fmt(x.v)}</span>
                    <i className="fa-solid fa-chevron-right rtl:rotate-180 text-micro text-secondary"></i>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      };

      const f = w.flow;
      const parts = [['needs', f.needs], ['wants', f.wants], ['once', f.once], ['debt', f.debt], ['left', Math.max(0, f.left)]]
        .map(([k, v]) => ({ k, v, color: `rgb(var(--viz-${k}))` })).filter(x => x.v > 0.005);
      const flowTotal = Math.max(f.income, parts.reduce((s, x) => s + x.v, 0)) || 1;

      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <button type="button" onClick={() => go(-1)} disabled={idx <= 0} aria-label={t('wgPrevMonth')} className="w-9 h-9 rounded-full bg-subtle text-secondary disabled:opacity-30"><i className="fa-solid fa-chevron-left rtl:rotate-180 text-small"></i></button>
            <span className="text-title font-semibold text-primary">{mName(w.pos)}</span>
            <button type="button" onClick={() => go(1)} disabled={idx >= months.length - 1} aria-label={t('wgNextMonth')} className="w-9 h-9 rounded-full bg-subtle text-secondary disabled:opacity-30"><i className="fa-solid fa-chevron-right rtl:rotate-180 text-small"></i></button>
          </div>

          {w.groups.length === 0 ? <p className="text-small text-secondary">{t('wgNone')}</p> : (
            <>
              <div className="flex items-end justify-between gap-3 px-2">
                <div>
                  <div className="text-small text-secondary">{t('wgSpentIn', { month: formatMonth(w.pos.m, lang) })}</div>
                  <div className="text-figure font-bold font-mono text-primary leading-tight">{fmt(w.total)}</div>
                </div>
                <div className="text-end text-small space-y-0.5">
                  {hasPrev && <div className="text-secondary">{delta(w.total, w.prevTotal)} {t('wgVs', { month: formatMonth(w.prevPos.m, lang) })}</div>}
                  {planTotal > 0 && <div className={planSpent > planTotal + 0.5 ? 'text-expense-ink' : 'text-income-ink'}>{planSpent > planTotal + 0.5 ? t('wgOverBy', { amount: fmt(planSpent - planTotal) }) : t('wgUnderBy', { amount: fmt(planTotal - planSpent) })}</div>}
                </div>
              </div>

              <div className="space-y-0.5">
                {shown.map(row)}
                {many && !all && (
                  <button type="button" onClick={() => setAll(true)} className="w-full text-start px-2 py-2 rounded-2xl hover:bg-subtle">
                    <div className="flex items-center gap-2">
                      <span className="flex -space-x-1 shrink-0">{rest.slice(0, 3).map(g => <span key={g.id} className="w-2.5 h-2.5 rounded-full ring-2 ring-[rgb(var(--bg-surface))]" style={{ background: g.color }}></span>)}</span>
                      <span className="flex-1 min-w-0 text-body font-medium text-primary">{t('wgOther', { n: rest.length })}</span>
                      <span className="font-mono text-body font-semibold text-primary">{fmt(rest.reduce((s, g) => s + g.v, 0))}</span>
                      <i className="fa-solid fa-chevron-down text-micro text-secondary"></i>
                    </div>
                    <div className="ps-[18px] pe-5 pt-1 text-small text-secondary truncate">{rest.map(g => g.name).join(' · ')}</div>
                  </button>
                )}
              </div>
              {hasPlan && (
                <div className="flex items-center gap-1.5 px-2 text-small text-secondary">
                  <span className="w-0.5 h-3 rounded-full bg-primary/70"></span>{t('wgPlanMark')}
                  {hasPrev && <span className="ms-auto">{t('wgDeltaMark', { month: formatMonth(w.prevPos.m, lang) })}</span>}
                </div>
              )}
            </>
          )}

          {f.income > 0 && (
            <div className="space-y-2.5 pt-3 border-t border-subtle">
              <div className="flex items-baseline justify-between gap-2 px-2">
                <span className="text-body font-medium text-primary">{t('wgFlow')}</span>
                <span className="font-mono text-body font-semibold text-primary">{fmt(f.income)}</span>
              </div>
              <div className="flex gap-0.5 h-3 mx-2 rounded-full overflow-hidden" role="img" aria-label={parts.map(x => `${t('wg_' + x.k)} ${fmt(x.v)}`).join(', ')}>
                {parts.map(x => <div key={x.k} className="h-full first:rounded-s-full last:rounded-e-full transition-all" style={{ width: `${x.v / flowTotal * 100}%`, background: x.color, minWidth: 4 }}></div>)}
              </div>
              <div className="space-y-1.5 px-2">
                {parts.map(x => (
                  <div key={x.k} className="flex items-center gap-2 text-small min-w-0">
                    <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: x.color }}></span>
                    <span className="flex-1 min-w-0 text-primary">{t('wg_' + x.k)}</span>
                    <span className="font-mono text-secondary w-10 text-end">{pct(x.v, f.income)}</span>
                    <span className="font-mono font-medium text-primary w-20 text-end">{fmt(x.v)}</span>
                  </div>
                ))}
              </div>
              {f.left < -0.005
                ? <p className="px-2 text-small text-expense-ink font-medium">{t('wgShort', { amount: fmt(-f.left) })}</p>
                : <p className="px-2 text-small text-secondary">{t('wgKept', { amount: fmt(f.left), pct: pct(f.left, f.income) })}</p>}
            </div>
          )}
        </div>
      );
    }

    // Health: money health checks.
    // Shared state and actions come from MainApp through AppContext (see 08-app.jsx).
    // `cards` shows only those cards, one under the other (Plan › Savings uses the emergency fund and savings rate).
    function HealthScreen({ cards }) {
      const {
        lang, t, data, mutate, fmtCents, fmt, groupName, panel, isWantGroup, health, WISH_WAIT,
        setWishName, wishName, setShowAllYearly, showAllYearly, setWishAmount, wishAmount, pct,
        renderReview, renderAiTips, renderDataCheck, accountsTotal, moneyView,
      } = useContext(AppContext);

      // Each topic is its own card, so the page can spread over two columns on wide screens.
      const renderHealth = (only) => {
        const h = health;
        if (!h) return null;
        const sec = (icon, title, hint, body) => only && !only.includes(icon) ? null : panel({ id: 'health_' + icon, icon, title }, (
          <div className="space-y-2">
            {body}
            {hint && <div className="text-small pt-1"><Hint label={t('healthWhy')} text={hint} /></div>}
          </div>
        ));
        const bar = (v, max, color) => (
          <div className="h-2 rounded-full bg-subtle overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: `${max > 0 ? Math.max(0, Math.min(100, v / max * 100)) : 0}%`, background: color }}></div></div>
        );
        const monthsTone = h.months == null ? 'text-tertiary' : h.efLeft <= 0 ? 'text-income' : h.months < 1 ? 'text-warning-ink' : 'text-primary';
        const target = data.health.savePct / 100;
        const rateMax = Math.max(0.3, target, ...h.rates.map(r => Math.abs(r.rate || 0)));
        const w = h.wantRows[h.wantRows.length - 1];
        const tmin = Math.min(...h.trend.map(x => x.v), 0), tmax = Math.max(...h.trend.map(x => x.v), 1);
        const W = 300, H = 64, X = (i) => h.trend.length > 1 ? 6 + i * (W - 12) / (h.trend.length - 1) : W / 2, Y = (v) => H - 6 - (v - tmin) / (tmax - tmin || 1) * (H - 12);
        const groupsForToggle = data.groups.filter(g => g.kind !== 'oneoff');
        // Half-circle gauge from 0 to 6 months.
        const arc = (cx, cy, r, a0, a1) => {
          const pt = (a) => [cx + r * Math.cos(Math.PI * (1 - a)), cy - r * Math.sin(Math.PI * (1 - a))];
          const [x0, y0] = pt(a0), [x1, y1] = pt(a1);
          return `M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}`;
        };
        // The gauge runs to twice the goal (at least 6 months), so the goal sits on the arc as a tick.
        const efGoalM = data.health.efMonths, gMax = Math.max(6, Math.ceil(efGoalM) * 2);
        const gaugeV = Math.max(0, Math.min(gMax, h.months || 0)) / gMax, goalA = Math.min(1, efGoalM / gMax);
        const goalTick = [0, 1].map(k => [100 + (k ? 82 : 62) * Math.cos(Math.PI * (1 - goalA)), 96 - (k ? 82 : 62) * Math.sin(Math.PI * (1 - goalA))]);
        const needle = [100 + 62 * Math.cos(Math.PI * (1 - gaugeV)), 96 - 62 * Math.sin(Math.PI * (1 - gaugeV))];
        return (
          <>
            {sec('fa-umbrella', t('efTitle'), t('efHint'), (
              <div className="space-y-2">
                <div className="flex justify-center">
                  <svg viewBox="0 0 200 112" className="w-full h-auto" style={{ maxWidth: 260 }} role="img" aria-label={t('efTitle')}>
                    <defs>
                      <linearGradient id="efGrad" x1="0" x2="1" y1="0" y2="0">
                        <stop offset="0" stopColor={COLOR.expense} /><stop offset="0.45" stopColor={COLOR.warning} /><stop offset="1" stopColor={COLOR.income} />
                      </linearGradient>
                    </defs>
                    <path d={arc(100, 96, 72, 0, 1)} fill="none" stroke="currentColor" className="text-subtle" strokeOpacity="0.5" strokeWidth="14" strokeLinecap="round" />
                    {gaugeV > 0.005 && <path d={arc(100, 96, 72, 0, gaugeV)} fill="none" stroke="url(#efGrad)" strokeWidth="14" strokeLinecap="round" />}
                    <text x={100 + 86} y={99} textAnchor="middle" fontSize="9" fill="currentColor" className="text-tertiary">{gMax}</text>
                    <line x1={goalTick[0][0]} y1={goalTick[0][1]} x2={goalTick[1][0]} y2={goalTick[1][1]} stroke="currentColor" className="text-primary" strokeWidth="2" strokeLinecap="round" />
                    <text x={100 + 92 * Math.cos(Math.PI * (1 - goalA))} y={96 - 92 * Math.sin(Math.PI * (1 - goalA)) + 3} textAnchor="middle" fontSize="9" fontWeight="600" fill="currentColor" className="text-primary">{String(efGoalM).replace('.', lang === 'en' ? '.' : ',')}</text>
                    <text x={100 - 86} y={99} textAnchor="middle" fontSize="9" fill="currentColor" className="text-tertiary">0</text>
                    <line x1="100" y1="96" x2={needle[0]} y2={needle[1]} stroke="currentColor" className="text-primary" strokeWidth="2.5" strokeLinecap="round" />
                    <circle cx="100" cy="96" r="5" fill="currentColor" className="text-primary" />
                    <text x="100" y="76" textAnchor="middle" fontSize="20" fontWeight="700" fill="currentColor" className={monthsTone}>{h.months == null ? '–' : h.months.toFixed(1).replace('.', lang === 'en' ? '.' : ',')}</text>
                  </svg>
                </div>
                <div className="flex items-baseline justify-between gap-2 -mt-1">
                  <span className={`text-body font-semibold ${monthsTone}`}>{h.months == null ? '–' : t('efMonths', { n: h.months.toFixed(1).replace('.', lang === 'en' ? '.' : ',') })}</span>
                  <span className="text-small text-secondary text-end">{t('efCore', { amount: fmt(h.core) })}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-small">
                  {[[t('efHave'), h.saved], [t('efGoalTile', { n: String(efGoalM).replace('.', lang === 'en' ? '.' : ',') }), h.efGoal], [t('efToGo'), h.efLeft]].map(([l, v]) => (
                    <div key={l} className="rounded-lg bg-subtle/70 px-2 py-1.5 min-w-0"><div className="text-tertiary truncate">{l}</div><div className="font-mono text-primary truncate">{v == null ? '–' : fmt(v)}</div></div>
                  ))}
                </div>
                {h.core > 0 && (() => {
                  // The goal: a chosen number of months of core costs, and how far there is still to go.
                  const goal = h.efGoal, left = h.efLeft;
                  return (
                    <div className="rounded-xl bg-subtle/60 px-3 py-2.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-small text-secondary">{t('efGoal')}</span>
                      </div>
                      <GoalSlider value={data.health.efMonths} min={1} max={12} step={0.5} unit={t('efUnit')} label={t('efGoal')} lang={lang}
                        onChange={(v) => mutate(d => { d.health.efMonths = v; })} />
                      {bar(h.saved, goal, left > 0 ? COLOR.warning : COLOR.income)}
                      <div className="text-small text-primary">{left > 0 ? t('efGoalLeft', { have: fmt(h.saved), goal: fmt(goal), left: fmt(left) }) : t('efGoalDone', { goal: fmt(goal) })}</div>
                      {left > 0 && moneyView && (moneyView.efBy || moneyView.savPlanned) && <div className="text-small text-secondary">{!moneyView.efBy ? t('efPlanLate', { n: moneyView.months.length })
                        : moneyView.savPlanned ? t('efPlan', { month: ymLabelOf(moneyView.efBy, lang, true) }) : t('efPace', { amount: fmt(h.pace), month: ymLabelOf(moneyView.efBy, lang, true) })}</div>}
                    </div>
                  );
                })()}
                <p className="text-small text-tertiary leading-snug">{h.hasSavings ? t('efCounts', { amount: fmt(accountsTotal) }) : t('efNoSavings')}{h.forGoals > 0 ? ' ' + t('efGoalsOff', { amount: fmt(h.forGoals) }) : ''}</p>
              </div>
            ))}

            {h.rates.some(r => r.income > 0 || r.spent > 0) && sec('fa-chart-column', t('ioTitle'), t('ioHint'), (() => {
              // Real income against real spending, month by month (loans, savings and deposits left out).
              const max = Math.max(1, ...h.rates.map(r => Math.max(r.income, r.spent)));
              const done = h.rates.filter(r => !r.now);
              const avgIn = done.length ? done.reduce((a, r) => a + r.income, 0) / done.length : 0;
              const avgOut = done.length ? done.reduce((a, r) => a + r.spent, 0) / done.length : 0;
              return (
                <div className="space-y-2">
                  <div className="flex items-end gap-2 h-28">
                    {h.rates.map(r => (
                      <div key={`${r.yr}|${r.m}`} className={`flex-1 min-w-0 flex flex-col items-center gap-1 h-full justify-end ${r.now ? 'opacity-60' : ''}`}>
                        <div className="w-full flex items-end justify-center gap-0.5 h-full">
                          <div className="w-1/2 rounded-t" style={{ height: `${Math.max(2, r.income / max * 100)}%`, background: COLOR.income }} title={fmt(r.income)}></div>
                          <div className="w-1/2 rounded-t" style={{ height: `${Math.max(2, r.spent / max * 100)}%`, background: r.spent > r.income ? COLOR.expense : COLOR.accent }} title={fmt(r.spent)}></div>
                        </div>
                        <span className="text-small text-tertiary truncate">{formatMonth(r.m, lang)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-3 text-small text-secondary flex-wrap">
                    <span><span className="inline-block w-2 h-2 rounded-full me-1" style={{ background: COLOR.income }}></span>{t('ioIn')} · {t('ioAvg', { amount: fmt(avgIn) })}</span>
                    <span><span className="inline-block w-2 h-2 rounded-full me-1" style={{ background: COLOR.accent }}></span>{t('ioOut')} · {t('ioAvg', { amount: fmt(avgOut) })}</span>
                  </div>
                </div>
              );
            })())}

            {sec('fa-piggy-bank', t('srTitle'), t('srHint'), (
              <div className="space-y-2">
                <div className="flex items-end gap-1.5 h-20">
                  {h.rates.map(r => {
                    const v = r.rate == null ? 0 : r.rate;
                    return (
                      <div key={`${r.yr}|${r.m}`} className="flex-1 min-w-0 flex flex-col items-center gap-1 h-full justify-end">
                        <span className={`text-small font-mono ${r.rate == null ? 'text-tertiary' : v < 0 ? 'text-expense' : v >= target && target > 0 ? 'text-income' : 'text-primary'}`}>{pct(r.rate)}</span>
                        <div className={`w-full rounded-t ${r.now ? 'opacity-60' : ''}`} style={{ height: `${Math.max(2, Math.abs(v) / rateMax * 44)}px`, background: v < 0 ? COLOR.expense : COLOR.accent }}></div>
                        <span className="text-small text-tertiary truncate">{formatMonth(r.m, lang)}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="space-y-1">
                  <span className="text-small text-secondary">{t('srRule')}{data.health.savePct === 0 ? ` · ${t('srOff')}` : ''}</span>
                  <GoalSlider value={data.health.savePct} min={0} max={50} step={1} unit="%" label={t('srRule')} lang={lang}
                    onChange={(v) => mutate(d => { if (!d.health.savePct) d.health.savSkip = []; d.health.savePct = v; })} />
                </div>
                {data.health.savePct > 0 && (
                  <div className="rounded-xl bg-subtle/60 px-3 py-2 text-small text-primary">
                    {t('srPayday', { amount: fmt(h.setAside), pct: data.health.savePct, income: fmt(h.incomeNow) })}
                    <div className="mt-1.5">{bar(h.movedNow, h.setAside, COLOR.income)}</div>
                    <div className="mt-1 text-small text-secondary">{h.movedNow >= h.setAside - 0.005 ? t('srDone') : t('srSoFar', { amount: fmt(h.movedNow) })}</div>
                  </div>
                )}
              </div>
            ))}

            {sec('fa-scale-balanced', t('nwTitle'), t('nwHint'), (
              <div className="space-y-2">
                <div className="flex items-baseline justify-between text-small">
                  <span className="text-secondary">{t('nwShare', { month: formatMonth(w.m, lang) })}</span>
                  <span className={`font-mono font-semibold ${w.share > 0.3 ? 'text-expense' : 'text-primary'}`}>{pct(w.share)}</span>
                </div>
                {bar(w.wants, w.total, COLOR.wants)}
                <div className="flex gap-3 text-small text-tertiary">
                  {h.wantRows.slice(0, -1).map(r => <span key={`${r.yr}|${r.m}`}>{formatMonth(r.m, lang)} {pct(r.share)}</span>)}
                </div>
                {h.rising && <p className="text-small text-expense">{t('nwRising')}</p>}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {groupsForToggle.map(g => {
                    const want = isWantGroup(g.id);
                    return (
                      <button key={g.id} type="button" onClick={() => mutate(d => { d.health.wants[g.id] = !want; })}
                        className={`px-2.5 py-1 rounded-full text-small border ${want ? 'border-pink-500/40 bg-pink-500/10 text-pink-600 dark:text-pink-300' : 'border-subtle bg-subtle text-secondary'}`}>
                        {groupName(g)} · {want ? t('nwWant') : t('nwNeed')}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {sec('fa-chart-pie', t('wgTitle'), t('wgHint'), <WhereMoneyWent h={h} />)}

            {sec('fa-calendar-days', t('ycTitle'), t('ycHint'), (
              <div className="space-y-1.5">
                {(() => {
                  const byG = {};
                  h.yearly.forEach(x => { byG[x.gid] = (byG[x.gid] || 0) + x.year; });
                  const all = Object.values(byG).reduce((s, v) => s + v, 0) || 1;
                  const parts = data.groups.filter(g => byG[g.id] > 0).map(g => ({ g, v: byG[g.id] })).sort((a, b) => b.v - a.v);
                  return (
                    <div className="space-y-1.5 pb-2">
                      <div className="flex rounded-full overflow-hidden" style={{ height: 12 }}>
                        {parts.map(({ g, v }) => <div key={g.id} style={{ width: `${v / all * 100}%`, background: GROUP_HEX[g.color] || GROUP_HEX.gray }} title={`${groupName(g)} ${fmt(v)}`}></div>)}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-small">
                        {parts.map(({ g, v }) => (
                          <span key={g.id} className="flex items-center gap-1.5 text-secondary"><span className="w-2 h-2 rounded-full" style={{ background: GROUP_HEX[g.color] || GROUP_HEX.gray }}></span>{groupName(g)} <span className="font-mono text-primary">{fmt(v)}</span></span>
                        ))}
                      </div>
                    </div>
                  );
                })()}
                {(showAllYearly ? h.yearly : h.yearly.slice(0, 6)).map(x => (
                  <div key={x.cat} className="flex items-center justify-between gap-2 text-small">
                    <span className="truncate text-primary">{x.cat}</span>
                    <span className="font-mono text-secondary shrink-0">{x.every > 1 && <span className="font-sans text-small text-tertiary me-1.5">{t('ycEvery', { n: x.every })}</span>}{fmtCents(x.amount).replace(/[.,]00(?=\D*$)/, '')} × {x.times} = <span className="text-primary font-semibold">{fmt(x.year)}</span></span>
                  </div>
                ))}
                {h.yearly.length > 6 && (
                  <button onClick={() => setShowAllYearly(v => !v)} className="text-small text-accent hover:underline">
                    {showAllYearly ? t('ycShowLess') : t('ycShowAll', { n: h.yearly.length })}
                  </button>
                )}
                <div className="flex justify-between text-small border-t border-subtle pt-1.5">
                  <span className="text-secondary">{t('ycAll')}</span><span className="font-mono font-semibold text-primary">{fmt(h.yearly.reduce((s, x) => s + x.year, 0))}</span>
                </div>
                {h.subsYear > 0 && <div className="flex justify-between text-small"><span className="text-secondary">{t('ycSubs')}</span><span className="font-mono text-primary">{fmt(h.subsYear)}</span></div>}
                {h.fees.length > 0 && (
                  <div className="flex justify-between text-small"><span className="text-secondary">{t('ycFees')}</span><span className="font-mono text-expense">{fmt(h.fees.reduce((s, x) => s + x.total, 0))}</span></div>
                )}
              </div>
            ))}

            {sec('fa-hand-holding-dollar', t('dbTitle'), t('dbHint'), h.debts.length === 0 ? <p className="text-small text-tertiary">{t('dbNone')}</p> : (
              <div className="space-y-1.5">
                {h.debts.map((i, n) => (
                  <div key={i.id} className="flex items-center justify-between gap-2 text-small">
                    <span className="truncate text-primary">{n + 1}. {i.person}</span>
                    <span className="shrink-0 flex items-center gap-2">
                      <span className={`px-1.5 py-0.5 rounded text-small font-mono ${i.rate > 8 ? 'bg-expense/15 text-expense' : 'bg-subtle text-secondary'}`}>{i.rate ? `${String(i.rate).replace('.', lang === 'en' ? '.' : ',')} %` : '0 %'}</span>
                      <span className="font-mono text-primary">{fmt(i.left)}</span>
                    </span>
                  </div>
                ))}
                {h.debts.some(i => i.rate > 8) && <p className="text-small text-expense">{t('dbExpensive')}</p>}
              </div>
            ))}

            {sec('fa-chart-line', t('wtTitle'), t('wtHint'), (
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-small text-secondary">{t('wtNow')}</span>
                  <span className={`text-heading font-semibold font-mono ${h.netWorth < 0 ? 'text-expense' : 'text-primary'}`}>{h.netWorth == null ? '–' : fmt(h.netWorth)}</span>
                </div>
                <div className="text-small text-tertiary font-mono">{h.money == null ? '' : `${fmt(h.money)} − ${fmt(h.debtTotal)}${h.owedToUs > 0 ? ` + ${fmt(h.owedToUs)}` : ''}`}</div>
                {h.trend.length > 1 && (
                  <svg viewBox={`0 0 ${W} ${H + 14}`} className="w-full h-auto" style={{ maxWidth: 420 }} role="img" aria-label={t('wtTitle')}>
                    {tmin < 0 && <line x1="0" x2={W} y1={Y(0)} y2={Y(0)} stroke="currentColor" className="text-tertiary" strokeDasharray="3 3" strokeWidth="0.6" />}
                    <defs>
                      <linearGradient id="nwGrad" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={COLOR.accent} stopOpacity="0.35" /><stop offset="1" stopColor={COLOR.accent} stopOpacity="0" /></linearGradient>
                    </defs>
                    <path d={`M ${X(0)} ${H - 6} ${h.trend.map((p, i) => `L ${X(i)} ${Y(p.v)}`).join(' ')} L ${X(h.trend.length - 1)} ${H - 6} Z`} fill="url(#nwGrad)" />
                    <polyline fill="none" stroke={COLOR.accent} strokeWidth="2" strokeLinejoin="round" points={h.trend.map((p, i) => `${X(i)},${Y(p.v)}`).join(' ')} />
                    {h.trend.map((p, i) => <circle key={i} cx={X(i)} cy={Y(p.v)} r={p.now ? 3.5 : 2} fill={p.now ? COLOR.income : COLOR.accent} />)}
                    {h.trend.map((p, i) => (i === 0 || i === h.trend.length - 1 || i % 2 === 0) && (
                      <text key={'l' + i} x={X(i)} y={H + 11} textAnchor={i === 0 ? 'start' : i === h.trend.length - 1 ? 'end' : 'middle'} fontSize="9" fill="currentColor" className="text-tertiary">{lang === 'ar' ? (ALL_MONTHS.indexOf(p.label) + 1) : formatMonth(p.label, lang)}</text>
                    ))}
                  </svg>
                )}
              </div>
            ))}
          </>
        );
      };
      // Looking back: last month, the trend and what's regular. (Plan › Ahead looks forward, Plan › Savings has the emergency fund.)
      const h = health;
      if (cards) return <div className="space-y-4 min-w-0">{renderHealth(cards)}</div>;
      return (
        <div className="grid grid-cols-1 gap-4 lg:gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start">
          <div className="space-y-4 min-w-0">
            {renderHealth(['fa-chart-pie', 'fa-chart-column'])}
          </div>
          <div className="space-y-4 min-w-0">
            {renderHealth(['fa-calendar-days', ...(h && h.debts.length ? ['fa-hand-holding-dollar'] : [])])}
          </div>
        </div>
      );
    }


    // The 72-hour wishlist (lives in Plan › Savings, under the goals).
    function WishlistCard() {
      const { t, data, mutate, fmt, panel, WISH_WAIT, setWishName, wishName, setWishAmount, wishAmount } = useContext(AppContext);
      const addWish = () => {
        const amount = Math.round((parseFloat(String(wishAmount).replace(',', '.')) || 0) * 100) / 100;
        if (!wishName.trim()) return;
        mutate(d => { d.wishlist.push({ id: 'w' + Date.now().toString(36), name: wishName.trim(), amount, added: new Date().toISOString(), status: 'wait', decided: null }); });
        setWishName(''); setWishAmount('');
      };
      const decideWish = (id, status) => mutate(d => { const w = d.wishlist.find(x => x.id === id); if (w) { w.status = status; w.decided = new Date().toISOString(); } });
      const removeWish = (id) => mutate(d => { d.wishlist = d.wishlist.filter(x => x.id !== id); });
      const renderWishlist = () => {
        const now = Date.now();
        const open = data.wishlist.filter(x => x.status === 'wait');
        const skipped = data.wishlist.filter(x => x.status === 'skipped');
        const savedBySkipping = skipped.reduce((s, x) => s + x.amount, 0);
        return panel({ id: 'wishlist', icon: 'fa-hourglass-half', title: t('wlTitle'), sub: savedBySkipping > 0 ? t('wlSaved', { amount: fmt(savedBySkipping) }) : t('wlSub') }, (
          <div className="space-y-2.5">
            <div className="flex gap-2">
              <input data-free value={wishName} onChange={(e) => setWishName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addWish()} placeholder={t('wlNamePh')}
                className="flex-1 min-w-0 bg-subtle border border-subtle rounded-lg px-2.5 py-2 text-body text-primary outline-none focus:border-strong" />
              <input data-free value={wishAmount} onChange={(e) => setWishAmount(cleanAmount(e.target.value))} onKeyDown={(e) => e.key === 'Enter' && addWish()} inputMode="decimal" placeholder="€" style={{ width: 80 }}
                className="shrink-0 bg-subtle border border-subtle rounded-lg px-2.5 py-2 text-body text-primary text-end font-mono outline-none focus:border-strong" />
              <button onClick={addWish} aria-label={t('wlAdd')} className="w-10 rounded-lg bg-primary text-surface"><i className="fa-solid fa-plus text-small"></i></button>
            </div>
            {open.length === 0 && <p className="text-small text-tertiary">{t('wlEmpty')}</p>}
            {open.map(x => {
              const left = new Date(x.added).getTime() + WISH_WAIT - now;
              const ready = left <= 0;
              return (
                <div key={x.id} className="flex items-center gap-2 rounded-xl bg-subtle/60 ps-3 pe-1.5 py-1.5">
                  <div className="flex-1 min-w-0">
                    <div className="text-body text-primary truncate">{x.name}</div>
                    <div className={`text-small ${ready ? 'text-income' : 'text-tertiary'}`}>{ready ? t('wlReady') : t('wlWait', { h: Math.ceil(left / 3600000) })}</div>
                  </div>
                  {x.amount > 0 && <span className="font-mono text-small text-primary">{fmt(x.amount)}</span>}
                  {ready ? (
                    <>
                      <button onClick={() => decideWish(x.id, 'skipped')} className="px-2 py-1 rounded-lg bg-income/15 text-income text-small font-medium">{t('wlSkip')}</button>
                      <button onClick={() => decideWish(x.id, 'bought')} className="px-2 py-1 rounded-lg bg-surface text-secondary text-small">{t('wlBuy')}</button>
                    </>
                  ) : (
                    <button onClick={() => decideWish(x.id, 'skipped')} className="px-2 py-1 rounded-lg bg-surface text-secondary text-small">{t('wlSkip')}</button>
                  )}
                  <button onClick={() => removeWish(x.id)} aria-label={t('deleteCategoryBtn')} className="w-7 h-7 rounded-full text-tertiary hover:text-primary"><i className="fa-solid fa-xmark text-small"></i></button>
                </div>
              );
            })}
            {skipped.length > 0 && <p className="text-small text-secondary">{t(skipped.length === 1 ? 'wlSkipped1' : 'wlSkippedN', { n: skipped.length, amount: fmt(savedBySkipping) })}</p>}
          </div>
        ));
      };

      return renderWishlist();
    }
