/**
 * Music Player JavaScript
 * Voice-Activated Music Player with Emotion Detection
 */

const API_BASE = '../backend/php';
const PYTHON_API = 'http://localhost:5000';

// DOM Elements
const audioPlayer = document.getElementById('audioPlayer');
const playBtn = document.getElementById('playBtn');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const progressBar = document.getElementById('progressBar');
const progressFill = document.getElementById('progressFill');
const currentTimeEl = document.getElementById('currentTime');
const durationEl = document.getElementById('duration');
const volumeSlider = document.getElementById('volumeSlider');
const songTitle = document.getElementById('songTitle');
const songArtist = document.getElementById('songArtist');
const emotionIcon = document.getElementById('emotionIcon');
const emotionLabel = document.getElementById('emotionLabel');
const emotionConfidence = document.getElementById('emotionConfidence');
const detectBtn = document.getElementById('detectBtn');
const autoDetectToggle = document.getElementById('autoDetect');
const playlistContainer = document.getElementById('playlist');
const webcam = document.getElementById('webcam');
const canvas = document.getElementById('canvas');
const cameraOverlay = document.getElementById('cameraOverlay');
const myPlaylistsSelect = document.getElementById('myPlaylistsSelect');
const newPlaylistName = document.getElementById('newPlaylistName');
const createPlaylistBtn = document.getElementById('createPlaylistBtn');
const addToPlaylistBtn = document.getElementById('addToPlaylistBtn');
const loadPlaylistBtn = document.getElementById('loadPlaylistBtn');
const deletePlaylistBtn = document.getElementById('deletePlaylistBtn');
const userUploadForm = document.getElementById('userUploadForm');
const userUploadBtn = document.getElementById('userUploadBtn');
const userUploadStatus = document.getElementById('userUploadStatus');

// State
let currentPlaylist = [];
let currentSongIndex = 0;
let isPlaying = false;
let currentEmotion = 'neutral';
let autoDetectInterval = null;
let stream = null;
let myPlaylists = [];

// Emotion icons mapping
const emotionIcons = {
    happy: 'fa-smile-beam',
    sad: 'fa-sad-tear',
    angry: 'fa-angry',
    neutral: 'fa-meh'
};

// Emotion colors
const emotionColors = {
    happy: '#ffd93d',
    sad: '#6c9bcf',
    angry: '#e94560',
    neutral: '#a8a8a8'
};

// Initialize
async function init() {
    await checkSession();
    await initCamera();
    initAudioPlayer();
    initControls();
    await loadMyPlaylists();
    
    // Load initial neutral playlist
    await loadPlaylistByMood('neutral');
}

// Check session
async function checkSession() {
    try {
        const response = await fetch(`${API_BASE}/auth.php?action=check_session`);
        const data = await response.json();
        
        if (!data.logged_in || data.type !== 'user') {
            window.location.href = 'index.html';
            return;
        }
        
        document.getElementById('userName').textContent = data.username;
    } catch (error) {
        console.error('Session check failed:', error);
        window.location.href = 'index.html';
    }
}

// Initialize camera
async function initCamera() {
    try {
        stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 640, height: 480, facingMode: 'user' },
            audio: false
        });
        
        webcam.srcObject = stream;
        cameraOverlay.classList.add('hidden');
        
        // Set canvas size
        webcam.onloadedmetadata = () => {
            canvas.width = webcam.videoWidth;
            canvas.height = webcam.videoHeight;
        };
    } catch (error) {
        console.error('Camera access denied:', error);
        cameraOverlay.innerHTML = '<p><i class="fas fa-exclamation-triangle"></i> Please allow camera access</p>';
    }
}

// Initialize audio player
function initAudioPlayer() {
    audioPlayer.volume = volumeSlider.value / 100;
    
    audioPlayer.addEventListener('timeupdate', updateProgress);
    audioPlayer.addEventListener('loadedmetadata', updateDuration);
    audioPlayer.addEventListener('ended', playNext);
    audioPlayer.addEventListener('play', () => {
        isPlaying = true;
        updatePlayButton();
    });
    audioPlayer.addEventListener('pause', () => {
        isPlaying = false;
        updatePlayButton();
    });
}

