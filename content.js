// ==================== AVATAR INJECTION ====================

function injectAvatar() {
    if (!document.getElementById('focus-avatar-container')) {
        const container = document.createElement('div');
        container.id = 'focus-avatar-container';
        container.innerHTML = `
        <div id="focus-avatar" class="avatar-happy">
          <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
            <circle cx="50" cy="50" r="45" class="avatar-body" />
            <g class="eyes">
              <circle cx="35" cy="40" r="5" class="eye-left" />
              <circle cx="65" cy="40" r="5" class="eye-right" />
            </g>
            <path d="M 30 65 Q 50 80 70 65" class="avatar-mouth" stroke="#333" stroke-width="4" fill="none" stroke-linecap="round" />
          </svg>
          <div id="focus-avatar-tooltip">Stay Focused!</div>
        </div>
      `;
        document.body.appendChild(container);
    }

    syncState();
}

function syncState() {
    // Initialize mood and smart block from storage
    chrome.storage.local.get(['status', 'settings'], (res) => {
        if (typeof setAvatarMood === 'function') {
            setAvatarMood(res.status?.avatarMood || 'happy');
        }

        // Apply Smart Block CSS class
        if (res.settings?.smartBlockEnabled !== false) {
            document.body.classList.add('smart-block-active');
        } else {
            document.body.classList.remove('smart-block-active');
        }
    });
}

// ==================== MESSAGE LISTENER ====================

chrome.runtime.onMessage.addListener((req) => {
    if (req.action === 'UPDATE_MOOD') {
        if (typeof setAvatarMood === 'function') {
            setAvatarMood(req.mood);
        }
    }

    if (req.action === 'LEVEL_UP') {
        if (typeof triggerLevelUpCelebration === 'function') {
            triggerLevelUpCelebration();
        }
    }
});

// ==================== WINDOW FOCUS TRACKING ====================

// Detect when the user leaves the browser window (e.g., switches to VS Code)
window.addEventListener('blur', () => {
    chrome.runtime.sendMessage({ action: 'WINDOW_BLUR' });
});

// Detect when the user comes back to the browser window
window.addEventListener('focus', () => {
    chrome.runtime.sendMessage({ action: 'WINDOW_FOCUS' });
});

// ==================== INITIALIZE ====================

injectAvatar();
setInterval(injectAvatar, 2000); // Handle SPA navigation (like YouTube/Reddit)
