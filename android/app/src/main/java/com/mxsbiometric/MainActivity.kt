package com.mxsbiometric

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import androidx.activity.result.ActivityResult
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.swmansion.rnscreens.fragment.restoration.RNScreensFragmentFactory
import com.mxsbiometric.kiosk.CameraPermissionHelper
import com.mxsbiometric.kiosk.TerminalKioskController
import com.mxsbiometric.nativebridge.FaceCaptureActivity

class MainActivity : ReactActivity() {

  data class FaceCaptureResult(
    val success: Boolean,
    val path: String?,
    val capturedAt: String?,
    val error: String?,
  )

  private var pendingFaceCapture: ((FaceCaptureResult) -> Unit)? = null
  private lateinit var faceCaptureLauncher: ActivityResultLauncher<Intent>

  override fun getMainComponentName(): String = "MxsBiometric"

  override fun onCreate(savedInstanceState: Bundle?) {
    // Required by react-native-screens — prevents ScreenStackFragment restore crash
    // when returning from FaceCaptureActivity (see screens issue #17).
    supportFragmentManager.fragmentFactory = RNScreensFragmentFactory()
    super.onCreate(null)

    faceCaptureLauncher =
      registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        handleFaceCaptureResult(result)
      }

    TerminalKioskController.enterLockTask(this)
    TerminalKioskController.applySystemUiWhenReady(this)
    CameraPermissionHelper.ensureCameraPermission(this)
    window.decorView.post {
      if (!CameraPermissionHelper.hasCameraPermission(this)) {
        CameraPermissionHelper.requestCameraPermission(this)
      }
    }
  }

  override fun onSaveInstanceState(outState: Bundle) {
    super.onSaveInstanceState(outState)
    // Do not persist navigation fragments across Activity restarts.
    outState.remove("android:support:fragments")
    outState.remove("android:fragments")
  }

  override fun onResume() {
    super.onResume()
    TerminalKioskController.onResume(this)
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    TerminalKioskController.onWindowFocusChanged(this, hasFocus)
  }

  override fun onRequestPermissionsResult(
    requestCode: Int,
    permissions: Array<out String>,
    grantResults: IntArray
  ) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults)
    if (requestCode == CameraPermissionHelper.REQUEST_CAMERA) {
      TerminalKioskController.onResume(this)
    }
  }

  fun launchFaceCapture(onResult: (FaceCaptureResult) -> Unit) {
    if (pendingFaceCapture != null) {
      onResult(FaceCaptureResult(false, null, null, "A face capture is already running."))
      return
    }

    CameraPermissionHelper.ensureCameraPermission(this)
    if (!CameraPermissionHelper.hasCameraPermission(this)) {
      onResult(
        FaceCaptureResult(
          false,
          null,
          null,
          "Camera permission is required before face capture.",
        ),
      )
      return
    }

    pendingFaceCapture = onResult
    faceCaptureLauncher.launch(Intent(this, FaceCaptureActivity::class.java))
  }

  private fun handleFaceCaptureResult(result: ActivityResult) {
    val callback = pendingFaceCapture
    pendingFaceCapture = null
    TerminalKioskController.onResume(this)

    if (callback == null) {
      return
    }

    if (result.resultCode == Activity.RESULT_OK && result.data != null) {
      val path = result.data?.getStringExtra(FaceCaptureActivity.EXTRA_PATH)
      android.util.Log.i(
        FACE_SCAN_LOG_TAG,
        "SUCCESS: camera capture finished path=$path",
      )
      callback(
        FaceCaptureResult(
          success = true,
          path = path,
          capturedAt = result.data?.getStringExtra(FaceCaptureActivity.EXTRA_CAPTURED_AT),
          error = null,
        ),
      )
    } else {
      val error = result.data?.getStringExtra(FaceCaptureActivity.EXTRA_ERROR)
        ?: "Face capture was cancelled."
      android.util.Log.w(FACE_SCAN_LOG_TAG, "FAILED: camera capture — $error")
      callback(
        FaceCaptureResult(
          success = false,
          path = null,
          capturedAt = null,
          error = error,
        ),
      )
    }
  }

  @Deprecated("Back is disabled while the terminal is running in kiosk mode.")
  override fun onBackPressed() {
    // Swallow back press to prevent exiting kiosk mode.
  }

  override fun createReactActivityDelegate(): ReactActivityDelegate =
    DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

  companion object {
    private const val FACE_SCAN_LOG_TAG = "FaceScan"
    fun from(activity: Activity?): MainActivity? = activity as? MainActivity
  }
}
