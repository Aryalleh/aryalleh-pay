// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// POST /panel/cards/:id/code — the SMS code the bank texted to the account owner, for the server bank agent.
import { giveCode } from "../../../../lib/bank_agent.js";
import { redirectWithFlash } from "../../../../lib/session.js";

export async function onRequestPost(context) {
    const code = (await context.request.formData()).get("code");
    const ok = await giveCode(context.env, parseInt(context.params.id, 10), code);
    return redirectWithFlash("/panel/cards", ok ? "کد ثبت شد؛ عامل تا یک دقیقهٔ دیگر آن را برمی‌دارد" : "کد پذیرفته نشد (۴ تا ۸ رقم، و فقط وقتی بانک کد خواسته باشد)", ok ? "info" : "error");
}
