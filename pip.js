/**
 * Lyrx - pip.js (Remote Control Mode)
 * Tracks playback on ANY device using official Spotify Web API Polling
 */

let currentTrackId = null;
let isPaused = true;

// Start polling as soon as the window loads
window.onload = () => {
    updatePlaybackState();
    // Poll every 2 seconds to keep lyrics in sync without hitting rate limits
    setInterval(updatePlaybackState, 2000); 
};

async function updatePlaybackState() {
    const data = await chrome.storage.local.get(['spotifyToken']);
    if (!data.spotifyToken) return;

    try {
        // OFFICIAL ENDPOINT: Get Current Playback
        const response = await fetch('https://api.spotify.com/v1/me/player', {
            headers: { 'Authorization': `Bearer ${data.spotifyToken}` }
        });

        // 204 means No Content (No song is playing or Spotify is closed)
        if (response.status === 204) {
            document.getElementById('track-name').innerText = "Nothing playing";
            document.getElementById('artist-name').innerText = "Start music on any device";
            return;
        }

        if (response.status === 401) {
            console.error("Token expired. Please re-login via the extension popup.");
            return;
        }

        const state = await response.json();
        if (!state || !state.item) return;

        const track = state.item;
        isPaused = !state.is_playing;

        // 1. Update UI
        document.getElementById('track-name').innerText = track.name;
        document.getElementById('artist-name').innerText = track.artists.map(a => a.name).join(', ');
        document.getElementById('album-art').src = track.album.images[0].url;
        document.getElementById('play-pause').innerText = isPaused ? '▶️' : '⏸';

        // 2. Lyrics Logic: Only fetch from LRCLIB if the song has changed
        if (currentTrackId !== track.id) {
            currentTrackId = track.id;
            fetchLyrics(track.name, track.artists[0].name, track.album.name, track.duration_ms);
        }

        // 3. Sync Scroll based on the progress returned by Spotify
        syncScroll(state.progress_ms);

    } catch (err) {
        console.error("Lyrx Polling Error:", err);
    }
}

// --- REMOTE CONTROLS ---

async function sendCommand(endpoint, method = 'PUT') {
    const data = await chrome.storage.local.get(['spotifyToken']);
    try {
        await fetch(`https://api.spotify.com/v1/me/player${endpoint}`, {
            method: method,
            headers: { 'Authorization': `Bearer ${data.spotifyToken}` }
        });
        // Tiny delay to let Spotify process before we poll again
        setTimeout(updatePlaybackState, 500); 
    } catch (err) {
        console.error("Control Error:", err);
    }
}

document.getElementById('play-pause').onclick = () => {
    const endpoint = isPaused ? '/play' : '/pause';
    sendCommand(endpoint);
};

document.getElementById('next').onclick = () => sendCommand('/next', 'POST');
document.getElementById('prev').onclick = () => sendCommand('/previous', 'POST');

