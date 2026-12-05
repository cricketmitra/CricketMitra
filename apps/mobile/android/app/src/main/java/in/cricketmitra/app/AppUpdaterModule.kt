package `in`.cricketmitra.app

import android.content.Intent
import android.os.Build
import androidx.core.content.FileProvider
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

class AppUpdaterModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "AppUpdater"

  private fun getUpdateFile(): File = File(reactContext.cacheDir, "CricketMitra-update.apk")

  private fun emitProgress(progress: Int, downloadedBytes: Long, totalBytes: Long) {
    if (!reactContext.hasActiveReactInstance()) return
    val map = Arguments.createMap().apply {
      putInt("progress", progress)
      putDouble("downloadedMb", downloadedBytes / (1024.0 * 1024.0))
      putDouble("totalMb", totalBytes / (1024.0 * 1024.0))
    }
    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit("AppUpdateProgress", map)
  }

  @ReactMethod
  fun getCurrentVersion(promise: Promise) {
    try {
      val pInfo = reactContext.packageManager.getPackageInfo(reactContext.packageName, 0)
      val code = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        pInfo.longVersionCode.toInt()
      } else {
        @Suppress("DEPRECATION")
        pInfo.versionCode
      }
      val map = Arguments.createMap().apply {
        putInt("versionCode", code)
        putString("versionName", pInfo.versionName ?: "1.0.0")
      }
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("VERSION_ERR", e.message, e)
    }
  }

  @ReactMethod
  fun cleanupOldApk(promise: Promise) {
    try {
      val file = getUpdateFile()
      val deleted = if (file.exists()) file.delete() else false
      promise.resolve(deleted)
    } catch (e: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun downloadAndInstallApk(apkUrl: String, promise: Promise) {
    thread {
      try {
        val targetFile = getUpdateFile()
        if (targetFile.exists()) targetFile.delete()

        var currentUrl = apkUrl
        var connection: HttpURLConnection
        var redirects = 0
        while (true) {
          val url = URL(currentUrl)
          connection = url.openConnection() as HttpURLConnection
          connection.instanceFollowRedirects = false
          connection.connectTimeout = 20000
          connection.readTimeout = 30000
          connection.connect()
          val code = connection.responseCode
          if (code in 300..399 && redirects < 5) {
            val location = connection.getHeaderField("Location") ?: break
            connection.disconnect()
            currentUrl = location
            redirects++
          } else {
            break
          }
        }

        val totalBytes = connection.contentLength.toLong().coerceAtLeast(1L)
        var downloadedBytes = 0L
        var lastPct = -1

        connection.inputStream.use { input ->
          FileOutputStream(targetFile).use { output ->
            val buffer = ByteArray(16384)
            var bytesRead: Int
            while (input.read(buffer).also { bytesRead = it } != -1) {
              output.write(buffer, 0, bytesRead)
              downloadedBytes += bytesRead
              val pct = ((downloadedBytes * 100) / totalBytes).toInt().coerceIn(0, 100)
              if (pct != lastPct) {
                lastPct = pct
                emitProgress(pct, downloadedBytes, totalBytes)
              }
            }
          }
        }
        connection.disconnect()

        val uri = FileProvider.getUriForFile(
          reactContext,
          "${reactContext.packageName}.fileprovider",
          targetFile
        )
        val installIntent = Intent(Intent.ACTION_VIEW).apply {
          setDataAndType(uri, "application/vnd.android.package-archive")
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        reactContext.startActivity(installIntent)
        targetFile.deleteOnExit()
        promise.resolve(true)
      } catch (e: Exception) {
        promise.reject("DOWNLOAD_ERR", e.message, e)
      }
    }
  }
}
