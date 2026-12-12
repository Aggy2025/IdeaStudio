import type { LangCode } from '../blockly/sumobotBlocks';
import type { BlocklyPreset, DocChapter } from '../workspace/presets';

export type AppSection =
  | 'home'
  | 'workspace'
  | 'lab'
  | 'ideaplay'
  | 'docs';

export interface NavSectionMeta {
  id: AppSection;
  labelEs: string;
  labelEn: string;
  descEs: string;
  descEn: string;
  keywords: string[];
}

export const NAV_SECTIONS: NavSectionMeta[] = [
  {
    id: 'home',
    labelEs: 'Inicio',
    labelEn: 'Home',
    descEs: 'Pantalla de bienvenida y accesos rápidos para empezar en Sumobot.',
    descEn: 'Welcome screen and quick access to get started with Sumobot.',
    keywords: ['inicio', 'home', 'empezar', 'bienvenida', 'start'],
  },
  {
    id: 'workspace',
    labelEs: 'Programar',
    labelEn: 'Workspace',
    descEs: 'Bloques IdeaScratch, código CircuitPython, consola y simulador del Dojo.',
    descEn: 'IdeaScratch blocks, CircuitPython editor, console, and Dojo simulator.',
    keywords: [
      'espacio',
      'trabajo',
      'workspace',
      'programar',
      'bloques',
      'blocks',
      'blockly',
      'ideascratch',
      'ideacode',
      'python',
      'circuitpython',
      'codigo',
      'code',
      'simulador',
      'simulator',
      'dojo',
      'repl',
      'explorador',
    ],
  },
  {
    id: 'lab',
    labelEs: 'Laboratorio',
    labelEn: 'Laboratory',
    descEs: 'Lectura de sensores en vivo, calibración PDI, entrenador IA (KNN) y Sumo IA.',
    descEn: 'Live sensor readings, PDI calibration, AI trainer (KNN), and Sumo AI.',
    keywords: [
      'laboratorio',
      'lab',
      'sensores',
      'sensors',
      'usb',
      'serial',
      'ultrasonico',
      'ultrasonic',
      'ir',
      'infrarrojo',
      'color',
      'imu',
      'calibracion',
      'pdi',
      'pid',
      'calibration',
      'brujula',
      'compass',
      'giroscopio',
      'gyro',
      'entrenador',
      'ia',
      'ai',
      'trainer',
      'knn',
      'vecinos',
      'acelerometro',
      'impacto',
      'vibracion',
      'camara',
      'camera',
      'teachable',
      'machine',
      'gestos',
      'bluetooth',
      'ble',
      'control',
      'remoto',
    ],
  },
  {
    id: 'ideaplay',
    labelEs: 'Juegos IdeaSense',
    labelEn: 'IdeaSense Games',
    descEs: 'IdeaPlay: minijuegos interactivos para IdeaBoard + Sumobot (Dojo Sumo) e IdeaSense Explorer por USB o pad táctil.',
    descEn: 'IdeaPlay: interactive mini-games for IdeaBoard + Sumobot (Dojo Sumo) and IdeaSense Explorer via USB or touch pad.',
    keywords: [
      'juegos',
      'ideasense',
      'ideaplay',
      'games',
      'jugar',
      'play',
      'explorer',
      'ideaboard',
      'sumo',
      'sumobot',
      'dojo',
      'boot',
      'serial',
      'usb',
      'acelerometro',
      'giroscopio',
      'pantalla completa',
    ],
  },
  {
    id: 'docs',
    labelEs: 'Ayuda',
    labelEn: 'Help & Docs',
    descEs: 'Manual técnico, mapa de pines de IdeaBoard y guías de programación.',
    descEn: 'Technical manual, IdeaBoard pinout reference, and programming guides.',
    keywords: [
      'documentacion',
      'documents',
      'docs',
      'manual',
      'guia',
      'guide',
      'pines',
      'pinout',
      'referencia',
      'ideaboard',
      'ayuda',
      'help',
    ],
  },
];

export interface ResponsiveSearchResults {
  sections: NavSectionMeta[];
  presets: BlocklyPreset[];
  docs: DocChapter[];
}

export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function searchResponsiveMenu(
  rawQuery: string,
  lang: LangCode,
  presets: BlocklyPreset[],
  docs: DocChapter[],
): ResponsiveSearchResults {
  const q = normalizeSearchText(rawQuery);

  if (!q) {
    return {
      sections: NAV_SECTIONS,
      presets: [],
      docs: [],
    };
  }

  const matchingSections = NAV_SECTIONS.filter((sec) => {
    const label = normalizeSearchText(lang === 'es' ? sec.labelEs : sec.labelEn);
    const desc = normalizeSearchText(lang === 'es' ? sec.descEs : sec.descEn);
    const matchesKeyword = sec.keywords.some((kw) => normalizeSearchText(kw).includes(q));
    return label.includes(q) || desc.includes(q) || matchesKeyword;
  });

  const matchingPresets = presets.filter((p) => {
    const title = normalizeSearchText(lang === 'es' ? p.titleEs : p.titleEn);
    const summary = normalizeSearchText(lang === 'es' ? p.summaryEs : p.summaryEn);
    return title.includes(q) || summary.includes(q);
  });

  const matchingDocs = docs.filter((d) => {
    const title = normalizeSearchText(lang === 'es' ? d.titleEs : d.titleEn);
    const subtitle = normalizeSearchText(lang === 'es' ? d.subtitleEs : d.subtitleEn);
    const inSections = d.sections.some(
      (s) =>
        normalizeSearchText(s.headingEs).includes(q) ||
        normalizeSearchText(s.headingEn).includes(q) ||
        normalizeSearchText(s.bodyEs).includes(q) ||
        normalizeSearchText(s.bodyEn).includes(q)
    );
    return title.includes(q) || subtitle.includes(q) || inSections;
  });

  return {
    sections: matchingSections,
    presets: matchingPresets,
    docs: matchingDocs,
  };
}
