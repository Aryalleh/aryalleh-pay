// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// POST /api/service/bank/set — {card_number, owner_name?, sheba?, username, password?}: creates or updates the bank
// login of one of the service's cards (a new card is created and linked to the service). Empty password keeps the old one.
import { withService } from "../../../../lib/service_api.js";
import { setServiceLogin, serviceAccounts } from "../../../../lib/bank_logins.js";

export const onRequestPost = (context) => withService(context, async (svc, body) => {
    const r = await setServiceLogin(context.env, svc, body);
    return r.error ? r : { accounts: await serviceAccounts(context.env, svc.id) };
});
