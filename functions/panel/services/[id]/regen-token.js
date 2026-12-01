// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
import { regenerateServiceToken } from "../../../../lib/db.js";
import { redirectWithFlash } from "../../../../lib/session.js";

export async function onRequestPost(context) {
    const { env, params } = context;
    const token = await regenerateServiceToken(env, parseInt(params.id, 10));
    return redirectWithFlash("/panel/services", `توکن جدید: ${token}`, "token");
}
