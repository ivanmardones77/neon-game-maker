export type Template = 'platformer' | 'survivor' | 'runner' | 'boss_arena';
export type ArtStyle = 'classic_cine' | 'rubberhose' | 'sakuga' | 'pixel16';

export interface GameTheme {
  skyTop: string;
  skyBot: string;
  ground: string;
  accent: string;
  heroPrimary: string;
  heroSecondary: string;
  enemyPrimary: string;
  itemPrimary: string;
}

export interface GamePhysics {
  moveSpeed: number;
  gravity: number;
  jumpForce: number;
  spawnInterval: number;
  hitstopMs: number;
}

export interface GamePreset {
  id: string;
  emoji: string;
  shortTitle: string;
  subtitle: string;
  title: string;
  slug: string;
  prompt: string;
  template: Template;
  artStyle: ArtStyle;
  theme: GameTheme;
  physics: GamePhysics;
  /** Silueta del héroe procedural (si se omite se deduce del prompt) */
  /** Hojas por ranura ya pintadas (URLs públicas): el preset las carga solas */
  sheets?: Partial<Record<'heroIdle' | 'heroRun' | 'heroJump' | 'heroAttack' | 'vfx' | 'enemy' | 'item', string>>;
  archetype?: 'samurai' | 'mecha' | 'witch' | 'frog' | 'ghost' | 'pirate';
}

type P = Omit<GamePreset, 'slug'> & { slug?: string };

