// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: da0e3902-5d2a-42a9-8ffc-1de864c8024a]
package com.aryalleh.smspay.receiver

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.OutOfQuotaPolicy
import androidx.work.WorkManager
import com.aryalleh.smspay.data.AppDatabase
import com.aryalleh.smspay.data.AppLogger
import com.aryalleh.smspay.data.PendingSms
import com.aryalleh.smspay.work.SmsSyncWorker
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import androidx.work.Constraints

class SmsReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return

        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent) ?: return
        if (messages.isEmpty()) return

        val fullBody = messages.joinToString(separator = "") { it.messageBody ?: "" }
        if (fullBody.isBlank()) return

        val receivedAt = System.currentTimeMillis()
        val pendingResult = goAsync()

        CoroutineScope(Dispatchers.IO).launch {
            try {
                val dao = AppDatabase.getInstance(context).pendingSmsDao()
                val id = dao.insert(PendingSms(body = fullBody, receivedAt = receivedAt))
                AppLogger.info(
                    context, TAG,
                    "پیامک دریافت و در صف ثبت شد (#$id، ${fullBody.length} کاراکتر). درخواست ارسال زمان‌بندی شد."
                )

                val request = OneTimeWorkRequestBuilder<SmsSyncWorker>()
                    .setConstraints(
                        Constraints.Builder()
                            .setRequiredNetworkType(NetworkType.CONNECTED)
                            .build()
                    )
                    .setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST)
                    .build()

                WorkManager.getInstance(context).enqueueUniqueWork(
                    SmsSyncWorker.UNIQUE_IMMEDIATE_WORK,
                    ExistingWorkPolicy.REPLACE,
                    request
                )
            } catch (e: Exception) {
                AppLogger.error(
                    context, TAG,
                    "خطا در ثبت/زمان‌بندی پیامک دریافتی: ${e.message ?: e.toString()}"
                )
            } finally {
                pendingResult.finish()
            }
        }
    }

    companion object {
        private const val TAG = "Receiver"
    }
}
