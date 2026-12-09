// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// lib/service_api.js — /api/service/*: a service (Bearer <service_token>) manages its own things, e.g. its bank logins.
import { authService, unauthorized } from "./auth.js";
import { jsonResponse } from "./render.js";

export async function withService(context, handler) {
    const svc = await authService(context.request, context.env);
    if (!svc || !svc.is_active) return unauthorized();
    const body = await context.request.json().catch(() => ({}));
    const out = await handler(svc, body);
    return out?.error ? jsonResponse({ ok: false, error: out.error }, 400) : jsonResponse({ ok: true, ...out });
}
