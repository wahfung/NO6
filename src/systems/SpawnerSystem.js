import { Enemy } from '../entities/Enemy.js';

export class SpawnerSystem {
    constructor(game) {
        this.game = game;
        this.spawnTimer = 0;
        this.waveTimer = 0;
        this.difficultyMultiplier = 1;
    }

    update(dt) {
        this.spawnTimer -= dt;
        this.waveTimer += dt;

        // Difficulty scaling: every 60s, increase spawn rate and enemy health
        this.difficultyMultiplier = 1 + (this.waveTimer / 60) * 0.5;

        if (this.spawnTimer <= 0) {
            this.spawnEnemy();
            this.spawnTimer = 1.0 / this.difficultyMultiplier; // Faster spawning over time
        }
    }

    spawnEnemy() {
        if (!this.game.config) return;

        const player = this.game.entities.player;
        const radius = Math.max(window.innerWidth, window.innerHeight) / 2 + 50;
        const angle = Math.random() * Math.PI * 2;

        const x = player.x + Math.cos(angle) * radius;
        const y = player.y + Math.sin(angle) * radius;

        // Determine enemy type based on time
        let type = 'basic';
        if (this.waveTimer > 30 && Math.random() < 0.2) type = 'fast';
        if (this.waveTimer > 60 && Math.random() < 0.1) type = 'tank';
        if (this.waveTimer > 120 && Math.random() < 0.05) type = 'boss';

        const config = JSON.parse(JSON.stringify(this.game.config.enemies[type])); // deep copy

        // Scale stats
        config.hp *= this.difficultyMultiplier;
        config.damage *= this.difficultyMultiplier;

        // Mark boss enemies
        if (type === 'boss') {
            config.isBoss = true;
        }

        const enemy = new Enemy(x, y, config);
        this.game.entities.enemies.push(enemy);
    }
}
