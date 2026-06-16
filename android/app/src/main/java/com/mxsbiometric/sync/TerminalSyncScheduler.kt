package com.mxsbiometric.sync

import android.content.Context
import androidx.work.Constraints
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.WorkManager
import java.util.concurrent.TimeUnit

object TerminalSyncScheduler {
  fun schedule(context: Context) {
    val constraints = Constraints.Builder()
      .setRequiredNetworkType(NetworkType.CONNECTED)
      .build()

    val request = PeriodicWorkRequestBuilder<TerminalSyncWorker>(15, TimeUnit.MINUTES)
      .setConstraints(constraints)
      .addTag("mxs-terminal-sync")
      .build()

    WorkManager.getInstance(context).enqueueUniquePeriodicWork(
      "mxs-terminal-sync",
      ExistingPeriodicWorkPolicy.UPDATE,
      request
    )
  }
}
