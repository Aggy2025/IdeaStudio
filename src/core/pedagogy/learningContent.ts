import type { LangCode } from '../blockly/sumobotBlocks';

export interface Mission {
  id: string;
  levelId: number;
  titleEs: string;
  titleEn: string;
  descEs: string;
  descEn: string;
  objectiveEs: string;
  objectiveEn: string;
  hintEs: string;
  hintEn: string;
  presetId?: string;
  successCheck?: (simState: { ultrasonicCm: number; motor1: number; motor2: number; irDetected: boolean }) => boolean;
}

export interface LearningLevel {
  id: number;
  titleEs: string;
  titleEn: string;
  summaryEs: string;
  summaryEn: string;
  badgeEs: string;
  badgeEn: string;
  missions: Mission[];
}

export interface GlossaryItem {
  termEs: string;
  termEn: string;
  defEs: string;
  defEn: string;
  category: 'hardware' | 'sensor' | 'code' | 'rules';
}

export const LEARNING_LEVELS: LearningLevel[] = [
  {
    id: 1,
    titleEs: 'Nivel 1 · Conoce tu robot',
    titleEn: 'Level 1 · Meet Your Robot',
    summaryEs: 'Descubre los componentes de la IdeaBoard, motores Microgear y cómo dar tu primer paso.',
    summaryEn: 'Discover IdeaBoard components, Microgear motors, and how to take your first step.',
    badgeEs: 'Principiante',
    badgeEn: 'Beginner',
    missions: [
      {
        id: 'm1_hello_pixel',
        levelId: 1,
        titleEs: 'Misión 1.1: El despertar del LED RGB',
        titleEn: 'Mission 1.1: Awakening the RGB LED',
        descEs: 'Programa el LED NeoPixel de la IdeaBoard para que brille en color verde al encender.',
        descEn: 'Program the IdeaBoard NeoPixel LED to glow green on startup.',
        objectiveEs: 'Enciende el LED NeoPixel con valores R=0, G=255, B=0.',
        objectiveEn: 'Turn on the NeoPixel LED with R=0, G=255, B=0.',
        hintEs: 'Usa el bloque "LED NeoPixel RGB" en la categoría IdeaBoard.',
        hintEn: 'Use the "NeoPixel RGB LED" block in the IdeaBoard category.',
        presetId: 'iss_simple',
      },
      {
        id: 'm1_motors_forward',
        levelId: 1,
        titleEs: 'Misión 1.2: Primer avance',
        titleEn: 'Mission 1.2: First Forward Motion',
        descEs: 'Haz que los motores del Sumobot giren hacia adelante durante medio segundo.',
        descEn: 'Make Sumobot motors run forward for half a second.',
        objectiveEs: 'Mueve ambos motores a potencia 0.5 y espera 0.5 segundos.',
        objectiveEn: 'Set both motors to 0.5 power and wait 0.5 seconds.',
        hintEs: 'Combina bloques de Sumobot "Avanzar" con "Esperar".',
        hintEn: 'Combine Sumobot "Move Forward" blocks with "Wait".',
        presetId: 'sumo_forward',
      },
    ],
  },
  {
    id: 2,
    titleEs: 'Nivel 2 · Sentir el entorno',
    titleEn: 'Level 2 · Sensing the Environment',
    summaryEs: 'Aprende a usar los sensores de suelo infrarrojos (IR) para no caerte del dojo y el sensor ultrasónico HC-SR04 para ubicar rivales.',
    summaryEn: 'Learn to use infrared (IR) floor sensors to stay in the dojo and the HC-SR04 ultrasonic sensor to find rivals.',
    badgeEs: 'Intermedio',
    badgeEn: 'Intermediate',
    missions: [
      {
        id: 'm2_white_line',
        levelId: 2,
        titleEs: 'Misión 2.1: Detector de borde blanco',
        titleEn: 'Mission 2.1: White Border Detector',
        descEs: 'Programa a tu Sumobot para retroceder y girar al detectar la línea blanca del dojo.',
        descEn: 'Program your Sumobot to reverse and turn upon detecting the white dojo border.',
        objectiveEs: 'Detecta cuando el umbral IR sea menor a 10000 (línea blanca) y retroceda.',
        objectiveEn: 'Detect when the IR threshold is below 10000 (white line) and reverse.',
        hintEs: 'Usa el bloque condicional "si detecta línea blanca" y coloca una acción de retroceso.',
        hintEn: 'Use the conditional block "if white line detected" and add a reverse action.',
        presetId: 'sumo_tactical',
      },
      {
        id: 'm2_ultrasonic_scan',
        levelId: 2,
        titleEs: 'Misión 2.2: Escaneo ultrasónico',
        titleEn: 'Mission 2.2: Ultrasonic Scanning',
        descEs: 'Mide la distancia al oponente con el sensor HC-SR04 y ataca si está a menos de 38 cm.',
        descEn: 'Measure distance to the opponent with the HC-SR04 and attack if within 38 cm.',
        objectiveEs: 'Crea una rutina donde si la distancia es menor a 38 cm, el robot avance a máxima potencia.',
        objectiveEn: 'Create a routine where if distance is under 38 cm, the robot moves forward at max power.',
        hintEs: 'Usa el bloque de comparación con "distancia ultrasónico (cm)".',
        hintEn: 'Use the comparison block with "ultrasonic distance (cm)".',
        presetId: 'sumo_ultrasonic',
      },
    ],
  },
  {
    id: 3,
    titleEs: 'Nivel 3 · Estrategia de combate',
    titleEn: 'Level 3 · Combat Strategy',
    summaryEs: 'Domina las técnicas oficiales Shikiri: búsqueda circular, oscilaciones para desestabilizar al rival y protección del dojo.',
    summaryEn: 'Master official Shikiri combat techniques: circular search, oscillations to unbalance the rival, and dojo defense.',
    badgeEs: 'Avanzado',
    badgeEn: 'Advanced',
    missions: [
      {
        id: 'm3_circular_scan',
        levelId: 3,
        titleEs: 'Misión 3.1: Giro de escaneo 360°',
        titleEn: 'Mission 3.1: 360° Scan Turn',
        descEs: 'Realiza un giro sobre su propio eje para barrer el dojo con el sensor ultrasónico antes de avanzar.',
        descEn: 'Perform an axial spin to sweep the dojo with the ultrasonic sensor before charging.',
        objectiveEs: 'Gira a la izquierda durante 0.4s y luego evalúa distancia.',
        objectiveEn: 'Spin left for 0.4s and then evaluate distance.',
        hintEs: 'Combina el bloque Sumobot "Girar izquierda" con el lector de distancia.',
        hintEn: 'Combine the Sumobot "Turn Left" block with the distance reader.',
        presetId: 'sumo_scan360',
      },
    ],
  },
  {
    id: 4,
    titleEs: 'Nivel 4 · Control avanzado',
    titleEn: 'Level 4 · Advanced Control',
    summaryEs: 'Aprovecha el giroscopio LSM6DS3TR-C para avanzar en línea recta perfecta (PDI) y entrena IA por gestos.',
    summaryEn: 'Leverage the LSM6DS3TR-C gyroscope to drive in a perfect straight line (PID) and train gesture AI.',
    badgeEs: 'Experto',
    badgeEn: 'Expert',
    missions: [
      {
        id: 'm4_gyro_straight',
        levelId: 4,
        titleEs: 'Misión 4.1: Rumbo recto con giroscopio',
        titleEn: 'Mission 4.1: Gyro Straight Heading',
        descEs: 'Usa el ángulo acumulado del giroscopio para corregir desvíos en los motores.',
        descEn: 'Use accumulated gyro angle to correct motor drift.',
        objectiveEs: 'Calibra el rumbo de referencia y ajusta el PDI en la sección Calibración PDI.',
        objectiveEn: 'Calibrate reference heading and tune PID in the PDI Calibration section.',
        hintEs: 'Visita la sección Calibración PDI en el menú principal.',
        hintEn: 'Visit the PDI Calibration section in the main menu.',
        presetId: 'rover_pdi',
      },
    ],
  },
];

