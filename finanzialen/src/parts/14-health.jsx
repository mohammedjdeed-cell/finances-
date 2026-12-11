    // Health: money health checks.
    // Shared state and actions come from MainApp through AppContext (see 08-app.jsx).
    function HealthScreen() {
      const {
        lang, t, data, mutate, fmtCents, fmt, groupName, panel, isWantGroup, health, WISH_WAIT,
        setWishName, wishName, setShowAllYearly, showAllYearly, setWishAmount, wishAmount, pct,
        renderReview, renderAiTips, renderDataCheck,
      } = useContext(AppContext);

      const addWish = () => {
        const amount = Math.round((parseFloat(String(wishAmount).replace(',', '.')) || 0) * 100) / 100;
        if (!wishName.trim()) return;
        mutate(d => { d.wishlist.push({ id: 'w' + Date.now().toString(36), name: wishName.trim(), amount, added: new Date().toISOString(), status: 'wait', decided: null }); });
        setWishName(''); setWishAmount('');
      };
      const decideWish = (id, status) => mutate(d => { const w = d.wishlist.find(x => x.id === id); if (w) { w.status = status; w.decided = new Date().toISOString(); } });
      const removeWish = (id) => mutate(d => { d.wishlist = d.wishlist.filter(x => x.id !== id); });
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
        const monthsTone = h.months == null ? 'text-tertiary' : h.months >= 6 ? 'text-income' : h.months >= 3 ? 'text-primary' : 'text-expense';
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
        const gaugeV = Math.max(0, Math.min(6, h.months || 0)) / 6;
        const needle = [100 + 62 * Math.cos(Math.PI * (1 - gaugeV)), 96 - 62 * Math.sin(Math.PI * (1 - gaugeV))];
        const fmtShort = (v) => Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1).replace('.', lang === 'en' ? '.' : ',')}k` : String(Math.round(v));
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
                    {[0.5, 1].map(a => { const [x, y] = [100 + 86 * Math.cos(Math.PI * (1 - a)), 96 - 86 * Math.sin(Math.PI * (1 - a))]; return <text key={a} x={x} y={y + 3} textAnchor="middle" fontSize="9" fill="currentColor" className="text-tertiary">{a * 6}</text>; })}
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
                  {[[t('efHave'), h.money], [t('ef3'), h.core * 3], [t('ef6'), h.core * 6]].map(([l, v]) => (
                    <div key={l} className="rounded-lg bg-subtle/70 px-2 py-1.5 min-w-0"><div className="text-tertiary truncate">{l}</div><div className="font-mono text-primary truncate">{v == null ? '–' : fmt(v)}</div></div>
                  ))}
                </div>
                {!h.hasAccounts && <p className="text-small text-tertiary">{t('efNoAccounts')}</p>}
              </div>
            ))}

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
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-small text-secondary">{t('srRule')}</span>
                  <Segmented size="sm" options={[[0, t('srOff')], [10, '10 %'], [15, '15 %'], [20, '20 %'], [25, '25 %']]} value={data.health.savePct}
                    onChange={(v) => mutate(d => { d.health.savePct = v; })} />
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

            {sec('fa-chart-pie', t('wgTitle', { month: `${formatMonth(h.flow.pos.m, lang)} ${h.flow.pos.yr}` }), t('wgHint'), h.slices.length === 0 ? <p className="text-small text-tertiary">{t('wgNone')}</p> : (() => {
              const total = h.slices.reduce((s, x) => s + x.v, 0);
              const R = 42, C = 2 * Math.PI * R;
              let acc = 0;
              const f = h.flow;
              const flowParts = [
                ['needs', f.needs, COLOR.accent], ['wants', f.wants, COLOR.wants], ['once', f.once, COLOR.faint], ['debt', f.debt, COLOR.warning],
                ['left', Math.max(0, f.left), COLOR.income]
              ].filter(x => x[1] > 0.005);
              const flowTotal = Math.max(f.income, flowParts.reduce((s, x) => s + x[1], 0)) || 1;
              return (
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <svg viewBox="0 0 120 120" className="shrink-0" style={{ width: 128, height: 128 }} role="img" aria-label={t('wgTitle', { month: '' })}>
                      <g transform="rotate(-90 60 60)">
                      <circle cx="60" cy="60" r={R} fill="none" stroke="currentColor" className="text-subtle" strokeWidth="16" />
                      {h.slices.map(x => {
                        const len = x.v / total * C;
                        const el = <circle key={x.id} cx="60" cy="60" r={R} fill="none" stroke={x.color} strokeWidth="16" strokeDasharray={`${Math.max(0, len - 1.5)} ${C}`} strokeDashoffset={-acc} />;
                        acc += len;
                        return el;
                      })}
                      </g>
                      <g>
                        <text x="60" y="57" textAnchor="middle" fontSize="15" fontWeight="700" fill="currentColor" className="text-primary">{fmtShort(total)} €</text>
                        <text x="60" y="72" textAnchor="middle" fontSize="8.5" fill="currentColor" className="text-tertiary">{t('wgSpent')}</text>
                      </g>
                    </svg>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      {h.slices.slice(0, 7).map(x => (
                        <div key={x.id} className="flex items-center gap-2 text-small">
                          <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: x.color }}></span>
                          <span className="flex-1 truncate text-primary">{x.name}</span>
                          <span className="text-tertiary font-mono text-small">{Math.round(x.v / total * 100)}%</span>
                          <span className="font-mono text-secondary w-16 text-end">{fmt(x.v)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  {f.income > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between text-small">
                        <span className="text-secondary">{t('wgFlow')}</span>
                        <span className="font-mono text-primary">{fmt(f.income)}</span>
                      </div>
                      <div className="flex rounded-lg overflow-hidden" style={{ height: 28 }}>
                        {flowParts.map(([k, v, color]) => (
                          <div key={k} title={`${t('wg_' + k)} ${fmt(v)}`} className="h-full flex items-center justify-center text-small font-semibold text-white overflow-hidden transition-all"
                            style={{ width: `${v / flowTotal * 100}%`, background: color }}>{v / flowTotal > 0.09 ? `${Math.round(v / (f.income || 1) * 100)}%` : ''}</div>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-small">
                        {flowParts.map(([k, v, color]) => (
                          <span key={k} className="flex items-center gap-1.5 text-secondary"><span className="w-2 h-2 rounded-full" style={{ background: color }}></span>{t('wg_' + k)} <span className="font-mono text-primary">{fmt(v)}</span></span>
                        ))}
                        {f.left < -0.005 && <span className="text-expense">{t('wgShort', { amount: fmt(-f.left) })}</span>}
                      </div>
                    </div>
                  )}
                </div>
              );
            })())}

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
            {skipped.length > 0 && <p className="text-small text-secondary">{t('wlSkippedN', { n: skipped.length, amount: fmt(savedBySkipping) })}</p>}
          </div>
        ));
      };

      return (
        <div className="grid grid-cols-1 gap-4 lg:gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start">
          <div className="space-y-4 min-w-0">
            {renderReview(true)}
            {renderHealth(['fa-umbrella', 'fa-piggy-bank', 'fa-scale-balanced', 'fa-chart-line'])}
            <div className="lg:hidden space-y-4">{renderHealth(['fa-chart-pie', 'fa-calendar-days', 'fa-hand-holding-dollar'])}</div>
          </div>
          <div className="space-y-4 min-w-0">
            {renderAiTips()}
            {renderDataCheck()}
            {renderWishlist()}
            <div className="hidden lg:block space-y-4">{renderHealth(['fa-chart-pie', 'fa-hand-holding-dollar', 'fa-calendar-days'])}</div>
          </div>
        </div>
      );
    }

