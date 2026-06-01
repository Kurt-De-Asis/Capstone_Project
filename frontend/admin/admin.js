/**
 * Admin Dashboard JavaScript
 * Voice-Activated Music Player with Emotion Detection
 */

const API_BASE = '../../backend/php';

// Check admin session
async function checkAdminSession() {
    try {
        const response = await fetch(`${API_BASE}/auth.php?action=check_session`);
        const data = await response.json();
        
        if (!data.logged_in || data.type !== 'admin') {
            window.location.href = 'login.html';
        }
    } catch (error) {
        window.location.href = 'login.html';
    }
}

// Navigation
document.querySelectorAll('[data-section]').forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        
        // Update active nav
        document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
        link.classList.add('active');
        
        // Show section
        const section = link.dataset.section;
        document.querySelectorAll('.content-section').forEach(s => s.style.display = 'none');
        document.getElementById('section-' + section).style.display = 'block';
        
        // Load data
        loadSectionData(section);
    });
});

// Load section data
function loadSectionData(section) {
    switch (section) {
        case 'dashboard':
            loadDashboardStats();
            break;
        case 'songs':
            loadSongs();
            break;
        case 'users':
            loadUsers();
            break;
        case 'emotions':
            loadEmotionLogs();
            break;
        case 'playback':
            loadPlaybackLogs();
            break;
    }
}

// Load dashboard stats
async function loadDashboardStats() {
    try {
        const response = await fetch(`${API_BASE}/admin.php?action=get_dashboard_stats`);
        const data = await response.json();
        
        if (data.success) {
            document.getElementById('statUsers').textContent = data.stats.total_users;
            document.getElementById('statSongs').textContent = data.stats.total_songs;
            document.getElementById('statPlaybacks').textContent = data.stats.playbacks_today;
            
            // Songs by mood
            const songsByMood = data.stats.songs_by_mood || [];
            document.getElementById('songsByMood').innerHTML = songsByMood.map(s => 
                `<span class="badge badge-${s.mood} mr-2 mb-2" style="font-size: 14px;">${s.mood}: ${s.count}</span>`
            ).join('') || '<p class="text-muted">No songs yet</p>';
            
            // Recent emotions
            const recentEmotions = data.stats.recent_emotions || [];
            document.getElementById('recentEmotions').innerHTML = recentEmotions.map(e => 
                `<span class="badge badge-${e.emotion} mr-2 mb-2" style="font-size: 14px;">${e.emotion}: ${e.count}</span>`
            ).join('') || '<p class="text-muted">No emotions detected today</p>';
        }
    } catch (error) {
        console.error('Failed to load stats:', error);
    }
}

// Load songs
async function loadSongs() {
    try {
        const response = await fetch(`${API_BASE}/music.php?action=get_all_songs`);
        const data = await response.json();
        
        if (data.success) {
            document.getElementById('songsTable').innerHTML = data.songs.map(song => `
                <tr>
                    <td>${song.id}</td>
                    <td>${song.title}</td>
                    <td>${song.artist || '-'}</td>
                    <td><span class="badge badge-${song.mood}">${song.mood}</span></td>
                    <td>
                        <button class="btn btn-sm btn-danger" onclick="deleteSong(${song.id})">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `).join('') || '<tr><td colspan="5" class="text-center">No songs found</td></tr>';
        }
    } catch (error) {
        console.error('Failed to load songs:', error);
    }
}

// Upload song
document.getElementById('uploadForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    formData.append('action', 'upload_song');
    
    try {
        const response = await fetch(`${API_BASE}/admin.php`, {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert('Song uploaded successfully!');
            e.target.reset();
            loadSongs();
        } else {
            alert('Error: ' + (data.error || 'Upload failed'));
        }
    } catch (error) {
        alert('Upload failed. Please try again.');
    }
});

