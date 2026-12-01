// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: da0e3902-5d2a-42a9-8ffc-1de864c8024a]
package com.aryalleh.smspay.work

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.aryalleh.smspay.data.AppDatabase
import com.aryalleh.smspay.data.AppLogger
import com.aryalleh.smspay.data.AppPreferences
import com.aryalleh.smspay.network.SendResult
import com.aryalleh.smspay.network.SmsApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class SmsSyncWorker(
    context: Context,
    params: WorkerParameters
) : CoroutineWorker(context, params) {

    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
        val prefs = AppPreferences(applicationContext)
        if (!prefs.isConfigured()) {
            AppLogger.warn(
                applicationContext, TAG,
                "ارسال متوقف شد: آدرس سرور یا توکن تنظیم نشده است."
            )
            return@withContext Result.success()
        }

        val dao = AppDatabase.getInstance(applicationContext).pendingSmsDao()
        val pending = dao.getAllPending()

        if (pending.isEmpty()) {
            return@withContext Result.success()
        }

        AppLogger.info(
            applicationContext, TAG,
            "شروع ارسال صف — ${pending.size} پیامک در انتظار. سرور: ${prefs.baseUrl}"
        )

        var sent = 0
        var failed = 0
        for (sms in pending) {
            when (val result = SmsApi.sendSms(prefs.baseUrl, prefs.token, sms.body)) {
                is SendResult.Success -> {
                    dao.delete(sms)
                    sent++
                    AppLogger.success(
                        applicationContext, TAG,
                        "پیامک #${sms.id} با موفقیت ارسال شد."
                    )
                }
                is SendResult.Failure -> {
                    val attempts = sms.attempts + 1
                    dao.update(sms.copy(attempts = attempts, lastError = result.reason))
                    failed++
                    AppLogger.error(
                        applicationContext, TAG,
                        "ارسال پیامک #${sms.id} ناموفق بود (تلاش $attempts): ${result.reason}"
                    )
                }
            }
        }

        AppLogger.info(
            applicationContext, TAG,
            "پایان دور ارسال — موفق: $sent، ناموفق: $failed."
        )

        Result.success()
    }

    companion object {
        private const val TAG = "Sync"
        const val UNIQUE_IMMEDIATE_WORK = "sms_sync_immediate"
        const val UNIQUE_PERIODIC_WORK = "sms_sync_periodic"
    }
}
