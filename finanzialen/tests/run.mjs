// Automatic checks for the parts that handle money and bank files. Run: npm test
// (npm run compile runs them first, so a broken parser or sum never gets published).
import { readFileSync } from "node:fs";
import vm from "node:vm";

// The plain parts of the app (no React, Firebase or browser) run here whole, exactly as the
// browser gets them: each file in one shared scope, like the joined app.js.
const PLAIN_PARTS = ["00-calendar.js", "02-bank-import.js", "03-money-basics.js", "06-icons-shops.js"];
const app = vm.createContext({});
for (const f of PLAIN_PARTS) vm.runInContext(readFileSync(new URL(`../src/parts/${f}`, import.meta.url), "utf8"), app, { filename: f });
const pick = (names) => vm.runInContext(`({ ${names} })`, app);
const core = pick("planSavings, cleanAmount, parseCsv, parseBankNumber, parseBankDate, readStatement, readPdfStatement, readMoneyManager, isMoneyManagerSheet, knownAmount, expectedIncome, dateToMonth, TIMELINE, YEARS, monthFigures, buildCalendar, extendOpenPlans, ymOf, ymPos, ymAdd, planIsOpen, paidPlanAmounts, openPlansIn, carryPlans, migratePlans, paydayOf, nextPayOf, fillSalaries, salaryDays, planDueDay, planDueDate, paydayReached, planMonthIdx, accountLive, txCreatedAt, pruneDeletedFromLog, diffForLog, guessMove, MOVE_KINDS, tidyTargetFor, statementEndBalance, payeeFromDesc, readPdfStatement, planNotesCleanup, applyNotesCleanup, undoNotesCleanup, pdfHolder, transferNames, personOfName, isOwnTransferLine, accountForPerson, sumMatches, stdPlanFor, adviseBudget, runScenario, whatIfCase, cleanWhatIf, purchaseDays, itemTotals, PURCHASES_SHOW, PURCHASES_ALL, isSavingsName, transferOfTx, linkSavingsEntry, syncTransfer, savingsProgress, heldForGoals");
const shops = pick("merchantLogoFor, merchantMatch, shortAccountName");

let failed = 0, passed = 0;
const eq = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a === b) passed++; else { failed++; console.error(`✗ ${name}\n   got  ${a}\n   want ${b}`); }
};
// Savings: transfers are not spending, progress comes from the savings accounts, entries can be linked
{
  const row = { startBal: 3000, actualIn: 0, actualEx: 1730, projectedIn: 2600, projectedEx: 1800, endProjectedBalance: 3800, moveInActual: 0, moveOutActual: 500 };
  const f = core.monthFigures(row);
  eq("a transfer into savings is no spending, but leaves the balance", [f.realOut, f.moves, f.now], [1230, -500, 1270]);
  const f2 = core.monthFigures(row, { inn: 0, out: 500, moveIn: 0, moveOut: 500 });
  eq("a transfer dated later this month waits for its day", [f2.realOut, f2.moves, f2.now], [1230, 0, 1770]);
  eq("savings names", ["Savings", "Tagesgeld", "Sparkonto", "ادخار"].map(core.isSavingsName), [true, true, true, true]);
  eq("not savings names", ["Sparkasse", "Spar", "Spare parts", "Groceries", ""].map(core.isSavingsName), [false, false, false, false, false]);

  const id = (iso) => 'tx' + Date.parse(iso).toString(36) + 'ab12';
  const accounts = [{ id: 'm', kind: 'main', balance: 1000, updated: '2026-12-10', checkedAt: Date.parse('2026-12-10T12:00:00Z') }, { id: 's', kind: 'savings', balance: 700, updated: null }];
  const transfers = [
    { id: 't1', date: '2026-10-26', amount: 200, from: 'm', to: 's' }, { id: 't2', date: '2026-11-26', amount: 300, from: 'm', to: 's' },
    { id: 't3', date: '2026-12-02', amount: 100, from: 's', to: 'm' }, { id: 't4', date: '2026-12-30', amount: 999, from: 'm', to: 's' }, { id: 't5', date: '2026-12-03', amount: 50, from: 'm', to: 'x' }];
  const interest = { id: 'i1', date: '2026-12-05', type: 'incomes', cat: 'Interest', amount: 5, account: 's' };
  const p = core.savingsProgress({ accounts, transfers, tx: [interest], total: 700, today: '2026-12-23' });
  eq("savings per month end, worked back from today", p.rows.map(r => [r.ym, r.net, r.balance]), [['2026-09', 0, 295], ['2026-10', 200, 495], ['2026-11', 300, 795], ['2026-12', -95, 700]]);
  eq("this month and the usual pace", [p.thisMonth, p.pace], [-95, 250]);
  eq("later transfers and other accounts are left out", p.moves.map(x => x.id), ['i1', 't3', 't2', 't1']);
  eq("no moves yet: one row, no pace", (({ rows, pace }) => [rows.length, pace])(core.savingsProgress({ accounts, transfers: [], tx: [], total: 0, today: '2026-12-23' })), [2, null]);

  const mk = () => ({ accounts: JSON.parse(JSON.stringify(accounts)), transfers: [], tx: [{ id: id('2026-12-15T10:00:00Z'), date: '2026-12-15', type: 'expenses', cat: 'Savings', amount: 250, account: 'm', note: '' }] });
  const live = (d, i) => core.accountLive(d.accounts[i], d.tx, d.transfers, '2026-12-23').balance;
  const d = mk(), before = live(d, 0);
  eq("linking works once", [core.linkSavingsEntry(d, d.tx[0].id, 's', 'tr1', '2026-12-23'), core.linkSavingsEntry(d, d.tx[0].id, 's', 'tr2', '2026-12-23')], [true, false]);
  eq("linked: main account unchanged, savings gets the money", [before, live(d, 0), live(d, 1), d.transfers.length], [750, 750, 950, 1]);
  core.syncTransfer(d, d.transfers[0], 200, '2026-12-16');
  eq("a changed amount moves both balances", [live(d, 0), live(d, 1), d.transfers[0].amount, d.transfers[0].date], [800, 900, 200, '2026-12-16']);
  const d2 = mk(); d2.accounts[1].updated = '2026-12-20'; core.linkSavingsEntry(d2, d2.tx[0].id, 's', 'tr1', '2026-12-23');
  eq("a savings balance typed in after the entry already has it", live(d2, 1), 700);
}

