"""
Emotion Detection AI Service
Voice-Activated Music Player with Emotion Detection
Using MediaPipe Face Detection + FER for emotion recognition
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import cv2
import numpy as np
import base64

app = Flask(__name__)
CORS(app)

# Try to load MediaPipe and FER
MEDIAPIPE_FER_AVAILABLE = False

try:
    import mediapipe as mp
    from fer.fer import FER
    MEDIAPIPE_FER_AVAILABLE = True
    print("MediaPipe + FER emotion detection loaded successfully")
except Exception as e:
    print(f"MediaPipe/FER not available: {e}")

# Emotion mapping
EMOTION_MAP = {
    'angry': 'angry',
    'disgust': 'angry',
    'fear': 'sad',
    'happy': 'happy',
    'sad': 'sad',
    'surprise': 'happy',
    'neutral': 'neutral'
}

EMOTIONS = ['angry', 'happy', 'neutral', 'sad']


def decode_base64_image(base64_string):
    """Decode base64 image string to OpenCV format"""
    try:
        if ',' in base64_string:
            base64_string = base64_string.split(',')[1]
        
        img_data = base64.b64decode(base64_string)
        nparr = np.frombuffer(img_data, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        return img
    except Exception as e:
        print(f"Error decoding image: {e}")
        return None


@app.route('/detect_emotion', methods=['POST'])
def detect_emotion():
    """Main endpoint for emotion detection using MediaPipe + FER"""
    try:
        data = request.get_json()

        if not data or 'image' not in data:
            return jsonify({'error': 'No image data provided'}), 400

        image = decode_base64_image(data['image'])

        if image is None:
            return jsonify({'error': 'Failed to decode image'}), 400

        if not MEDIAPIPE_FER_AVAILABLE:
            return jsonify({
                'emotion': 'neutral',
                'confidence': 0.5,
                'error': 'MediaPipe/FER not loaded. Install with: pip install mediapipe fer'
            })

        try:
            # Initialize FER emotion detector
            emotion_detector = FER(mtcnn=True)

            # Detect emotions in the image
            # FER returns a list of dictionaries with emotion predictions
            result = emotion_detector.detect_emotions(image)

            if not result:
                # No faces detected
                return jsonify({
                    'emotion': 'neutral',
                    'confidence': 0.5,
                    'face_detected': False,
                    'message': 'No face detected in image'
                })

            # Get the first (most prominent) face detection result
            face_result = result[0]
            emotions = face_result['emotions']
            bounding_box = face_result['box']

            # Find the dominant emotion
            dominant_emotion = max(emotions, key=emotions.get)
            confidence = float(emotions[dominant_emotion])

            # Map to our categories
            mapped_emotion = EMOTION_MAP.get(dominant_emotion, 'neutral')

            # Convert all emotion values to Python floats for JSON serialization
            raw_emotions = {k: float(v) for k, v in emotions.items()}

            return jsonify({
                'emotion': mapped_emotion,
                'confidence': round(confidence, 2),
                'face_detected': True,
                'raw_emotions': raw_emotions,
                'dominant_raw': dominant_emotion,
                'bounding_box': bounding_box
            })

        except Exception as e:
            print(f"MediaPipe/FER analysis error: {e}")
            return jsonify({
                'emotion': 'neutral',
                'confidence': 0.5,
                'face_detected': False,
                'message': str(e)
            })

    except Exception as e:
        print(f"Error in emotion detection: {e}")
        return jsonify({
            'emotion': 'neutral',
            'confidence': 0.5,
            'error': str(e)
        })


@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({
        'status': 'healthy',
        'mediapipe_fer_available': MEDIAPIPE_FER_AVAILABLE,
        'service': 'Emotion Detection AI Service'
    })


@app.route('/', methods=['GET'])
def index():
    return jsonify({
        'service': 'Voice-Activated Music Player - Emotion Detection API',
        'version': '3.0.0',
        'mediapipe_fer_available': MEDIAPIPE_FER_AVAILABLE,
        'supported_emotions': EMOTIONS,
        'library': 'MediaPipe + FER'
    })


if __name__ == '__main__':
    print("=" * 60)
    print("Emotion Detection AI Service")
    print("Voice-Activated Music Player with Emotion Detection")
    print("=" * 60)
    print(f"MediaPipe + FER: {'Loaded' if MEDIAPIPE_FER_AVAILABLE else 'Not Available'}")
    print("Starting server on http://localhost:5000")
    print("=" * 60)

    app.run(host='0.0.0.0', port=5000, debug=True)
