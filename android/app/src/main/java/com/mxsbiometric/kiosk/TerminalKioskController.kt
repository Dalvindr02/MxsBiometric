package com.mxsbiometric.kiosk

import android.app.Activity
import android.app.ActivityManager
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.view.View
import android.view.WindowManager

object TerminalKioskController {
  fun configureDeviceOwnerPolicies(context: Context) {
    val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    if (!dpm.isDeviceOwnerApp(context.packageName)) {
      android.util.Log.w(
        "TerminalKioskController",
        "App is not device owner; lock task may not start.",
      )
      return
    }

    val admin = ComponentName(context, TerminalDeviceAdminReceiver::class.java)
    runCatching { dpm.setLockTaskPackages(admin, arrayOf(context.packageName)) }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      runCatching { dpm.setStatusBarDisabled(admin, true) }
      runCatching { dpm.setKeyguardDisabled(admin, true) }
    }
    CameraPermissionHelper.grantCameraPermissionForDeviceOwner(context)
  }

  fun isInLockTaskMode(context: Context): Boolean {
    val am = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      am.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE
    } else {
      @Suppress("DEPRECATION")
      am.isInLockTaskMode
    }
  }

  fun enterLockTask(activity: Activity) {
    configureDeviceOwnerPolicies(activity.applicationContext)
    if (!isInLockTaskMode(activity)) {
      runCatching { activity.startLockTask() }
    }
  }

  fun enter(activity: Activity) {
    enterLockTask(activity)
    applySystemUiWhenReady(activity)
  }

  /**
   * Applies immersive flags only after the window decor exists.
   * Calling setDecorFitsSystemWindows before setContentView crashes on many devices.
   */
  fun applySystemUiWhenReady(activity: Activity) {
    val decorView = activity.window.decorView
    if (decorView.windowToken == null || !decorView.isAttachedToWindow) {
      decorView.post { hideSystemUi(activity) }
    } else {
      hideSystemUi(activity)
    }
  }

  fun hideSystemUi(activity: Activity) {
    activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      runCatching { activity.window.setDecorFitsSystemWindows(false) }
      activity.window.insetsController?.let { controller ->
        controller.hide(
          android.view.WindowInsets.Type.statusBars() or
            android.view.WindowInsets.Type.navigationBars(),
        )
        controller.systemBarsBehavior =
          android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
      }
    } else {
      @Suppress("DEPRECATION")
      activity.window.decorView.systemUiVisibility =
        View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
          View.SYSTEM_UI_FLAG_FULLSCREEN or
          View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
          View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
          View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or
          View.SYSTEM_UI_FLAG_LAYOUT_STABLE
    }
  }

  fun exit(activity: Activity) {
    runCatching { activity.stopLockTask() }
  }

  fun ensureDeviceOwner(context: Context): Boolean {
    val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    return dpm.isDeviceOwnerApp(context.packageName)
  }

  fun onResume(activity: Activity) {
    enterLockTask(activity)
    applySystemUiWhenReady(activity)
  }

  fun onWindowFocusChanged(activity: Activity, hasFocus: Boolean) {
    if (hasFocus) {
      applySystemUiWhenReady(activity)
      enterLockTask(activity)
    }
  }
}