const RAW: P[] = [
  {
    id: 'caballero_manga', emoji: '🛡️', shortTitle: 'Caballero Manga', subtitle: 'Plataformas · Arte manga',
    title: 'Caballero Manga contra los Demonios', slug: 'caballero-manga-demonios',
    prompt: 'Un caballero medieval estilo manga con armadura plateada y capa azul lucha contra demonios rojos manga en un castillo nocturno',
    template: 'platformer', artStyle: 'classic_cine', archetype: 'samurai',
    theme: { skyTop: '#140a14', skyBot: '#3a1424', ground: '#3b2a30', accent: '#fbbf24', heroPrimary: '#60a5fa', heroSecondary: '#e2e8f0', enemyPrimary: '#ef4444', itemPrimary: '#fbbf24' },
    physics: { moveSpeed: 280, gravity: 1350, jumpForce: 545, spawnInterval: 1.5, hitstopMs: 55 },
    sheets: {
      heroIdle: '/art/caballero/idle.png', heroRun: '/art/caballero/run.png', heroJump: '/art/caballero/jump.png',
      heroAttack: '/art/caballero/attack.png', vfx: '/art/caballero/vfx.png', enemy: '/art/caballero/enemy.png', item: '/art/caballero/item.png'
    }
  },
  {
    id: 'samurai', emoji: '🐱', shortTitle: 'Gato Samurái', subtitle: 'Plataformas · Corte Smear',
    title: 'Templo Astral del Gato Samurái', slug: 'gato-samurai-astral-7f2a',
    prompt: 'Un gato samurái en un templo astral saltando y cortando farolillos fantasma con estela de tinta',
    template: 'platformer', artStyle: 'classic_cine',
    theme: { skyTop: '#0b1021', skyBot: '#1d1b38', ground: '#27293d', accent: '#f59e0b', heroPrimary: '#818cf8', heroSecondary: '#fde047', enemyPrimary: '#f43f5e', itemPrimary: '#34d399' },
    physics: { moveSpeed: 280, gravity: 1350, jumpForce: 545, spawnInterval: 1.4, hitstopMs: 50 }
  },
  {
    id: 'axolotl', emoji: '🌿', shortTitle: 'Ajolote Survivor', subtitle: 'Acción 360° · Oleadas',
    title: 'Bosque Biopunk del Ajolote', slug: 'ajolote-survivor-9c1e',
    prompt: 'Un ajolote botánico con mochila terrario sobreviviendo a hordas de esporas mecánicas en 360 grados',
    template: 'survivor', artStyle: 'rubberhose',
    theme: { skyTop: '#071917', skyBot: '#102e2a', ground: '#153b35', accent: '#34d399', heroPrimary: '#f472b6', heroSecondary: '#67e8f9', enemyPrimary: '#fb923c', itemPrimary: '#a3e635' },
    physics: { moveSpeed: 245, gravity: 0, jumpForce: 0, spawnInterval: 1.0, hitstopMs: 40 }
  },
  {
    id: 'toaster', emoji: '🍞', shortTitle: 'Tostadora Turbo', subtitle: 'Runner · Velocidad pura',
    title: 'Autopista Cromada de la Tostadora', slug: 'tostadora-turbo-3b8d',
    prompt: 'Una tostadora retro de latón corriendo a toda velocidad saltando obstáculos y recogiendo tostadas doradas',
    template: 'runner', artStyle: 'sakuga',
    theme: { skyTop: '#160d24', skyBot: '#2e1642', ground: '#3b1d54', accent: '#38bdf8', heroPrimary: '#38bdf8', heroSecondary: '#fbbf24', enemyPrimary: '#ec4899', itemPrimary: '#fde047' },
    physics: { moveSpeed: 330, gravity: 1550, jumpForce: 580, spawnInterval: 1.25, hitstopMs: 60 }
  },
  {
    id: 'golem', emoji: '🗿', shortTitle: 'Gólem Coloso', subtitle: 'Boss Arena · Duelo',
    title: 'Arena Kintsugi contra el Coloso', slug: 'golem-boss-arena-5a9c',
    prompt: 'Un guerrero ágil enfrentándose a un coloso de porcelana kintsugi en una arena suspendida',
    template: 'boss_arena', artStyle: 'sakuga',
    theme: { skyTop: '#1c0b16', skyBot: '#331224', ground: '#42192f', accent: '#fbbf24', heroPrimary: '#38bdf8', heroSecondary: '#f43f5e', enemyPrimary: '#f59e0b', itemPrimary: '#34d399' },
    physics: { moveSpeed: 300, gravity: 1400, jumpForce: 560, spawnInterval: 1.6, hitstopMs: 65 }
  },
  {
    id: 'frog_knight', emoji: '🐸', shortTitle: 'Caballero Rana', subtitle: 'Plataformas · Nenúfares',
    title: 'Pantano Luminoso del Caballero Rana',
    prompt: 'Un caballero rana con lanza de junco saltando entre nenúfares bioluminiscentes y luciérnagas',
    template: 'platformer', artStyle: 'classic_cine',
    theme: { skyTop: '#061a14', skyBot: '#0f3629', ground: '#184a38', accent: '#a3e635', heroPrimary: '#4ade80', heroSecondary: '#fde68a', enemyPrimary: '#f97316', itemPrimary: '#bef264' },
    physics: { moveSpeed: 295, gravity: 1200, jumpForce: 590, spawnInterval: 1.3, hitstopMs: 50 }
  },
  {
    id: 'witch_delivery', emoji: '🧹', shortTitle: 'Bruja Mensajera', subtitle: 'Runner · Escoba Veloz',
    title: 'Tejados de Medianoche en Escoba',
    prompt: 'Una joven bruja mensajera volando rasante sobre tejados nocturnos esquivando gárgolas y recogiendo estrellas',
    template: 'runner', artStyle: 'sakuga',
    theme: { skyTop: '#0d091f', skyBot: '#211545', ground: '#2e1d5e', accent: '#c084fc', heroPrimary: '#a78bfa', heroSecondary: '#fb7185', enemyPrimary: '#64748b', itemPrimary: '#fde047' },
    physics: { moveSpeed: 345, gravity: 1280, jumpForce: 565, spawnInterval: 1.2, hitstopMs: 55 }
  },
  {
    id: 'clockwork_owl', emoji: '🦉', shortTitle: 'Búho Relojero', subtitle: 'Survivor · Engranajes',
    title: 'Torre del Reloj Infinito',
    prompt: 'Un búho mecánico de cobre y vapor defendiendo el corazón de un reloj gigante contra autómatas',
    template: 'survivor', artStyle: 'rubberhose',
    theme: { skyTop: '#1a1109', skyBot: '#332211', ground: '#473018', accent: '#fbbf24', heroPrimary: '#d97706', heroSecondary: '#fde68a', enemyPrimary: '#78716c', itemPrimary: '#fcd34d' },
    physics: { moveSpeed: 260, gravity: 0, jumpForce: 0, spawnInterval: 0.95, hitstopMs: 45 }
  },
  {
    id: 'cyber_kitsune', emoji: '🦊', shortTitle: 'Zorro Neon Cyber', subtitle: 'Plataformas · Dash Láser',
    title: 'Distrito Shibuya Holográfico 2099',
    prompt: 'Un zorro cibernético de nueve colas de neón saltando por carteles holográficos en una lluvia eléctrica',
    template: 'platformer', artStyle: 'sakuga',
    theme: { skyTop: '#070919', skyBot: '#13183b', ground: '#1e2659', accent: '#22d3ee', heroPrimary: '#38bdf8', heroSecondary: '#f472b6', enemyPrimary: '#f43f5e', itemPrimary: '#67e8f9' },
    physics: { moveSpeed: 325, gravity: 1420, jumpForce: 575, spawnInterval: 1.15, hitstopMs: 55 }
  },
  {
    id: 'jazz_skeleton', emoji: '🎺', shortTitle: 'Esqueleto Jazz 1930', subtitle: 'Boss Arena · Swing Ink',
    title: 'Cabaret Fantasma de Tinta 1930',
    prompt: 'Un esqueleto trompetista estilo dibujos animados 1930 en blanco y negro enfrentando al director espectral',
    template: 'boss_arena', artStyle: 'rubberhose',
    theme: { skyTop: '#0c0c0e', skyBot: '#1f1f24', ground: '#2e2e36', accent: '#f4f4f5', heroPrimary: '#e4e4e7', heroSecondary: '#fbbf24', enemyPrimary: '#a1a1aa', itemPrimary: '#fde047' },
    physics: { moveSpeed: 310, gravity: 1320, jumpForce: 570, spawnInterval: 1.5, hitstopMs: 60 }
  },
  {
    id: 'coral_diver', emoji: '🐙', shortTitle: 'Buzo Abisal', subtitle: 'Survivor · Fosa Coral',
    title: 'Santuario Abisal Bioluminiscente',
    prompt: 'Un buzo clásico de escafandra explorando una fosa marina rodeado de medusas eléctricas y perlas',
    template: 'survivor', artStyle: 'classic_cine',
    theme: { skyTop: '#041224', skyBot: '#092647', ground: '#0e3866', accent: '#38bdf8', heroPrimary: '#fbbf24', heroSecondary: '#e0f2fe', enemyPrimary: '#e879f9', itemPrimary: '#f5f5f4' },
    physics: { moveSpeed: 235, gravity: 0, jumpForce: 0, spawnInterval: 1.05, hitstopMs: 45 }
  },
  {
    id: 'origami_crane', emoji: '🦢', shortTitle: 'Grulla Origami', subtitle: 'Runner · Viento Papel',
    title: 'Cañón de Pergaminos y Viento',
    prompt: 'Una grulla guerrera de origami planeando sobre ráfagas de viento y tinta sumi en montañas de papel',
    template: 'runner', artStyle: 'classic_cine',
    theme: { skyTop: '#1c1917', skyBot: '#292524', ground: '#44403c', accent: '#fb7185', heroPrimary: '#fafaf9', heroSecondary: '#fb7185', enemyPrimary: '#292524', itemPrimary: '#fda4af' },
    physics: { moveSpeed: 350, gravity: 1180, jumpForce: 540, spawnInterval: 1.15, hitstopMs: 50 }
  },
  {
    id: 'dragon_chef', emoji: '🍜', shortTitle: 'Chef Dragón Ramen', subtitle: 'Boss Arena · Wok Fuego',
    title: 'Cocina Volcánica del Gran Ramen',
    prompt: 'Un pequeño dragón cocinero armado con un cucharón gigante luchando contra el espíritu del caldero picante',
    template: 'boss_arena', artStyle: 'sakuga',
    theme: { skyTop: '#1f0808', skyBot: '#3d1010', ground: '#541616', accent: '#fb923c', heroPrimary: '#34d399', heroSecondary: '#fef08a', enemyPrimary: '#ef4444', itemPrimary: '#fdba74' },
    physics: { moveSpeed: 305, gravity: 1380, jumpForce: 565, spawnInterval: 1.55, hitstopMs: 65 }
  },
  {
    id: "samurai_cat", emoji: "🐱", shortTitle: "Gato Samurái", subtitle: "Plataformas · v2",
    title: "Gato Samurái", slug: "samurai-cat-v2",
    prompt: "Un gato samurái en un templo flotante luchando contra farolillos fantasma",
    template: "platformer", artStyle: "classic_cine", archetype: "samurai",
    theme: { skyTop: '#141b33', skyBot: '#291d3a', ground: '#334155', accent: '#38bdf8', heroPrimary: '#818cf8', heroSecondary: '#fde047', enemyPrimary: '#fb7185', itemPrimary: '#38bdf8' },
    physics: { moveSpeed: 280, gravity: 1350, jumpForce: 545, spawnInterval: 1.4, hitstopMs: 50 }
  },
  {
    id: "axolotl_bio", emoji: "🦎", shortTitle: "Ajolote Bio-Lab", subtitle: "Plataformas · v2",
    title: "Ajolote Bio-Lab", slug: "axolotl-bio-v2",
    prompt: "Un ajolote científico con mochila jetpack explorando un invernadero bioluminiscente",
    template: "platformer", artStyle: "classic_cine", archetype: "frog",
    theme: { skyTop: '#06282d', skyBot: '#0f3d3e', ground: '#1e3a2f', accent: '#34d399', heroPrimary: '#f472b6', heroSecondary: '#67e8f9', enemyPrimary: '#fb923c', itemPrimary: '#34d399' },
    physics: { moveSpeed: 280, gravity: 1350, jumpForce: 545, spawnInterval: 1.4, hitstopMs: 50 }
  },
  {
    id: "toaster_1930", emoji: "🍞", shortTitle: "Tostadora 1930s", subtitle: "Runner · v2",
    title: "Tostadora 1930s", slug: "toaster-1930-v2",
    prompt: "Una tostadora vintage de latón estilo dibujos animados 1930 esquivando tazas de café",
    template: "runner", artStyle: "rubberhose", archetype: "mecha",
    theme: { skyTop: '#18181b', skyBot: '#27272a', ground: '#3f3f46', accent: '#f4f1ea', heroPrimary: '#f4f1ea', heroSecondary: '#fbbf24', enemyPrimary: '#a1a1aa', itemPrimary: '#f4f1ea' },
    physics: { moveSpeed: 330, gravity: 1550, jumpForce: 580, spawnInterval: 1.25, hitstopMs: 60 }
  },
  {
    id: "astro_survivor", emoji: "🚀", shortTitle: "Horda Estelar", subtitle: "Survivor 360° · v2",
    title: "Horda Estelar", slug: "astro-survivor-v2",
    prompt: "Un caballero espacial rodeado de drones alienígenas en una estación orbital neón",
    template: "survivor", artStyle: "sakuga", archetype: "mecha",
    theme: { skyTop: '#090d16', skyBot: '#17153b', ground: '#1e1b4b', accent: '#c084fc', heroPrimary: '#38bdf8', heroSecondary: '#f43f5e', enemyPrimary: '#a855f7', itemPrimary: '#c084fc' },
    physics: { moveSpeed: 245, gravity: 0, jumpForce: 0, spawnInterval: 1.0, hitstopMs: 40 }
  },
  {
    id: "kintsugi_boss", emoji: "🏺", shortTitle: "Gólem Kintsugi", subtitle: "Boss Arena · v2",
    title: "Gólem Kintsugi", slug: "kintsugi-boss-v2",
    prompt: "Un guerrero de porcelana dorada enfrentándose a un coloso de obsidiana en la arena",
    template: "boss_arena", artStyle: "classic_cine", archetype: "samurai",
    theme: { skyTop: '#231715', skyBot: '#3b231e', ground: '#44322d', accent: '#fbbf24', heroPrimary: '#f8fafc', heroSecondary: '#f59e0b', enemyPrimary: '#ef4444', itemPrimary: '#fbbf24' },
    physics: { moveSpeed: 300, gravity: 1400, jumpForce: 560, spawnInterval: 1.6, hitstopMs: 65 }
  },
  {
    id: "cyber_ninja", emoji: "🥷", shortTitle: "Cyber Ninja", subtitle: "Runner · v2",
    title: "Cyber Ninja", slug: "cyber-ninja-v2",
    prompt: "Un ninja cibernético saltando entre rascacielos lluviosos de Neo-Tokio",
    template: "runner", artStyle: "sakuga", archetype: "samurai",
    theme: { skyTop: '#09090b', skyBot: '#1e1b4b', ground: '#0f172a', accent: '#22d3ee', heroPrimary: '#06b6d4', heroSecondary: '#f43f5e', enemyPrimary: '#eab308', itemPrimary: '#22d3ee' },
    physics: { moveSpeed: 330, gravity: 1550, jumpForce: 580, spawnInterval: 1.25, hitstopMs: 60 }
  },
  {
    id: "witch_forest", emoji: "🧙‍♀️", shortTitle: "Bruja del Bosque", subtitle: "Survivor 360° · v2",
    title: "Bruja del Bosque", slug: "witch-forest-v2",
    prompt: "Una bruja aprendiz lanzando chispas estelares contra setas encantadas en el bosque",
    template: "survivor", artStyle: "classic_cine", archetype: "witch",
    theme: { skyTop: '#1a1033', skyBot: '#2e1a47', ground: '#27293d', accent: '#f472b6', heroPrimary: '#a855f7', heroSecondary: '#fde047', enemyPrimary: '#4ade80', itemPrimary: '#f472b6' },
    physics: { moveSpeed: 245, gravity: 0, jumpForce: 0, spawnInterval: 1.0, hitstopMs: 40 }
  },
  {
    id: "frog_paladin", emoji: "🐸", shortTitle: "Rana Paladín", subtitle: "Plataformas · v2",
    title: "Rana Paladín", slug: "frog-paladin-v2",
    prompt: "Una rana caballero con escudo dorado saltando sobre nenúfares en un pantano mágico",
    template: "platformer", artStyle: "pixel16", archetype: "frog",
    theme: { skyTop: '#0f291e', skyBot: '#1a4332', ground: '#2d4f3e', accent: '#a3e635', heroPrimary: '#4ade80', heroSecondary: '#facc15', enemyPrimary: '#f87171', itemPrimary: '#a3e635' },
    physics: { moveSpeed: 280, gravity: 1350, jumpForce: 545, spawnInterval: 1.4, hitstopMs: 50 }
  },
  {
    id: "ghost_train", emoji: "👻", shortTitle: "Expreso Fantasma", subtitle: "Runner · v2",
    title: "Expreso Fantasma", slug: "ghost-train-v2",
    prompt: "Un espectro detective corriendo sobre los vagones de un tren nocturno embrujado",
    template: "runner", artStyle: "rubberhose", archetype: "ghost",
    theme: { skyTop: '#0c0a14', skyBot: '#1d1930', ground: '#27272a', accent: '#e4e4e7', heroPrimary: '#f4f1ea', heroSecondary: '#38bdf8', enemyPrimary: '#fb7185', itemPrimary: '#e4e4e7' },
    physics: { moveSpeed: 330, gravity: 1550, jumpForce: 580, spawnInterval: 1.25, hitstopMs: 60 }
  },
  {
    id: "dragon_forge", emoji: "🐉", shortTitle: "Forja del Dragón", subtitle: "Boss Arena · v2",
    title: "Forja del Dragón", slug: "dragon-forge-v2",
    prompt: "Un herrero rúnico desafiando al dragón mecánico en el corazón de un volcán",
    template: "boss_arena", artStyle: "sakuga", archetype: "mecha",
    theme: { skyTop: '#240b0b', skyBot: '#451212', ground: '#291d1d', accent: '#fb923c', heroPrimary: '#f97316', heroSecondary: '#fef08a', enemyPrimary: '#dc2626', itemPrimary: '#fb923c' },
    physics: { moveSpeed: 300, gravity: 1400, jumpForce: 560, spawnInterval: 1.6, hitstopMs: 65 }
  },
  {
    id: "slime_king", emoji: "👑", shortTitle: "Rey Slime", subtitle: "Survivor 360° · v2",
    title: "Rey Slime", slug: "slime-king-v2",
    prompt: "Un pequeño slime con corona defendiendo su castillo de cristal contra murciélagos",
    template: "survivor", artStyle: "pixel16", archetype: "frog",
    theme: { skyTop: '#0c1e35', skyBot: '#153257', ground: '#1e3a5f', accent: '#38bdf8', heroPrimary: '#22d3ee', heroSecondary: '#fde047', enemyPrimary: '#f43f5e', itemPrimary: '#38bdf8' },
    physics: { moveSpeed: 245, gravity: 0, jumpForce: 0, spawnInterval: 1.0, hitstopMs: 40 }
  },
  {
    id: "pirate_sky", emoji: "🏴‍☠️", shortTitle: "Pirata Celeste", subtitle: "Plataformas · v2",
    title: "Pirata Celeste", slug: "pirate-sky-v2",
    prompt: "Un corsario de las nubes abordando galeones voladores al atardecer",
    template: "platformer", artStyle: "classic_cine", archetype: "samurai",
    theme: { skyTop: '#2b192e', skyBot: '#5c2c3d', ground: '#3b282c', accent: '#fbbf24', heroPrimary: '#fb7185', heroSecondary: '#fde047', enemyPrimary: '#60a5fa', itemPrimary: '#fbbf24' },
    physics: { moveSpeed: 280, gravity: 1350, jumpForce: 545, spawnInterval: 1.4, hitstopMs: 50 }
  }
];

export const GAME_PRESETS: GamePreset[] = RAW.map(p => ({
  ...p,
  slug: p.slug ?? `${p.id.replace(/_/g, '-')}-${(p.title.length * 977).toString(16).slice(0, 4)}`
}));

export const TEMPLATE_LABELS: Record<Template, string> = {
  platformer: 'PLATAFORMAS',
  survivor: 'SURVIVOR 360°',
  runner: 'ARCADE RUNNER',
  boss_arena: 'BOSS ARENA'
};

export const CONTROL_HINTS: Record<Template, string> = {
  platformer: 'Controles: [A/D o ←/→] Mover · [W / Espacio] Saltar · [J / Z / Clic] Corte Smear · [Shift / K] Dash',
  survivor: 'Controles: [WASD / Flechas] Mover 360° · Disparo automático + [Clic] Onda · [Shift / K] Dash',
  runner: 'Controles: [W / Espacio / Clic] Saltar Obstáculos · [J / Z] Corte en el aire · [Shift / K] Dash',
  boss_arena: 'Controles: [A/D] Esquivar · [W / Espacio] Saltar · [J / Clic] Atacar Coloso · [Shift / K] Dash'
};
