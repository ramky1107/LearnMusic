angular.module('musicApp', [])
.controller('MusicController', function($scope, $http, $timeout) {
    $scope.instruments = [
        {name: 'piano'},
        {name: 'guitar'},
        {name: 'drums'}
    ];
    
    $scope.selectedInstrument = 'piano';
    
    // Piano keys
    $scope.pianoKeys = {
        white: [
            {note: 'C4', active: false},
            {note: 'D4', active: false},
            {note: 'E4', active: false},
            {note: 'F4', active: false},
            {note: 'G4', active: false},
            {note: 'A4', active: false},
            {note: 'B4', active: false},
            {note: 'C5', active: false}
        ],
        black: [
            {note: 'C#4', active: false},
            {note: 'D#4', active: false},
            {note: 'F#4', active: false},
            {note: 'G#4', active: false},
            {note: 'A#4', active: false}
        ]
    };
    
    // Guitar strings
    $scope.guitarStrings = [
        {note: 'E4', active: false},
        {note: 'A4', active: false},
        {note: 'D4', active: false},
        {note: 'G4', active: false},
        {note: 'B4', active: false},
        {note: 'E5', active: false}
    ];
    
    // Preload sounds (assuming sound files in sounds/ folder)
    $scope.sounds = {};
    var notes = ['C4', 'C#4', 'D4', 'D#4', 'E4', 'F4', 'F#4', 'G4', 'G#4', 'A4', 'A#4', 'B4', 'C5', 'E5'];
    notes.forEach(function(note) {
        $scope.sounds['piano_' + note] = new Audio('sounds/piano_' + note + '.mp3');
        $scope.sounds['guitar_' + note] = new Audio('sounds/guitar_' + note + '.mp3');
    });
    
    $scope.playNote = function(note) {
        var soundKey = $scope.selectedInstrument + '_' + note;
        if ($scope.sounds[soundKey]) {
            $scope.sounds[soundKey].currentTime = 0;
            $scope.sounds[soundKey].play();
        }
        // Animate
        if ($scope.selectedInstrument === 'piano') {
            var key = $scope.pianoKeys.white.concat($scope.pianoKeys.black).find(k => k.note === note);
            if (key) {
                key.active = true;
                $timeout(function() {
                    key.active = false;
                }, 200);
            }
        } else if ($scope.selectedInstrument === 'guitar') {
            var string = $scope.guitarStrings.find(s => s.note === note);
            if (string) {
                string.active = true;
                $timeout(function() {
                    string.active = false;
                }, 200);
            }
        }
    };
    
    $scope.playNotes = function() {
        var notes = $scope.notesInput.split(/\s+/).filter(n => n);
        var delay = 0;
        notes.forEach(function(note) {
            $timeout(function() {
                $scope.playNote(note);
            }, delay);
            delay += 500; // 500ms per note
        });
    };
    
    $scope.convertSong = function() {
        var file = document.getElementById('songFile').files[0];
        if (!file) return;
        
        $scope.converting = true;
        $scope.convertedNotes = null;
        
        var formData = new FormData();
        formData.append('file', file);
        
        $http.post('http://localhost:5000/convert_song', formData, {
            transformRequest: angular.identity,
            headers: {'Content-Type': undefined}
        }).then(function(response) {
            $scope.converting = false;
            $scope.convertedNotes = response.data.notes.map(n => n[0] + ' x' + n[1]).join(' ');
        }, function(error) {
            $scope.converting = false;
            alert('Error: ' + error.data.error);
        });
    };
});