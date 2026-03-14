from flask import Flask, request, jsonify
from flask_cors import CORS
import librosa
import numpy as np
import aubio
from pydub import AudioSegment
import tempfile
import os

app = Flask(__name__)
CORS(app)  # Enable CORS for frontend

def audio_to_notes(file_path):
    # Load audio
    y, sr = librosa.load(file_path, sr=22050)
    
    # Extract pitches using aubio
    win_s = 4096
    hop_s = win_s // 2
    pitch_o = aubio.pitch("yin", win_s, hop_s, sr)
    pitch_o.set_unit("midi")
    pitch_o.set_tolerance(0.8)
    
    pitches = []
    confidences = []
    
    total_frames = len(y) // hop_s
    for i in range(total_frames):
        samples = y[i*hop_s:i*hop_s+win_s]
        if len(samples) == win_s:
            pitch = pitch_o(samples)[0]
            confidence = pitch_o.get_confidence()
            pitches.append(pitch)
            confidences.append(confidence)
    
    # Filter low confidence
    pitches = np.array(pitches)
    confidences = np.array(confidences)
    pitches = pitches[confidences > 0.8]
    
    # Convert MIDI to note names
    notes = []
    for p in pitches:
        if p > 0:
            note = librosa.midi_to_note(int(round(p)))
            notes.append(note)
    
    # Group consecutive same notes
    grouped_notes = []
    current_note = None
    count = 0
    for note in notes:
        if note == current_note:
            count += 1
        else:
            if current_note:
                grouped_notes.append((current_note, count))
            current_note = note
            count = 1
    if current_note:
        grouped_notes.append((current_note, count))
    
    return grouped_notes

@app.route('/convert_song', methods=['POST'])
def convert_song():
    if 'file' not in request.files:
        return jsonify({'error': 'No file provided'}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    
    # Save to temp
    with tempfile.NamedTemporaryFile(delete=False, suffix='.wav') as temp_file:
        temp_path = temp_file.name
        # Convert to wav if needed
        audio = AudioSegment.from_file(file)
        audio.export(temp_path, format='wav')
    
    try:
        notes = audio_to_notes(temp_path)
        return jsonify({'notes': notes})
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        os.unlink(temp_path)

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)