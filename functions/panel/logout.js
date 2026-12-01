// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// functions/panel/logout.js
import { deleteSession } from "../../lib/db.js";
import { getCookie, clearSessionCookieHeader, flashCookieHeader } from "../../lib/session.js";

export async function onRequestGet(context) {
    const { request, env } = context;
    const token = getCookie(request, "session");
    await deleteSession(env, token);

    const headers = new Headers({ Location: "/panel/login" });
    headers.append("Set-Cookie", clearSessionCookieHeader());
    headers.append("Set-Cookie", flashCookieHeader("با موفقیت خارج شدید", "info"));
    return new Response(null, { status: 302, headers });
}
