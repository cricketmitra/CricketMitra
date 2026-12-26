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
import android.os.Handler
import android.os.Looper
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.SurfaceHolder
import android.view.View
import com.pedro.common.ConnectChecker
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
    private var clarityFilter: SharpnessFilterRender? = null
    private var clarityFilterEnabled: Boolean = true
    private var maxVideoBitrate: Int = 4500000
    private var currentVideoBitrate: Int = 4500000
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
                sharp.setSharpness(0.18f)
                rtmpCamera2.glInterface.addFilter(sharp)
                clarityFilter = sharp
            } catch (_: Exception) {
                clarityFilter = null
            }
        }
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

    private fun drawBatIcon(canvas: Canvas, cx: Float, cy: Float, color: Int) {
        canvas.save()
        canvas.translate(cx, cy)
        canvas.rotate(-35f)
        val blade = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color }
        canvas.drawRoundRect(RectF(-3.8f, -10f, 3.8f, 8f), 2f, 2f, blade)
        val handle = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = Color.WHITE }
        canvas.drawRoundRect(RectF(-1.5f, -18f, 1.5f, -9f), 1f, 1f, handle)
        canvas.restore()
    }

    private fun drawBallIcon(canvas: Canvas, cx: Float, cy: Float, r: Float) {
        val ball = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(225, 29, 72) }
        canvas.drawCircle(cx, cy, r, ball)
        val seam = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            style = Paint.Style.STROKE
            strokeWidth = 1.6f
        }
        canvas.save()
        canvas.translate(cx, cy)
        canvas.rotate(-35f)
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

            // Top slim header bar (LIVE dot + Stage + Year | Chase / CRR / Proj)
            val headerRect = RectF(10f, 6f, (w - 10).toFloat(), 38f)
            canvas.drawRoundRect(headerRect, 12f, 12f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(6, 14, 38) })
            canvas.drawCircle(26f, 22f, 6f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = crimsonRed })
            val headerLeftPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = iplGold; typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD); letterSpacing = 0.04f
            }
            val hLeftText = roundName.uppercase()
            fitTextSize(headerLeftPaint, hLeftText, 640f, 15.5f, 11.5f)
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
            fitTextSize(headerRightPaint, headerRightText, 540f, 15.5f, 11.5f)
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

            // Center Hero Score Box (480..800) with glowing gold border
            val centerRect = RectF(480f, 42f, 800f, (h - 8).toFloat())
            canvas.drawRoundRect(centerRect, 16f, 16f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                shader = LinearGradient(480f, 42f, 800f, (h - 8).toFloat(), Color.rgb(15, 23, 42), Color.rgb(30, 58, 138), Shader.TileMode.CLAMP)
            })
            canvas.drawRoundRect(centerRect, 16f, 16f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE; strokeWidth = 2.8f; color = iplGold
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

            // Left Info Panel (168..470) — Striker with BAT icon + Non-Striker (AUTO-FIT, never clipped!)
            drawBatIcon(canvas, 178f, 71f, iplGold)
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

            // Right Info Panel (812..1114) — Bowler with BALL icon + Last Balls (AUTO-FIT, never clipped!)
            drawBallIcon(canvas, 822f, 70f, 7.5f)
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
                    // Strictly Landscape 16:9 broadcast output with 2s GOP keyframe interval (YouTube optimal sports motion)
                    val shortSide = minOf(width, height)
                    val longSide = maxOf(width, height)
                    maxVideoBitrate = bitrate.coerceIn(1500000, 6000000)
                    currentVideoBitrate = maxVideoBitrate
                    val encoderRot = computeLandscapeRotation()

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

                    // 48kHz Stereo AAC-LC @ 192kbps + Hardware Echo Canceler & Noise Suppressor (best ground commentary & bat sound)
                    var audioOk = try {
                        rtmpCamera2.prepareAudio(192000, 48000, true, true, true)
                    } catch (_: Exception) {
                        false
                    }
                    activeAudioLabel = "48kHz Stereo HD"
                    if (!audioOk) {
                        audioOk = try {
                            rtmpCamera2.prepareAudio(192000, 48000, true, false, false)
                        } catch (_: Exception) {
                            false
                        }
                        activeAudioLabel = "48kHz Stereo 192k"
                    }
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
            "setClarityFilter" -> {
                clarityFilterEnabled = call.argument<Boolean>("enabled") ?: true
                lastScoreSignature = ""
                mainHandler.post {
                    attachScoreFilter()
                    renderScoreBitmap()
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
