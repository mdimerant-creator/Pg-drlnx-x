package com.example.model

import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import com.example.R

data class BotInfo(
    val id: String,
    @StringRes val nameRes: Int,
    @StringRes val descriptionRes: Int,
    @DrawableRes val avatarRes: Int,
    val tag: String,
    val isPrimary: Boolean = false,
)

val DrlnxBots: List<BotInfo> = listOf(
    BotInfo(
        id = "drlnx-x",
        nameRes = R.string.bot_drlnx_name,
        descriptionRes = R.string.bot_drlnx_desc,
        avatarRes = R.drawable.img_bot_drlnx_1797822232268,
        tag = "300 CMD",
        isPrimary = true,
    ),
    BotInfo(
        id = "aetherion",
        nameRes = R.string.bot_aetherion_name,
        descriptionRes = R.string.bot_aetherion_desc,
        avatarRes = R.drawable.img_bot_aetherion_1797822232791,
        tag = "V2 NODE",
    ),
    BotInfo(
        id = "aurelion",
        nameRes = R.string.bot_aurelion_name,
        descriptionRes = R.string.bot_aurelion_desc,
        avatarRes = R.drawable.img_bot_aurelion_1797822231613,
        tag = "HD CORE",
    ),
)
