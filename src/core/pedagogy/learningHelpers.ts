import type { LangCode } from '../blockly/sumobotBlocks';
import type { SimulatorHardwareState } from '../simulator/sumobotEngine';

export type RobotBehaviorTone =
  | 'neutral'
  | 'warning'
  | 'attack'
  | 'success'
  | 'danger';

export interface RobotBehaviorExplanation {
  title: string;
  detail: string;
  tone: RobotBehaviorTone;
}

export interface FriendlyErrorHint {
  title: string;
  hint: string;
}

function describeMotorMotion(m1: number, m2: number, lang: LangCode): string {
  const isEs = lang === 'es';
  const eps = 0.06;
  const moving1 = Math.abs(m1) > eps;
  const moving2 = Math.abs(m2) > eps;

  if (!moving1 && !moving2) {
    return isEs ? 'motores detenidos' : 'motors stopped';
  }
  if (m1 > eps && m2 > eps) {
    if (Math.abs(m1 - m2) < 0.15) {
      return isEs ? 'avanzando hacia adelante' : 'driving forward';
    }
    return m1 > m2
      ? isEs
        ? 'avanzando y girando a la derecha'
        : 'curving right'
      : isEs
        ? 'avanzando y girando a la izquierda'
        : 'curving left';
  }
  if (m1 < -eps && m2 < -eps) {
    return isEs ? 'retrocediendo' : 'reversing';
  }
  if (m1 * m2 < 0) {
    return m1 > 0
      ? isEs
        ? 'girando sobre su eje a la derecha'
        : 'spinning right in place'
      : isEs
        ? 'girando sobre su eje a la izquierda'
        : 'spinning left in place';
  }
  return isEs ? 'girando suavemente' : 'turning gently';
}

export function explainRobotBehavior(
  hardware: SimulatorHardwareState,
  simRunning: boolean,
  lang: LangCode,
  purpose: 'battle' | 'test' = 'battle',
): RobotBehaviorExplanation {
  const isEs = lang === 'es';
  const motion = describeMotorMotion(hardware.motor1, hardware.motor2, lang);

  if (hardware.outOfRing) {
    if (purpose === 'test') {
      return {
        tone: 'warning',
        title: isEs ? 'Fuera del anillo blanco (Prueba libre)' : 'Outside white ring (Free test)',
        detail: isEs
          ? `La prueba continúa sin detenerse. Estado actual: ${motion}.`
          : `Test continues without stopping. Current motion: ${motion}.`,
      };
    }
    return {
      tone: 'danger',
      title: isEs ? '¡Salió del Dojo!' : 'Exited the Dojo!',
      detail: isEs
        ? 'El robot cruzó el anillo blanco. Prueba detectar la línea antes o retroceder más rápido.'
        : 'The robot crossed the white border ring. Try detecting the line earlier or reversing faster.',
    };
  }

  if (purpose === 'battle' && hardware.opponentOutOfRing) {
    return {
      tone: 'success',
      title: isEs ? '¡Sacaste al rival del ring!' : 'Opponent pushed out!',
      detail: isEs
        ? 'Tu robot logró empujar al oponente fuera del borde blanco.'
        : 'Your robot pushed the opponent across the white border ring.',
    };
  }

  if (!simRunning) {
    return {
      tone: 'neutral',
      title: isEs ? 'Robot listo para probar' : 'Robot ready to test',
      detail:
        purpose === 'test'
          ? isEs
            ? 'Modo libre activo: prueba motores, giros, NeoPixel o sensores sin reglas de torneo.'
            : 'Free test mode active: test motors, turns, NeoPixel, or sensors without tournament rules.'
          : isEs
            ? 'Pulsa "Iniciar Simulador" para ver en vivo qué detectan los sensores y por qué se mueve.'
            : 'Press "Play Sim" to see live what the sensors detect and why the robot moves.',
    };
  }

  const whiteSensors = hardware.irSensors.filter((s) => s.onWhite).map((s) => s.label);
  if (whiteSensors.length > 0) {
    return {
      tone: 'warning',
      title: isEs
        ? `Borde blanco detectado (${whiteSensors.join(', ')})`
        : `White border detected (${whiteSensors.join(', ')})`,
      detail:
        purpose === 'test'
          ? isEs
            ? `Lectura IR activa sobre la línea blanca; motores: ${motion}.`
            : `IR reading active over white line; motors: ${motion}.`
          : isEs
            ? `Para no salirse del Dojo, el robot responde: ${motion}.`
            : `To stay inside the Dojo, the robot is ${motion}.`,
    };
  }

  if (hardware.ultrasonicCm > 0 && hardware.ultrasonicCm <= 45) {
    return {
      tone: purpose === 'test' ? 'neutral' : 'attack',
      title:
        purpose === 'test'
          ? isEs
            ? `Obstáculo frente al HC-SR04 (${hardware.ultrasonicCm.toFixed(0)} cm)`
            : `Object ahead of HC-SR04 (${hardware.ultrasonicCm.toFixed(0)} cm)`
          : isEs
            ? `Rival detectado al frente (${hardware.ultrasonicCm.toFixed(0)} cm)`
            : `Opponent spotted ahead (${hardware.ultrasonicCm.toFixed(0)} cm)`,
      detail:
        purpose === 'test'
          ? isEs
            ? `El sensor ultrasónico mide ${hardware.ultrasonicCm.toFixed(1)} cm; el robot está ${motion}.`
            : `Ultrasonic sensor reads ${hardware.ultrasonicCm.toFixed(1)} cm; robot is ${motion}.`
          : isEs
            ? `El sensor de distancia ve al oponente y el robot está ${motion}.`
            : `The distance sensor sees the opponent and the robot is ${motion}.`,
    };
  }

  return {
    tone: 'neutral',
    title:
      purpose === 'test'
        ? isEs
          ? 'Probando código en modo libre'
          : 'Running free test script'
        : isEs
          ? 'Buscando al rival en la arena'
          : 'Scanning the arena for opponent',
    detail: isEs
      ? `Piso negro seguro y nada al frente; el robot está ${motion}.`
      : `Safe black floor and clear ahead; the robot is ${motion}.`,
  };
}

