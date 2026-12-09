// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// lib/bank_logins.js — a service sets a bank login for its own card (Hamyar: the university's bank page), the server
// bank agent fetches the list. Passwords are stored AES-GCM encrypted with the BANK_LOGIN_KEY secret and are only ever
// handed to the agent (AGENT_SERVER_TOKEN); a service sees whether one is set, never the password.
import { sha256Hex, giveCode } from "./bank_agent.js";

const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = (u8) => btoa(String.fromCharCode(...u8));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const digits = (s) => String(s ?? "").replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\D/g, "");

async function key(env) {
    if (!env.BANK_LOGIN_KEY) throw new Error("BANK_LOGIN_KEY is not set");
    const raw = await crypto.subtle.digest("SHA-256", enc.encode(env.BANK_LOGIN_KEY));
    return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function seal(env, text) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(env), enc.encode(text)));
    return "v1:" + b64(iv) + ":" + b64(ct);
}

async function open(env, sealed) {
    const [v, iv, ct] = String(sealed || "").split(":");
    if (v !== "v1") throw new Error("unknown password format");
    return dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, await key(env), unb64(ct)));
}

/** The agent server's list: every active card with a bank login, password included. */
export async function serverAccounts(env) {
    const { results } = await env.DB.prepare(
        `SELECT l.card_id, l.bank, l.username, l.password_enc, c.label, c.card_number
         FROM bank_logins l JOIN cards c ON c.id = l.card_id WHERE c.is_active = 1 ORDER BY l.card_id`).all();
    const out = [];
    for (const r of results || []) {
        try {
            out.push({ card_id: r.card_id, bank: r.bank, username: r.username, password: await open(env, r.password_enc),
                label: r.label, last4: String(r.card_number).slice(-4) });
        } catch { /* a password the key cannot open: skipped until the service sets it again */ }
    }
    return out;
}

const view = (r) => ({
    card_number: r.card_number, owner_name: r.owner_name, sheba: r.sheba, label: r.label, active: !!r.is_active,
    bank: r.bank, username: r.username, password_set: !!r.password_enc, updated_at: r.updated_at,
    agent_seen_at: r.seen_at || null, agent_status: r.status || null,
    code_wanted: !!(r.code_wanted_at && r.code_wanted_fresh), last_deposit_at: r.last_deposit_at || null,
});

/** This service's cards that carry a bank login, with what the agent last reported. */
export async function serviceAccounts(env, serviceId) {
    const { results } = await env.DB.prepare(
        `SELECT c.*, l.bank, l.username, l.password_enc, l.updated_at, a.seen_at, a.status, a.code_wanted_at,
                (a.code_wanted_at > datetime('now', '-15 minutes')) AS code_wanted_fresh,
                (SELECT MAX(received_at) FROM bank_deposits d WHERE d.card_id = c.id) AS last_deposit_at
         FROM bank_logins l JOIN cards c ON c.id = l.card_id LEFT JOIN card_agents a ON a.card_id = c.id
         WHERE l.service_id = ? ORDER BY c.id`).bind(serviceId).all();
    return (results || []).map(view);
}

/** The card with this number that the service may manage: one it set up, or one already linked to it. */
async function serviceCard(env, serviceId, cardNumber) {
    return env.DB.prepare(
        `SELECT c.*, l.service_id AS login_service FROM cards c LEFT JOIN bank_logins l ON l.card_id = c.id
         WHERE c.card_number = ? AND (l.service_id = ? OR EXISTS (SELECT 1 FROM service_cards sc WHERE sc.service_id = ? AND sc.card_id = c.id))
         ORDER BY c.id LIMIT 1`).bind(cardNumber, serviceId, serviceId).first();
}

/** Sets (creates or updates) the bank login of one of the service's cards. Empty password keeps the stored one. */
export async function setServiceLogin(env, svc, body) {
    const cardNumber = digits(body.card_number);
    const username = String(body.username ?? "").trim().slice(0, 100);
    const password = String(body.password ?? "");
    const owner = String(body.owner_name ?? "").trim().slice(0, 100);
    const sheba = String(body.sheba ?? "").trim().slice(0, 40);
    const bank = "blu";
    if (cardNumber.length !== 16) return { error: "card_number must be 16 digits" };
    if (!username) return { error: "username is required" };
    if (password.length > 200) return { error: "password too long" };

    let card = await serviceCard(env, svc.id, cardNumber);
    if (card && card.login_service && card.login_service !== svc.id) return { error: "card belongs to another service" };
    if (!card) {
        const taken = await env.DB.prepare(
            `SELECT 1 FROM cards c WHERE c.card_number = ? AND EXISTS (SELECT 1 FROM bank_logins l WHERE l.card_id = c.id)`).bind(cardNumber).first();
        if (taken) return { error: "card belongs to another service" };
        if (!password) return { error: "password is required" };
        const r = await env.DB.prepare("INSERT INTO cards (label, card_number, sheba, owner_name) VALUES (?, ?, ?, ?)")
            .bind(`بلو — ${svc.name}`.slice(0, 100), cardNumber, sheba, owner).run();
        card = { id: r.meta.last_row_id };
    } else if (owner || sheba) {
        await env.DB.prepare("UPDATE cards SET owner_name = COALESCE(NULLIF(?, ''), owner_name), sheba = COALESCE(NULLIF(?, ''), sheba) WHERE id = ?")
            .bind(owner, sheba, card.id).run();
    }
    await env.DB.prepare("INSERT OR IGNORE INTO service_cards (service_id, card_id) VALUES (?, ?)").bind(svc.id, card.id).run();

    const old = await env.DB.prepare("SELECT password_enc FROM bank_logins WHERE card_id = ?").bind(card.id).first();
    if (!password && !old) return { error: "password is required" };
    const sealed = password ? await seal(env, password) : old.password_enc;
    await env.DB.prepare(
        `INSERT INTO bank_logins (card_id, service_id, bank, username, password_enc) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(card_id) DO UPDATE SET service_id = excluded.service_id, bank = excluded.bank, username = excluded.username,
           password_enc = excluded.password_enc, updated_at = datetime('now')`).bind(card.id, svc.id, bank, username, sealed).run();
    // the agent's row (status, SMS code); the server agent signs in with AGENT_SERVER_TOKEN, so this hash is unusable
    const filler = await sha256Hex("server:" + card.id + ":" + crypto.randomUUID());
    await env.DB.prepare("INSERT OR IGNORE INTO card_agents (card_id, token_hash) VALUES (?, ?)").bind(card.id, filler).run();
    if (password) await env.DB.prepare("UPDATE card_agents SET status = ? WHERE card_id = ?").bind("ورود تازه ثبت شد؛ منتظر عامل", card.id).run();
    return { ok: true };
}

export async function removeServiceLogin(env, svc, cardNumber) {
    const c = digits(cardNumber);
    const r = await env.DB.prepare(
        "DELETE FROM bank_logins WHERE service_id = ? AND card_id IN (SELECT id FROM cards WHERE card_number = ?)").bind(svc.id, c).run();
    return { ok: !!r.meta.changes };
}

export async function giveServiceCode(env, svc, cardNumber, code) {
    const r = await env.DB.prepare(
        `SELECT l.card_id FROM bank_logins l JOIN cards c ON c.id = l.card_id WHERE l.service_id = ? AND c.card_number = ?`)
        .bind(svc.id, digits(cardNumber)).first();
    if (!r) return { error: "no such card" };
    return (await giveCode(env, r.card_id, code)) ? { ok: true } : { error: "no code is wanted now (or the code is not 4-8 digits)" };
}
