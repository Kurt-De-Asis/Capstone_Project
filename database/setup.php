<?php
/**
 * Database Setup Script
 * Run this file once to set up the database with proper password hashes
 * 
 * Usage: 
 * 1. Make sure MySQL is running
 * 2. Open in browser: http://localhost/Capstone/database/setup.php
 * 3. Or run via CLI: php setup.php
 */

$host = 'localhost';
$user = 'root';
$pass = '';  // Change if you have a MySQL password
$dbname = 'emotion_music_player';

echo "<pre>";
echo "===========================================\n";
echo "Emotion Music Player - Database Setup\n";
echo "===========================================\n\n";

try {
    // Connect to MySQL
    $pdo = new PDO("mysql:host=$host", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION
    ]);
    echo "[OK] Connected to MySQL\n";

    // Create database
    $pdo->exec("CREATE DATABASE IF NOT EXISTS $dbname");
    echo "[OK] Database '$dbname' created/verified\n";

    // Select database
    $pdo->exec("USE $dbname");

    // Create tables
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(50) NOT NULL UNIQUE,
            email VARCHAR(100) NOT NULL UNIQUE,
            password VARCHAR(255) NOT NULL,
            full_name VARCHAR(100),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            is_active TINYINT(1) DEFAULT 1
        )
    ");
    echo "[OK] Table 'users' created\n";

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS admins (
            id INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(50) NOT NULL UNIQUE,
            email VARCHAR(100) NOT NULL UNIQUE,
            password VARCHAR(255) NOT NULL,
            full_name VARCHAR(100),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
    ");
    echo "[OK] Table 'admins' created\n";

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS songs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            title VARCHAR(255) NOT NULL,
            artist VARCHAR(255),
            file_path VARCHAR(500) NOT NULL,
            mood ENUM('happy', 'sad', 'angry', 'neutral') NOT NULL,
            duration INT DEFAULT 0,
            uploaded_by INT,
            uploaded_by_user INT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (uploaded_by) REFERENCES admins(id) ON DELETE SET NULL,
            FOREIGN KEY (uploaded_by_user) REFERENCES users(id) ON DELETE SET NULL
        )
    ");
    echo "[OK] Table 'songs' created\n";

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS playlists (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(100) NOT NULL,
            mood ENUM('happy', 'sad', 'angry', 'neutral') NOT NULL,
            description TEXT,
            user_id INT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    ");
    echo "[OK] Table 'playlists' created\n";

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS playlist_songs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            playlist_id INT NOT NULL,
            song_id INT NOT NULL,
            position INT DEFAULT 0,
            FOREIGN KEY (playlist_id) REFERENCES playlists(id) ON DELETE CASCADE,
            FOREIGN KEY (song_id) REFERENCES songs(id) ON DELETE CASCADE
        )
    ");
    echo "[OK] Table 'playlist_songs' created\n";

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS emotion_logs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            emotion ENUM('happy', 'sad', 'angry', 'neutral') NOT NULL,
            confidence DECIMAL(5,2),
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    ");
    echo "[OK] Table 'emotion_logs' created\n";

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS playback_logs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            song_id INT NOT NULL,
            emotion ENUM('happy', 'sad', 'angry', 'neutral'),
            action ENUM('play', 'pause', 'skip', 'previous', 'complete') NOT NULL,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (song_id) REFERENCES songs(id) ON DELETE CASCADE
        )
    ");
    echo "[OK] Table 'playback_logs' created\n";

    /**
     * Light-weight migrations for existing installs:
     * - add songs.uploaded_by_user
     * - add playlists.user_id
     * - add missing foreign keys
     */
    $columnExists = function(string $table, string $column) use ($pdo, $dbname): bool {
        $stmt = $pdo->prepare("
            SELECT COUNT(*) AS cnt
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?
        ");
        $stmt->execute([$dbname, $table, $column]);
        return ((int)$stmt->fetch()['cnt']) > 0;
    };

    // songs.uploaded_by_user
    if (!$columnExists('songs', 'uploaded_by_user')) {
        $pdo->exec("ALTER TABLE songs ADD COLUMN uploaded_by_user INT NULL AFTER uploaded_by");
        echo "[OK] Migrated: added songs.uploaded_by_user\n";
    }

    // playlists.user_id
    if (!$columnExists('playlists', 'user_id')) {
        $pdo->exec("ALTER TABLE playlists ADD COLUMN user_id INT NULL AFTER description");
        echo "[OK] Migrated: added playlists.user_id\n";
    }

    // Best-effort foreign keys (ignore if they already exist / fail)
    try {
        $pdo->exec("ALTER TABLE songs ADD CONSTRAINT fk_songs_uploaded_by_user FOREIGN KEY (uploaded_by_user) REFERENCES users(id) ON DELETE SET NULL");
        echo "[OK] Migrated: added FK songs.uploaded_by_user -> users.id\n";
    } catch (PDOException $e) {
        // ignore
    }

    try {
        $pdo->exec("ALTER TABLE playlists ADD CONSTRAINT fk_playlists_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE");
        echo "[OK] Migrated: added FK playlists.user_id -> users.id\n";
    } catch (PDOException $e) {
        // ignore
    }

    // Generate proper password hashes
    $adminPassword = password_hash('admin123', PASSWORD_DEFAULT);
    $userPassword = password_hash('user123', PASSWORD_DEFAULT);

    // Insert or update admin
    $stmt = $pdo->prepare("SELECT id FROM admins WHERE username = 'admin'");
    $stmt->execute();
    if ($stmt->fetch()) {
        $stmt = $pdo->prepare("UPDATE admins SET password = ? WHERE username = 'admin'");
        $stmt->execute([$adminPassword]);
        echo "[OK] Admin password updated\n";
    } else {
        $stmt = $pdo->prepare("INSERT INTO admins (username, email, password, full_name) VALUES (?, ?, ?, ?)");
        $stmt->execute(['admin', 'admin@example.com', $adminPassword, 'System Administrator']);
        echo "[OK] Admin account created\n";
    }

    // Insert or update test user
    $stmt = $pdo->prepare("SELECT id FROM users WHERE username = 'testuser'");
    $stmt->execute();
    if ($stmt->fetch()) {
        $stmt = $pdo->prepare("UPDATE users SET password = ? WHERE username = 'testuser'");
        $stmt->execute([$userPassword]);
        echo "[OK] Test user password updated\n";
    } else {
        $stmt = $pdo->prepare("INSERT INTO users (username, email, password, full_name) VALUES (?, ?, ?, ?)");
        $stmt->execute(['testuser', 'user@example.com', $userPassword, 'Test User']);
        echo "[OK] Test user account created\n";
    }

    // Insert default playlists for test user
    $stmt = $pdo->prepare("SELECT id FROM users WHERE username = 'testuser'");
    $stmt->execute();
    $testUser = $stmt->fetch();
    if ($testUser) {
        $playlists = [
            ['Happy Vibes', 'happy', 'Upbeat and cheerful songs for happy moments'],
            ['Melancholy Melodies', 'sad', 'Acoustic and slow songs for reflective moods'],
            ['Energy Boost', 'angry', 'Rock and energetic tracks to channel your energy'],
            ['Chill Zone', 'neutral', 'Relaxing instrumental music for calm moments']
        ];

        foreach ($playlists as $playlist) {
            $stmt = $pdo->prepare("SELECT id FROM playlists WHERE name = ? AND user_id = ?");
            $stmt->execute([$playlist[0], $testUser['id']]);
            if (!$stmt->fetch()) {
                $stmt = $pdo->prepare("INSERT INTO playlists (name, mood, description, user_id) VALUES (?, ?, ?, ?)");
                $stmt->execute([$playlist[0], $playlist[1], $playlist[2], $testUser['id']]);
            }
        }
        echo "[OK] Default playlists created for test user\n";
    }

    echo "\n===========================================\n";
    echo "Setup Complete!\n";
    echo "===========================================\n\n";
    echo "Default Accounts:\n";
    echo "  Admin:  username=admin, password=admin123\n";
    echo "  User:   username=testuser, password=user123\n\n";
    echo "Next Steps:\n";
    echo "  1. Start the Python AI service (cd ai-service && python app.py)\n";
    echo "  2. Open http://localhost/Capstone/frontend/admin/login.html\n";
    echo "  3. Login as admin and upload some songs\n";
    echo "  4. Open http://localhost/Capstone/frontend/ to use the player\n";

} catch (PDOException $e) {
    echo "[ERROR] " . $e->getMessage() . "\n";
}

echo "</pre>";
?>
