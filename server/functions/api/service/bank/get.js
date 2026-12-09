// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// POST /api/service/bank/get — the service's cards with a bank login and the agent's last status (never the password).
import { withService } from "../../../../lib/service_api.js";
import { serviceAccounts } from "../../../../lib/bank_logins.js";

export const onRequestPost = (context) => withService(context, async (svc) => ({ accounts: await serviceAccounts(context.env, svc.id) }));
