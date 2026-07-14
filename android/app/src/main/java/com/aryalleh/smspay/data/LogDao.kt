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
