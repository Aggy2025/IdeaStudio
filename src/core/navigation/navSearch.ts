import type { LangCode } from '../blockly/sumobotBlocks';
import type { BlocklyPreset, DocChapter } from '../workspace/presets';

export type AppSection =
  | 'workspace'
  | 'sensors'
  | 'rover'
  | 'knn'
  | 'sumoia'
  | 'sumoweb'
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
    id: 'workspace',
    labelEs: 'Espacio de Trabajo',
    labelEn: 'Workspace',
    descEs: 'Bloques IdeaScratch, código CircuitPython, consola y simulador del Dojo.',
    descEn: 'IdeaScratch blocks, CircuitPython editor, console, and Dojo simulator.',
    keywords: [
      'espacio',
      'trabajo',
      'workspace',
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
    id: 'sensors',
    labelEs: 'Sensores',
    labelEn: 'Sensors',
    descEs: 'Lectura en vivo por USB de infrarrojos, ultrasonido, color e IMU.',
    descEn: 'Live USB readout for IR, ultrasonic, color, and IMU sensors.',
    keywords: [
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
      'boot',
      'diagnostico',
      'v1',
      'v2',
    ],
  },
  {
    id: 'rover',
    labelEs: 'Calibración PDI',
    labelEn: 'PDI Calibration',
    descEs: 'Brújula, control de rumbo recto con giroscopio y ajuste KP/KD/KI.',
    descEn: 'Compass heading control with gyroscope stabilization and KP/KD/KI tuning.',
    keywords: [
      'calibracion',
      'pdi',
      'pid',
      'calibration',
      'brujula',
      'compass',
      'rumbo',
      'heading',
      'giroscopio',
      'gyro',
      'imu',
      'rover',
      'secuencia',
    ],
  },
  {
    id: 'knn',
    labelEs: 'Entrenador IA',
    labelEn: 'AI Trainer',
    descEs: 'Enseña al robot a reconocer golpes, giros y vibraciones con ejemplos (KNN).',
    descEn: 'Teach your robot to recognize impacts, turns, and vibration using KNN examples.',
    keywords: [
      'entrenador',
      'ia',
      'ai',
      'trainer',
      'knn',
      'vecinos',
      'imu',
      'acelerometro',
      'impacto',
      'vibracion',
      'machine learning',
      'aprendizaje',
    ],
  },
  {
    id: 'sumoia',
    labelEs: 'Sumo IA',
    labelEn: 'Sumo AI',
    descEs: 'Controla el Sumobot por Bluetooth usando señas con tu cámara y Teachable Machine.',
    descEn: 'Control your Sumobot over Bluetooth using camera gestures and Teachable Machine.',
    keywords: [
      'sumo',
      'ia',
      'ai',
      'camara',
      'camera',
      'teachable',
      'machine',
      'gestos',
      'tarjetas',
      'vision',
      'bluetooth',
      'ble',
      'ideasense',
    ],
  },
  {
    id: 'sumoweb',
    labelEs: 'Control BLE',
    labelEn: 'BLE Remote',
    descEs: 'Control remoto Bluetooth en vivo con botones, teclado y velocidad regulable.',
    descEn: 'Live Bluetooth remote control with directional pad, keyboard, and speed slider.',
    keywords: [
      'control',
      'ble',
      'bluetooth',
      'remoto',
      'remote',
      'sumoweb',
      'sumo web',
      'teclado',
      'flechas',
      'wasd',
      'velocidad',
      'manejar',
    ],
  },
  {
    id: 'docs',
    labelEs: 'Documentación',
    labelEn: 'Documents',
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

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function searchResponsiveMenu(
  query: string,
  lang: LangCode,
  presets: BlocklyPreset[],
  docs: DocChapter[],
): ResponsiveSearchResults {
  const q = normalizeSearchText(query);
  if (!q) {
    return {
      sections: NAV_SECTIONS,
      presets: [],
      docs: [],
    };
  }

  const tokens = q.split(/\s+/).filter(Boolean);
  const matchesAll = (haystack: string) => {
    const norm = normalizeSearchText(haystack);
    return tokens.every((tok) => norm.includes(tok));
  };

  const sections = NAV_SECTIONS.filter((sec) =>
    matchesAll(
      [
        sec.labelEs,
        sec.labelEn,
        sec.descEs,
        sec.descEn,
        ...sec.keywords,
      ].join(' '),
    ),
  );

  const matchedPresets = presets
    .filter((p) =>
      matchesAll(
        lang === 'es'
          ? `${p.titleEs} ${p.summaryEs} ${p.titleEn}`
          : `${p.titleEn} ${p.summaryEn} ${p.titleEs}`,
      ),
    )
    .slice(0, 6);

  const matchedDocs = docs
    .filter((d) =>
      matchesAll(
        [
          d.titleEs,
          d.titleEn,
          d.subtitleEs,
          d.subtitleEn,
          ...d.sections.map((s) => `${s.headingEs} ${s.headingEn}`),
        ].join(' '),
      ),
    )
    .slice(0, 6);

  return {
    sections,
    presets: matchedPresets,
    docs: matchedDocs,
  };
}
