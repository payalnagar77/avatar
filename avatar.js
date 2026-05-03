// ==================== AVATAR VISUAL CONTROLLER ====================

/**
 * Updates the SVG Avatar's mood class and tooltip text.
 * @param {string} mood - 'happy', 'neutral', 'worried', 'angry', 'sleeping'
 */
function setAvatarMood(mood) {
    const avatar = document.getElementById('focus-avatar');
    if (!avatar) return;

    // 1. Remove all previous mood classes
    avatar.classList.remove('avatar-happy', 'avatar-neutral', 'avatar-worried', 'avatar-angry', 'avatar-sleeping');

    // 2. Add the new mood class (this triggers the CSS colors and shapes)
    avatar.classList.add(`avatar-${mood}`);

    // 3. Update the Tooltip text
    updateTooltip(mood);

    console.log(`Avatar mood updated to: ${mood}`);
}

/**
 * Changes the text inside the avatar's tooltip based on the mood.
 */
function updateTooltip(mood) {
    const tooltip = document.getElementById('focus-avatar-tooltip');
    if (!tooltip) return;

    const messages = {
        happy: "Great focus! 🎉",
        neutral: "Stay on track... 🤔",
        worried: "Too much distraction! 😟",
        angry: "GET BACK TO WORK! 😠",
        sleeping: "Cooldown active... Zzz 😴"
    };

    tooltip.innerText = messages[mood] || "Focus!";
}

/**
 * Triggers a simple bounce animation for level-up celebrations.
 */
function triggerLevelUpCelebration() {
    const avatar = document.getElementById('focus-avatar');
    if (!avatar) return;

    avatar.style.animation = 'bounce 0.5s ease 3';
    setTimeout(() => {
        avatar.style.animation = 'bounce 3s ease-in-out infinite';
    }, 1500);
}

// Export functions so content.js can use them
window.setAvatarMood = setAvatarMood;
window.triggerLevelUpCelebration = triggerLevelUpCelebration;
