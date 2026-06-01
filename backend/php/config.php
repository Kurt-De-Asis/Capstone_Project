<?php
/**
 * Database Configuration
 * Voice-Activated Music Player with Emotion Detection
 * 
 * SETUP INSTRUCTIONS:
 * 1. Change DB_PASS if your MySQL has a password
 * 2. Run database/setup.php to create tables and default accounts
 */

// Database settings - modify if needed
define('DB_HOST', 'localhost');
define('DB_NAME', 'emotion_music_player');
define('DB_USER', 'root');
define('DB_PASS', '');  // Change this if you have a MySQL password

// Python AI Service URL
define('PYTHON_API_URL', 'http://localhost:5000');

// Upload settings
define('UPLOAD_PATH', __DIR__ . '/../../uploads/songs/');
define('MAX_FILE_SIZE', 50 * 1024 * 1024); // 50MB - make sure php.ini matches

// Start session
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// Database connection
function getDBConnection() {
    static $pdo = null;
    
    if ($pdo === null) {
        try {
            $pdo = new PDO(
                "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8mb4",
                DB_USER,
                DB_PASS,
                [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_EMULATE_PREPARES => false
                ]
            );
        } catch (PDOException $e) {
            http_response_code(500);
            die(json_encode([
                'error' => 'Database connection failed',
                'message' => 'Please run database/setup.php first or check your MySQL settings'
            ]));
        }
    }
    
    return $pdo;
}

// Check if user is logged in
function isLoggedIn() {
    return isset($_SESSION['user_id']);
}

// Check if admin is logged in
function isAdminLoggedIn() {
    return isset($_SESSION['admin_id']);
}

// Redirect helper
function redirect($url) {
    header("Location: $url");
    exit();
}

// JSON response helper
function jsonResponse($data, $code = 200) {
    http_response_code($code);
    header('Content-Type: application/json');
    header('Access-Control-Allow-Origin: *');
    echo json_encode($data);
    exit();
}
?>
