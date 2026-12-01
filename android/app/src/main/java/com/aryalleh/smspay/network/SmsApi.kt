// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
// Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: da0e3902-5d2a-42a9-8ffc-1de864c8024a]
package com.aryalleh.smspay.network

import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.concurrent.TimeUnit

sealed class SendResult {
    data class Success(val responseBody: String) : SendResult()
    data class Failure(val reason: String) : SendResult()
}

object SmsApi {

    private val client: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(15, TimeUnit.SECONDS)
            .writeTimeout(15, TimeUnit.SECONDS)
            .build()
    }

    private val JSON = "application/json; charset=utf-8".toMediaType()

    fun sendSms(baseUrl: String, token: String, message: String): SendResult {
        return try {
            val json = JSONObject().put("message", message).toString()
            val requestBuilder = Request.Builder()
                .url("$baseUrl/api/sms/receive")
                .post(json.toRequestBody(JSON))

            if (token.isNotBlank()) {
                requestBuilder.addHeader("Authorization", "Bearer $token")
            }

            client.newCall(requestBuilder.build()).execute().use { response ->
                val bodyString = response.body?.string().orEmpty()
                if (response.isSuccessful) {
                    SendResult.Success(bodyString)
                } else {
                    SendResult.Failure("HTTP ${response.code}: $bodyString")
                }
            }
        } catch (e: Exception) {
            SendResult.Failure(e.message ?: e.toString())
        }
    }
}
