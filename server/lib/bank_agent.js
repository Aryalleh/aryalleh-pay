// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// lib/bank_agent.js — deposits read straight from a bank account by a bank agent (the Hamyar bank-agent phone app
// reading Blu). The SMS path matches by amount only; a bank agent also gives the sender's card, name and tracking
// number, and which of our cards received the money.
//
// For each new deposit on a card:
//   1. it is matched to a pending payment of a service allowed to use that card (same exact amount), like an SMS;
//   2. it is forwarded to the service: matched → "payment.confirmed" with a `deposit` object (one call);
//      not matched → "deposit.received" to every service linked to the card (panel → services → allowed cards),
//      so the seller can match it its own way (e.g. by the sender's registered card) and keep its ledger.
import { createTransaction, updateCallbackStatus, getBotSettings } from "./db.js";
import { sendMessage } from "./telegram.js";

const enc = new TextEncoder();

export async function sha256Hex(s) {
    const d = await crypto.subtle.digest("SHA-256", enc.encode(s));
    return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** A new agent token for a card (replaces the old one). Shown once; only its hash is kept. */
export async function newCardAgentToken(env, cardId) {
    const raw = new Uint8Array(24);
    crypto.getRandomValues(raw);
    const token = "apb_" + [...raw].map((b) => b.toString(16).padStart(2, "0")).join("");
    await env.DB.prepare(
        `INSERT INTO card_agents (card_id, token_hash) VALUES (?, ?)
         ON CONFLICT(card_id) DO UPDATE SET token_hash = excluded.token_hash, created_at = datetime('now'), seen_at = NULL`
    ).bind(cardId, await sha256Hex(token)).run();
    return token;
}

export async function removeCardAgent(env, cardId) {
    await env.DB.prepare("DELETE FROM card_agents WHERE card_id = ?").bind(cardId).run();
}

export async function cardAgents(env) {
    const { results } = await env.DB.prepare(
        `SELECT card_id, created_at, seen_at, status, code IS NOT NULL AS code_given,
                (code_wanted_at IS NOT NULL AND code_wanted_at > datetime('now', '-15 minutes')) AS code_wanted FROM card_agents`).all();
    return new Map((results || []).map((r) => [r.card_id, r]));
}

/** True for the agent server's token (env AGENT_SERVER_TOKEN): it may act for any card with a bank login. */
export async function isAgentServer(env, token) {
    if (!env.AGENT_SERVER_TOKEN || !token) return false;
    return (await sha256Hex(token)) === (await sha256Hex(env.AGENT_SERVER_TOKEN));
}

/** The active card whose agent token is in the Authorization header, or null. The agent server sends its own token
 *  and names the card in X-Card-Id (only cards with a bank login set by a service, lib/bank_logins.js). */
export async function agentCard(request, env) {
    const auth = request.headers.get("Authorization") || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    let card = null;
    if (token.startsWith("apb_")) {
        card = await env.DB.prepare(
            `SELECT c.* FROM card_agents a JOIN cards c ON c.id = a.card_id WHERE a.token_hash = ? AND c.is_active = 1`
        ).bind(await sha256Hex(token)).first();
    } else if (await isAgentServer(env, token)) {
        const id = parseInt(request.headers.get("X-Card-Id") || "", 10);
        if (id > 0) card = await env.DB.prepare(
            `SELECT c.* FROM bank_logins l JOIN cards c ON c.id = l.card_id JOIN card_agents a ON a.card_id = c.id WHERE c.id = ? AND c.is_active = 1`
        ).bind(id).first();
    }
    if (!card) return null;
    await env.DB.prepare("UPDATE card_agents SET seen_at = datetime('now') WHERE card_id = ?").bind(card.id).run();
    return card;
}

/** Of the bank's ids, the ones not stored yet for this card (the agent opens only those). */
export async function newDepositIds(env, cardId, ids) {
    const list = [...new Set((ids || []).map((x) => String(x).slice(0, 120)).filter(Boolean))].slice(0, 200);
    const known = new Set();
    for (let i = 0; i < list.length; i += 50) {
        const part = list.slice(i, i + 50);
        const { results } = await env.DB.prepare(
            `SELECT ext_id FROM bank_deposits WHERE card_id = ? AND ext_id IN (${part.map(() => "?").join(",")})`
        ).bind(cardId, ...part).all();
        for (const r of results || []) known.add(r.ext_id);
    }
    return list.filter((x) => !known.has(x));
}

const digits = (s) => String(s ?? "").replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\D/g, "");
const cut = (s, n) => (s == null || s === "" ? null : String(s).slice(0, n));

