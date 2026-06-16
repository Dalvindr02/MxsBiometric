package com.mxsbiometric.kiosk

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.mxsbiometric.MainActivity
import com.mxsbiometric.sync.TerminalSyncScheduler

class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Intent.ACTION_BOOT_COMPLETED) return
    TerminalSyncScheduler.schedule(context)
    val launchIntent = Intent(context, MainActivity::class.java).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }
    context.startActivity(launchIntent)
  }
}
