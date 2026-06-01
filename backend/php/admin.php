<?php
/**
 * Admin API Handler
 * Voice-Activated Music Player with Emotion Detection
 */

require_once 'config.php';

header('Content-Type: application/json');

$action = $_POST['action'] ?? $_GET['action'] ?? '';

// Check admin authentication for all actions except login
if ($action !== 'login' && !isAdminLoggedIn()) {
    jsonResponse(['error' => 'Admin access required'], 403);
}

switch ($action) {
    case 'upload_song':
        uploadSong();
        break;
    case 'delete_song':
        deleteSong();
        break;
    case 'update_song':
        updateSong();
        break;
    case 'get_users':
        getUsers();
        break;
    case 'toggle_user':
        toggleUser();
        break;
    case 'delete_user':
        deleteUser();
        break;
    case 'get_playback_logs':
        getPlaybackLogs();
        break;
    case 'get_dashboard_stats':
        getDashboardStats();
        break;
    default:
        jsonResponse(['error' => 'Invalid action'], 400);
}

function uploadSong() {
    if (!isset($_FILES['song_file'])) {
        jsonResponse(['error' => 'No file uploaded'], 400);
    }

    $file = $_FILES['song_file'];
    $title = $_POST['title'] ?? '';
    $artist = $_POST['artist'] ?? '';
    $mood = $_POST['mood'] ?? 'neutral';

    if (empty($title)) {
        jsonResponse(['error' => 'Song title is required'], 400);
    }

    // Validate file type by extension (more reliable than MIME type)
    $allowedExtensions = ['mp3', 'wav', 'ogg', 'm4a', 'aac'];
    $extension = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    if (!in_array($extension, $allowedExtensions)) {
        jsonResponse(['error' => 'Invalid file type. Only MP3, WAV, OGG, M4A, AAC allowed'], 400);
    }

    // Check file size
    if ($file['size'] > MAX_FILE_SIZE) {
        jsonResponse(['error' => 'File too large. Maximum 10MB allowed'], 400);
    }

    // Create upload directory if not exists
    $uploadDir = realpath(__DIR__ . '/../../uploads/songs');
    if (!$uploadDir) {
        $uploadDir = __DIR__ . '/../../uploads/songs';
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0777, true);
        }
        $uploadDir = realpath($uploadDir);
    }

    // Generate unique filename
    $extension = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    $filename = uniqid() . '_' . preg_replace('/[^a-zA-Z0-9]/', '_', $title) . '.' . $extension;
    $filepath = $uploadDir . DIRECTORY_SEPARATOR . $filename;

    // Check for upload errors
    if ($file['error'] !== UPLOAD_ERR_OK) {
        $errors = [
            UPLOAD_ERR_INI_SIZE => 'File exceeds upload_max_filesize in php.ini',
            UPLOAD_ERR_FORM_SIZE => 'File exceeds MAX_FILE_SIZE in form',
            UPLOAD_ERR_PARTIAL => 'File was only partially uploaded',
            UPLOAD_ERR_NO_FILE => 'No file was uploaded',
            UPLOAD_ERR_NO_TMP_DIR => 'Missing temp folder',
            UPLOAD_ERR_CANT_WRITE => 'Failed to write to disk',
            UPLOAD_ERR_EXTENSION => 'Upload blocked by extension'
        ];
        jsonResponse(['error' => $errors[$file['error']] ?? 'Unknown upload error'], 400);
    }

    if (move_uploaded_file($file['tmp_name'], $filepath)) {
        $pdo = getDBConnection();
        $stmt = $pdo->prepare("INSERT INTO songs (title, artist, file_path, mood, uploaded_by) VALUES (?, ?, ?, ?, ?)");
        
        if ($stmt->execute([$title, $artist, 'uploads/songs/' . $filename, $mood, $_SESSION['admin_id']])) {
            jsonResponse(['success' => true, 'message' => 'Song uploaded successfully', 'id' => $pdo->lastInsertId()]);
        } else {
            unlink($filepath);
            jsonResponse(['error' => 'Failed to save song to database'], 500);
        }
    } else {
        jsonResponse(['error' => 'Failed to upload file. Check folder permissions.'], 500);
    }
}

