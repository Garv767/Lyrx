# Lyrx: Floating Spotify Lyrics Extension 🎵

**Lyrx** is a high-performance Chrome Extension that provides a synced, floating lyrics experience for Spotify. By leveraging the Spotify Web API and LRCLIB, Lyrx tracks your playback across **any device** (Phone, Desktop, or Web) and displays real-time, auto-scrolling lyrics in a dedicated, minimal window.



---

## 🚀 Key Features

* **Universal Device Tracking:** Unlike the standard Spotify SDK, Lyrx uses a custom polling engine to track music playing on *any* active Spotify device.
* **Synced Lyrics:** Integration with **LRCLIB** to fetch high-accuracy, time-synced lyrics.
* **Auto-Scroll UI:** Lyrics automatically scroll and highlight the active line based on current track progress.
* **Remote Controls:** Play, pause, and skip tracks directly from the floating window.
* **Secure Auth:** Implements **OAuth2 with PKCE** (Proof Key for Code Exchange) for secure, secret-less authentication.

---

## 🛠️ Technical Architecture

Lyrx is built with a decoupled architecture to ensure stability across Chromium-based browsers (Chrome, Edge, Vivaldi).

### 1. Authentication Engine (`background.js`)
Handles the complex Spotify OAuth2 flow. It generates code verifiers and challenges to perform secure token exchanges using `chrome.identity`.

### 2. Playback Polling (`pip.js`)
Instead of a heavy virtual device, Lyrx uses a lightweight "Heartbeat" system. It polls the Spotify `/me/player` endpoint every 2 seconds to synchronize track metadata and progress without excessive battery drain.

### 3. Dynamic UI (`pip.html` & `styles.css`)
A "Glassmorphism" inspired interface designed for a floating window. It uses CSS transitions and `scrollIntoView` for a smooth, native-feeling experience.



---

## 📂 Project Structure

```text
└── 📁 Lyrx
    ├── 📁 icons            # Extension branding (16x16 to 128x128)
    ├── background.js     # Service Worker: Handles Auth & Window management
    ├── content.js        # Script injection (if needed for specific site tweaks)
    ├── manifest.json     # V3 Extension configuration & permissions
    ├── pip.html          # The Player/Lyrics window layout
    ├── pip.js            # Core logic: Polling, Lyrics Fetching, Sync-Scroll
    ├── popup.html        # Extension entry point (Login & Launch)
    ├── popup.js          # Trigger for Auth and Player Window
    ├── spotify-player.js # Bundled Spotify SDK (Legacy/Fallback support)
    └── styles.css        # Modern Dark-mode styling & animations