export const GLOSSARY: GlossaryItem[] = [
  {
    termEs: 'PDI (PID)',
    termEn: 'PID Controller',
    defEs: 'Controlador Proporcional-Derivativo-Integral que ayuda al Sumobot a mantener una trayectoria en línea recta usando el giroscopio sin desviarse.',
    defEn: 'Proportional-Derivative-Integral controller helping the Sumobot maintain a straight trajectory using the gyroscope.',
    category: 'code',
  },
  {
    termEs: 'IdeaBoard',
    termEn: 'IdeaBoard',
    defEs: 'Placa de desarrollo con microcontrolador ESP32 y CircuitPython, diseñada por CENFOTEC para robótica educativa.',
    defEn: 'ESP32 development board with CircuitPython, designed by CENFOTEC for educational robotics.',
    category: 'hardware',
  },
  {
    termEs: 'Sensor Infrarrojo (IR)',
    termEn: 'Infrared Sensor (IR)',
    defEs: 'Sensor de suelo que distingue entre el dojo negro (valor alto) y el borde blanco (valor bajo < 10000) para evitar caídas.',
    defEn: 'Floor sensor distinguishing between the black dojo (high value) and the white border (low value < 10000) to prevent falls.',
    category: 'sensor',
  },
  {
    termEs: 'HC-SR04',
    termEn: 'HC-SR04 Ultrasonic',
    defEs: 'Sensor de distancia por ultrasonido que rebota ondas sonoras para detectar oponentes hasta a 40 cm.',
    defEn: 'Ultrasonic distance sensor bouncing sound waves to detect opponents up to 40 cm away.',
    category: 'sensor',
  },
  {
    termEs: 'Shikiri',
    termEn: 'Shikiri Start Positions',
    defEs: 'Posiciones de inicio oficiales en el combate de Sumo: Frente a frente, Lado a lado o Espalda con espalda.',
    defEn: 'Official starting positions in Sumo combat: Face to face, Side by side, or Back to back.',
    category: 'rules',
  },
  {
    termEs: 'REPL',
    termEn: 'REPL Prompt',
    defEs: 'Consola interactiva de Python (>>>) que permite ejecutar código y ver mensajes impresos en tiempo real por USB.',
    defEn: 'Interactive Python shell (>>>) allowing real-time code execution and debug print outputs over USB.',
    category: 'code',
  },
];
