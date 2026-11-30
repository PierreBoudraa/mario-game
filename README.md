# Moustache le Magnifique

Un jeu de plateforme dans l'univers **Chats contre Chiens** : Duc Moustache traverse le jardin, la cuisine et les toits pour affronter l'Aspirateur dans son repaire.

![Aperçu du jeu](public/screenshots/apercu.png)

## Contrôles

- **← / →** ou **Q / D** : courir
- **Espace / ↑** : sauter — maintenir en l'air pour **planer avec la cape**
- **X / Maj** : lancer la pelote (après l'avoir trouvée dans un cadeau)
- **Mobile** : boutons à l'écran (jouer en paysage)
- **P / Échap** : pause · **M** : couper le son

## Ce qu'il y a dedans

- 4 niveaux : Le Jardin, La Cuisine, Les Toits, Le Repaire de l'Aspirateur (combat de boss en 3 coups)
- Saut à hauteur variable, temps de grâce au bord des corniches, saut mémorisé juste avant d'atterrir
- Ennemis : chiens de Brutus (font demi-tour au bord du vide), hamsters roulants, perroquets volants
- Cadeaux (médaillons, pelote, poisson qui soigne), briques cassables, coussins trampolines, fourchettes piquantes, étagères traversables, points de contrôle
- 3 cœurs par vie, 3 vies, vie bonus tous les 100 médaillons

## Lancer le projet

```bash
npm install
npm run dev
```

## Technique

Next.js + TypeScript, rendu Canvas 2D avec parallaxe, physique à pas fixe (120 Hz). Les niveaux sont décrits dans `app/game/levels.ts`. Moteur partagé dans `app/engine`.

## Crédits

- Personnages : planches « Chats contre Chiens » (dossier `dessins`), découpées en sprites dans `public/art`.
- Police : Luckiest Guy, Astigmatic — licence Apache 2.0 (`public/fonts/LuckiestGuy-LICENSE.txt`).
