    const MONTH_NAMES = {
      de: { Jan: "Jan", Feb: "Feb", Mrz: "Mär", Apr: "Apr", Mai: "Mai", Jun: "Jun", Jul: "Jul", Aug: "Aug", Sep: "Sep", Okt: "Okt", Nov: "Nov", Dez: "Dez" },
      en: { Jan: "Jan", Feb: "Feb", Mrz: "Mar", Apr: "Apr", Mai: "May", Jun: "Jun", Jul: "Jul", Aug: "Aug", Sep: "Sep", Okt: "Oct", Nov: "Nov", Dez: "Dec" },
      // Levantine month names, as used at home.
      ar: { Jan: "كانون الثاني", Feb: "شباط", Mrz: "آذار", Apr: "نيسان", Mai: "أيار", Jun: "حزيران", Jul: "تموز", Aug: "آب", Sep: "أيلول", Okt: "تشرين الأول", Nov: "تشرين الثاني", Dez: "كانون الأول" }
    };

    const formatMonth = (mKey, lang) => MONTH_NAMES[lang]?.[mKey] || MONTH_NAMES['en']?.[mKey] || mKey;

    const getCurrentInitialDate = () => {
      const now = new Date();
      const currentMonthKey = ALL_MONTHS[now.getMonth()];
      const targetYear = YEARS.includes(now.getFullYear()) ? now.getFullYear() : YEARS[0];
      const validMonths = getMonthsForYear(targetYear);
      const targetMonth = validMonths.includes(currentMonthKey) ? currentMonthKey : validMonths[0];
      return { year: targetYear, month: targetMonth };
    };

    const getDaysInMonth = (year, monthStr) => {
      const mIdx = ALL_MONTHS.indexOf(monthStr);
      return new Date(year, (mIdx === -1 ? 5 : mIdx) + 1, 0).getDate();
    };

    const monthStatus = (yr, m) => {
      const now = new Date();
      const a = yr * 12 + ALL_MONTHS.indexOf(m);
      const b = now.getFullYear() * 12 + now.getMonth();
      return a < b ? 'past' : a === b ? 'current' : 'future';
    };

    // The three rules behind every expected number in the app:
    //   income            → the received amount if entered, otherwise the plan
    //   fixed / one-time  → the paid amount if entered, otherwise the plan
    //   variable group    → the group's target, or what was spent if that's already more;
    //                       once the month is over, only what was actually spent
    const expectedIncome = (node) => node.actual > 0 ? node.actual : node.budget;
    const knownAmount = (node) => node.actual > 0 ? node.actual : node.budget;
    // Where the household stands in a month, in one place: every screen reads these, so they can't disagree.
    // `later` = entries booked for days after today (not in the bank yet).
    // realIn / realOut leave money moves out (savings, loans, deposits); `moves` is their net effect on the balance,
    // split into savings (movesSav) and the rest (movesOther).
    const monthFigures = (row, later = { inn: 0, out: 0 }) => {
      if (!row || row.startBal == null) return null;
      const r2 = (v) => Math.round(v * 100) / 100;
      const inSoFar = r2(row.actualIn - later.inn), outSoFar = r2(row.actualEx - later.out);
      const movedIn = r2((row.moveInActual || 0) - (later.moveIn || 0)), movedOut = r2((row.moveOutActual || 0) - (later.moveOut || 0));
      const saved = r2((row.savMoveActual || 0) - (later.savMove || 0));
      return {
        start: row.startBal, inSoFar, outSoFar,
        realIn: r2(inSoFar - movedIn), realOut: r2(outSoFar - movedOut), moves: r2(movedIn - movedOut), movesSav: saved, movesOther: r2(movedIn - movedOut - saved),
        now: r2(row.startBal + inSoFar - outSoFar),
        stillIn: r2(Math.max(0, row.projectedIn - inSoFar)),
        stillOut: r2(Math.max(0, row.projectedEx - outSoFar)),
        monthEnd: row.endProjectedBalance
      };
    };
    // When an entry was saved, read from its id ('tx' + Date.now() in base 36); null when the id doesn't say.
    const txCreatedAt = (id) => {
      const m = /^tx([0-9a-z]{8})/.exec(id || '');
      const ms = m ? parseInt(m[1], 36) : NaN;
      return ms > 1.5e12 && ms < 4e12 ? ms : null;
    };
    // A category card lists what was bought, not its items: newest first (same day: the one typed in
    // last first), one section per day, entries without a day at the end. Long lists show the newest
    // PURCHASES_SHOW and say how many more there are; up to PURCHASES_ALL they show whole (hiding one
    // or two rows behind a button saves nothing). Day totals always count the whole day.
    const PURCHASES_SHOW = 6, PURCHASES_ALL = 8;
    const byNewest = (a, b) => (!!a.undated - !!b.undated) || (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)
      || (txCreatedAt(b.id) || 0) - (txCreatedAt(a.id) || 0);
    const purchaseDays = (entries, expanded = false) => {
      const all = (entries || []).slice().sort(byNewest);
      const show = expanded || all.length <= PURCHASES_ALL ? all.length : PURCHASES_SHOW;
      const totals = {}, counts = {};
      all.forEach(x => { const k = x.undated ? '' : x.date; totals[k] = Math.round(((totals[k] || 0) + x.amount) * 100) / 100; counts[k] = (counts[k] || 0) + 1; });
      const days = [];
      all.slice(0, show).forEach(x => {
        const k = x.undated ? '' : x.date;
        let d = days[days.length - 1];
        if (!d || d.key !== k) days.push(d = { key: k, items: [], total: totals[k], n: counts[k] });
        d.items.push(x);
      });
      return { days, count: all.length, hidden: all.length - show };
    };
    // What a category's purchases add up to per item, biggest first: [[item, total, count], ...].
    const itemTotals = (entries) => {
      const by = {};
      (entries || []).forEach(x => { const e = by[x.cat] || (by[x.cat] = [x.cat, 0, 0]); e[1] = Math.round((e[1] + x.amount) * 100) / 100; e[2]++; });
      return Object.values(by).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    };
    // An account's balance right now: the real balance last typed in, plus every entry booked to this
    // account since then (income adds, spending takes off). Entries count from the day after the check,
    // or the same day when saved after it, and only once their day has come. Entries made by a transfer
    // between your own accounts are left out: the transfer already moved the balance.
    const accountLive = (a, tx, transfers, today) => {
      const base = typeof a.balance === 'number' ? a.balance : 0;
      // A savings account starts at 0 and grows by transfers, so what is paid from it or booked to it (interest)
      // counts even before its balance was ever typed in.
      if (!a.updated && a.kind !== 'savings') return { balance: base, since: [], delta: 0 };
      const fromTransfer = new Set((transfers || []).map(x => x.txId).filter(Boolean));
      const counts = (x) => {
        if (x.account !== a.id || x.date > today || (a.updated && x.date < a.updated) || fromTransfer.has(x.id)) return false;
        if (!a.updated || x.date > a.updated) return true;
        const at = txCreatedAt(x.id);
        return !!(a.checkedAt && at && at > a.checkedAt);
      };
      const since = (tx || []).filter(counts);
      const delta = Math.round(since.reduce((s, x) => s + (x.type === 'incomes' ? x.amount : -x.amount), 0) * 100) / 100;
      return { balance: Math.round((base + delta) * 100) / 100, since, delta };
    };
    // Money moves: money that changes hands but is neither earned nor spent. A loan (borrowed, lent,
    // paid back), money taken from or put into savings, and a rent deposit you get back one day.
    // They still move the balance, but they never count as income or spending.
    const MOVE_KINDS = ['loan', 'savings', 'deposit'];
    const MOVE_SAVINGS_RE = /saving|spar(?!kasse)|ersparnis|ادخار|توفير/i;
    const MOVE_LOAN_RE = /loan|darlehen|verliehen|geliehen|lent to|borrow|rückzahlung|repayment|دين|سداد|إقراض|قرض/i;
    const MOVE_DEPOSIT_RE = /kaution|deposit|تأمين/i;
    // Names that can only mean putting money aside ("Spar" alone is also a supermarket): a new item called
    // like this is a savings item from the start.
    const SAVINGS_NAME_RE = /\bsavings?\b|\bsparen\b|spar(konto|buch|plan|tasche|schwein|rate)|ersparnis|r[üu]cklage|tagesgeld|ادخار|توفير|مدخرات/i;
    const isSavingsName = (name) => SAVINGS_NAME_RE.test(name || '');
    // Goals that are the emergency fund itself; money set aside for any other goal isn't free for emergencies.
    const EMERGENCY_GOAL_RE = /emergency|safety net|notgroschen|notfall|طوارئ/i;
    const heldForGoals = (goals, total) => Math.min(Math.max(0, total), (goals || []).filter(g => !EMERGENCY_GOAL_RE.test(g.name || '')).reduce((a, g) => a + (g.saved || 0), 0));
    // The transfer an entry belongs to (moving money into savings also books a savings entry), or null.
    const transferOfTx = (transfers, txId) => (transfers || []).find(x => x.txId && x.txId === txId) || null;
    // Was this booked after the account's balance was last typed in? Then the typed balance doesn't have it yet.
    const isAfterCheck = (a, x) => {
      if (!a || !a.updated || x.date > a.updated) return !!a;
      const at = txCreatedAt(x.id);
      return x.date === a.updated && !!(a.checkedAt && at && at > a.checkedAt);
    };
    // Turns an entry booked on a savings item ("Savings −€500") into a real transfer between two accounts, so
    // the savings account gets the money too. An expense goes into savings, an income comes out of it. Each
    // balance moves only if it was typed in before the entry; the entry's own account already counts it live.
    const linkSavingsEntry = (d, txId, savId, trId, today) => {
      const x = d.tx.find(o => o.id === txId), sav = d.accounts.find(a => a.id === savId);
      if (!x || !sav || x.account === savId || transferOfTx(d.transfers, txId)) return false;
      const r2 = (v) => Math.round(v * 100) / 100, into = x.type === 'expenses';
      const other = d.accounts.find(a => a.id === x.account) || null;
      const otherMoves = !!other && accountLive(other, d.tx, d.transfers, today).since.some(o => o.id === x.id);
      const savMoves = isAfterCheck(sav, x);
      if (otherMoves) other.balance = r2((other.balance || 0) + (into ? -x.amount : x.amount));
      if (savMoves) sav.balance = r2((sav.balance || 0) + (into ? x.amount : -x.amount));
      d.transfers.push({ id: trId, date: x.date, amount: x.amount, from: into ? (other ? other.id : '') : savId, to: into ? savId : (other ? other.id : ''),
        note: x.note || '', moved: otherMoves && savMoves, movedFrom: into ? otherMoves : savMoves, movedTo: into ? savMoves : otherMoves, txId: x.id });
      return true;
    };
    // Changing the entry of a transfer changes the transfer: same amount and day, and both balances follow.
    const syncTransfer = (d, tr, amount, date) => {
      const r2 = (v) => Math.round(v * 100) / 100, diff = amount - tr.amount;
      const from = d.accounts.find(a => a.id === tr.from), to = d.accounts.find(a => a.id === tr.to);
      if (from && (tr.movedFrom ?? tr.moved)) from.balance = r2((from.balance || 0) - diff);
      if (to && (tr.movedTo ?? tr.moved)) to.balance = r2((to.balance || 0) + diff);
      tr.amount = amount; tr.date = date;
    };
    // Savings progress, from the savings accounts themselves: what went in and out (transfers from or to an
    // everyday account, and entries booked straight to a savings account, like interest), per month, and the
    // balance at each month's end worked back from today's. `total` is today's savings balance.
    const savingsProgress = ({ accounts, transfers, tx, total, today, months = 12 }) => {
      const r2 = (v) => Math.round(v * 100) / 100;
      const sav = new Set((accounts || []).filter(a => a.kind === 'savings').map(a => a.id));
      const linked = new Set((transfers || []).map(x => x.txId).filter(Boolean));
      const moves = [
        ...(transfers || []).filter(x => sav.has(x.from) !== sav.has(x.to))
          .map(x => ({ id: x.id, trId: x.id, date: x.date, amount: sav.has(x.to) ? x.amount : -x.amount, from: x.from, to: x.to, note: x.note || '', moved: !!x.moved })),
        ...(tx || []).filter(x => sav.has(x.account) && !linked.has(x.id))
          .map(x => ({ id: x.id, txId: x.id, date: x.date, amount: x.type === 'incomes' ? x.amount : -x.amount, cat: x.cat, account: x.account, note: x.note || '' }))
      ].filter(x => x.date <= today || x.moved).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
      const ymNow = today.slice(0, 7);
      const net = {};
      // A transfer dated later already moved the balances, so it counts in this month.
      moves.forEach(x => { const ym = x.date > today ? ymNow : x.date.slice(0, 7); net[ym] = r2((net[ym] || 0) + x.amount); });
      const first = moves.length ? moves[moves.length - 1].date.slice(0, 7) : ymNow;
      // From the month before the first move (what was there already), at most `months` back.
      const back = [];
      let bal = r2(total);
      for (let ym = ymNow, i = 0; i < months; i++, ym = ymAdd(ym, -1)) {
        back.push({ ym, net: net[ym] || 0, balance: bal });
        if (ym < first) break;
        bal = r2(bal - (net[ym] || 0));
      }
      const rows = back.reverse();
      // The usual pace: the average of the last 3 finished months since the first move.
      const done = [1, 2, 3].map(i => ymAdd(ymNow, -i)).filter(ym => ym >= first);
      const pace = done.length ? r2(done.reduce((a, ym) => a + (net[ym] || 0), 0) / done.length) : null;
      return { moves, rows, thisMonth: net[ymNow] || 0, pace };
    };
    // Plans the savings of the months in `yms` ('YYYY-MM') on the savings item `cat`: the month's total becomes `amount`.
    // Other savings items keep their share when it fits. 0 means nothing that month, even with a "save first" share set.
    const planSavings = (d, cat, yms, amount) => {
      const items = d.categories.expenses.filter(c => c !== cat && (d.meta.expenses[c] || {}).move === 'savings');
      const skip = new Set(d.health.savSkip || []);
      yms.forEach(ym => {
        const yr = +ym.slice(0, 4), m = ALL_MONTHS[+ym.slice(5) - 1];
        const at = (c) => d.values[yr]?.expenses?.[c]?.[m];
        const byCat = d.values[yr].expenses[cat] || (d.values[yr].expenses[cat] = {});
        const node = byCat[m] || (byCat[m] = { budget: 0, actual: 0 });
        const rest = round2(items.reduce((a, c) => a + (at(c) ? at(c).budget || 0 : 0), 0));
        if (rest > amount) items.forEach(c => { if (at(c)) at(c).budget = 0; });
        node.budget = round2(rest > amount ? amount : amount - rest);
        if (amount > 0) skip.delete(ym); else if (d.health.savePct > 0) skip.add(ym);
      });
      d.health.savSkip = [...skip].sort();
    };
    // A first guess from the item's name (and loans booked from the IOU list); the item's settings can change it.
    const guessMove = (cat, loanItems = []) => {
      if (loanItems.includes(cat) || MOVE_LOAN_RE.test(cat)) return 'loan';
      if (MOVE_SAVINGS_RE.test(cat)) return 'savings';
      if (MOVE_DEPOSIT_RE.test(cat)) return 'deposit';
      return null;
    };
    // Tidy up items: one item per kind of thing bought, and the shop kept on each entry as its payee.
    // First rule that matches wins (so "christmas markt" is fun, not food, and DM is care, not groceries).
    // group: where a new target item goes (made when missing). generic: a name that is a kind of thing,
    // not a shop, so it doesn't become a payee.
    const TIDY_TARGETS = [
      { key: 'entertainment', group: 'leisure', re: /christmas|weihnacht|kino|cinema|unterhaltung|entertain|konzert|concert|freizeit|ترفيه/i },
      { key: 'eatingOut', group: 'leisure', re: /essen im|eating out|restaurant|caf[eé](?![a-z])|imbiss|burger|pizza|d[öo]ner|lieferando|wolt|mcdonald|\bkfc\b|bistro|مطعم/i },
      { key: 'gifts', group: 'leisure', re: /geschenk|gift|toys|spielzeug|smyths|هدي/i },
      { key: 'familySupport', group: 'family', re: /syria|syrien|family|familie|eltern|parents|سوريا|أهل/i },
      { key: 'care', group: 'personal', re: /\bdm\b|rossmann|drogerie|apothe|pharm|gesundheit|health|beauty|kosmetik|medical|medizin|\barzt|iud|intrauterine|friseur|barber|صحة|صيدلية/i },
      { key: 'clothes', group: 'clothing', re: /kleid|cloth|klamott|schuh|shoe|jacke|jeans|new\s*yorker|c\s*&\s*a\b|deichmann|jack\s*&\s*jones|h\s*&\s*m\b|primark|zara|\bkik\b|takko|zalando|ملابس/i },
      { key: 'furniture', group: 'household', re: /furniture|m[öo]bel|jysk|ikea|\bpoco\b|sofa|matratze|أثاث/i },
      { key: 'homeElectronics', group: 'household', re: /electronic|elektro|media\s*markt|saturn|conrad/i },
      { key: 'householdItems', group: 'household', re: /\baction\b|\btedi\b|\bkodi\b|kitchen|k[üu]che|amazon|haushalt|household|hausrat|personal items|woolworth|tk\s*maxx|\bdeko/i },
      { key: 'groceries', group: 'groceries', re: /lebensmittel|grocer|\bfood|b[äa]cker|bakery|butcher|metzger|fleisch|asia|markt|\bmate\b|netto|\blidl|edeka|\baldi\b(?!\s*talk)|\brewe|kaufland|penny|obst|gem[üu]se|supermar|خضار|بقال/i }
    ];
    const TIDY_GENERIC_RE = /lebensmittel|kleidung|geschenk|unterhaltung|gesundheit|electronic|furniture|items|essen im|sending|family|familie|christmas|weihnacht/i;
    const tidyTargetFor = (cat) => TIDY_TARGETS.find(x => x.re.test(cat)) || null;
    const variableExpected = (spent, target, yr, m) =>
      monthStatus(yr, m) === 'past' ? spent : Math.max(spent, target);

    // Expense groups. Every expense item belongs to one group and behaves like it:
    // fixed and one-time items have a planned amount you tick off as paid; variable
    // items collect receipts, and their group carries one monthly target.
    const GROUP_KINDS = ['fixed', 'variable', 'oneoff'];
    // Semantic colours for charts, SVG and inline styles (where Tailwind classes can't reach).
    // Same values as the CSS variables in styles/tw.css: change both together.
    const COLOR = {
      income: '#10b981', expense: '#ef4444', warning: '#f59e0b', accent: '#3b82f6',
      wants: '#ec4899', muted: '#64748b', faint: '#94a3b8',
      axisLight: '#787774', axisDark: '#9b9a97'
    };
    const GROUP_HEX = {
      blue: '#2383e2', teal: '#0f7b6c', purple: '#8a5cb5', brown: '#9f6b53',
      amber: '#cb912f', orange: '#d9730d', pink: '#c14c8a', indigo: '#5b5bd6', gray: '#787774'
    };
    const GROUP_COLORS = Object.keys(GROUP_HEX);
    const DEFAULT_GROUPS = [
      { id: 'housing', kind: 'fixed', color: 'blue', name: null },
      { id: 'bills', kind: 'fixed', color: 'teal', name: null },
      { id: 'subs', kind: 'fixed', color: 'purple', name: null },
      { id: 'insurance', kind: 'fixed', color: 'brown', name: null },
      { id: 'groceries', kind: 'variable', color: 'amber', name: null },
      { id: 'household', kind: 'variable', color: 'orange', name: null },
      { id: 'clothing', kind: 'variable', color: 'indigo', name: null },
      { id: 'leisure', kind: 'variable', color: 'pink', name: null },
      { id: 'oneoff', kind: 'oneoff', color: 'gray', name: null }
    ];
    // An item's mode follows its group's kind. It is one-time when its group is a
    // one-time group or when the item itself was created as a single payment ("once").
    const metaForGroup = (groups, groupId, payDay = null, once = false, forNext = false) => {
      const g = groups.find(x => x.id === groupId) || groups[0];
      const oneTime = g.kind === 'oneoff' || !!once;
      return {
        bracket: g.id,
        mode: g.kind === 'variable' ? 'variable' : 'fixed',
        oneTime,
        once: !!once,
        payDay,
        // Paid at month-end from the salary that just arrived, so it belongs to the next month.
        // Only for items with a known amount; receipts in variable groups stay where they happen.
        forNext: !!forNext && (g.kind !== 'variable' || oneTime)
      };
    };

    // One-tap suggestions shown inside the built-in variable groups.
    const STORE_SUGGESTIONS = {
      groceries: ['Netto', 'Edeka', 'Lidl', 'Aldi', 'Rewe', 'Kaufland', 'Türkischer Markt', 'DM', 'Rossmann', 'Apotheke'],
      household: ['IKEA', 'Action', 'Amazon', 'TEDi'],
      clothing: ['Primark', 'H&M', 'C&A', 'Zara', 'Deichmann', 'KiK', 'Takko'],
      leisure: ['Restaurant', 'Café', 'Kino', 'Geschenke']
    };
    const REPEAT_OPTIONS = [1, 2, 3, 6, 12];

    // Where an item from before groups existed belongs, judged by its name and old settings.
    const legacyGroupFor = (cat, meta) => {
      const p = cat.toLowerCase();
      const has = (...keys) => keys.some(k => p.includes(k));
      if (meta.oneTime) return 'oneoff';
      if (has('netflix', 'spotify', 'prime', 'abo', 'subscription', 'youtube', 'disney', 'apple', 'amazon', 'google', 'claude', 'icloud', 'chatgpt')) return 'subs';
      if (meta.mode === 'fixed') {
        if (has('miete', 'rent', 'wohn', 'nebenkosten')) return 'housing';
        if (has('versicherung', 'insurance', 'care concept', 'schule', 'school', 'kurs')) return 'insurance';
        if (has('strom', 'gas', 'heiz', 'wasser', 'internet', 'wlan', 'handy', 'o2', 'vodafone', 'telekom', 'rundfunk', 'mobil', 'telefon', 'ticket', 'transport', 'bank')) return 'bills';
        if (meta.bracket === 'housing') return 'housing';
        if (meta.bracket === 'professional') return 'insurance';
        return 'bills';
      }
      if (has('versicherung', 'insurance', 'care concept', 'schule', 'school')) return 'insurance';
      if (has('restaurant', 'cafe', 'café', 'unterhaltung', 'freizeit', 'leisure', 'geschenk', 'gift', 'kino')) return 'leisure';
      if (has('hausrat', 'haushalt', 'household', 'möbel', 'kleidung', 'clothes', 'ikea', 'transport', 'ticket', 'tank')) return 'household';
      if (has('lebensmittel', 'food', 'grocer', 'supermarkt', 'netto', 'edeka', 'rewe', 'lidl', 'aldi', 'dm', 'rossmann', 'bäcker', 'gesundheit', 'health', 'apotheke', 'arzt', 'drogerie')) return 'groceries';
      if (has('prüfung', 'exam', 'b2', 'fsp')) return 'oneoff';
      if (meta.bracket === 'leisure') return 'leisure';
      if (meta.bracket === 'living') return 'groceries';
      return 'household';
    };

    const BRACKET_PALETTES = {
      housing: { tag: 'bg-accent/10 text-blue-600 dark:text-blue-400' },
      subscriptions: { tag: 'bg-purple-500/10 text-purple-600 dark:text-purple-400' },
      living: { tag: 'bg-warning/15 text-warning-ink' },
      professional: { tag: 'bg-income/10 text-teal-700 dark:text-teal-400' },
      leisure: { tag: 'bg-pink-500/10 text-pink-600 dark:text-pink-400' },
      other: { tag: 'bg-stone-500/15 text-stone-600 dark:text-stone-300' },
      fixed_in: { tag: 'bg-income/10 text-emerald-700 dark:text-emerald-400' },
      variable_in: { tag: 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-400' },
      g_fixed: { tag: 'bg-accent/10 text-blue-600 dark:text-blue-400' },
      g_flex: { tag: 'bg-warning/15 text-warning-ink' }
    };

    const getPalette = (bracketId) => BRACKET_PALETTES[bracketId] || BRACKET_PALETTES.other;

    const DEFAULT_BRACKETS = {
      expenses: [
        { id: 'housing', color: '#2383e2', icon: 'fa-house' },
        { id: 'subscriptions', color: '#6940a5', icon: 'fa-ticket' },
        { id: 'living', color: '#dfab01', icon: 'fa-basket-shopping' },
        { id: 'professional', color: '#0f7b6c', icon: 'fa-graduation-cap' },
        { id: 'leisure', color: '#e03e3e', icon: 'fa-champagne-glasses' },
        { id: 'other', color: '#787774', icon: 'fa-box-archive' }
      ],
      incomes: [
        { id: 'fixed_in', color: '#0f7b6c', icon: 'fa-building-columns' },
        { id: 'variable_in', color: '#2383e2', icon: 'fa-coins' }
      ]
    };

    const INITIAL_CATEGORIES = {
      incomes: ["Mohammed Sperrkonto", "Mai Sperrkonto", "Side Income", "Darlehen Schwester (Eingang)", "Sonstiges"],
      expenses: [
        "Miete", "Kaution", "Lebensmittel 🍞", "Hausrat 🛋️", "Strom ⚡", "Gas & Heizung",
        "Unterhaltung 🎊", "Restaurant & Cafe 🍔", "Geschenke", "Gesundheit ❤️",
        "B2 Prüfung", "Versicherung Care Concept", "Kleidung", "Rundfunkbeitrag", "Internet & Handy",
        "Transport & Tickets", "Bankgebühren", "Swan Schule", "FSP Prüfung",
        "Möbel Vormieter", "Rückzahlung Schwester", "Sonstiges"
      ]
    };

    // A new household starts with neutral items and names, ready to be renamed.
    const FRESH_CATEGORIES = {
      incomes: ["Gehalt", "Sonstiges"],
      expenses: ["Miete", "Strom ⚡", "Internet & Handy", "Rundfunkbeitrag", "Lebensmittel 🍞", "Hausrat 🛋️",
        "Restaurant & Cafe 🍔", "Transport & Tickets", "Kleidung", "Geschenke", "Sonstiges"]
    };
    // Names a household starts with (they can be changed in Settings).
    const HOUSEHOLD_PRESETS = {
      household_2: { name: "Miea's Household", members: { me: 'Sawsan', partner: 'Rabee' } }
    };
    const freshHousehold = () => normalizeState({
      categories: FRESH_CATEGORIES,
      members: HOUSEHOLD_PRESETS[activeHousehold]?.members || { me: 'Ich', partner: 'Partner' },
      name: HOUSEHOLD_PRESETS[activeHousehold]?.name || ''
    });

    const DEFAULT_ONE_TIME = {
      "Kaution": true,
      "FSP Prüfung": true,
      "Möbel Vormieter": true,
      "Rückzahlung Schwester": true,
      "Darlehen Schwester (Eingang)": true
    };

    // Names the "merge into fallback" delete can target, in any language.
    const FALLBACK_NAMES = ["Sonstiges", "Other"];

    const autoClassifyCategory = (name) => {
      const p = name.toLowerCase();
      if (["netflix", "spotify", "prime", "abo", "subscription", "youtube", "disney", "apple", "amazon"].some(k => p.includes(k))) return { bracket: 'subscriptions', mode: 'fixed', isOneTime: false };
      if (["miete", "rent", "kaution", "deposit", "strom", "gas", "heizung", "radio", "rundfunk", "internet", "wlan", "handy", "furniture", "möbel"].some(k => p.includes(k))) return { bracket: 'housing', mode: 'fixed', isOneTime: p.includes("kaution") || p.includes("deposit") || p.includes("furniture") || p.includes("möbel") };
      if (["essen", "food", "lebensmittel", "restaurant", "cafe", "supermarkt", "bäcker", "rewe", "lidl", "aldi", "dm", "rossmann", "kleidung", "ticket", "transport"].some(k => p.includes(k))) return { bracket: 'living', mode: 'variable', isOneTime: false };
      if (["exam", "prüfung", "schule", "school", "b2", "fsp", "swan", "kurs", "versicherung", "insurance", "care concept", "arzt", "health", "gesundheit"].some(k => p.includes(k))) return { bracket: 'professional', mode: 'variable', isOneTime: p.includes("exam") || p.includes("prüfung") || p.includes("anmeldung") || p.includes("kaution") };
      if (["unterhaltung", "geschenke", "freizeit", "leisure"].some(k => p.includes(k))) return { bracket: 'leisure', mode: 'variable', isOneTime: false };
      return { bracket: 'other', mode: 'fixed', isOneTime: p.includes("rückzahlung") || p.includes("darlehen") || p.includes("repayment") || p.includes("loan") };
    };


    // ---- Notes cleanup (runs once, can be undone) ----
    // Old versions kept notes in three places: bullets per item per month, the entry's note and the plan's note.
    // Now an entry has one note (what was bought), its shop is the payee, and an item has one standing note.
    // Notes that are only an old item name ("internet/ Handy", "amazon items · curtains") lose that name;
    // a shop name in a note becomes the payee; item-month bullets go onto the one entry they describe,
    // or into the item's standing note.
    const noteKey = (s) => String(s || '').replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();
    const shopOfName = (s) => {
      const base = String(s || '').replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').replace(/\s+items?$/i, '').replace(/\s+/g, ' ').trim();
      if (!base || !(merchantLogoFor(base) || /^(dm|rossmann|alibaba)$/i.test(base))) return '';
      return /^[a-zäöü]/.test(base) ? base[0].toUpperCase() + base.slice(1) : base;
    };
    const planNotesCleanup = (state) => {
      const names = new Set();
      ['incomes', 'expenses'].forEach(type => (state.categories?.[type] || []).forEach(c => names.add(noteKey(c))));
      (state.log || []).forEach(e => { if (e && typeof e.c === 'string') names.add(noteKey(e.c)); });
      TIDY_TARGETS.forEach(x => names.add(noteKey(x.key)));
      const out = new Map();   // id -> { note, payee }
      const tx = state.tx || [];
      tx.forEach(x => {
        const note = String(x.note || '').trim();
        if (!note) return;
        let next = note, payee = x.payee || '';
        const cut = note.indexOf(' · ');
        const head = cut >= 0 ? note.slice(0, cut).trim() : note;
        const rest = cut >= 0 ? note.slice(cut + 3).trim() : '';
        const shop = shopOfName(head);
        const oldName = names.has(noteKey(head)) || noteKey(head) === noteKey(x.cat)
          // Entries brought over from the first spreadsheet carry its column name ("Gas/ Heißung") as note.
          || (x.source === 'legacy' && cut < 0 && noteKey(head).split(/[\s/]+/).filter(Boolean).length <= 2);
        if (shop && (oldName || cut >= 0 || !rest)) {
          if (!payee) payee = shop;
          next = rest;
        } else if (oldName) next = rest;
        if (next !== note || payee !== (x.payee || '')) out.set(x.id, { note: next, payee });
      });
      // Item-month bullets
      const catNotes = {};
      let bullets = 0;
      ['incomes', 'expenses'].forEach(type => Object.entries(state.notes?.[type] || {}).forEach(([cat, byMonth]) => {
        Object.entries(byMonth || {}).forEach(([key, list]) => {
          const items = (list || []).map(s => String(s || '').trim()).filter(Boolean);
          if (!items.length) return;
          bullets += items.length;
          const [yr, m] = key.split('_');
          const mi = ALL_MONTHS.indexOf(m);
          const prefix = mi >= 0 ? `${yr}-${String(mi + 1).padStart(2, '0')}-` : null;
          const free = prefix ? tx.filter(x => x.type === type && x.cat === cat && x.date.startsWith(prefix) && !(out.has(x.id) ? out.get(x.id).note : x.note)) : [];
          if (items.length === 1 && free.length === 1) {
            const x = free[0];
            out.set(x.id, { note: items[0], payee: out.has(x.id) ? out.get(x.id).payee : (x.payee || '') });
            return;
          }
          const line = `${mi >= 0 ? String(mi + 1).padStart(2, '0') + '/' + yr : key}: ${items.join(' · ')}`;
          const k = type + '|' + cat;
          catNotes[k] = catNotes[k] ? catNotes[k] + '\n' + line : line;
        });
      }));
      const changes = [...out.entries()].map(([id, v]) => ({ id, ...v }));
      return { changes, catNotes, bullets, count: changes.length + Object.keys(catNotes).length };
    };
    const applyNotesCleanup = (d, plan, at) => {
      const byId = new Map(plan.changes.map(c => [c.id, c]));
      const was = [];
      (d.tx || []).forEach(x => {
        const c = byId.get(x.id);
        if (!c) return;
        was.push({ id: x.id, note: x.note || '', payee: x.payee || '' });
        x.note = c.note;
        if (c.payee) x.payee = c.payee; else delete x.payee;
      });
      const metaWas = [];
      Object.entries(plan.catNotes).forEach(([k, text]) => {
        const i = k.indexOf('|'), type = k.slice(0, i), cat = k.slice(i + 1);
        const m = d.meta?.[type]?.[cat];
        if (!m) return;
        metaWas.push({ type, cat, note: m.note || '' });
        m.note = (m.note ? m.note + '\n' : '') + text;
      });
      d.notesUndo = { at, n: was.length + metaWas.length, tx: was, meta: metaWas, notes: JSON.parse(JSON.stringify(d.notes || {})) };
      d.notes = { incomes: {}, expenses: {} };
      return d;
    };
    const undoNotesCleanup = (d) => {
      const u = d.notesUndo;
      if (!u) return d;
      const byId = new Map(u.tx.map(c => [c.id, c]));
      (d.tx || []).forEach(x => {
        const c = byId.get(x.id);
        if (!c) return;
        x.note = c.note;
        if (c.payee) x.payee = c.payee; else delete x.payee;
      });
      u.meta.forEach(({ type, cat, note }) => { const m = d.meta?.[type]?.[cat]; if (!m) return; if (note) m.note = note; else delete m.note; });
      d.notes = { incomes: { ...(u.notes?.incomes || {}) }, expenses: { ...(u.notes?.expenses || {}) } };
      delete d.notesUndo;
      d.notesKept = true;
      return d;
    };

    // Shops that sell many kinds of things: their entries are worth a second look at which item they're on.
    const MIXED_SHOP_RE = /amazon|\baction\b|\btedi\b|\bkodi\b|^dm$|\bdm[\s-]|rossmann|m[üu]ller|kaufland|ebay|temu|ali\s*(baba|express)|woolworth|tk\s*maxx|primark|\bshein\b/i;
    // The shop of an entry: its payee, or the item itself when the item is named after a shop ("amazon items").
    const entryShop = (x) => (x.payee || '').trim() || shopOfName(x.cat);
    const mixedShopEntries = (tx, since, skipCat) => (tx || [])
      .filter(x => x.type === 'expenses' && !x.checked && x.date >= since && MIXED_SHOP_RE.test(entryShop(x)) && !(skipCat && skipCat(x.cat)))
      .sort((a, b) => b.date.localeCompare(a.date));

    // Standard plan: monthly limits for the day-to-day groups, from what households in Germany really
    // spend (Destatis, Laufende Wirtschaftsrechnungen 2025, couples without children: food 533, clothes 124,
    // home 196, health 160, leisure 404 + eating out 317, transport 542 € a month). "Modest" is about two
    // thirds of that, for a household living on one or two smaller incomes. Scaled by household size with
    // the OECD scale (1 adult 1.0, each further person 0.5, a child 0.3; a couple is 1.5).
    const STD_PLAN = {
      groceries: { modest: 420, average: 560 },
      personal: { modest: 70, average: 160 },
      clothing: { modest: 70, average: 125 },
      household: { modest: 100, average: 195 },
      leisure: { modest: 180, average: 400 },
      transport: { modest: 100, average: 250 },
    };
    const stdPlanFor = (gid, level, size) => {
      const base = STD_PLAN[gid];
      if (!base) return null;
      const oecd = size <= 1 ? 1 : 1.5 + Math.max(0, size - 2) * 0.3;
      return Math.round(base[level] * oecd / 1.5 / 5) * 5;
    };

    // ---- Budget adviser (pure; tested) ----
    // Makes a month add up: income against bills, one-time plans, day-to-day limits and the savings rule.
    // When the month is short it proposes, in this order, only as much as needed:
    //  1. limits above what you really spend (3-month average) come down to that average;
    //  2. wants before needs: leisure, clothes, home, personal, transport, then groceries, down to a floor
    //     (the modest standard plan; groceries keep 90 % of it, the rest 60 %);
    //  3. one-time plans move to next month, biggest first;
    //  4. subscriptions you could drop, biggest first;
    //  5. the savings rule pauses for this month.
    // A limit already passed counts with what was really spent, like everywhere else in the app.
    // Whatever is still missing comes out of the balance: covered by it, or flagged when it isn't.
    const ADVISE_ORDER = ['leisure', 'clothing', 'household', 'personal', 'transport', 'groceries'];
    const adviseBudget = ({ income, bills = [], plans = [], groups = [], save = 0, buffer = 0 }) => {
      const r2 = (n) => Math.round(n * 100) / 100;
      const out = (s) => r2(bills.reduce((a, x) => a + x.amount, 0) + plans.reduce((a, x) => a + x.amount, 0) + groups.reduce((a, g) => a + Math.max(g.target, g.spent || 0), 0) + s);
      const before = r2(income - out(save));
      let gap = before;
      const steps = [];
      const take = (want) => r2(Math.min(want, Math.max(0, -gap)));
      const rank = (g) => { const i = ADVISE_ORDER.indexOf(g.id); return i < 0 ? ADVISE_ORDER.length - 1 : i; };
      const cur = Object.fromEntries(groups.map(g => [g.id, g.target]));
      // 1. Down to what you really spend.
      [...groups].sort((a, b) => rank(a) - rank(b)).forEach(g => {
        const avg = Math.max(g.avg3 || 0, g.spent || 0);
        if (gap >= 0 || !(g.avg3 > 0) || avg >= cur[g.id]) return;
        const cut = take(cur[g.id] - avg);
        if (cut <= 0.004) return;
        steps.push({ kind: 'limit', why: 'avg', id: g.id, from: cur[g.id], to: r2(cur[g.id] - cut), saves: cut });
        cur[g.id] = r2(cur[g.id] - cut); gap = r2(gap + cut);
      });
      // 2. Wants before needs, down to a floor.
      [...groups].sort((a, b) => rank(a) - rank(b)).forEach(g => {
        if (gap >= 0) return;
        // Never below what's already spent this month.
        const floor = Math.max(g.spent || 0, g.std ? r2(g.std * (g.id === 'groceries' ? 0.9 : 0.6)) : r2(cur[g.id] * 0.8));
        if (cur[g.id] <= floor) return;
        const cut = take(cur[g.id] - floor);
        if (cut <= 0.004) return;
        const prev = steps.find(s => s.kind === 'limit' && s.id === g.id);
        if (prev) { prev.to = r2(prev.to - cut); prev.saves = r2(prev.saves + cut); prev.why = 'trim'; }
        else steps.push({ kind: 'limit', why: 'trim', id: g.id, from: cur[g.id], to: r2(cur[g.id] - cut), saves: cut });
        cur[g.id] = r2(cur[g.id] - cut); gap = r2(gap + cut);
      });
      // 3. One-time plans wait a month.
      [...plans].sort((a, b) => b.amount - a.amount).forEach(p => {
        if (gap >= 0) return;
        steps.push({ kind: 'plan', id: p.id, cat: p.cat, from: p.amount, to: 0, saves: p.amount });
        gap = r2(gap + p.amount);
      });
      // 4. Subscriptions you might not need.
      [...bills].filter(b => b.sub).sort((a, b) => b.amount - a.amount).forEach(b => {
        if (gap >= 0) return;
        steps.push({ kind: 'sub', id: b.cat, cat: b.cat, from: b.amount, to: 0, saves: b.amount });
        gap = r2(gap + b.amount);
      });
      // 5. Saving pauses.
      if (gap < 0 && save > 0) { steps.push({ kind: 'save', id: 'save', from: save, to: 0, saves: save }); gap = r2(gap + save); }
      const short = gap < 0 ? r2(-gap) : 0;
      return { before, after: gap, steps, short, covered: short > 0 && buffer >= short, spare: gap > 0 ? gap : 0 };
    };

    // ---- Plan ahead: what-if cases on top of the month plan ----
    // A future income (a new job) with its own amount and start in each case, how much the household goes
    // over its limits each month, and a raise on the salaries from a month on. Kept in state.whatIf.
    const WHATIF_CASES = ['worst', 'mid', 'best'];
    const isYm = (v) => typeof v === 'string' && /^\d{4}-\d{2}$/.test(v);
    const cleanWhatIf = (raw) => {
      const r = raw && typeof raw === 'object' ? raw : {};
      const num = (v, lo, hi) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : null);
      const cases = {};
      WHATIF_CASES.forEach(k => {
        const c = r.cases && typeof r.cases[k] === 'object' && r.cases[k] ? r.cases[k] : {};
        cases[k] = { pay: num(c.pay, 0, 20000) ?? 0, start: isYm(c.start) ? c.start : '', over: num(c.over, 0, 5000), raise: num(c.raise, 0, 100) ?? 0 };
      });
      return { on: r.on === true, name: typeof r.name === 'string' ? r.name.slice(0, 40) : '', active: WHATIF_CASES.includes(r.active) ? r.active : 'mid',
        raiseFrom: isYm(r.raiseFrom) ? r.raiseFrom : '', cases };
    };
    // The raise belongs to the what-if: with the future income removed its slider is gone, so it must not count either.
    // Values a case really uses: over = null follows the household's own average (worst a bit more, best none).
    const whatIfCase = (w, k, autoOver) => {
      const c = (w && w.cases && w.cases[k]) || { pay: 0, start: '', over: null, raise: 0 };
      const step = (v) => Math.round(v / 25) * 25;
      const over = c.over != null ? c.over : k === 'worst' ? step(autoOver * 1.5) : k === 'best' ? 0 : step(autoOver);
      return { pay: w && w.on ? c.pay : 0, start: c.start, over, raise: w && w.on ? c.raise || 0 : 0 };
    };
    // Month-end balances from start, one per month in months ('YYYY-MM'), nets = the plan's own result per month.
    // Savings: a month with a planned amount uses that amount (`saves`, already part of `nets`). Any other month puts
    // `savePct` of its income aside, but never more than it leaves over; `fixed` marks the months the rule skips.
    // `sav` is the savings balance, `put` what the rule moved in each month.
    const runScenario = ({ start, months, nets, pay = 0, payFrom = '', over = 0, raise = 0, raiseFrom = '', salaryBase = 0, savePct = 0, incomes = [], saves = [], flows = [], savStart = 0, fixed = saves.map(v => v > 0) }) => {
      let b = start;
      let s = savStart;
      const bal = [round2(start)], net = [], sav = [round2(savStart)], puts = [];
      months.forEach((ym, i) => {
        let n = (nets[i] || 0) - over;
        let inc = incomes[i] || 0;
        if (pay > 0 && payFrom && ym >= payFrom) { n += pay; inc += pay; }
        if (raise > 0 && raiseFrom && ym >= raiseFrom) { n += salaryBase * raise / 100; inc += salaryBase * raise / 100; }
        const put = fixed[i] ? 0 : round2(Math.min(Math.max(0, inc * savePct / 100), Math.max(0, n)));
        puts.push(put);
        s = round2(s + (saves[i] || 0) + (flows[i] || 0) + put); sav.push(s);
        n = round2(n - put); net.push(n); b = round2(b + n); bal.push(b);
      });
      let low = 0; bal.forEach((v, i) => { if (v < bal[low]) low = i; });
      const zero = bal.findIndex(v => v < 0);
      return { bal, net, sav, put: puts, low, zero: zero < 0 ? null : zero, end: bal[bal.length - 1] };
    };
