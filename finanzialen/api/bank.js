// Bank sync through Enable Banking (open banking, PSD2): the bank lines come straight from the bank
// instead of a downloaded statement. Runs on Vercel, so the Enable Banking key never reaches the browser.
//
// Environment variables (Vercel → Project → Settings → Environment Variables):
//   ENABLE_BANKING_APP_ID  the application ID from enablebanking.com → API applications
//   ENABLE_BANKING_KEY     the whole private key file (<app id>.pem) that was downloaded when the app was registered
//   ALLOWED_EMAILS         the same list as for the assistant: Google accounts allowed to use it
import { createPrivateKey } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, SignJWT } from "jose";

export const config = { maxDuration: 60 };

const API = "https://api.enablebanking.com";
const FIREBASE_PROJECT_ID = "finances-ed83f";
const FIREBASE_KEYS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
);

const fail = (res, status, error, detail) => res.status(status).json({ error, ...(detail ? { detail } : {}) });

// Enable Banking wants every call signed by the application's own key (RS256, kid = app ID).
let cachedKey = null;
const appKey = () => {
  if (!cachedKey) {
    // Vercel keeps line breaks, but a key pasted as one line with "\n" in it works too.
    const pem = String(process.env.ENABLE_BANKING_KEY || "").replace(/\\n/g, "\n").trim();
    cachedKey = createPrivateKey(pem);
  }
  return cachedKey;
};
const appToken = () => new SignJWT({})
  .setProtectedHeader({ alg: "RS256", typ: "JWT", kid: process.env.ENABLE_BANKING_APP_ID })
  .setIssuer("enablebanking.com").setAudience("api.enablebanking.com")
  .setIssuedAt().setExpirationTime("1h")
  .sign(appKey());

