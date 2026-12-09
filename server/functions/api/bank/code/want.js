// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// POST /api/bank/code/want — the bank asked for its SMS code; the panel shows a box (lib/bank_agent.js wantCode).
import { withAgent } from "../../../../lib/agent_api.js";
import { wantCode } from "../../../../lib/bank_agent.js";

export const onRequestPost = (context) => withAgent(context, async (card) => (await wantCode(context.env, card), {}));
