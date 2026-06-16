package com.mxsbiometric.kiosk

import android.Manifest
import android.app.Activity
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat

object CameraPermissionHelper {
  const val REQUEST_CAMERA = 4501

  fun hasCameraPermission(context: Context): Boolean =
    ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
      PackageManager.PERMISSION_GRANTED

  /**
   * Grants CAMERA via device-owner policy when provisioned, otherwise returns current state.
   * Call before launching the face capture activity so the system permission UI never
   * interrupts lock task mode.
   */
  fun ensureCameraPermission(context: Context): Boolean {
    if (hasCameraPermission(context)) {
      return true
    }
    grantCameraPermissionForDeviceOwner(context)
    return hasCameraPermission(context)
  }

  fun grantCameraPermissionForDeviceOwner(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
      return
    }
    val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    if (!dpm.isDeviceOwnerApp(context.packageName)) {
      return
    }
    val admin = ComponentName(context, TerminalDeviceAdminReceiver::class.java)
    runCatching {
      dpm.setPermissionGrantState(
        admin,
        context.packageName,
        Manifest.permission.CAMERA,
        DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED,
      )
    }
  }

  /**
   * Requests CAMERA only from the main React activity during bootstrap.
   * Never call this from FaceCaptureActivity while lock task is active.
   */
  fun requestCameraPermission(activity: Activity) {
    if (hasCameraPermission(activity)) {
      return
    }
    grantCameraPermissionForDeviceOwner(activity)
    if (hasCameraPermission(activity)) {
      return
    }
    ActivityCompat.requestPermissions(
      activity,
      arrayOf(Manifest.permission.CAMERA),
      REQUEST_CAMERA,
    )
  }
}
