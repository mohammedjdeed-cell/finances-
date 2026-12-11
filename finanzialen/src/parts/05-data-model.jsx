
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
    const payFrom = (src) => ({ ...(typeof src.payAccount === 'string' && src.payAccount ? { payAccount: src.payAccount } : {}),
      ...(['me', 'partner', 'joint'].includes(src.payWho) ? { payWho: src.payWho } : {}) });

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
        // Change history: when which amount was changed, by whom (newest last).
        log: (Array.isArray(raw?.log) ? raw.log : []).filter(e => e && typeof e.t === 'string' && typeof e.k === 'string').slice(-LOG_MAX),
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
            updated: typeof a.updated === 'string' ? a.updated : null
          })),
        // Day the salary arrives (15–31). With it, the budget month runs from payday to the day before.
        payday: Number.isInteger(raw?.payday) && raw.payday >= 15 && raw.payday <= 31 ? raw.payday : null,
        name: typeof raw?.name === 'string' ? raw.name.slice(0, 60) : '',
        // Money health: which groups are wants, and the share of income to save first.
        health: {
          wants: raw?.health?.wants && typeof raw.health.wants === 'object' ? Object.fromEntries(Object.entries(raw.health.wants).map(([k, v]) => [k, !!v])) : {},
          savePct: typeof raw?.health?.savePct === 'number' && raw.health.savePct >= 0 && raw.health.savePct <= 80 ? raw.health.savePct : 0
        },
        // Things you'd like to buy: they wait 72 hours before you decide.
        // Money moved between your own accounts: never income or spending.
        transfers: (Array.isArray(raw?.transfers) ? raw.transfers : [])
          .filter(x => x && typeof x.id === 'string' && typeof x.amount === 'number' && typeof x.date === 'string')
          .map(x => ({ id: x.id, date: x.date, amount: x.amount, from: typeof x.from === 'string' ? x.from : '', to: typeof x.to === 'string' ? x.to : '',
            note: typeof x.note === 'string' ? x.note : '', moved: !!x.moved })),
        wishlist: (Array.isArray(raw?.wishlist) ? raw.wishlist : [])
          .filter(w => w && typeof w.id === 'string' && typeof w.name === 'string')
          .map(w => ({ id: w.id, name: w.name, amount: typeof w.amount === 'number' ? w.amount : 0,
            added: typeof w.added === 'string' ? w.added : new Date().toISOString(),
            status: ['wait', 'bought', 'skipped'].includes(w.status) ? w.status : 'wait', decided: typeof w.decided === 'string' ? w.decided : null })),
        values: {}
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
          undated: !!x.undated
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
        Object.keys(raw.values).filter(y => !YEARS.includes(+y)).forEach(y => { state.values[y] = raw.values[y]; });
        Object.keys(state.targets).forEach(gid => Object.keys(raw.targets?.[gid] || {})
          .filter(y => !YEARS.includes(+y)).forEach(y => { state.targets[gid][y] = raw.targets[gid][y]; }));
      }
      const savedEnd = typeof raw?.calendarEnd === 'string' && /^\d{4}\|/.test(raw.calendarEnd) ? raw.calendarEnd : null;
      // Remember the furthest end any device has seen, so the next one only extends what's new.
      state.calendarEnd = savedEnd && +savedEnd.slice(0, 4) > +LAST_TIMELINE_KEY.slice(0, 4) ? savedEnd : LAST_TIMELINE_KEY;
      return state;
    };

    function Modal({ title, onClose, children, size = 'max-w-sm', titleClass = 'text-primary', inline = false }) {
      useEffect(() => {
        if (inline) return;
        const onKey = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [onClose, inline]);

      // Inline: the same content as a panel inside a page (Activity tab).
      if (inline) {
        return <section className="rounded-2xl border border-subtle bg-surface p-4 space-y-3 text-xs">{children}</section>;
      }
      return (
        <div className="backdrop-in fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-end sm:items-center justify-center sm:p-4"
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
          <div role="dialog" aria-modal="true" className={`sheet-in bg-surface border border-subtle rounded-t-2xl sm:rounded-2xl ${size} w-full p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3 shadow-2xl text-xs max-h-[92vh] overflow-y-auto`}>
            <div className="sm:hidden mx-auto -mt-1 mb-1 h-1 w-10 rounded-full bg-subtle"></div>
            <div className="flex justify-between items-center gap-2 border-b border-subtle pb-2">
              <h3 className={`font-semibold flex items-center gap-1.5 ${titleClass}`}>{title}</h3>
              <button onClick={onClose} aria-label="Close" className="text-secondary hover:text-primary p-1">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            {children}
          </div>
        </div>
      );
    }

    // A short buzz on Android phones; iPhones ignore it.
    const haptic = (ms = 8) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };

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

