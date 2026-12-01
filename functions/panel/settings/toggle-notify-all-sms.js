// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
import { setNotifyAllSms } from "../../../lib/db.js";
import { redirectWithFlash } from "../../../lib/session.js";

export async function onRequestPost(context) {
    const { request, env } = context;
    const form = await request.formData();
    const enabled = form.get("enabled") === "1";
    await setNotifyAllSms(env, enabled);
    return redirectWithFlash(
        "/panel/settings",
        enabled ? "لیسن تو ال فعال شد" : "لیسن تو ال غیرفعال شد",
        "info"
    );
}
