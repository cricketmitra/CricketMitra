package `in`.cricketmitra.app

import android.app.Activity
import android.app.KeyguardManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.Signature
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.view.WindowManager
import androidx.core.app.NotificationCompat
import androidx.core.content.FileProvider
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.security.MessageDigest

class MainActivity : FlutterActivity() {
    private val channelName = "in.cricketmitra.app/updater"
    private val broadcastChannelName = "in.cricketmitra.app/broadcast"
    private val securityChannelName = "in.cricketmitra.app/security"
    private val deviceLockRequestCode = 4091
    private var pendingLockResult: MethodChannel.Result? = null

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == deviceLockRequestCode) {
            val cb = pendingLockResult
            pendingLockResult = null
            cb?.success(resultCode == Activity.RESULT_OK)
        }
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, securityChannelName)
            .setMethodCallHandler { call, result ->
                val km = getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager
                when (call.method) {
                    "isDeviceSecure" -> {
                        val secure = km?.isDeviceSecure == true
                        result.success(secure)
                    }
                    "authenticateDevice" -> {
                        if (km == null || !km.isDeviceSecure) {
                            result.success(true)
                            return@setMethodCallHandler
                        }
                        if (pendingLockResult != null) {
                            result.success(false)
                            return@setMethodCallHandler
                        }
                        val title = call.argument<String>("title") ?: "Unlock Cricket Mitra"
                        val subtitle = call.argument<String>("subtitle") ?: "Verify with Fingerprint, Face or Phone PIN"
                        @Suppress("DEPRECATION")
                        val intent = km.createConfirmDeviceCredentialIntent(title, subtitle)
                        if (intent == null) {
                            result.success(true)
                            return@setMethodCallHandler
                        }
                        pendingLockResult = result
                        try {
                            @Suppress("DEPRECATION")
                            startActivityForResult(intent, deviceLockRequestCode)
                        } catch (_: Exception) {
                            pendingLockResult = null
                            result.success(true)
                        }
                    }
                    else -> result.notImplemented()
                }
            }
        flutterEngine.platformViewsController.registry.registerViewFactory(
            "in.cricketmitra.app/burnin_camera_view",
            BurnInCameraViewFactory(flutterEngine.dartExecutor.binaryMessenger)
        )
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "in.cricketmitra.app/notify")
            .setMethodCallHandler { call, result ->
                if (call.method == "showLocalNotification") {
                    val title = call.argument<String>("title") ?: "Cricket Mitra"
                    val body = call.argument<String>("body") ?: ""
                    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                    val channelId = "cricketmitra_alerts"
                    val soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        val ch = NotificationChannel(channelId, "Match & Tournament Alerts", NotificationManager.IMPORTANCE_HIGH).apply {
                            enableVibration(true)
                            setSound(soundUri, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build())
                        }
                        nm.createNotificationChannel(ch)
                    }
                    val notif = NotificationCompat.Builder(this, channelId)
                        .setSmallIcon(applicationInfo.icon)
                        .setContentTitle(title)
                        .setContentText(body)
                        .setAutoCancel(true)
                        .setPriority(NotificationCompat.PRIORITY_HIGH)
                        .setSound(soundUri)
                        .build()
                    nm.notify((System.currentTimeMillis() % 100000).toInt(), notif)
                    result.success(true)
                } else {
                    result.notImplemented()
                }
            }
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, channelName)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "getVersionInfo" -> {
                        val pkgInfo = packageManager.getPackageInfo(packageName, 0)
                        val code = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                            pkgInfo.longVersionCode.toInt()
                        } else {
                            @Suppress("DEPRECATION")
                            pkgInfo.versionCode
                        }
                        result.success(
                            mapOf(
                                "versionCode" to code,
                                "versionName" to (pkgInfo.versionName ?: "2.0.0")
                            )
                        )
                    }
                    "installApk" -> {
                        val path = call.argument<String>("path")
                        if (path.isNullOrEmpty()) {
                            result.error("INVALID_PATH", "APK path is empty", null)
                            return@setMethodCallHandler
                        }
                        val updatesDir = File(cacheDir, "updates").canonicalFile
                        val file = try {
                            File(path).canonicalFile
                        } catch (e: Exception) {
                            result.error("INVALID_PATH", "Invalid APK path", null)
                            return@setMethodCallHandler
                        }
                        if (!file.path.startsWith(updatesDir.path + File.separator) || !file.exists()) {
                            result.error("INVALID_PATH", "APK must be inside the app update directory", null)
                            return@setMethodCallHandler
                        }
                        if (!isVerifiedUpdateApk(file)) {
                            result.error("INVALID_APK", "Downloaded APK failed package and signature verification", null)
                            return@setMethodCallHandler
                        }
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !packageManager.canRequestPackageInstalls()) {
                            val permIntent = Intent(
                                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                Uri.parse("package:$packageName")
                            ).apply {
                                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            }
                            startActivity(permIntent)
                            result.error("PERMISSION_REQUIRED", "Please allow 'Install unknown apps' for CricketMitra and tap Update again.", null)
                            return@setMethodCallHandler
                        }
                        val uri = FileProvider.getUriForFile(
                            this,
                            "$packageName.fileprovider",
                            file
                        )
                        val intent = Intent(Intent.ACTION_VIEW).apply {
                            setDataAndType(uri, "application/vnd.android.package-archive")
                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        }
                        startActivity(intent)
                        result.success(true)
                    }
                    else -> result.notImplemented()
                }
            }

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, broadcastChannelName)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "setKeepScreenOn" -> {
                        val enabled = call.argument<Boolean>("enabled") ?: false
                        runOnUiThread {
                            if (enabled) {
                                window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                            } else {
                                window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                            }
                        }
                        result.success(true)
                    }
                    "isDndPermissionGranted" -> {
                        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                        val granted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            nm.isNotificationPolicyAccessGranted
                        } else {
                            true
                        }
                        result.success(granted)
                    }
                    "openDndSettings" -> {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            val intent = Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS).apply {
                                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            }
                            startActivity(intent)
                        }
                        result.success(true)
                    }
                    "setDndMode" -> {
                        val enabled = call.argument<Boolean>("enabled") ?: false
                        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            if (!nm.isNotificationPolicyAccessGranted) {
                                result.success(false)
                                return@setMethodCallHandler
                            }
                            nm.setInterruptionFilter(
                                if (enabled) NotificationManager.INTERRUPTION_FILTER_NONE
                                else NotificationManager.INTERRUPTION_FILTER_ALL
                            )
                        }
                        result.success(true)
                    }
                    else -> result.notImplemented()
                }
            }
    }

    private fun isVerifiedUpdateApk(file: File): Boolean {
        return try {
            val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageManager.GET_SIGNING_CERTIFICATES
            } else {
                @Suppress("DEPRECATION")
                PackageManager.GET_SIGNATURES
            }
            val archive = packageManager.getPackageArchiveInfo(file.path, flags) ?: return false
            if (archive.packageName != packageName) return false
            val current = packageManager.getPackageInfo(packageName, flags)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                val archiveVersion = archive.longVersionCode
                val currentVersion = current.longVersionCode
                if (archiveVersion < currentVersion) return false
                val apkSigners = signersOf(archive)
                val currentSigners = signersOf(current)
                if (apkSigners.isEmpty() || currentSigners.isEmpty()) return false
                currentSigners.all { cur ->
                    apkSigners.any { apk -> MessageDigest.isEqual(cur, apk) }
                }
            } else {
                @Suppress("DEPRECATION")
                val apkVersion = archive.versionCode
                @Suppress("DEPRECATION")
                val currentVersion = current.versionCode
                if (apkVersion < currentVersion) return false
                val apkSigners = legacySignersOf(archive)
                val currentSigners = legacySignersOf(current)
                if (apkSigners.isEmpty() || currentSigners.isEmpty()) return false
                currentSigners.all { cur ->
                    apkSigners.any { apk -> MessageDigest.isEqual(cur, apk) }
                }
            }
        } catch (e: Exception) {
            false
        }
    }

    private fun signersOf(info: android.content.pm.PackageInfo): List<ByteArray> {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return legacySignersOf(info)
        val signingInfo = info.signingInfo ?: return emptyList()
        val signatures: Array<Signature> = if (signingInfo.hasMultipleSigners()) {
            signingInfo.apkContentsSigners
        } else {
            signingInfo.signingCertificateHistory
        }
        return signatures.map { it.toByteArray() }
    }

    @Suppress("DEPRECATION")
    private fun legacySignersOf(info: android.content.pm.PackageInfo): List<ByteArray> {
        val signatures = info.signatures ?: return emptyList()
        return signatures.map { it.toByteArray() }
    }
}
