const CONFIG = {
    DISTRACTION_LIMIT: 20, // 20 mins in seconds
    PENALTY_DURATION: 2 * 60 * 60 * 1000, // 2 hours in ms
    XP_PER_MINUTE: 1,
    BAD_SITES: ['youtube.com', 'instagram.com', 'twitter.com', 'tiktok.com', 'reddit.com'],
    SMART_BLOCK_PATTERNS: [
        'youtube.com/shorts', 'youtube.com/feed/trending', 'youtube.com/feed/explore',
        'instagram.com/reels', 'instagram.com/explore', 'instagram.com/stories',
        'tiktok.com/foryou', 'tiktok.com/explore',
        'reddit.com/r/popular', 'reddit.com/r/all',
        'twitter.com/explore', 'x.com/explore'
    ]
};

chrome.runtime.onInstalled.addListener(() => {
    initializeStorage();
    chrome.alarms.create('checkUnblock', { periodInMinutes: 1 });
    chrome.alarms.create('saveHistory', { periodInMinutes: 60 });
});

function initializeStorage() {
    chrome.storage.local.get(['profile'], (result) => {
        if (!result.profile) {
            chrome.storage.local.set({
                profile: { level: 1, xp: 0, coins: 0, currentStreak: 0, lastActiveDate: null, inventory: [] },
                status: { avatarMood: 'happy', blockedUntil: 0, distractionTime: 0, focusTime: 0 },
                history: [],
                settings: { smartBlockEnabled: true }
            });
        }
    });
}

let currentTab = null;
let sessionStart = null;

chrome.tabs.onActivated.addListener(info => handleTabChange(info.tabId));
chrome.tabs.onUpdated.addListener((id, change, tab) => {
    if (change.status === 'complete' && tab.active) {
        handleTabChange(id);
    }
});

function handleTabChange(tabId) {
    chrome.tabs.get(tabId, (tab) => {
        if (!tab.url) return;
        endSession();
        checkIfBlocked(tab);
        currentTab = tab;
        sessionStart = Date.now();
    });
}

function endSession() {
    if (!currentTab) return;
    const duration = Math.floor((Date.now() - sessionStart) / 1000);
    if (duration < 3) return;

    if (CONFIG.BAD_SITES.some(site => currentTab.url.includes(site))) {
        updateDistraction(duration);
    } else {
        updateFocus(duration);
    }
}

function updateDistraction(sec) {
    chrome.storage.local.get(['status', 'settings'], (res) => {
        const s = res.status || {};
        s.distractionTime += sec;

        const pct = s.distractionTime / CONFIG.DISTRACTION_LIMIT;
        let mood = 'happy';
        if (pct >= 1.0) mood = 'sleeping';
        else if (pct >= 0.75) mood = 'angry';
        else if (pct >= 0.5) mood = 'worried';
        else if (pct >= 0.25) mood = 'neutral';

        updateAvatarMood(mood);
        if (s.distractionTime >= CONFIG.DISTRACTION_LIMIT) triggerPenalty();
        chrome.storage.local.set({ status: s });
    });
}

function updateFocus(sec) {
    chrome.storage.local.get(['profile', 'status'], (res) => {
        const p = res.profile || {};
        const s = res.status || {};
        s.focusTime += sec;
        const mins = Math.floor(sec / 60);
        if (mins > 0) {
            p.xp += mins * CONFIG.XP_PER_MINUTE;
            p.coins += Math.floor(mins / 10);
            if (p.xp >= p.level * 250) { p.level++; p.xp = 0; }
        }
        chrome.storage.local.set({ profile: p, status: s });
    });
}

function updateAvatarMood(mood) {
    chrome.storage.local.get(['status'], (res) => {
        const s = res.status || {};
        s.avatarMood = mood;
        chrome.storage.local.set({ status: s });
        chrome.tabs.query({}, (tabs) => {
            tabs.forEach(t => chrome.tabs.sendMessage(t.id, { action: 'UPDATE_MOOD', mood }).catch(() => { }));
        });
    });
}

function triggerPenalty() {
    const until = Date.now() + CONFIG.PENALTY_DURATION;

    chrome.storage.local.set({ status: { blockedUntil: until, distractionTime: 0 } }, () => {
        // 1. Send Notification
        chrome.notifications.create({
            type: 'basic',
            iconUrl: 'assets/icons/icon48.png', // Fallback icon since service worker might not like runtime.getURL for notifications or sleep icon doesn't exist
            title: 'Focus Limit Reached!',
            message: 'All distracting sites are now blocked for 2 hours.'
        });

        // 2. GLOBAL FLUSH: Find ALL open tabs and redirect any bad ones
        chrome.tabs.query({}, (tabs) => {
            tabs.forEach(tab => {
                if (tab.url && CONFIG.BAD_SITES.some(site => tab.url.includes(site))) {
                    chrome.tabs.update(tab.id, { url: chrome.runtime.getURL('blocked.html') });
                }
            });
        });
    });
}


