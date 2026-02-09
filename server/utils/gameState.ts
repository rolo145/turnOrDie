import type { Player, Food } from '~/utils/types';

export class GameState {
    players: Map<string, Player> = new Map();
    foods: Food[] = [];
    foodsDirty = false;
    arenaSize = { width: 5000, height: 5000 };
    maxPlayers = 10;
    isRunning = false;
    lastAteEvents: { playerId: string; type: string }[] = [];
    hostId: string | null = null;
    private readonly maxTrailPoints = 600;
    private readonly trailCellSize = 24;
    private readonly trailCollisionRadiusSq = 64;

    constructor() {
        this.spawnFood(70);
        this.foodsDirty = true;
    }

    addPlayer(id: string, nickname: string, color: string, headIcon: string = 'default'): boolean {
        if (this.players.size >= this.maxPlayers) return false;
        const spawn = this.findSafeSpawnPosition();

        this.players.set(id, {
            id,
            nickname,
            color,
            headIcon,
            angle: Math.random() * Math.PI * 2,
            pos: spawn,
            trail: [],
            isDead: false,
            score: 0,
            gapCounter: 0,
            turning: null,
            isImmortal: false,
            immortalUntil: 0,
            isBoosting: false,
            isControlsSwapped: false,
            controlsSwappedUntil: 0,
            speedMultiplier: 1,
            speedEffectUntil: 0,
        });
        return true;
    }

    removePlayer(id: string) {
        if (this.hostId === id) {
            this.clearHost();
        }
        this.players.delete(id);
    }

    setHost(socketId: string): void {
        this.hostId = socketId;
    }

    isHost(socketId: string): boolean {
        return this.hostId === socketId;
    }

    clearHost(): void {
        this.hostId = null;
    }

    respawnPlayer(id: string, nickname: string, color: string, headIcon: string = 'default') {
        const player = this.players.get(id);
        if (player) {
            // Reset existing player
            player.isDead = false;
            player.pos = this.findSafeSpawnPosition();
            player.angle = Math.random() * Math.PI * 2;
            player.trail = [];
            player.gapCounter = 0;
            player.turning = null;
            player.headIcon = headIcon;
            player.isBoosting = false;
            player.score = 0;
            player.isControlsSwapped = false;
            player.controlsSwappedUntil = 0;
            player.speedMultiplier = 1;
            player.speedEffectUntil = 0;
        } else {
            // Player doesn't exist, create new one
            this.addPlayer(id, nickname, color, headIcon);
        }
    }

    spawnFood(count: number) {
        const mealTypes = [
            'APPLE',
            'BURGER',
            'PIZZA',
            'SUSHI',
            'TACO',
            'DONUT',
            'SALAD',
            'RAMEN',
        ];

        for (let i = 0; i < count; i++) {
            let randomType = mealTypes[Math.floor(Math.random() * mealTypes.length)] || 'ETL_GRAPH';

            // Occasional special items, otherwise normal meals
            const roll = Math.random();
            if (roll < 0.16) {
                const specials = ['IMMORTALITY', 'BUG', 'SLOW', 'SPEED'];
                randomType = specials[Math.floor(Math.random() * specials.length)] || 'IMMORTALITY';
            }

            this.foods.push({
                id: Math.random().toString(36).substr(2, 9),
                type: randomType,
                pos: {
                    x: Math.random() * this.arenaSize.width,
                    y: Math.random() * this.arenaSize.height,
                },
            });
        }
        this.foodsDirty = true;
    }

