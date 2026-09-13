"use client";

import { useState, useEffect, useRef, useCallback } from "react";

const GRAVITY = 0.6;
const JUMP_FORCE = -12;
const STOMP_BOUNCE = -7;
const MOVE_SPEED = 4;
const GROUND_FRICTION = 0.8;
const PLAYER_WIDTH = 24;
const PLAYER_HEIGHT = 32;
const ENEMY_WIDTH = 26;
const ENEMY_HEIGHT = 24;
const VIEWPORT_WIDTH = 500;
const VIEWPORT_HEIGHT = 350;

type Platform = { x: number; y: number; width: number; height: number };
type Coin = { id: number; x: number; y: number; collected: boolean };
type Enemy = {
  id: number;
  x: number;
  y: number;
  minX: number;
  maxX: number;
  dir: 1 | -1;
  speed: number;
  alive: boolean;
};
type Level = {
  width: number;
  playerStart: { x: number; y: number };
  platforms: Platform[];
  coins: Coin[];
  enemies: Enemy[];
  flagX: number;
  flagGroundY: number;
};

const LEVELS: Level[] = [
  {
    width: 1650,
    playerStart: { x: 50, y: 250 },
    platforms: [
      { x: 0, y: 300, width: 300, height: 40 },
      { x: 350, y: 300, width: 200, height: 40 },
      { x: 420, y: 220, width: 100, height: 20 },
      { x: 600, y: 300, width: 250, height: 40 },
      { x: 700, y: 200, width: 120, height: 20 },
      { x: 900, y: 300, width: 300, height: 40 },
      { x: 1000, y: 220, width: 100, height: 20 },
      { x: 1250, y: 300, width: 400, height: 40 },
    ],
    coins: [
      { id: 1, x: 450, y: 180, collected: false },
      { id: 2, x: 730, y: 160, collected: false },
      { id: 3, x: 1030, y: 180, collected: false },
      { id: 4, x: 1400, y: 260, collected: false },
    ],
    enemies: [
      { id: 1, x: 650, y: 300 - ENEMY_HEIGHT, minX: 620, maxX: 800, dir: 1, speed: 1, alive: true },
      { id: 2, x: 1350, y: 300 - ENEMY_HEIGHT, minX: 1300, maxX: 1600, dir: 1, speed: 1.1, alive: true },
    ],
    flagX: 1580,
    flagGroundY: 300,
  },
  {
    width: 1850,
    playerStart: { x: 50, y: 250 },
    platforms: [
      { x: 0, y: 300, width: 250, height: 40 },
      { x: 320, y: 300, width: 150, height: 40 },
      { x: 520, y: 260, width: 100, height: 20 },
      { x: 680, y: 300, width: 200, height: 40 },
      { x: 940, y: 220, width: 120, height: 20 },
      { x: 1120, y: 300, width: 250, height: 40 },
      { x: 1420, y: 260, width: 100, height: 20 },
      { x: 1580, y: 300, width: 270, height: 40 },
    ],
    coins: [
      { id: 1, x: 570, y: 220, collected: false },
      { id: 2, x: 1000, y: 180, collected: false },
      { id: 3, x: 1470, y: 220, collected: false },
      { id: 4, x: 1750, y: 260, collected: false },
    ],
    enemies: [
      { id: 1, x: 730, y: 300 - ENEMY_HEIGHT, minX: 700, maxX: 850, dir: 1, speed: 1.2, alive: true },
      { id: 2, x: 1180, y: 300 - ENEMY_HEIGHT, minX: 1150, maxX: 1330, dir: -1, speed: 1.3, alive: true },
      { id: 3, x: 1650, y: 300 - ENEMY_HEIGHT, minX: 1610, maxX: 1800, dir: 1, speed: 1.3, alive: true },
    ],
    flagX: 1800,
    flagGroundY: 300,
  },
  {
    width: 2050,
    playerStart: { x: 50, y: 250 },
    platforms: [
      { x: 0, y: 300, width: 200, height: 40 },
      { x: 260, y: 300, width: 120, height: 40 },
      { x: 440, y: 240, width: 100, height: 20 },
      { x: 600, y: 300, width: 150, height: 40 },
      { x: 820, y: 200, width: 120, height: 20 },
      { x: 1000, y: 300, width: 150, height: 40 },
      { x: 1210, y: 260, width: 100, height: 20 },
      { x: 1370, y: 300, width: 180, height: 40 },
      { x: 1620, y: 220, width: 120, height: 20 },
      { x: 1800, y: 300, width: 250, height: 40 },
    ],
    coins: [
      { id: 1, x: 490, y: 200, collected: false },
      { id: 2, x: 870, y: 160, collected: false },
      { id: 3, x: 1260, y: 220, collected: false },
      { id: 4, x: 1670, y: 180, collected: false },
      { id: 5, x: 1950, y: 260, collected: false },
    ],
    enemies: [
      { id: 1, x: 630, y: 300 - ENEMY_HEIGHT, minX: 610, maxX: 720, dir: 1, speed: 1.4, alive: true },
      { id: 2, x: 1030, y: 300 - ENEMY_HEIGHT, minX: 1010, maxX: 1120, dir: -1, speed: 1.5, alive: true },
      { id: 3, x: 1400, y: 300 - ENEMY_HEIGHT, minX: 1390, maxX: 1520, dir: 1, speed: 1.5, alive: true },
      { id: 4, x: 1850, y: 300 - ENEMY_HEIGHT, minX: 1820, maxX: 2000, dir: -1, speed: 1.6, alive: true },
    ],
    flagX: 2000,
    flagGroundY: 300,
  },
];

