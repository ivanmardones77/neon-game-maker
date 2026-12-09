import type { RogueCard, Upgrades } from './types';

export interface CardDef extends RogueCard {
  apply: (ctx: { upgrades: Upgrades; heal: () => void }) => void;
}

/** Mejoras roguelite del draft de subida de nivel. */
export const ROGUELITE_CARDS: CardDef[] = [
  {
    id: 'tripleShot',
    title: 'Disparo Triple Astral',
    desc: 'Lanza 3 proyectiles en abanico automáticamente contra enemigos.',
    tag: 'ATAQUE',
    apply: ({ upgrades }) => { upgrades.tripleShot = true; }
  },
  {
    id: 'orbitalOrbs',
    title: 'Aura Orbital (+2 Orbes)',
    desc: 'Invoca esferas giratorias que destruyen enemigos al contacto.',
    tag: 'DEFENSA',
    apply: ({ upgrades }) => { upgrades.orbitalOrbs = Math.min(6, upgrades.orbitalOrbs + 2); }
  },
  {
    id: 'giantSlash',
    title: 'Corte Smear Colosal',
    desc: 'Duplica el alcance del golpe cuerpo a cuerpo y añade onda expansiva.',
    tag: 'MELEE',
    apply: ({ upgrades }) => { upgrades.giantSlash = true; }
  },
  {
    id: 'magnetRange',
    title: 'Imán de Energía +180px',
    desc: 'Atrae automáticamente todos los orbes y gemas cercanos.',
    tag: 'UTILIDAD',
    apply: ({ upgrades }) => { upgrades.magnetRange += 180; }
  },
  {
    id: 'healBoost',
    title: 'Corazón de Acetato (+1 HP)',
    desc: 'Restaura salud completa y aumenta +1 la vida máxima.',
    tag: 'VIGOR',
    apply: ({ heal }) => { heal(); }
  }
];
