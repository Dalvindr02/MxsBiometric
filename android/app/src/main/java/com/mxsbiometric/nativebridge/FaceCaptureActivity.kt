package com.mxsbiometric.nativebridge

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.RectF
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.AttributeSet
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import com.mxsbiometric.kiosk.CameraPermissionHelper
import com.mxsbiometric.kiosk.TerminalKioskController
import java.io.File
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

class FaceOverlayView @JvmOverloads constructor(
  context: Context,
  attrs: AttributeSet? = null,
  defStyleAttr: Int = 0
) : View(context, attrs, defStyleAttr) {

  private val backgroundPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    color = Color.parseColor("#D90B1220") // 85% transparent dark blue theme background
    style = Paint.Style.FILL
  }

  private val clearPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    xfermode = PorterDuffXfermode(PorterDuff.Mode.CLEAR)
  }

  private val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    color = Color.parseColor("#0891B2") // cyan border
    style = Paint.Style.STROKE
    strokeWidth = 8f
  }

  private val scanPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    color = Color.parseColor("#22D3EE") // cyan scan line
    style = Paint.Style.STROKE
    strokeWidth = 5f
  }

  private val ovalRect = RectF()
  private var scanLineY = 0f
  private var scanDirection = 1
  private val scanSpeed = 8f

  enum class Status {
    SCANNING,
    SUCCESS,
    FAILURE
  }

  private var status = Status.SCANNING

  init {
    setWillNotDraw(false)
  }

  fun setStatus(newStatus: Status) {
    status = newStatus
    when (newStatus) {
      Status.SCANNING -> {
        borderPaint.color = Color.parseColor("#0891B2") // Cyan
        scanPaint.color = Color.parseColor("#22D3EE")
      }
      Status.SUCCESS -> {
        borderPaint.color = Color.parseColor("#22C55E") // Green
        scanPaint.color = Color.parseColor("#22C55E")
      }
      Status.FAILURE -> {
        borderPaint.color = Color.parseColor("#EF4444") // Red
        scanPaint.color = Color.parseColor("#EF4444")
      }
    }
    invalidate()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)

    val layerId = canvas.saveLayer(0f, 0f, width.toFloat(), height.toFloat(), null)
    canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), backgroundPaint)

    // Guide oval calculations - responsive sizing
    val ovalWidth = width * 0.65f
    val ovalHeight = ovalWidth * 1.35f
    val left = (width - ovalWidth) / 2f
    val top = (height - ovalHeight) / 2.3f
    ovalRect.set(left, top, left + ovalWidth, top + ovalHeight)

    canvas.drawOval(ovalRect, clearPaint)
    canvas.restoreToCount(layerId)

    canvas.drawOval(ovalRect, borderPaint)

    if (status == Status.SCANNING) {
      if (scanLineY < ovalRect.top || scanLineY > ovalRect.bottom) {
        scanLineY = ovalRect.top
      }

      scanLineY += scanDirection * scanSpeed
      if (scanLineY > ovalRect.bottom) {
        scanLineY = ovalRect.bottom
        scanDirection = -1
      } else if (scanLineY < ovalRect.top) {
        scanLineY = ovalRect.top
        scanDirection = 1
      }

      canvas.save()
      val clipPath = Path().apply {
        addOval(ovalRect, Path.Direction.CW)
      }
      canvas.clipPath(clipPath)
      canvas.drawLine(ovalRect.left, scanLineY, ovalRect.right, scanLineY, scanPaint)
      canvas.restore()

      postInvalidateDelayed(16)
    }
  }
}

class FaceCaptureActivity : AppCompatActivity() {
  private var previewView: PreviewView? = null
  private var overlayView: FaceOverlayView? = null
  private var instructionText: TextView? = null
  private var statusText: TextView? = null
  private var captureButton: View? = null
  private var cancelButton: View? = null

  private var imageCapture: ImageCapture? = null
  private var cameraProvider: ProcessCameraProvider? = null
  private val destroyed = AtomicBoolean(false)
  private val captureState = AtomicReference(CaptureState.SCANNING)
  private val cameraBound = AtomicBoolean(false)

  private val mainHandler = Handler(Looper.getMainLooper())
  private var countdownSeconds = 2
  private var countdownRunnable: Runnable? = null

