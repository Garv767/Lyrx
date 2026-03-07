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

// --- LYRICS LOGIC (LRCLIB) ---

async function fetchLyrics(title, artist, album, duration) {
    const container = document.getElementById('lyrics-text');
    container.innerHTML = "Searching lyrics...";
    
    try {
        const url = `https://lrclib.net/api/get?artist_name=${encodeURIComponent(artist)}&track_name=${encodeURIComponent(title)}&album_name=${encodeURIComponent(album)}&duration=${Math.round(duration/1000)}`;
        const res = await fetch(url);
        const data = await res.json();

        if (data.syncedLyrics) {
            renderSyncedLyrics(data.syncedLyrics);
        } else {
            container.innerText = data.plainLyrics || "No lyrics found for this track.";
        }
    } catch (e) {
        container.innerText = "Error loading lyrics from LRCLIB.";
    }
}

function renderSyncedLyrics(lrc) {
    window.syncedLines = [];
    const container = document.getElementById('lyrics-text');
    container.innerHTML = '';
    
    lrc.split('\n').forEach((line, i) => {
        // Matches LRC format [mm:ss.xx]
        const match = line.match(/\[(\d+):(\d+\.\d+)\](.*)/);
        if (match) {
            const time = (parseInt(match[1]) * 60 + parseFloat(match[2])) * 1000;
            const p = document.createElement('p');
            p.className = 'lyric-line';
            p.innerText = match[3].trim() || "♫";
            container.appendChild(p);
            window.syncedLines.push({ time, el: p });
        }
    });
}

function syncScroll(ms) {
    if (!window.syncedLines || window.syncedLines.length === 0) return;
    
    // Find the current active line
    const active = window.syncedLines.reduce((prev, curr) => (curr.time <= ms) ? curr : prev, null);
    
    if (active) {
        document.querySelectorAll('.lyric-line').forEach(l => l.classList.remove('active'));
        active.el.classList.add('active');
        active.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}