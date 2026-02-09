import { Server as SocketServer } from 'socket.io';
import type { NitroApp } from 'nitropack';
import { game } from '../utils/gameState';

export default defineNitroPlugin((nitroApp: NitroApp) => {
    const socketServer = new SocketServer({
        cors: {
            origin: '*',
        },
        // Keep socket.io under /api so Nuxt SSR doesn't try to render it
        path: '/api/socket.io',
    });

    // @ts-ignore
    nitroApp.hooks.hook('request', (event) => {
        // @ts-ignore
        if (!event.node.req.socket.server._socket_io_init) {
            // @ts-ignore
            socketServer.attach(event.node.req.socket.server);
            // @ts-ignore
            event.node.req.socket.server._socket_io_init = true;
            console.log('Socket.io attached to server');
        }
    });

    // Capacity check
    socketServer.use((socket, next) => {
        if (game.players.size >= game.maxPlayers) {
            return next(new Error('Server is full! Max 10 players allowed.'));
        }

        next();
    });

    socketServer.on('connection', (socket) => {
        console.log('Client connected:', socket.id);

        socket.on('join', (data: { nickname: string; color: string; headIcon?: string }) => {
            const success = game.addPlayer(socket.id, data.nickname, data.color, data.headIcon || 'default');

            if (!success) {
                socket.emit('full', { message: 'Server is full! Max 10 players allowed.' });
                return;
            }

            socket.emit('joined', { id: socket.id, arena: game.arenaSize });
            // Broadcast update
            socketServer.emit('update', {
                players: Array.from(game.players.values()),
                foods: game.foods
            });
        });

        socket.on('input', (data: { dir: 'left' | 'right' | null, boost: boolean }) => {
            const p = game.players.get(socket.id);
            if (p) {
                let dir = data.dir;
                if (p.isControlsSwapped) {
                    if (dir === 'left') dir = 'right';
                    else if (dir === 'right') dir = 'left';
                }
                p.turning = dir;
                p.isBoosting = data.boost;
            }
        });

        socket.on('respawn', (data: { nickname: string; color: string; headIcon?: string }) => {
            game.respawnPlayer(socket.id, data.nickname, data.color, data.headIcon || 'default');
            socketServer.emit('update', {
                players: Array.from(game.players.values()),
                foods: game.foods
            });
        });

        socket.on('disconnect', () => {
            game.removePlayer(socket.id);
            socketServer.emit('update', {
                players: Array.from(game.players.values()),
                foods: game.foods
            });
        });
    });

    // Game Loop
    let tickCount = 0;
    const broadcastEveryTicks = 2; // 15Hz broadcast (30 FPS sim)
    const trailEveryTicks = 5; // send trails every N ticks to reduce payload
    let lastFoodsBroadcast = 0;
    setInterval(() => {
        if (game.players.size > 0 && !game.isRunning) {
            game.isRunning = true;
            console.log("Game started");
        }

        if (game.isRunning) {
            game.tick();
            tickCount++;
            if (game.lastAteEvents.length > 0) {
                socketServer.emit('food:ate', { events: game.lastAteEvents });
            }
            if (tickCount % broadcastEveryTicks === 0) {
                const includeTrail = tickCount % trailEveryTicks === 0;
                const players = Array.from(game.players.values()).map(p => ({
                    id: p.id,
                    nickname: p.nickname,
                    color: p.color,
                    headIcon: p.headIcon,
                    angle: p.angle,
                    pos: p.pos,
                    trail: includeTrail ? p.trail : undefined,
                    isDead: p.isDead,
                    score: p.score,
                    gapCounter: p.gapCounter,
                    turning: p.turning,
                    isImmortal: p.isImmortal,
                    immortalUntil: p.immortalUntil,
                    isBoosting: p.isBoosting,
                    isControlsSwapped: p.isControlsSwapped,
                    controlsSwappedUntil: p.controlsSwappedUntil,
                    speedMultiplier: p.speedMultiplier,
                    speedEffectUntil: p.speedEffectUntil,
                }));
                socketServer.emit('tick', { players });
            }

            const now = Date.now();
            if (game.foodsDirty || now - lastFoodsBroadcast >= 1000) {
                lastFoodsBroadcast = now;
                game.foodsDirty = false;
                socketServer.emit('foods:update', { foods: game.foods });
            }
        }
    }, 1000 / 30); // 30 ticks per second
});
