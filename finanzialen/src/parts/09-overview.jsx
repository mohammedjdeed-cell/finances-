    // Overview: today, month at a glance, health and reminders.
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
        setInsightsOpen,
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
      // ---- Cards shared by several pages ----
      const renderDue = () => {
        if (!dueSoon.length) return null;
        const offs = dueScope === 'this' ? [0] : dueScope === 'next' ? [1] : [0, 1];
        const sections = offs.map(off => {
          const p = TIMELINE[nowIdx + off];
          const items = dueSoon.filter(x => x.off === off);
          return { off, p, items, total: items.reduce((sum, x) => sum + x.amount, 0) };
        }).filter(sec => sec.p);
        const perSection = dueExpanded ? Infinity : (sections.length > 1 ? 4 : 6);
        const hiddenCount = sections.reduce((n, sec) => n + Math.max(0, sec.items.length - perSection), 0);
        const openTotal = sections.reduce((sum, sec) => sum + sec.total, 0);
        return panel({
          id: 'due', icon: 'fa-calendar-check', title: t('dueTitle'), sub: openTotal ? fmt(openTotal) : null,
          toolbar: <Segmented full size="sm" options={[['this', t('dueThis')], ['next', t('dueNext')], ['both', t('dueBoth')]]} value={dueScope} onChange={(v) => { setDueScope(v); setDueExpanded(false); }} />
        }, (
          <div className="space-y-3">
            {sections.map(sec => (
              <div key={sec.off} className="space-y-1">
                {sections.length > 1 && (
                  <div className="flex items-center justify-between text-small">
                    <span className="font-semibold text-secondary">{formatMonth(sec.p.m, lang)} {sec.p.yr}</span>
                    <span className="font-mono text-secondary">{sec.items.length ? fmt(sec.total) : ''}</span>
                  </div>
                )}
                {sec.items.length === 0 && <p className="text-small text-tertiary">{t('dueNothing')}</p>}
                {sec.items.slice(0, perSection).map(x => (
                  <div key={`${x.planId || x.cat}|${x.m}|${x.yr}`} className="grid grid-cols-[24px_28px_minmax(0,1fr)_auto] items-center gap-2.5 py-1">
                    <button onClick={() => tickPlanned('expenses', x.cat, x.yr, x.m, x.amount, x.planId)} aria-label={t('markPaidAria', { name: x.cat })}
                      className="w-6 h-6 rounded-full border-[1.5px] border-strong text-transparent hover:border-income hover:text-income text-small leading-none">✓</button>
                    <ItemIcon spec={iconFor('expenses', x.cat)} tint={tintFor('expenses', x.cat)} size={28} />
                    <div className="min-w-0">
                      <div className="text-body text-primary truncate">{x.cat}</div>
                      <div className={`text-small ${x.overdue ? 'text-expense font-medium' : 'text-tertiary'}`}>
                        {x.overdue ? t('dueOverdue', { day: x.day, month: formatMonth(x.m, lang) }) : x.day ? t('dueOnDay', { day: x.day, month: formatMonth(x.m, lang) }) : x.planId ? t('planDueBy', { date: planDueText(ymOf(x.yr, x.m)) }) : t('dueNoDay')}
                      </div>
                    </div>
                    <span className="font-mono text-body text-primary">{fmtCents(x.amount)}</span>
                  </div>
                ))}
              </div>
            ))}
            {hiddenCount > 0 && (
              <button onClick={() => setDueExpanded(v => !v)} aria-expanded={dueExpanded} className="text-small text-accent hover:underline">
                {dueExpanded ? t('dueLess') : t('dueMore', { n: hiddenCount })}
              </button>
            )}
          </div>
        ));
      };
      const renderCloseMonth = () => {
        if (!labs.closeMonth || nowIdx === -1) return null;
        const p = TIMELINE[nowIdx], dim = getDaysInMonth(p.yr, p.m), today = new Date().getDate();
        if (today < dim - 3) return null;
        const left = data.groups.filter(g => g.kind === 'variable').map(g => {
          const spent = data.categories.expenses.filter(c => getMeta('expenses', c).bracket === g.id && isReceiptItem(c)).reduce((sum, c) => sum + getNode('expenses', c, p.yr, p.m).actual, 0);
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
        const mine = (w) => round2((data.tx || []).filter(x => x.type === 'expenses' && x.who === w && x.date.startsWith(prefix) && x.date <= todayISO()).reduce((sum, x) => sum + x.amount, 0));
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
      const renderToday = () => {
        if (nowIdx === -1) return null;
        const cm = forwardTimeline[nowIdx];
        const p = TIMELINE[nowIdx], dim = getDaysInMonth(p.yr, p.m), today = new Date().getDate();
        const urgent = reminders;
        const listed = new Set(urgent.map(r => r.cat));
        const restDue = dueSoon.filter(x => x.off === 0 && (x.planId || !listed.has(x.cat)));
        // One-time costs planned for next month (laser, money to family): seen early, so the money stays put.
        const onceNext = dueSoon.filter(x => x.off === 1 && x.planId);
        const issues = dataIssues.filter(x => !x.soft).length;
        const end = cm?.endProjectedBalance;
        const overdue = urgent.some(r => r.when === 'overdue' || r.when === 'late');
        const status = end != null && end < 0 ? 'bad' : overdue || issues ? 'watch' : 'ok';
        const tone = { ok: 'bg-income/15 text-income', watch: 'bg-warning/15 text-warning-ink', bad: 'bg-expense/15 text-expense' }[status];
        const row = (icon, text, sub, action, key) => (
          <button key={key} onClick={action} className="w-full flex items-center gap-3 rounded-xl bg-subtle/50 hover:bg-subtle px-3 py-2.5 text-start">
            <span className="w-8 h-8 shrink-0 rounded-full bg-surface flex items-center justify-center text-secondary"><i className={`fa-solid ${icon} text-body`}></i></span>
            <span className="flex-1 min-w-0"><span className="block text-body text-primary">{text}</span>{sub && <span className="block text-small text-tertiary truncate">{sub}</span>}</span>
            <i className="fa-solid fa-chevron-right rtl:rotate-180 text-micro text-tertiary"></i>
          </button>
        );
        return (
          <section key="today" id="p-today" className="card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-title font-semibold text-primary">{t('todayTitle')}</h2>
              <span className={`px-2.5 py-1 rounded-full text-small font-semibold ${tone}`}>{t('todayStatus_' + status)}</span>
            </div>
            {urgent.length > 0 && notifPerm !== 'granted' && (
              <button onClick={askNotif} className="text-small text-accent font-medium"><i className="fa-solid fa-bell me-1.5"></i>{t('remAllow')}</button>
            )}
            {urgent.map(r => (
              <div key={r.kind + r.cat} className="flex items-center gap-2.5 rounded-xl bg-subtle/50 px-2.5 py-2">
                <ItemIcon spec={iconFor(r.kind === 'bill' ? 'expenses' : 'incomes', r.cat)} tint={tintFor(r.kind === 'bill' ? 'expenses' : 'incomes', r.cat)} size={30} />
                <button onClick={() => showItem(r.kind === 'bill' ? 'expenses' : 'incomes', r.cat)} className="flex-1 min-w-0 text-start">
                  <span className="block text-body text-primary truncate">{r.cat}</span>
                  <span className={`block text-small ${r.when === 'overdue' || r.when === 'late' ? 'text-expense' : 'text-secondary'}`}>{t('rem_' + r.when)} · {fmtCents(r.amount)}</span>
                </button>
                <button onClick={() => r.kind === 'bill' ? tickPlanned('expenses', r.cat, TIMELINE[nowIdx].yr, TIMELINE[nowIdx].m, r.amount) : toggleDone('incomes', r.cat)} className="shrink-0 px-3 py-1.5 rounded-full bg-accent text-white text-small font-semibold">
                  {t(r.kind === 'bill' ? 'itemMarkPaid' : 'itemMarkReceived')}
                </button>
              </div>
            ))}
            {restDue.length > 0 && row('fa-calendar-check', t('todayDue', { n: restDue.length, amount: fmt(restDue.reduce((a2, x) => a2 + x.amount, 0)) }),
              restDue.slice(0, 3).map(x => x.cat).join(', '), () => openInsight('due'), 'due')}
            {onceNext.length > 0 && row('fa-calendar-day', t('todayOnceNext', { n: onceNext.length, amount: fmt(onceNext.reduce((a2, x) => a2 + x.amount, 0)), month: formatMonth(onceNext[0].m, lang) }),
              onceNext.slice(0, 3).map(x => x.cat).join(', '), () => { setDueScope('next'); openInsight('due'); }, 'once')}
            {issues > 0 && row('fa-stethoscope', t('todayIssues', { n: issues }), null, () => openInsight('dataCheck'), 'dc')}
            {labs.closeMonth && today >= dim - 3 && row('fa-flag-checkered', t('cmTitle', { month: formatMonth(p.m, lang) }), t('cmSub', { n: dim - today }), () => openInsight('closeMonth'), 'cm')}
            {!urgent.length && !restDue.length && !onceNext.length && !issues && <p className="text-body text-secondary py-1"><i className="fa-solid fa-circle-check text-income me-2"></i>{t('todayAllGood')}</p>}
          </section>
        );
      };

      const { cm, carriedLabel, lines, availableNow, beforeStart, isPast, meters } = MB;
      const nowMode = availableNow !== null && balanceView === 'now';
      const hero = nowMode ? availableNow : cm.endProjectedBalance;
      // "So far" means up to today: entries booked for later days this month wait for their day.
      const fig = monthFigures(cm, nowMode ? futureSplit : undefined) || { inSoFar: cm.actualIn, outSoFar: cm.actualEx, stillIn: 0, stillOut: 0 };
      const { inSoFar, outSoFar } = fig;
      const stats = nowMode
        ? [[t('heroStart'), cm.startBal, ''], [t('nowReceived'), inSoFar, '+'], [t('nowPaid'), outSoFar, '−']]
        : [[t('heroStart'), cm.startBal, ''], [t('heroIn'), cm.projectedIn, '+'], [t('heroOut'), cm.projectedEx, '−']];
      const detailRows = nowMode
        ? [
            { label: carriedLabel, text: fmtBalance(cm.startBal), cls: 'text-primary' },
            { label: t('nowReceived'), text: `+ ${fmt(inSoFar)}`, cls: 'text-income' },
            { label: t('nowPaid'), text: `− ${fmt(outSoFar)}`, cls: 'text-expense' }
          ]
        : lines;
      const quick = [
        ['fa-heart-pulse', t('healthTitle'), () => setView('health')],
        ['fa-file-import', t('quickImport'), openImport],
        ['fa-wand-magic-sparkles', t('quickAsk'), () => { setAskError(''); setAskModal(true); }],
        ['fa-clock-rotate-left', t('quickHistory'), () => { setActivityTab('history'); setView('activity'); }]
      ];
      // Cards below the balance, in the order chosen under "Arrange cards".
      const cards = {
        review: () => renderReview(), aiTips: () => renderAiTips(), afterBills: () => renderAfterBills(), due: () => renderDue(), dataCheck: () => renderDataCheck(),
        meters: () => panel({ id: 'meters', icon: 'fa-gauge-high', title: t('thisMonth') }, (
              <div className="space-y-3.5">
                {meters.map(mt => (
                  <div key={mt.label} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-body">
                      <span className="font-medium text-primary">{mt.label}</span>
                      <span className="font-mono text-primary">{fmt(mt.done)} <span className="text-tertiary">/ {fmt(mt.total)}</span></span>
                    </div>
                    <div className="h-2 rounded-full bg-subtle overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${mt.total > 0 ? Math.min(100, (mt.done / mt.total) * 100) : 0}%`, background: mt.color }}></div>
                    </div>
                    <div className={`text-small ${mt.over ? 'text-expense' : 'text-tertiary'}`}>{mt.sub}</div>
                  </div>
                ))}
              </div>
            )),
        incomeEnd: () => renderIncomeEnd(true), forecast: () => renderForecast(), healthLink: () => renderHealthLink(),
        closeMonth: () => renderCloseMonth(), splitUp: () => renderSplitUp()
      };
      // A few cards up front, everything else under "More insights".
      const HOME_MAIN = ['afterBills', 'meters', 'healthLink'];
      const allShown = ovOrder.filter(k => cards[k] && !ovHidden[k]);
      const shown = allShown.filter(k => HOME_MAIN.includes(k));
      const insights = allShown.filter(k => !HOME_MAIN.includes(k));
      const col = (rest) => shown.filter((_, i) => i % 2 === rest).map(k => <React.Fragment key={k}>{cards[k]()}</React.Fragment>);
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
            <section className="card p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-small text-secondary">
                    {nowMode ? t('nowTitle') : t(isPast ? 'endOfMonthTitlePast' : 'endOfMonthTitle', { month: monthLabel(selectedYear, selectedMonth) })}
                  </div>
                  <div className={`mt-1.5 text-display leading-none font-semibold tracking-tight font-mono transition-colors ${beforeStart ? 'text-tertiary' : hero < 0 ? 'text-expense' : 'text-primary'}`}>
                    <AnimatedNumber value={hero} format={fmtBalance} />
                  </div>
                  {beforeStart && <div className="text-small text-tertiary mt-2">{t('beforeStart')}</div>}
                  {cm.backCalculated && (() => {
                    const [ay, am] = (data.startingMonth || '').split('|');
                    return <div className="text-small text-tertiary mt-2">{t('backCalcNote', { month: monthLabel(parseInt(ay), am) })}</div>;
                  })()}
                </div>
                {availableNow !== null && (
                  <Segmented size="sm" options={[['end', t('viewEnd')], ['now', t('viewNow')]]} value={balanceView} onChange={setBalanceView} />
                )}
              </div>
              {!beforeStart && (
                <div className="grid grid-cols-3 gap-2">
                  {stats.map(([label, v, sign]) => (
                    <div key={label} className="rounded-xl bg-subtle/70 px-3 py-2.5 min-w-0">
                      <div className="text-small text-secondary truncate">{label}</div>
                      <div className={`mt-0.5 text-body font-semibold font-mono truncate ${sign === '+' ? 'text-income' : sign === '−' ? 'text-expense' : 'text-primary'}`}>
                        {sign ? `${sign} ` : ''}<AnimatedNumber value={v} format={fmtBalance} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {heroDetails && !beforeStart && (
                <div className="rounded-xl border border-subtle p-3 text-small font-mono space-y-1.5">
                  {detailRows.map(l => (
                    <div key={l.label} className="flex items-center justify-between gap-3">
                      <span className="font-sans text-secondary">{l.label}</span><span className={l.cls}>{l.text}</span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between gap-3 border-t border-strong pt-1.5 font-semibold">
                    <span className="font-sans text-primary">= {nowMode ? t('viewNow') : t('kpiCumulative')}</span>
                    <span className={hero < 0 ? 'text-expense' : 'text-primary'}>{fmtBalance(hero)}</span>
                  </div>
                  {nowMode ? (
                    // From now to month end: what's still coming in and still going out.
                    <div className="space-y-1 text-tertiary pt-1">
                      <div className="flex items-center justify-between gap-3"><span className="font-sans">{t('stillIn')}</span><span>+ {fmt(fig.stillIn)}</span></div>
                      <div className="flex items-center justify-between gap-3"><span className="font-sans">{t('stillOut')}</span><span>− {fmt(fig.stillOut)}</span></div>
                      <div className="flex items-center justify-between gap-3"><span className="font-sans">{t('endOfMonthTitle', { month: monthLabel(selectedYear, selectedMonth) })}</span><span>{fmtBalance(cm.endProjectedBalance)}</span></div>
                    </div>
                  ) : availableNow !== null && (
                    <div className="flex items-center justify-between gap-3 text-tertiary pt-1">
                      <span className="font-sans">{t('availableNow')}</span><span>{fmt(availableNow)}</span>
                    </div>
                  )}
                  <div className="pt-1 font-sans"><Hint label={t('howCalc')} text={nowMode ? t('nowRules') : t('expectedRules')} /></div>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <button onClick={() => setHeroDetails(v => !v)} aria-expanded={heroDetails} className="text-small text-secondary hover:text-primary">
                  <i className={`fa-solid fa-chevron-down text-micro me-1.5 transition-transform ${heroDetails ? 'rotate-180' : ''}`}></i>
                  {heroDetails ? t('heroHide') : t('heroDetails')}
                </button>
                <button onClick={openBalanceModal} className="text-small text-accent hover:underline">✎ {t('fixBalanceBtn')}</button>
              </div>
            </section>

            {renderToday()}
            <div className="grid grid-cols-4 gap-2">
              {quick.map(([icon, label, fn]) => (
                <button key={label} onClick={fn} className="card py-3 flex flex-col items-center gap-1.5 hover:bg-subtle active:scale-[.98] transition">
                  <span className="w-9 h-9 rounded-full bg-subtle flex items-center justify-center text-primary"><i className={`fa-solid ${icon} text-body`}></i></span>
                  <span className="text-small font-medium text-primary">{label}</span>
                </button>
              ))}
            </div>

            <div className="lg:hidden space-y-4">{shown.map(k => <React.Fragment key={k}>{cards[k]()}</React.Fragment>)}</div>
            <div className="hidden lg:block space-y-4">{col(0)}</div>
            {insights.length > 0 && (
              <div className="space-y-4">
                <button onClick={() => setInsightsOpen(o => !o)} aria-expanded={insightsOpen}
                  className="w-full flex items-center justify-between card px-4 py-3 text-title font-semibold text-primary">
                  <span><i className="fa-solid fa-layer-group me-2 text-secondary"></i>{t('moreInsights')}</span>
                  <span className="text-small text-tertiary font-normal">{insights.length} <i className={`fa-solid fa-chevron-down ms-1 transition-transform ${insightsOpen ? 'rotate-180' : ''}`}></i></span>
                </button>
                {insightsOpen && <div className="space-y-4 pop-in">{insights.map(k => <React.Fragment key={k}>{cards[k]()}</React.Fragment>)}</div>}
              </div>
            )}
            <button onClick={() => setArrangeOpen(true)} className="w-full py-2 rounded-xl border border-dashed border-strong text-small text-secondary hover:text-primary">
              <i className="fa-solid fa-sliders me-2"></i>{t('ovArrange')}
            </button>
          </div>

          <div className="hidden lg:block space-y-4 min-w-0">
            {col(1)}
          </div>
        </div>
      );
    }

