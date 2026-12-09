# Aryalleh Pay SMS Forwarder

اپلیکیشن اندرویدی که پیامک‌های بانکی دریافتی روی گوشی را به‌صورت خودکار به سرور Aryalleh Pay (Cloudflare Pages) ارسال می‌کند تا پرداخت‌ها به‌صورت خودکار تشخیص داده شوند.

## دانلود

[![Download APK](https://img.shields.io/badge/Download-APK-4F46E5?style=for-the-badge)](https://github.com/Aryalleh/aryalleh-pay-apk/releases/download/Aryalleh-pay/app-debug.1.apk)

آخرین نسخهٔ آماده‌نصب را می‌توانید از صفحهٔ [Releases](https://github.com/Aryalleh/aryalleh-pay-apk/releases/tag/Aryalleh-pay) دانلود کنید، یا مستقیماً فایل APK را از اینجا بگیرید:

```
https://github.com/Aryalleh/aryalleh-pay-apk/releases/download/Aryalleh-pay/app-debug.1.apk
```

> این یک build از نوع **debug و بدون امضای release** است (مناسب نصب مستقیم/sideload روی گوشی خودتان). موقع نصب باید «نصب از منابع ناشناس» را برای برنامه‌ای که فایل را باز می‌کند فعال کنید.

> **نکته دربارهٔ تصاویر زیر:** این پروژه در یک محیط ابری بدون Android SDK / امولاتور ساخته شده، پس امکان گرفتن اسکرین‌شات واقعی از اجرای اپ وجود نداشت. تصاویر زیر **موکاپ (طرح‌واره)** هستند که مستقیماً از روی چیدمان واقعی (`app/src/main/res/layout/activity_main.xml`) و متن‌های واقعی (`strings.xml`) ساخته شده‌اند تا دقیقاً همان چیزی را نشان دهند که در اپ واقعی خواهید دید — اما اسکرین‌شات گرفته‌شده از دستگاه واقعی نیستند.

## تصاویر داخل اپ (موکاپ)

| قبل از تنظیم | بعد از تنظیم و فعال‌سازی |
|---|---|
| ![حالت تنظیم‌نشده](docs/screenshots/mockup-unconfigured.svg) | ![حالت فعال](docs/screenshots/mockup-configured.svg) |

نوتیفیکیشن دائمی سرویس پس‌زمینه:

![نوتیفیکیشن سرویس](docs/screenshots/mockup-notification.svg)

## این اپ چه‌کار می‌کند

1. یک `BroadcastReceiver` (`SmsReceiver`) روی پیامک‌های دریافتی گوش می‌دهد.
2. متن کامل پیامک را در یک صف محلی (Room DB) ذخیره می‌کند تا چیزی گم نشود.
3. بلافاصله یک کار (`WorkManager`) برای ارسال HTTP اجرا می‌کند.
4. متن پیامک را به شکل زیر به سرور می‌فرستد:

   ```
   POST https://<آدرس-پایه>/api/sms/receive
   Authorization: Bearer <توکن SMS>
   Content-Type: application/json

   { "message": "متن کامل پیامک بانکی" }
   ```

5. اگر اینترنت نبود یا سرور خطا داد، پیامک در صف می‌ماند و هر ۱۵ دقیقه (و نیز بلافاصله بعد از پیامک بعدی) دوباره تلاش می‌شود.
6. یک Foreground Service با نوتیفیکیشن دائمی اجرا می‌شود تا Android گوشی را در حالت Doze نخوابانَد و پیامک‌ها با تأخیر نرسند.

## تنظیمات لازم داخل اپ

فقط دو مقدار، در صفحهٔ اول اپ:

- **آدرس پایه** — مثلاً `https://aryalleh-pay.pages.dev`
- **توکن SMS** — همان «کلید محرمانهٔ دریافت پیامک» در پنل → تنظیمات (نه API Key سرویس‌ها)

این دو مقدار در `EncryptedSharedPreferences` رمزنگاری‌شده ذخیره می‌شوند، نه هاردکد در کد.

همچنین از همین صفحه:
- دسترسی `RECEIVE_SMS` / `READ_SMS` (و `POST_NOTIFICATIONS` در اندروید ۱۳+) را اعطا کنید.
- معافیت از بهینه‌سازی باتری (Doze) را فعال کنید.
- سوییچ «اجرای سرویس پس‌زمینه» را روشن کنید.

## ساختار پروژه

```
app/src/main/java/com/aryalleh/smspay/
├── SmsPayApplication.kt        # ساخت کانال نوتیفیکیشن
├── data/                       # Room (صف پیامک + گزارش رویدادها) + EncryptedSharedPreferences
│   ├── LogEntry.kt / LogDao.kt # جدول گزارش رویدادها
│   └── AppLogger.kt            # نوشتن گزارش در Logcat و دیتابیس
├── network/SmsApi.kt           # درخواست HTTP به سرور
├── receiver/
│   ├── SmsReceiver.kt          # دریافت SMS_RECEIVED و ثبت در صف
│   └── BootReceiver.kt         # راه‌اندازی مجدد سرویس بعد از ری‌استارت گوشی
├── service/SmsForwarderService.kt  # Foreground Service + زمان‌بندی retry دوره‌ای
├── work/SmsSyncWorker.kt       # ارسال/تلاش‌مجدد پیامک‌های صف
└── ui/
    ├── MainActivity.kt         # صفحه تنظیمات + نمایش گزارش‌ها
    └── LogAdapter.kt           # نمایش ردیف‌های گزارش
```

## گزارش رویدادها (Log channel)

برای اینکه بفهمید **چرا یک پیامک ارسال نشد**، اپ حالا یک «کانال گزارش» دارد. هر مرحله از خط لولهٔ ارسال ثبت می‌شود:

- دریافت پیامک و ثبت آن در صف
- شروع/پایان هر دور ارسال و تعداد موفق/ناموفق
- علت دقیق شکست هر ارسال (مثلاً `HTTP 401`، `timeout`، «آدرس یا توکن تنظیم نشده»)
- اجرا/توقف سرویس پس‌زمینه

این گزارش‌ها هم در **Logcat** (با تگ `AryallehPay`) و هم در یک جدول Room ذخیره می‌شوند و مستقیماً داخل اپ، در کارت «گزارش رویدادها»، قابل مشاهده‌اند. آخرین ۳۰۰ رویداد نگهداری می‌شود و با دکمهٔ «پاک کردن گزارش‌ها» می‌توان آن را خالی کرد.

## پیش‌نیازها

- JDK 17
- Android Studio (پیشنهادی) یا Android SDK command-line tools
- `minSdk 26` (Android 8+), `targetSdk 34`

## نحوهٔ Build

### با Android Studio

```bash
git clone https://github.com/Aryalleh/aryalleh-pay-apk
cd aryalleh-pay-apk
git checkout claude/android-sms-receiver-obfxun
```

سپس پروژه را در Android Studio باز کنید، بگذارید Gradle sync کامل شود، و از منو:
**Build → Build Bundle(s) / APK(s) → Build APK(s)**

خروجی:
```
app/build/outputs/apk/debug/app-debug.apk
```

یا گوشی را با USB وصل کنید و دکمهٔ **Run ▶** را بزنید.

### با خط فرمان

```bash
sdkmanager "platform-tools" "platforms;android-34" "build-tools;34.0.0"
sdkmanager --licenses

echo "sdk.dir=/path/to/Android/sdk" > local.properties

./gradlew assembleDebug      # ساخت APK
./gradlew installDebug       # نصب مستقیم روی گوشی وصل‌شده با adb
```

> این یک build نوع debug است — برای نصب مستقیم (sideload) روی گوشی خودتان کافی است و نیازی به امضای release ندارد. موقع نصب APK باید «نصب از منابع ناشناس» را برای برنامه‌ای که فایل را منتقل می‌کند فعال کنید.

## محدودیت Google Play

دسترسی‌های `RECEIVE_SMS`/`READ_SMS` جزو دسته‌بندی‌های محدود گوگل هستند و برای انتشار در Play Store نیاز به تکمیل فرم Permission Declaration دارید. برای استفادهٔ شخصی، همان نصب مستقیم APK (بدون Play) ساده‌تر است.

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