    tick() {
        if (!this.isRunning) return;

        const ateEvents: { playerId: string; type: string }[] = [];

        // Constant food check
        if (this.foods.length < 70) {
            this.spawnFood(80 - this.foods.length);
        }

        const trailGrid = this.buildTrailGrid();

        this.players.forEach(p => {
            if (p.isDead) return;

            // Turn
            const turnSpeed = 0.1;
            if (p.turning === 'left') p.angle -= turnSpeed;
            if (p.turning === 'right') p.angle += turnSpeed;

            // Move
            const currentTime = Date.now();
            const isSpeedEffectActive = currentTime < p.speedEffectUntil;
            const isSlowed = isSpeedEffectActive && p.speedMultiplier < 1;
            const isFastEffect = isSpeedEffectActive && p.speedMultiplier > 1;
            const boostAllowed = !isSlowed && !isFastEffect;
            const speedBase = p.isBoosting && boostAllowed ? 12 : 3;
            const speedMultiplier = isSpeedEffectActive ? p.speedMultiplier : 1;
            const speed = speedBase * speedMultiplier;
            const nextX = p.pos.x + Math.cos(p.angle) * speed;
            const nextY = p.pos.y + Math.sin(p.angle) * speed;

            // Update effects status at start of tick
            let isImmortal = currentTime < p.immortalUntil;
            let isControlsSwapped = currentTime < p.controlsSwappedUntil;

            // Collision - Food (Check food FIRST so they can gain immortality before hitting walls/trails)
            let ateImmortality = false;
            const ateIndex = this.foods.findIndex(f => {
                const dx = nextX - f.pos.x;
                const dy = nextY - f.pos.y;
                return (dx * dx + dy * dy < 400); // 20px capture radius
            });

            if (ateIndex !== -1) {
                const food = this.foods[ateIndex];
                if (food) ateEvents.push({ playerId: p.id, type: food.type });
                if (food?.type === 'IMMORTALITY') {
                    p.immortalUntil = currentTime + 10000;
                    p.isImmortal = true;
                    isImmortal = true; // apply immediately for this tick
                    ateImmortality = true;
                    p.score += 10;
                    console.log(`Player ${p.nickname} (${p.id}) is now IMMORTAL!`);
                } else if (food?.type === 'BUG') {
                    p.controlsSwappedUntil = currentTime + 10000;
                    p.isControlsSwapped = true;
                    isControlsSwapped = true;
                    p.score = Math.max(0, p.score - 10);
                    console.log(`Player ${p.nickname} (${p.id}) has SWAPPED CONTROLS!`);
                } else if (food?.type === 'SLOW') {
                    p.speedMultiplier = 0.5;
                    p.speedEffectUntil = currentTime + 10000;
                    // No score change for SLOW
                    console.log(`Player ${p.nickname} (${p.id}) is SLOWED!`);
                } else if (food?.type === 'SPEED') {
                    p.speedMultiplier = 5.0;
                    p.speedEffectUntil = currentTime + 10000;
                    // No score change for SPEED
                    console.log(`Player ${p.nickname} (${p.id}) is MEGA FAST!`);
                } else {
                    p.score += 50;
                }
                this.foods.splice(ateIndex, 1);
                this.foodsDirty = true;
            }

            // Collision - Walls
            if (!ateImmortality && !isImmortal && (nextX < 0 || nextX > this.arenaSize.width || nextY < 0 || nextY > this.arenaSize.height)) {
                p.isDead = true;
                console.log(`Player ${p.nickname} DIED at wall.`);
                return;
            }

            // Collision - Trails (spatial hash)
            if (!ateImmortality && !isImmortal) {
                const hit = this.checkTrailCollision(p, nextX, nextY, trailGrid);
                if (hit) {
                    p.isDead = true;
                    if (hit.ownerId !== p.id) {
                        const other = this.players.get(hit.ownerId);
                        if (other) other.score += 10;
                        console.log(`Player ${p.nickname} DIED at trail of ${other?.nickname ?? 'unknown'}.`);
                    } else {
                        console.log(`Player ${p.nickname} DIED at own trail.`);
                    }
                }
            }

            if (p.isDead) return;

            // Gap Logic
            if (p.gapCounter > 0) {
                p.gapCounter--;
            } else {
                // Chance to start a gap (1% per tick)
                if (Math.random() < 0.01) {
                    p.gapCounter = 20; // Larger holes (20 ticks)
                } else {
                    p.trail.push({ ...p.pos });
                    if (p.trail.length > this.maxTrailPoints) {
                        p.trail.splice(0, p.trail.length - this.maxTrailPoints);
                    }
                }
            }

            // Clamp position if immortal and hitting walls (to keep them in arena)
            let clampedX = nextX;
            let clampedY = nextY;
            if (isImmortal) {
                clampedX = Math.max(0, Math.min(this.arenaSize.width, nextX));
                clampedY = Math.max(0, Math.min(this.arenaSize.height, nextY));
            }

            p.pos = { x: clampedX, y: clampedY };
            p.isImmortal = isImmortal;
            p.isControlsSwapped = isControlsSwapped;
        });

        this.lastAteEvents = ateEvents;
    }

