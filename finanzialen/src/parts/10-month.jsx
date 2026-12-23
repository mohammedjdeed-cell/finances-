    // Month: income, expenses and calendar of the selected month.
    // Shared state and actions come from MainApp through AppContext (see 08-app.jsx).
    function MonthScreen() {
      const {
        lang, t, data, selectedYear, selectedMonth, setView, monthPane, setMonthPane, setShowEmpty,
        showEmpty, cuSpread, setCuSpread, dismissed, setOpenBrackets, expFilter, setExpFilter, openItem,
        setOpenItem, addingTo, setAddingTo, addAmount, setAddAmount, highlightedCategory,
        setSmartDeleteModal, mutate, fmtCents, fmt, monthLabel, getNode, getMeta, getTarget, payday,
        isReceiptItem, isForNextItem, periodSpent, limitSpent, groupName, getNotes, updateNode, forwardTimeline,
        groupView, fmtBalance, prevMonthOf, handleCreateCategory, handleOpenEditCategory, isGroupOpen,
        anyGroupClosed, mutateWithUndo, monthTx, setB, parseAmount, addReceipt, kindForGroup,
        groupForKind, addFor, showItem, toggleDone, tickPlanned, plansIn, openPlanFor, openPaySheet, openPlanSheet, planDueText, itemSwipe, openGroupModal, renderTxRow, iconFor, tintFor,
        KIND_PILL, kindLabel, dismiss, MB, renderCalendar, futureSplit, balanceView, setBalanceView, heroDetails,
        setHeroDetails, openBalanceModal, setHowOf, dormant, restoreItem, entrySwipe, openEntry, whoLabel,
      } = useContext(AppContext);

      const toggleBracket = (id) => setOpenBrackets(prev => ({ ...prev, [id]: !isGroupOpen(id) }));
      const toggleAllBrackets = () => {
        const nextState = {};
        data.groups.forEach(g => { nextState[g.id] = anyGroupClosed; });
        setOpenBrackets(prev => ({ ...prev, ...nextState }));
      };
      // Receipts of one item inside the budget month (payday of the month before → day before payday).
      const periodTx = (cat) => {
        const idx = timelineIndex(selectedYear, selectedMonth);
        const prev = idx > 0 ? TIMELINE[idx - 1] : null;
        const iso = (yr, m, day) => `${yr}-${pad2(ALL_MONTHS.indexOf(m) + 1)}-${pad2(day)}`;
        const from = prev ? iso(prev.yr, prev.m, payday) : '0000';
        const until = iso(selectedYear, selectedMonth, payday);
        return (data.tx || [])
          .filter(x => x.type === 'expenses' && x.cat === cat && x.date >= from && x.date < until)
          .sort((a, b) => a.date < b.date ? 1 : -1);
      };
      const submitInlineReceipt = (cat) => {
        const amount = parseAmount(addAmount);
        if (amount === null) return;
        addReceipt(cat, amount);
        setAddingTo(null);
        setAddAmount("");
      };
      // "+ Add item" anywhere opens the one Add screen with a new item started.
      const startNewItem = (type, gid = null) => {
        const status = monthStatus(selectedYear, selectedMonth);
        const date = status === 'current' ? todayISO() : `${selectedYear}-${pad2(ALL_MONTHS.indexOf(selectedMonth) + 1)}-01`;
        const kind = type === 'incomes' ? 'regular' : gid ? kindForGroup(type, gid) : 'purchase';
        setB({ type, cat: '__new', newName: '', newGroup: gid || (type === 'expenses' ? groupForKind(kind) : ''), kind, every: 1, payDay: '', paidNow: kind === 'purchase' || kind === 'bill' || kind === 'sub', date, q: '', amount: '', shop: '', parts: [], mode: 'now', autoNew: false, group: null, auto: {} });
        setView('book');
      };
      // A variable group's target: only the selected month (default), or this and the following months.
      const [tgtScope, setTgtScope] = useState('one');
      const setGroupTarget = (gid, value, scope = tgtScope) => {
        const amount = parseFloat(value);
        const startIdx = timelineIndex(selectedYear, selectedMonth);
        mutate(d => {
          if (!d.targets[gid]) d.targets[gid] = {};
          TIMELINE.forEach(({ yr, m }, idx) => {
            if (idx < startIdx || (scope === 'one' && idx !== startIdx)) return;
            if (!d.targets[gid][yr]) d.targets[gid][yr] = {};
            d.targets[gid][yr][m] = isNaN(amount) ? 0 : amount;
          });
        });
      };
      const renderItemRow = (type, cat, kind) => {
        const key = `${type}:${cat}`;
        const node = getNode(type, cat, selectedYear, selectedMonth);
        const meta = getMeta(type, cat);
        const notes = getNotes(type, cat);
        const isVar = kind === 'variable' && !meta.oneTime;
        const done = !isVar && node.actual > 0;
        const isOpen = openItem === key;
        const isFresh = highlightedCategory === cat;
        const shown = isVar ? periodSpent(cat, selectedYear, selectedMonth) : knownAmount(node);
        let sub;
        const entries = isVar && payday ? periodTx(cat) : monthTx(type, cat);
        if (isVar) {
          const count = entries.length + (node.receipts || 0);
          sub = count > 1 ? t('purchasesN', { n: count })
            : count === 1 ? t('purchasesOne')
            : node.actual > 0 ? '' : t('nothingYet');
        } else if (done) {
          // Paid: say on which day (the newest payment), so a bill shows what happened, not just a tick.
          const last = entries.find(x => !x.undated);
          const on = last ? new Date(last.date + 'T12:00').toLocaleDateString(LOC_OF[lang] || 'de-DE', { day: 'numeric', month: 'short' }) : null;
          sub = (on ? t(type === 'incomes' ? 'receivedOnDate' : 'paidOnDate', { date: on }) : type === 'incomes' ? t('receivedLabel') : t('paidLabel')) +
            (node.budget > 0 && node.actual !== node.budget ? ` · ${t('planLabel')} ${fmtCents(node.budget)}` : '');
        } else if (node.budget > 0) {
          sub = type === 'incomes' ? t('expectedLabel') : meta.payDay ? t('dueOn', { day: meta.payDay }) : t('notPaidYet');
        } else {
          sub = t('groupNothingPlanned');
        }
        if (meta.oneTime && kind !== 'oneoff') sub = `${t('badgeOneTime')}${sub ? ' · ' + sub : ''}`;
        if (isForNextItem(type, cat)) {
          const nxt = TIMELINE[timelineIndex(selectedYear, selectedMonth) + 1];
          if (nxt) sub = `${t('forNextBadge', { month: formatMonth(nxt.m, lang) })}${sub ? ' · ' + sub : ''}`;
        }
        const toggleOpen = () => setOpenItem(isOpen ? null : key);

        return (
          <div key={key} className={`rounded-md ${isFresh ? 'animate-flash ring-1 ring-accent' : ''}`}>
            <SwipeRow {...itemSwipe(type, cat, kind)} className="rounded-lg">
            <div className="grid grid-cols-[28px_30px_minmax(0,1fr)_auto] items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-subtle/60">
              {isVar ? (
                <button
                  onClick={() => addFor(type, cat)}
                  aria-label={t('addReceiptTo', { name: cat })}
                  className="w-7 h-7 rounded-md border border-subtle bg-surface-elevated text-secondary hover:text-primary hover:border-strong text-title leading-none"
                >
                  +
                </button>
              ) : (
                <button
                  onClick={() => toggleDone(type, cat)}
                  aria-pressed={done}
                  aria-label={t(type === 'incomes' ? 'markReceivedAria' : 'markPaidAria', { name: cat })}
                  className={`w-[22px] h-[22px] rounded-full border-[1.5px] flex items-center justify-center text-small leading-none transition ${
                    done ? 'bg-income border-income text-white' : 'border-strong text-transparent hover:border-income'
                  }`}
                >
                  ✓
                </button>
              )}
              <button onClick={() => handleOpenEditCategory(type, cat)} aria-label={t('iconLabel')} className="rounded-[9px]">
                <ItemIcon spec={iconFor(type, cat)} tint={tintFor(type, cat)} size={30} />
              </button>
              <button onClick={() => showItem(type, cat)} className="text-start min-w-0">
                <span className={`flex items-center gap-1.5 min-w-0 text-small font-medium ${done ? 'text-secondary' : 'text-primary'}`}><span className="truncate">{cat}</span>{type === 'expenses' && openPlanFor(cat, selectedYear, selectedMonth) && <PlannedTag label={t('plannedTag')} />}</span>
                <span className="block truncate text-small text-tertiary">
                  {sub}
                </span>
              </button>
              <button
                onClick={() => showItem(type, cat)}
                className={`font-mono text-small text-end ${done ? 'text-tertiary' : type === 'incomes' ? 'text-income' : 'text-primary'}`}
              >
                {fmtCents(shown)}
              </button>
            </div>
            </SwipeRow>

            {isVar && addingTo === key && (
              <form onSubmit={(e) => { e.preventDefault(); submitInlineReceipt(cat); }} className="flex gap-1.5 ps-[5.25rem] pe-2 pb-2">
                <input
                  autoFocus
                  inputMode="decimal"
                  value={addAmount}
                  onChange={(e) => setAddAmount(cleanAmount(e.target.value))}
                  placeholder="0,00 €"
                  aria-label={t('addReceiptTo', { name: cat })}
                  className="flex-1 min-w-0 bg-subtle border border-strong rounded px-2 py-1 font-mono text-title text-end text-primary outline-none"
                />
                <button type="submit" className="px-3 py-1 rounded bg-primary text-surface font-semibold text-small">{t('addBtn')}</button>
                <button type="button" onClick={() => setAddingTo(null)} className="px-2 py-1 rounded bg-subtle text-secondary text-small">{t('cancelBtn')}</button>
              </form>
            )}

            {isOpen && (
              <div className="mx-2 mb-2 p-2 rounded-md bg-subtle/60 space-y-2">
                <div className={`grid ${isVar ? 'grid-cols-1' : 'grid-cols-2'} gap-2`}>
                  {!isVar && (
                    <label className="block">
                      <span className="text-small text-secondary block mb-0.5">{t('planLabel')}</span>
                      <MoneyInput
                        value={node.budget}
                        onChange={(v) => updateNode(type, cat, selectedYear, selectedMonth, 'budget', v)}
                        className="bg-surface"
                      />
                    </label>
                  )}
                  <div className="block">
                    <span className="text-small text-secondary block mb-0.5">
                      {isVar ? t('spentTotalLabel', { month: formatMonth(selectedMonth, lang) }) : type === 'incomes' ? t('receivedLabel') : t('paidLabel')}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className={`flex-1 rounded px-2 py-1 bg-surface/60 text-end font-mono text-small font-semibold ${type === 'incomes' ? 'text-income' : 'text-primary'}`}>{fmtCents(node.actual)}</span>
                      <button onClick={() => addFor(type, cat)} title={t('otAdd')} aria-label={t('otAdd')} className="w-7 h-7 rounded-lg bg-accent text-white shrink-0"><i className="fa-solid fa-plus text-small"></i></button>
                    </div>
                  </div>
                </div>
                {meta.note && <p className="text-small text-secondary whitespace-pre-line ps-1"><i className="fa-regular fa-note-sticky text-tertiary me-1.5"></i>{meta.note}</p>}
                {notes.length > 0 && (
                  <ul className="text-small text-secondary space-y-0.5 ps-1">
                    {notes.map((n, i) => <li key={i}>• {n}</li>)}
                  </ul>
                )}
                {entries.length > 0 && (
                  <div className="space-y-0.5">
                    <div className="text-small text-secondary">{t('entriesLabel', { n: entries.length })}</div>
                    {entries.map(x => renderTxRow(x, false))}
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5 text-small">
                  <button onClick={() => handleOpenEditCategory(type, cat)}
                    className="px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 active:scale-95 transition"
                    style={{ background: tintFor(type, cat) + '22', color: tintFor(type, cat), border: `1px solid ${tintFor(type, cat)}55` }}>
                    <i className="fa-solid fa-sliders text-small"></i>{t('actEditAll')}
                  </button>
                  <button onClick={() => setSmartDeleteModal({ type, cat })} className="px-3 py-1.5 rounded-lg border border-expense/30 bg-expense/10 text-expense flex items-center gap-1.5 active:scale-95 transition">
                    <i className="fa-solid fa-trash-can text-small"></i>{t('deleteCategoryBtn')}
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      };
      // A clear "add" button in the group's own colour (instead of a small blue link).
      const addPill = (label, color, onClick) => (
        <button onClick={() => { haptic(8); onClick(); }}
          className="flex-1 min-w-0 h-10 rounded-xl border border-dashed flex items-center justify-center gap-2 text-body font-semibold active:scale-[.97] hover:brightness-110 transition"
          style={{ borderColor: color + '66', background: color + '14', color }}>
          <span className="w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-white shadow-sm" style={{ background: color }}><i className="fa-solid fa-plus text-micro"></i></span>
          <span className="truncate">{label}</span>
        </button>
      );

      // ---- Day-to-day category cards: what was bought, not which items ----
      // One row per purchase (shop first, then item · note · who), newest day first, so the card answers
      // "what did I buy" without another tap. The items stay as chips that add up and filter the list.
      // Bills keep their item rows with ✓: there the item (Rent, Netflix) is the thing paid.
      const [grpItem, setGrpItem] = useState({});    // category id -> the one item shown (chip), else all
      const [grpAll, setGrpAll] = useState({});      // category id -> long list shown whole
      const [grpTools, setGrpTools] = useState({});  // category id -> "Target & items" open
      const monthPrefix = `${selectedYear}-${pad2(ALL_MONTHS.indexOf(selectedMonth) + 1)}-`;
      const buysOf = useMemo(() => {
        const by = {};
        (data.tx || []).forEach(x => { if (x.type === 'expenses' && x.date.startsWith(monthPrefix)) (by[x.cat] || (by[x.cat] = [])).push(x); });
        return by;
      }, [data.tx, monthPrefix]);
      const isoDay = (dt) => `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
      const dayLabel = (key) => {
        if (!key) return t('grpNoDay');
        const now = new Date(), y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
        if (key === isoDay(now)) return t('grpToday');
        if (key === isoDay(y)) return t('grpYesterday');
        return new Date(key + 'T12:00').toLocaleDateString(LOC_OF[lang] || 'de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
      };
      // "Add purchase": the Add screen with this category's items (and its shops) picked out.
      const startPurchase = (gid) => {
        const date = monthStatus(selectedYear, selectedMonth) === 'current' ? todayISO() : `${monthPrefix}01`;
        setB({ type: 'expenses', mode: 'now', cat: null, kind: 'purchase', group: gid, newGroup: gid, newName: '', autoNew: false, all: false,
          paidNow: true, date, q: '', amount: '', shop: '', note: '', parts: [], auto: {} });
        setView('book');
      };
      // One purchase: the shop (or the note, or the item) in front, what it was underneath, the amount at the end.
      // "Item · note · person": each part isolated, so mixed Latin/Arabic keeps its order and cuts at the end.
      const bidiJoin = (parts) => parts.map((s, i) => <React.Fragment key={i}>{i ? ' · ' : ''}<bdi>{s}</bdi></React.Fragment>);
      const renderBuy = (x, hex, showItemName) => {
        const shop = (x.payee || '').trim(), note = (x.note || '').trim();
        const title = shop || note || x.cat;
        const person = x.who === 'me' || x.who === 'partner' ? whoLabel(x.who) : '';
        const sub = [showItemName && title !== x.cat ? x.cat : '', shop && note ? note : '', person].filter(Boolean);
        const brand = shop ? autoIcon(shop) : null;
        const back = x.amount < 0; // money back on the item (a return)
        return (
          <li key={x.id}>
            <SwipeRow {...entrySwipe(x)} className="rounded-lg">
              <button type="button" onClick={() => openEntry(x.id)}
                className="w-full min-h-[46px] grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-2.5 ps-2 pe-2.5 py-1.5 rounded-lg text-start hover:bg-subtle/60 active:bg-subtle transition-colors">
                <ItemIcon spec={brand && brand.kind === 'brand' ? brand : iconFor('expenses', x.cat)} tint={hex} size={32} />
                {/* Phone: two lines. Wider screens: shop and details side by side, like a register, so columns line up. */}
                <span className="min-w-0 sm:grid sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:gap-4 sm:items-baseline">
                  {/* dir=auto: a Latin shop name in Arabic cuts at its end, not its start; the line still lines up with the page. */}
                  <span dir="auto" className="block truncate text-body font-medium text-primary [text-align:match-parent]">{title}</span>
                  {sub.length > 0 && <span className="block truncate text-small text-tertiary">{bidiJoin(sub)}</span>}
                </span>
                <span className={`font-mono text-body ${back ? 'text-income' : 'text-primary'}`}>{back ? '+ ' : ''}{fmtCents(Math.abs(x.amount))}</span>
              </button>
            </SwipeRow>
          </li>
        );
      };
      // Over budget last month? Preview taking it back from this month's target (or spread over 2–3 months).
      const renderCatchUp = (gv) => {
        const { g } = gv;
        const prev = prevMonthOf(selectedYear, selectedMonth);
        if (!prev || monthStatus(selectedYear, selectedMonth) === 'past') return null;
        const prevSpent = data.categories.expenses.filter(c => getMeta('expenses', c).bracket === g.id && isReceiptItem(c)).reduce((sum, c) => sum + limitSpent(c, prev.yr, prev.m), 0);
        const prevTarget = getTarget(g.id, prev.yr, prev.m);
        const over = round2(prevSpent - prevTarget);
        const key = `cu_${g.id}_${prev.yr}_${prev.m}`;
        if (prevTarget <= 0 || over < 1 || dismissed[key]) return null;
        const n = cuSpread[g.id] || 1;
        const cut = round2(over / n);
        const newTarget = Math.max(0, round2(gv.target - cut));
        const effect = round2(Math.max(gv.limitSpent, gv.target) - Math.max(gv.limitSpent, newTarget));
        const row = forwardTimeline[timelineIndex(selectedYear, selectedMonth)];
        const end = row?.endProjectedBalance;
        const apply = () => {
          const i0 = timelineIndex(selectedYear, selectedMonth);
          mutateWithUndo(d => {
            for (let k = 0; k < n; k++) {
              const p = TIMELINE[i0 + k]; if (!p) break;
              if (!d.targets[g.id]) d.targets[g.id] = {};
              if (!d.targets[g.id][p.yr]) d.targets[g.id][p.yr] = {};
              const cur = getTarget(g.id, p.yr, p.m);
              d.targets[g.id][p.yr][p.m] = Math.max(0, round2(cur - cut));
            }
          }, t('cuApplied', { group: groupName(g), amount: fmt(over) }));
          dismiss(key);
        };
        return (
          <div className="mx-1 my-1 rounded-xl border border-warning/40 bg-warning/10 p-2.5 space-y-2">
            <div className="text-small text-primary leading-snug">
              <i className="fa-solid fa-scale-balanced text-warning me-1.5"></i>
              {t('cuOver', { month: formatMonth(prev.m, lang), amount: fmt(over), target: fmt(prevTarget) })}
            </div>
            <div className="flex items-center gap-1.5 text-small">
              <span className="text-secondary">{t('cuSpread')}</span>
              {[1, 2, 3].map(k => (
                <button key={k} onClick={() => setCuSpread(sp => ({ ...sp, [g.id]: k }))}
                  className={`px-2 py-0.5 rounded-full ${optionCls(n === k)}`}>{k === 1 ? t('cuOneMonth') : t('cuMonths', { n: k })}</button>
              ))}
            </div>
            <div className="rounded-lg bg-surface/80 px-2.5 py-2 text-small space-y-1">
              <div className="flex justify-between"><span className="text-secondary">{t('cuTarget', { month: formatMonth(selectedMonth, lang) })}</span><span className="font-mono text-primary">{fmt(gv.target)} → <b>{fmt(newTarget)}</b>{n > 1 ? ` · ${t('cuPerMonth', { n })}` : ''}</span></div>
              <div className="flex justify-between"><span className="text-secondary">{t('cuLeft')}</span><span className={`font-mono ${newTarget - gv.limitSpent < 0 ? 'text-expense' : 'text-primary'}`}>{fmt(newTarget - gv.limitSpent)}</span></div>
              {end != null && <div className="flex justify-between"><span className="text-secondary">{t('cuEnd', { month: formatMonth(selectedMonth, lang) })}</span><span className="font-mono text-primary">{fmtBalance(end)} → <b className="text-income">{fmtBalance(end + effect)}</b></span></div>}
            </div>
            <div className="flex gap-2">
              <button onClick={apply} className="flex-1 py-1.5 rounded-lg bg-accent text-white text-small font-semibold">{t('cuApply')}</button>
              <button onClick={() => dismiss(key)} className="px-3 py-1.5 rounded-lg bg-subtle text-secondary text-small">{t('cuSkip')}</button>
            </div>
          </div>
        );
      };
      // A planned spending row (✓ books the real payment, tap to change or move it).
      const renderPlanRow = (p, tag, big = false) => (
        <div key={p.id} className={`grid ${big ? 'grid-cols-[24px_32px_minmax(0,1fr)_auto]' : 'grid-cols-[24px_28px_minmax(0,1fr)_auto]'} items-center gap-2.5 ps-2 pe-2.5 py-1.5 rounded-lg bg-warning/10`}>
          <button onClick={() => openPaySheet(p.id)} aria-label={t('markPaidAria', { name: p.cat })}
            className="w-6 h-6 rounded-full border-[1.5px] border-strong text-transparent hover:border-income hover:text-income text-small leading-none">✓</button>
          <ItemIcon spec={iconFor('expenses', p.cat)} tint={tintFor('expenses', p.cat)} size={big ? 32 : 28} />
          <button onClick={() => openPlanSheet(p.id)} className="min-w-0 text-start">
            <span className={`flex items-center gap-1.5 min-w-0 font-medium text-primary ${big ? 'text-body' : 'text-small'}`}><span dir="auto" className="truncate">{p.note || p.cat}</span>{tag && <PlannedTag label={t('plannedTag')} />}</span>
            <span className="block truncate text-small text-tertiary">{bidiJoin([p.note ? p.cat : '', t('planDueBy', { date: planDueText(p.ym) })].filter(Boolean))}</span>
          </button>
          <span className={`font-mono text-secondary ${big ? 'text-body' : 'text-small'}`}>{fmtCents(p.amount)}</span>
        </div>
      );
      // The body of a day-to-day category: item chips, planned spending, purchases by day, then add / target & items.
      const renderBuys = (gv, hex, { live, archived, gPlans }) => {
        const { g } = gv;
        const once = gv.items.filter(i => i.once && i.node.actual > 0);
        const all = gv.items.filter(i => !i.once).flatMap(i => buysOf[i.cat] || []);
        const totals = itemTotals(all);
        const planOnly = [...new Set(gPlans.map(p => p.cat))].filter(c => !totals.some(r => r[0] === c));
        const chips = [...totals.map(([cat, amount, n]) => ({ cat, amount, n })), ...planOnly.map(cat => ({ cat, amount: 0, n: 0 }))];
        const pick = chips.some(c => c.cat === grpItem[g.id]) ? grpItem[g.id] : null;
        const shown = pick ? all.filter(x => x.cat === pick) : all;
        const plans = pick ? gPlans.filter(p => p.cat === pick) : gPlans;
        const expanded = !!grpAll[g.id];
        const { days, count, hidden } = purchaseDays(shown, expanded);
        // Chips only when they say something the rows don't: an item with several purchases, a long list, or a plan.
        const showChips = chips.length >= 2 && (all.length > totals.length || all.length > PURCHASES_ALL || planOnly.length > 0);
        const nameOnRows = !pick && totals.length > 1;
        // Amounts typed straight into a month without an entry: one honest row, so the list adds up to the card.
        const untracked = pick ? 0 : round2(gv.spent - all.reduce((a, x) => a + x.amount, 0));
        const tools = !!grpTools[g.id];
        const pickRow = pick && chips.find(c => c.cat === pick);
        const toggleAll = (e) => {
          const card = e.currentTarget.closest('[data-group]');
          setGrpAll(p => ({ ...p, [g.id]: !expanded }));
          // Folding a long list back: bring the card's top into view instead of leaving the reader far below it.
          if (expanded && card) requestAnimationFrame(() => { const r = card.getBoundingClientRect(); if (r.top < 0) window.scrollBy({ top: r.top - 76, behavior: 'smooth' }); });
        };
        return (
          <>
            {showChips && (
              <div className="flex flex-wrap gap-1.5 px-1 pt-1 pb-0.5" role="group" aria-label={t('grpFilterAria')}>
                <button type="button" aria-pressed={!pick} onClick={() => setGrpItem(p => ({ ...p, [g.id]: null }))}
                  className={`h-8 px-3 rounded-full text-small ${optionCls(!pick)}`}>{t('filterAll')}</button>
                {chips.map(c => (
                  <button key={c.cat} type="button" aria-pressed={pick === c.cat} onClick={() => { haptic(6); setGrpItem(p => ({ ...p, [g.id]: pick === c.cat ? null : c.cat })); }}
                    className={`h-8 ps-1 pe-2.5 max-w-full rounded-full inline-flex items-center gap-1.5 text-small ${optionCls(pick === c.cat)}`}>
                    <ItemIcon spec={iconFor('expenses', c.cat)} tint={hex} size={22} />
                    <span className="truncate">{c.cat}</span>
                    {c.n > 0 ? <span className="font-mono text-tertiary font-normal">{Math.abs(c.amount) >= 1 ? fmt(c.amount) : fmtCents(c.amount)}</span> : <i className="fa-solid fa-flag text-micro text-warning"></i>}
                  </button>
                ))}
              </div>
            )}
            {pickRow && (
              <div className="flex items-center justify-between gap-2 px-2 pt-1 text-small">
                <span className="text-tertiary truncate">{t(pickRow.n === 1 ? 'purchasesOne' : 'purchasesN', { n: pickRow.n })}</span>
                <button type="button" onClick={() => showItem('expenses', pick)} className="shrink-0 text-accent font-medium hover:underline">{t('grpOpenItem', { name: pick })} <i className="fa-solid fa-chevron-right rtl:rotate-180 text-micro"></i></button>
              </div>
            )}
            {plans.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 px-2 pt-2 pb-1 text-small font-medium text-warning-ink"><i className="fa-solid fa-flag text-micro"></i>{t('grpPlannedHead')}</div>
                <div className="space-y-1">{plans.map(p => renderPlanRow(p, false, true))}</div>
              </div>
            )}
            {!pick && once.map(i => renderItemRow('expenses', i.cat, g.kind))}
            {days.map(d => (
              <div key={d.key || 'no-day'}>
                <div className="flex items-baseline justify-between gap-2 ps-2 pe-2.5 pt-2.5 pb-0.5">
                  <h4 className="text-small font-medium text-tertiary">{dayLabel(d.key)}</h4>
                  {d.n > 1 && <span className="text-small font-mono text-tertiary">{fmtCents(d.total)}</span>}
                </div>
                <ul>{d.items.map(x => renderBuy(x, hex, nameOnRows))}</ul>
              </div>
            ))}
            {untracked > 0.004 && (
              <div className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-2.5 ps-2 pe-2.5 py-1.5 mt-1">
                <span className="w-8 h-8 rounded-[9px] bg-subtle flex items-center justify-center text-tertiary"><i className="fa-solid fa-pen text-small"></i></span>
                <span className="min-w-0"><span className="block text-body text-primary">{t('grpUntracked')}</span><span className="block text-small text-tertiary">{t('grpUntrackedSub')}</span></span>
                <span className="font-mono text-body text-primary">{fmtCents(untracked)}</span>
              </div>
            )}
            {count === 0 && plans.length === 0 && once.length === 0 && untracked <= 0.004 && (
              <p className="px-2 pt-2 pb-1 text-small text-tertiary">{t(monthStatus(selectedYear, selectedMonth) === 'past' ? 'grpNone' : 'grpNoneYet', { month: formatMonth(selectedMonth, lang) })}</p>
            )}
            {(hidden > 0 || (expanded && count > PURCHASES_ALL)) && (
              <button type="button" aria-expanded={expanded} onClick={toggleAll}
                className="w-full mt-1 h-9 rounded-lg text-small font-medium text-accent hover:bg-subtle/60 flex items-center justify-center gap-1.5">
                {expanded ? t('grpShowLess') : t('grpShowAll', { n: count })}
                <i className={`fa-solid fa-chevron-down text-micro transition-transform ${expanded ? 'rotate-180' : ''}`}></i>
              </button>
            )}
            <div className="flex items-center gap-2 px-1 pt-2 pb-1">
              <button type="button" onClick={() => setGrpTools(p => ({ ...p, [g.id]: !tools }))} aria-expanded={tools}
                className={`shrink-0 h-10 px-3 rounded-xl text-small flex items-center gap-1.5 active:scale-[.97] transition ${tools ? 'bg-subtle text-primary font-medium' : 'bg-subtle/70 hover:bg-subtle text-secondary'}`}>
                <i className="fa-solid fa-sliders text-small"></i>{t('grpManage')}
              </button>
              {addPill(pick ? t('addToGroup', { group: pick }) : t('grpAddPurchase'), hex, () => pick ? addFor('expenses', pick) : startPurchase(g.id))}
            </div>
            {tools && (
              <div className="pop-in mx-1 mt-1 mb-1 rounded-xl border border-subtle p-1.5 space-y-0.5">
                <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                  <span className="text-small font-medium text-primary">{t('monthlyTarget')}</span>
                  <MoneyInput value={gv.target} onChange={(v) => setGroupTarget(g.id, v)} className="w-28 shrink-0" aria-label={`${groupName(g)} ${t('monthlyTarget')}`} />
                </div>
                <div className="flex flex-wrap items-center gap-1.5 px-2 pb-1.5" role="radiogroup" aria-label={t('tgtScopeLabel')}>
                  {[['one', t('tgtOnlyMonth', { month: monthLabel(selectedYear, selectedMonth) })], ['on', t('tgtFromMonth')]].map(([k, label]) => (
                    <button key={k} type="button" role="radio" aria-checked={tgtScope === k}
                      onClick={() => { setTgtScope(k); if (k === 'on') setGroupTarget(g.id, gv.target, 'on'); }}
                      className={`px-2 py-0.5 rounded-full text-micro border ${tgtScope === k ? 'border-accent bg-accent/10 text-accent font-medium' : 'border-subtle text-secondary'}`}>{label}</button>
                  ))}
                </div>
                <div className="border-t border-subtle mx-1 pt-2 pb-0.5 px-1 text-small font-semibold text-secondary">{t('grpItemsHead', { group: groupName(g) })}</div>
                {live.filter(i => !i.once).map(i => renderItemRow('expenses', i.cat, g.kind))}
                {!data.tidied && (() => {
                  const existing = new Set(data.categories.expenses.map(c => c.toLowerCase()));
                  const ideas = (STORE_SUGGESTIONS[g.id] || []).filter(n => !existing.has(n.toLowerCase()));
                  if (!ideas.length) return null;
                  return (
                    <div className="flex flex-wrap items-center gap-1.5 px-2 pt-1.5">
                      <span className="text-small text-tertiary">{t('quickStores')}</span>
                      {ideas.map(n => (
                        <button key={n} onClick={() => handleCreateCategory('expenses', n, g.id, 'variable', 0, false, timelineKey(selectedYear, selectedMonth))}
                          className="px-2 py-0.5 rounded-full border border-dashed border-strong text-small text-secondary hover:text-primary hover:border-primary">+ {n}</button>
                      ))}
                    </div>
                  );
                })()}
                {archived.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 px-2 pt-1.5">
                    <span className="text-small text-tertiary">{t('archivedItems', { n: archived.length })}</span>
                    {archived.map(i => (
                      <button key={i.cat} onClick={() => restoreItem(i.cat)} title={t('restoreItem')}
                        className="px-2 py-0.5 rounded-full border border-dashed border-strong text-small text-secondary hover:text-primary hover:border-primary">
                        <i className="fa-solid fa-rotate-left text-micro me-1"></i>{i.cat}
                      </button>
                    ))}
                  </div>
                )}
                <div className="px-1 pt-1.5 pb-0.5">
                  <button type="button" onClick={() => startNewItem('expenses', g.id)}
                    className="w-full h-9 rounded-lg border border-dashed border-strong text-small text-secondary hover:text-primary hover:border-primary">+ {t('grpNewItem')}</button>
                </div>
              </div>
            )}
          </>
        );
      };
      const renderGroup = (gv) => {
        const { g } = gv;
        const hex = GROUP_HEX[g.color] || GROUP_HEX.gray;
        const isVar = g.kind === 'variable';
        // Shops count only when something was spent this month (an old plan amount on a shop means nothing);
        // bills count when planned or paid.
        const hasAmount = (i) => isVar ? i.node.actual > 0 : (i.node.budget > 0 || i.node.actual > 0);
        // Only items with a plan or an amount this month are shown; the rest is one tap away.
        const revealed = !!showEmpty[g.id];
        // Archived items (no money for 6 months) stay out of the list; showing the empty ones offers them for restore.
        const archived = gv.items.filter(i => !hasAmount(i) && dormant.has(i.cat));
        const live = gv.items.filter(i => !archived.includes(i));
        const emptyItems = live.filter(i => !hasAmount(i) && !i.once);
        const visible = live.filter(i => hasAmount(i) || (revealed && !i.once));
        const hidden = emptyItems.length + archived.length;
        // A group with one item: no item count. It still folds, so "Collapse all" folds every card.
        const single = live.length === 1;
        const open = isGroupOpen(g.id);
        // Planned spending on this category's items, not paid yet: listed here too and part of its planned total.
        const gPlans = openPlansIn(data, ymOf(selectedYear, selectedMonth)).filter(p => gv.items.some(i => i.cat === p.cat));
        // Day-to-day categories count purchases; bills count items.
        const nBuys = isVar ? gv.items.filter(i => !i.once).reduce((a, i) => a + (buysOf[i.cat] || []).length, 0) : 0;
        let amount, sub, fill, over = false;
        if (isVar) {
          amount = fmtCents(gv.spent);
          over = gv.target > 0 && gv.limitSpent > gv.target;
          sub = gv.target <= 0 ? t('groupNoTarget')
            : over ? t('groupOverSub', { amount: fmtCents(gv.limitSpent - gv.target), target: fmtCents(gv.target) })
            : t('groupTargetSub', { target: fmtCents(gv.target), left: fmtCents(gv.target - gv.limitSpent) });
          fill = gv.target > 0 ? Math.min(100, (gv.limitSpent / gv.target) * 100) : 0;
        } else {
          amount = fmtCents(gv.total);
          sub = gv.n === 0 ? (gv.planned > 0 ? '' : t('groupNothingPlanned'))
            : gv.open > 0 ? t('groupPaidSub', { n: gv.nPaid, m: gv.n, amount: fmtCents(gv.open) })
            : t('groupAllPaid');
          fill = gv.total > 0 ? Math.min(100, (gv.paid / gv.total) * 100) : 0;
        }
        const plannedSub = gv.planned > 0 ? t('groupPlannedSub', { amount: fmtCents(gv.planned) }) : '';
        const countLabel = isVar ? (nBuys === 0 ? t('nothingYet') : t(nBuys === 1 ? 'purchasesOne' : 'purchasesN', { n: nBuys }))
          : single ? '' : t('itemsCount', { n: live.length });

        return (
          <section key={g.id} data-group={g.id} className="card overflow-hidden">
            <div className="flex items-start gap-1 pe-2">
              <button
                onClick={() => toggleBracket(g.id)}
                aria-expanded={open}
                className="flex-1 min-w-0 grid grid-cols-[10px_minmax(0,1fr)_auto] gap-x-3 items-start text-start ps-3.5 pt-3 pb-2"
              >
                <span className="w-2.5 h-2.5 rounded-[3px] mt-2" style={{ background: hex }}></span>
                {/* Same two lines on every card: name, then kind · purchases (or items) · fold arrow. */}
                <span className="min-w-0">
                  <span className="block text-title font-semibold text-primary leading-snug break-words">{groupName(g)}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span className={`whitespace-nowrap text-micro font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded ${KIND_PILL[g.kind]}`}>{kindLabel(g.kind)}</span>
                    <span className="whitespace-nowrap text-small text-tertiary">{countLabel}{countLabel ? ' ' : ''}<span className={`inline-block transition-transform ${open ? 'rotate-90' : ''}`}>▸</span></span>
                  </span>
                </span>
                <span className="text-end min-w-0 max-w-[60vw] sm:max-w-none">
                  <span className="block font-mono text-title font-semibold text-primary">{amount}</span>
                  {sub && <span className={`block text-small ${over ? 'text-expense' : 'text-secondary'}`}>{sub}</span>}
                  {plannedSub && <span className="block text-small text-warning-ink">{plannedSub}</span>}
                </span>
              </button>
              <button
                onClick={() => openGroupModal(g)}
                aria-label={t('groupDialogEdit')}
                title={t('groupDialogEdit')}
                className="mt-3 w-7 h-7 rounded text-tertiary hover:text-primary hover:bg-subtle shrink-0 leading-none"
              >
                ⋯
              </button>
            </div>
            <div className="pe-3.5 pb-3 ps-9">
              <div className="h-1.5 rounded-full bg-subtle overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{ width: `${fill}%`, background: over ? COLOR.expense : isVar && gv.target > 0 ? (fill >= 80 ? COLOR.warning : COLOR.income) : hex }}></div>
              </div>
              {/* A planned purchase that's paid is in the amount above but not taken from the limit: say so. */}
              {isVar && gv.target > 0 && gv.paidPlans > 0 && <div className="mt-1.5 text-small text-warning-ink">{t('planOutside', { amount: fmtCents(gv.paidPlans) })}</div>}
            </div>

            <div className={`fold ${open ? '' : 'closed'}`} aria-hidden={!open}><div>
              {isVar ? (
                <div className="border-t border-subtle p-1.5">
                  {renderCatchUp(gv)}
                  {renderBuys(gv, hex, { live, archived, gPlans })}
                </div>
              ) : (
              <div className="border-t border-subtle p-1.5 space-y-0.5">
                {visible.map(i => renderItemRow('expenses', i.cat, g.kind))}
                {gPlans.map(p => renderPlanRow(p, true))}
                {visible.length === 0 && gPlans.length === 0 && hidden === 0 && <p className="px-2 py-1.5 text-small text-tertiary">{t('groupNothingPlanned')}</p>}
                {revealed && archived.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 px-2 pt-1.5">
                    <span className="text-small text-tertiary">{t('archivedItems', { n: archived.length })}</span>
                    {archived.map(i => (
                      <button key={i.cat} onClick={() => restoreItem(i.cat)} title={t('restoreItem')}
                        className="px-2 py-0.5 rounded-full border border-dashed border-strong text-small text-secondary hover:text-primary hover:border-primary">
                        <i className="fa-solid fa-rotate-left text-micro me-1"></i>{i.cat}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-2 px-1 pt-2 pb-1">
                  {hidden > 0 && (
                    <button onClick={() => setShowEmpty(prev => ({ ...prev, [g.id]: !revealed }))}
                      className="shrink-0 h-10 px-3 rounded-xl bg-subtle/70 hover:bg-subtle text-small text-secondary flex items-center gap-1.5 active:scale-[.97] transition">
                      <i className={`fa-solid ${revealed ? 'fa-eye-slash' : 'fa-eye'} text-small`}></i>{revealed ? t('hideEmpty') : t('emptyItems', { n: hidden })}
                    </button>
                  )}
                  {addPill(t('addToGroup', { group: groupName(g) }), hex, () => startNewItem('expenses', g.id))}
                </div>
              </div>
              )}
            </div></div>
          </section>
        );
      };

      const { cm, visibleIncomes, hiddenIncomes, activeGroups, emptyGroups, carriedLabel, lines, availableNow, beforeStart, isPast, moveItems, flow } = MB;
      // ---- Month summary: where this month ends, or where it stands now (moved here from Home) ----
      const nowMode = availableNow !== null && balanceView === 'now';
      const hero = nowMode ? availableNow : cm.endProjectedBalance;
      // "So far" means up to today: entries booked for later days this month wait for their day.
      const fig = monthFigures(cm, nowMode ? futureSplit : undefined) || { realIn: cm.realInActual, realOut: cm.realExActual, movesSav: cm.savMoveActual, movesOther: round2(cm.moveInActual - cm.moveOutActual - cm.savMoveActual), stillIn: 0, stillOut: 0 };
      const { realIn: inSoFar, realOut: outSoFar } = fig;
      // Savings stand under their own name; loans and deposits stay money moves.
      const moveLines = (sav, other) => [[t('lineSavings'), sav], [t('lineMoves'), other]].filter(x => Math.abs(x[1]) > 0.004);
      const moveStats = (sav, other) => moveLines(sav, other).map(([l, v]) => [l, Math.abs(v), v < 0 ? '−' : '+', true, 'moves']);
      const stats = nowMode
        ? [[t('heroStart'), cm.startBal, '', false, 'all'], [t('nowReceived'), inSoFar, '+', false, 'in'], [t('nowPaid'), outSoFar, '−', false, 'out'],
            ...moveStats(fig.movesSav, fig.movesOther)]
        : [[t('heroStart'), cm.startBal, '', false, 'all'], [t('heroIn'), cm.realIn, '+', false, 'in'], [t('heroOut'), cm.realEx, '−', false, 'out'],
            ...moveStats(cm.savMove, cm.otherMove)];
      const openHow = (focus) => { haptic(8); setHowOf({ yr: selectedYear, m: selectedMonth, focus }); };
      const detailRows = nowMode
        ? [
            { label: carriedLabel, text: fmtBalance(cm.startBal), cls: 'text-primary' },
            { label: t('nowReceived'), text: `+ ${fmt(inSoFar)}`, cls: 'text-income' },
            { label: t('nowPaid'), text: `− ${fmt(outSoFar)}`, cls: 'text-expense' },
            ...moveLines(fig.movesSav, fig.movesOther).map(([label, v]) => ({ label, text: `${v < 0 ? '−' : '+'} ${fmt(Math.abs(v))}`, cls: 'text-secondary' }))
          ]
        : lines;
      const incomeCard = (
        <section className="card p-1.5">
          <div className="flex items-center justify-between px-2.5 pt-2 pb-1.5">
            <h2 className="text-body font-semibold text-primary">{t('incomesHeader')}</h2>
            <span className="text-body font-mono font-semibold text-income">{fmt(cm.realIn)}</span>
          </div>
          {visibleIncomes.map(cat => renderItemRow('incomes', cat, 'income'))}
          {visibleIncomes.length === 0 && <p className="px-2.5 py-2 text-small text-tertiary">{t('groupNothingPlanned')}</p>}
          <div className="flex items-center gap-2 px-1 pt-2 pb-1">
            {hiddenIncomes > 0 && (
              <button onClick={() => setShowEmpty(p => ({ ...p, __incomes: !p.__incomes }))}
                className="shrink-0 h-10 px-3 rounded-xl bg-subtle/70 hover:bg-subtle text-small text-secondary flex items-center gap-1.5 active:scale-[.97] transition">
                <i className={`fa-solid ${showEmpty.__incomes ? 'fa-eye-slash' : 'fa-eye'} text-small`}></i>
                {showEmpty.__incomes ? t('hideEmpty') : t('emptyItems', { n: hiddenIncomes })}
              </button>
            )}
            {addPill(t('addIncomeItem'), COLOR.income, () => startNewItem('incomes'))}
          </div>
        </section>
      );
      // Savings, and loans and deposits: real money moving, but neither income nor spending.
      const moveSection = (title, hint, net, items, extra, foot) => (items.length > 0 || extra.length > 0 || foot) && (
        <section className="card p-1.5">
          <div className="flex items-center justify-between px-2.5 pt-2 pb-0.5">
            <h2 className="text-body font-semibold text-primary">{title}</h2>
            <span className="text-body font-mono font-semibold text-secondary">{net < -0.004 ? '− ' : net > 0.004 ? '+ ' : ''}{fmt(Math.abs(net))}</span>
          </div>
          <p className="px-2.5 pb-1.5 text-small text-tertiary leading-snug">{hint}</p>
          {extra.map(([l, v, sign]) => (
            <div key={l} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-small"><span className="text-primary">{l}</span><span className="font-mono text-secondary">{sign}{fmtCents(v)}</span></div>
          ))}
          {items.map(x => renderItemRow(x.type, x.cat, x.type === 'incomes' ? 'income' : isReceiptItem(x.cat) ? 'variable' : 'fixed'))}
          {foot}
        </section>
      );
      const isSav = (x) => getMeta(x.type, x.cat).move === 'savings';
      const movesCard = (
        <>
          {moveSection(t('lineSavings'), t('savMonthHint'), cm.savMove, moveItems.filter(isSav), [[t('savPaidFrom'), cm.savPaid, '+ '], [t('savGotIn'), cm.savGot, '− ']].filter(x => x[1] > 0.004),
            !isPast && data.accounts.some(a => a.kind === 'savings') && <button type="button" onClick={() => setView('savings')} className="px-2.5 py-2 text-small text-accent hover:underline">{t('spOpen')}</button>)}
          {moveSection(t('movesHeader'), t('movesHint'), cm.otherMove, moveItems.filter(x => !isSav(x)), [], null)}
        </>
      );
      const iconBtn = 'h-8 w-8 rounded-lg border border-subtle bg-surface text-secondary hover:text-primary hover:bg-subtle';
      return (
        <div className="space-y-4">
          {!dismissed.gestureTip && (
            <div className="lg:hidden flex items-center gap-3 card px-3.5 py-2.5">
              <i className="fa-solid fa-hand-pointer text-accent"></i>
              <span className="flex-1 text-small text-secondary leading-snug">{t('gestureTip')}</span>
              <button onClick={() => dismiss('gestureTip')} aria-label={t('dismiss')} className="w-7 h-7 rounded-full text-tertiary hover:bg-subtle"><i className="fa-solid fa-xmark text-small"></i></button>
            </div>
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
                <Segmented fit size="sm" options={[['end', t('viewEnd')], ['now', t('viewNow')]]} value={balanceView} onChange={setBalanceView} />
              )}
            </div>
            {!beforeStart && (
              <div className={`grid gap-2 ${stats.length > 4 ? 'grid-cols-2 sm:grid-cols-5' : stats.length > 3 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
                {stats.map(([label, v, sign, move, focus]) => (
                  <button type="button" key={label} onClick={() => openHow(focus)} title={t('howTap')}
                    className="rounded-xl bg-subtle/70 hover:bg-subtle px-3 py-2.5 min-w-0 text-start active:scale-[.98] transition">
                    <div className="text-small text-secondary truncate">{label}</div>
                    <div className={`mt-0.5 text-body font-semibold font-mono truncate ${move ? 'text-secondary' : sign === '+' ? 'text-income' : sign === '−' ? 'text-expense' : 'text-primary'}`}>
                      {sign ? `${sign} ` : ''}<AnimatedNumber value={v} format={fmtBalance} />
                    </div>
                  </button>
                ))}
              </div>
            )}
            {!beforeStart && flow.income > 0.004 && (() => {
              // The flow bar: this month's income split into bills, everyday spending, plans, savings and what's free.
              const parts = [
                ['bills', flow.bills, 'rgb(var(--viz-needs))', 'out'], ['everyday', flow.everyday, 'rgb(var(--viz-wants))', 'out'],
                ['planned', flow.planned, 'rgb(var(--viz-once))', 'out'], ['saved', flow.saved, 'rgb(var(--viz-debt))', 'moves'],
                ['free', Math.max(0, flow.free), 'rgb(var(--viz-left))', 'all']
              ].filter(x => x[1] > 0.004);
              const total = Math.max(flow.income, parts.reduce((a, x) => a + x[1], 0));
              return (
                <div className="space-y-2">
                  <div className="flex h-2.5 rounded-full overflow-hidden bg-subtle gap-px" role="img" aria-label={t('flowTitle')}>
                    {parts.map(([k, v, c]) => <div key={k} style={{ width: `${v / total * 100}%`, background: c }}></div>)}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    {parts.map(([k, v, c, focus]) => (
                      <button key={k} type="button" onClick={() => openHow(focus)} className="flex items-center gap-1.5 text-small text-secondary hover:text-primary">
                        <span className="w-2 h-2 rounded-full" style={{ background: c }}></span>{t('flow_' + k)} <span className="font-mono text-primary">{fmt(v)}</span>
                      </button>
                    ))}
                    {flow.free < -0.004 && <span className="text-small font-medium text-expense">{t('flowShort', { amount: fmt(-flow.free) })}</span>}
                  </div>
                </div>
              );
            })()}
            {heroDetails && !beforeStart && (
              <div className="rounded-xl border border-subtle p-3 text-small font-mono space-y-1.5">
                {detailRows.map(l => (
                  <div key={l.label} className="flex items-center justify-between gap-3">
                    <span className={`font-sans ${l.planned ? 'text-warning-ink' : 'text-secondary'}`}>{l.planned && <i className="fa-solid fa-flag text-micro me-1.5"></i>}{l.label}</span><span className={l.cls}>{l.text}</span>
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
          {renderCalendar(true)}
          {(() => {
            // Planned spending: notes on top of the items with a guessed amount and no day, due before payday
            // (a new device, money to family). ✓ books the real price on the item; tap a row to edit or move it.
            const idx = timelineIndex(selectedYear, selectedMonth), now = new Date();
            const nowI = timelineIndex(now.getFullYear(), ALL_MONTHS[now.getMonth()]);
            const ym = ymOf(selectedYear, selectedMonth);
            const rows = plansIn(selectedYear, selectedMonth).map(p => ({ p, paid: !planIsOpen(data, p) }));
            const planIdx = planMonthIdx(data, nowI);
            if (!rows.length && idx < planIdx) return null;
            const total = rows.filter(x => !x.paid).reduce((a, x) => a + x.p.amount, 0);
            const loc = LOC_OF[lang] || 'de-DE';
            const plan = () => { setB({ mode: 'plan', type: 'expenses', cat: null, q: '', amount: '', planYm: ym, note: '' }); setView('book'); };
            return (
              <section className="card p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-title font-semibold text-primary"><i className="fa-solid fa-flag me-2 text-warning"></i>{t('plannedTitle', { month: formatMonth(selectedMonth, lang) })}</div>
                    <div className="text-small text-tertiary">{t('plannedSub', { date: planDueText(ym) })}</div>
                  </div>
                  {total > 0 && <span className="font-mono text-title font-semibold text-warning-ink">{fmt(total)}</span>}
                </div>
                {rows.map(({ p, paid }) => {
                  const diff = paid ? round2(p.paid.amount - p.amount) : 0;
                  return (
                    <div key={p.id} className="grid grid-cols-[24px_28px_minmax(0,1fr)_auto] items-center gap-2.5 py-1">
                      <button onClick={() => paid ? openPlanSheet(p.id) : openPaySheet(p.id)} aria-label={t('markPaidAria', { name: p.cat })}
                        className={`w-6 h-6 rounded-full border-[1.5px] text-small leading-none ${paid ? 'bg-income border-income text-white' : 'border-strong text-transparent hover:border-income hover:text-income'}`}>✓</button>
                      <ItemIcon spec={iconFor('expenses', p.cat)} tint={tintFor('expenses', p.cat)} size={28} />
                      <button onClick={() => openPlanSheet(p.id)} className="min-w-0 text-start">
                        <span className={`block truncate text-body ${paid ? 'text-secondary' : 'text-primary'}`}>{p.cat}{p.note ? <span className="text-tertiary"> · {p.note}</span> : null}</span>
                        <span className="block truncate text-small text-tertiary">{paid
                          ? <>{t('planPaidOn', { amount: fmtCents(p.paid.amount), date: new Date(p.paid.date + 'T12:00').toLocaleDateString(loc, { day: 'numeric', month: 'short' }) })}
                              {Math.abs(diff) > 0.004 && <span className={diff > 0 ? 'text-warning-ink' : 'text-income'}> · {t(diff > 0 ? 'planOver' : 'planUnder', { amount: fmtCents(Math.abs(diff)) })}</span>}</>
                          : t('planDueBy', { date: planDueText(p.ym) })}</span>
                      </button>
                      <span className={`font-mono text-body ${paid ? 'text-secondary' : 'text-primary'}`}>{fmtCents(paid ? p.paid.amount : p.amount)}</span>
                    </div>
                  );
                })}
                {idx >= planIdx && (
                  <button onClick={plan} className="w-full py-2 rounded-xl border border-dashed border-strong text-small text-accent">{t('plannedAdd')}</button>
                )}
              </section>
            );
          })()}
          <div className="lg:hidden">
            <Segmented full options={[['expenses', t('expensesHeader'), fmt(cm.realEx)], ['incomes', t('incomesHeader'), fmt(cm.realIn)]]} value={monthPane} onChange={setMonthPane} />
          </div>
          <div className="grid gap-5 lg:grid-cols-[340px_minmax(0,1fr)] items-start">
            <div className={`${monthPane === 'incomes' ? '' : 'hidden'} lg:block lg:sticky lg:top-20 min-w-0 space-y-3`}>{incomeCard}{movesCard}</div>
            <div className={`${monthPane === 'expenses' ? '' : 'hidden'} lg:block space-y-3 min-w-0`}>
              <div className="hidden lg:flex items-center justify-between">
                <h2 className="text-body font-semibold text-primary">{t('expensesHeader')}</h2>
                <span className="text-body font-mono font-semibold text-expense">{fmt(cm.realEx)}</span>
              </div>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <Segmented size="sm" options={[['all', t('filterAll')], ['fixed', t('filterFixed')], ['variable', t('filterVariable')]]} value={expFilter} onChange={setExpFilter} />
                <div className="flex items-center gap-1.5">
                  <button onClick={() => startNewItem('expenses')} className="h-8 px-3 rounded-lg bg-primary text-surface text-small font-semibold">{t('addItemBtn')}</button>
                  <button onClick={() => openGroupModal()} title={t('newGroup')} aria-label={t('newGroup')} className={iconBtn}><i className="fa-solid fa-folder-plus text-small"></i></button>
                  <button onClick={toggleAllBrackets} title={anyGroupClosed ? t('expandAll') : t('collapseAll')} aria-label={anyGroupClosed ? t('expandAll') : t('collapseAll')} className={iconBtn}><i className="fa-solid fa-up-down text-small"></i></button>
                </div>
              </div>
              {(() => {
                // Subtotal for the chosen filter: what's expected this month, what's really gone out, what's left.
                const list = groupView.filter(gv => expFilter === 'all' || (expFilter === 'fixed' ? gv.g.kind === 'fixed' : gv.g.kind !== 'fixed'));
                const expected = round2(list.reduce((sum, gv) => sum + (gv.expected || 0), 0));
                const real = round2(list.reduce((sum, gv) => sum + gv.items.reduce((a2, i) => a2 + (i.node.actual || 0), 0), 0));
                if (expected <= 0 && real <= 0) return null;
                const left = round2(expected - real), over = left < 0;
                const label = expFilter === 'fixed' ? t('filterFixed') : expFilter === 'variable' ? t('filterVariable') : t('filterAll');
                return (
                  <div className="card px-4 py-3 space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-small font-semibold text-secondary">{label} · {formatMonth(selectedMonth, lang)}</span>
                      <span className="text-small text-tertiary">{t('stExpected')} <b className="font-mono text-primary">{fmt(expected)}</b></span>
                    </div>
                    <div className="h-2 rounded-full bg-subtle overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${expected > 0 ? Math.min(100, real / expected * 100) : 100}%`, background: over ? COLOR.expense : COLOR.accent }}></div>
                    </div>
                    <div className="flex items-baseline justify-between gap-2 text-body">
                      <span className="text-secondary">{t('stReal')} <b className="font-mono text-primary">{fmt(real)}</b></span>
                      <span className={over ? 'text-expense font-semibold' : 'text-income font-semibold'}>{over ? t('stOver', { amount: fmt(-left) }) : t('stLeft', { amount: fmt(left) })}</span>
                    </div>
                  </div>
                );
              })()}
              {activeGroups.map((gv, i) => {
                // A small heading where the kind changes: bills, everyday spending, one-offs.
                const kind = gv.g.kind, first = i === 0 || activeGroups[i - 1].g.kind !== kind;
                const label = kind === 'fixed' ? t('kindFixed') : kind === 'oneoff' ? t('kindOneoff') : t('kindVariable');
                return (
                  <React.Fragment key={gv.g.id}>
                    {first && expFilter === 'all' && <h3 className="pt-1 px-1 text-small font-semibold uppercase tracking-wide text-tertiary">{label}</h3>}
                    {renderGroup(gv)}
                  </React.Fragment>
                );
              })}
              {emptyGroups.length > 0 && (
                <div className="rounded-2xl border border-dashed border-strong/60 p-3">
                  <button onClick={() => setShowEmpty(p => ({ ...p, __groups: !p.__groups }))} aria-expanded={!!showEmpty.__groups}
                    className="w-full flex items-center justify-between text-small text-secondary hover:text-primary">
                    <span>{t('emptyGroups', { n: emptyGroups.length })}</span>
                    <i className={`fa-solid fa-chevron-down text-small transition-transform ${showEmpty.__groups ? '' : '-rotate-90'}`}></i>
                  </button>
                  {showEmpty.__groups && <div className="mt-3 space-y-3">{emptyGroups.map(renderGroup)}</div>}
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

