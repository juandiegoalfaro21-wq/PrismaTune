package com.prismatune.launcher

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.provider.MediaStore
import android.view.KeyEvent
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.JavascriptInterface
import androidx.activity.OnBackPressedCallback
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.getcapacitor.BridgeActivity
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * MainActivity nativa para PrismaTune Launcher (Capacitor + Android Kiosk/HOME).
 * - Solicita permisos de Bluetooth, Cámara, Micrófono y Almacenamiento multimedia.
 * - Expone el puente PrismaTuneStorage para verificar permisos y escanear carpetas/audios reales en MediaStore.
 * - Activa modo inmersivo de pantalla completa y mantiene la pantalla encendida.
 * - Intercepta el botón físico Atrás para regresar siempre a la pantalla principal de PrismaTune.
 * - Intercepta los botones físicos de Volumen para ajustar el volumen interno de PrismaTune
 *   sin alterar el volumen del sistema operativo del teléfono.
 */
class MainActivity : BridgeActivity() {

    private val PERMISSION_REQUEST_CODE = 1042

    inner class PrismaTuneStorageInterface {
        @JavascriptInterface
        fun hasAudioPermission(): Boolean {
            val perm = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                Manifest.permission.READ_MEDIA_AUDIO
            } else {
                Manifest.permission.READ_EXTERNAL_STORAGE
            }
            return ContextCompat.checkSelfPermission(
                this@MainActivity,
                perm
            ) == PackageManager.PERMISSION_GRANTED
        }

        @JavascriptInterface
        fun requestAudioPermission() {
            runOnUiThread {
                requestPrismaTunePermissions()
            }
        }

        @JavascriptInterface
        fun scanDeviceAudioJson(): String {
            if (!hasAudioPermission()) return "[]"
            val results = JSONArray()
            val projection = mutableListOf(
                MediaStore.Audio.Media._ID,
                MediaStore.Audio.Media.TITLE,
                MediaStore.Audio.Media.ARTIST,
                MediaStore.Audio.Media.ALBUM,
                MediaStore.Audio.Media.DURATION,
                MediaStore.Audio.Media.SIZE,
                MediaStore.Audio.Media.MIME_TYPE,
                MediaStore.Audio.Media.DISPLAY_NAME,
                MediaStore.Audio.Media.DATA
            )
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                projection.add(MediaStore.Audio.Media.BUCKET_DISPLAY_NAME)
            }

            val selection =
                "${MediaStore.Audio.Media.IS_MUSIC} != 0 OR ${MediaStore.Audio.Media.MIME_TYPE} LIKE 'audio/%'"
            val sortOrder = "${MediaStore.Audio.Media.DATE_ADDED} DESC"

            try {
                contentResolver.query(
                    MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                    projection.toTypedArray(),
                    selection,
                    null,
                    sortOrder
                )?.use { cursor ->
                    val idCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID)
                    val titleCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE)
                    val artistCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST)
                    val albumCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM)
                    val durationCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION)
                    val sizeCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.SIZE)
                    val mimeCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.MIME_TYPE)
                    val nameCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DISPLAY_NAME)
                    val dataCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DATA)
                    val bucketCol = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        cursor.getColumnIndex(MediaStore.Audio.Media.BUCKET_DISPLAY_NAME)
                    } else {
                        -1
                    }

                    val baseUrl = bridge?.localUrl ?: "https://localhost"

                    while (cursor.moveToNext()) {
                        val filePath = cursor.getString(dataCol) ?: continue
                        val fileObj = File(filePath)
                        if (!fileObj.exists() || fileObj.length() == 0L) continue

                        val parentDir = fileObj.parentFile
                        val bucketName = if (bucketCol >= 0) cursor.getString(bucketCol) else null
                        val folderName = bucketName?.takeIf { it.isNotBlank() }
                            ?: parentDir?.name
                            ?: "Música"

                        val item = JSONObject().apply {
                            put("id", cursor.getLong(idCol).toString())
                            put("title", cursor.getString(titleCol) ?: "")
                            put("artist", cursor.getString(artistCol) ?: "")
                            put("album", cursor.getString(albumCol) ?: "")
                            put("durationSec", cursor.getLong(durationCol) / 1000.0)
                            put("sizeBytes", cursor.getLong(sizeCol))
                            put("mimeType", cursor.getString(mimeCol) ?: "audio/mpeg")
                            put("fileName", cursor.getString(nameCol) ?: fileObj.name)
                            put("folderName", folderName)
                            put("folderPath", parentDir?.absolutePath ?: "/$folderName")
                            put("nativeUrl", "$baseUrl/_capacitor_file_${fileObj.absolutePath}")
                        }
                        results.put(item)
                    }
                }
            } catch (_: Exception) {
                return "[]"
            }

            return results.toString()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        enableImmersiveMode()
        bridge?.webView?.addJavascriptInterface(PrismaTuneStorageInterface(), "PrismaTuneStorage")
        requestPrismaTunePermissions()

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                bridge?.eval("window.dispatchEvent(new CustomEvent('prismatune:hardware-back'))", null)
            }
        })
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == PERMISSION_REQUEST_CODE) {
            bridge?.eval(
                "window.dispatchEvent(new CustomEvent('prismatune:storage-ready'))",
                null
            )
        }
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_VOLUME_UP) {
            bridge?.eval(
                "window.dispatchEvent(new CustomEvent('prismatune:volume-step', { detail: { delta: 0.05 } }))",
                null
            )
            return true
        }
        if (keyCode == KeyEvent.KEYCODE_VOLUME_DOWN) {
            bridge?.eval(
                "window.dispatchEvent(new CustomEvent('prismatune:volume-step', { detail: { delta: -0.05 } }))",
                null
            )
            return true
        }
        return super.onKeyDown(keyCode, event)
    }

    override fun onResume() {
        super.onResume()
        enableImmersiveMode()
        bridge?.eval("window.dispatchEvent(new CustomEvent('prismatune:storage-ready'))", null)
    }

    private fun enableImmersiveMode() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let { controller ->
                controller.hide(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
                controller.systemBarsBehavior =
                    WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = (
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    or View.SYSTEM_UI_FLAG_FULLSCREEN
                    or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                )
        }
    }

    private fun requestPrismaTunePermissions() {
        val required = mutableListOf(
            Manifest.permission.CAMERA,
            Manifest.permission.RECORD_AUDIO
        )

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            required.add(Manifest.permission.BLUETOOTH_SCAN)
            required.add(Manifest.permission.BLUETOOTH_CONNECT)
        } else {
            required.add(Manifest.permission.BLUETOOTH)
            required.add(Manifest.permission.BLUETOOTH_ADMIN)
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            required.add(Manifest.permission.READ_MEDIA_AUDIO)
            required.add(Manifest.permission.READ_MEDIA_IMAGES)
            required.add(Manifest.permission.READ_MEDIA_VIDEO)
        } else {
            required.add(Manifest.permission.READ_EXTERNAL_STORAGE)
        }

        val missing = required.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isNotEmpty()) {
            ActivityCompat.requestPermissions(this, missing.toTypedArray(), PERMISSION_REQUEST_CODE)
        } else {
            bridge?.eval(
                "window.dispatchEvent(new CustomEvent('prismatune:storage-ready'))",
                null
            )
        }
    }
}
