// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// functions/panel/deposits/index.js — deposits read from bank accounts by bank agents (lib/bank_agent.js).
import { listDeposits } from "../../../lib/bank_agent.js";
import { readFlash } from "../../../lib/session.js";
import { renderPage, esc } from "../../../lib/render.js";

const FWD = { success: ["ok", "فرستاده شد"], failed: ["off", "ناموفق"], none: ["pending", "سرویسی ندارد"] };
const mask = (c) => (c && c.length >= 10 ? `${c.slice(0, 6)}…${c.slice(-4)}` : c || "—");

export async function onRequestGet(context) {
    const { request, env } = context;
    const [rows, flash] = [await listDeposits(env), readFlash(request)];
    const body = rows.map((d) => {
        const [badge, label] = FWD[d.forward_status] || ["off", d.forward_status];
        return `
      <tr>
        <td>#${d.id}</td>
        <td>${esc(d.card_label)}</td>
        <td>${Number(d.amount_rials).toLocaleString("en-US")} ریال</td>
        <td>${esc(d.sender_name || "—")}<div class="mono muted" style="font-size:.8rem">${esc(mask(d.sender_card))}</div></td>
        <td class="mono">${esc(d.tracking_no || "—")}</td>
        <td>${d.order_id ? `<span class="badge ok">${esc(d.service_name)} · ${esc(d.order_id)}</span>` : `<span class="muted">تطبیق‌نخورده</span>`}</td>
        <td><span class="badge ${badge}" title="${esc(d.forward_response || "")}">${esc(label)}</span></td>
        <td class="muted" style="white-space:nowrap">${esc(d.paid_at || d.received_at)}</td>
        <td>${d.forward_status === "failed" ? `<form class="inline" method="post" action="/panel/deposits/${d.id}/resend"><button class="secondary" type="submit">فرستادن دوباره</button></form>` : ""}</td>
      </tr>`;
    }).join("");
    return renderPage({
        title: "واریزی‌های بانک",
        activeNav: "deposits",
        flash,
        body: `
<div class="card-box">
  <h3 style="margin-top:0">واریزی‌هایی که عامل بانک خوانده</h3>
  <p class="muted">هر واریزی اول با پرداخت در انتظار هم‌مبلغ تطبیق می‌خورد و به سرویس آن پرداخت خبر داده می‌شود. اگر تطبیق نخورد، برای سرویس‌هایی که این کارت را در «کارت‌های مجاز» دارند فرستاده می‌شود تا خودشان تطبیقش دهند.</p>
  <div style="overflow-x:auto"><table>
    <thead><tr><th>#</th><th>کارت</th><th>مبلغ</th><th>فرستنده</th><th>پیگیری</th><th>تطبیق</th><th>ارسال به سرویس</th><th>زمان</th><th></th></tr></thead>
    <tbody>${body || `<tr><td colspan="9" class="muted">هنوز واریزی‌ای از عامل بانک نرسیده</td></tr>`}</tbody>
  </table></div>
</div>`,
    });
}
