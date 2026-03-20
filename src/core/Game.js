import { Input } from './Input.js';
import { Renderer } from './Renderer.js';
import { Player } from '../entities/Player.js';
import { Enemy } from '../entities/Enemy.js';
import { Projectile } from '../entities/Projectile.js';
import { SpawnerSystem } from '../systems/SpawnerSystem.js';
import { CombatSystem } from '../systems/CombatSystem.js';
import { HUD } from '../ui/HUD.js';

export class Game {
    constructor() {
        this.config = null;
        this.input = new Input();
        this.renderer = new Renderer('game-canvas');
        this.hud = new HUD();

        this.lastTime = 0;
        this.isRunning = false;

        this.entities = {
            player: null,
            enemies: [],
            projectiles: [],
            pickups: [],
            particles: []
        };

        this.systems = {
            spawner: new SpawnerSystem(this),
            combat: new CombatSystem(this)
        };

        this.gameTime = 0;

        this.init();
    }

    async init() {
        const res = await fetch('data/game_config.json');
        this.config = await res.json();

        // Setup Upgrade Screen elements once
        this.setupUpgradeUI();

        this.bindEvents();
        console.log("Game Initialized");
    }

    setupUpgradeUI() {
        // No-op, handled in HTML/CSS mostly, just dynamic ref in onLevelUp
    }

    bindEvents() {
        document.getElementById('start-btn').addEventListener('click', () => {
            this.start();
        });
        document.getElementById('restart-btn').addEventListener('click', () => {
            this.start();
        });

        window.addEventListener('levelup', (e) => {
            this.onLevelUp(e.detail.level);
        });
    }

    start() {
        document.getElementById('start-screen').classList.add('hidden');
        document.getElementById('game-over-screen').classList.add('hidden');
        document.getElementById('upgrade-screen').classList.add('hidden');

        this.entities.player = new Player(0, 0, this.config.player);
        this.entities.enemies = [];
        this.entities.projectiles = [];
        this.entities.pickups = [];
        this.entities.particles = [];

        this.gameTime = 0;
        this.isRunning = true;
        this.hud.update(this.entities.player, this.gameTime);
        requestAnimationFrame((t) => this.loop(t));
    }

    loop(timestamp) {
        if (!this.isRunning) return;

        const dt = (timestamp - this.lastTime) / 1000;
        this.lastTime = timestamp;

        this.update(dt);
        this.render();

        requestAnimationFrame((t) => this.loop(t));
    }

    onLevelUp(level) {
        console.log("Level Up! Game Paused.");
        this.isRunning = false; // Pause Game
        const screen = document.getElementById('upgrade-screen');
        screen.classList.remove('hidden');

        // Generate 3 random options
        const options = this.getRandomUpgrades(3);
        const container = document.getElementById('upgrade-options');
        container.innerHTML = '';

        options.forEach(opt => {
            const el = document.createElement('div');
            el.className = 'upgrade-card';
            el.innerHTML = `<h3>${opt.name}</h3><p>${opt.desc}</p>`;
            el.onclick = () => {
                this.applyUpgrade(opt);
                screen.classList.add('hidden');
                this.isRunning = true;
                this.lastTime = performance.now(); // Reset time to prevent dt jump
                requestAnimationFrame((t) => this.loop(t));
            };
            container.appendChild(el);
        });
    }

    getRandomUpgrades(count) {
        const all = this.config.upgrades;
        const player = this.entities.player;
        const available = [];

        all.forEach(opt => {
            // Filter based on upgrade type and current state
            if (opt.type === 'weapon') {
                // Only show weapon unlock if player doesn't have it
                if (!player.hasWeapon(opt.weaponId)) {
                    available.push(opt);
                }
            } else if (opt.type === 'weapon_upgrade') {
                // Only show weapon upgrade if player has the weapon and it's not max level
                if (player.hasWeapon(opt.weaponId)) {
                    const weaponConfig = this.config.weapons[opt.weaponId];
                    const currentLevel = player.getWeaponLevel(opt.weaponId);
                    if (currentLevel < weaponConfig.maxLevel) {
                        const upgradedOpt = {
                            ...opt,
                            desc: `${opt.desc} (Lv.${currentLevel} → Lv.${currentLevel + 1})`
                        };
                        available.push(upgradedOpt);
                    }
                }
            } else if (opt.type === 'skill') {
                // Show skill if not at max level
                const skillConfig = this.config.skills[opt.skillId];
                const currentLevel = player.skills[opt.skillId] || 0;
                if (currentLevel < skillConfig.maxLevel) {
                    const upgradedOpt = {
                        ...opt,
                        desc: `${skillConfig.description} (Lv.${currentLevel} → Lv.${currentLevel + 1})`
                    };
                    available.push(upgradedOpt);
                }
            } else {
                // Stats are always available
                available.push(opt);
            }
        });

        // Shuffle and return
        const shuffled = [...available].sort(() => 0.5 - Math.random());
        return shuffled.slice(0, count);
    }

    applyUpgrade(opt) {
        const p = this.entities.player;

        switch (opt.type) {
            case 'stat':
                if (opt.stat === 'maxHealth') {
                    p.maxHealth += opt.value;
                    p.health += opt.value;
                } else if (opt.stat === 'speed') {
                    p.stats.speedMult += (opt.value / 100);
                }
                break;

            case 'weapon':
                p.addWeapon(opt.weaponId);
                break;

            case 'weapon_upgrade':
                p.upgradeWeapon(opt.weaponId, this.config);
                break;

            case 'skill':
                p.addSkill(opt.skillId, this.config);
                break;
        }
    }

    update(dt) {
        if (dt > 0.1) dt = 0.1; // Cap dt for lag spikes
        this.gameTime += dt;

        // Player
        const inputAxis = this.input.getAxis();
        this.entities.player.update(dt, inputAxis);

        // Systems
        this.systems.spawner.update(dt);
        this.systems.combat.update(dt);

        // Update physics/movement for all
        this.entities.enemies.forEach(e => e.update(dt, this.entities.player, this));
        this.entities.projectiles.forEach((p, i) => {
            p.update(dt);
            if (p.isDead) this.entities.projectiles.splice(i, 1);
        });

        this.hud.update(this.entities.player, this.gameTime);

        if (this.entities.player.isDead) {
            this.gameOver();
        }

        // Camera Follow
        this.renderer.camera.x = this.entities.player.x;
        this.renderer.camera.y = this.entities.player.y;
    }

    render() {
        this.renderer.clear();
        this.renderer.save();

        // Draw World
        this.entities.pickups.forEach(p => p.draw(this.renderer));
        this.entities.enemies.forEach(e => e.draw(this.renderer));
        this.entities.player.draw(this.renderer);
        this.entities.projectiles.forEach(p => p.draw(this.renderer));

        // Draw AOE effects
        this.systems.combat.drawAoeEffects(this.renderer);

        this.renderer.restore();
    }

    gameOver() {
        this.isRunning = false;
        document.getElementById('game-over-screen').classList.remove('hidden');
        document.getElementById('final-time').innerText = this.hud.formatTime(this.gameTime);
    }
}
