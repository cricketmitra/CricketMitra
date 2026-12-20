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
    private var previousBitmap: Bitmap? = null
    private var lanternOn = false
    private var surfaceReady = false
    private var overlayVisible = true
    private var streamPaused = false
    private var previewStarted = false
    private var isPortraitMode = false
    private var currentFacing: CameraHelper.Facing = CameraHelper.Facing.BACK
    private var lastScoreArgs: Map<String, Any?> = emptyMap()

    init {
        rtmpCamera2 = RtmpCamera2(openGlView, this)
        openGlView.holder.addCallback(this)
        channel.setMethodCallHandler(this)
    }

    override fun getView(): View = openGlView

    override fun surfaceCreated(holder: SurfaceHolder) {
        surfaceReady = true
        if (openGlView.width > 0 && openGlView.height > 0) {
            isPortraitMode = openGlView.height > openGlView.width
            startCameraPreview()
        }
    }

    override fun surfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {
        if (width <= 0 || height <= 0) return
        val nextPortrait = height > width
        if (!previewStarted || nextPortrait != isPortraitMode) {
            isPortraitMode = nextPortrait
            startCameraPreview()
        } else {
            try {
                if (imageFilter == null) attachScoreFilter()
                renderScoreBitmap()
            } catch (_: Exception) {
            }
        }
    }

    private fun computePreviewRotation(): Int {
        val sensorRot = CameraHelper.getCameraOrientation(context)
        return if (isPortraitMode) {
            if (sensorRot == 270) 270 else 90
        } else {
            if (sensorRot == 180) 180 else 0
        }
    }

    private fun startCameraPreview() {
        try {
            if (rtmpCamera2.isStreaming) return
            if (rtmpCamera2.isOnPreview) rtmpCamera2.stopPreview()
            // CRITICAL: RootEncoder Camera2 ALWAYS expects landscape sensor dimensions (1280x720)
            // and applies rotation internally. Passing (720, 1280) with rotation=90 double-swaps
            // the feed sideways and produces huge black bars in both portrait and landscape.
            val rot = computePreviewRotation()
            rtmpCamera2.startPreview(currentFacing, 1280, 720, rot)
            previewStarted = true
            lastScoreSignature = ""
            attachScoreFilter()
            renderScoreBitmap()
        } catch (_: Exception) {
        }
    }

    override fun surfaceDestroyed(holder: SurfaceHolder) {
        surfaceReady = false
        previewStarted = false
        try {
            if (rtmpCamera2.isStreaming) rtmpCamera2.stopStream()
            rtmpCamera2.stopPreview()
            BroadcastForegroundService.stop(context)
        } catch (_: Exception) {
        }
    }

    private fun overlayScaleHeight(): Float = if (isPortraitMode) 11.5f else 10f

    private fun attachScoreFilter() {
        try {
            val filter = ImageObjectFilterRender()
            filter.setScale(100f, overlayScaleHeight())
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
        val chase = (lastScoreArgs["chase"] as? String) ?: ""
        val recentBalls = (lastScoreArgs["recentBalls"] as? String) ?: ""
        val crease = (lastScoreArgs["crease"] as? String) ?: ""
        val matchResult = (lastScoreArgs["result"] as? String) ?: ""
        val toss = (lastScoreArgs["toss"] as? String) ?: ""
        val flash = if (streamPaused) {
            "STREAM PAUSED"
        } else if (matchResult.isNotEmpty()) {
            matchResult
        } else {
            (lastScoreArgs["flash"] as? String) ?: ""
        }

        val sig = "$isPortraitMode|$roundName|$teams|$score|$overs|$crr|$proj|$chase|$recentBalls|$crease|$toss|$flash|$overlayVisible"
        if (sig == lastScoreSignature && imageFilter != null) {
            imageFilter?.setAlpha(1f)
            return
        }
        lastScoreSignature = sig

        val teamParts = teams.split(Regex("\\s+vs\\s+", RegexOption.IGNORE_CASE))
        val teamA = (teamParts.getOrNull(0) ?: "TEAM A").trim().take(12).uppercase()
        val teamB = (teamParts.getOrNull(1) ?: "TEAM B").trim().take(12).uppercase()
        val creaseParts = crease.split("|").map { it.trim() }
        val battersLine = creaseParts.getOrNull(0)?.take(30) ?: roundName
        val bowlerLine = creaseParts.getOrNull(1)?.take(28) ?: crr

        val bmp: Bitmap
        if (isPortraitMode) {
            // Portrait 9:16 native stacked card (720x168) — never stretched or sideways
            val w = 720
            val h = 168
            bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bmp)
            val bg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(238, 16, 45, 36) }
            canvas.drawRoundRect(RectF(8f, 6f, (w - 8).toFloat(), (h - 6).toFloat()), 16f, 16f, bg)

            val goldBar = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(244, 185, 66) }
            canvas.drawRoundRect(RectF(8f, 6f, (w - 8).toFloat(), 14f), 8f, 8f, goldBar)

            val headerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.rgb(244, 185, 66)
                textSize = 18f
                typeface = Typeface.DEFAULT_BOLD
            }
            val rightHeader = Paint(headerPaint).apply { textAlign = Paint.Align.RIGHT }
            canvas.drawText("${teamA.take(8)} v ${teamB.take(8)}", 24f, 40f, headerPaint)
            canvas.drawText(
                if (chase.isNotEmpty()) chase.take(26).uppercase() else roundName.take(18).uppercase(),
                (w - 24).toFloat(),
                40f,
                rightHeader
            )

            val scorePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE
                textSize = 40f
                typeface = Typeface.DEFAULT_BOLD
            }
            val subWhite = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.argb(235, 226, 232, 240)
                textSize = 19f
                typeface = Typeface.DEFAULT_BOLD
            }
            if (flash.isNotEmpty()) {
                val pillColor = when {
                    flash.contains("WICKET", ignoreCase = true) || flash.contains("HAT-TRICK", ignoreCase = true) -> Color.rgb(220, 38, 38)
                    flash.contains("SIX", ignoreCase = true) -> Color.rgb(217, 119, 6)
                    flash.contains("PAUSED", ignoreCase = true) -> Color.rgb(71, 85, 105)
                    else -> Color.rgb(22, 163, 106)
                }
                canvas.drawRoundRect(RectF(20f, 52f, (w - 20).toFloat(), 106f), 12f, 12f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = pillColor })
                val centerPaint = Paint(scorePaint).apply {
                    textAlign = Paint.Align.CENTER
                    textSize = 28f
                }
                canvas.drawText(flash.uppercase().take(28), (w / 2f), 89f, centerPaint)
            } else {
                canvas.drawText("$score  $overs", 24f, 92f, scorePaint)
                canvas.drawText(
                    if (proj.isNotEmpty()) "$crr • $proj" else crr,
                    (w - 24).toFloat(),
                    88f,
                    Paint(subWhite).apply { textAlign = Paint.Align.RIGHT }
                )
            }

            val bottomText = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE
                textSize = 18f
                typeface = Typeface.DEFAULT_BOLD
            }
            val mutedLight = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.rgb(203, 213, 225)
                textSize = 16f
                typeface = Typeface.DEFAULT_BOLD
            }
            canvas.drawText(
                if (toss.isNotEmpty() && score == "0/0") "TOSS: $toss".take(42) else battersLine.take(40),
                24f,
                126f,
                bottomText
            )
            val line2 = if (recentBalls.isNotEmpty()) "$bowlerLine  •  Last: $recentBalls" else bowlerLine
            canvas.drawText(line2.take(46), 24f, 152f, mutedLight)
        } else {
            // Landscape 16:9 horizontal broadcast strip (1280x104)
            val w = 1280
            val h = 104
            bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bmp)

            val stripBg = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.argb(236, 248, 250, 252)
            }
            canvas.drawRoundRect(RectF(8f, 10f, (w - 8).toFloat(), (h - 8).toFloat()), 14f, 14f, stripBg)

            val leftTagPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(16, 45, 36) }
            canvas.drawRoundRect(RectF(8f, 10f, 140f, (h - 8).toFloat()), 14f, 14f, leftTagPaint)
            val tagTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE
                textSize = 18f
                typeface = Typeface.DEFAULT_BOLD
                textAlign = Paint.Align.CENTER
            }
            canvas.drawText(teamA.take(8), 74f, 56f, tagTextPaint)

            val rightTagPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(217, 119, 6) }
            canvas.drawRoundRect(RectF((w - 140).toFloat(), 10f, (w - 8).toFloat(), (h - 8).toFloat()), 14f, 14f, rightTagPaint)
            canvas.drawText(teamB.take(8), (w - 74).toFloat(), 56f, tagTextPaint)

            val centerBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(16, 45, 36) }
            val centerRect = RectF(460f, 6f, 820f, (h - 4).toFloat())
            canvas.drawRoundRect(centerRect, 14f, 14f, centerBg)

            val vsPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.rgb(244, 185, 66)
                textSize = 16f
                typeface = Typeface.DEFAULT_BOLD
                textAlign = Paint.Align.CENTER
            }
            canvas.drawText(
                if (chase.isNotEmpty()) chase.take(30).uppercase() else "${teamA.take(5)} v ${teamB.take(5)} • ${roundName.take(10).uppercase()}",
                640f,
                29f,
                vsPaint
            )

            val scorePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE
                textSize = 31f
                typeface = Typeface.DEFAULT_BOLD
                textAlign = Paint.Align.CENTER
            }
            if (flash.isNotEmpty()) {
                val flashBg = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = when {
                        flash.contains("WICKET", ignoreCase = true) || flash.contains("HAT-TRICK", ignoreCase = true) -> Color.rgb(220, 38, 38)
                        flash.contains("SIX", ignoreCase = true) -> Color.rgb(217, 119, 6)
                        flash.contains("PAUSED", ignoreCase = true) -> Color.rgb(71, 85, 105)
                        else -> Color.rgb(22, 163, 106)
                    }
                }
                canvas.drawRoundRect(centerRect, 14f, 14f, flashBg)
                val flashSize = if (flash.length > 16) 20f else 30f
                canvas.drawText(flash.uppercase().take(24), 640f, 64f, Paint(scorePaint).apply { textSize = flashSize })
            } else {
                canvas.drawText("$score  $overs", 640f, 68f, scorePaint)
            }

            val darkTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.rgb(15, 23, 42)
                textSize = 18f
                typeface = Typeface.DEFAULT_BOLD
            }
            val subDarkPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.rgb(71, 85, 105)
                textSize = 15f
                typeface = Typeface.DEFAULT_BOLD
            }
            canvas.drawText(
                if (toss.isNotEmpty() && score == "0/0") "TOSS: $toss".take(30) else battersLine,
                154f,
                44f,
                darkTextPaint
            )
            val leftSub = if (proj.isNotEmpty()) "$crr • $proj" else crr
            canvas.drawText(leftSub.take(32), 154f, 74f, subDarkPaint)

            canvas.drawText(bowlerLine, 836f, 44f, darkTextPaint)
            val rightSub = if (recentBalls.isNotEmpty()) "Last: $recentBalls" else roundName.uppercase()
            canvas.drawText(rightSub.take(30), 836f, 74f, subDarkPaint)
        }

        // Update OpenGL texture cleanly and release the older bitmap after GL upload
        val oldBmp = previousBitmap
        previousBitmap = bmp
        try {
            val nextFilter = ImageObjectFilterRender()
            nextFilter.setImage(bmp)
            nextFilter.setAlpha(1f)
            nextFilter.setScale(100f, overlayScaleHeight())
            nextFilter.setPosition(TranslateTo.BOTTOM)
            rtmpCamera2.glInterface.setFilter(nextFilter)
            imageFilter = nextFilter
            overlayUpdateCount += 1
        } catch (_: Exception) {
            imageFilter?.setImage(bmp)
            imageFilter?.setAlpha(1f)
        }
        if (oldBmp != null && oldBmp !== bmp && !oldBmp.isRecycled) {
            mainHandler.postDelayed({
                try {
                    if (!oldBmp.isRecycled) oldBmp.recycle()
                } catch (_: Exception) {
                }
            }, 2000)
        }
    }

    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "setOrientationMode" -> {
                val portrait = call.argument<Boolean>("portrait") ?: false
                if (!rtmpCamera2.isStreaming) {
                    isPortraitMode = portrait
                    mainHandler.post { startCameraPreview() }
                }
                result.success(true)
            }
            "startStream" -> {
                try {
                    if (!surfaceReady) {
                        result.error("SURFACE_NOT_READY", "Camera preview is still initializing. Wait a moment and tap LIVE again.", null)
                        return
                    }
                    if (rtmpCamera2.isStreaming) {
                        result.success(mapOf("resolution" to activeResLabel, "audio" to activeAudioLabel))
                        return
                    }
                    val rtmpUrl = call.argument<String>("rtmpUrl") ?: ""
                    val streamKey = call.argument<String>("streamKey") ?: ""
                    val width = call.argument<Int>("width") ?: 1280
                    val height = call.argument<Int>("height") ?: 720
                    val bitrate = call.argument<Int>("bitrate") ?: 2500000
                    val portrait = call.argument<Boolean>("portrait") ?: isPortraitMode
                    val rotation = call.argument<Int>("rotation") ?: CameraHelper.getCameraOrientation(context)
                    if (rtmpUrl.isEmpty() || streamKey.isEmpty()) {
                        result.error("INVALID_ARGS", "Missing RTMP URL or Stream Key", null)
                        return
                    }
                    isPortraitMode = portrait
                    val shortSide = minOf(width, height)
                    val longSide = maxOf(width, height)
                    // CRITICAL: Always pass landscape sensor dimensions (longSide x shortSide) to
                    // RootEncoder prepareVideo(). When encoderRot is 90/270, RootEncoder rotates the
                    // frame upright AND outputs true portrait (shortSide x longSide) to YouTube RTMP.
                    maxVideoBitrate = bitrate.coerceIn(1000000, 4500000)
                    currentVideoBitrate = maxVideoBitrate
                    val encoderRot = if (portrait) {
                        if (rotation == 270) 270 else 90
                    } else {
                        if (rotation == 180) 180 else 0
                    }

                    var videoOk = try {
                        rtmpCamera2.prepareVideo(longSide, shortSide, 30, maxVideoBitrate, encoderRot)
                    } catch (_: Exception) {
                        false
                    }
                    activeResLabel = if (portrait) "${shortSide}p-9:16" else "${shortSide}p-16:9"

                    if (!videoOk) {
                        maxVideoBitrate = 2000000
                        currentVideoBitrate = 2000000
                        videoOk = try {
                            rtmpCamera2.prepareVideo(1280, 720, 30, maxVideoBitrate, encoderRot)
                        } catch (_: Exception) {
                            false
                        }
                        activeResLabel = if (portrait) "720p-9:16" else "720p-16:9"
                    }
                    if (!videoOk) {
                        maxVideoBitrate = 1200000
                        currentVideoBitrate = 1200000
                        videoOk = try {
                            rtmpCamera2.prepareVideo(854, 480, 24, maxVideoBitrate, encoderRot)
                        } catch (_: Exception) {
                            false
                        }
                        activeResLabel = if (portrait) "480p-9:16" else "480p-16:9"
                    }

                    // 48kHz Stereo AAC-LC with fallback to 44.1kHz Mono; hardware AEC/NS disabled to avoid buffer drift
                    var audioOk = try {
                        rtmpCamera2.prepareAudio(128000, 48000, true, false, false)
                    } catch (_: Exception) {
                        false
                    }
                    activeAudioLabel = "48kHz Stereo"
                    if (!audioOk) {
                        audioOk = try {
                            rtmpCamera2.prepareAudio(96000, 44100, false, false, false)
                        } catch (_: Exception) {
                            false
                        }
                        activeAudioLabel = "44.1kHz Mono"
                    }

                    if (videoOk && audioOk) {
                        val fullUrl = if (rtmpUrl.endsWith("/")) "$rtmpUrl$streamKey" else "$rtmpUrl/$streamKey"
                        try {
                            BroadcastForegroundService.start(context, (lastScoreArgs["teams"] as? String) ?: "CricketMitra Live")
                        } catch (_: Exception) {
                        }
                        rtmpCamera2.startStream(fullUrl)
                        mainHandler.post {
                            try {
                                lastScoreSignature = ""
                                if (imageFilter == null) attachScoreFilter()
                                renderScoreBitmap()
                            } catch (_: Exception) {
                            }
                        }
                        result.success(mapOf("resolution" to activeResLabel, "audio" to activeAudioLabel))
                    } else {
                        result.error("PREPARE_FAILED", "Could not prepare video/audio encoder (video=$videoOk, audio=$audioOk). Check camera/mic permissions.", null)
                    }
                } catch (e: Exception) {
                    result.error("STREAM_ERROR", e.message ?: "Live stream failed to start safely.", null)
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
                    currentFacing = if (currentFacing == CameraHelper.Facing.BACK) {
                        CameraHelper.Facing.FRONT
                    } else {
                        CameraHelper.Facing.BACK
                    }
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
                lastScoreSignature = ""
                mainHandler.post { renderScoreBitmap() }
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
