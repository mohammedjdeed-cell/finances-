    // Plan › Savings: what is set aside, how it grows, and how far the emergency fund and the savings goals are.
    // Only savings accounts count here (numbers from savingsProgress in 03); money gets in and out by transfer.
    function SavingsScreen() {
      const {
        t, lang, data, fmt, fmtCents, health, savings, savingsTotal, liveBal, mutate, mutateWithUndo, setB, setView,
        deleteTransfer, dismissed, dismiss, getMeta, newAccountId, dayLabel,
      } = useContext(AppContext);
      const [allMoves, setAllMoves] = useState(false);
      const savs = data.accounts.filter(a => a.kind === 'savings');
      const main = data.accounts.find(a => a.kind === 'main') || data.accounts.find(a => a.kind !== 'savings');
      const nameOf = (id) => data.accounts.find(a => a.id === id)?.name || '';
      const iso = (s) => `\u2068${s}\u2069`;
      const today = todayISO();

      if (!savs.length) return (
        <div className="space-y-4 max-w-3xl">
          <section className="card p-5 space-y-3">
            <div className="text-title font-semibold text-primary"><i className="fa-solid fa-piggy-bank text-accent me-2"></i>{t('savNoneTitle')}</div>
            <p className="text-body text-secondary leading-relaxed">{t('savNoneText')}</p>
            <button onClick={() => { mutate(d => { d.accounts.push({ id: newAccountId(), name: t('savNewName'), kind: 'savings', balance: 0, updated: null }); }); setView('more'); }}
              className="h-10 px-4 rounded-xl bg-accent text-white text-body font-semibold"><i className="fa-solid fa-plus me-2"></i>{t('savCreate')}</button>
          </section>
          <HealthScreen cards={['fa-umbrella']} />
          <GoalsCard />
          <WishlistCard />
        </div>
      );

      const transfer = (into, id = savs[0].id) => {
        setB({ type: 'transfer', mode: 'now', cat: null, amount: '', from: into ? (main ? main.id : '') : id, to: into ? id : (main ? main.id : ''), date: today });
        setView('book');
      };
      // Entries on a savings item that never reached a savings account (booked as an expense, or a ticked plan).
      const since = `${ymAdd(today.slice(0, 7), -1)}-01`;
      const savIds = new Set(savs.map(a => a.id));
      const loose = (data.tx || []).filter(x => x.date >= since && x.date <= today && x.source !== 'legacy' && getMeta(x.type, x.cat).move === 'savings'
        && !savIds.has(x.account) && !transferOfTx(data.transfers, x.id) && !dismissed['savLoose_' + x.id]);
      const link = (x, id) => mutateWithUndo(d => { linkSavingsEntry(d, x.id, id, 'tr' + Date.now().toString(36), today); }, t('savLinked', { amount: fmtCents(x.amount), name: nameOf(id) }));

      const m = savings.thisMonth;
      const rows = savings.rows, top = Math.max(1, ...rows.map(r => r.balance));
      const shown = allMoves ? savings.moves : savings.moves.slice(0, 6);
      const btn = 'flex-1 h-10 px-3 rounded-xl text-body font-semibold active:scale-[.98] transition';
      return (
        <div className="grid grid-cols-1 gap-4 lg:gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start">
          <div className="space-y-4 min-w-0">
            <section className="card p-5 space-y-4">
              <div>
                <div className="text-small text-secondary">{t('savTotal')}</div>
                <div className="mt-1.5 text-display leading-none font-semibold tracking-tight font-mono text-primary"><AnimatedNumber value={savingsTotal} format={fmt} /></div>
                <div className={`mt-2 text-small ${m > 0 ? 'text-income-ink font-medium' : 'text-secondary'}`}>
                  {m > 0.004 ? t('savMonthIn', { amount: fmt(m) }) : m < -0.004 ? t('savMonthOut', { amount: fmt(-m) }) : t('savMonthNone')}
                </div>
              </div>
              {rows.length > 1 && (
                <div className="space-y-1.5">
                  <div className="text-small text-secondary">{t('savChart')}</div>
                  <div className="flex items-end gap-1.5 h-32" role="img" aria-label={t('savChart')}>
                    {rows.map(r => (
                      <div key={r.ym} className="flex-1 min-w-0 h-full flex flex-col items-center justify-end gap-1" title={`${ymLabelOf(r.ym, lang)}: ${fmt(r.balance)}`}>
                        {(rows.length <= 6 || r === rows[rows.length - 1]) && <span className="text-small font-mono text-secondary whitespace-nowrap">{fmt(r.balance)}</span>}
                        <div className="w-full max-w-[56px] rounded-t" style={{ height: `${Math.max(1.5, Math.max(0, r.balance) / top * 70)}%`, background: COLOR.income, opacity: r === rows[rows.length - 1] ? 1 : 0.55 }}></div>
                        <span className="text-small text-tertiary truncate max-w-full">{lang === 'ar' && rows.length > 3 ? +r.ym.slice(5) : ymShortOf(r.ym, lang)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex gap-2">
                <button onClick={() => transfer(true)} className={`${btn} bg-accent text-white`}><i className="fa-solid fa-arrow-down me-2 text-small"></i>{t('savPutIn')}</button>
                <button onClick={() => transfer(false)} className={`${btn} bg-subtle text-primary`}><i className="fa-solid fa-arrow-up me-2 text-small"></i>{t('savTakeOut')}</button>
              </div>
            </section>

            {loose.length > 0 && (
              <section className="rounded-card border border-warning/40 bg-warning/10 p-4 space-y-3">
                <div>
                  <div className="text-title font-semibold text-primary">{t('savLooseTitle')}</div>
                  <p className="text-small text-secondary leading-snug">{t('savLooseText')}</p>
                </div>
                {loose.slice(0, 6).map(x => (
                  <div key={x.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3 text-body">
                      <span className="min-w-0 truncate text-primary">{x.cat} <span className="text-small text-tertiary">· {dayLabel(x.date)}</span></span>
                      <span className="font-mono text-primary shrink-0">{fmtCents(x.amount)}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {savs.map(a => (
                        <button key={a.id} onClick={() => link(x, a.id)} className="min-h-[32px] px-3 rounded-lg bg-primary text-surface text-small font-semibold">
                          {t(x.type === 'expenses' ? 'savLinkTo' : 'savLinkFrom', { name: iso(a.name) })}</button>
                      ))}
                      <button onClick={() => dismiss('savLoose_' + x.id)} className="min-h-[32px] px-3 rounded-lg bg-subtle text-secondary text-small">{t('savLinkNo')}</button>
                    </div>
                  </div>
                ))}
              </section>
            )}

            <section className="card p-4 space-y-1">
              <h2 className="text-title font-semibold text-primary pb-1">{t('accountSavings')}</h2>
              {savs.map(a => (
                <div key={a.id} className="flex items-center gap-3 py-1.5">
                  <ItemIcon size={32} spec={autoIcon(a.name) || { kind: 'symbol', icon: ACCOUNT_ICON.savings }} tint={ACCOUNT_TINT.savings} />
                  <span className="flex-1 min-w-0 text-body text-primary truncate">{a.name}</span>
                  <span className="font-mono text-body font-semibold text-primary">{fmtCents(liveBal(a))}</span>
                </div>
              ))}
              <button onClick={() => setView('more')} className="text-small text-accent hover:underline">{t('savEditAccounts')}</button>
            </section>

            <section className="card p-4 space-y-1">
              <h2 className="text-title font-semibold text-primary pb-1">{t('savMoves')}</h2>
              {!savings.moves.length && <p className="text-small text-tertiary">{t('savMovesNone')}</p>}
              {shown.map(x => (
                <div key={x.id} className="flex items-center gap-3 py-1.5">
                  <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-subtle ${x.amount > 0 ? 'text-income' : 'text-secondary'}`}><i className={`fa-solid ${x.amount > 0 ? 'fa-arrow-down' : 'fa-arrow-up'} text-small`}></i></span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-body text-primary truncate">{x.trId ? [nameOf(x.from), nameOf(x.to)].filter(Boolean).map(iso).join(lang === 'ar' ? ' ← ' : ' → ') : x.cat}</span>
                    <span className="block text-small text-tertiary truncate">{[dayLabel(x.date), x.note].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className={`font-mono text-body shrink-0 ${x.amount > 0 ? 'text-income-ink' : 'text-primary'}`}>{x.amount > 0 ? '+' : '−'} {fmtCents(Math.abs(x.amount))}</span>
                  {x.trId && <button onClick={() => deleteTransfer(x.trId)} aria-label={t('deleteCategoryBtn')} className="w-7 h-7 rounded-full text-tertiary hover:text-expense hover:bg-subtle shrink-0"><i className="fa-solid fa-xmark text-small"></i></button>}
                </div>
              ))}
              {savings.moves.length > 6 && <button onClick={() => setAllMoves(v => !v)} className="text-small text-accent hover:underline">{allMoves ? t('ycShowLess') : t('ycShowAll', { n: savings.moves.length })}</button>}
            </section>
          </div>
          <div className="space-y-4 min-w-0">
            <HealthScreen cards={['fa-umbrella', 'fa-piggy-bank']} />
            <GoalsCard />
            <WishlistCard />
          </div>
        </div>
      );
    }

    // Savings goals: a target and what's put aside for it, counted by hand (not taken from an account).
    function GoalsCard() {
      const {
        t, data, fmt, fmtCents, nowIdx, setGoalModal, depositFor, setDepositFor, depositAmount, setDepositAmount,
        keyIndex, keyLabel, mutateWithUndo, parseAmount,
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
      return (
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
      );
    }

