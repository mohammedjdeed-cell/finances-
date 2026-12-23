    // Budget adviser: does this month add up? If not, what to trim, move or pause, in a sensible order
    // (see adviseBudget in 03). Every suggestion is a tick box; nothing changes until Apply, and Undo
    // takes it all back. Works on the app's own numbers only; nothing leaves the device.
    function AdviserSheet({ onClose }) {
      const { t, data, fmt, getTarget, getNode, limitSpent, planPaid, isReceiptItem, getMeta, groupName, mutateWithUndo, nowIdx, monthLabel, accountsTotal, forwardTimeline, nowFigures } = useContext(AppContext);
      const [off, setOff] = useState(0);
      const [scope, setScope] = useState('one');
      const [skip, setSkip] = useState({});
      const [edit, setEdit] = useState({});
      const pos = TIMELINE[Math.max(0, nowIdx) + off] || TIMELINE[Math.max(0, nowIdx)];
      const ym = ymOf(pos.yr, pos.m);
      const model = useMemo(() => {
        const exp = data.categories.expenses.filter(c => !getMeta('expenses', c).move);
        const groupOf = (c) => data.groups.find(g => g.id === getMeta('expenses', c).bracket);
        const income = data.categories.incomes.filter(c => !getMeta('incomes', c).move)
          .reduce((a, c) => a + expectedIncome(getNode('incomes', c, pos.yr, pos.m)), 0);
        // Everything with an amount of its own: bills, one-time items (also those in a day-to-day group). Once paid, the paid amount counts.
        const bills = exp.filter(c => { const g = groupOf(c); return !g || g.kind !== 'variable' || getMeta('expenses', c).oneTime; }).map(c => {
          const n = getNode('expenses', c, pos.yr, pos.m);
          return { cat: c, amount: knownAmount(n), paid: n.actual > 0, sub: getMeta('expenses', c).bracket === 'subs' };
        }).filter(x => x.amount > 0);
        // Plans already paid from a day-to-day category: outside its limit, and nothing left to move.
        exp.filter(isReceiptItem).forEach(c => { const v = planPaid(c, pos.yr, pos.m); if (v > 0) bills.push({ cat: c, amount: v, paid: true, sub: false, plan: true }); });
        // A paid subscription can't be dropped any more this month.
        const billsIn = bills.map(b => ({ ...b, sub: b.sub && !b.paid }));
        const plans = openPlansIn(data, ym).map(p => ({ id: p.id, cat: p.cat, amount: p.amount || 0 })).filter(p => p.amount > 0);
        const groups = data.groups.filter(g => g.kind === 'variable').map(g => {
          const cats = exp.filter(c => getMeta('expenses', c).bracket === g.id && !getMeta('expenses', c).oneTime);
          let sum = 0, k = 0;
          for (let i = 1; i <= 3; i++) { const p = TIMELINE[Math.max(0, nowIdx) - i]; if (!p) break; sum += cats.reduce((a, c) => a + limitSpent(c, p.yr, p.m), 0); k++; }
          const spent = cats.reduce((a, c) => a + limitSpent(c, pos.yr, pos.m), 0);
          return { id: g.id, g, target: getTarget(g.id, pos.yr, pos.m), avg3: k ? Math.round(sum / k) : 0, std: stdPlanFor(g.id, 'modest', 2), spent };
        });
        // Savings of the month: the amount planned for it, else the "save first" share. A month planned with 0 saves nothing.
        const savNodes = data.categories.expenses.filter(c => getMeta('expenses', c).move === 'savings').map(c => getNode('expenses', c, pos.yr, pos.m));
        const planned = savNodes.some(n => n.actual > 0) ? 0 : round2(savNodes.reduce((a, n) => a + n.budget, 0));
        const save = planned > 0 ? planned : (data.health.savSkip || []).includes(ym) ? 0 : data.health.savePct > 0 ? Math.round(income * data.health.savePct) / 100 : 0;
        // What the month starts with has to carry a shortfall, not today's balance: in the current month today's
        // balance already lacks the rent, and the salary may still be on its way. Loans and deposits of the month count too.
        const real = data.accounts.some(a => a.kind !== 'savings' && a.updated);
        const nowRow = forwardTimeline[Math.max(0, nowIdx)], row = forwardTimeline[Math.max(0, nowIdx) + off] || nowRow;
        const start = !nowFigures ? accountsTotal : real ? accountsTotal - nowFigures.inSoFar + nowFigures.outSoFar : nowFigures.start;
        // Money put into savings is already in the savings rule above, so it isn't taken off twice.
        const saved = save > 0 ? data.categories.expenses.filter(c => getMeta('expenses', c).move === 'savings')
          .reduce((a, c) => a + knownAmount(getNode('expenses', c, pos.yr, pos.m)), 0) : 0;
        const buffer = round2(start + (off ? nowRow.projectedNet : 0) + row.moveIn - row.moveOut + saved);
        return { income, bills: billsIn, plans, groups, save, savePlanned: planned > 0, buffer, res: adviseBudget({ income, bills: billsIn, plans, groups, save, buffer }) };
      }, [data, ym, nowIdx, accountsTotal, forwardTimeline]);
      const { res } = model;
      const keyOf = (s) => `${s.kind}|${s.id}`;
      // A limit row's target can be typed over; what it saves follows.
      const stepsNow = res.steps.map(s => {
        const v = edit[keyOf(s)];
        if (s.kind !== 'limit' || v === undefined || v === '' || isNaN(+v)) return s;
        const to = Math.max(0, Math.round(+v * 100) / 100);
        // A limit below what's already spent saves nothing more.
        const spent = model.groups.find(x => x.id === s.id)?.spent || 0;
        return { ...s, to, saves: Math.round((Math.max(s.from, spent) - Math.max(to, spent)) * 100) / 100 };
      });
      const chosen = stepsNow.filter(s => !skip[keyOf(s)]);
      const after = Math.round((res.before + chosen.reduce((a, s) => a + s.saves, 0)) * 100) / 100;
      const plansSum = model.plans.reduce((a, x) => a + x.amount, 0) + model.bills.reduce((a, x) => a + (x.plan ? x.amount : 0), 0);
      const over = round2(model.groups.reduce((a, g) => a + Math.max(0, g.spent - g.target), 0));
      const label = (s) => {
        if (s.kind === 'limit') { const g = model.groups.find(x => x.id === s.id); return t(s.why === 'avg' ? 'advLimitAvg' : 'advLimitTrim', { group: g ? groupName(g.g) : s.id, from: fmt(s.from), avg: fmt(g ? g.avg3 : 0) }); }
        if (s.kind === 'plan') return t('advPlan', { item: s.cat, amount: fmt(s.from) });
        if (s.kind === 'sub') return t('advSub', { item: s.cat, amount: fmt(s.from) });
        return t('advSave', { amount: fmt(s.from) });
      };
      const apply = () => {
        const i0 = TIMELINE.findIndex(x => x.yr === pos.yr && x.m === pos.m);
        mutateWithUndo(d => {
          chosen.forEach(s => {
            if (s.kind === 'limit') {
              if (!d.targets[s.id]) d.targets[s.id] = {};
              TIMELINE.forEach(({ yr, m }, idx) => {
                if (idx < i0 || (scope === 'one' && idx !== i0)) return;
                if (!d.targets[s.id][yr]) d.targets[s.id][yr] = {};
                d.targets[s.id][yr][m] = s.to;
              });
            } else if (s.kind === 'plan') {
              const p = (d.plans || []).find(x => x.id === s.id); if (p) p.ym = ymAdd(p.ym, 1);
            } else if (s.kind === 'sub') {
              TIMELINE.forEach(({ yr, m }, idx) => {
                if (idx < i0 || (scope === 'one' && idx !== i0)) return;
                const n = d.values[yr]?.expenses?.[s.cat]?.[m];
                if (n && !(n.actual > 0)) n.budget = 0;
              });
            } else if (s.kind === 'save') {
              if (model.savePlanned) planSavings(d, d.categories.expenses.find(c => (d.meta.expenses[c] || {}).move === 'savings'), [ym], 0);
              else d.health.savePct = 0;
            }
          });
        }, t('advApplied', { n: chosen.length }));
        onClose();
      };
      const chip = (on, text, fn) => (
        <button type="button" onClick={fn} aria-pressed={on}
          className={`px-2.5 py-1 rounded-full text-small border ${on ? 'border-accent bg-accent/10 text-accent font-medium' : 'border-subtle text-secondary'}`}>{text}</button>
      );
      const row = (l, v, cls = 'text-primary', bold) => (
        <div className={`flex items-center justify-between gap-3 text-small ${bold ? 'font-semibold border-t border-subtle pt-1.5' : ''}`}>
          <span className="text-secondary">{l}</span><span className={`font-mono ${cls}`}>{v}</span>
        </div>
      );
      return (
        <Modal title={<><i className="fa-solid fa-user-tie text-accent"></i>{t('advTitle')}</>} onClose={onClose} size="max-w-lg">
          <div className="space-y-4">
            <div className="flex items-center gap-1.5 flex-wrap">
              {chip(off === 0, monthLabel(TIMELINE[Math.max(0, nowIdx)].yr, TIMELINE[Math.max(0, nowIdx)].m), () => { setOff(0); setSkip({}); setEdit({}); })}
              {TIMELINE[Math.max(0, nowIdx) + 1] && chip(off === 1, monthLabel(TIMELINE[Math.max(0, nowIdx) + 1].yr, TIMELINE[Math.max(0, nowIdx) + 1].m), () => { setOff(1); setSkip({}); setEdit({}); })}
            </div>
            <div className="rounded-2xl bg-subtle/60 p-3 space-y-1.5">
              {row(t('advIncome'), fmt(model.income), 'text-income')}
              {row(t('advBills'), '− ' + fmt(model.bills.reduce((a, x) => a + (x.plan ? 0 : x.amount), 0)), 'text-expense')}
              {plansSum > 0 && row(t('advPlans'), '− ' + fmt(plansSum), 'text-expense')}
              {row(t('advLimits'), '− ' + fmt(model.groups.reduce((a, g) => a + g.target, 0)), 'text-expense')}
              {over > 0 && row(t('advOver'), '− ' + fmt(over), 'text-expense')}
              {model.save > 0 && row(model.savePlanned ? t('spTitle') : t('advSaveRow', { pct: data.health.savePct }), '− ' + fmt(model.save), 'text-expense')}
              {row(res.before >= 0 ? t('advLeft') : t('advShort'), fmt(Math.abs(res.before)), res.before >= 0 ? 'text-income' : 'text-expense', true)}
            </div>
            {res.steps.length === 0 ? (
              <div className="rounded-2xl border border-income/30 bg-income/[0.06] p-3 text-small text-primary leading-snug">
                <i className="fa-solid fa-circle-check text-income me-1.5"></i>{res.spare > 0 ? t('advOkSpare', { amount: fmt(res.spare) }) : t('advOk')}
              </div>
            ) : (
              <>
                <p className="text-small text-secondary leading-snug">{t('advIntro')}</p>
                <div className="space-y-1.5">
                  {stepsNow.map(s => {
                    const k = keyOf(s), on = !skip[k];
                    return (
                      <label key={k} className={`flex items-start gap-2.5 rounded-xl px-3 py-2 cursor-pointer ${on ? 'bg-accent/[0.06] border border-accent/30' : 'bg-subtle/50 border border-subtle'}`}>
                        <input type="checkbox" checked={on} onChange={() => setSkip(x => ({ ...x, [k]: on }))} className="mt-1 w-4 h-4" />
                        <span className="flex-1 min-w-0 text-small text-primary leading-snug">{label(s)}
                          {s.kind === 'limit' && (
                            <span className="mt-1 flex items-center gap-1.5 text-secondary">{t('advNewLimit')}
                              <input type="text" inputMode="decimal" value={edit[k] ?? String(s.to)} onClick={e => e.preventDefault()}
                                onChange={e => setEdit(x => ({ ...x, [k]: e.target.value.replace(',', '.') }))}
                                className="w-20 px-2 py-0.5 rounded-lg border border-subtle bg-surface text-primary font-mono text-small" /></span>
                          )}
                        </span>
                        <span className={`font-mono text-small shrink-0 ${s.saves >= 0 ? 'text-income' : 'text-expense'}`}>{s.saves >= 0 ? '+' : '−'}{fmt(Math.abs(s.saves))}</span>
                      </label>
                    );
                  })}
                </div>
                <div className="rounded-2xl bg-subtle/60 p-3 space-y-1">
                  {row(after >= 0 ? t('advAfter') : t('advAfterShort'), fmt(Math.abs(after)), after >= 0 ? 'text-income' : 'text-expense', true)}
                  {after < 0 && (
                    <p className={`text-small leading-snug ${model.buffer >= -after ? 'text-secondary' : 'text-expense font-medium'}`}>
                      {model.buffer >= -after ? t('advCovered', { amount: fmt(-after), buffer: fmt(model.buffer) }) : t('advNotCovered', { amount: fmt(-after), buffer: fmt(model.buffer) })}
                    </p>
                  )}
                </div>
                {chosen.some(s => s.kind === 'limit' || s.kind === 'sub') && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-small text-secondary me-1">{t('tgtScopeLabel')}</span>
                    {chip(scope === 'one', t('tgtOnlyMonth', { month: monthLabel(pos.yr, pos.m) }), () => setScope('one'))}
                    {chip(scope === 'on', t('tgtFromMonth'), () => setScope('on'))}
                  </div>
                )}
                <button onClick={apply} disabled={!chosen.length} className="w-full px-4 py-2.5 rounded-xl bg-accent text-white text-body font-semibold disabled:opacity-40">{t('advApply', { n: chosen.length })}</button>
              </>
            )}
            <p className="text-micro text-tertiary leading-snug">{t('advHow')}</p>
          </div>
        </Modal>
      );
    }
