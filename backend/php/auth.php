<?php
/**
 * Authentication Handler
 * Voice-Activated Music Player with Emotion Detection
 */

require_once 'config.php';

header('Content-Type: application/json');

$action = $_POST['action'] ?? $_GET['action'] ?? '';

switch ($action) {
    case 'login':
        handleLogin();
        break;
    case 'admin_login':
        handleAdminLogin();
        break;
    case 'register':
        handleRegister();
        break;
    case 'logout':
        handleLogout();
        break;
    case 'check_session':
        checkSession();
        break;
    default:
        jsonResponse(['error' => 'Invalid action'], 400);
}

function handleLogin() {
    $username = $_POST['username'] ?? '';
    $password = $_POST['password'] ?? '';

    if (empty($username) || empty($password)) {
        jsonResponse(['error' => 'Username/Email and password required'], 400);
    }

    $pdo = getDBConnection();
    $stmt = $pdo->prepare("SELECT * FROM users WHERE (username = ? OR email = ?) AND is_active = 1");
    $stmt->execute([$username, $username]);
    $user = $stmt->fetch();

    if ($user && password_verify($password, $user['password'])) {
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['username'] = $user['username'];
        $_SESSION['user_type'] = 'user';
        jsonResponse(['success' => true, 'user' => [
            'id' => $user['id'],
            'username' => $user['username'],
            'full_name' => $user['full_name']
        ]]);
    } else {
        jsonResponse(['error' => 'Invalid credentials'], 401);
    }
}

function handleAdminLogin() {
    $username = $_POST['username'] ?? '';
    $password = $_POST['password'] ?? '';

    if (empty($username) || empty($password)) {
        jsonResponse(['error' => 'Username and password required'], 400);
    }

    $pdo = getDBConnection();
    $stmt = $pdo->prepare("SELECT * FROM admins WHERE username = ?");
    $stmt->execute([$username]);
    $admin = $stmt->fetch();

    if ($admin && password_verify($password, $admin['password'])) {
        $_SESSION['admin_id'] = $admin['id'];
        $_SESSION['admin_username'] = $admin['username'];
        $_SESSION['user_type'] = 'admin';
        jsonResponse(['success' => true, 'admin' => [
            'id' => $admin['id'],
            'username' => $admin['username'],
            'full_name' => $admin['full_name']
        ]]);
    } else {
        jsonResponse(['error' => 'Invalid credentials'], 401);
    }
}

function handleRegister() {
    $username = $_POST['username'] ?? '';
    $email = $_POST['email'] ?? '';
    $password = $_POST['password'] ?? '';
    $full_name = $_POST['full_name'] ?? '';

    if (empty($username) || empty($email) || empty($password)) {
        jsonResponse(['error' => 'All fields are required'], 400);
    }

    $pdo = getDBConnection();
    
    // Check if username or email exists
    $stmt = $pdo->prepare("SELECT id FROM users WHERE username = ? OR email = ?");
    $stmt->execute([$username, $email]);
    if ($stmt->fetch()) {
        jsonResponse(['error' => 'Username or email already exists'], 400);
    }

    $hashedPassword = password_hash($password, PASSWORD_DEFAULT);
    $stmt = $pdo->prepare("INSERT INTO users (username, email, password, full_name) VALUES (?, ?, ?, ?)");
    
    if ($stmt->execute([$username, $email, $hashedPassword, $full_name])) {
        jsonResponse(['success' => true, 'message' => 'Registration successful']);
    } else {
        jsonResponse(['error' => 'Registration failed'], 500);
    }
}

function handleLogout() {
    session_destroy();
    jsonResponse(['success' => true, 'message' => 'Logged out successfully']);
}

function checkSession() {
    if (isLoggedIn()) {
        jsonResponse(['logged_in' => true, 'type' => 'user', 'user_id' => $_SESSION['user_id'], 'username' => $_SESSION['username']]);
    } elseif (isAdminLoggedIn()) {
        jsonResponse(['logged_in' => true, 'type' => 'admin', 'admin_id' => $_SESSION['admin_id'], 'username' => $_SESSION['admin_username']]);
    } else {
        jsonResponse(['logged_in' => false]);
    }
}
?>

