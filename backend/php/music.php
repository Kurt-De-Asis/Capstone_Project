<?php
/**
 * Music API Handler
 * Voice-Activated Music Player with Emotion Detection
 */

require_once 'config.php';

header('Content-Type: application/json');

$action = $_POST['action'] ?? $_GET['action'] ?? '';

switch ($action) {
    case 'get_songs_by_mood':
        getSongsByMood();
        break;
    case 'get_all_songs':
        getAllSongs();
        break;
    case 'get_song':
        getSong();
        break;
    case 'upload_user_song':
        uploadUserSong();
        break;
    case 'get_my_playlists':
        getMyPlaylists();
        break;
    case 'create_playlist':
        createPlaylist();
        break;
    case 'delete_playlist':
        deletePlaylist();
        break;
    case 'get_playlist_songs':
        getPlaylistSongs();
        break;
    case 'add_song_to_playlist':
        addSongToPlaylist();
        break;
    case 'remove_song_from_playlist':
        removeSongFromPlaylist();
        break;
    case 'log_playback':
        logPlayback();
        break;
    case 'get_random_song':
        getRandomSongByMood();
        break;
    case 'delete_user_song':
        deleteUserSong();
        break;
    default:
        jsonResponse(['error' => 'Invalid action'], 400);
}

function uploadUserSong() {
    if (!isLoggedIn()) {
        jsonResponse(['error' => 'Not authenticated'], 401);
    }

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

    $validMoods = ['happy', 'sad', 'angry', 'neutral'];
    if (!in_array($mood, $validMoods)) {
        $mood = 'neutral';
    }

    // Validate file type by extension
    $allowedExtensions = ['mp3', 'wav', 'ogg', 'm4a', 'aac'];
    $extension = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    if (!in_array($extension, $allowedExtensions)) {
        jsonResponse(['error' => 'Invalid file type. Only MP3, WAV, OGG, M4A, AAC allowed'], 400);
    }

    // Check file size
    if ($file['size'] > MAX_FILE_SIZE) {
        jsonResponse(['error' => 'File too large. Maximum 50MB allowed'], 400);
    }

    // Create per-user upload directory
    $userId = (int)$_SESSION['user_id'];
    $uploadDir = __DIR__ . '/../../uploads/songs/users/' . $userId;
    if (!is_dir($uploadDir)) {
        mkdir($uploadDir, 0777, true);
    }

    $uploadDirReal = realpath($uploadDir);
    if (!$uploadDirReal) {
        jsonResponse(['error' => 'Upload directory not available'], 500);
    }

    // Generate unique filename
    $safeTitle = preg_replace('/[^a-zA-Z0-9]/', '_', $title);
    $filename = uniqid() . '_' . $safeTitle . '.' . $extension;
    $filepath = $uploadDirReal . DIRECTORY_SEPARATOR . $filename;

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

    if (!move_uploaded_file($file['tmp_name'], $filepath)) {
        jsonResponse(['error' => 'Failed to upload file. Check folder permissions.'], 500);
    }

    $pdo = getDBConnection();
    $relativePath = 'uploads/songs/users/' . $userId . '/' . $filename;

    // uploaded_by (admin) stays null; uploaded_by_user is set
    $stmt = $pdo->prepare("
        INSERT INTO songs (title, artist, file_path, mood, uploaded_by, uploaded_by_user)
        VALUES (?, ?, ?, ?, NULL, ?)
    ");

    if ($stmt->execute([$title, $artist, $relativePath, $mood, $userId])) {
        jsonResponse([
            'success' => true,
            'message' => 'Song uploaded successfully',
            'id' => $pdo->lastInsertId(),
            'song' => [
                'title' => $title,
                'artist' => $artist,
                'file_path' => $relativePath,
                'mood' => $mood
            ]
        ]);
    }

    // rollback file if DB insert fails
    if (file_exists($filepath)) {
        unlink($filepath);
    }
    jsonResponse(['error' => 'Failed to save song to database'], 500);
}

function getMyPlaylists() {
    if (!isLoggedIn()) {
        jsonResponse(['error' => 'Not authenticated'], 401);
    }

    $pdo = getDBConnection();
    $stmt = $pdo->prepare("
        SELECT id, name, mood, description, created_at
        FROM playlists
        WHERE user_id = ?
        ORDER BY created_at DESC
    ");
    $stmt->execute([$_SESSION['user_id']]);
    $playlists = $stmt->fetchAll();
    jsonResponse(['success' => true, 'playlists' => $playlists]);
}

function createPlaylist() {
    if (!isLoggedIn()) {
        jsonResponse(['error' => 'Not authenticated'], 401);
    }

    $name = trim($_POST['name'] ?? '');
    $mood = $_POST['mood'] ?? 'neutral';
    $description = trim($_POST['description'] ?? '');

    if ($name === '') {
        jsonResponse(['error' => 'Playlist name is required'], 400);
    }

    $validMoods = ['happy', 'sad', 'angry', 'neutral'];
    if (!in_array($mood, $validMoods)) {
        $mood = 'neutral';
    }

    $pdo = getDBConnection();

    // prevent duplicate names per user
    $stmt = $pdo->prepare("SELECT id FROM playlists WHERE user_id = ? AND name = ? LIMIT 1");
    $stmt->execute([$_SESSION['user_id'], $name]);
    if ($stmt->fetch()) {
        jsonResponse(['error' => 'You already have a playlist with that name'], 400);
    }

    $stmt = $pdo->prepare("INSERT INTO playlists (name, mood, description, user_id) VALUES (?, ?, ?, ?)");
    if ($stmt->execute([$name, $mood, $description, $_SESSION['user_id']])) {
        jsonResponse(['success' => true, 'playlist_id' => $pdo->lastInsertId()]);
    }

    jsonResponse(['error' => 'Failed to create playlist'], 500);
}

function deletePlaylist() {
    if (!isLoggedIn()) {
        jsonResponse(['error' => 'Not authenticated'], 401);
    }

    $playlistId = (int)($_POST['playlist_id'] ?? 0);
    if ($playlistId <= 0) {
        jsonResponse(['error' => 'Invalid playlist id'], 400);
    }

    $pdo = getDBConnection();
    $stmt = $pdo->prepare("DELETE FROM playlists WHERE id = ? AND user_id = ?");
    if ($stmt->execute([$playlistId, $_SESSION['user_id']]) && $stmt->rowCount() > 0) {
        jsonResponse(['success' => true]);
    }

    jsonResponse(['error' => 'Playlist not found'], 404);
}

function getPlaylistSongs() {
    if (!isLoggedIn()) {
        jsonResponse(['error' => 'Not authenticated'], 401);
    }

    $playlistId = (int)($_GET['playlist_id'] ?? 0);
    if ($playlistId <= 0) {
        jsonResponse(['error' => 'Invalid playlist id'], 400);
    }

    $pdo = getDBConnection();

    // Ownership check: allow only user's playlists
    $stmt = $pdo->prepare("SELECT id FROM playlists WHERE id = ? AND user_id = ?");
    $stmt->execute([$playlistId, $_SESSION['user_id']]);
    if (!$stmt->fetch()) {
        jsonResponse(['error' => 'Playlist not found'], 404);
    }

    $stmt = $pdo->prepare("
        SELECT s.id, s.title, s.artist, s.file_path, s.mood, s.duration
        FROM playlist_songs ps
        JOIN songs s ON ps.song_id = s.id
        WHERE ps.playlist_id = ?
        ORDER BY ps.position ASC, ps.id ASC
    ");
    $stmt->execute([$playlistId]);
    $songs = $stmt->fetchAll();

    jsonResponse(['success' => true, 'songs' => $songs]);
}

function addSongToPlaylist() {
    if (!isLoggedIn()) {
        jsonResponse(['error' => 'Not authenticated'], 401);
    }

    $playlistId = (int)($_POST['playlist_id'] ?? 0);
    $songId = (int)($_POST['song_id'] ?? 0);
    if ($playlistId <= 0 || $songId <= 0) {
        jsonResponse(['error' => 'Invalid playlist_id or song_id'], 400);
    }

    $pdo = getDBConnection();

    // Ownership check: allow only user's playlists
    $stmt = $pdo->prepare("SELECT id FROM playlists WHERE id = ? AND user_id = ?");
    $stmt->execute([$playlistId, $_SESSION['user_id']]);
    if (!$stmt->fetch()) {
        jsonResponse(['error' => 'Playlist not found'], 404);
    }

    // Check that song belongs to user
    $stmt = $pdo->prepare("SELECT id FROM songs WHERE id = ? AND uploaded_by_user = ?");
    $stmt->execute([$songId, $_SESSION['user_id']]);
    if (!$stmt->fetch()) {
        jsonResponse(['error' => 'Song not found'], 404);
    }

    // Avoid duplicates
    $stmt = $pdo->prepare("SELECT id FROM playlist_songs WHERE playlist_id = ? AND song_id = ? LIMIT 1");
    $stmt->execute([$playlistId, $songId]);
    if ($stmt->fetch()) {
        jsonResponse(['success' => true, 'message' => 'Song already in playlist']);
    }

    $stmt = $pdo->prepare("SELECT COALESCE(MAX(position), 0) AS max_pos FROM playlist_songs WHERE playlist_id = ?");
    $stmt->execute([$playlistId]);
    $maxPos = (int)$stmt->fetch()['max_pos'];

    $stmt = $pdo->prepare("INSERT INTO playlist_songs (playlist_id, song_id, position) VALUES (?, ?, ?)");
    if ($stmt->execute([$playlistId, $songId, $maxPos + 1])) {
        jsonResponse(['success' => true]);
    }

    jsonResponse(['error' => 'Failed to add song to playlist'], 500);
}

function removeSongFromPlaylist() {
    if (!isLoggedIn()) {
        jsonResponse(['error' => 'Not authenticated'], 401);
    }

    $playlistId = (int)($_POST['playlist_id'] ?? 0);
    $songId = (int)($_POST['song_id'] ?? 0);
    if ($playlistId <= 0 || $songId <= 0) {
        jsonResponse(['error' => 'Invalid playlist_id or song_id'], 400);
    }

    $pdo = getDBConnection();

    // Ownership check: allow only user's playlists
    $stmt = $pdo->prepare("SELECT id FROM playlists WHERE id = ? AND user_id = ?");
    $stmt->execute([$playlistId, $_SESSION['user_id']]);
    if (!$stmt->fetch()) {
        jsonResponse(['error' => 'Playlist not found'], 404);
    }

    $stmt = $pdo->prepare("DELETE FROM playlist_songs WHERE playlist_id = ? AND song_id = ?");
    if ($stmt->execute([$playlistId, $songId])) {
        jsonResponse(['success' => true]);
    }

    jsonResponse(['error' => 'Failed to remove song from playlist'], 500);
}

function getSongsByMood() {
    if (!isLoggedIn()) {
        jsonResponse(['error' => 'Not authenticated'], 401);
    }

    $mood = $_GET['mood'] ?? 'neutral';
    $validMoods = ['happy', 'sad', 'angry', 'neutral'];

    if (!in_array($mood, $validMoods)) {
        $mood = 'neutral';
    }

    $pdo = getDBConnection();
    $stmt = $pdo->prepare("SELECT id, title, artist, file_path, mood, duration FROM songs WHERE mood = ? AND uploaded_by_user = ? ORDER BY RAND()");
    $stmt->execute([$mood, $_SESSION['user_id']]);
    $songs = $stmt->fetchAll();

    jsonResponse(['success' => true, 'songs' => $songs, 'mood' => $mood]);
}

function getRandomSongByMood() {
    if (!isLoggedIn()) {
        jsonResponse(['error' => 'Not authenticated'], 401);
    }

    $mood = $_GET['mood'] ?? 'neutral';
    $validMoods = ['happy', 'sad', 'angry', 'neutral'];

    if (!in_array($mood, $validMoods)) {
        $mood = 'neutral';
    }

    $pdo = getDBConnection();
    $stmt = $pdo->prepare("SELECT id, title, artist, file_path, mood, duration FROM songs WHERE mood = ? AND uploaded_by_user = ? ORDER BY RAND() LIMIT 1");
    $stmt->execute([$mood, $_SESSION['user_id']]);
    $song = $stmt->fetch();

    if ($song) {
        jsonResponse(['success' => true, 'song' => $song]);
    } else {
        // Fallback to any user's song if no songs match the mood
        $stmt = $pdo->prepare("SELECT id, title, artist, file_path, mood, duration FROM songs WHERE uploaded_by_user = ? ORDER BY RAND() LIMIT 1");
        $stmt->execute([$_SESSION['user_id']]);
        $song = $stmt->fetch();
        jsonResponse(['success' => true, 'song' => $song, 'fallback' => true]);
    }
}

function getAllSongs() {
    if (!isLoggedIn()) {
        jsonResponse(['error' => 'Not authenticated'], 401);
    }

    $pdo = getDBConnection();
    $stmt = $pdo->prepare("SELECT id, title, artist, file_path, mood, duration, created_at FROM songs WHERE uploaded_by_user = ? ORDER BY created_at DESC");
    $stmt->execute([$_SESSION['user_id']]);
    $songs = $stmt->fetchAll();
    jsonResponse(['success' => true, 'songs' => $songs]);
}

function getSong() {
    if (!isLoggedIn()) {
        jsonResponse(['error' => 'Not authenticated'], 401);
    }

    $id = $_GET['id'] ?? 0;

    $pdo = getDBConnection();
    $stmt = $pdo->prepare("SELECT * FROM songs WHERE id = ? AND uploaded_by_user = ?");
    $stmt->execute([$id, $_SESSION['user_id']]);
    $song = $stmt->fetch();

    if ($song) {
        jsonResponse(['success' => true, 'song' => $song]);
    } else {
        jsonResponse(['error' => 'Song not found'], 404);
    }
}

function logPlayback() {
    if (!isLoggedIn()) {
        jsonResponse(['error' => 'Not authenticated'], 401);
    }

    $song_id = $_POST['song_id'] ?? 0;
    $emotion = $_POST['emotion'] ?? null;
    $action = $_POST['playback_action'] ?? 'play';

    $pdo = getDBConnection();
    $stmt = $pdo->prepare("INSERT INTO playback_logs (user_id, song_id, emotion, action) VALUES (?, ?, ?, ?)");

    if ($stmt->execute([$_SESSION['user_id'], $song_id, $emotion, $action])) {
        jsonResponse(['success' => true]);
    } else {
        jsonResponse(['error' => 'Failed to log playback'], 500);
    }
}

function deleteUserSong() {
    if (!isLoggedIn()) {
        jsonResponse(['error' => 'Not authenticated'], 401);
    }

    $songId = (int)($_POST['song_id'] ?? 0);
    if ($songId <= 0) {
        jsonResponse(['error' => 'Invalid song id'], 400);
    }

    $pdo = getDBConnection();

    // Check ownership and get file path
    $stmt = $pdo->prepare("SELECT file_path FROM songs WHERE id = ? AND uploaded_by_user = ?");
    $stmt->execute([$songId, $_SESSION['user_id']]);
    $song = $stmt->fetch();

    if (!$song) {
        jsonResponse(['error' => 'Song not found'], 404);
    }

    // Delete from database first
    $stmt = $pdo->prepare("DELETE FROM songs WHERE id = ? AND uploaded_by_user = ?");
    if (!$stmt->execute([$songId, $_SESSION['user_id']]) || $stmt->rowCount() === 0) {
        jsonResponse(['error' => 'Failed to delete song from database'], 500);
    }

    // Delete physical file
    $filePath = __DIR__ . '/../../' . $song['file_path'];
    if (file_exists($filePath)) {
        if (!unlink($filePath)) {
            // Log error but don't fail since DB deletion succeeded
            error_log("Failed to delete file: $filePath");
        }
    }

    jsonResponse(['success' => true, 'message' => 'Song deleted successfully']);
}
?>
