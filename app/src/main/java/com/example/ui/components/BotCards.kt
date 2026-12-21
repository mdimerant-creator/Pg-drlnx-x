package com.example.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.model.BotInfo
import com.example.ui.theme.FrostWhite
import com.example.ui.theme.MidnightAbyss
import com.example.ui.theme.MidnightCardGlass
import com.example.ui.theme.NeonChristmasGreen
import com.example.ui.theme.NeonIceBlue
import com.example.ui.theme.NeonRed
import com.example.ui.theme.RoyalGold
import com.example.ui.theme.SnowWhite

@Composable
fun BotSelectionCard(
    bot: BotInfo,
    isSelected: Boolean,
    onSelect: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val scale by animateFloatAsState(
        targetValue = if (isSelected) 1.018f else 1f,
        animationSpec = spring(dampingRatio = 0.72f, stiffness = 420f),
        label = "card_scale",
    )
    val borderColor by animateColorAsState(
        targetValue = if (isSelected) RoyalGold else NeonIceBlue.copy(alpha = 0.58f),
        label = "card_border_color",
    )
    val borderWidth by animateDpAsState(
        targetValue = if (isSelected) 2.2.dp else 1.2.dp,
        label = "card_border_width",
    )
    val glowColor = if (isSelected) RoyalGold.copy(alpha = 0.55f) else NeonIceBlue.copy(alpha = 0.35f)
    val cardShape = RoundedCornerShape(22.dp)
    val botName = stringResource(bot.nameRes)
    val botDesc = stringResource(bot.descriptionRes)
    val interactionSource = remember { MutableInteractionSource() }

    Box(
        modifier = modifier
            .scale(scale)
            .shadow(
                elevation = if (isSelected) 18.dp else 10.dp,
                shape = cardShape,
                ambientColor = glowColor,
                spotColor = glowColor,
            )
            .clip(cardShape)
            .background(
                brush = Brush.linearGradient(
                    colors = if (isSelected) {
                        listOf(
                            MidnightCardGlass.copy(alpha = 0.84f),
                            MidnightAbyss.copy(alpha = 0.88f),
                        )
                    } else {
                        listOf(
                            MidnightCardGlass.copy(alpha = 0.56f),
                            MidnightAbyss.copy(alpha = 0.72f),
                        )
                    },
                ),
            )
            .border(width = borderWidth, color = borderColor, shape = cardShape)
            .clickable(
                interactionSource = interactionSource,
                indication = ripple(color = if (isSelected) RoyalGold else NeonIceBlue),
                onClick = onSelect,
            )
            .testTag("bot_card_${bot.id}")
            .padding(16.dp),
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            // Top badge row: tech tag on left, "DÉCEMBRE ❄️" badge on top right
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(8.dp)
                            .clip(CircleShape)
                            .background(if (bot.isPrimary) NeonChristmasGreen else NeonIceBlue),
                    )
                    Text(
                        text = bot.tag,
                        style = MaterialTheme.typography.labelSmall.copy(
                            color = if (bot.isPrimary) NeonChristmasGreen else NeonIceBlue,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 0.9.sp,
                        ),
                    )
                }

                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(50.dp))
                        .background(
                            brush = Brush.horizontalGradient(
                                colors = listOf(
                                    NeonIceBlue.copy(alpha = 0.22f),
                                    NeonRed.copy(alpha = 0.22f),
                                ),
                            ),
                        )
                        .border(
                            width = 1.dp,
                            color = if (isSelected) RoyalGold.copy(alpha = 0.8f) else NeonIceBlue.copy(alpha = 0.55f),
                            shape = RoundedCornerShape(50.dp),
                        )
                        .padding(horizontal = 10.dp, vertical = 4.dp),
                ) {
                    Text(
                        text = stringResource(R.string.badge_december),
                        style = MaterialTheme.typography.labelSmall.copy(
                            color = SnowWhite,
                            fontWeight = FontWeight.Bold,
                            fontSize = 10.sp,
                        ),
                    )
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            // Avatar with neon gold circle + bot name & description
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(
                    modifier = Modifier
                        .size(76.dp)
                        .shadow(
                            elevation = 14.dp,
                            shape = CircleShape,
                            ambientColor = RoyalGold.copy(alpha = 0.65f),
                            spotColor = RoyalGold.copy(alpha = 0.65f),
                        )
                        .clip(CircleShape)
                        .border(
                            width = 2.4.dp,
                            brush = Brush.sweepGradient(
                                colors = listOf(
                                    RoyalGold,
                                    NeonIceBlue,
                                    RoyalGold,
                                    RoyalGold,
                                ),
                            ),
                            shape = CircleShape,
                        )
                        .padding(3.dp),
                ) {
                    Image(
                        painter = painterResource(id = bot.avatarRes),
                        contentDescription = stringResource(R.string.cd_bot_avatar, botName),
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .size(70.dp)
                            .clip(CircleShape),
                    )
                }

                Spacer(modifier = Modifier.width(14.dp))

                Column(modifier = Modifier.weight(1f)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Text(
                            text = botName,
                            style = MaterialTheme.typography.titleLarge.copy(
                                color = RoyalGold,
                                fontSize = 17.sp,
                            ),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f, fill = false),
                        )
                        if (isSelected) {
                            Icon(
                                imageVector = Icons.Rounded.CheckCircle,
                                contentDescription = stringResource(R.string.btn_selected_bot),
                                tint = RoyalGold,
                                modifier = Modifier.size(18.dp),
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(6.dp))

                    Text(
                        text = botDesc,
                        style = MaterialTheme.typography.bodyMedium.copy(
                            color = SnowWhite.copy(alpha = 0.92f),
                            lineHeight = 19.sp,
                        ),
                        maxLines = 3,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            // Primary action button on each card
            val btnShape = RoundedCornerShape(14.dp)
            Button(
                onClick = onSelect,
                shape = btnShape,
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 0.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = Color.Transparent,
                    contentColor = if (isSelected) MidnightAbyss else SnowWhite,
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp)
                    .shadow(
                        elevation = if (isSelected) 12.dp else 6.dp,
                        shape = btnShape,
                        ambientColor = if (isSelected) RoyalGold.copy(alpha = 0.55f) else NeonIceBlue.copy(alpha = 0.45f),
                        spotColor = if (isSelected) RoyalGold.copy(alpha = 0.55f) else NeonIceBlue.copy(alpha = 0.45f),
                    )
                    .background(
                        brush = if (isSelected) {
                            Brush.horizontalGradient(
                                colors = listOf(RoyalGold, Color(0xFFFFB700)),
                            )
                        } else {
                            Brush.horizontalGradient(
                                colors = listOf(
                                    NeonIceBlue.copy(alpha = 0.24f),
                                    NeonChristmasGreen.copy(alpha = 0.22f),
                                ),
                            )
                        },
                        shape = btnShape,
                    )
                    .border(
                        width = 1.dp,
                        color = if (isSelected) RoyalGold else NeonIceBlue.copy(alpha = 0.75f),
                        shape = btnShape,
                    )
                    .testTag("select_bot_btn_${bot.id}"),
            ) {
                Text(
                    text = if (isSelected) {
                        stringResource(R.string.btn_selected_bot)
                    } else {
                        stringResource(R.string.btn_select_bot)
                    },
                    style = MaterialTheme.typography.labelLarge.copy(
                        color = if (isSelected) MidnightAbyss else FrostWhite,
                        fontSize = 13.sp,
                    ),
                )
            }
        }
    }
}
