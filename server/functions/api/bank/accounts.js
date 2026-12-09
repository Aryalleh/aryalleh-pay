// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// POST /api/bank/accounts — Authorization: Bearer <AGENT_SERVER_TOKEN>. The server bank agent's account list: every
// active card with a bank login a service set (lib/bank_logins.js), password included. The agent then calls the other
// /api/bank/* endpoints with the same token and X-Card-Id: <card_id>.
import { isAgentServer } from "../../../lib/bank_agent.js";
import { serverAccounts } from "../../../lib/bank_logins.js";
import { jsonResponse } from "../../../lib/render.js";
import { unauthorized } from "../../../lib/auth.js";

export async function onRequestPost({ request, env }) {
    const auth = request.headers.get("Authorization") || "";
    if (!(await isAgentServer(env, auth.startsWith("Bearer ") ? auth.slice(7).trim() : ""))) return unauthorized();
    return jsonResponse({ ok: true, accounts: await serverAccounts(env) });
}
