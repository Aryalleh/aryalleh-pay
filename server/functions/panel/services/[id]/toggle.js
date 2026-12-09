// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
import { getServiceById, toggleService } from "../../../../lib/db.js";
import { redirect } from "../../../../lib/session.js";

export async function onRequestPost(context) {
    const { env, params } = context;
    const id = parseInt(params.id, 10);
    const svc = await getServiceById(env, id);
    if (svc) await toggleService(env, id, !svc.is_active);
    return redirect("/panel/services");
}
