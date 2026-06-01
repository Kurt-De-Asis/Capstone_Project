# Voice-Activated Music Player with Emotion Detection

A **software-based capstone project** that automatically plays music based on the user's detected facial emotion and supports voice commands for playback control.

> **Note:** This is a prototype-level implementation suitable for BSIT capstone defense. It uses MediaPipe + FER for emotion detection.

---

## 📋 System Overview

This web-based system combines:
- **Facial Emotion Detection** - Detects user emotions (Happy, Sad, Angry, Neutral) via webcam using MediaPipe + FER
- **Automatic Music Selection** - Plays mood-appropriate music based on detected emotion
- **Voice Commands** - Control playback using voice (Web Speech API)
- **Admin Dashboard** - Manage songs, users, and view activity logs

---

## 🔧 Technology Stack

| Component | Technology |
|-----------|------------|
| Frontend | HTML, CSS, JavaScript, AdminLTE |
| Backend | PHP 7.4+, MySQL |
| AI Service | Python 3.12, Flask, MediaPipe, FER |
| Voice Recognition | Web Speech API (Browser) |
| Music Playback | HTML5 Audio |

---

## 📁 Project Structure

```
Capstone/
├── frontend/
│   ├── admin/           # Admin dashboard (AdminLTE)
│   ├── css/             # Stylesheets
│   ├── js/              # JavaScript files
│   ├── index.html       # User login page
│   └── player.html      # Main music player
├── backend/
│   └── php/             # PHP API files
├── ai-service/
│   ├── app.py           # Flask emotion detection API
│   └── requirements.txt # Python dependencies
├── database/
│   ├── schema.sql       # MySQL database schema
│   └── setup.php        # Auto-setup script (recommended)
├── uploads/
│   └── songs/           # Uploaded audio files
└── README.md
```

---

## 🚀 Complete Setup Guide (Step-by-Step)

### Prerequisites

#### 1. Install WAMP Server (Windows)
- Download WAMP64 from  
- Install to default location (C:\wamp64)
- Launch WAMP and ensure all services are green (Apache, MySQL, PHP)

#### 2. Install Python 3.12 (Critical - Do NOT use Python 3.13/3.14)
- **CRITICAL:** Use Python 3.12.x specifically to avoid numpy compilation issues
- Download from: https://www.python.org/ftp/python/3.12.8/python-3.12.8-amd64.exe
- During installation:
  - ✅ Check "Add Python to PATH"
  - ✅ Check "Install for all users"
- Verify: Open Command Prompt and run `python --version` → Should show "Python 3.12.x"

#### 3. Modern Browser
- Google Chrome or Microsoft Edge (required for voice commands)

### Step 1: Get Project Files

1. Download the project ZIP file
2. Extract to `C:\wamp64\www\Capstone`
3. Ensure the folder structure matches above

### Step 2: Database Setup

1. Start WAMP Server (green indicators for Apache and MySQL)
2. Open browser and go to: `http://localhost/Capstone/database/setup.php`
3. The script will automatically create the database and default accounts

**Default Accounts:**
- Admin: `admin` / `admin123`
- User: `testuser` / `user123`

### Step 3: Configure PHP for File Uploads

1. Click WAMP tray icon → PHP → php.ini
2. Find and update these lines:
   ```
   upload_max_filesize = 50M
   post_max_size = 50M
   max_execution_time = 300
   ```
3. Save and restart WAMP

### Step 4: AI Service Setup (Python)

1. Open Command Prompt as Administrator
2. Navigate to project directory:
   ```cmd
   cd C:\wamp64\www\Capstone\ai-service
   ```

3. Create virtual environment:
   ```cmd
   python -m venv myenv
   ```

4. Activate virtual environment:
   ```cmd
   myenv\Scripts\activate
   ```
   (You should see `(myenv)` in the prompt)

5. Upgrade pip:
   ```cmd
   python -m pip install --upgrade pip
   ```

6. Install dependencies (one by one to avoid conflicts):
   ```cmd
   pip install flask flask-cors
   pip install numpy
   pip install opencv-python
   pip install mediapipe
   pip install fer
   ```

7. Test the installation:
   ```cmd
   python -c "import flask, cv2, numpy, mediapipe; from fer.fer import FER; print('All libraries working!')"
   ```

8. Run the AI service:
   ```cmd
   python app.py
   ```
   Should show:
   ```
   MediaPipe + FER emotion detection loaded successfully
   Starting server on http://localhost:5000
   ```

### Step 5: Verify Everything Works

1. **Database:** Visit `http://localhost/Capstone/database/setup.php`
2. **AI Service:** Visit `http://localhost:5000/health` → Should return:
   ```json
   {
     "mediapipe_fer_available": true,
     "service": "Emotion Detection AI Service",
     "status": "healthy"
   }
   ```
3. **Admin Login:** `http://localhost/Capstone/frontend/admin/login.html`
4. **User Login:** `http://localhost/Capstone/frontend/`

---