// Delete song
async function deleteSong(id) {
    if (!confirm('Are you sure you want to delete this song?')) return;
    
    const formData = new FormData();
    formData.append('action', 'delete_song');
    formData.append('id', id);
    
    try {
        const response = await fetch(`${API_BASE}/admin.php`, {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        
        if (data.success) {
            loadSongs();
        } else {
            alert('Error: ' + (data.error || 'Delete failed'));
        }
    } catch (error) {
        alert('Delete failed. Please try again.');
    }
}

// Load users
async function loadUsers() {
    try {
        const response = await fetch(`${API_BASE}/admin.php?action=get_users`);
        const data = await response.json();
        
        if (data.success) {
            document.getElementById('usersTable').innerHTML = data.users.map(user => `
                <tr>
                    <td>${user.id}</td>
                    <td>${user.username}</td>
                    <td>${user.email}</td>
                    <td>${user.full_name || '-'}</td>
                    <td>
                        <span class="badge ${user.is_active ? 'bg-success' : 'bg-danger'}">
                            ${user.is_active ? 'Active' : 'Inactive'}
                        </span>
                    </td>
                    <td>${new Date(user.created_at).toLocaleDateString()}</td>
                    <td>
                        <button class="btn btn-sm btn-warning" onclick="toggleUser(${user.id})">
                            <i class="fas fa-toggle-on"></i>
                        </button>
                        <button class="btn btn-sm btn-danger" onclick="deleteUser(${user.id})">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `).join('') || '<tr><td colspan="7" class="text-center">No users found</td></tr>';
        }
    } catch (error) {
        console.error('Failed to load users:', error);
    }
}

// Toggle user status
async function toggleUser(id) {
    const formData = new FormData();
    formData.append('action', 'toggle_user');
    formData.append('id', id);
    
    try {
        const response = await fetch(`${API_BASE}/admin.php`, {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        
        if (data.success) {
            loadUsers();
        }
    } catch (error) {
        console.error('Failed to toggle user:', error);
    }
}

// Delete user
async function deleteUser(id) {
    if (!confirm('Are you sure you want to delete this user?')) return;
    
    const formData = new FormData();
    formData.append('action', 'delete_user');
    formData.append('id', id);
    
    try {
        const response = await fetch(`${API_BASE}/admin.php`, {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        
        if (data.success) {
            loadUsers();
        }
    } catch (error) {
        console.error('Failed to delete user:', error);
    }
}

// Load emotion logs
async function loadEmotionLogs() {
    try {
        const response = await fetch(`${API_BASE}/emotion.php?action=get_emotion_logs`);
        const data = await response.json();
        
        if (data.success) {
            document.getElementById('emotionLogsTable').innerHTML = data.logs.map(log => `
                <tr>
                    <td>${log.id}</td>
                    <td>${log.username}</td>
                    <td><span class="badge badge-${log.emotion}">${log.emotion}</span></td>
                    <td>${log.confidence ? (log.confidence * 100).toFixed(1) + '%' : '-'}</td>
                    <td>${new Date(log.timestamp).toLocaleString()}</td>
                </tr>
            `).join('') || '<tr><td colspan="5" class="text-center">No emotion logs found</td></tr>';
        }
    } catch (error) {
        console.error('Failed to load emotion logs:', error);
    }
}

// Load playback logs
async function loadPlaybackLogs() {
    try {
        const response = await fetch(`${API_BASE}/admin.php?action=get_playback_logs`);
        const data = await response.json();
        
        if (data.success) {
            document.getElementById('playbackLogsTable').innerHTML = data.logs.map(log => `
                <tr>
                    <td>${log.id}</td>
                    <td>${log.username}</td>
                    <td>${log.song_title} - ${log.artist || 'Unknown'}</td>
                    <td><span class="badge badge-${log.emotion || 'neutral'}">${log.emotion || '-'}</span></td>
                    <td>${log.action}</td>
                    <td>${new Date(log.timestamp).toLocaleString()}</td>
                </tr>
            `).join('') || '<tr><td colspan="6" class="text-center">No playback logs found</td></tr>';
        }
    } catch (error) {
        console.error('Failed to load playback logs:', error);
    }
}

// Logout
document.getElementById('logoutBtn').addEventListener('click', async (e) => {
    e.preventDefault();
    
    try {
        await fetch(`${API_BASE}/auth.php?action=logout`);
    } catch (error) {
        console.log('Logout error:', error);
    }
    
    window.location.href = 'login.html';
});

// Initialize
checkAdminSession();
loadDashboardStats();

