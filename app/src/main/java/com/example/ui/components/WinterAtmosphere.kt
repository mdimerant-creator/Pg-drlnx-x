package com.example.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.ui.theme.AuroraPurple
import com.example.ui.theme.MidnightAbyss
import com.example.ui.theme.MidnightDeep
import com.example.ui.theme.NeonChristmasGreen
import com.example.ui.theme.NeonIceBlue
import com.example.ui.theme.NeonRed
import com.example.ui.theme.RoyalGold
import com.example.ui.theme.SnowWhite
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

private data class SnowflakeSeed(
    val xFraction: Float,
    val yOffset: Float,
    val speed: Float,
    val radiusDp: Float,
    val alpha: Float,
    val swayAmp: Float,
    val phase: Float,
)

@Composable
fun AuroraAndSnowBackground(
    modifier: Modifier = Modifier,
) {
    val snowflakes = remember {
        val rng = Random(202612)
        List(52) {
            SnowflakeSeed(
                xFraction = rng.nextFloat(),
                yOffset = rng.nextFloat(),
                speed = 0.032f + rng.nextFloat() * 0.048f,
                radiusDp = 1.1f + rng.nextFloat() * 2.3f,
                alpha = 0.22f + rng.nextFloat() * 0.52f,
                swayAmp = 8f + rng.nextFloat() * 18f,
                phase = rng.nextFloat() * (2f * PI.toFloat()),
            )
        }
    }

    val infiniteTransition = rememberInfiniteTransition(label = "winter_atmosphere")
    val snowClock by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 28000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "snow_clock",
    )
    val auroraShift by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = (2f * PI.toFloat()),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 16000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "aurora_shift",
    )

    Canvas(modifier = modifier.fillMaxSize()) {
        val w = size.width
        val h = size.height

        // Deep midnight sky gradient — never white
        drawRect(
            brush = Brush.verticalGradient(
                colorStops = arrayOf(
                    0.0f to MidnightAbyss,
                    0.45f to MidnightDeep,
                    1.0f to MidnightAbyss,
                ),
            ),
        )

        // Slow-moving Aurora Borealis glowing curtains along top
        val waveA = sin(auroraShift)
        val waveB = cos(auroraShift * 0.8f + 1.1f)
        val waveC = sin(auroraShift * 0.6f + 2.4f)

        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(
                    NeonIceBlue.copy(alpha = 0.28f),
                    NeonIceBlue.copy(alpha = 0.08f),
                    Color.Transparent,
                ),
                center = Offset(w * (0.28f + 0.14f * waveA), h * (0.08f + 0.02f * waveB)),
                radius = w * 0.72f,
            ),
            radius = w * 0.72f,
            center = Offset(w * (0.28f + 0.14f * waveA), h * (0.08f + 0.02f * waveB)),
        )

        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(
                    NeonChristmasGreen.copy(alpha = 0.22f),
                    NeonChristmasGreen.copy(alpha = 0.06f),
                    Color.Transparent,
                ),
                center = Offset(w * (0.72f + 0.12f * waveB), h * (0.11f + 0.03f * waveC)),
                radius = w * 0.66f,
            ),
            radius = w * 0.66f,
            center = Offset(w * (0.72f + 0.12f * waveB), h * (0.11f + 0.03f * waveC)),
        )

        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(
                    AuroraPurple.copy(alpha = 0.24f),
                    AuroraPurple.copy(alpha = 0.05f),
                    Color.Transparent,
                ),
                center = Offset(w * (0.50f + 0.16f * waveC), h * (0.04f + 0.025f * waveA)),
                radius = w * 0.62f,
            ),
            radius = w * 0.62f,
            center = Offset(w * (0.50f + 0.16f * waveC), h * (0.04f + 0.025f * waveA)),
        )

        // Subtle curved aurora ribbon stroke
        val ribbonPath = Path().apply {
            val baseY = h * 0.12f
            moveTo(-20f, baseY + waveA * 22f)
            cubicTo(
                w * 0.28f, baseY - 38f + waveB * 30f,
                w * 0.68f, baseY + 46f + waveC * 28f,
                w + 20f, baseY - 12f + waveA * 26f,
            )
        }
        drawPath(
            path = ribbonPath,
            brush = Brush.horizontalGradient(
                colors = listOf(
                    Color.Transparent,
                    NeonIceBlue.copy(alpha = 0.22f),
                    NeonChristmasGreen.copy(alpha = 0.20f),
                    AuroraPurple.copy(alpha = 0.20f),
                    Color.Transparent,
                ),
            ),
            style = Stroke(width = 48.dp.toPx(), cap = StrokeCap.Round),
        )

        // Slow, soft falling snow across the entire screen
        snowflakes.forEach { flake ->
            val progress = (flake.yOffset + snowClock * flake.speed * 18f) % 1f
            val y = progress * (h + 40f) - 20f
            val sway = sin(snowClock * 2f * PI.toFloat() * 2f + flake.phase) * flake.swayAmp
            val x = (flake.xFraction * w + sway + w) % w
            val radius = flake.radiusDp.dp.toPx()

            drawCircle(
                color = SnowWhite.copy(alpha = flake.alpha * 0.3f),
                radius = radius * 2.1f,
                center = Offset(x, y),
            )
            drawCircle(
                color = SnowWhite.copy(alpha = flake.alpha),
                radius = radius,
                center = Offset(x, y),
            )
        }
    }
}

