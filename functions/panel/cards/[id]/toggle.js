// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
import { getCardById, toggleCard } from "../../../../lib/db.js";
import { redirect } from "../../../../lib/session.js";

export async function onRequestPost(context) {
    const { env, params } = context;
    const id = parseInt(params.id, 10);
    const card = await getCardById(env, id);
    if (card) await toggleCard(env, id, !card.is_active);
    return redirect("/panel/cards");
}