// Savings planned for later months
{
  const node = (budget) => ({ Jan: { budget, actual: 0 }, Feb: { budget, actual: 0 }, Mrz: { budget, actual: 0 } });
  const d = { categories: { expenses: ['Savings', 'Holiday pot', 'Rent'] }, meta: { expenses: { Savings: { move: 'savings' }, 'Holiday pot': { move: 'savings' }, Rent: {} } },
    values: { 2027: { expenses: { Savings: node(0), 'Holiday pot': node(50), Rent: node(900) } } }, health: { savePct: 10, savSkip: [] } };
  const at = (c) => ['Jan', 'Feb', 'Mrz'].map(m => d.values[2027].expenses[c][m].budget);
  core.planSavings(d, 'Savings', ['2027-01', '2027-02'], 300);
  eq("the month's total is the planned amount, other savings items keep their share", [at('Savings'), at('Holiday pot')], [[250, 250, 0], [50, 50, 50]]);
  core.planSavings(d, 'Savings', ['2027-02'], 0);
  eq("0 plans a month without saving", [at('Savings'), at('Holiday pot'), d.health.savSkip], [[250, 0, 0], [50, 0, 50], ['2027-02']]);
  core.planSavings(d, 'Savings', ['2027-02'], 80);
  eq("planning it again ends that; nothing else changes", [at('Savings'), d.health.savSkip, at('Rent')], [[250, 80, 0], [], [900, 900, 900]]);
  const f = core.monthFigures({ startBal: 100, actualIn: 1000, actualEx: 650, moveInActual: 0, moveOutActual: 400, savMoveActual: -350, projectedIn: 1000, projectedEx: 650 });
  eq("savings and other money moves are told apart", [f.moves, f.movesSav, f.movesOther], [-400, -350, -50]);
}

// Savings in the forecast, goals, and a savings account that pays for something
{
  const r = core.runScenario({ start: 100, months: ['2027-01', '2027-02', '2027-03'], nets: [300, 50, -40], incomes: [1000, 1000, 1000], saves: [20, 0, 0], savePct: 10, savStart: 500 });
  eq("a planned amount counts as it is; other months save first, never more than the month leaves", [r.bal, r.sav, r.put], [[100, 400, 400, 360], [500, 520, 570, 570], [0, 50, 0]]);
  const none = core.runScenario({ start: 100, months: ['2027-01', '2027-02'], nets: [300, 300], incomes: [1000, 1000], savePct: 10, fixed: [true, false] });
  eq("a month planned without saving doesn't use the rule", none.put, [0, 100]);
  eq("what is paid from savings leaves the savings, not the everyday balance", (({ bal, sav }) => [bal, sav])(core.runScenario({ start: 100, months: ['2027-01', '2027-02'], nets: [50, 50], flows: [-120, 0], savStart: 500 })), [[100, 150, 200], [500, 380, 380]]);
  eq("no rule: forecast as before", core.runScenario({ start: 100, months: ['2027-01'], nets: [300] }).bal, [100, 400]);
  eq("goals hold their money, the emergency goal doesn't", core.heldForGoals([{ name: 'Phone', saved: 200 }, { name: 'Emergency fund', saved: 900 }], 1000), 200);
  eq("goals never hold more than there is", core.heldForGoals([{ name: 'Phone', saved: 200 }], 150), 150);
  const s = { id: 's', kind: 'savings', balance: 500, updated: null };
  eq("paid from a savings account that was never checked", core.accountLive(s, [{ id: 'x', date: '2026-12-20', type: 'expenses', cat: 'Sofa', amount: 120, account: 's' }], [], '2026-12-23').balance, 380);
}

// Account balances follow the entries booked to them
{
  const at = (iso) => 'tx' + Date.parse(iso).toString(36) + 'ab12';
  const acc = { id: 'a1', balance: 1000, updated: '2026-12-10', checkedAt: Date.parse('2026-12-10T12:00:00Z') };
  const tx = [
    { id: at('2026-12-11T09:00:00Z'), date: '2026-12-11', type: 'expenses', amount: 50, account: 'a1' },
    { id: at('2026-12-12T09:00:00Z'), date: '2026-12-12', type: 'incomes', amount: 200, account: 'a1' },
    { id: at('2026-12-10T08:00:00Z'), date: '2026-12-10', type: 'expenses', amount: 7, account: 'a1' },   // before the check: already in it
    { id: at('2026-12-10T18:00:00Z'), date: '2026-12-10', type: 'expenses', amount: 3, account: 'a1' },   // same day, after the check
    { id: at('2026-12-11T10:00:00Z'), date: '2026-12-09', type: 'expenses', amount: 9, account: 'a1' },   // dated before the check
    { id: at('2026-12-11T11:00:00Z'), date: '2026-12-20', type: 'expenses', amount: 40, account: 'a1' },  // not due yet
    { id: at('2026-12-11T12:00:00Z'), date: '2026-12-11', type: 'expenses', amount: 99, account: 'b2' },  // other account
    { id: 'txTR', date: '2026-12-11', type: 'expenses', amount: 100, account: 'a1' },                      // made by a transfer
    { id: 'lg_x', date: '2026-12-10', type: 'expenses', amount: 5, account: 'a1' },                         // no time known
  ];
  const r = core.accountLive(acc, tx, [{ id: 'tr1', txId: 'txTR' }], '2026-12-15');
  eq("account live balance", [r.balance, r.delta, r.since.length], [1147, 147, 3]);
  eq("account never checked stays", core.accountLive({ id: 'a1', balance: 0, updated: null }, tx, [], '2026-12-15').balance, 0);
  eq("account edit/delete follows", core.accountLive(acc, tx.slice(1, 2), [], '2026-12-15').balance, 1200);
  eq("tx id time", core.txCreatedAt(at('2026-12-11T09:00:00Z')), Date.parse('2026-12-11T09:00:00Z'));
}
// Plan ahead: what-if cases
{
  const months = ['2027-01', '2027-02', '2027-03'];
  const r = core.runScenario({ start: 100, months, nets: [-50, -100, 20], pay: 60, payFrom: '2027-02', over: 10, raise: 10, raiseFrom: '2027-03', salaryBase: 1000 });
  eq("scenario balances", r.bal, [100, 40, -10, 160]);
  eq("scenario low/zero", [r.low, r.zero, r.end], [2, 2, 160]);
  const w = core.cleanWhatIf({ on: true, cases: { mid: { pay: 1000, start: '2027-04', over: null, raise: 5 } } });
  eq("whatif mid follows average", core.whatIfCase(w, 'mid', 140), { pay: 1000, start: '2027-04', over: 150, raise: 5 });
  eq("whatif worst/best over", [core.whatIfCase(w, 'worst', 140).over, core.whatIfCase(w, 'best', 140).over], [200, 0]);
  const off = core.cleanWhatIf({ on: false, cases: { mid: { pay: 900, raise: 5 } } });
  eq("whatif off = no hidden raise either", [core.whatIfCase(off, 'mid', 0).raise, core.whatIfCase({ ...off, on: true }, 'mid', 0).raise], [0, 5]);
  eq("whatif off = no pay", core.whatIfCase(core.cleanWhatIf({ cases: { mid: { pay: 900 } } }), 'mid', 0).pay, 0);
}

