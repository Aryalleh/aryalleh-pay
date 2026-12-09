// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// POST /api/service/bank/code — {card_number, code}: the SMS code the bank sent the account owner, for the waiting agent.
import { withService } from "../../../../lib/service_api.js";
import { giveServiceCode } from "../../../../lib/bank_logins.js";

export const onRequestPost = (context) => withService(context, (svc, body) => giveServiceCode(context.env, svc, body.card_number, body.code));