/** Services that may receive money on this card: linked to it, or not limited to any card. */
async function servicesForCard(env, cardId) {
    const { results } = await env.DB.prepare(
        `SELECT s.id FROM services s WHERE s.is_active = 1 AND (
           EXISTS (SELECT 1 FROM service_cards sc WHERE sc.service_id = s.id AND sc.card_id = ?)
           OR NOT EXISTS (SELECT 1 FROM service_cards sc WHERE sc.service_id = s.id))`
    ).bind(cardId).all();
    return (results || []).map((r) => r.id);
}

/** A card as kept on an invoice: all 16 digits, or first 6 + last 4 when only a masked one is known; "" if neither. */
export function cardKey(raw) {
    const d = digits(raw);
    return d.length === 16 || d.length === 10 ? d : "";
}

/** True when two cards (16 digits, or 6 + 4 from a masked one) can be the same card. */
export function sameCard(a, b) {
    const x = cardKey(a), y = cardKey(b);
    if (!x || !y) return false;
    if (x.length === 16 && y.length === 16) return x === y;
    const short = (c) => (c.length === 16 ? c.slice(0, 6) + c.slice(12) : c);
    return short(x) === short(y);
}

/** The pending payment this deposit pays: same amount and the sender is one of the payer's cards (the seller named
 *  them on the invoice), else same amount alone (amounts are unique among pending payments). */
async function matchPayment(env, cardId, amount, senderCard) {
    const ids = await servicesForCard(env, cardId);
    if (!ids.length) return null;
    const { results } = await env.DB.prepare(
        `SELECT p.*, s.callback_url, s.name AS service_name FROM pending_payments p JOIN services s ON s.id = p.service_id
         WHERE p.amount_rials = ? AND p.status = 'pending' AND (p.expires_at IS NULL OR p.expires_at > datetime('now'))
           AND p.service_id IN (${ids.map(() => "?").join(",")})
         ORDER BY p.created_at ASC LIMIT 20`
    ).bind(amount, ...ids).all();
    const rows = results || [];
    if (!rows.length) return null;
    if (cardKey(senderCard)) {
        const byCard = rows.find((p) => String(p.payer_cards || "").split(",").some((c) => sameCard(c, senderCard)));
        if (byCard) return { ...byCard, match_method: "card" };
    }
    return { ...rows[0], match_method: "amount" };
}

const depositJson = (d, card) => ({
    id: d.id, ext_id: d.ext_id, amount_rials: d.amount_rials, paid_at: d.paid_at,
    sender_card: d.sender_card, sender_name: d.sender_name, tracking_no: d.tracking_no, description: d.description,
    card_number: card.card_number, card_label: card.label, match_method: d.match_method || null,
});

async function post(url, payload) {
    try {
        const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        const text = (await r.text()).slice(0, 500);
        return { ok: r.ok, text: `${r.status} ${text}` };
    } catch (e) {
        return { ok: false, text: String(e?.message || e).slice(0, 500) };
    }
}

