package com.mxsbiometric.kiosk

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray

class DeviceAdminModule(
  private val reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {
  override fun getName(): String = "DeviceAdminModule"

  @ReactMethod
  fun isDeviceOwner(promise: Promise) {
    val dpm = reactContext.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    promise.resolve(dpm.isDeviceOwnerApp(reactContext.packageName))
  }

  @ReactMethod
  fun requestDeviceAdmin(promise: Promise) {
    promise.resolve(false)
  }

  @ReactMethod
  fun setLockTaskPackages(packages: ReadableArray, promise: Promise) {
    val dpm = reactContext.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    val admin = ComponentName(reactContext, TerminalDeviceAdminReceiver::class.java)
    if (!dpm.isDeviceOwnerApp(reactContext.packageName)) {
      promise.resolve(false)
      return
    }
    val packageNames = Array(packages.size()) { index -> packages.getString(index) ?: "" }
    dpm.setLockTaskPackages(admin, packageNames)
    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.M) {
      runCatching { dpm.setStatusBarDisabled(admin, true) }
      runCatching { dpm.setKeyguardDisabled(admin, true) }
    }
    CameraPermissionHelper.grantCameraPermissionForDeviceOwner(reactContext)
    promise.resolve(true)
  }
}