export default function Home() {
  const [levelIndex, setLevelIndex] = useState(0);
  const [playerPos, setPlayerPos] = useState(LEVELS[0].playerStart);
  const [coins, setCoins] = useState<Coin[]>(LEVELS[0].coins);
  const [enemies, setEnemies] = useState<Enemy[]>(LEVELS[0].enemies);
  const [score, setScore] = useState(0);
  const [cameraX, setCameraX] = useState(0);
  const [isGameOver, setIsGameOver] = useState(false);
  const [hasWon, setHasWon] = useState(false);
  const [facing, setFacing] = useState<1 | -1>(1);

  const velocityRef = useRef({ x: 0, y: 0 });
  const positionRef = useRef(LEVELS[0].playerStart);
  const isOnGroundRef = useRef(false);
  const keysPressed = useRef<Set<string>>(new Set());
  const coinsRef = useRef<Coin[]>(LEVELS[0].coins);
  const enemiesRef = useRef<Enemy[]>(LEVELS[0].enemies);
  const levelIndexRef = useRef(0);
  const facingRef = useRef<1 | -1>(1);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysPressed.current.add(e.key);
      if (e.key === " " || e.key === "ArrowUp") e.preventDefault();
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current.delete(e.key);
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  const checkPlatformCollision = useCallback(
    (x: number, y: number, vy: number, platforms: Platform[]) => {
      const playerRect = { left: x, right: x + PLAYER_WIDTH, top: y, bottom: y + PLAYER_HEIGHT };
      let newY = y;
      let newVy = vy;
      let onGround = false;

      for (const platform of platforms) {
        const platRect = {
          left: platform.x,
          right: platform.x + platform.width,
          top: platform.y,
          bottom: platform.y + platform.height,
        };
        const overlapsX = playerRect.right > platRect.left && playerRect.left < platRect.right;
        const overlapsY = playerRect.bottom > platRect.top && playerRect.top < platRect.bottom;

        if (overlapsX && overlapsY) {
          if (vy >= 0 && playerRect.bottom - vy <= platRect.top + 1) {
            newY = platRect.top - PLAYER_HEIGHT;
            newVy = 0;
            onGround = true;
          }
        }
      }
      return { y: newY, vy: newVy, onGround };
    },
    []
  );

  const loadLevel = (index: number) => {
    const level = LEVELS[index];
    levelIndexRef.current = index;
    positionRef.current = { ...level.playerStart };
    velocityRef.current = { x: 0, y: 0 };
    isOnGroundRef.current = false;
    coinsRef.current = level.coins.map((c) => ({ ...c, collected: false }));
    enemiesRef.current = level.enemies.map((e) => ({ ...e, alive: true }));
    setLevelIndex(index);
    setPlayerPos(level.playerStart);
    setCoins(coinsRef.current);
    setEnemies(enemiesRef.current);
    setCameraX(0);
  };

  useEffect(() => {
    if (isGameOver || hasWon) return;

    const loop = setInterval(() => {
      const level = LEVELS[levelIndexRef.current];
      const vel = velocityRef.current;
      const pos = positionRef.current;
      const prevBottom = pos.y + PLAYER_HEIGHT;

      if (keysPressed.current.has("ArrowLeft")) {
        vel.x = -MOVE_SPEED;
        facingRef.current = -1;
        setFacing(-1);
      } else if (keysPressed.current.has("ArrowRight")) {
        vel.x = MOVE_SPEED;
        facingRef.current = 1;
        setFacing(1);
      } else {
        vel.x *= GROUND_FRICTION;
      }

      if (
        (keysPressed.current.has("ArrowUp") || keysPressed.current.has(" ")) &&
        isOnGroundRef.current
      ) {
        vel.y = JUMP_FORCE;
        isOnGroundRef.current = false;
      }

      vel.y += GRAVITY;

      let newX = pos.x + vel.x;
      newX = Math.max(0, Math.min(level.width - PLAYER_WIDTH, newX));

      const newYRaw = pos.y + vel.y;
      const collisionResult = checkPlatformCollision(newX, newYRaw, vel.y, level.platforms);

      positionRef.current = { x: newX, y: collisionResult.y };
      velocityRef.current.y = collisionResult.vy;
      isOnGroundRef.current = collisionResult.onGround;

      if (collisionResult.y > VIEWPORT_HEIGHT + 100) {
        setIsGameOver(true);
        return;
      }

      let died = false;
      let bounced = false;
      let scoreGained = 0;

      const updatedEnemies = enemiesRef.current.map((enemy) => {
        if (!enemy.alive) return enemy;

        let newEnemyX = enemy.x + enemy.dir * enemy.speed;
        let newDir = enemy.dir;
        if (newEnemyX <= enemy.minX || newEnemyX >= enemy.maxX) {
          newDir = enemy.dir === 1 ? -1 : 1;
          newEnemyX = Math.max(enemy.minX, Math.min(enemy.maxX, newEnemyX));
        }

        const playerRect = {
          left: positionRef.current.x,
          right: positionRef.current.x + PLAYER_WIDTH,
          top: positionRef.current.y,
          bottom: positionRef.current.y + PLAYER_HEIGHT,
        };
        const enemyRect = {
          left: newEnemyX,
          right: newEnemyX + ENEMY_WIDTH,
          top: enemy.y,
          bottom: enemy.y + ENEMY_HEIGHT,
        };

        const overlapsX = playerRect.right > enemyRect.left && playerRect.left < enemyRect.right;
        const overlapsY = playerRect.bottom > enemyRect.top && playerRect.top < enemyRect.bottom;

        if (overlapsX && overlapsY) {
          if (velocityRef.current.y >= 0 && prevBottom <= enemyRect.top + 8) {
            scoreGained += 20;
            bounced = true;
            return { ...enemy, x: newEnemyX, dir: newDir, alive: false };
          }
          died = true;
        }

        return { ...enemy, x: newEnemyX, dir: newDir };
      });

      enemiesRef.current = updatedEnemies;
      setEnemies(updatedEnemies);

      if (bounced) {
        velocityRef.current.y = STOMP_BOUNCE;
      }

      if (died) {
        setIsGameOver(true);
        return;
      }

      setPlayerPos({ ...positionRef.current });

      const targetCameraX = positionRef.current.x - VIEWPORT_WIDTH / 2;
      const clampedCameraX = Math.max(0, Math.min(level.width - VIEWPORT_WIDTH, targetCameraX));
      setCameraX(clampedCameraX);

      const updatedCoins = coinsRef.current.map((coin) => {
        if (coin.collected) return coin;
        const dx = Math.abs(positionRef.current.x + PLAYER_WIDTH / 2 - coin.x);
        const dy = Math.abs(positionRef.current.y + PLAYER_HEIGHT / 2 - coin.y);
        if (dx < 20 && dy < 20) {
          scoreGained += 10;
          return { ...coin, collected: true };
        }
        return coin;
      });

      if (scoreGained > 0) {
        coinsRef.current = updatedCoins;
        setCoins(updatedCoins);
        setScore((s) => s + scoreGained);
      }

      if (positionRef.current.x + PLAYER_WIDTH >= level.flagX) {
        if (levelIndexRef.current >= LEVELS.length - 1) {
          setHasWon(true);
        } else {
          loadLevel(levelIndexRef.current + 1);
        }
      }
    }, 16);

    return () => clearInterval(loop);
  }, [isGameOver, hasWon, checkPlatformCollision]);

  const handleRestart = () => {
    setScore(0);
    setIsGameOver(false);
    setHasWon(false);
    loadLevel(0);
  };

  const level = LEVELS[levelIndex];

  return (
    <main
      className="min-h-screen bg-black flex flex-col items-center justify-center gap-4"
      style={{ fontFamily: "'Press Start 2P', monospace" }}
    >
      <div className="flex items-center gap-6">
        <p className="text-[#fff1e8] text-sm">SCORE {String(score).padStart(4, "0")}</p>
        <p className="text-[#29adff] text-xs">
          NIVEAU {levelIndex + 1}/{LEVELS.length}
        </p>
      </div>

      {/* Cartouche façon PICO-8, cohérent avec le Snake */}
      <div className="bg-[#ff004d] p-3 rounded-sm">
        <div className="flex justify-between px-1 mb-2">
          <p className="text-[#fff1e8] text-[8px]">PICO-8</p>
          <p className="text-[#fff1e8] text-[8px]">WWW.PICO-8.COM</p>
        </div>

        <div
          className="relative overflow-hidden bg-black"
          style={{ width: VIEWPORT_WIDTH, height: VIEWPORT_HEIGHT }}
        >
          {/* Soleil fixe, ne défile pas avec le monde */}
          <div className="absolute w-8 h-8 bg-[#ffec27] rounded-full" style={{ left: 30, top: 25 }} />

          {/* Monde de jeu */}
          <div className="absolute inset-0" style={{ transform: `translateX(${-cameraX}px)` }}>
            {level.platforms.map((platform, i) => (
              <div key={i} className="absolute" style={{ left: platform.x, top: platform.y, width: platform.width, height: platform.height }}>
                {/* Fine bande d'herbe verte sur le bord supérieur, comme la référence */}
                <div className="absolute -top-1.5 left-0 w-full h-1.5 bg-[#00e436]" />
                {/* Sol/plateforme : damier marron/bordeaux, comme la référence */}
                <div
                  className="w-full h-full"
                  style={{
                    backgroundColor: "#ab5236",
                    backgroundImage:
                      "repeating-conic-gradient(#7e2553 0% 25%, #ab5236 0% 50%)",
                    backgroundSize: "8px 8px",
                  }}
                />
              </div>
            ))}

            {/* Drapeau d'arrivée */}
            <div className="absolute" style={{ left: level.flagX, top: level.flagGroundY - 140 }}>
              <div className="w-1 h-[140px] bg-[#c2c3c7] mx-auto" />
              <div
                className="absolute top-0 left-1 w-0 h-0"
                style={{
                  borderTop: "10px solid transparent",
                  borderBottom: "10px solid transparent",
                  borderLeft: "18px solid #ffec27",
                }}
              />
            </div>

            {coins.map((coin) =>
              !coin.collected ? (
                <div
                  key={coin.id}
                  className="absolute w-3.5 h-3.5 bg-[#ffec27] rounded-full animate-pulse"
                  style={{ left: coin.x - 7, top: coin.y - 7 }}
                />
              ) : null
            )}

            {enemies.map(
              (enemy) =>
                enemy.alive && (
                  <div
                    key={enemy.id}
                    className="absolute"
                    style={{ left: enemy.x, top: enemy.y, width: ENEMY_WIDTH, height: ENEMY_HEIGHT }}
                  >
                    {/* Capuchon rouge façon champignon */}
                    <div className="w-full h-2/5 bg-[#ff004d] rounded-t-full" />
                    <div className="w-full h-1/5 bg-[#fff1e8]" />
                    {/* Corps blanc */}
                    <div className="w-full h-2/5 bg-[#fff1e8] flex justify-center gap-1 pt-0.5">
                      <div className="w-1 h-1 bg-black rounded-full" />
                      <div className="w-1 h-1 bg-black rounded-full" />
                    </div>
                  </div>
                )
            )}

            {/* Joueur, palette PICO-8 */}
            <div
              className="absolute"
              style={{
                width: PLAYER_WIDTH,
                height: PLAYER_HEIGHT,
                left: playerPos.x,
                top: playerPos.y,
                transform: facing === -1 ? "scaleX(-1)" : "none",
              }}
            >
              <div className="absolute -top-1.5 left-0 w-full h-2 bg-[#ff004d]" />
              <div className="w-full h-2/5 bg-[#ff004d]" />
              <div className="w-full h-1/5 bg-[#ffccaa]" />
              <div className="w-full h-2/5 bg-[#29adff]" />
            </div>
          </div>

          {isGameOver && (
            <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center gap-2">
              <p className="text-[#ff004d] text-sm">GAME OVER</p>
              <p className="text-[#fff1e8] text-[10px]">SCORE {score}</p>
              <button
                onClick={handleRestart}
                className="px-3 py-2 bg-[#ffec27] text-black text-[10px] hover:bg-[#fff1e8] transition-colors mt-2"
              >
                REJOUER
              </button>
            </div>
          )}

          {hasWon && (
            <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center gap-2">
              <p className="text-[#00e436] text-sm">JEU TERMINÉ !</p>
              <p className="text-[#fff1e8] text-[10px]">SCORE {score}</p>
              <button
                onClick={handleRestart}
                className="px-3 py-2 bg-[#ffec27] text-black text-[10px] hover:bg-[#fff1e8] transition-colors mt-2"
              >
                REJOUER
              </button>
            </div>
          )}
        </div>
      </div>

      <p className="text-[#fff1e8]/50 text-[8px]">← → AVANCER · ESPACE SAUTER · ÉCRASE LES ENNEMIS</p>
    </main>
  );
}