// Money moves: loans, savings and deposits are found by name (and by the IOU list)
{
  const g = (c, l) => core.guessMove(c, l);
  eq("move guesses", ["savings", "Sister Loan (Inflow)", "Sister Repayment", "Lent to djani", "Hause kaution", "sparkasse", "Netto", "Mai  arbeit", "Tante Hilfe"].map(c => g(c, ["Tante Hilfe"])),
    ["savings", "loan", "loan", "loan", "deposit", null, null, null, "loan"]);
}

// Tidy up: shops and loose names find the item they belong to
{
  const names = ["Netto", "Türkischer Markt", "Bäckerei Büsch", "butcher", "Go asia", "yerba mate", "Lebensmittel 🍞🍲", "DM", "Gesundheit ❤️(beauty, medical items)",
    "Intrauterine device (IUD)", "New Yorker", "C&A", "Jack & Jones", "kleidung", "JYSK", "furniture", "MediaMarkt", "electronics", "Action", "kodi", "amazon items",
    "personal items", "essen im freien 🍔", "Café", "christmas markt", "Unterhaltung 🎊", "Geschenke", "Smyths Toys", "Sending to syria", "Mayo's family",
    "Emessa köln", "paper work", "Aldi Talk", "Other"];
  eq("tidy targets", names.map(n => (core.tidyTargetFor(n) || {}).key || null),
    ["groceries", "groceries", "groceries", "groceries", "groceries", "groceries", "groceries", "care", "care", "care", "clothes", "clothes", "clothes", "clothes",
     "furniture", "furniture", "homeElectronics", "homeElectronics", "householdItems", "householdItems", "householdItems", "householdItems", "eatingOut", "eatingOut",
     "entertainment", "entertainment", "gifts", "gifts", "familySupport", "familySupport", null, null, null, null]);
}

const rows = (csv) => core.readStatement(core.parseCsv(csv)).map(x => [x.date, x.desc, x.amount]);

// Statement end balance and payee names
{
  const csv = "Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance\n"
    + "CARD_PAYMENT,Current,2026-12-01 10:00:00,2026-12-01 10:00:00,Lidl,-10.00,0.00,EUR,COMPLETED,90.00\n"
    + "CARD_PAYMENT,Current,2026-12-03 10:00:00,2026-12-03 10:00:00,Edeka,-5.00,0.00,EUR,COMPLETED,85.00\n"
    + "CARD_PAYMENT,Current,2026-12-03 11:00:00,2026-12-03 11:00:00,Netto,-2.50,0.00,EUR,COMPLETED,82.50\n"
    + "CARD_PAYMENT,Current,2026-12-04 11:00:00,,Rewe,-1.00,0.00,EUR,PENDING,\n";
  eq("statement end balance", core.statementEndBalance(core.readStatement(core.parseCsv(csv))), { amount: 82.5, date: "2026-12-03" });
  eq("payee from bank text", ["LIDL DIENSTL 1234 KREFELD", "Kartenzahlung EDEKA Markt", "DM-Drogerie Markt"].map(core.payeeFromDesc), ["Lidl Dienstl", "Edeka Markt", "Dm-drogerie Markt"]);
}

// Numbers and dates as banks write them
eq("number 1.234,50", core.parseBankNumber("1.234,50"), 1234.5);
eq("number -€1,000.00", core.parseBankNumber("-€1,000.00"), -1000);
eq("date 02-11-2026 (Wise)", core.parseBankDate("02-11-2026"), "2026-11-02");
eq("date Aug 5, 2026 (Revolut)", core.parseBankDate("Aug 5, 2026"), "2026-08-05");
eq("date 5. Okt. 2026", core.parseBankDate("5. Okt. 2026"), "2026-10-05");

// Amount fields: only digits and one decimal mark get in
eq("amount letters dropped", core.cleanAmount("12abc,5x"), "12,5");
eq("amount paste 1.234,50 €", core.cleanAmount("1.234,50 €"), "1234,50");
eq("amount paste 1,234.50", core.cleanAmount("1,234.50"), "1234.50");
eq("amount in Arabic digits", [core.cleanAmount("١٢٫٥٠"), core.cleanAmount("۱۲۳"), core.cleanAmount("١٬٢٣٤٫٥")], ["12.50", "123", "1234.5"]);
eq("amount with thousands dots only", core.cleanAmount("12.345.678"), "12345678");
eq("amount one comma, 2 decimals", core.cleanAmount("3,456,7"), "3,45");
eq("amount no minus by default", core.cleanAmount("-20"), "20");
eq("balance keeps minus", core.cleanAmount("-20,5", true), "-20,5");

