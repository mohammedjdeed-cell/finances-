
    // ---- Bank statements (Revolut CSV/Excel in English or German, and similar German bank exports) ----
    const parseCsv = (text) => {
      text = text.replace(/^﻿/, '');
      const first = text.split(/\r?\n/)[0] || '';
      const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
      const rows = [];
      let row = [], field = '', quoted = false;
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (quoted) {
          if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
          else field += c;
        } else if (c === '"') quoted = true;
        else if (c === sep) { row.push(field); field = ''; }
        else if (c === '\n' || c === '\r') {
          if (c === '\r' && text[i + 1] === '\n') i++;
          row.push(field); rows.push(row); row = []; field = '';
        } else field += c;
      }
      if (field || row.length) { row.push(field); rows.push(row); }
      return rows.filter(r => r.some(x => String(x).trim()));
    };
    const parseBankNumber = (v) => {
      if (typeof v === 'number') return v;
      let str = String(v ?? '').trim().replace(/\s|€|EUR/g, '');
      if (!str) return null;
      if (str.includes(',') && str.includes('.')) {
        str = str.lastIndexOf(',') > str.lastIndexOf('.') ? str.replace(/\./g, '').replace(',', '.') : str.replace(/,/g, '');
      } else if (str.includes(',')) str = str.replace(',', '.');
      const n = parseFloat(str);
      return isFinite(n) ? n : null;
    };
    // What an amount field may hold while typing or after a paste: digits and a decimal mark
    // (comma or dot), nothing else. "1.234,50 €" pasted becomes "1234,50"; letters never get in.
    const cleanAmount = (v, neg = false) => {
      // Arabic and Persian keyboards type their own digits (١٢٫٥٠): read them as 12.50.
      let s = String(v ?? '').replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) & 15)).replace(/\u066B/g, '.').replace(/\u066C/g, '');
      const minus = neg && /^\s*[-−]/.test(s);
      s = s.replace(/[^\d.,]/g, '');
      // Two or more dots and no comma are thousands dots: 1.234.567 = 1234567.
      if (!s.includes(',') && (s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
      if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '') : s.replace(/,/g, '');
      const c = s.indexOf(',');
      if (c >= 0) s = s.slice(0, c + 1) + s.slice(c + 1).replace(/,/g, '').slice(0, 2);
      return (minus ? '-' : '') + s.slice(0, 12);
    };
    const parseBankDate = (v) => {
      if (v instanceof Date && !isNaN(v)) return `${v.getFullYear()}-${pad2(v.getMonth() + 1)}-${pad2(v.getDate())}`;
      const str = String(v || '').trim();
      let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
      if (m) return `${m[1]}-${m[2]}-${m[3]}`;
      m = /^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{2,4})/.exec(str);
      if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${pad2(m[2])}-${pad2(m[1])}`;
      // "Aug 5, 2026" (Revolut statements), "5 Aug 2026", "5. Aug. 2026"
      const mon = (w) => { const k = w.toLowerCase().slice(0, 3).replace('mä', 'mar').replace('mrz', 'mar').replace('okt', 'oct').replace('dez', 'dec').replace('mai', 'may');
        const i = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(k); return i === -1 ? null : i + 1; };
      m = /^([A-Za-zäÄ]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})/.exec(str);
      if (m && mon(m[1])) return `${m[3]}-${pad2(mon(m[1]))}-${pad2(m[2])}`;
      m = /^(\d{1,2})\.?\s+([A-Za-zäÄ]{3,})\.?\s+(\d{4})/.exec(str);
      if (m && mon(m[2])) return `${m[3]}-${pad2(mon(m[2]))}-${pad2(m[1])}`;
      return null;
    };
    // A statement can hold several tables (Revolut's consolidated statement: one per account, each
    // under a title like "Joint Account (EUR)"). Every row that looks like a table header starts one.
    const readStatement = (rows) => {
      if (!rows.length) return null;
      const isHeader = (r) => { const h = (r || []).map(x => String(x ?? '').trim().toLowerCase());
        return h.some(x => /date|datum|buchungstag/.test(x))
          && h.some(x => /^amount|^betrag|money in\/out|money out|money in|paid out|paid in|^debit|^credit|^soll|^haben|ausgang|eingang|^lastschrift|^gutschrift/.test(x))
          && h.some(x => /description|beschreibung|empfänger|begünstigter|beguenstigter|verwendungszweck|payee|details|reference|referenz/.test(x)); };
      const starts = rows.map((r, i) => isHeader(r) ? i : -1).filter(i => i !== -1);
      if (!starts.length) return readStatementLoose(rows);
      const out = [];
      starts.forEach((s0, k) => {
        // The section title: the nearest non-empty single-cell row above the header (skipping "Transaction statement").
        let section = '';
        for (let j = s0 - 1; j >= 0 && j >= s0 - 6; j--) { const cells = rows[j].map(x => String(x ?? '').trim()).filter(Boolean);
          if (cells.length === 1 && !/transaction statement|^-+$/i.test(cells[0])) { section = cells[0]; break; } }
        const part = readStatementTable(rows.slice(s0, starts[k + 1] ?? rows.length));
        const cur = /\((usd|gbp|chf|try|pln)\)/i.exec(section);
        (part || []).forEach(x => out.push({ ...x, section, currency: cur ? cur[1].toUpperCase() : x.currency }));
      });
      return out;
    };
    // Fallback for layouts with unknown column names: any row that has a date, some text and a money
    // amount is a booking. The header above a block (if any) tells money-out from money-in and balance.
    const MONEY = /^[-+−]?\s*[€$£]?\s*[-+−]?\s*\d{1,3}([.,\s]?\d{3})*([.,]\d{1,2})\s*(€|eur|usd|\$)?$/i;
    const readStatementLoose = (rows) => {
      const out = [];
      let header = null, section = '';
      const cellsOf = (r) => (r || []).map(c => String(c ?? '').trim());
      rows.forEach(r => {
        const c = cellsOf(r);
        const filled = c.filter(Boolean);
        if (!filled.length) return;
        const dateIdx = c.findIndex(x => x && /\d/.test(x) && parseBankDate(x));
        const moneyIdx = c.map((x, i) => (MONEY.test(x.replace(/\u2212/g, '-')) && i !== dateIdx ? i : -1)).filter(i => i !== -1);
        if (dateIdx === -1 || !moneyIdx.length) {
          // A row of labels is a header; a lone label is a section title (e.g. "Joint Account (EUR)").
          if (filled.length >= 3 && dateIdx === -1) header = c.map(x => x.toLowerCase());
          else if (filled.length === 1 && !/statement|^-+$|^total/i.test(filled[0])) section = filled[0];
          return;
        }
        const label = (i) => (header && header[i]) || '';
        const isBal = (i) => /balance|saldo|kontostand/.test(label(i));
        const isOut = (i) => /out|debit|soll|ausgang|lastschrift|abbuchung|withdraw/.test(label(i));
        const isIn = (i) => /\bin\b|money in|paid in|credit|haben|eingang|gutschrift|deposit/.test(label(i));
        const isFeeTax = (i) => /fee|gebühr|tax|steuer/.test(label(i));
        const cand = moneyIdx.filter(i => !isBal(i) && !isFeeTax(i));
        const num = (i) => parseBankNumber(c[i].replace(/\u2212/g, '-').replace(/[$£]/g, ''));
        let amount = null;
        const o = cand.find(isOut), n = cand.find(i => isIn(i) && !isOut(i));
        if (o !== undefined && num(o)) amount = -Math.abs(num(o));
        else if (n !== undefined && num(n)) amount = Math.abs(num(n));
        else if (cand.length) amount = num(cand[0]);
        const desc = c.find((x, i) => i !== dateIdx && !moneyIdx.includes(i) && /[A-Za-zÀ-ÿ\u0600-\u06FF]/.test(x) && !parseBankDate(x)) || '';
        if (amount === null || !amount || !desc || /^total/i.test(desc)) return;
        const cur = /\((usd|gbp|chf)\)/i.exec(section) || (/\$/.test(c.join(' ')) ? ['', 'USD'] : null);
        out.push({ date: parseBankDate(c[dateIdx]), desc, amount, fee: 0, currency: cur ? cur[1].toUpperCase() : 'EUR', state: '', kind: '', section });
      });
      return out.length ? out : null;
    };
    const readStatementTable = (rows) => {
      if (!rows.length) return null;
      const header = rows[0].map(h => String(h).trim().toLowerCase());
      const find = (...patterns) => {
        for (const re of patterns) { const i = header.findIndex(h => re.test(h)); if (i !== -1) return i; }
        return -1;
      };
      const col = {
        date: find(/completed date|abschluss|abgeschlossen/, /started date|startdatum|^datum$|^date$|buchungstag|buchungsdatum/),
        // Pending lines have no completion date yet; fall back to when they started.
        started: find(/started date|startdatum/),
        desc: find(/^description$|beschreibung|empfänger|beguenstigter|begünstigter|zahlungspflichtiger|payee/, /verwendungszweck|reference/),
        amount: find(/^amount|^betrag|money in\/out/),
        // Some exports split the amount: one column for money out, one for money in.
        out: find(/money out|paid out|^debit|^soll|ausgang|^lastschrift|^abbuchung/),
        inn: find(/money in$|^money in |paid in|^credit|^haben|eingang|^gutschrift/),
        fee: find(/^fee$|gebühr/),
        currency: find(/currency|währung/),
        state: find(/^state$|^status$|^zustand$/),
        kind: find(/^type$|^art$|^typ$|umsatzart|^category$/),
        // Wise: the shop's own name is clearer than "Card transaction of … issued by …".
        merchant: find(/^merchant$/),
        // Balance after the booking (Revolut, most German CSVs): used to check the account after import.
        balance: find(/^balance$|^saldo|kontostand/)
      };
      if (col.desc === -1) col.desc = find(/details|reference|referenz/);
      if (col.date === -1 || col.desc === -1 || (col.amount === -1 && col.out === -1 && col.inn === -1)) return null;
      const amountOf = (r) => {
        if (col.amount !== -1) return parseBankNumber(r[col.amount]);
        const o = col.out !== -1 ? parseBankNumber(r[col.out]) : null, i = col.inn !== -1 ? parseBankNumber(r[col.inn]) : null;
        if (i) return Math.abs(i);
        if (o) return -Math.abs(o);
        return null;
      };
      return rows.slice(1).map(r => ({
        date: parseBankDate(r[col.date]) || (col.started !== -1 ? parseBankDate(r[col.started]) : null),
        desc: (col.merchant !== -1 && String(r[col.merchant] || '').trim()) || String(r[col.desc] || '').trim(),
        amount: amountOf(r),
        fee: col.fee !== -1 ? (parseBankNumber(r[col.fee]) || 0) : 0,
        currency: col.currency !== -1 ? String(r[col.currency] || '').trim().toUpperCase() : 'EUR',
        state: col.state !== -1 ? String(r[col.state] || '').trim().toUpperCase() : '',
        kind: col.kind !== -1 ? String(r[col.kind] || '').trim().toUpperCase() : '',
        balance: col.balance !== -1 ? parseBankNumber(r[col.balance]) : null
      })).filter(x => x.date && x.amount !== null && x.desc && !/^total$/i.test(x.desc));
    };
    // ---- PDF statements (Sparkasse, Volksbank and similar German banks) ----
    // Lines like "17.08.2026 elektr. Überweisung   -79,00" start a booking; the indented lines under it
    // name who was paid. Balance lines ("Kontostand …") and fee notes without an amount are skipped.
    // ---- Revolut PDF statements (also the consolidated one with every account) ----
    // "Jul 17, 2026   Amazon   Merchant   -€4.59   €89.42   €0.00   €0.00   €0.00": date, description,
    // category, amount, balance, then taxes and fees. A long name wraps onto the next line. A title like
    // "Joint Account (EUR)" starts the table of that account; savings-interest tables are skipped.
    const REVOLUT_CATS = /\s+(merchant|top[ -]?up|others?|transfers?|refund|chargeback|cashback|atm|exchange|fees?|reward or interest|interest|salary|savings|händler|aufladung|sonstiges|überweisung|erstattung|rückbuchung|geldautomat|umtausch|gebühr|prämie oder zinsen|zinsen)$/i;
    const readRevolutPdf = (lines) => {
      const money = '-?\\s?€\\s?[\\d.,]+|-?[\\d.,]+\\s?€';
      const rowRe = new RegExp(`^((?:[A-Za-zäÄ]{3,}\\.? \\d{1,2}, \\d{4})|(?:\\d{1,2}\\.? [A-Za-zäÄ]{3,}\\.? \\d{4}))\\s+(.+?)\\s+(${money})\\s+(${money})((?:\\s+(?:${money}))*)\\s*$`);
      const out = [];
      let section = '', cur = null, inTable = false;
      lines.forEach(raw => {
        const line = String(raw || '').replace(/\u00a0/g, ' ').trim();
        if (!line) return;
        const sec = /^(.{2,60}?)\s+\(([A-Z]{3})\)$/.exec(line);
        if (sec) { section = line; cur = null; inTable = !/saving|spar/i.test(sec[1]); return; }
        if (/^transaction statement \(only interest|^transaktionsauszug \(nur zins/i.test(line)) { inTable = false; cur = null; return; }
        const m = rowRe.exec(line);
        if (m && inTable !== false) {
          const date = parseBankDate(m[1]);
          let text = m[2].trim(), kind = '';
          const parts = text.split(/\s{3,}/);
          const cm = REVOLUT_CATS.exec(text);
          if (cm) { kind = cm[1]; text = text.slice(0, cm.index).trim(); }
          else if (parts.length > 1) { kind = parts.pop(); text = parts.join(' '); }
          const amount = parseBankNumber(m[3].replace(/[€\s]/g, ''));
          cur = { date, desc: text.replace(/\s+/g, ' '), amount, fee: 0, currency: /\(([A-Z]{3})\)$/.exec(section)?.[1] || 'EUR', state: '',
            kind: /top.?up|aufladung/i.test(kind) ? 'TOPUP' : /exchange|umtausch/i.test(kind) ? 'EXCHANGE' : kind.toUpperCase(),
            balance: parseBankNumber(m[4].replace(/[€\s]/g, '')), section };
          if (date && amount) out.push(cur);
          return;
        }
        // A wrapped name: a short line right under a booking, with no money and no table words.
        if (cur && line.length <= 40 && !/€|\d{4}|statement|auszug|^total|^gesamt|^date\b|^datum\b|money in|^\/out|generated|erstellt/i.test(line)) {
          cur.desc = (cur.desc + ' ' + line).slice(0, 120);
          return;
        }
        cur = null;
      });
      return out;
    };
    const readPdfStatement = (lines) => {
      if (lines.some(l => /revolut/i.test(l))) {
        const rev = readRevolutPdf(lines);
        if (rev.length) { rev.holder = pdfHolder(lines); return rev; }
      }
      const out = [];
      let cur = null;
      const amountRe = /(-?\s?[\d.]+,\d{2})\s*([+-])?$/;
      lines.forEach(raw => {
        const line = raw.replace(/\s+/g, ' ').trim();
        if (!line) return;
        const m = /^(\d{2}\.\d{2}\.\d{2,4})\s+(.*)$/.exec(line);
        if (m && amountRe.test(m[2])) {
          const am = amountRe.exec(m[2]);
          let amount = parseBankNumber(am[1].replace(/\s/g, ''));
          if (am[2] === '-') amount = -Math.abs(amount);
          const text = m[2].slice(0, am.index).replace(/\s*\/\s*Wert:.*$/i, '').trim();
          cur = { date: parseBankDate(m[1]), text, amount, extra: [] };
          out.push(cur);
          return;
        }
        if (/^(kontostand|der kontostand|anzahl anlagen|seite \d|kontoauszug|girokonto|datum\s|übertrag)/i.test(line)) { cur = null; return; }
        if (cur && cur.extra.length < 2 && !/siehe anlage/i.test(line)) cur.extra.push(line);
      });
      return out.filter(x => x.date && x.amount).map(x => {
        const who = (x.extra[0] || '').replace(/\bDATUM\b.*$/i, '').replace(/\s\d{6,}.*$/, '').trim();
        return { date: x.date, desc: [who, x.text].filter(Boolean).join(' · ').slice(0, 120) || x.text, amount: x.amount, fee: 0, currency: 'EUR', state: '',
          kind: '' };
      });
    };
    const pdfToLines = async (buf) => {
      const lib = window.pdfjsLib;
      lib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      const doc = await lib.getDocument({ data: buf }).promise;
      const lines = [];
      for (let p = 1; p <= doc.numPages; p++) {
        const page = await doc.getPage(p);
        const tc = await page.getTextContent();
        const rowsByY = new Map();
        tc.items.forEach(it => { if (!it.str) return; const y = Math.round(it.transform[5] / 2); const x = it.transform[4];
          if (!rowsByY.has(y)) rowsByY.set(y, []); rowsByY.get(y).push([x, it.str]); });
        [...rowsByY.entries()].sort((a, b) => b[0] - a[0]).forEach(([, parts]) => lines.push(parts.sort((a, b) => a[0] - b[0]).map(p2 => p2[1]).join(' ')));
      }
      return lines;
    };
    // ---- Change history ----
    // Every edit is compared with the state before it; changed amounts are written to data.log.
    const LOG_MAX = 800;
    // Deleted receipts leave no trace in the history: no 'deleted' line, and the lines
    // for adding or changing them go too. Old lines carry no receipt id, so they are
    // matched by type, item and date against the receipts that still exist.
    const pruneDeletedFromLog = (log, tx) => {
      const ids = new Set((tx || []).map(x => x.id));
      const keys = new Set((tx || []).map(x => `${x.type}|${x.cat}|${x.date}`));
      return (log || []).filter(e => {
        if (e.k === 'tx-') return false;
        if (e.k !== 'tx+' && e.k !== 'tx~') return true;
        return e.id ? ids.has(e.id) : keys.has(`${e.ty}|${e.c}|${e.d}`);
      });
    };
    const diffForLog = (prev, next) => {
      const out = [];
      const txIds = (st) => new Map((st?.tx || []).map(x => [x.id, x]));
      const before = txIds(prev), after = txIds(next);
      const touched = new Set();
      after.forEach((x, id) => { if (!before.has(id)) { out.push({ k: 'tx+', id, ty: x.type, c: x.cat, d: x.date, a: x.amount, w: x.who }); touched.add(`${x.type}|${x.cat}|${x.date.slice(0, 7)}`); } });
      before.forEach((x, id) => {
        const y = after.get(id);
        if (!y) { out.push({ k: 'tx-', id, ty: x.type, c: x.cat, d: x.date, a: x.amount, w: x.who }); touched.add(`${x.type}|${x.cat}|${x.date.slice(0, 7)}`); }
        else if (y.amount !== x.amount || y.date !== x.date || y.cat !== x.cat) {
          out.push({ k: 'tx~', id, ty: y.type, c: y.cat, d: y.date, o: x.amount, n: y.amount });
          touched.add(`${x.type}|${x.cat}|${x.date.slice(0, 7)}`); touched.add(`${y.type}|${y.cat}|${y.date.slice(0, 7)}`);
        }
      });
      Object.keys(next.values || {}).forEach(yr => ['incomes', 'expenses'].forEach(type => {
        const nb = next.values[yr][type] || {}, pb = prev?.values?.[yr]?.[type] || {};
        Object.keys(nb).forEach(cat => Object.keys(nb[cat] || {}).forEach(m => {
          const n = nb[cat][m], o = pb[cat]?.[m];
          ['budget', 'actual'].forEach(f => {
            const nv = n?.[f] || 0, ov = o?.[f] || 0;
            if (nv === ov) return;
            // A receipt already explains the change of what was spent.
            if (f === 'actual' && touched.has(`${type}|${cat}|${yr}-${pad2(ALL_MONTHS.indexOf(m) + 1)}`)) return;
            out.push({ k: f === 'budget' ? 'plan' : 'done', ty: type, c: cat, p: `${yr}|${m}`, o: ov, n: nv });
          });
        }));
      }));
      if ((prev?.startingCapital || 0) !== (next.startingCapital || 0) || prev?.startingMonth !== next.startingMonth) {
        out.push({ k: 'start', p: next.startingMonth, o: prev?.startingCapital || 0, n: next.startingCapital || 0 });
      }
      return out;
    };

    // Money Manager (Android) export: Date, Account, Category, Subcategory, Note, EUR, Income/Expense, …
    const isMoneyManagerSheet = (rows) => {
      const header = (rows[0] || []).map(h => String(h).trim().toLowerCase());
      return header.includes('income/expense') && header.includes('category');
    };
    const readMoneyManager = (rows) => {
      const header = rows[0].map(h => String(h).trim().toLowerCase());
      const at = (name) => header.indexOf(name);
      const col = { date: at('date'), account: at('account'), cat: at('category'), sub: at('subcategory'),
        note: at('note'), eur: at('eur'), kind: at('income/expense'), currency: at('currency') };
      if (col.date === -1 || col.cat === -1 || col.kind === -1 || col.eur === -1) return null;
      const txt = (r, i) => i === -1 ? '' : String(r[i] ?? '').trim();
      // Categories start with an emoji ("🪑 Household"); drop it, it can also come out garbled.
      const plain = (v) => { const m = /^(\S{1,3})\s+(.+)$/.exec(v); return m && !/[A-Za-z0-9\u0600-\u06FF]/.test(m[1]) ? m[2].trim() : v; };
      return rows.slice(1).map(r => {
        const kind = txt(r, col.kind);
        const eur = Math.abs(parseBankNumber(r[col.eur]) ?? NaN);
        const account = txt(r, col.account), cat = plain(txt(r, col.cat)), sub = plain(txt(r, col.sub)), note = txt(r, col.note);
        const isTransfer = /^transfer/i.test(kind);
        return {
          date: parseBankDate(r[col.date]),
          desc: isTransfer ? `${account} → ${cat}` : [cat, sub, note].filter(Boolean).join(' · '),
          amount: /^income$/i.test(kind) ? eur : -eur,
          fee: 0, currency: 'EUR', state: '',
          kind: isTransfer ? 'TRANSFER' : '',
          mm: { account, cat, sub, note, kind: kind.toLowerCase() },
          // Learn by category, not by the free-text note.
          ruleKey: `mm:${cat}|${sub}`.toLowerCase()
        };
      }).filter(x => x.date && isFinite(x.amount) && x.amount !== 0 && /^(income|expense|transfer)/i.test(x.mm.kind));
    };
    // Money Manager category → app group, plus which item names in that group fit best.
    const MM_HINTS = [
      [/rent|miete/i, 'housing', /miete|rent/i],
      [/electric|strom/i, 'bills', /strom|electric/i],
      [/^gas$|heiz/i, 'bills', /gas|heiz/i],
      [/water|wasser|swk/i, 'bills', /wasser|water/i],
      [/^net\b|communication|handy|phone|internet/i, 'bills', /internet|handy|o2|vodafone|kabel|phone/i],
      [/rundfunk|radio|ard/i, 'bills', /rundfunk|radio/i],
      [/subscription|abo/i, 'subs', null],
      [/insurance|versicherung/i, 'insurance', null],
      [/grocer|lebensmittel/i, 'groceries', /lebensmittel|grocer|einkauf/i],
      [/^dm$|drogerie|beauty|kosmetik/i, 'groceries', /drogerie|dm|beauty/i],
      [/health|gesundheit|apotheke/i, 'groceries', /gesund|health|apotheke|drogerie/i],
      [/food|restaurant|essen/i, 'leisure', /essen|restaurant|food|lieferung/i],
      [/gift|geschenk/i, 'leisure', /geschenk|gift/i],
      [/transport|ticket|bahn/i, 'household', /transport|ticket|bahn|deutschland/i],
      [/household|haushalt|hausrat/i, 'household', /hausrat|haushalt|household/i],
      [/apparel|kleidung|cloth/i, 'household', /kleidung|cloth|apparel/i],
      [/electronic|amazon|امازون/i, 'household', /elektronik|electronic|amazon/i],
      [/education|bildung|legal|papers/i, 'household', /bildung|education|papier|amt|legal/i]
    ];
    const payeeKey = (desc) => desc.toLowerCase().replace(/[0-9*#\/]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
    const cleanItemName = (name) => name.toLowerCase().replace(/[^a-z0-9äöüß &-]/g, '').replace(/\s+/g, ' ').trim();
    // Which built-in group a payee most likely belongs to.
    const PAYEE_HINTS = [
      [/netto|edeka|lidl|aldi(?! talk)|rewe|kaufland|penny|norma|globus|türk|turk|bäcker|backer|bakery|\bdm\b|dm-drogerie|rossmann|müller|apotheke|pharmacy|arzt|praxis/i, 'groceries'],
      [/netflix|spotify|prime video|amazon prime|google|youtube|apple\.com|icloud|claude|anthropic|openai|chatgpt|disney/i, 'subs'],
      [/\bo2\b|telefonica|vodafone|telekom|congstar|aldi talk|strom|stadtwerke|vattenfall|e\.on|\beon\b|rundfunk|beitragsservice/i, 'bills'],
      [/miete|vermieter|hausverwaltung/i, 'housing'],
      [/versicherung|insurance|care concept|haftpflicht|allianz|huk/i, 'insurance'],
      [/restaurant|café|cafe|mcdonald|burger|pizza|döner|doner|lieferando|uber eats|wolt|kino|cinema/i, 'leisure'],
      [/ikea|action|tedi|kik|primark|h&m|zara|amazon|amzn|bahn|bvg|mvg|hvv|rmv|flixbus|tankstelle|aral|shell|esso/i, 'household']
    ];
    const prettyPayee = (desc) => desc.replace(/\s+/g, ' ').trim().split(' ').slice(0, 3).join(' ').slice(0, 30);


    // The account balance a statement ends on: the balance after its latest completed booking
    // (on the same day, the one listed last). Null when the file has no balance column.
    const statementEndBalance = (lines) => {
      let best = null, bestIdx = -1;
      (lines || []).forEach((x, i) => {
        if (x.balance == null || !isFinite(x.balance)) return;
        if (x.state && !/COMPLETED|ABGESCHLOSSEN|ERLEDIGT|AUSGEFÜHRT/.test(x.state)) return;
        if (!best || x.date > best.date || (x.date === best.date && i > bestIdx)) { best = x; bestIdx = i; }
      });
      return best ? { amount: best.balance, date: best.date } : null;
    };
    // A short, readable payee from a bank line ("LIDL DIENSTL. 1234 KREFELD" -> "Lidl Dienstl.").
    const payeeFromDesc = (desc) => {
      const words = String(desc || '').replace(/[0-9*#\/]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ')
        .filter(w => !/^(sagt|danke|card|karte|kartenzahlung|lastschrift|zahlung|payment|to|from|an|am|im|in|der|die|das|von|gmbh|ag|se|kg|ug|co)$/i.test(w));
      const name = words.slice(0, 2).join(' ').slice(0, 30);
      return name ? name.replace(/\S+/g, w => w.length <= 3 && w === w.toUpperCase() ? w : w[0].toUpperCase() + w.slice(1).toLowerCase()) : '';
    };

    // ---- Own money moves and matching (pure, tested in tests/run.mjs) ----
    // The account holder printed at the top of a PDF statement ("ALEX STONE"), for telling
    // your own name apart from relatives who share a first name or a surname.
    const pdfHolder = (lines) => {
      const i = (lines || []).findIndex(l => /^(generated on|erstellt am)/i.test(String(l || '').trim()));
      const n = i < 0 ? '' : String(lines[i + 1] || '').trim();
      return /^[\p{L}][\p{L}' .-]{1,60}$/u.test(n) && n.split(/\s+/).length >= 2 && n.split(/\s+/).length <= 5 ? n : '';
    };
    const nameTokens = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^\p{L}]+/u).filter(Boolean);
    // "Transfer to SAM RIVER & ALEX STONE" -> ['SAM RIVER', 'ALEX STONE']
    const transferNames = (desc) => {
      const m = /^(?:transfer\s+(?:to|from)|payment\s+from|überweisung\s+(?:an|von)|to|from|an|von)\s+(.+)$/i.exec(String(desc || '').trim());
      return m ? m[1].split(/\s*(?:&|\+|,|\band\b|\bund\b)\s*/i).map(s => s.trim()).filter(Boolean) : [];
    };
    // Surnames: the holder's surname belongs to whichever member has the holder's first name.
    const memberNames = (members, holder) => {
      const h = nameTokens(holder), me = nameTokens(members && members.me), pt = nameTokens(members && members.partner);
      const last = (t) => t.length > 1 ? t[t.length - 1] : '';
      return {
        me: { first: me[0] || '', last: last(me) || (h[0] && h[0] === me[0] ? last(h) : '') },
        partner: { first: pt[0] || '', last: last(pt) || (h[0] && h[0] === pt[0] ? last(h) : '') },
      };
    };
    // 'me' | 'partner' | '' for a person's name. First name must lead; a known surname must be there too,
    // so another Alex or a relative named Stone isn't taken for you.
    const personOfName = (name, members, holder) => {
      const t = nameTokens(name);
      if (!t.length) return '';
      const n = memberNames(members, holder);
      for (const who of ['me', 'partner']) {
        const p = n[who];
        if (p.first && t[0] === p.first && (!p.last || t.length === 1 || t.includes(p.last))) return who;
      }
      return '';
    };
    const OWN_POT_RE = /\b(joint|gemeinsam|vault|pocket|savings|spartasche|sparkonto|tagesgeld)\b/i;
    // A line that moves money between the household's own accounts (not income or spending).
    const isOwnTransferLine = (line, members, holder) => {
      if (line.mm) return line.kind === 'TRANSFER';
      const topup = /TOPUP|TOP-UP|TOP UP|AUFLADUNG/.test(line.kind || '') || /top-?up|aufladung/i.test(line.desc || '');
      if (line.kind && !topup && !/TRANSFER|ÜBERWEISUNG|UEBERWEISUNG|UMBUCHUNG|^OTHERS?$|^SONSTIGE/.test(line.kind)) return false;
      const names = transferNames(line.desc);
      if (names.length) {
        const who = names.map(x => personOfName(x, members, holder));
        if (who.every(Boolean)) return true;
        if (topup) return false; // "Payment from PAYBACK", a relative paying in
      }
      return topup || OWN_POT_RE.test(line.desc || '');
    };
    // Whose account this is, from its name: 'joint' | 'me' | 'partner' | ''.
    const accountOwner = (a, members, holder) => {
      if (/joint|gemeinsam|مشترك/i.test(a.name)) return 'joint';
      const t = nameTokens(a.name), n = memberNames(members, holder);
      for (const who of ['me', 'partner']) if ((n[who].first && t.includes(n[who].first)) || (n[who].last && t.includes(n[who].last))) return who;
      return '';
    };
    // The person's account at this bank. A nickname ("Revolut Bunny") is found as the one account
    // at the bank that belongs to nobody else.
    const accountForPerson = (who, accounts, bankRe, members, holder, not) => {
      const pool = (accounts || []).filter(a => a.kind !== 'cash' && a.id !== not);
      const mine = pool.filter(a => accountOwner(a, members, holder) === who);
      let hit = mine.find(a => bankRe.test(a.name) && a.kind !== 'savings');
      // Only when the person has no account at this bank under their own name.
      if (!hit && who !== 'joint' && !(accounts || []).some(a => bankRe.test(a.name) && a.kind !== 'savings' && accountOwner(a, members, holder) === who)) {
        const rest = pool.filter(a => bankRe.test(a.name) && a.kind !== 'savings' && !accountOwner(a, members, holder));
        if (rest.length === 1) hit = rest[0];
      }
      hit = hit || mine.find(a => bankRe.test(a.name)) || (mine.length === 1 ? mine[0] : null);
      return hit ? hit.id : '';
    };
    const GENERIC_CAT_RE = /^(other|others|sonstiges|sonstige|andere|misc|أخرى|اخرى)$/i;
    // Several bank lines from one shop that you typed in as ONE entry (e.g. 7 small streaming charges
    // entered as €32 under Other): lines [{i, date, amount, desc}], txs = hand entries.
    // Returns [{txId, lines: [i...], sum}] and never uses an entry twice.
    const sumMatches = (lines, txs, used) => {
      const taken = used || new Set(), out = [];
      const groups = {};
      lines.forEach(l => {
        const shop = (payeeFromDesc(l.desc) || l.desc || '').toLowerCase().trim();
        if (!shop) return;
        const k = (l.amount > 0 ? '+' : '-') + (l.section || '') + '|' + shop;
        (groups[k] = groups[k] || []).push(l);
      });
      const day = (d) => new Date(d + 'T12:00').getTime() / 864e5;
      Object.values(groups).filter(g => g.length >= 2).forEach(g => {
        g.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
        const type = g[0].amount > 0 ? 'incomes' : 'expenses';
        const word = nameTokens(payeeFromDesc(g[0].desc) || g[0].desc).find(w => w.length >= 3) || '';
        const fits = txs.filter(x => !taken.has(x.id) && x.type === type && x.source !== 'import'
          && (GENERIC_CAT_RE.test(String(x.cat || '').trim()) || (word && [x.payee, x.cat, x.note].some(v => String(v || '').toLowerCase().includes(word)))));
        for (const x of fits.sort((a, b) => a.date < b.date ? -1 : 1)) {
          // Lines of one account from the two weeks before the entry (up to 3 days after it), or only those of
          // its calendar month. Under a catch-all category ("Other") it takes at least 3 small lines.
          const named = word && [x.payee, x.cat, x.note].some(v => String(v || '').toLowerCase().includes(word));
          const near = g.filter(l => day(l.date) >= day(x.date) - 14 && day(l.date) <= day(x.date) + 3);
          const sameMonth = near.filter(l => l.date.slice(0, 7) === x.date.slice(0, 7));
          const total = (s) => s.reduce((t, l) => t + Math.abs(l.amount), 0);
          const tryG = [near, sameMonth].find(s => s.length >= (named ? 2 : 3) && Math.abs(total(s) - x.amount) <= Math.max(1, x.amount * 0.03));
          if (!tryG || tryG.some(l => l.used)) continue;
          taken.add(x.id);
          tryG.forEach(l => { l.used = true; });
          out.push({ txId: x.id, lines: tryG.map(l => l.i), sum: Math.round(total(tryG) * 100) / 100 });
        }
      });
      return out;
    };
