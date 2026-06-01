/**
 * Voice Recognition JavaScript
 * Using Web Speech API with Smart Mode Switching
 * Voice-Activated Music Player with Emotion Detection
 *
 * Features:
 * - Continuous listening when no music is playing
 * - Push-to-talk mode when music is active
 * - Automatic mode switching based on music state
 * - Manual mode toggle option
 */

const voiceIndicator = document.getElementById('voiceIndicator');
const voiceStatus = document.getElementById('voiceStatus');

let recognition = null;
let isListening = false;
let isPushToTalkActive = false;
let pushToTalkTimeout = null;
let recognitionAttempts = 0;
let maxRecognitionAttempts = 3;
let currentMode = 'wake_word'; // 'wake_word', 'command_listening', 'auto', 'continuous', 'push-to-talk'
let musicIsPlaying = false;
let wakeWordDetected = false;
let commandTimeout = null;

// Wake words for activation
const wakeWords = ['hey', 'hey music', 'music', 'listen', 'listening', 'okay music', 'hi music'];

// Voice commands mapping
const voiceCommands = {
    'play': () => window.playMusic(),
    'play music': () => window.playMusic(),
    'start': () => window.playMusic(),
    'pause': () => window.pauseMusic(),
    'stop': () => window.pauseMusic(),
    'next': () => window.nextSong(),
    'next song': () => window.nextSong(),
    'skip': () => window.nextSong(),
    'previous': () => window.previousSong(),
    'previous song': () => window.previousSong(),
    'back': () => window.previousSong(),
    'volume up': () => window.volumeUp(),
    'louder': () => window.volumeUp(),
    'volume down': () => window.volumeDown(),
    'quieter': () => window.volumeDown(),
    'softer': () => window.volumeDown()
};

