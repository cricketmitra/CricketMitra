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
import android.view.MotionEvent
import android.view.ScaleGestureDetector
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
    private var currentFacing: CameraHelper.Facing = CameraHelper.Facing.BACK
    private var lastScoreArgs: Map<String, Any?> = emptyMap()
    private var currentZoom: Float = 1f
    private val scaleGestureDetector: ScaleGestureDetector

    init {
        rtmpCamera2 = RtmpCamera2(openGlView, this)
        scaleGestureDetector = ScaleGestureDetector(
            context,
            object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
                override fun onScale(detector: ScaleGestureDetector): Boolean {
                    try {
                        val range = rtmpCamera2.zoomRange
                        val minZ = range.lower.coerceAtLeast(1f)
                        val maxZ = range.upper.coerceAtLeast(minZ)
                        val next = (currentZoom * detector.scaleFactor).coerceIn(minZ, maxZ)
                        if (next != currentZoom) {
                            currentZoom = next
                            rtmpCamera2.setZoom(next)
                            notifyZoomChanged(next, maxZ)
                        }
                    } catch (_: Exception) {
                    }
                    return true
                }
            }
        )
        openGlView.setOnTouchListener { v, event ->
            if (event.pointerCount >= 2 || scaleGestureDetector.isInProgress) {
                scaleGestureDetector.onTouchEvent(event)
                if (event.actionMasked == MotionEvent.ACTION_UP) {
                    v.performClick()
                }
                true
            } else {
                scaleGestureDetector.onTouchEvent(event)
                false
            }
        }
        openGlView.holder.addCallback(this)
        channel.setMethodCallHandler(this)
    }

    private fun notifyZoomChanged(zoom: Float, maxZoom: Float) {
        mainHandler.post {
            try {
                channel.invokeMethod("onZoomChanged", mapOf(
                    "zoom" to zoom.toDouble(),
                    "maxZoom" to maxZoom.toDouble(),
                ))
            } catch (_: Exception) {
            }
        }
    }

    override fun getView(): View = openGlView

    override fun surfaceCreated(holder: SurfaceHolder) {
        surfaceReady = true
        if (openGlView.width > 0 && openGlView.height > 0) {
            startCameraPreview()
        }
    }

    override fun surfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {
        if (width <= 0 || height <= 0) return
        if (!previewStarted) {
            startCameraPreview()
        } else {
            try {
                if (imageFilter == null) attachScoreFilter()
                renderScoreBitmap()
            } catch (_: Exception) {
            }
        }
    }

    private fun computeLandscapeRotation(): Int {
        // Landscape-only broadcast: only 0 (landscape left) or 180 (landscape right).
        val sensorRot = CameraHelper.getCameraOrientation(context)
        return if (sensorRot == 180) 180 else 0
    }

    private fun startCameraPreview() {
        try {
            if (rtmpCamera2.isStreaming) return
            if (rtmpCamera2.isOnPreview) rtmpCamera2.stopPreview()
            val rot = computeLandscapeRotation()
            rtmpCamera2.startPreview(currentFacing, 1280, 720, rot)
            // Keep torch strictly OFF by default to prevent startup flash / indoor flicker
            try {
                lanternOn = false
                rtmpCamera2.disableLantern()
            } catch (_: Exception) {
            }
            previewStarted = true
            try {
                val maxZ = rtmpCamera2.zoomRange.upper.coerceAtLeast(1f)
                notifyZoomChanged(currentZoom, maxZ)
            } catch (_: Exception) {
            }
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

    private fun overlayScaleHeight(): Float = 13.5f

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
        val strikerLine = (lastScoreArgs["strikerLine"] as? String) ?: ""
        val nonStrikerLine = (lastScoreArgs["nonStrikerLine"] as? String) ?: ""
        val bowlerLineArg = (lastScoreArgs["bowlerLine"] as? String) ?: ""
        val crease = (lastScoreArgs["crease"] as? String) ?: ""
        val matchResult = (lastScoreArgs["result"] as? String) ?: ""
        val inningsBreak = (lastScoreArgs["inningsBreak"] as? String) ?: ""
        val toss = (lastScoreArgs["toss"] as? String) ?: ""
        val credit = (lastScoreArgs["credit"] as? String) ?: ""
        val flash = if (streamPaused) {
            "STREAM PAUSED"
        } else if (matchResult.isNotEmpty()) {
            matchResult
        } else {
            (lastScoreArgs["flash"] as? String) ?: ""
        }

        val sig = "$roundName|$teams|$score|$overs|$crr|$proj|$chase|$recentBalls|$strikerLine|$nonStrikerLine|$bowlerLineArg|$crease|$toss|$flash|$inningsBreak|$credit|$overlayVisible"
        if (sig == lastScoreSignature && imageFilter != null) {
            imageFilter?.setAlpha(1f)
            return
        }
        lastScoreSignature = sig

        val teamParts = teams.split(Regex("\\s+vs\\s+", RegexOption.IGNORE_CASE))
        val teamA = (teamParts.getOrNull(0) ?: "TEAM A").trim().uppercase()
        val teamB = (teamParts.getOrNull(1) ?: "TEAM B").trim().uppercase()
        val creaseParts = crease.split("|").map { it.trim() }
        val fallbackBatters = creaseParts.getOrNull(0)?.split("•")?.map { it.trim() } ?: emptyList()
        val bat1 = strikerLine.ifEmpty { fallbackBatters.getOrNull(0) ?: roundName }
        val bat2 = nonStrikerLine.ifEmpty { fallbackBatters.getOrNull(1) ?: "" }
        val bowlLine = bowlerLineArg.ifEmpty { creaseParts.getOrNull(1) ?: crr }

        // Landscape 16:9 2-row broadcast lower-third (1280x136) — CricketMitra Emerald & Gold theme
        val w = 1280
        val h = 136
        val bmp: Bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)

        val emeraldDeep = Color.argb(248, 7, 26, 20)
        val emeraldMid = Color.argb(248, 16, 45, 36)
        val emeraldBright = Color.rgb(22, 163, 106)
        val goldColor = Color.rgb(244, 185, 66)
        val mintLight = Color.rgb(167, 243, 208)

        val outerRect = RectF(8f, 4f, (w - 8).toFloat(), (h - 4).toFloat())

        if (matchResult.isNotEmpty()) {
            // Full-strip Match Complete Winner Banner
            val winBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = emeraldDeep }
            canvas.drawRoundRect(outerRect, 16f, 16f, winBg)
            val winBorder = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 4f
                color = goldColor
            }
            canvas.drawRoundRect(outerRect, 16f, 16f, winBorder)
            val topTag = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = goldColor
                textSize = 20f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
                letterSpacing = 0.08f
            }
            val mainWin = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE
                textSize = if (matchResult.length > 34) 30f else 38f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
            }
            val subWin = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = mintLight
                textSize = 18f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
            }
            canvas.drawText("MATCH COMPLETE  •  ${roundName.uppercase().take(36)}", 640f, 36f, topTag)
            canvas.drawText(matchResult.uppercase().take(48), 640f, 84f, mainWin)
            canvas.drawText("$teams  •  FINAL: $score $overs", 640f, 116f, subWin)
        } else if (inningsBreak.isNotEmpty() && flash.isEmpty()) {
            // Full-strip Innings Break Summary Banner
            val brBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = emeraldDeep }
            canvas.drawRoundRect(outerRect, 16f, 16f, brBg)
            val brBorder = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 3.5f
                color = goldColor
            }
            canvas.drawRoundRect(outerRect, 16f, 16f, brBorder)
            val topTag = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = goldColor
                textSize = 20f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
                letterSpacing = 0.08f
            }
            val mainBr = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE
                textSize = 34f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
            }
            val subBr = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = mintLight
                textSize = 18f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
            }
            canvas.drawText("INNINGS COMPLETE  •  ${roundName.uppercase().take(34)}", 640f, 36f, topTag)
            canvas.drawText(inningsBreak.uppercase().take(48), 640f, 84f, mainBr)
            canvas.drawText("$teams  •  2ND INNINGS COMING UP", 640f, 116f, subBr)
        } else if (credit.isNotEmpty() && flash.isEmpty()) {
            // Developer Credit Banner (shown for 5s after every completed over)
            val creditBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = emeraldDeep }
            canvas.drawRoundRect(outerRect, 16f, 16f, creditBg)
            val creditBorder = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 3.5f
                color = goldColor
            }
            canvas.drawRoundRect(outerRect, 16f, 16f, creditBorder)
            val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = goldColor
                textSize = 22f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
                letterSpacing = 0.08f
            }
            val bodyPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE
                textSize = 32f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
            }
            canvas.drawText("CRICKETMITRA • LIVE BROADCAST", 640f, 50f, titlePaint)
            canvas.drawText(credit.take(54), 640f, 98f, bodyPaint)
        } else if (flash.isNotEmpty() && !flash.contains("PAUSED", ignoreCase = true)) {
            // Vivid full-strip celebration banner for FOUR / SIX / WICKET / HAT-TRICK / NO BALL FREE HIT
            val flashColor = when {
                flash.contains("WICKET", ignoreCase = true) || flash.contains("HAT-TRICK", ignoreCase = true) -> Color.rgb(220, 38, 38)
                flash.contains("FREE HIT", ignoreCase = true) || flash.contains("NO BALL", ignoreCase = true) -> Color.rgb(217, 119, 6)
                flash.contains("SIX", ignoreCase = true) -> Color.rgb(126, 34, 206)
                flash.contains("FOUR", ignoreCase = true) -> Color.rgb(37, 99, 235)
                else -> emeraldBright
            }
            val flashBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = flashColor }
            canvas.drawRoundRect(outerRect, 16f, 16f, flashBg)
            val flashBorder = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 4f
                color = goldColor
            }
            canvas.drawRoundRect(outerRect, 16f, 16f, flashBorder)
            val topTag = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = goldColor
                textSize = 19f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
                letterSpacing = 0.08f
            }
            val bigFlash = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE
                textSize = if (flash.length > 22) 38f else 50f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
                letterSpacing = 0.04f
            }
            canvas.drawText("$score  $overs  •  ${teams.take(36)}", 640f, 40f, topTag)
            canvas.drawText(flash.uppercase().take(32), 640f, 102f, bigFlash)
        } else {
            // Normal 2-row Broadcast Scoreboard Lower-Third
            val stripBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = emeraldDeep }
            canvas.drawRoundRect(outerRect, 16f, 16f, stripBg)
            val stripBorder = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 2.5f
                color = emeraldBright
            }
            canvas.drawRoundRect(outerRect, 16f, 16f, stripBorder)

            // Top slim header bar (stage + year + chase/crr/proj)
            val headerRect = RectF(10f, 6f, (w - 10).toFloat(), 36f)
            val headerBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(12, 40, 31) }
            canvas.drawRoundRect(headerRect, 10f, 10f, headerBg)
            val headerLeftPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = goldColor
                textSize = 15f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            canvas.drawText(roundName.uppercase().take(40), 22f, 27f, headerLeftPaint)
            val headerRightText = if (chase.isNotEmpty()) {
                chase.uppercase()
            } else if (toss.isNotEmpty() && score == "0/0") {
                "TOSS: ${toss.uppercase()}"
            } else if (proj.isNotEmpty()) {
                "$crr  •  $proj".uppercase()
            } else {
                crr.uppercase()
            }
            val headerRightPaint = Paint(headerLeftPaint).apply {
                color = mintLight
                textAlign = Paint.Align.RIGHT
            }
            canvas.drawText(headerRightText.take(42), (w - 22).toFloat(), 27f, headerRightPaint)

            // Left Team Badge (Emerald)
            val leftTagPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = emeraldBright }
            canvas.drawRoundRect(RectF(12f, 42f, 130f, (h - 10).toFloat()), 12f, 12f, leftTagPaint)
            val tagTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE
                textSize = 22f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
            }
            canvas.drawText(teamA.take(6), 71f, 92f, tagTextPaint)

            // Right Team Badge (Royal Gold)
            val rightTagPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = goldColor }
            canvas.drawRoundRect(RectF((w - 130).toFloat(), 42f, (w - 12).toFloat(), (h - 10).toFloat()), 12f, 12f, rightTagPaint)
            val rightTagText = Paint(tagTextPaint).apply { color = Color.rgb(11, 36, 28) }
            canvas.drawText(teamB.take(6), (w - 71).toFloat(), 92f, rightTagText)

            // Center Hero Score Box (460..820)
            val centerRect = RectF(460f, 40f, 820f, (h - 8).toFloat())
            val centerBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = emeraldMid }
            canvas.drawRoundRect(centerRect, 14f, 14f, centerBg)
            val centerBorder = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 2.5f
                color = goldColor
            }
            canvas.drawRoundRect(centerRect, 14f, 14f, centerBorder)

            if (flash.contains("PAUSED", ignoreCase = true)) {
                val pBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(71, 85, 105) }
                canvas.drawRoundRect(centerRect, 14f, 14f, pBg)
                val pText = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = Color.WHITE
                    textSize = 28f
                    typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                    textAlign = Paint.Align.CENTER
                }
                canvas.drawText("STREAM PAUSED", 640f, 94f, pText)
            } else {
                val scorePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = Color.WHITE
                    textSize = 42f
                    typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                    textAlign = Paint.Align.CENTER
                }
                val oversPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = goldColor
                    textSize = 19f
                    typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                    textAlign = Paint.Align.CENTER
                }
                canvas.drawText(score, 640f, 88f, scorePaint)
                canvas.drawText(overs.replace("(", "").replace(")", "").uppercase(), 640f, 116f, oversPaint)
            }

            // Left Info Panel — Striker & Non-Striker stacked cleanly with runs(balls)
            val brightTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE
                textSize = 20f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            val subMintPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = mintLight
                textSize = 18f
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            canvas.drawText(bat1.take(28), 144f, 74f, brightTextPaint)
            if (bat2.isNotEmpty()) {
                canvas.drawText(bat2.take(28), 144f, 110f, subMintPaint)
            } else {
                canvas.drawText(crr, 144f, 110f, subMintPaint)
            }

            // Right Info Panel — Bowler figures + Last balls stacked cleanly
            canvas.drawText(bowlLine.take(28), 836f, 74f, brightTextPaint)
            val rightSub = if (recentBalls.isNotEmpty()) "LAST: $recentBalls" else crr
            canvas.drawText(rightSub.take(30), 836f, 110f, Paint(subMintPaint).apply { color = goldColor; textSize = 16f })
        }

        // Update OpenGL texture cleanly in place to avoid shader recompilation flicker during live stream
        val oldBmp = previousBitmap
        previousBitmap = bmp
        try {
            val existing = imageFilter
            if (existing != null) {
                existing.setImage(bmp)
                existing.setAlpha(1f)
            } else {
                val nextFilter = ImageObjectFilterRender()
                nextFilter.setImage(bmp)
                nextFilter.setAlpha(1f)
                nextFilter.setScale(100f, overlayScaleHeight())
                nextFilter.setPosition(TranslateTo.BOTTOM)
                rtmpCamera2.glInterface.setFilter(nextFilter)
                imageFilter = nextFilter
            }
            overlayUpdateCount += 1
        } catch (_: Exception) {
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
            }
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
                // Landscape-only product rule: ignore portrait switches cleanly.
                if (!rtmpCamera2.isStreaming) {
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
                    if (rtmpUrl.isEmpty() || streamKey.isEmpty()) {
                        result.error("INVALID_ARGS", "Missing RTMP URL or Stream Key", null)
                        return
                    }
                    // Strictly Landscape 16:9 broadcast output
                    val shortSide = minOf(width, height)
                    val longSide = maxOf(width, height)
                    maxVideoBitrate = bitrate.coerceIn(1200000, 6000000)
                    currentVideoBitrate = maxVideoBitrate
                    val encoderRot = computeLandscapeRotation()

                    var videoOk = try {
                        rtmpCamera2.prepareVideo(longSide, shortSide, 30, maxVideoBitrate, encoderRot)
                    } catch (_: Exception) {
                        false
                    }
                    activeResLabel = "${shortSide}p 16:9"

                    if (!videoOk) {
                        maxVideoBitrate = 2500000
                        currentVideoBitrate = 2500000
                        videoOk = try {
                            rtmpCamera2.prepareVideo(1280, 720, 30, maxVideoBitrate, encoderRot)
                        } catch (_: Exception) {
                            false
                        }
                        activeResLabel = "720p 16:9"
                    }
                    if (!videoOk) {
                        maxVideoBitrate = 1400000
                        currentVideoBitrate = 1400000
                        videoOk = try {
                            rtmpCamera2.prepareVideo(854, 480, 30, maxVideoBitrate, encoderRot)
                        } catch (_: Exception) {
                            false
                        }
                        activeResLabel = "480p 16:9"
                    }

                    // 48kHz Stereo AAC-LC @ 192kbps (YouTube optimal broadcast audio) with fallback to 44.1kHz Mono @ 128kbps
                    var audioOk = try {
                        rtmpCamera2.prepareAudio(192000, 48000, true, false, false)
                    } catch (_: Exception) {
                        false
                    }
                    activeAudioLabel = "48kHz Stereo 192k"
                    if (!audioOk) {
                        audioOk = try {
                            rtmpCamera2.prepareAudio(128000, 44100, false, false, false)
                        } catch (_: Exception) {
                            false
                        }
                        activeAudioLabel = "44.1kHz Mono 128k"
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
                    currentZoom = 1f
                    try {
                        rtmpCamera2.setZoom(1f)
                        val maxZ = rtmpCamera2.zoomRange.upper.coerceAtLeast(1f)
                        notifyZoomChanged(1f, maxZ)
                    } catch (_: Exception) {
                    }
                    mainHandler.post {
                        lastScoreSignature = ""
                        if (imageFilter == null) attachScoreFilter()
                        renderScoreBitmap()
                    }
                    result.success(true)
                } catch (e: Exception) {
                    result.error("SWITCH_FAILED", e.message, null)
                }
            }
            "setZoom" -> {
                try {
                    val requested = (call.argument<Double>("zoom") ?: 1.0).toFloat()
                    val range = rtmpCamera2.zoomRange
                    val minZ = range.lower.coerceAtLeast(1f)
                    val maxZ = range.upper.coerceAtLeast(minZ)
                    val clamped = requested.coerceIn(minZ, maxZ)
                    currentZoom = clamped
                    rtmpCamera2.setZoom(clamped)
                    notifyZoomChanged(clamped, maxZ)
                    result.success(clamped.toDouble())
                } catch (e: Exception) {
                    result.success(currentZoom.toDouble())
                }
            }
            "resetZoom" -> {
                try {
                    val range = rtmpCamera2.zoomRange
                    val minZ = range.lower.coerceAtLeast(1f)
                    val maxZ = range.upper.coerceAtLeast(minZ)
                    currentZoom = minZ
                    rtmpCamera2.setZoom(minZ)
                    notifyZoomChanged(minZ, maxZ)
                    result.success(minZ.toDouble())
                } catch (_: Exception) {
                    currentZoom = 1f
                    result.success(1.0)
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
                BroadcastForegroundService.stop(context)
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
        mainHandler.removeCallbacksAndMessages(null)
        openGlView.holder.removeCallback(this)
        try {
            if (rtmpCamera2.isStreaming) rtmpCamera2.stopStream()
            if (surfaceReady) rtmpCamera2.stopPreview()
            BroadcastForegroundService.stop(context)
        } catch (_: Exception) {
        }
        try {
            val bmp = previousBitmap
            previousBitmap = null
            if (bmp != null && !bmp.isRecycled) bmp.recycle()
        } catch (_: Exception) {
        }
    }
}
