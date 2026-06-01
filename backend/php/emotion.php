<?php
/**
 * Emotion Detection API Handler
 * Communicates with Python AI Service
 * Voice-Activated Music Player with Emotion Detection
 */

require_once 'config.php';

header('Content-Type: application/json');

$action = $_POST['action'] ?? $_GET['action'] ?? '';

switch ($action) {
    case 'detect':
        detectEmotion();
        break;
    case 'log_emotion':
        logEmotion();
        break;
    case 'get_emotion_logs':
        getEmotionLogs();
        break;
    default:
        jsonResponse(['error' => 'Invalid action'], 400);
}

function detectEmotion() {
    if (!isLoggedIn()) {
        jsonResponse(['error' => 'Not authenticated'], 401);
    }

    // Get base64 image from POST
    $imageData = $_POST['image'] ?? '';
    
    if (empty($imageData)) {
        jsonResponse(['error' => 'No image data provided'], 400);
    }

    // Send to Python API
    $ch = curl_init(PYTHON_API_URL . '/detect_emotion');
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode(['image' => $imageData]));
    curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_TIMEOUT, 30);
    
    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $error = curl_error($ch);
    curl_close($ch);

    if ($error) {
        jsonResponse(['error' => 'Failed to connect to AI service: ' . $error], 500);
    }

    $result = json_decode($response, true);
    
    if ($httpCode === 200 && isset($result['emotion'])) {
        // Log the detected emotion
        $pdo = getDBConnection();
        $stmt = $pdo->prepare("INSERT INTO emotion_logs (user_id, emotion, confidence) VALUES (?, ?, ?)");
        $stmt->execute([
            $_SESSION['user_id'],
            $result['emotion'],
            $result['confidence'] ?? null
        ]);

        jsonResponse([
            'success' => true,
            'emotion' => $result['emotion'],
            'confidence' => $result['confidence'] ?? null
        ]);
    } else {
        // Default to neutral if detection fails
        jsonResponse([
            'success' => true,
            'emotion' => 'neutral',
            'confidence' => 0,
            'fallback' => true
        ]);
    }
}

function logEmotion() {
    if (!isLoggedIn()) {
        jsonResponse(['error' => 'Not authenticated'], 401);
    }

    $emotion = $_POST['emotion'] ?? 'neutral';
    $confidence = $_POST['confidence'] ?? 0;

    $pdo = getDBConnection();
    $stmt = $pdo->prepare("INSERT INTO emotion_logs (user_id, emotion, confidence) VALUES (?, ?, ?)");
    
    if ($stmt->execute([$_SESSION['user_id'], $emotion, $confidence])) {
        jsonResponse(['success' => true]);
    } else {
        jsonResponse(['error' => 'Failed to log emotion'], 500);
    }
}

function getEmotionLogs() {
    if (!isAdminLoggedIn()) {
        jsonResponse(['error' => 'Admin access required'], 403);
    }

    $pdo = getDBConnection();
    $stmt = $pdo->query("
        SELECT el.*, u.username, u.full_name 
        FROM emotion_logs el 
        JOIN users u ON el.user_id = u.id 
        ORDER BY el.timestamp DESC 
        LIMIT 100
    ");
    $logs = $stmt->fetchAll();

    jsonResponse(['success' => true, 'logs' => $logs]);
}
?>