/** Sends a stored deposit to its service(s) again (also used for the first send). Returns the new forward status. */
export async function forwardDeposit(env, depositId) {
    const d = await env.DB.prepare("SELECT * FROM bank_deposits WHERE id = ?").bind(depositId).first();
    if (!d) return "missing";
    const card = await env.DB.prepare("SELECT * FROM cards WHERE id = ?").bind(d.card_id).first();
    let targets = [];
    let payload;
    let txId = null;
    if (d.matched_payment_id) {
        const p = await env.DB.prepare(
            `SELECT p.*, s.callback_url FROM pending_payments p JOIN services s ON s.id = p.service_id WHERE p.id = ?`
        ).bind(d.matched_payment_id).first();
        const tx = await env.DB.prepare("SELECT id FROM transactions WHERE payment_id = ? ORDER BY id DESC LIMIT 1").bind(d.matched_payment_id).first();
        txId = tx?.id ?? null;
        if (p?.callback_url) targets = [p.callback_url];
        payload = { event: "payment.confirmed", order_id: p?.order_id, amount_rials: d.amount_rials, paid_at: d.paid_at, tx_id: txId, source: "bank", deposit: depositJson(d, card || {}) };
    } else {
        const { results } = await env.DB.prepare(
            `SELECT DISTINCT s.callback_url FROM service_cards sc JOIN services s ON s.id = sc.service_id
             WHERE sc.card_id = ? AND s.is_active = 1 AND s.callback_url IS NOT NULL AND s.callback_url != ''`
        ).bind(d.card_id).all();
        targets = (results || []).map((r) => r.callback_url);
        payload = { event: "deposit.received", amount_rials: d.amount_rials, paid_at: d.paid_at, source: "bank", deposit: depositJson(d, card || {}) };
    }
    if (!targets.length) {
        await env.DB.prepare("UPDATE bank_deposits SET forward_status = 'none', forward_response = NULL WHERE id = ?").bind(d.id).run();
        return "none";
    }
    const results = [];
    for (const url of targets) results.push(await post(url, payload));
    const ok = results.every((r) => r.ok);
    const text = results.map((r) => r.text).join(" | ").slice(0, 500);
    await env.DB.prepare("UPDATE bank_deposits SET forward_status = ?, forward_response = ? WHERE id = ?").bind(ok ? "success" : "failed", text, d.id).run();
    if (txId) await updateCallbackStatus(env, txId, ok ? "success" : "failed", text);
    return ok ? "success" : "failed";
}

/**
 * Stores new incoming deposits for a card, matches them and forwards them. Outgoing rows are ignored (money out is
 * the seller's business). Returns counts.
 */
