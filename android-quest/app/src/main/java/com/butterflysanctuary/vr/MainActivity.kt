package com.butterflysanctuary.vr

import android.app.Activity
import android.content.Intent
import android.content.res.AssetManager
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.net.URLDecoder
import kotlin.concurrent.thread

object LocalAssetServer {
    @Volatile
    private var running = false
    const val PORT = 8765

    fun startIfNeeded(assets: AssetManager) {
        if (running) return
        synchronized(this) {
            if (running) return
            running = true
            thread(isDaemon = true, name = "ButterflyLocalHttpServer") {
                try {
                    val server = ServerSocket(PORT, 50, InetAddress.getByName("127.0.0.1"))
                    while (running) {
                        val client = server.accept()
                        thread(isDaemon = true) { handleClient(client, assets) }
                    }
                } catch (_: Exception) {
                    running = false
                }
            }
        }
    }

    private fun handleClient(socket: Socket, assets: AssetManager) {
        socket.use { s ->
            val reader = BufferedReader(InputStreamReader(s.getInputStream()))
            val reqLine = reader.readLine() ?: return
            val parts = reqLine.split(" ")
            if (parts.size < 2) return

            val method = parts[0].uppercase()
            var rawPath = parts[1].substringBefore("?")
            rawPath = URLDecoder.decode(rawPath, "UTF-8")
            if (rawPath == "/" || rawPath.isEmpty()) rawPath = "/index.html"
            val safePath = rawPath.trimStart('/').replace("..", "")

            val bytes = try {
                assets.open("www/$safePath").use { it.readBytes() }
            } catch (_: Exception) {
                if (safePath.contains(".")) {
                    val out = s.getOutputStream()
                    out.write("HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".toByteArray())
                    out.flush()
                    return
                }
                assets.open("www/index.html").use { it.readBytes() }
            }

            val mime = when {
                safePath.endsWith(".html") -> "text/html; charset=utf-8"
                safePath.endsWith(".js") || safePath.endsWith(".mjs") -> "application/javascript; charset=utf-8"
                safePath.endsWith(".css") -> "text/css; charset=utf-8"
                safePath.endsWith(".json") || safePath.endsWith(".webmanifest") -> "application/manifest+json; charset=utf-8"
                safePath.endsWith(".svg") -> "image/svg+xml"
                safePath.endsWith(".png") -> "image/png"
                safePath.endsWith(".jpg") || safePath.endsWith(".jpeg") -> "image/jpeg"
                safePath.endsWith(".woff2") -> "font/woff2"
                safePath.endsWith(".woff") -> "font/woff"
                safePath.endsWith(".ico") -> "image/x-icon"
                else -> "application/octet-stream"
            }

            val out = s.getOutputStream()
            val header =
                "HTTP/1.1 200 OK\r\n" +
                    "Content-Type: $mime\r\n" +
                    "Content-Length: ${bytes.size}\r\n" +
                    "Cache-Control: no-cache\r\n" +
                    "Connection: close\r\n\r\n"
            out.write(header.toByteArray(Charsets.UTF_8))
            if (method != "HEAD") {
                out.write(bytes)
            }
            out.flush()
        }
    }
}

class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        LocalAssetServer.startIfNeeded(applicationContext.assets)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor("#0D1915"))
            setPadding(64, 64, 64, 64)
        }

        val title = TextView(this).apply {
            text = "باغ پروانه‌ها VR"
            textSize = 24f
            setTextColor(Color.parseColor("#FDE68A"))
            gravity = Gravity.CENTER
        }

        val subtitle = TextView(this).apply {
            text = "نسخه آفلاین متا کوئست ۲"
            textSize = 15f
            setTextColor(Color.parseColor("#D1FAE5"))
            gravity = Gravity.CENTER
            setPadding(0, 12, 0, 36)
        }

        val btn = Button(this).apply {
            text = "ورود به بازی VR"
            setOnClickListener { openGameInQuestBrowser() }
        }

        root.addView(title)
        root.addView(subtitle)
        root.addView(btn)
        setContentView(root)

        window.decorView.postDelayed({ openGameInQuestBrowser() }, 200)
    }

    private fun openGameInQuestBrowser() {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse("http://localhost:${LocalAssetServer.PORT}"))
        startActivity(intent)
    }
}
