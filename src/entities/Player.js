import { Entity } from './Entity.js';

export class Player extends Entity {
    constructor(x, y, config) {
        super(x, y, 10, '#3498db');
        this.speed = config.speed;
        this.maxHealth = config.maxHealth;
        this.health = this.maxHealth;
        this.pickupRange = config.pickupRange;

        this.level = 1;
        this.xp = 0;
        this.nextLevelXp = 100;
        this.coins = 0;

        this.weapons = []; // Array of active weapon objects with levels
        this.skills = {}; // Skill levels
        this.stats = {
            damageMult: 1,
            cooldownMult: 1,
            speedMult: 1,
            areaMult: 1,
            critChance: 0,
            critDamage: 2.0,
            projectileSpeedMult: 1,
            orbitSpeedMult: 1
        };

        // Add initial weapon
        this.addWeapon("magic_missile");
    }

    addWeapon(id) {
        const existing = this.weapons.find(w => w.id === id);
        if (!existing) {
            this.weapons.push({ id: id, cooldownTimer: 0, level: 1 });
        }
    }

    upgradeWeapon(id, config) {
        const weapon = this.weapons.find(w => w.id === id);
        if (weapon && config.weapons[id]) {
            const weaponConfig = config.weapons[id];
            if (weapon.level < weaponConfig.maxLevel) {
                weapon.level++;
                const upgradeData = weaponConfig.upgrades[weapon.level.toString()];
                if (upgradeData) {
                    Object.keys(upgradeData).forEach(key => {
                        weaponConfig[key] = (weaponConfig[key] || 0) + upgradeData[key];
                    });
                }
                return true;
            }
        }
        return false;
    }

    addSkill(skillId, config) {
        if (!this.skills[skillId]) {
            this.skills[skillId] = 1;
        } else {
            const skillConfig = config.skills[skillId];
            if (this.skills[skillId] < skillConfig.maxLevel) {
                this.skills[skillId]++;
            }
        }
        this.recalculateStats(config);
    }

    recalculateStats(config) {
        // Reset to base
        this.stats.critChance = 0;
        this.stats.areaMult = 1;
        this.stats.cooldownMult = 1;
        this.stats.projectileSpeedMult = 1;
        this.stats.orbitSpeedMult = 1;

        // Apply skill bonuses
        Object.keys(this.skills).forEach(skillId => {
            const level = this.skills[skillId];
            const skillConfig = config.skills[skillId];
            if (!skillConfig) return;

            switch (skillId) {
                case 'critical_strike':
                    this.stats.critChance = skillConfig.baseChance + (level - 1) * skillConfig.chancePerLevel;
                    break;
                case 'area_mastery':
                    this.stats.areaMult = 1 + skillConfig.baseBonus + (level - 1) * skillConfig.bonusPerLevel;
                    break;
                case 'cooldown_reduction':
                    this.stats.cooldownMult = 1 - (skillConfig.baseReduction + (level - 1) * skillConfig.reductionPerLevel);
                    break;
                case 'projectile_speed':
                    this.stats.projectileSpeedMult = 1 + skillConfig.baseBonus + (level - 1) * skillConfig.bonusPerLevel;
                    break;
                case 'orbit_speed':
                    this.stats.orbitSpeedMult = 1 + skillConfig.baseBonus + (level - 1) * skillConfig.bonusPerLevel;
                    break;
            }
        });
    }

    getWeaponLevel(id) {
        const weapon = this.weapons.find(w => w.id === id);
        return weapon ? weapon.level : 0;
    }

    hasWeapon(id) {
        return this.weapons.some(w => w.id === id);
    }

    update(dt, inputAxis) {
        if (inputAxis.x !== 0 || inputAxis.y !== 0) {
            this.x += inputAxis.x * this.speed * this.stats.speedMult * dt;
            this.y += inputAxis.y * this.speed * this.stats.speedMult * dt;
        }
    }

    draw(renderer) {
        const isMoving = true;
        renderer.drawStickman(this.x, this.y, 15, '#fff', isMoving);
    }

    takeDamage(amount) {
        this.health -= amount;
        if (this.health <= 0) {
            this.health = 0;
            this.isDead = true;
        }
    }

    gainXp(amount) {
        this.xp += amount;
        if (this.xp >= this.nextLevelXp) {
            this.levelUp();
        }
    }

    levelUp() {
        this.level++;
        this.xp -= this.nextLevelXp;
        this.nextLevelXp = Math.floor(this.nextLevelXp * 1.5);
        this.health = this.maxHealth;

        window.dispatchEvent(new CustomEvent('levelup', { detail: { level: this.level } }));
    }
}