function deleteSong() {
    $id = $_POST['id'] ?? 0;

    $pdo = getDBConnection();
    
    // Get file path first
    $stmt = $pdo->prepare("SELECT file_path FROM songs WHERE id = ?");
    $stmt->execute([$id]);
    $song = $stmt->fetch();

    if ($song) {
        // Delete file
        $filepath = __DIR__ . '/../../' . $song['file_path'];
        if (file_exists($filepath)) {
            unlink($filepath);
        }

        // Delete from database
        $stmt = $pdo->prepare("DELETE FROM songs WHERE id = ?");
        if ($stmt->execute([$id])) {
            jsonResponse(['success' => true, 'message' => 'Song deleted']);
        } else {
            jsonResponse(['error' => 'Failed to delete song'], 500);
        }
    } else {
        jsonResponse(['error' => 'Song not found'], 404);
    }
}

function updateSong() {
    $id = $_POST['id'] ?? 0;
    $title = $_POST['title'] ?? '';
    $artist = $_POST['artist'] ?? '';
    $mood = $_POST['mood'] ?? 'neutral';

    $pdo = getDBConnection();
    $stmt = $pdo->prepare("UPDATE songs SET title = ?, artist = ?, mood = ? WHERE id = ?");
    
    if ($stmt->execute([$title, $artist, $mood, $id])) {
        jsonResponse(['success' => true, 'message' => 'Song updated']);
    } else {
        jsonResponse(['error' => 'Failed to update song'], 500);
    }
}

function getUsers() {
    $pdo = getDBConnection();
    $stmt = $pdo->query("SELECT id, username, email, full_name, is_active, created_at FROM users ORDER BY created_at DESC");
    $users = $stmt->fetchAll();
    jsonResponse(['success' => true, 'users' => $users]);
}

function toggleUser() {
    $id = $_POST['id'] ?? 0;
    
    $pdo = getDBConnection();
    $stmt = $pdo->prepare("UPDATE users SET is_active = NOT is_active WHERE id = ?");
    
    if ($stmt->execute([$id])) {
        jsonResponse(['success' => true, 'message' => 'User status updated']);
    } else {
        jsonResponse(['error' => 'Failed to update user'], 500);
    }
}

function deleteUser() {
    $id = $_POST['id'] ?? 0;
    
    $pdo = getDBConnection();
    $stmt = $pdo->prepare("DELETE FROM users WHERE id = ?");
    
    if ($stmt->execute([$id])) {
        jsonResponse(['success' => true, 'message' => 'User deleted']);
    } else {
        jsonResponse(['error' => 'Failed to delete user'], 500);
    }
}

function getPlaybackLogs() {
    $pdo = getDBConnection();
    $stmt = $pdo->query("
        SELECT pl.*, u.username, s.title as song_title, s.artist 
        FROM playback_logs pl 
        JOIN users u ON pl.user_id = u.id 
        JOIN songs s ON pl.song_id = s.id 
        ORDER BY pl.timestamp DESC 
        LIMIT 100
    ");
    $logs = $stmt->fetchAll();
    jsonResponse(['success' => true, 'logs' => $logs]);
}

function getDashboardStats() {
    $pdo = getDBConnection();
    
    $stats = [];
    
    // Total users
    $stmt = $pdo->query("SELECT COUNT(*) as count FROM users");
    $stats['total_users'] = $stmt->fetch()['count'];
    
    // Total songs
    $stmt = $pdo->query("SELECT COUNT(*) as count FROM songs");
    $stats['total_songs'] = $stmt->fetch()['count'];
    
    // Songs by mood
    $stmt = $pdo->query("SELECT mood, COUNT(*) as count FROM songs GROUP BY mood");
    $stats['songs_by_mood'] = $stmt->fetchAll();
    
    // Recent emotions
    $stmt = $pdo->query("SELECT emotion, COUNT(*) as count FROM emotion_logs WHERE timestamp > DATE_SUB(NOW(), INTERVAL 24 HOUR) GROUP BY emotion");
    $stats['recent_emotions'] = $stmt->fetchAll();
    
    // Total playbacks today
    $stmt = $pdo->query("SELECT COUNT(*) as count FROM playback_logs WHERE timestamp > DATE_SUB(NOW(), INTERVAL 24 HOUR)");
    $stats['playbacks_today'] = $stmt->fetch()['count'];

    jsonResponse(['success' => true, 'stats' => $stats]);
}
?>

