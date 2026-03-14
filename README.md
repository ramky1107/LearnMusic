# LearnMusic

A website for young children to learn musical instruments.

## Features

- Select instruments (piano, guitar, drums)
- Play series of musical notes with animations
- Convert songs to musical notes via popup upload

## Setup

### Backend

1. Navigate to backend directory:
   ```
   cd backend
   ```

2. Install dependencies:
   ```
   pip install -r requirements.txt
   ```

3. Run the server:
   ```
   python app.py
   ```
   Server runs on http://localhost:5000

### Frontend

1. Navigate to frontend directory:
   ```
   cd frontend
   ```

2. Start HTTP server:
   ```
   python -m http.server 8000
   ```

3. Open http://localhost:8000 in browser.

## Sound Files

Place sound files in frontend/sounds/:
- piano_C4.mp3, piano_C#4.mp3, ..., piano_C5.mp3
- guitar_E4.mp3, guitar_A4.mp3, ..., guitar_E5.mp3

## Usage

- Select an instrument (shown in center).
- Click keys/strings to play notes.
- Enter notes and click Play to sequence with animations.
- Upload song in popup to convert to notes.
