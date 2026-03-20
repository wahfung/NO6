import { Projectile } from '../entities/Projectile.js';
import { Pickup } from '../entities/Pickup.js';

export class CombatSystem {
    constructor(game) {
        this.game = game;
        this.aoeEffects = []; // Track active AOE effects for rendering
    }

    update(dt) {
        this.handleWeapons(dt);
        this.handleCollisions();
        this.updateAoeEffects(dt);
    }

    handleWeapons(dt) {
        const player = this.game.entities.player;
        if (!player) return;

        player.weapons.forEach(w => {
            w.cooldownTimer -= dt;

            const wConfig = this.game.config.weapons[w.id];
            if (!wConfig) return;

            // Apply cooldown reduction from skills
            const effectiveCooldown = (wConfig.cooldown || 1) * player.stats.cooldownMult;

            if (w.cooldownTimer <= 0) {
                switch (wConfig.type) {
                    case 'projectile':
                        this.handleProjectileWeapon(player, wConfig, w);
                        w.cooldownTimer = effectiveCooldown;
                        break;

                    case 'orbit':
                        this.handleOrbitWeapon(player, wConfig, w);
                        break;

                    case 'aoe':
                        this.handleAoeWeapon(player, wConfig, w);
                        w.cooldownTimer = effectiveCooldown;
                        break;

                    case 'cone':
                        this.handleConeWeapon(player, wConfig, w);
                        w.cooldownTimer = effectiveCooldown;
                        break;

                    case 'nova':
                        this.handleNovaWeapon(player, wConfig, w);
                        w.cooldownTimer = effectiveCooldown;
                        break;
                }
            }
        });

        // Update orbit centers
        this.game.entities.projectiles.forEach(p => {
            if (p.type === 'orbit') {
                p.updateOrbitCenter(player.x, player.y);
                // Apply orbit speed bonus
                p.orbitSpeedMult = player.stats.orbitSpeedMult;
            }
        });
    }

    handleProjectileWeapon(player, config, weapon) {
        const count = config.count || 1;
        const targets = this.getNearestEnemies(player, count);

        if (targets.length === 0) return;

        for (let i = 0; i < count; i++) {
            const target = targets[i % targets.length];
            const angle = Math.atan2(target.y - player.y, target.x - player.x);
            const spreadAngle = count > 1 ? (i - (count - 1) / 2) * 0.15 : 0;
            const finalAngle = angle + spreadAngle;

            const dir = { x: Math.cos(finalAngle), y: Math.sin(finalAngle) };
            const p = new Projectile(player.x, player.y, config, dir);
            p.speed *= player.stats.projectileSpeedMult;
            p.damage = this.calculateDamage(config.damage, player);
            p.penetrate = config.penetrate || 1;
            this.game.entities.projectiles.push(p);
        }
    }

    handleOrbitWeapon(player, config, weapon) {
        const active = this.game.entities.projectiles.filter(p => p.type === 'orbit' && p.weaponId === config.name).length;
        const targetCount = config.count || 1;

        if (active < targetCount) {
            const p = new Projectile(player.x, player.y, config, { x: 0, y: 0 });
            p.weaponId = config.name;
            p.angle = (Math.PI * 2 / targetCount) * active;
            p.damage = this.calculateDamage(config.damage, player);
            p.orbitRadius = (config.radius || 80) * player.stats.areaMult;
            this.game.entities.projectiles.push(p);
        }
    }

    handleAoeWeapon(player, config, weapon) {
        const radius = (config.radius || 100) * player.stats.areaMult;
        const damage = this.calculateDamage(config.damage, player);

        // Damage all enemies in range
        this.game.entities.enemies.forEach(enemy => {
            const dist = Math.sqrt(Math.pow(enemy.x - player.x, 2) + Math.pow(enemy.y - player.y, 2));
            if (dist < radius) {
                enemy.takeDamage(damage, null);
            }
        });

        // Add lightning ring visual effect - multiple expanding rings with lightning bolts
        this.aoeEffects.push({
            x: player.x,
            y: player.y,
            radius: radius,
            color: config.color,
            duration: 0.5,
            timer: 0.5,
            type: 'lightning_ring'
        });

        // Add lightning bolt particles
        for (let i = 0; i < 8; i++) {
            const angle = (Math.PI * 2 / 8) * i + Math.random() * 0.3;
            this.aoeEffects.push({
                x: player.x,
                y: player.y,
                angle: angle,
                length: radius * 0.9,
                color: config.color,
                duration: 0.3,
                timer: 0.3,
                type: 'lightning_bolt'
            });
        }
    }

