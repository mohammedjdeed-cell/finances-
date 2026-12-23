
    const LanguageContext = createContext();
    function LanguageProvider({ children }) {
      const [lang, setLang] = useState(() => { const v = safeStorage.get('budget_app_lang', 'de'); return ['de', 'en', 'ar'].includes(v) ? v : 'de'; });
      const changeLanguage = (l) => { setLang(l); safeStorage.set('budget_app_lang', l); };

      useEffect(() => {
        document.documentElement.lang = lang;
        document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
      }, [lang]);

      const getNested = (obj, path) => {
        if (!obj) return undefined;
        return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined) ? acc[part] : undefined, obj);
      };

      const t = (path, params = {}) => {
        let res = getNested(translations[lang], path) || getNested(translations['en'], path);
        if (res === undefined) {
          if (path.startsWith('months.')) return path.replace('months.', '');
          if (path.startsWith('brackets.')) return path.replace('brackets.', '');
          return path;
        }
        if (typeof res === 'string') {
          Object.keys(params).forEach(p => { res = res.replace(new RegExp(`{{${p}}}`, 'g'), params[p]); });
        }
        return res;
      };
      return <LanguageContext.Provider value={{ t, lang, changeLanguage }}>{children}</LanguageContext.Provider>;
    }
    const useTranslation = () => useContext(LanguageContext);

    const IDB = {
      dbName: 'LiquidCashflow_vStrictNotionComplete',
      open() {
        return new Promise((res, rej) => {
          const r = indexedDB.open(this.dbName, 1);
          r.onupgradeneeded = (e) => e.target.result.createObjectStore('store', { keyPath: 'id' });
          r.onsuccess = () => res(r.result);
          r.onerror = () => rej(r.error);
        });
      },
      async get(k) {
        try {
          const db = await this.open();
          return new Promise(res => {
            const tx = db.transaction('store', 'readonly');
            const req = tx.objectStore('store').get(k);
            req.onsuccess = () => res(req.result?.data);
            req.onerror = () => res(null);
          });
        } catch(e) { return null; }
      },
      async set(k, data) {
        try {
          const db = await this.open();
          return new Promise((res, rej) => {
            const tx = db.transaction('store', 'readwrite');
            tx.objectStore('store').put({ id: k, data });
            tx.oncomplete = () => res(true);
            tx.onerror = () => rej(tx.error);
          });
        } catch(e) {}
      }
    };

    const emptyNode = () => ({ budget: 0, actual: 0, asOfDate: null });

    // One automatic snapshot per day on this device; the last 14 days are kept.
    const BACKUP_DAYS = 14;
    const saveDailyBackup = async (snapshot) => {
      try {
        const key = cacheKey('backups');
        const list = (await IDB.get(key)) || [];
        const day = todayISO();
        if (list.length && list[list.length - 1].day === day) return;
        list.push({ day, ts: Date.now(), data: snapshot });
        await IDB.set(key, list.slice(-BACKUP_DAYS));
      } catch (e) { console.warn('Backup failed', e); }
    };

    // Case-insensitive dedupe so the same category never counts twice.
    const dedupe = (list) => {
      const seen = new Set();
      const out = [];
      (list || []).forEach(c => {
        if (typeof c !== 'string') return;
        const val = c.trim();
        const key = val.toLowerCase();
        if (val && !seen.has(key)) { seen.add(key); out.push(val); }
      });
      return out;
    };

    const cleanNotes = (list) => Array.isArray(list) ? list.filter(n => typeof n === 'string') : [];

    /*
      State shape (version 3):
        groups           = [{ id, kind: fixed|variable|oneoff, color, name|null }]  (expense groups)
        targets[groupId][year][month] = monthly target of a variable group
        meta.expenses[cat] = { bracket: groupId, mode, oneTime, payDay }  (mode/oneTime follow the group)
        meta.incomes[cat]  = { bracket, mode, oneTime, payDay }
        notes[type][cat] = { "2026_Okt": ["..."] }
        values[year][type][cat][month] = { budget, actual, asOfDate|null, receipts? }
      Version 2 had no groups: items are sorted into groups by name, and the plans of
      variable items become their group's target.
      Version 1 kept metadata in flat name-keyed maps shared by incomes and expenses,
      so a name used on both sides ("Sonstiges") overwrote itself. It is migrated here.
    */
    // Clothes and shoes: words in item or group names (German, English, Arabic).
    const CLOTHES_RE = /kleid|cloth|klamott|schuh|shoe|sneaker|jacke|jacket|mantel|hose\b|jeans|ملابس|ملبوسات|أحذية|احذية|حذاء/i;
    const isClothingItem = (name) => CLOTHES_RE.test(name) || MERCHANTS.some(e => e[1].startsWith('clothing') && e[2]
      && [e[0], ...(e[3] || [])].some(w => w.length >= 3 && new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'iu').test(name)));

    // Shops that sell a bit of everything: the Add form asks what was bought there.
    const MULTI_SHOP_RE = /amazon|\bamzn\b|ebay|temu|shein|aliexpress|kaufland|\blidl\b|\baldi\b|\botto\b|\baction\b|\btedi\b|woolworth|galeria|kaufhof|tk\s*maxx|kleinanzeigen|marktkauf|globus|thomas\s*philipps|primark|zalando|about\s*you|\bkik\b/i;

    // Which account a bill is usually paid from (and so who paid it); kept on the item.
    // Also keeps whether the item is a money move (loan, savings, deposit), so regrouping never loses it.
    const payFrom = (src) => ({ ...(typeof src.payAccount === 'string' && src.payAccount ? { payAccount: src.payAccount } : {}),
      ...(['me', 'partner', 'joint'].includes(src.payWho) ? { payWho: src.payWho } : {}),
      ...(MOVE_KINDS.includes(src.move) ? { move: src.move } : {}),
      // When the item was made (an unused new item isn't archived), and "keep" = restored by hand, never archived.
      ...(typeof src.born === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(src.born) ? { born: src.born } : {}),
      ...(src.keep === true ? { keep: true } : {}),
      // One standing note on the item (what it is for, account numbers, contract end …).
      ...(typeof src.note === 'string' && src.note.trim() ? { note: src.note.trim().slice(0, 600) } : {}),
      // Income only: a salary runs on every month until salaryEnd (last month paid), if set.
      ...(src.salary === true ? { salary: true } : {}),
      ...(typeof src.salaryEnd === 'string' && /^\d{4}-\d{2}$/.test(src.salaryEnd) ? { salaryEnd: src.salaryEnd } : {}) });

    // Tidy up: moves every entry, plan, note, rule and amount of item `from` into item `to` (made in group
    // `gid` when missing), keeps the old name as the payee of its entries (unless it's a kind of thing, not
    // a shop), and removes `from`. Works on a draft of the state.
    const tidyMerge = (d, type, from, to, gid, newGroup) => {
      if (!from || !to || from === to || !d.categories[type].includes(from)) return false;
      if (!d.categories[type].includes(to)) {
        if (type === 'expenses' && !d.groups.some(g => g.id === gid)) {
          const g = newGroup(gid);
          d.groups.push(g);
          if (g.kind === 'variable') {
            d.targets[g.id] = {};
            Object.keys(d.values).forEach(y => { d.targets[g.id][y] = {}; Object.keys(d.values[y].expenses[from] || {}).forEach(m => { d.targets[g.id][y][m] = 0; }); });
          }
        }
        d.categories[type].push(to);
        d.meta[type][to] = type === 'expenses' ? metaForGroup(d.groups, gid, null, false) : { ...d.meta[type][from], move: undefined };
        if (d.icons[to]) delete d.icons[to];
      }
      Object.keys(d.values).forEach(y => {
        const src = d.values[y]?.[type]?.[from];
        if (!src) return;
        const dst = d.values[y][type][to] || (d.values[y][type][to] = {});
        Object.entries(src).forEach(([m, n]) => {
          const t2 = dst[m] || (dst[m] = emptyNode());
          t2.budget = Math.round(((t2.budget || 0) + (n.budget || 0)) * 100) / 100;
          t2.actual = Math.round(((t2.actual || 0) + (n.actual || 0)) * 100) / 100;
          if (n.receipts) t2.receipts = (t2.receipts || 0) + n.receipts;
        });
        delete d.values[y][type][from];
      });
      const shop = TIDY_GENERIC_RE.test(from) ? shopOfName(from) : from.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim();
      d.tx.forEach(x => {
        if (x.type !== type || x.cat !== from) return;
        x.cat = to;
        if (shop && !x.payee) x.payee = shop;
      });
      const fromNote = d.meta[type][from]?.note;
      if (fromNote && d.meta[type][to]) d.meta[type][to].note = d.meta[type][to].note ? d.meta[type][to].note + '\n' + fromNote : fromNote;
      (d.plans || []).forEach(p => { if (type === 'expenses' && p.cat === from) p.cat = to; });
      const srcNotes = d.notes[type][from];
      if (srcNotes) {
        const dstNotes = d.notes[type][to] || (d.notes[type][to] = {});
        Object.entries(srcNotes).forEach(([k, list]) => { dstNotes[k] = [...(dstNotes[k] || []), ...list]; });
      }
      Object.values(d.rules || {}).forEach(r => { if (r && r.type === type && r.cat === from) r.cat = to; });
      (d.ious || []).forEach(i => { if (i.repayCat === from && (i.repayType || 'expenses') === type) i.repayCat = to; });
      d.categories[type] = d.categories[type].filter(c => c !== from);
      delete d.meta[type][from];
      delete d.notes[type][from];
      if (d.icons) delete d.icons[from];
      return true;
    };

    const normalizeState = (raw) => {
      const isLegacy = !!raw && !raw.meta;
      const needsGroups = !Array.isArray(raw?.groups) || raw.groups.length === 0;
      const groups = needsGroups
        ? DEFAULT_GROUPS.map(g => ({ ...g }))
        : raw.groups
            .filter(g => g && typeof g.id === 'string')
            .map(g => ({
              id: g.id,
              kind: GROUP_KINDS.includes(g.kind) ? g.kind : 'fixed',
              color: GROUP_COLORS.includes(g.color) ? g.color : 'gray',
              name: typeof g.name === 'string' && g.name.trim() ? g.name.trim() : null
            }));
      const state = {
        version: 4,
        startingCapital: typeof raw?.startingCapital === 'number' ? raw.startingCapital : 0,
        // The month whose start the starting capital describes; earlier months don't feed the balance.
        startingMonth: TIMELINE.some(x => timelineKey(x.yr, x.m) === raw?.startingMonth)
          ? raw.startingMonth
          : timelineKey(TIMELINE[0].yr, TIMELINE[0].m),
        brackets: {
          incomes: raw?.brackets?.incomes || [...DEFAULT_BRACKETS.incomes]
        },
        groups,
        targets: {},
        categories: {
          incomes: dedupe(raw?.categories?.incomes || INITIAL_CATEGORIES.incomes),
          expenses: dedupe(raw?.categories?.expenses || INITIAL_CATEGORIES.expenses)
        },
        meta: { incomes: {}, expenses: {} },
        notes: { incomes: {}, expenses: {} },
        ious: (raw?.ious || []).map(i => ({ ...i, type: i.type || 'borrowed' })),
        // Version 4: household members, single entries (receipts, imports), learned payee
        // rules for imports, savings goals, and which bank lines were already imported.
        members: {
          me: typeof raw?.members?.me === 'string' && raw.members.me.trim() ? raw.members.me.trim() : 'Mohammed',
          partner: typeof raw?.members?.partner === 'string' && raw.members.partner.trim() ? raw.members.partner.trim() : 'Mai'
        },
        tx: [],
        rules: raw?.rules && typeof raw.rules === 'object' ? { ...raw.rules } : {},
        goals: (Array.isArray(raw?.goals) ? raw.goals : [])
          .filter(g => g && typeof g.id === 'string' && typeof g.name === 'string')
          .map(g => ({
            id: g.id, name: g.name,
            target: typeof g.target === 'number' ? g.target : 0,
            saved: typeof g.saved === 'number' ? g.saved : 0,
            deadline: typeof g.deadline === 'string' ? g.deadline : null
          })),
        imported: Array.isArray(raw?.imported) ? raw.imported.filter(k => typeof k === 'string') : [],
        // Bank lines from an import that still wait for an item (sorted later from Today).
        // Own transfers whose other account you picked once at import ("To <your name>" -> Sparkasse).
        moveTo: raw?.moveTo && typeof raw.moveTo === 'object' ? Object.fromEntries(Object.entries(raw.moveTo).filter(([k, v]) => typeof v === 'string')) : {},
        inbox: Array.isArray(raw?.inbox) ? raw.inbox.filter(x => x && typeof x.id === 'string' && typeof x.date === 'string' && typeof x.amount === 'number') : [],
        // Change history: when which amount was changed, by whom (newest last).
        log: pruneDeletedFromLog((Array.isArray(raw?.log) ? raw.log : []).filter(e => e && typeof e.t === 'string' && typeof e.k === 'string'), Array.isArray(raw?.tx) ? raw.tx.filter(x => x && typeof x.id === 'string') : []).slice(-LOG_MAX),
        // Icon chosen per item name (by hand or by the AI); others are picked automatically.
        icons: Object.fromEntries(Object.entries(raw?.icons && typeof raw.icons === 'object' ? raw.icons : {})
          .map(([k, v]) => [k, validIcon(v)]).filter(([, v]) => v)),
        // Bank and cash accounts with the balance last checked (main = Revolut, gateway = Wise/Sparkasse).
        accounts: (Array.isArray(raw?.accounts) ? raw.accounts : [])
          .filter(a => a && typeof a.id === 'string' && typeof a.name === 'string')
          .map(a => ({
            id: a.id, name: a.name,
            kind: ['main', 'gateway', 'cash', 'savings'].includes(a.kind) ? a.kind : 'main',
            balance: typeof a.balance === 'number' ? a.balance : 0,
            updated: typeof a.updated === 'string' ? a.updated : null,
            // When the balance was typed in (ms): entries saved later that day still count.
            checkedAt: typeof a.checkedAt === 'number' ? a.checkedAt : null
          })),
        // Day the salary arrives (15–31). With it, the budget month runs from payday to the day before.
        payday: Number.isInteger(raw?.payday) && raw.payday >= 15 && raw.payday <= 31 ? raw.payday : null,
        name: typeof raw?.name === 'string' ? raw.name.slice(0, 60) : '',
        // Money health: which groups are wants, and the share of income to save first.
        health: {
          wants: raw?.health?.wants && typeof raw.health.wants === 'object' ? Object.fromEntries(Object.entries(raw.health.wants).map(([k, v]) => [k, !!v])) : {},
          savePct: typeof raw?.health?.savePct === 'number' && raw.health.savePct >= 0 && raw.health.savePct <= 80 ? Math.round(raw.health.savePct) : 0,
          // Months ('YYYY-MM') planned without saving, so the share above doesn't count there.
          savSkip: Array.isArray(raw?.health?.savSkip) ? raw.health.savSkip.filter(isYm) : [],
          // Emergency fund goal: months of core costs to keep (3 by default).
          efMonths: typeof raw?.health?.efMonths === 'number' && raw.health.efMonths >= 1 && raw.health.efMonths <= 12 ? Math.round(raw.health.efMonths * 2) / 2 : 3
        },
        // Things you'd like to buy: they wait 72 hours before you decide.
        // Money moved between your own accounts: never income or spending.
        transfers: (Array.isArray(raw?.transfers) ? raw.transfers : [])
          .filter(x => x && typeof x.id === 'string' && typeof x.amount === 'number' && typeof x.date === 'string')
          .map(x => ({ id: x.id, date: x.date, amount: x.amount, from: typeof x.from === 'string' ? x.from : '', to: typeof x.to === 'string' ? x.to : '',
            note: typeof x.note === 'string' ? x.note : '', moved: !!x.moved,
            ...(typeof x.txId === 'string' ? { txId: x.txId } : {}),
            // Imported moves: each side's balance moves only if the booking is newer than that account's last check.
            ...(typeof x.movedFrom === 'boolean' ? { movedFrom: x.movedFrom } : {}), ...(typeof x.movedTo === 'boolean' ? { movedTo: x.movedTo } : {}),
            ...(typeof x.importKey === 'string' ? { importKey: x.importKey } : {}) })),
        wishlist: (Array.isArray(raw?.wishlist) ? raw.wishlist : [])
          .filter(w => w && typeof w.id === 'string' && typeof w.name === 'string')
          .map(w => ({ id: w.id, name: w.name, amount: typeof w.amount === 'number' ? w.amount : 0,
            added: typeof w.added === 'string' ? w.added : new Date().toISOString(),
            status: ['wait', 'bought', 'skipped'].includes(w.status) ? w.status : 'wait', decided: typeof w.decided === 'string' ? w.decided : null })),
        values: {},
        whatIf: cleanWhatIf(raw?.whatIf)
      };

      const sourceMeta = (type, cat) => {
        if (!raw) return { oneTime: DEFAULT_ONE_TIME[cat] };
        if (isLegacy) {
          return {
            bracket: raw.categoryOverrides?.[cat],
            mode: raw.categoryModes?.[cat],
            oneTime: raw.categoryOneTime ? raw.categoryOneTime[cat] : DEFAULT_ONE_TIME[cat],
            payDay: raw.fixedPaymentDays?.[cat]
          };
        }
        return raw.meta?.[type]?.[cat] || {};
      };

      const legacyExpenseBrackets = DEFAULT_BRACKETS.expenses.map(b => b.id);
      const groupIds = groups.map(g => g.id);

      TYPES.forEach(type => {
        const valid = type === 'expenses' ? legacyExpenseBrackets : state.brackets[type].map(b => b.id);
        state.categories[type].forEach(cat => {
          const src = sourceMeta(type, cat);
          const auto = autoClassifyCategory(cat);

          let mode = (src.mode === 'fixed' || src.mode === 'variable') ? src.mode : null;
          if (!mode) {
            mode = type === 'expenses'
              ? auto.mode
              : (/side|sonstiges|other|savings|darlehen|loan/i.test(cat) ? 'variable' : 'fixed');
          }

          let bracket = valid.includes(src.bracket) ? src.bracket : null;
          if (!bracket) {
            const guess = type === 'expenses' ? auto.bracket : (mode === 'fixed' ? 'fixed_in' : 'variable_in');
            bracket = valid.includes(guess) ? guess : valid[0];
          }

          const oneTime = typeof src.oneTime === 'boolean' ? src.oneTime : (type === 'expenses' ? auto.isOneTime : false);
          const payDay = Number.isInteger(src.payDay) && src.payDay >= 1 && src.payDay <= 31 ? src.payDay : null;

          if (type === 'expenses') {
            let groupId = !needsGroups && groupIds.includes(src.bracket) ? src.bracket : null;
            if (!groupId) {
              const guess = legacyGroupFor(cat, { mode, oneTime, bracket: valid.includes(src.bracket) ? src.bracket : bracket });
              groupId = groupIds.includes(guess) ? guess : groupIds[0];
            }
            state.meta.expenses[cat] = { ...metaForGroup(groups, groupId, payDay, !needsGroups && src.once === true, !needsGroups && src.forNext === true), ...payFrom(src) };
            return;
          }
          // Income that arrives at the end of a month (e.g. salary on the 26th) and pays for the next one.
          state.meta[type][cat] = { bracket, mode, oneTime, payDay, forNext: src.forNext === true, ...payFrom(src) };
        });
      });

      if (isLegacy) {
        Object.entries(raw.categoryNotes || {}).forEach(([key, list]) => {
          const match = /^(\d{4})_([^_]+)_(.+)$/.exec(key);
          const notes = cleanNotes(list);
          if (!match || !notes.length) return;
          const [, yr, mo, cat] = match;
          const type = state.categories.expenses.includes(cat) ? 'expenses'
            : state.categories.incomes.includes(cat) ? 'incomes' : null;
          if (!type) return;
          if (!state.notes[type][cat]) state.notes[type][cat] = {};
          state.notes[type][cat][`${yr}_${mo}`] = notes;
        });
      } else if (raw) {
        TYPES.forEach(type => state.categories[type].forEach(cat => {
          Object.entries(raw.notes?.[type]?.[cat] || {}).forEach(([monthKey, list]) => {
            const notes = cleanNotes(list);
            if (!notes.length) return;
            if (!state.notes[type][cat]) state.notes[type][cat] = {};
            state.notes[type][cat][monthKey] = notes;
          });
        }));
      }

      YEARS.forEach(yr => {
        const y = String(yr);
        state.values[y] = { incomes: {}, expenses: {} };
        TYPES.forEach(type => state.categories[type].forEach(cat => {
          state.values[y][type][cat] = {};
          getMonthsForYear(yr).forEach(m => {
            const old = raw?.values?.[y]?.[type]?.[cat]?.[m];
            const node = emptyNode();
            if (typeof old === 'number') {
              node.budget = old;
              node.actual = old;
            } else if (old && typeof old === 'object') {
              node.budget = typeof old.budget === 'number' ? old.budget : (parseFloat(old.total) || 0);
              node.actual = typeof old.actual === 'number' ? old.actual : (parseFloat(old.total) || 0);
              // v1 filled asOfDate with the month length by default; only keep real manual values.
              if (typeof old.asOfDate === 'number' && old.asOfDate >= 1 && old.asOfDate < getDaysInMonth(yr, m)) {
                node.asOfDate = Math.round(old.asOfDate);
              }
              if (typeof old.receipts === 'number' && old.receipts > 0) node.receipts = Math.round(old.receipts);
            }
            state.values[y][type][cat][m] = node;
          });
        }));
      });

      groups.filter(g => g.kind === 'variable').forEach(g => {
        state.targets[g.id] = {};
        YEARS.forEach(yr => {
          const y = String(yr);
          state.targets[g.id][y] = {};
          getMonthsForYear(yr).forEach(m => {
            const old = raw?.targets?.[g.id]?.[y]?.[m];
            state.targets[g.id][y][m] = !needsGroups && typeof old === 'number' && old > 0 ? old : 0;
          });
        });
      });

      state.tx = (Array.isArray(raw?.tx) ? raw.tx : [])
        .filter(x => x && typeof x.id === 'string' && TYPES.includes(x.type) && typeof x.amount === 'number'
          && dateToMonth(x.date) && state.categories[x.type].includes(x.cat))
        .map(x => ({
          id: x.id, date: x.date, type: x.type, cat: x.cat, amount: x.amount,
          who: WHO.includes(x.who) ? x.who : null,
          note: typeof x.note === 'string' ? x.note : '',
          source: ['import', 'legacy', 'tick', 'loan'].includes(x.source) ? x.source : 'manual',
          account: typeof x.account === 'string' ? x.account : null,
          undated: !!x.undated,
          // Where it was bought (the shop), when the item is a kind of thing like "Groceries".
          ...(typeof x.payee === 'string' && x.payee.trim() ? { payee: x.payee.trim().slice(0, 60) } : {}),
          ...(typeof x.importKey === 'string' ? { importKey: x.importKey } : {}),
          // Confirmed in the check list (entries from shops that sell many kinds of things).
          ...(x.checked === true ? { checked: true } : {})
        }));

      // Engine 5: every real amount is an entry. Amounts typed straight into a month before
      // this became entries once ("from before", without a day when the item has no due day),
      // with ids that are the same on every device, so two phones migrating agree.
      if (raw?.engine !== 5) {
        const sums = {};
        state.tx.forEach(x => { const p = dateToMonth(x.date); if (p) { const k = `${x.type}|${x.cat}|${p.yr}|${p.m}`; sums[k] = (sums[k] || 0) + x.amount; } });
        const hash = (str) => { let h = 0; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
        TYPES.forEach(type => state.categories[type].forEach(cat => {
          const pd = state.meta[type]?.[cat]?.payDay;
          YEARS.forEach(yr => getMonthsForYear(yr).forEach(m => {
            const node = state.values[yr]?.[type]?.[cat]?.[m];
            if (!node) return;
            const rest = Math.round((node.actual - (sums[`${type}|${cat}|${yr}|${m}`] || 0)) * 100) / 100;
            if (rest <= 0.005) return;
            const days = getDaysInMonth(yr, m);
            const day = Number.isInteger(pd) ? Math.min(Math.max(pd, 1), days) : 1;
            state.tx.push({ id: `lg_${yr}_${m}_${type[0]}_${hash(cat)}`, date: `${yr}-${pad2(ALL_MONTHS.indexOf(m) + 1)}-${pad2(day)}`,
              type, cat, amount: rest, who: null, note: '', source: 'legacy', account: null, undated: !Number.isInteger(pd) });
          }));
        }));
      }
      state.engine = 5;

      // Clothes get their own group (once): add it unless one exists, and move clothing items into it.
      // Their entries follow them, so all past months are re-sorted too.
      if (!raw?.clothesV1 && !needsGroups) {
        let cg = state.groups.find(g => g.id === 'clothing') || state.groups.find(g => g.kind !== 'fixed' && CLOTHES_RE.test(g.name || ''));
        if (!cg) {
          cg = { id: 'clothing', kind: 'variable', color: 'indigo', name: null };
          const at = state.groups.findIndex(g => g.id === 'household');
          state.groups.splice(at >= 0 ? at + 1 : state.groups.length, 0, cg);
        }
        state.categories.expenses.forEach(cat => {
          const meta = state.meta.expenses[cat];
          const g = state.groups.find(x => x.id === meta?.bracket);
          if (!meta || meta.bracket === cg.id || (g && g.kind === 'fixed') || !isClothingItem(cat)) return;
          state.meta.expenses[cat] = cg.kind === 'variable'
            ? { ...metaForGroup(state.groups, cg.id, meta.payDay ?? null, false), once: false, oneTime: false }
            : metaForGroup(state.groups, cg.id, meta.payDay ?? null, !!meta.once);
        });
      }
      state.clothesV1 = true;

      // Moving to groups: the plans of variable items add up to their group's target.
      if (needsGroups) {
        state.categories.expenses.forEach(cat => {
          const gid = state.meta.expenses[cat].bracket;
          if (!state.targets[gid]) return;
          YEARS.forEach(yr => getMonthsForYear(yr).forEach(m => {
            const node = state.values[String(yr)].expenses[cat][m];
            state.targets[gid][String(yr)][m] += node.budget;
            node.budget = 0;
          }));
        });
      }

      // The range of months grows with time (see 00-calendar.js). Carry open-ended plans into months
      // added since the last save, and keep any saved year outside today's range untouched, so a
      // phone whose clock is behind can't drop months another phone already planned.
      if (raw?.values) {
        const savedEndYear = parseInt(raw.calendarEnd, 10);
        const prevEnd = savedEndYear > TIMELINE[TIMELINE.length - 1].yr ? LAST_TIMELINE_KEY // another device already looks further ahead
          : TIMELINE.some(x => timelineKey(x.yr, x.m) === raw.calendarEnd) ? raw.calendarEnd : OLD_LAST_KEY;
        extendOpenPlans(state, TIMELINE, TIMELINE.findIndex(x => timelineKey(x.yr, x.m) === prevEnd));
        fillSalaries(state, TIMELINE, TIMELINE.findIndex(x => x.yr === new Date().getFullYear() && x.m === ALL_MONTHS[new Date().getMonth()]));
        Object.keys(raw.values).filter(y => !YEARS.includes(+y)).forEach(y => { state.values[y] = raw.values[y]; });
        Object.keys(state.targets).forEach(gid => Object.keys(raw.targets?.[gid] || {})
          .filter(y => !YEARS.includes(+y)).forEach(y => { state.targets[gid][y] = raw.targets[gid][y]; }));
      }
      const savedEnd = typeof raw?.calendarEnd === 'string' && /^\d{4}\|/.test(raw.calendarEnd) ? raw.calendarEnd : null;
      // Remember the furthest end any device has seen, so the next one only extends what's new.
      state.calendarEnd = savedEnd && +savedEnd.slice(0, 4) > +LAST_TIMELINE_KEY.slice(0, 4) ? savedEnd : LAST_TIMELINE_KEY;
      // Planned spending (see 00-calendar.js): notes on top of the items, paid ones keep their entry.
      state.plans = (Array.isArray(raw?.plans) ? raw.plans : [])
        .filter(p => p && typeof p.id === 'string' && typeof p.cat === 'string' && typeof p.amount === 'number' && /^\d{4}-\d{2}$/.test(p.ym || ''))
        .map(p => ({ id: p.id, cat: p.cat, amount: round2(p.amount), ym: p.ym, note: typeof p.note === 'string' ? p.note.slice(0, 200) : '',
          account: typeof p.account === 'string' ? p.account : null, who: typeof p.who === 'string' ? p.who : null,
          paid: p.paid && typeof p.paid.txId === 'string' ? { txId: p.paid.txId, amount: +p.paid.amount || 0, date: String(p.paid.date || '') } : null }));
      state.plansV = raw ? (+raw.plansV || 0) : 1;
      if (!state.plansV) { const d = new Date(); migratePlans(state, ymAdd(ymOf(d.getFullYear(), ALL_MONTHS[d.getMonth()]), -3), (i) => 'pl' + Date.now().toString(36) + i); }
      state.plans = state.plans.filter(p => state.categories.expenses.includes(p.cat));
      // Money moves (once): loans, savings and deposits found by name stop counting as income or spending.
      if (raw && !raw.movesV1) {
        const loanItems = state.ious.flatMap(i => [i.repayCat, i.booked && i.booked.cat]).filter(c => typeof c === 'string');
        TYPES.forEach(type => state.categories[type].forEach(cat => {
          const m = state.meta[type][cat];
          if (!m || m.move) return;
          const guess = guessMove(cat, loanItems);
          if (guess) m.move = guess;
        }));
      }
      state.movesV1 = true;
      // Items made later with a savings name ("Savings", "Tagesgeld") counted as spending: marked once here,
      // new ones get it when they are made. "Counts as" in the item's settings still changes it.
      if (raw && !raw.savingsV1) TYPES.forEach(type => state.categories[type].forEach(cat => {
        const m = state.meta[type][cat];
        if (m && !m.move && isSavingsName(cat)) m.move = 'savings';
      }));
      state.savingsV1 = true;
      // Notes cleanup (once): entry notes lose old item names, shop names become payees, item-month bullets
      // move onto their entry or into the item's standing note. notesUndo keeps what was there (More → Tools).
      const nu = raw?.notesUndo;
      if (nu && typeof nu === 'object' && Array.isArray(nu.tx) && Array.isArray(nu.meta)) state.notesUndo = nu;
      // The limits as they were before a standard plan was applied (More → Standard plan → Restore).
      if (raw?.planBackup && typeof raw.planBackup === 'object' && raw.planBackup.targets && typeof raw.planBackup.targets === 'object') state.planBackup = raw.planBackup;
      if (raw?.notesKept) state.notesKept = true;
      if (raw && !raw.notesV1 && !raw.notesKept) {
        const plan = planNotesCleanup(state);
        if (plan.count > 0) applyNotesCleanup(state, plan, todayISO());
      }
      state.notesV1 = true;
      // Items were tidied into kinds of things (shops kept as payees on the entries).
      state.tidied = !!raw?.tidied;
      return state;
    };

    // ---- Phone Back button: closes the open window (or goes back to Overview) instead of leaving the app ----
    // While any layer is open, one extra history step sits on top. Back removes it: the top layer closes,
    // and the step is put back if more layers are still open. Closing the last layer another way (the X,
    // a tap outside) takes the step back out. All history changes go through sync(), which waits for our
    // own Back to finish first, so opening a window right after closing one can't lose its step.
    const backLayers = [];
    // Back steps are ours, not pages: don't let the browser jump the scroll position when one is removed.
    try { history.scrollRestoration = 'manual'; } catch (e) {}
    const backNav = { step: false, waiting: false };
    const syncBack = () => {
      if (backNav.waiting) return;
      const want = backLayers.length > 0;
      if (want && !backNav.step) { try { history.pushState({ layer: 1 }, ''); backNav.step = true; } catch (e) {} }
      else if (!want && backNav.step) { backNav.waiting = true; try { history.back(); } catch (e) { backNav.waiting = false; } }
    };
    window.addEventListener('popstate', () => {
      backNav.step = false;
      if (backNav.waiting) { backNav.waiting = false; syncBack(); return; }
      const top = backLayers.pop();
      if (top) top.close();
      syncBack();
    });
    const useBackClose = (active, onClose) => {
      const ref = useRef(onClose);
      ref.current = onClose;
      useEffect(() => {
        if (!active) return;
        const layer = { close: () => ref.current && ref.current() };
        backLayers.push(layer);
        syncBack();
        return () => {
          const i = backLayers.indexOf(layer);
          if (i >= 0) backLayers.splice(i, 1);
          syncBack();
        };
      }, [active]);
    };

    // Bottom sheets on phones can be dragged down by their top (or anywhere while scrolled to the top) to close.
    const useDragClose = (enabled, onClose) => {
      const sheet = useRef(null), back = useRef(null), drag = useRef(null);
      const phone = () => { try { return matchMedia('(max-width: 639px)').matches; } catch (e) { return false; } };
      const start = (e) => {
        drag.current = null;
        if (!enabled || !phone() || e.touches.length !== 1) return;
        const el = sheet.current;
        if (!el || e.target.closest('input, textarea, select, [data-nodrag]')) return;
        if (el.scrollTop > 2 && !e.target.closest('[data-handle]')) return;
        drag.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), dy: 0, on: false };
      };
      const move = (e) => {
        const d = drag.current, el = sheet.current;
        if (!d || !el) return;
        const dy = e.touches[0].clientY - d.y, dx = e.touches[0].clientX - d.x;
        if (!d.on) {
          if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) { drag.current = null; return; }
          if (dy < -4) { drag.current = null; return; }
          if (dy < 10) return;
          d.on = true; d.y += 10; el.style.transition = 'none';
        }
        d.dy = Math.max(0, e.touches[0].clientY - d.y);
        el.style.transform = `translateY(${d.dy}px)`;
        if (back.current) back.current.style.opacity = String(Math.max(0.3, 1 - d.dy / 500));
      };
      const end = () => {
        const d = drag.current, el = sheet.current;
        drag.current = null;
        if (!d || !d.on || !el) return;
        const fast = d.dy / Math.max(1, Date.now() - d.t) > 0.5;
        el.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)';
        if (back.current) back.current.style.transition = 'opacity .22s';
        if (d.dy > 110 || (fast && d.dy > 40)) {
          el.style.transform = 'translateY(105%)';
          if (back.current) back.current.style.opacity = '0';
          haptic('soft');
          setTimeout(onClose, 200);
        } else {
          el.style.transform = '';
          if (back.current) back.current.style.opacity = '';
        }
      };
      return { sheet, back, handlers: { onTouchStart: start, onTouchMove: move, onTouchEnd: end, onTouchCancel: end } };
    };

    // Pull down at the top of a page to refresh. indicator: ref to the round arrow (.ptr); onRefresh may be async.
    const usePullToRefresh = (indicator, onRefresh) => {
      const refreshRef = useRef(onRefresh);
      refreshRef.current = onRefresh;
      useEffect(() => {
        let st = null, busy = false;
        const el = () => indicator.current;
        const show = (dist, ready) => {
          const e = el(); if (!e) return;
          e.style.transition = 'none';
          e.style.transform = `translate(-50%, ${Math.min(dist, 90) - 50}px) rotate(${dist * 3}deg)`;
          e.style.opacity = String(Math.min(1, dist / 50));
          e.classList.toggle('ptr-ready', ready);
        };
        const hide = () => { const e = el(); if (!e) return; e.style.transition = 'transform .25s, opacity .25s'; e.style.transform = 'translate(-50%, -50px)'; e.style.opacity = '0'; e.classList.remove('ptr-ready', 'ptr-spin'); };
        const start = (e) => {
          st = null;
          if (busy || e.touches.length !== 1 || window.scrollY > 0) return;
          if (e.target.closest('[role=dialog], .backdrop-in, input, textarea, select, .overflow-y-auto, nav, header')) return;
          st = { y: e.touches[0].clientY, x: e.touches[0].clientX, dist: 0, ready: false, on: false };
        };
        const move = (e) => {
          if (!st) return;
          const dy = e.touches[0].clientY - st.y, dx = e.touches[0].clientX - st.x;
          if (!st.on) {
            if (Math.abs(dx) > Math.abs(dy) || dy < 0 || window.scrollY > 0) { st = null; return; }
            if (dy < 12) return;
            st.on = true;
          }
          st.dist = Math.max(0, (dy - 12) * 0.5);
          const ready = st.dist > 62;
          if (ready !== st.ready) { st.ready = ready; if (ready) haptic('soft'); }
          show(st.dist, ready);
        };
        const end = async () => {
          const s = st; st = null;
          if (!s || !s.on) return;
          if (!s.ready) { hide(); return; }
          busy = true;
          const e = el();
          if (e) { e.style.transition = 'transform .2s'; e.style.transform = 'translate(-50%, 24px)'; e.classList.add('ptr-spin'); }
          haptic('tick');
          try { await refreshRef.current(); } finally { busy = false; hide(); }
        };
        window.addEventListener('touchstart', start, { passive: true });
        window.addEventListener('touchmove', move, { passive: true });
        window.addEventListener('touchend', end);
        window.addEventListener('touchcancel', end);
        return () => {
          window.removeEventListener('touchstart', start); window.removeEventListener('touchmove', move);
          window.removeEventListener('touchend', end); window.removeEventListener('touchcancel', end);
        };
      }, []);
    };

    function Modal({ title, onClose, children, size = 'max-w-sm', titleClass = 'text-primary', inline = false, layer = 'z-[70]' }) {
      useBackClose(!inline, onClose);
      const dc = useDragClose(!inline, onClose);
      // The page behind an open sheet stays put (dragging the sheet down used to scroll the page too).
      useEffect(() => {
        if (inline) return;
        const root = document.documentElement;
        root.dataset.sheets = String((+root.dataset.sheets || 0) + 1);
        return () => { const n = (+root.dataset.sheets || 1) - 1; if (n > 0) root.dataset.sheets = String(n); else delete root.dataset.sheets; };
      }, [inline]);
      useEffect(() => {
        if (inline) return;
        // Esc closes only the top sheet (a date picker over Add must not close Add too).
        const onKey = (e) => {
          if (e.key !== 'Escape') return;
          const all = document.querySelectorAll('[role=dialog][aria-modal=true]');
          if (all.length && dc.sheet.current && all[all.length - 1] !== dc.sheet.current) return;
          onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [onClose, inline]);

      // Inline: the same content as a panel inside a page (Activity tab).
      if (inline) {
        return <section className="card p-4 space-y-3 text-small">{children}</section>;
      }
      // Portalled to <body>: a sheet opened from inside a screen (which slides with a transform) would
      // otherwise sit in that screen's layer, under the tab bar.
      return ReactDOM.createPortal(
        <div ref={dc.back} data-noswipe className={`backdrop-in fixed inset-0 bg-black/60 backdrop-blur-sm ${layer} flex items-end sm:items-center justify-center sm:p-4`}
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
          <div ref={dc.sheet} {...dc.handlers} role="dialog" aria-modal="true" className={`sheet-in bg-surface border border-subtle rounded-t-2xl sm:rounded-2xl ${size} w-full p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3 shadow-2xl text-small max-h-[92dvh] overflow-y-auto overscroll-contain`}>
            <div data-handle className="sm:hidden -mx-4 -mt-4 pt-2.5 pb-2 mb-0 flex justify-center cursor-grab"><span className="h-1.5 w-10 rounded-full bg-strong"></span></div>
            <div className="flex justify-between items-center gap-2 border-b border-subtle pb-2">
              <h3 className={`font-semibold flex items-center gap-1.5 ${titleClass}`}>{title}</h3>
              <button onClick={onClose} aria-label="Close" className="text-secondary hover:text-primary p-1">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            {children}
          </div>
        </div>,
        document.body
      );
    }

    // A short buzz on Android phones; iPhones ignore it. Named patterns feel different for different actions.
    const HAPTICS = { soft: 6, tick: 12, success: [10, 50, 16], delete: [16, 40, 30], warn: [30, 60, 30], error: [40, 50, 40, 50, 40], long: 22 };
    const haptic = (ms = 8) => {
      try { if (navigator.vibrate) navigator.vibrate(HAPTICS[ms] ?? ms); } catch (e) {}
    };

    // Counts smoothly to a new value instead of jumping.
    function AnimatedNumber({ value, format }) {
      const [shown, setShown] = useState(value);
      const fromRef = useRef(value);
      useEffect(() => {
        const reduce = document.documentElement.dataset.motion === 'off';
        const from = fromRef.current;
        if (typeof value !== 'number' || typeof from !== 'number' || reduce || from === value) {
          fromRef.current = value; setShown(value); return;
        }
        let raf; const t0 = performance.now(); const D = 480;
        const step = (now) => {
          const k = Math.min(1, (now - t0) / D); const e = 1 - Math.pow(1 - k, 3);
          const v = from + (value - from) * e; fromRef.current = v; setShown(v);
          if (k < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
        return () => cancelAnimationFrame(raf);
      }, [value]);
      return <>{format(shown)}</>;
    }

