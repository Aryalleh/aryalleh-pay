package com.aryalleh.smspay.data

import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Insert
import androidx.room.Query
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

@Dao
interface PendingSmsDao {

    @Insert
    suspend fun insert(sms: PendingSms): Long

    @Query("SELECT * FROM pending_sms ORDER BY receivedAt ASC")
    suspend fun getAllPending(): List<PendingSms>

    @Query("SELECT COUNT(*) FROM pending_sms")
    fun observePendingCount(): Flow<Int>

    @Update
    suspend fun update(sms: PendingSms)

    @Delete
    suspend fun delete(sms: PendingSms)
}
