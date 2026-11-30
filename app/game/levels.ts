/**
 * Niveaux construits par coordonnées (11 lignes, y = 0 en haut, sol en y = 9 et 10).
 *
 * Légende des cases :
 *  #  sol            B  brique cassable      ?  cadeau (médaillon)
 *  P  cadeau pelote  H  cadeau poisson (soin) X  caisse solide
 *  =  étagère (traversable par dessous)      S  fourchettes (piquant)
 *  T  coussin trampoline
 *  o  médaillon      @  départ               F  arrivée (panier royal)
 *  K  point de contrôle                      i  panneau (texte dans `signs`)
 *  g  chien          h  hamster roulant      c  perroquet volant
 *  V  l'Aspirateur (boss)
 */

export type Theme = "jardin" | "cuisine" | "toits" | "repaire";

export type LevelDef = {
  name: string;
  theme: Theme;
  rows: string[];
  signs: string[];
};

const ROWS = 11;

class Builder {
  g: string[][];
  constructor(public width: number) {
    this.g = Array.from({ length: ROWS }, () => Array(width).fill(" "));
  }
  put(x: number, y: number, ch: string) {
    if (x >= 0 && x < this.width && y >= 0 && y < ROWS) this.g[y][x] = ch;
    return this;
  }
  /** Sol plein de x0 à x1 inclus, de la ligne `top` jusqu'en bas. */
  ground(x0: number, x1: number, top = 9) {
    for (let x = x0; x <= x1; x++) for (let y = top; y < ROWS; y++) this.put(x, y, "#");
    return this;
  }
  row(x: number, y: number, s: string) {
    [...s].forEach((ch, i) => ch !== "." && this.put(x + i, y, ch));
    return this;
  }
  /** Colonne de `ch` posée sur le sol (hauteur h). */
  pillar(x: number, h: number, ch = "X", base = 8) {
    for (let i = 0; i < h; i++) this.put(x, base - i, ch);
    return this;
  }
  stairsUp(x: number, n: number, ch = "X") {
    for (let i = 0; i < n; i++) this.pillar(x + i, i + 1, ch);
    return this;
  }
  stairsDown(x: number, n: number, ch = "X") {
    for (let i = 0; i < n; i++) this.pillar(x + i, n - i, ch);
    return this;
  }
  coins(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) this.put(x + i, y, "o");
    return this;
  }
  arc(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const k = (i / (n - 1)) * 2 - 1;
      this.put(x + i, Math.round(y + k * k * 2), "o");
    }
    return this;
  }
  done(): string[] {
    return this.g.map((r) => r.join(""));
  }
}

function jardin(): LevelDef {
  const b = new Builder(176);
  b.ground(0, 40).ground(44, 70).ground(75, 100).ground(107, 175);
  b.put(3, 8, "@");
  b.put(7, 8, "i");
  b.coins(10, 6, 5);
  b.row(15, 5, "?B?P?").coins(16, 2, 3);
  b.put(22, 8, "i");
  b.put(27, 8, "g");
  b.pillar(32, 2).pillar(36, 3);
  b.arc(41, 5, 3);
  b.row(47, 6, "=====").coins(47, 5, 5);
  b.put(55, 8, "g").put(62, 8, "g");
  b.row(57, 5, "B?H?B");
  b.put(67, 8, "T").coins(66, 1, 3);
  b.arc(71, 6, 4);
  b.put(80, 8, "K");
  b.row(84, 6, "B?B").row(88, 3, "BBB?BB");
  b.put(90, 8, "g");
  b.put(97, 8, "i");
  b.arc(101, 4, 6);
  b.put(114, 8, "h");
  b.row(118, 5, "?BB?").put(125, 4, "c");
  b.pillar(129, 2).put(133, 8, "g").pillar(137, 2);
  b.coins(129, 6, 9);
  b.stairsUp(143, 5).coins(144, 3, 4);
  b.put(165, 8, "F");
  return {
    name: "Le Jardin",
    theme: "jardin",
    rows: b.done(),
    signs: [
      "← → pour courir, Espace pour sauter",
      "Saute sur la tête des chiens !",
      "Maintiens Espace en l'air : la cape te fait planer !",
    ],
  };
}