// Statement layouts
eq("Revolut classic (EN)", rows("Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance\nCARD_PAYMENT,Current,2026-11-25 10:00:00,2026-11-25 11:00:00,Netto,-12.50,0.00,EUR,COMPLETED,100\n"), [["2026-11-25", "Netto", -12.5]]);
eq("Revolut classic (DE)", rows("Art,Produkt,Datum des Beginns,Datum des Abschlusses,Beschreibung,Betrag,Gebühr,Währung,Status,Saldo\nKARTENZAHLUNG,Aktuell,2026-11-25 10:00:00,2026-11-25 11:00:00,Netto,-12.50,0.00,EUR,ABGESCHLOSSEN,100\n"), [["2026-11-25", "Netto", -12.5]]);
eq("Money out / Money in", rows("Date,Description,Money out,Money in,Balance\n\"Nov 25, 2026\",Netto,12.50,,100.00\n\"Nov 26, 2026\",Salary,,1722.00,1822.00\n"), [["2026-11-25", "Netto", -12.5], ["2026-11-26", "Salary", 1722]]);
eq("Wise", rows("\"TransferWise ID\",Date,Amount,Currency,Description,Merchant\nCARD-1,02-11-2026,-3.29,EUR,\"Card transaction of 3.29 EUR issued by Google\",\"Google Play\"\n"), [["2026-11-02", "Google Play", -3.29]]);
const cons = core.readStatement(core.parseCsv("\"Personal Account (EUR)\",,,\n\"Transaction statement\",,,\nDate,Description,Category,\"Money in/out\",Balance\n\"Nov 3, 2026\",Netto,Merchant,-€12.50,€87.50\nTotal,,,€0.00,\n\"Joint Account (EUR)\",,,\n\"Transaction statement\",,,\nDate,Description,Category,\"Money in/out\",Balance\n\"Nov 7, 2026\",Action,Merchant,-€25.69,€645.82\n"));
eq("consolidated: rows and accounts", cons.map(x => [x.desc, x.amount, x.section]), [["Netto", -12.5, "Personal Account (EUR)"], ["Action", -25.69, "Joint Account (EUR)"]]);
eq("unknown column names (fallback)", rows("When,Who,Kind,Paid out,Paid in,Balance\n\"Nov 3, 2026\",Netto,Card,€12.50,,€87.50\n\"Nov 5, 2026\",Mai,Transfer,,€100.00,€187.50\n"), [["2026-11-03", "Netto", -12.5], ["2026-11-05", "Mai", 100]]);
eq("PDF lines (Sparkasse)", core.readPdfStatement(["17.08.2026 elektr. Überweisung -79,00", "SWK ENERGIE GMBH DATUM 17.08.2026", "Kontostand am 31.08.2026 um 20:04 Uhr 16,50"]).map(x => [x.date, x.desc, x.amount]), [["2026-08-17", "SWK ENERGIE GMBH · elektr. Überweisung", -79]]);

// Money basics
eq("known amount: paid wins over plan", core.knownAmount({ budget: 50, actual: 49.99 }), 49.99);
eq("known amount: plan when unpaid", core.knownAmount({ budget: 50, actual: 0 }), 50);
eq("month of a date", core.dateToMonth("2026-12-09"), { yr: 2026, m: "Dez" });

// The app's months: start fixed in May 2026, end rolls to December two years ahead, forever
const cal = (iso) => { const c = core.buildCalendar(new Date(iso)); const l = c.timeline[c.timeline.length - 1]; return [c.timeline[0], `${l.yr}|${l.m}`, c.years.length]; };
eq("calendar in 2026 ends Dec 2028", cal("2026-12-11"), [{ yr: 2026, m: "Mai" }, "2028|Dez", 3]);
eq("calendar in 2027 ends Dec 2029", cal("2027-01-01"), [{ yr: 2026, m: "Mai" }, "2029|Dez", 4]);
eq("calendar in 2031 ends Dec 2033", cal("2031-06-15"), [{ yr: 2026, m: "Mai" }, "2033|Dez", 8]);
eq("calendar in 2060 ends Dec 2062 (no last year)", cal("2060-02-01"), [{ yr: 2026, m: "Mai" }, "2062|Dez", 37]);
eq("first year starts in May", core.buildCalendar(new Date("2027-01-01")).monthsFor(2026)[0], "Mai");
eq("live calendar reaches 2 years past today", core.YEARS[core.YEARS.length - 1] >= new Date().getFullYear() + 2, true);
eq("dates outside the months are refused", core.dateToMonth("2026-04-30"), null);

// A new year rolls in: open-ended plans and targets carry on, ended ones don't
{
  const c = core.buildCalendar(new Date("2027-01-01")), tl = c.timeline;
  const oldEnd = tl.findIndex(p => p.yr === 2028 && p.m === "Dez");
  const values = {}, targets = { groceries: {} };
  c.years.forEach(yr => { values[yr] = { incomes: {}, expenses: {} }; targets.groceries[yr] = {};
    ["Miete", "Rundfunk", "Kurs", "Kaution", "Gehalt"].forEach(cat => { values[yr][cat === "Gehalt" ? "incomes" : "expenses"][cat] = {}; });
    c.monthsFor(yr).forEach(m => { ["Miete", "Rundfunk", "Kurs", "Kaution"].forEach(cat => { values[yr].expenses[cat][m] = { budget: 0, actual: 0 }; });
      values[yr].incomes.Gehalt[m] = { budget: 0, actual: 0 }; targets.groceries[yr][m] = 0; }); });
  tl.forEach((p, i) => { if (i > oldEnd) return;
    values[p.yr].expenses.Miete[p.m].budget = i === 0 ? 900 : 800;              // monthly, different first payment
    if (i % 3 === 0) values[p.yr].expenses.Rundfunk[p.m].budget = 55.08;      // quarterly
    if (p.yr === 2027) values[p.yr].expenses.Kurs[p.m].budget = 100;          // ended in 2027
    values[p.yr].incomes.Gehalt[p.m].budget = 2000;
    targets.groceries[p.yr][p.m] = i === oldEnd ? 450 : 400; });
  values[2028].expenses.Kaution.Dez.budget = 1500;                            // one-time
  values[2029].expenses.Miete.Mrz.budget = 850;                               // already planned: kept
  const s = core.extendOpenPlans({ values, targets, meta: { expenses: { Kaution: { oneTime: true } }, incomes: {} } }, tl, oldEnd);
  const year = (type, cat) => c.monthsFor(2029).map(m => s.values[2029][type][cat][m].budget);
  eq("monthly plan carries into the new year", year("expenses", "Miete"), [800, 800, 850, 800, 800, 800, 800, 800, 800, 800, 800, 800]);
  eq("quarterly plan keeps its rhythm", year("expenses", "Rundfunk"), [0, 55.08, 0, 0, 55.08, 0, 0, 55.08, 0, 0, 55.08, 0]);
  eq("income carries on too", year("incomes", "Gehalt")[11], 2000);
  eq("a plan that ended stays ended", year("expenses", "Kurs"), Array(12).fill(0));
  eq("one-time items are not repeated", year("expenses", "Kaution"), Array(12).fill(0));
  eq("group target carries on from the last month", c.monthsFor(2029).map(m => s.targets.groceries[2029][m]), Array(12).fill(450));
  eq("old months are untouched", s.values[2028].expenses.Miete.Nov.budget, 800);
  const again = JSON.stringify(s);
  core.extendOpenPlans(s, tl, tl.length - 1);
  eq("nothing to do when the range didn't grow", JSON.stringify(s) === again, true);
}

