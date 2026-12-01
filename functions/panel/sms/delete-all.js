// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
import { deleteAllSmsLogs } from "../../../lib/db.js";
import { redirectWithFlash } from "../../../lib/session.js";

export async function onRequestPost(context) {
    const { env } = context;
    await deleteAllSmsLogs(env);
    return redirectWithFlash("/panel/sms", "همهٔ پیامک‌های آرشیو حذف شدند", "info");
}