export async function ingestDeposits(env, card, rows) {
    const out = { received: 0, inserted: 0, matched: 0, unmatched: 0, forward_failed: 0 };
    for (const t of (Array.isArray(rows) ? rows : []).slice(0, 200)) {
        if (String(t?.direction ?? "IN").toUpperCase() !== "IN") continue;
        out.received++;
        const amount = Math.trunc(Number(digits(String(t.amount_rial ?? t.amount_rials ?? "").split(".")[0])));
        const extId = cut(t.id ?? t.ext_id, 120);
        if (!amount || !extId) continue;
        const ins = await env.DB.prepare(
            `INSERT OR IGNORE INTO bank_deposits (card_id, ext_id, amount_rials, paid_at, sender_card, sender_name, tracking_no, description)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(card.id, extId, amount, cut(t.tx_date ?? t.paid_at, 32), cut(digits(t.counterparty_card ?? t.sender_card) || null, 40),
            cut(t.counterparty_name ?? t.sender_name, 120), cut(t.tracking_no, 40), cut(t.description, 300)).run();
        if (!ins.meta.changes) continue;
        out.inserted++;
        const depositId = ins.meta.last_row_id;
        const p = await matchPayment(env, card.id, amount, t.counterparty_card ?? t.sender_card);
        if (p) {
            // claim the payment first: an SMS for the same deposit arriving at the same moment can't use it twice
            const won = await env.DB.prepare("UPDATE pending_payments SET status = 'matched' WHERE id = ? AND status = 'pending'").bind(p.id).run();
            if (won.meta.changes) {
                await env.DB.prepare("UPDATE bank_deposits SET matched_payment_id = ?, match_method = ? WHERE id = ?").bind(p.id, p.match_method, depositId).run();
                await createTransaction(env, p, null, cut(t.tx_date, 32));
                out.matched++;
            } else out.unmatched++;
        } else out.unmatched++;
        if ((await forwardDeposit(env, depositId)) === "failed") out.forward_failed++;
    }
    return out;
}

export async function listDeposits(env, limit = 300) {
    const { results } = await env.DB.prepare(
        `SELECT d.*, c.label AS card_label, p.order_id, s.name AS service_name FROM bank_deposits d
         JOIN cards c ON c.id = d.card_id
         LEFT JOIN pending_payments p ON p.id = d.matched_payment_id
         LEFT JOIN services s ON s.id = p.service_id
         ORDER BY d.id DESC LIMIT ?`
    ).bind(limit).all();
    return results || [];
}


// ── SMS code relay: the bank asks the agent (on a server, no screen) for the code it texted to the account owner ──

/** The agent saw the bank's code screen: the panel shows a box for this card, and the admin hears it on Telegram. */
export async function wantCode(env, card) {
    await env.DB.prepare("UPDATE card_agents SET code_wanted_at = datetime('now'), code = NULL WHERE card_id = ?").bind(card.id).run();
    // a card a service set up (lib/bank_logins.js): that service hears it too, its admins give the code in its own panel
    const owner = await env.DB.prepare(
        `SELECT s.callback_url FROM bank_logins l JOIN services s ON s.id = l.service_id WHERE l.card_id = ? AND s.is_active = 1`).bind(card.id).first();
    if (owner?.callback_url) {
        await post(owner.callback_url, { event: "bank.code_wanted", card_number: card.card_number, card_label: card.label,
            expires_minutes: 15 }).catch(() => {});
    }
    const cfg = await getBotSettings(env);
    if (cfg.bot_token && cfg.admin_chat_id) {
        await sendMessage(cfg.bot_token, cfg.admin_chat_id,
            `🔐 بانکِ کارت «${card.label}» کد پیامک می‌خواهد (برای صاحب حساب فرستاده شد).\nکد را در پنل ← کارت‌ها وارد کنید (تا ۱۵ دقیقه).`, null, null).catch(() => {});
    }
}

/** The bank's login SMS, as the SMS forwarder posts it to /api/sms/receive: "بلو / کد ورود به بلو … CODE: 123456". */
const LOGIN_SMS = /کد\s*ورود[\s\S]*?(?:CODE|کد)\s*[:：]\s*([0-9۰-۹٠-٩]{4,8})/i;

/** The code typed in the panel or, failing that, read from the bank's login SMS the forwarder sent after the agent
 *  asked; handed out once. */
export async function takeCode(env, cardId) {
    const r = await env.DB.prepare(
        "SELECT code, code_wanted_at FROM card_agents WHERE card_id = ? AND code_wanted_at > datetime('now', '-15 minutes')").bind(cardId).first();
    if (!r) return null;
    let code = r.code;
    if (!code) {
        const { results } = await env.DB.prepare(
            "SELECT raw_message FROM sms_logs WHERE received_at >= ? ORDER BY id DESC LIMIT 20").bind(r.code_wanted_at).all();
        for (const m of results || []) {
            const hit = LOGIN_SMS.exec(m.raw_message || "");
            if (hit) { code = digits(hit[1]); break; }
        }
    }
    if (!code) return null;
    await env.DB.prepare("UPDATE card_agents SET code = NULL, code_wanted_at = NULL WHERE card_id = ?").bind(cardId).run();
    return code;
}

export async function giveCode(env, cardId, code) {
    const c = digits(code);
    if (c.length < 4 || c.length > 8) return false;
    const r = await env.DB.prepare(
        "UPDATE card_agents SET code = ? WHERE card_id = ? AND code_wanted_at > datetime('now', '-15 minutes')").bind(c, cardId).run();
    return !!r.meta.changes;
}

export async function setAgentStatus(env, cardId, status) {
    await env.DB.prepare("UPDATE card_agents SET status = ? WHERE card_id = ?").bind(cut(status, 300), cardId).run();
}

// ── wake: the agent reads the bank rarely (Blu should not see a bot); a money SMS from the bank wakes it for that card ──

/** The bank's SMS about money moving on the account (not a login code or an ad): "بلو / واریز پول …ریال". */
const MONEY_SMS = /^\s*بلو[\s\S]*?(واریز|برداشت|انتقال)[\s\S]*?ریال/;

/** {wake}: a money SMS for this card arrived after its last good read. With {read: true} the agent says it just read. */
export async function agentWake(env, card, body) {
    if (body?.read) {
        await env.DB.prepare("UPDATE card_agents SET read_at = datetime('now') WHERE card_id = ?").bind(card.id).run();
        return { wake: false };
    }
    const a = await env.DB.prepare("SELECT sms_wake, read_at, created_at FROM card_agents WHERE card_id = ?").bind(card.id).first();
    if (!a?.sms_wake) return { wake: false };
    const { results } = await env.DB.prepare(
        "SELECT raw_message FROM sms_logs WHERE received_at > ? ORDER BY id DESC LIMIT 30").bind(a.read_at || a.created_at).all();
    return { wake: (results || []).some((m) => MONEY_SMS.test(m.raw_message || "")) };
}
