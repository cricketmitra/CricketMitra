package `in`.cricketmitra.app

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.os.Handler
import android.os.Looper
import android.view.SurfaceHolder
import android.view.View
import com.pedro.common.ConnectChecker
import com.pedro.encoder.input.gl.render.filters.`object`.ImageObjectFilterRender
import com.pedro.encoder.input.video.CameraHelper
import com.pedro.encoder.utils.gl.TranslateTo
import com.pedro.library.rtmp.RtmpCamera2
import com.pedro.library.view.OpenGlView
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import io.flutter.plugin.common.StandardMessageCodec
import io.flutter.plugin.platform.PlatformView
import io.flutter.plugin.platform.PlatformViewFactory

class BurnInCameraViewFactory(private val messenger: BinaryMessenger) :
    PlatformViewFactory(StandardMessageCodec.INSTANCE) {
    override fun create(context: Context, viewId: Int, args: Any?): PlatformView {
        return BurnInCameraView(context, messenger)
    }
}

class BurnInCameraView(
    private val context: Context,
    messenger: BinaryMessenger
) : PlatformView, MethodChannel.MethodCallHandler, ConnectChecker, SurfaceHolder.Callback {

    private val openGlView: OpenGlView = OpenGlView(context)
    private val rtmpCamera2: RtmpCamera2
    private val channel: MethodChannel = MethodChannel(messenger, "in.cricketmitra.app/burnin_camera")
    private val mainHandler = Handler(Looper.getMainLooper())
    private var imageFilter: ImageObjectFilterRender? = null
    private var surfaceReady = false
    private var overlayVisible = true
    private var lastScoreArgs: Map<String, Any?> = emptyMap()

    init {
        rtmpCamera2 = RtmpCamera2(openGlView, this)
        openGlView.holder.addCallback(this)
        channel.setMethodCallHandler(this)
    }

    override fun getView(): View = openGlView

    override fun surfaceCreated(holder: SurfaceHolder) {
        surfaceReady = true
        try {
            rtmpCamera2.startPreview(CameraHelper.Facing.BACK, 1280, 720)
            attachScoreFilter()
            renderScoreBitmap()
        } catch (_: Exception) {
        }
    }

    override fun surfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {
        // Preview handled by OpenGlView
    }

    override fun surfaceDestroyed(holder: SurfaceHolder) {
        surfaceReady = false
        try {
            if (rtmpCamera2.isStreaming) rtmpCamera2.stopStream()
            rtmpCamera2.stopPreview()
        } catch (_: Exception) {
        }
    }

    private fun attachScoreFilter() {
        try {
            val filter = ImageObjectFilterRender()
            filter.setScale(76f, 16f)
            filter.setPosition(TranslateTo.BOTTOM)
            rtmpCamera2.glInterface.setFilter(filter)
            imageFilter = filter
        } catch (_: Exception) {
        }
    }

    private fun renderScoreBitmap() {
        val filter = imageFilter ?: return
        if (!overlayVisible) {
            filter.setAlpha(0f)
            return
        }
        filter.setAlpha(1f)
        val w = 960
        val h = 160
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)

        val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(130, 8, 22, 16) // Transparent dark emerald glass
        }
        val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = 3f
            color = Color.argb(135, 255, 255, 255)
        }
        val rect = RectF(6f, 6f, (w - 6).toFloat(), (h - 6).toFloat())
        canvas.drawRoundRect(rect, 22f, 22f, bgPaint)
        canvas.drawRoundRect(rect, 22f, 22f, borderPaint)

        val roundName = (lastScoreArgs["round"] as? String)?.ifEmpty { "LIVE" } ?: "LIVE"
        val teams = (lastScoreArgs["teams"] as? String) ?: "CricketMitra Live"
        val score = (lastScoreArgs["score"] as? String) ?: "0/0"
        val overs = (lastScoreArgs["overs"] as? String) ?: "(0.0/10 ov)"
        val crr = (lastScoreArgs["crr"] as? String) ?: "CRR 0.00"
        val proj = (lastScoreArgs["proj"] as? String) ?: ""
        val crease = (lastScoreArgs["crease"] as? String) ?: ""

        // Gold badge
        val badgePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(245, 158, 11)
        }
        val badgeRect = RectF(26f, 20f, 160f, 52f)
        canvas.drawRoundRect(badgeRect, 10f, 10f, badgePaint)

        val badgeTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.BLACK
            textSize = 20f
            typeface = Typeface.DEFAULT_BOLD
            textAlign = Paint.Align.CENTER
        }
        canvas.drawText(roundName.uppercase().take(10), 93f, 43f, badgeTextPaint)

        val teamsPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = 24f
            typeface = Typeface.DEFAULT_BOLD
        }
        canvas.drawText(teams.take(44), 178f, 44f, teamsPaint)

        val scorePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = 46f
            typeface = Typeface.DEFAULT_BOLD
        }
        canvas.drawText(score, 26f, 104f, scorePaint)

        val oversPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(230, 226, 232, 240)
            textSize = 26f
            typeface = Typeface.DEFAULT_BOLD
        }
        val scoreWidth = scorePaint.measureText(score)
        canvas.drawText(overs, 38f + scoreWidth, 102f, oversPaint)

        val crrPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(110, 231, 183)
            textSize = 24f
            typeface = Typeface.DEFAULT_BOLD
        }
        val oversWidth = oversPaint.measureText(overs)
        canvas.drawText(crr, 56f + scoreWidth + oversWidth, 102f, crrPaint)

        if (proj.isNotEmpty()) {
            val projPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.rgb(253, 230, 138)
                textSize = 24f
                typeface = Typeface.DEFAULT_BOLD
            }
            val crrWidth = crrPaint.measureText(crr)
            canvas.drawText(proj, 74f + scoreWidth + oversWidth + crrWidth, 102f, projPaint)
        }

        val creasePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(235, 255, 255, 255)
            textSize = 21f
        }
        canvas.drawText(crease.take(72), 26f, 140f, creasePaint)

        filter.setImage(bmp)
    }

    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "startStream" -> {
                val rtmpUrl = call.argument<String>("rtmpUrl") ?: ""
                val streamKey = call.argument<String>("streamKey") ?: ""
                val width = call.argument<Int>("width") ?: 1280
                val height = call.argument<Int>("height") ?: 720
                val bitrate = call.argument<Int>("bitrate") ?: 2800000
                val rotation = call.argument<Int>("rotation") ?: 0
                if (rtmpUrl.isEmpty() || streamKey.isEmpty()) {
                    result.error("INVALID_ARGS", "Missing RTMP URL or Stream Key", null)
                    return
                }
                val videoOk = rtmpCamera2.prepareVideo(width, height, 30, bitrate, rotation)
                val audioOk = rtmpCamera2.prepareAudio(128000, 44100, true, true, true)
                if (videoOk && audioOk) {
                    val fullUrl = if (rtmpUrl.endsWith("/")) "$rtmpUrl$streamKey" else "$rtmpUrl/$streamKey"
                    rtmpCamera2.startStream(fullUrl)
                    result.success(true)
                } else {
                    result.error("PREPARE_FAILED", "Could not prepare video/audio encoder", null)
                }
            }
            "stopStream" -> {
                try {
                    if (rtmpCamera2.isStreaming) rtmpCamera2.stopStream()
                } catch (_: Exception) {
                }
                result.success(true)
            }
            "switchCamera" -> {
                try {
                    rtmpCamera2.switchCamera()
                    result.success(true)
                } catch (e: Exception) {
                    result.error("SWITCH_FAILED", e.message, null)
                }
            }
            "setMuted" -> {
                val muted = call.argument<Boolean>("muted") ?: false
                if (muted) rtmpCamera2.disableAudio() else rtmpCamera2.enableAudio()
                result.success(true)
            }
            "updateScoreboard" -> {
                @Suppress("UNCHECKED_CAST")
                val args = call.arguments as? Map<String, Any?> ?: emptyMap()
                lastScoreArgs = args
                renderScoreBitmap()
                result.success(true)
            }
            "setOverlayVisible" -> {
                overlayVisible = call.argument<Boolean>("visible") ?: true
                renderScoreBitmap()
                result.success(true)
            }
            else -> result.notImplemented()
        }
    }

    override fun onConnectionStarted(url: String) {}

    override fun onConnectionSuccess() {
        mainHandler.post { channel.invokeMethod("onConnectionSuccess", null) }
    }

    override fun onConnectionFailed(reason: String) {
        mainHandler.post {
            try {
                if (rtmpCamera2.isStreaming) rtmpCamera2.stopStream()
            } catch (_: Exception) {
            }
            channel.invokeMethod("onConnectionFailed", mapOf("reason" to reason))
        }
    }

    override fun onDisconnect() {
        mainHandler.post { channel.invokeMethod("onDisconnection", null) }
    }

    override fun onAuthError() {
        onConnectionFailed("YouTube RTMP authentication error")
    }

    override fun onAuthSuccess() {}

    override fun dispose() {
        channel.setMethodCallHandler(null)
        try {
            if (rtmpCamera2.isStreaming) rtmpCamera2.stopStream()
            if (surfaceReady) rtmpCamera2.stopPreview()
        } catch (_: Exception) {
        }
    }
}
