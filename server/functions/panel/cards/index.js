// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
// functions/panel/cards/index.js — list + create bank cards
import { getCards, createCard } from "../../../lib/db.js";
import { cardAgents } from "../../../lib/bank_agent.js";
import { readFlash, redirectWithFlash } from "../../../lib/session.js";
import { renderPage, esc } from "../../../lib/render.js";

export async function onRequestGet(context) {
    const { request, env } = context;
    const [cards, flash, agents] = [await getCards(env, false), readFlash(request), await cardAgents(env)];

    const rows = cards.map((c) => `
      <tr>
        <td>${esc(c.label)}</td>
        <td class="mono">${esc(c.card_number)}</td>
        <td class="mono">${esc(c.sheba)}</td>
        <td>${esc(c.owner_name)}</td>
        <td><span class="badge ${c.is_active ? "ok" : "off"}">${c.is_active ? "فعال" : "غیرفعال"}</span></td>
        <td style="white-space:nowrap">${agentCell(c, agents.get(c.id))}</td>
        <td style="white-space:nowrap">
          <form class="inline" method="post" action="/panel/cards/${c.id}/toggle">
            <button class="secondary" type="submit">${c.is_active ? "غیرفعال کردن" : "فعال کردن"}</button>
          </form>
          <form class="inline" method="post" action="/panel/cards/${c.id}/delete" onsubmit="return confirm('حذف این کارت؟')">
            <button class="danger" type="submit">حذف</button>
          </form>
        </td>
      </tr>`).join("");

    return renderPage({
        title: "کارت‌ها",
        activeNav: "cards",
        flash,
        body: `
<div class="card-box">
  <h3 style="margin-top:0">افزودن کارت جدید</h3>
  <form method="post" action="/panel/cards">
    <label>عنوان <input type="text" name="label" required></label>
    <label>شماره کارت <input type="text" name="card_number" required></label>
    <label>شبا <input type="text" name="sheba" required></label>
    <label>نام صاحب حساب <input type="text" name="owner_name" required></label>
    <button type="submit">افزودن کارت</button>
  </form>
</div>
<div class="card-box">
  <h3 style="margin-top:0">لیست کارت‌ها</h3>
  <table>
    <thead><tr><th>عنوان</th><th>شماره کارت</th><th>شبا</th><th>صاحب حساب</th><th>وضعیت</th><th>عامل بانک</th><th>عملیات</th></tr></thead>
    <tbody>${rows || `<tr><td colspan="7" class="muted">هنوز کارتی ثبت نشده</td></tr>`}</tbody>
  </table>
  <p class="muted" style="margin-top:12px">«عامل بانک» گوشی‌ای است که حساب این کارت (مثلاً بلو) را می‌خواند و واریزی‌ها را با کارت و نام فرستنده می‌فرستد (اپ «عامل بانک همیار»). واریزی‌ها با پرداخت‌های در انتظار سرویس‌های مجاز همین کارت تطبیق می‌خورند؛ آن‌هایی که تطبیق نخورند برای سرویس‌هایی که این کارت را در «کارت‌های مجاز» دارند فرستاده می‌شوند.</p>
  <p class="muted">برای محدود کردن یک سرویس (API Key) به کارت‌های خاص، از صفحهٔ «سرویس‌ها» گزینهٔ «کارت‌های مجاز» را استفاده کنید.</p>
</div>`,
    });
}

function agentCell(c, a) {
    const form = (action, label, cls, confirm) => `<form class="inline" method="post" action="/panel/cards/${c.id}/agent"${confirm ? ` onsubmit="return confirm('${confirm}')"` : ""}>
            <input type="hidden" name="action" value="${action}"><button class="${cls}" type="submit">${label}</button></form>`;
    if (!a) return form("new", "ساخت توکن", "secondary");
    const code = a.code_wanted ? `<form class="inline" method="post" action="/panel/cards/${c.id}/code" style="display:flex;gap:6px;align-items:center;margin-bottom:6px">
            <b style="color:#f59e0b">${a.code_given ? "کد فرستاده شد؛ منتظر عامل…" : "بانک کد پیامک می‌خواهد:"}</b>
            <input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" style="width:110px" required><button type="submit">ثبت کد</button></form>` : "";
    return `${code}<span class="muted" style="font-size:.8rem">${a.seen_at ? "آخرین تماس " + esc(a.seen_at) : "هنوز وصل نشده"}</span>${a.status ? `<div class="muted" style="font-size:.8rem;white-space:normal;max-width:260px">${esc(a.status)}</div>` : ""}
          ${form("new", "توکن تازه", "secondary", "توکن فعلی باطل می‌شود. ادامه؟")}${form("remove", "باطل", "danger", "عامل بانک این کارت قطع شود؟")}`;
}

export async function onRequestPost(context) {
    const { request, env } = context;
    const form = await request.formData();
    const label = (form.get("label") || "").trim();
    const cardNumber = (form.get("card_number") || "").trim().replace(/-/g, "").replace(/\s/g, "");
    const sheba = (form.get("sheba") || "").trim();
    const ownerName = (form.get("owner_name") || "").trim();

    if (!label || !cardNumber || !sheba || !ownerName) {
        return redirectWithFlash("/panel/cards", "همه فیلدها الزامی هستند", "error");
    }
    await createCard(env, label, cardNumber, sheba, ownerName);
    return redirectWithFlash("/panel/cards", "کارت اضافه شد", "info");
}