// The shared month figures: Now and month end always agree
const row = { startBal: 645, actualIn: 3354, actualEx: 2982, projectedIn: 3354, projectedEx: 3026, endProjectedBalance: 973 };
const f1 = core.monthFigures(row, { inn: 369, out: 0 });
eq("now leaves out money booked for later", f1.now, 648);
eq("still coming in = what's booked for later", f1.stillIn, 369);
eq("now + still in − still out = month end", Math.round(f1.now + f1.stillIn - f1.stillOut), row.endProjectedBalance);
const f2 = core.monthFigures(row);
eq("without later entries: now = start + in − out", f2.now, 1017);
eq("no figures before the starting month", core.monthFigures({ startBal: null }), null);

// Shop logos
eq("logo: Jack & Jones", shops.merchantLogoFor("jack and jones")?.logo, "web:jackjones.com");
eq("logo: Gold's Gym", shops.merchantLogoFor("Gold's GYM krefeld")?.logo, "web:goldsgym.de");
eq("no logo for plain words", shops.merchantLogoFor("Lebensmittel"), null);

// Account labels next to a bank logo
eq("short name: Revolut Joint", shops.shortAccountName("Revolut Joint"), "Joint");
eq("short name: volksbank mai", shops.shortAccountName("volksbank mai"), "Mai");
eq("short name: bank only stays", shops.shortAccountName("Sparkasse"), "Sparkasse");
eq("short name: ING Tagesgeld", shops.shortAccountName("ING Tagesgeld"), "Tagesgeld");
eq("short name: Mai Postbank", shops.shortAccountName("Mai Postbank"), "Mai");
eq("short name: Deutsche Bank Mai", shops.shortAccountName("Deutsche Bank Mai"), "Mai");
eq("short name: no bank stays", shops.shortAccountName("mai savings"), "mai savings");

