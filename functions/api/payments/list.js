// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// GET /api/payments/list — Authorization: Bearer <service_token>
import { authService, unauthorized } from "../../../lib/auth.js";
import { getPendingPayments } from "../../../lib/db.js";
import { jsonResponse } from "../../../lib/render.js";

export async function onRequestGet(context) {
    const { request, env } = context;
    const svc = await authService(request, env);
    if (!svc) return unauthorized();

    const payments = await getPendingPayments(env, svc.id);
    return jsonResponse({ ok: true, payments });
}
