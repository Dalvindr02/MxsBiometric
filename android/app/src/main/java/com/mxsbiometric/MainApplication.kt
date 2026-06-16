package com.mxsbiometric

import android.app.Application
import android.os.Handler
import android.os.Looper
import android.widget.Toast
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.mxsbiometric.kiosk.TerminalKioskController
import com.mxsbiometric.nativebridge.TerminalNativePackage
import com.mxsbiometric.sync.TerminalSyncScheduler

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          add(TerminalNativePackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()

    val defaultExceptionHandler = Thread.getDefaultUncaughtExceptionHandler()
    Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
      Handler(Looper.getMainLooper()).post {
        Toast.makeText(
          applicationContext,
          "Unexpected error: ${throwable.message ?: "unknown"}",
          Toast.LENGTH_LONG,
        ).show()
      }
      defaultExceptionHandler?.uncaughtException(thread, throwable)
    }

    TerminalKioskController.configureDeviceOwnerPolicies(this)
    loadReactNative(this)
    TerminalSyncScheduler.schedule(this)
  }
}
