package `in`.cricketmitra.app

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.media.MediaRecorder
import android.os.Handler
import android.os.Looper
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.SurfaceHolder
import android.view.View
import com.pedro.common.ConnectChecker
import com.pedro.encoder.input.audio.CustomAudioEffect
import com.pedro.encoder.input.gl.render.filters.SharpnessFilterRender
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
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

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
    private var centerFilter: ImageObjectFilterRender? = null
    private var clarityFilter: SharpnessFilterRender? = null
    private var clarityFilterEnabled: Boolean = true
    private var maxVideoBitrate: Int = 5500000
    private var currentVideoBitrate: Int = 5500000
    private var previewWidth: Int = 1920
    private var previewHeight: Int = 1080
    private var activeResLabel: String = "1080p 16:9"
    private var activeAudioLabel: String = "48kHz Stereo • NS+EC"
    private var overlayUpdateCount: Int = 0
    private var lastScoreSignature: String = ""
    private var lastCenterSignature: String = ""
    private var previousBitmap: Bitmap? = null
    private var previousCenterBitmap: Bitmap? = null
    private var lanternOn = false
    private var surfaceReady = false
    private var overlayVisible = true
    private var streamPaused = false
    private var previewStarted = false
    private var currentFacing: CameraHelper.Facing = CameraHelper.Facing.BACK
    private var lastScoreArgs: Map<String, Any?> = emptyMap()
    private var currentZoom: Float = 1f
    private val scaleGestureDetector: ScaleGestureDetector
    private var animFrame: Int = 0
    private var animRunning: Boolean = false
    private var activeCenterKey: String = ""
    private var centerAnimStartMs: Long = 0L
    private var centerAnimDurationMs: Long = 3000L
    private val animRunnable = object : Runnable {
        override fun run() {
            if (!surfaceReady || !overlayVisible) {
                animRunning = false
                return
            }
            animFrame = (animFrame + 1) % 360
            val flashNow = (lastScoreArgs["flash"] as? String) ?: ""
            val summaryNow = (lastScoreArgs["showSummary"] as? Boolean) == true
            val resultNow = ((lastScoreArgs["result"] as? String) ?: "").isNotEmpty()
            val isEventActive = flashNow.isNotEmpty() && !flashNow.contains("PAUSED", ignoreCase = true)
            val elapsedMs = if (activeCenterKey.isNotEmpty()) (System.currentTimeMillis() - centerAnimStartMs) else -1L
            val inTransition = elapsedMs >= 0L && (elapsedMs < 460L || (!resultNow && (centerAnimDurationMs - elapsedMs) < 520L))
            try {
                renderScoreBitmap(forceAnim = true)
                renderCenterBitmap(forceAnim = isEventActive || summaryNow || resultNow)
            } catch (_: Exception) {
            }
            // Smooth ~20fps during IPL IN/OUT transitions; ~12fps during active flash; calm ~4fps idle
            val delayMs = when {
                inTransition -> 50L
                isEventActive -> 85L
                summaryNow || resultNow -> 120L
                else -> 250L
            }
            mainHandler.postDelayed(this, delayMs)
        }
    }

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

    private fun ensureAnimLoop() {
        if (animRunning || !surfaceReady || !overlayVisible) return
        animRunning = true
        mainHandler.postDelayed(animRunnable, 120L)
    }

    private fun stopAnimLoop() {
        animRunning = false
        mainHandler.removeCallbacks(animRunnable)
    }

    private fun startCameraPreview(prefWidth: Int = previewWidth, prefHeight: Int = previewHeight) {
        try {
            if (rtmpCamera2.isStreaming) return
            if (rtmpCamera2.isOnPreview) rtmpCamera2.stopPreview()
            val rot = computeLandscapeRotation()
            var started = false
            // Try requested resolution first (1080p), then safely fall back to 720p
            try {
                rtmpCamera2.startPreview(currentFacing, prefWidth, prefHeight, rot)
                previewWidth = prefWidth
                previewHeight = prefHeight
                activeResLabel = "${minOf(prefWidth, prefHeight)}p 16:9"
                started = true
            } catch (_: Exception) {
                if (prefWidth > 1280 || prefHeight > 720) {
                    try {
                        rtmpCamera2.startPreview(currentFacing, 1280, 720, rot)
                        previewWidth = 1280
                        previewHeight = 720
                        activeResLabel = "720p 16:9"
                        started = true
                    } catch (_: Exception) {
                    }
                }
            }
            if (!started) return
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
            lastCenterSignature = ""
            attachScoreFilter()
            renderScoreBitmap()
            renderCenterBitmap()
            ensureAnimLoop()
        } catch (_: Exception) {
        }
    }

    override fun surfaceDestroyed(holder: SurfaceHolder) {
        surfaceReady = false
        previewStarted = false
        stopAnimLoop()
        try {
            // Keep RTMP stream and BroadcastForegroundService alive when app backgrounds
            // or screen locks; explicit stopStream() / onDisconnect() handles teardown.
            if (!rtmpCamera2.isStreaming) {
                rtmpCamera2.stopPreview()
            }
        } catch (_: Exception) {
        }
    }

    private fun overlayScaleHeight(): Float = 14.5f

    private fun attachScoreFilter() {
        try {
            rtmpCamera2.glInterface.clearFilters()
        } catch (_: Exception) {
        }
        clarityFilter = null
        if (clarityFilterEnabled) {
            try {
                val sharp = SharpnessFilterRender()
                sharp.setSharpness(0.26f)
                rtmpCamera2.glInterface.addFilter(sharp)
                clarityFilter = sharp
            } catch (_: Exception) {
                clarityFilter = null
            }
        }
        // Bottom IPL-style lower-third scoreboard ticker
        try {
            val filter = ImageObjectFilterRender()
            filter.setScale(100f, overlayScaleHeight())
            filter.setPosition(TranslateTo.BOTTOM)
            rtmpCamera2.glInterface.addFilter(filter)
            imageFilter = filter
        } catch (_: Exception) {
            try {
                val filter = ImageObjectFilterRender()
                filter.setScale(100f, overlayScaleHeight())
                filter.setPosition(TranslateTo.BOTTOM)
                rtmpCamera2.glInterface.setFilter(filter)
                imageFilter = filter
            } catch (_: Exception) {
            }
        }
        // Center IPL-style celebration & periodic scoreboard summary card
        try {
            val cFilter = ImageObjectFilterRender()
            cFilter.setScale(76f, 52f)
            cFilter.setPosition(TranslateTo.CENTER)
            cFilter.setAlpha(0f)
            rtmpCamera2.glInterface.addFilter(cFilter)
            centerFilter = cFilter
        } catch (_: Exception) {
            centerFilter = null
        }
    }

    private fun fitTextSize(paint: Paint, text: String, maxWidth: Float, startSize: Float, minSize: Float): Float {
        var size = startSize
        paint.textSize = size
        while (size > minSize && paint.measureText(text) > maxWidth) {
            size -= 1f
            paint.textSize = size
        }
        return size
    }

    private fun drawBatIcon(canvas: Canvas, cx: Float, cy: Float, color: Int, angleDeg: Float = -35f) {
        canvas.save()
        canvas.translate(cx, cy)
        canvas.rotate(angleDeg)
        val blade = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color }
        canvas.drawRoundRect(RectF(-3.8f, -10f, 3.8f, 8f), 2f, 2f, blade)
        val handle = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = Color.WHITE }
        canvas.drawRoundRect(RectF(-1.5f, -18f, 1.5f, -9f), 1f, 1f, handle)
        canvas.restore()
    }

    private fun drawBallIcon(canvas: Canvas, cx: Float, cy: Float, r: Float, spinDeg: Float = -35f) {
        val ball = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(225, 29, 72) }
        canvas.drawCircle(cx, cy, r, ball)
        val shine = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(90, 255, 255, 255) }
        canvas.drawCircle(cx - r * 0.3f, cy - r * 0.32f, r * 0.25f, shine)
        val seam = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            style = Paint.Style.STROKE
            strokeWidth = 1.6f
        }
        canvas.save()
        canvas.translate(cx, cy)
        canvas.rotate(spinDeg)
        canvas.drawLine(-r * 0.85f, -1.2f, r * 0.85f, -1.2f, seam)
        canvas.drawLine(-r * 0.85f, 1.2f, r * 0.85f, 1.2f, seam)
        canvas.restore()
    }

    private fun drawStumpsIcon(canvas: Canvas, cx: Float, baseY: Float, scale: Float, color: Int) {
        val p = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            this.color = color
            strokeWidth = 4.2f * scale
            strokeCap = Paint.Cap.ROUND
        }
        val b = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            this.color = Color.rgb(255, 199, 0)
            strokeWidth = 3.6f * scale
            strokeCap = Paint.Cap.ROUND
        }
        val hS = 40f * scale
        val gap = 11f * scale
        // Tilted outer stumps for dramatic wicket look
        canvas.drawLine(cx - gap, baseY, cx - gap - 6f * scale, baseY - hS, p)
        canvas.drawLine(cx, baseY, cx + 1f * scale, baseY - hS - 2f * scale, p)
        canvas.drawLine(cx + gap, baseY, cx + gap + 7f * scale, baseY - hS + 2f * scale, p)
        // Flying bails
        canvas.drawLine(cx - gap - 10f * scale, baseY - hS - 7f * scale, cx - 2f * scale, baseY - hS - 11f * scale, b)
        canvas.drawLine(cx + 4f * scale, baseY - hS - 10f * scale, cx + gap + 12f * scale, baseY - hS - 4f * scale, b)
    }

    private fun drawTrophyIcon(canvas: Canvas, cx: Float, cy: Float, scale: Float, color: Int) {
        val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color }
        val cup = Path().apply {
            moveTo(cx - 14f * scale, cy - 12f * scale)
            lineTo(cx + 14f * scale, cy - 12f * scale)
            lineTo(cx + 9f * scale, cy + 4f * scale)
            lineTo(cx - 9f * scale, cy + 4f * scale)
            close()
        }
        canvas.drawPath(cup, p)
        canvas.drawRect(RectF(cx - 2.5f * scale, cy + 4f * scale, cx + 2.5f * scale, cy + 12f * scale), p)
        canvas.drawRoundRect(RectF(cx - 10f * scale, cy + 12f * scale, cx + 10f * scale, cy + 16f * scale), 3f, 3f, p)
    }

    private fun smartBadgeLabel(name: String): String {
        val clean = name.trim().uppercase()
        if (clean.length <= 10) return clean
        val words = clean.split(Regex("\\s+")).filter { it.isNotEmpty() }
        if (words.size >= 2 && words[0].length <= 9) return words[0]
        return clean
    }

    private fun renderScoreBitmap(forceAnim: Boolean = false) {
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
        val motmText = (lastScoreArgs["motm"] as? String)?.trim() ?: ""
        val motsText = (lastScoreArgs["mots"] as? String)?.trim() ?: ""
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

        val sig = "$roundName|$teams|$score|$overs|$crr|$proj|$chase|$recentBalls|$strikerLine|$nonStrikerLine|$bowlerLineArg|$crease|$toss|$flash|$inningsBreak|$credit|$motmText|$motsText|$overlayVisible"
        if (!forceAnim && sig == lastScoreSignature && imageFilter != null) {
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

        // IPL-Style Broadcast Lower-Third (1280x146) — Royal Navy, Electric Gold & Cyan
        val w = 1280
        val h = 146
        val bmp: Bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)

        val navyDeep = Color.rgb(9, 20, 54)
        val navyMid = Color.rgb(20, 44, 114)
        val navyBright = Color.rgb(30, 64, 175)
        val iplGold = Color.rgb(255, 199, 0)
        val cyanBright = Color.rgb(56, 189, 248)
        val crimsonRed = Color.rgb(225, 29, 72)

        val outerRect = RectF(8f, 4f, (w - 8).toFloat(), (h - 4).toFloat())

        val navyGradPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = LinearGradient(0f, 0f, w.toFloat(), h.toFloat(), intArrayOf(navyDeep, navyMid, navyDeep), null, Shader.TileMode.CLAMP)
        }

        if (matchResult.isNotEmpty()) {
            canvas.drawRoundRect(outerRect, 18f, 18f, navyGradPaint)
            canvas.drawRoundRect(outerRect, 18f, 18f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE; strokeWidth = 4f; color = iplGold
            })
            drawTrophyIcon(canvas, 112f, 74f, 1.45f, iplGold)
            drawTrophyIcon(canvas, (w - 112).toFloat(), 74f, 1.45f, iplGold)

            val topTag = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = iplGold; textSize = 18f; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER; letterSpacing = 0.08f
            }
            val mainWin = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER
            }
            val hasAwards = motmText.isNotEmpty() || motsText.isNotEmpty()
            fitTextSize(mainWin, matchResult.uppercase(), 900f, if (hasAwards) 34f else 38f, 20f)
            val awardsParts = mutableListOf<String>()
            if (motmText.isNotEmpty()) awardsParts.add("MOTM: ${motmText.uppercase()}")
            if (motsText.isNotEmpty()) awardsParts.add("MOTS: ${motsText.uppercase()}")
            val subText = if (awardsParts.isNotEmpty()) {
                awardsParts.joinToString("  •  ")
            } else {
                "$teams  •  FINAL: $score ${overs.replace("(", "").replace(")", "")}"
            }
            val subWin = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = if (hasAwards) iplGold else cyanBright
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER
            }
            fitTextSize(subWin, subText, 960f, if (hasAwards) 20f else 18f, 13f)
            canvas.drawText("MATCH COMPLETE  •  ${roundName.uppercase()}", 640f, 36f, topTag)
            canvas.drawText(matchResult.uppercase(), 640f, 84f, mainWin)
            canvas.drawText(subText, 640f, 122f, subWin)
        } else if (inningsBreak.isNotEmpty() && flash.isEmpty()) {
            canvas.drawRoundRect(outerRect, 18f, 18f, navyGradPaint)
            canvas.drawRoundRect(outerRect, 18f, 18f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE; strokeWidth = 3.5f; color = iplGold
            })
            val topTag = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = iplGold; textSize = 19f; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER; letterSpacing = 0.08f
            }
            val mainBr = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER
            }
            fitTextSize(mainBr, inningsBreak.uppercase(), 1120f, 34f, 20f)
            val subBr = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = cyanBright; textSize = 18f; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER
            }
            canvas.drawText("INNINGS COMPLETE  •  ${roundName.uppercase()}", 640f, 38f, topTag)
            canvas.drawText(inningsBreak.uppercase(), 640f, 88f, mainBr)
            canvas.drawText("$teams  •  2ND INNINGS COMING UP", 640f, 122f, subBr)
        } else if (credit.isNotEmpty() && flash.isEmpty()) {
            canvas.drawRoundRect(outerRect, 18f, 18f, navyGradPaint)
            canvas.drawRoundRect(outerRect, 18f, 18f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE; strokeWidth = 3.5f; color = iplGold
            })
            val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = iplGold; textSize = 21f; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER; letterSpacing = 0.10f
            }
            val bodyPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER
            }
            fitTextSize(bodyPaint, credit, 1140f, 32f, 20f)
            canvas.drawText("CRICKETMITRA  •  OFFICIAL BROADCAST", 640f, 52f, titlePaint)
            canvas.drawText(credit, 640f, 102f, bodyPaint)
        } else if (flash.isNotEmpty() && !flash.contains("PAUSED", ignoreCase = true)) {
            val isWkt = flash.contains("WICKET", ignoreCase = true) || flash.contains("HAT-TRICK", ignoreCase = true)
            val isFreeHit = flash.contains("FREE HIT", ignoreCase = true) || flash.contains("NO BALL", ignoreCase = true)
            val isSix = flash.contains("SIX", ignoreCase = true)
            val isFour = flash.contains("FOUR", ignoreCase = true)
            val flashStart = when {
                isWkt -> Color.rgb(159, 18, 57)
                isFreeHit && !isSix && !isFour -> Color.rgb(180, 83, 9)
                isSix -> Color.rgb(88, 28, 135)
                isFour -> Color.rgb(29, 78, 216)
                else -> navyBright
            }
            val flashEnd = when {
                isWkt -> crimsonRed
                isFreeHit && !isSix && !isFour -> Color.rgb(245, 158, 11)
                isSix -> Color.rgb(168, 85, 247)
                isFour -> Color.rgb(14, 165, 233)
                else -> Color.rgb(22, 163, 106)
            }
            val flashPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                shader = LinearGradient(0f, 0f, w.toFloat(), 0f, intArrayOf(flashStart, flashEnd, flashStart), null, Shader.TileMode.CLAMP)
            }
            canvas.drawRoundRect(outerRect, 18f, 18f, flashPaint)
            // Diagonal IPL broadcast burst rays
            val rayPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(36, 255, 255, 255) }
            for (rx in listOf(180f, 340f, 880f, 1040f)) {
                val p = Path().apply {
                    moveTo(rx, 6f); lineTo(rx + 42f, 6f); lineTo(rx - 28f, (h - 6).toFloat()); lineTo(rx - 70f, (h - 6).toFloat()); close()
                }
                canvas.drawPath(p, rayPaint)
            }
            canvas.drawRoundRect(outerRect, 18f, 18f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE; strokeWidth = 4f; color = iplGold
            })

            // Left & Right Event Badges (4 / 6 / Stumps)
            if (isWkt) {
                drawStumpsIcon(canvas, 108f, 110f, 1.45f, Color.WHITE)
                drawStumpsIcon(canvas, (w - 108).toFloat(), 110f, 1.45f, Color.WHITE)
            } else if (isSix || isFour) {
                val num = if (isSix) "6" else "4"
                for (bx in listOf(108f, (w - 108).toFloat())) {
                    canvas.drawCircle(bx, 73f, 44f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = iplGold })
                    canvas.drawCircle(bx, 73f, 38f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = navyDeep })
                    canvas.drawText(num, bx, 93f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                        color = iplGold; textSize = 56f; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER
                    })
                }
            }

            val topTag = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = iplGold; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER; letterSpacing = 0.08f
            }
            val topStr = "$score ${overs.replace("(", "").replace(")", "")}  •  $teams"
            fitTextSize(topTag, topStr, 860f, 19f, 13f)
            val bigFlash = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER; letterSpacing = 0.05f
            }
            fitTextSize(bigFlash, flash.uppercase(), 860f, 52f, 28f)
            canvas.drawText(topStr, 640f, 42f, topTag)
            canvas.drawText(flash.uppercase(), 640f, 108f, bigFlash)
        } else {
            // Normal IPL-Style 2-Row Broadcast Scoreboard Lower-Third
            canvas.drawRoundRect(outerRect, 18f, 18f, navyGradPaint)
            canvas.drawRoundRect(outerRect, 18f, 18f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE; strokeWidth = 2.5f; color = iplGold
            })

            // Top slim header bar (Animated LIVE radar dot + Stage + Year | Chase / CRR / Proj)
            val animPulse = 0.5f + 0.5f * sin(animFrame * 0.25f)
            val headerRect = RectF(10f, 6f, (w - 10).toFloat(), 38f)
            canvas.drawRoundRect(headerRect, 12f, 12f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(6, 14, 38) })
            // Outer pulsing LIVE radar ring
            canvas.drawCircle(26f, 22f, 6f + 5.5f * animPulse, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.argb(((1f - animPulse) * 145).toInt(), 225, 29, 72)
            })
            canvas.drawCircle(26f, 22f, 5.5f + 1.2f * animPulse, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = crimsonRed })
            val headerLeftPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = iplGold; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); letterSpacing = 0.04f
            }
            val hLeftText = roundName.uppercase()
            fitTextSize(headerLeftPaint, hLeftText, 690f, 15.5f, 11f)
            canvas.drawText(hLeftText, 40f, 27f, headerLeftPaint)

            val headerRightText = when {
                chase.isNotEmpty() -> chase.uppercase()
                toss.isNotEmpty() && score == "0/0" -> "TOSS: ${toss.uppercase()}"
                proj.isNotEmpty() -> "$crr  •  $proj".uppercase()
                else -> crr.uppercase()
            }
            val headerRightPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = cyanBright; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.RIGHT
            }
            fitTextSize(headerRightPaint, headerRightText, 490f, 15.5f, 11f)
            canvas.drawText(headerRightText, (w - 22).toFloat(), 27f, headerRightPaint)

            // Left Team Badge (Royal Blue gradient + Gold edge) — auto-fit full smart name
            val leftBadge = RectF(12f, 44f, 156f, (h - 10).toFloat())
            canvas.drawRoundRect(leftBadge, 14f, 14f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                shader = LinearGradient(12f, 44f, 156f, (h - 10).toFloat(), Color.rgb(29, 78, 216), Color.rgb(30, 58, 138), Shader.TileMode.CLAMP)
            })
            canvas.drawRoundRect(leftBadge, 14f, 14f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE; strokeWidth = 1.8f; color = cyanBright
            })
            val leftTagText = smartBadgeLabel(teamA)
            val leftTagPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER
            }
            fitTextSize(leftTagPaint, leftTagText, 128f, 22f, 13f)
            canvas.drawText(leftTagText, 84f, 99f, leftTagPaint)

            // Right Team Badge (IPL Gold gradient) — auto-fit full smart name
            val rightBadge = RectF((w - 156).toFloat(), 44f, (w - 12).toFloat(), (h - 10).toFloat())
            canvas.drawRoundRect(rightBadge, 14f, 14f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                shader = LinearGradient((w - 156).toFloat(), 44f, (w - 12).toFloat(), (h - 10).toFloat(), iplGold, Color.rgb(234, 179, 8), Shader.TileMode.CLAMP)
            })
            val rightTagText = smartBadgeLabel(teamB)
            val rightTagPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = navyDeep; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER
            }
            fitTextSize(rightTagPaint, rightTagText, 128f, 22f, 13f)
            canvas.drawText(rightTagText, (w - 84).toFloat(), 99f, rightTagPaint)

            // Center Hero Score Box (480..800) with pulsing glowing gold border
            val centerRect = RectF(480f, 42f, 800f, (h - 8).toFloat())
            canvas.drawRoundRect(centerRect, 16f, 16f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                shader = LinearGradient(480f, 42f, 800f, (h - 8).toFloat(), Color.rgb(15, 23, 42), Color.rgb(30, 58, 138), Shader.TileMode.CLAMP)
            })
            canvas.drawRoundRect(centerRect, 16f, 16f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 2.4f + 1.4f * animPulse
                color = Color.argb((195 + 60 * animPulse).toInt(), 255, 199, 0)
            })

            if (flash.contains("PAUSED", ignoreCase = true)) {
                canvas.drawRoundRect(centerRect, 16f, 16f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(71, 85, 105) })
                canvas.drawText("STREAM PAUSED", 640f, 99f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = Color.WHITE; textSize = 26f; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER
                })
            } else {
                val scorePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = Color.WHITE; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER
                }
                fitTextSize(scorePaint, score, 290f, 46f, 30f)
                val oversPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = iplGold; textSize = 19f; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER
                }
                canvas.drawText(score, 640f, 92f, scorePaint)
                canvas.drawText(overs.replace("(", "").replace(")", "").uppercase(), 640f, 122f, oversPaint)
            }

            // Left Info Panel (168..470) — Striker with animated BAT icon + Non-Striker (AUTO-FIT, never clipped!)
            val batAngle = -35f + 10f * sin(animFrame * 0.22f)
            drawBatIcon(canvas, 178f, 71f, iplGold, batAngle)
            val bat1Paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            fitTextSize(bat1Paint, bat1, 276f, 20f, 12.5f)
            canvas.drawText(bat1, 192f, 77f, bat1Paint)

            val bat2Text = if (bat2.isNotEmpty()) bat2 else crr
            val bat2Paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = cyanBright; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            fitTextSize(bat2Paint, bat2Text, 290f, 18f, 12f)
            canvas.drawText(bat2Text, 172f, 116f, bat2Paint)

            // Right Info Panel (812..1114) — Bowler with spinning BALL icon + Last Balls (AUTO-FIT, never clipped!)
            val ballSpin = (animFrame * 14f) % 360f
            drawBallIcon(canvas, 822f, 70f, 7.8f, ballSpin)
            val bowlPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            fitTextSize(bowlPaint, bowlLine, 274f, 20f, 12.5f)
            canvas.drawText(bowlLine, 838f, 77f, bowlPaint)

            val rightSub = if (recentBalls.isNotEmpty()) "LAST: $recentBalls" else crr
            val rightSubPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = iplGold; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            }
            fitTextSize(rightSubPaint, rightSub, 294f, 16.5f, 11.5f)
            canvas.drawText(rightSub, 814f, 116f, rightSubPaint)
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
                attachScoreFilter()
                imageFilter?.setImage(bmp)
                imageFilter?.setAlpha(1f)
            }
            overlayUpdateCount += 1
        } catch (_: Exception) {
            try {
                attachScoreFilter()
                imageFilter?.setImage(bmp)
                imageFilter?.setAlpha(1f)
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

    private fun renderCenterBitmap(forceAnim: Boolean = false) {
        if (!surfaceReady) return
        val cf = centerFilter ?: return
        if (!overlayVisible) {
            cf.setAlpha(0f)
            return
        }
        val matchResult = (lastScoreArgs["result"] as? String) ?: ""
        val motmText = (lastScoreArgs["motm"] as? String) ?: ""
        val motsText = (lastScoreArgs["mots"] as? String) ?: ""
        val isFinalCard = (lastScoreArgs["isFinal"] as? Boolean) == true
        val hideResultCard = (lastScoreArgs["hideResultCard"] as? Boolean) == true
        val winnerTeam = (lastScoreArgs["winnerTeam"] as? String) ?: ""
        val loserTeam = (lastScoreArgs["loserTeam"] as? String) ?: ""
        val prizeFirst = (lastScoreArgs["prizeFirst"] as? String) ?: ""
        val prizeSecond = (lastScoreArgs["prizeSecond"] as? String) ?: ""
        val inningsBreak = (lastScoreArgs["inningsBreak"] as? String) ?: ""
        val flash = if (streamPaused) {
            ""
        } else if (matchResult.isNotEmpty()) {
            ""
        } else {
            (lastScoreArgs["flash"] as? String) ?: ""
        }
        val showResultCard = matchResult.isNotEmpty() && !hideResultCard
        val showSummary = (lastScoreArgs["showSummary"] as? Boolean) == true &&
            flash.isEmpty() && matchResult.isEmpty() && inningsBreak.isEmpty() && !streamPaused

        // Hide center overlay cleanly when no event, match result, or periodic summary card is active
        if (flash.isEmpty() && !showSummary && !showResultCard) {
            if (lastCenterSignature.isNotEmpty() || activeCenterKey.isNotEmpty()) {
                lastCenterSignature = ""
                activeCenterKey = ""
                cf.setAlpha(0f)
            }
            return
        }

        val summaryDurationMs = ((lastScoreArgs["summaryDurationMs"] as? Number)?.toLong() ?: 15000L).coerceIn(3000L, 20000L)
        val centerKey = when {
            showResultCard -> "result:$isFinalCard:$matchResult"
            flash.isNotEmpty() -> "flash:$flash"
            else -> "summary:${lastScoreArgs["summarySeq"] ?: 0}"
        }
        val nowMs = System.currentTimeMillis()
        if (centerKey != activeCenterKey) {
            activeCenterKey = centerKey
            centerAnimStartMs = nowMs
            centerAnimDurationMs = when {
                showResultCard -> 3600000L // stays ON smoothly during Final prize ceremony
                flash.isNotEmpty() -> 3000L
                else -> summaryDurationMs
            }
        }
        val elapsedMs = (nowMs - centerAnimStartMs).coerceAtLeast(0L)
        val remainMs = (centerAnimDurationMs - elapsedMs).coerceAtLeast(0L)
        val inMs = 420f
        val outMs = 460f
        var animScale = 1f
        var animOffsetY = 0f
        var animAlpha = 1f
        if (elapsedMs < inMs) {
            val u = (elapsedMs / inMs).coerceIn(0f, 1f)
            val inv = 1f - u
            // easeOutCubic for position/alpha, subtle easeOutBack for crisp IPL pop-in scale
            val easeCubic = 1f - inv * inv * inv
            val c1 = 1.45f
            val c3 = c1 + 1f
            val easeBack = 1f + c3 * inv * inv * (-inv) + c1 * inv * inv
            animScale = 0.78f + 0.22f * easeBack.coerceIn(0f, 1.1f)
            animOffsetY = 64f * (1f - easeCubic)
            animAlpha = easeCubic
        } else if (!showResultCard && remainMs < outMs) {
            val u = (remainMs / outMs).coerceIn(0f, 1f)
            // easeOut from end (i.e. easeIn as remaining drops to 0)
            val ease = u * u * u
            animScale = 0.86f + 0.14f * ease
            animOffsetY = 52f * (1f - ease)
            animAlpha = ease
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
        val bowlerLine = (lastScoreArgs["bowlerLine"] as? String) ?: ""
        val partnership = (lastScoreArgs["partnership"] as? String) ?: ""

        val sig = "$isFinalCard|$hideResultCard|$winnerTeam|$loserTeam|$prizeFirst|$prizeSecond|$matchResult|$motmText|$motsText|$flash|$showSummary|$score|$overs|$crr|$chase|$strikerLine|$nonStrikerLine|$bowlerLine|$partnership|$recentBalls"
        if (!forceAnim && sig == lastCenterSignature) {
            cf.setAlpha(animAlpha)
            return
        }
        lastCenterSignature = sig

        val w = 960
        val h = 420
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        canvas.save()
        canvas.translate(w / 2f, h / 2f + animOffsetY)
        canvas.scale(animScale, animScale)
        canvas.translate(-w / 2f, -h / 2f)
        val navyDeep = Color.rgb(9, 20, 54)
        val navyMid = Color.rgb(18, 42, 108)
        val iplGold = Color.rgb(255, 199, 0)
        val cyanBright = Color.rgb(56, 189, 248)
        val crimsonRed = Color.rgb(225, 29, 72)

        val pulse = 0.5f + 0.5f * sin(animFrame * 0.45f)

        if (showResultCard && isFinalCard) {
            // GRAND FINAL: Champion + Runner-Up + Prize Money + MOTM/MOTS + Ceremony Banner
            val cardRect = RectF(32f, 22f, (w - 32).toFloat(), (h - 22).toFloat())
            canvas.drawRoundRect(cardRect, 30f, 30f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                shader = LinearGradient(
                    cardRect.left, cardRect.top, cardRect.right, cardRect.bottom,
                    intArrayOf(Color.argb(222, 6, 14, 38), Color.argb(232, 18, 42, 108), Color.argb(222, 6, 14, 38)),
                    null, Shader.TileMode.CLAMP
                )
            })
            canvas.drawRoundRect(cardRect, 30f, 30f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE; strokeWidth = 6f; color = iplGold
            })

            // Header Banner
            val hdr = RectF(cardRect.left + 16f, cardRect.top + 14f, cardRect.right - 16f, cardRect.top + 66f)
            canvas.drawRoundRect(hdr, 16f, 16f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(230, 146, 64, 14) })
            val hdrText = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = iplGold; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER; letterSpacing = 0.08f
                setShadowLayer(6f, 0f, 2f, Color.argb(200, 0, 0, 0))
            }
            fitTextSize(hdrText, "GRAND FINAL • CHAMPION & PRIZE DISTRIBUTION", hdr.width() - 32f, 22f, 14f)
            canvas.drawText("GRAND FINAL • CHAMPION & PRIZE DISTRIBUTION", w / 2f, hdr.centerY() + 8f, hdrText)

            // Champion (Winner) Box
            val winBox = RectF(cardRect.left + 26f, cardRect.top + 82f, cardRect.right - 26f, cardRect.top + 150f)
            canvas.drawRoundRect(winBox, 16f, 16f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.argb(190, 22, 101, 52)
            })
            canvas.drawRoundRect(winBox, 16f, 16f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE; strokeWidth = 3f; color = iplGold
            })
            drawTrophyIcon(canvas, winBox.left + 40f, winBox.centerY(), 1.05f + 0.06f * pulse, iplGold)
            val champLabel = if (winnerTeam.isNotEmpty()) "WINNER: ${winnerTeam.uppercase()}" else "CHAMPION"
            val champFull = if (prizeFirst.isNotEmpty()) "$champLabel   •   PRIZE: $prizeFirst" else champLabel
            val champPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.LEFT
                setShadowLayer(8f, 0f, 2f, Color.argb(200, 0, 0, 0))
            }
            fitTextSize(champPaint, champFull, winBox.width() - 102f, 30f, 17f)
            canvas.drawText(champFull, winBox.left + 78f, winBox.centerY() + 10f, champPaint)

            // Runner-Up (Lost Final) Box
            val runBox = RectF(cardRect.left + 26f, cardRect.top + 162f, cardRect.right - 26f, cardRect.top + 224f)
            canvas.drawRoundRect(runBox, 16f, 16f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.argb(185, 30, 58, 138)
            })
            canvas.drawRoundRect(runBox, 16f, 16f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE; strokeWidth = 2.2f; color = cyanBright
            })
            val runLabel = if (loserTeam.isNotEmpty()) "RUNNER-UP: ${loserTeam.uppercase()}" else "RUNNER-UP"
            val runFull = if (prizeSecond.isNotEmpty()) "$runLabel   •   PRIZE: $prizeSecond" else runLabel
            val runPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.rgb(226, 232, 240); typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
                setShadowLayer(6f, 0f, 2f, Color.argb(190, 0, 0, 0))
            }
            fitTextSize(runPaint, runFull, runBox.width() - 40f, 26f, 15f)
            canvas.drawText(runFull, w / 2f, runBox.centerY() + 9f, runPaint)

            // Result margin line
            val marginPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = cyanBright; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
            }
            fitTextSize(marginPaint, matchResult.uppercase(), cardRect.width() - 64f, 22f, 14f)
            canvas.drawText(matchResult.uppercase(), w / 2f, cardRect.top + 258f, marginPaint)

            // Awards (MOTM / MOTS)
            val awardsList = mutableListOf<String>()
            if (motmText.isNotEmpty()) awardsList.add("★ MOTM: ${motmText.uppercase()}")
            if (motsText.isNotEmpty()) awardsList.add("★ MOTS: ${motsText.uppercase()}")
            if (awardsList.isNotEmpty()) {
                val awPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = iplGold; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                    textAlign = Paint.Align.CENTER
                }
                val awStr = awardsList.joinToString("   •   ")
                fitTextSize(awPaint, awStr, cardRect.width() - 64f, 23f, 14f)
                canvas.drawText(awStr, w / 2f, cardRect.top + 294f, awPaint)
            }

            // Bottom Strip
            val footRect = RectF(cardRect.left + 20f, cardRect.bottom - 62f, cardRect.right - 20f, cardRect.bottom - 14f)
            canvas.drawRoundRect(footRect, 14f, 14f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(200, 12, 30, 74) })
            canvas.drawRoundRect(footRect, 14f, 14f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE; strokeWidth = 2f; color = iplGold
            })
            val footPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = iplGold; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER
            }
            fitTextSize(footPaint, "PRIZE DISTRIBUTION LIVE  •  ${roundName.uppercase()}", footRect.width() - 32f, 19f, 12f)
            canvas.drawText("PRIZE DISTRIBUTION LIVE  •  ${roundName.uppercase()}", w / 2f, footRect.centerY() + 7f, footPaint)
        } else if (showResultCard) {
            // Crystal-Clear 60-Second Match Complete Result Card (Winner + Margin + Teams + Score + Awards)
            val cardRect = RectF(36f, 26f, (w - 36).toFloat(), (h - 26).toFloat())
            canvas.drawRoundRect(cardRect, 30f, 30f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                shader = LinearGradient(
                    cardRect.left, cardRect.top, cardRect.right, cardRect.bottom,
                    intArrayOf(Color.argb(215, 6, 14, 38), Color.argb(228, 18, 42, 108), Color.argb(215, 6, 14, 38)),
                    null, Shader.TileMode.CLAMP
                )
            })
            canvas.drawRoundRect(cardRect, 30f, 30f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE; strokeWidth = 5.5f; color = iplGold
            })

            // Header Banner
            val hdr = RectF(cardRect.left + 18f, cardRect.top + 16f, cardRect.right - 18f, cardRect.top + 70f)
            canvas.drawRoundRect(hdr, 16f, 16f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(225, 29, 78, 216) })
            val hdrText = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = iplGold; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER; letterSpacing = 0.08f
                setShadowLayer(6f, 0f, 2f, Color.argb(190, 0, 0, 0))
            }
            fitTextSize(hdrText, "MATCH COMPLETE  •  ${roundName.uppercase()}", hdr.width() - 36f, 23f, 14f)
            canvas.drawText("MATCH COMPLETE  •  ${roundName.uppercase()}", w / 2f, hdr.centerY() + 8f, hdrText)

            // Flanking Gold Trophies
            drawTrophyIcon(canvas, cardRect.left + 72f, h / 2f - 18f, 1.55f + 0.08f * pulse, iplGold)
            drawTrophyIcon(canvas, cardRect.right - 72f, h / 2f - 18f, 1.55f + 0.08f * pulse, iplGold)

            // Hero Winner + Margin (Runs / Wickets) Text
            val winPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
                setShadowLayer(12f, 0f, 3f, Color.argb(220, 0, 0, 0))
            }
            fitTextSize(winPaint, matchResult.uppercase(), cardRect.width() - 210f, 44f, 22f)
            canvas.drawText(matchResult.uppercase(), w / 2f, cardRect.top + 158f, winPaint)

            // Teams & Final Score Line
            val scorePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = cyanBright; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
                setShadowLayer(8f, 0f, 2f, Color.argb(190, 0, 0, 0))
            }
            val scoreLine = "${teams.uppercase()}   •   $score ${overs.replace("(", "").replace(")", "").uppercase()}"
            fitTextSize(scorePaint, scoreLine, cardRect.width() - 80f, 26f, 16f)
            canvas.drawText(scoreLine, w / 2f, cardRect.top + 220f, scorePaint)

            // Awards (MOTM / MOTS) when available
            val awardsList = mutableListOf<String>()
            if (motmText.isNotEmpty()) awardsList.add("★ MOTM: ${motmText.uppercase()}")
            if (motsText.isNotEmpty()) awardsList.add("★ MOTS: ${motsText.uppercase()}")
            if (awardsList.isNotEmpty()) {
                val awPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = iplGold; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                    textAlign = Paint.Align.CENTER
                    setShadowLayer(8f, 0f, 2f, Color.argb(190, 0, 0, 0))
                }
                val awStr = awardsList.joinToString("   •   ")
                fitTextSize(awPaint, awStr, cardRect.width() - 72f, 25f, 15f)
                canvas.drawText(awStr, w / 2f, cardRect.top + 278f, awPaint)
            }

            // Bottom Thank You Strip
            val footRect = RectF(cardRect.left + 20f, cardRect.bottom - 70f, cardRect.right - 20f, cardRect.bottom - 18f)
            canvas.drawRoundRect(footRect, 14f, 14f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(200, 12, 30, 74) })
            canvas.drawRoundRect(footRect, 14f, 14f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE; strokeWidth = 2f; color = cyanBright
            })
            val footPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = iplGold; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER
            }
            fitTextSize(footPaint, "CRICKETMITRA.IN  •  THANK YOU FOR WATCHING", footRect.width() - 36f, 20f, 13f)
            canvas.drawText("CRICKETMITRA.IN  •  THANK YOU FOR WATCHING", w / 2f, footRect.centerY() + 7f, footPaint)
        } else if (flash.isNotEmpty()) {
            val isWkt = flash.contains("WICKET", ignoreCase = true) || flash.contains("HAT-TRICK", ignoreCase = true)
            val isFreeHit = flash.contains("FREE HIT", ignoreCase = true) || flash.contains("NO BALL", ignoreCase = true)
            val isSix = flash.contains("SIX", ignoreCase = true)
            val isFour = flash.contains("FOUR", ignoreCase = true)

            val cStart = when {
                isWkt -> Color.argb(138, 136, 19, 55)
                isFreeHit && !isSix && !isFour -> Color.argb(138, 146, 64, 14)
                isSix -> Color.argb(138, 76, 29, 149)
                isFour -> Color.argb(138, 30, 58, 138)
                else -> Color.argb(138, 18, 42, 108)
            }
            val cEnd = when {
                isWkt -> Color.argb(158, 225, 29, 72)
                isFreeHit && !isSix && !isFour -> Color.argb(158, 245, 158, 11)
                isSix -> Color.argb(158, 168, 85, 247)
                isFour -> Color.argb(158, 14, 165, 233)
                else -> Color.argb(158, 16, 185, 129)
            }

            // Animated radiating translucent IPL burst halo behind card
            for (i in 0 until 12) {
                val ang = (i * 30.0 + animFrame * 3.5) * PI / 180.0
                val r1 = 158f + 16f * pulse
                val r2 = 224f + 22f * pulse
                val pRay = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = Color.argb((65 + 55 * pulse).toInt(), 255, 199, 0)
                    strokeWidth = 5.5f
                    strokeCap = Paint.Cap.ROUND
                }
                canvas.drawLine(
                    (w / 2f) + (cos(ang) * r1).toFloat(),
                    (h / 2f) + (sin(ang) * r1 * 0.68f).toFloat(),
                    (w / 2f) + (cos(ang) * r2).toFloat(),
                    (h / 2f) + (sin(ang) * r2 * 0.68f).toFloat(),
                    pRay
                )
            }

            val cardPadX = 68f - 10f * pulse
            val cardPadY = 66f - 8f * pulse
            val cardRect = RectF(cardPadX, cardPadY, w - cardPadX, h - cardPadY)
            // Translucent glass card fill so live match video shows clearly behind the animation
            canvas.drawRoundRect(cardRect, 36f, 36f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                shader = LinearGradient(cardRect.left, cardRect.top, cardRect.right, cardRect.bottom, intArrayOf(cStart, cEnd, cStart), null, Shader.TileMode.CLAMP)
            })
            // Sweeping diagonal broadcast shine
            val shineX = cardRect.left + ((animFrame * 32) % (cardRect.width().toInt() + 260)) - 130
            canvas.save()
            val clipPath = Path().apply { addRoundRect(cardRect, 36f, 36f, Path.Direction.CW) }
            canvas.clipPath(clipPath)
            val shinePath = Path().apply {
                moveTo(shineX.toFloat(), cardRect.top)
                lineTo(shineX + 75f, cardRect.top)
                lineTo(shineX - 25f, cardRect.bottom)
                lineTo(shineX - 100f, cardRect.bottom)
                close()
            }
            canvas.drawPath(shinePath, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(65, 255, 255, 255) })
            canvas.restore()

            canvas.drawRoundRect(cardRect, 36f, 36f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = 5.5f + 2.5f * pulse
                color = iplGold
            })

            val topLabel = when {
                isWkt -> "CRICKETMITRA  •  HOWZZAT!"
                isFreeHit && !isSix && !isFour -> "CRICKETMITRA  •  NO BALL"
                isSix -> "CRICKETMITRA  •  MAXIMUM"
                isFour -> "CRICKETMITRA  •  BOUNDARY"
                else -> "CRICKETMITRA  •  LIVE EVENT"
            }
            canvas.drawText(topLabel, w / 2f, cardRect.top + 52f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = iplGold; textSize = 24f; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER; letterSpacing = 0.12f
                setShadowLayer(8f, 0f, 2f, Color.argb(190, 0, 0, 0))
            })

            // Big Left Icon / Number Badge (translucent dark center)
            val badgeX = cardRect.left + 122f
            val badgeY = h / 2f + 12f
            if (isWkt) {
                drawStumpsIcon(canvas, badgeX, badgeY + 52f, 2.0f + 0.15f * pulse, Color.WHITE)
            } else if (isSix || isFour) {
                val rOuter = 66f + 6f * pulse
                canvas.drawCircle(badgeX, badgeY, rOuter, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = iplGold })
                canvas.drawCircle(badgeX, badgeY, rOuter - 8f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(185, 9, 20, 54) })
                canvas.drawText(if (isSix) "6" else "4", badgeX, badgeY + 30f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = iplGold; textSize = 86f; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER
                    setShadowLayer(8f, 0f, 2f, Color.argb(200, 0, 0, 0))
                })
            } else {
                drawBallIcon(canvas, badgeX, badgeY, 44f + 4f * pulse, (animFrame * 22f) % 360f)
            }

            // Main Hero Event Text
            val mainPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER; letterSpacing = 0.04f
                setShadowLayer(14f, 0f, 4f, Color.argb(220, 0, 0, 0))
            }
            fitTextSize(mainPaint, flash.uppercase(), cardRect.width() - 280f, 74f, 38f)
            canvas.drawText(flash.uppercase(), cardRect.left + 210f + (cardRect.width() - 240f) / 2f, h / 2f + 32f, mainPaint)

            // Subtitle with live score
            val subPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.argb(245, 255, 255, 255); typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
                setShadowLayer(8f, 0f, 2f, Color.argb(200, 0, 0, 0))
            }
            val subStr = "$teams  •  $score ${overs.replace("(", "").replace(")", "")}".uppercase()
            fitTextSize(subPaint, subStr, cardRect.width() - 80f, 22f, 14f)
            canvas.drawText(subStr, w / 2f, cardRect.bottom - 28f, subPaint)
        } else if (showSummary) {
            // Periodic IPL-Style Transparent Glass Match Summary Card (Partnership, Batters, Bowler, CRR, Target/Need)
            val cardRect = RectF(42f, 34f, (w - 42).toFloat(), (h - 34).toFloat())
            canvas.drawRoundRect(cardRect, 28f, 28f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                shader = LinearGradient(cardRect.left, cardRect.top, cardRect.right, cardRect.bottom, intArrayOf(Color.argb(156, 6, 14, 38), Color.argb(168, 18, 42, 108), Color.argb(156, 6, 14, 38)), null, Shader.TileMode.CLAMP)
            })
            canvas.drawRoundRect(cardRect, 28f, 28f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE; strokeWidth = 4.5f; color = iplGold
            })

            // Header bar (semi-transparent royal blue)
            val hdr = RectF(cardRect.left + 14f, cardRect.top + 14f, cardRect.right - 14f, cardRect.top + 66f)
            canvas.drawRoundRect(hdr, 16f, 16f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(175, 29, 78, 216) })
            val hdrText = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = iplGold; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER; letterSpacing = 0.08f
                setShadowLayer(6f, 0f, 2f, Color.argb(180, 0, 0, 0))
            }
            fitTextSize(hdrText, "2-OVER SUMMARY  •  ${roundName.uppercase()}", hdr.width() - 40f, 22f, 14f)
            canvas.drawText("2-OVER SUMMARY  •  ${roundName.uppercase()}", w / 2f, hdr.centerY() + 8f, hdrText)

            // Teams & Big Score row
            val teamPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = cyanBright; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                setShadowLayer(6f, 0f, 2f, Color.argb(180, 0, 0, 0))
            }
            fitTextSize(teamPaint, teams.uppercase(), 480f, 26f, 16f)
            canvas.drawText(teams.uppercase(), cardRect.left + 34f, cardRect.top + 118f, teamPaint)

            val scPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.RIGHT
                setShadowLayer(8f, 0f, 2f, Color.argb(190, 0, 0, 0))
            }
            val scStr = "$score ${overs.replace("(", "").replace(")", "").uppercase()}"
            fitTextSize(scPaint, scStr, 360f, 34f, 20f)
            canvas.drawText(scStr, cardRect.right - 34f, cardRect.top + 122f, scPaint)

            // Divider
            canvas.drawLine(cardRect.left + 30f, cardRect.top + 140f, cardRect.right - 30f, cardRect.top + 140f, Paint().apply {
                color = Color.argb(120, 255, 199, 0); strokeWidth = 2f
            })
            // Subtle center divider between BATTING & BOWLING
            canvas.drawLine(495f, cardRect.top + 154f, 495f, cardRect.bottom - 88f, Paint().apply {
                color = Color.argb(95, 56, 189, 248); strokeWidth = 2f
            })

            // Batters & Bowler Box
            val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = iplGold; textSize = 17f; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); letterSpacing = 0.08f
                setShadowLayer(6f, 0f, 2f, Color.argb(180, 0, 0, 0))
            }
            val rowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                setShadowLayer(6f, 0f, 2f, Color.argb(190, 0, 0, 0))
            }
            canvas.drawText("BATTING", cardRect.left + 34f, cardRect.top + 174f, labelPaint)
            drawBatIcon(canvas, cardRect.left + 44f, cardRect.top + 206f, iplGold, -35f + 8f * sin(animFrame * 0.25f))
            fitTextSize(rowPaint, strikerLine.ifEmpty { "BATTER UPDATING..." }, 415f, 24f, 15f)
            canvas.drawText(strikerLine.ifEmpty { "BATTER UPDATING..." }, cardRect.left + 64f, cardRect.top + 212f, rowPaint)

            fitTextSize(rowPaint, nonStrikerLine.ifEmpty { "" }, 420f, 22f, 14f)
            rowPaint.color = cyanBright
            if (nonStrikerLine.isNotEmpty()) {
                canvas.drawText(nonStrikerLine, cardRect.left + 34f, cardRect.top + 250f, rowPaint)
            }

            // Right column: Bowling figure & Recent Balls
            canvas.drawText("BOWLING", 520f, cardRect.top + 174f, labelPaint)
            drawBallIcon(canvas, 530f, cardRect.top + 205f, 9f, (animFrame * 18f) % 360f)
            rowPaint.color = Color.WHITE
            fitTextSize(rowPaint, bowlerLine.ifEmpty { "BOWLER UPDATING..." }, 365f, 24f, 15f)
            canvas.drawText(bowlerLine.ifEmpty { "BOWLER UPDATING..." }, 548f, cardRect.top + 212f, rowPaint)
            if (recentBalls.isNotEmpty()) {
                rowPaint.color = iplGold
                fitTextSize(rowPaint, "THIS OVER: $recentBalls", 370f, 20f, 13f)
                canvas.drawText("THIS OVER: $recentBalls", 520f, cardRect.top + 250f, rowPaint)
            }

            // Bottom Partnership + Run Rate + Chase Strip (semi-transparent)
            val footRect = RectF(cardRect.left + 18f, cardRect.bottom - 72f, cardRect.right - 18f, cardRect.bottom - 16f)
            canvas.drawRoundRect(footRect, 14f, 14f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(175, 12, 30, 74) })
            canvas.drawRoundRect(footRect, 14f, 14f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE; strokeWidth = 1.8f; color = cyanBright
            })
            val pText = if (partnership.isNotEmpty()) "PARTNERSHIP: $partnership" else crr
            val rText = when {
                chase.isNotEmpty() -> "$crr  •  $chase"
                proj.isNotEmpty() -> "$crr  •  $proj"
                else -> crr
            }
            val footPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = iplGold; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); textAlign = Paint.Align.CENTER
            }
            val combined = "$pText   |   $rText".uppercase()
            fitTextSize(footPaint, combined, footRect.width() - 36f, 22f, 13f)
            canvas.drawText(combined, w / 2f, footRect.centerY() + 8f, footPaint)
        }

        canvas.restore()

        val oldBmp = previousCenterBitmap
        previousCenterBitmap = bmp
        try {
            cf.setImage(bmp)
            cf.setAlpha(animAlpha)
        } catch (_: Exception) {
        }
        if (oldBmp != null && oldBmp !== bmp && !oldBmp.isRecycled) {
            mainHandler.postDelayed({
                try {
                    if (!oldBmp.isRecycled) oldBmp.recycle()
                } catch (_: Exception) {
                }
            }, 1200)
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
            "setPreviewQuality" -> {
                val reqW = call.argument<Int>("width") ?: 1920
                val reqH = call.argument<Int>("height") ?: 1080
                previewWidth = maxOf(reqW, reqH)
                previewHeight = minOf(reqW, reqH)
                if (!rtmpCamera2.isStreaming && surfaceReady) {
                    mainHandler.post { startCameraPreview(previewWidth, previewHeight) }
                }
                result.success(mapOf("width" to previewWidth, "height" to previewHeight, "resolution" to activeResLabel))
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
                    val width = call.argument<Int>("width") ?: 1920
                    val height = call.argument<Int>("height") ?: 1080
                    val bitrate = call.argument<Int>("bitrate") ?: 5500000
                    if (rtmpUrl.isEmpty() || streamKey.isEmpty()) {
                        result.error("INVALID_ARGS", "Missing RTMP URL or Stream Key", null)
                        return
                    }
                    // Strictly Landscape 16:9 broadcast output with 2s GOP keyframe interval (YouTube optimal sports motion)
                    val shortSide = minOf(width, height)
                    val longSide = maxOf(width, height)
                    maxVideoBitrate = bitrate.coerceIn(1500000, 6500000)
                    currentVideoBitrate = maxVideoBitrate
                    val encoderRot = computeLandscapeRotation()

                    // Match camera preview resolution to target encode resolution so 1080p is genuinely crisp 1080p
                    if (previewWidth != longSide || previewHeight != shortSide) {
                        try {
                            if (rtmpCamera2.isOnPreview) rtmpCamera2.stopPreview()
                            rtmpCamera2.startPreview(currentFacing, longSide, shortSide, encoderRot)
                            previewWidth = longSide
                            previewHeight = shortSide
                        } catch (_: Exception) {
                            try {
                                rtmpCamera2.startPreview(currentFacing, 1280, 720, encoderRot)
                                previewWidth = 1280
                                previewHeight = 720
                            } catch (_: Exception) {
                            }
                        }
                    }

                    var videoOk = try {
                        rtmpCamera2.prepareVideo(longSide, shortSide, 30, maxVideoBitrate, 2, encoderRot)
                    } catch (_: Exception) {
                        try {
                            rtmpCamera2.prepareVideo(longSide, shortSide, 30, maxVideoBitrate, encoderRot)
                        } catch (_: Exception) {
                            false
                        }
                    }
                    activeResLabel = "${shortSide}p 16:9"

                    if (!videoOk) {
                        maxVideoBitrate = 3200000
                        currentVideoBitrate = 3200000
                        videoOk = try {
                            rtmpCamera2.prepareVideo(1280, 720, 30, maxVideoBitrate, 2, encoderRot)
                        } catch (_: Exception) {
                            try {
                                rtmpCamera2.prepareVideo(1280, 720, 30, maxVideoBitrate, encoderRot)
                            } catch (_: Exception) {
                                false
                            }
                        }
                        activeResLabel = "720p 16:9"
                    }
                    if (!videoOk) {
                        maxVideoBitrate = 1800000
                        currentVideoBitrate = 1800000
                        videoOk = try {
                            rtmpCamera2.prepareVideo(854, 480, 30, maxVideoBitrate, encoderRot)
                        } catch (_: Exception) {
                            false
                        }
                        activeResLabel = "480p 16:9"
                    }

                    // Clean broadcast voice processor:
                    // 1) 2-pole cascaded ~180Hz HPF removes outdoor wind roar & mic bumps (independent L/R state)
                    // 2) Gentle ~10kHz LPF tames sharp hiss/static
                    // 3) RMS noise gate attenuates background wind/crowd murmur during pauses (prevents noise pumping)
                    // 4) Gentle RMS auto-gain (max 1.65x) keeps voice clear & steady with clean headroom
                    var preparedSampleRate = 48000
                    var preparedStereo = true
                    try {
                        rtmpCamera2.setCustomAudioEffect(object : CustomAudioEffect() {
                            private val hp1PrevIn = DoubleArray(2)
                            private val hp1PrevOut = DoubleArray(2)
                            private val hp2PrevIn = DoubleArray(2)
                            private val hp2PrevOut = DoubleArray(2)
                            private val lpPrevOut = DoubleArray(2)
                            private var currentGain = 1.15

                            override fun process(pcmBuffer: ByteArray): ByteArray {
                                val limit = pcmBuffer.size - 1
                                if (limit <= 0) return pcmBuffer
                                val sampleCount = (limit + 1) / 2
                                val chCount = if (preparedStereo) 2 else 1
                                // Exact 1-pole RC alphas derived from active sample rate
                                val hpAlpha = if (preparedSampleRate <= 44100) 0.974 else 0.976
                                val lpAlpha = if (preparedSampleRate <= 44100) 0.61 else 0.58
                                val gateThresholdRms = 520.0
                                val targetRms = 4200.0

                                // Pass 1: clean wind rumble + hiss per channel and measure block RMS energy
                                var sumSq = 0.0
                                var peak = 0.0
                                var sampleIdx = 0
                                var i = 0
                                while (i < limit) {
                                    val ch = sampleIdx % chCount
                                    val lo = pcmBuffer[i].toInt() and 0xFF
                                    val hi = pcmBuffer[i + 1].toInt()
                                    val raw = ((hi shl 8) or lo).toShort().toDouble()

                                    // 2-pole cascaded HPF (per-channel state eliminates L/R crosstalk)
                                    val h1 = hpAlpha * (hp1PrevOut[ch] + raw - hp1PrevIn[ch])
                                    hp1PrevIn[ch] = raw
                                    hp1PrevOut[ch] = h1
                                    val h2 = hpAlpha * (hp2PrevOut[ch] + h1 - hp2PrevIn[ch])
                                    hp2PrevIn[ch] = h1
                                    hp2PrevOut[ch] = h2

                                    // Gentle de-hiss LPF
                                    val clean = lpPrevOut[ch] + lpAlpha * (h2 - lpPrevOut[ch])
                                    lpPrevOut[ch] = clean

                                    val s = clean.toInt().coerceIn(-32768, 32767)
                                    pcmBuffer[i] = (s and 0xFF).toByte()
                                    pcmBuffer[i + 1] = ((s ushr 8) and 0xFF).toByte()
                                    sumSq += clean * clean
                                    val a = kotlin.math.abs(clean)
                                    if (a > peak) peak = a
                                    sampleIdx += 1
                                    i += 2
                                }

                                val rms = kotlin.math.sqrt(sumSq / sampleCount.coerceAtLeast(1))
                                val desiredGain = when {
                                    rms < gateThresholdRms -> {
                                        val ratio = (rms / gateThresholdRms).coerceIn(0.0, 1.0)
                                        0.30 + 0.70 * ratio * ratio
                                    }
                                    else -> (targetRms / rms).coerceIn(0.75, 1.65)
                                }
                                val alpha = if (desiredGain < currentGain) 0.30 else 0.06
                                currentGain += (desiredGain - currentGain) * alpha

                                val maxSafePeak = 26500.0
                                val blockGain = if (peak * currentGain > maxSafePeak && peak > 1.0) {
                                    (maxSafePeak / peak).coerceAtMost(currentGain)
                                } else {
                                    currentGain
                                }

                                // Pass 2: apply smooth linear gain
                                i = 0
                                while (i < limit) {
                                    val lo = pcmBuffer[i].toInt() and 0xFF
                                    val hi = pcmBuffer[i + 1].toInt()
                                    val s = ((hi shl 8) or lo).toShort().toDouble()
                                    val out = (s * blockGain).toInt().coerceIn(-26800, 26800)
                                    pcmBuffer[i] = (out and 0xFF).toByte()
                                    pcmBuffer[i + 1] = ((out ushr 8) and 0xFF).toByte()
                                    i += 2
                                }
                                return pcmBuffer
                            }
                        })
                    } catch (_: Exception) {
                    }

                    // Prefer MIC (less wind/ambient pickup than CAMCORDER) with NoiseSuppressor ON and EchoCanceler OFF
                    preparedSampleRate = 48000
                    preparedStereo = true
                    var audioOk = try {
                        rtmpCamera2.prepareAudio(MediaRecorder.AudioSource.MIC, 192000, 48000, true, false, true)
                    } catch (_: Exception) {
                        false
                    }
                    activeAudioLabel = "48kHz Stereo • CleanVoice"
                    if (!audioOk) {
                        preparedStereo = false
                        audioOk = try {
                            rtmpCamera2.prepareAudio(MediaRecorder.AudioSource.MIC, 160000, 48000, false, false, true)
                        } catch (_: Exception) {
                            false
                        }
                        activeAudioLabel = "48kHz Mono • CleanVoice"
                    }
                    if (!audioOk) {
                        preparedStereo = false
                        audioOk = try {
                            rtmpCamera2.prepareAudio(MediaRecorder.AudioSource.DEFAULT, 160000, 48000, false, false, true)
                        } catch (_: Exception) {
                            false
                        }
                        activeAudioLabel = "48kHz Voice • NS"
                    }
                    if (!audioOk) {
                        preparedStereo = false
                        audioOk = try {
                            rtmpCamera2.prepareAudio(MediaRecorder.AudioSource.CAMCORDER, 160000, 48000, false, false, true)
                        } catch (_: Exception) {
                            false
                        }
                        activeAudioLabel = "48kHz Cam • CleanVoice"
                    }
                    if (!audioOk) {
                        preparedStereo = true
                        audioOk = try {
                            rtmpCamera2.prepareAudio(192000, 48000, true, false, false)
                        } catch (_: Exception) {
                            false
                        }
                        activeAudioLabel = "48kHz Stereo • Clean"
                    }
                    if (!audioOk) {
                        preparedStereo = false
                        preparedSampleRate = 44100
                        audioOk = try {
                            rtmpCamera2.prepareAudio(128000, 44100, false, false, false)
                        } catch (_: Exception) {
                            false
                        }
                        activeAudioLabel = "44.1kHz Mono • Clean"
                    }

                    if (videoOk && audioOk) {
                        streamPaused = false
                        val fullUrl = if (rtmpUrl.endsWith("/")) "$rtmpUrl$streamKey" else "$rtmpUrl/$streamKey"
                        try {
                            BroadcastForegroundService.start(context, (lastScoreArgs["teams"] as? String) ?: "CricketMitra Live")
                        } catch (_: Exception) {
                        }
                        rtmpCamera2.startStream(fullUrl)
                        mainHandler.post {
                            try {
                                lastScoreSignature = ""
                                lastCenterSignature = ""
                                if (imageFilter == null || centerFilter == null) attachScoreFilter()
                                renderScoreBitmap()
                                renderCenterBitmap()
                                ensureAnimLoop()
                            } catch (_: Exception) {
                            }
                        }
                        result.success(mapOf("resolution" to activeResLabel, "audio" to activeAudioLabel))
                    } else {
                        result.error("PREPARE_FAILED", "Could not prepare video/audio encoder (video=$videoOk, audio=$audioOk). Check camera/mic permissions.", null)
                    }
                } catch (e: Exception) {
                    try {
                        BroadcastForegroundService.stop(context)
                    } catch (_: Exception) {
                    }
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
                streamPaused = false
                lanternOn = false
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
                    if (imageFilter == null || centerFilter == null) attachScoreFilter()
                    renderScoreBitmap()
                    renderCenterBitmap()
                    ensureAnimLoop()
                }
                result.success(true)
            }
            "setOverlayVisible" -> {
                overlayVisible = call.argument<Boolean>("visible") ?: true
                lastScoreSignature = ""
                lastCenterSignature = ""
                mainHandler.post {
                    if (overlayVisible) {
                        renderScoreBitmap()
                        renderCenterBitmap()
                        ensureAnimLoop()
                    } else {
                        stopAnimLoop()
                        imageFilter?.setAlpha(0f)
                        centerFilter?.setAlpha(0f)
                    }
                }
                result.success(true)
            }
            "setClarityFilter" -> {
                clarityFilterEnabled = call.argument<Boolean>("enabled") ?: true
                lastScoreSignature = ""
                lastCenterSignature = ""
                mainHandler.post {
                    attachScoreFilter()
                    renderScoreBitmap()
                    renderCenterBitmap()
                }
                result.success(clarityFilterEnabled)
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
                (currentVideoBitrate * 0.88).toInt().coerceAtLeast(1200000)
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
        mainHandler.post {
            try {
                BroadcastForegroundService.stop(context)
            } catch (_: Exception) {
            }
            channel.invokeMethod("onDisconnection", null)
        }
    }

    override fun onAuthError() {
        onConnectionFailed("YouTube RTMP authentication error")
    }

    override fun onAuthSuccess() {}

    override fun dispose() {
        stopAnimLoop()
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
        try {
            val cbmp = previousCenterBitmap
            previousCenterBitmap = null
            if (cbmp != null && !cbmp.isRecycled) cbmp.recycle()
        } catch (_: Exception) {
        }
    }
}