// Create recognition object with specified mode
function createRecognitionObject(continuous = false) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.continuous = continuous;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    // Set up event handlers
    recognition.onstart = () => {
        isListening = true;
        if (currentMode === 'wake_word') {
            voiceStatus.textContent = 'Say "Hey" to activate';
            voiceIndicator.style.background = 'rgba(156, 163, 175, 0.1)';
            voiceIndicator.style.color = '#9ca3af';
        } else if (continuous) {
            voiceStatus.textContent = '🎤 Always listening...';
            voiceIndicator.style.background = 'rgba(34, 197, 94, 0.3)';
            voiceIndicator.style.color = '#16a34a';
        } else {
            voiceStatus.textContent = '🎤 Speak now...';
            voiceIndicator.classList.add('listening');
            voiceIndicator.style.background = 'rgba(59, 130, 246, 0.4)';
            voiceIndicator.style.color = '#3b82f6';
        }
    };

    recognition.onend = () => {
        console.log('Recognition ended');
        resetVoiceState();

        // Different behavior based on mode
        if (currentMode === 'auto' && !musicIsPlaying) {
            // In continuous mode, restart automatically
            setTimeout(() => {
                if (!musicIsPlaying && currentMode === 'auto') {
                    startContinuousListening();
                }
            }, 100);
        } else {
            // In push-to-talk mode, show ready status
            voiceStatus.textContent = 'Tap to speak';
            voiceIndicator.style.background = 'rgba(156, 163, 175, 0.2)';
            voiceIndicator.style.color = '#6b7280';
        }
    };

    recognition.onerror = (event) => {
        console.log('Speech recognition error:', event.error);
        resetVoiceState();

        if (event.error === 'not-allowed') {
            voiceStatus.textContent = 'Microphone blocked';
            voiceIndicator.style.background = 'rgba(255, 107, 107, 0.2)';
            voiceIndicator.style.color = '#ff6b6b';
        } else if (event.error === 'no-speech') {
            if (continuous) {
                // In continuous mode, restart after no-speech
                setTimeout(() => {
                    if (!musicIsPlaying && currentMode === 'auto') {
                        startContinuousListening();
                    }
                }, 1000);
            } else {
                voiceStatus.textContent = 'No speech detected';
                setTimeout(() => {
                    voiceStatus.textContent = 'Tap to speak';
                    voiceIndicator.style.background = 'rgba(156, 163, 175, 0.2)';
                    voiceIndicator.style.color = '#6b7280';
                }, 2000);
            }
        } else {
            console.log('Recognition error, attempting recovery...');
            voiceStatus.textContent = 'Recovering...';
            setTimeout(() => {
                resetRecognition();
                if (currentMode === 'auto' && !musicIsPlaying) {
                    startContinuousListening();
                } else {
                    voiceStatus.textContent = 'Tap to speak';
                    voiceIndicator.style.background = 'rgba(156, 163, 175, 0.2)';
                    voiceIndicator.style.color = '#6b7280';
                }
            }, 1000);
        }
    };

    recognition.onresult = (event) => {
        const last = event.results.length - 1;
        const transcript = event.results[last][0].transcript.toLowerCase().trim();
        const confidence = event.results[last][0].confidence || 0;

        console.log('Voice input detected:', transcript, 'Confidence:', confidence, 'Mode:', currentMode);

        // Handle different modes
        if (currentMode === 'wake_word') {
            // Check if this is a wake word
            const detectedWakeWord = wakeWords.find(word =>
                transcript.includes(word) ||
                transcript.startsWith(word) ||
                word.includes(transcript)
            );

            if (detectedWakeWord && confidence > 0.3) {
                console.log('Wake word detected:', detectedWakeWord);
                handleWakeWordDetected(transcript);
                return;
            } else {
                // Not a wake word, ignore in wake word mode
                console.log('Ignoring non-wake word:', transcript);
                return;
            }
        } else if (currentMode === 'command_listening') {
            // In command listening mode, process any speech as a command
            console.log('Processing command in listening mode:', transcript);
            voiceStatus.textContent = `"${transcript}"`;
            voiceIndicator.style.background = 'rgba(81, 207, 102, 0.3)';
            voiceIndicator.style.color = '#51cf66';

            // Process the command
            setTimeout(() => {
                processVoiceCommand(transcript);
            }, 100);

            // After processing command, return to wake word mode
            setTimeout(() => {
                currentMode = 'wake_word';
                wakeWordDetected = false;
                if (commandTimeout) {
                    clearTimeout(commandTimeout);
                    commandTimeout = null;
                }
                voiceStatus.textContent = 'Say "Hey" to activate';
                voiceIndicator.style.background = 'rgba(156, 163, 175, 0.1)';
                voiceIndicator.style.color = '#9ca3af';
            }, 2000);
            return;
        }

        // For push-to-talk and other modes, process as command
        voiceStatus.textContent = `"${transcript}"`;
        voiceIndicator.style.background = 'rgba(81, 207, 102, 0.3)';
        voiceIndicator.style.color = '#51cf66';

        // Process the command
        setTimeout(() => {
            processVoiceCommand(transcript);
        }, 100);

        // Reset status after showing result
        setTimeout(() => {
            if (currentMode === 'auto' && !musicIsPlaying) {
                voiceStatus.textContent = '🎤 Always listening...';
                voiceIndicator.style.background = 'rgba(34, 197, 94, 0.3)';
                voiceIndicator.style.color = '#16a34a';
            } else if (currentMode === 'wake_word') {
                voiceStatus.textContent = 'Say "Hey" to activate';
                voiceIndicator.style.background = 'rgba(156, 163, 175, 0.1)';
                voiceIndicator.style.color = '#9ca3af';
            } else {
                voiceStatus.textContent = 'Tap to speak';
                voiceIndicator.style.background = 'rgba(156, 163, 175, 0.2)';
                voiceIndicator.style.color = '#6b7280';
            }
        }, 2000);
    };
}

// Handle wake word detection
function handleWakeWordDetected(transcript) {
    console.log('Wake word activated with transcript:', transcript);

    // Show wake word detection feedback
    voiceStatus.textContent = '🎙️ Listening for command...';
    voiceIndicator.style.background = 'rgba(245, 158, 11, 0.4)';
    voiceIndicator.style.color = '#f59e0b';

    // Extract command from transcript (remove wake word)
    let commandTranscript = transcript;
    wakeWords.forEach(word => {
        commandTranscript = commandTranscript.replace(word, '').trim();
    });

    // If there's a command immediately after wake word, process it
    if (commandTranscript) {
        console.log('Command detected with wake word:', commandTranscript);
        setTimeout(() => {
            processVoiceCommand(commandTranscript);
        }, 200);
    } else {
        // No immediate command, switch to command listening mode for 8 seconds
        console.log('Switching to command listening mode');
        currentMode = 'command_listening';
        wakeWordDetected = true;

        // Set timeout to return to wake word mode
        commandTimeout = setTimeout(() => {
            console.log('Command timeout, returning to wake word mode');
            currentMode = 'wake_word';
            wakeWordDetected = false;
            voiceStatus.textContent = 'Say "Hey" to activate';
            voiceIndicator.style.background = 'rgba(156, 163, 175, 0.1)';
            voiceIndicator.style.color = '#9ca3af';
        }, 8000);

        // Show command listening mode
        voiceStatus.textContent = '🎙️ Say your command...';
        voiceIndicator.style.background = 'rgba(245, 158, 11, 0.4)';
        voiceIndicator.style.color = '#f59e0b';
    }
}

