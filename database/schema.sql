-- Voice-Activated Music Player with Emotion Detection
-- Database Schema for MySQL
-- Capstone Project

-- Run this file to create the database schema
-- Or use database/setup.php for automated setup with proper password hashes

CREATE DATABASE IF NOT EXISTS emotion_music_player;
USE emotion_music_player;

-- Users table - Regular user accounts
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    full_name VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    is_active TINYINT(1) DEFAULT 1
);

-- Admins table - Administrative accounts
CREATE TABLE IF NOT EXISTS admins (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    full_name VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Songs table - Music files with mood classification
CREATE TABLE IF NOT EXISTS songs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    artist VARCHAR(255),
    file_path VARCHAR(500) NOT NULL,
    mood ENUM('happy', 'sad', 'angry', 'neutral') NOT NULL,
    duration INT DEFAULT 0,
    uploaded_by INT NULL,  -- Admin who uploaded (NULL for user uploads)
    uploaded_by_user INT NULL,  -- User who uploaded (NULL for admin uploads)
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (uploaded_by) REFERENCES admins(id) ON DELETE SET NULL,
    FOREIGN KEY (uploaded_by_user) REFERENCES users(id) ON DELETE SET NULL
);

-- Playlists table - User-created music playlists
CREATE TABLE IF NOT EXISTS playlists (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    mood ENUM('happy', 'sad', 'angry', 'neutral') NOT NULL,
    description TEXT,
    user_id INT NULL,  -- Owner of the playlist
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Playlist songs junction table - Many-to-many relationship
CREATE TABLE IF NOT EXISTS playlist_songs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    playlist_id INT NOT NULL,
    song_id INT NOT NULL,
    position INT DEFAULT 0,  -- Order within playlist
    FOREIGN KEY (playlist_id) REFERENCES playlists(id) ON DELETE CASCADE,
    FOREIGN KEY (song_id) REFERENCES songs(id) ON DELETE CASCADE,
    UNIQUE KEY unique_playlist_song (playlist_id, song_id)  -- Prevent duplicates
);

-- Emotion logs table - Records of detected user emotions
CREATE TABLE IF NOT EXISTS emotion_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    emotion ENUM('happy', 'sad', 'angry', 'neutral') NOT NULL,
    confidence DECIMAL(5,2),  -- Confidence score (0.00-1.00)
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Playback logs table - Records of user music playback actions
CREATE TABLE IF NOT EXISTS playback_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    song_id INT NOT NULL,
    emotion ENUM('happy', 'sad', 'angry', 'neutral'),  -- Emotion when played
    action ENUM('play', 'pause', 'skip', 'previous', 'complete') NOT NULL,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (song_id) REFERENCES songs(id) ON DELETE CASCADE
);

-- Indexes for better performance
CREATE INDEX idx_songs_mood ON songs(mood);
CREATE INDEX idx_songs_uploaded_by_user ON songs(uploaded_by_user);
CREATE INDEX idx_playlists_user_id ON playlists(user_id);
CREATE INDEX idx_emotion_logs_user_timestamp ON emotion_logs(user_id, timestamp);
CREATE INDEX idx_playback_logs_user_timestamp ON playback_logs(user_id, timestamp);
CREATE INDEX idx_playlist_songs_playlist_position ON playlist_songs(playlist_id, position);

-- Default accounts (passwords will be hashed by setup.php)
-- DO NOT use these hashes directly - run setup.php for proper password hashing
INSERT INTO admins (username, email, password, full_name) VALUES
('admin', 'admin@example.com', 'PLACEHOLDER_HASH_RUN_SETUP_PHP', 'System Administrator')
ON DUPLICATE KEY UPDATE username = username;

INSERT INTO users (username, email, password, full_name) VALUES
('testuser', 'user@example.com', 'PLACEHOLDER_HASH_RUN_SETUP_PHP', 'Test User')
ON DUPLICATE KEY UPDATE username = username;

-- Setup complete message
SELECT 'Database schema created successfully!' as status;
SELECT 'Run database/setup.php to create proper password hashes and default playlists' as next_step;
