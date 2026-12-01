// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: da0e3902-5d2a-42a9-8ffc-1de864c8024a]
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
