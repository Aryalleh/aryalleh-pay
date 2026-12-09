// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// POST /api/bank/ping — the bank agent checks its token; answers with which card it is for.
import { withAgent } from "../../../lib/agent_api.js";

export const onRequestPost = (context) => withAgent(context, async (card) => ({
    card: { id: card.id, label: card.label, last4: String(card.card_number).slice(-4), owner_name: card.owner_name },
}));
