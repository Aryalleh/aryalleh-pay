// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// POST /api/service/bank/remove — {card_number}: the agent stops reading this card (the card and its deposits stay).
import { withService } from "../../../../lib/service_api.js";
import { removeServiceLogin, serviceAccounts } from "../../../../lib/bank_logins.js";

export const onRequestPost = (context) => withService(context, async (svc, body) => {
    await removeServiceLogin(context.env, svc, body.card_number);
    return { accounts: await serviceAccounts(context.env, svc.id) };
});
