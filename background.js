/**
 * Lyrx - Spotify Floating Lyrics Extension
 * Service Worker: background.js
 * Handles Spotify PKCE Authentication and Storage
 */

const CLIENT_ID = '65056a3b3bad4cc695236b9ae43a5ef0';

// --- PKCE HELPER FUNCTIONS ---

/**
 * Generates a random string for the code verifier
 */
const generateRandomString = (length) => {
    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const values = self.crypto.getRandomValues(new Uint8Array(length));
    return Array.from(values).reduce((acc, x) => acc + possible[x % possible.length], "");
};

/**
 * Hashes the verifier using SHA-256
 */
const sha256 = async (plain) => {
    const encoder = new TextEncoder();
    const data = encoder.encode(plain);
    return self.crypto.subtle.digest('SHA-256', data);
};

/**
 * Base64 encodes the hashed verifier for the code challenge
 */
const base64encode = (input) => {
    return btoa(String.fromCharCode(...new Uint8Array(input)))
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
};

// --- MESSAGE LISTENER ---

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'LOGIN') {
        (async () => {
            try {
                // 1. Setup Redirect URI
                // Ensure this matches your Spotify Dashboard exactly: https://[YOUR_ID].chromiumapp.org/
                const EXTENSION_ID = chrome.runtime.id;
                console.log("Extension ID:", EXTENSION_ID);
                const REDIRECT_URI = `https://${EXTENSION_ID}.chromiumapp.org/`;
                
                console.log("Starting Auth Flow...");
                console.log("Extension ID:", EXTENSION_ID);
                console.log("Redirect URI:", REDIRECT_URI);

                // 2. Generate PKCE values
                const codeVerifier = generateRandomString(64);
                const hashed = await sha256(codeVerifier);
                const codeChallenge = base64encode(hashed);

                const scope = 'streaming user-read-playback-state user-modify-playback-state user-read-private user-read-currently-playing';

                // 3. Build Authorization URL
                const authUrl = new URL("https://accounts.spotify.com/authorize");
                authUrl.search = new URLSearchParams({
                    response_type: 'code',
                    client_id: CLIENT_ID,
                    scope: scope,
                    code_challenge_method: 'S256',
                    code_challenge: codeChallenge,
                    redirect_uri: REDIRECT_URI,
                });

                console.log("Launching Auth window...");

                // 4. Launch Web Auth Flow
                chrome.identity.launchWebAuthFlow({
                    url: authUrl.toString(),
                    interactive: true
                }, async (redirectUrl) => {
                    if (chrome.runtime.lastError || !redirectUrl) {
                        console.error("Auth Error:", chrome.runtime.lastError);
                        sendResponse({ status: 'error', error: chrome.runtime.lastError });
                        return;
                    }

                    // 5. Extract Authorization Code from Redirect URL
                    const url = new URL(redirectUrl);
                    const code = url.searchParams.get('code');

                    if (!code) {
                        console.error("No code returned from Spotify.");
                        sendResponse({ status: 'error', reason: 'no_code' });
                        return;
                    }

                    console.log("Code received. Exchanging for token...");

                    // 6. Exchange Code for Access Token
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

                    if (tokenData.error) {
                        console.error("Token Exchange Error:", tokenData.error);
                        sendResponse({ status: 'error', reason: tokenData.error });
                        return;
                    }

                    // 7. Check User Profile for Premium Status
                    const userProfile = await fetch('https://api.spotify.com/v1/me', {
                        headers: { Authorization: `Bearer ${tokenData.access_token}` }
                    }).then(res => res.json());

                    // 8. Store Token and Status locally
                    chrome.storage.local.set({
                        spotifyToken: tokenData.access_token,
                        isPremium: userProfile.product === 'premium'
                    }, () => {
                        console.log("Lyrx: Login Successful!");
                        console.log("User Tier:", userProfile.product);
                        sendResponse({ status: 'success' });
                    });
                });
            } catch (err) {
                console.error("Critical PKCE Logic Error:", err);
                sendResponse({ status: 'error', error: err.message });
            }
        })();

        return true; // Keep message channel open for async response
    }
});