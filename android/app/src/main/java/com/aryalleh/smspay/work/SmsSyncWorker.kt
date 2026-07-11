package com.aryalleh.smspay.work

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.aryalleh.smspay.data.AppDatabase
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
            return@withContext Result.success()
        }

        val dao = AppDatabase.getInstance(applicationContext).pendingSmsDao()
        val pending = dao.getAllPending()

        for (sms in pending) {
            when (val result = SmsApi.sendSms(prefs.baseUrl, prefs.token, sms.body)) {
                is SendResult.Success -> dao.delete(sms)
                is SendResult.Failure -> dao.update(
                    sms.copy(attempts = sms.attempts + 1, lastError = result.reason)
                )
            }
        }

        Result.success()
    }

    companion object {
        const val UNIQUE_IMMEDIATE_WORK = "sms_sync_immediate"
        const val UNIQUE_PERIODIC_WORK = "sms_sync_periodic"
    }
}