// Planned spending: plans sit on top of items, move on when unpaid, and old one-off budgets migrate once
{
  eq("ym helpers", [core.ymOf(2026, "Dez"), core.ymAdd("2026-12", 1), core.ymAdd("2027-01", -3), core.ymPos("2027-03").m], ["2026-12", "2027-01", "2026-10", "Mrz"]);
  const s = { tx: [{ id: "t1", type: "expenses", cat: "Familie", amount: 320 }], plans: [
    { id: "a", cat: "MediaMarkt", amount: 900, ym: "2026-12", paid: null },
    { id: "b", cat: "Familie", amount: 300, ym: "2026-12", paid: { txId: "t1", amount: 320, date: "2026-12-08" } },
    { id: "c", cat: "Laser", amount: 600, ym: "2026-12", paid: { txId: "gone", amount: 600, date: "2026-12-01" } },
    { id: "d", cat: "Alt", amount: 50, ym: "2026-05", paid: null },
    { id: "e", cat: "Later", amount: 70, ym: "2027-02", paid: null }] };
  eq("open plans: paid one stays closed, deleted entry reopens", core.openPlansIn(s, "2026-12").map(p => p.id), ["a", "c"]);
  eq("paid plans: amount from the entry, unlinked ones ignored", core.paidPlanAmounts({ plans: s.plans, tx: [{ ...s.tx[0], date: "2026-12-08", amount: 325 }, { id: "x", type: "expenses", cat: "Familie", date: "2026-12-09", amount: 5 }] }), { "2026-12|Familie": 325 });
  eq("carry: unpaid recent plans move, old and future stay", core.carryPlans(s, "2027-01").map(p => p.id), ["a", "c"]);
  eq("carry: moved to January", s.plans.map(p => p.ym), ["2027-01", "2026-12", "2027-01", "2026-05", "2027-02"]);
  const v = (b, a) => ({ budget: b, actual: a });
  const m = { tx: [{ id: "x1", type: "expenses", cat: "MediaMarkt one-off", amount: 880, date: "2026-12-10" }],
    categories: { expenses: ["MediaMarkt", "MediaMarkt one-off", "Laser", "Miete", "Old"] },
    meta: { expenses: { MediaMarkt: {}, "MediaMarkt one-off": { oneTime: true }, Laser: { oneTime: true }, Miete: {}, Old: { oneTime: true } } },
    icons: { "MediaMarkt one-off": { kind: "brand" } },
    values: { 2026: { expenses: { MediaMarkt: { Dez: v(0, 25) }, "MediaMarkt one-off": { Dez: v(900, 880) }, Laser: { Dez: v(0, 0), Mai: v(0, 0) }, Miete: { Dez: v(800, 0) }, Old: { Mai: v(40, 0) } } },
      2027: { expenses: { MediaMarkt: { Jan: v(0, 0) }, "MediaMarkt one-off": { Jan: v(300, 0) }, Laser: { Jan: v(600, 0) }, Miete: { Jan: v(800, 0) }, Old: { Jan: v(0, 0) } } } } };
  core.migratePlans(m, "2026-09");
  eq("migrate: unpaid one-time budgets become plans (shop one-offs go to the shop)", m.plans.map(p => [p.cat, p.amount, p.ym]).sort(), [["Laser", 600, "2027-01"], ["MediaMarkt", 300, "2027-01"]]);
  eq("migrate: budgets cleared, bills untouched", [m.values[2027].expenses.Laser.Jan.budget, m.values[2027].expenses.Miete.Jan.budget, m.values[2026].expenses.Old.Mai.budget], [0, 800, 40]);
  eq("migrate: one-off item merged into the shop", [m.categories.expenses.includes("MediaMarkt one-off"), m.tx[0].cat, m.values[2026].expenses.MediaMarkt.Dez.actual, "MediaMarkt one-off" in m.icons], [false, "MediaMarkt", 905, false]);
  const again = core.migratePlans(m, "2026-09").plans.length;
  eq("migrate runs once", again, 2);
  eq("payday defaults to 24, plans due by the 23rd", [core.paydayOf({}), core.planDueDay({})], [24, 23]);
  eq("payday setting is used", core.planDueDay({ payday: 26 }), 25);
  eq("before payday: plans are for this month", core.planMonthIdx({}, 7, new Date(2026, 11, 23)), 7);
  eq("from payday on: plans are for next month", core.planMonthIdx({}, 7, new Date(2026, 11, 24)), 8);

  // Two paychecks: the next money day is whichever salary comes first.
  const two = { categories: { incomes: ["Job A", "Job B", "Sperrkonto"] }, meta: { incomes: {
    "Job A": { salary: true, payDay: 1 }, "Job B": { salary: true, payDay: 15 }, "Sperrkonto": { payDay: 3 } } }, values: {} };
  eq("salary days", core.salaryDays(two), [1, 15]);
  eq("next pay: before the 15th", core.nextPayOf(two, new Date(2027, 0, 5)), { day: 15, off: 0 });
  eq("next pay: after the 15th it's the 1st next month", core.nextPayOf(two, new Date(2027, 0, 20)), { day: 1, off: 1 });
  eq("no salaries: main payday", core.nextPayOf({ payday: 24 }, new Date(2027, 0, 20)), { day: 24, off: 0 });
  const ended = { ...two, meta: { incomes: { ...two.meta.incomes, "Job B": { salary: true, payDay: 15, salaryEnd: "2026-12" } } } };
  eq("an ended salary no longer counts", core.nextPayOf(ended, new Date(2027, 0, 5)), { day: 1, off: 1 });
  // A pay day of 29-31 is the month's last day in shorter months.
  const late31 = { categories: { incomes: ["Job"] }, meta: { incomes: { "Job": { salary: true, payDay: 31 } } }, values: {} };
  eq("salary on the 31st: 28 Feb is payday", core.nextPayOf(late31, new Date(2027, 1, 28)), { day: 31, off: 1 });
  eq("salary on the 31st: 27 Feb is before it", core.nextPayOf(late31, new Date(2027, 1, 27)), { day: 31, off: 0 });
  eq("payday 31 reached on 30 Apr", [core.paydayReached({ payday: 31 }, new Date(2027, 3, 30)), core.paydayReached({ payday: 31 }, new Date(2027, 3, 29))], [true, false]);
  eq("plan due day before a 31st payday in Feb", core.planDueDate({ payday: 31 }, "2027-02").getDate(), 27);

  // Salaries run on: empty months ahead get the usual amount (median of the last 3), up to the last month.
  const tl = [{ yr: 2026, m: "Okt" }, { yr: 2026, m: "Nov" }, { yr: 2026, m: "Dez" }, { yr: 2027, m: "Jan" }, { yr: 2027, m: "Feb" }, { yr: 2027, m: "Mrz" }];
  const nd = (b, a) => ({ budget: b, actual: a });
  const sal = { categories: { incomes: ["Job"] }, meta: { incomes: { Job: { salary: true, payDay: 25, salaryEnd: "2027-02" } } },
    values: { 2026: { incomes: { Job: { Okt: nd(0, 2000), Nov: nd(0, 3500), Dez: nd(0, 2100) } } },
      2027: { incomes: { Job: { Jan: nd(0, 0), Feb: nd(2400, 0), Mrz: nd(2100, 0) } } } } };
  core.fillSalaries(sal, tl, 3);
  eq("salary: empty month filled with the median (a bonus month doesn't count)", sal.values[2027].incomes.Job.Jan.budget, 2100);
  eq("salary: a planned raise stays", sal.values[2027].incomes.Job.Feb.budget, 2400);
  eq("salary: nothing after the last month", sal.values[2027].incomes.Job.Mrz.budget, 0);
}

// History keeps no trace of deleted receipts
{
  const a = { id: "t1", type: "expenses", cat: "Geschenke", date: "2026-12-01", amount: 11.08 };
  const b = { id: "t2", type: "expenses", cat: "Netto", date: "2026-12-01", amount: 5 };
  const added = core.diffForLog({ tx: [] }, { tx: [a, b] });
  eq("added lines carry the receipt id", added.map(e => e.id), ["t1", "t2"]);
  const del = core.diffForLog({ tx: [a, b] }, { tx: [b] });
  const log = core.pruneDeletedFromLog([...added, ...del], [b]);
  eq("deleting a receipt removes its lines and logs no delete", log.map(e => e.c), ["Netto"]);
  const legacy = [{ k: "tx+", ty: "expenses", c: "Geschenke", d: "2026-12-01", a: 11.08 }, { k: "tx-", ty: "expenses", c: "Geschenke", d: "2026-12-01", a: 11.08 },
    { k: "tx+", ty: "expenses", c: "Netto", d: "2026-12-01", a: 5 }, { k: "plan", c: "Miete", p: "2026|Dez", o: 0, n: 800 }];
  eq("old lines: deleted receipts hidden, kept ones and plan changes stay", core.pruneDeletedFromLog(legacy, [b]).map(e => e.k + e.c), ["tx+Netto", "planMiete"]);
}

