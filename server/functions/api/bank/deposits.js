// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// POST /api/bank/deposits { transactions: [{ id, tx_date, direction, amount_rial, counterparty_card, counterparty_name,
// tracking_no, description }] } — new deposits on this card: stored, matched and forwarded (lib/bank_agent.js).
import { withAgent } from "../../../lib/agent_api.js";
import { ingestDeposits } from "../../../lib/bank_agent.js";

export const onRequestPost = (context) => withAgent(context, (card, body) =>
    ingestDeposits(context.env, card, body.transactions ?? body.deposits));
