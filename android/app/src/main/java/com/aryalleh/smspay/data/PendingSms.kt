package com.aryalleh.smspay.data

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "pending_sms")
data class PendingSms(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val body: String,
    val receivedAt: Long,
    val attempts: Int = 0,
    val lastError: String? = null
)
