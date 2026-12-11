// Automatic checks for the parts that handle money and bank files. Run: npm test
// (npm run compile runs them first, so a broken parser or sum never gets published).
import { readFileSync, readdirSync } from "node:fs";
const dir = new URL("../src/parts/", import.meta.url);
const src = readdirSync(dir).filter(f => /\.(js|jsx)$/.test(f)).sort().map(f => readFileSync(new URL(f, dir), "utf8")).join("");
const slice = (from, to) => src.slice(src.indexOf(from), src.indexOf(to));

// Plain helpers from the top of the app (no React, no browser).
const core = new Function(slice("    const YEARS = ", "    const getPalette = ") +
  "; return { cleanAmount, parseCsv, parseBankNumber, parseBankDate, readStatement, readPdfStatement, readMoneyManager, isMoneyManagerSheet, knownAmount, expectedIncome, dateToMonth, TIMELINE, monthFigures };")();
const shops = new Function(slice("    const BRANDS = ", "    const autoIcon = (name)").replace(/const MERCHANT_INFO = \{.*\};/, "") + "; return { merchantLogoFor, merchantMatch };")();

let failed = 0, passed = 0;
const eq = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a === b) passed++; else { failed++; console.error(`✗ ${name}\n   got  ${a}\n   want ${b}`); }
};
const rows = (csv) => core.readStatement(core.parseCsv(csv)).map(x => [x.date, x.desc, x.amount]);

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

console.log(failed ? `✗ ${failed} failed, ${passed} passed` : `✓ all ${passed} checks passed`);
process.exit(failed ? 1 : 0);
