    // Book: the form for adding or editing an entry.
    // Shared state and actions come from MainApp through AppContext (see 08-app.jsx).
    function BookScreen() {
      const {
        lang, t, data, fmtCents, fmt, getNode, getMeta, getTarget, isReceiptItem, groupName, showToast,
        mutateWithUndo, applyTx, newTxId, whoLabel, setLastWho, bk, setBk, setB, setCalDay, infoLang,
        setInfoLang, bkUsage, receiptBusy, setReceiptBusy, acctWho, parseAmount, kindForGroup,
        groupForKind, iconFor, tintFor, SAVINGS_RE, renderCalendar,
        dormant,
      } = useContext(AppContext);
      const [pickDate, setPickDate] = useState(false);
      // "Add purchase" on a category card shows only that category's items; leaving Add drops the filter.
      useEffect(() => () => setB({ group: null }), []);

      const shrinkImage = (file) => new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(img.src);
          resolve(c.toDataURL('image/jpeg', 0.82).split(',')[1]);
        };
        img.onerror = reject;
        img.src = URL.createObjectURL(file);
      });
      const readReceiptPhoto = async (file) => {
        if (!file) return;
        if (!auth?.currentUser) { showToast(t('askNeedSignIn')); return; }
        setReceiptBusy(true);
        try {
          const image = await shrinkImage(file);
          const token = await auth.currentUser.getIdToken();
          const resp = await fetch('/api/ask', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ mode: 'receipt', image, mediaType: 'image/jpeg', items: data.categories.expenses })
          });
          const r = await resp.json().catch(() => ({}));
          if (!resp.ok) {
            const key = { not_configured: 'askErrSetup', bad_api_key: 'askErrSetup', not_allowed: 'askErrNotAllowed', not_signed_in: 'askNeedSignIn', rate_limited: 'askErrBusy' }[r.error] || 'askErrGeneric';
            showToast(t(key)); return;
          }
          if (!r.amount) { showToast(t('rcNone')); return; }
          const patch = { type: 'expenses', amount: String(r.amount).replace('.', lang === 'en' ? '.' : ','), note: r.note || '', q: '' };
          if (r.date && dateToMonth(r.date)) patch.date = r.date;
          const own = data.categories.expenses.find(c => c.toLowerCase() === (r.shop || '').toLowerCase());
          if (own) patch.cat = own;
          else if (r.category) patch.cat = r.category;
          else if (r.shop) {
            const dir = MERCHANTS.find(e => e[0].toLowerCase() === r.shop.toLowerCase());
            Object.assign(patch, { cat: '__new', autoNew: false, newName: dir ? dir[0] : r.shop, newGroup: resolveGroup(data.groups, dir ? dir[1] : 'groceries').id });
          }
          if (patch.cat && patch.cat !== '__new' && r.shop && patch.cat.toLowerCase() !== r.shop.toLowerCase()) patch.note = [r.shop, r.note].filter(Boolean).join(' · ');
          setB(patch);
          haptic('success');
          showToast(t('rcRead', { amount: fmtCents(r.amount), shop: r.shop || '' }));
        } catch (e) {
          console.error(e);
          showToast(t(navigator.onLine ? 'askErrGeneric' : 'askErrOffline'));
        } finally {
          setReceiptBusy(false);
        }
      };
      const saveTransfer = () => {
        const amount = parseAmount(bk.amount);
        if (amount === null) { haptic('error'); setBk(prev => ({ ...prev, err: 'amount' })); return; }
        if (!bk.from || !bk.to || bk.from === bk.to) { haptic('error'); setBk(prev => ({ ...prev, err: 'accounts' })); return; }
        if (!dateToMonth(bk.date)) { haptic('error'); setBk(prev => ({ ...prev, err: 'date' })); return; }
        const tr = { id: 'tr' + Date.now().toString(36), date: bk.date, amount, from: bk.from, to: bk.to, note: bk.note.trim(), moved: bk.moveBal !== false };
        const name = (id) => data.accounts.find(a => a.id === id)?.name || '';
        mutateWithUndo(d => {
          bookSavingsMove(d, tr);
          d.transfers.push(tr);
          if (tr.moved) {
            const a = d.accounts.find(x => x.id === tr.from), b2 = d.accounts.find(x => x.id === tr.to);
            if (a) a.balance = round2((a.balance || 0) - amount);
            if (b2) b2.balance = round2((b2.balance || 0) + amount);
          }
        }, t('trSaved', { amount: fmtCents(amount), from: name(tr.from), to: name(tr.to) }));
        haptic('success');
        setCalDay(bk.date);
        setBk(prev => ({ ...prev, amount: '', note: '', saved: prev.saved + 1, err: '' }));
      };
      // The savings item for moves into a savings account (expense) and back out (income).
      const ensureSavingsItem = (d, type) => {
        const existing = d.categories[type].find(c => d.meta[type][c]?.move === 'savings') || d.categories[type].find(c => SAVINGS_RE.test(c));
        if (existing) { if (d.meta[type][existing]) d.meta[type][existing].move = 'savings'; return existing; }
        const name = type === 'expenses' ? t('savingsOutItem') : t('savingsInItem');
        d.categories[type].push(name);
        d.meta[type][name] = type === 'expenses' ? { ...metaForGroup(d.groups, resolveGroup(d.groups, 'savings|oneoff').id, null, false), move: 'savings' }
          : { bracket: d.brackets.incomes[d.brackets.incomes.length - 1].id, mode: 'variable', oneTime: false, payDay: null, move: 'savings' };
        TIMELINE.forEach(({ yr, m }) => { const byCat = d.values[yr][type][name] || (d.values[yr][type][name] = {}); if (!byCat[m]) byCat[m] = emptyNode(); });
        return name;
      };
      const bookSavingsMove = (d, tr) => {
        const from = d.accounts.find(x => x.id === tr.from), to = d.accounts.find(x => x.id === tr.to);
        const intoSav = to?.kind === 'savings' && from?.kind !== 'savings', outOfSav = from?.kind === 'savings' && to?.kind !== 'savings';
        if (!intoSav && !outOfSav) return;
        const type = intoSav ? 'expenses' : 'incomes';
        const cat = ensureSavingsItem(d, type);
        const acct = intoSav ? from : to;
        const tx = { id: newTxId(), date: tr.date, type, cat, amount: tr.amount, who: acctWho(acct), note: (intoSav ? to : from).name, source: 'manual', account: acct?.id || null };
        d.tx.push(tx); applyTx(d, tx, +1); tr.txId = tx.id;
      };
      // Plan for later: a note on top of an item (existing, or a new one made here), no entry until it's paid.
      const savePlan = () => {
        const amount = parseAmount(bk.amount);
        if (amount === null) { haptic('error'); setBk(prev => ({ ...prev, err: 'amount' })); return; }
        if (!bk.cat || (bk.cat === '__new' && !bk.newName.trim())) { haptic('error'); setBk(prev => ({ ...prev, err: 'cat' })); return; }
        let cat = bk.cat;
        if (cat === '__new') cat = data.categories.expenses.find(c => c.toLowerCase() === bk.newName.trim().toLowerCase()) || bk.newName.trim().slice(0, 60);
        const isNew = !data.categories.expenses.includes(cat);
        const ym = planYm;
        const gid = bk.newGroup || groupForKind(bk.kind || 'purchase');
        mutateWithUndo(d => {
          if (isNew) {
            const dir = MERCHANTS.find(([nm]) => nm.toLowerCase() === cat.toLowerCase());
            if (dir && dir[2] && !autoIcon(cat) && !d.icons[cat]) d.icons[cat] = { kind: 'brand', text: cat.replace(/[^A-Za-z0-9ÄÖÜäöü]/g, '').slice(0, 2), bg: '#334155', fg: '#FFFFFF', logo: 'web:' + dir[2] };
            d.categories.expenses.push(cat);
            d.meta.expenses[cat] = metaForGroup(d.groups, gid, null, false);
            TIMELINE.forEach(({ yr, m }) => { const byCat = d.values[yr].expenses[cat] || (d.values[yr].expenses[cat] = {}); if (!byCat[m]) byCat[m] = emptyNode(); });
          }
          d.plans = d.plans || [];
          d.plans.push({ id: 'pl' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), cat, amount, ym, note: bk.note.trim(), account: bk.account || null, who: WHO.includes(bk.who) ? bk.who : null, paid: null });
        }, t('planAdded', { name: cat, amount: fmtCents(amount), month: `${formatMonth(ymPos(ym).m, lang)} ${ym.slice(0, 4)}` }));
        haptic('success');
        setBk(prev => ({ ...prev, amount: '', note: '', cat: null, newName: '', q: '', saved: prev.saved + 1, err: '', autoNew: false }));
      };
      const saveBooking = () => {
        if (isPlan) { savePlan(); return; }
        const amount = parseAmount(bk.amount);
        if (amount === null) { haptic('error'); setBk(prev => ({ ...prev, err: 'amount' })); return; }
        if (!bk.cat || (bk.cat === '__new' && !bk.newName.trim())) { haptic('error'); setBk(prev => ({ ...prev, err: 'cat' })); return; }
        if (!dateToMonth(bk.date)) { haptic('error'); setBk(prev => ({ ...prev, err: 'date' })); return; }
        const type = bk.type;
        let cat = bk.cat;
        if (cat === '__new') cat = data.categories[type].find(c => c.toLowerCase() === bk.newName.trim().toLowerCase()) || bk.newName.trim().slice(0, 60);
        const isNew = !data.categories[type].includes(cat);
        const kind = isNew ? (bk.kind || (type === 'incomes' ? 'oneoff' : 'purchase')) : null;
        const repeating = kind === 'bill' || kind === 'sub' || kind === 'regular';
        const planned = repeating;
        const gid = bk.newGroup || (type === 'expenses' ? groupForKind(kind || 'purchase') : '');
        const payDayNew = planned ? (parseInt(bk.payDay) >= 1 && parseInt(bk.payDay) <= 31 ? parseInt(bk.payDay) : +bk.date.slice(8, 10)) : null;
        // A new bill that isn't paid yet gets its plan only, no entry.
        const book = !planned || bk.paidNow !== false;
        // Split: the other parts go to their items, the rest stays on the main item.
        // A line on the main item itself is just part of the rest; a line with no item picked is ignored.
        const parts = type === 'expenses' ? (bk.parts || []).map(p => ({ cat: p.cat, amount: parseAmount(p.amount) })).filter(p => p.cat && p.cat !== cat && p.amount > 0) : [];
        const partSum = Math.round(parts.reduce((a2, p) => a2 + p.amount, 0) * 100) / 100;
        if (parts.length && partSum > amount + 0.004) { haptic('error'); setBk(prev => ({ ...prev, err: 'split' })); return; }
        const mainAmount = Math.round((amount - partSum) * 100) / 100;
        // Split in full across the other items: the main item gets no entry of its own.
        const mainBooked = mainAmount > 0.004;
        // Bought at a shop that sells everything: the shop goes into the note.
        // The shop is kept as the entry's payee (the item says what was bought).
        const shop = type === 'expenses' ? (bk.shop || '').trim().slice(0, 60) : '';
        const note = bk.note.trim();
        const base = { date: bk.date, type, who: WHO.includes(bk.who) ? bk.who : null, note, source: 'manual', account: bk.account || null, ...(shop ? { payee: shop } : {}) };
        const tx = { id: newTxId(), cat, amount: mainAmount, ...base };
        const partTx = parts.map((p, i) => ({ id: newTxId() + '_' + i, cat: p.cat, amount: p.amount, ...base }));
        mutateWithUndo(d => {
          if (isNew) {
            const dir = MERCHANTS.find(([nm]) => nm.toLowerCase() === cat.toLowerCase());
            if (dir && dir[2] && !autoIcon(cat) && !d.icons[cat]) d.icons[cat] = { kind: 'brand', text: cat.replace(/[^A-Za-z0-9ÄÖÜäöü]/g, '').slice(0, 2), bg: '#334155', fg: '#FFFFFF', logo: 'web:' + dir[2] };
            d.categories[type].push(cat);
            d.meta[type][cat] = type === 'expenses' ? metaForGroup(d.groups, gid, payDayNew, kind === 'onebill')
              : repeating ? { bracket: (d.brackets.incomes.find(b => /fix|regular|fest/i.test(b.id)) || d.brackets.incomes[0]).id, mode: 'fixed', oneTime: false, payDay: payDayNew }
              : { bracket: d.brackets.incomes[d.brackets.incomes.length - 1].id, mode: 'variable', oneTime: false, payDay: null };
            TIMELINE.forEach(({ yr, m }) => {
              const byCat = d.values[yr][type][cat] || (d.values[yr][type][cat] = {});
              if (!byCat[m]) byCat[m] = emptyNode();
            });
            // The plan: every N months from this month on.
            if (planned) {
              const p0 = dateToMonth(bk.date), i0 = timelineIndex(p0.yr, p0.m), every = Math.max(1, parseInt(bk.every) || 1);
              TIMELINE.forEach(({ yr, m }, idx) => {
                if (idx < i0 || (idx - i0) % every !== 0) return;
                d.values[yr][type][cat][m].budget = amount;
              });
            }
          }
          if (book && mainBooked) {
            d.tx.push(tx);
            applyTx(d, tx, +1);
          }
          partTx.forEach(x => { if (d.categories[type].includes(x.cat)) { d.tx.push(x); applyTx(d, x, +1); } });
        }, t('bkSaved', { amount: fmtCents(amount), name: parts.length ? [...(mainBooked ? [cat] : []), ...parts.map(p => p.cat)].join(' + ') : cat, date: new Date(bk.date + 'T12:00').toLocaleDateString(lang === 'en' ? 'en-US' : lang === 'ar' ? 'ar-SY-u-nu-latn' : 'de-DE', { day: 'numeric', month: 'short' }) }));
        haptic('success');
        setLastWho(bk.who);
        safeStorage.set('budget_last_account', bk.account || '');
        setCalDay(bk.date);
        if (!book) showToast(t('bkPlanned', { name: cat }));
        const keep = shop || kind === 'onebill' || (!isNew && data.meta.expenses[cat]?.oneTime) ? null : cat;
        // The kind stays with the item kept (a new one has the kind it was made with), else this type's default.
        setBk(prev => ({ ...prev, amount: '', note: '', cat: keep, newName: '', q: '', saved: prev.saved + 1, err: '', shop: '', parts: [], autoNew: false, auto: {},
          kind: keep ? (isNew ? kind : kindOf(keep)) : type === 'incomes' ? 'oneoff' : 'purchase', every: 1, payDay: '', paidNow: true }));
      };

      const loc = lang === 'en' ? 'en-US' : lang === 'ar' ? 'ar-SY-u-nu-latn' : 'de-DE';
      const type = bk.type;
      const q = bk.q.trim().toLowerCase();
      // Archived items only show up when searched for by name.
      const items = (data.categories[type] || []).filter(c => type !== 'expenses' || !dormant.has(c) || c === bk.cat || (q.length >= 2 && c.toLowerCase().includes(q)))
        .sort((a, b) => (bkUsage[type + '|' + b] || 0) - (bkUsage[type + '|' + a] || 0) || a.localeCompare(b));
      const matchRank = (c) => { const n = c.toLowerCase(); return n === q ? 3 : n.startsWith(q) ? 2 : n.split(/[\s/()&-]+/).some(w => w.startsWith(q)) ? 1 : 0; };
      const kindOf = (c) => type === 'incomes'
        ? (getMeta('incomes', c).mode === 'fixed' || /fix/.test(getMeta('incomes', c).bracket || '') ? 'regular' : 'oneoff')
        : getMeta('expenses', c).oneTime ? 'onebill' : kindForGroup('expenses', getMeta('expenses', c).bracket);
      // The kind always matches the item picked (also when it was picked from elsewhere, a repeat or a receipt),
      // and a kind left over from the other type (e.g. "purchase" on Income) falls back to that type's default.
      const kindIds = type === 'incomes' ? ['oneoff', 'regular'] : ['purchase', 'bill', 'sub', 'onebill'];
      const curKind = bk.cat && bk.cat !== '__new' && (data.categories[type] || []).includes(bk.cat) ? kindOf(bk.cat)
        : kindIds.includes(bk.kind) ? bk.kind : kindIds[0];
      // Picking another item: amount, account and person that the last item filled in (and were not changed since)
      // go back to what they were, so nothing from the item before stays behind.
      const pickItem = (c, extra = {}) => {
        const a = bk.auto || {};
        const amount0 = a.amount != null && bk.amount === a.amount ? a.prevAmount : bk.amount;
        const account0 = a.account != null && bk.account === a.account ? a.prevAccount : bk.account;
        const who0 = a.who != null && bk.who === a.who ? a.prevWho : bk.who;
        const patch = { cat: c, shop: '', newName: '', autoNew: false, kind: kindOf(c), paidNow: true, amount: amount0, account: account0, who: who0,
          parts: (bk.parts || []).filter(p => p.cat !== c), ...extra };
        const auto = {};
        const m = getMeta(type, c), pos = dateToMonth(bk.date);
        if (m.payAccount && !('account' in extra)) { auto.account = m.payAccount; auto.prevAccount = account0; patch.account = m.payAccount;
          if (m.payWho) { auto.who = m.payWho; auto.prevWho = who0; patch.who = m.payWho; } }
        const n0 = pos ? getNode(type, c, pos.yr, pos.m) : null;
        if (n0 && n0.budget > 0 && !amount0 && !isReceiptItem(c) && !('amount' in extra)) { auto.amount = String(n0.budget).replace('.', lang === 'en' ? '.' : ','); auto.prevAmount = amount0; patch.amount = auto.amount; }
        patch.auto = auto;
        setB(patch);
      };
      const isPlan = type === 'expenses' && bk.mode === 'plan';
      const inGroup = type === 'expenses' && bk.group && data.groups.some(g => g.id === bk.group) ? bk.group : null;
      const filtered = q ? items.filter(c => c.toLowerCase().includes(q)).sort((a, b) => matchRank(b) - matchRank(a))
        : items.filter(c => kindOf(c) === curKind && (!inGroup || getMeta('expenses', c).bracket === inGroup));
      // Shops you've bought at (payees), each with the item it's used for most: tap one to fill both.
      const payees = useMemo(() => {
        const by = {};
        (data.tx || []).forEach(x => {
          if (x.type !== 'expenses' || !x.payee || !data.categories.expenses.includes(x.cat)) return;
          const k = x.payee.toLowerCase(), e = by[k] || (by[k] = { name: x.payee, n: 0, cats: {} });
          e.n++; e.cats[x.cat] = (e.cats[x.cat] || 0) + 1;
        });
        return Object.values(by).map(e => ({ name: e.name, n: e.n, cat: Object.entries(e.cats).sort((a, b) => b[1] - a[1])[0][0] }))
          .filter(e => !data.categories.expenses.some(c => c.toLowerCase() === e.name.toLowerCase())).sort((a, b) => b.n - a.n);
      }, [data.tx, data.categories.expenses]);
      const payeeTiles = type !== 'expenses' ? [] : q ? payees.filter(e => e.name.toLowerCase().includes(q)).slice(0, 8)
        : curKind === 'purchase' && data.tidied ? payees.filter(e => !inGroup || getMeta('expenses', e.cat).bracket === inGroup).slice(0, 6) : [];
      // After tidying, a shop from the directory goes to the item for its kind of thing (Rewe → Groceries).
      const tidyItemFor = (name) => {
        if (!data.tidied) return null;
        const tg = tidyTargetFor(name);
        if (!tg) return null;
        const want = t('tidy_' + tg.key).toLowerCase();
        return data.categories.expenses.find(c => c.toLowerCase() === want) || null;
      };
      let shown = q || bk.all ? filtered : filtered.slice(0, 11);
      // An item picked from elsewhere (e.g. "+" in Month) is always visible and selected.
      if (bk.cat && bk.cat !== '__new' && !shown.includes(bk.cat) && items.includes(bk.cat)) shown = [bk.cat, ...shown.slice(0, 10)];
      const isoOf = (dt) => `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
      const yesterday = (() => { const dt = new Date(); dt.setDate(dt.getDate() - 1); return isoOf(dt); })();
      const label = (txt) => <div className="text-small font-semibold uppercase tracking-wide text-tertiary">{txt}</div>;
      const amountOk = parseAmount(bk.amount) !== null;

      const todayIso = todayISO();
      // From payday on, this month's money is spent: plans start in the next month.
      const planStartYm = +todayIso.slice(8, 10) >= paydayOf(data) ? ymAdd(todayIso.slice(0, 7), 1) : todayIso.slice(0, 7);
      const planYm = bk.planYm && bk.planYm >= planStartYm ? bk.planYm : planStartYm;

      return (
        <div className="grid grid-cols-1 gap-4 lg:gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start">
          <section className="min-w-0 card p-4 space-y-4">
            <Segmented full options={[['expenses', t('bkOut')], ['incomes', t('bkIn')], ...(data.accounts.length > 1 ? [['transfer', t('bkTransfer')]] : [])]} value={type} onChange={(v) => setB({ type: v, cat: null, q: '', all: false, kind: v === 'incomes' ? 'oneoff' : 'purchase', mode: 'now', group: null, shop: '', parts: [], newName: '', autoNew: false, moreSugg: false })} />
            {type === 'expenses' && (
              <Segmented full size="sm" value={isPlan ? 'plan' : 'now'} onChange={(v) => setB({ mode: v, cat: null, autoNew: false, newName: '', all: false, err: '', q: '', shop: '', parts: [], moreSugg: false, ...(v === 'plan' ? { planYm } : {}) })}
                options={[['now', <><i className="fa-solid fa-check me-1.5"></i>{t('bkModeNow')}</>], ['plan', <><i className="fa-solid fa-flag me-1.5"></i>{t('bkModePlan')}</>]]} />
            )}
            <div className={`flex items-baseline gap-2 rounded-2xl px-4 py-3 ${bk.err === 'amount' ? 'bg-expense/10' : 'bg-subtle/60'}`}>
              <input data-free value={bk.amount} onChange={(e) => setB({ amount: cleanAmount(e.target.value) })} onKeyDown={(e) => e.key === 'Enter' && (type === 'transfer' ? saveTransfer() : saveBooking())}
                inputMode="decimal" placeholder="0,00" aria-label={t('bkAmount')}
                className={`flex-1 min-w-0 bg-transparent outline-none text-display leading-none font-semibold font-mono ${type === 'incomes' ? 'text-income' : 'text-primary'}`} />
              <span className="text-heading text-tertiary font-mono">€</span>
              {type === 'expenses' && (
                <label className={`relative shrink-0 self-center w-11 h-11 rounded-xl flex items-center justify-center cursor-pointer transition active:scale-95 ${receiptBusy ? 'bg-accent/20 text-accent' : 'bg-surface text-secondary hover:text-primary border border-subtle'}`}
                  title={t('rcPhoto')} aria-label={t('rcPhoto')}>
                  <i className={`fa-solid ${receiptBusy ? 'fa-spinner fa-spin' : 'fa-camera'} text-title`}></i>
                  <input data-free type="file" accept="image/*" capture="environment" disabled={receiptBusy} className="absolute inset-0 opacity-0 cursor-pointer"
                    onChange={(e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; readReceiptPhoto(f); }} />
                </label>
              )}
            </div>
            {type === 'expenses' && !bk.amount && <div className="-mt-2 text-small text-tertiary">{receiptBusy ? t('rcBusy') : t('rcHint')}</div>}

            {(() => {
              // Repeat a recent entry with one tap (amount, item, shop, account and person; the date stays).
              if (type === 'transfer' || isPlan) return null;
              const seen = new Set(), recent = [];
              [...(data.tx || [])].reverse().forEach(x => {
                const k = x.type + '|' + x.cat + '|' + (x.payee || '') + '|' + x.amount;
                if (x.type !== type || seen.has(k) || recent.length >= 4 || !data.categories[x.type].includes(x.cat)) return;
                if (inGroup && getMeta('expenses', x.cat).bracket !== inGroup) return; // came from a category card: its purchases only
                seen.add(k); recent.push(x);
              });
              if (!recent.length) return null;
              return (
                <div className="space-y-1.5">
                  {label(t('bkRepeat'))}
                  <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1" style={{ scrollbarWidth: 'none' }}>
                    {recent.map(x => { const brand = x.payee ? autoIcon(x.payee) : null; return (
                      <button key={x.id} type="button" onClick={() => setB({ amount: String(x.amount).replace('.', lang === 'en' ? '.' : ','), cat: x.cat, kind: kindOf(x.cat), account: x.account || '', who: x.who || bk.who, note: x.note || '', shop: type === 'expenses' ? (x.payee || '') : '', newName: '', autoNew: false, parts: [], auto: {} })}
                        className="shrink-0 flex items-center gap-2 ps-1.5 pe-3 py-1.5 rounded-card border border-transparent bg-subtle/50 hover:bg-subtle active:scale-95 transition">
                        <ItemIcon spec={brand && brand.kind === 'brand' ? brand : iconFor(x.type, x.cat)} tint={tintFor(x.type, x.cat)} size={24} />
                        <span className="text-start leading-tight">
                          <span className="block text-small text-primary max-w-[110px] truncate">{x.payee || x.cat}</span>
                          <span className="block text-small font-mono text-secondary">{fmtCents(x.amount)}</span>
                        </span>
                      </button>
                    ); })}
                  </div>
                </div>
              );
            })()}

            {type === 'transfer' && (() => {
              const pick = (key) => (
                <AccountGrid accounts={data.accounts} value={bk[key]} onPick={(id) => setB({ [key]: id, ...(key === 'from' && bk.to === id ? { to: '' } : {}) })} disabledId={key === 'to' ? bk.from : null} />
              );
              return (
                <div className={`space-y-3 ${bk.err === 'accounts' ? 'rounded-xl ring-2 ring-expense/40 p-2' : ''}`}>
                  <div className="space-y-2">{label(t('trFrom'))}{pick('from')}</div>
                  <div className="flex justify-center text-tertiary"><i className="fa-solid fa-arrow-down"></i></div>
                  <div className="space-y-2">{label(t('trTo'))}{pick('to')}</div>
                  <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-subtle/60 cursor-pointer">
                    <input data-free type="checkbox" checked={bk.moveBal !== false} onChange={(e) => setB({ moveBal: e.target.checked })} className="mt-0.5 w-4 h-4" />
                    <span className="text-small text-primary leading-snug">{t('trMove')}<span className="block text-small text-tertiary">{t('trMoveHint')}</span></span>
                  </label>
                </div>
              );
            })()}

            {type !== 'transfer' && (() => {
              const kinds = type === 'incomes'
                ? [['oneoff', 'fa-coins', t('kOneoffIn')], ['regular', 'fa-repeat', t('kRegularIn')]]
                : [['purchase', 'fa-bag-shopping', t('kPurchase')], ['bill', 'fa-file-invoice', t('kBill')], ['sub', 'fa-rotate', t('kSub')], ['onebill', 'fa-calendar-day', t('kOnebill')]];
              return (
                <div className="space-y-2">
                  {label(t('kWhatKind'))}
                  <div className={`grid gap-1.5 ${kinds.length === 4 ? 'grid-cols-4' : 'grid-cols-2'}`}>
                    {kinds.map(([id, ic, lbl]) => (
                      <button key={id} type="button"
                        onClick={() => setB({ kind: id, newGroup: type === 'expenses' ? groupForKind(id) : bk.newGroup, paidNow: true, group: id === curKind ? bk.group : null,
                          ...(bk.cat && bk.cat !== '__new' && kindOf(bk.cat) !== id ? { cat: null, shop: '', parts: [] } : {}), all: false })}
                        className={`flex flex-col items-center gap-1 rounded-xl px-1 py-2 ${optionCls(curKind === id)}`}>
                        <i className={`fa-solid ${ic} text-title`}></i>
                        <span className="text-small leading-tight text-center">{lbl}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}

            <div className={`space-y-2 ${type === 'transfer' ? 'hidden' : ''}`}>
              {label(type === 'incomes' ? t('bkWhereIn') : t('bkWhere'))}
              {/* Big search field: full width, easy to reach with the thumb, with a clear button. */}
              <div className={`flex items-center gap-2.5 rounded-card border-2 px-3.5 transition-colors ${bk.q ? 'border-accent bg-accent/5' : 'border-subtle bg-subtle/60 focus-within:border-accent'}`} style={{ height: 50 }}>
                <i className={`fa-solid fa-magnifying-glass text-title ${bk.q ? 'text-accent' : 'text-tertiary'}`}></i>
                <input data-free type="search" enterKeyHint="search" autoComplete="off" value={bk.q}
                  onChange={(e) => {
                    const v = e.target.value, name = v.trim();
                    // Planning: a name that isn't an item yet becomes a new item, so it can be planned at once.
                    // Typing a new name also drops an item picked before (e.g. the one just planned).
                    if (isPlan && (!bk.cat || bk.cat === '__new' || bk.cat.toLowerCase() !== name.toLowerCase())) {
                      const known = name && data.categories.expenses.some(c => c.toLowerCase() === name.toLowerCase());
                      if (name && !known) { setB({ q: v, moreSugg: false, cat: '__new', newName: name, autoNew: true, newGroup: bk.cat === '__new' && bk.newGroup ? bk.newGroup : groupForKind(curKind) }); return; }
                      if (bk.cat) { setB({ q: v, moreSugg: false, cat: null, newName: '' }); return; }
                    }
                    setB({ q: v, moreSugg: false });
                  }}
                  onFocus={(e) => { const el = e.currentTarget.parentElement; setTimeout(() => { try { const top = el.getBoundingClientRect().top + window.scrollY - 76; window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' }); } catch (err) {} }, 250); }}
                  placeholder={t('bkSearchBig')}
                  className="flex-1 min-w-0 bg-transparent outline-none text-title text-primary placeholder:text-tertiary" />
                {bk.q && (
                  <button type="button" onClick={() => setB({ q: '', moreSugg: false, ...(bk.autoNew && bk.cat === '__new' ? { cat: null, newName: '', autoNew: false } : {}) })} aria-label={t('closeBtn')}
                    className="pop-in w-8 h-8 shrink-0 rounded-full bg-subtle text-secondary hover:text-primary flex items-center justify-center active:scale-90">
                    <i className="fa-solid fa-xmark text-body"></i>
                  </button>
                )}
              </div>
              {q && <div className="text-small text-tertiary">{t('bkFound', { n: filtered.length + payeeTiles.length })}</div>}
              {!q && inGroup && (() => {
                const g = data.groups.find(x => x.id === inGroup);
                return (
                  <div className="flex">
                    <span className="inline-flex items-center gap-2 ps-3 pe-1 h-8 rounded-full border border-accent bg-accent/10 text-small font-medium text-primary">
                      <span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: GROUP_HEX[g.color] || GROUP_HEX.gray }}></span>
                      {groupName(g)}
                      <button type="button" onClick={() => setB({ group: null })} aria-label={t('bkGroupClear')} title={t('bkGroupClear')}
                        className="w-6 h-6 rounded-full text-secondary hover:text-primary hover:bg-subtle flex items-center justify-center"><i className="fa-solid fa-xmark text-micro"></i></button>
                    </span>
                  </div>
                );
              })()}
              <div className={`grid grid-cols-3 sm:grid-cols-4 gap-1.5 ${bk.err === 'cat' ? 'rounded-xl ring-2 ring-expense/40 p-1' : ''}`}>
                {shown.map(c => {
                  const on = bk.cat === c;
                  return (
                    <button key={c} type="button" onClick={() => pickItem(c)}
                      className={`flex flex-col items-center gap-1 rounded-xl px-1.5 py-2 ${optionCls(on)}`}>
                      <ItemIcon spec={iconFor(type, c)} tint={tintFor(type, c)} size={30} />
                      <span className="w-full text-center text-small leading-tight truncate">{c}</span>
                    </button>
                  );
                })}
                {payeeTiles.map(e => {
                  const on = bk.cat === e.cat && bk.shop === e.name;
                  return (
                    <button key={'p:' + e.name} type="button" onClick={() => pickItem(e.cat, { shop: e.name })}
                      className={`flex flex-col items-center gap-1 rounded-xl px-1.5 py-2 ${optionCls(on)}`}>
                      <ItemIcon spec={autoIcon(e.name) || iconFor('expenses', e.cat)} tint={tintFor('expenses', e.cat)} size={30} />
                      <span className="w-full text-center text-small leading-tight truncate">{e.name}</span>
                      <span className="w-full text-center text-micro text-tertiary leading-tight truncate">{e.cat}</span>
                    </button>
                  );
                })}
                <button type="button" onClick={() => setB({ cat: '__new', autoNew: false, newName: bk.q.trim() || (bk.cat === '__new' ? bk.newName : ''), kind: curKind, newGroup: type === 'expenses' ? inGroup || groupForKind(curKind) : '', paidNow: true })}
                  className={`flex flex-col items-center gap-1 rounded-xl px-1.5 py-2 border border-dashed transition ${bk.cat === '__new' ? 'border-accent bg-accent/10' : 'border-strong'}`}>
                  <span className="w-[30px] h-[30px] rounded-[9px] bg-subtle flex items-center justify-center text-secondary"><i className="fa-solid fa-plus text-small"></i></span>
                  <span className="text-small text-secondary">{t('bkNew')}</span>
                </button>
              </div>
              {q.length >= 2 && (() => {
                // Groups this household spends in most rank their suggestions higher.
                const gUse = {};
                data.categories.expenses.forEach(c => { const gid = getMeta('expenses', c).bracket; gUse[gid] = (gUse[gid] || 0) + (bkUsage['expenses|' + c] || 0); });
                const score = (e) => {
                  const n = e[0].toLowerCase();
                  const m = n.startsWith(q) ? 30 : n.split(/[\s/()&-]+/).some(w => w.startsWith(q)) ? 20 : (e[3] || []).some(a => a.toLowerCase().startsWith(q)) ? 12 : 0;
                  // Everyday shopping (supermarkets, drugstores) is what people add most.
                  return m + Math.min(8, gUse[resolveGroup(data.groups, e[1]).id] || 0) + (e[1] === 'groceries' ? 4 : 0);
                };
                const all = merchantMatch(bk.q, data.categories[type] || [], type).filter(e => !payeeTiles.some(p => p.name.toLowerCase() === e[0].toLowerCase())).sort((a, b) => score(b) - score(a) || MERCHANTS.indexOf(a) - MERCHANTS.indexOf(b));
                // With your own items already matching, keep the extra ideas short.
                const limit = bk.moreSugg ? 20 : filtered.length ? 3 : 6;
                const sugg = all.slice(0, limit);
                if (!sugg.length) return null;
                return (
                  <div className="space-y-1.5 pop-in">
                    <div className="text-small text-tertiary">{t('bkSuggest')}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {sugg.map(([name, gid, dom]) => {
                        const g = resolveGroup(data.groups, gid);
                        const spec = autoIcon(name) || (dom ? { kind: 'brand', text: name.slice(0, 2), bg: '#334155', fg: '#FFFFFF', logo: 'web:' + dom } : null) || { kind: 'symbol', icon: GROUP_ICONS[g.id] || 'fa-tag' };
                        const on = bk.cat === '__new' && bk.newName === name;
                        return (
                          <button key={name} type="button" onClick={() => { const own = type === 'expenses' && tidyItemFor(name); if (own) { pickItem(own, { shop: name }); return; }
                            const k = kindForGroup(type, g.id); setB({ cat: '__new', autoNew: false, newName: name, newGroup: g.id, kind: k, paidNow: k !== 'onebill' }); }}
                            className={`flex items-center gap-2 ps-1.5 pe-3 py-1 rounded-full ${optionCls(on)}`}>
                            <ItemIcon spec={spec} tint={type === 'incomes' ? COLOR.income : GROUP_HEX[g.color] || COLOR.muted} size={22} />
                            <span className="text-small text-primary">{name}</span>
                            <span className="text-small text-tertiary">{type === 'incomes' ? t('bkIn') : groupName(g)}</span>
                          </button>
                        );
                      })}
                      {all.length > sugg.length && (
                        <button type="button" onClick={() => setB({ moreSugg: true })} className="px-3 py-1 rounded-full text-small text-accent hover:underline">{t('bkMoreSugg', { n: all.length - sugg.length })}</button>
                      )}
                    </div>
                  </div>
                );
              })()}
              {!q && filtered.length > 11 && (
                <button onClick={() => setB({ all: !bk.all })} className="text-small text-accent hover:underline">{bk.all ? t('bkLess') : t('bkAll', { n: filtered.length })}</button>
              )}
              {bk.cat === '__new' && (() => {
                const dir = MERCHANTS.find(e => e[0] === bk.newName);
                if (!dir) return null;
                const L = infoLang || lang;
                const li = L === 'de' ? 0 : L === 'ar' ? 2 : 1;
                const own = MERCHANT_INFO[dir[0]];
                const gkey = dir[1].split('|')[0];
                const text = own ? own[li] : (GROUP_INFO[gkey] || GROUP_INFO.oneoff)[li];
                return (
                  <div className="pop-in rounded-xl border border-accent/30 bg-accent/5 p-3 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <i className="fa-solid fa-circle-info text-accent text-body"></i>
                      <span className="flex-1 text-body font-semibold text-primary">{dir[0]}</span>
                      <div className="flex gap-0.5">
                        {[['ar', 'ع'], ['en', 'EN'], ['de', 'DE']].map(([k, l]) => (
                          <button key={k} type="button" onClick={() => setInfoLang(k)}
                            className={`px-1.5 py-0.5 rounded text-small font-semibold ${L === k ? 'bg-accent text-white' : 'text-tertiary hover:text-primary'}`}>{l}</button>
                        ))}
                      </div>
                    </div>
                    <p dir={L === 'ar' ? 'rtl' : 'ltr'} className={`text-body leading-relaxed text-secondary ${L === 'ar' ? 'text-right' : 'text-left'}`}>{text}</p>
                    {dir[2] && <div className="text-small text-tertiary"><i className="fa-solid fa-globe me-1"></i>{dir[2]}</div>}
                  </div>
                );
              })()}
              {isPlan && (
                // Plan for later: which month (due before payday). The real day and account come when it's paid.
                <div className="pop-in rounded-xl bg-subtle/60 p-3 space-y-2">
                  {label(t('planMonth'))}
                  <MonthChips value={planYm} from={planStartYm} count={8} onPick={(ym) => setB({ planYm: ym })} lang={lang} />
                  <span className="block text-small text-secondary"><i className="fa-regular fa-calendar me-1.5"></i>{t('kDueIn', {
                    date: new Date(+planYm.slice(0, 4), +planYm.slice(5, 7) - 1, planDueDay(data)).toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' }),
                    payday: dayOrd(paydayOf(data), lang) })}</span>
                  <div className="text-small text-tertiary leading-snug">{t('planHint', { payday: dayOrd(paydayOf(data), lang) })}</div>
                </div>
              )}
              {!isPlan && bk.cat === '__new' && (() => {
                const k = bk.kind || (type === 'incomes' ? 'oneoff' : 'purchase');
                const planned = ['bill', 'sub', 'regular'].includes(k);
                if (!planned) return null;
                const due = parseInt(bk.payDay) || +bk.date.slice(8, 10);
                return (
                  <div className="pop-in rounded-xl bg-subtle/60 p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-body text-primary">
                      <span>{t('kEvery')}</span>
                      <select data-free value={bk.every || 1} onChange={(e) => setB({ every: +e.target.value })} className="bg-surface border border-subtle rounded-lg px-2 py-1 text-body">
                        {[1, 2, 3, 6, 12].map(n => <option key={n} value={n}>{n === 1 ? t('kMonth1') : t('kMonthsN', { n })}</option>)}
                      </select>
                      <span>{type === 'incomes' ? t('kOnDayIn') : t('kOnDay')}</span>
                      <input data-free inputMode="numeric" value={bk.payDay || String(due)} onChange={(e) => setB({ payDay: e.target.value.replace(/\D/g, '').slice(0, 2) })}
                        style={{ width: 52 }} className="bg-surface border border-subtle rounded-lg px-2 py-1 text-center font-mono" />
                    </div>
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="text-body text-primary">{type === 'incomes' ? t('kReceivedNow') : t('kPaidNow')}</span>
                      <input data-free type="checkbox" checked={bk.paidNow !== false} onChange={(e) => setB({ paidNow: e.target.checked })} className="w-4 h-4" />
                    </label>
                    <div className="text-small text-tertiary leading-snug">
                      {bk.paidNow !== false ? t('kHintRepeatPaid', { every: bk.every > 1 ? t('kMonthsN', { n: bk.every }) : t('kMonth1') }) : t('kHintRepeatLater')}
                    </div>
                  </div>
                );
              })()}
              {type !== 'transfer' && !isPlan && bk.cat && bk.cat !== '__new' && !isReceiptItem(bk.cat) && dateToMonth(bk.date) && (() => {
                // An existing bill or regular income: what's planned this month and whether it's paid.
                const pos = dateToMonth(bk.date);
                const n0 = getNode(type, bk.cat, pos.yr, pos.m);
                if (!(n0.budget > 0)) return null;
                const pd = getMeta(type, bk.cat).payDay;
                const paid = n0.actual >= n0.budget - 0.004;
                return (
                  <div className={`pop-in flex items-center gap-2.5 rounded-xl px-3 py-2.5 border ${paid ? 'border-warning/40 bg-warning/10' : 'border-subtle bg-subtle/60'}`}>
                    <i className={`fa-solid ${paid ? 'fa-circle-exclamation text-warning' : 'fa-file-invoice text-secondary'} text-title`}></i>
                    <span className="flex-1 min-w-0 text-body text-primary leading-snug">
                      {t('kBillCard', { month: formatMonth(pos.m, lang), plan: fmtCents(n0.budget) })}{Number.isInteger(pd) ? ` · ${t('kDueDay', { d: pd })}` : ''}
                      {paid ? <span className="block text-small text-warning-ink">{t('kAlreadyPaid', { amount: fmtCents(n0.actual) })}</span>
                        : n0.actual > 0 ? <span className="block text-small text-tertiary">{t('kPartPaid', { amount: fmtCents(n0.actual) })}</span> : null}
                    </span>
                    {!paid && parseAmount(bk.amount) !== n0.budget && (
                      <button type="button" onClick={() => setB({ amount: String(Math.max(0, n0.budget - n0.actual)).replace('.', lang === 'en' ? '.' : ',') })}
                        className="shrink-0 px-2.5 py-1 rounded-full bg-accent text-white text-small font-semibold">{fmtCents(Math.max(0, n0.budget - n0.actual))}</button>
                    )}
                  </div>
                );
              })()}
              {bk.cat === '__new' && (
                <div className="pop-in grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {/* Started from the search box: the name is what's typed there, so the cursor stays in the search box. */}
                  {!bk.autoNew && <input data-free autoFocus value={bk.newName} onChange={(e) => setB({ newName: e.target.value })} placeholder={t('bkNewName')}
                    className="bg-subtle border border-subtle rounded-lg px-2.5 py-2 text-body text-primary outline-none focus:border-strong" />}
                  {type === 'expenses' && (
                    <select data-free value={bk.newGroup || (data.groups.find(g => g.kind === 'variable') || data.groups[0]).id} onChange={(e) => setB({ newGroup: e.target.value })}
                      className="bg-subtle border border-subtle rounded-lg px-2 py-2 text-body text-primary">
                      {data.groups.map(g => <option key={g.id} value={g.id}>{groupName(g)}</option>)}
                    </select>
                  )}
                </div>
              )}
              {type === 'expenses' && !isPlan && (() => {
                // Shops that sell everything: ask what was bought, and keep the shop in the note.
                const shopName = bk.shop || (bk.cat === '__new' ? (MULTI_SHOP_RE.test(bk.newName) ? bk.newName.trim() : '') : bk.cat && MULTI_SHOP_RE.test(bk.cat) ? bk.cat : '');
                if (!shopName) return null;
                if (bk.shop && !bk.cat) return null;
                if (bk.shop) {
                  if (bk.cat === '__new') return (
                    <div className="pop-in flex items-center gap-2 rounded-xl bg-accent/10 border border-accent/30 px-3 py-2 text-body">
                      <ItemIcon spec={autoIcon(bk.shop) || { kind: 'symbol', icon: 'fa-store' }} size={22} />
                      <span className="flex-1 min-w-0 text-primary truncate">{t('shopBoughtAt', { shop: bk.shop, item: bk.newName || t('bkNew') })}</span>
                      <button type="button" onClick={() => setB({ shop: '' })} aria-label={t('closeBtn')} className="w-6 h-6 rounded-full text-tertiary hover:text-primary"><i className="fa-solid fa-xmark text-small"></i></button>
                    </div>
                  );
                  return (
                    <div className="pop-in flex items-center gap-2 rounded-xl bg-accent/10 border border-accent/30 px-3 py-2 text-body">
                      <ItemIcon spec={autoIcon(bk.shop) || { kind: 'symbol', icon: 'fa-store' }} size={22} />
                      <span className="flex-1 min-w-0 text-primary truncate">{t('shopBoughtAt', { shop: bk.shop, item: bk.cat })}</span>
                      <button type="button" onClick={() => setB({ shop: '' })} aria-label={t('closeBtn')} className="w-6 h-6 rounded-full text-tertiary hover:text-primary"><i className="fa-solid fa-xmark text-small"></i></button>
                    </div>
                  );
                }
                // Things, not shops: no brand logo, no market/bakery, not a fixed bill.
                const isShop = (c) => MULTI_SHOP_RE.test(c) || autoIcon(c)?.kind === 'brand' || /markt|market|bäcker|baecker|bakery|metzger|kiosk|apotheke|drogerie/i.test(c)
                  || MERCHANTS.some(e => e[0].toLowerCase() === c.toLowerCase() && e[1].startsWith('groceries'));
                const things = data.categories.expenses
                  .filter(c => c !== bk.cat && !isShop(c) && data.groups.find(g => g.id === getMeta('expenses', c).bracket)?.kind !== 'fixed')
                  .sort((a2, b2) => (bkUsage['expenses|' + b2] || 0) - (bkUsage['expenses|' + a2] || 0));
                const ideas = things.slice(0, 8);
                return (
                  <div className="pop-in rounded-xl border border-accent/30 bg-accent/5 p-3 space-y-2">
                    <div className="text-body font-semibold text-primary"><i className="fa-solid fa-bag-shopping text-accent me-1.5"></i>{t('shopWhat', { shop: shopName })}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {ideas.map(c => (
                        <button key={c} type="button" onClick={() => pickItem(c, { shop: shopName })}
                          className="flex items-center gap-1.5 ps-1 pe-2.5 py-1 rounded-full border border-subtle bg-surface hover:border-accent active:scale-95 transition">
                          <ItemIcon spec={iconFor('expenses', c)} tint={tintFor('expenses', c)} size={22} />
                          <span className="text-small text-primary">{c}</span>
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select data-free value="" onChange={(e) => { const v = e.target.value; if (v === '__new') setB({ cat: '__new', autoNew: false, newName: '', shop: shopName }); else if (v) pickItem(v, { shop: shopName }); }}
                        style={{ flex: '1 1 0', minWidth: 0, width: 'auto' }} className="bg-surface border border-subtle rounded-full px-3 py-1.5 text-small text-primary">
                        <option value="">{t('shopAllItems')}</option>
                        {data.groups.map(g => {
                          const list = data.categories.expenses.filter(c => c !== bk.cat && getMeta('expenses', c).bracket === g.id);
                          return list.length ? <optgroup key={g.id} label={groupName(g)}>{list.map(c => <option key={c} value={c}>{c}</option>)}</optgroup> : null;
                        })}
                        <option value="__new">+ {t('shopNewItem')}</option>
                      </select>
                    </div>
                    <div className="text-small text-tertiary">{t('shopKeep', { shop: shopName })}</div>
                  </div>
                );
              })()}
            </div>

            {!isPlan && (() => {
              // The last 7 days as one even row, oldest to today; the 8th tile opens the calendar for any other date
              // and turns into that date once one is picked, so the picked day always shows in exactly one place.
              const days = Array.from({ length: 7 }, (_, i) => { const dt = new Date(); dt.setDate(dt.getDate() - 6 + i); return dt; });
              const older = !days.some(dt => isoOf(dt) === bk.date);
              const od = new Date(bk.date + 'T12:00');
              return (
                <div className="space-y-2">
                  {label(t('bkWhen'))}
                  <div className="grid grid-cols-8 gap-1.5">
                    {days.map((dt, i) => {
                      const iso = isoOf(dt);
                      return (
                        <button key={iso} type="button" onClick={() => setB({ date: iso })} aria-pressed={bk.date === iso}
                          className={`min-w-0 rounded-xl py-1.5 flex flex-col items-center gap-0.5 ${optionCls(bk.date === iso)}`}>
                          <span className="text-micro leading-none truncate max-w-full">{i === 6 ? t('bkToday') : new Intl.DateTimeFormat(loc, { weekday: 'short' }).format(dt)}</span>
                          <span className="text-title leading-none font-semibold">{dt.getDate()}</span>
                        </button>
                      );
                    })}
                    <button type="button" onClick={() => setPickDate(true)} aria-pressed={older} aria-haspopup="dialog"
                      aria-label={older ? fmtDay(bk.date, loc, true) : t('bkOther')} title={t('bkOther')}
                      className={`min-w-0 rounded-xl py-1.5 flex flex-col items-center gap-0.5 ${optionCls(older)}`}>
                      {older ? <>
                        <span className="text-micro leading-none truncate max-w-full">{od.toLocaleDateString(loc, { month: 'short' }) + (bk.date.slice(0, 4) !== todayIso.slice(0, 4) ? ' \u2019' + bk.date.slice(2, 4) : '')}</span>
                        <span className="text-title leading-none font-semibold">{od.getDate()}</span>
                      </> : <>
                        <span className="text-micro leading-none truncate max-w-full">{t('bkOther')}</span>
                        <i className="fa-regular fa-calendar text-title leading-none"></i>
                      </>}
                    </button>
                  </div>
                  {pickDate && <DatePickerSheet value={bk.date} title={t('bkWhen')} marks={new Set((data.tx || []).map(x => x.date))}
                    onPick={(iso) => setB({ date: iso })} onClose={() => setPickDate(false)} />}
                </div>
              );
            })()}

            {data.accounts.length > 0 && type !== 'transfer' && (
              <div className="space-y-2">
                {label(t('bkAccount'))}
                <AccountGrid accounts={data.accounts} value={bk.account} onPick={(id) => setB({ account: id })} noneLabel={t('bkNoAccount')} />
              </div>
            )}

            {type === 'expenses' && !isPlan && bk.cat && (() => {
              const parts = bk.parts || [];
              const setPart = (i, patch) => setB({ parts: parts.map((p, j) => j === i ? { ...p, ...patch } : p) });
              const mainName = bk.cat === '__new' ? (bk.newName || t('bkNew')) : bk.cat;
              const total = parseAmount(bk.amount) || 0;
              // Only lines with another item take money from the main item; the rest stays on it.
              const mainCat = bk.cat === '__new' ? bk.newName.trim() : bk.cat;
              const rest = Math.round((total - parts.reduce((a2, p) => a2 + (p.cat && p.cat !== mainCat ? parseAmount(p.amount) || 0 : 0), 0)) * 100) / 100;
              // Item list for a split line: the main item first, then the most used, then every category's items A–Z.
              const coll = new Intl.Collator(lang === 'ar' ? 'ar' : lang === 'en' ? 'en' : 'de', { sensitivity: 'base' });
              const strip = (c) => c.replace(/^[^\p{L}\p{N}]+/u, '');
              const az = (list) => [...list].sort((x, y) => coll.compare(strip(x), strip(y)));
              const allCats = data.categories.expenses.filter(c => c !== mainCat);
              const top = allCats.filter(c => (bkUsage['expenses|' + c] || 0) > 0)
                .sort((x, y) => (bkUsage['expenses|' + y] || 0) - (bkUsage['expenses|' + x] || 0)).slice(0, 6);
              const splitOpts = <>
                {data.categories.expenses.includes(mainCat) && <option value={mainCat}>{mainCat}</option>}
                {top.length > 0 && <optgroup label={t('splitTop')}>{top.map(c => <option key={'t:' + c} value={c}>{c}</option>)}</optgroup>}
                {data.groups.map(g => { const list = az(allCats.filter(c => getMeta('expenses', c).bracket === g.id));
                  return list.length ? <optgroup key={g.id} label={groupName(g)}>{list.map(c => <option key={c} value={c}>{c}</option>)}</optgroup> : null; })}
                {(() => { const rest = az(allCats.filter(c => !data.groups.some(g => g.id === getMeta('expenses', c).bracket)));
                  return rest.length ? <optgroup label={t('splitOther')}>{rest.map(c => <option key={c} value={c}>{c}</option>)}</optgroup> : null; })()}
              </>;
              if (!parts.length) return (
                <button type="button" onClick={() => setB({ parts: [{ cat: '', amount: '' }] })} className="text-body text-accent font-medium hover:underline">
                  <i className="fa-solid fa-code-branch me-1.5 text-small"></i>{t('splitBtn')}
                </button>
              );
              return (
                <div className={`pop-in rounded-xl bg-subtle/60 p-3 space-y-2 ${bk.err === 'split' ? 'ring-2 ring-expense/40' : ''}`}>
                  <div className="flex items-center justify-between text-small">
                    <span className="font-semibold text-primary"><i className="fa-solid fa-code-branch me-1.5 text-small text-secondary"></i>{t('splitTitle')}</span>
                    <button type="button" onClick={() => setB({ parts: [] })} className="text-tertiary hover:text-primary">{t('splitCancel')}</button>
                  </div>
                  <div className="flex items-center gap-2 text-body">
                    <span className="flex-1 min-w-0 truncate text-primary">{mainName}</span>
                    <span className={`font-mono ${rest < -0.004 ? 'text-expense' : rest > 0.004 ? 'text-primary' : 'text-tertiary'}`}>{rest < -0.004 ? '− ' + fmtCents(-rest) : fmtCents(rest)}</span>
                    <span className="text-small text-tertiary w-12">{t('splitRest')}</span>
                  </div>
                  {parts.map((p, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <select data-free value={p.cat} onChange={(e) => setPart(i, { cat: e.target.value })} style={{ flex: '1 1 0', minWidth: 0, width: 'auto' }}
                        className="bg-surface border border-subtle rounded-lg px-2 py-1.5 text-body text-primary">
                        <option value="">{t('mergePick')}</option>
                        {splitOpts}
                      </select>
                      <input data-free value={p.amount} onChange={(e) => setPart(i, { amount: cleanAmount(e.target.value) })} inputMode="decimal" placeholder="0,00" style={{ width: 88, flex: '0 0 88px' }}
                        className="bg-surface border border-subtle rounded-lg px-2 py-1.5 text-body text-end font-mono text-primary outline-none focus:border-accent" />
                      <button type="button" onClick={() => setB({ parts: parts.filter((_, j) => j !== i) })} aria-label={t('closeBtn')} className="w-6 h-6 shrink-0 rounded-full text-tertiary hover:text-expense"><i className="fa-solid fa-xmark text-small"></i></button>
                    </div>
                  ))}
                  {parts.length < 4 && (
                    <button type="button" onClick={() => setB({ parts: [...parts, { cat: '', amount: '' }] })} className="text-small text-accent hover:underline">+ {t('splitAdd')}</button>
                  )}
                </div>
              );
            })()}

            <div className={`space-y-2 ${type === 'transfer' ? 'hidden' : ''}`}>
              {label(t('bkWho'))}
              <div className="grid grid-cols-3 gap-1.5">
                {WHO.map(w => <button key={w} type="button" onClick={() => setB({ who: w })} className={`px-2 py-2 rounded-xl text-small truncate ${optionCls(bk.who === w)}`}>{whoLabel(w)}</button>)}
              </div>
            </div>

            <input data-free value={bk.note} onChange={(e) => setB({ note: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && saveBooking()} placeholder={t('bkNote')}
              className="w-full bg-subtle border border-subtle rounded-xl px-3 py-2.5 text-body text-primary outline-none focus:border-strong" />

            {type === 'expenses' && !isPlan && bk.cat && bk.cat !== '__new' && dateToMonth(bk.date) && (() => {
              // What this purchase does to its budget, before saving.
              const pos = dateToMonth(bk.date);
              const meta = getMeta('expenses', bk.cat);
              const g = data.groups.find(x => x.id === meta.bracket);
              if (!g) return null;
              // With a split, only the part that stays on this item counts here.
              const others = (bk.parts || []).reduce((a2, p) => a2 + (p.cat && p.cat !== bk.cat ? parseAmount(p.amount) || 0 : 0), 0);
              const add = Math.max(0, Math.round(((parseAmount(bk.amount) || 0) - others) * 100) / 100);
              let spent, plan, label2;
              if (isReceiptItem(bk.cat)) {
                spent = data.categories.expenses.filter(c => getMeta('expenses', c).bracket === g.id && isReceiptItem(c)).reduce((sum, c) => sum + getNode('expenses', c, pos.yr, pos.m).actual, 0);
                plan = getTarget(g.id, pos.yr, pos.m); label2 = groupName(g);
              } else {
                const n = getNode('expenses', bk.cat, pos.yr, pos.m); spent = n.actual; plan = n.budget; label2 = bk.cat;
              }
              const after = spent + add, left = plan - after, over = plan > 0 && left < 0;
              return (
                <div className="pop-in rounded-xl bg-subtle/60 px-3 py-2.5 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-small">
                    <span className="text-secondary truncate">{label2} · {formatMonth(pos.m, lang)}</span>
                    <span className="font-mono text-primary shrink-0">{fmt(after)}{plan > 0 ? <span className="text-tertiary"> / {fmt(plan)}</span> : null}</span>
                  </div>
                  {plan > 0 && (
                    <div className="h-2 rounded-full bg-subtle overflow-hidden relative">
                      <div className="absolute inset-y-0 start-0 rounded-full" style={{ width: `${Math.min(100, spent / plan * 100)}%`, background: COLOR.accent }}></div>
                      <div className="absolute inset-y-0 rounded-full transition-all" style={{ insetInlineStart: `${Math.min(100, spent / plan * 100)}%`, width: `${Math.max(0, Math.min(100, after / plan * 100) - Math.min(100, spent / plan * 100))}%`, background: over ? COLOR.expense : `rgb(var(--accent) / .5)` }}></div>
                    </div>
                  )}
                  <div className={`text-small ${over ? 'text-expense font-medium' : 'text-tertiary'}`}>
                    {plan > 0 ? (over ? t('bkOver', { amount: fmt(-left) }) : t('bkLeft', { amount: fmt(left) })) : t('bkNoPlan')}
                  </div>
                </div>
              );
            })()}
            {bk.err && <p className="text-small text-expense">{t(bk.err === 'amount' ? 'bkNeedAmount' : bk.err === 'split' ? 'splitTooMuch' : bk.err === 'cat' ? 'bkNeedCat' : bk.err === 'accounts' ? 'trNeedAccounts' : 'bkNeedDate')}</p>}
            <button key={bk.saved} onClick={type === 'transfer' ? saveTransfer : saveBooking}
              style={{ height: 48 }} className={`kb-sticky w-full rounded-2xl text-title font-semibold flex items-center justify-center gap-2 transition ${bk.saved ? 'saved-pulse' : ''} ${amountOk && (type === 'transfer' ? bk.from && bk.to && bk.from !== bk.to : bk.cat) ? 'bg-accent text-white' : 'bg-subtle text-tertiary'}`}>
              <i className={`fa-solid ${isPlan ? 'fa-flag' : 'fa-check'}`}></i>{t(isPlan ? 'planSaveBtn' : 'bkSave')}{amountOk ? ` · ${fmtCents(parseAmount(bk.amount))}` : ''}
            </button>
          </section>

          {renderCalendar()}
        </div>
      );
    }