// Initialize controls
function initControls() {
    // Play/Pause
    playBtn.addEventListener('click', togglePlay);
    
    // Previous/Next
    prevBtn.addEventListener('click', playPrevious);
    nextBtn.addEventListener('click', playNext);
    
    // Volume
    volumeSlider.addEventListener('input', (e) => {
        audioPlayer.volume = e.target.value / 100;
    });
    
    // Progress bar click
    progressBar.addEventListener('click', (e) => {
        const rect = progressBar.getBoundingClientRect();
        const percent = (e.clientX - rect.left) / rect.width;
        audioPlayer.currentTime = percent * audioPlayer.duration;
    });
    
    // Detect button
    detectBtn.addEventListener('click', detectEmotion);
    
    // Auto-detect toggle
    autoDetectToggle.addEventListener('change', (e) => {
        if (e.target.checked) {
            startAutoDetect();
        } else {
            stopAutoDetect();
        }
    });

    // My playlists
    if (createPlaylistBtn) {
        createPlaylistBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            await createPlaylist();
        });
    }
    if (addToPlaylistBtn) {
        addToPlaylistBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            await addCurrentSongToPlaylist();
        });
    }
    if (loadPlaylistBtn) {
        loadPlaylistBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            await loadSelectedPlaylist();
        });
    }
    if (deletePlaylistBtn) {
        deletePlaylistBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            await deleteSelectedPlaylist();
        });
    }

    // User upload
    if (userUploadForm) {
        userUploadForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await uploadUserSong(e.target);
        });
    }
    
    // Logout
    document.getElementById('logoutBtn').addEventListener('click', logout);
}

function setUploadStatus(message, isError = false) {
    if (!userUploadStatus) return;
    userUploadStatus.textContent = message;
    userUploadStatus.style.color = isError ? '#ff6b6b' : 'rgba(255,255,255,0.7)';
}

async function uploadUserSong(formEl) {
    if (!userUploadBtn) return;
    userUploadBtn.disabled = true;
    setUploadStatus('Uploading...');

    try {
        const formData = new FormData(formEl);
        formData.append('action', 'upload_user_song');

        const res = await fetch(`${API_BASE}/music.php`, {
            method: 'POST',
            body: formData
        });
        const data = await res.json();

        if (data.success) {
            setUploadStatus('Uploaded! Your song will appear in mood playlists.');
            formEl.reset();
            // Refresh current mood playlist so the new song can appear
            await loadPlaylistByMood(currentEmotion || 'neutral');
        } else {
            setUploadStatus(data.error || 'Upload failed', true);
        }
    } catch (err) {
        console.error('User upload failed:', err);
        setUploadStatus('Upload failed (network error)', true);
    } finally {
        userUploadBtn.disabled = false;
    }
}

async function loadMyPlaylists() {
    if (!myPlaylistsSelect) return;
    myPlaylistsSelect.innerHTML = '<option value="">Loading...</option>';
    try {
        const res = await fetch(`${API_BASE}/music.php?action=get_my_playlists`);
        const data = await res.json();
        if (!data.success) throw new Error(data.error || 'Failed to load playlists');

        myPlaylists = data.playlists || [];
        renderMyPlaylistsSelect();
    } catch (err) {
        console.error('Failed to load my playlists:', err);
        myPlaylists = [];
        myPlaylistsSelect.innerHTML = '<option value="">(failed to load)</option>';
    }
}

function renderMyPlaylistsSelect() {
    if (!myPlaylistsSelect) return;
    if (!myPlaylists.length) {
        myPlaylistsSelect.innerHTML = '<option value="">(no playlists yet)</option>';
        return;
    }
    myPlaylistsSelect.innerHTML = [
        '<option value="">Select playlist...</option>',
        ...myPlaylists.map(p => `<option value="${p.id}">${p.name}</option>`)
    ].join('');
}

function getSelectedPlaylistId() {
    const id = parseInt(myPlaylistsSelect?.value || '0', 10);
    return Number.isFinite(id) ? id : 0;
}

async function createPlaylist() {
    const name = (newPlaylistName?.value || '').trim();
    if (!name) {
        alert('Please enter a playlist name.');
        return;
    }

    try {
        createPlaylistBtn.disabled = true;
        createPlaylistBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating...';

        const formData = new FormData();
        formData.append('action', 'create_playlist');
        formData.append('name', name);
        // set mood to current emotion as a nice default
        formData.append('mood', currentEmotion || 'neutral');

        const res = await fetch(`${API_BASE}/music.php`, { method: 'POST', body: formData });
        const data = await res.json();

        if (!data.success) {
            alert(data.error || 'Failed to create playlist');
            return;
        }

        newPlaylistName.value = '';
        await loadMyPlaylists();
        myPlaylistsSelect.value = String(data.playlist_id || '');
    } catch (err) {
        console.error('Create playlist failed:', err);
        alert('Failed to create playlist (network error).');
    } finally {
        createPlaylistBtn.disabled = false;
        createPlaylistBtn.innerHTML = '<i class="fas fa-plus"></i> Create Playlist';
    }
}

