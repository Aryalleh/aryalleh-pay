package com.aryalleh.smspay.data

import androidx.room.Entity
import androidx.room.PrimaryKey

/**
 * A single diagnostic log line, persisted so the user can open the app later
 * and see exactly why a bank SMS was or was not forwarded to the server.
 *
 * levelها: INFO (اطلاع)، SUCCESS (موفق)، WARN (هشدار)، ERROR (خطا)
 */
@Entity(tableName = "log_entries")
data class LogEntry(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val timestamp: Long,
    val level: String,
    val tag: String,
    val message: String
) {
    companion object {
        const val LEVEL_INFO = "INFO"
        const val LEVEL_SUCCESS = "SUCCESS"
        const val LEVEL_WARN = "WARN"
        const val LEVEL_ERROR = "ERROR"
    }
}
