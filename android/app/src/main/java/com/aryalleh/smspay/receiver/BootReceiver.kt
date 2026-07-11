package com.aryalleh.smspay.receiver

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat
import com.aryalleh.smspay.data.AppPreferences
import com.aryalleh.smspay.service.SmsForwarderService

class BootReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED) return

        val prefs = AppPreferences(context)
        if (prefs.isConfigured() && prefs.serviceEnabled) {
            val serviceIntent = Intent(context, SmsForwarderService::class.java)
            ContextCompat.startForegroundService(context, serviceIntent)
        }
    }
}
