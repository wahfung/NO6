import { Entity } from './Entity.js';

export class Enemy extends Entity {
    constructor(x, y, outputConfig) {
        super(x, y, outputConfig.radius, outputConfig.color);
        this.hp = outputConfig.hp;
        this.maxHp = outputConfig.hp;
        this.speed = outputConfig.speed;
        this.damage = outputConfig.damage;
        this.xpValue = outputConfig.xp;
        this.isBoss = outputConfig.isBoss || false;

        this.state = 'CHASE'; // CHASE, ATTACK_DELAY, ATTACK
        this.attackTimer = 0;
        this.attackDelayTimer = 0;
        this.attackDelay = 0.5; // 0.5 second delay before attacking
        this.knockback = { x: 0, y: 0 };

        // Boss specific properties
        if (this.isBoss) {
            this.bossState = 'IDLE'; // IDLE, CHARGING, AOE_ATTACK
            this.chargeTimer = 0;
            this.chargeCooldown = 5;
            this.aoeCooldown = 8;
            this.aoeTimer = 0;
            this.chargeSpeed = this.speed * 4;
            this.chargeTarget = null;
            this.aoeRadius = 150;
            this.aoeDamage = outputConfig.damage * 0.5;
            this.isCharging = false;
            this.aoeWarningTimer = 0;
            this.aoeWarningDuration = 1.0;
            this.showAoeWarning = false;
        }
    }

    update(dt, player, game = null) {
        // Apply knockback decay
        if (Math.abs(this.knockback.x) > 1 || Math.abs(this.knockback.y) > 1) {
            this.x += this.knockback.x * dt;
            this.y += this.knockback.y * dt;
            this.knockback.x *= 0.9;
            this.knockback.y *= 0.9;
            return;
        }

        // Boss special behavior
        if (this.isBoss) {
            this.updateBoss(dt, player, game);
            return;
        }

        // Normal enemy AI Logic
        const dist = this.getDistance(player);

        switch (this.state) {
            case 'CHASE':
                if (dist > 5) {
                    const angle = Math.atan2(player.y - this.y, player.x - this.x);
                    this.x += Math.cos(angle) * this.speed * dt;
                    this.y += Math.sin(angle) * this.speed * dt;
                }

                if (dist < this.radius + 20) {
                    // Enter attack delay state
                    this.state = 'ATTACK_DELAY';
                    this.attackDelayTimer = this.attackDelay;
                }
                break;

            case 'ATTACK_DELAY':
                this.attackDelayTimer -= dt;
                if (this.attackDelayTimer <= 0) {
                    this.state = 'ATTACK';
                }
                // Still follow player slowly during delay
                if (dist > 5) {
                    const angle = Math.atan2(player.y - this.y, player.x - this.x);
                    this.x += Math.cos(angle) * this.speed * 0.3 * dt;
                    this.y += Math.sin(angle) * this.speed * 0.3 * dt;
                }
                break;

            case 'ATTACK':
                if (dist < this.radius + 20) {
                    player.takeDamage(this.damage * dt);
                } else {
                    // Player moved away, go back to chase
                    this.state = 'CHASE';
                }
                break;
        }
    }

    updateBoss(dt, player, game) {
        this.chargeTimer += dt;
        this.aoeTimer += dt;

        const dist = this.getDistance(player);

        // Handle AOE warning phase
        if (this.showAoeWarning) {
            this.aoeWarningTimer -= dt;
            if (this.aoeWarningTimer <= 0) {
                this.executeAoeAttack(player, game);
                this.showAoeWarning = false;
            }
            return;
        }

        // Handle charging state
        if (this.isCharging) {
            if (this.chargeTarget) {
                const angle = Math.atan2(this.chargeTarget.y - this.y, this.chargeTarget.x - this.x);
                this.x += Math.cos(angle) * this.chargeSpeed * dt;
                this.y += Math.sin(angle) * this.chargeSpeed * dt;

                const targetDist = Math.sqrt(
                    Math.pow(this.chargeTarget.x - this.x, 2) +
                    Math.pow(this.chargeTarget.y - this.y, 2)
                );

                // Check if reached target or hit player during charge
                if (targetDist < 20) {
                    this.isCharging = false;
                    this.chargeTarget = null;
                }

                // Damage player if hit during charge
                if (dist < this.radius + player.radius) {
                    player.takeDamage(this.damage * 2);
                    this.isCharging = false;
                    this.chargeTarget = null;
                }
            }
            return;
        }

        // Decide next action
        if (this.chargeTimer >= this.chargeCooldown && dist > 100) {
            // Start charging attack
            this.startCharge(player);
            this.chargeTimer = 0;
        } else if (this.aoeTimer >= this.aoeCooldown && dist < 200) {
            // Start AOE attack
            this.startAoeAttack();
            this.aoeTimer = 0;
        } else {
            // Normal chase behavior with attack delay
            switch (this.state) {
                case 'CHASE':
                    if (dist > 5) {
                        const angle = Math.atan2(player.y - this.y, player.x - this.x);
                        this.x += Math.cos(angle) * this.speed * dt;
                        this.y += Math.sin(angle) * this.speed * dt;
                    }
                    if (dist < this.radius + 30) {
                        this.state = 'ATTACK_DELAY';
                        this.attackDelayTimer = this.attackDelay * 0.5; // Boss has shorter delay
                    }
                    break;

                case 'ATTACK_DELAY':
                    this.attackDelayTimer -= dt;
                    if (this.attackDelayTimer <= 0) {
                        this.state = 'ATTACK';
                    }
                    break;

                case 'ATTACK':
                    if (dist < this.radius + 30) {
                        player.takeDamage(this.damage * dt);
                    } else {
                        this.state = 'CHASE';
                    }
                    break;
            }
        }
    }