## 🏃‍♂️ How to Run the System

### Daily Startup (After Initial Setup)

1. **Start WAMP Server** (Apache + MySQL)
2. **Start AI Service:**
   ```cmd
   cd C:\wamp64\www\Capstone\ai-service
   myenv\Scripts\activate
   python app.py
   ```
3. **Access Application:**
   - Admin: `http://localhost/Capstone/frontend/admin/login.html`
   - User: `http://localhost/Capstone/frontend/`

### For Admins
1. Login with `admin` / `admin123`
2. Upload songs with mood tags (Happy, Sad, Angry, Neutral)
3. Supported formats: MP3, WAV, OGG, M4A, AAC

### For Users

1. Login with `testuser` / `user123`
2. Allow camera and microphone permissions
3. Click "Detect Emotion" to start emotion-based music
4. **Voice Commands**: Smart multi-input voice control system:
   - **Wake Words**: "Hey", "Hey music", "Listen", "Music", "Okay music", "Hi music"
   - **Commands** (say any of these after activation):
     - "play" or "play music" - Start/resume music
     - "pause" or "stop" - Pause music
     - "next" or "next song" or "skip" - Play next song
     - "previous" or "previous song" or "back" - Play previous song
     - "volume up" or "louder" - Increase volume
     - "volume down" or "quieter" or "softer" - Decrease volume

   **Smart Voice Control Features:**
   - 🎤 **Wake Word Mode (No Music)**: Say "Hey" to activate when music is stopped
   - 🎙️ **Multi-Input Mode (Music Playing)**: Multiple ways to activate while music plays
   - 🔄 **Auto Mode Switching**: Automatically adapts based on music playback
   - ✅ **Privacy-Focused**: Only listens after explicit activation
   - 🎵 **Music-Aware**: Adapts to browser audio limitations
   - 🔧 **Multiple Activation Methods**: Click, hold, keyboard shortcuts
   - 🛠️ **Self-Recovery**: Automatically recovers from errors

   **Voice Activation Methods (when music is playing):**
   - **Click & Hold**: Click and hold the microphone icon
   - **Spacebar**: Press and hold spacebar (releases when you let go)
   - **Quick Click**: Click microphone icon for 5-second listening window
   - **Keyboard**: Press Escape to stop listening anytime

   **Usage Examples:**
   - **No Music**: Say *"Hey, play music"* → Music starts
   - **Music Playing**: Hold spacebar → Say *"next song"* → Skips track
   - **Click Method**: Click & hold mic → Say *"volume up"* → Increases volume
   - **Quick Method**: Click mic → Say *"pause"* within 5 seconds

   **⚠️ Browser Limitation Note:**
   Due to browser security features, continuous voice listening is not possible while music plays. The system provides multiple fast activation methods to make voice control seamless and responsive.

---

## 🎵 Emotion to Music Mapping

| Emotion | Music Type | Triggers |
|---------|------------|----------|
| Happy | Pop/Upbeat | Smiling, laughing |
| Sad | Acoustic/Slow | Frowning, downcast eyes |
| Angry | Rock/Energetic | Furrowed brows, intense expression |
| Neutral | Chill/Instrumental | Relaxed, neutral expression |

---

## 🔧 Troubleshooting

### ❌ "Invalid credentials" Error
- Run `http://localhost/Capstone/database/setup.php` to reset passwords

### ❌ Emotion Detection Not Working
- Check AI service: `http://localhost:5000/health`
- Ensure camera permissions granted
- Use good lighting

### ❌ "Module not found" Errors
- Ensure you're in the virtual environment `(myenv)`
- Reinstall: `pip install -r requirements.txt`

### ❌ NumPy Compilation Errors
- Use Python 3.12 specifically (not 3.13/3.14)
- If issues persist, install build tools or use conda

### ❌ Song Upload Fails
- Check PHP upload limits in php.ini
- Ensure `uploads/songs/` folder exists and is writable

### ❌ Voice Commands Not Working
- Use Chrome/Edge browser
- Check microphone permissions
- Speak clearly
- Click the microphone icon first to activate voice input

### ❌ Voice Commands Stop Working After Use
- **Automatic Recovery:** The system automatically recovers from errors
- **Manual Reset:** Double-click the microphone icon to force reset
- **Browser Refresh:** Refresh the page if issues persist
- **Check Console:** Open browser developer tools (F12) for error messages

---

## 📚 Technical Details

- **Emotion Detection:** MediaPipe face detection + FER emotion classification
- **Voice Recognition:** Browser Web Speech API
- **Backend:** PHP with MySQL database
- **Frontend:** HTML/CSS/JavaScript with AdminLTE

---

## ⚠️ Important Notes

1. Keep the AI service (Python Flask server) running for emotion detection
2. Grant camera/microphone permissions when prompted
3. FER downloads emotion models (~50MB) on first use
4. System defaults to "Neutral" mood if AI service is down

---

**Voice-Activated Music Player with Emotion Detection**  
*BSIT Capstone Project*
