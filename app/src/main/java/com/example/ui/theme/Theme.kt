package com.example.ui.theme

import android.app.Activity
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.dp
import androidx.core.view.WindowCompat

private val DrlnxColorScheme = darkColorScheme(
    primary = NeonIceBlue,
    onPrimary = MidnightAbyss,
    primaryContainer = MidnightDeep,
    onPrimaryContainer = NeonIceBlue,
    secondary = NeonChristmasGreen,
    onSecondary = MidnightAbyss,
    secondaryContainer = MidnightCardGlass,
    onSecondaryContainer = NeonChristmasGreen,
    tertiary = RoyalGold,
    onTertiary = MidnightAbyss,
    background = MidnightAbyss,
    onBackground = SnowWhite,
    surface = MidnightDeep,
    onSurface = SnowWhite,
    surfaceVariant = MidnightCardGlass,
    onSurfaceVariant = FrostWhite,
    error = NeonRed,
    onError = SnowWhite,
    outline = NeonIceBlue,
    outlineVariant = MidnightCardGlass,
)

private val DrlnxShapes = Shapes(
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(18.dp),
    large = RoundedCornerShape(24.dp),
    extraLarge = RoundedCornerShape(28.dp),
)

@Composable
fun DrlnxPairingTheme(
    content: @Composable () -> Unit,
) {
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as? Activity)?.window
            if (window != null) {
                val controller = WindowCompat.getInsetsController(window, view)
                controller.isAppearanceLightStatusBars = false
                controller.isAppearanceLightNavigationBars = false
            }
        }
    }

    MaterialTheme(
        colorScheme = DrlnxColorScheme,
        typography = AppTypography,
        shapes = DrlnxShapes,
        content = content,
    )
}
