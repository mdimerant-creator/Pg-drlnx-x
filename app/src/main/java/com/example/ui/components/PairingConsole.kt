package com.example.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Key
import androidx.compose.material.icons.rounded.PhoneAndroid
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.ui.theme.FrostWhite
import com.example.ui.theme.JetBrainsMonoFontFamily
import com.example.ui.theme.MidnightAbyss
import com.example.ui.theme.MidnightCardGlass
import com.example.ui.theme.MidnightCodeBox
import com.example.ui.theme.MistSlate
import com.example.ui.theme.NeonChristmasGreen
import com.example.ui.theme.NeonIceBlue
import com.example.ui.theme.NeonRed
import com.example.ui.theme.OrbitronFontFamily
import com.example.ui.theme.RoyalGold
import com.example.ui.theme.SnowWhite
import com.example.viewmodel.EXAMPLE_PHONE_NUMBER
import com.example.viewmodel.PairingStatus
import com.example.viewmodel.PairingUiState

@Composable
fun PairingConsole(
    uiState: PairingUiState,
    onPhoneChanged: (String) -> Unit,
    onFillExample: () -> Unit,
    onClearPhone: () -> Unit,
    onGenerateClick: () -> Unit,
    onCodeCopied: () -> Unit,
    onSimulateConnected: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val focusManager = LocalFocusManager.current
    val clipboardManager = LocalClipboardManager.current
    val panelShape = RoundedCornerShape(24.dp)
    val selectedBotName = stringResource(uiState.selectedBot.nameRes)
    val isGenerating = uiState.pairingStatus is PairingStatus.Generating

    Box(
        modifier = modifier
            .fillMaxWidth()
            .shadow(
                elevation = 16.dp,
                shape = panelShape,
                ambientColor = NeonIceBlue.copy(alpha = 0.35f),
                spotColor = NeonIceBlue.copy(alpha = 0.35f),
            )
            .clip(panelShape)
            .background(
                brush = Brush.verticalGradient(
                    colors = listOf(
                        MidnightCardGlass.copy(alpha = 0.72f),
                        MidnightAbyss.copy(alpha = 0.88f),
                    ),
                ),
            )
            .border(
                width = 1.4.dp,
                brush = Brush.linearGradient(
                    colors = listOf(
                        NeonIceBlue.copy(alpha = 0.85f),
                        NeonChristmasGreen.copy(alpha = 0.45f),
                        NeonIceBlue.copy(alpha = 0.75f),
                    ),
                ),
                shape = panelShape,
            )
            .padding(20.dp),
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            // Console header + selected bot badge
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = stringResource(R.string.section_pairing_console),
                        style = MaterialTheme.typography.labelMedium.copy(
                            color = NeonIceBlue,
                            letterSpacing = 1.3.sp,
                        ),
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "${stringResource(R.string.label_selected_bot)}: $selectedBotName",
                        style = MaterialTheme.typography.titleMedium.copy(
                            color = RoyalGold,
                            fontFamily = OrbitronFontFamily,
                            fontSize = 14.sp,
                        ),
                    )
                }

                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(CircleShape)
                        .background(RoyalGold.copy(alpha = 0.14f))
                        .border(1.dp, RoyalGold.copy(alpha = 0.7f), CircleShape),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Key,
                        contentDescription = null,
                        tint = RoyalGold,
                        modifier = Modifier.size(20.dp),
                    )
                }
            }

            Spacer(modifier = Modifier.height(18.dp))

            // Phone number label + quick example chip
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = stringResource(R.string.label_phone_number),
                    style = MaterialTheme.typography.bodyMedium.copy(
                        color = FrostWhite,
                        fontWeight = FontWeight.Medium,
                    ),
                    modifier = Modifier.weight(1f),
                )

                Box(
                    modifier = Modifier
                        .minimumInteractiveComponentSize()
                        .clip(RoundedCornerShape(50.dp))
                        .background(NeonIceBlue.copy(alpha = 0.14f))
                        .border(1.dp, NeonIceBlue.copy(alpha = 0.5f), RoundedCornerShape(50.dp))
                        .clickable { onFillExample() }
                        .padding(horizontal = 10.dp, vertical = 6.dp)
                        .testTag("fill_example_chip"),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = EXAMPLE_PHONE_NUMBER,
                        style = MaterialTheme.typography.labelSmall.copy(
                            color = NeonIceBlue,
                            fontSize = 11.sp,
                        ),
                    )
                }
            }

            Spacer(modifier = Modifier.height(6.dp))

            OutlinedTextField(
                value = uiState.phoneNumber,
                onValueChange = onPhoneChanged,
                singleLine = true,
                placeholder = {
                    Text(
                        text = stringResource(R.string.placeholder_phone_number),
                        style = MaterialTheme.typography.bodyLarge.copy(
                            fontFamily = JetBrainsMonoFontFamily,
                            color = MistSlate.copy(alpha = 0.7f),
                        ),
                    )
                },
                leadingIcon = {
                    Icon(
                        imageVector = Icons.Rounded.PhoneAndroid,
                        contentDescription = null,
                        tint = if (uiState.hasValidationError) NeonRed else NeonIceBlue,
                    )
                },
                trailingIcon = {
                    if (uiState.phoneNumber.isNotEmpty()) {
                        IconButton(
                            onClick = onClearPhone,
                            modifier = Modifier.testTag("clear_phone_button"),
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Close,
                                contentDescription = stringResource(R.string.cd_clear_phone),
                                tint = MistSlate,
                                modifier = Modifier.size(18.dp),
                            )
                        }
                    }
                },
                isError = uiState.hasValidationError,
                textStyle = MaterialTheme.typography.bodyLarge.copy(
                    fontFamily = JetBrainsMonoFontFamily,
                    color = SnowWhite,
                    fontSize = 17.sp,
                    letterSpacing = 1.2.sp,
                ),
                keyboardOptions = KeyboardOptions(
                    keyboardType = KeyboardType.Phone,
                    imeAction = ImeAction.Done,
                ),
                keyboardActions = KeyboardActions(
                    onDone = {
                        focusManager.clearFocus()
                        onGenerateClick()
                    },
                ),
                shape = RoundedCornerShape(16.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = NeonIceBlue,
                    unfocusedBorderColor = NeonIceBlue.copy(alpha = 0.45f),
                    errorBorderColor = NeonRed,
                    focusedContainerColor = MidnightCodeBox.copy(alpha = 0.75f),
                    unfocusedContainerColor = MidnightCodeBox.copy(alpha = 0.62f),
                    errorContainerColor = MidnightCodeBox.copy(alpha = 0.75f),
                    cursorColor = NeonChristmasGreen,
                    focusedTextColor = SnowWhite,
                    unfocusedTextColor = SnowWhite,
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("phone_number_input"),
            )

            Spacer(modifier = Modifier.height(6.dp))

            if (uiState.hasValidationError) {
                Text(
                    text = stringResource(R.string.error_invalid_number),
                    style = MaterialTheme.typography.bodyMedium.copy(
                        color = NeonRed,
                        fontWeight = FontWeight.SemiBold,
                    ),
                    modifier = Modifier.testTag("invalid_number_error"),
                )
            } else {
                Text(
                    text = stringResource(R.string.helper_phone_number),
                    style = MaterialTheme.typography.bodyMedium.copy(
                        color = MistSlate,
                        fontSize = 12.sp,
                    ),
                )
            }

            Spacer(modifier = Modifier.height(18.dp))

            // Big Glowing Blue -> Green Generate Button
            val genBtnShape = RoundedCornerShape(16.dp)
            Button(
                onClick = {
                    focusManager.clearFocus()
                    onGenerateClick()
                },
                enabled = !isGenerating,
                shape = genBtnShape,
                contentPadding = PaddingValues(vertical = 0.dp, horizontal = 20.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = Color.Transparent,
                    disabledContainerColor = Color.Transparent,
                    contentColor = MidnightAbyss,
                    disabledContentColor = MidnightAbyss.copy(alpha = 0.85f),
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(54.dp)
                    .shadow(
                        elevation = 16.dp,
                        shape = genBtnShape,
                        ambientColor = NeonChristmasGreen.copy(alpha = 0.55f),
                        spotColor = NeonIceBlue.copy(alpha = 0.65f),
                    )
                    .background(
                        brush = Brush.horizontalGradient(
                            colors = listOf(NeonIceBlue, NeonChristmasGreen),
                        ),
                        shape = genBtnShape,
                    )
                    .testTag("generate_code_button"),
            ) {
                if (isGenerating) {
                    CircularProgressIndicator(
                        color = MidnightAbyss,
                        strokeWidth = 2.4.dp,
                        modifier = Modifier.size(20.dp),
                    )
                    Spacer(modifier = Modifier.width(10.dp))
                    Text(
                        text = stringResource(R.string.btn_generating_code),
                        style = MaterialTheme.typography.labelLarge.copy(
                            color = MidnightAbyss,
                            fontSize = 14.sp,
                        ),
                    )
                } else {
                    Text(
                        text = stringResource(R.string.btn_generate_code),
                        style = MaterialTheme.typography.labelLarge.copy(
                            color = MidnightAbyss,
                            fontSize = 15.sp,
                            letterSpacing = 1.4.sp,
                        ),
                    )
                }
            }

            // Animated pairing code reveal & status
            val showCodePanel = uiState.pairingStatus is PairingStatus.Waiting ||
                uiState.pairingStatus is PairingStatus.Connected ||
                uiState.pairingStatus is PairingStatus.Expired

            AnimatedVisibility(
                visible = showCodePanel,
                enter = fadeIn(tween(260)) + expandVertically(tween(280)),
                exit = fadeOut(tween(180)) + shrinkVertically(tween(200)),
            ) {
                Column(modifier = Modifier.fillMaxWidth()) {
                    Spacer(modifier = Modifier.height(22.dp))
                    PairingCodeRevealBox(
                        status = uiState.pairingStatus,
                        copiedFeedback = uiState.copiedFeedback,
                        onCopyClick = { code ->
                            clipboardManager.setText(AnnotatedString(code))
                            onCodeCopied()
                        },
                        onRegenerateClick = onGenerateClick,
                        onSimulateConnected = onSimulateConnected,
                    )
                }
            }

            Spacer(modifier = Modifier.height(22.dp))

            // Creole step-by-step instructions
            PairingStepsCard(activeCode = uiState.activeDisplayCode)

            Spacer(modifier = Modifier.height(12.dp))

            Text(
                text = stringResource(R.string.simulation_note),
                style = MaterialTheme.typography.labelSmall.copy(
                    color = MistSlate.copy(alpha = 0.85f),
                    fontSize = 10.sp,
                ),
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

@Composable
private fun PairingCodeRevealBox(
    status: PairingStatus,
    copiedFeedback: Boolean,
    onCopyClick: (String) -> Unit,
    onRegenerateClick: () -> Unit,
    onSimulateConnected: () -> Unit,
) {
    val code = when (status) {
        is PairingStatus.Waiting -> status.code
        is PairingStatus.Connected -> status.code
        is PairingStatus.Expired -> status.lastCode
        else -> ""
    }

    val pulseTransition = rememberInfiniteTransition(label = "status_pulse")
    val pulseAlpha by pulseTransition.animateFloat(
        initialValue = 0.45f,
        targetValue = 1.0f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 850, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "pulse_alpha",
    )

    val boxShape = RoundedCornerShape(18.dp)
    val borderColor = when (status) {
        is PairingStatus.Connected -> NeonChristmasGreen
        is PairingStatus.Expired -> NeonRed
        else -> RoyalGold
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .shadow(
                elevation = 14.dp,
                shape = boxShape,
                ambientColor = borderColor.copy(alpha = 0.45f),
                spotColor = borderColor.copy(alpha = 0.45f),
            )
            .clip(boxShape)
            .background(MidnightCodeBox)
            .border(width = 2.dp, color = borderColor, shape = boxShape)
            .padding(18.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        // Header row: label + status chip
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = stringResource(R.string.label_pairing_code),
                style = MaterialTheme.typography.labelSmall.copy(
                    color = MistSlate,
                    fontSize = 10.sp,
                ),
            )

            // Status badge
            val (statusText, statusColor) = when (status) {
                is PairingStatus.Connected -> stringResource(R.string.status_connected) to NeonChristmasGreen
                is PairingStatus.Expired -> stringResource(R.string.status_expired) to NeonRed
                else -> stringResource(R.string.status_waiting) to NeonIceBlue
            }

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier
                    .clip(RoundedCornerShape(50.dp))
                    .background(statusColor.copy(alpha = 0.14f))
                    .border(1.dp, statusColor.copy(alpha = 0.65f), RoundedCornerShape(50.dp))
                    .padding(horizontal = 10.dp, vertical = 4.dp)
                    .testTag("pairing_status_badge"),
            ) {
                if (status is PairingStatus.Waiting) {
                    Box(
                        modifier = Modifier
                            .size(7.dp)
                            .alpha(pulseAlpha)
                            .clip(CircleShape)
                            .background(statusColor),
                    )
                }
                Text(
                    text = statusText,
                    style = MaterialTheme.typography.labelSmall.copy(
                        color = statusColor,
                        fontWeight = FontWeight.Bold,
                        fontSize = 11.sp,
                    ),
                )
            }
        }

        Spacer(modifier = Modifier.height(14.dp))

        // Big 8-character pairing code
        Text(
            text = code,
            style = MaterialTheme.typography.displayLarge.copy(
                fontFamily = JetBrainsMonoFontFamily,
                fontWeight = FontWeight.Bold,
                fontSize = 31.sp,
                letterSpacing = 3.2.sp,
                color = if (status is PairingStatus.Expired) MistSlate.copy(alpha = 0.5f) else RoyalGold,
            ),
            textAlign = TextAlign.Center,
            modifier = Modifier
                .fillMaxWidth()
                .testTag("pairing_code_value"),
        )

        Spacer(modifier = Modifier.height(12.dp))

        // Countdown bar when waiting
        if (status is PairingStatus.Waiting) {
            val fraction = (status.secondsRemaining.toFloat() / status.totalSeconds.toFloat()).coerceIn(0f, 1f)
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Icon(
                    imageVector = Icons.Rounded.Schedule,
                    contentDescription = null,
                    tint = if (status.secondsRemaining <= 15) NeonRed else NeonIceBlue,
                    modifier = Modifier.size(16.dp),
                )
                LinearProgressIndicator(
                    progress = { fraction },
                    color = if (status.secondsRemaining <= 15) NeonRed else NeonIceBlue,
                    trackColor = MidnightCardGlass,
                    modifier = Modifier
                        .weight(1f)
                        .height(6.dp)
                        .clip(RoundedCornerShape(50.dp)),
                )
                Text(
                    text = stringResource(R.string.label_timer_seconds, status.secondsRemaining),
                    style = MaterialTheme.typography.labelSmall.copy(
                        color = if (status.secondsRemaining <= 15) NeonRed else FrostWhite,
                        fontWeight = FontWeight.Bold,
                    ),
                    modifier = Modifier.testTag("pairing_timer_text"),
                )
            }
            Spacer(modifier = Modifier.height(14.dp))
        }

        // Action buttons depending on status
        when (status) {
            is PairingStatus.Expired -> {
                Button(
                    onClick = onRegenerateClick,
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = NeonRed,
                        contentColor = SnowWhite,
                    ),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .testTag("regenerate_code_button"),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Refresh,
                        contentDescription = null,
                        modifier = Modifier.size(18.dp),
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = stringResource(R.string.btn_regenerate_code),
                        style = MaterialTheme.typography.labelLarge.copy(
                            color = SnowWhite,
                            fontSize = 13.sp,
                        ),
                    )
                }
            }

            is PairingStatus.Connected -> {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(NeonChristmasGreen.copy(alpha = 0.14f))
                        .border(1.dp, NeonChristmasGreen.copy(alpha = 0.65f), RoundedCornerShape(12.dp))
                        .padding(vertical = 10.dp, horizontal = 12.dp),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(
                        imageVector = Icons.Rounded.VerifiedUser,
                        contentDescription = null,
                        tint = NeonChristmasGreen,
                        modifier = Modifier.size(18.dp),
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = stringResource(R.string.status_connected),
                        style = MaterialTheme.typography.labelLarge.copy(
                            color = NeonChristmasGreen,
                            fontSize = 13.sp,
                        ),
                    )
                }
            }

            is PairingStatus.Waiting -> {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    OutlinedButton(
                        onClick = { onCopyClick(code) },
                        shape = RoundedCornerShape(12.dp),
                        border = ButtonDefaults.outlinedButtonBorder(enabled = true).copy(
                            brush = SolidColor(if (copiedFeedback) NeonChristmasGreen else RoyalGold),
                        ),
                        colors = ButtonDefaults.outlinedButtonColors(
                            contentColor = if (copiedFeedback) NeonChristmasGreen else RoyalGold,
                            containerColor = if (copiedFeedback) {
                                NeonChristmasGreen.copy(alpha = 0.12f)
                            } else {
                                RoyalGold.copy(alpha = 0.08f)
                            },
                        ),
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                            .testTag("copy_code_button"),
                    ) {
                        Icon(
                            imageVector = if (copiedFeedback) Icons.Rounded.Check else Icons.Rounded.ContentCopy,
                            contentDescription = stringResource(R.string.cd_copy_code),
                            modifier = Modifier.size(16.dp),
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = if (copiedFeedback) {
                                stringResource(R.string.btn_copied_code)
                            } else {
                                stringResource(R.string.btn_copy_code)
                            },
                            style = MaterialTheme.typography.labelMedium.copy(
                                fontSize = 11.sp,
                                color = if (copiedFeedback) NeonChristmasGreen else RoyalGold,
                            ),
                        )
                    }

                    TextButton(
                        onClick = onSimulateConnected,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier
                            .height(48.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .border(
                                width = 1.dp,
                                color = NeonChristmasGreen.copy(alpha = 0.45f),
                                shape = RoundedCornerShape(12.dp),
                            )
                            .testTag("simulate_connect_button"),
                    ) {
                        Text(
                            text = stringResource(R.string.btn_simulate_connect),
                            style = MaterialTheme.typography.labelSmall.copy(
                                color = NeonChristmasGreen,
                                fontSize = 11.sp,
                            ),
                        )
                    }
                }
            }

            else -> Unit
        }
    }
}

