import { audio, type Song } from "../engine/audio";
import { assetsReady, type Images } from "../engine/assets";
import { Loop, approach, clamp, lerp, rand, type Game, type GameHooks } from "../engine/core";
import { Fx } from "../engine/fx";
import { Input } from "../engine/input";
import { Stage } from "../engine/stage";
import { C, fish, groundShadow, heart, moonCoin, sprite, star, text, tinted, toonCircle, toonEllipse, toonRect, yarnBall } from "../engine/toon";
import { LEVELS, type Theme } from "./levels";

const W = 960;
const H = 540;
const TS = 48;
const ROWS = 11;
const OY = H - ROWS * TS; // 12

const GRAV = 2400;
const JUMP = 830;
const RUN = 310;
const ACC = 2300;
const AIR_ACC = 1500;
const FRICTION = 2600;
const MAX_FALL = 900;
const GLIDE_FALL = 135;
const SPRING = 1280;

const SPRITES = ["hero-moustache", "hero-brutus", "hero-turbo", "hero-coco", "hero-aspirateur", "cat-moustache", "dog-dizzy"];

type Body = { x: number; y: number; w: number; h: number; vx: number; vy: number; ground: boolean };
type EnemyKind = "dog" | "hamster" | "parrot";
type Enemy = Body & { kind: EnemyKind; dir: number; dead: number; alive: boolean; baseX: number; baseY: number; t: number; squash: number };
type Item = { x: number; y: number; kind: "coin" | "yarn" | "fish"; vy: number; t: number; taken: boolean; popped?: boolean };
type Yarn = Body & { life: number; spin: number };
type Bump = { x: number; y: number; t: number };

type Boss = Body & {
  state: "wait" | "walk" | "suck" | "charge" | "stunned" | "hurt" | "dead";
  st: number;
  hp: number;
  dir: number;
};

const SONGS: Record<Theme, Song> = {
  jardin: {
    bpm: 128,
    lead: `G4 . C5 . E5 . G5 - E5 . C5 . D5 - . . F4 . A4 . C5 . F5 - C5 . A4 . B4 - . .
           G4 . C5 . E5 . G5 - A5 . G5 . E5 . C5 . D5 . E5 . D5 . C5 . G4 . C5 - - - . .`,
    bass: `C3 . G2 . C3 . G2 . C3 . G2 . G2 . B2 . F2 . C3 . F2 . C3 . G2 . D3 . G2 . B2 .
           C3 . G2 . C3 . G2 . A2 . E3 . A2 . E3 . F2 . C3 . G2 . D3 . C3 . G2 . C3 . . .`,
    drums: "k.h.s.h.k.k.s.h.",
  },
  cuisine: {
    bpm: 140,
    lead: `E5 . E5 . D5 . C5 . D5 . E5 - G5 . . . A5 . G5 . E5 . C5 . D5 - - - . . . .
           E5 . G5 . A5 . G5 . E5 . D5 . C5 . A4 . C5 . D5 . E5 . D5 . C5 - - - . . . .`,
    bass: `A2 . A3 . A2 . A3 . F2 . F3 . F2 . F3 . C3 . C4 . C3 . C4 . G2 . G3 . G2 . G3 .
           A2 . A3 . A2 . A3 . F2 . F3 . F2 . F3 . G2 . G3 . G2 . G3 . C3 . G2 . C3 . . .`,
    drums: "k.hhs.h.k.hhs.hs",
    leadWave: "triangle",
  },
  toits: {
    bpm: 112,
    lead: `A4 . C5 . E5 - D5 . C5 . B4 . A4 - . . G4 . B4 . D5 - C5 . B4 . A4 . G4 - . .
           A4 . C5 . E5 - G5 . F5 . E5 . D5 - C5 . B4 . C5 . D5 . E5 - - - - . . . . . .`,
    bass: `A2 . . . E3 . . . F2 . . . C3 . . . G2 . . . D3 . . . E2 . . . B2 . . .
           A2 . . . E3 . . . F2 . . . C3 . . . G2 . . . G2 . . . A2 . . . E2 . . .`,
    drums: "k...s...k.k.s...",
    leadWave: "triangle",
  },
  repaire: {
    bpm: 150,
    lead: `E4 . E4 . G4 . E4 . A4 . G4 . E4 . D4 . E4 . E4 . G4 . E4 . B4 . A4 . G4 . A4 .
           C5 . B4 . A4 . G4 . A4 . G4 . E4 . D4 . E4 . G4 . A4 . B4 . E5 - - - . . . .`,
    bass: `E2 . E2 . E3 . E2 . E2 . E3 . E2 . D3 . E2 . E2 . E3 . E2 . E2 . E3 . G2 . A2 .
           C3 . C3 . C3 . C3 . D3 . D3 . D3 . D3 . E2 . E2 . E3 . E2 . E2 . E3 . E2 . . `,
    drums: "k.hsk.hsk.hsk.ss",
    bassWave: "sawtooth",
  },
};

const isSolid = (ch: string) => "#BXU?PHT".includes(ch);

class PlatformGame implements Game {
  private stage: Stage;
  private input: Input;
  private loop: Loop;
  private fx = new Fx();
  private mode: "idle" | "intro" | "play" | "dead" | "clear" | "over" | "won" = "idle";
  private modeT = 0;
  private t = 0;
  private levelIdx = 0;
  private grid: string[][] = [];
  private cols = 0;
  private theme: Theme = "jardin";
  private signs: { x: number; y: number; text: string }[] = [];
  private items: Item[] = [];
  private enemies: Enemy[] = [];
  private yarns: Yarn[] = [];
  private bumps: Bump[] = [];
  private checkpoints: { x: number; y: number; on: boolean }[] = [];
  private goal: { x: number; y: number } | null = null;
  private boss: Boss | null = null;
  private bossStarted = false;
  private spawnPt = { x: 0, y: 0 };
  private respawn: { x: number; y: number } | null = null;
  private p: Body = { x: 0, y: 0, w: 30, h: 58, vx: 0, vy: 0, ground: false };
  private face = 1;
  private coyote = 0;
  private buffer = 0;
  private jumping = false;
  private gliding = false;
  private landSquash = 0;
  private invuln = 0;
  private hearts = 3;
  private lives = 3;
  private coins = 0;
  private score = 0;
  private hasYarn = false;
  private stompChain = 0;
  private camX = 0;
  private camY = 0;
  private flashImgs: Record<string, HTMLCanvasElement> = {};

  constructor(
    canvas: HTMLCanvasElement,
    private hooks: GameHooks,
    private img: Images,
  ) {
    this.stage = new Stage(canvas, W, H);
    this.input = new Input(this.stage);
    this.input.buttons = [
      { id: "left", x: 80, y: H - 78, r: 46, label: "◀" },
      { id: "right", x: 196, y: H - 78, r: 46, label: "▶" },
      { id: "fire", x: W - 206, y: H - 70, r: 40, label: "B" },
      { id: "action", x: W - 88, y: H - 104, r: 52, label: "A" },
    ];
    this.flashImgs["hero-aspirateur"] = tinted(img["hero-aspirateur"], "#ffffff", 0.7);
    this.flashImgs["hero-moustache"] = tinted(img["hero-moustache"], "#ffffff", 0.6);
    this.loop = new Loop(
      (dt) => this.update(dt),
      () => this.render(),
    );
    this.loadLevel(0);
    this.loop.start();
  }

