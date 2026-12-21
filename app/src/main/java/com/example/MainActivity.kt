package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.ui.graphics.toArgb
import com.example.ui.PairingScreen
import com.example.ui.theme.DrlnxPairingTheme
import com.example.ui.theme.MidnightAbyss

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(MidnightAbyss.copy(alpha = 0f).toArgb()),
            navigationBarStyle = SystemBarStyle.dark(MidnightAbyss.copy(alpha = 0f).toArgb()),
        )
        setContent {
            DrlnxPairingTheme {
                PairingScreen()
            }
        }
    }
}