// Notes cleanup: old item names leave entry notes, shops become payees, month bullets find their entry
{
  const st = {
    categories: { expenses: ['Household items', 'Bills', 'Edeka', 'TEDi'], incomes: [] },
    meta: { expenses: { 'Household items': {}, Bills: { note: 'IBAN DE..' }, Edeka: {}, TEDi: {} }, incomes: {} },
    log: [{ c: 'amazon items' }, { c: 'internet/ Handy' }],
    tx: [
      { id: 'a', type: 'expenses', cat: 'Household items', date: '2026-11-28', note: 'amazon items · meat thermometer' },
      { id: 'b', type: 'expenses', cat: 'Household items', date: '2026-11-26', note: 'amazon items' },
      { id: 'c', type: 'expenses', cat: 'Bills', date: '2026-06-05', note: 'internet/ Handy', source: 'legacy' },
      { id: 'd', type: 'expenses', cat: 'Bills', date: '2026-06-01', note: 'Gas/ Heißung', source: 'legacy' },
      { id: 'e', type: 'expenses', cat: 'Household items', date: '2026-05-01', note: 'furniture from Vormieter', source: 'legacy' },
      { id: 'f', type: 'expenses', cat: 'Edeka', date: '2026-11-10', note: 'emergency/ water cutoff' },
      { id: 'g', type: 'expenses', cat: 'TEDi', date: '2026-10-11', note: '' },
      { id: 'h', type: 'expenses', cat: 'TEDi', date: '2026-11-11', note: '' },
      { id: 'i', type: 'expenses', cat: 'TEDi', date: '2026-11-06', note: '' },
      { id: 'j', type: 'expenses', cat: 'Household items', date: '2026-11-02', note: 'TEDi · 6 liters pot', payee: 'Woolworth' },
    ],
    notes: { expenses: { TEDi: { '2026_Okt': ['kitchen things'], '2026_Nov': ['notebooks', 'pot lid'] } }, incomes: {} },
  };
  const plan = core.planNotesCleanup(st);
  const by = Object.fromEntries(plan.changes.map(c => [c.id, [c.note, c.payee]]));
  eq("notes: shop prefix to payee", by.a, ['meat thermometer', 'Amazon']);
  eq("notes: shop-only note to payee", by.b, ['', 'Amazon']);
  eq("notes: legacy column names dropped", [by.c, by.d], [['', ''], ['', '']]);
  eq("notes: real notes kept", [by.e, by.f], [undefined, undefined]);
  eq("notes: one bullet, one entry", by.g, ['kitchen things', '']);
  eq("notes: existing payee kept", by.j, ['6 liters pot', 'Woolworth']);
  eq("notes: unmatched bullets to item note", plan.catNotes, { 'expenses|TEDi': '11/2026: notebooks · pot lid' });
  const d = JSON.parse(JSON.stringify(st));
  core.applyNotesCleanup(d, plan, '2026-12-17');
  eq("notes: applied", [d.tx[0].note, d.tx[0].payee, d.meta.expenses.TEDi.note, Object.keys(d.notes.expenses).length, d.notesUndo.n], ['meat thermometer', 'Amazon', '11/2026: notebooks · pot lid', 0, 7]);
  core.undoNotesCleanup(d);
  eq("notes: undo restores", [d.tx[0].note, d.tx[0].payee, d.tx[9].payee, d.meta.expenses.TEDi.note, d.notes.expenses.TEDi['2026_Nov'].length, d.notesKept], ['amazon items · meat thermometer', undefined, 'Woolworth', undefined, 2, true]);
}

// Revolut PDF statement (consolidated: one table per account, wrapped names, savings interest skipped)
{
  const lines = ["Custom Statement", "Revolut Bank UAB", "Current Accounts Transaction Statements", "Personal Account (EUR)", "Transaction statement",
    "Money in Tax Other", "Date   Description   Category   Balance   Fees", "/out   withheld taxes  ",
    "Jul 16, 2026   Payment from ALEX Top up   €100.00   €100.00   €0.00   €0.00   €0.00",
    "Jul 17, 2026   Card Delivery Fee   Merchant   -€7.99   €92.01   €0.00   €0.00   €7.99",
    "Jul 30, 2026   Transfer from SAM & Others   €1,050.00   €1,142.01   €0.00   €0.00   €0.00", "ALEX EXAMPLE",
    "Total   €1,142.01   €0.00   €0.00   €7.99", "Custom Statement", "Jul 15, 2026 - Dec 17, 2026", "Generated on the Dec 17, 2026",
    "Joint Account (EUR)", "Transaction statement", "Date   Description   Category   Balance   Fees",
    "Sep 9, 2026   Tedi   Merchant   -€29.00   €71.00   €0.00   €0.00   €0.00",
    "Savings (EUR)", "Transaction statement (only interest receipt)", "9/7/26 Net Interest Paid for Sep 7, 2026   2.25%   €0.03   €0.00   €0.00   €0.00   €0.03"];
  const r = core.readPdfStatement(lines);
  eq("revolut pdf rows", r.map(x => [x.date, x.desc, x.amount, x.kind, x.section]), [
    ["2026-07-16", "Payment from ALEX", 100, "TOPUP", "Personal Account (EUR)"],
    ["2026-07-17", "Card Delivery Fee", -7.99, "MERCHANT", "Personal Account (EUR)"],
    ["2026-07-30", "Transfer from SAM & ALEX EXAMPLE", 1050, "OTHERS", "Personal Account (EUR)"],
    ["2026-09-09", "Tedi", -29, "MERCHANT", "Joint Account (EUR)"]]);
  eq("revolut pdf balance", r[2].balance, 1142.01);
}

// Own money moves: names, accounts by nickname, many lines typed in as one entry (synthetic people)
{
  const members = { me: 'Alex', partner: 'Sam' }, holder = 'ALEX STONE';
  eq("holder from pdf", core.pdfHolder(["Custom Statement", "Generated on the Dec 17, 2026", "ALEX STONE", "Some Street"]), 'ALEX STONE');
  eq("names in transfer", core.transferNames("Transfer to SAM RIVER & ALEX STONE"), ['SAM RIVER', 'ALEX STONE']);
  eq("who is who", ["ALEX STONE", "Alex Bob Stone", "Alex Brown", "Kim Stone", "Sam River", "Samuel X"].map(n => core.personOfName(n, members, holder)),
    ['me', 'me', '', '', 'partner', '']);
  const own = (desc, kind) => core.isOwnTransferLine({ desc, kind }, members, holder);
  eq("own transfers", [own("Transfer to SAM RIVER & ALEX STONE", 'OTHERS'), own("Payment from ALEX STONE", 'TOPUP'), own("Payment from PAYBACK E.V.", 'TOPUP'),
    own("Transfer from Kim Stone", 'OTHERS'), own("Transfer from Alex Brown", 'OTHERS'), own("To Instant Access Savings", 'OTHERS'), own("Netto", 'MERCHANT')],
    [true, true, false, false, false, true, false]);
  const accounts = [{ id: 'a1', name: 'Revolut Stone', kind: 'main' }, { id: 'a2', name: 'Revolut Bunny', kind: 'main' }, { id: 'a3', name: 'Revolut Joint', kind: 'main' },
    { id: 'a4', name: 'Bank sam', kind: 'gateway' }, { id: 'a5', name: 'Revolut sam savings', kind: 'savings' }, { id: 'a6', name: 'Wise Stone', kind: 'gateway' }, { id: 'a7', name: 'Cash', kind: 'cash' }];
  const acc = (who, not) => core.accountForPerson(who, accounts, /revolut/i, members, holder, not);
  eq("accounts by nickname", [acc('me'), acc('partner'), acc('joint'), acc('me', 'a1')], ['a1', 'a2', 'a3', 'a6']);
  const lines = [['2026-12-09', -3], ['2026-12-09', -6], ['2026-12-12', -6], ['2026-12-14', -6], ['2026-12-14', -1.25], ['2026-12-16', -5], ['2026-12-16', -5]]
    .map(([date, amount], i) => ({ i, date, amount, desc: 'Streamy Live' })).concat([{ i: 9, date: '2026-12-10', amount: -12, desc: 'Netto' }]);
  const txs = [{ id: 't1', type: 'expenses', cat: 'Other', amount: 32, date: '2026-12-16' }, { id: 't2', type: 'expenses', cat: 'Food', amount: 12, date: '2026-12-10' }];
  eq("lines typed in as one entry", core.sumMatches(lines, txs), [{ txId: 't1', lines: [0, 1, 2, 3, 4, 5, 6], sum: 32.25 }]);
  eq("one entry covers once", core.sumMatches(lines, txs, new Set(['t1'])), []);
}