    handleConeWeapon(player, config, weapon) {
        const range = (config.range || 150) * player.stats.areaMult;
        const angle = (config.angle || 60) * (Math.PI / 180);
        const damage = this.calculateDamage(config.damage, player);

        // Get facing direction (towards nearest enemy or last movement)
        const target = this.getNearestEnemy(player);
        let facingAngle = 0;
        if (target) {
            facingAngle = Math.atan2(target.y - player.y, target.x - player.x);
        }

        // Damage enemies in cone
        this.game.entities.enemies.forEach(enemy => {
            const dist = Math.sqrt(Math.pow(enemy.x - player.x, 2) + Math.pow(enemy.y - player.y, 2));
            if (dist < range) {
                const enemyAngle = Math.atan2(enemy.y - player.y, enemy.x - player.x);
                let angleDiff = Math.abs(enemyAngle - facingAngle);
                if (angleDiff > Math.PI) angleDiff = 2 * Math.PI - angleDiff;

                if (angleDiff < angle / 2) {
                    enemy.takeDamage(damage, null);
                }
            }
        });

        // Add flame wave visual effect - animated fire cone
        this.aoeEffects.push({
            x: player.x,
            y: player.y,
            radius: range,
            angle: angle,
            facingAngle: facingAngle,
            color: config.color,
            duration: 0.4,
            timer: 0.4,
            type: 'flame_cone'
        });

        // Add fire particles
        for (let i = 0; i < 12; i++) {
            const particleAngle = facingAngle + (Math.random() - 0.5) * angle;
            const particleDist = Math.random() * range;
            this.aoeEffects.push({
                x: player.x + Math.cos(particleAngle) * particleDist * 0.3,
                y: player.y + Math.sin(particleAngle) * particleDist * 0.3,
                targetX: player.x + Math.cos(particleAngle) * particleDist,
                targetY: player.y + Math.sin(particleAngle) * particleDist,
                size: 5 + Math.random() * 10,
                color: config.color,
                duration: 0.3 + Math.random() * 0.2,
                timer: 0.3 + Math.random() * 0.2,
                type: 'fire_particle'
            });
        }
    }

    handleNovaWeapon(player, config, weapon) {
        const radius = (config.radius || 100) * player.stats.areaMult;
        const damage = this.calculateDamage(config.damage, player);
        const slowDuration = config.slowDuration || 2.0;
        const slowAmount = config.slowAmount || 0.5;

        // Damage and slow all enemies in range
        this.game.entities.enemies.forEach(enemy => {
            const dist = Math.sqrt(Math.pow(enemy.x - player.x, 2) + Math.pow(enemy.y - player.y, 2));
            if (dist < radius) {
                enemy.takeDamage(damage, null);
                // Apply slow effect
                enemy.slowTimer = slowDuration;
                enemy.slowAmount = slowAmount;
                enemy.originalSpeed = enemy.originalSpeed || enemy.speed;
                enemy.speed = enemy.originalSpeed * slowAmount;
            }
        });

        // Add frost nova visual effect - expanding ice ring with crystals
        this.aoeEffects.push({
            x: player.x,
            y: player.y,
            radius: radius,
            color: config.color,
            duration: 0.6,
            timer: 0.6,
            type: 'frost_nova'
        });

        // Add ice crystal particles
        for (let i = 0; i < 16; i++) {
            const angle = (Math.PI * 2 / 16) * i;
            this.aoeEffects.push({
                x: player.x,
                y: player.y,
                angle: angle,
                distance: radius * 0.8,
                size: 8 + Math.random() * 6,
                color: config.color,
                duration: 0.5,
                timer: 0.5,
                type: 'ice_crystal'
            });
        }

        // Add frost ground effect (lingers)
        this.aoeEffects.push({
            x: player.x,
            y: player.y,
            radius: radius,
            color: config.color,
            duration: 1.5,
            timer: 1.5,
            type: 'frost_ground'
        });
    }

    calculateDamage(baseDamage, player) {
        let damage = baseDamage * player.stats.damageMult;

        // Critical strike check
        if (Math.random() < player.stats.critChance) {
            damage *= player.stats.critDamage;
        }

        return damage;
    }

