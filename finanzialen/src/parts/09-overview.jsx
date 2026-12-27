    // Home: today. Money left until payday, what's due before it, the last entries; the rest under More insights.
    // The month itself (summary, calendar, items) lives on Month.
    // Shared state and actions come from MainApp through AppContext (see 08-app.jsx).
    function OverviewScreen() {
      const {
        lang, t, data, selectedYear, selectedMonth, setView, setActivityTab, heroDetails, setHeroDetails,
        setCollapsed, dismissed, labs, setAskModal, setAskError, balanceView, setBalanceView, dueExpanded,
        setDueExpanded, dueScope, setDueScope, user, householdId, noAccess, applyStarterKit, mutate,
        handleSignOut, fmtCents, fmt, monthLabel, getNode, getMeta, getTarget, isReceiptItem, groupName,
        updateNode, forwardTimeline, fmtBalance, nowIdx, dueSoon, reminders, notifPerm, setNotifPerm,
        showToast, mutateWithUndo, whoLabel, openImport, showItem, toggleDone, tickPlanned, planDueText, openBalanceModal, iconFor,
        tintFor, dismiss, panel, futureSplit, abWhich, setAbWhich, afterBills, abList, setAbList,
        renderForecast, MB, renderIncomeEnd, dataIssues, renderReview, renderAiTips, renderDataCheck,
        renderHealthLink, ovOrder, ovHidden, setArrangeOpen, cmGoal, setCmGoal, insightsOpen,
        limitSpent, setInsightsOpen, moneyView, untilPayday, recentTx, txTitle, txLine, setMonthPane, setInboxOpen, incomeEndings, setB, setDepositFor, setDepositAmount,
        isMove, moveInfo, savings, savingsTotal, health,
      } = useContext(AppContext);

      // Ask for notifications and always say what happened (wrapped apps and some browsers refuse silently).
      const askNotif = async () => {
        let r;
        try {
          if (!window.Notification) { showToast(t('notifUnsupported')); return; }
          r = await new Promise(res => { const p = Notification.requestPermission(res); if (p && p.then) p.then(res, () => res(Notification.permission)); setTimeout(() => res(Notification.permission), 8000); });
        } catch (e) { r = Notification.permission; }
        setNotifPerm(r);
        if (r === 'granted') {
          showToast(t('notifOn'));
          try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
            if (reg && reg.showNotification) reg.showNotification(t('notifTestTitle'), { body: t('notifTestBody'), icon: 'icon-192.png', tag: 'test' });
            else new Notification(t('notifTestTitle'), { body: t('notifTestBody'), icon: 'icon-192.png' }); } catch (e) {}
        } else if (r === 'denied') showToast(t('notifDenied'));
        else showToast(t('notifNoPrompt'));
      };
      const renderAfterBills = () => {
        const a = afterBills;
        if (!a) return null;
        const mon = formatMonth(a.m, lang);
        const tone = (v) => v < 0 ? 'text-expense' : 'text-primary';
        const row = (label, v, sign, cls) => (
          <div className="flex items-center justify-between gap-3 text-small">
            <span className="text-secondary">{label}</span>
            <span className={`font-mono ${cls || 'text-primary'}`}>{sign}{fmt(v)}</span>
          </div>
        );
        // Small step chart of the month: bills pull it down, income lifts it.
        const W = 300, H = 70, lo = Math.min(0, ...a.bal), hi = Math.max(1, ...a.bal, a.start);
        const X = (d) => 4 + (d - 1) / Math.max(1, a.days - 1) * (W - 8);
        const Y = (v) => 6 + (hi - v) / (hi - lo || 1) * (H - 12);
        const first = a.today - 1;
        const path = a.bal.map((v, i) => i < first ? '' : `${i === first ? 'M' : 'L'} ${X(i + 1)} ${Y(i === first ? a.start : a.bal[i - 1])} L ${X(i + 1)} ${Y(v)}`).join(' ');
        const fits = a.spendable >= a.variableSpan;
        return panel({ id: 'afterBills', icon: 'fa-file-invoice-dollar', title: t('abTitle'), sub: `${mon} ${a.yr}`,
          right: <Segmented size="sm" options={[['now', t('abThis')], ['next', t('abNext')]]} value={abWhich} onChange={setAbWhich} /> }, (
          <div className="space-y-3">
            <div className="rounded-xl bg-subtle/70 px-3.5 py-3">
              <div className="text-small text-secondary">{a.nextIn ? t('abSpendUntil', { day: a.untilDay, month: mon }) : t('abSpendMonth')}</div>
              <div className={`mt-0.5 text-figure leading-tight font-semibold font-mono ${a.spendable < 0 ? 'text-expense' : 'text-income'}`}>{fmt(a.spendable)}</div>
              <div className="text-small text-secondary mt-1">
                {a.spendable > 0 ? t('abPerDay', { amount: fmt(a.perDay), n: a.spanDays, from: a.fromDay, to: a.untilDay }) : t('abNothing')}
              </div>
            </div>
            <svg viewBox={`0 0 ${W} ${H + 12}`} className="w-full h-auto" role="img" aria-label={t('abTitle')}>
              <line x1="0" x2={W} y1={Y(0)} y2={Y(0)} stroke="currentColor" className="text-tertiary" strokeWidth="0.7" strokeDasharray="3 3" />
              <rect x={X(a.fromDay)} y="0" width={Math.max(0, X(a.untilDay) - X(a.fromDay))} height={H} fill={COLOR.income} opacity="0.08" />
              <path d={path} fill="none" stroke={COLOR.accent} strokeWidth="1.8" strokeLinejoin="round" />
              <circle cx={X(a.lowDay)} cy={Y(a.spendable)} r="3.5" fill={a.spendable < 0 ? COLOR.expense : COLOR.warning} />
              {a.nextIn && <circle cx={X(a.untilDay)} cy={Y(a.bal[a.untilDay - 1])} r="3" fill={COLOR.income} />}
              {[1, 5, 10, 15, 20, 25, a.days].map(d => (
                <text key={d} x={X(d)} y={H + 10} textAnchor={d === 1 ? 'start' : d === a.days ? 'end' : 'middle'} fontSize="8.5" fill="currentColor" className="text-tertiary">{d}.</text>
              ))}
            </svg>
            <div className="space-y-1.5 rounded-xl border border-subtle p-3">
              {row(a.realNow != null ? t('abRealBal', { date: a.checked.slice(8, 10) + '.' + a.checked.slice(5, 7) + '.' }) : t(a.isNow ? 'abNowBal' : 'abStart'), a.start, '', tone(a.start))}
              {a.realNow != null && Math.abs(a.realNow - a.entriesNow) >= 1 && (
                <div className="text-small text-tertiary">{t('abRealDiff', { amount: fmt(a.entriesNow) })}</div>
              )}
              {a.isNow && a.realNow == null && (
                <div className="text-small text-tertiary">{t('abNoReal')}</div>
              )}
              {a.today <= 5 && row(t('abOnDay', { day: Math.min(5, a.days), month: mon }), a.onDay5, '', tone(a.onDay5))}
              {row(t('abLowest', { day: a.lowDay, month: mon }), a.spendable, '', `font-semibold ${tone(a.spendable)}`)}
              {a.inLate > 0 && row(t('abLateIn', { day: a.untilDay }), a.inLate, '+ ', 'text-income')}
              <div className="border-t border-subtle pt-1.5">{row(t('abEnd', { month: mon }), a.end, '', `font-semibold ${tone(a.end)}`)}</div>
            </div>
            {a.variable > 0 && (
              <p className={`text-small ${fits ? 'text-secondary' : 'text-expense'}`}>
                {t(a.isNow ? (fits ? 'abFitsNow' : 'abTightNow') : (fits ? 'abFits' : 'abTight'), { amount: fmt(a.variableSpan), from: a.fromDay, to: a.untilDay, month: fmt(a.variable) })}
              </p>
            )}
            <button onClick={() => setAbList(v => !v)} className="text-small text-accent hover:underline">
              <i className={`fa-solid fa-chevron-down text-micro me-1.5 transition-transform ${abList ? 'rotate-180' : ''}`}></i>
              {abList ? t('abHideList') : t('abShowList2', { n: a.bills.length + a.incomes.length })}
            </button>
            {abList && (
              <div className="space-y-1">
                {[...a.incomes.map(x => ({ ...x, inc: true })), ...a.bills].sort((p1, p2) => p1.day - p2.day || (p2.inc ? 1 : 0) - (p1.inc ? 1 : 0)).map(x => (
                  <div key={(x.inc ? 'i' : 'b') + x.cat} className="flex items-center gap-2 text-small">
                    <span className={`w-9 shrink-0 text-small font-mono ${x.dated ? 'text-secondary' : 'text-tertiary'}`}>{x.dated ? `${x.day}.` : '–'}</span>
                    <span className="flex-1 truncate text-primary">{x.cat}</span>
                    {x.done && <i className="fa-solid fa-check text-small text-income"></i>}
                    <span className={`font-mono ${x.inc ? 'text-income' : 'text-secondary'}`}>{x.inc ? '+ ' : '− '}{fmt(x.v)}</span>
                  </div>
                ))}
                {(a.undatedBills > 0 || a.undatedIn > 0) && <p className="text-small text-tertiary pt-1">{t('abUndated2', { b: a.undatedBills, i: a.undatedIn })}</p>}
              </div>
            )}
            <div className="text-small"><Hint label={t('howCalc')} text={t('abHint2')} /></div>
          </div>
        ));
      };
      const renderCloseMonth = () => {
        if (!labs.closeMonth || nowIdx === -1) return null;
        const p = TIMELINE[nowIdx], dim = getDaysInMonth(p.yr, p.m), today = new Date().getDate();
        if (today < dim - 3) return null;
        const left = data.groups.filter(g => g.kind === 'variable').map(g => {
          const spent = data.categories.expenses.filter(c => getMeta('expenses', c).bracket === g.id && isReceiptItem(c)).reduce((sum, c) => sum + limitSpent(c, p.yr, p.m), 0);
          const target = getTarget(g.id, p.yr, p.m);
          return { g, spent, target, left: round2(target - spent) };
        }).filter(x => x.target > 0);
        const leftover = round2(left.reduce((sum, x) => sum + Math.max(0, x.left), 0));
        const openBills = dueSoon.filter(x => x.off === 0);
        const checked = data.accounts.length && data.accounts.every(a => a.updated && a.updated >= todayISO().slice(0, 8) + pad2(Math.max(1, dim - 3)));
        const goal = data.goals.find(g => g.id === cmGoal) || data.goals[0];
        const step = (ok, text, action) => (
          <div className="flex items-start gap-2.5">
            <i className={`fa-solid ${ok ? 'fa-circle-check text-income' : 'fa-circle text-tertiary'} text-title mt-0.5`}></i>
            <div className="flex-1 min-w-0 text-body text-primary leading-snug">{text}{action}</div>
          </div>
        );
        return panel({ id: 'closeMonth', icon: 'fa-flag-checkered', title: t('cmTitle', { month: formatMonth(p.m, lang) }), sub: t('cmSub', { n: dim - today }) }, (
          <div className="space-y-3">
            {step(checked, t('cmStepAccounts'), <button onClick={() => setView('more')} className="block text-accent font-medium mt-0.5">{t('cmOpenAccounts')}</button>)}
            {step(!openBills.length, openBills.length ? t('cmStepBillsOpen', { n: openBills.length, amount: fmt(openBills.reduce((a2, b2) => a2 + b2.amount, 0)) }) : t('cmStepBillsDone'),
              openBills.length ? <span className="block text-small text-tertiary">{openBills.slice(0, 4).map(x => x.cat).join(', ')}</span> : null)}
            {step(false, t('cmStepLeftover', { amount: fmt(leftover) }), (
              <div className="mt-1.5 space-y-1.5">
                {left.map(x => (
                  <div key={x.g.id} className="flex items-center justify-between text-small">
                    <span className="text-secondary">{groupName(x.g)}</span>
                    <span className={`font-mono ${x.left < 0 ? 'text-expense' : 'text-primary'}`}>{x.left < 0 ? '−' : ''}{fmt(Math.abs(x.left))}</span>
                  </div>
                ))}
                {leftover > 0 && data.goals.length > 0 && (
                  <div className="flex items-center gap-2 pt-1">
                    <select data-free value={goal?.id || ''} onChange={(e) => setCmGoal(e.target.value)} style={{ flex: '1 1 0', minWidth: 0, width: 'auto' }}
                      className="bg-subtle border border-subtle rounded-lg px-2 py-1.5 text-small text-primary">
                      {data.goals.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                    </select>
                    <button onClick={() => mutateWithUndo(d => { const g = d.goals.find(x => x.id === goal.id); if (g) g.saved = round2(g.saved + leftover); }, t('goalDeposited', { amount: fmtCents(leftover), name: goal.name }))}
                      className="shrink-0 px-3 py-1.5 rounded-lg bg-accent text-white text-small font-semibold">{t('cmToGoal', { amount: fmt(leftover) })}</button>
                  </div>
                )}
                {leftover > 0 && !data.goals.length && <span className="block text-small text-tertiary">{t('cmNoGoal')}</span>}
              </div>
            ))}
          </div>
        ));
      };
      // ---- Who paid what between the two of you (this month, shared spending) ----
      const renderSplitUp = () => {
        if (!labs.splitUp || nowIdx === -1) return null;
        const p = TIMELINE[nowIdx], prefix = `${p.yr}-${pad2(ALL_MONTHS.indexOf(p.m) + 1)}-`;
        const mine = (w) => round2((data.tx || []).filter(x => x.type === 'expenses' && !isMove('expenses', x.cat) && x.who === w && x.date.startsWith(prefix) && x.date <= todayISO()).reduce((sum, x) => sum + x.amount, 0));
        const me = mine('me'), partner = mine('partner'), joint = mine('joint');
        if (me + partner < 1) return null;
        const diff = round2((me - partner) / 2);
        const nameMe = whoLabel('me'), namePartner = whoLabel('partner');
        return panel({ id: 'splitUp', icon: 'fa-people-arrows', title: t('suTitle'), sub: formatMonth(p.m, lang) }, (
          <div className="space-y-2.5">
            {[[nameMe, me], [namePartner, partner], [t('whoJoint'), joint]].map(([n, v]) => (
              <div key={n} className="flex items-center justify-between text-body"><span className="text-secondary">{n}</span><span className="font-mono text-primary">{fmt(v)}</span></div>
            ))}
            <div className="rounded-xl bg-subtle/60 px-3 py-2.5 text-body text-primary">
              {Math.abs(diff) < 1 ? t('suEven') : t('suOwes', { who: diff > 0 ? namePartner : nameMe, to: diff > 0 ? nameMe : namePartner, amount: fmt(Math.abs(diff)) })}
              <span className="block text-small text-tertiary mt-0.5">{t('suHint')}</span>
            </div>
          </div>
        ));
      };
      const openInsight = (id) => { setInsightsOpen(true); setCollapsed(prev => ({ ...prev, [id]: false }));
        setTimeout(() => { try { document.getElementById('p-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} }, 120); };
      // ---- Left until payday: the one number Home is about ----
      const up = untilPayday;
      const [dueAll, setDueAll] = useState(false);
      const loc = LOC_OF[lang] || 'de-DE';
      const dayText = (d) => d.toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short' });
      const [freeOpen, setFreeOpen] = useState(false);
      // What a limit's kept-back amount is made of. From payday on it spans two months, so each part is named
      // by its dates and the two always add up to the amount shown; before payday it is part of this month's rest.
      const limitParts = (x) => {
        if (!up.afterPay) return t('freeLimitRow', { rest: fmt(x.restMonth), target: fmt(x.target), share: fmt(x.share) });
        const now = new Date(), y = up.payDate.getFullYear(), mo = up.payDate.getMonth();
        const span = (a, b) => new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short' }).formatRange(a, b);
        const rest = Math.round(x.restMonth), next = Math.round(x.share) - rest;
        return [
          x.target > 0 && `${span(now, new Date(y, mo, 0))}: ${rest > 0 ? fmt(rest) : t('freeLimitUsed')}`,
          up.payDate.getDate() > 1 && `${span(new Date(y, mo, 1), new Date(y, mo, up.payDate.getDate() - 1))}: ${fmt(next)}`
        ].filter(Boolean).map((s, i) => <React.Fragment key={i}>{i > 0 && ' · '}<bdi className="whitespace-nowrap">{s}</bdi></React.Fragment>);
      };
      const [stdOpen, setStdOpen] = useState(false);
      const [advOpen, setAdvOpen] = useState(false);
      // Free money: what you can spend today without touching a bill, a plan, a spending limit or savings.
      const renderPayday = () => {
        if (!up) return null;
        const short = up.free < 0;
        const line = (label, v, sign, cls, extra) => (
          <div className="flex items-center justify-between gap-3 text-small">
            <span className="text-secondary flex items-center gap-1.5 min-w-0">{label}{extra}</span>
            <span className={`font-mono shrink-0 ${cls}`}>{sign}{fmt(v)}</span>
          </div>
        );
        const sub = (label, v, neg) => (
          <div className="flex items-center justify-between gap-3 border-t border-subtle pt-1.5 text-small font-semibold">
            <span className="text-primary">= {label}</span>
            <span className={`font-mono ${neg ? 'text-expense' : 'text-primary'}`}>{fmt(v)}</span>
          </div>
        );
        return (
          <section className="card p-5 space-y-4">
            <div>
              <div className="text-small text-secondary">{t('freeTitle')}</div>
              <div className={`mt-1.5 text-display leading-none font-semibold tracking-tight font-mono ${short ? 'text-expense' : 'text-primary'}`}>
                <AnimatedNumber value={up.free} format={fmtBalance} />
              </div>
              <div className="mt-2 text-small text-secondary">
                {up.daysLeft === 1 ? t('upSub1', { date: dayText(up.payDate) }) : t('upSub', { date: dayText(up.payDate), n: up.daysLeft })}
              </div>
              {up.limitSum > 0 && (
                <div className="mt-1 text-small text-secondary">{t('freeLimitsLine', { amount: fmt(up.limitSum), day: fmt(up.perDayLimits) })}</div>
              )}
              {short && <div className="mt-1 text-small font-medium text-expense">{up.left < 0 ? t('upShort', { amount: fmt(-up.left) }) : t(up.due.some(x => x.planId) ? 'freeOverPlan' : 'freeOver', { amount: fmt(-up.free) })}</div>}
              {short && up.left >= 0 && up.limits.length > 0 && (
                <button type="button" onClick={() => setStdOpen(true)} className="mt-1.5 text-small text-accent hover:underline"><i className="fa-solid fa-scale-balanced me-1.5"></i>{t('spOpen')}</button>
              )}
              <button type="button" onClick={() => setAdvOpen(true)} className={`mt-1.5 flex items-center gap-1.5 text-small hover:underline ${short ? 'text-accent font-medium' : 'text-secondary'}`}><i className="fa-solid fa-user-tie"></i>{t(short ? 'advOpenShort' : 'advOpen')}</button>
            </div>
            <div className="rounded-xl bg-subtle/60 px-3.5 py-3 space-y-1.5">
              {line(up.real ? t('upMoneyReal') : t('upMoneyApp'), up.money, '', 'text-primary')}
              {line(t('upDue'), up.dueSum, '− ', 'text-expense')}
              {up.inSum > 0 && line(t('upIn'), up.inSum, '+ ', 'text-income')}
              {up.bookedOut > 0 && line(t('upBookedOut'), up.bookedOut, '− ', 'text-expense')}
              {up.bookedIn > 0 && line(t('upBookedIn'), up.bookedIn, '+ ', 'text-income')}
              {sub(t('freeAfterBills'), up.left, up.left < 0)}
              {up.limits.length > 0 && (
                <button type="button" onClick={() => setFreeOpen(v => !v)} aria-expanded={freeOpen} className="w-full text-start">
                  {line(t('freeLimits'), up.limitSum, '− ', 'text-expense', <i className={`fa-solid fa-chevron-down text-micro text-tertiary transition-transform ${freeOpen ? 'rotate-180' : ''}`}></i>)}
                </button>
              )}
              {freeOpen && (
                <div className="ps-3 space-y-2 border-s-2 border-subtle">
                  {up.limits.map(x => (
                    <div key={x.g.id} className="flex items-start justify-between gap-3 text-small">
                      <span className="min-w-0">
                        <span className="block text-secondary truncate">{groupName(x.g)}</span>
                        <span className="block text-micro text-tertiary leading-snug">{limitParts(x)}</span>
                      </span>
                      <span className="font-mono text-secondary shrink-0">{fmt(x.share)}</span>
                    </div>
                  ))}
                </div>
              )}
              {sub(t('freeTitle'), up.free, short)}
            </div>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Hint label={t('howCalc')} text={t('freeHint')} />
              <button onClick={openBalanceModal} className="text-small text-accent hover:underline">✎ {t('fixBalanceBtn')}</button>
            </div>
          </section>
        );
      };
      // ---- Inbox: bank lines from an import still waiting for an item ----
      const renderInbox = () => {
        const n = (data.inbox || []).length;
        if (!n) return null;
        return (
          <button onClick={() => setInboxOpen(true)} className="w-full card px-4 py-3 flex items-center gap-3 text-start hover:bg-subtle/60 active:scale-[.99] transition">
            <span className="w-9 h-9 rounded-full bg-accent/10 text-accent flex items-center justify-center shrink-0"><i className="fa-solid fa-inbox text-body"></i></span>
            <span className="min-w-0 flex-1">
              <span className="block text-body font-semibold text-primary">{t('inboxCard', { n })}</span>
              <span className="block text-small text-tertiary">{t('inboxCardSub')}</span>
            </span>
            <i className="fa-solid fa-chevron-right text-micro text-tertiary rtl:rotate-180"></i>
          </button>
        );
      };
      // ---- Heads-up: the first month ahead that ends below zero, or a regular income that stops soon ----
      // ---- One-time tidy-up: shops and loose items that would merge into a few categories ----
      const [tidyOpen, setTidyOpen] = useState(false);
      const renderTidy = () => {
        if (data.tidied || dismissed.tidyCard) return null;
        const n = tidySuggestCount(data, t);
        if (n < 2) return null;
        return (
          <section className="rounded-card border border-accent/30 bg-accent/[0.06] p-4 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="text-title font-semibold text-primary"><i className="fa-solid fa-broom text-accent me-2"></i>{t('tdyCardTitle')}</div>
              <button onClick={() => dismiss('tidyCard')} aria-label={t('dismiss')} className="w-7 h-7 rounded-full text-tertiary hover:bg-subtle shrink-0"><i className="fa-solid fa-xmark text-small"></i></button>
            </div>
            <p className="text-small text-secondary leading-snug">{t('tdyCardText', { n })}</p>
            <button onClick={() => setTidyOpen(true)} className="px-3 py-1.5 rounded-lg bg-accent text-white text-small font-semibold">{t('tdyCardBtn')}</button>
          </section>
        );
      };
      // ---- Check list: notes cleanup result + entries from mixed shops (Amazon, DM …) ----
      const [checkOpen, setCheckOpen] = useState(false);
      const checkCount = useMemo(() => {
        const d = new Date(); d.setMonth(d.getMonth() - 6);
        return mixedShopEntries(data.tx, d.toISOString().slice(0, 10), (c) => !!data.meta.expenses[c]?.move).length;
      }, [data]);
      const renderCheck = () => {
        const notes = data.notesUndo && !dismissed.notesDone ? data.notesUndo.n : 0;
        const n = dismissed.checkCard ? 0 : checkCount;
        if (!notes && !n) return null;
        return (
          <section className="rounded-card border border-accent/30 bg-accent/[0.06] p-4 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="text-title font-semibold text-primary"><i className="fa-solid fa-list-check text-accent me-2"></i>{t('chkCardTitle')}</div>
              <button onClick={() => { dismiss('checkCard'); if (notes) dismiss('notesDone'); }} aria-label={t('dismiss')} className="w-7 h-7 rounded-full text-tertiary hover:bg-subtle shrink-0"><i className="fa-solid fa-xmark text-small"></i></button>
            </div>
            <p className="text-small text-secondary leading-snug">{[notes ? t('chkCardNotes', { n: notes }) : '', n ? t(n === 1 ? 'chkCardEntriesOne' : 'chkCardEntries', { n }) : ''].filter(Boolean).join(' ')}</p>
            <button onClick={() => setCheckOpen(true)} className="px-3 py-1.5 rounded-lg bg-accent text-white text-small font-semibold">{t('chkCardBtn')}</button>
          </section>
        );
      };
      // Heads-up: one line on the next 24 months (the mid or chosen case on Plan › Ahead), only when something is coming.
      const renderAhead = () => {
        const mv = moneyView;
        if (!mv || nowIdx < 0 || dismissed['ahead_' + nowIdx]) return null;
        const r = mv.active, nj = mv.noJob;
        const lab = (i) => ymLabelOf(i <= 0 ? ymAdd(mv.months[0], -1) : mv.months[i - 1], lang);
        const ends = incomeEndings.rows.filter(g => timelineIndex(g.from.yr, g.from.m) <= nowIdx + 12);
        if (r.zero == null && !(nj && nj.zero != null) && !ends.length) return null;
        const lines = [
          ends.length ? t('aheadEnds', { list: ends.map(g => `\u2068${g.cat} (${monthLabel(g.last.yr, g.last.m)})\u2069`).join(', ') }) : '',
          r.zero != null ? t('aheadLasts', { month: lab(r.zero) }) : nj && nj.zero != null ? t('aheadJob', { month: lab(nj.zero) }) : t('aheadOk')
        ].filter(Boolean).join(' ');
        return (
          <section className={`rounded-card border p-4 space-y-1.5 ${r.zero != null ? 'border-warning/40 bg-warning/10' : 'border-subtle bg-surface'}`}>
            <div className="flex items-start justify-between gap-3">
              <p className="text-body text-primary leading-snug"><i className={`fa-solid ${r.zero != null ? 'fa-triangle-exclamation text-warning' : 'fa-chart-line text-accent'} me-2`}></i>{lines}</p>
              <button onClick={() => dismiss('ahead_' + nowIdx)} aria-label={t('dismiss')} className="w-7 h-7 rounded-full text-tertiary hover:bg-subtle shrink-0"><i className="fa-solid fa-xmark text-small"></i></button>
            </div>
            <button onClick={() => setView('health')} className="text-small text-accent hover:underline">{t('aheadOpen')}</button>
          </section>
        );
      };
      // ---- Month end: last month left money over; give it a job (savings, a goal) or keep it as buffer ----
      const renderExtra = () => {
        if (nowIdx < 1 || paydayReached(data)) return null; // until the next salary arrives
        const prev = forwardTimeline[nowIdx - 1];
        if (!prev || monthStatus(prev.year, prev.month) !== 'past') return null;
        // What already went to savings, last month or since, has its job.
        const wentToSavings = Math.max(0, (savings.rows.find(r => r.ym === ymOf(prev.year, prev.month)) || { net: 0 }).net) + Math.max(0, savings.thisMonth);
        const extra = round2(prev.realInActual - prev.realExActual - wentToSavings);
        const key = `extra_${prev.year}_${prev.month}`;
        if (extra < 20 || dismissed[key]) return null;
        const sav = data.accounts.find(a => a.kind === 'savings');
        const main = data.accounts.find(a => a.kind !== 'savings' && a.kind !== 'cash');
        const goals = (data.goals || []).filter(g => g.saved < g.target);
        const amt = String(Math.floor(extra)).replace('.', ',');
        return (
          <section className="card p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-title font-semibold text-primary">{t('extraTitle', { month: monthLabel(prev.year, prev.month), amount: fmt(extra) })}</div>
                <div className="text-small text-secondary">{t('extraSub')}</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {sav && <button onClick={() => { setB({ type: 'transfer', amount: amt, from: main ? main.id : '', to: sav.id, mode: 'now' }); setView('book'); }}
                className="h-9 px-3 rounded-lg bg-primary text-surface text-small font-semibold"><i className="fa-solid fa-piggy-bank me-1.5"></i>{t('extraSave', { name: sav.name })}</button>}
              {goals.slice(0, 2).map(g => (
                <button key={g.id} onClick={() => { setDepositFor(g.id); setDepositAmount(amt); setView('savings'); }}
                  className="h-9 px-3 rounded-lg bg-subtle text-primary text-small font-medium"><i className="fa-solid fa-bullseye me-1.5 text-accent"></i>{t('extraGoal', { name: g.name })}</button>
              ))}
              <button onClick={() => dismiss(key)} className="h-9 px-3 rounded-lg bg-subtle text-secondary text-small">{t('extraKeep')}</button>
            </div>
            {!sav && !goals.length && <p className="text-small text-tertiary leading-snug">{t('extraNoTarget')}</p>}
          </section>
        );
      };
      // ---- Setup checklist: the few things the app needs to give honest numbers ----
      // Shown only while a step is missing; each step opens the place where it's done.
      const renderSetup = () => {
        if (dismissed.setupDone || nowIdx < 0) return null;
        const p = TIMELINE[nowIdx];
        const has = (type, ok) => data.categories[type].some(c => { const n = getNode(type, c, p.yr, p.m); return (n.budget > 0 || n.actual > 0) && ok(c); });
        const groupKind = (c) => (data.groups.find(g => g.id === getMeta('expenses', c).bracket) || {}).kind;
        const steps = [
          ['payday', 'fa-calendar-day', Number.isInteger(data.payday) || salaryDays(data).length > 0, () => setView('more')],
          ['income', 'fa-arrow-down', has('incomes', () => true), () => { setMonthPane('incomes'); setView('month'); }],
          ['bills', 'fa-file-invoice', has('expenses', c => groupKind(c) === 'fixed'), () => { setMonthPane('expenses'); setView('month'); }],
          ['limit', 'fa-basket-shopping', data.groups.some(g => g.kind === 'variable' && getTarget(g.id, p.yr, p.m) > 0), () => { setMonthPane('expenses'); setView('month'); }],
          ['accounts', 'fa-building-columns', data.accounts.some(a => a.updated), () => setView('more')]
        ];
        const open = steps.filter(x => !x[2]);
        if (!open.length) return null;
        const done = steps.length - open.length;
        return (
          <section className="card p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-title font-semibold text-primary">{t('setupTitle')}</div>
                <div className="text-small text-secondary">{t('setupSub', { n: done, m: steps.length })}</div>
              </div>
              <button onClick={() => dismiss('setupDone')} aria-label={t('dismiss')} className="w-7 h-7 rounded-full text-tertiary hover:bg-subtle shrink-0"><i className="fa-solid fa-xmark text-small"></i></button>
            </div>
            <div className="h-1.5 rounded-full bg-subtle overflow-hidden"><div className="h-full bg-income rounded-full" style={{ width: `${done / steps.length * 100}%` }}></div></div>
            <div className="space-y-1">
              {open.map(([k, icon, , go]) => k === 'payday' ? (
                // Payday works from the 24th until one is saved: one tap confirms it, or change it in More.
                <div key={k} className="w-full flex items-center gap-3 rounded-xl bg-subtle/50 px-3 py-2">
                  <span className="w-8 h-8 rounded-full bg-surface flex items-center justify-center text-accent shrink-0"><i className={`fa-solid ${icon} text-small`}></i></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-body text-primary">{t('setupPaydayAsk', { day: paydayOf(data) })}</span>
                    <span className="block text-small text-tertiary leading-snug">{t('setupWhy_payday', { day: paydayOf(data) })}</span>
                  </span>
                  <button onClick={() => mutate(d => { d.payday = paydayOf(d); })} className="h-8 px-3 rounded-lg bg-primary text-surface text-small font-semibold shrink-0">{t('setupYes')}</button>
                  <button onClick={go} className="h-8 px-2 rounded-lg text-small text-accent shrink-0">{t('setupChange')}</button>
                </div>
              ) : (
                <button key={k} onClick={go} className="w-full flex items-center gap-3 rounded-xl bg-subtle/50 hover:bg-subtle px-3 py-2 text-start">
                  <span className="w-8 h-8 rounded-full bg-surface flex items-center justify-center text-accent shrink-0"><i className={`fa-solid ${icon} text-small`}></i></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-body text-primary">{t('setup_' + k)}</span>
                    <span className="block text-small text-tertiary leading-snug">{t('setupWhy_' + k, { day: paydayOf(data) })}</span>
                  </span>
                  <i className="fa-solid fa-chevron-right text-micro text-tertiary rtl:rotate-180"></i>
                </button>
              ))}
            </div>
          </section>
        );
      };
      // ---- Due before payday: bills, overdue bills, plans and late income, each with its ✓ ----
      const renderBeforePayday = () => {
        if (!up) return null;
        const late = reminders.filter(r => r.kind === 'income');
        const issues = dataIssues.filter(x => !x.soft).length;
        const p = TIMELINE[nowIdx], dim = getDaysInMonth(p.yr, p.m), today = new Date().getDate();
        const cap = 5, list = dueAll ? up.due : up.due.slice(0, cap);
        const when = (x) => x.overdue ? t('dueOverdue', { day: x.day, month: formatMonth(x.m, lang) })
          : x.day ? (x.off === 0 && x.day === today ? t('rem_today') : x.off === 0 && x.day === today + 1 ? t('rem_tomorrow') : t('dueOnDay', { day: x.day, month: formatMonth(x.m, lang) }))
          : x.planId ? t('planDueBy', { date: planDueText(ymOf(x.yr, x.m)) }) : t('dueNoDay');
        const link = (icon, text, action, key) => (
          <button key={key} onClick={action} className="w-full flex items-center gap-3 rounded-xl bg-subtle/50 hover:bg-subtle px-3 py-2 text-start">
            <i className={`fa-solid ${icon} text-body text-secondary w-6 text-center`}></i>
            <span className="flex-1 min-w-0 text-body text-primary truncate">{text}</span>
            <i className="fa-solid fa-chevron-right rtl:rotate-180 text-micro text-tertiary"></i>
          </button>
        );
        return (
          <section id="p-today" className="card p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-title font-semibold text-primary">{t('upDueTitle')}</h2>
              {up.dueSum > 0 && <span className="font-mono text-title font-semibold text-primary">{fmt(up.dueSum)}</span>}
            </div>
            {reminders.length > 0 && notifPerm !== 'granted' && (
              <button onClick={askNotif} className="text-small text-accent font-medium"><i className="fa-solid fa-bell me-1.5"></i>{t('remAllow')}</button>
            )}
            {late.map(r => (
              <div key={'late' + r.cat} className="grid grid-cols-[24px_28px_minmax(0,1fr)_auto] items-center gap-2.5 py-1">
                <button onClick={() => toggleDone('incomes', r.cat)} aria-label={t('itemMarkReceived')}
                  className="w-6 h-6 rounded-full border-[1.5px] border-strong text-transparent hover:border-income hover:text-income text-small leading-none">✓</button>
                <ItemIcon spec={iconFor('incomes', r.cat)} tint={tintFor('incomes', r.cat)} size={28} />
                <button onClick={() => showItem('incomes', r.cat)} className="min-w-0 text-start">
                  <span className="block text-body text-primary truncate">{r.cat}</span>
                  <span className="block text-small text-expense">{t('rem_late')}</span>
                </button>
                <span className="font-mono text-body text-income">+ {fmtCents(r.amount)}</span>
              </div>
            ))}
            {list.map(x => (
              <div key={`${x.planId || x.cat}|${x.m}|${x.yr}`} className="grid grid-cols-[24px_28px_minmax(0,1fr)_auto] items-center gap-2.5 py-1">
                <button onClick={() => tickPlanned('expenses', x.cat, x.yr, x.m, x.amount, x.planId)} aria-label={t('markPaidAria', { name: x.cat })}
                  className="w-6 h-6 rounded-full border-[1.5px] border-strong text-transparent hover:border-income hover:text-income text-small leading-none">✓</button>
                <ItemIcon spec={iconFor('expenses', x.cat)} tint={tintFor('expenses', x.cat)} size={28} />
                <button onClick={() => showItem('expenses', x.cat)} className="min-w-0 text-start">
                  <span className="flex items-center gap-1.5 min-w-0 text-body text-primary"><span className="truncate">{x.cat}</span>{x.planId && <PlannedTag label={t('plannedTag')} />}</span>
                  <span className={`block text-small truncate ${x.overdue ? 'text-expense font-medium' : x.off === 0 && (x.day === today || x.day === today + 1) ? 'text-warning-ink font-medium' : 'text-tertiary'}`}>{when(x)}</span>
                </button>
                <span className="font-mono text-body text-primary">{fmtCents(x.amount)}</span>
              </div>
            ))}
            {up.due.length > cap && (
              <button onClick={() => setDueAll(v => !v)} aria-expanded={dueAll} className="text-small text-accent hover:underline">
                {dueAll ? t('dueLess') : t('upShowAll', { n: up.due.length })}
              </button>
            )}
            {!up.due.length && !late.length && <p className="text-body text-secondary py-1"><i className="fa-solid fa-circle-check text-income me-2"></i>{t('upNothingDue')}</p>}
            {up.incoming.some(x => !x.late) && (
              <div className="pt-1 space-y-1">
                {up.incoming.filter(x => !x.late).map(x => (
                  <div key={'in' + x.cat + x.m} className="flex items-center justify-between gap-3 text-small">
                    <span className="text-secondary truncate"><i className="fa-solid fa-arrow-down text-income me-2"></i>{x.cat} · {t('upIncomeOn', { day: x.day, month: formatMonth(x.m, lang) })}</span>
                    <span className="font-mono text-income">+ {fmt(x.amount)}</span>
                  </div>
                ))}
              </div>
            )}
            {(issues > 0 || (labs.closeMonth && today >= dim - 3)) && (
              <div className="pt-1 space-y-2">
                {issues > 0 && link('fa-stethoscope', t('todayIssues', { n: issues }), () => openInsight('dataCheck'), 'dc')}
                {labs.closeMonth && today >= dim - 3 && link('fa-flag-checkered', t('cmTitle', { month: formatMonth(p.m, lang) }), () => openInsight('closeMonth'), 'cm')}
              </div>
            )}
          </section>
        );
      };
      // ---- The last few entries ----
      const renderRecent = () => (
        <section className="card p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2 pb-1">
            <h2 className="text-title font-semibold text-primary">{t('recentTitle')}</h2>
            <button onClick={() => { setActivityTab('entries'); setView('activity'); }} className="text-small text-accent hover:underline">{t('recentAll')} →</button>
          </div>
          {!recentTx.length && <p className="text-small text-tertiary py-1">{t('recentNone')}</p>}
          {recentTx.map(x => { const mv = moveInfo(x); return (
            <button key={x.id} onClick={() => showItem(x.type, x.cat)} className="w-full grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-2.5 py-1 text-start rounded-lg hover:bg-subtle/60">
              <ItemIcon spec={(x.payee && autoIcon(x.payee)) || iconFor(x.type, x.cat)} tint={tintFor(x.type, x.cat)} size={28} />
              <span className="min-w-0">
                <span className="block text-body text-primary truncate">{mv ? mv.title : txTitle(x)}</span>
                <span className="block text-small text-tertiary truncate">{[new Date(x.date + 'T12:00').toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short' }), mv ? mv.tag : txLine(x, { acct: false })].filter(Boolean).join(' · ')}</span>
              </span>
              <span className={`font-mono text-body ${mv ? 'text-secondary' : x.type === 'incomes' ? 'text-income' : 'text-primary'}`}>{mv ? '' : x.type === 'incomes' ? '+ ' : '− '}{fmtCents(x.amount)}</span>
            </button>
          ); })}
        </section>
      );
      // ---- Savings in one row: what's set aside, this month, and how far the emergency fund is ----
      const renderSavings = () => {
        if (!data.accounts.some(a => a.kind === 'savings')) return null;
        const h = health, part = h && h.efGoal > 0 ? Math.min(100, h.saved / h.efGoal * 100) : 0;
        return (
          <button onClick={() => setView('savings')} className="w-full card px-4 py-3 space-y-2 text-start hover:bg-subtle/60 active:scale-[.99] transition">
            <span className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-income/15 text-income flex items-center justify-center shrink-0"><i className="fa-solid fa-piggy-bank text-body"></i></span>
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold text-primary">{t('savPane')}</span>
                <span className="block text-small text-secondary truncate">{h && h.efGoal > 0 ? t('savHomeSub', { pct: Math.floor(part), goal: fmt(h.efGoal) }) : t('savTotal')}</span>
              </span>
              <span className="text-end shrink-0">
                <span className="block font-mono text-title font-semibold text-primary">{fmt(savingsTotal)}</span>
                {Math.abs(savings.thisMonth) > 0.004 && <span className={`block text-small font-mono ${savings.thisMonth > 0 ? 'text-income-ink' : 'text-secondary'}`}>{savings.thisMonth > 0 ? '+' : '−'} {fmt(Math.abs(savings.thisMonth))}</span>}
              </span>
              <i className="fa-solid fa-chevron-right text-micro text-tertiary rtl:rotate-180"></i>
            </span>
            {h && h.efGoal > 0 && <span className="block h-1.5 rounded-full bg-subtle overflow-hidden"><span className="block h-full rounded-full bg-income" style={{ width: `${part}%` }}></span></span>}
          </button>
        );
      };

      const quick = [
        ['fa-heart-pulse', t('healthTitle'), () => setView('health')],
        ['fa-file-import', t('quickImport'), openImport],
        ['fa-wand-magic-sparkles', t('quickAsk'), () => { setAskError(''); setAskModal(true); }],
        ['fa-clock-rotate-left', t('quickHistory'), () => { setActivityTab('history'); setView('activity'); }]
      ];
      // Everything else sits under "More insights", in the order chosen under "Arrange cards".
      const cards = {
        review: () => renderReview(), aiTips: () => renderAiTips(), afterBills: () => renderAfterBills(), dataCheck: () => renderDataCheck(),
        incomeEnd: () => renderIncomeEnd(true), forecast: () => renderForecast(), healthLink: () => renderHealthLink(),
        closeMonth: () => renderCloseMonth(), splitUp: () => renderSplitUp()
      };
      // To do: setup steps, tidy-up and checks in one row that opens; one item alone shows as it is.
      const [todoOpen, setTodoOpen] = useState(false);
      const renderTodo = () => {
        const items = [['setup', renderSetup()], ['tidy', renderTidy()], ['check', renderCheck()], ['data', renderDataCheck()]].filter(([, el]) => el);
        if (!items.length) return null;
        if (items.length === 1) return items[0][1];
        return (
          <div className="space-y-3">
            <button type="button" onClick={() => setTodoOpen(o => !o)} aria-expanded={todoOpen}
              className="w-full card min-h-[48px] px-4 flex items-center gap-3 text-start hover:bg-subtle/60">
              <i className="fa-solid fa-list-check text-accent"></i>
              <span className="text-body font-semibold text-primary">{t('todoTitle', { n: items.length })}</span>
              <span className="flex-1 min-w-0 truncate text-small text-tertiary">{items.map(([k]) => t('todo_' + k)).join(' · ')}</span>
              <i className={`fa-solid fa-chevron-down text-small text-tertiary transition-transform ${todoOpen ? 'rotate-180' : ''}`}></i>
            </button>
            {todoOpen && <div className="space-y-3 pop-in">{items.map(([k, el]) => <React.Fragment key={k}>{el}</React.Fragment>)}</div>}
          </div>
        );
      };
      const insights = ovOrder.filter(k => cards[k] && !ovHidden[k]);
      return (
        <div className="grid grid-cols-1 gap-4 lg:gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start">
          <div className="space-y-4 min-w-0">
            {noAccess && (
              <section className="rounded-card border border-warning/40 bg-warning/10 p-4 space-y-2">
                <div className="text-title font-semibold text-primary"><i className="fa-solid fa-lock me-2 text-warning"></i>{t('noAccessTitle')}</div>
                <p className="text-small text-secondary leading-relaxed">{t('noAccessText', { email: user?.email || '' })}</p>
                <button onClick={handleSignOut} className="px-3 py-1.5 rounded-lg bg-surface border border-subtle text-small text-primary">{t('signOut')}</button>
              </section>
            )}
            {householdId !== HOUSEHOLD_IDS[0] && !dismissed['hh_' + householdId] && (
              <section className="rounded-card border border-accent/40 bg-accent/5 p-4 space-y-3">
                <div className="text-title font-semibold text-primary">👋 {t('hhWelcome')}</div>
                <p className="text-small text-secondary leading-relaxed">{t('hhWelcomeText')}</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input data-free defaultValue={data.name} placeholder={t('hhNamePh')} onBlur={(e) => { const v = e.target.value.trim(); if (v) mutate(d => { d.name = v.slice(0, 60); }); }}
                    className="bg-surface border border-subtle rounded-lg px-2.5 py-2 text-body text-primary outline-none focus:border-strong" />
                  {['me', 'partner'].map(w => (
                    <input data-free key={w} defaultValue={data.members[w]} placeholder={t(w === 'me' ? 'hhMePh' : 'hhPartnerPh')}
                      onBlur={(e) => { const v = e.target.value.trim(); if (v) mutate(d => { d.members[w] = v; }); }}
                      className="bg-surface border border-subtle rounded-lg px-2.5 py-2 text-body text-primary outline-none focus:border-strong" />
                  ))}
                </div>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-small text-tertiary">{t('hhWelcomeHint')}</p>
                  <button onClick={applyStarterKit} className="shrink-0 px-3 py-1.5 rounded-lg bg-accent text-white text-small font-semibold">{t('starterBtn')}</button>
                  <button onClick={() => dismiss('hh_' + householdId)} className="shrink-0 px-3 py-1.5 rounded-lg bg-primary text-surface text-small font-semibold">{t('hhDone')}</button>
                </div>
              </section>
            )}
            {renderTodo()}
            {tidyOpen && <TidySheet onClose={() => setTidyOpen(false)} />}
            {stdOpen && <StdPlanSheet onClose={() => setStdOpen(false)} />}
            {advOpen && <AdviserSheet onClose={() => setAdvOpen(false)} />}
            {checkOpen && <CheckSheet onClose={() => setCheckOpen(false)} />}
            {renderInbox()}
            {renderPayday()}
            {renderAhead()}
            {renderBeforePayday()}
          </div>
          <div className="space-y-4 min-w-0">
            {renderSavings()}
            {renderRecent()}
          </div>
        </div>
      );
    }
