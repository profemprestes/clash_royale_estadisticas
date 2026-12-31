// ./src/utils/deckExport.ts
import type { DeckRecommendation, DeckTacticalAnalysis } from './types';

/**
 * IDs oficiales de Clash Royale (Supercell) para construir enlaces directos
 * de importación de mazos (`https://link.clashroyale.com/deck/es?deck=...`).
 */
const CLASH_ROYALE_CARD_IDS: Record<string, number> = {
  // Tropas (26000xxx)
  knight: 26000000,
  archers: 26000001,
  goblins: 26000002,
  giant: 26000003,
  pekka: 26000004,
  minions: 26000005,
  balloon: 26000006,
  witch: 26000007,
  barbarians: 26000008,
  golem: 26000009,
  skeletons: 26000010,
  valkyrie: 26000011,
  skeletonarmy: 26000012,
  bomber: 26000013,
  musketeer: 26000014,
  babydragon: 26000015,
  prince: 26000016,
  wizard: 26000017,
  minipekka: 26000018,
  speargoblins: 26000019,
  giantskeleton: 26000020,
  hogrider: 26000021,
  minionhorde: 26000022,
  icewizard: 26000023,
  royalgiant: 26000024,
  guards: 26000025,
  princess: 26000026,
  darkprince: 26000027,
  threemusketeers: 26000028,
  lavahound: 26000029,
  icespirit: 26000030,
  firespirit: 26000031,
  miner: 26000032,
  sparky: 26000033,
  bowler: 26000034,
  lumberjack: 26000035,
  battleram: 26000036,
  infernodragon: 26000037,
  icegolem: 26000038,
  megaminion: 26000039,
  dartgoblin: 26000040,
  goblingang: 26000041,
  electrowizard: 26000042,
  elitebarbarians: 26000043,
  hunter: 26000044,
  executioner: 26000045,
  bandit: 26000046,
  royalrecruits: 26000047,
  nightwitch: 26000048,
  bats: 26000049,
  royalghost: 26000050,
  ramrider: 26000051,
  zappies: 26000052,
  rascals: 26000053,
  cannoncart: 26000054,
  megaknight: 26000055,
  skeletonbarrel: 26000056,
  flyingmachine: 26000057,
  wallbreakers: 26000058,
  royalhogs: 26000059,
  goblingiant: 26000060,
  fisherman: 26000061,
  magicarcher: 26000062,
  electrodragon: 26000063,
  firecracker: 26000064,
  mightyminer: 26000065,
  elixirgolem: 26000067,
  battlehealer: 26000068,
  skeletonking: 26000069,
  archerqueen: 26000072,
  goldenknight: 26000074,
  monk: 26000077,
  skeletondragons: 26000080,
  motherwitch: 26000083,
  electrospirit: 26000084,
  electrogiant: 26000085,
  phoenix: 26000087,
  littleprince: 26000093,
  // Estructuras (27000xxx)
  cannon: 27000000,
  goblinhut: 27000001,
  mortar: 27000002,
  infernotower: 27000003,
  bombtower: 27000004,
  barbarianhut: 27000005,
  tesla: 27000006,
  elixircollector: 27000007,
  xbow: 27000008,
  tombstone: 27000009,
  furnace: 27000010,
  goblincage: 27000012,
  goblindrill: 27000013,
  // Hechizos (28000xxx)
  fireball: 28000000,
  arrows: 28000001,
  rage: 28000002,
  rocket: 28000003,
  goblinbarrel: 28000004,
  freeze: 28000005,
  mirror: 28000006,
  lightning: 28000007,
  zap: 28000008,
  poison: 28000009,
  graveyard: 28000010,
  thelog: 28000011,
  tornado: 28000012,
  clone: 28000013,
  earthquake: 28000014,
  barbarianbarrel: 28000015,
  healspirit: 28000016,
  giantsnowball: 28000017,
  royaldelivery: 28000018,
};

/**
 * Construye el enlace oficial de importación de mazo de Clash Royale si las 8 cartas
 * disponen de ID oficial verificado.
 */
export function buildClashRoyaleDeckLink(cardKeys: string[]): string | null {
  if (cardKeys.length !== 8) return null;
  const ids: number[] = [];
  for (const key of cardKeys) {
    const id = CLASH_ROYALE_CARD_IDS[key];
    if (!id) return null;
    ids.push(id);
  }
  return `https://link.clashroyale.com/deck/es?deck=${ids.join(';')}`;
}

/**
 * Genera el texto optimizado para copiar al portapapeles (con enlace oficial de Clash Royale
 * cuando está disponible + listado legible en español).
 */
export function formatDeckForClipboard(deck: DeckRecommendation): {
  text: string;
  hasOfficialLink: boolean;
} {
  const link = buildClashRoyaleDeckLink(deck.cards.map((c) => c.key));
  const cardList = deck.cards
    .map((c) => `${c.nameEs} (${c.elixir}${c.evolutionLevel > 0 ? ' · Evo' : ''})`)
    .join(', ');

  const lines = [
    `Mazo RoyaleStrat — ${deck.nameEs}`,
    `Arquetipo: ${deck.archetypeEs} | Elixir medio: ${deck.costeMedioElixir.toFixed(1)} | Puntaje: ${deck.compositeScore}/100`,
    `Cartas (8): ${cardList}`,
  ];

  if (link) {
    lines.push(`Enlace Clash Royale: ${link}`);
  }

  return {
    text: lines.join('\n'),
    hasOfficialLink: Boolean(link),
  };
}