    private buildTrailGrid() {
        const grid = new Map<string, { x: number; y: number; ownerId: string; index: number }[]>();
        const cellSize = this.trailCellSize;

        for (const p of this.players.values()) {
            const trail = p.trail;
            if (trail.length === 0) continue;

            for (let i = 0; i < trail.length; i++) {
                const pt = trail[i];
                if (!pt) continue;
                const cx = Math.floor(pt.x / cellSize);
                const cy = Math.floor(pt.y / cellSize);
                const key = `${cx},${cy}`;
                let bucket = grid.get(key);
                if (!bucket) {
                    bucket = [];
                    grid.set(key, bucket);
                }
                bucket.push({ x: pt.x, y: pt.y, ownerId: p.id, index: i });
            }
        }

        return grid;
    }

    private checkTrailCollision(
        player: Player,
        x: number,
        y: number,
        grid: Map<string, { x: number; y: number; ownerId: string; index: number }[]>
    ) {
        const cellSize = this.trailCellSize;
        const cx = Math.floor(x / cellSize);
        const cy = Math.floor(y / cellSize);
        const selfLimit = Math.max(0, player.trail.length - 15);

        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                const key = `${cx + dx},${cy + dy}`;
                const bucket = grid.get(key);
                if (!bucket) continue;

                for (const pt of bucket) {
                    if (pt.ownerId === player.id && pt.index >= selfLimit) continue;
                    const ddx = x - pt.x;
                    const ddy = y - pt.y;
                    if (ddx * ddx + ddy * ddy < this.trailCollisionRadiusSq) {
                        return pt;
                    }
                }
            }
        }

        return null;
    }

    private hasTrailCollisionAt(
        x: number,
        y: number,
        grid: Map<string, { x: number; y: number; ownerId: string; index: number }[]>,
        radiusSq: number
    ) {
        const cellSize = this.trailCellSize;
        const cx = Math.floor(x / cellSize);
        const cy = Math.floor(y / cellSize);

        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                const key = `${cx + dx},${cy + dy}`;
                const bucket = grid.get(key);
                if (!bucket) continue;

                for (const pt of bucket) {
                    const ddx = x - pt.x;
                    const ddy = y - pt.y;
                    if (ddx * ddx + ddy * ddy < radiusSq) {
                        return true;
                    }
                }
            }
        }

        return false;
    }

    private findSafeSpawnPosition() {
        const margin = 120;
        const attempts = 60;
        const minTrailDistSq = 900;
        const grid = this.buildTrailGrid();

        for (let i = 0; i < attempts; i++) {
            const x = margin + Math.random() * (this.arenaSize.width - margin * 2);
            const y = margin + Math.random() * (this.arenaSize.height - margin * 2);

            if (this.hasTrailCollisionAt(x, y, grid, minTrailDistSq)) continue;
            return { x, y };
        }

        // Fallback if no safe spot found quickly
        return {
            x: margin + Math.random() * (this.arenaSize.width - margin * 2),
            y: margin + Math.random() * (this.arenaSize.height - margin * 2)
        };
    }
}

// Singleton instance
export const game = new GameState();
