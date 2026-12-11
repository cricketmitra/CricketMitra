package `in`.cricketmitra.app

import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.util.Base64
import androidx.core.content.FileProvider
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

class AppUpdaterModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext), ActivityEventListener {

  private var pendingImagePromise: Promise? = null
  private val PICK_IMAGE_REQUEST = 9481

  init {
    reactContext.addActivityEventListener(this)
  }

  override fun getName(): String = "AppUpdater"

  override fun onNewIntent(intent: Intent) {}

  override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
    if (requestCode != PICK_IMAGE_REQUEST) return
    val promise = pendingImagePromise ?: return
    pendingImagePromise = null

    if (resultCode != Activity.RESULT_OK || data?.data == null) {
      promise.resolve(null)
      return
    }

    val uri: Uri = data.data!!
    thread {
      try {
        val input = reactContext.contentResolver.openInputStream(uri)
        val original = BitmapFactory.decodeStream(input)
        input?.close()
        if (original == null) {
          promise.reject("IMAGE_DECODE_ERR", "Could not decode selected image")
          return@thread
        }
        val maxDim = 512
        val scale = minOf(maxDim.toFloat() / original.width, maxDim.toFloat() / original.height, 1f)
        val w = (original.width * scale).toInt().coerceAtLeast(1)
        val h = (original.height * scale).toInt().coerceAtLeast(1)
        val resized = if (scale < 1f) Bitmap.createScaledBitmap(original, w, h, true) else original

        val out = ByteArrayOutputStream()
        resized.compress(Bitmap.CompressFormat.JPEG, 82, out)
        val b64 = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
        val result = Arguments.createMap().apply {
          putString("base64", b64)
          putString("mimeType", "image/jpeg")
          putString("fileName", "profile_${System.currentTimeMillis()}.jpg")
        }
        promise.resolve(result)
      } catch (e: Exception) {
        promise.reject("IMAGE_PICK_ERR", e.message, e)
      }
    }
  }

  @ReactMethod
  fun pickImageBase64(promise: Promise) {
    val activity = currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "No active screen to open photo gallery")
      return
    }
    pendingImagePromise = promise
    try {
      val intent = Intent(Intent.ACTION_PICK, MediaStore.Images.Media.EXTERNAL_CONTENT_URI).apply {
        type = "image/*"
      }
      activity.startActivityForResult(intent, PICK_IMAGE_REQUEST)
    } catch (e: Exception) {
      pendingImagePromise = null
      promise.reject("PICK_INTENT_ERR", e.message, e)
    }
  }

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

        fun resolveRedirect(base: URL, location: String): URL =
          URL(base, location)

        fun openDownload(urlValue: String): HttpURLConnection {
          var currentUrl = urlValue
          var connection: HttpURLConnection
          var redirects = 0
          while (true) {
            val url = URL(currentUrl)
            connection = url.openConnection() as HttpURLConnection
            connection.instanceFollowRedirects = false
            connection.connectTimeout = 20000
            connection.readTimeout = 30000
            connection.setRequestProperty("Accept", "application/vnd.android.package-archive,*/*")
            connection.setRequestProperty("User-Agent", "CricketMitra-Android-Updater")
            connection.connect()
            val code = connection.responseCode
            if (code in 300..399 && redirects < 8) {
              val location = connection.getHeaderField("Location")
              if (location.isNullOrBlank()) break
              connection.disconnect()
              currentUrl = resolveRedirect(url, location).toString()
              redirects++
            } else {
              break
            }
          }
          return connection
        }

        val candidates = mutableListOf(apkUrl)
        val fileIdRegex = Regex("[?&]id=([^&]+)")
        fileIdRegex.find(apkUrl)?.groupValues?.get(1)?.let { fileId ->
          candidates += "https://drive.google.com/uc?export=download&id=$fileId"
        }

        var downloadedBytes = 0L
        var lastError: Exception? = null
        for (candidate in candidates.distinct()) {
          try {
            val candidateConnection = openDownload(candidate)
            val responseCode = candidateConnection.responseCode
            if (responseCode !in 200..299) {
              candidateConnection.disconnect()
              throw Exception("APK download server returned HTTP $responseCode")
            }

            val totalBytes = candidateConnection.contentLength.toLong().coerceAtLeast(1L)
            var lastPct = -1
            downloadedBytes = 0L
            candidateConnection.inputStream.use { input ->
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
            candidateConnection.disconnect()
            if (downloadedBytes < 1024 * 1024) {
              throw Exception("Downloaded APK is incomplete")
            }
            break
          } catch (e: Exception) {
            lastError = e
            targetFile.delete()
          }
        }

        if (downloadedBytes < 1024 * 1024) {
          throw lastError ?: Exception("Unable to download APK")
        }

        val signature = targetFile.inputStream().use {
          val buffer = ByteArray(4)
          val read = it.read(buffer)
          if (read == 4) buffer else ByteArray(0)
        }
        if (!(signature.size == 4 && signature[0] == 0x50.toByte() && signature[1] == 0x4B.toByte())) {
          targetFile.delete()
          throw Exception("Update server returned invalid APK data")
        }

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
