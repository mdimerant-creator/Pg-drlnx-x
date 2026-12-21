package com.example.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.R
import com.example.ui.components.AuroraAndSnowBackground
import com.example.ui.components.BotSelectionCard
import com.example.ui.components.ChristmasLightsGarland
import com.example.ui.components.NeonChristmasTree
import com.example.ui.components.PairingConsole
import com.example.ui.theme.FrostWhite
import com.example.ui.theme.MidnightAbyss
import com.example.ui.theme.MidnightCardGlass
import com.example.ui.theme.NeonChristmasGreen
import com.example.ui.theme.NeonIceBlue
import com.example.ui.theme.OrbitronFontFamily
import com.example.ui.theme.RoyalGold
import com.example.ui.theme.SnowWhite
import com.example.viewmodel.PairingViewModel
import kotlinx.coroutines.launch

@Composable
fun PairingScreen(
    viewModel: PairingViewModel = viewModel(),
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val scrollState = rememberScrollState()
    val consoleRequester = remember { BringIntoViewRequester() }
    val coroutineScope = rememberCoroutineScope()
    val onBotChosen: (String) -> Unit = { botId ->
        viewModel.selectBot(botId)
        coroutineScope.launch {
            consoleRequester.bringIntoView()
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MidnightAbyss),
    ) {
        // Full-screen animated Aurora Borealis + slow falling snow
        AuroraAndSnowBackground()

        // Main scrollable content safely padded for notch, status bar, nav bar, and IME
        BoxWithConstraints(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .imePadding(),
            contentAlignment = Alignment.TopCenter,
        ) {
            val isWideScreen = maxWidth >= 760.dp

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .widthIn(max = 980.dp)
                    .verticalScroll(scrollState)
                    .padding(horizontal = 16.dp, vertical = 6.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                // Festive neon Christmas lights garland on top
                ChristmasLightsGarland()

                Spacer(modifier = Modifier.height(6.dp))

                // Header with futuristic neon blue title + neon Christmas tree on the side
                HeaderBanner(modifier = Modifier.fillMaxWidth())

                Spacer(modifier = Modifier.height(22.dp))

                // Section label for bots
                SectionHeading(
                    text = stringResource(R.string.section_choose_bot),
                    modifier = Modifier.fillMaxWidth(),
                )

                Spacer(modifier = Modifier.height(12.dp))

                // 3 Bot Cards: responsive 3-column row on wide screens, stacked on phones
                if (isWideScreen) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(14.dp),
                    ) {
                        uiState.bots.forEach { bot ->
                            BotSelectionCard(
                                bot = bot,
                                isSelected = bot.id == uiState.selectedBotId,
                                onSelect = { onBotChosen(bot.id) },
                                modifier = Modifier.weight(1f),
                            )
                        }
                    }
                } else {
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(14.dp),
                    ) {
                        uiState.bots.forEach { bot ->
                            BotSelectionCard(
                                bot = bot,
                                isSelected = bot.id == uiState.selectedBotId,
                                onSelect = { onBotChosen(bot.id) },
                                modifier = Modifier.fillMaxWidth(),
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(24.dp))

                // Interactive Pairing Console
                PairingConsole(
                    uiState = uiState,
                    onPhoneChanged = viewModel::onPhoneNumberChanged,
                    onFillExample = viewModel::fillExampleNumber,
                    onClearPhone = viewModel::clearPhoneNumber,
                    onGenerateClick = viewModel::generatePairingCode,
                    onCodeCopied = viewModel::onCodeCopied,
                    onSimulateConnected = viewModel::simulateConnected,
                    modifier = Modifier
                        .widthIn(max = 620.dp)
                        .bringIntoViewRequester(consoleRequester),
                )

                Spacer(modifier = Modifier.height(26.dp))

                // Footer strictly matching user spec
                FooterSection(modifier = Modifier.fillMaxWidth())

                Spacer(modifier = Modifier.height(18.dp))
            }
        }
    }
}

@Composable
private fun HeaderBanner(modifier: Modifier = Modifier) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(22.dp))
            .background(
                brush = Brush.horizontalGradient(
                    colors = listOf(
                        MidnightCardGlass.copy(alpha = 0.45f),
                        MidnightAbyss.copy(alpha = 0.55f),
                    ),
                ),
            )
            .border(
                width = 1.dp,
                color = NeonIceBlue.copy(alpha = 0.35f),
                shape = RoundedCornerShape(22.dp),
            )
            .padding(horizontal = 14.dp, vertical = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Column(
            modifier = Modifier.weight(1f),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(
                text = stringResource(R.string.header_title),
                style = MaterialTheme.typography.displayLarge.copy(
                    fontFamily = OrbitronFontFamily,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 21.sp,
                    lineHeight = 27.sp,
                    letterSpacing = 1.5.sp,
                    color = SnowWhite,
                    shadow = Shadow(
                        color = NeonIceBlue,
                        offset = Offset(0f, 0f),
                        blurRadius = 22f,
                    ),
                ),
                textAlign = TextAlign.Center,
                modifier = Modifier.testTag("header_title"),
            )

            Spacer(modifier = Modifier.height(6.dp))

            Text(
                text = stringResource(R.string.header_subtitle),
                style = MaterialTheme.typography.labelMedium.copy(
                    color = NeonChristmasGreen,
                    fontSize = 10.sp,
                    letterSpacing = 1.8.sp,
                ),
                textAlign = TextAlign.Center,
            )

            Spacer(modifier = Modifier.height(8.dp))

            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(50.dp))
                    .background(RoyalGold.copy(alpha = 0.12f))
                    .border(1.dp, RoyalGold.copy(alpha = 0.55f), RoundedCornerShape(50.dp))
                    .padding(horizontal = 10.dp, vertical = 3.dp),
            ) {
                Text(
                    text = stringResource(R.string.owner_badge),
                    style = MaterialTheme.typography.labelSmall.copy(
                        color = RoyalGold,
                        fontSize = 10.sp,
                    ),
                )
            }
        }

        Spacer(modifier = Modifier.width(8.dp))

        // Futuristic neon Christmas tree on side
        NeonChristmasTree(
            modifier = Modifier.size(width = 62.dp, height = 78.dp),
        )
    }
}

@Composable
private fun SectionHeading(
    text: String,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Box(
            modifier = Modifier
                .width(4.dp)
                .height(18.dp)
                .clip(RoundedCornerShape(50.dp))
                .background(
                    brush = Brush.verticalGradient(
                        colors = listOf(NeonIceBlue, NeonChristmasGreen),
                    ),
                ),
        )
        Text(
            text = text,
            style = MaterialTheme.typography.labelLarge.copy(
                color = FrostWhite,
                letterSpacing = 1.6.sp,
                fontSize = 13.sp,
            ),
        )
    }
}

@Composable
private fun FooterSection(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(16.dp))
            .background(MidnightCardGlass.copy(alpha = 0.36f))
            .border(1.dp, NeonIceBlue.copy(alpha = 0.24f), RoundedCornerShape(16.dp))
            .padding(horizontal = 16.dp, vertical = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = stringResource(R.string.footer_text),
            style = MaterialTheme.typography.bodyMedium.copy(
                color = FrostWhite.copy(alpha = 0.9f),
                fontSize = 12.sp,
                textAlign = TextAlign.Center,
            ),
            textAlign = TextAlign.Center,
            modifier = Modifier.testTag("footer_text"),
        )
    }
}