@Composable
fun ChristmasLightsGarland(
    modifier: Modifier = Modifier,
) {
    val transition = rememberInfiniteTransition(label = "garland_twinkle")
    val phase by transition.animateFloat(
        initialValue = 0f,
        targetValue = (2f * PI.toFloat()),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 2800, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "garland_phase",
    )

    val bulbColors = remember {
        listOf(NeonIceBlue, NeonChristmasGreen, RoyalGold, NeonRed)
    }

    Canvas(
        modifier = modifier
            .fillMaxWidth()
            .height(28.dp),
    ) {
        val w = size.width
        val h = size.height
        val wirePath = Path().apply {
            moveTo(0f, 6.dp.toPx())
            quadraticTo(w * 0.25f, h * 0.85f, w * 0.5f, 10.dp.toPx())
            quadraticTo(w * 0.75f, h * 0.85f, w, 6.dp.toPx())
        }
        drawPath(
            path = wirePath,
            color = NeonIceBlue.copy(alpha = 0.38f),
            style = Stroke(width = 1.4.dp.toPx(), cap = StrokeCap.Round),
        )

        val bulbCount = 13
        for (i in 0 until bulbCount) {
            val t = (i + 0.5f) / bulbCount
            val x = w * t
            val localSag = if (t < 0.5f) {
                val u = t / 0.5f
                4f * u * (1f - u)
            } else {
                val u = (t - 0.5f) / 0.5f
                4f * u * (1f - u)
            }
            val y = 8.dp.toPx() + localSag * (h * 0.44f)
            val color = bulbColors[i % bulbColors.size]
            val pulse = 0.55f + 0.45f * sin(phase + i * 0.9f)

            // Outer neon halo
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        color.copy(alpha = 0.65f * pulse),
                        Color.Transparent,
                    ),
                    center = Offset(x, y),
                    radius = 10.dp.toPx(),
                ),
                radius = 10.dp.toPx(),
                center = Offset(x, y),
            )
            // Core bulb
            drawCircle(
                color = color.copy(alpha = 0.85f + 0.15f * pulse),
                radius = 3.2.dp.toPx(),
                center = Offset(x, y),
            )
            drawCircle(
                color = SnowWhite.copy(alpha = 0.8f * pulse),
                radius = 1.1.dp.toPx(),
                center = Offset(x - 0.6.dp.toPx(), y - 0.6.dp.toPx()),
            )
        }
    }
}

