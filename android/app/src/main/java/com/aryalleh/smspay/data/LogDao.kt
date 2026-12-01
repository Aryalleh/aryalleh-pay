// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: da0e3902-5d2a-42a9-8ffc-1de864c8024a]
package com.aryalleh.smspay.data

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface LogDao {

    @Insert
    suspend fun insert(entry: LogEntry): Long

    /** Newest first, for the in-app log viewer. */
    @Query("SELECT * FROM log_entries ORDER BY id DESC LIMIT :limit")
    fun observeRecent(limit: Int): Flow<List<LogEntry>>

    /** Keep only the most recent [keep] entries; drop everything older. */
    @Query(
        "DELETE FROM log_entries WHERE id NOT IN " +
            "(SELECT id FROM log_entries ORDER BY id DESC LIMIT :keep)"
    )
    suspend fun prune(keep: Int)

    @Query("DELETE FROM log_entries")
    suspend fun clear()
}
