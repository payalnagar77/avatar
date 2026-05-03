document.addEventListener('DOMContentLoaded', () => {
    // Tab Navigation Logic
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove active class from all
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            // Add active class to clicked
            btn.classList.add('active');
            document.getElementById(btn.dataset.target).classList.add('active');
        });
    });

    // Fetch Data & Initialize
    chrome.runtime.sendMessage({ action: 'GET_DATA' }, (res) => {
        if (!res) return;
        const profile = res.profile || { level: 1, xp: 0, coins: 0, currentStreak: 0, inventory: [] };
        const settings = res.settings || { smartBlockEnabled: true };
        const historyData = res.history || [];
        const status = res.status || { avatarMood: 'happy' };

        // Profile updates
        document.getElementById('lvl').innerText = profile.level;
        document.getElementById('coins').innerText = profile.coins;
        document.getElementById('streak').innerText = profile.currentStreak || 0;

        // Avatar Icon based on mood
        const moodEmojis = { happy: '😊', neutral: '🤔', worried: '😟', angry: '😠', sleeping: '😴' };
        document.getElementById('avatar-icon').innerText = moodEmojis[status.avatarMood] || '😊';

        // XP Bar Calculation
        const xpNeeded = profile.level * 250;
        const xpPercent = Math.min((profile.xp / xpNeeded) * 100, 100);
        document.getElementById('xp-bar').style.width = `${xpPercent}%`;

        // Settings toggle
        document.getElementById('smartToggle').checked = settings.smartBlockEnabled !== false;

        // Render Chart
        renderChart(historyData);

        // Render Calendar
        renderCalendar(historyData);

        // Render Friends
        renderFriends(res.friends || []);

        // Shop logic
        setupShop(profile);
    });

    // Settings logic
    document.getElementById('smartToggle').addEventListener('change', (e) => {
        chrome.storage.local.get(['settings'], (res) => {
            const s = res.settings || {};
            s.smartBlockEnabled = e.target.checked;
            chrome.storage.local.set({ settings: s });
        });
    });
});

// Render Chart
function renderChart(history) {
    const ctx = document.getElementById('myChart');
    if (!ctx || history.length === 0) return;
    
    // Fallback if chart.js isn't perfectly loaded or no data
    try {
        new Chart(ctx.getContext('2d'), {
            type: 'bar',
            data: {
                labels: history.map(h => h.date),
                datasets: [{ 
                    label: 'Focus Minutes', 
                    data: history.map(h => h.focusMinutes), 
                    backgroundColor: 'rgba(139, 92, 246, 0.7)',
                    borderColor: '#8b5cf6',
                    borderWidth: 1,
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.1)' }, ticks: { color: '#94a3b8' } },
                    x: { grid: { display: false }, ticks: { color: '#94a3b8' } }
                },
                plugins: { legend: { labels: { color: '#f8fafc' } } }
            }
        });
    } catch (e) {
        console.log("Chart render error", e);
    }
}

// Render Calendar
function renderCalendar(history) {
    const grid = document.getElementById('calendar-grid');
    const monthTitle = document.getElementById('calendar-month');
    
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    monthTitle.innerText = `${monthNames[month]} ${year}`;

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 (Sun) to 6 (Sat)

    const daysOfWeek = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    let html = '';
    
    // Headers
    daysOfWeek.forEach(d => {
        html += `<div class="cal-day-header">${d}</div>`;
    });

    // Empty cells before start
    for (let i = 0; i < firstDayIndex; i++) {
        html += `<div class="cal-day empty"></div>`;
    }

    // Determine streak days from history
    // Let's assume a streak is a day with > 30 mins focus
    const streakDays = new Set();
    history.forEach(h => {
        if (h.focusMinutes >= 30) {
            // history date format is likely "YYYY-MM-DD" or similar, just extracting day for simplicity in this demo
            const d = new Date(h.date);
            if (d.getMonth() === month && d.getFullYear() === year) {
                streakDays.add(d.getDate());
            }
        }
    });

    // We can also mock some streak days if history is empty for demo aesthetics
    if (history.length === 0) {
        streakDays.add(now.getDate() - 1);
        streakDays.add(now.getDate() - 2);
    }

    // Days
    const today = now.getDate();
    for (let i = 1; i <= daysInMonth; i++) {
        let classes = 'cal-day';
        if (i === today) classes += ' today';
        if (streakDays.has(i)) classes += ' streak';
        
        html += `<div class="${classes}">${i}</div>`;
    }

    grid.innerHTML = html;
}

// Render Friends
function renderFriends(storedFriends) {
    const list = document.getElementById('friends-list');
    let friends = storedFriends.length > 0 ? storedFriends : [
        { name: "Alex Focus", level: 12, emoji: "😎" },
        { name: "Sam Study", level: 8, emoji: "🤓" }
    ];

    function draw() {
        list.innerHTML = friends.map(f => `
            <li class="friend-item">
                <div class="friend-info">
                    <div class="friend-avatar">${f.emoji || '👾'}</div>
                    <span class="friend-name">${f.name}</span>
                </div>
                <div class="friend-level">Lvl ${f.level}</div>
            </li>
        `).join('');
    }
    
    draw();

    document.getElementById('add-friend-btn').addEventListener('click', () => {
        const input = document.getElementById('friend-id');
        if (input.value.trim()) {
            friends.push({ name: input.value.trim(), level: 1, emoji: "👽" });
            input.value = '';
            draw();
            // Save to storage
            chrome.storage.local.set({ friends: friends });
        }
    });
}

// Shop Logic
function setupShop(profile) {
    const buyBtns = document.querySelectorAll('.buy-btn');
    const coinsDisplay = document.getElementById('coins');

    buyBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const cost = parseInt(e.target.dataset.cost);
            const id = e.target.dataset.id;

            if (id === 'unlock') {
                chrome.runtime.sendMessage({ action: 'EARLY_UNLOCK' }, (res) => {
                    if (res && res.success) {
                        profile.coins -= 100;
                        coinsDisplay.innerText = profile.coins;
                        e.target.innerText = "Purchased!";
                        e.target.style.background = "var(--success)";
                        e.target.disabled = true;
                    } else {
                        showError(e.target);
                    }
                });
                return;
            }

            if (profile.coins >= cost) {
                profile.coins -= cost;
                coinsDisplay.innerText = profile.coins;
                
                // Add to inventory
                if (!profile.inventory) profile.inventory = [];
                profile.inventory.push(id);
                
                chrome.storage.local.set({ profile: profile });
                
                e.target.innerText = "Purchased!";
                e.target.style.background = "var(--success)";
                e.target.disabled = true;
            } else {
                showError(e.target);
            }
        });
    });

    function showError(btn) {
        const originalText = btn.innerText;
        btn.innerText = "Not enough 🪙";
        btn.style.background = "var(--danger)";
        setTimeout(() => {
            btn.innerText = originalText;
            btn.style.background = "";
        }, 2000);
    }
}