    startCharge(player) {
        this.isCharging = true;
        // Set target to player's current position (predictive)
        const predictDistance = 100;
        const angle = Math.atan2(player.y - this.y, player.x - this.x);
        this.chargeTarget = {
            x: player.x + Math.cos(angle) * predictDistance,
            y: player.y + Math.sin(angle) * predictDistance
        };
    }

    startAoeAttack() {
        this.showAoeWarning = true;
        this.aoeWarningTimer = this.aoeWarningDuration;
    }

    executeAoeAttack(player, game) {
        const dist = this.getDistance(player);
        if (dist < this.aoeRadius) {
            player.takeDamage(this.aoeDamage);
        }

        // Visual effect handled in draw
        this.aoeEffectTimer = 0.3;
    }

    takeDamage(amount, knockbackDir) {
        this.hp -= amount;
        if (this.hp <= 0) {
            this.isDead = true;
        }

        if (knockbackDir && !this.isBoss) {
            this.knockback.x = knockbackDir.x * 200;
            this.knockback.y = knockbackDir.y * 200;
        } else if (knockbackDir && this.isBoss) {
            // Boss has reduced knockback
            this.knockback.x = knockbackDir.x * 50;
            this.knockback.y = knockbackDir.y * 50;
        }
    }

    draw(renderer) {
        super.draw(renderer);

        // Draw attack delay indicator
        if (this.state === 'ATTACK_DELAY') {
            const progress = 1 - (this.attackDelayTimer / this.attackDelay);
            renderer.ctx.save();
            renderer.ctx.strokeStyle = '#ff0000';
            renderer.ctx.lineWidth = 2;
            renderer.ctx.beginPath();
            renderer.ctx.arc(
                this.x - renderer.camera.x + renderer.ctx.canvas.width / 2,
                this.y - renderer.camera.y + renderer.ctx.canvas.height / 2,
                this.radius + 5,
                -Math.PI / 2,
                -Math.PI / 2 + progress * Math.PI * 2
            );
            renderer.ctx.stroke();
            renderer.ctx.restore();
        }

        // Boss specific visuals
        if (this.isBoss) {
            const screenX = this.x - renderer.camera.x + renderer.ctx.canvas.width / 2;
            const screenY = this.y - renderer.camera.y + renderer.ctx.canvas.height / 2;

            // Draw charge indicator
            if (this.isCharging && this.chargeTarget) {
                renderer.ctx.save();
                renderer.ctx.strokeStyle = '#ff6600';
                renderer.ctx.lineWidth = 3;
                renderer.ctx.setLineDash([10, 5]);
                renderer.ctx.beginPath();
                renderer.ctx.moveTo(screenX, screenY);
                renderer.ctx.lineTo(
                    this.chargeTarget.x - renderer.camera.x + renderer.ctx.canvas.width / 2,
                    this.chargeTarget.y - renderer.camera.y + renderer.ctx.canvas.height / 2
                );
                renderer.ctx.stroke();
                renderer.ctx.restore();
            }

            // Draw AOE warning
            if (this.showAoeWarning) {
                const warningProgress = 1 - (this.aoeWarningTimer / this.aoeWarningDuration);
                renderer.ctx.save();
                renderer.ctx.fillStyle = `rgba(255, 0, 0, ${0.2 + warningProgress * 0.3})`;
                renderer.ctx.strokeStyle = '#ff0000';
                renderer.ctx.lineWidth = 2;
                renderer.ctx.beginPath();
                renderer.ctx.arc(screenX, screenY, this.aoeRadius * warningProgress, 0, Math.PI * 2);
                renderer.ctx.fill();
                renderer.ctx.stroke();
                renderer.ctx.restore();
            }

            // Draw AOE effect
            if (this.aoeEffectTimer > 0) {
                this.aoeEffectTimer -= 0.016;
                renderer.ctx.save();
                renderer.ctx.fillStyle = `rgba(255, 100, 0, ${this.aoeEffectTimer})`;
                renderer.ctx.beginPath();
                renderer.ctx.arc(screenX, screenY, this.aoeRadius, 0, Math.PI * 2);
                renderer.ctx.fill();
                renderer.ctx.restore();
            }

            // Draw boss health bar
            const barWidth = 80;
            const barHeight = 8;
            const hpPercent = this.hp / this.maxHp;
            renderer.ctx.save();
            renderer.ctx.fillStyle = '#333';
            renderer.ctx.fillRect(screenX - barWidth / 2, screenY - this.radius - 20, barWidth, barHeight);
            renderer.ctx.fillStyle = '#e74c3c';
            renderer.ctx.fillRect(screenX - barWidth / 2, screenY - this.radius - 20, barWidth * hpPercent, barHeight);
            renderer.ctx.restore();
        }
    }
}
