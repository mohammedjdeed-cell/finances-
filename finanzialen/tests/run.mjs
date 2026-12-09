// Automatic checks for the parts that handle money and bank files. Run: npm test
// (npm run compile runs them first, so a broken parser or sum never gets published).
import { readFileSync, readdirSync } from "node:fs";
const dir = new URL("../src/parts/", import.meta.url);
const src = readdirSync(dir).filter(f => /\.(js|jsx)$/.test(f)).sort().map(f => readFileSync(new URL(f, dir), "utf8")).join("");
const slice = (from, to) => src.slice(src.indexOf(from), src.indexOf(to));

// Plain helpers from the top of the app (no React, no browser).
const core = new Function(slice("    const YEARS = ", "    const getPalette = ") +
  "; return { parseCsv, parseBankNumber, parseBankDate, readStatement, readPdfStatement, readMoneyManager, isMoneyManagerSheet, knownAmount, expectedIncome, dateToMonth, TIMELINE };")();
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

// Shop logos
eq("logo: Jack & Jones", shops.merchantLogoFor("jack and jones")?.logo, "web:jackjones.com");
eq("logo: Gold's Gym", shops.merchantLogoFor("Gold's GYM krefeld")?.logo, "web:goldsgym.de");
eq("no logo for plain words", shops.merchantLogoFor("Lebensmittel"), null);

console.log(failed ? `✗ ${failed} failed, ${passed} passed` : `✓ all ${passed} checks passed`);
process.exit(failed ? 1 : 0);
