// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: da0e3902-5d2a-42a9-8ffc-1de864c8024a]
package com.aryalleh.smspay.service

import android.app.Service
import android.content.Intent
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import com.aryalleh.smspay.R
import com.aryalleh.smspay.SmsPayApplication
import com.aryalleh.smspay.data.AppLogger
import com.aryalleh.smspay.data.LogEntry
import com.aryalleh.smspay.ui.MainActivity
import com.aryalleh.smspay.work.SmsSyncWorker
import android.app.PendingIntent
import android.content.Context
import java.util.concurrent.TimeUnit

class SmsForwarderService : Service() {

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startForeground(NOTIFICATION_ID, buildNotification())
        schedulePeriodicSync()
        AppLogger.logAsync(
            this, LogEntry.LEVEL_INFO, TAG,
            "سرویس پس‌زمینه اجرا شد؛ بازارسال دوره‌ای هر ۱۵ دقیقه فعال است."
        )
        return START_STICKY
    }

    override fun onDestroy() {
        AppLogger.logAsync(
            this, LogEntry.LEVEL_WARN, TAG,
            "سرویس پس‌زمینه متوقف شد."
        )
        super.onDestroy()
    }

    private fun buildNotification() = NotificationCompat.Builder(this, SmsPayApplication.CHANNEL_ID)
        .setSmallIcon(R.drawable.ic_notification)
        .setContentTitle(getString(R.string.notification_title))
        .setContentText(getString(R.string.notification_text))
        .setOngoing(true)
        .setContentIntent(
            PendingIntent.getActivity(
                this,
                0,
                Intent(this, MainActivity::class.java),
                PendingIntent.FLAG_IMMUTABLE
            )
        )
        .build()

    private fun schedulePeriodicSync() {
        val request = PeriodicWorkRequestBuilder<SmsSyncWorker>(15, TimeUnit.MINUTES)
            .setConstraints(
                Constraints.Builder()
                    .setRequiredNetworkType(NetworkType.CONNECTED)
                    .build()
            )
            .build()

        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            SmsSyncWorker.UNIQUE_PERIODIC_WORK,
            ExistingPeriodicWorkPolicy.KEEP,
            request
        )
    }

    companion object {
        private const val TAG = "Service"
        private const val NOTIFICATION_ID = 1001

        fun start(context: Context) {
            val intent = Intent(context, SmsForwarderService::class.java)
            androidx.core.content.ContextCompat.startForegroundService(context, intent)
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, SmsForwarderService::class.java))
            WorkManager.getInstance(context).cancelUniqueWork(SmsSyncWorker.UNIQUE_PERIODIC_WORK)
        }
    }
}
