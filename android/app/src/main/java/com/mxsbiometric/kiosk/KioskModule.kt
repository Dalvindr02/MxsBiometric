package com.mxsbiometric.kiosk

import android.app.ActivityManager
import android.content.Context
import android.os.Build
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class KioskModule(
  private val reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {
  override fun getName(): String = "KioskModule"

  @ReactMethod
  fun enterKioskMode(promise: Promise) {
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.resolve(false)
      return
    }
    activity.runOnUiThread {
      TerminalKioskController.enter(activity)
      promise.resolve(true)
    }
  }

  @ReactMethod
  fun exitKioskMode(promise: Promise) {
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.resolve(false)
      return
    }
    activity.runOnUiThread {
      TerminalKioskController.exit(activity)
      promise.resolve(true)
    }
  }

  @ReactMethod
  fun hideSystemUi(promise: Promise) {
    reactContext.currentActivity?.let { activity ->
      activity.runOnUiThread { TerminalKioskController.hideSystemUi(activity) }
    }
    promise.resolve(true)
  }

  @ReactMethod
  fun isInKioskMode(promise: Promise) {
    val manager = reactContext.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
    val locked = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      manager.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE
    } else {
      @Suppress("DEPRECATION")
      manager.isInLockTaskMode
    }
    promise.resolve(locked)
  }
}
