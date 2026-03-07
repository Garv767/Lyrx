/**
 * Lyrx - popup.js
 * Feature Branch: feature/documentPIP (Nuclear Visibility Edition)
 */

document.getElementById('launch-btn').addEventListener('click', async () => {
    // 1. Check for token before anything else
    const data = await chrome.storage.local.get(['spotifyToken']);
    if (!data.spotifyToken) {
        chrome.runtime.sendMessage({ type: 'LOGIN' }, () => location.reload());
        return;
    }

    if (!("documentPictureInPicture" in window)) {
        window.open(chrome.runtime.getURL('pip.html'), 'Lyrx', 'width=350,height=500');
        return;
    }

    try {
        // 2. Open the window with explicit dimensions and no delay
        const pipWindow = await window.documentPictureInPicture.requestWindow({
            width: 350,
            height: 500,
        });

        console.log("PiP Window Object Created:", pipWindow);

        // 3. FORCE VISIBILITY: Set styles on the window's root element immediately
        const doc = pipWindow.document;
        doc.documentElement.style.background = "#121212";
        doc.body.style.margin = "0";
        doc.body.style.display = "block";
        doc.body.innerHTML = `<div style="color:#1DB954; font-family:sans-serif; display:flex; align-items:center; justify-content:center; height:100vh;">Connecting to Spotify...</div>`;

        // 4. Load the actual UI
        const pipHtmlUrl = chrome.runtime.getURL('pip.html');
        const html = await fetch(pipHtmlUrl).then(res => res.text());
        
        // Use a Blob URL to bypass "Quirks Mode" and CSP issues
        const blob = new Blob([html], { type: 'text/html' });
        const blobUrl = URL.createObjectURL(blob);
        
        // Instead of innerHTML, we redirect the window to the local resource
        // NOTE: If this fails, revert to the innerHTML method below
        doc.body.innerHTML = html;

        // 5. Inject CSS & JS using absolute extension URLs
        const style = doc.createElement('link');
        style.rel = 'stylesheet';
        style.href = chrome.runtime.getURL('styles.css');
        doc.head.append(style);

        const script = doc.createElement('script');
        script.src = chrome.runtime.getURL('pip.js');
        doc.body.append(script);

        // 6. Final Focus Push
        pipWindow.focus();
        
    } catch (err) {
        console.error("Lyrx: Critical PiP Launch Failure:", err);
    }
});