    getNearestEnemy(player) {
        let nearest = null;
        let minDist = Infinity;

        for (const e of this.game.entities.enemies) {
            const d = e.getDistanceSq(player);
            if (d < 400 * 400 && d < minDist) {
                minDist = d;
                nearest = e;
            }
        }
        return nearest;
    }

    getNearestEnemies(player, count) {
        const enemies = this.game.entities.enemies
            .filter(e => e.getDistanceSq(player) < 400 * 400)
            .sort((a, b) => a.getDistanceSq(player) - b.getDistanceSq(player));

        return enemies.slice(0, count);
    }

    fireProjectile(player, config, target) {
        const angle = Math.atan2(target.y - player.y, target.x - player.x);
        const dir = { x: Math.cos(angle), y: Math.sin(angle) };

        const p = new Projectile(player.x, player.y, config, dir);
        this.game.entities.projectiles.push(p);
    }

    spawnOrbit(player, config, index) {
        const p = new Projectile(player.x, player.y, config, { x: 0, y: 0 });
        p.angle = (Math.PI * 2 / config.count) * index;
        this.game.entities.projectiles.push(p);
    }

    updateAoeEffects(dt) {
        for (let i = this.aoeEffects.length - 1; i >= 0; i--) {
            this.aoeEffects[i].timer -= dt;
            if (this.aoeEffects[i].timer <= 0) {
                this.aoeEffects.splice(i, 1);
            }
        }

        // Update enemy slow timers
        this.game.entities.enemies.forEach(enemy => {
            if (enemy.slowTimer > 0) {
                enemy.slowTimer -= dt;
                if (enemy.slowTimer <= 0 && enemy.originalSpeed) {
                    enemy.speed = enemy.originalSpeed;
                }
            }
        });
    }

    handleCollisions() {
        const { enemies, projectiles, pickups, player } = this.game.entities;

        // Projectile -> Enemy
        for (let i = projectiles.length - 1; i >= 0; i--) {
            const p = projectiles[i];
            for (const e of enemies) {
                if (p.getDistance(e) < e.radius + 10) {
                    e.takeDamage(p.damage, p.dir || { x: 0, y: 0 });

                    if (p.type === 'projectile') {
                        p.penetrate--;
                        if (p.penetrate <= 0) p.isDead = true;
                    }
                    if (p.isDead) break;
                }
            }
        }

        // Cleanup Dead Enemies
        for (let i = enemies.length - 1; i >= 0; i--) {
            if (enemies[i].isDead) {
                const xp = new Pickup(enemies[i].x, enemies[i].y, 'xp', enemies[i].xpValue);
                xp.game = this.game;
                pickups.push(xp);

                const dropRoll = Math.random();
                if (dropRoll < 0.05) {
                    const health = new Pickup(enemies[i].x + 10, enemies[i].y, 'health', 20);
                    health.game = this.game;
                    pickups.push(health);
                } else if (dropRoll < 0.08) {
                    const screenClear = new Pickup(enemies[i].x - 10, enemies[i].y, 'screen_clear', 1, this.game);
                    pickups.push(screenClear);
                } else if (dropRoll < 0.20) {
                    const coin = new Pickup(enemies[i].x, enemies[i].y + 10, 'coin', Math.floor(Math.random() * 5) + 1);
                    coin.game = this.game;
                    pickups.push(coin);
                }

                enemies.splice(i, 1);
            }
        }

        // Pickups -> Player
        pickups.forEach(p => p.update(0.016, player));
        for (let i = pickups.length - 1; i >= 0; i--) {
            if (pickups[i].isDead) pickups.splice(i, 1);
        }
    }