  start() {
    this.score = 0;
    this.coins = 0;
    this.lives = 3;
    this.hearts = 3;
    this.hasYarn = false;
    this.respawn = null;
    this.loadLevel(0);
    this.mode = "intro";
    this.modeT = 0;
    this.input.reset();
  }

  idle() {
    this.respawn = null;
    this.loadLevel(0);
    this.mode = "idle";
    audio.music(null);
  }

  setPaused(p: boolean) {
    this.loop.paused = p && this.mode !== "idle";
    if (this.mode === "play") audio.music(p ? null : SONGS[this.theme]);
  }

  destroy() {
    this.loop.stop();
    this.input.destroy();
    this.stage.destroy();
  }

  // ---------- niveau ----------

  private loadLevel(i: number) {
    this.levelIdx = i;
    const def = LEVELS[i];
    this.theme = def.theme;
    this.grid = def.rows.map((r) => [...r]);
    this.cols = this.grid[0].length;
    this.items = [];
    this.enemies = [];
    this.yarns = [];
    this.bumps = [];
    this.signs = [];
    this.checkpoints = [];
    this.goal = null;
    this.boss = null;
    this.bossStarted = false;
    let signIdx = 0;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < this.cols; x++) {
        const ch = this.grid[y][x];
        const px = x * TS;
        const py = y * TS + OY;
        let clear = true;
        switch (ch) {
          case "@":
            this.spawnPt = { x: px + TS / 2, y: py + TS };
            break;
          case "o":
            this.items.push({ x: px + TS / 2, y: py + TS / 2, kind: "coin", vy: 0, t: rand(0, 6), taken: false });
            break;
          case "g":
          case "h":
          case "c": {
            const kind: EnemyKind = ch === "g" ? "dog" : ch === "h" ? "hamster" : "parrot";
            const w = kind === "dog" ? 40 : 42;
            const h = kind === "dog" ? 50 : 42;
            this.enemies.push({ x: px + TS / 2 - w / 2, y: py + TS - h, w, h, vx: 0, vy: 0, ground: false, kind, dir: -1, dead: 0, alive: true, baseX: px, baseY: py + TS - h, t: rand(0, 6), squash: 0 });
            break;
          }
          case "K":
            this.checkpoints.push({ x: px + TS / 2, y: py + TS, on: false });
            break;
          case "F":
            this.goal = { x: px + TS / 2, y: py + TS };
            break;
          case "i":
            this.signs.push({ x: px + TS / 2, y: py + TS, text: def.signs[signIdx++] ?? "" });
            break;
          case "V":
            this.boss = { x: px - 40, y: py + TS - 170, w: 110, h: 170, vx: 0, vy: 0, ground: true, state: "wait", st: 0, hp: 3, dir: -1 };
            break;
          default:
            clear = false;
        }
        if (clear) this.grid[y][x] = " ";
      }
    }
    this.spawnPlayer();
  }

  private spawnPlayer() {
    const s = this.respawn ?? this.spawnPt;
    this.p = { x: s.x - 15, y: s.y - 58, w: 30, h: 58, vx: 0, vy: 0, ground: false };
    this.face = 1;
    this.hearts = 3;
    this.invuln = 1;
    this.gliding = false;
    this.camX = clamp(this.p.x - W * 0.35, 0, this.cols * TS - W);
    this.camY = 0;
  }

  private tile(tx: number, ty: number) {
    if (tx < 0 || tx >= this.cols) return "X";
    if (ty < 0) return " ";
    if (ty >= ROWS) return " ";
    return this.grid[ty][tx];
  }

  // ---------- physique ----------

  /** Déplace un corps avec collisions. Retourne {wall, head, land}. */
  private moveBody(b: Body, dt: number, oneWay = true) {
    const res = { wall: false, head: -1, headX: 0, land: false, spring: false };
    // X
    b.x += b.vx * dt;
    let ty0 = Math.floor((b.y - OY + 2) / TS);
    let ty1 = Math.floor((b.y - OY + b.h - 2) / TS);
    if (b.vx > 0) {
      const tx = Math.floor((b.x + b.w) / TS);
      for (let ty = ty0; ty <= ty1; ty++)
        if (isSolid(this.tile(tx, ty))) {
          b.x = tx * TS - b.w - 0.01;
          b.vx = 0;
          res.wall = true;
          break;
        }
    } else if (b.vx < 0) {
      const tx = Math.floor(b.x / TS);
      for (let ty = ty0; ty <= ty1; ty++)
        if (isSolid(this.tile(tx, ty))) {
          b.x = (tx + 1) * TS + 0.01;
          b.vx = 0;
          res.wall = true;
          break;
        }
    }
    // Y
    const prevBottom = b.y + b.h;
    b.y += b.vy * dt;
    b.ground = false;
    const tx0 = Math.floor((b.x + 2) / TS);
    const tx1 = Math.floor((b.x + b.w - 2) / TS);
    if (b.vy >= 0) {
      ty1 = Math.floor((b.y - OY + b.h) / TS);
      for (let tx = tx0; tx <= tx1; tx++) {
        const ch = this.tile(tx, ty1);
        const top = ty1 * TS + OY;
        if (isSolid(ch) || (oneWay && ch === "=" && prevBottom <= top + 1)) {
          b.y = top - b.h;
          if (ch === "T") res.spring = true;
          b.vy = 0;
          b.ground = true;
          res.land = true;
          break;
        }
      }
    } else {
      ty0 = Math.floor((b.y - OY) / TS);
      // on frappe le bloc le plus proche du centre en premier
      const order = [Math.floor((b.x + b.w / 2) / TS), tx0, tx1];
      for (const tx of order) {
        if (isSolid(this.tile(tx, ty0))) {
          b.y = (ty0 + 1) * TS + OY + 0.01;
          b.vy = 0;
          res.head = ty0;
          res.headX = tx;
          break;
        }
      }
    }
    return res;
  }

  private overlap(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  private hitBlock(tx: number, ty: number) {
    const ch = this.tile(tx, ty);
    const cx = tx * TS + TS / 2;
    const cy = ty * TS + OY;
    // un ennemi posé sur le bloc est éjecté
    for (const e of this.enemies) {
      if (e.alive && Math.abs(e.x + e.w / 2 - cx) < TS * 0.8 && Math.abs(e.y + e.h - cy) < 6) this.killEnemy(e, true);
    }
    if (ch === "?" || ch === "P" || ch === "H") {
      this.grid[ty][tx] = "U";
      this.bumps.push({ x: tx, y: ty, t: 0 });
      if (ch === "?") {
        this.addCoin(cx, cy - 10, true);
      } else {
        this.items.push({ x: cx, y: cy - TS / 2, kind: ch === "P" ? "yarn" : "fish", vy: -260, t: 0, taken: false, popped: true });
        audio.play("power");
      }
      audio.play("bump");
    } else if (ch === "B") {
      this.grid[ty][tx] = " ";
      this.addScore(10);
      this.fx.burst(cx, cy + TS / 2, 10, this.brickColors(), { speed: 300, size: 7, g: 1400, up: 300, life: 1 });
      audio.play("explode", 1.6);
      this.fx.shake(3);
    } else {
      audio.play("bump");
      this.bumps.push({ x: tx, y: ty, t: 0 });
    }
  }

  private addScore(n: number) {
    if (this.mode === "play" || this.mode === "clear") this.score += n;
  }

  private addCoin(x: number, y: number, fromBlock = false) {
    this.coins++;
    this.addScore(50);
    audio.play("coin");
    if (fromBlock) this.fx.parts.push({ x, y, vx: 0, vy: -520, g: 1500, life: 0, max: 0.55, size: 14, color: C.gold, kind: "star", rot: 0, vr: 12 });
    else this.fx.burst(x, y, 6, [C.gold, C.goldLight], { speed: 140, size: 4, life: 0.4 });
    if (this.coins % 100 === 0) {
      this.lives++;
      audio.play("extra");
      this.fx.text(this.p.x, this.p.y - 30, "Vie +1 !", "#7dff8a", 28);
    }
  }

  private killEnemy(e: Enemy, knocked = false) {
    e.alive = false;
    e.dead = 0;
    e.vy = knocked ? -560 : 0;
    e.vx = knocked ? rand(-120, 120) : 0;
    e.squash = knocked ? 0 : 1;
    const pts = knocked ? 200 : 100 * Math.pow(2, Math.min(this.stompChain, 4));
    this.addScore(pts);
    this.fx.text(e.x + e.w / 2, e.y - 10, String(pts), "#fff", 22);
    this.fx.stars(e.x + e.w / 2, e.y + 10, 6);
    if (e.kind === "dog") audio.play("bark", 1.4);
    audio.play("stomp");
  }

  private hurt(knockFrom: number) {
    if (this.invuln > 0 || this.mode !== "play") return;
    this.hearts--;
    this.hasYarn = false;
    this.invuln = 1.6;
    this.p.vy = -420;
    this.p.vx = Math.sign(this.p.x - knockFrom || 1) * 260;
    this.fx.shake(10);
    this.fx.flash("#ff4060", 0.35);
    audio.play("hit");
    audio.play("meow", 0.8);
    if (this.hearts <= 0) this.die();
  }

  private die() {
    if (this.mode !== "play") return;
    this.mode = "dead";
    this.modeT = 0;
    this.p.vy = -700;
    this.p.vx = 0;
    audio.music(null);
    audio.play("lose");
  }

  // ---------- mise à jour ----------

  private update(dt: number) {
    this.t += dt;
    this.modeT += dt;
    this.fx.update(dt);
    this.bumps = this.bumps.filter((b) => (b.t += dt) < 0.2);

    switch (this.mode) {
      case "idle":
        this.camX = (Math.sin(this.t * 0.12) * 0.5 + 0.5) * Math.min(1600, this.cols * TS - W);
        this.updateEnemies(dt);
        this.input.endStep();
        return;
      case "intro":
        if (this.modeT > 1.6) {
          this.mode = "play";
          this.modeT = 0;
          audio.music(SONGS[this.theme]);
        }
        this.updateCamera(dt);
        this.input.endStep();
        return;
      case "dead":
        this.p.vy += GRAV * dt;
        this.p.y += this.p.vy * dt;
        if (this.modeT > 2.2) {
          this.lives--;
          if (this.lives <= 0) {
            this.mode = "over";
            this.hooks.gameOver({ score: this.score, title: "Moustache abattu !", detail: `${LEVELS[this.levelIdx].name} · ${this.coins} médaillons` });
          } else {
            this.loadLevel(this.levelIdx);
            this.mode = "intro";
            this.modeT = 0;
          }
        }
        this.input.endStep();
        return;
      case "clear":
        this.updateClear(dt);
        this.input.endStep();
        return;
      case "over":
      case "won":
        this.input.endStep();
        return;
    }

    this.updatePlayer(dt);
    this.updateEnemies(dt);
    this.updateYarns(dt);
    this.updateItems(dt);
    if (this.boss) this.updateBoss(dt);
    this.updateCamera(dt);
    this.input.endStep();
  }

  private updatePlayer(dt: number) {
    const p = this.p;
    const inp = this.input;
    this.invuln = Math.max(0, this.invuln - dt);
    this.landSquash = Math.max(0, this.landSquash - dt * 5);
    let dir = 0;
    if (inp.down("left")) dir -= 1;
    if (inp.down("right")) dir += 1;
    if (dir) this.face = dir;
    const acc = p.ground ? ACC : AIR_ACC;
    if (dir) p.vx = approach(p.vx, dir * RUN, acc * dt);
    else if (p.ground) p.vx = approach(p.vx, 0, FRICTION * dt);
    else p.vx = approach(p.vx, 0, 500 * dt);

    // saut : tampon + temps de grâce après une corniche
    if (inp.pressed("action") || inp.pressed("up")) this.buffer = 0.13;
    this.buffer = Math.max(0, this.buffer - dt);
    this.coyote = p.ground ? 0.1 : Math.max(0, this.coyote - dt);
    const jumpHeld = inp.down("action") || inp.down("up");
    if (this.buffer > 0 && this.coyote > 0) {
      p.vy = -JUMP;
      this.buffer = 0;
      this.coyote = 0;
      this.jumping = true;
      p.ground = false;
      audio.play("jump");
      this.fx.puff(p.x + p.w / 2, p.y + p.h, 4);
    }
    if (this.jumping && !jumpHeld && p.vy < -260) p.vy = -260; // saut court si on relâche
    if (p.vy >= 0) this.jumping = false;

    p.vy += GRAV * dt;
    const wasGliding = this.gliding;
    this.gliding = !p.ground && jumpHeld && p.vy > 0;
    if (this.gliding) p.vy = Math.min(p.vy, GLIDE_FALL);
    if (this.gliding && !wasGliding) audio.play("glide");
    p.vy = Math.min(p.vy, MAX_FALL);

    const wasGround = p.ground;
    const fallSpeed = p.vy;
    const res = this.moveBody(p, dt);
    if (res.head >= 0) this.hitBlock(res.headX, res.head);
    if (res.land && !wasGround) {
      this.landSquash = Math.min(1, fallSpeed / 900);
      this.stompChain = 0;
      if (fallSpeed > 500) this.fx.puff(p.x + p.w / 2, p.y + p.h, 5);
    }
    if (res.spring) {
      p.vy = -SPRING;
      p.ground = false;
      this.jumping = false;
      audio.play("jump", 1.5);
      this.bumps.push({ x: Math.floor((p.x + p.w / 2) / TS), y: Math.floor((p.y + p.h + 4 - OY) / TS), t: 0 });
    }
    p.x = clamp(p.x, 0, this.cols * TS - p.w);

    // piquants
    const feet = Math.floor((p.y + p.h - 4 - OY) / TS);
    for (const tx of [Math.floor((p.x + 6) / TS), Math.floor((p.x + p.w - 6) / TS)]) {
      if (this.tile(tx, feet) === "S") this.hurt(tx * TS + TS / 2);
    }
    // chute dans un trou
    if (p.y > H + 40) {
      this.hearts = 0;
      this.die();
      return;
    }

    // pelote
    if ((inp.pressed("fire")) && this.hasYarn && this.yarns.length < 2) {
      this.yarns.push({ x: p.x + p.w / 2 - 12 + this.face * 16, y: p.y + 14, w: 24, h: 24, vx: this.face * 480, vy: -120, ground: false, life: 2.6, spin: 0 });
      audio.play("shoot");
    }

    // points de contrôle
    for (const c of this.checkpoints) {
      if (!c.on && Math.abs(p.x + p.w / 2 - c.x) < 30 && Math.abs(p.y + p.h - c.y) < 60) {
        c.on = true;
        this.respawn = { x: c.x, y: c.y };
        audio.play("power");
        this.fx.stars(c.x, c.y - 70, 10);
        this.fx.text(c.x, c.y - 100, "Point de contrôle !", "#7dff8a", 24);
      }
    }

    // arrivée
    if (this.goal && Math.abs(p.x + p.w / 2 - this.goal.x) < 40 && p.y + p.h > this.goal.y - 80) {
      this.mode = "clear";
      this.modeT = 0;
      audio.music(null);
      audio.play("win");
      audio.play("meow", 1.2);
      this.fx.stars(this.goal.x, this.goal.y - 40, 20);
    }

    // déclenchement du boss
    if (this.boss && !this.bossStarted && p.x > 48 * TS) {
      this.bossStarted = true;
      for (let y = 6; y <= 8; y++) this.grid[y][46] = "X";
      this.boss.state = "walk";
      this.boss.st = 0;
      this.fx.shake(10);
      audio.play("vacuum");
      this.fx.text(56 * TS, 3 * TS, "L'Aspirateur !", "#ff8080", 40);
    }
  }

  private updateEnemies(dt: number) {
    const p = this.p;
    for (const e of this.enemies) {
      e.t += dt;
      if (!e.alive) {
        e.dead += dt;
        if (e.squash === 0) {
          e.vy += GRAV * dt;
          e.y += e.vy * dt;
          e.x += e.vx * dt;
        }
        continue;
      }
      // n'agit que près de l'écran
      if (e.x < this.camX - 200 || e.x > this.camX + W + 200) continue;
      if (e.kind === "parrot") {
        e.x += e.dir * 70 * dt;
        e.y = e.baseY + Math.sin(e.t * 2.2) * 60 - 30;
        if ((e.x < e.baseX - 140 && e.dir < 0) || (e.x > e.baseX + 140 && e.dir > 0)) e.dir = -e.dir;
      } else {
        const speed = e.kind === "dog" ? 75 : 170;
        e.vx = e.dir * speed;
        e.vy = Math.min(e.vy + GRAV * dt, MAX_FALL);
        const res = this.moveBody(e, dt);
        if (res.wall) e.dir = -e.dir;
        // les chiens font demi-tour au bord du vide
        if (e.kind === "dog" && e.ground) {
          const ahead = Math.floor((e.dir > 0 ? e.x + e.w + 2 : e.x - 2) / TS);
          const below = Math.floor((e.y + e.h + 4 - OY) / TS);
          const ch = this.tile(ahead, below);
          if (!isSolid(ch) && ch !== "=") e.dir = -e.dir;
        }
        if (e.y > H + 100) e.alive = false;
      }
      if (this.mode !== "play") continue;
      // contact avec Moustache
      const hb = { x: e.x + 4, y: e.y + 4, w: e.w - 8, h: e.h - 4 };
      if (this.overlap(p, hb)) {
        const stomp = p.vy > 60 && p.y + p.h - e.y < 26;
        if (stomp) {
          this.killEnemy(e);
          this.stompChain++;
          p.vy = this.input.down("action") || this.input.down("up") ? -760 : -480;
          this.jumping = true;
        } else this.hurt(e.x + e.w / 2);
      }
    }
    this.enemies = this.enemies.filter((e) => e.alive || e.dead < 1.5);
  }

  private updateYarns(dt: number) {
    for (const y of this.yarns) {
      y.life -= dt;
      y.spin += y.vx * dt * 0.05;
      y.vy = Math.min(y.vy + GRAV * dt, MAX_FALL);
      const res = this.moveBody(y, dt);
      if (res.land) y.vy = -420;
      if (res.wall) y.life = 0;
      for (const e of this.enemies) {
        if (e.alive && this.overlap(y, e)) {
          this.killEnemy(e, true);
          y.life = 0;
        }
      }
      if (this.boss && this.boss.state !== "dead" && this.overlap(y, this.boss)) {
        y.life = 0;
        this.fx.puff(y.x, y.y, 4, "#ff8cc0");
        audio.play("bump");
      }
      if (y.life <= 0) this.fx.puff(y.x + 12, y.y + 12, 4, "#ff8cc0");
    }
    this.yarns = this.yarns.filter((y) => y.life > 0 && y.y < H + 50);
  }

  private updateItems(dt: number) {
    const p = this.p;
    for (const it of this.items) {
      it.t += dt;
      if (it.popped && it.vy < 0) {
        it.y += it.vy * dt;
        it.vy += 900 * dt;
        if (it.vy >= 0) it.vy = 0;
      }
      if (it.taken) continue;
      const r = it.kind === "coin" ? 16 : 22;
      if (Math.abs(p.x + p.w / 2 - it.x) < r + p.w / 2 && Math.abs(p.y + p.h / 2 - it.y) < r + p.h / 2) {
        it.taken = true;
        if (it.kind === "coin") this.addCoin(it.x, it.y);
        else if (it.kind === "yarn") {
          this.hasYarn = true;
          this.addScore(500);
          audio.play("extra");
          this.fx.text(it.x, it.y - 30, "Pelote ! (touche B / X)", "#ff8cc0", 24);
        } else {
          if (this.hearts < 3) this.hearts++;
          else this.addScore(500);
          audio.play("extra");
          this.fx.text(it.x, it.y - 30, this.hearts < 3 ? "Miam !" : "+500", "#7fe0ff", 24);
        }
      }
    }
    this.items = this.items.filter((i) => !i.taken);
  }

  private updateBoss(dt: number) {
    const b = this.boss!;
    const p = this.p;
    b.st += dt;
    if (!this.bossStarted || b.state === "wait") return;
    if (b.state === "dead") {
      if (b.st > 1.6 && !this.goal) {
        this.goal = { x: 56 * TS, y: 9 * TS + OY };
        this.fx.stars(this.goal.x, this.goal.y - 60, 20);
        audio.play("power");
      }
      return;
    }
    const px = p.x + p.w / 2;
    const bx = b.x + b.w / 2;
    const fast = b.hp === 1 ? 1.35 : b.hp === 2 ? 1.15 : 1;
    switch (b.state) {
      case "walk":
        b.dir = px < bx ? -1 : 1;
        b.vx = b.dir * 90 * fast;
        if (b.st > 2.6) {
          b.state = b.hp < 3 && Math.random() < 0.5 ? "charge" : "suck";
          b.st = 0;
          if (b.state === "suck") audio.play("vacuum");
          else audio.play("whoosh");
        }
        break;
      case "suck": {
        b.vx = 0;
        if (b.st < 2.2) {
          // Moustache est aspiré : il faut courir dans l'autre sens
          const pull = clamp(260 - Math.abs(px - bx) * 0.25, 60, 260) * fast;
          p.x = clamp(p.x + Math.sign(bx - px) * pull * dt, 47 * TS, 66 * TS - p.w);
          if (Math.random() < 0.5) this.fx.parts.push({ x: bx + b.dir * rand(60, 300), y: b.y + rand(80, 160), vx: -b.dir * 400, vy: 0, g: 0, life: 0, max: 0.6, size: rand(3, 6), color: "#e6ecf5", kind: "spark", rot: 0, vr: 0 });
        } else {
          b.state = "charge";
          b.st = 0;
          b.dir = px < bx ? -1 : 1;
          audio.play("whoosh");
        }
        break;
      }
      case "charge":
        b.vx = b.dir * (b.st < 0.5 ? 0 : 520 * fast);
        break;
      case "stunned":
        b.vx = 0;
        if (b.st > 2.4) {
          b.state = "walk";
          b.st = 0;
        }
        break;
      case "hurt":
        b.vx = 0;
        if (b.st > 0.8) {
          b.state = "charge";
          b.st = 0;
          b.dir = px < bx ? -1 : 1;
        }
        break;
    }
    b.vy = Math.min(b.vy + GRAV * dt, MAX_FALL);
    const res = this.moveBody(b, dt, false);
    if (res.wall && b.state === "charge") {
      b.state = "stunned";
      b.st = 0;
      this.fx.shake(14);
      this.fx.stars(b.x + (b.dir > 0 ? b.w : 0), b.y + 40, 12);
      audio.play("explode");
    }
    // contact
    if (this.mode === "play" && this.overlap(p, { x: b.x + 10, y: b.y + 20, w: b.w - 20, h: b.h - 20 })) {
      const stomp = p.vy > 60 && p.y + p.h - b.y < 40;
      if (stomp && b.state === "stunned") {
        b.hp--;
        p.vy = -820;
        this.jumping = true;
        this.fx.stars(bx, b.y, 12);
        this.fx.shake(10);
        audio.play("stomp");
        audio.play("hit");
        this.addScore(1000);
        if (b.hp <= 0) {
          b.state = "dead";
          b.st = 0;
          this.addScore(5000);
          audio.play("explode");
          audio.music(null);
          for (let i = 0; i < 5; i++) this.fx.burst(bx + rand(-50, 50), b.y + rand(20, 150), 14, ["#9aa3ad", "#4a4f58", C.vacuumRed, "#fff"], { speed: 320, size: 8 });
          this.fx.flash("#fff", 0.7);
        } else {
          b.state = "hurt";
          b.st = 0;
        }
      } else if (stomp) {
        p.vy = -600;
        audio.play("bump");
      } else this.hurt(bx);
    }
  }

  private updateClear(dt: number) {
    // petit défilé : Moustache marche vers le panier
    const p = this.p;
    p.vx = 0;
    p.vy = Math.min(p.vy + GRAV * dt, MAX_FALL);
    this.moveBody(p, dt);
    this.updateCamera(dt);
    if (this.modeT > 3) {
      if (this.levelIdx + 1 >= LEVELS.length) {
        this.mode = "won";
        this.hooks.gameOver({ score: this.score + this.lives * 1000, won: true, title: "Victoire !", detail: `L'Aspirateur est vaincu ! ${this.coins} médaillons · bonus vies +${this.lives * 1000}` });
      } else {
        this.respawn = null;
        this.loadLevel(this.levelIdx + 1);
        this.mode = "intro";
        this.modeT = 0;
      }
    }
  }

  private updateCamera(dt: number) {
    const target = clamp(this.p.x + this.p.w / 2 - W * 0.4 + this.face * 60, 0, this.cols * TS - W);
    this.camX = lerp(this.camX, target, 1 - Math.pow(0.0015, dt));
    if (this.bossStarted) this.camX = lerp(this.camX, clamp(46 * TS, 0, this.cols * TS - W), 1 - Math.pow(0.001, dt));
  }

  // ---------- rendu ----------

  private brickColors() {
    return { jardin: ["#c2562f", "#e07a4f"], cuisine: ["#e9e4dc", "#7fb8c9"], toits: ["#b33b2e", "#d9634f"], repaire: ["#6d5a90", "#8f7ab5"] }[this.theme];
  }

  private drawBackground(ctx: CanvasRenderingContext2D) {
    const cx = this.camX;
    const th = this.theme;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    const pal = {
      jardin: ["#5ab8ff", "#bfe8ff"],
      cuisine: ["#f7ecd9", "#f2dcc0"],
      toits: ["#0f0a36", "#3d2a7a"],
      repaire: ["#1a0b26", "#4a1530"],
    }[th];
    sky.addColorStop(0, pal[0]);
    sky.addColorStop(1, pal[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    if (th === "jardin") {
      toonCircle(ctx, W - 120, 90, 46, "#ffe066", 5);
      for (let i = 0; i < 8; i++) {
        const x = ((i * 380 - cx * 0.15) % 3040) + (i % 2) * 60;
        const xx = ((x % 3040) + 3040) % 3040 - 200;
        this.cloud(ctx, xx, 60 + (i % 3) * 40, 1 + (i % 2) * 0.3);
      }
      this.hills(ctx, cx * 0.3, 330, "#8fd47a", 220);
      this.hills(ctx, cx * 0.55, 400, "#5cb85a", 160);
    } else if (th === "cuisine") {
      // carrelage mural
      const off = -(cx * 0.3) % 40;
      ctx.fillStyle = "rgba(120,170,190,0.18)";
      for (let y = 0; y < 300; y += 40) for (let x = off - 40; x < W; x += 40) if (((x - off) / 40 + y / 40) % 2 === 0) ctx.fillRect(x, y, 40, 40);
      // placards hauts
      const o2 = -(cx * 0.45) % 260;
      for (let x = o2 - 260; x < W + 260; x += 260) {
        toonRect(ctx, x + 10, 20, 240, 120, 10, "#c98b4c", 5);
        toonRect(ctx, x + 22, 32, 104, 96, 6, "#d9a064", 3);
        toonRect(ctx, x + 134, 32, 104, 96, 6, "#d9a064", 3);
        toonCircle(ctx, x + 118, 80, 5, C.gold, 2);
        toonCircle(ctx, x + 142, 80, 5, C.gold, 2);
      }
      // fenêtre
      const wx = 300 - ((cx * 0.45) % 1040);
      for (const x of [wx, wx + 1040]) {
        toonRect(ctx, x, 170, 180, 140, 8, "#9fdcff", 6);
        ctx.fillStyle = C.ink;
        ctx.fillRect(x + 87, 170, 6, 140);
        ctx.fillRect(x, 237, 180, 6);
      }
      ctx.fillStyle = "rgba(160,90,40,0.25)";
      ctx.fillRect(0, 330, W, H);
    } else if (th === "toits") {
      for (let i = 0; i < 60; i++) {
        const x = (i * 137.5) % W;
        const y = (i * 53.3) % 300;
        ctx.globalAlpha = 0.4 + Math.sin(this.t * 2 + i) * 0.3;
        ctx.fillStyle = "#fff";
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(W - 140, 100);
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.arc(18, -10, 36, 0, Math.PI * 2, true);
      ctx.fillStyle = C.goldLight;
      ctx.fill("evenodd");
      ctx.restore();
      this.skyline(ctx, cx * 0.25, 300, "#24185a", "rgba(255,210,110,0.55)");
      this.skyline(ctx, cx * 0.5, 360, "#1a1145", "rgba(255,210,110,0.8)");
    } else {
      ctx.fillStyle = "rgba(255,40,40,0.08)";
      for (let i = 0; i < 6; i++) {
        const x = ((i * 300 - cx * 0.3) % 1800 + 1800) % 1800 - 200;
        ctx.fillRect(x, 0, 40, H);
      }
      // tuyaux
      ctx.strokeStyle = "#2a1a35";
      ctx.lineWidth = 22;
      const o = -(cx * 0.4) % 400;
      for (let x = o - 400; x < W + 400; x += 400) {
        ctx.beginPath();
        ctx.moveTo(x, 60);
        ctx.lineTo(x + 200, 60);
        ctx.quadraticCurveTo(x + 240, 60, x + 240, 100);
        ctx.lineTo(x + 240, 300);
        ctx.stroke();
      }
      // poussière qui flotte
      for (let i = 0; i < 30; i++) {
        const x = ((i * 97 + this.t * 20) % W);
        const y = (i * 61 + Math.sin(this.t + i) * 10) % 400;
        ctx.fillStyle = "rgba(200,190,220,0.25)";
        ctx.beginPath();
        ctx.arc(x, y, 3 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private cloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.arc(30, -14, 32, 0, Math.PI * 2);
    ctx.arc(64, 0, 26, 0, Math.PI * 2);
    ctx.rect(0, 0, 64, 26);
    ctx.fillStyle = "#fff";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(26,16,32,0.35)";
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  private hills(ctx: CanvasRenderingContext2D, off: number, base: number, color: string, amp: number) {
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 20; x += 20) {
      const wx = x + off;
      const y = base - (Math.sin(wx * 0.004) * 0.5 + 0.5) * amp * 0.5 - (Math.sin(wx * 0.011 + 1) * 0.5 + 0.5) * amp * 0.25;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(26,16,32,0.4)";
    ctx.stroke();
  }

  private skyline(ctx: CanvasRenderingContext2D, off: number, base: number, color: string, win: string) {
    const bw = 90;
    const start = Math.floor(off / bw);
    for (let i = start - 1; i < start + W / bw + 2; i++) {
      const h = 80 + ((i * 7919) % 5) * 30;
      const x = i * bw - off;
      ctx.fillStyle = color;
      ctx.fillRect(x, base - h, bw - 6, H);
      ctx.fillStyle = win;
      for (let wy = base - h + 16; wy < base + 60; wy += 28)
        for (let wx = 12; wx < bw - 20; wx += 24) if ((i * 31 + wx + wy) % 3 === 0) ctx.fillRect(x + wx, wy, 10, 14);
    }
  }

  private drawTiles(ctx: CanvasRenderingContext2D) {
    const x0 = Math.max(0, Math.floor(this.camX / TS) - 1);
    const x1 = Math.min(this.cols - 1, Math.ceil((this.camX + W) / TS) + 1);
    const th = this.theme;
    const col = {
      jardin: { top: "#5cc24a", topD: "#3a8f33", body: "#a8683a", bodyD: "#8a5530", brick: "#c2562f", crate: "#c98b4c" },
      cuisine: { top: "#e9e4dc", topD: "#b8b0a4", body: "#b9773f", bodyD: "#9a5f30", brick: "#7fb8c9", crate: "#d9a064" },
      toits: { top: "#c0392b", topD: "#8e2a20", body: "#6b4a6e", bodyD: "#563a59", brick: "#b33b2e", crate: "#8d6e63" },
      repaire: { top: "#8f7ab5", topD: "#6d5a90", body: "#3f3158", bodyD: "#33274a", brick: "#6d5a90", crate: "#5d4a7a" },
    }[th];
    const ground = (x: number, y: number) => this.tile(x, y) === "#";
    for (let ty = 0; ty < ROWS; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const ch = this.grid[ty][tx];
        if (ch === " ") continue;
        let px = tx * TS - this.camX;
        let py = ty * TS + OY;
        const bump = this.bumps.find((b) => b.x === tx && b.y === ty);
        if (bump) py -= Math.sin((bump.t / 0.2) * Math.PI) * 10;
        px = Math.round(px);
        switch (ch) {
          case "#": {
            const top = !ground(tx, ty - 1);
            ctx.fillStyle = (tx + ty) % 2 ? col.body : col.bodyD;
            ctx.fillRect(px, py, TS, TS);
            ctx.fillStyle = "rgba(0,0,0,0.08)";
            ctx.fillRect(px + 10 + ((tx * 7) % 20), py + 14 + ((ty * 5) % 18), 6, 6);
            if (top) {
              ctx.fillStyle = col.top;
              ctx.fillRect(px, py, TS, 16);
              ctx.fillStyle = col.topD;
              ctx.fillRect(px, py + 12, TS, 5);
              if (th === "jardin") {
                ctx.fillStyle = col.top;
                for (let k = 0; k < 4; k++) {
                  ctx.beginPath();
                  ctx.arc(px + 6 + k * 12, py + 16, 6, 0, Math.PI);
                  ctx.fill();
                }
              }
              if (th === "toits") {
                ctx.fillStyle = col.topD;
                for (let k = 0; k < 4; k++) {
                  ctx.beginPath();
                  ctx.arc(px + 6 + k * 12, py + 8, 6, 0, Math.PI);
                  ctx.fill();
                }
              }
            }
            // contours seulement sur les bords extérieurs
            ctx.strokeStyle = C.ink;
            ctx.lineWidth = 4;
            ctx.beginPath();
            if (top) {
              ctx.moveTo(px, py);
              ctx.lineTo(px + TS, py);
            }
            if (!ground(tx - 1, ty)) {
              ctx.moveTo(px, py);
              ctx.lineTo(px, py + TS);
            }
            if (!ground(tx + 1, ty)) {
              ctx.moveTo(px + TS, py);
              ctx.lineTo(px + TS, py + TS);
            }
            ctx.stroke();
            break;
          }
          case "B":
            toonRect(ctx, px + 2, py + 2, TS - 4, TS - 4, 6, col.brick, 4);
            ctx.strokeStyle = "rgba(26,16,32,0.45)";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(px + 4, py + TS / 2);
            ctx.lineTo(px + TS - 4, py + TS / 2);
            ctx.moveTo(px + TS / 2, py + 4);
            ctx.lineTo(px + TS / 2, py + TS / 2);
            ctx.moveTo(px + TS / 4, py + TS / 2);
            ctx.lineTo(px + TS / 4, py + TS - 4);
            ctx.moveTo(px + (TS * 3) / 4, py + TS / 2);
            ctx.lineTo(px + (TS * 3) / 4, py + TS - 4);
            ctx.stroke();
            break;
          case "?":
          case "P":
          case "H": {
            // cadeau emballé
            const glow = 0.5 + Math.sin(this.t * 5) * 0.5;
            toonRect(ctx, px + 2, py + 2, TS - 4, TS - 4, 7, "#8a3fd6", 4);
            ctx.fillStyle = C.gold;
            ctx.fillRect(px + TS / 2 - 5, py + 4, 10, TS - 8);
            ctx.fillRect(px + 4, py + TS / 2 - 5, TS - 8, 10);
            ctx.fillStyle = `rgba(255,255,255,${0.15 + glow * 0.2})`;
            ctx.fillRect(px + 6, py + 6, 12, 8);
            star(ctx, px + TS / 2, py + TS / 2, 8 + glow * 2, C.goldLight, this.t, 2);
            break;
          }
          case "U":
            toonRect(ctx, px + 2, py + 2, TS - 4, TS - 4, 7, "#8c7a6b", 4);
            ctx.fillStyle = "rgba(0,0,0,0.15)";
            ctx.fillRect(px + 8, py + 8, TS - 16, TS - 16);
            break;
          case "X":
            toonRect(ctx, px + 1, py + 1, TS - 2, TS - 2, 5, col.crate, 4);
            ctx.strokeStyle = "rgba(26,16,32,0.4)";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(px + 6, py + 6);
            ctx.lineTo(px + TS - 6, py + TS - 6);
            ctx.moveTo(px + TS - 6, py + 6);
            ctx.lineTo(px + 6, py + TS - 6);
            ctx.stroke();
            break;
          case "=":
            toonRect(ctx, px - 1, py + 2, TS + 2, 14, 4, th === "toits" ? "#8d6e63" : "#c98b4c", 3);
            ctx.fillStyle = "rgba(26,16,32,0.5)";
            if (this.tile(tx - 1, ty) !== "=") ctx.fillRect(px + 6, py + 16, 6, 14);
            if (this.tile(tx + 1, ty) !== "=") ctx.fillRect(px + TS - 12, py + 16, 6, 14);
            break;
          case "S":
            for (let k = 0; k < 3; k++) {
              const fx = px + 8 + k * 16;
              ctx.beginPath();
              ctx.moveTo(fx - 6, py + TS);
              ctx.lineTo(fx, py + TS - 30);
              ctx.lineTo(fx + 6, py + TS);
              ctx.closePath();
              ctx.fillStyle = "#d6dde6";
              ctx.fill();
              ctx.lineWidth = 3;
              ctx.strokeStyle = C.ink;
              ctx.lineJoin = "round";
              ctx.stroke();
            }
            break;
          case "T": {
            const squish = bump ? 0.6 : 1;
            toonRect(ctx, px + 2, py + TS - 14, TS - 4, 14, 4, "#7a4a22", 3);
            toonEllipse(ctx, px + TS / 2, py + TS - 14 - 10 * squish, TS / 2 - 2, 12 * squish, "#ff5fa2", 4);
            ctx.fillStyle = "rgba(255,255,255,0.4)";
            ctx.beginPath();
            ctx.ellipse(px + TS / 2 - 8, py + TS - 20 - 10 * squish, 8, 3, 0, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
        }
      }
    }
  }

  private drawGoal(ctx: CanvasRenderingContext2D) {
    if (!this.goal) return;
    const x = this.goal.x - this.camX;
    const y = this.goal.y;
    if (x < -150 || x > W + 150) return;
    // mât + drapeau au croissant de lune
    ctx.fillStyle = C.ink;
    ctx.fillRect(x + 50, y - 170, 6, 170);
    const wave = Math.sin(this.t * 6) * 6;
    ctx.beginPath();
    ctx.moveTo(x + 56, y - 168);
    ctx.quadraticCurveTo(x + 90, y - 160 + wave, x + 120, y - 150);
    ctx.lineTo(x + 56, y - 124);
    ctx.closePath();
    ctx.fillStyle = C.red;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = C.ink;
    ctx.stroke();
    moonCoin(ctx, x + 76, y - 148, 9);
    toonCircle(ctx, x + 53, y - 174, 7, C.gold, 3);
    // panier royal
    toonEllipse(ctx, x, y - 22, 54, 24, "#a0642f", 5);
    toonEllipse(ctx, x, y - 30, 46, 14, "#d72638", 4);
    ctx.strokeStyle = "rgba(26,16,32,0.35)";
    ctx.lineWidth = 3;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(x + k * 18, y - 10);
      ctx.lineTo(x + k * 20, y + 0);
      ctx.stroke();
    }
    star(ctx, x, y - 64 + Math.sin(this.t * 3) * 4, 14, C.goldLight, this.t);
  }

  private drawCheckpoints(ctx: CanvasRenderingContext2D) {
    for (const c of this.checkpoints) {
      const x = c.x - this.camX;
      if (x < -60 || x > W + 60) continue;
      ctx.fillStyle = C.ink;
      ctx.fillRect(x - 3, c.y - 90, 6, 90);
      const wave = Math.sin(this.t * 6) * 4;
      ctx.beginPath();
      ctx.moveTo(x + 3, c.y - 88);
      ctx.lineTo(x + 44, c.y - 78 + wave);
      ctx.lineTo(x + 3, c.y - 62);
      ctx.closePath();
      ctx.fillStyle = c.on ? C.gold : "#8a7a9a";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = C.ink;
      ctx.stroke();
      toonEllipse(ctx, x, c.y - 6, 22, 8, c.on ? "#ff8cc0" : "#b9a9c9", 3);
    }
  }

  private drawSigns(ctx: CanvasRenderingContext2D) {
    for (const s of this.signs) {
      const x = s.x - this.camX;
      if (x < -300 || x > W + 300) continue;
      ctx.fillStyle = "#7a4a22";
      ctx.fillRect(x - 4, s.y - 40, 8, 40);
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 3;
      ctx.strokeRect(x - 4, s.y - 40, 8, 40);
      toonRect(ctx, x - 26, s.y - 66, 52, 32, 6, "#d9a064", 3);
      text(ctx, "!", x, s.y - 48, 22, C.ink, { lw: 0 });
      const near = Math.abs(this.p.x - s.x) < 220 && this.mode !== "idle";
      if (near) {
        ctx.save();
        ctx.font = `20px "Luckiest Guy", system-ui`;
        const w = ctx.measureText(s.text).width + 30;
        const bx = clamp(x - w / 2, 10, W - w - 10);
        toonRect(ctx, bx, s.y - 130, w, 44, 14, "#fff8ec", 4);
        text(ctx, s.text, bx + w / 2, s.y - 106, 20, C.ink, { lw: 0 });
        ctx.restore();
      }
    }
  }

  private drawItems(ctx: CanvasRenderingContext2D) {
    for (const it of this.items) {
      const x = it.x - this.camX;
      if (x < -40 || x > W + 40) continue;
      const bob = Math.sin(this.t * 3 + it.t) * 3;
      if (it.kind === "coin") moonCoin(ctx, x, it.y + bob, 14, this.t * 3 + it.x * 0.01);
      else if (it.kind === "yarn") yarnBall(ctx, x, it.y + bob, 18, "#ff5fa2", this.t * 2);
      else fish(ctx, x, it.y + bob, 40, "#4fb3ff", Math.sin(this.t * 4) * 0.2);
    }
  }

  private drawEnemies(ctx: CanvasRenderingContext2D) {
    for (const e of this.enemies) {
      const x = e.x + e.w / 2 - this.camX;
      if (x < -80 || x > W + 80) continue;
      const by = e.y + e.h;
      if (!e.alive && e.squash) {
        // aplati
        const a = 1 - e.dead / 1.5;
        sprite(ctx, this.img[e.kind === "dog" ? "dog-dizzy" : e.kind === "hamster" ? "hero-turbo" : "hero-coco"], x, by, 40, { ay: 1, sy: 0.4, sx: 1.4, alpha: a });
        continue;
      }
      const rot = !e.alive ? e.dead * 8 : 0;
      if (e.kind === "dog") {
        const step = Math.abs(Math.sin(e.t * 10));
        if (e.alive) groundShadow(ctx, x, by + 2, 46, 0.3);
        sprite(ctx, this.img["hero-brutus"], x, by + 2 - step * 4, 66, { ay: 1, flip: e.dir > 0, rot: rot + Math.sin(e.t * 10) * 0.06 });
      } else if (e.kind === "hamster") {
        if (e.alive) groundShadow(ctx, x, by + 2, 44, 0.3);
        sprite(ctx, this.img["hero-turbo"], x, by + 2 - Math.abs(Math.sin(e.t * 16)) * 3, 54, { ay: 1, flip: e.dir < 0, rot: rot + Math.sin(e.t * 16) * 0.05 });
      } else {
        sprite(ctx, this.img["hero-coco"], x, e.y + e.h / 2, 64, { flip: e.dir < 0, rot: rot + Math.sin(e.t * 12) * 0.12, sy: 1 + Math.sin(e.t * 14) * 0.05 });
      }
    }
  }

  private drawBoss(ctx: CanvasRenderingContext2D) {
    const b = this.boss;
    if (!b) return;
    const x = b.x + b.w / 2 - this.camX;
    const by = b.y + b.h;
    if (b.state === "dead") {
      if (b.st < 1.4) sprite(ctx, this.img["hero-aspirateur"], x, by + b.st * 120, 200 * (1 - b.st * 0.4), { ay: 1, rot: b.st * 3, alpha: 1 - b.st / 1.4 });
      return;
    }
    let shake = 0;
    if (b.state === "suck") shake = Math.sin(this.t * 70) * 3;
    if (b.state === "charge" && b.st < 0.5) shake = Math.sin(this.t * 90) * 5;
    const flash = b.state === "hurt" && Math.floor(this.t * 16) % 2 === 0;
    groundShadow(ctx, x, by, 140, 0.4);
    sprite(ctx, flash ? this.flashImgs["hero-aspirateur"] : this.img["hero-aspirateur"], x + shake, by, 200, {
      ay: 1,
      flip: b.dir > 0,
      rot: b.state === "stunned" ? Math.sin(this.t * 6) * 0.08 : b.state === "charge" && b.st >= 0.5 ? b.dir * 0.12 : 0,
    });
    if (b.state === "stunned") {
      for (let i = 0; i < 3; i++) {
        const a = this.t * 4 + (i * Math.PI * 2) / 3;
        star(ctx, x + Math.cos(a) * 50, b.y + 10 + Math.sin(a) * 12, 10, C.goldLight, a);
      }
      // vapeur
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      for (let i = 0; i < 3; i++) {
        const k = (this.t * 1.5 + i / 3) % 1;
        ctx.beginPath();
        ctx.arc(x + (i - 1) * 20, b.y - k * 40, 8 + k * 10, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (this.bossStarted) {
      // vie du boss
      const w = 300;
      toonRect(ctx, W / 2 - w / 2 - 4, 74, w + 8, 22, 10, "rgba(26,16,32,0.7)", 3);
      for (let i = 0; i < 3; i++) toonRect(ctx, W / 2 - w / 2 + i * (w / 3) + 2, 78, w / 3 - 4, 14, 6, i < b.hp ? "#ff5050" : "#3a2a4a", 0);
      text(ctx, "L'ASPIRATEUR", W / 2, 110, 18, "#ff8080");
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D) {
    const p = this.p;
    const x = p.x + p.w / 2 - this.camX;
    const by = p.y + p.h;
    if (this.mode === "idle") return;
    if (this.mode === "dead") {
      sprite(ctx, this.img["cat-moustache"], x, p.y + 30, 70, { rot: this.modeT * 6 });
      return;
    }
    if (this.invuln > 0 && this.mode === "play" && Math.floor(this.t * 14) % 2 === 0) return;
    const running = p.ground && Math.abs(p.vx) > 30;
    const step = running ? Math.abs(Math.sin(this.t * 15)) : 0;
    let sx = 1;
    let sy = 1;
    if (!p.ground) {
      sy = p.vy < 0 ? 1.08 : 1.03;
      sx = p.vy < 0 ? 0.93 : 0.98;
    }
    if (this.landSquash > 0) {
      sy = 1 - this.landSquash * 0.22;
      sx = 1 + this.landSquash * 0.18;
    }
    if (!running && p.ground && this.landSquash <= 0) sy = 1 + Math.sin(this.t * 3) * 0.015;
    const lean = clamp(p.vx / RUN, -1, 1) * 0.12;
    if (p.ground) groundShadow(ctx, x, by + 2, 46, 0.3);
    // cape déployée pour planer
    if (this.gliding) {
      ctx.save();
      ctx.translate(x, by - 52);
      const flap = Math.sin(this.t * 18) * 4;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(s * 40, -20 + flap, s * 70, 6 + flap);
        ctx.quadraticCurveTo(s * 46, 12, s * 30, 34);
        ctx.closePath();
        ctx.fillStyle = C.red;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = C.ink;
        ctx.lineJoin = "round";
        ctx.stroke();
        ctx.fillStyle = C.redDark;
        ctx.beginPath();
        ctx.moveTo(s * 10, 6);
        ctx.quadraticCurveTo(s * 40, -6 + flap, s * 60, 8 + flap);
        ctx.quadraticCurveTo(s * 40, 8, s * 28, 26);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    sprite(ctx, this.img["hero-moustache"], x, by + 2 - step * 5, 80, { ay: 1, flip: this.face < 0, sx, sy, rot: lean + (running ? Math.sin(this.t * 15) * 0.05 : 0) });
    if (this.hasYarn) yarnBall(ctx, x + this.face * -20, by - 46, 9, "#ff5fa2", this.t);
  }

  private drawHud(ctx: CanvasRenderingContext2D) {
    toonRect(ctx, 10, 10, 430, 52, 18, "rgba(26,16,32,0.55)", 0);
    for (let i = 0; i < 3; i++) heart(ctx, 36 + i * 32, 36, 26, i < this.hearts ? C.red : "#4a3a5a");
    moonCoin(ctx, 150, 36, 13, this.t * 2);
    text(ctx, `× ${this.coins}`, 170, 38, 22, "#fff", { align: "left" });
    sprite(ctx, this.img["cat-moustache"], 252, 36, 36);
    text(ctx, `× ${this.lives}`, 272, 38, 22, "#fff", { align: "left" });
    text(ctx, this.score.toLocaleString("fr-FR"), 428, 38, 22, C.goldLight, { align: "right" });
    if (this.hasYarn) {
      yarnBall(ctx, 470, 36, 14, "#ff5fa2", this.t);
    }
  }

  private render() {
    const ctx = this.stage.ctx;
    this.stage.begin();
    ctx.save();
    this.fx.applyShake(ctx);
    this.drawBackground(ctx);
    this.drawSigns(ctx);
    this.drawCheckpoints(ctx);
    this.drawGoal(ctx);
    this.drawTiles(ctx);
    this.drawItems(ctx);
    this.drawEnemies(ctx);
    this.drawBoss(ctx);
    for (const y of this.yarns) yarnBall(ctx, y.x + 12 - this.camX, y.y + 12, 12, "#ff5fa2", y.spin);
    this.drawPlayer(ctx);
    ctx.save();
    ctx.translate(-this.camX, 0);
    this.fx.draw(ctx);
    ctx.restore();
    ctx.restore();

    if (this.mode !== "idle") {
      this.drawHud(ctx);
      this.input.drawButtons(ctx);
    }
    if (this.mode === "intro") {
      const a = Math.min(1, (1.6 - this.modeT) * 3);
      ctx.save();
      ctx.globalAlpha = 0.6 * a;
      ctx.fillStyle = "#1a1020";
      ctx.fillRect(0, H / 2 - 70, W, 130);
      ctx.restore();
      text(ctx, `Niveau ${this.levelIdx + 1}`, W / 2, H / 2 - 30, 30, "#fff", { alpha: a });
      text(ctx, LEVELS[this.levelIdx].name, W / 2, H / 2 + 14, 46, C.goldLight, { alpha: a });
    }
    if (this.mode === "clear") text(ctx, this.levelIdx + 1 >= LEVELS.length ? "Le salon est sauvé !" : "Niveau terminé !", W / 2, H / 2 - 40, 50, "#7dff8a");
    this.fx.drawFlash(ctx, W, H);
  }
}

export async function createPlatformer(canvas: HTMLCanvasElement, hooks: GameHooks): Promise<Game> {
  const img = await assetsReady(SPRITES);
  return new PlatformGame(canvas, hooks, img);
}
