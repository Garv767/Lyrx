/**
 * Lyrx - background.js
 * Feature Branch: feature/documentPIP
 */

const CLIENT_ID = '65056a3b3bad4cc695236b9ae43a5ef0';

// --- PKCE HELPER FUNCTIONS ---
const generateRandomString = (length) => {
    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const values = self.crypto.getRandomValues(new Uint8Array(length));
    return Array.from(values).reduce((acc, x) => acc + possible[x % possible.length], "");
};

const sha256 = async (plain) => {
    const encoder = new TextEncoder();
    const data = encoder.encode(plain);
    return self.crypto.subtle.digest('SHA-256', data);
};

const base64encode = (input) => {
    return btoa(String.fromCharCode(...new Uint8Array(input)))
        .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
};

// --- MESSAGE LISTENER ---
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'LAUNCH_PLAYER') {
        console.log("Lyrx: Attempting PiP Launch...");
        
        chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
            const activeTab = tabs[0];
            if (!activeTab) return;

            // Refined Check: Only block if we are CERTAIN it is a restricted internal page
            const isInternal = activeTab.url && (
                activeTab.url.startsWith('chrome://') || 
                activeTab.url.startsWith('edge://') || 
                activeTab.url.startsWith('about:')
            );

            if (isInternal) {
                console.warn("Lyrx: Cannot launch from internal browser pages.");
                return;
            }

            chrome.scripting.executeScript({
                target: { tabId: activeTab.id },
                func: async (pipUrl, jsUrl, cssUrl) => {
                    try {
                        if (!window.documentPictureInPicture) {
                            alert("Document PiP is not supported in this browser.");
                            return;
                        }

                        const pipWindow = await window.documentPictureInPicture.requestWindow({
                            width: 350,
                            height: 500,
                        });

                        // Populate the window
                        const response = await fetch(pipUrl);
                        const html = await response.text();
                        pipWindow.document.body.innerHTML = html;

                        const link = pipWindow.document.createElement('link');
                        link.rel = 'stylesheet'; link.href = cssUrl;
                        pipWindow.document.head.append(link);

                        const script = pipWindow.document.createElement('script');
                        script.src = jsUrl;
                        pipWindow.document.body.append(script);

                    } catch (err) {
                        console.error("Lyrx PiP Error:", err);
                        if (err.name === 'NotAllowedError') {
                            alert("PiP blocked. Try clicking the 'Launch' button again.");
                        }
                    }
                },
                args: [
                    chrome.runtime.getURL('pip.html'), 
                    chrome.runtime.getURL('pip.js'), 
                    chrome.runtime.getURL('styles.css')
                ]
            }).catch(err => {
                console.error("Injection failed:", err.message);
            });
        });
        return false;
    }
    
    if (request.type === 'LOGIN') {
        (async () => {
            try {
                const EXTENSION_ID = chrome.runtime.id;
                const REDIRECT_URI = `https://${EXTENSION_ID}.chromiumapp.org/`;
                const codeVerifier = generateRandomString(64);
                const hashed = await sha256(codeVerifier);
                const codeChallenge = base64encode(hashed);

                const scope = 'streaming user-read-playback-state user-modify-playback-state user-read-private user-read-currently-playing';
                const authUrl = new URL("https://accounts.spotify.com/authorize");
                authUrl.search = new URLSearchParams({
                    response_type: 'code',
                    client_id: CLIENT_ID,
                    scope: scope,
                    code_challenge_method: 'S256',
                    code_challenge: codeChallenge,
                    redirect_uri: REDIRECT_URI,
                });

                chrome.identity.launchWebAuthFlow({ url: authUrl.toString(), interactive: true }, async (redirectUrl) => {
                    if (chrome.runtime.lastError || !redirectUrl) {
                        sendResponse({ status: 'error' });
                        return;
                    }

                    const url = new URL(redirectUrl);
                    const code = url.searchParams.get('code');
                    const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                        body: new URLSearchParams({
                            client_id: CLIENT_ID,
                            grant_type: 'authorization_code',
                            code: code,
                            redirect_uri: REDIRECT_URI,
                            code_verifier: codeVerifier,
                        }),
                    });

                    const tokenData = await tokenResponse.json();
                    chrome.storage.local.set({ spotifyToken: tokenData.access_token }, () => {
                        sendResponse({ status: 'success' });
                    });
                });
            } catch (err) {
                sendResponse({ status: 'error' });
            }
        })();
        return true; 
    }
});