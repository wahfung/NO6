import { Entity } from './Entity.js';

export class Pickup extends Entity {
    constructor(x, y, type, value, game = null) {
        super(x, y, 4, '#3498db');
        this.type = type; // 'xp', 'health', 'screen_clear', 'coin'
        this.value = value;
        this.magnetized = false;
        this.game = game;

        switch (type) {
            case 'health':
                this.color = '#e74c3c';
                this.radius = 6;
                break;
            case 'screen_clear':
                this.color = '#f1c40f';
                this.radius = 8;
                break;
            case 'coin':
                this.color = '#f39c12';
                this.radius = 5;
                break;
            default:
                this.color = '#3498db'; // XP Crystal
                break;
        }
    }

    update(dt, player) {
        const dist = this.getDistance(player);

        if (dist < player.pickupRange) {
            this.magnetized = true;
        }

        if (this.magnetized) {
            const speed = 400;
            const angle = Math.atan2(player.y - this.y, player.x - this.x);
            this.x += Math.cos(angle) * speed * dt;
            this.y += Math.sin(angle) * speed * dt;

            if (dist < player.radius) {
                this.applyEffect(player);
                this.isDead = true;
            }
        }
    }

    applyEffect(player) {
        switch (this.type) {
            case 'xp':
                player.gainXp(this.value);
                break;
            case 'health':
                player.health = Math.min(player.maxHealth, player.health + this.value);
                break;
            case 'screen_clear':
                this.clearScreen();
                break;
            case 'coin':
                player.coins = (player.coins || 0) + this.value;
                break;
        }
    }

    clearScreen() {
        if (this.game && this.game.entities) {
            this.game.entities.enemies.forEach(enemy => {
                enemy.isDead = true;
            });
        }
    }

    draw(renderer) {
        super.draw(renderer);

        // Special visual for screen_clear
        if (this.type === 'screen_clear') {
            renderer.ctx.save();
            renderer.ctx.strokeStyle = '#f1c40f';
            renderer.ctx.lineWidth = 2;
            renderer.ctx.beginPath();
            renderer.ctx.arc(
                this.x - renderer.camera.x + renderer.ctx.canvas.width / 2,
                this.y - renderer.camera.y + renderer.ctx.canvas.height / 2,
                this.radius + 4,
                0,
                Math.PI * 2
            );
            renderer.ctx.stroke();
            renderer.ctx.restore();
        }
    }
}
