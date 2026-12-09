// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// POST /api/bank/wake — the agent asks (cheap, no bank login) whether a money SMS came for its card since its last read;
// {read: true} after a good read. See lib/bank_agent.js agentWake.
import { withAgent } from "../../../lib/agent_api.js";
import { agentWake } from "../../../lib/bank_agent.js";

export const onRequestPost = (context) => withAgent(context, (card, body) => agentWake(context.env, card, body));
