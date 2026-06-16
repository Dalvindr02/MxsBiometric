package com.mxsbiometric.nativebridge

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.mxsbiometric.MainActivity
import com.mxsbiometric.kiosk.CameraPermissionHelper
import java.util.concurrent.atomic.AtomicBoolean

class FaceRecognitionModule(
  private val reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {
  private var capturePromise: Promise? = null

  override fun getName(): String = "FaceRecognitionModule"

  @ReactMethod
  fun initialize(promise: Promise) {
    CameraPermissionHelper.ensureCameraPermission(reactApplicationContext)
    promise.resolve(true)
  }

  @ReactMethod
  fun captureFace(promise: Promise) {
    if (!captureSessionOpen.compareAndSet(false, true)) {
      promise.reject("CAMERA_FAILURE", "A face capture is already running.")
      return
    }

    val mainActivity = MainActivity.from(reactContext.currentActivity)
    if (mainActivity == null) {
      captureSessionOpen.set(false)
      promise.reject("CAMERA_FAILURE", "No active activity is available for face capture.")
      return
    }
    if (capturePromise != null) {
      captureSessionOpen.set(false)
      promise.reject("CAMERA_FAILURE", "A face capture is already running.")
      return
    }

    capturePromise = promise
    mainActivity.runOnUiThread {
      try {
        mainActivity.launchFaceCapture { result ->
          val pending = capturePromise
          capturePromise = null
          captureSessionOpen.set(false)
          if (pending == null) return@launchFaceCapture

          if (result.success && !result.path.isNullOrBlank()) {
            val map = Arguments.createMap()
            map.putString("path", result.path)
            map.putString("capturedAt", result.capturedAt.orEmpty())
            pending.resolve(map)
          } else {
            pending.reject("CAMERA_FAILURE", result.error ?: "Face capture was cancelled.")
          }
        }
      } catch (error: Exception) {
        val pending = capturePromise
        capturePromise = null
        captureSessionOpen.set(false)
        pending?.reject("CAMERA_FAILURE", error.message ?: "Unable to launch face capture.", error)
      }
    }
  }

  @ReactMethod
  fun cancelCapture(promise: Promise) {
    val pending = capturePromise
    capturePromise = null
    captureSessionOpen.set(false)
    val currentActivity = reactContext.currentActivity
    if (currentActivity is FaceCaptureActivity) {
      currentActivity.cancelCapture()
    }
    promise.resolve(pending != null)
  }

  @ReactMethod
  fun generateEmbedding(photoPath: String, promise: Promise) {
    android.util.Log.w(TAG, "generateEmbedding is unavailable.")
    promise.reject(
      "FACE_RECOGNITION_UNAVAILABLE",
      "Local face embedding is unavailable. Face registration now uses Luxand API.",
    )
  }

  @ReactMethod
  fun detectFace(photoPath: String, promise: Promise) {
    android.util.Log.w(TAG, "detectFace is unavailable.")
    promise.reject(
      "FACE_RECOGNITION_UNAVAILABLE",
      "Local face detection is unavailable. Face registration now uses Luxand API.",
    )
  }

  @ReactMethod
  fun verifyFace(embedding: String, templates: ReadableArray, promise: Promise) {
    android.util.Log.w(TAG, "verifyFace is unavailable.")
    promise.reject(
      "FACE_RECOGNITION_UNAVAILABLE",
      "Local face matching is unavailable. Face registration now uses Luxand API.",
    )
  }

  @ReactMethod
  fun deleteTemplate(employeeId: Double, promise: Promise) {
    promise.resolve(true)
  }

  @ReactMethod
  fun syncTemplates(templates: ReadableArray, promise: Promise) {
    promise.resolve(true)
  }

  companion object {
    private const val TAG = "FaceScan"
    private val captureSessionOpen = AtomicBoolean(false)
  }
}
