package com.mxsbiometric.nativebridge

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity

class FingerprintModule(
  private val reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {
  override fun getName(): String = "FingerprintModule"

  @ReactMethod
  fun initialize(promise: Promise) {
    promise.resolve(true)
  }

  @ReactMethod
  fun enrollFingerprint(employeeId: Double, fingerType: String, promise: Promise) {
    authenticate(
      title = "Enroll fingerprint",
      subtitle = "Authenticate once to bind this employee to local device biometrics.",
      promise = promise,
    ) {
      val result = Arguments.createMap()
      result.putInt("employeeId", employeeId.toInt())
      result.putString("fingerType", fingerType)
      result.putString("templateData", "android-biometric:${reactContext.packageName}:${employeeId.toInt()}:$fingerType")
      result.putString("templateVersion", "android-biometric-v1")
      result.putDouble("quality", 1.0)
      promise.resolve(result)
    }
  }

  @ReactMethod
  fun verifyFingerprint(templates: ReadableArray, promise: Promise) {
    if (templates.size() == 0) {
      promise.resolve(null)
      return
    }
    authenticate(
      title = "Verify fingerprint",
      subtitle = "Use device biometrics to verify attendance.",
      promise = promise,
    ) {
      val row = templates.getMap(0)
      if (row == null) {
        promise.resolve(null)
        return@authenticate
      }
      val result = Arguments.createMap()
      result.putInt("employeeId", row.getDouble("employeeId").toInt())
      result.putDouble("score", 1.0)
      result.putString("verificationType", "FINGERPRINT")
      promise.resolve(result)
    }
  }

  @ReactMethod
  fun deleteTemplate(employeeId: Double, fingerType: String, promise: Promise) {
    promise.resolve(true)
  }

  @ReactMethod
  fun syncTemplates(templates: ReadableArray, promise: Promise) {
    promise.resolve(true)
  }

  private fun authenticate(
    title: String,
    subtitle: String,
    promise: Promise,
    onSuccess: () -> Unit,
  ) {
    val biometricManager = BiometricManager.from(reactContext)
    val authenticators = BiometricManager.Authenticators.BIOMETRIC_STRONG
    if (biometricManager.canAuthenticate(authenticators) != BiometricManager.BIOMETRIC_SUCCESS) {
      promise.reject(
        "SCANNER_DISCONNECTED",
        "Device biometric authentication is unavailable or not enrolled."
      )
      return
    }

    val activity = reactContext.currentActivity as? FragmentActivity
    if (activity == null) {
      promise.reject("SCANNER_DISCONNECTED", "No active activity is available for biometric prompt.")
      return
    }

    val executor = ContextCompat.getMainExecutor(reactContext)
    activity.runOnUiThread {
      val prompt = BiometricPrompt(
        activity,
        executor,
        object : BiometricPrompt.AuthenticationCallback() {
          override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
            onSuccess()
          }

          override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
            promise.reject("AUTHENTICATION_FAILURE", errString.toString())
          }

          override fun onAuthenticationFailed() {
          }
        }
      )
      val promptInfo = BiometricPrompt.PromptInfo.Builder()
        .setTitle(title)
        .setSubtitle(subtitle)
        .setAllowedAuthenticators(authenticators)
        .setNegativeButtonText("Cancel")
        .build()
      prompt.authenticate(promptInfo)
    }
  }
}
