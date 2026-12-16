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
    private var maxVideoBitrate: Int = 3800000
    private var currentVideoBitrate: Int = 3800000
    private var activeResLabel: String = "1080p"
    private var activeAudioLabel: String = "48kHz"
    private var overlayUpdateCount: Int = 0
    private var lastScoreSignature: String = ""
    private var lanternOn = false
    private var surfaceReady = false
    private var overlayVisible = true
    private var streamPaused = false
    private var previewStartedLandscape = false
    private var lastScoreArgs: Map<String, Any?> = emptyMap()

    init {
        rtmpCamera2 = RtmpCamera2(openGlView, this)
        openGlView.holder.addCallback(this)
        channel.setMethodCallHandler(this)
    }

    override fun getView(): View = openGlView

    override fun surfaceCreated(holder: SurfaceHolder) {
        surfaceReady = true
        if (openGlView.width > openGlView.height && openGlView.width > 0) {
            startLandscapePreview()
        }
    }

    override fun surfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {
        if (width >= height && !previewStartedLandscape) {
            startLandscapePreview()
        } else {
            try {
                if (imageFilter == null) attachScoreFilter()
                renderScoreBitmap()
            } catch (_: Exception) {
            }
        }
    }

    private fun startLandscapePreview() {
        try {
            if (rtmpCamera2.isOnPreview) rtmpCamera2.stopPreview()
            val rot = CameraHelper.getCameraOrientation(context)
            rtmpCamera2.startPreview(CameraHelper.Facing.BACK, 1280, 720, rot)
            previewStartedLandscape = true
            attachScoreFilter()
            renderScoreBitmap()
        } catch (_: Exception) {
        }
    }

    override fun surfaceDestroyed(holder: SurfaceHolder) {
        surfaceReady = false
        previewStartedLandscape = false
        try {
            if (rtmpCamera2.isStreaming) rtmpCamera2.stopStream()
            rtmpCamera2.stopPreview()
            BroadcastForegroundService.stop(context)
        } catch (_: Exception) {
        }
    }

    private fun attachScoreFilter() {
        try {
            val filter = ImageObjectFilterRender()
            filter.setScale(100f, 9f)
            filter.setPosition(TranslateTo.BOTTOM)
            rtmpCamera2.glInterface.setFilter(filter)
            imageFilter = filter
        } catch (_: Exception) {
        }
    }

    private fun renderScoreBitmap() {
        if (!surfaceReady) return
        if (!overlayVisible) {
            imageFilter?.setAlpha(0f)
            return
        }
        val roundName = (lastScoreArgs["round"] as? String)?.ifEmpty { "LIVE" } ?: "LIVE"
        val teams = (lastScoreArgs["teams"] as? String) ?: "TEAM A vs TEAM B"
        val score = (lastScoreArgs["score"] as? String) ?: "0/0"
        val overs = (lastScoreArgs["overs"] as? String) ?: "(0.0/10)"
        val crr = (lastScoreArgs["crr"] as? String) ?: "CRR 0.00"
        val proj = (lastScoreArgs["proj"] as? String) ?: ""
        val crease = (lastScoreArgs["crease"] as? String) ?: ""
        val flash = if (streamPaused) "STREAM PAUSED" else ((lastScoreArgs["flash"] as? String) ?: "")

        val sig = "$roundName|$teams|$score|$overs|$crr|$proj|$crease|$flash"
        if (sig == lastScoreSignature && imageFilter != null) return
        lastScoreSignature = sig

        val w = 1280
        val h = 92
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)

        val teamParts = teams.split(Regex("\\s+vs\\s+", RegexOption.IGNORE_CASE))
        val teamA = (teamParts.getOrNull(0) ?: "TEAM A").trim().take(12).uppercase()
        val teamB = (teamParts.getOrNull(1) ?: "TEAM B").trim().take(12).uppercase()

        // Main compact horizontal strip (white/light glass with emerald & gold accents)
        val stripBg = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(232, 248, 250, 252)
        }
        val stripRect = RectF(8f, 10f, (w - 8).toFloat(), (h - 10).toFloat())
        canvas.drawRoundRect(stripRect, 14f, 14f, stripBg)

        // Left Team A emerald tag
        val leftTagPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(16, 45, 36)
        }
        canvas.drawRoundRect(RectF(8f, 10f, 140f, (h - 10).toFloat()), 14f, 14f, leftTagPaint)
        val tagTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = 18f
            typeface = Typeface.DEFAULT_BOLD
            textAlign = Paint.Align.CENTER
        }
        canvas.drawText(teamA.take(8), 74f, 52f, tagTextPaint)

        // Right Team B gold/amber tag
        val rightTagPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(217, 119, 6)
        }
        canvas.drawRoundRect(RectF((w - 140).toFloat(), 10f, (w - 8).toFloat(), (h - 10).toFloat()), 14f, 14f, rightTagPaint)
        canvas.drawText(teamB.take(8), (w - 74).toFloat(), 52f, tagTextPaint)

        // Center Emerald Score Pill
        val centerBg = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(16, 45, 36)
        }
        val centerRect = RectF(460f, 6f, 820f, (h - 6).toFloat())
        canvas.drawRoundRect(centerRect, 14f, 14f, centerBg)

        val vsPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(244, 185, 66)
            textSize = 17f
            typeface = Typeface.DEFAULT_BOLD
            textAlign = Paint.Align.CENTER
        }
        canvas.drawText("${teamA.take(5)} v ${teamB.take(5)}", 640f, 28f, vsPaint)

        val scorePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = 30f
            typeface = Typeface.DEFAULT_BOLD
            textAlign = Paint.Align.CENTER
        }
        if (flash.isNotEmpty()) {
            val flashBg = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = when {
                    flash.contains("WICKET", ignoreCase = true) || flash.contains("HAT-TRICK", ignoreCase = true) -> Color.rgb(220, 38, 38)
                    flash.contains("SIX", ignoreCase = true) -> Color.rgb(217, 119, 6)
                    else -> Color.rgb(22, 163, 106)
                }
            }
            canvas.drawRoundRect(centerRect, 14f, 14f, flashBg)
            canvas.drawText(flash.uppercase().take(12), 640f, 58f, scorePaint)
        } else {
            canvas.drawText("$score  $overs", 640f, 64f, scorePaint)
        }

        // Left batters / crease text
        val darkTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(15, 23, 42)
            textSize = 18f
            typeface = Typeface.DEFAULT_BOLD
        }
        val subDarkPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(71, 85, 105)
            textSize = 16f
            typeface = Typeface.DEFAULT_BOLD
        }
        val creaseParts = crease.split("•").map { it.trim() }
        val battersLine = creaseParts.getOrNull(0)?.take(28) ?: roundName
        val bowlerLine = creaseParts.getOrNull(1)?.take(26) ?: crr
        canvas.drawText(battersLine, 154f, 40f, darkTextPaint)
        canvas.drawText("$crr${if (proj.isNotEmpty()) " • $proj" else ""}".take(30), 154f, 66f, subDarkPaint)

        // Right bowler & status
        canvas.drawText(bowlerLine, 836f, 40f, darkTextPaint)
        canvas.drawText(roundName.uppercase().take(22), 836f, 66f, subDarkPaint)

        // Create fresh filter & setFilter() so RootEncoder GL thread immediately binds the updated texture
        try {
            val nextFilter = ImageObjectFilterRender()
            nextFilter.setImage(bmp)
            nextFilter.setScale(100f, 9f)
            nextFilter.setPosition(TranslateTo.BOTTOM)
            rtmpCamera2.glInterface.setFilter(nextFilter)
            imageFilter = nextFilter
            overlayUpdateCount += 1
        } catch (_: Exception) {
            imageFilter?.setImage(bmp)
        }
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
                val safeW = if (width >= height) width else height
                val safeH = if (width >= height) height else width
                maxVideoBitrate = bitrate.coerceIn(1000000, 4500000)
                currentVideoBitrate = maxVideoBitrate
                var videoOk = rtmpCamera2.prepareVideo(safeW, safeH, 30, maxVideoBitrate, 0)
                activeResLabel = "${safeH}p"
                if (!videoOk && safeW > 1280) {
                    maxVideoBitrate = 2500000
                    currentVideoBitrate = 2500000
                    videoOk = rtmpCamera2.prepareVideo(1280, 720, 30, maxVideoBitrate, 0)
                    activeResLabel = "720p"
                }
                // 48kHz Stereo AAC-LC with fallback to 44.1kHz Mono; hardware AEC/NS disabled to avoid buffer drift
                var audioOk = rtmpCamera2.prepareAudio(128000, 48000, true, false, false)
                activeAudioLabel = "48kHz Stereo"
                if (!audioOk) {
                    audioOk = rtmpCamera2.prepareAudio(96000, 44100, false, false, false)
                    activeAudioLabel = "44.1kHz Mono"
                }
                if (videoOk && audioOk) {
                    val fullUrl = if (rtmpUrl.endsWith("/")) "$rtmpUrl$streamKey" else "$rtmpUrl/$streamKey"
                    BroadcastForegroundService.start(context, (lastScoreArgs["teams"] as? String) ?: "CricketMitra Live")
                    rtmpCamera2.startStream(fullUrl)
                    lastScoreSignature = ""
                    attachScoreFilter()
                    renderScoreBitmap()
                    result.success(mapOf("resolution" to activeResLabel, "audio" to activeAudioLabel))
                } else {
                    result.error("PREPARE_FAILED", "Could not prepare video/audio encoder", null)
                }
            }
            "pauseStream" -> {
                streamPaused = true
                try {
                    rtmpCamera2.disableAudio()
                    renderScoreBitmap()
                } catch (_: Exception) {
                }
                result.success(true)
            }
            "resumeStream" -> {
                streamPaused = false
                try {
                    rtmpCamera2.enableAudio()
                    renderScoreBitmap()
                } catch (_: Exception) {
                }
                result.success(true)
            }
            "stopStream" -> {
                try {
                    if (rtmpCamera2.isStreaming) rtmpCamera2.stopStream()
                    BroadcastForegroundService.stop(context)
                } catch (_: Exception) {
                }
                result.success(true)
            }
            "toggleLantern" -> {
                try {
                    lanternOn = !lanternOn
                    if (lanternOn) rtmpCamera2.enableLantern() else rtmpCamera2.disableLantern()
                    result.success(lanternOn)
                } catch (e: Exception) {
                    lanternOn = false
                    result.success(false)
                }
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
                mainHandler.post {
                    if (imageFilter == null) attachScoreFilter()
                    renderScoreBitmap()
                }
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

    override fun onNewBitrate(bitrate: Long) {
        try {
            if (!rtmpCamera2.isStreaming) return
            val target = if (bitrate < currentVideoBitrate) {
                (currentVideoBitrate * 0.85).toInt().coerceAtLeast(800000)
            } else {
                (currentVideoBitrate * 1.1).toInt().coerceAtMost(maxVideoBitrate)
            }
            if (target != currentVideoBitrate) {
                currentVideoBitrate = target
                rtmpCamera2.setVideoBitrateOnFly(target)
            }
            mainHandler.post {
                channel.invokeMethod("onStreamTelemetry", mapOf(
                    "bitrateKbps" to (currentVideoBitrate / 1000),
                    "resolution" to activeResLabel,
                    "audio" to activeAudioLabel,
                    "overlayUpdates" to overlayUpdateCount,
                ))
            }
        } catch (_: Exception) {
        }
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