  private enum class CaptureState {
    SCANNING,
    CAPTURING,
    FINISHED,
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    if (!CameraPermissionHelper.hasCameraPermission(this)) {
      finishWithError("Camera permission is required. Grant it from device settings.")
      return
    }

    try {
      setupProgrammaticUI()

      TerminalKioskController.enterLockTask(this)
      window.decorView.post {
        TerminalKioskController.applySystemUiWhenReady(this)
      }
      startCamera()
    } catch (error: Exception) {
      android.util.Log.e(TAG, "Failed to initialize native face capture UI", error)
      finishWithError("Unable to open face camera: ${error.message ?: "unknown error"}")
    }
  }

  private fun setupProgrammaticUI() {
    val root = FrameLayout(this).apply {
      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.MATCH_PARENT
      )
      setBackgroundColor(Color.BLACK)
    }

    // 1. Preview View
    previewView = PreviewView(this).apply {
      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.MATCH_PARENT
      )
      implementationMode = PreviewView.ImplementationMode.COMPATIBLE
    }
    root.addView(previewView)

    // 2. Face Overlay View
    overlayView = FaceOverlayView(this).apply {
      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.MATCH_PARENT
      )
    }
    root.addView(overlayView)

    // 3. Top Instruction Text
    instructionText = TextView(this).apply {
      text = "Align Face Inside Guide"
      setTextColor(Color.parseColor("#F8FAFC"))
      textSize = 20f
      gravity = Gravity.CENTER
      paint.isFakeBoldText = true
      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        topMargin = dpToPx(50f).toInt()
        gravity = Gravity.TOP
      }
    }
    root.addView(instructionText)

    // 4. Status Text Pill
    statusText = TextView(this).apply {
      text = "Starting camera…"
      setTextColor(Color.parseColor("#BAE6FD"))
      textSize = 16f
      gravity = Gravity.CENTER
      setPadding(dpToPx(20f).toInt(), dpToPx(10f).toInt(), dpToPx(20f).toInt(), dpToPx(10f).toInt())
      
      val bg = GradientDrawable().apply {
        setColor(Color.parseColor("#CC1E293B")) // 80% opacity slate-800
        cornerRadius = dpToPx(20f)
        setStroke(2, Color.parseColor("#475569"))
      }
      background = bg

      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.WRAP_CONTENT,
        FrameLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
        bottomMargin = dpToPx(140f).toInt()
      }
    }
    root.addView(statusText)

    // 5. Bottom Buttons Bar
    val buttonBar = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER
      layoutParams = FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        gravity = Gravity.BOTTOM
        bottomMargin = dpToPx(30f).toInt()
      }
    }

    // Cancel Button
    val cancel = TextView(this).apply {
      text = "CANCEL"
      setTextColor(Color.WHITE)
      textSize = 14f
      gravity = Gravity.CENTER
      paint.isFakeBoldText = true
      setPadding(dpToPx(24f).toInt(), dpToPx(12f).toInt(), dpToPx(24f).toInt(), dpToPx(12f).toInt())
      background = createCancelButtonBackground()
      isClickable = true
      isFocusable = true
      
      layoutParams = LinearLayout.LayoutParams(
        dpToPx(120f).toInt(),
        dpToPx(48f).toInt()
      ).apply {
        marginEnd = dpToPx(30f).toInt()
      }
      setOnClickListener {
        finishWithError("Face capture was cancelled.")
      }
    }
    cancelButton = cancel
    buttonBar.addView(cancel)

    // Capture Button View
    val capture = View(this).apply {
      background = createCaptureButtonBackground()
      isClickable = true
      isFocusable = true
      
      layoutParams = LinearLayout.LayoutParams(
        dpToPx(76f).toInt(),
        dpToPx(76f).toInt()
      )
      setOnClickListener {
        triggerCapture()
      }
    }
    captureButton = capture
    buttonBar.addView(capture)

    root.addView(buttonBar)
    setContentView(root)
  }

  private fun dpToPx(dp: Float): Float {
    return TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_DIP,
      dp,
      resources.displayMetrics
    )
  }

  private fun createCancelButtonBackground(): android.graphics.drawable.Drawable {
    val defaultDrawable = GradientDrawable().apply {
      setColor(Color.parseColor("#1E293B")) // Slate 800
      setStroke(2, Color.parseColor("#334155")) // Slate 700
      cornerRadius = dpToPx(8f)
    }
    
    val pressedDrawable = GradientDrawable().apply {
      setColor(Color.parseColor("#334155")) // Slate 700
      setStroke(2, Color.parseColor("#475569")) // Slate 600
      cornerRadius = dpToPx(8f)
    }
    
    return RippleDrawable(
      ColorStateList.valueOf(Color.parseColor("#475569")),
      defaultDrawable,
      pressedDrawable
    )
  }

  private fun createCaptureButtonBackground(): android.graphics.drawable.Drawable {
    val defaultDrawable = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(Color.parseColor("#F8FAFC")) // White
      setStroke(6, Color.parseColor("#0891B2")) // Cyan border
    }
    
    val pressedDrawable = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(Color.parseColor("#0891B2")) // Cyan
      setStroke(6, Color.parseColor("#0E7490")) // Darker cyan border
    }
    
    return RippleDrawable(
      ColorStateList.valueOf(Color.parseColor("#22D3EE")),
      defaultDrawable,
      pressedDrawable
    )
  }

  override fun onResume() {
    super.onResume()
    TerminalKioskController.enterLockTask(this)
    TerminalKioskController.applySystemUiWhenReady(this)
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) {
      TerminalKioskController.enterLockTask(this)
    }
  }

  @Deprecated("Back is disabled during face capture in kiosk mode.")
  override fun onBackPressed() {
    finishWithError("Face capture was cancelled.")
  }

  private fun startCamera() {
    val providerFuture = ProcessCameraProvider.getInstance(this)
    providerFuture.addListener({
      if (destroyed.get()) {
        return@addListener
      }

      val provider = try {
        providerFuture.get()
      } catch (error: Exception) {
        finishWithError("Unable to start camera: ${error.message ?: "unknown error"}")
        return@addListener
      }

      cameraProvider = provider
      bindCameraUseCases()
    }, ContextCompat.getMainExecutor(this))
  }

  private fun bindCameraUseCases() {
    val provider = cameraProvider ?: return
    val preview = previewView ?: return
    if (destroyed.get() || captureState.get() != CaptureState.SCANNING || cameraBound.get()) {
      return
    }

    val cameraSelector = when {
      provider.hasCamera(CameraSelector.DEFAULT_FRONT_CAMERA) ->
        CameraSelector.DEFAULT_FRONT_CAMERA
      provider.hasCamera(CameraSelector.DEFAULT_BACK_CAMERA) ->
        CameraSelector.DEFAULT_BACK_CAMERA
      else -> {
        finishWithError("No camera is available on this device.")
        return
      }
    }

    val previewUseCase = Preview.Builder().build().also {
      it.setSurfaceProvider(preview.surfaceProvider)
    }

    imageCapture = ImageCapture.Builder()
      .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
      .build()

    try {
      provider.unbindAll()
      provider.bindToLifecycle(this, cameraSelector, previewUseCase, imageCapture)
      cameraBound.set(true)
      
      android.util.Log.i(TAG, "SUCCESS: Camera opened and bound successfully")
      startCountdown()
    } catch (error: Exception) {
      cameraBound.set(false)
      android.util.Log.e(TAG, "Failed to bind camera use cases", error)
      finishWithError("Failed to bind camera: ${error.message ?: "unknown error"}")
    }
  }

  private fun startCountdown() {
    cancelCountdown()
    countdownSeconds = 2
    updateStatusText("Hold still, capturing in ${countdownSeconds}s…")
    
    countdownRunnable = object : Runnable {
      override fun run() {
        countdownSeconds--
        if (countdownSeconds > 0) {
          updateStatusText("Hold still, capturing in ${countdownSeconds}s…")
          mainHandler.postDelayed(this, 1000)
        } else {
          updateStatusText("Capturing…")
          triggerCapture()
        }
      }
    }
    mainHandler.postDelayed(countdownRunnable!!, 1000)
  }

  private fun cancelCountdown() {
    countdownRunnable?.let { mainHandler.removeCallbacks(it) }
    countdownRunnable = null
  }

  private fun triggerCapture() {
    if (!captureState.compareAndSet(CaptureState.SCANNING, CaptureState.CAPTURING)) {
      return
    }
    cancelCountdown()
    runOnUiThread {
      updateStatusText("Capturing…")
      captureButton?.isEnabled = false
      cancelButton?.isEnabled = false
      capturePhoto()
    }
  }

  private fun capturePhoto() {
    val capture = imageCapture
    if (capture == null) {
      captureState.set(CaptureState.SCANNING)
      captureButton?.isEnabled = true
      cancelButton?.isEnabled = true
      finishWithError("Camera is not ready.")
      return
    }

    val directory = File(filesDir, "face-captures").apply { mkdirs() }
    val file = File(directory, "face_${System.currentTimeMillis()}.jpg")
    val output = ImageCapture.OutputFileOptions.Builder(file).build()
    capture.takePicture(
      output,
      ContextCompat.getMainExecutor(this),
      object : ImageCapture.OnImageSavedCallback {
        override fun onImageSaved(outputFileResults: ImageCapture.OutputFileResults) {
          if (destroyed.get()) {
            runCatching { file.delete() }
            return
          }
          
          android.util.Log.i(TAG, "SUCCESS: Face photo captured and saved at path ${file.absolutePath}")
          
          // Stop camera stream immediately to avoid processing conflicts
          releaseCamera()
          
          finishWithCapturedPhoto(file)
        }

        override fun onError(exception: ImageCaptureException) {
          android.util.Log.e(TAG, "Image capture failed", exception)
          
          if (destroyed.get()) {
            finishWithError(exception.message ?: "Unable to capture face image.")
            return
          }
          
          runOnUiThread {
            overlayView?.setStatus(FaceOverlayView.Status.FAILURE)
            updateStatusText("✕ Capture failed. Retrying…")
            
            mainHandler.postDelayed({
              restartScanning()
            }, 2000)
          }
        }
      },
    )
  }

  private fun finishWithCapturedPhoto(file: File) {
    if (destroyed.get()) {
      runCatching { file.delete() }
      return
    }

    captureState.set(CaptureState.FINISHED)
    android.util.Log.i(TAG, "SUCCESS: Face image captured successfully")

    runOnUiThread {
      overlayView?.setStatus(FaceOverlayView.Status.SUCCESS)
      updateStatusText("Face image captured")

      mainHandler.postDelayed({
        setResult(
          Activity.RESULT_OK,
          Intent()
            .putExtra(EXTRA_PATH, file.absolutePath)
            .putExtra(EXTRA_CAPTURED_AT, System.currentTimeMillis().toString()),
        )
        finish()
      }, 500)
    }
  }

  private fun restartScanning() {
    if (!destroyed.get()) {
      captureState.set(CaptureState.SCANNING)
      // Reset cameraBound so bindCameraUseCases will actually rebind
      cameraBound.set(false)
      runOnUiThread {
        overlayView?.setStatus(FaceOverlayView.Status.SCANNING)
        captureButton?.isEnabled = true
        cancelButton?.isEnabled = true
        startCamera()
      }
    }
  }

  private fun releaseCamera() {
    if (!cameraBound.getAndSet(false)) {
      return
    }
    runCatching { cameraProvider?.unbindAll() }
  }

  private fun updateStatusText(message: String) {
    if (destroyed.get()) {
      return
    }
    runOnUiThread {
      if (!isFinishing) {
        statusText?.text = message
      }
    }
  }

  private fun finishWithError(message: String) {
    android.util.Log.e(TAG, "Error: $message")
    if (destroyed.getAndSet(true)) {
      return
    }
    cancelCountdown()
    captureState.set(CaptureState.FINISHED)
    releaseCamera()
    runOnUiThread {
      if (!isFinishing) {
        setResult(Activity.RESULT_CANCELED, Intent().putExtra(EXTRA_ERROR, message))
        finish()
      }
    }
  }

  fun cancelCapture() {
    finishWithError("Face capture was cancelled.")
  }

  override fun onDestroy() {
    destroyed.set(true)
    cancelCountdown()
    captureState.set(CaptureState.FINISHED)
    releaseCamera()
    super.onDestroy()
  }

  companion object {
    private const val TAG = "FaceCaptureActivity"
    const val EXTRA_PATH = "path"
    const val EXTRA_CAPTURED_AT = "capturedAt"
    const val EXTRA_ERROR = "error"
  }
}