async function addCurrentSongToPlaylist() {
    const playlistId = getSelectedPlaylistId();
    if (!playlistId) {
        alert('Select a playlist first.');
        return;
    }
    const song = currentPlaylist[currentSongIndex];
    if (!song?.id) {
        alert('No current song to add.');
        return;
    }

    try {
        addToPlaylistBtn.disabled = true;
        const old = addToPlaylistBtn.innerHTML;
        addToPlaylistBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Adding...';

        const formData = new FormData();
        formData.append('action', 'add_song_to_playlist');
        formData.append('playlist_id', String(playlistId));
        formData.append('song_id', String(song.id));

        const res = await fetch(`${API_BASE}/music.php`, { method: 'POST', body: formData });
        const data = await res.json();

        if (data.success) {
            addToPlaylistBtn.innerHTML = '<i class="fas fa-check"></i> Added';
            setTimeout(() => {
                addToPlaylistBtn.innerHTML = old;
            }, 1200);
        } else {
            alert(data.error || 'Failed to add song');
            addToPlaylistBtn.innerHTML = old;
        }
    } catch (err) {
        console.error('Add song failed:', err);
        alert('Failed to add song (network error).');
    } finally {
        addToPlaylistBtn.disabled = false;
    }
}

async function loadSelectedPlaylist() {
    const playlistId = getSelectedPlaylistId();
    if (!playlistId) {
        alert('Select a playlist first.');
        return;
    }

    try {
        loadPlaylistBtn.disabled = true;
        const old = loadPlaylistBtn.innerHTML;
        loadPlaylistBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Loading...';

        const res = await fetch(`${API_BASE}/music.php?action=get_playlist_songs&playlist_id=${playlistId}`);
        const data = await res.json();

        if (!data.success) {
            alert(data.error || 'Failed to load playlist');
            loadPlaylistBtn.innerHTML = old;
            return;
        }

        currentPlaylist = data.songs || [];
        currentSongIndex = 0;
        renderPlaylist();
        if (currentPlaylist.length) {
            playSong(currentPlaylist[0]);
        } else {
            playlistContainer.innerHTML = '<p style="color: rgba(255,255,255,0.5); font-size: 12px; text-align: center;">This playlist is empty</p>';
        }

        loadPlaylistBtn.innerHTML = old;
    } catch (err) {
        console.error('Load playlist failed:', err);
        alert('Failed to load playlist (network error).');
    } finally {
        loadPlaylistBtn.disabled = false;
    }
}

async function deleteSelectedPlaylist() {
    const playlistId = getSelectedPlaylistId();
    if (!playlistId) {
        alert('Select a playlist first.');
        return;
    }
    if (!confirm('Delete this playlist?')) return;

    try {
        deletePlaylistBtn.disabled = true;
        const old = deletePlaylistBtn.innerHTML;
        deletePlaylistBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Deleting...';

        const formData = new FormData();
        formData.append('action', 'delete_playlist');
        formData.append('playlist_id', String(playlistId));

        const res = await fetch(`${API_BASE}/music.php`, { method: 'POST', body: formData });
        const data = await res.json();

        if (!data.success) {
            alert(data.error || 'Failed to delete playlist');
            deletePlaylistBtn.innerHTML = old;
            return;
        }

        await loadMyPlaylists();
        deletePlaylistBtn.innerHTML = old;
    } catch (err) {
        console.error('Delete playlist failed:', err);
        alert('Failed to delete playlist (network error).');
    } finally {
        deletePlaylistBtn.disabled = false;
    }
}

// Toggle play/pause
function togglePlay() {
    if (isPlaying) {
        audioPlayer.pause();
    } else {
        audioPlayer.play();
    }
}

// Update play button icon
function updatePlayButton() {
    const icon = playBtn.querySelector('i');
    icon.className = isPlaying ? 'fas fa-pause' : 'fas fa-play';
}

// Play previous song
function playPrevious() {
    if (currentPlaylist.length === 0) return;
    
    currentSongIndex = (currentSongIndex - 1 + currentPlaylist.length) % currentPlaylist.length;
    playSong(currentPlaylist[currentSongIndex]);
    logPlayback('previous');
}

// Play next song
function playNext() {
    if (currentPlaylist.length === 0) return;
    
    currentSongIndex = (currentSongIndex + 1) % currentPlaylist.length;
    playSong(currentPlaylist[currentSongIndex]);
    logPlayback('skip');
}

