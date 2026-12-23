    // More: accounts, wishlist, settings shortcuts.
    // Shared state and actions come from MainApp through AppContext (see 08-app.jsx).
    function MoreScreen() {
      const {
        changeLanguage, lang, t, data, setIsBurgerOpen, setAskModal, setAskError, setLoanEdit,
        setLoanAddPos, mutate, fmtCents, fmt, groupName, nowIdx, askConfirm, mutateWithUndo, fmtDay,
        openImport, openGroupModal, repayItemOf, repaidOf, activeIous, totalBorrowed, totalLent,
        setNewLoan, setLoanBookPos, applyLoanMoney, loanMoneyState, iconBusy, suggestIcons, panel,
        accountsTotal, savingsTotal, appNow, accountCheck, liveBal, useAccountsAsReal, tidyMoves, renderHealthLink,
        ACCOUNT_KINDS, ACCOUNT_ICON, ACCOUNT_TINT,
        setRulesOpen, setInboxOpen, newAccountId, setView,
      } = useContext(AppContext);

      const [tidyOpen, setTidyOpen] = useState(false);
      const [stdOpen, setStdOpen] = useState(false);
      const [advOpen, setAdvOpen] = useState(false);
      const [checkOpen, setCheckOpen] = useState(false);
      const handleSettleIou = (id) => {
        mutateWithUndo(d => {
          const x = d.ious.find(i => i.id === id);
          if (!x) return;
          x.settled = true;
          x.repayCat = x.repayCat || repayItemOf(x) || undefined;
          dropLoanPlan(d, x, true);
        }, t('loanSettledToast'));
      };
      // For entries made by mistake: removes the debt record only, not any income or repayments.
      const handleDeleteIou = (item) => {
        askConfirm(t('iouDeleteConfirm', { person: item.person, amount: fmt(item.amount) }), () => mutate(d => {
          const x = d.ious.find(i => i.id === item.id);
          if (x) { applyLoanMoney(d, x, -1); dropLoanPlan(d, x, false); }
          d.ious = d.ious.filter(i => i.id !== item.id);
        }), t('deleteCategoryBtn'));
      };
      const openNewLoan = () => {
        const next = TIMELINE[Math.max(0, nowIdx) + 1] || TIMELINE[TIMELINE.length - 1];
        setNewLoan({ type: 'borrowed', person: '', amount: '', date: todayISO(), book: true, n: 2, start: `${next.yr}|${next.m}`, error: '' });
      };
      // Planned repayments a loan added; taken back when the loan is deleted, and the unpaid ones when it's settled early.
      const dropLoanPlan = (d, iou, onlyOpen) => {
        if (!Array.isArray(iou.plan) || !iou.repayCat) return;
        const type = iou.repayType === 'incomes' ? 'incomes' : 'expenses';
        iou.plan = iou.plan.filter(p => {
          const idx = timelineIndex(p.yr, p.m);
          const n = d.values[p.yr]?.[type]?.[iou.repayCat]?.[p.m];
          if (!n) return false;
          if (onlyOpen && (idx < nowIdx || n.actual > 0.005)) return true;
          n.budget = round2(Math.max(0, n.budget - p.amount));
          return false;
        });
      };
      // Items the app can't place by itself (no brand, no keyword, no chosen icon).
      const unmatchedItems = () => [...data.categories.expenses, ...data.categories.incomes].filter(c => !data.icons[c] && !autoIcon(c));
      // ---- Accounts: real balances per bank account and cash ----
      const setupAccounts = () => mutate(d => {
        const me = data.members.me, partner = data.members.partner;
        const mk = (name, kind) => ({ id: newAccountId(), name, kind, balance: 0, updated: null });
        d.accounts = [
          mk(`Revolut ${me}`, 'main'), mk(`Revolut ${partner}`, 'main'), mk('Revolut Joint', 'main'),
          mk(`Wise ${me}`, 'gateway'), mk(`Wise ${partner}`, 'gateway'), mk('Sparkasse', 'gateway'),
          mk(t('accountCash'), 'cash')
        ];
      });
      const [acctOpen, setAcctOpen] = useState(null);
      const addAccount = (kind) => mutate(d => { d.accounts.push({ id: newAccountId(), name: t('accountName'), kind, balance: 0, updated: null }); });
      const updateAccount = (id, patch) => mutate(d => { const a = d.accounts.find(x => x.id === id); if (a) Object.assign(a, patch); });
      const removeAccount = (id) => mutateWithUndo(d => { d.accounts = d.accounts.filter(x => x.id !== id); }, t('accountRemoved'));
      const applyTidy = () => {
        const moves = tidyMoves;
        if (!moves.length) return;
        mutateWithUndo(d => {
          moves.forEach(({ rule }) => {
            if (d.groups.some(g => g.id === rule.gid)) return;
            const g = { id: rule.gid, kind: rule.kind, color: rule.color, name: null };
            const at = d.groups.findIndex(x => x.id === 'oneoff');
            if (at === -1) d.groups.push(g); else d.groups.splice(at, 0, g);
          });
          moves.forEach(({ cat, to }) => {
            const m = d.meta.expenses[cat];
            d.meta.expenses[cat] = { ...metaForGroup(d.groups, to, m.payDay, m.once, m.forNext), ...payFrom(m) };
          });
        }, t('tidyDone', { n: moves.length }));
      };

      return (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start">
          <div className="space-y-4 min-w-0">
            <div className="lg:hidden">{renderHealthLink()}</div>
            {panel({ id: 'accounts', icon: 'fa-building-columns', title: t('accountsTitle'), collapsible: false,
              sub: data.accounts.length ? `${t('accountsTotal')} ${fmtCents(accountsTotal)}${savingsTotal ? ` · ${t('accountSavings')} ${fmtCents(savingsTotal)}` : ''}` : null }, (
              <div className="space-y-3">
                <p className="text-small text-secondary leading-relaxed">{t('accountsIntro')}</p>
                <button onClick={openImport} className="w-full flex items-center gap-3 rounded-xl bg-accent/10 border border-accent/30 px-3 py-2.5 text-start">
                  <span className="w-8 h-8 rounded-full bg-accent text-white flex items-center justify-center shrink-0"><i className="fa-solid fa-file-import text-body"></i></span>
                  <span className="flex-1 min-w-0"><span className="block text-body font-semibold text-primary">{t('importTitle')}</span><span className="block text-small text-secondary">{t('acctImportHint')}</span></span>
                  <i className="fa-solid fa-chevron-right rtl:rotate-180 text-micro text-tertiary"></i>
                </button>
                {data.accounts.length === 0 ? (
                  <button onClick={setupAccounts} className="h-9 px-4 rounded-lg bg-primary text-surface text-small font-semibold">{t('accountsSetup')}</button>
                ) : (
                  <>
                    {ACCOUNT_KINDS.map(([kind, labelKey]) => {
                      const list = data.accounts.filter(a => a.kind === kind);
                      if (!list.length) return null;
                      const sum = round2(list.reduce((x, a) => x + liveBal(a), 0));
                      const thisMonth = todayISO().slice(0, 7);
                      return (
                        <section key={kind} className="space-y-2">
                          <div className="flex items-baseline justify-between gap-2 px-1">
                            <span className="text-small font-semibold text-tertiary uppercase tracking-wide">{t(labelKey)}</span>
                            <span className="text-small font-mono tabular-nums text-secondary">{fmtCents(sum)}</span>
                          </div>
                          {kind === 'savings' && <p className="px-1 text-small text-tertiary leading-snug">{t('savingsHint')} <button type="button" onClick={() => setView('savings')} className="text-accent hover:underline">{t('savOpen')}</button></p>}
                          <div className="card overflow-hidden divide-y divide-subtle">
                            {list.map(a => {
                              const fresh = a.updated && a.updated.slice(0, 7) === thisMonth;
                              const c = accountCheck.find(x => x.a.id === a.id);
                              return (
                                <div key={a.id} className="acct-row group">
                                  <div className="flex items-center gap-3 ps-3 pe-1.5 py-2.5">
                                    <ItemIcon size={38} spec={autoIcon(a.name) || { kind: 'symbol', icon: ACCOUNT_ICON[kind] }} tint={ACCOUNT_TINT[kind]} />
                                    <div className="flex-1 min-w-0">
                                      <AccountNameInput value={a.name} onChange={(v) => updateAccount(a.id, { name: v })} aria-label={t('accountName')}
                                        className="block w-full min-w-0 bg-transparent text-title font-semibold text-primary outline-none truncate rounded focus:bg-subtle" />
                                      <span className="flex items-center gap-1.5 text-small text-tertiary whitespace-nowrap min-w-0">
                                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${fresh ? 'bg-income' : a.updated ? 'bg-warning' : 'bg-current opacity-40'}`}></span>
                                        <span className="truncate">{a.updated ? t('accountsUpdated', { day: fmtDay(a.updated) }) : t('accountsNever')}</span>
                                      </span>
                                    </div>
                                    <BalanceInput value={liveBal(a)} fmt={fmtCents} aria-label={a.name}
                                      onChange={(v) => updateAccount(a.id, { balance: v, updated: todayISO(), checkedAt: Date.now() })}
                                      className={`w-28 shrink-0 -me-1 text-title font-semibold ${liveBal(a) < 0 ? 'text-expense' : 'text-primary'}`} />
                                    <button data-edit onClick={() => removeAccount(a.id)} aria-label={t('iouDelete')}
                                      className="acct-del w-7 h-7 shrink-0 rounded-full text-tertiary hover:text-expense hover:bg-expense/10 transition-all overflow-hidden sm:w-0 sm:-ms-3 sm:opacity-0 sm:group-hover:w-7 sm:group-hover:ms-0 sm:group-hover:opacity-100 focus:w-7 focus:ms-0 focus:opacity-100">
                                      <i className="fa-regular fa-trash-can text-small"></i>
                                    </button>
                                  </div>
                                  {c && c.since.length > 0 && (
                                    <button type="button" onClick={() => setAcctOpen(acctOpen === a.id ? null : a.id)} aria-expanded={acctOpen === a.id}
                                      className="w-[calc(100%-1.5rem)] flex items-center gap-2 mx-3 mb-2.5 -mt-0.5 rounded-lg bg-subtle/60 px-2.5 py-1.5 text-small text-secondary text-start">
                                      <i className="fa-solid fa-arrows-rotate text-micro text-accent"></i>
                                      <span className="flex-1 min-w-0 truncate">{t(c.since.length === 1 ? 'acctAuto1' : 'acctAuto', { base: fmtCents(a.balance || 0), day: fmtDay(a.updated), n: c.since.length })}</span>
                                      <span className={`shrink-0 font-mono tabular-nums font-medium ${c.delta < 0 ? 'text-expense' : 'text-income'}`}>{c.delta >= 0 ? '+' : '−'}{fmtCents(Math.abs(c.delta))}</span>
                                      <i className={`fa-solid fa-chevron-down text-micro text-tertiary transition-transform ${acctOpen === a.id ? 'rotate-180' : ''}`}></i>
                                    </button>
                                  )}
                                  {c && acctOpen === a.id && c.since.length > 0 && (
                                    <ul className="mx-3 mb-2.5 -mt-1 space-y-1 text-small">
                                      {[...c.since].sort((x, y) => y.date.localeCompare(x.date)).map(x => (
                                        <li key={x.id} className="flex items-center gap-2 px-2.5">
                                          <span className="w-14 shrink-0 text-tertiary">{fmtDay(x.date)}</span>
                                          <span className="flex-1 min-w-0 truncate text-primary">{x.cat}{x.note ? ` · ${x.note}` : ''}</span>
                                          <span className={`shrink-0 font-mono tabular-nums ${x.type === 'incomes' ? 'text-income' : 'text-secondary'}`}>{x.type === 'incomes' ? '+' : '−'}{fmtCents(x.amount)}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      );
                    })}
                    <div className="flex flex-wrap gap-1.5">
                      {ACCOUNT_KINDS.map(([kind, labelKey]) => (
                        <button key={kind} onClick={() => addAccount(kind)} className="h-8 ps-2 pe-3 rounded-full bg-subtle/70 text-small font-medium text-secondary hover:text-primary hover:bg-subtle inline-flex items-center gap-1.5">
                          <i className={`fa-solid ${ACCOUNT_ICON[kind]} text-micro`} style={{ color: ACCOUNT_TINT[kind] }}></i>+ {t(labelKey)}
                        </button>
                      ))}
                    </div>
                    <div className="rounded-2xl bg-subtle/60 p-4 space-y-2 text-body">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-secondary">{t('accountsTotal')}</span>
                        <span className="font-mono tabular-nums text-heading font-semibold text-primary leading-none">{fmtCents(accountsTotal)}</span>
                      </div>
                      {appNow !== null && (
                        <>
                          <div className="flex justify-between"><span className="text-secondary">{t('accountsAppNow')}</span><span className="font-mono tabular-nums text-primary">{fmtCents(appNow)}</span></div>
                          <div className="flex justify-between border-t border-subtle pt-2">
                            <span className="text-secondary">{t('accountsDiff')}</span>
                            {Math.abs(accountsTotal - appNow) < 0.01
                              ? <span className="text-income font-medium"><i className="fa-solid fa-check me-1"></i>{t('accountsMatch')}</span>
                              : <span className={`font-mono tabular-nums font-semibold ${accountsTotal - appNow < 0 ? 'text-expense' : 'text-income'}`}>{accountsTotal - appNow > 0 ? '+' : '−'} {fmtCents(Math.abs(accountsTotal - appNow))}</span>}
                          </div>
                        </>
                      )}
                    </div>
                    {appNow !== null && Math.abs(accountsTotal - appNow) >= 0.01 && (
                      <button onClick={useAccountsAsReal} className="h-9 px-4 rounded-lg bg-primary text-surface text-small font-semibold">{t('accountsUse')}</button>
                    )}
                  </>
                )}
              </div>
            ))}

            {panel({ id: 'tidy', icon: 'fa-wand-sparkles', title: t('tidyTitle'), defaultCollapsed: !tidyMoves.length,
              sub: tidyMoves.length ? t('tidyIntro', { n: tidyMoves.length }) : t('tidyNone') }, (
              tidyMoves.length ? (
                <div className="space-y-2">
                  {tidyMoves.map(mv => (
                    <div key={mv.cat} className="flex items-center justify-between gap-2 text-small">
                      <span className="text-primary truncate">{mv.cat}</span>
                      <span className="text-secondary shrink-0 flex items-center gap-1.5">
                        <i className="fa-solid fa-arrow-right text-micro text-tertiary rtl:rotate-180"></i>
                        <span className="w-2 h-2 rounded-sm" style={{ background: GROUP_HEX[mv.rule.color] }}></span>
                        {groupName(data.groups.find(g => g.id === mv.to) || { id: mv.to, name: null })}
                      </span>
                    </div>
                  ))}
                  <button onClick={applyTidy} className="mt-1 h-9 px-4 rounded-lg bg-primary text-surface text-small font-semibold">{t('tidyApply')}</button>
                </div>
              ) : <p className="text-small text-secondary">{t('tidyNone')}</p>
            ))}
          </div>

          <div className="space-y-4 min-w-0">
                  <div className="card p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-subtle pb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-small">🤝</span>
                        <span className="text-body font-semibold text-primary">{t('iouTitle')}</span>
                      </div>
                      <div className="flex items-center gap-3 text-small font-mono">
                        {totalBorrowed > 0 && <span className="text-expense font-semibold">{t('iouDebts')} {fmt(totalBorrowed)}</span>}
                        {totalLent > 0 && <span className="text-income font-semibold">{t('iouReceivables')} {fmt(totalLent)}</span>}
                      </div>
                    </div>

                    <button onClick={openNewLoan} className="w-full h-10 rounded-xl bg-primary text-surface text-body font-semibold flex items-center justify-center gap-2">
                      <i className="fa-solid fa-plus text-small"></i>{t('loanNewBtn')}
                    </button>
                    {activeIous.length === 0 && (data.ious || []).length > 0 && <p className="text-small text-tertiary">{t('loanNoneOpen')}</p>}
                    {(() => {
                      // Settled (and paid-off) loans: kept for history, and so duplicates can be removed.
                      const done = (data.ious || []).filter(i => !activeIous.includes(i));
                      if (!done.length) return null;
                      const key = (i) => `${(i.person || '').trim().toLowerCase()}|${parseFloat(i.amount) || 0}|${i.type}`;
                      const count = {}; (data.ious || []).forEach(i => { count[key(i)] = (count[key(i)] || 0) + 1; });
                      return (
                        <details className="rounded-xl bg-subtle/50 px-3 py-2 group">
                          <summary className="cursor-pointer text-body text-secondary font-medium list-none flex items-center gap-2">
                            <i className="fa-solid fa-chevron-down text-small transition-transform group-open:rotate-180"></i>{t('loanSettledList', { n: done.length })}
                          </summary>
                          <div className="pt-2 space-y-1.5">
                            {done.map(item => {
                              const back = item.repayCat ? repayItemOf(item) : null;
                              const dup = count[key(item)] > 1;
                              // Of two copies, the one without a link and without money is the spare one.
                              const spare = dup && !item.repayCat && !(item.booked && item.booked.cat);
                              return (
                                <div key={item.id} className={`flex items-center gap-2 rounded-lg px-2.5 py-2 ${spare ? 'bg-warning/10 border border-warning/30' : 'bg-surface'}`}>
                                  <div className="flex-1 min-w-0">
                                    <div className="text-body text-primary truncate">
                                      {item.person} · <span className="font-mono">{fmtCents(parseFloat(item.amount) || 0)}</span>
                                      <span className="text-tertiary"> · {item.type === 'borrowed' ? t('loanBorrowed') : t('loanLent')}</span>
                                    </div>
                                    <div className="text-small text-tertiary leading-snug">
                                      {item.date}{back ? ` · ${t('loanPaidVia', { item: back, amount: fmtCents(repaidOf(item)) })}` : ` · ${t('loanNoLink')}`}
                                      {dup && <span className="text-warning-ink font-medium"> · {spare ? t('loanDupSpare') : t('loanDup')}</span>}
                                    </div>
                                  </div>
                                  {item.settled && (
                                    <button onClick={() => mutate(d => { const x = d.ious.find(i => i.id === item.id); if (x) x.settled = false; })}
                                      className="px-2 py-1 rounded-md text-small bg-subtle text-secondary hover:text-primary">{t('loanReopen')}</button>
                                  )}
                                  <button onClick={() => handleDeleteIou(item)} aria-label={t('iouDelete')} title={t('iouDelete')}
                                    className="w-7 h-7 rounded-md bg-subtle text-secondary hover:text-expense"><i className="fa-solid fa-trash-can text-small"></i></button>
                                </div>
                              );
                            })}
                          </div>
                        </details>
                      );
                    })()}

                    {activeIous.length > 0 && (
                      <div className="grid grid-cols-1 gap-2 pt-1">
                        {activeIous.map(item => {
                          const isBorrowed = item.type === 'borrowed';
                          const repayCat = repayItemOf(item);
                          const repaid = repaidOf(item);
                          const total = parseFloat(item.amount) || 0;
                          return (
                            <div key={item.id} className="p-2.5 rounded border border-subtle bg-surface-elevated space-y-1.5 text-small">
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="font-semibold text-primary">{item.person}</div>
                                <div className="text-small text-tertiary">
                                  {item.date} · <span className={isBorrowed ? 'text-expense' : 'text-income'}>{isBorrowed ? t('iouIOweBadge') : t('iouOwedToMeBadge')}</span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className={`font-mono font-semibold ${isBorrowed ? 'text-expense' : 'text-income'}`}>
                                  {fmt(item.amount)}
                                </span>
                                <button
                                  onClick={() => { setLoanAddPos(''); setLoanBookPos(''); setLoanEdit(item.id); }}
                                  className="px-2 py-0.5 rounded text-small bg-subtle text-secondary hover:text-primary border border-subtle"
                                  title={t('loanEditTitle')}
                                  aria-label={t('loanEditTitle')}
                                >
                                  ✎
                                </button>
                                <button data-edit
                                  onClick={() => handleSettleIou(item.id)}
                                  className="px-2 py-0.5 rounded text-small bg-subtle hover:bg-income/10 text-secondary hover:text-income border border-subtle"
                                  title={t('iouMarkReturned')}
                                  aria-label={t('iouMarkReturned')}
                                >
                                  ✓
                                </button>
                                <button data-edit
                                  onClick={() => handleDeleteIou(item)}
                                  className="px-2 py-0.5 rounded text-small bg-subtle hover:bg-expense/10 text-secondary hover:text-expense border border-subtle"
                                  title={t('iouDelete')}
                                  aria-label={t('iouDelete')}
                                >
                                  ✕
                                </button>
                              </div>
                            </div>
                            {(loanMoneyState(item) === 'unknown' || loanMoneyState(item) === 'off') && (
                              <button onClick={() => { setLoanAddPos(''); setLoanBookPos(''); setLoanEdit(item.id); }}
                                className="w-full text-start rounded-lg bg-warning/10 px-2.5 py-1.5 text-small text-warning-ink">
                                <i className="fa-solid fa-triangle-exclamation me-1.5"></i>
                                {t(loanMoneyState(item) === 'off' ? 'loanListNotCounted' : 'loanListCheck', { kind: t(isBorrowed ? 'loanAsIncome' : 'loanAsExpense') })}
                              </button>
                            )}
                            {isBorrowed && (repayCat ? (
                              <div className="space-y-1">
                                <div className="h-1.5 rounded-full bg-subtle overflow-hidden">
                                  <div className="h-full rounded-full bg-income" style={{ width: `${total > 0 ? Math.min(100, repaid / total * 100) : 0}%` }}></div>
                                </div>
                                <div className="text-small text-tertiary">{t('iouRepaid', { repaid: fmt(repaid), total: fmt(total), item: repayCat })}</div>
                              </div>
                            ) : (
                              <select
                                value=""
                                onChange={(e) => { const v = e.target.value; if (v) mutate(d => { const x = d.ious.find(i => i.id === item.id); if (x) x.repayCat = v; }); }}
                                className="w-full bg-subtle border border-subtle rounded px-2 py-1 text-small text-secondary"
                              >
                                <option value="">{t('iouLinkRepay')}</option>
                                {data.categories.expenses.map(c => <option key={c} value={c}>{c}</option>)}
                              </select>
                            ))}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

            {panel({ id: 'tools', icon: 'fa-toolbox', title: t('toolsTitle'), collapsible: false }, (
              <div className="-mx-1">
                <div className="flex items-center gap-3 px-1 py-2">
                  <span className="w-8 h-8 rounded-lg bg-subtle flex items-center justify-center text-secondary"><i className="fa-solid fa-language text-small"></i></span>
                  <Segmented size="sm" options={[['de', 'Deutsch'], ['en', 'English'], ['ar', 'العربية']]} value={lang} onChange={changeLanguage} />
                </div>
                {/* Planned one-off costs are due the day before payday, and move on from payday. */}
                <label className="flex items-center gap-3 px-1 py-2">
                  <span className="w-8 h-8 rounded-lg bg-subtle flex items-center justify-center text-secondary"><i className="fa-solid fa-money-check-dollar text-small"></i></span>
                  <span className="flex-1 text-body text-primary">{t('paydayLabel')}</span>
                  {/* "From salaries" = the biggest salary's day; any day 1–31 can be set by hand. */}
                  <select data-free value={Number.isInteger(data.payday) ? data.payday : (salaryDays(data).length ? 'auto' : paydayOf(data))}
                    onChange={(e) => { const v = e.target.value; mutate(d => { if (v === 'auto') delete d.payday; else d.payday = +v; }); }}
                    className="bg-surface border border-subtle rounded-lg px-2 py-1 text-body">
                    {salaryDays(data).length > 0 && <option value="auto">{t('paydayAuto', { day: dayOrd(paydayOf({ ...data, payday: null }), lang) })}</option>}
                    {Array.from({ length: 31 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{dayOrd(n, lang)}</option>)}
                  </select>
                </label>
                {[
                  ['fa-wand-magic-sparkles', t('askTitle'), () => { setAskError(''); setAskModal(true); }],
                  ['fa-icons', iconBusy ? t('askThinking') : `${t('iconsAiTool')}${unmatchedItems().length ? ` (${unmatchedItems().length})` : ''}`, () => suggestIcons(unmatchedItems())],
                  ['fa-file-import', t('importTitle'), openImport],
                  ['fa-broom', t('tdyTitle'), () => setTidyOpen(true)],
                  ['fa-user-tie', t('advTitle'), () => setAdvOpen(true)],
                  ['fa-scale-balanced', t('spTitle'), () => setStdOpen(true)],
                  ['fa-list-check', t('chkTitle'), () => setCheckOpen(true)],
                  // Learned payees: only once an import has taught some.
                  ...(Object.keys(data.rules || {}).length ? [['fa-wand-magic-sparkles', `${t('rulesRow')} (${Object.keys(data.rules).length})`, () => setRulesOpen(true)]] : []),
                  ...((data.inbox || []).length ? [['fa-inbox', t('inboxTitle', { n: data.inbox.length }), () => setInboxOpen(true)]] : []),
                  ['fa-folder-plus', t('toolGroups'), () => openGroupModal()],
                  ['fa-gear', t('toolSettings'), () => setIsBurgerOpen(true)]
                ].map(([icon, label, fn]) => (
                  <button key={label} onClick={fn} className="w-full flex items-center gap-3 px-1 py-2 text-start hover:bg-subtle/60 rounded-xl">
                    <span className="w-8 h-8 rounded-lg bg-subtle flex items-center justify-center text-secondary"><i className={`fa-solid ${icon} text-small`}></i></span>
                    <span className="flex-1 text-body text-primary">{label}</span>
                    <i className="fa-solid fa-chevron-right text-small text-tertiary rtl:rotate-180"></i>
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className="mt-4 lg:max-w-[calc(50%-10px)]"><WishlistCard /></div>
          {tidyOpen && <TidySheet onClose={() => setTidyOpen(false)} />}
          {stdOpen && <StdPlanSheet onClose={() => setStdOpen(false)} />}
          {advOpen && <AdviserSheet onClose={() => setAdvOpen(false)} />}
          {checkOpen && <CheckSheet onClose={() => setCheckOpen(false)} />}
        </div>
      );
    }