function cuisine(): LevelDef {
  const b = new Builder(196);
  b.ground(0, 30).ground(34, 58).ground(63, 64).ground(68, 96).ground(103, 130).ground(134, 160).ground(166, 195);
  b.put(3, 8, "@");
  b.row(9, 6, "==== ").coins(9, 5, 4);
  b.row(14, 4, "====").coins(14, 3, 4);
  b.put(20, 8, "g").put(26, 8, "g");
  b.row(22, 5, "?P?");
  b.arc(30, 6, 5);
  b.row(37, 8, "SS").row(42, 8, "SSS");
  b.row(36, 5, "B?B").row(41, 5, "BB?BB");
  b.put(50, 8, "h");
  b.put(55, 8, "T").coins(54, 0, 3);
  b.arc(58, 5, 6);
  b.put(64, 8, " ");
  b.row(60, 6, "==").arc(64, 6, 4);
  b.put(72, 8, "K");
  b.row(76, 6, "===").row(80, 4, "===").row(84, 6, "===").coins(80, 3, 3);
  b.put(78, 8, "g").put(86, 8, "g");
  b.row(88, 8, "SSSS").row(88, 5, "B?HB");
  b.put(95, 7, "c");
  b.arc(97, 5, 6).put(94, 8, "i");
  b.pillar(106, 2).pillar(107, 3).put(112, 8, "g").put(116, 8, "g").pillar(120, 3);
  b.row(109, 4, "?B?B?");
  b.put(125, 8, "T").coins(124, 1, 3);
  b.arc(130, 6, 4);
  b.put(137, 8, "h").put(146, 6, "c");
  b.row(140, 5, "=====").coins(140, 4, 5);
  b.row(150, 8, "SS").row(149, 5, "BPB");
  b.arc(160, 6, 6);
  b.stairsUp(170, 4).stairsDown(176, 3);
  b.put(186, 8, "F");
  return {
    name: "La Cuisine",
    theme: "cuisine",
    rows: b.done(),
    signs: ["Attention aux fourchettes ! Plane au-dessus des grands trous."],
  };
}

function toits(): LevelDef {
  const b = new Builder(210);
  b.ground(0, 22, 8).ground(28, 44, 7).ground(51, 60, 8).ground(66, 80, 7).ground(87, 101, 8);
  b.ground(108, 118, 7).ground(125, 140, 8).ground(146, 156, 7).ground(163, 175, 8).ground(182, 209, 8);
  b.put(3, 7, "@");
  b.coins(8, 5, 4).row(12, 4, "?P?");
  b.put(18, 7, "g");
  b.arc(22, 4, 6);
  b.put(36, 6, "g").put(41, 3, "c");
  b.pillar(32, 2, "X", 6);
  b.arc(44, 3, 7);
  b.put(56, 7, "h");
  b.put(59, 7, "T").coins(60, 0, 4);
  b.arc(61, 3, 7).put(64, 2, "c");
  b.put(72, 6, "K").put(77, 6, "g");
  b.row(70, 3, "B?HB");
  b.arc(80, 4, 7);
  b.put(90, 7, "g").put(95, 7, "g").row(92, 4, "?B?");
  b.put(98, 3, "c");
  b.arc(101, 4, 7);
  b.put(112, 6, "h").row(110, 3, "=====").coins(110, 2, 5);
  b.arc(118, 4, 7);
  b.put(128, 7, "g").put(132, 4, "c").put(136, 7, "g").row(129, 4, "?B?B?");
  b.arc(140, 3, 8).put(144, 2, "c");
  b.put(152, 6, "T").coins(151, 0, 3);
  b.arc(156, 3, 7);
  b.put(168, 7, "h").put(171, 4, "c");
  b.arc(175, 4, 7);
  for (let i = 0; i < 3; i++) for (let j = 0; j <= i; j++) b.put(188 + i, 7 - j, "X");
  b.put(200, 7, "F");
  return { name: "Les Toits", theme: "toits", rows: b.done(), signs: [] };
}

function repaire(): LevelDef {
  const b = new Builder(68);
  b.ground(0, 26).ground(31, 67);
  b.put(3, 8, "@");
  b.row(8, 5, "?H?").put(14, 8, "g").put(19, 8, "h");
  b.arc(26, 6, 6);
  b.put(36, 8, "K");
  b.coins(37, 6, 4);
  // arène du boss : la porte (colonne 46, lignes 6 à 8) se referme quand le combat commence
  for (let y = 0; y <= 8; y++) b.put(67, y, "X");
  for (let y = 0; y <= 5; y++) b.put(46, y, "X");
  b.row(50, 5, "===").row(61, 5, "===");
  b.put(62, 8, "V");
  return { name: "Le Repaire de l'Aspirateur", theme: "repaire", rows: b.done(), signs: [] };
}

export const LEVELS: LevelDef[] = [jardin(), cuisine(), toits(), repaire()];