// Play specific song
function playSong(song) {
    if (!song) return;
    
    audioPlayer.src = '../' + song.file_path;
    songTitle.textContent = song.title;
    songArtist.textContent = song.artist || 'Unknown Artist';
    
    audioPlayer.play().catch(e => {
        console.log('Autoplay prevented:', e);
    });
    
    updatePlaylistUI();
    logPlayback('play');
}

// Update progress bar
function updateProgress() {
    const percent = (audioPlayer.currentTime / audioPlayer.duration) * 100;
    progressFill.style.width = percent + '%';
    currentTimeEl.textContent = formatTime(audioPlayer.currentTime);
}

// Update duration display
function updateDuration() {
    durationEl.textContent = formatTime(audioPlayer.duration);
}

// Format time (seconds to mm:ss)
function formatTime(seconds) {
    if (isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// Load playlist by mood
async function loadPlaylistByMood(mood) {
    try {
        const response = await fetch(`${API_BASE}/music.php?action=get_songs_by_mood&mood=${mood}`);
        const data = await response.json();
        
        if (data.success && data.songs.length > 0) {
            currentPlaylist = data.songs;
            currentSongIndex = 0;
            renderPlaylist();
            playSong(currentPlaylist[0]);
        } else {
            console.log('No songs found for mood:', mood);
            playlistContainer.innerHTML = '<p style="color: rgba(255,255,255,0.5); font-size: 12px; text-align: center;">No songs available for this mood</p>';
        }
    } catch (error) {
        console.error('Failed to load playlist:', error);
    }
}

// Render playlist
function renderPlaylist() {
    playlistContainer.innerHTML = currentPlaylist.map((song, index) => `
        <div class="playlist-item ${index === currentSongIndex ? 'active' : ''}" data-index="${index}">
            <div class="icon"><i class="fas fa-music"></i></div>
            <div class="info">
                <div class="title">${song.title}</div>
                <div class="artist">${song.artist || 'Unknown'}</div>
            </div>
            <div class="delete-btn" data-song-id="${song.id}" title="Delete song">
                <i class="fas fa-trash"></i>
            </div>
        </div>
    `).join('');

    // Add click handlers for playing songs
    document.querySelectorAll('.playlist-item').forEach(item => {
        item.addEventListener('click', (e) => {
            // Don't play if clicking on delete button
            if (e.target.closest('.delete-btn')) return;
            const index = parseInt(item.dataset.index);
            currentSongIndex = index;
            playSong(currentPlaylist[index]);
        });
    });

    // Add click handlers for delete buttons
    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const songId = parseInt(btn.dataset.songId);
            if (confirm('Delete this song? This action cannot be undone.')) {
                await deleteUserSong(songId);
            }
        });
    });
}

// Update playlist UI
function updatePlaylistUI() {
    document.querySelectorAll('.playlist-item').forEach((item, index) => {
        item.classList.toggle('active', index === currentSongIndex);
    });
}

