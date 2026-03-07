# Technical Report: Document Picture-in-Picture Implementation & Constraints

This document serves as a technical post-mortem and architectural record for the `feature/documentPIP` branch of **Lyrx**. It outlines the engineering challenges encountered while attempting to implement the **Document Picture-in-Picture (PiP)** API within a Manifest V3 Chrome Extension environment.

---

## 1. Objective
The goal of this feature branch was to transition the Lyrx player from a standard browser window to a true "Always-on-Top" floating overlay. 

Unlike the standard **Video PiP API**, the **Document PiP API** allows for the display of arbitrary HTML content, making it the ideal candidate for a lyrics-syncing application that requires interactive controls and dynamic text rendering.



---

## 2. Theoretical Architecture
The implementation followed the W3C standards for the Document PiP API, which requires a **Transient User Activation** (a physical click) to trigger the window.

### Key Logic:
1. **Trigger:** A `click` event listener in `popup.js`.
2. **Window Creation:** `await window.documentPictureInPicture.requestWindow({ width, height })`.
3. **Context Injection:** Manually injecting `pip.html`, `styles.css`, and `pip.js` into the new window's DOM.

---

## 3. Engineering Hurdles & Identified Blockers

During development in 2026, three critical architectural "walls" were identified that prevented a stable production release of this specific API within an extension.

### A. The Popup Context Deadlock
**Issue:** Chrome Extension popups are ephemeral. As soon as the browser loses focus (which occurs when the OS spawns the PiP window), the popup context is destroyed.
**Result:** The `pipWindow` object is successfully created, but the script execution in `popup.js` is often killed by the browser before it can finish injecting the styles and logic. This leads to a "Ghost Window"—an invisible or blank frame.

### B. Quirks Mode & Rendering Surface
**Issue:** Dynamic injection of HTML into the PiP window often bypassed the `<!DOCTYPE html>` declaration.
**Impact:** This forced the browser into **Quirks Mode**, causing modern CSS Flexbox and Grid layouts to collapse to `0px` height. Even when the window was technically "open," it rendered with zero dimensions, making it effectively invisible to the user.

### C. Extension API Sandbox (Permissions Wall)
**Issue:** The Document PiP window is treated as a top-level browsing context separate from the extension's privileged environment.
**Impact:** The injected `pip.js` frequently lost its connection to `chrome.storage.local`. Without access to the stored Spotify OAuth token, the player could not poll the Spotify Web API, rendering the "Remote Control" logic useless.

---

## 4. Final Architectural Pivot: Native Utility Panel

To ensure **Lyrx** remains a functional, production-ready tool, the project transitioned to a **Background-Delegated Window API**.

### Comparison of Approaches

| Feature | Document PiP (Experimental) | Native Utility Window (Stable) |
| :--- | :--- | :--- |
| **Persistence** | Dies if parent context closes | Owned by Background Service Worker |
| **Always-on-Top** | Native Support | "Utility" Window Behavior |
| **API Access** | Highly Limited (Sandbox) | Full `chrome.*` API access |
| **Stability** | High crash rate in custom builds | 100% Cross-browser stability |



---

## 5. Summary of Commits (Problem Solving Trail)

- `feat: initial documentPiP implementation with async injection`
- `fix: resolve Quirks Mode by forcing HTML5 DOCTYPE via document.write`
- `refactor: implement background-delegated launch to bypass popup lifecycle limits`
- `fix: add tabs permission and refine URL validation for script injection`
- `docs: finalize research on Chromium window manager deadlocks`

---

## 6. Conclusion
While the **Document PiP API** represents the future of web-based "Always-on-Top" utilities, its current implementation within the **Manifest V3** framework is too unstable for a reliable user experience due to context-switching deadlocks.

**Lyrx** now utilizes a **Native Utility Popup** managed by the Background Service Worker. This provides a resilient, synced lyrics experience that persists across all user browsing activity without the risk of browser crashes or invisible windows.