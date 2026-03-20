export class HUD {
    constructor() {
        this.hpBar = document.getElementById('hp-bar');
        this.xpBar = document.getElementById('xp-bar');
        this.timer = document.getElementById('timer');
        this.level = document.getElementById('level');
    }

    update(player, time) {
        if (!player) return;

        const hpPercent = Math.max(0, (player.health / player.maxHealth) * 100);
        this.hpBar.style.width = hpPercent + '%';

        const xpPercent = Math.max(0, (player.xp / player.nextLevelXp) * 100);
        this.xpBar.style.width = xpPercent + '%';

        this.timer.innerText = this.formatTime(time);
        this.level.innerText = '等级 ' + player.level;
    }

    formatTime(seconds) {
        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60);
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
}
