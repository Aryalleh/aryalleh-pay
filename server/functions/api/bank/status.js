// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// POST /api/bank/status { status } — the agent's last report (shown under the card in the panel).
import { withAgent } from "../../../lib/agent_api.js";
import { setAgentStatus } from "../../../lib/bank_agent.js";

export const onRequestPost = (context) => withAgent(context, async (card, body) => (await setAgentStatus(context.env, card.id, body.status), {}));