function checkIfBlocked(tab) {
    chrome.storage.local.get(['status', 'settings'], (res) => {
        const s = res.status || {};
        const isPenaltyActive = s.blockedUntil && Date.now() < s.blockedUntil;
        const isDistraction = CONFIG.BAD_SITES.some(site => tab.url.includes(site));
        
        const isSmartBlockEnabled = res.settings?.smartBlockEnabled !== false;
        const isSmartBlock = CONFIG.SMART_BLOCK_PATTERNS.some(pattern => tab.url.includes(pattern));

        if ((isPenaltyActive && isDistraction) || (isSmartBlockEnabled && isSmartBlock)) {
            if (!tab.url.includes('blocked.html')) {
                const isNewTab = tab.url.startsWith('chrome://newtab') || tab.url === 'about:blank';
                if (isNewTab) {
                    chrome.tabs.remove(tab.id).catch(() => {});
                } else {
                    chrome.tabs.update(tab.id, { url: chrome.runtime.getURL('blocked.html') }).catch(() => {});
                }
            }
        }
    });
}

chrome.alarms.onAlarm.addListener(alarm => {
    if (alarm.name === 'checkUnblock') {
        chrome.storage.local.get(['status'], (res) => {
            const s = res.status || {};
            if (s.blockedUntil && Date.now() >= s.blockedUntil) {
                chrome.storage.local.set({ status: { ...s, blockedUntil: 0 } });
                updateAvatarMood('happy');
            }
        });
    }
});

chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
    if (req.action === 'GET_DATA') {
        chrome.storage.local.get(null, (res) => sendResponse(res));
        return true;
    }
    if (req.action === 'EARLY_UNLOCK') {
        chrome.storage.local.get(['profile', 'status'], (res) => {
            if (res.profile.coins >= 100) {
                res.profile.coins -= 100;
                res.status.blockedUntil = 0;
                chrome.storage.local.set({ profile: res.profile, status: res.status });
                sendResponse({ success: true });
            } else { sendResponse({ success: false }); }
        });
        return true;
    }
});

chrome.runtime.onMessage.addListener((req) => {
    if (req.action === 'WINDOW_BLUR') {
        endSession(); // Stop the timer immediately when they switch to VS Code
    }
    if (req.action === 'WINDOW_FOCUS') {
        // Restart session tracking based on current tab
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) handleTabChange(tabs[0].id);
        });
    }
});

// ==================== GLOBAL NAVIGATION GUARD ====================

if (chrome.webNavigation) {
    chrome.webNavigation.onBeforeNavigate.addListener((details) => {
        if (details.frameId !== 0) return;

        const url = details.url;
        const isDistraction = CONFIG.BAD_SITES.some(site => url.includes(site));
        const isSmartBlock = CONFIG.SMART_BLOCK_PATTERNS.some(pattern => url.includes(pattern));

        chrome.storage.local.get(['status', 'settings'], (res) => {
            const s = res.status || {};
            const isPenaltyActive = s.blockedUntil && Date.now() < s.blockedUntil;
            const isSmartBlockEnabled = res.settings?.smartBlockEnabled !== false;

            if ((isPenaltyActive && isDistraction) || (isSmartBlockEnabled && isSmartBlock)) {
                chrome.tabs.get(details.tabId, (tab) => {
                    if (!tab) return;
                    const isNewTab = !tab.url || tab.url.startsWith('chrome://newtab') || tab.url === 'about:blank' || tab.pendingUrl === url;
                    if (isNewTab) {
                        chrome.tabs.remove(details.tabId).catch(() => {});
                    } else {
                        chrome.tabs.update(details.tabId, {
                            url: chrome.runtime.getURL('blocked.html')
                        }).catch(() => {});
                    }
                });
            }
        });
    });

    // Catch SPA navigations (e.g. clicking a Short on YouTube home without full page reload)
    chrome.webNavigation.onHistoryStateUpdated.addListener((details) => {
        if (details.frameId !== 0) return;

        const url = details.url;
        const isSmartBlock = CONFIG.SMART_BLOCK_PATTERNS.some(pattern => url.includes(pattern));

        chrome.storage.local.get(['status', 'settings'], (res) => {
            const s = res.status || {};
            const isPenaltyActive = s.blockedUntil && Date.now() < s.blockedUntil;
            const isDistraction = CONFIG.BAD_SITES.some(site => url.includes(site));
            const isSmartBlockEnabled = res.settings?.smartBlockEnabled !== false;

            if ((isPenaltyActive && isDistraction) || (isSmartBlockEnabled && isSmartBlock)) {
                 chrome.tabs.update(details.tabId, {
                     url: chrome.runtime.getURL('blocked.html')
                 }).catch(() => {});
            }
        });
    });

} else {
    console.error("webNavigation API not available. Check manifest.json permissions.");
}