@Composable
private fun PairingStepsCard(activeCode: String) {
    val stepsShape = RoundedCornerShape(16.dp)
    val steps = listOf(
        stringResource(R.string.step_1),
        stringResource(R.string.step_2),
        stringResource(R.string.step_3_format, activeCode),
        stringResource(R.string.step_4),
    )

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(stepsShape)
            .background(MidnightAbyss.copy(alpha = 0.56f))
            .border(1.dp, NeonIceBlue.copy(alpha = 0.30f), stepsShape)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(
            text = stringResource(R.string.steps_title),
            style = MaterialTheme.typography.labelMedium.copy(
                color = NeonChristmasGreen,
                letterSpacing = 1.0.sp,
            ),
        )
        steps.forEachIndexed { index, step ->
            val isCodeStep = index == 2
            Text(
                text = step,
                style = MaterialTheme.typography.bodyMedium.copy(
                    color = if (isCodeStep && activeCode != "XXXX-XXXX") RoyalGold else SnowWhite.copy(alpha = 0.9f),
                    fontWeight = if (isCodeStep) FontWeight.SemiBold else FontWeight.Normal,
                    fontFamily = if (isCodeStep) JetBrainsMonoFontFamily else MaterialTheme.typography.bodyMedium.fontFamily,
                    fontSize = if (isCodeStep) 12.5.sp else 13.sp,
                ),
            )
        }
    }
}
