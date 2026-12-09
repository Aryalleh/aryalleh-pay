// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// lib/agent_api.js — shared by /api/bank/*: the bank agent's card from its Bearer token (lib/bank_agent.js).
import { agentCard } from "./bank_agent.js";
import { jsonResponse } from "./render.js";
import { unauthorized } from "./auth.js";

export async function withAgent(context, handler) {
    const card = await agentCard(context.request, context.env);
    if (!card) return unauthorized();
    const body = await context.request.json().catch(() => ({}));
    return jsonResponse({ ok: true, ...(await handler(card, body)) });
}
