package com.mxsbiometric.nativebridge

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager
import com.mxsbiometric.kiosk.DeviceAdminModule
import com.mxsbiometric.kiosk.KioskModule

class TerminalNativePackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(
      FingerprintModule(reactContext),
      FaceRecognitionModule(reactContext),
      KioskModule(reactContext),
      DeviceAdminModule(reactContext)
    )

  override fun createViewManagers(
    reactContext: ReactApplicationContext
  ): List<ViewManager<*, *>> = emptyList()
}
