// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: da0e3902-5d2a-42a9-8ffc-1de864c8024a]
package com.aryalleh.smspay.data

import android.content.Context
import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * Central diagnostic logger for the SMS forwarding pipeline.
 *
 * Every log line is written both to Android Logcat (for `adb logcat`) and to a
 * bounded Room table so the user can open the app and read—right on the phone—
 * why a bank SMS was or wasn't delivered to the server. This is the "log
 * channel" surfaced in the Logs card on the main screen.
 */
object AppLogger {

    private const val LOGCAT_TAG = "AryallehPay"

    /** Cap the persisted log so it never grows without bound. */
    const val MAX_ENTRIES = 300

    private const val PRUNE_KEEP = MAX_ENTRIES

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    /** Suspend variant — use from coroutines/workers that are already off the main thread. */
    suspend fun log(context: Context, level: String, tag: String, message: String) {
        Log.println(logcatPriority(level), LOGCAT_TAG, "[$tag] $message")
        try {
            val dao = AppDatabase.getInstance(context).logDao()
            dao.insert(
                LogEntry(
                    timestamp = System.currentTimeMillis(),
                    level = level,
                    tag = tag,
                    message = message
                )
            )
            dao.prune(PRUNE_KEEP)
        } catch (e: Exception) {
            // Never let logging crash the pipeline it's meant to observe.
            Log.e(LOGCAT_TAG, "Failed to persist log entry", e)
        }
    }

    /** Fire-and-forget variant for non-suspend call sites (e.g. Service callbacks). */
    fun logAsync(context: Context, level: String, tag: String, message: String) {
        val appContext = context.applicationContext
        scope.launch { log(appContext, level, tag, message) }
    }

    // Convenience helpers ----------------------------------------------------

    suspend fun info(context: Context, tag: String, message: String) =
        log(context, LogEntry.LEVEL_INFO, tag, message)

    suspend fun success(context: Context, tag: String, message: String) =
        log(context, LogEntry.LEVEL_SUCCESS, tag, message)

    suspend fun warn(context: Context, tag: String, message: String) =
        log(context, LogEntry.LEVEL_WARN, tag, message)

    suspend fun error(context: Context, tag: String, message: String) =
        log(context, LogEntry.LEVEL_ERROR, tag, message)

    private fun logcatPriority(level: String): Int = when (level) {
        LogEntry.LEVEL_ERROR -> Log.ERROR
        LogEntry.LEVEL_WARN -> Log.WARN
        else -> Log.INFO
    }
}
