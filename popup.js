document.getElementById('launch-btn').addEventListener('click', async () => {
    const data = await chrome.storage.local.get(['spotifyToken']);
    
    if (!data.spotifyToken) {
        chrome.runtime.sendMessage({ type: 'LOGIN' }, (response) => {
            if (response && response.status === 'success') {
                location.reload();
            }
        });
        return;
    }

    const width = 350;
    const height = 500;
    const left = (screen.width / 2) - (width / 2);
    const top = (screen.height / 2) - (height / 2);
    
    // Open standard window directly to avoid PiP deadlock
    const win = window.open(
        chrome.runtime.getURL('pip.html'),
        'LyrxPlayer',
        `width=${width},height=${height},left=${left},top=${top},menubar=no,status=no,location=no,toolbar=no`
    );

    if (!win) {
        alert("Pop-up blocked! Please allow pop-ups for Lyrx.");
    }
});