// Detect emotion
async function detectEmotion() {
    if (!stream) {
        alert('Camera not available. Please allow camera access.');
        return;
    }
    
    detectBtn.disabled = true;
    detectBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Detecting...';
    
    try {
        // Capture frame from webcam
        const context = canvas.getContext('2d');
        context.drawImage(webcam, 0, 0, canvas.width, canvas.height);
        const imageData = canvas.toDataURL('image/jpeg', 0.8);
        
        // Send to PHP backend which forwards to Python API
        const formData = new FormData();
        formData.append('action', 'detect');
        formData.append('image', imageData);
        
        const response = await fetch(`${API_BASE}/emotion.php`, {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        
        if (data.success || data.emotion) {
            updateEmotionDisplay(data.emotion, data.confidence);
            
            // Load music based on detected emotion
            if (data.emotion !== currentEmotion) {
                currentEmotion = data.emotion;
                await loadPlaylistByMood(currentEmotion);
            }
        } else {
            emotionConfidence.textContent = 'Detection failed. Try again.';
        }
    } catch (error) {
        console.error('Emotion detection failed:', error);
        emotionConfidence.textContent = 'Error connecting to AI service';
    }
    
    detectBtn.disabled = false;
    detectBtn.innerHTML = '<i class="fas fa-brain"></i> Detect Emotion';
}

// Update emotion display
function updateEmotionDisplay(emotion, confidence) {
    emotionIcon.innerHTML = `<i class="fas ${emotionIcons[emotion] || emotionIcons.neutral}"></i>`;
    emotionIcon.style.background = `linear-gradient(135deg, ${emotionColors[emotion]}, ${emotionColors[emotion]}99)`;
    emotionLabel.textContent = emotion.charAt(0).toUpperCase() + emotion.slice(1);
    emotionConfidence.textContent = `Confidence: ${Math.round((confidence || 0) * 100)}%`;
}

// Start auto-detection
function startAutoDetect() {
    if (autoDetectInterval) return;
    
    autoDetectInterval = setInterval(detectEmotion, 10000);
    detectEmotion(); // Detect immediately
}

// Stop auto-detection
function stopAutoDetect() {
    if (autoDetectInterval) {
        clearInterval(autoDetectInterval);
        autoDetectInterval = null;
    }
}

// Log playback action
async function logPlayback(action) {
    if (currentPlaylist.length === 0) return;
    
    try {
        const formData = new FormData();
        formData.append('action', 'log_playback');
        formData.append('song_id', currentPlaylist[currentSongIndex].id);
        formData.append('emotion', currentEmotion);
        formData.append('playback_action', action);
        
        await fetch(`${API_BASE}/music.php`, {
            method: 'POST',
            body: formData
        });
    } catch (error) {
        console.log('Failed to log playback:', error);
    }
}

// Delete user song
async function deleteUserSong(songId) {
    try {
        const formData = new FormData();
        formData.append('action', 'delete_user_song');
        formData.append('song_id', String(songId));

        const res = await fetch(`${API_BASE}/music.php`, {
            method: 'POST',
            body: formData
        });
        const data = await res.json();

        if (data.success) {
            // Remove the song from current playlist
            currentPlaylist = currentPlaylist.filter(song => song.id !== songId);

            // Adjust current song index if necessary
            if (currentSongIndex >= currentPlaylist.length) {
                currentSongIndex = Math.max(0, currentPlaylist.length - 1);
            }

            // Re-render playlist
            if (currentPlaylist.length > 0) {
                renderPlaylist();
                // If we deleted the currently playing song, play the next one
                if (currentPlaylist[currentSongIndex]) {
                    playSong(currentPlaylist[currentSongIndex]);
                }
            } else {
                playlistContainer.innerHTML = '<p style="color: rgba(255,255,255,0.5); font-size: 12px; text-align: center;">No songs available for this mood</p>';
                // Stop playback
                audioPlayer.pause();
                audioPlayer.src = '';
                songTitle.textContent = 'No song playing';
                songArtist.textContent = 'Select a mood to start';
            }
        } else {
            alert(data.error || 'Failed to delete song');
        }
    } catch (err) {
        console.error('Delete song failed:', err);
        alert('Failed to delete song (network error)');
    }
}

// Logout
async function logout() {
    try {
        await fetch(`${API_BASE}/auth.php?action=logout`);
    } catch (error) {
        console.log('Logout error:', error);
    }

    // Stop camera
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
    }

    window.location.href = 'index.html';
}

// Volume control functions (for voice commands)
window.volumeUp = function() {
    console.log('Voice command: volumeUp called');
    const newVolume = Math.min(100, parseInt(volumeSlider.value) + 10);
    volumeSlider.value = newVolume;
    audioPlayer.volume = newVolume / 100;
    console.log('Volume set to:', newVolume);
};

window.volumeDown = function() {
    console.log('Voice command: volumeDown called');
    const newVolume = Math.max(0, parseInt(volumeSlider.value) - 10);
    volumeSlider.value = newVolume;
    audioPlayer.volume = newVolume / 100;
    console.log('Volume set to:', newVolume);
};

window.playMusic = function() {
    console.log('Voice command: playMusic called, isPlaying:', isPlaying);
    if (!isPlaying) {
        console.log('Attempting to play music');
        audioPlayer.play().then(() => {
            console.log('Music started playing');
        }).catch(error => {
            console.error('Failed to play music:', error);
        });
    } else {
        console.log('Music is already playing');
    }
};

window.pauseMusic = function() {
    console.log('Voice command: pauseMusic called, isPlaying:', isPlaying);
    if (isPlaying) {
        console.log('Attempting to pause music');
        audioPlayer.pause();
        console.log('Music paused');
    } else {
        console.log('Music is already paused');
    }
};

window.nextSong = function() {
    console.log('Voice command: nextSong called');
    playNext();
};

window.previousSong = function() {
    console.log('Voice command: previousSong called');
    playPrevious();
};

// Initialize on load
document.addEventListener('DOMContentLoaded', init);