@Composable
fun NeonChristmasTree(
    modifier: Modifier = Modifier,
) {
    val treeDesc = stringResource(R.string.cd_neon_tree)
    val transition = rememberInfiniteTransition(label = "neon_tree_pulse")
    val glow by transition.animateFloat(
        initialValue = 0.6f,
        targetValue = 1.0f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1900, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "tree_glow",
    )

    Canvas(
        modifier = modifier.semantics { contentDescription = treeDesc },
    ) {
        val w = size.width
        val h = size.height
        val cx = w / 2f

        // Ambient glow behind tree
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(
                    NeonChristmasGreen.copy(alpha = 0.28f * glow),
                    NeonIceBlue.copy(alpha = 0.10f * glow),
                    Color.Transparent,
                ),
                center = Offset(cx, h * 0.52f),
                radius = w * 0.62f,
            ),
            radius = w * 0.62f,
            center = Offset(cx, h * 0.52f),
        )

        // Futuristic neon triangle tiers
        val treeOutline = Path().apply {
            moveTo(cx, h * 0.18f)
            lineTo(cx + w * 0.28f, h * 0.44f)
            lineTo(cx + w * 0.13f, h * 0.44f)
            lineTo(cx + w * 0.36f, h * 0.66f)
            lineTo(cx + w * 0.17f, h * 0.66f)
            lineTo(cx + w * 0.44f, h * 0.85f)
            lineTo(cx - w * 0.44f, h * 0.85f)
            lineTo(cx - w * 0.17f, h * 0.66f)
            lineTo(cx - w * 0.36f, h * 0.66f)
            lineTo(cx - w * 0.13f, h * 0.44f)
            lineTo(cx - w * 0.28f, h * 0.44f)
            close()
        }

        drawPath(
            path = treeOutline,
            brush = Brush.verticalGradient(
                colors = listOf(
                    NeonIceBlue.copy(alpha = 0.25f),
                    NeonChristmasGreen.copy(alpha = 0.22f),
                ),
            ),
        )
        drawPath(
            path = treeOutline,
            brush = Brush.verticalGradient(
                colors = listOf(NeonIceBlue, NeonChristmasGreen),
            ),
            style = Stroke(
                width = 2.dp.toPx(),
                join = StrokeJoin.Round,
                cap = StrokeCap.Round,
            ),
        )

        // Neon trunk
        drawLine(
            color = RoyalGold.copy(alpha = 0.85f),
            start = Offset(cx, h * 0.85f),
            end = Offset(cx, h * 0.96f),
            strokeWidth = 3.5.dp.toPx(),
            cap = StrokeCap.Round,
        )

        // Gold star on apex
        val starCenter = Offset(cx, h * 0.12f)
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(RoyalGold.copy(alpha = 0.7f * glow), Color.Transparent),
                center = starCenter,
                radius = w * 0.22f,
            ),
            radius = w * 0.22f,
            center = starCenter,
        )
        val starR = w * 0.11f
        val starPath = Path().apply {
            moveTo(starCenter.x, starCenter.y - starR)
            lineTo(starCenter.x + starR * 0.35f, starCenter.y - starR * 0.35f)
            lineTo(starCenter.x + starR, starCenter.y)
            lineTo(starCenter.x + starR * 0.35f, starCenter.y + starR * 0.35f)
            lineTo(starCenter.x, starCenter.y + starR)
            lineTo(starCenter.x - starR * 0.35f, starCenter.y + starR * 0.35f)
            lineTo(starCenter.x - starR, starCenter.y)
            lineTo(starCenter.x - starR * 0.35f, starCenter.y - starR * 0.35f)
            close()
        }
        drawPath(path = starPath, color = RoyalGold)

        // Tiny neon ornaments
        val ornaments = listOf(
            Triple(Offset(cx - w * 0.10f, h * 0.40f), NeonRed, 2.2.dp.toPx()),
            Triple(Offset(cx + w * 0.13f, h * 0.56f), RoyalGold, 2.4.dp.toPx()),
            Triple(Offset(cx - w * 0.18f, h * 0.75f), NeonIceBlue, 2.4.dp.toPx()),
            Triple(Offset(cx + w * 0.19f, h * 0.79f), NeonRed, 2.2.dp.toPx()),
        )
        ornaments.forEach { (pos, col, rad) ->
            drawCircle(color = col.copy(alpha = glow), radius = rad, center = pos)
        }
    }
}
