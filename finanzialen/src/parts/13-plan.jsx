    // Plan: the year plan and forecast.
    // Shared state and actions come from MainApp through AppContext (see 08-app.jsx).
    function PlanScreen() {
      const {
        lang, t, data, selectedYear, setSelectedMonth, setView, fmtCents, fmt, monthLabel, groupName,
        yearRows, currentMetrics, fmtBalance, yearReport, nowIdx, setAsides, setGoalModal, depositFor,
        setDepositFor, depositAmount, setDepositAmount, keyIndex, keyLabel, mutateWithUndo, whoLabel,
        parseAmount, chartBox, savingsRate, renderForecast, renderIncomeEnd, setHowOf,
      } = useContext(AppContext);

      const monthsUntil = (key) => {
        if (!key || nowIdx === -1) return null;
        const idx = keyIndex(key);
        return idx === -1 ? null : Math.max(1, idx - nowIdx + 1);
      };
      const depositGoal = (id) => {
        const amount = parseAmount(depositAmount);
        if (amount === null) return;
        const goal = data.goals.find(x => x.id === id);
        mutateWithUndo(d => {
          const g = d.goals.find(x => x.id === id);
          if (g) g.saved = round2(g.saved + amount);
        }, t('goalDeposited', { amount: fmtCents(amount), name: goal?.name || '' }));
        setDepositFor(null);
        setDepositAmount('');
      };

      // Tap a number in the year table: the sheet with the items behind it (the month name opens the month).
      const how = (r, focus) => (e) => { e.stopPropagation(); setHowOf({ yr: r.year, m: r.month, focus }); };

      return (
        <div className="space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  <div className="p-3 card bg-surface-elevated">
                    <div className="text-secondary text-small">⚖️ {t('annualNet')}</div>
                    <div className={`text-heading font-mono font-bold mt-1 ${(currentMetrics.realInActual - currentMetrics.realExActual) >= 0 ? 'text-income' : 'text-expense'}`}>{fmt((currentMetrics.realInActual - currentMetrics.realExActual))}</div>
                    <span className="text-small font-mono text-tertiary">{t('kpiIn')} {fmt(currentMetrics.realInActual)} · {t('kpiOut')} {fmt(currentMetrics.realExActual)}</span>
                  </div>
                  <div className="p-3 card bg-surface-elevated">
                    <div className="text-secondary text-small">📈 {t('kpiProjectedNet')}</div>
                    <div className={`text-heading font-mono font-bold mt-1 ${(currentMetrics.realIn - currentMetrics.realEx) >= 0 ? 'text-accent' : 'text-expense'}`}>{fmt((currentMetrics.realIn - currentMetrics.realEx))}</div>
                  </div>
                  <div className="p-3 card bg-surface-elevated">
                    <div className="text-secondary text-small">💾 {t('annualSavingsRate')}</div>
                    <div className="text-heading font-mono font-bold mt-1 text-primary">{savingsRate === null ? '–' : `${Math.round(savingsRate * 100)} %`}</div>
                  </div>
                  <div className="p-3 card bg-surface-elevated">
                    <div className="text-secondary text-small">🏦 {t('kpiCumulative')}</div>
                    <div className="text-heading font-mono font-bold mt-1 text-primary">{fmtBalance(currentMetrics.endProjectedBalance)}</div>
                  </div>
                </div>

                <div className="card overflow-x-auto">
                  <table className="w-full text-small font-mono">
                    <thead>
                      <tr className="text-secondary text-small border-b border-subtle">
                        <th className="text-start font-medium px-3 py-2 font-sans">{t('annualMonth')}</th>
                        <th className="text-end font-medium px-2 py-2">{t('kpiIn')}</th>
                        <th className="text-end font-medium px-2 py-2">{t('kpiOut')}</th>
                        <th className="text-end font-medium px-2 py-2">{t('annualNet')}</th>
                        <th className="text-end font-medium px-2 py-2">{t('annualProjected')}</th>
                        <th className="text-end font-medium px-3 py-2">{t('annualBalance')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {yearRows.map(r => {
                        const status = monthStatus(r.year, r.month);
                        return (
                          <tr
                            key={r.key}
                            onClick={() => { setSelectedMonth(r.month); setView('month'); }}
                            className={`border-b border-subtle last:border-0 cursor-pointer hover:bg-subtle/60 ${status === 'current' ? 'bg-subtle/40' : ''}`}
                          >
                            <td className={`px-3 py-1.5 font-sans ${status === 'future' ? 'text-secondary' : 'text-primary font-medium'}`}>
                              {formatMonth(r.month, lang)}{status === 'current' && ' •'}
                            </td>
                            <td onClick={how(r, 'in')} className="text-end px-2 py-1.5 text-income underline decoration-dotted decoration-1 underline-offset-2">{fmt(r.realInActual)}</td>
                            <td onClick={how(r, 'out')} className="text-end px-2 py-1.5 text-expense underline decoration-dotted decoration-1 underline-offset-2">{fmt(r.realExActual)}</td>
                            <td className={`text-end px-2 py-1.5 ${(r.realInActual - r.realExActual) >= 0 ? 'text-primary' : 'text-expense'}`}>{fmt((r.realInActual - r.realExActual))}</td>
                            <td onClick={how(r, 'all')} className={`text-end px-2 py-1.5 underline decoration-dotted decoration-1 underline-offset-2 ${(r.realIn - r.realEx) >= 0 ? 'text-accent' : 'text-expense'}`}>{fmt((r.realIn - r.realEx))}</td>
                            <td className={`text-end px-3 py-1.5 font-semibold ${r.endProjectedBalance == null ? 'text-tertiary' : r.endProjectedBalance >= 0 ? 'text-primary' : 'text-expense'}`}>{fmtBalance(r.endProjectedBalance)}</td>
                          </tr>
                        );
                      })}
                      <tr className="border-t border-strong font-semibold">
                        <td className="px-3 py-2 font-sans text-primary">{t('annualTotal')}</td>
                        <td className="text-end px-2 py-2 text-income">{fmt(currentMetrics.realInActual)}</td>
                        <td className="text-end px-2 py-2 text-expense">{fmt(currentMetrics.realExActual)}</td>
                        <td className="text-end px-2 py-2 text-primary">{fmt((currentMetrics.realInActual - currentMetrics.realExActual))}</td>
                        <td className="text-end px-2 py-2 text-accent">{fmt((currentMetrics.realIn - currentMetrics.realEx))}</td>
                        <td className="text-end px-3 py-2 text-primary">{fmtBalance(currentMetrics.endProjectedBalance)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {yearReport && yearReport.groups.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="card p-4 space-y-2">
                      <div className="text-body font-semibold text-primary">{t('reportGroups', { year: selectedYear })}</div>
                      {yearReport.groups.map(x => (
                        <div key={x.g.id} className="space-y-0.5">
                          <div className="flex items-baseline justify-between gap-2 text-small">
                            <span className="text-primary truncate">{groupName(x.g)}</span>
                            <span className="font-mono text-primary shrink-0">{fmt(x.total)} <span className="text-tertiary text-small">· {t('perMonthShort', { amount: fmt(x.avg) })}</span></span>
                          </div>
                          <div className="h-1.5 rounded-full bg-subtle overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${x.total / yearReport.max * 100}%`, background: GROUP_HEX[x.g.color] }}></div>
                          </div>
                        </div>
                      ))}
                      <Hint label={t('showDetails')} text={t('reportAvgNote', { n: yearReport.activeMonths })} />
                    </div>
                    <div className="space-y-3">
                      <div className="card p-4 space-y-1.5">
                        <div className="text-body font-semibold text-primary">{t('reportTopItems')}</div>
                        {yearReport.items.map((x, i) => (
                          <div key={x.cat} className="flex items-baseline justify-between gap-2 text-small">
                            <span className="text-primary truncate"><span className="text-tertiary font-mono me-1.5">{i + 1}</span>{x.cat}</span>
                            <span className="font-mono text-primary shrink-0">{fmt(x.total)}</span>
                          </div>
                        ))}
                      </div>
                      {yearReport.byWho.filter(x => x.total > 0).length > 1 && <div className="card p-4 space-y-1.5">
                        <div className="text-body font-semibold text-primary">{t('whoPaidTitle')}</div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {yearReport.byWho.map(x => (
                            <div key={x.w} className="p-2 rounded bg-subtle">
                              <div className="text-small text-secondary truncate">{whoLabel(x.w)}</div>
                              <div className="font-mono text-title font-semibold text-primary">{fmt(x.total)}</div>
                            </div>
                          ))}
                        </div>
                        <Hint label={t('showDetails')} text={t('reportWhoNote')} />
                      </div>}
                    </div>
                  </div>
                )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start">
            <div className="space-y-4 min-w-0">{renderForecast()}{renderIncomeEnd(false)}</div>
            <div className="space-y-4 min-w-0">
                          {setAsides.rows.length > 0 && (
                            <div className="card p-4 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-body font-semibold text-primary">{t('setAsideTitle')}</span>
                                <span className="text-small font-mono font-semibold text-primary">{t('perMonthShort', { amount: fmtCents(setAsides.total) })}</span>
                              </div>
                              <Hint label={t('showDetails')} text={t('setAsideHint')} />
                              {setAsides.rows.map(r => (
                                <div key={r.cat} className="flex items-center justify-between gap-2 text-small">
                                  <div className="min-w-0">
                                    <div className="text-primary truncate">{r.cat}</div>
                                    <div className="text-small text-tertiary">
                                      {fmtCents(r.amount)} · {r.kind === 'once' ? t('setAsideOnce', { month: monthLabel(r.next.yr, r.next.m) }) : t('setAsideRhythm', { n: r.count, month: monthLabel(r.next.yr, r.next.m) })}
                                    </div>
                                  </div>
                                  <span className="font-mono text-primary shrink-0">{t('perMonthShort', { amount: fmtCents(r.perMonth) })}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="card p-4 space-y-2.5">
                            <div className="flex items-center justify-between">
                              <span className="text-body font-semibold text-primary">{t('goalsTitle')}</span>
                              <button onClick={() => setGoalModal({ id: null, name: '', target: '', saved: '', deadline: '' })} className="text-small text-accent hover:underline">
                                {t('goalNew')}
                              </button>
                            </div>
                            {data.goals.length === 0 && <p className="text-small text-tertiary">{t('goalsEmpty')}</p>}
                            {data.goals.map(g => {
                              const left = Math.max(0, g.target - g.saved);
                              const months = monthsUntil(g.deadline);
                              const pct = g.target > 0 ? Math.min(100, g.saved / g.target * 100) : 0;
                              return (
                                <div key={g.id} className="space-y-1">
                                  <div className="flex items-baseline justify-between gap-2 text-small">
                                    <button onClick={() => setGoalModal({ id: g.id, name: g.name, target: String(g.target), saved: String(g.saved), deadline: g.deadline || '' })}
                                      className="font-medium text-primary truncate text-start hover:underline">{g.name}</button>
                                    <span className="font-mono text-primary shrink-0">{fmt(g.saved)} <span className="text-tertiary">/ {fmt(g.target)}</span></span>
                                  </div>
                                  <div className="h-1.5 rounded-full bg-subtle overflow-hidden">
                                    <div className="h-full rounded-full bg-income transition-all" style={{ width: `${pct}%` }}></div>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 text-small text-tertiary">
                                    <span>
                                      {left <= 0 ? t('goalReached')
                                        : months ? t('goalPerMonth', { amount: fmtCents(left / months), month: keyLabel(g.deadline) })
                                        : t('goalLeft', { amount: fmtCents(left) })}
                                    </span>
                                    {depositFor !== g.id && (
                                      <button onClick={() => { setDepositFor(g.id); setDepositAmount(''); }} className="text-accent text-small hover:underline">{t('goalDeposit')}</button>
                                    )}
                                  </div>
                                  {depositFor === g.id && (
                                    <form onSubmit={(e) => { e.preventDefault(); depositGoal(g.id); }} className="flex gap-1.5">
                                      <input autoFocus inputMode="decimal" value={depositAmount} onChange={(e) => setDepositAmount(cleanAmount(e.target.value))} placeholder="0,00 €"
                                        aria-label={t('goalDeposit')} className="flex-1 min-w-0 bg-subtle border border-strong rounded px-2 py-1 font-mono text-small text-end text-primary outline-none" />
                                      <button type="submit" className="px-2.5 py-1 rounded bg-primary text-surface text-small font-semibold">{t('addBtn')}</button>
                                      <button type="button" onClick={() => setDepositFor(null)} className="px-2 py-1 rounded bg-subtle text-secondary text-small">{t('cancelBtn')}</button>
                                    </form>
                                  )}
                                </div>
                              );
                            })}
                          </div>

            </div>
          </div>
          {chartBox}
        </div>
      );
    }