export function explainFriendlyError(
  rawMessage: string,
  lang: LangCode,
): FriendlyErrorHint | null {
  const text = rawMessage.trim();
  if (!text) return null;
  const lower = text.toLowerCase();
  const isEs = lang === 'es';

  if (lower.includes('syntaxerror') || lower.includes("expected ':'") || lower.includes('invalid syntax')) {
    return {
      title: isEs ? 'Error de escritura en Python' : 'Python spelling / syntax typo',
      hint: isEs
        ? 'Revisa si olvidaste poner dos puntos ":" al final de un if, elif, else o while, o si falta cerrar un paréntesis ")".'
        : 'Check for a missing ":" at the end of an if/elif/else/while line, or an unclosed parenthesis ")".',
    };
  }

  if (lower.includes('indentationerror') || lower.includes('indent')) {
    return {
      title: isEs ? 'Desorden en los espacios de la línea' : 'Line spacing (indentation) mismatch',
      hint: isEs
        ? 'En Python las instrucciones dentro de un "if" o "while" deben empezar con la misma cantidad de espacios a la izquierda.'
        : 'In Python, lines inside an "if" or "while" block must line up with the same left indentation.',
    };
  }

  const nameMatch = text.match(/NameError:\s*(?:name\s+)?['"]?([A-Za-z0-9_]+)['"]?/i);
  if (lower.includes('nameerror') || nameMatch) {
    const symbol = nameMatch?.[1];
    return {
      title: isEs
        ? symbol
          ? `No se reconoce "${symbol}"`
          : 'Nombre o variable desconocida'
        : symbol
          ? `Unknown name "${symbol}"`
          : 'Unknown variable or function name',
      hint: isEs
        ? 'Revisa si la palabra está escrita exactamente igual (mayúsculas/minúsculas) o si olvidaste crear esa variable antes.'
        : 'Check exact spelling and capitalization, or make sure the variable is defined before using it.',
    };
  }

  if (lower.includes('importerror') || lower.includes('modulenotfounderror') || lower.includes('no module named')) {
    return {
      title: isEs ? 'Falta una librería en la placa' : 'Missing library on the board',
      hint: isEs
        ? 'Asegúrate de que la carpeta "lib" de tu unidad CIRCUITPY tenga archivos como ideaboard.mpy o hcsr04.mpy.'
        : 'Make sure your CIRCUITPY "lib" folder includes the required module files (such as ideaboard.mpy or hcsr04.mpy).',
    };
  }

  if (lower.includes('zerodivisionerror') || lower.includes('division by zero')) {
    return {
      title: isEs ? 'División entre cero' : 'Division by zero',
      hint: isEs
        ? 'Una división tiene 0 abajo. Verifica el valor antes de dividir.'
        : 'A number was divided by 0. Guard against zero before dividing.',
    };
  }

  if (lower.includes('typeerror') || lower.includes('valueerror')) {
    return {
      title: isEs ? 'Dato con formato incompatible' : 'Incompatible data type or value',
      hint: isEs
        ? 'Revisa si estás mezclando texto con números o enviando un valor fuera de rango (por ejemplo, motores fuera de -1 a 1).'
        : 'Check if text and numbers are mixed, or if a sensor/motor value is out of range.',
    };
  }

  if (
    lower.includes('failed to open serial port') ||
    lower.includes('already open') ||
    lower.includes('networkerror') ||
    lower.includes('device has been lost')
  ) {
    return {
      title: isEs ? 'El puerto USB está ocupado o se soltó' : 'USB port is busy or disconnected',
      hint: isEs
        ? 'Cierra otros programas que usen la placa (como Mu, Thonny o Arduino), desconecta el cable USB y vuelve a conectarlo.'
        : 'Close other editors using the board (such as Mu, Thonny, or Arduino), unplug the USB cable, and reconnect it.',
    };
  }

  if (lower.includes('no port selected') || lower.includes('notfounderror')) {
    return {
      title: isEs ? 'No seleccionaste ninguna placa' : 'No USB board was selected',
      hint: isEs
        ? 'Cuando aparezca la ventana del navegador, haz clic sobre "IdeaBoard" o "CIRCUITPY" y luego pulsa Conectar.'
        : 'When the browser dialog appears, select your IdeaBoard / CIRCUITPY device and click Connect.',
    };
  }

  if (lower.includes('web serial')) {
    return {
      title: isEs ? 'Este navegador no soporta conexión USB' : 'This browser does not support USB Web Serial',
      hint: isEs
        ? 'Abre IdeaStudio usando Google Chrome o Microsoft Edge en una computadora.'
        : 'Open IdeaStudio in desktop Google Chrome or Microsoft Edge.',
    };
  }

  if (lower.includes('solo-lectura') || lower.includes('read-only')) {
    return {
      title: isEs ? 'La unidad USB protege los archivos' : 'USB storage is read-only',
      hint: isEs
        ? 'Pulsa "Correr" para probar tu código directo en memoria, o usa "Abrir CIRCUITPY" en el Explorador para guardar el archivo.'
        : 'Press "Run" to test directly on the board, or use "Open CIRCUITPY" in the Explorer to save the file.',
    };
  }

  if (lower.includes('repl') && lower.includes('>>>')) {
    return {
      title: isEs ? 'La placa sigue ocupada o esperando' : 'Board did not respond to REPL prompt',
      hint: isEs
        ? 'Pulsa "Reiniciar (Ctrl+D)" o desconecta y vuelve a conectar el cable USB.'
        : 'Try "Reboot (Ctrl+D)" or unplug and reconnect the USB cable.',
    };
  }

  return null;
}

export function checkReplSnippetError(rawCmd: string): string | null {
  const cmd = rawCmd.trim();
  if (!cmd) return null;

  if (/^(if|elif|else|while|for|def)\b/.test(cmd) && !cmd.includes(':')) {
    return "SyntaxError: expected ':'";
  }

  let parens = 0;
  let inQuote: '"' | "'" | null = null;
  for (let i = 0; i < cmd.length; i++) {
    const ch = cmd[i];
    if (inQuote) {
      if (ch === inQuote && cmd[i - 1] !== '\\') inQuote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
    } else if (ch === '(') {
      parens++;
    } else if (ch === ')') {
      parens--;
      if (parens < 0) return 'SyntaxError: invalid syntax (unmatched closing parenthesis)';
    }
  }
  if (inQuote || parens !== 0) {
    return 'SyntaxError: invalid syntax (unclosed quote or parenthesis)';
  }

  if (/(?:^|[^/])\/\s*0(?:\.0+)?(?:\s|$|[),])/.test(cmd)) {
    return 'ZeroDivisionError: division by zero';
  }

  return null;
}