eq("standard plan", [core.stdPlanFor('groceries', 'modest', 2), core.stdPlanFor('groceries', 'average', 2), core.stdPlanFor('groceries', 'modest', 1), core.stdPlanFor('clothing', 'modest', 3), core.stdPlanFor('xyz', 'modest', 2)], [420, 560, 280, 85, null]);

{
  const base = { income: 2500, bills: [{ cat: 'Rent', amount: 1200 }, { cat: 'Netflix', amount: 15, sub: true }], plans: [{ id: 'p1', cat: 'Phone', amount: 300 }],
    groups: [{ id: 'groceries', target: 500, avg3: 450, std: 420 }, { id: 'leisure', target: 300, avg3: 150, std: 180 }, { id: 'clothing', target: 150, avg3: 200, std: 70 }], save: 200, buffer: 100 };
  const a = core.adviseBudget(base);
  eq("adviser: short month", [a.before, a.steps.map(s => [s.kind, s.id, s.to]), a.after], [-165, [['limit', 'leisure', 150], ['limit', 'groceries', 485]], 0]);
  const b = core.adviseBudget({ ...base, income: 3000 });
  eq("adviser: spare month", [b.steps.length, b.spare], [0, 335]);
  const over = core.adviseBudget({ ...base, income: 3000, groups: base.groups.map(g => g.id === 'leisure' ? { ...g, spent: 700 } : g) });
  eq("adviser: a limit already passed counts with what was spent", [over.before, over.steps.some(s => s.id === 'leisure')], [-65, false]);
  const c = core.adviseBudget({ ...base, income: 1500 });
  eq("adviser: still short", [c.steps.map(s => s.kind).join(','), c.short, c.covered], ['limit,limit,limit,plan,sub,save', 228, false]);
}

// Category cards list purchases: newest first, a section per day, long lists cut with a count
{
  const at = (iso) => 'tx' + Date.parse(iso).toString(36) + 'cd34';
  const e = (id, date, cat, amount, extra = {}) => ({ id, date, cat, amount, type: 'expenses', ...extra });
  const list = [
    e(at('2026-12-14T09:00:00Z'), '2026-12-14', 'Furniture', 65),
    e(at('2026-12-14T18:00:00Z'), '2026-12-14', 'Home electronics', 16),      // same day, typed later: first
    e(at('2026-12-16T10:00:00Z'), '2026-12-16', 'Household items', 24.6),
    e('lg_2026_Dez_e_x', '2026-12-01', 'Furniture', 10, { undated: true }),   // no day: last
  ];
  const r = core.purchaseDays(list);
  eq("purchases: days newest first", r.days.map(d => [d.key, d.items.map(x => x.amount), d.total, d.n]),
    [['2026-12-16', [24.6], 24.6, 1], ['2026-12-14', [16, 65], 81, 2], ['', [10], 10, 1]]);
  eq("purchases: short list whole", [r.count, r.hidden], [4, 0]);
  const many = Array.from({ length: 11 }, (_, i) => e(at(`2026-12-${String(i + 1).padStart(2, '0')}T09:00:00Z`), `2026-12-${String(i + 1).padStart(2, '0')}`, 'Groceries', 10 + i));
  const cut = core.purchaseDays(many);
  eq("purchases: long list cut", [cut.days.length, cut.days[0].key, cut.hidden, core.PURCHASES_SHOW], [6, '2026-12-11', 5, 6]);
  eq("purchases: expanded shows all", core.purchaseDays(many, true).hidden, 0);
  eq("purchases: up to 8 never cut", core.purchaseDays(many.slice(0, core.PURCHASES_ALL)).hidden, 0);
  // A day split by the cut still shows its whole total
  const split = [...many.slice(0, 5), e(at('2026-12-06T10:00:00Z'), '2026-12-06', 'Drinks', 5), e(at('2026-12-06T11:00:00Z'), '2026-12-06', 'Drinks', 7),
    e(at('2026-12-05T11:00:00Z'), '2026-12-05', 'Drinks', 1), e(at('2026-12-05T12:00:00Z'), '2026-12-05', 'Drinks', 2), e(at('2026-12-04T08:00:00Z'), '2026-12-04', 'Drinks', 3)];
  const s2 = core.purchaseDays(split);
  eq("purchases: cut day keeps full total", s2.days.map(d => [d.key, d.items.length, d.total, d.n]), [['2026-12-06', 2, 12, 2], ['2026-12-05', 3, 17, 3], ['2026-12-04', 1, 16, 2]]);
  eq("items: totals biggest first", core.itemTotals(list), [['Furniture', 75, 2], ['Household items', 24.6, 1], ['Home electronics', 16, 1]]);
}

console.log(failed ? `✗ ${failed} failed, ${passed} passed` : `✓ all ${passed} checks passed`);
process.exit(failed ? 1 : 0);
