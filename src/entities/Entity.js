export class Entity {
    constructor(x, y, radius, color) {
        this.x = x;
        this.y = y;
        this.radius = radius || 10;
        this.color = color || '#fff';
        this.isDead = false;
    }

    update(dt) {
        // Base update
    }

    draw(renderer) {
        renderer.drawCircle(this.x, this.y, this.radius, this.color);
    }

    getDistance(other) {
        const dx = this.x - other.x;
        const dy = this.y - other.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    getDistanceSq(other) {
        const dx = this.x - other.x;
        const dy = this.y - other.y;
        return dx * dx + dy * dy;
    }
}