// Initialize voice recognition with wake word detection
function initVoiceRecognition() {
    // Check browser support
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        voiceStatus.textContent = 'Not supported';
        voiceIndicator.style.background = 'rgba(255, 107, 107, 0.2)';
        voiceIndicator.style.color = '#ff6b6b';
        console.log('Web Speech API not supported in this browser');
        return;
    }

    // Start in wake word detection mode
    createRecognitionObject(true); // true = continuous mode for wake word detection

    // Set up music state monitoring
    setupMusicStateMonitoring();

    // Set up push-to-talk functionality
    setupPushToTalk();

    // Start wake word detection
    startWakeWordDetection();
}

// Monitor music playback state
function setupMusicStateMonitoring() {
    // Check music state periodically
    setInterval(() => {
        const wasPlaying = musicIsPlaying;
        musicIsPlaying = window.audioPlayer && !window.audioPlayer.paused;

        // If music state changed, switch modes
        if (wasPlaying !== musicIsPlaying) {
            console.log('Music state changed:', wasPlaying ? 'stopped' : 'started');
            switchVoiceMode();
        }
    }, 500);
}

// Switch between continuous and push-to-talk modes
function switchVoiceMode() {
    // Stop current recognition
    if (recognition) {
        try {
            recognition.stop();
        } catch (e) {
            console.log('Error stopping recognition during mode switch:', e);
        }
    }

    resetVoiceState();

    if (musicIsPlaying) {
        // Switch to push-to-talk mode when music is playing
        console.log('Switching to push-to-talk mode (music playing)');
        currentMode = 'push-to-talk';
        createRecognitionObject(false); // false = non-continuous
        voiceStatus.textContent = 'Tap to speak';
        voiceIndicator.style.background = 'rgba(156, 163, 175, 0.2)';
        voiceIndicator.style.color = '#6b7280';
    } else {
        // Switch back to wake word mode when music stops
        console.log('Switching to wake word mode (no music)');
        currentMode = 'wake_word';
        createRecognitionObject(true); // true = continuous for wake word detection
        startWakeWordDetection();
    }
}

// Start continuous listening
function startContinuousListening() {
    if (recognition && !isListening && !musicIsPlaying && currentMode === 'auto') {
        try {
            recognition.start();
        } catch (e) {
            console.log('Failed to start continuous listening:', e);
            setTimeout(startContinuousListening, 1000);
        }
    }
}

// Start wake word detection
function startWakeWordDetection() {
    if (recognition && !isListening && currentMode === 'wake_word') {
        try {
            recognition.start();
        } catch (e) {
            console.log('Failed to start wake word detection:', e);
            setTimeout(startWakeWordDetection, 1000);
        }
    }
}

// Start voice recognition
function startListening() {
    if (recognition && !isListening) {
        try {
            voiceStatus.textContent = 'Starting...';
            recognition.start();
        } catch (e) {
            console.log('Failed to start recognition:', e);
            voiceStatus.textContent = 'Failed to start';
            // Retry after delay
            setTimeout(startListening, 1000);
        }
    }
}

// Stop voice recognition
function stopListening() {
    if (recognition && isListening) {
        recognition.stop();
        voiceStatus.textContent = 'Stopped';
        voiceIndicator.classList.remove('listening');
    }
}

// Process voice command
function processVoiceCommand(transcript) {
    console.log('Processing voice command:', transcript);

    let commandExecuted = false;

    // Remove wake words from transcript for command matching
    let cleanTranscript = transcript;
    ['hey music', 'music', 'listen'].forEach(word => {
        cleanTranscript = cleanTranscript.replace(word, '').trim();
    });

    // Check for exact matches first
    if (voiceCommands[cleanTranscript]) {
        console.log('Executing exact match:', cleanTranscript);
        try {
            voiceCommands[cleanTranscript]();
            showCommandFeedback(cleanTranscript);
            commandExecuted = true;
        } catch (error) {
            console.error('Error executing command:', error);
        }
    } else if (voiceCommands[transcript]) {
        // Check original transcript too
        console.log('Executing exact match (original):', transcript);
        try {
            voiceCommands[transcript]();
            showCommandFeedback(transcript);
            commandExecuted = true;
        } catch (error) {
            console.error('Error executing command:', error);
        }
    } else {
        // Check for partial matches
        for (const [command, action] of Object.entries(voiceCommands)) {
            if (cleanTranscript.includes(command) || transcript.includes(command)) {
                console.log('Executing partial match:', command, 'from transcript:', transcript);
                try {
                    action();
                    showCommandFeedback(command);
                    commandExecuted = true;
                } catch (error) {
                    console.error('Error executing command:', error);
                }
                break; // Execute only the first match
            }
        }
    }

    if (!commandExecuted) {
        console.log('No valid command found in:', transcript);
        // Show feedback for unrecognized command
        voiceStatus.textContent = 'Command not recognized';
        setTimeout(() => {
            voiceStatus.textContent = 'Tap to speak';
        }, 2000);
    }
}

