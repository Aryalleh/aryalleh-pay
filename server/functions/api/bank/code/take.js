// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// POST /api/bank/code/take — the code typed in the panel, once ({code: null} while there is none).
import { withAgent } from "../../../../lib/agent_api.js";
import { takeCode } from "../../../../lib/bank_agent.js";

export const onRequestPost = (context) => withAgent(context, async (card) => ({ code: await takeCode(context.env, card.id) }));
