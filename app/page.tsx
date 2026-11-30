"use client";

import GameShell from "./components/GameShell";
import { createPlatformer } from "./game/platformer";

export default function Home() {
  return (
    <GameShell
      title="Moustache le Magnifique"
      subtitle="Du jardin aux toits, Duc Moustache saute sur les chiens de Brutus, plane avec sa cape et part défier l'Aspirateur dans son repaire."
      storageKey="platformer"
      accent="#ff6b6b"
      landscape
      heroes={["hero-moustache", "hero-brutus", "hero-turbo", "hero-aspirateur"]}
      controls={[
        ["← → / Q D", "Courir"],
        ["Espace / ↑", "Sauter (maintenir : planer)"],
        ["X / Maj", "Lancer la pelote"],
        ["P / Échap", "Pause"],
      ]}
      create={createPlatformer}
    />
  );
}
