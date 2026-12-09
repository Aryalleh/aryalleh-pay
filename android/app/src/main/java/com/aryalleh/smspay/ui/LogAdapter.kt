// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: da0e3902-5d2a-42a9-8ffc-1de864c8024a]
package com.aryalleh.smspay.ui

import android.content.res.ColorStateList
import android.view.LayoutInflater
import android.view.ViewGroup
import androidx.core.content.ContextCompat
import androidx.recyclerview.widget.DiffUtil
import androidx.recyclerview.widget.ListAdapter
import androidx.recyclerview.widget.RecyclerView
import com.aryalleh.smspay.R
import com.aryalleh.smspay.data.LogEntry
import com.aryalleh.smspay.databinding.ItemLogBinding
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Renders persisted [LogEntry] rows in the in-app log channel. */
class LogAdapter : ListAdapter<LogEntry, LogAdapter.LogViewHolder>(DIFF) {

    private val timeFormat = SimpleDateFormat("HH:mm:ss", Locale.US)

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): LogViewHolder {
        val binding = ItemLogBinding.inflate(
            LayoutInflater.from(parent.context), parent, false
        )
        return LogViewHolder(binding)
    }

    override fun onBindViewHolder(holder: LogViewHolder, position: Int) {
        holder.bind(getItem(position))
    }

    inner class LogViewHolder(
        private val binding: ItemLogBinding
    ) : RecyclerView.ViewHolder(binding.root) {

        fun bind(entry: LogEntry) {
            binding.logTag.text = entry.tag
            binding.logTime.text = timeFormat.format(Date(entry.timestamp))
            binding.logMessage.text = entry.message

            val colorRes = when (entry.level) {
                LogEntry.LEVEL_SUCCESS -> R.color.success
                LogEntry.LEVEL_WARN -> R.color.warning
                LogEntry.LEVEL_ERROR -> R.color.error
                else -> R.color.on_surface_variant
            }
            binding.levelDot.backgroundTintList = ColorStateList.valueOf(
                ContextCompat.getColor(binding.root.context, colorRes)
            )
        }
    }

    companion object {
        private val DIFF = object : DiffUtil.ItemCallback<LogEntry>() {
            override fun areItemsTheSame(oldItem: LogEntry, newItem: LogEntry) =
                oldItem.id == newItem.id

            override fun areContentsTheSame(oldItem: LogEntry, newItem: LogEntry) =
                oldItem == newItem
        }
    }
}
