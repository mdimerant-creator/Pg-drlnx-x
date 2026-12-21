package com.example.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.model.BotInfo
import com.example.model.DrlnxBots
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlin.random.Random

const val PAIRING_EXPIRY_SECONDS = 60
const val EXAMPLE_PHONE_NUMBER = "50958070727"

sealed interface PairingStatus {
    data object Idle : PairingStatus
    data object Generating : PairingStatus
    data class Waiting(
        val code: String,
        val secondsRemaining: Int,
        val totalSeconds: Int = PAIRING_EXPIRY_SECONDS,
    ) : PairingStatus
    data class Connected(val code: String) : PairingStatus
    data class Expired(val lastCode: String) : PairingStatus
}

data class PairingUiState(
    val bots: List<BotInfo> = DrlnxBots,
    val selectedBotId: String = DrlnxBots.first().id,
    val phoneNumber: String = "",
    val hasValidationError: Boolean = false,
    val pairingStatus: PairingStatus = PairingStatus.Idle,
    val copiedFeedback: Boolean = false,
    val requestCounter: Int = 0,
) {
    val selectedBot: BotInfo
        get() = bots.firstOrNull { it.id == selectedBotId } ?: bots.first()

    val activeDisplayCode: String
        get() = when (val status = pairingStatus) {
            is PairingStatus.Waiting -> status.code
            is PairingStatus.Connected -> status.code
            is PairingStatus.Expired -> status.lastCode
            else -> "XXXX-XXXX"
        }
}

class PairingViewModel : ViewModel() {

    private val _uiState = MutableStateFlow(PairingUiState())
    val uiState: StateFlow<PairingUiState> = _uiState.asStateFlow()

    private var countdownJob: Job? = null
    private var generateJob: Job? = null
    private var copyFeedbackJob: Job? = null

    fun selectBot(botId: String) {
        if (_uiState.value.selectedBotId == botId) return
        _uiState.update { state ->
            state.copy(selectedBotId = botId)
        }
    }

    fun onPhoneNumberChanged(rawInput: String) {
        val sanitized = rawInput.filter { it.isDigit() || it == '+' || it == ' ' || it == '-' }.take(18)
        _uiState.update { state ->
            state.copy(
                phoneNumber = sanitized,
                hasValidationError = false,
            )
        }
    }

    fun fillExampleNumber() {
        _uiState.update { state ->
            state.copy(
                phoneNumber = EXAMPLE_PHONE_NUMBER,
                hasValidationError = false,
            )
        }
    }

    fun clearPhoneNumber() {
        _uiState.update { state ->
            state.copy(
                phoneNumber = "",
                hasValidationError = false,
            )
        }
    }

    fun generatePairingCode() {
        val cleanDigits = _uiState.value.phoneNumber.filter { it.isDigit() }
        if (!isValidWhatsAppNumber(cleanDigits)) {
            _uiState.update { it.copy(hasValidationError = true) }
            return
        }

        countdownJob?.cancel()
        generateJob?.cancel()

        _uiState.update { state ->
            state.copy(
                hasValidationError = false,
                copiedFeedback = false,
                pairingStatus = PairingStatus.Generating,
                requestCounter = state.requestCounter + 1,
            )
        }

        generateJob = viewModelScope.launch {
            // TODO : connect to real Baileys POST /api/pairing here
            // Example payload: { "botId": selectedBotId, "phoneNumber": cleanDigits }
            // Replace the simulated delay + random code below with the real API response.
            delay(1100L)
            val generatedCode = createRealisticPairingCode()

            _uiState.update { state ->
                state.copy(
                    pairingStatus = PairingStatus.Waiting(
                        code = generatedCode,
                        secondsRemaining = PAIRING_EXPIRY_SECONDS,
                    ),
                )
            }
            startCountdown(generatedCode)
        }
    }

    fun simulateConnected() {
        val current = _uiState.value.pairingStatus
        if (current is PairingStatus.Waiting) {
            countdownJob?.cancel()
            _uiState.update { state ->
                state.copy(pairingStatus = PairingStatus.Connected(code = current.code))
            }
        }
    }

    fun onCodeCopied() {
        copyFeedbackJob?.cancel()
        _uiState.update { it.copy(copiedFeedback = true) }
        copyFeedbackJob = viewModelScope.launch {
            delay(2000L)
            _uiState.update { it.copy(copiedFeedback = false) }
        }
    }

    private fun startCountdown(code: String) {
        countdownJob?.cancel()
        countdownJob = viewModelScope.launch {
            var remaining = PAIRING_EXPIRY_SECONDS
            while (remaining > 0) {
                delay(1000L)
                remaining -= 1
                _uiState.update { state ->
                    val status = state.pairingStatus
                    if (status is PairingStatus.Waiting && status.code == code) {
                        if (remaining <= 0) {
                            state.copy(pairingStatus = PairingStatus.Expired(lastCode = code))
                        } else {
                            state.copy(
                                pairingStatus = status.copy(secondsRemaining = remaining),
                            )
                        }
                    } else {
                        state
                    }
                }
            }
        }
    }

    private fun isValidWhatsAppNumber(digitsOnly: String): Boolean {
        if (digitsOnly.length !in 8..15) return false
        if (digitsOnly.startsWith("0")) return false
        if (digitsOnly.toSet().size == 1) return false
        return true
    }

    private fun createRealisticPairingCode(): String {
        // Excludes easily confused chars (I, O, 0, 1) just like WhatsApp pairing codes
        val alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
        val partOne = buildString(4) {
            repeat(4) { append(alphabet[Random.nextInt(alphabet.length)]) }
        }
        val partTwo = buildString(4) {
            repeat(4) { append(alphabet[Random.nextInt(alphabet.length)]) }
        }
        return "$partOne-$partTwo"
    }

    override fun onCleared() {
        countdownJob?.cancel()
        generateJob?.cancel()
        copyFeedbackJob?.cancel()
        super.onCleared()
    }
}
