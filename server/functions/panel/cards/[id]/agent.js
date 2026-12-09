// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// POST /panel/cards/:id/agent — action=new: a new bank-agent token for this card (shown once); action=remove: revoke it.
import { getCardById } from "../../../../lib/db.js";
import { newCardAgentToken, removeCardAgent } from "../../../../lib/bank_agent.js";
import { redirectWithFlash } from "../../../../lib/session.js";

export async function onRequestPost(context) {
    const { env, params, request } = context;
    const id = parseInt(params.id, 10);
    const card = await getCardById(env, id);
    if (!card) return redirectWithFlash("/panel/cards", "کارت پیدا نشد", "error");
    const action = (await request.formData()).get("action");
    if (action === "remove") {
        await removeCardAgent(env, id);
        return redirectWithFlash("/panel/cards", "توکن عامل بانک این کارت باطل شد", "info");
    }
    const token = await newCardAgentToken(env, id);
    return redirectWithFlash("/panel/cards", `توکن عامل بانک «${card.label}»: ${token}`, "token");
}
