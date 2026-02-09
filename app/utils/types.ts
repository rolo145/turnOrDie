export type Point = { x: number; y: number };

export type Player = {
    id: string;
    nickname: string;
    color: string;
    headIcon: string;
    angle: number;
    pos: Point;
    trail: Point[];
    isDead: boolean;
    score: number;
    gapCounter: number;
    turning: 'left' | 'right' | null;
    isImmortal: boolean;
    immortalUntil: number;
    isBoosting: boolean;
    isControlsSwapped: boolean;
    controlsSwappedUntil: number;
    speedMultiplier: number;
    speedEffectUntil: number;
};

export type Food = {
    id: string;
    type: string;
    pos: Point;
};

export type GameStateDTO = {
    players: Player[];
    foods: Food[];
};
