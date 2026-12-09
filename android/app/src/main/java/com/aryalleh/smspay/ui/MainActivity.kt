// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: da0e3902-5d2a-42a9-8ffc-1de864c8024a]
package com.aryalleh.smspay.ui

import android.Manifest
import android.content.res.ColorStateList
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.recyclerview.widget.LinearLayoutManager
import com.aryalleh.smspay.R
import com.aryalleh.smspay.data.AppDatabase
import com.aryalleh.smspay.data.AppLogger
import com.aryalleh.smspay.data.AppPreferences
import com.aryalleh.smspay.databinding.ActivityMainBinding
import com.aryalleh.smspay.service.SmsForwarderService
import kotlinx.coroutines.launch

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var prefs: AppPreferences
    private val logAdapter = LogAdapter()

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { updateStatus() }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        prefs = AppPreferences(this)

        binding.editBaseUrl.setText(prefs.baseUrl)
        binding.editToken.setText(prefs.token)
        binding.switchService.isChecked = prefs.serviceEnabled

        binding.btnSave.setOnClickListener { saveSettings() }
        binding.btnRequestPermissions.setOnClickListener { requestSmsPermissions() }
        binding.btnIgnoreBattery.setOnClickListener { requestIgnoreBatteryOptimizations() }

        binding.switchService.setOnCheckedChangeListener { _, isChecked ->
            prefs.serviceEnabled = isChecked
            if (isChecked) {
                SmsForwarderService.start(this)
            } else {
                SmsForwarderService.stop(this)
            }
        }

        binding.recyclerLogs.layoutManager = LinearLayoutManager(this)
        binding.recyclerLogs.adapter = logAdapter
        binding.btnClearLogs.setOnClickListener { clearLogs() }

        observePendingCount()
        observeLogs()
        updateStatus()
    }

    override fun onResume() {
        super.onResume()
        updateStatus()
    }

    private fun saveSettings() {
        val url = binding.editBaseUrl.text.toString().trim()
        val token = binding.editToken.text.toString().trim()

        if (url.isBlank() || token.isBlank()) {
            Toast.makeText(this, getString(R.string.status_not_configured), Toast.LENGTH_SHORT).show()
            return
        }

        prefs.baseUrl = url
        prefs.token = token
        updateStatus()
        lifecycleScope.launch {
            AppLogger.info(applicationContext, "Settings", "تنظیمات ذخیره شد. سرور: ${prefs.baseUrl}")
        }
        Toast.makeText(this, getString(R.string.status_configured, url), Toast.LENGTH_SHORT).show()
    }

    private fun requestSmsPermissions() {
        val permissions = mutableListOf(
            Manifest.permission.RECEIVE_SMS,
            Manifest.permission.READ_SMS
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            permissions.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        permissionLauncher.launch(permissions.toTypedArray())
    }

    private fun requestIgnoreBatteryOptimizations() {
        val powerManager = getSystemService(POWER_SERVICE) as PowerManager
        if (!powerManager.isIgnoringBatteryOptimizations(packageName)) {
            val intent = android.content.Intent(
                Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                Uri.parse("package:$packageName")
            )
            startActivity(intent)
        } else {
            Toast.makeText(this, getString(R.string.btn_ignore_battery), Toast.LENGTH_SHORT).show()
        }
    }

    private fun hasSmsPermissions(): Boolean {
        val receive = ContextCompat.checkSelfPermission(this, Manifest.permission.RECEIVE_SMS)
        val read = ContextCompat.checkSelfPermission(this, Manifest.permission.READ_SMS)
        return receive == PackageManager.PERMISSION_GRANTED && read == PackageManager.PERMISSION_GRANTED
    }

    private fun updateStatus() {
        val configured = prefs.isConfigured()
        val permissionsGranted = hasSmsPermissions()

        val statusText = buildString {
            append(if (configured) getString(R.string.status_configured, prefs.baseUrl) else getString(R.string.status_not_configured))
            append("\n")
            append(if (permissionsGranted) getString(R.string.status_permissions_granted) else getString(R.string.status_permissions_missing))
        }
        binding.textStatus.text = statusText

        val dotColorRes = when {
            configured && permissionsGranted -> R.color.success
            configured || permissionsGranted -> R.color.warning
            else -> R.color.error
        }
        binding.statusDot.backgroundTintList = ColorStateList.valueOf(
            ContextCompat.getColor(this, dotColorRes)
        )
    }

    private fun observePendingCount() {
        val dao = AppDatabase.getInstance(this).pendingSmsDao()
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                dao.observePendingCount().collect { count ->
                    binding.textPendingCount.text = getString(R.string.pending_count, count)
                }
            }
        }
    }

    private fun observeLogs() {
        val dao = AppDatabase.getInstance(this).logDao()
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                dao.observeRecent(AppLogger.MAX_ENTRIES).collect { entries ->
                    logAdapter.submitList(entries)
                    binding.textLogsEmpty.visibility = if (entries.isEmpty()) android.view.View.VISIBLE else android.view.View.GONE
                    binding.recyclerLogs.visibility = if (entries.isEmpty()) android.view.View.GONE else android.view.View.VISIBLE
                }
            }
        }
    }

    private fun clearLogs() {
        val dao = AppDatabase.getInstance(this).logDao()
        lifecycleScope.launch {
            dao.clear()
            Toast.makeText(this@MainActivity, getString(R.string.logs_cleared), Toast.LENGTH_SHORT).show()
        }
    }
}