const eb = async (method, path, body) => {
  const resp = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${await appToken()}`, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await resp.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  if (!resp.ok) {
    const err = new Error("enable_banking");
    err.status = resp.status;
    err.detail = (json && (json.message || json.error || json.detail)) || text.slice(0, 200);
    throw err;
  }
  return json;
};

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const text = (v, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// One bank line in the shape the app's statement import already reads.
const toLine = (x) => {
  const amt = Number(x.transaction_amount?.amount);
  if (!isFinite(amt) || !amt) return null;
  const out = x.credit_debit_indicator === "DBIT";
  const other = out ? x.creditor?.name : x.debtor?.name;
  const info = Array.isArray(x.remittance_information) ? x.remittance_information.join(" ") : text(x.remittance_information);
  const desc = [text(other, 80), text(info, 140)].filter(Boolean).join(" · ") || text(x.bank_transaction_code?.description, 80) || "?";
  const date = [x.booking_date, x.value_date, x.transaction_date].find((d) => ISO_DAY.test(d || ""));
  if (!date) return null;
  return {
    ref: text(x.entry_reference, 120) || text(x.transaction_id, 120) || "",
    date,
    desc: desc.slice(0, 200),
    amount: Math.round((out ? -Math.abs(amt) : Math.abs(amt)) * 100) / 100,
    currency: text(x.transaction_amount?.currency, 3).toUpperCase() || "EUR",
    state: x.status === "PDNG" ? "PENDING" : "COMPLETED",
  };
};

const actions = {
  // Banks of one country, for the picker.
  async banks(body) {
    const country = /^[A-Z]{2}$/.test(body.country || "") ? body.country : "DE";
    const r = await eb("GET", `/aspsps?country=${country}&psu_type=personal`);
    return { banks: (r.aspsps || []).map((a) => ({ name: a.name, country: a.country, logo: a.logo || "", days: Math.floor((a.maximum_consent_validity || 7776000) / 86400) })) };
  },
  // Start the bank's own sign-in; the browser goes to the returned url and comes back with ?code=.
  async start(body) {
    const name = text(body.bank, 120), country = /^[A-Z]{2}$/.test(body.country || "") ? body.country : "DE";
    const redirect = text(body.redirect, 300), state = text(body.state, 80);
    if (!name || !/^https:\/\//.test(redirect) || !state) throw Object.assign(new Error("bad_request"), { status: 400 });
    const days = Math.max(1, Math.min(180, Number(body.days) || 90));
    const ask = (d) => eb("POST", "/auth", {
      access: { valid_until: new Date(Date.now() + d * 864e5).toISOString() },
      aspsp: { name, country }, state, redirect_url: redirect, psu_type: "personal",
    });
    // Some banks allow less than 180 days of access: ask again for 90.
    const r = await ask(days).catch((e) => (days > 90 && e.status >= 400 && e.status < 500 ? ask(90) : Promise.reject(e)));
    return { url: r.url };
  },
  // The bank sent the user back: turn the code into a session with its accounts.
  async finish(body) {
    const code = text(body.code, 400);
    if (!code) throw Object.assign(new Error("bad_request"), { status: 400 });
    const s = await eb("POST", "/sessions", { code });
    return {
      session: s.session_id,
      bank: s.aspsp?.name || "",
      validUntil: s.access?.valid_until || "",
      accounts: (s.accounts || []).map((a) => ({
        uid: a.uid,
        name: text(a.name, 80) || text(a.product, 80) || "",
        iban: a.account_id?.iban ? "…" + String(a.account_id.iban).slice(-4) : "",
        currency: a.currency || "EUR",
      })),
    };
  },
  // New lines and today's balance of one account.
  async fetch(body) {
    const uid = text(body.account, 80);
    if (!uid) throw Object.assign(new Error("bad_request"), { status: 400 });
    const from = ISO_DAY.test(body.from || "") ? body.from : new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    const lines = [];
    let key = "", pages = 0;
    do {
      const q = new URLSearchParams({ date_from: from, ...(key ? { continuation_key: key } : {}) });
      const r = await eb("GET", `/accounts/${encodeURIComponent(uid)}/transactions?${q}`);
      (r.transactions || []).forEach((x) => { const l = toLine(x); if (l) lines.push(l); });
      key = r.continuation_key || "";
    } while (key && ++pages < 20);
    let balance = null;
    try {
      const b = await eb("GET", `/accounts/${encodeURIComponent(uid)}/balances`);
      // Booked balance first (what the statement says), else whatever the bank gives.
      const order = ["CLBD", "ITBD", "XPCD", "CLAV", "ITAV"];
      const pick = [...(b.balances || [])].sort((x, y) => {
        const i = (t) => { const n = order.indexOf(t); return n === -1 ? 99 : n; };
        return i(x.balance_type) - i(y.balance_type);
      })[0];
      if (pick && isFinite(Number(pick.balance_amount?.amount))) {
        balance = { amount: Number(pick.balance_amount.amount), date: (pick.reference_date || new Date().toISOString()).slice(0, 10) };
      }
    } catch { balance = null; }
    return { lines, balance };
  },
  // Disconnect: the bank access ends right away.
  async remove(body) {
    const session = text(body.session, 80);
    if (!session) throw Object.assign(new Error("bad_request"), { status: 400 });
    try { await eb("DELETE", `/sessions/${encodeURIComponent(session)}`); } catch (e) { if (e.status !== 404) throw e; }
    return { ok: true };
  },
};

export default async function handler(req, res) {
  if (req.method !== "POST") return fail(res, 405, "method_not_allowed");
  if (!process.env.ENABLE_BANKING_APP_ID || !process.env.ENABLE_BANKING_KEY) return fail(res, 500, "not_configured");

  // Only signed-in household members may reach the bank.
  const match = /^Bearer (.+)$/.exec(req.headers.authorization || "");
  if (!match) return fail(res, 401, "not_signed_in");
  let claims;
  try {
    ({ payload: claims } = await jwtVerify(match[1], FIREBASE_KEYS, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
    }));
  } catch {
    return fail(res, 401, "not_signed_in");
  }
  const allowed = (process.env.ALLOWED_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!claims.email_verified || !allowed.includes(String(claims.email || "").toLowerCase())) return fail(res, 403, "not_allowed");

  const body = req.body || {};
  const act = actions[body.action];
  if (!act) return fail(res, 400, "bad_request");
  try {
    return res.status(200).json(await act(body));
  } catch (e) {
    if (e.status === 400 && e.message === "bad_request") return fail(res, 400, "bad_request");
    if (e.message === "enable_banking") {
      console.error("Enable Banking", e.status, e.detail);
      // 401/403/422 from a session usually mean the bank access ran out or was withdrawn.
      const gone = body.action === "fetch" && (e.status === 401 || e.status === 403 || e.status === 422);
      return fail(res, gone ? 409 : 502, gone ? "access_expired" : "bank_error", e.detail);
    }
    if (/key|PEM|DECODER/i.test(String(e.message))) return fail(res, 500, "bad_key");
    console.error(e);
    return fail(res, 500, "server_error");
  }
}
export const _test = { actions, toLine };
