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
    const monthFigures = (row, later = { inn: 0, out: 0 }) => {
      if (!row || row.startBal == null) return null;
      const r2 = (v) => Math.round(v * 100) / 100;
      const inSoFar = r2(row.actualIn - later.inn), outSoFar = r2(row.actualEx - later.out);
      return {
        start: row.startBal, inSoFar, outSoFar,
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
    // An account's balance right now: the real balance last typed in, plus every entry booked to this
    // account since then (income adds, spending takes off). Entries count from the day after the check,
    // or the same day when saved after it, and only once their day has come. Entries made by a transfer
    // between your own accounts are left out: the transfer already moved the balance.
    const accountLive = (a, tx, transfers, today) => {
      const base = typeof a.balance === 'number' ? a.balance : 0;
      if (!a.updated) return { balance: base, since: [], delta: 0 };
      const fromTransfer = new Set((transfers || []).map(x => x.txId).filter(Boolean));
      const counts = (x) => {
        if (x.account !== a.id || x.date > today || x.date < a.updated || fromTransfer.has(x.id)) return false;
        if (x.date > a.updated) return true;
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

