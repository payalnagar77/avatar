function updateTimer() {
    chrome.storage.local.get(['status'], (res) => {
        const until = res.status?.blockedUntil || 0;
        const diff = until - Date.now();
        if (diff <= 0) {
            document.body.innerHTML = "<h1>✅ Unlocked! Go back to work.</h1>";
            return;
        }
        const h = Math.floor(diff / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        document.getElementById('timer').innerText = `${h}h ${m}m ${s}s`;
    });
}

setInterval(updateTimer, 1000);

document.getElementById('unlock-btn').onclick = () => {
    chrome.runtime.sendMessage({ action: 'EARLY_UNLOCK' }, (res) => {
        if (res.success) location.reload();
        else alert("Not enough coins!");
    });
};
