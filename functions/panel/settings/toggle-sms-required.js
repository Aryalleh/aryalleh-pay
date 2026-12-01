// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
import { setSmsTokenRequired } from "../../../lib/db.js";
import { redirectWithFlash } from "../../../lib/session.js";

export async function onRequestPost(context) {
    const { request, env } = context;
    const form = await request.formData();
    const required = form.get("required") === "1";
    await setSmsTokenRequired(env, required);
    return redirectWithFlash(
        "/panel/settings",
        required ? "الزام کلید SMS فعال شد" : "الزام کلید SMS غیرفعال شد",
        "info"
    );
}