// Set up push-to-talk functionality with keyboard shortcuts
function setupPushToTalk() {
    // Make voice indicator clickable and holdable
    voiceIndicator.style.cursor = 'pointer';
    voiceIndicator.title = 'Click and hold to speak voice commands\nPress Spacebar to activate\nDouble-click to reset if stuck';

    // Add click and hold event listeners
    let holdTimeout;
    voiceIndicator.addEventListener('mousedown', startHoldToTalk);
    voiceIndicator.addEventListener('mouseup', stopHoldToTalk);
    voiceIndicator.addEventListener('mouseleave', stopHoldToTalk); // Stop if mouse leaves

    // Add keyboard shortcuts
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);

    // Add double-click for manual reset
    voiceIndicator.addEventListener('dblclick', (e) => {
        e.preventDefault();
        console.log('Manual reset triggered by double-click');
        voiceStatus.textContent = 'Resetting...';
        resetRecognition();
        setTimeout(() => {
            updateVoiceStatus();
        }, 1000);
    });

    // Set initial status
    updateVoiceStatus();
}

// Handle keyboard shortcuts
function handleKeyDown(e) {
    // Spacebar for voice activation (only when music is playing)
    if (e.code === 'Space' && musicIsPlaying && !isListening && !isPushToTalkActive) {
        e.preventDefault(); // Prevent page scroll
        startPushToTalk();
    }

    // Escape key to stop voice recognition
    if (e.code === 'Escape' && isListening) {
        e.preventDefault();
        stopPushToTalk();
    }
}

function handleKeyUp(e) {
    // Spacebar release stops voice recognition
    if (e.code === 'Space' && isPushToTalkActive) {
        e.preventDefault();
        stopPushToTalk();
    }
}

// Start hold-to-talk
function startHoldToTalk(e) {
    e.preventDefault();
    if (isListening) return;

    console.log('Hold-to-talk started');
    startPushToTalk();
}

// Stop hold-to-talk
function stopHoldToTalk(e) {
    if (isPushToTalkActive) {
        console.log('Hold-to-talk stopped');
        stopPushToTalk();
    }
}

// Update voice status based on current mode and music state
function updateVoiceStatus() {
    if (musicIsPlaying) {
        voiceStatus.textContent = 'Hold mic or press Spacebar';
        voiceIndicator.style.background = 'rgba(156, 163, 175, 0.2)';
        voiceIndicator.style.color = '#6b7280';
    } else {
        voiceStatus.textContent = 'Say "Hey" to activate';
        voiceIndicator.style.background = 'rgba(156, 163, 175, 0.1)';
        voiceIndicator.style.color = '#9ca3af';
    }
}

// Toggle push-to-talk
function togglePushToTalk() {
    if (isPushToTalkActive) {
        // Stop listening
        stopPushToTalk();
    } else {
        // Start listening
        startPushToTalk();
    }
}

// Start push-to-talk session
function startPushToTalk() {
    if (isListening || !recognition) return;

    isPushToTalkActive = true;

    try {
        recognition.start();

        // Auto-stop after 5 seconds if no speech detected
        pushToTalkTimeout = setTimeout(() => {
            if (isPushToTalkActive) {
                stopPushToTalk();
                voiceStatus.textContent = 'Timeout - tap again';
                setTimeout(() => {
                    voiceStatus.textContent = 'Tap to speak';
                }, 2000);
            }
        }, 5000);

    } catch (e) {
        console.log('Failed to start push-to-talk:', e);
        isPushToTalkActive = false;
        voiceStatus.textContent = 'Error - tap to retry';
        setTimeout(() => {
            voiceStatus.textContent = 'Tap to speak';
        }, 2000);
    }
}

// Stop push-to-talk session
function stopPushToTalk() {
    if (recognition && isListening) {
        recognition.stop();
    }

    isPushToTalkActive = false;

    if (pushToTalkTimeout) {
        clearTimeout(pushToTalkTimeout);
        pushToTalkTimeout = null;
    }
}

