# AryallehPay

پلتفرم مرکزی پرداخت کارت‌به‌کارت بر اساس تحلیل SMS بانکی — سرور و اپ اندروید در یک مخزن.

## ساختار مخزن

| پوشه | چیست | مستندات |
|---|---|---|
| [`server/`](server/) | درگاه پرداخت روی **Cloudflare Pages Functions + D1** (پنل مدیریت، API فروشنده، بات تلگرام، صفحهٔ پرداخت مشتری) | [server/README.md](server/README.md) · [API](server/docs/API.md) |
| [`android/`](android/) | اپ اندروید **SMS Forwarder** که پیامک‌های بانکی گوشی را به `POST /api/sms/receive` سرور می‌فرستد | [android/README.md](android/README.md) |

```
گوشی (اپ android/) ──پیامک بانکی──▶ server/  ◀──API── سایت فروشنده
                                        │
                                        └──callback──▶ سایت فروشنده
```

## شروع سریع

سرور:

```bash
cd server
npm install
npm run dev
```

اپ اندروید:

```bash
cd android
./gradlew assembleDebug
```

جزئیات کامل راه‌اندازی، استقرار و Build در README هر پوشه آمده است.

> این مخزن از ادغام دو مخزن قبلی `aryalleh-pay` (سرور) و `aryalleh-pay-apk` (اپ اندروید) ساخته شده و تاریخچهٔ کامل commitهای هر دو حفظ شده است.

## License

This project is **source-available**, not open source.

Licensed under the [PolyForm Noncommercial License 1.0.0](./LICENSE).

### You may
- Read, study, and modify the code
- Use it for personal projects, learning, and hobby use
- Use it for non-commercial research and education

### You may NOT (without a commercial license)
- Use it in or for a business, company, startup, or any for-profit activity
- Use it in a product or service that is sold, subscribed to, or monetized
- Use it internally at a company, even if you don't sell it
- Offer it as a hosted service (SaaS) or resell/redistribute it commercially

This applies to companies, organizations, contractors, and universities
when the use is commercial or part of a paid or sponsored commercial project.

### Commercial licensing
Need to use this commercially? Contact me for a commercial license via my
GitHub profile: https://github.com/Aryalleh

Unlicensed commercial use is a copyright violation, and I reserve the right
to enforce my rights.

Copyright (c) 2026 Aryalleh. All rights reserved except as granted above.