/**
 * Construye un dossier táctico completo en Markdown listo para descargar o compartir.
 */
export function buildTacticalReportMarkdown(params: {
  deck: DeckRecommendation;
  analysis?: DeckTacticalAnalysis;
  accountTag?: string;
}): string {
  const { deck, analysis, accountTag } = params;
  const link = buildClashRoyaleDeckLink(deck.cards.map((c) => c.key));
  const dateStr = new Date().toLocaleDateString('es-ES', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const lines: string[] = [
    `# Dossier Táctico RoyaleStrat — ${deck.nameEs}`,
    '',
    `- **Fecha:** ${dateStr}`,
    ...(accountTag ? [`- **Cuenta analizada:** \`${accountTag}\``] : []),
    `- **Arquetipo:** ${deck.archetypeEs}`,
    `- **Puntaje competitivo:** ${deck.compositeScore} / 100`,
    `- **Elixir medio:** ${deck.costeMedioElixir.toFixed(1)} (Ciclo 4 cartas: ${deck.breakdown.fourCardCycleCost})`,
    `- **Winrate Meta:** ${deck.winrateMeta.toFixed(1)}%`,
    `- **Desglose técnico:** Sinergia ${deck.breakdown.synergyScore}/100 · Curva ${deck.breakdown.elixirCurveScore}/100 · Cobertura ${deck.breakdown.coverageScore}/100`,
    ...(link ? [`- **Enlace directo Clash Royale:** ${link}`] : []),
    '',
    '## Cartas del Mazo (8)',
    '',
    '| Carta | Rareza | Elixir | Nivel | ROI Mejora |',
    '| :--- | :--- | :---: | :---: | :---: |',
    ...deck.cards.map((c) => {
      const levelStr =
        c.ownershipStatus === 'verificado' && c.playerLevel !== null
          ? `Nv. ${c.playerLevel}/${c.maxLevel}${c.evolutionLevel > 0 ? ' (Evo)' : ''}`
          : c.ownershipStatus === 'no_desbloqueada'
            ? 'No desbloqueada'
            : 'Sin verificar';
      const roiStr = typeof c.upgradeRoiScore === 'number' ? `${c.upgradeRoiScore}/100` : '—';
      return `| ${c.nameEs} | ${c.rarity} | ${c.elixir} | ${levelStr} | ${roiStr} |`;
    }),
    '',
  ];

  if (deck.breakdown.matchedSynergies.length > 0) {
    lines.push('## Sinergias Detectadas', '', ...deck.breakdown.matchedSynergies.map((s) => `- ${s}`), '');
  }

  if (analysis) {
    const origen = analysis.source === 'gemini' ? `IA Gemini (${analysis.model || 'servidor'})` : 'Análisis Determinista';
    lines.push(
      `## Análisis Profundo (${origen})`,
      '',
      '### Fortalezas Clave',
      ...analysis.fortalezas.map((f) => `- ${f}`),
      '',
      '### Debilidades y Riesgos',
      ...analysis.debilidades.map((d) => `- ${d}`),
      '',
      '### Plan de Partida por Fases',
      `1. **Apertura en 1x Elixir:** ${analysis.planFases.apertura1x}`,
      `2. **Defensa y Contraataque:** ${analysis.planFases.defensaContraataque}`,
      `3. **Presión en 2x Elixir / Muerte Súbita:** ${analysis.planFases.presion2x}`,
      '',
      '### Matchups Favorables',
      ...analysis.matchups.favorables.map((m) => `- ${m}`),
      '',
      '### Matchups Desfavorables',
      ...analysis.matchups.desfavorables.map((m) => `- ${m}`),
      ''
    );

    if (analysis.prioridadMejoras.length > 0) {
      lines.push(
        '### Prioridad de Mejoras con ROI',
        ...analysis.prioridadMejoras.map((u, i) => `${i + 1}. **${u.carta}** (ROI ${u.roi}/100): ${u.motivo}`),
        ''
      );
    }
  } else {
    lines.push(
      '## Plan de Partida Rápido',
      `1. **Apertura en 1x Elixir:** ${deck.guide.apertura1x}`,
      `2. **Defensa y Contraataque:** ${deck.guide.defensaContraataque}`,
      `3. **Presión en 2x Elixir:** ${deck.guide.presion2x}`,
      ''
    );
  }

  if (deck.flaws.length > 0) {
    lines.push(
      '## Auditoría Estructural',
      ...deck.flaws.map((f) => `- **${f.severity === 'critico' ? 'Crítico' : 'Aviso'} — ${f.title}:** ${f.detail}`),
      ''
    );
  }

  return lines.join('\n');
}

/**
 * Descarga el dossier táctico como archivo .md en el navegador sin abrir ventanas emergentes.
 */
export function downloadTacticalReportMarkdown(params: {
  deck: DeckRecommendation;
  analysis?: DeckTacticalAnalysis;
  accountTag?: string;
}): void {
  const markdown = buildTacticalReportMarkdown(params);
  const slug = params.deck.nameEs
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const filename = `royalestrat-${slug || 'mazo'}.md`;

  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