// Reset voice recognition state
function resetVoiceState() {
    isListening = false;
    isPushToTalkActive = false;
    voiceIndicator.classList.remove('listening');

    // Clear any pending timeout
    if (pushToTalkTimeout) {
        clearTimeout(pushToTalkTimeout);
        pushToTalkTimeout = null;
    }
}

// Reset and recreate recognition object if corrupted
function resetRecognition() {
    console.log('Resetting recognition object...');

    // Stop current recognition if active
    if (recognition) {
        try {
            recognition.stop();
        } catch (e) {
            console.log('Error stopping recognition during reset:', e);
        }
    }

    // Reset state
    resetVoiceState();

    // Recreate recognition object
    try {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRecognition) {
            recognition = new SpeechRecognition();
            recognition.continuous = false;
            recognition.interimResults = false;
            recognition.lang = 'en-US';

            // Reattach event handlers
            recognition.onstart = () => {
                isListening = true;
                voiceStatus.textContent = '🎤 Speak now...';
                voiceIndicator.classList.add('listening');
                voiceIndicator.style.background = 'rgba(59, 130, 246, 0.4)';
                voiceIndicator.style.color = '#3b82f6';
            };

            recognition.onend = () => {
                console.log('Recognition ended (reset)');
                resetVoiceState();
                voiceStatus.textContent = 'Tap to speak';
                voiceIndicator.style.background = 'rgba(156, 163, 175, 0.2)';
                voiceIndicator.style.color = '#6b7280';
            };

            recognition.onerror = (event) => {
                console.log('Speech recognition error (reset):', event.error);
                resetVoiceState();

                if (event.error === 'not-allowed') {
                    voiceStatus.textContent = 'Microphone blocked';
                    voiceIndicator.style.background = 'rgba(255, 107, 107, 0.2)';
                    voiceIndicator.style.color = '#ff6b6b';
                } else {
                    voiceStatus.textContent = 'Error - tap to retry';
                    setTimeout(() => {
                        voiceStatus.textContent = 'Tap to speak';
                        voiceIndicator.style.background = 'rgba(156, 163, 175, 0.2)';
                        voiceIndicator.style.color = '#6b7280';
                    }, 2000);
                }
            };

            recognition.onresult = (event) => {
                const last = event.results.length - 1;
                const transcript = event.results[last][0].transcript.toLowerCase().trim();
                const confidence = event.results[last][0].confidence || 0;

                console.log('Voice command detected (reset):', transcript, 'Confidence:', confidence);

                voiceStatus.textContent = `"${transcript}"`;
                voiceIndicator.style.background = 'rgba(81, 207, 102, 0.3)';
                voiceIndicator.style.color = '#51cf66';

                setTimeout(() => {
                    processVoiceCommand(transcript);
                }, 100);

                setTimeout(() => {
                    voiceStatus.textContent = 'Tap to speak';
                    voiceIndicator.style.background = 'rgba(156, 163, 175, 0.2)';
                    voiceIndicator.style.color = '#6b7280';
                }, 2000);
            };

            console.log('Recognition object reset successfully');
        }
    } catch (e) {
        console.error('Failed to reset recognition object:', e);
        voiceStatus.textContent = 'Reset failed';
        setTimeout(() => {
            voiceStatus.textContent = 'Tap to speak';
        }, 2000);
    }
}

// Show visual feedback for recognized command
function showCommandFeedback(command) {
    voiceIndicator.style.background = 'rgba(81, 207, 102, 0.3)';
    voiceIndicator.style.color = '#51cf66';
    voiceStatus.textContent = `✓ ${command}`;

    setTimeout(() => {
        voiceIndicator.style.background = 'rgba(156, 163, 175, 0.2)';
        voiceIndicator.style.color = '#6b7280';
        voiceStatus.textContent = 'Tap to speak';
    }, 1500);
}

// Request microphone permission
async function requestMicrophonePermission() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(track => track.stop());
        return true;
    } catch (error) {
        console.error('Microphone permission denied:', error);
        return false;
    }
}

// Initialize on page load - delay to avoid conflict with camera permission
document.addEventListener('DOMContentLoaded', () => {
    // Wait for camera init to complete, then request microphone
    setTimeout(async () => {
    const hasPermission = await requestMicrophonePermission();
    
    if (hasPermission) {
        initVoiceRecognition();
    } else {
        voiceStatus.textContent = 'Microphone access denied';
        voiceIndicator.style.background = 'rgba(255, 107, 107, 0.2)';
        voiceIndicator.style.color = '#ff6b6b';
    }
    }, 2000);
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (recognition) {
        recognition.stop();
    }
});
