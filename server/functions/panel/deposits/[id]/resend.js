// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// POST /panel/deposits/:id/resend — forward a bank deposit to its service again (after a failed callback).
import { forwardDeposit } from "../../../../lib/bank_agent.js";
import { redirectWithFlash } from "../../../../lib/session.js";

export async function onRequestPost(context) {
    const st = await forwardDeposit(context.env, parseInt(context.params.id, 10));
    const msg = { success: "دوباره فرستاده شد", failed: "فرستادن دوباره ناموفق بود", none: "سرویسی برای این کارت تعیین نشده", missing: "واریزی پیدا نشد" }[st];
    return redirectWithFlash("/panel/deposits", msg, st === "success" ? "info" : "error");
}