    drawAoeEffects(renderer) {
        const ctx = renderer.ctx;

        this.aoeEffects.forEach(effect => {
            // Since renderer.save() already applies camera transform, use world coordinates directly
            const screenX = effect.x;
            const screenY = effect.y;
            const progress = effect.timer / effect.duration;

            ctx.save();

            switch (effect.type) {
                case 'ring':
                    ctx.strokeStyle = effect.color;
                    ctx.lineWidth = 3;
                    ctx.globalAlpha = progress;
                    ctx.beginPath();
                    ctx.arc(screenX, screenY, effect.radius * (1 - progress * 0.3), 0, Math.PI * 2);
                    ctx.stroke();
                    break;

                case 'cone':
                    ctx.fillStyle = effect.color;
                    ctx.globalAlpha = progress * 0.5;
                    ctx.beginPath();
                    ctx.moveTo(screenX, screenY);
                    ctx.arc(screenX, screenY, effect.radius, effect.facingAngle - effect.angle / 2, effect.facingAngle + effect.angle / 2);
                    ctx.closePath();
                    ctx.fill();
                    break;

                case 'nova':
                    const gradient = ctx.createRadialGradient(screenX, screenY, 0, screenX, screenY, effect.radius);
                    gradient.addColorStop(0, effect.color);
                    gradient.addColorStop(1, 'transparent');
                    ctx.fillStyle = gradient;
                    ctx.globalAlpha = progress * 0.6;
                    ctx.beginPath();
                    ctx.arc(screenX, screenY, effect.radius, 0, Math.PI * 2);
                    ctx.fill();
                    break;

                // Lightning Ring (闪电环) effects
                case 'lightning_ring':
                    const expandProgress = 1 - progress;
                    // Outer ring
                    ctx.strokeStyle = effect.color;
                    ctx.lineWidth = 4;
                    ctx.globalAlpha = progress;
                    ctx.shadowColor = effect.color;
                    ctx.shadowBlur = 20;
                    ctx.beginPath();
                    ctx.arc(screenX, screenY, effect.radius * expandProgress, 0, Math.PI * 2);
                    ctx.stroke();
                    // Inner ring
                    ctx.lineWidth = 2;
                    ctx.globalAlpha = progress * 0.7;
                    ctx.beginPath();
                    ctx.arc(screenX, screenY, effect.radius * expandProgress * 0.6, 0, Math.PI * 2);
                    ctx.stroke();
                    // Center flash
                    ctx.fillStyle = '#fff';
                    ctx.globalAlpha = progress * 0.8;
                    ctx.beginPath();
                    ctx.arc(screenX, screenY, 15 * progress, 0, Math.PI * 2);
                    ctx.fill();
                    break;

                case 'lightning_bolt':
                    ctx.strokeStyle = effect.color;
                    ctx.lineWidth = 3;
                    ctx.globalAlpha = progress;
                    ctx.shadowColor = '#fff';
                    ctx.shadowBlur = 10;
                    ctx.beginPath();
                    ctx.moveTo(screenX, screenY);
                    // Draw jagged lightning
                    const segments = 5;
                    for (let i = 0; i < segments; i++) {
                        const segmentLength = effect.length / segments;
                        const nextX = screenX + Math.cos(effect.angle) * segmentLength * (i + 1);
                        const nextY = screenY + Math.sin(effect.angle) * segmentLength * (i + 1);
                        const offsetX = (Math.random() - 0.5) * 20;
                        const offsetY = (Math.random() - 0.5) * 20;
                        ctx.lineTo(nextX + offsetX, nextY + offsetY);
                    }
                    ctx.stroke();
                    break;

                // Flame Wave (烈焰波) effects
                case 'flame_cone':
                    const flameGradient = ctx.createRadialGradient(screenX, screenY, 0, screenX, screenY, effect.radius);
                    flameGradient.addColorStop(0, '#ffff00');
                    flameGradient.addColorStop(0.3, effect.color);
                    flameGradient.addColorStop(0.7, '#ff4500');
                    flameGradient.addColorStop(1, 'transparent');
                    ctx.fillStyle = flameGradient;
                    ctx.globalAlpha = progress * 0.7;
                    ctx.beginPath();
                    ctx.moveTo(screenX, screenY);
                    ctx.arc(screenX, screenY, effect.radius * (1 - progress * 0.2), effect.facingAngle - effect.angle / 2, effect.facingAngle + effect.angle / 2);
                    ctx.closePath();
                    ctx.fill();
                    // Add glow
                    ctx.shadowColor = effect.color;
                    ctx.shadowBlur = 30;
                    ctx.strokeStyle = '#ffff00';
                    ctx.lineWidth = 2;
                    ctx.globalAlpha = progress * 0.5;
                    ctx.beginPath();
                    ctx.arc(screenX, screenY, effect.radius * 0.5, effect.facingAngle - effect.angle / 2, effect.facingAngle + effect.angle / 2);
                    ctx.stroke();
                    break;

                case 'fire_particle':
                    const fireProgress = 1 - progress;
                    const particleX = effect.x + (effect.targetX - effect.x) * fireProgress;
                    const particleY = effect.y + (effect.targetY - effect.y) * fireProgress;
                    const particleSize = effect.size * progress;
                    const fireGrad = ctx.createRadialGradient(particleX, particleY, 0, particleX, particleY, particleSize);
                    fireGrad.addColorStop(0, '#ffff00');
                    fireGrad.addColorStop(0.4, effect.color);
                    fireGrad.addColorStop(1, 'transparent');
                    ctx.fillStyle = fireGrad;
                    ctx.globalAlpha = progress;
                    ctx.beginPath();
                    ctx.arc(particleX, particleY, particleSize, 0, Math.PI * 2);
                    ctx.fill();
                    break;

                // Frost Nova (冰霜新星) effects
                case 'frost_nova':
                    const frostExpand = 1 - progress;
                    // Expanding frost ring
                    const frostGradient = ctx.createRadialGradient(screenX, screenY, effect.radius * frostExpand * 0.8, screenX, screenY, effect.radius * frostExpand);
                    frostGradient.addColorStop(0, 'transparent');
                    frostGradient.addColorStop(0.5, effect.color);
                    frostGradient.addColorStop(1, '#ffffff');
                    ctx.fillStyle = frostGradient;
                    ctx.globalAlpha = progress * 0.8;
                    ctx.beginPath();
                    ctx.arc(screenX, screenY, effect.radius * frostExpand, 0, Math.PI * 2);
                    ctx.fill();
                    // Inner glow
                    ctx.fillStyle = '#ffffff';
                    ctx.globalAlpha = progress * 0.6;
                    ctx.beginPath();
                    ctx.arc(screenX, screenY, 20 * progress, 0, Math.PI * 2);
                    ctx.fill();
                    break;

                case 'ice_crystal':
                    const crystalProgress = 1 - progress;
                    const crystalX = screenX + Math.cos(effect.angle) * effect.distance * crystalProgress;
                    const crystalY = screenY + Math.sin(effect.angle) * effect.distance * crystalProgress;
                    const crystalSize = effect.size * progress;
                    // Draw diamond shape
                    ctx.fillStyle = effect.color;
                    ctx.globalAlpha = progress * 0.9;
                    ctx.shadowColor = '#ffffff';
                    ctx.shadowBlur = 8;
                    ctx.beginPath();
                    ctx.moveTo(crystalX, crystalY - crystalSize);
                    ctx.lineTo(crystalX + crystalSize * 0.5, crystalY);
                    ctx.lineTo(crystalX, crystalY + crystalSize);
                    ctx.lineTo(crystalX - crystalSize * 0.5, crystalY);
                    ctx.closePath();
                    ctx.fill();
                    // Inner highlight
                    ctx.fillStyle = '#ffffff';
                    ctx.globalAlpha = progress * 0.5;
                    ctx.beginPath();
                    ctx.moveTo(crystalX, crystalY - crystalSize * 0.5);
                    ctx.lineTo(crystalX + crystalSize * 0.25, crystalY);
                    ctx.lineTo(crystalX, crystalY + crystalSize * 0.3);
                    ctx.lineTo(crystalX - crystalSize * 0.25, crystalY);
                    ctx.closePath();
                    ctx.fill();
                    break;

                case 'frost_ground':
                    // Lingering frost effect on ground
                    ctx.globalAlpha = progress * 0.3;
                    ctx.fillStyle = effect.color;
                    ctx.beginPath();
                    ctx.arc(screenX, screenY, effect.radius, 0, Math.PI * 2);
                    ctx.fill();
                    // Frost pattern
                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = 1;
                    ctx.globalAlpha = progress * 0.2;
                    for (let i = 0; i < 6; i++) {
                        const patternAngle = (Math.PI * 2 / 6) * i;
                        ctx.beginPath();
                        ctx.moveTo(screenX, screenY);
                        ctx.lineTo(
                            screenX + Math.cos(patternAngle) * effect.radius * 0.8,
                            screenY + Math.sin(patternAngle) * effect.radius * 0.8
                        );
                        ctx.stroke();
                    }
                    break;
            }

            ctx.restore();
        });
    }
}
