import { Entity } from './Entity.js';

export class Projectile extends Entity {
    constructor(x, y, config, dir) {
        super(x, y, 5, config.color);
        this.damage = config.damage;
        this.speed = config.speed;
        this.dir = dir;
        this.lifeTime = 3.0;
        this.penetrate = config.penetrate || 1;
        this.type = config.type;
        this.weaponId = null;
        this.orbitSpeedMult = 1;

        // For orbit
        this.angle = 0;
        this.orbitRadius = config.radius || 50;
        this.center = { x: x, y: y };
    }

    update(dt) {
        this.lifeTime -= dt;
        if (this.lifeTime <= 0 && this.type !== 'orbit') {
            this.isDead = true;
            return;
        }

        if (this.type === 'projectile') {
            this.x += this.dir.x * this.speed * dt;
            this.y += this.dir.y * this.speed * dt;
        } else if (this.type === 'orbit') {
            this.angle += this.speed * this.orbitSpeedMult * dt;
            this.x = this.center.x + Math.cos(this.angle) * this.orbitRadius;
            this.y = this.center.y + Math.sin(this.angle) * this.orbitRadius;
        }
    }

    updateOrbitCenter(x, y) {
        this.center.x = x;
        this.center.y = y;
    }
}
