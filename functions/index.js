// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// GET / — redirect to the admin panel
export async function onRequestGet() {
    return new Response(null, { status: 302, headers: { Location: "/panel/" } });
}
