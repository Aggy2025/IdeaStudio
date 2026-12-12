import * as Blockly from 'blockly';
import * as EnLocale from 'blockly/msg/en';
import * as EsLocale from 'blockly/msg/es';
import { Order, pythonGenerator, type PythonGenerator } from 'blockly/python';
import {
  stripBlockMarkersAndBuildLineMap,
  type StrippedCodeWithBlockMap,
} from './blockLineMap';

export type LangCode = 'es' | 'en';

let customFieldsRegistered = false;
let blocksRegistered = false;
let generatorsRegistered = false;
let currentBlockLang: LangCode = 'es';
let timerCounter = 0;

/* ============================================================================
 * 1. IdeaScratch v4.37 EN / ES Messages & Tooltips
 * ============================================================================ */

const BLOCK_MESSAGES: Record<LangCode, Record<string, string>> = {
  en: {
    CAT_CONTROL: 'Control',
    CAT_LOGIC: 'Logic',
    CAT_MATH: 'Math',
    CAT_TEXT: 'Text',
    CAT_VARIABLES: 'Variables',
    CAT_FUNCTIONS: 'Functions',
    CAT_LISTS: 'Lists',
    CAT_IDEABOARD: 'IdeaBoard',
    CAT_PIXEL: 'Pixel',
    CAT_MOTOR: 'Motor',
    CAT_SERVO: 'Servo',
    CAT_PINS: 'Pins',
    CAT_DATA: 'Data',
    CAT_BUTTON: 'Button',
    CAT_IOT: 'IoT',
    CAT_DASHBOARD: 'Dashboard',
    CAT_SUMOBOT: 'Sumobot',
    CAT_MOTION: 'Motion',
    CAT_INFRARED: 'Infrared',
    CAT_ULTRASONIC: 'Ultrasonic',
    CAT_ACCELGYRO: 'Accel/Gyro',
    CAT_SUMOBOTV2: 'SumoBot v2',
    CAT_SUMOV2_SETUP: 'Setup',
    CAT_SUMOV2_SENSORS: 'Sensors',
    CAT_SUMOV2_COLOR: 'Color',
    CAT_EXPLORER: 'Explorer',
    CAT_EXPLORER_SETUP: 'Setup',
    CAT_EXPLORER_MATRIX: 'Matrix',
    CAT_EXPLORER_SENSORS: 'Sensors',
    CAT_EXPLORER_BUTTONS: 'Buttons',

    // Control & Basics
    TIME_SLEEP_MSG: 'Wait %1 seconds',
    CONTROLS_FOREVER_MSG: 'Forever %1 %2',
    CONTROLS_EVERY_MSG: 'Every %1 seconds %2 %3',
    TOOLTIP_CONTROLS_EVERY:
      'Non-blocking timer: runs inner blocks every N seconds (must be inside a Forever loop)',
    TEXT_TO_NUMBER_MSG: 'convert %1 to number',
    TOOLTIP_TEXT_TO_NUMBER:
      'Convert text (e.g. a dashboard or MQTT value) into a number so it can be used in number slots. Non-numeric text becomes 0.',

    // IdeaBoard
    IB_PIXEL_MSG: 'Set Pixel to %1',
    IB_PIXEL_RED: '🔴 Red',
    IB_PIXEL_GREEN: '🟢 Green',
    IB_PIXEL_BLUE: '🔵 Blue',
    IB_PIXEL_YELLOW: '🟡 Yellow',
    IB_PIXEL_PURPLE: '🟣 Purple',
    IB_PIXEL_WHITE: '⚪ White',
    IB_PIXEL_OFF: '⚫ Off',
    IB_MOTORS_MSG: 'Set Motors  Motor 1 %1  Motor 2 %2',
    IB_BRIGHTNESS_MSG: 'Set Pixel Brightness %1',
    IB_ARCOIRIS_MSG: 'Set Pixel Rainbow Color %1',
    IB_SERVO_SETUP_MSG: 'Set up Servo %1 on pin %2',
    IB_SERVO_ANGLE_MSG: 'Set %1 angle to %2 degrees',
    IB_DIGITAL_IN_SETUP_MSG: 'Set up Digital Input %1 on pin %2 pull %3',
    IB_DIGITAL_IN_PULL_UP: 'Up',
    IB_DIGITAL_IN_PULL_DOWN: 'Down',
    IB_DIGITAL_IN_PULL_NONE: 'None',
    IB_DIGITAL_IN_READ_MSG: '%1 value',
    IB_DIGITAL_OUT_SETUP_MSG: 'Set up Digital Output %1 on pin %2',
    IB_DIGITAL_OUT_WRITE_MSG: 'Set %1 to %2',
    IB_ANALOG_IN_SETUP_MSG: 'Set up Analog Input %1 on pin %2',
    IB_ANALOG_IN_READ_MSG: '%1 value',
    IB_ANALOG_OUT_SETUP_MSG: 'Set up Analog Output %1 on pin %2',
    IB_ANALOG_OUT_WRITE_MSG: 'Set %1 to %2',
    IB_MAP_RANGE_MSG: 'Map %1 from %2 – %3 to %4 – %5',
    IB_EVENT_HANDLER_MSG: 'Check Boot button events %1 %2',
    IB_EVENT_STATE_MSG: 'Event is %1',
    IB_EVENT_STATE_PRESSED: 'pressed',
    IB_EVENT_STATE_RELEASED: 'released',

    // Data log
    DATA_LOG_CONTAINER_MSG: 'Log Values',
    DATA_LOG_ITEM_MSG: 'value',
    DATA_LOG_MSG: 'Log to file',
    DATA_LOG_VALUE: 'value',

    // IoT / MQTT
    MQTT_SETUP_MSG0: 'Set up MQTT client as %1',
    MQTT_SETUP_MSG1: 'WiFi SSID %1 Password %2',
    MQTT_SETUP_MSG2: 'Broker %1 Port %2',
    MQTT_SETUP_MSG3: 'MQTT User %1 Password %2',
    MQTT_SUBSCRIBE_MSG: 'subscribe %1 to topic %2',
    MQTT_LOOP_MSG: 'check %1 for messages',
    MQTT_PUBLISH_MSG0: 'publish on %1',
    MQTT_PUBLISH_MSG1: 'topic %1',
    MQTT_PUBLISH_MSG2: 'message %1',
    MQTT_ON_MESSAGE_MSG0: 'when %1 receives a message',
    MQTT_RECEIVED_MESSAGE_MSG: 'received message',
    MQTT_RECEIVED_TOPIC_MSG: 'received topic',

    // Dashboard
    DASHBOARD_ON_RECEIVE_MSG: 'when dashboard data received',
    DASHBOARD_KEY_MSG: 'received key',
    DASHBOARD_VALUE_MSG: 'received value',
    DASHBOARD_SEND_HEADER: 'send to dashboard',
    DASHBOARD_SEND_KEY_LABEL: 'key',
    DASHBOARD_SEND_VALUE_LABEL: 'value',
    DASHBOARD_SEND_CONTAINER_MSG: 'key:value pairs',
    DASHBOARD_SEND_ITEM_MSG: 'pair',

    // Sumobot
    SUMO_IR_SETUP_MSG0: 'Set up IR sensors',
    SUMO_IR_SETUP_MSG1: 'S1 %1 pin %2',
    SUMO_IR_SETUP_MSG2: 'S2 %1 pin %2',
    SUMO_IR_SETUP_MSG3: 'S3 %1 pin %2',
    SUMO_IR_SETUP_MSG4: 'S4 %1 pin %2',
    SUMO_IR_READ_MSG: '%1 IR value',
    SUMO_ULTRASONIC_SETUP_MSG: 'Set up Ultrasonic sensor as %1 TRIG %2 ECHO %3',
    SUMO_ULTRASONIC_READ_MSG: '%1 distance cm',
    SUMO_CALIBRATE_GYRO_MSG: 'Calibrate gyro %1 for %2 seconds',
    SUMO_STRAIGHT_MOVE_MSG: 'Move straight %1 drift %2 for %3 seconds',
    SUMO_TURN_DEGREES_MSG: 'Turn %1 drift %2 %3 degrees at speed %4',
    SUMO_ACCEL_SETUP_MSG: 'Set up Accel/Gyro sensor as %1',
    SUMO_ACCEL_READ_MSG: '%1 acceleration %2',
    SUMO_GYRO_READ_MSG: '%1 gyro %2',

    // SumoBot v2
    SUMOV2_SETUP_MSG: 'Set up SumoBot v2 as %1',
    SUMOV2_IR_READ_MSG: '%1 infrared %2',
    SUMOV2_MEASURE_INFRARED_MSG: '%1 measure infrared',
    SUMOV2_ACCEL_READ_MSG: '%1 acceleration %2',
    SUMOV2_GYRO_READ_MSG: '%1 gyro %2',
    SUMOV2_DETECTOR_MSG: '%1 light detector',
    SUMOV2_LED_MSG: 'set %1 LED to red %2 green %3 blue %4',
    SUMOV2_MEASURE_COLOR_MSG: '%1 measure color',
    SUMOV2_COLOR_TABLE_MSG: 'color table   tolerance %1 margin %2 %3 %4',
    SUMOV2_COLOR_NAME_MSG: 'color name of %1',
    SUMOV2_COLOR_IS_MSG: '%1 is %2',
    SUMOV2_COLOR_NONE: '(no colors)',
    SUMOV2_COLOR_UNKNOWN: 'unknown',
    SUMOV2_COLOR_ROW_MSG: 'color %1 red %2 green %3 blue %4',

    // Explorer (IdeaSense)
    EXPLORER_SETUP_MSG: 'Set up IdeaSense Explorer',
    EXPLORER_MATRIX_DRAW_MSG: 'Draw matrix',
    EXPLORER_DRAW_ICON_MSG: 'Draw icon %1',
    EXPLORER_ICON_ARROW_UP: 'Arrow Up',
    EXPLORER_ICON_ARROW_DOWN: 'Arrow Down',
    EXPLORER_ICON_ARROW_LEFT: 'Arrow Left',
    EXPLORER_ICON_ARROW_RIGHT: 'Arrow Right',
    EXPLORER_ICON_HEART: 'Heart',
    EXPLORER_ICON_SMILEY: 'Smiley',
    EXPLORER_ICON_SAD: 'Sad',
    EXPLORER_ICON_SQUARE: 'Square',
    EXPLORER_ICON_DIAMOND: 'Diamond',
    EXPLORER_ICON_CROSS: 'Cross',
    EXPLORER_ICON_CHECK: 'Check',
    EXPLORER_ICON_STAR: 'Star',
    EXPLORER_SHOW_CHAR_MSG: 'Show character %1 on matrix',
    EXPLORER_SCROLL_TEXT_MSG: 'Scroll text %1 speed %2',
    EXPLORER_MATRIX_SET_MSG: 'Set LED x %1 y %2 to %3',
    EXPLORER_MATRIX_ON: 'on',
    EXPLORER_MATRIX_OFF: 'off',
    EXPLORER_MATRIX_FILL_MSG: 'Fill matrix %1',
    EXPLORER_FILL_ON: 'all on',
    EXPLORER_FILL_OFF: 'all off',
    EXPLORER_MATRIX_BRIGHTNESS_MSG: 'Set matrix brightness %1',
    EXPLORER_TEMP_MSG: 'temperature',
    EXPLORER_HUMID_MSG: 'humidity',
    EXPLORER_LIGHT_MSG: 'light level',
    EXPLORER_ACCEL_MSG: 'acceleration %1',
    EXPLORER_GYRO_MSG: 'gyroscope %1',
    EXPLORER_BUTTON_STATE_MSG: 'button %1 %2',
    EXPLORER_BUTTON_STATE_A: 'A',
    EXPLORER_BUTTON_STATE_B: 'B',
    EXPLORER_BUTTON_STATE_C: 'C',
    EXPLORER_BUTTON_STATE_PRESSED: 'pressed',
    EXPLORER_BUTTON_STATE_RELEASED: 'released',
    EXPLORER_BUTTON_STATE_HELD: 'held',

    // Tooltips
    TOOLTIP_IB_PIXEL: 'Set the NeoPixel colour',
    TOOLTIP_IB_MOTORS: 'Set motor speed: 1.0 = full forward, -1.0 = full reverse, 0 = brake',
    TOOLTIP_IB_BRIGHTNESS: 'Set pixel brightness: 0.0 = off, 1.0 = full brightness',
    TOOLTIP_IB_ARCOIRIS: 'Set pixel color using colorwheel: 0–255',
    TOOLTIP_IB_SERVO_SETUP: 'Create a servo on the specified pin',
    TOOLTIP_IB_SERVO_ANGLE: 'Set servo angle: 0 to 180 degrees',
    TOOLTIP_IB_DIGITAL_IN_SETUP: 'Create a digital input pin with optional pull resistor',
    TOOLTIP_IB_DIGITAL_IN_READ: 'Read the value of a digital input (True or False)',
    TOOLTIP_IB_DIGITAL_OUT_SETUP: 'Create a digital output pin',
    TOOLTIP_IB_DIGITAL_OUT_WRITE: 'Set a digital output to True (HIGH) or False (LOW)',
    TOOLTIP_IB_ANALOG_IN_SETUP: 'Create an analog input pin (returns 0–65535)',
    TOOLTIP_IB_ANALOG_IN_READ: 'Read the analog value (0–65535)',
    TOOLTIP_IB_ANALOG_OUT_SETUP: 'Create an analog output (DAC) pin — IO25 or IO26 only',
    TOOLTIP_IB_ANALOG_OUT_WRITE: 'Set DAC output value (0–65535, where 32768 ≈ 1.65V)',
    TOOLTIP_IB_MAP_RANGE: 'Scale a value from one range to another',
    TOOLTIP_IB_EVENT_STATE: 'True if the Boot button event matches the selected state',
    TOOLTIP_SUMO_IR_SETUP: 'Initialize 4 infrared sensors as analog inputs',
    TOOLTIP_SUMO_IR_READ: 'Read the analog value (0–65535) from the selected infrared sensor',
    TOOLTIP_SUMO_ULTRASONIC_SETUP: 'Initialize the HC-SR04 ultrasonic distance sensor',
    TOOLTIP_SUMO_ULTRASONIC_READ: 'Read distance in centimeters from the ultrasonic sensor',
    TOOLTIP_MQTT_SETUP: 'Connect to WiFi and set up an MQTT client',
    TOOLTIP_MQTT_SUBSCRIBE: 'Subscribe to an MQTT topic',
    TOOLTIP_MQTT_LOOP: 'Process incoming MQTT messages — place inside Forever loop',
    TOOLTIP_MQTT_PUBLISH: 'Publish a message to an MQTT topic',
    TOOLTIP_MQTT_ON_MESSAGE: 'Run blocks when an MQTT message is received',
    TOOLTIP_MQTT_RECEIVED_MESSAGE: 'The payload of the last received MQTT message',
    TOOLTIP_MQTT_RECEIVED_TOPIC: 'The topic of the last received MQTT message',
    TOOLTIP_SUMO_CALIBRATE_GYRO: 'Measures gyroscope drift at rest',
    TOOLTIP_SUMO_STRAIGHT_MOVE: 'Drive straight with PID gyro correction',
    TOOLTIP_SUMO_TURN_DEGREES: 'Turn precise degrees using gyroscope',
    TOOLTIP_SUMO_ACCEL_SETUP: 'Initialize the LSM6DS3TRC accelerometer and gyroscope sensor',
    TOOLTIP_SUMO_ACCEL_READ: 'Read accelerometer value in m/s² for the selected axis',
    TOOLTIP_SUMO_GYRO_READ: 'Read gyroscope value in radians/s for the selected axis',
    TOOLTIP_SUMOV2_SETUP: 'Initialize the SumoBot v2 sensor board',
    TOOLTIP_SUMOV2_IR_READ: 'Read one infrared sensor (0-1023)',
    TOOLTIP_SUMOV2_MEASURE_INFRARED: 'Read all four infrared sensors at once as a list',
    TOOLTIP_SUMOV2_ACCEL_READ: 'Read accelerometer value in m/s²',
    TOOLTIP_SUMOV2_GYRO_READ: 'Read gyroscope value in rad/s',
    TOOLTIP_SUMOV2_DETECTOR: 'Read the color detector as a plain light level (0-1023)',
    TOOLTIP_SUMOV2_LED: 'Set the color sensor LED (0-255 each)',
    TOOLTIP_SUMOV2_MEASURE_COLOR: 'Measure surface color as normalized RGB proportions summing to 1',
    TOOLTIP_SUMOV2_COLOR_TABLE: 'Define known reference colors and tolerances',
    TOOLTIP_SUMOV2_COLOR_NAME: 'Closest color name from the table',
    TOOLTIP_SUMOV2_COLOR_IS: 'True if reading matches the chosen color in the table',
    TOOLTIP_SUMOV2_COLOR_ROW: 'One named color entry inside the color table',
    TOOLTIP_DATA_LOG_CONTAINER: 'Add or remove value slots',
    TOOLTIP_DATA_LOG_ITEM: 'A value to include in the log row',
    TOOLTIP_DATA_LOG: 'Append comma-separated values as a row in a CSV file',
    TOOLTIP_EXPLORER_SETUP: 'Initialize the IdeaSense Explorer expansion board',
    TOOLTIP_EXPLORER_MATRIX_DRAW: 'Set the 5×5 LED matrix to a custom pattern',
    TOOLTIP_EXPLORER_DRAW_ICON: 'Set the 5×5 LED matrix to a preset icon pattern',
    TOOLTIP_EXPLORER_SHOW_CHAR: 'Display a letter, number or symbol on the 5×5 LED matrix',
    TOOLTIP_EXPLORER_SCROLL_TEXT: 'Scroll a text string across the 5×5 LED matrix',
    TOOLTIP_EXPLORER_MATRIX_SET: 'Set LED at position x (0–4), y (0–4) on or off',
    TOOLTIP_EXPLORER_MATRIX_FILL: 'Turn all 25 LEDs on or off',
    TOOLTIP_EXPLORER_MATRIX_BRIGHTNESS: 'Set LED matrix brightness (0.0 to 1.0)',
    TOOLTIP_EXPLORER_TEMP: 'Read temperature in °C from IdeaSense',
    TOOLTIP_EXPLORER_HUMID: 'Read relative humidity % from IdeaSense',
    TOOLTIP_EXPLORER_LIGHT: 'Read ambient light level from IdeaSense',
    TOOLTIP_EXPLORER_ACCEL: 'Read accelerometer value in m/s²',
    TOOLTIP_EXPLORER_GYRO: 'Read gyroscope value in rad/s',
    TOOLTIP_EXPLORER_BUTTON_STATE: 'pressed/released = one tick on edge; held = True while pressed',
    TOOLTIP_DASHBOARD_ON_RECEIVE: 'Check if dashboard sent data via serial',
    TOOLTIP_DASHBOARD_KEY: 'The key from the last received dashboard message',
    TOOLTIP_DASHBOARD_VALUE: 'The value from the last received dashboard message',
    TOOLTIP_DASHBOARD_SEND: 'Send key:value pairs to the dashboard',
  },
  es: {
    CAT_CONTROL: 'Control',
    CAT_LOGIC: 'Lógica',
    CAT_MATH: 'Matemáticas',
    CAT_TEXT: 'Texto',
    CAT_VARIABLES: 'Variables',
    CAT_FUNCTIONS: 'Funciones',
    CAT_LISTS: 'Listas',
    CAT_IDEABOARD: 'IdeaBoard',
    CAT_PIXEL: 'Pixel',
    CAT_MOTOR: 'Motor',
    CAT_SERVO: 'Servo',
    CAT_PINS: 'Pines',
    CAT_DATA: 'Datos',
    CAT_BUTTON: 'Botón',
    CAT_IOT: 'IoT',
    CAT_DASHBOARD: 'Dashboard',
    CAT_SUMOBOT: 'Sumobot',
    CAT_MOTION: 'Movimiento',
    CAT_INFRARED: 'Infrarrojo',
    CAT_ULTRASONIC: 'Ultrasónico',
    CAT_ACCELGYRO: 'Acel/Giro',
    CAT_SUMOBOTV2: 'SumoBot v2',
    CAT_SUMOV2_SETUP: 'Configuración',
    CAT_SUMOV2_SENSORS: 'Sensores',
    CAT_SUMOV2_COLOR: 'Color',
    CAT_EXPLORER: 'Explorador',
    CAT_EXPLORER_SETUP: 'Configuración',
    CAT_EXPLORER_MATRIX: 'Matriz',
    CAT_EXPLORER_SENSORS: 'Sensores',
    CAT_EXPLORER_BUTTONS: 'Botones',

    // Control & Basics
    TIME_SLEEP_MSG: 'Esperar %1 segundos',
    CONTROLS_FOREVER_MSG: 'Por Siempre %1 %2',
    CONTROLS_EVERY_MSG: 'Cada %1 segundos %2 %3',
    TOOLTIP_CONTROLS_EVERY:
      'Temporizador no bloqueante: ejecuta los bloques internos cada N segundos (debe estar dentro de un bucle Por Siempre)',
    TEXT_TO_NUMBER_MSG: 'convertir %1 a número',
    TOOLTIP_TEXT_TO_NUMBER:
      'Convertir texto (ej. un valor del panel o de MQTT) en un número para usarlo en ranuras numéricas.',

    // IdeaBoard
    IB_PIXEL_MSG: 'Fijar Pixel a %1',
    IB_PIXEL_RED: '🔴 Rojo',
    IB_PIXEL_GREEN: '🟢 Verde',
    IB_PIXEL_BLUE: '🔵 Azul',
    IB_PIXEL_YELLOW: '🟡 Amarillo',
    IB_PIXEL_PURPLE: '🟣 Morado',
    IB_PIXEL_WHITE: '⚪ Blanco',
    IB_PIXEL_OFF: '⚫ Apagado',
    IB_MOTORS_MSG: 'Fijar Motores  Motor 1 %1  Motor 2 %2',
    IB_BRIGHTNESS_MSG: 'Fijar Brillo del Pixel %1',
    IB_ARCOIRIS_MSG: 'Fijar Color Arcoíris del Pixel %1',
    IB_SERVO_SETUP_MSG: 'Configurar Servo %1 en pin %2',
    IB_SERVO_ANGLE_MSG: 'Fijar ángulo de %1 a %2 grados',
    IB_DIGITAL_IN_SETUP_MSG: 'Configurar Entrada Digital %1 en pin %2 pull %3',
    IB_DIGITAL_IN_PULL_UP: 'Arriba',
    IB_DIGITAL_IN_PULL_DOWN: 'Abajo',
    IB_DIGITAL_IN_PULL_NONE: 'Ninguno',
    IB_DIGITAL_IN_READ_MSG: '%1 valor',
    IB_DIGITAL_OUT_SETUP_MSG: 'Configurar Salida Digital %1 en pin %2',
    IB_DIGITAL_OUT_WRITE_MSG: 'Fijar %1 a %2',
    IB_ANALOG_IN_SETUP_MSG: 'Configurar Entrada Analógica %1 en pin %2',
    IB_ANALOG_IN_READ_MSG: '%1 valor',
    IB_ANALOG_OUT_SETUP_MSG: 'Configurar Salida Analógica %1 en pin %2',
    IB_ANALOG_OUT_WRITE_MSG: 'Fijar %1 a %2',
    IB_MAP_RANGE_MSG: 'Mapear %1 de %2 – %3 a %4 – %5',
    IB_EVENT_HANDLER_MSG: 'Verificar eventos del botón Boot %1 %2',
    IB_EVENT_STATE_MSG: 'Evento es %1',
    IB_EVENT_STATE_PRESSED: 'presionado',
    IB_EVENT_STATE_RELEASED: 'soltado',

    // Data log
    DATA_LOG_CONTAINER_MSG: 'Valores del Log',
    DATA_LOG_ITEM_MSG: 'valor',
    DATA_LOG_MSG: 'Registrar en archivo',
    DATA_LOG_VALUE: 'valor',

    // IoT / MQTT
    MQTT_SETUP_MSG0: 'Configurar cliente MQTT como %1',
    MQTT_SETUP_MSG1: 'WiFi SSID %1 Contraseña %2',
    MQTT_SETUP_MSG2: 'Broker %1 Puerto %2',
    MQTT_SETUP_MSG3: 'MQTT Usuario %1 Contraseña %2',
    MQTT_SUBSCRIBE_MSG: 'suscribir %1 al topic %2',
    MQTT_LOOP_MSG: 'verificar %1 por mensajes',
    MQTT_PUBLISH_MSG0: 'publicar en %1',
    MQTT_PUBLISH_MSG1: 'topic %1',
    MQTT_PUBLISH_MSG2: 'mensaje %1',
    MQTT_ON_MESSAGE_MSG0: 'cuando %1 recibe un mensaje',
    MQTT_RECEIVED_MESSAGE_MSG: 'mensaje recibido',
    MQTT_RECEIVED_TOPIC_MSG: 'topic recibido',

    // Dashboard
    DASHBOARD_ON_RECEIVE_MSG: 'cuando se reciben datos del dashboard',
    DASHBOARD_KEY_MSG: 'clave recibida',
    DASHBOARD_VALUE_MSG: 'valor recibido',
    DASHBOARD_SEND_HEADER: 'enviar al dashboard',
    DASHBOARD_SEND_KEY_LABEL: 'clave',
    DASHBOARD_SEND_VALUE_LABEL: 'valor',
    DASHBOARD_SEND_CONTAINER_MSG: 'pares clave:valor',
    DASHBOARD_SEND_ITEM_MSG: 'par',

    // Sumobot
    SUMO_IR_SETUP_MSG0: 'Configurar sensores IR',
    SUMO_IR_SETUP_MSG1: 'S1 %1 pin %2',
    SUMO_IR_SETUP_MSG2: 'S2 %1 pin %2',
    SUMO_IR_SETUP_MSG3: 'S3 %1 pin %2',
    SUMO_IR_SETUP_MSG4: 'S4 %1 pin %2',
    SUMO_IR_READ_MSG: '%1 valor IR',
    SUMO_ULTRASONIC_SETUP_MSG: 'Configurar sensor ultrasónico como %1 TRIG %2 ECO %3',
    SUMO_ULTRASONIC_READ_MSG: '%1 distancia cm',
    SUMO_CALIBRATE_GYRO_MSG: 'Calibrar giroscopio %1 por %2 segundos',
    SUMO_STRAIGHT_MOVE_MSG: 'Mover recto %1 deriva %2 por %3 segundos',
    SUMO_TURN_DEGREES_MSG: 'Girar %1 deriva %2 %3 grados a velocidad %4',
    SUMO_ACCEL_SETUP_MSG: 'Configurar sensor Acel/Giro como %1',
    SUMO_ACCEL_READ_MSG: '%1 aceleración %2',
    SUMO_GYRO_READ_MSG: '%1 giroscopio %2',

    // SumoBot v2
    SUMOV2_SETUP_MSG: 'Configurar SumoBot v2 como %1',
    SUMOV2_IR_READ_MSG: '%1 infrarrojo %2',
    SUMOV2_MEASURE_INFRARED_MSG: '%1 medir infrarrojos',
    SUMOV2_ACCEL_READ_MSG: '%1 aceleración %2',
    SUMOV2_GYRO_READ_MSG: '%1 giroscopio %2',
    SUMOV2_DETECTOR_MSG: '%1 detector de luz',
    SUMOV2_LED_MSG: 'poner LED de %1 en rojo %2 verde %3 azul %4',
    SUMOV2_MEASURE_COLOR_MSG: '%1 medir color',
    SUMOV2_COLOR_TABLE_MSG: 'tabla de colores   tolerancia %1 margen %2 %3 %4',
    SUMOV2_COLOR_NAME_MSG: 'nombre del color %1',
    SUMOV2_COLOR_IS_MSG: '%1 es %2',
    SUMOV2_COLOR_NONE: '(sin colores)',
    SUMOV2_COLOR_UNKNOWN: 'desconocido',
    SUMOV2_COLOR_ROW_MSG: 'color %1 rojo %2 verde %3 azul %4',

    // Explorer (IdeaSense)
    EXPLORER_SETUP_MSG: 'Configurar IdeaSense Explorer',
    EXPLORER_MATRIX_DRAW_MSG: 'Dibujar matriz',
    EXPLORER_DRAW_ICON_MSG: 'Dibujar icono %1',
    EXPLORER_ICON_ARROW_UP: 'Flecha Arriba',
    EXPLORER_ICON_ARROW_DOWN: 'Flecha Abajo',
    EXPLORER_ICON_ARROW_LEFT: 'Flecha Izquierda',
    EXPLORER_ICON_ARROW_RIGHT: 'Flecha Derecha',
    EXPLORER_ICON_HEART: 'Corazón',
    EXPLORER_ICON_SMILEY: 'Sonrisa',
    EXPLORER_ICON_SAD: 'Triste',
    EXPLORER_ICON_SQUARE: 'Cuadrado',
    EXPLORER_ICON_DIAMOND: 'Diamante',
    EXPLORER_ICON_CROSS: 'Cruz',
    EXPLORER_ICON_CHECK: 'Verificación',
    EXPLORER_ICON_STAR: 'Estrella',
    EXPLORER_SHOW_CHAR_MSG: 'Mostrar carácter %1 en matriz',
    EXPLORER_SCROLL_TEXT_MSG: 'Desplazar texto %1 velocidad %2',
    EXPLORER_MATRIX_SET_MSG: 'Fijar LED x %1 y %2 a %3',
    EXPLORER_MATRIX_ON: 'encendido',
    EXPLORER_MATRIX_OFF: 'apagado',
    EXPLORER_MATRIX_FILL_MSG: 'Llenar matriz %1',
    EXPLORER_FILL_ON: 'todo encendido',
    EXPLORER_FILL_OFF: 'todo apagado',
    EXPLORER_MATRIX_BRIGHTNESS_MSG: 'Fijar brillo de matriz %1',
    EXPLORER_TEMP_MSG: 'temperatura',
    EXPLORER_HUMID_MSG: 'humedad',
    EXPLORER_LIGHT_MSG: 'nivel de luz',
    EXPLORER_ACCEL_MSG: 'aceleración %1',
    EXPLORER_GYRO_MSG: 'giroscopio %1',
    EXPLORER_BUTTON_STATE_MSG: 'botón %1 %2',
    EXPLORER_BUTTON_STATE_A: 'A',
    EXPLORER_BUTTON_STATE_B: 'B',
    EXPLORER_BUTTON_STATE_C: 'C',
    EXPLORER_BUTTON_STATE_PRESSED: 'presionado',
    EXPLORER_BUTTON_STATE_RELEASED: 'soltado',
    EXPLORER_BUTTON_STATE_HELD: 'sostenido',

    // Tooltips
    TOOLTIP_IB_PIXEL: 'Fijar el color del NeoPixel',
    TOOLTIP_IB_MOTORS: 'Velocidad del motor: 1.0 = adelante completo, -1.0 = reversa completa, 0 = freno',
    TOOLTIP_IB_BRIGHTNESS: 'Brillo del pixel: 0.0 = apagado, 1.0 = brillo completo',
    TOOLTIP_IB_ARCOIRIS: 'Color del pixel usando rueda de colores: 0–255',
    TOOLTIP_IB_SERVO_SETUP: 'Crear un servo en el pin especificado',
    TOOLTIP_IB_SERVO_ANGLE: 'Fijar ángulo del servo: 0 a 180 grados',
    TOOLTIP_IB_DIGITAL_IN_SETUP: 'Crear un pin de entrada digital con resistencia pull opcional',
    TOOLTIP_IB_DIGITAL_IN_READ: 'Leer el valor de una entrada digital (True o False)',
    TOOLTIP_IB_DIGITAL_OUT_SETUP: 'Crear un pin de salida digital',
    TOOLTIP_IB_DIGITAL_OUT_WRITE: 'Fijar una salida digital a True (ALTO) o False (BAJO)',
    TOOLTIP_IB_ANALOG_IN_SETUP: 'Crear un pin de entrada analógica (devuelve 0–65535)',
    TOOLTIP_IB_ANALOG_IN_READ: 'Leer el valor analógico (0–65535)',
    TOOLTIP_IB_ANALOG_OUT_SETUP: 'Crear un pin de salida analógica (DAC) — solo IO25 o IO26',
    TOOLTIP_IB_ANALOG_OUT_WRITE: 'Fijar el valor de salida DAC (0–65535)',
    TOOLTIP_IB_MAP_RANGE: 'Escalar un valor de un rango a otro',
    TOOLTIP_IB_EVENT_STATE: 'Verdadero si el evento del botón Boot coincide con el estado seleccionado',
    TOOLTIP_SUMO_IR_SETUP: 'Inicializar 4 sensores infrarrojos como entradas analógicas',
    TOOLTIP_SUMO_IR_READ: 'Leer el valor analógico (0–65535) del sensor infrarrojo seleccionado',
    TOOLTIP_SUMO_ULTRASONIC_SETUP: 'Inicializar el sensor de distancia ultrasónico HC-SR04',
    TOOLTIP_SUMO_ULTRASONIC_READ: 'Leer la distancia en centímetros del sensor ultrasónico',
    TOOLTIP_MQTT_SETUP: 'Conectar a WiFi y configurar un cliente MQTT',
    TOOLTIP_MQTT_SUBSCRIBE: 'Suscribirse a un topic MQTT',
    TOOLTIP_MQTT_LOOP: 'Procesar mensajes MQTT entrantes — colocar dentro del bloque Por Siempre',
    TOOLTIP_MQTT_PUBLISH: 'Publicar un mensaje en un topic MQTT',
    TOOLTIP_MQTT_ON_MESSAGE: 'Ejecutar bloques cuando se recibe un mensaje MQTT',
    TOOLTIP_MQTT_RECEIVED_MESSAGE: 'El contenido del último mensaje MQTT recibido',
    TOOLTIP_MQTT_RECEIVED_TOPIC: 'El topic del último mensaje MQTT recibido',
    TOOLTIP_SUMO_CALIBRATE_GYRO: 'Mide la deriva del giroscopio en reposo',
    TOOLTIP_SUMO_STRAIGHT_MOVE: 'Avanzar recto con corrección PDI del giroscopio',
    TOOLTIP_SUMO_TURN_DEGREES: 'Girar grados precisos usando el giroscopio',
    TOOLTIP_SUMO_ACCEL_SETUP: 'Inicializar el acelerómetro y giroscopio LSM6DS3TRC',
    TOOLTIP_SUMO_ACCEL_READ: 'Leer el valor del acelerómetro en m/s²',
    TOOLTIP_SUMO_GYRO_READ: 'Leer el valor del giroscopio en rad/s',
    TOOLTIP_SUMOV2_SETUP: 'Inicializa la placa de sensores SumoBot v2',
    TOOLTIP_SUMOV2_IR_READ: 'Leer un sensor infrarrojo (0-1023)',
    TOOLTIP_SUMOV2_MEASURE_INFRARED: 'Leer los cuatro sensores infrarrojos a la vez como lista',
    TOOLTIP_SUMOV2_ACCEL_READ: 'Leer acelerómetro en m/s²',
    TOOLTIP_SUMOV2_GYRO_READ: 'Leer giroscopio en rad/s',
    TOOLTIP_SUMOV2_DETECTOR: 'Leer el detector de color como nivel de luz (0-1023)',
    TOOLTIP_SUMOV2_LED: 'Poner el LED del sensor de color (0-255 cada uno)',
    TOOLTIP_SUMOV2_MEASURE_COLOR: 'Medir color de superficie como proporciones R, V, A (suman 1)',
    TOOLTIP_SUMOV2_COLOR_TABLE: 'Define colores conocidos por nombre y tolerancia',
    TOOLTIP_SUMOV2_COLOR_NAME: 'Nombre del color de la tabla más cercano a la lectura',
    TOOLTIP_SUMOV2_COLOR_IS: 'Verdadero si la lectura corresponde al color elegido',
    TOOLTIP_SUMOV2_COLOR_ROW: 'Un color con nombre dentro de la tabla de colores',
    TOOLTIP_DATA_LOG_CONTAINER: 'Agregar o quitar ranuras de valores',
    TOOLTIP_DATA_LOG_ITEM: 'Un valor a incluir en la fila del registro',
    TOOLTIP_DATA_LOG: 'Agregar valores separados por coma en un archivo CSV',
    TOOLTIP_EXPLORER_SETUP: 'Inicializar la placa de expansión IdeaSense Explorer',
    TOOLTIP_EXPLORER_MATRIX_DRAW: 'Fijar la matriz LED 5×5 a un patrón personalizado',
    TOOLTIP_EXPLORER_DRAW_ICON: 'Fijar la matriz LED 5×5 a un patrón de icono predefinido',
    TOOLTIP_EXPLORER_SHOW_CHAR: 'Mostrar una letra, número o símbolo en la matriz LED 5×5',
    TOOLTIP_EXPLORER_SCROLL_TEXT: 'Desplazar texto a través de la matriz LED 5×5',
    TOOLTIP_EXPLORER_MATRIX_SET: 'Fijar LED en posición x (0–4), y (0–4) encendido o apagado',
    TOOLTIP_EXPLORER_MATRIX_FILL: 'Encender o apagar todos los 25 LEDs',
    TOOLTIP_EXPLORER_MATRIX_BRIGHTNESS: 'Fijar brillo de la matriz LED (0.0 a 1.0)',
    TOOLTIP_EXPLORER_TEMP: 'Leer temperatura en °C del IdeaSense',
    TOOLTIP_EXPLORER_HUMID: 'Leer humedad relativa % del IdeaSense',
    TOOLTIP_EXPLORER_LIGHT: 'Leer nivel de luz ambiental del IdeaSense',
    TOOLTIP_EXPLORER_ACCEL: 'Leer aceleración en m/s² para el eje seleccionado',
    TOOLTIP_EXPLORER_GYRO: 'Leer giroscopio en rad/s para el eje seleccionado',
    TOOLTIP_EXPLORER_BUTTON_STATE: 'presionado/soltado = un ciclo al cambiar; sostenido = True mientras se mantiene',
    TOOLTIP_DASHBOARD_ON_RECEIVE: 'Verificar si el dashboard envió datos por serial',
    TOOLTIP_DASHBOARD_KEY: 'La clave del último mensaje recibido del dashboard',
    TOOLTIP_DASHBOARD_VALUE: 'El valor del último mensaje recibido del dashboard',
    TOOLTIP_DASHBOARD_SEND: 'Enviar pares clave:valor al dashboard',
  },
};

/* ============================================================================
 * 2. Custom Fields: FieldMatrix (5x5 LED grid) & FieldColorName (SumoBot v2)
 * ============================================================================ */

class FieldMatrix extends Blockly.Field<string> {
  private _matrix: number[][] = FieldMatrix._empty();
  private _cells: SVGRectElement[][] | null = null;
  private _wrapper: SVGGElement | null = null;

  static _empty(): number[][] {
    return Array.from({ length: 5 }, () => Array(5).fill(0));
  }

  static _applyCellStyle(el: SVGRectElement, on: number): void {
    el.style.fill = on ? '#4488ff' : '#555';
    el.style.fillOpacity = '1';
  }

  constructor(value?: string | null) {
    super(Blockly.Field.SKIP_SETUP);
    this.SERIALIZABLE = true;
    if (value) {
      try {
        const m = JSON.parse(value);
        if (Array.isArray(m)) this._matrix = m;
      } catch {
        // ignore invalid matrix JSON
      }
    }
  }

  static fromJson(options: Record<string, unknown>): FieldMatrix {
    return new FieldMatrix((options['value'] as string) || null);
  }

  protected override doClassValidation_(newValue?: string): string | null {
    if (typeof newValue !== 'string') return null;
    try {
      JSON.parse(newValue);
      return newValue;
    } catch {
      return null;
    }
  }

  protected override doValueUpdate_(newValue: string): void {
    super.doValueUpdate_(newValue);
    try {
      const m = JSON.parse(newValue);
      if (Array.isArray(m)) {
        this._matrix = m;
        if (this._cells) {
          for (let r = 0; r < 5; r++) {
            for (let c = 0; c < 5; c++) {
              FieldMatrix._applyCellStyle(this._cells[r][c], m[r]?.[c] ? 1 : 0);
            }
          }
        }
      }
    } catch {
      // ignore
    }
  }

  protected override initView(): void {
    if (!this.fieldGroup_) return;
    this._wrapper = Blockly.utils.dom.createSvgElement(
      'g',
      {},
      this.fieldGroup_,
    ) as SVGGElement;
    const S = 11;
    const G = 2;
    this._cells = [];
    for (let r = 0; r < 5; r++) {
      this._cells[r] = [];
      for (let c = 0; c < 5; c++) {
        const rect = Blockly.utils.dom.createSvgElement(
          'rect',
          {
            x: String(c * (S + G)),
            y: String(r * (S + G)),
            width: String(S),
            height: String(S),
            rx: '2',
          },
          this._wrapper,
        ) as SVGRectElement;
        FieldMatrix._applyCellStyle(rect, this._matrix[r]?.[c] ? 1 : 0);
        this._cells[r][c] = rect;
      }
    }
    this.updateSize_();
  }

  protected override render_(): void {
    this.updateSize_();
  }

  protected override updateSize_(): void {
    const S = 11;
    const G = 2;
    const total = 5 * S + 4 * G;
    this.size_ = new Blockly.utils.Size(total + 2, total + 2);
  }

  protected override onMouseDown_(e: PointerEvent): void {
    if (!this.fieldGroup_ || !this._cells) return;
    const bbox = this.fieldGroup_.getBoundingClientRect();
    if (!bbox.width || !bbox.height) return;
    const S = 11;
    const G = 2;
    const fieldSize = 5 * S + 4 * G + 2;
    const svgX = ((e.clientX - bbox.left) / bbox.width) * fieldSize;
    const svgY = ((e.clientY - bbox.top) / bbox.height) * fieldSize;
    const col = Math.floor(svgX / (S + G));
    const row = Math.floor(svgY / (S + G));
    if (col >= 0 && col < 5 && row >= 0 && row < 5) {
      const oldVal = JSON.stringify(this._matrix);
      this._matrix[row][col] ^= 1;
      FieldMatrix._applyCellStyle(this._cells[row][col], this._matrix[row][col]);
      const block = this.getSourceBlock();
      if (block && Blockly.Events.isEnabled()) {
        Blockly.Events.fire(
          new Blockly.Events.BlockChange(
            block,
            'field',
            this.name || '',
            oldVal,
            JSON.stringify(this._matrix),
          ),
        );
      }
    }
    e.stopPropagation();
  }

  protected override showEditor_(): void {
    // Direct toggle on click, no popup editor
  }

  override getValue(): string {
    return JSON.stringify(this._matrix);
  }

  override saveState(): string {
    return this.getValue();
  }

  override loadState(state: unknown): void {
    try {
      const m = typeof state === 'string' ? JSON.parse(state) : state;
      if (Array.isArray(m)) {
        this._matrix = m as number[][];
        if (this._cells) {
          for (let r = 0; r < 5; r++) {
            for (let c = 0; c < 5; c++) {
              FieldMatrix._applyCellStyle(this._cells[r][c], m[r]?.[c] ? 1 : 0);
            }
          }
        }
      }
    } catch {
      // ignore
    }
  }

  protected override getText_(): string {
    return '';
  }
}

class FieldColorName extends Blockly.FieldDropdown {
  private _pendingVal: string | null = null;

  constructor() {
    super(FieldColorName.generateOptions as Blockly.MenuGenerator);
  }

  static override fromJson(): FieldColorName {
    return new FieldColorName();
  }

  static generateOptions(this: FieldColorName): Blockly.MenuOption[] {
    const block = this.getSourceBlock?.();
    let ws: Blockly.Workspace | null | undefined = block?.workspace;
    if (ws && (ws as Blockly.WorkspaceSvg).isFlyout) {
      ws = (ws as Blockly.WorkspaceSvg).targetWorkspace;
    }
    const names: string[] = [];
    if (ws) {
      ws.getBlocksByType('sumov2_color_row', true).forEach((row) => {
        const n = String(row.getFieldValue('NAME') || '').trim();
        if (n && !names.includes(n)) names.push(n);
      });
    }
    const cur = this._pendingVal || this.getValue?.();
    if (cur && !names.includes(cur)) names.push(cur);
    if (!names.length) {
      return [[Blockly.Msg['SUMOV2_COLOR_NONE'] || '(no colors)', '']];
    }
    return names.map((n) => [n, n]);
  }

  override init(): void {
    super.init();
    if (!this.getValue()) {
      const first = this.getOptions(false)[0];
      if (first && first[1]) this.setValue(first[1]);
    }
  }

  protected override doClassValidation_(newValue?: string): string | null {
    if (newValue === null || newValue === undefined) return null;
    return String(newValue);
  }

  protected override doValueUpdate_(newValue: string): void {
    this._pendingVal = newValue;
    // Refresh generated options so FieldDropdown finds newValue during XML/JSON load
    this.getOptions(false);
    super.doValueUpdate_(newValue);
    this._pendingVal = null;
  }
}

/* ============================================================================
 * 3. Helper for Interleaving Field Messages
 * ============================================================================ */

function buildFields(
  input: Blockly.Input,
  msgKey: string,
  fields: Array<{ field: Blockly.Field; name: string }>,
): void {
  const msg = Blockly.Msg[msgKey] || '';
  msg.split(/(%\d+)/).forEach((part) => {
    if (!part) return;
    const m = part.match(/^%(\d+)$/);
    if (m) {
      const f = fields[parseInt(m[1], 10) - 1];
      if (f) input.appendField(f.field, f.name);
    } else {
      input.appendField(part);
    }
  });
}

/* ============================================================================
 * 4. Shared Explorer 5x5 Font & Icon Patterns + Sumobot PDI Definitions
 * ============================================================================ */

export const EXPLORER_FONT5X5: Record<string, string[]> = {
  A: [' 111 ', '1   1', '11111', '1   1', '1   1'],
  B: ['1111 ', '1   1', '1111 ', '1   1', '1111 '],
  C: [' 111 ', '1   1', '1    ', '1   1', ' 111 '],
  D: ['111  ', '1  1 ', '1   1', '1  1 ', '111  '],
  E: ['11111', '1    ', '1111 ', '1    ', '11111'],
  F: ['11111', '1    ', '1111 ', '1    ', '1    '],
  G: [' 111 ', '1    ', '1 111', '1   1', ' 111 '],
  H: ['1   1', '1   1', '11111', '1   1', '1   1'],
  I: [' 111 ', '  1  ', '  1  ', '  1  ', ' 111 '],
  J: ['    1', '    1', '    1', '1   1', ' 111 '],
  K: ['1   1', '1  1 ', '111  ', '1  1 ', '1   1'],
  L: ['1    ', '1    ', '1    ', '1    ', '11111'],
  M: ['1   1', '11 11', '1 1 1', '1   1', '1   1'],
  N: ['1   1', '11  1', '1 1 1', '1  11', '1   1'],
  O: [' 111 ', '1   1', '1   1', '1   1', ' 111 '],
  P: ['1111 ', '1   1', '1111 ', '1    ', '1    '],
  Q: [' 111 ', '1   1', '1   1', '1  1 ', ' 11 1'],
  R: ['1111 ', '1   1', '1111 ', '1  1 ', '1   1'],
  S: [' 1111', '1    ', ' 111 ', '    1', '1111 '],
  T: ['11111', '  1  ', '  1  ', '  1  ', '  1  '],
  U: ['1   1', '1   1', '1   1', '1   1', ' 111 '],
  V: ['1   1', '1   1', '1   1', ' 1 1 ', '  1  '],
  W: ['1   1', '1   1', '1 1 1', '11 11', '1   1'],
  X: ['1   1', ' 1 1 ', '  1  ', ' 1 1 ', '1   1'],
  Y: ['1   1', ' 1 1 ', '  1  ', '  1  ', '  1  '],
  Z: ['11111', '   1 ', '  1  ', ' 1   ', '11111'],
  '0': [' 111 ', '1  11', '1 1 1', '11  1', ' 111 '],
  '1': ['  1  ', ' 11  ', '  1  ', '  1  ', ' 111 '],
  '2': [' 111 ', '    1', ' 111 ', '1    ', '11111'],
  '3': [' 111 ', '    1', '  11 ', '    1', ' 111 '],
  '4': ['1   1', '1   1', '11111', '    1', '    1'],
  '5': ['11111', '1    ', '1111 ', '    1', '1111 '],
  '6': ['  11 ', ' 1   ', '1111 ', '1   1', ' 111 '],
  '7': ['11111', '    1', '   1 ', '  1  ', ' 1   '],
  '8': [' 111 ', '1   1', ' 111 ', '1   1', ' 111 '],
  '9': [' 111 ', '1   1', ' 1111', '    1', ' 11  '],
  ' ': ['     ', '     ', '     ', '     ', '     '],
  '!': ['  1  ', '  1  ', '  1  ', '     ', '  1  '],
  '?': [' 111 ', '    1', '  11 ', '     ', '  1  '],
  '.': ['     ', '     ', '     ', '     ', '  1  '],
};

const ICON_PATTERNS: Record<string, number[][]> = {
  ARROW_UP: [
    [0, 0, 1, 0, 0],
    [0, 1, 1, 1, 0],
    [1, 0, 1, 0, 1],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
  ],
  ARROW_DOWN: [
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [1, 0, 1, 0, 1],
    [0, 1, 1, 1, 0],
    [0, 0, 1, 0, 0],
  ],
  ARROW_LEFT: [
    [0, 0, 1, 0, 0],
    [0, 1, 0, 0, 0],
    [1, 1, 1, 1, 1],
    [0, 1, 0, 0, 0],
    [0, 0, 1, 0, 0],
  ],
  ARROW_RIGHT: [
    [0, 0, 1, 0, 0],
    [0, 0, 0, 1, 0],
    [1, 1, 1, 1, 1],
    [0, 0, 0, 1, 0],
    [0, 0, 1, 0, 0],
  ],
  HEART: [
    [0, 1, 0, 1, 0],
    [1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1],
    [0, 1, 1, 1, 0],
    [0, 0, 1, 0, 0],
  ],
  SMILEY: [
    [0, 1, 0, 1, 0],
    [0, 1, 0, 1, 0],
    [0, 0, 0, 0, 0],
    [1, 0, 0, 0, 1],
    [0, 1, 1, 1, 0],
  ],
  SAD: [
    [0, 1, 0, 1, 0],
    [0, 1, 0, 1, 0],
    [0, 0, 0, 0, 0],
    [0, 1, 1, 1, 0],
    [1, 0, 0, 0, 1],
  ],
  SQUARE: [
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
  ],
  DIAMOND: [
    [0, 0, 1, 0, 0],
    [0, 1, 0, 1, 0],
    [1, 0, 0, 0, 1],
    [0, 1, 0, 1, 0],
    [0, 0, 1, 0, 0],
  ],
  CROSS: [
    [1, 0, 0, 0, 1],
    [0, 1, 0, 1, 0],
    [0, 0, 1, 0, 0],
    [0, 1, 0, 1, 0],
    [1, 0, 0, 0, 1],
  ],
  CHECK: [
    [0, 0, 0, 0, 0],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 1, 0],
    [1, 0, 1, 0, 0],
    [0, 1, 0, 0, 0],
  ],
  STAR: [
    [0, 0, 1, 0, 0],
    [0, 1, 1, 1, 0],
    [1, 1, 1, 1, 1],
    [0, 1, 1, 1, 0],
    [0, 1, 0, 1, 0],
  ],
};

function buildExplorerFontDefs(): string {
  let py = '_FONT5X5 = {\n';
  for (const [ch, rows] of Object.entries(EXPLORER_FONT5X5)) {
    const escaped = ch === "'" ? "\\'" : ch;
    py += `  '${escaped}': (${rows.map((r) => `"${r}"`).join(', ')}),\n`;
  }
  py += `}\n`;
  py += `def _show_char(matrix, char):\n`;
  py += `  bm = _FONT5X5.get(char.upper(), _FONT5X5[' '])\n`;
  py += `  for y, row in enumerate(bm):\n`;
  py += `    for x, v in enumerate(row):\n`;
  py += `      matrix[x, y] = 1 if v == '1' else 0\n`;
  py += `  matrix.show()\n`;
  py += `def _scroll_text(matrix, text, speed=0.1):\n`;
  py += `  text = text.upper()\n`;
  py += `  fg = ["     "] * 5\n`;
  py += `  for ch in text:\n`;
  py += `    bm = _FONT5X5.get(ch, _FONT5X5[' '])\n`;
  py += `    for i in range(5): fg[i] += bm[i] + " "\n`;
  py += `  for i in range(5): fg[i] += "     "\n`;
  py += `  for off in range(len(fg[0]) - 4):\n`;
  py += `    for y in range(5):\n`;
  py += `      for x in range(5):\n`;
  py += `        matrix[x, y] = 1 if fg[y][off + x] == '1' else 0\n`;
  py += `    matrix.show()\n`;
  py += `    sleep(speed)\n`;
  return py;
}

const EXPLORER_FONT_DEFS = buildExplorerFontDefs();

const SUMO_PDI_DEFS = `def _calibrar_drift(sensor, segundos=2):
  suma = 0
  muestras = 0
  t0 = monotonic()
  while monotonic() - t0 < segundos:
    data = sensor.gyro[2]
    if abs(data) < 0.008:
      suma += data
      muestras += 1
    sleep(0.005)
  return suma / muestras if muestras > 0 else 0
def _girar_grados(sensor, grados, drift, velocidad=0.25):
  sentido = 1 if grados > 0 else -1
  grados = abs(grados) - 2
  acumulado = 0
  t_anterior = monotonic()
  ib.motor_1.throttle = velocidad * sentido
  ib.motor_2.throttle = -velocidad * sentido
  while acumulado < grados:
    t_actual = monotonic()
    dt = t_actual - t_anterior
    t_anterior = t_actual
    vel_angular = sensor.gyro[2] - drift
    acumulado += abs(vel_angular * dt * (180 / math.pi))
    if grados - acumulado <= grados / 2:
      ib.motor_1.throttle = 0.15 * sentido
      ib.motor_2.throttle = -0.15 * sentido
    sleep(0.005)
  ib.motor_1.throttle = 0
  ib.motor_2.throttle = 0
def _straight_move(sensor, velocidad, duracion, drift, Kp=0.15, Ki=0.8, Kd=0.05):
  t0 = monotonic()
  velocidad_base = abs(velocidad)
  direccion = 1 if velocidad > 0 else -1
  error_anterior = 0
  error_integral = 0
  max_correccion = 0.3
  while monotonic() - t0 < duracion:
    dt = 1
    error = sensor.gyro[2] - drift
    error_integral += error * dt
    error_derivativo = (error - error_anterior) / dt
    correccion = Kp * error + Ki * error_integral + Kd * error_derivativo
    correccion = max(-max_correccion, min(max_correccion, correccion))
    v1 = max(-1, min(1, velocidad_base * direccion + correccion))
    v2 = max(-1, min(1, velocidad_base * direccion - correccion))
    ib.motor_1.throttle = v1
    ib.motor_2.throttle = v2
    error_anterior = error
    sleep(0.01)
  ib.motor_1.throttle = 0
  ib.motor_2.throttle = 0`;

/* ============================================================================
 * 5. Register All IdeaScratch v4.37 + CENFOTEC Blocks & Python Generators
 * ============================================================================ */

export function registerSumobotBlocks(lang: LangCode = 'es'): void {
  currentBlockLang = lang;
  const isEs = lang === 'es';

  // Apply Blockly standard locale, then custom IdeaScratch messages
  const localeObj = (isEs ? EsLocale : EnLocale) as unknown as Record<string, string>;
  Blockly.setLocale(localeObj);
  Object.entries(BLOCK_MESSAGES[lang]).forEach(([k, v]) => {
    Blockly.Msg[k] = v;
  });

  if (!customFieldsRegistered) {
    customFieldsRegistered = true;
    Blockly.fieldRegistry.register('field_matrix', FieldMatrix);
    Blockly.fieldRegistry.register('field_color_name', FieldColorName);
  }

  if (!blocksRegistered) {
    blocksRegistered = true;

  const SUMOV2_COLOUR = 260;

  // Define all IdeaScratch v4.37 JSON blocks
  Blockly.common.defineBlocksWithJsonArray([
    {
      type: 'time_sleep',
      message0: '%{BKY_TIME_SLEEP_MSG}',
      args0: [{ type: 'input_value', name: 'SECONDS' }],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: 160,
    },
    {
      type: 'controls_forever',
      message0: '%{BKY_CONTROLS_FOREVER_MSG}',
      args0: [{ type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
      previousStatement: null,
      colour: 120,
    },
    {
      type: 'controls_every',
      message0: '%{BKY_CONTROLS_EVERY_MSG}',
      args0: [
        { type: 'input_value', name: 'SECONDS', check: 'Number' },
        { type: 'input_dummy' },
        { type: 'input_statement', name: 'DO' },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: 120,
      tooltip: '%{BKY_TOOLTIP_CONTROLS_EVERY}',
    },
    {
      type: 'ib_event_handler',
      message0: '%{BKY_IB_EVENT_HANDLER_MSG}',
      args0: [{ type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
      previousStatement: null,
      nextStatement: null,
      colour: 65,
    },
    {
      type: 'ib_motors',
      message0: '%{BKY_IB_MOTORS_MSG}',
      args0: [
        { type: 'input_value', name: 'MOTOR1' },
        { type: 'input_value', name: 'MOTOR2' },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: 230,
      tooltip: '%{BKY_TOOLTIP_IB_MOTORS}',
    },
    {
      type: 'ib_brightness',
      message0: '%{BKY_IB_BRIGHTNESS_MSG}',
      args0: [{ type: 'input_value', name: 'BRIGHTNESS', check: 'Number' }],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: 230,
      tooltip: '%{BKY_TOOLTIP_IB_BRIGHTNESS}',
    },
    {
      type: 'ib_arcoiris',
      message0: '%{BKY_IB_ARCOIRIS_MSG}',
      args0: [{ type: 'input_value', name: 'VALUE', check: 'Number' }],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: 230,
      tooltip: '%{BKY_TOOLTIP_IB_ARCOIRIS}',
    },
    {
      type: 'ib_servo_setup',
      message0: '%{BKY_IB_SERVO_SETUP_MSG}',
      args0: [
        { type: 'field_variable', name: 'SERVO_VAR', variable: 'myServo' },
        {
          type: 'field_dropdown',
          name: 'PIN',
          options: [
            ['IO4', 'board.IO4'],
            ['IO5', 'board.IO5'],
            ['IO18', 'board.IO18'],
            ['IO19', 'board.IO19'],
            ['IO23', 'board.IO23'],
          ],
        },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: 180,
      tooltip: '%{BKY_TOOLTIP_IB_SERVO_SETUP}',
    },
    {
      type: 'ib_servo_angle',
      message0: '%{BKY_IB_SERVO_ANGLE_MSG}',
      args0: [
        { type: 'field_variable', name: 'SERVO_VAR', variable: 'myServo' },
        { type: 'input_value', name: 'ANGLE', check: 'Number' },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: 180,
      tooltip: '%{BKY_TOOLTIP_IB_SERVO_ANGLE}',
    },
    {
      type: 'ib_digital_in_read',
      message0: '%{BKY_IB_DIGITAL_IN_READ_MSG}',
      args0: [{ type: 'field_variable', name: 'PIN_VAR', variable: 'myInput' }],
      output: 'Boolean',
      colour: 200,
      tooltip: '%{BKY_TOOLTIP_IB_DIGITAL_IN_READ}',
    },
    {
      type: 'ib_digital_out_setup',
      message0: '%{BKY_IB_DIGITAL_OUT_SETUP_MSG}',
      args0: [
        { type: 'field_variable', name: 'PIN_VAR', variable: 'myOutput' },
        {
          type: 'field_dropdown',
          name: 'PIN',
          options: [
            ['IO4', 'board.IO4'],
            ['IO5', 'board.IO5'],
            ['IO18', 'board.IO18'],
            ['IO19', 'board.IO19'],
            ['IO23', 'board.IO23'],
            ['IO25', 'board.IO25'],
            ['IO26', 'board.IO26'],
            ['IO27', 'board.IO27'],
            ['IO33', 'board.IO33'],
            ['IO32', 'board.IO32'],
          ],
        },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: 200,
      tooltip: '%{BKY_TOOLTIP_IB_DIGITAL_OUT_SETUP}',
    },
    {
      type: 'ib_digital_out_write',
      message0: '%{BKY_IB_DIGITAL_OUT_WRITE_MSG}',
      args0: [
        { type: 'field_variable', name: 'PIN_VAR', variable: 'myOutput' },
        {
          type: 'field_dropdown',
          name: 'VALUE',
          options: [
            ['True', 'True'],
            ['False', 'False'],
          ],
        },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: 200,
      tooltip: '%{BKY_TOOLTIP_IB_DIGITAL_OUT_WRITE}',
    },
    {
      type: 'ib_analog_in_setup',
      message0: '%{BKY_IB_ANALOG_IN_SETUP_MSG}',
      args0: [
        { type: 'field_variable', name: 'PIN_VAR', variable: 'myAnalog' },
        {
          type: 'field_dropdown',
          name: 'PIN',
          options: [
            ['IO33', 'board.IO33'],
            ['IO32', 'board.IO32'],
            ['IO35', 'board.IO35'],
            ['IO34', 'board.IO34'],
            ['IO39', 'board.IO39'],
            ['IO36', 'board.IO36'],
          ],
        },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: 40,
      tooltip: '%{BKY_TOOLTIP_IB_ANALOG_IN_SETUP}',
    },
    {
      type: 'ib_analog_in_read',
      message0: '%{BKY_IB_ANALOG_IN_READ_MSG}',
      args0: [{ type: 'field_variable', name: 'PIN_VAR', variable: 'myAnalog' }],
      output: 'Number',
      colour: 40,
      tooltip: '%{BKY_TOOLTIP_IB_ANALOG_IN_READ}',
    },
    {
      type: 'ib_analog_out_setup',
      message0: '%{BKY_IB_ANALOG_OUT_SETUP_MSG}',
      args0: [
        { type: 'field_variable', name: 'PIN_VAR', variable: 'myDAC' },
        {
          type: 'field_dropdown',
          name: 'PIN',
          options: [
            ['IO25', 'board.IO25'],
            ['IO26', 'board.IO26'],
          ],
        },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: 40,
      tooltip: '%{BKY_TOOLTIP_IB_ANALOG_OUT_SETUP}',
    },
    {
      type: 'ib_analog_out_write',
      message0: '%{BKY_IB_ANALOG_OUT_WRITE_MSG}',
      args0: [
        { type: 'field_variable', name: 'PIN_VAR', variable: 'myDAC' },
        { type: 'input_value', name: 'VALUE', check: 'Number' },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: 40,
      tooltip: '%{BKY_TOOLTIP_IB_ANALOG_OUT_WRITE}',
    },
    {
      type: 'ib_map_range',
      message0: '%{BKY_IB_MAP_RANGE_MSG}',
      args0: [
        { type: 'input_value', name: 'VALUE', check: 'Number' },
        { type: 'field_number', name: 'IN_MIN', value: 0 },
        { type: 'field_number', name: 'IN_MAX', value: 65535 },
        { type: 'field_number', name: 'OUT_MIN', value: 0 },
        { type: 'field_number', name: 'OUT_MAX', value: 180 },
      ],
      inputsInline: true,
      output: 'Number',
      colour: 40,
      tooltip: '%{BKY_TOOLTIP_IB_MAP_RANGE}',
    },
    {
      type: 'text_to_number',
      message0: '%{BKY_TEXT_TO_NUMBER_MSG}',
      args0: [{ type: 'input_value', name: 'VALUE' }],
      inputsInline: true,
      output: 'Number',
      colour: '#59C059',
      tooltip: '%{BKY_TOOLTIP_TEXT_TO_NUMBER}',
    },
    {
      type: 'sumo_ir_setup',
      message0: '%{BKY_SUMO_IR_SETUP_MSG0}',
      args0: [],
      message1: '%{BKY_SUMO_IR_SETUP_MSG1}',
      args1: [
        { type: 'field_input', name: 'S1_NAME', text: 'Sensor1' },
        {
          type: 'field_dropdown',
          name: 'S1_PIN',
          options: [
            ['IO33', 'board.IO33'],
            ['IO32', 'board.IO32'],
            ['IO35', 'board.IO35'],
            ['IO34', 'board.IO34'],
            ['IO39', 'board.IO39'],
            ['IO36', 'board.IO36'],
          ],
        },
      ],
      message2: '%{BKY_SUMO_IR_SETUP_MSG2}',
      args2: [
        { type: 'field_input', name: 'S2_NAME', text: 'Sensor2' },
        {
          type: 'field_dropdown',
          name: 'S2_PIN',
          options: [
            ['IO32', 'board.IO32'],
            ['IO33', 'board.IO33'],
            ['IO35', 'board.IO35'],
            ['IO34', 'board.IO34'],
            ['IO39', 'board.IO39'],
            ['IO36', 'board.IO36'],
          ],
        },
      ],
      message3: '%{BKY_SUMO_IR_SETUP_MSG3}',
      args3: [
        { type: 'field_input', name: 'S3_NAME', text: 'Sensor3' },
        {
          type: 'field_dropdown',
          name: 'S3_PIN',
          options: [
            ['IO35', 'board.IO35'],
            ['IO33', 'board.IO33'],
            ['IO32', 'board.IO32'],
            ['IO34', 'board.IO34'],
            ['IO39', 'board.IO39'],
            ['IO36', 'board.IO36'],
          ],
        },
      ],
      message4: '%{BKY_SUMO_IR_SETUP_MSG4}',
      args4: [
        { type: 'field_input', name: 'S4_NAME', text: 'Sensor4' },
        {
          type: 'field_dropdown',
          name: 'S4_PIN',
          options: [
            ['IO34', 'board.IO34'],
            ['IO33', 'board.IO33'],
            ['IO32', 'board.IO32'],
            ['IO35', 'board.IO35'],
            ['IO39', 'board.IO39'],
            ['IO36', 'board.IO36'],
          ],
        },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: 30,
      tooltip: '%{BKY_TOOLTIP_SUMO_IR_SETUP}',
    },
    {
      type: 'sumo_ir_read',
      message0: '%{BKY_SUMO_IR_READ_MSG}',
      args0: [
        {
          type: 'field_dropdown',
          name: 'SENSOR',
          options: [
            ['Sensor1', '1'],
            ['Sensor2', '2'],
            ['Sensor3', '3'],
            ['Sensor4', '4'],
          ],
        },
      ],
      output: 'Number',
      colour: 30,
      tooltip: '%{BKY_TOOLTIP_SUMO_IR_READ}',
    },
    {
      type: 'sumo_ultrasonic_setup',
      message0: '%{BKY_SUMO_ULTRASONIC_SETUP_MSG}',
      args0: [
        { type: 'field_variable', name: 'SENSOR_VAR', variable: 'sonar' },
        {
          type: 'field_dropdown',
          name: 'TRIG',
          options: [
            ['IO26', 'board.IO26'],
            ['IO4', 'board.IO4'],
            ['IO5', 'board.IO5'],
            ['IO18', 'board.IO18'],
            ['IO19', 'board.IO19'],
            ['IO23', 'board.IO23'],
            ['IO25', 'board.IO25'],
            ['IO27', 'board.IO27'],
            ['IO33', 'board.IO33'],
            ['IO32', 'board.IO32'],
          ],
        },
        {
          type: 'field_dropdown',
          name: 'ECHO',
          options: [
            ['IO25', 'board.IO25'],
            ['IO4', 'board.IO4'],
            ['IO5', 'board.IO5'],
            ['IO18', 'board.IO18'],
            ['IO19', 'board.IO19'],
            ['IO23', 'board.IO23'],
            ['IO26', 'board.IO26'],
            ['IO27', 'board.IO27'],
            ['IO33', 'board.IO33'],
            ['IO32', 'board.IO32'],
            ['IO35', 'board.IO35'],
            ['IO34', 'board.IO34'],
            ['IO39', 'board.IO39'],
            ['IO36', 'board.IO36'],
          ],
        },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: 30,
      tooltip: '%{BKY_TOOLTIP_SUMO_ULTRASONIC_SETUP}',
    },
    {
      type: 'sumo_ultrasonic_read',
      message0: '%{BKY_SUMO_ULTRASONIC_READ_MSG}',
      args0: [{ type: 'field_variable', name: 'SENSOR_VAR', variable: 'sonar' }],
      output: 'Number',
      colour: 30,
      tooltip: '%{BKY_TOOLTIP_SUMO_ULTRASONIC_READ}',
    },
    {
      type: 'mqtt_setup',
      message0: '%{BKY_MQTT_SETUP_MSG0}',
      args0: [{ type: 'field_variable', name: 'CLIENT_VAR', variable: 'mqtt' }],
      message1: '%{BKY_MQTT_SETUP_MSG1}',
      args1: [
        { type: 'field_input', name: 'SSID', text: 'your_ssid' },
        { type: 'field_input', name: 'WIFI_PASS', text: 'your_password' },
      ],
      message2: '%{BKY_MQTT_SETUP_MSG2}',
      args2: [
        { type: 'field_input', name: 'BROKER', text: 'broker.hivemq.com' },
        { type: 'field_number', name: 'PORT', value: 1883, min: 1, max: 65535 },
      ],
      message3: '%{BKY_MQTT_SETUP_MSG3}',
      args3: [
        { type: 'field_input', name: 'MQTT_USER', text: '' },
        { type: 'field_input', name: 'MQTT_PASS', text: '' },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: 195,
      tooltip: '%{BKY_TOOLTIP_MQTT_SETUP}',
    },
    {
      type: 'mqtt_subscribe',
      message0: '%{BKY_MQTT_SUBSCRIBE_MSG}',
      args0: [
        { type: 'field_variable', name: 'CLIENT_VAR', variable: 'mqtt' },
        { type: 'input_value', name: 'TOPIC', check: 'String' },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: 195,
      tooltip: '%{BKY_TOOLTIP_MQTT_SUBSCRIBE}',
    },
    {
      type: 'mqtt_loop',
      message0: '%{BKY_MQTT_LOOP_MSG}',
      args0: [{ type: 'field_variable', name: 'CLIENT_VAR', variable: 'mqtt' }],
      previousStatement: null,
      nextStatement: null,
      colour: 195,
      tooltip: '%{BKY_TOOLTIP_MQTT_LOOP}',
    },
    {
      type: 'mqtt_publish',
      message0: '%{BKY_MQTT_PUBLISH_MSG0}',
      args0: [{ type: 'field_variable', name: 'CLIENT_VAR', variable: 'mqtt' }],
      message1: '%{BKY_MQTT_PUBLISH_MSG1}',
      args1: [{ type: 'input_value', name: 'TOPIC', check: 'String' }],
      message2: '%{BKY_MQTT_PUBLISH_MSG2}',
      args2: [{ type: 'input_value', name: 'MESSAGE' }],
      previousStatement: null,
      nextStatement: null,
      colour: 195,
      tooltip: '%{BKY_TOOLTIP_MQTT_PUBLISH}',
    },
    {
      type: 'mqtt_on_message',
      message0: '%{BKY_MQTT_ON_MESSAGE_MSG0}',
      args0: [{ type: 'field_variable', name: 'CLIENT_VAR', variable: 'mqtt' }],
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'DO' }],
      previousStatement: null,
      nextStatement: null,
      colour: 195,
      tooltip: '%{BKY_TOOLTIP_MQTT_ON_MESSAGE}',
    },
    {
      type: 'mqtt_received_message',
      message0: '%{BKY_MQTT_RECEIVED_MESSAGE_MSG}',
      output: 'String',
      colour: 195,
      tooltip: '%{BKY_TOOLTIP_MQTT_RECEIVED_MESSAGE}',
    },
    {
      type: 'mqtt_received_topic',
      message0: '%{BKY_MQTT_RECEIVED_TOPIC_MSG}',
      output: 'String',
      colour: 195,
      tooltip: '%{BKY_TOOLTIP_MQTT_RECEIVED_TOPIC}',
    },
    {
      type: 'sumo_calibrate_gyro',
      message0: '%{BKY_SUMO_CALIBRATE_GYRO_MSG}',
      args0: [
        { type: 'field_variable', name: 'SENSOR_VAR', variable: 'sensor' },
        { type: 'input_value', name: 'SECONDS', check: 'Number' },
      ],
      inputsInline: true,
      output: 'Number',
      colour: 30,
      tooltip: '%{BKY_TOOLTIP_SUMO_CALIBRATE_GYRO}',
    },
    {
      type: 'sumo_straight_move',
      message0: '%{BKY_SUMO_STRAIGHT_MOVE_MSG}',
      args0: [
        { type: 'field_variable', name: 'SENSOR_VAR', variable: 'sensor' },
        { type: 'input_value', name: 'DRIFT', check: 'Number' },
        { type: 'input_value', name: 'DURATION', check: 'Number' },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: 30,
      tooltip: '%{BKY_TOOLTIP_SUMO_STRAIGHT_MOVE}',
    },
    {
      type: 'sumo_turn_degrees',
      message0: '%{BKY_SUMO_TURN_DEGREES_MSG}',
      args0: [
        { type: 'field_variable', name: 'SENSOR_VAR', variable: 'sensor' },
        { type: 'input_value', name: 'DRIFT', check: 'Number' },
        { type: 'input_value', name: 'DEGREES', check: 'Number' },
        { type: 'input_value', name: 'SPEED', check: 'Number' },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: 30,
      tooltip: '%{BKY_TOOLTIP_SUMO_TURN_DEGREES}',
    },
    {
      type: 'sumo_accel_setup',
      message0: '%{BKY_SUMO_ACCEL_SETUP_MSG}',
      args0: [{ type: 'field_variable', name: 'SENSOR_VAR', variable: 'sensor' }],
      previousStatement: null,
      nextStatement: null,
      colour: 30,
      tooltip: '%{BKY_TOOLTIP_SUMO_ACCEL_SETUP}',
    },
    {
      type: 'sumo_accel_read',
      message0: '%{BKY_SUMO_ACCEL_READ_MSG}',
      args0: [
        { type: 'field_variable', name: 'SENSOR_VAR', variable: 'sensor' },
        {
          type: 'field_dropdown',
          name: 'AXIS',
          options: [
            ['X', '0'],
            ['Y', '1'],
            ['Z', '2'],
          ],
        },
      ],
      output: 'Number',
      colour: 30,
      tooltip: '%{BKY_TOOLTIP_SUMO_ACCEL_READ}',
    },
    {
      type: 'sumo_gyro_read',
      message0: '%{BKY_SUMO_GYRO_READ_MSG}',
      args0: [
        { type: 'field_variable', name: 'SENSOR_VAR', variable: 'sensor' },
        {
          type: 'field_dropdown',
          name: 'AXIS',
          options: [
            ['X', '0'],
            ['Y', '1'],
            ['Z', '2'],
          ],
        },
      ],
      output: 'Number',
      colour: 30,
      tooltip: '%{BKY_TOOLTIP_SUMO_GYRO_READ}',
    },
    {
      type: 'sumov2_setup',
      message0: '%{BKY_SUMOV2_SETUP_MSG}',
      args0: [{ type: 'field_variable', name: 'SUMO_VAR', variable: 'sumo' }],
      previousStatement: null,
      nextStatement: null,
      colour: SUMOV2_COLOUR,
      tooltip: '%{BKY_TOOLTIP_SUMOV2_SETUP}',
    },
    {
      type: 'sumov2_ir_read',
      message0: '%{BKY_SUMOV2_IR_READ_MSG}',
      args0: [
        { type: 'field_variable', name: 'SUMO_VAR', variable: 'sumo' },
        {
          type: 'field_dropdown',
          name: 'SENSOR',
          options: [
            ['1', '0'],
            ['2', '1'],
            ['3', '2'],
            ['4', '3'],
          ],
        },
      ],
      output: 'Number',
      colour: SUMOV2_COLOUR,
      tooltip: '%{BKY_TOOLTIP_SUMOV2_IR_READ}',
    },
    {
      type: 'sumov2_accel_read',
      message0: '%{BKY_SUMOV2_ACCEL_READ_MSG}',
      args0: [
        { type: 'field_variable', name: 'SUMO_VAR', variable: 'sumo' },
        {
          type: 'field_dropdown',
          name: 'AXIS',
          options: [
            ['X', '0'],
            ['Y', '1'],
            ['Z', '2'],
          ],
        },
      ],
      output: 'Number',
      colour: SUMOV2_COLOUR,
      tooltip: '%{BKY_TOOLTIP_SUMOV2_ACCEL_READ}',
    },
    {
      type: 'sumov2_gyro_read',
      message0: '%{BKY_SUMOV2_GYRO_READ_MSG}',
      args0: [
        { type: 'field_variable', name: 'SUMO_VAR', variable: 'sumo' },
        {
          type: 'field_dropdown',
          name: 'AXIS',
          options: [
            ['X', '0'],
            ['Y', '1'],
            ['Z', '2'],
          ],
        },
      ],
      output: 'Number',
      colour: SUMOV2_COLOUR,
      tooltip: '%{BKY_TOOLTIP_SUMOV2_GYRO_READ}',
    },
    {
      type: 'sumov2_detector',
      message0: '%{BKY_SUMOV2_DETECTOR_MSG}',
      args0: [{ type: 'field_variable', name: 'SUMO_VAR', variable: 'sumo' }],
      output: 'Number',
      colour: SUMOV2_COLOUR,
      tooltip: '%{BKY_TOOLTIP_SUMOV2_DETECTOR}',
    },
    {
      type: 'sumov2_led',
      message0: '%{BKY_SUMOV2_LED_MSG}',
      args0: [
        { type: 'field_variable', name: 'SUMO_VAR', variable: 'sumo' },
        { type: 'input_value', name: 'R', check: 'Number' },
        { type: 'input_value', name: 'G', check: 'Number' },
        { type: 'input_value', name: 'B', check: 'Number' },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: SUMOV2_COLOUR,
      tooltip: '%{BKY_TOOLTIP_SUMOV2_LED}',
    },
    {
      type: 'sumov2_measure_color',
      message0: '%{BKY_SUMOV2_MEASURE_COLOR_MSG}',
      args0: [{ type: 'field_variable', name: 'SUMO_VAR', variable: 'sumo' }],
      output: 'Array',
      colour: SUMOV2_COLOUR,
      tooltip: '%{BKY_TOOLTIP_SUMOV2_MEASURE_COLOR}',
    },
    {
      type: 'sumov2_color_table',
      message0: '%{BKY_SUMOV2_COLOR_TABLE_MSG}',
      args0: [
        { type: 'field_number', name: 'TOLERANCE', value: 0.08, min: 0, max: 1 },
        { type: 'field_number', name: 'MARGIN', value: 0.05, min: 0, max: 1 },
        { type: 'input_dummy' },
        { type: 'input_statement', name: 'ROWS', check: 'SumoColorRow' },
      ],
      colour: SUMOV2_COLOUR,
      tooltip: '%{BKY_TOOLTIP_SUMOV2_COLOR_TABLE}',
    },
    {
      type: 'sumov2_color_row',
      message0: '%{BKY_SUMOV2_COLOR_ROW_MSG}',
      args0: [
        { type: 'field_input', name: 'NAME', text: 'blue' },
        { type: 'field_number', name: 'R', value: 0.15, min: 0, max: 1 },
        { type: 'field_number', name: 'G', value: 0.15, min: 0, max: 1 },
        { type: 'field_number', name: 'B', value: 0.7, min: 0, max: 1 },
      ],
      previousStatement: 'SumoColorRow',
      nextStatement: 'SumoColorRow',
      colour: SUMOV2_COLOUR,
      tooltip: '%{BKY_TOOLTIP_SUMOV2_COLOR_ROW}',
    },
    {
      type: 'sumov2_color_name',
      message0: '%{BKY_SUMOV2_COLOR_NAME_MSG}',
      args0: [{ type: 'input_value', name: 'COLOR', check: 'Array' }],
      output: 'String',
      colour: SUMOV2_COLOUR,
      tooltip: '%{BKY_TOOLTIP_SUMOV2_COLOR_NAME}',
    },
    {
      type: 'sumov2_color_is',
      message0: '%{BKY_SUMOV2_COLOR_IS_MSG}',
      args0: [
        { type: 'input_value', name: 'COLOR', check: 'Array' },
        { type: 'field_color_name', name: 'NAME' },
      ],
      inputsInline: true,
      output: 'Boolean',
      colour: SUMOV2_COLOUR,
      tooltip: '%{BKY_TOOLTIP_SUMOV2_COLOR_IS}',
    },
    {
      type: 'sumov2_measure_infrared',
      message0: '%{BKY_SUMOV2_MEASURE_INFRARED_MSG}',
      args0: [{ type: 'field_variable', name: 'SUMO_VAR', variable: 'sumo' }],
      output: 'Array',
      colour: SUMOV2_COLOUR,
      tooltip: '%{BKY_TOOLTIP_SUMOV2_MEASURE_INFRARED}',
    },
    {
      type: 'explorer_setup',
      message0: '%{BKY_EXPLORER_SETUP_MSG}',
      previousStatement: null,
      nextStatement: null,
      colour: 290,
      tooltip: '%{BKY_TOOLTIP_EXPLORER_SETUP}',
    },
    {
      type: 'explorer_matrix_brightness',
      message0: '%{BKY_EXPLORER_MATRIX_BRIGHTNESS_MSG}',
      args0: [{ type: 'input_value', name: 'BRIGHTNESS', check: 'Number' }],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      colour: 290,
      tooltip: '%{BKY_TOOLTIP_EXPLORER_MATRIX_BRIGHTNESS}',
    },
    {
      type: 'explorer_temp',
      message0: '%{BKY_EXPLORER_TEMP_MSG}',
      output: 'Number',
      colour: 290,
      tooltip: '%{BKY_TOOLTIP_EXPLORER_TEMP}',
    },
    {
      type: 'explorer_humid',
      message0: '%{BKY_EXPLORER_HUMID_MSG}',
      output: 'Number',
      colour: 290,
      tooltip: '%{BKY_TOOLTIP_EXPLORER_HUMID}',
    },
    {
      type: 'explorer_light',
      message0: '%{BKY_EXPLORER_LIGHT_MSG}',
      output: 'Number',
      colour: 290,
      tooltip: '%{BKY_TOOLTIP_EXPLORER_LIGHT}',
    },
    {
      type: 'explorer_accel',
      message0: '%{BKY_EXPLORER_ACCEL_MSG}',
      args0: [
        {
          type: 'field_dropdown',
          name: 'AXIS',
          options: [
            ['X', '0'],
            ['Y', '1'],
            ['Z', '2'],
          ],
        },
      ],
      output: 'Number',
      colour: 290,
      tooltip: '%{BKY_TOOLTIP_EXPLORER_ACCEL}',
    },
    {
      type: 'explorer_gyro',
      message0: '%{BKY_EXPLORER_GYRO_MSG}',
      args0: [
        {
          type: 'field_dropdown',
          name: 'AXIS',
          options: [
            ['X', '0'],
            ['Y', '1'],
            ['Z', '2'],
          ],
        },
      ],
      output: 'Number',
      colour: 290,
      tooltip: '%{BKY_TOOLTIP_EXPLORER_GYRO}',
    },
    {
      type: 'dashboard_on_receive',
      message0: '%{BKY_DASHBOARD_ON_RECEIVE_MSG}',
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'DO' }],
      previousStatement: null,
      nextStatement: null,
      colour: 160,
      tooltip: '%{BKY_TOOLTIP_DASHBOARD_ON_RECEIVE}',
    },
    {
      type: 'dashboard_key',
      message0: '%{BKY_DASHBOARD_KEY_MSG}',
      output: 'String',
      colour: 160,
      tooltip: '%{BKY_TOOLTIP_DASHBOARD_KEY}',
    },
    {
      type: 'dashboard_value',
      message0: '%{BKY_DASHBOARD_VALUE_MSG}',
      output: 'String',
      colour: 160,
      tooltip: '%{BKY_TOOLTIP_DASHBOARD_VALUE}',
    },
  ]);

  // Programmatic blocks & Mutators
  Blockly.Blocks['dashboard_send_container'] = {
    init() {
      this.appendDummyInput().appendField(
        Blockly.Msg['DASHBOARD_SEND_CONTAINER_MSG'] || 'key:value pairs',
      );
      this.appendStatementInput('STACK');
      this.setColour(160);
      this.contextMenu = false;
    },
  };

  Blockly.Blocks['dashboard_send_item'] = {
    init() {
      this.appendDummyInput().appendField(
        Blockly.Msg['DASHBOARD_SEND_ITEM_MSG'] || 'pair',
      );
      this.setPreviousStatement(true);
      this.setNextStatement(true);
      this.setColour(160);
      this.contextMenu = false;
    },
  };

  Blockly.Blocks['dashboard_send'] = {
    itemCount_: 1,
    init() {
      this.setColour(160);
      this.appendDummyInput('HEADER').appendField(
        Blockly.Msg['DASHBOARD_SEND_HEADER'] || 'send to dashboard',
      );
      this.updateShape_();
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setMutator(new Blockly.icons.MutatorIcon(['dashboard_send_item'], this));
      this.setTooltip(Blockly.Msg['TOOLTIP_DASHBOARD_SEND'] || '');
    },
    mutationToDom() {
      const container = Blockly.utils.xml.createElement('mutation');
      container.setAttribute('items', String(this.itemCount_));
      return container;
    },
    domToMutation(xmlElement: Element) {
      this.itemCount_ = parseInt(xmlElement.getAttribute('items') || '1', 10) || 1;
      this.updateShape_();
    },
    saveExtraState() {
      return { items: this.itemCount_ };
    },
    loadExtraState(state: { items?: number }) {
      this.itemCount_ = state?.items ?? 1;
      this.updateShape_();
    },
    decompose(workspace: Blockly.Workspace) {
      const containerBlock = workspace.newBlock('dashboard_send_container');
      (containerBlock as Blockly.BlockSvg).initSvg?.();
      let connection = containerBlock.getInput('STACK')!.connection!;
      for (let i = 0; i < this.itemCount_; i++) {
        const itemBlock = workspace.newBlock('dashboard_send_item');
        (itemBlock as Blockly.BlockSvg).initSvg?.();
        connection.connect(itemBlock.previousConnection!);
        connection = itemBlock.nextConnection!;
      }
      return containerBlock;
    },
    compose(containerBlock: Blockly.Block) {
      let itemBlock:
        | (Blockly.Block & {
            keyConnection_?: Blockly.Connection | null;
            valConnection_?: Blockly.Connection | null;
          })
        | null = containerBlock.getInput('STACK')!.connection!.targetBlock();
      const connections: Array<{
        key?: Blockly.Connection | null;
        val?: Blockly.Connection | null;
      }> = [];
      while (itemBlock && !itemBlock.isInsertionMarker()) {
        connections.push({
          key: itemBlock.keyConnection_,
          val: itemBlock.valConnection_,
        });
        itemBlock = itemBlock.nextConnection?.targetBlock() || null;
      }
      for (let i = 0; i < this.itemCount_; i++) {
        const keyInput = this.getInput('KEY' + i);
        const valInput = this.getInput('VALUE' + i);
        if (keyInput?.connection?.targetConnection) {
          keyInput.connection.targetConnection.disconnect();
        }
        if (valInput?.connection?.targetConnection) {
          valInput.connection.targetConnection.disconnect();
        }
      }
      this.itemCount_ = connections.length;
      this.updateShape_();
      for (let i = 0; i < this.itemCount_; i++) {
        if (connections[i].key) connections[i].key!.reconnect(this, 'KEY' + i);
        if (connections[i].val) connections[i].val!.reconnect(this, 'VALUE' + i);
      }
    },
    saveConnections(containerBlock: Blockly.Block) {
      let itemBlock:
        | (Blockly.Block & {
            keyConnection_?: Blockly.Connection | null;
            valConnection_?: Blockly.Connection | null;
          })
        | null = containerBlock.getInput('STACK')!.connection!.targetBlock();
      let i = 0;
      while (itemBlock && !itemBlock.isInsertionMarker()) {
        const keyInput = this.getInput('KEY' + i);
        const valInput = this.getInput('VALUE' + i);
        itemBlock.keyConnection_ = keyInput?.connection?.targetConnection ?? null;
        itemBlock.valConnection_ = valInput?.connection?.targetConnection ?? null;
        i++;
        itemBlock = itemBlock.nextConnection?.targetBlock() || null;
      }
    },
    updateShape_() {
      let i = 0;
      while (this.getInput('KEY' + i)) {
        this.removeInput('KEY' + i);
        this.removeInput('VALUE' + i);
        i++;
      }
      for (let idx = 0; idx < this.itemCount_; idx++) {
        this.appendValueInput('KEY' + idx)
          .setCheck('String')
          .appendField(Blockly.Msg['DASHBOARD_SEND_KEY_LABEL'] || 'key');
        this.appendValueInput('VALUE' + idx).appendField(
          Blockly.Msg['DASHBOARD_SEND_VALUE_LABEL'] || 'value',
        );
      }
    },
  };

  Blockly.Blocks['ib_pixel'] = {
    init() {
      const inp = this.appendDummyInput();
      buildFields(inp, 'IB_PIXEL_MSG', [
        {
          field: new Blockly.FieldDropdown([
            [Blockly.Msg['IB_PIXEL_RED'] || '🔴 Red', '255, 0, 0'],
            [Blockly.Msg['IB_PIXEL_GREEN'] || '🟢 Green', '0, 255, 0'],
            [Blockly.Msg['IB_PIXEL_BLUE'] || '🔵 Blue', '0, 0, 255'],
            [Blockly.Msg['IB_PIXEL_YELLOW'] || '🟡 Yellow', '255, 255, 0'],
            [Blockly.Msg['IB_PIXEL_PURPLE'] || '🟣 Purple', '128, 0, 128'],
            [Blockly.Msg['IB_PIXEL_WHITE'] || '⚪ White', '255, 255, 255'],
            [Blockly.Msg['IB_PIXEL_OFF'] || '⚫ Off', '0, 0, 0'],
          ]),
          name: 'COLOUR',
        },
      ]);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(230);
      this.setTooltip(Blockly.Msg['TOOLTIP_IB_PIXEL'] || '');
    },
  };

  Blockly.Blocks['ib_digital_in_setup'] = {
    init() {
      const inp = this.appendDummyInput();
      buildFields(inp, 'IB_DIGITAL_IN_SETUP_MSG', [
        { field: new Blockly.FieldVariable('myInput'), name: 'PIN_VAR' },
        {
          field: new Blockly.FieldDropdown([
            ['IO4', 'board.IO4'],
            ['IO5', 'board.IO5'],
            ['IO18', 'board.IO18'],
            ['IO19', 'board.IO19'],
            ['IO23', 'board.IO23'],
            ['IO25', 'board.IO25'],
            ['IO26', 'board.IO26'],
            ['IO27', 'board.IO27'],
            ['IO33', 'board.IO33'],
            ['IO32', 'board.IO32'],
            ['IO35', 'board.IO35'],
            ['IO34', 'board.IO34'],
            ['IO39', 'board.IO39'],
            ['IO36', 'board.IO36'],
          ]),
          name: 'PIN',
        },
        {
          field: new Blockly.FieldDropdown([
            [Blockly.Msg['IB_DIGITAL_IN_PULL_UP'] || 'Up', 'ib.UP'],
            [Blockly.Msg['IB_DIGITAL_IN_PULL_DOWN'] || 'Down', 'ib.DOWN'],
            [Blockly.Msg['IB_DIGITAL_IN_PULL_NONE'] || 'None', 'None'],
          ]),
          name: 'PULL',
        },
      ]);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(200);
      this.setTooltip(Blockly.Msg['TOOLTIP_IB_DIGITAL_IN_SETUP'] || '');
    },
  };

  Blockly.Blocks['ib_event_state'] = {
    init() {
      const inp = this.appendDummyInput();
      buildFields(inp, 'IB_EVENT_STATE_MSG', [
        {
          field: new Blockly.FieldDropdown([
            [Blockly.Msg['IB_EVENT_STATE_PRESSED'] || 'pressed', 'pressed'],
            [Blockly.Msg['IB_EVENT_STATE_RELEASED'] || 'released', 'released'],
          ]),
          name: 'STATE',
        },
      ]);
      this.setOutput(true, 'Boolean');
      this.setColour(65);
      this.setTooltip(Blockly.Msg['TOOLTIP_IB_EVENT_STATE'] || '');
    },
  };

  Blockly.Blocks['data_log_container'] = {
    init() {
      this.appendDummyInput().appendField(
        Blockly.Msg['DATA_LOG_CONTAINER_MSG'] || 'Log Values',
      );
      this.appendStatementInput('STACK');
      this.setColour(230);
      this.setTooltip(Blockly.Msg['TOOLTIP_DATA_LOG_CONTAINER'] || '');
      this.contextMenu = false;
    },
  };

  Blockly.Blocks['data_log_item'] = {
    init() {
      this.appendDummyInput().appendField(
        Blockly.Msg['DATA_LOG_ITEM_MSG'] || 'value',
      );
      this.setPreviousStatement(true);
      this.setNextStatement(true);
      this.setColour(230);
      this.setTooltip(Blockly.Msg['TOOLTIP_DATA_LOG_ITEM'] || '');
      this.contextMenu = false;
    },
  };

  Blockly.Blocks['data_log'] = {
    itemCount_: 1,
    init() {
      this.setColour(230);
      const filenameValidator = (value: string) => {
        let cleaned = value.replace(/[\\/:*?"<>|\x00-\x1f]/g, '');
        cleaned = cleaned.replace(/\.{2,}/g, '.').replace(/^[\s.]+|[\s.]+$/g, '');
        if (!cleaned) return null;
        if (!cleaned.toLowerCase().endsWith('.csv')) {
          const base = cleaned.replace(/\.[^.]*$/, '');
          cleaned = (base || cleaned) + '.csv';
        }
        return cleaned;
      };
      this.appendDummyInput('FILENAME_ROW')
        .appendField(Blockly.Msg['DATA_LOG_MSG'] || 'Log to file')
        .appendField(
          new Blockly.FieldTextInput('data.csv', filenameValidator),
          'FILENAME',
        );
      this.updateShape_();
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setMutator(new Blockly.icons.MutatorIcon(['data_log_item'], this));
      this.setTooltip(Blockly.Msg['TOOLTIP_DATA_LOG'] || '');
    },
    mutationToDom() {
      const container = Blockly.utils.xml.createElement('mutation');
      container.setAttribute('items', String(this.itemCount_));
      return container;
    },
    domToMutation(xmlElement: Element) {
      this.itemCount_ = parseInt(xmlElement.getAttribute('items') || '1', 10) || 1;
      this.updateShape_();
    },
    saveExtraState() {
      return { items: this.itemCount_ };
    },
    loadExtraState(state: { items?: number }) {
      this.itemCount_ = state?.items ?? 1;
      this.updateShape_();
    },
    decompose(workspace: Blockly.Workspace) {
      const containerBlock = workspace.newBlock('data_log_container');
      (containerBlock as Blockly.BlockSvg).initSvg?.();
      let connection = containerBlock.getInput('STACK')!.connection!;
      for (let i = 0; i < this.itemCount_; i++) {
        const itemBlock = workspace.newBlock('data_log_item');
        (itemBlock as Blockly.BlockSvg).initSvg?.();
        connection.connect(itemBlock.previousConnection!);
        connection = itemBlock.nextConnection!;
      }
      return containerBlock;
    },
    compose(containerBlock: Blockly.Block) {
      let itemBlock:
        | (Blockly.Block & { valueConnection_?: Blockly.Connection | null })
        | null = containerBlock.getInput('STACK')!.connection!.targetBlock();
      const connections: Array<Blockly.Connection | null | undefined> = [];
      while (itemBlock && !itemBlock.isInsertionMarker()) {
        connections.push(itemBlock.valueConnection_);
        itemBlock = itemBlock.nextConnection?.targetBlock() || null;
      }
      for (let i = 0; i < this.itemCount_; i++) {
        const input = this.getInput('ADD' + i);
        if (input?.connection?.targetConnection) {
          input.connection.targetConnection.disconnect();
        }
      }
      this.itemCount_ = connections.length;
      this.updateShape_();
      for (let i = 0; i < this.itemCount_; i++) {
        if (connections[i]) connections[i]!.reconnect(this, 'ADD' + i);
      }
    },
    saveConnections(containerBlock: Blockly.Block) {
      let itemBlock:
        | (Blockly.Block & { valueConnection_?: Blockly.Connection | null })
        | null = containerBlock.getInput('STACK')!.connection!.targetBlock();
      let i = 0;
      while (itemBlock && !itemBlock.isInsertionMarker()) {
        const input = this.getInput('ADD' + i);
        itemBlock.valueConnection_ = input?.connection?.targetConnection ?? null;
        i++;
        itemBlock = itemBlock.nextConnection?.targetBlock() || null;
      }
    },
    updateShape_() {
      let i = 0;
      while (this.getInput('ADD' + i)) {
        this.removeInput('ADD' + i);
        i++;
      }
      for (let idx = 0; idx < this.itemCount_; idx++) {
        this.appendValueInput('ADD' + idx).appendField(
          Blockly.Msg['DATA_LOG_VALUE'] || 'value',
        );
      }
    },
  };

  // Explorer programmatic blocks
  Blockly.Blocks['explorer_matrix_draw'] = {
    init() {
      this.appendDummyInput()
        .appendField(Blockly.Msg['EXPLORER_MATRIX_DRAW_MSG'] || 'Draw matrix')
        .appendField(new FieldMatrix(), 'PATTERN');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(290);
      this.setTooltip(Blockly.Msg['TOOLTIP_EXPLORER_MATRIX_DRAW'] || '');
    },
  };

  Blockly.Blocks['explorer_draw_icon'] = {
    init() {
      const inp = this.appendDummyInput();
      buildFields(inp, 'EXPLORER_DRAW_ICON_MSG', [
        {
          field: new Blockly.FieldDropdown([
            [Blockly.Msg['EXPLORER_ICON_ARROW_UP'] || 'Arrow Up', 'ARROW_UP'],
            [Blockly.Msg['EXPLORER_ICON_ARROW_DOWN'] || 'Arrow Down', 'ARROW_DOWN'],
            [Blockly.Msg['EXPLORER_ICON_ARROW_LEFT'] || 'Arrow Left', 'ARROW_LEFT'],
            [Blockly.Msg['EXPLORER_ICON_ARROW_RIGHT'] || 'Arrow Right', 'ARROW_RIGHT'],
            [Blockly.Msg['EXPLORER_ICON_HEART'] || 'Heart', 'HEART'],
            [Blockly.Msg['EXPLORER_ICON_SMILEY'] || 'Smiley', 'SMILEY'],
            [Blockly.Msg['EXPLORER_ICON_SAD'] || 'Sad', 'SAD'],
            [Blockly.Msg['EXPLORER_ICON_SQUARE'] || 'Square', 'SQUARE'],
            [Blockly.Msg['EXPLORER_ICON_DIAMOND'] || 'Diamond', 'DIAMOND'],
            [Blockly.Msg['EXPLORER_ICON_CROSS'] || 'Cross', 'CROSS'],
            [Blockly.Msg['EXPLORER_ICON_CHECK'] || 'Check', 'CHECK'],
            [Blockly.Msg['EXPLORER_ICON_STAR'] || 'Star', 'STAR'],
          ]),
          name: 'ICON',
        },
      ]);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(290);
      this.setTooltip(Blockly.Msg['TOOLTIP_EXPLORER_DRAW_ICON'] || '');
    },
  };

  Blockly.Blocks['explorer_show_char'] = {
    init() {
      const msg = Blockly.Msg['EXPLORER_SHOW_CHAR_MSG'] || 'Show character %1';
      this.appendValueInput('CHAR')
        .setCheck('String')
        .appendField(msg.split('%1')[0] || 'Show character ');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(290);
      this.setTooltip(Blockly.Msg['TOOLTIP_EXPLORER_SHOW_CHAR'] || '');
    },
  };

  Blockly.Blocks['explorer_scroll_text'] = {
    init() {
      const msg =
        Blockly.Msg['EXPLORER_SCROLL_TEXT_MSG'] || 'Scroll text %1 speed %2';
      const parts = msg.split(/%\d/);
      this.appendValueInput('TEXT')
        .setCheck('String')
        .appendField(parts[0] || 'Scroll text ');
      this.appendValueInput('SPEED')
        .setCheck('Number')
        .appendField(parts[1] || ' speed ');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(290);
      this.setTooltip(Blockly.Msg['TOOLTIP_EXPLORER_SCROLL_TEXT'] || '');
    },
  };

  Blockly.Blocks['explorer_matrix_set'] = {
    init() {
      this.jsonInit({
        message0: Blockly.Msg['EXPLORER_MATRIX_SET_MSG'],
        args0: [
          { type: 'input_value', name: 'X', check: 'Number' },
          { type: 'input_value', name: 'Y', check: 'Number' },
          {
            type: 'field_dropdown',
            name: 'STATE',
            options: [
              [Blockly.Msg['EXPLORER_MATRIX_ON'] || 'on', '1'],
              [Blockly.Msg['EXPLORER_MATRIX_OFF'] || 'off', '0'],
            ],
          },
        ],
        inputsInline: true,
        previousStatement: null,
        nextStatement: null,
        colour: 290,
        tooltip: Blockly.Msg['TOOLTIP_EXPLORER_MATRIX_SET'] || '',
      });
    },
  };

  Blockly.Blocks['explorer_matrix_fill'] = {
    init() {
      const inp = this.appendDummyInput();
      buildFields(inp, 'EXPLORER_MATRIX_FILL_MSG', [
        {
          field: new Blockly.FieldDropdown([
            [Blockly.Msg['EXPLORER_FILL_ON'] || 'all on', '1'],
            [Blockly.Msg['EXPLORER_FILL_OFF'] || 'all off', '0'],
          ]),
          name: 'VALUE',
        },
      ]);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(290);
      this.setTooltip(Blockly.Msg['TOOLTIP_EXPLORER_MATRIX_FILL'] || '');
    },
  };

  Blockly.Blocks['explorer_button_state'] = {
    init() {
      const inp = this.appendDummyInput();
      buildFields(inp, 'EXPLORER_BUTTON_STATE_MSG', [
        {
          field: new Blockly.FieldDropdown([
            [Blockly.Msg['EXPLORER_BUTTON_STATE_A'] || 'A', '0'],
            [Blockly.Msg['EXPLORER_BUTTON_STATE_B'] || 'B', '1'],
            [Blockly.Msg['EXPLORER_BUTTON_STATE_C'] || 'C', '2'],
          ]),
          name: 'BTN',
        },
        {
          field: new Blockly.FieldDropdown([
            [Blockly.Msg['EXPLORER_BUTTON_STATE_PRESSED'] || 'pressed', 'pressed'],
            [Blockly.Msg['EXPLORER_BUTTON_STATE_RELEASED'] || 'released', 'released'],
            [Blockly.Msg['EXPLORER_BUTTON_STATE_HELD'] || 'held', 'held'],
          ]),
          name: 'STATE',
        },
      ]);
      this.setOutput(true, 'Boolean');
      this.setColour(290);
      this.setTooltip(Blockly.Msg['TOOLTIP_EXPLORER_BUTTON_STATE'] || '');
    },
  };

  // CENFOTEC Sumobot legacy/convenience blocks (kept 100% compatible)
  Blockly.Blocks['ib_forever'] = {
    init() {
      this.appendDummyInput().appendField(currentBlockLang === 'es' ? 'por siempre' : 'forever');
      this.appendStatementInput('DO').setCheck(null);
      this.setPreviousStatement(true, null);
      this.setColour(120);
      this.setTooltip(
        isEs
          ? 'Ejecuta las instrucciones en un ciclo while True:'
          : 'Runs instructions inside a while True: loop',
      );
    },
  };

  Blockly.Blocks['ib_sleep'] = {
    init() {
      this.appendValueInput('SECONDS')
        .setCheck('Number')
        .appendField(currentBlockLang === 'es' ? 'esperar (seg)' : 'wait (sec)');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(120);
    },
  };

  Blockly.Blocks['ib_motor_set'] = {
    init() {
      this.appendDummyInput()
        .appendField('motor')
        .appendField(
          new Blockly.FieldDropdown([
            ['Motor 1', '1'],
            ['Motor 2', '2'],
          ]),
          'MOTOR',
        );
      this.appendValueInput('SPEED')
        .setCheck('Number')
        .appendField(currentBlockLang === 'es' ? 'velocidad (-1 a 1)' : 'throttle (-1 to 1)');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(230);
    },
  };

  Blockly.Blocks['ib_pixel_rgb'] = {
    init() {
      this.appendDummyInput().appendField(currentBlockLang === 'es' ? 'LED NeoPixel RGB' : 'NeoPixel RGB');
      this.appendValueInput('R').setCheck('Number').appendField('R');
      this.appendValueInput('G').setCheck('Number').appendField('G');
      this.appendValueInput('B').setCheck('Number').appendField('B');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(230);
    },
  };

  Blockly.Blocks['ib_pixel_rainbow'] = {
    init() {
      this.appendValueInput('HUE')
        .setCheck('Number')
        .appendField(currentBlockLang === 'es' ? 'LED arcoíris (0-255)' : 'NeoPixel rainbow (0-255)');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(230);
    },
  };

  Blockly.Blocks['ib_boot_pressed'] = {
    init() {
      this.appendDummyInput().appendField(
        currentBlockLang === 'es' ? 'botón BOOT presionado' : 'BOOT button pressed',
      );
      this.setOutput(true, 'Boolean');
      this.setColour(65);
    },
  };

  Blockly.Blocks['sumo_move'] = {
    init() {
      this.appendDummyInput()
        .appendField('Sumobot')
        .appendField(
          new Blockly.FieldDropdown(
            isEs
              ? [
                  ['avanzar', 'forward'],
                  ['retroceder', 'backward'],
                  ['girar izquierda', 'left'],
                  ['girar derecha', 'right'],
                ]
              : [
                  ['forward', 'forward'],
                  ['backward', 'backward'],
                  ['turn left', 'left'],
                  ['turn right', 'right'],
                ],
          ),
          'DIR',
        );
      this.appendValueInput('SPEED')
        .setCheck('Number')
        .appendField(currentBlockLang === 'es' ? 'potencia (0-1)' : 'speed (0-1)');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(30);
    },
  };

  Blockly.Blocks['sumo_stop'] = {
    init() {
      this.appendDummyInput().appendField(
        currentBlockLang === 'es' ? 'Sumobot detener motores' : 'Sumobot stop motors',
      );
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(30);
    },
  };

  Blockly.Blocks['sumo_ultrasonic_cm'] = {
    init() {
      this.appendDummyInput().appendField(
        currentBlockLang === 'es' ? 'distancia ultrasónico (cm)' : 'ultrasonic distance (cm)',
      );
      this.setOutput(true, 'Number');
      this.setColour(30);
    },
  };

  Blockly.Blocks['sumo_ir_value'] = {
    init() {
      this.appendDummyInput()
        .appendField(currentBlockLang === 'es' ? 'sensor IR' : 'IR sensor')
        .appendField(
          new Blockly.FieldDropdown([
            ['FL (IO36)', 'sen1'],
            ['FR (IO39)', 'sen2'],
            ['BL (IO34)', 'sen3'],
            ['BR (IO35)', 'sen4'],
          ]),
          'SENSOR',
        );
      this.setOutput(true, 'Number');
      this.setColour(30);
    },
  };

  Blockly.Blocks['sumo_ir_on_white'] = {
    init() {
      this.appendValueInput('THRESHOLD')
        .setCheck('Number')
        .appendField(currentBlockLang === 'es' ? '¿detecta línea blanca? umbral <' : 'white line detected? <');
      this.setInputsInline(true);
      this.setOutput(true, 'Boolean');
      this.setColour(30);
    },
  };

  Blockly.Blocks['sumo_ir_bitmask'] = {
    init() {
      this.appendValueInput('THRESHOLD')
        .setCheck('Number')
        .appendField(currentBlockLang === 'es' ? 'estado sensores IR (0-15) umbral <' : 'IR sensors state (0-15) <');
      this.setInputsInline(true);
      this.setOutput(true, 'Number');
      this.setColour(30);
    },
  };

  Blockly.Blocks['dashboard_send_metric'] = {
    init() {
      this.appendValueInput('LABEL')
        .setCheck('String')
        .appendField(currentBlockLang === 'es' ? 'enviar a tablero/graficador etiqueta' : 'send telemetry label');
      this.appendValueInput('VALUE')
        .setCheck('Number')
        .appendField(currentBlockLang === 'es' ? 'valor' : 'value');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(160);
    },
  };

  Blockly.Blocks['py_expr'] = {
    init() {
      this.appendDummyInput()
        .appendField('py:')
        .appendField(new Blockly.FieldTextInput('0'), 'CODE');
      this.setOutput(true, null);
      this.setColour('#64748b');
      this.setTooltip('Expresión Python personalizada');
    },
  };

  } // end if (!blocksRegistered)

  if (generatorsRegistered) return;
  generatorsRegistered = true;

  registerPythonGenerators();
}

/* ============================================================================
 * 6. CircuitPython Generators + Setup Hoisting
 * ============================================================================ */

type GenInternal = PythonGenerator & {
  definitions_: Record<string, string>;
  _hoistedSetup?: string[];
  INDENT?: string;
};

const PY_HOISTED_SETUP_BLOCKS = new Set([
  'explorer_setup',
  'ib_servo_setup',
  'ib_digital_in_setup',
  'ib_digital_out_setup',
  'ib_analog_in_setup',
  'ib_analog_out_setup',
  'sumo_ir_setup',
  'sumo_ultrasonic_setup',
  'sumo_accel_setup',
  'sumov2_setup',
  'sumov2_color_table',
]);

function defs(generator: PythonGenerator): Record<string, string> {
  return (generator as unknown as GenInternal).definitions_;
}

function getVarName(generator: PythonGenerator, block: Blockly.Block, field: string, fallback: string): string {
  const id = block.getFieldValue(field);
  if (!id) return fallback;
  return generator.getVariableName(id) || fallback;
}

function numInput(
  generator: PythonGenerator,
  block: Blockly.Block,
  name: string,
  fallback: string,
): string {
  const code = generator.valueToCode(block, name, Order.NONE);
  if (code) return code;
  const target = block.getInputTargetBlock(name);
  if (target) {
    const v = target.getFieldValue('NUM');
    if (v !== null && v !== undefined) return String(v);
  }
  return fallback;
}

function ensureBoardImport(generator: PythonGenerator): void {
  defs(generator)['import_board'] = 'import board';
}

function ensureIdeaBoardDefs(generator: PythonGenerator): void {
  const d = defs(generator);
  d['import_board'] = 'import board';
  d['import_ideaboard'] = 'from ideaboard import IdeaBoard';
  d['ib_init'] = 'ib = IdeaBoard()';
}

function ensureSleepImport(generator: PythonGenerator, withMonotonic = false): void {
  const d = defs(generator);
  if (withMonotonic || d['import_sleep']?.includes('monotonic')) {
    d['import_sleep'] = 'from time import sleep, monotonic';
  } else {
    d['import_sleep'] = 'from time import sleep';
  }
}

function ensureIrDefs(generator: PythonGenerator): void {
  ensureIdeaBoardDefs(generator);
  defs(generator)['ir_setup'] = [
    'sen1 = ib.AnalogIn(board.IO36)',
    'sen2 = ib.AnalogIn(board.IO39)',
    'sen3 = ib.AnalogIn(board.IO34)',
    'sen4 = ib.AnalogIn(board.IO35)',
    'infrarrojos = [sen1, sen2, sen3, sen4]',
    '',
    'def arreglo_a_entero(bits):',
    '    valor = 0',
    '    for bit in bits:',
    '        valor = (valor << 1) | bit',
    '    return valor',
    '',
    'def leer_sensores(infrarrojos, valor_critico=10000):',
    '    return [int(sen.value < valor_critico) for sen in infrarrojos]',
    '',
    'def line_status(infrarrojos, valor_critico=10000):',
    '    return arreglo_a_entero(leer_sensores(infrarrojos, valor_critico))',
    '',
    'def on_white(infrarrojos, valor_critico=10000):',
    '    return line_status(infrarrojos, valor_critico) > 0',
  ].join('\n');
}

function pyEscape(s: string): string {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r');
}

function sumov2ColorTableRows(block: Blockly.Block): Array<{
  name: string;
  r: number;
  g: number;
  b: number;
}> {
  const rows: Array<{ name: string; r: number; g: number; b: number }> = [];
  let row = block.getInputTargetBlock('ROWS');
  while (row) {
    if (row.type === 'sumov2_color_row') {
      rows.push({
        name: String(row.getFieldValue('NAME') || '').trim(),
        r: Number(row.getFieldValue('R')) || 0,
        g: Number(row.getFieldValue('G')) || 0,
        b: Number(row.getFieldValue('B')) || 0,
      });
    }
    row = row.getNextBlock();
  }
  return rows;
}

function registerPythonGenerators(): void {
  pythonGenerator.addReservedWords('colors');

  // Override math_change so CircuitPython doesn't try `from numbers import Number`
  pythonGenerator.forBlock['math_change'] = (block, generator) => {
    const delta = generator.valueToCode(block, 'DELTA', Order.ADDITIVE) || '0';
    const varName = getVarName(generator, block, 'VAR', 'item');
    return `${varName} = (${varName} if isinstance(${varName}, (int, float)) else 0) + ${delta}\n`;
  };

  // Control / Time
  pythonGenerator.forBlock['controls_forever'] = (block, generator) => {
    ensureSleepImport(generator);
    const indent = (generator as unknown as GenInternal).INDENT || '  ';
    const branch = generator.statementToCode(block, 'DO') || `${indent}pass\n`;
    return `while True:\n${indent}sleep(0.01)\n${branch}`;
  };

  pythonGenerator.forBlock['ib_forever'] = (block, generator) => {
    const indent = (generator as unknown as GenInternal).INDENT || '  ';
    const body = generator.statementToCode(block, 'DO') || `${indent}pass\n`;
    return `while True:\n${body}`;
  };

  pythonGenerator.forBlock['time_sleep'] = (block, generator) => {
    ensureSleepImport(generator);
    const sec = generator.valueToCode(block, 'SECONDS', Order.NONE) || '1';
    return `sleep(${sec})\n`;
  };

  pythonGenerator.forBlock['ib_sleep'] = (block, generator) => {
    ensureSleepImport(generator);
    const sec = generator.valueToCode(block, 'SECONDS', Order.NONE) || '0.1';
    return `sleep(${sec})\n`;
  };

  pythonGenerator.forBlock['controls_every'] = (block, generator) => {
    ensureSleepImport(generator, true);
    const seconds = generator.valueToCode(block, 'SECONDS', Order.NONE) || '1';
    const indent = (generator as unknown as GenInternal).INDENT || '  ';
    const branch = generator.statementToCode(block, 'DO') || `${indent}pass\n`;
    const bAny = block as Blockly.Block & { _timerNum?: number };
    if (!bAny._timerNum) bAny._timerNum = ++timerCounter;
    const timerId = `_timer_${bAny._timerNum}`;
    defs(generator)[timerId] = `${timerId} = monotonic()`;
    return `if monotonic() - ${timerId} >= ${seconds}:\n${indent}${timerId} = monotonic()\n${branch}`;
  };

  pythonGenerator.forBlock['text_to_number'] = (block, generator) => {
    defs(generator)['to_number'] = [
      'def _to_number(x):',
      '  try:',
      '    return float(x)',
      '  except (ValueError, TypeError):',
      '    return 0.0',
    ].join('\n');
    const value = generator.valueToCode(block, 'VALUE', Order.NONE) || '0';
    return [`_to_number(${value})`, Order.FUNCTION_CALL];
  };

  // IdeaBoard
  pythonGenerator.forBlock['ib_pixel'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    return `ib.pixel = (${block.getFieldValue('COLOUR') || '0, 0, 0'})\n`;
  };

  pythonGenerator.forBlock['ib_pixel_rgb'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    const r = generator.valueToCode(block, 'R', Order.NONE) || '0';
    const g = generator.valueToCode(block, 'G', Order.NONE) || '0';
    const b = generator.valueToCode(block, 'B', Order.NONE) || '0';
    return `ib.pixel = (${r}, ${g}, ${b})\n`;
  };

  pythonGenerator.forBlock['ib_brightness'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    const val = generator.valueToCode(block, 'BRIGHTNESS', Order.NONE) || '0.3';
    return `ib.brightness = ${val}\n`;
  };

  pythonGenerator.forBlock['ib_arcoiris'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    const val = generator.valueToCode(block, 'VALUE', Order.NONE) || '0';
    return `ib.arcoiris = ${val}\n`;
  };

  pythonGenerator.forBlock['ib_pixel_rainbow'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    const hue = generator.valueToCode(block, 'HUE', Order.NONE) || '0';
    return `ib.arcoiris = ${hue}\n`;
  };

  pythonGenerator.forBlock['ib_motors'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    const m1 = generator.valueToCode(block, 'MOTOR1', Order.NONE) || '0';
    const m2 = generator.valueToCode(block, 'MOTOR2', Order.NONE) || '0';
    return `ib.motor_1.throttle = ${m1}\nib.motor_2.throttle = ${m2}\n`;
  };

  pythonGenerator.forBlock['ib_motor_set'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    const motor = block.getFieldValue('MOTOR') === '2' ? 'motor_2' : 'motor_1';
    const speed = generator.valueToCode(block, 'SPEED', Order.NONE) || '0';
    return `ib.${motor}.throttle = ${speed}\n`;
  };

  pythonGenerator.forBlock['ib_servo_setup'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    const varName = getVarName(generator, block, 'SERVO_VAR', 'myServo');
    const pin = block.getFieldValue('PIN') || 'board.IO4';
    return `${varName} = ib.Servo(${pin})\n`;
  };

  pythonGenerator.forBlock['ib_servo_angle'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    const hasVar = Boolean(block.getFieldValue('SERVO_VAR'));
    const varName = hasVar
      ? getVarName(generator, block, 'SERVO_VAR', 'myServo')
      : 'ib.servo_1';
    const angle = generator.valueToCode(block, 'ANGLE', Order.NONE) || '90';
    return `${varName}.angle = ${angle}\n`;
  };

  pythonGenerator.forBlock['ib_digital_in_setup'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    const varName = getVarName(generator, block, 'PIN_VAR', 'myInput');
    const pin = block.getFieldValue('PIN') || 'board.IO4';
    const pull = block.getFieldValue('PULL') || 'ib.UP';
    if (pull === 'None') return `${varName} = ib.DigitalIn(${pin})\n`;
    return `${varName} = ib.DigitalIn(${pin}, pull=${pull})\n`;
  };

  pythonGenerator.forBlock['ib_digital_in_read'] = (block, generator) => {
    const varName = getVarName(generator, block, 'PIN_VAR', 'myInput');
    return [`${varName}.value`, Order.ATOMIC];
  };

  pythonGenerator.forBlock['ib_digital_out_setup'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    const varName = getVarName(generator, block, 'PIN_VAR', 'myOutput');
    const pin = block.getFieldValue('PIN') || 'board.IO4';
    return `${varName} = ib.DigitalOut(${pin})\n`;
  };

  pythonGenerator.forBlock['ib_digital_out_write'] = (block, generator) => {
    const varName = getVarName(generator, block, 'PIN_VAR', 'myOutput');
    const val = block.getFieldValue('VALUE') || 'True';
    return `${varName}.value = ${val}\n`;
  };

  pythonGenerator.forBlock['ib_analog_in_setup'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    const varName = getVarName(generator, block, 'PIN_VAR', 'myAnalog');
    const pin = block.getFieldValue('PIN') || 'board.IO33';
    return `${varName} = ib.AnalogIn(${pin})\n`;
  };

  pythonGenerator.forBlock['ib_analog_in_read'] = (block, generator) => {
    const varName = getVarName(generator, block, 'PIN_VAR', 'myAnalog');
    return [`${varName}.value`, Order.ATOMIC];
  };

  pythonGenerator.forBlock['ib_analog_out_setup'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    const varName = getVarName(generator, block, 'PIN_VAR', 'myDAC');
    const pin = block.getFieldValue('PIN') || 'board.IO25';
    return `${varName} = ib.AnalogOut(${pin})\n`;
  };

  pythonGenerator.forBlock['ib_analog_out_write'] = (block, generator) => {
    const varName = getVarName(generator, block, 'PIN_VAR', 'myDAC');
    const val = generator.valueToCode(block, 'VALUE', Order.NONE) || '0';
    return `${varName}.value = ${val}\n`;
  };

  pythonGenerator.forBlock['ib_map_range'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    const value = generator.valueToCode(block, 'VALUE', Order.NONE) || '0';
    const inMin = block.getFieldValue('IN_MIN');
    const inMax = block.getFieldValue('IN_MAX');
    const outMin = block.getFieldValue('OUT_MIN');
    const outMax = block.getFieldValue('OUT_MAX');
    return [
      `ib.map_range(${value}, ${inMin}, ${inMax}, ${outMin}, ${outMax})`,
      Order.FUNCTION_CALL,
    ];
  };

  pythonGenerator.forBlock['ib_event_handler'] = (block, generator) => {
    ensureBoardImport(generator);
    const d = defs(generator);
    d['import_keypad'] = 'import keypad';
    d['keys_init'] = 'keys = keypad.Keys((board.IO0,), value_when_pressed=False, pull=True)';
    const indent = (generator as unknown as GenInternal).INDENT || '  ';
    const branch = generator.statementToCode(block, 'DO') || `${indent}pass\n`;
    return `event = keys.events.get()\nif event:\n${branch}`;
  };

  pythonGenerator.forBlock['ib_event_state'] = (block) => {
    const state = block.getFieldValue('STATE') || 'pressed';
    return [`event.${state}`, Order.ATOMIC];
  };

  pythonGenerator.forBlock['ib_boot_pressed'] = (_block, generator) => {
    ensureIdeaBoardDefs(generator);
    defs(generator)['boot_btn'] = 'boot_btn = ib.DigitalIn(board.IO0)';
    return ['not boot_btn.value', Order.LOGICAL_NOT];
  };

  pythonGenerator.forBlock['data_log'] = (block, generator) => {
    const filename = block.getFieldValue('FILENAME') || 'data.csv';
    const bAny = block as Blockly.Block & { itemCount_?: number };
    const count = bAny.itemCount_ ?? 1;
    const values: string[] = [];
    for (let i = 0; i < count; i++) {
      values.push(generator.valueToCode(block, 'ADD' + i, Order.NONE) || 'None');
    }
    return `_f = open("${filename}", "ab")\n_f.write((",".join([str(_v) for _v in [${values.join(', ')}]]) + "\\n").encode())\n_f.close()\n`;
  };

  // MQTT / IoT
  pythonGenerator.forBlock['mqtt_setup'] = (block, generator) => {
    const varName = getVarName(generator, block, 'CLIENT_VAR', 'mqtt');
    const ssid = pyEscape(block.getFieldValue('SSID') || '');
    const wifiPass = pyEscape(block.getFieldValue('WIFI_PASS') || '');
    const broker = pyEscape(block.getFieldValue('BROKER') || 'broker.hivemq.com');
    const port = block.getFieldValue('PORT') || 1883;
    const mqttUser = pyEscape(block.getFieldValue('MQTT_USER') || '');
    const mqttPass = pyEscape(block.getFieldValue('MQTT_PASS') || '');
    const indent = (generator as unknown as GenInternal).INDENT || '  ';
    const d = defs(generator);
    d['import_wifi'] = 'import wifi';
    d['import_socketpool'] = 'import socketpool';
    d['import_minimqtt'] = 'import adafruit_minimqtt.adafruit_minimqtt as MQTT';
    return (
      `wifi.radio.connect("${ssid}", "${wifiPass}")\n` +
      `print("WiFi connected:", str(wifi.radio.ipv4_address))\n` +
      `_pool = socketpool.SocketPool(wifi.radio)\n` +
      `${varName} = MQTT.MQTT(broker="${broker}", port=${port}, username="${mqttUser}", password="${mqttPass}", socket_pool=_pool)\n` +
      `_mqtt_last_topic = ""\n_mqtt_last_message = ""\n` +
      `def _on_connect(c, u, f, rc): print("MQTT connected")\n` +
      `def _on_disconnect(c, u, rc): print("MQTT disconnected")\n` +
      `def _on_message(c, t, m):\n${indent}global _mqtt_last_topic, _mqtt_last_message\n${indent}_mqtt_last_topic = t\n${indent}_mqtt_last_message = m\n` +
      `${varName}.on_connect = _on_connect\n` +
      `${varName}.on_disconnect = _on_disconnect\n` +
      `${varName}.on_message = _on_message\n` +
      `${varName}.connect()\n`
    );
  };

  pythonGenerator.forBlock['mqtt_subscribe'] = (block, generator) => {
    const varName = getVarName(generator, block, 'CLIENT_VAR', 'mqtt');
    const topic = generator.valueToCode(block, 'TOPIC', Order.NONE) || '""';
    return `${varName}.subscribe(${topic})\n`;
  };

  pythonGenerator.forBlock['mqtt_loop'] = (block, generator) => {
    const varName = getVarName(generator, block, 'CLIENT_VAR', 'mqtt');
    return `${varName}.loop()\n`;
  };

  pythonGenerator.forBlock['mqtt_publish'] = (block, generator) => {
    const varName = getVarName(generator, block, 'CLIENT_VAR', 'mqtt');
    const topic = generator.valueToCode(block, 'TOPIC', Order.NONE) || '""';
    const message = generator.valueToCode(block, 'MESSAGE', Order.NONE) || '""';
    return `${varName}.publish(${topic}, str(${message}))\n`;
  };

  pythonGenerator.forBlock['mqtt_on_message'] = (block, generator) => {
    const indent = (generator as unknown as GenInternal).INDENT || '  ';
    const branch = generator.statementToCode(block, 'DO') || `${indent}pass\n`;
    return `if _mqtt_last_message:\n${branch}${indent}_mqtt_last_message = ""\n${indent}_mqtt_last_topic = ""\n`;
  };

  pythonGenerator.forBlock['mqtt_received_message'] = () => [
    '_mqtt_last_message',
    Order.ATOMIC,
  ];

  pythonGenerator.forBlock['mqtt_received_topic'] = () => [
    '_mqtt_last_topic',
    Order.ATOMIC,
  ];

  // Dashboard
  pythonGenerator.forBlock['dashboard_on_receive'] = (block, generator) => {
    defs(generator)['dashboard_serial'] =
      'import supervisor\nimport sys\n\n' +
      '_dash_key = ""\n_dash_value = ""\n\n' +
      'def _dash_check():\n' +
      '    global _dash_key, _dash_value\n' +
      '    if supervisor.runtime.serial_bytes_available:\n' +
      '        line = sys.stdin.readline().strip()\n' +
      '        if ":" in line:\n' +
      '            parts = line.split(":", 1)\n' +
      '            _dash_key = parts[0]\n' +
      '            _dash_value = parts[1]\n' +
      '            return True\n' +
      '    return False\n';
    const indent = (generator as unknown as GenInternal).INDENT || '  ';
    const inner = generator.statementToCode(block, 'DO') || `${indent}pass\n`;
    return `if _dash_check():\n${inner}`;
  };

  pythonGenerator.forBlock['dashboard_key'] = () => ['_dash_key', Order.ATOMIC];
  pythonGenerator.forBlock['dashboard_value'] = () => ['_dash_value', Order.ATOMIC];

  pythonGenerator.forBlock['dashboard_send'] = (block, generator) => {
    let code = '';
    for (let i = 0; block.getInput('KEY' + i); i++) {
      const key = generator.valueToCode(block, 'KEY' + i, Order.NONE) || '""';
      const value = generator.valueToCode(block, 'VALUE' + i, Order.NONE) || '""';
      code += `print(str(${key}) + ":" + str(${value}))\n`;
    }
    return code;
  };

  pythonGenerator.forBlock['dashboard_send_metric'] = (block, generator) => {
    const label = generator.valueToCode(block, 'LABEL', Order.NONE) || '"dist"';
    const value = generator.valueToCode(block, 'VALUE', Order.NONE) || '0';
    return `print(f"[DASH] {${label}}={${value}}")\n`;
  };

  pythonGenerator.forBlock['py_expr'] = (block) => [
    String(block.getFieldValue('CODE') || '0'),
    Order.ATOMIC,
  ];

  // Sumobot official + CENFOTEC
  pythonGenerator.forBlock['sumo_ir_setup'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    const s1 = block.getFieldValue('S1_NAME');
    const p1 = block.getFieldValue('S1_PIN');
    const s2 = block.getFieldValue('S2_NAME');
    const p2 = block.getFieldValue('S2_PIN');
    const s3 = block.getFieldValue('S3_NAME');
    const p3 = block.getFieldValue('S3_PIN');
    const s4 = block.getFieldValue('S4_NAME');
    const p4 = block.getFieldValue('S4_PIN');
    return `${s1} = ib.AnalogIn(${p1})\n${s2} = ib.AnalogIn(${p2})\n${s3} = ib.AnalogIn(${p3})\n${s4} = ib.AnalogIn(${p4})\n`;
  };

  pythonGenerator.forBlock['sumo_ir_read'] = (block) => {
    const sensor = block.getFieldValue('SENSOR') || '1';
    const nameMap: Record<string, string> = {
      '1': 'S1_NAME',
      '2': 'S2_NAME',
      '3': 'S3_NAME',
      '4': 'S4_NAME',
    };
    const setupBlocks = block.workspace.getBlocksByType('sumo_ir_setup', true);
    const varName =
      setupBlocks.length > 0
        ? setupBlocks[0].getFieldValue(nameMap[sensor])
        : `Sensor${sensor}`;
    return [`${varName}.value`, Order.ATOMIC];
  };

  pythonGenerator.forBlock['sumo_ultrasonic_setup'] = (block, generator) => {
    ensureBoardImport(generator);
    const varName = getVarName(generator, block, 'SENSOR_VAR', 'sonar');
    const trig = block.getFieldValue('TRIG') || 'board.IO26';
    const echo = block.getFieldValue('ECHO') || 'board.IO25';
    return `from hcsr04 import HCSR04\n${varName} = HCSR04(${trig}, ${echo})\n`;
  };

  pythonGenerator.forBlock['sumo_ultrasonic_read'] = (block, generator) => {
    const varName = getVarName(generator, block, 'SENSOR_VAR', 'sonar');
    return [`${varName}.dist_cm()`, Order.ATOMIC];
  };

  pythonGenerator.forBlock['sumo_accel_setup'] = (block, generator) => {
    ensureBoardImport(generator);
    const varName = getVarName(generator, block, 'SENSOR_VAR', 'sensor');
    return `from adafruit_lsm6ds.lsm6ds3trc import LSM6DS3TRC\ni2c = board.I2C()\n${varName} = LSM6DS3TRC(i2c, 0x6b)\n`;
  };

  pythonGenerator.forBlock['sumo_accel_read'] = (block, generator) => {
    const varName = getVarName(generator, block, 'SENSOR_VAR', 'sensor');
    const axis = block.getFieldValue('AXIS') || '0';
    return [`${varName}.acceleration[${axis}]`, Order.ATOMIC];
  };

  pythonGenerator.forBlock['sumo_gyro_read'] = (block, generator) => {
    const varName = getVarName(generator, block, 'SENSOR_VAR', 'sensor');
    const axis = block.getFieldValue('AXIS') || '0';
    return [`${varName}.gyro[${axis}]`, Order.ATOMIC];
  };

  pythonGenerator.forBlock['sumo_calibrate_gyro'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    ensureSleepImport(generator, true);
    defs(generator)['import_math'] = 'import math';
    defs(generator)['sumo_pdi'] = SUMO_PDI_DEFS;
    const varName = getVarName(generator, block, 'SENSOR_VAR', 'sensor');
    const seconds = numInput(generator, block, 'SECONDS', '2');
    return [`_calibrar_drift(${varName}, ${seconds})`, Order.FUNCTION_CALL];
  };

  pythonGenerator.forBlock['sumo_straight_move'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    ensureSleepImport(generator, true);
    defs(generator)['import_math'] = 'import math';
    defs(generator)['sumo_pdi'] = SUMO_PDI_DEFS;
    const varName = getVarName(generator, block, 'SENSOR_VAR', 'sensor');
    const drift = numInput(generator, block, 'DRIFT', '0');
    const duration = numInput(generator, block, 'DURATION', '2');
    return `_straight_move(${varName}, 0.5, ${duration}, ${drift})\n`;
  };

  pythonGenerator.forBlock['sumo_turn_degrees'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    ensureSleepImport(generator, true);
    defs(generator)['import_math'] = 'import math';
    defs(generator)['sumo_pdi'] = SUMO_PDI_DEFS;
    const varName = getVarName(generator, block, 'SENSOR_VAR', 'sensor');
    const drift = numInput(generator, block, 'DRIFT', '0');
    const degrees = numInput(generator, block, 'DEGREES', '90');
    const speed = numInput(generator, block, 'SPEED', '0.25');
    return `_girar_grados(${varName}, ${degrees}, ${drift}, ${speed})\n`;
  };

  pythonGenerator.forBlock['sumo_move'] = (block, generator) => {
    ensureIdeaBoardDefs(generator);
    const dir = block.getFieldValue('DIR');
    const speed = generator.valueToCode(block, 'SPEED', Order.NONE) || '0.6';
    if (dir === 'backward') {
      return `ib.motor_1.throttle = -(${speed})\nib.motor_2.throttle = -(${speed})\n`;
    }
    if (dir === 'left') {
      return `ib.motor_1.throttle = -(${speed})\nib.motor_2.throttle = ${speed}\n`;
    }
    if (dir === 'right') {
      return `ib.motor_1.throttle = ${speed}\nib.motor_2.throttle = -(${speed})\n`;
    }
    return `ib.motor_1.throttle = ${speed}\nib.motor_2.throttle = ${speed}\n`;
  };

  pythonGenerator.forBlock['sumo_stop'] = (_block, generator) => {
    ensureIdeaBoardDefs(generator);
    return `ib.motor_1.throttle = 0\nib.motor_2.throttle = 0\n`;
  };

  pythonGenerator.forBlock['sumo_ultrasonic_cm'] = (_block, generator) => {
    ensureIdeaBoardDefs(generator);
    defs(generator)['import_hcsr04'] = 'from hcsr04 import HCSR04';
    defs(generator)['sonar_init'] = 'sonar = HCSR04(board.IO25, board.IO26)';
    return ['sonar.dist_cm()', Order.FUNCTION_CALL];
  };

  pythonGenerator.forBlock['sumo_ir_value'] = (block, generator) => {
    ensureIrDefs(generator);
    const sen = block.getFieldValue('SENSOR') || 'sen1';
    return [`${sen}.value`, Order.MEMBER];
  };

  pythonGenerator.forBlock['sumo_ir_on_white'] = (block, generator) => {
    ensureIrDefs(generator);
    const th = generator.valueToCode(block, 'THRESHOLD', Order.NONE) || '10000';
    return [`on_white(infrarrojos, ${th})`, Order.FUNCTION_CALL];
  };

  pythonGenerator.forBlock['sumo_ir_bitmask'] = (block, generator) => {
    ensureIrDefs(generator);
    const th = generator.valueToCode(block, 'THRESHOLD', Order.NONE) || '10000';
    return [`line_status(infrarrojos, ${th})`, Order.FUNCTION_CALL];
  };

  // SumoBot v2
  const ensureSumoV2ColorNameDef = (generator: PythonGenerator) => {
    defs(generator)['sumov2_color_distance'] =
      'def _color_distance(a, b):\n' +
      '  return ((a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2) ** 0.5\n';
    const unknown = generator.quote_(
      Blockly.Msg['SUMOV2_COLOR_UNKNOWN'] || 'unknown',
    );
    defs(generator)['sumov2_color_name'] =
      'def _color_name(sample):\n' +
      '  best = None\n' +
      '  best_d = None\n' +
      '  second_d = None\n' +
      '  for name in colors:\n' +
      '    d = _color_distance(sample, colors[name])\n' +
      '    if best_d is None or d < best_d:\n' +
      '      second_d = best_d\n' +
      '      best_d = d\n' +
      '      best = name\n' +
      '    elif second_d is None or d < second_d:\n' +
      '      second_d = d\n' +
      '  if best is None or best_d > _color_tolerance:\n' +
      `    return ${unknown}\n` +
      '  if second_d is not None and second_d - best_d < _color_margin:\n' +
      `    return ${unknown}\n` +
      '  return best\n';
  };

  pythonGenerator.forBlock['sumov2_setup'] = (block, generator) => {
    const varName = getVarName(generator, block, 'SUMO_VAR', 'sumo');
    return `from sumobotv2 import SumoBotV2\n${varName} = SumoBotV2()\n`;
  };

  pythonGenerator.forBlock['sumov2_ir_read'] = (block, generator) => {
    const varName = getVarName(generator, block, 'SUMO_VAR', 'sumo');
    return [
      `${varName}.infrared[${block.getFieldValue('SENSOR') || '0'}]`,
      Order.MEMBER,
    ];
  };

  pythonGenerator.forBlock['sumov2_measure_infrared'] = (block, generator) => {
    const varName = getVarName(generator, block, 'SUMO_VAR', 'sumo');
    return [`${varName}.infrared`, Order.MEMBER];
  };

  pythonGenerator.forBlock['sumov2_accel_read'] = (block, generator) => {
    const varName = getVarName(generator, block, 'SUMO_VAR', 'sumo');
    return [
      `${varName}.accel[${block.getFieldValue('AXIS') || '0'}]`,
      Order.MEMBER,
    ];
  };

  pythonGenerator.forBlock['sumov2_gyro_read'] = (block, generator) => {
    const varName = getVarName(generator, block, 'SUMO_VAR', 'sumo');
    return [
      `${varName}.gyro[${block.getFieldValue('AXIS') || '0'}]`,
      Order.MEMBER,
    ];
  };

  pythonGenerator.forBlock['sumov2_detector'] = (block, generator) => {
    const varName = getVarName(generator, block, 'SUMO_VAR', 'sumo');
    return [`${varName}.detector`, Order.MEMBER];
  };

  pythonGenerator.forBlock['sumov2_led'] = (block, generator) => {
    const varName = getVarName(generator, block, 'SUMO_VAR', 'sumo');
    const r = generator.valueToCode(block, 'R', Order.NONE) || '0';
    const g = generator.valueToCode(block, 'G', Order.NONE) || '0';
    const b = generator.valueToCode(block, 'B', Order.NONE) || '0';
    return `${varName}.led = (${r}, ${g}, ${b})\n`;
  };

  pythonGenerator.forBlock['sumov2_measure_color'] = (block, generator) => {
    const varName = getVarName(generator, block, 'SUMO_VAR', 'sumo');
    return [`list(${varName}.color())`, Order.FUNCTION_CALL];
  };

  pythonGenerator.forBlock['sumov2_color_table'] = (block, generator) => {
    const entries = sumov2ColorTableRows(block).map(
      (row) => `${generator.quote_(row.name)}: [${row.r}, ${row.g}, ${row.b}]`,
    );
    const tol = Number(block.getFieldValue('TOLERANCE')) || 0;
    const margin = Number(block.getFieldValue('MARGIN')) || 0;
    return `colors = {${entries.join(', ')}}\n_color_tolerance = ${tol}\n_color_margin = ${margin}\n`;
  };

  pythonGenerator.forBlock['sumov2_color_row'] = () => '';

  pythonGenerator.forBlock['sumov2_color_name'] = (block, generator) => {
    ensureSumoV2ColorNameDef(generator);
    const color = generator.valueToCode(block, 'COLOR', Order.NONE) || '[0, 0, 0]';
    return [`_color_name(${color})`, Order.FUNCTION_CALL];
  };

  pythonGenerator.forBlock['sumov2_color_is'] = (block, generator) => {
    ensureSumoV2ColorNameDef(generator);
    const color = generator.valueToCode(block, 'COLOR', Order.NONE) || '[0, 0, 0]';
    const name = generator.quote_(String(block.getFieldValue('NAME') || ''));
    return [`_color_name(${color}) == ${name}`, Order.RELATIONAL];
  };

  // IdeaSense Explorer
  pythonGenerator.forBlock['explorer_setup'] = () =>
    `from ideasense import IdeaSense\nidea = IdeaSense()\n`;

  pythonGenerator.forBlock['explorer_show_char'] = (block, generator) => {
    defs(generator)['explorer_font5x5'] = EXPLORER_FONT_DEFS;
    const ch = generator.valueToCode(block, 'CHAR', Order.NONE) || "'A'";
    return `_show_char(idea.matrix, ${ch})\n`;
  };

  pythonGenerator.forBlock['explorer_scroll_text'] = (block, generator) => {
    ensureSleepImport(generator);
    defs(generator)['explorer_font5x5'] = EXPLORER_FONT_DEFS;
    const text = generator.valueToCode(block, 'TEXT', Order.NONE) || "'HELLO'";
    const speed = generator.valueToCode(block, 'SPEED', Order.NONE) || '0.08';
    return `_scroll_text(idea.matrix, ${text}, ${speed})\n`;
  };

  pythonGenerator.forBlock['explorer_draw_icon'] = (block) => {
    const icon = block.getFieldValue('ICON') || 'HEART';
    const m = ICON_PATTERNS[icon] || ICON_PATTERNS.HEART;
    const rows = m.map((row) => `[${row.join(', ')}]`).join(', ');
    return `_pat = [${rows}]\nfor _r in range(5):\n    for _c in range(5):\n        idea.matrix[_c, _r] = _pat[_r][_c]\n`;
  };

  pythonGenerator.forBlock['explorer_matrix_draw'] = (block) => {
    const raw = block.getFieldValue('PATTERN');
    let m: number[][];
    try {
      m = JSON.parse(raw);
      if (!Array.isArray(m)) m = FieldMatrix._empty();
    } catch {
      m = FieldMatrix._empty();
    }
    const rows = m.map((row) => `[${row.join(', ')}]`).join(', ');
    return `_pat = [${rows}]\nfor _r in range(5):\n    for _c in range(5):\n        idea.matrix[_c, _r] = _pat[_r][_c]\n`;
  };

  pythonGenerator.forBlock['explorer_matrix_set'] = (block, generator) => {
    const x = generator.valueToCode(block, 'X', Order.NONE) || '0';
    const y = generator.valueToCode(block, 'Y', Order.NONE) || '0';
    const state = block.getFieldValue('STATE') || '1';
    return `idea.matrix[${x}, ${y}] = ${state}\n`;
  };

  pythonGenerator.forBlock['explorer_matrix_fill'] = (block) =>
    `idea.matrix.fill(${block.getFieldValue('VALUE') || '0'})\n`;

  pythonGenerator.forBlock['explorer_matrix_brightness'] = (block, generator) => {
    const val = generator.valueToCode(block, 'BRIGHTNESS', Order.NONE) || '0.3';
    return `idea.matrix.brightness(${val})\n`;
  };

  pythonGenerator.forBlock['explorer_temp'] = () => ['idea.temp', Order.ATOMIC];
  pythonGenerator.forBlock['explorer_humid'] = () => ['idea.humid', Order.ATOMIC];
  pythonGenerator.forBlock['explorer_light'] = () => ['idea.light', Order.ATOMIC];
  pythonGenerator.forBlock['explorer_accel'] = (block) => [
    `idea.accel[${block.getFieldValue('AXIS') || '0'}]`,
    Order.ATOMIC,
  ];
  pythonGenerator.forBlock['explorer_gyro'] = (block) => [
    `idea.gyro[${block.getFieldValue('AXIS') || '0'}]`,
    Order.ATOMIC,
  ];
  pythonGenerator.forBlock['explorer_button_state'] = (block) => {
    const btn = block.getFieldValue('BTN') || '0';
    const state = block.getFieldValue('STATE') || 'pressed';
    return [`idea.${state}[${btn}]`, Order.ATOMIC];
  };

  // Setup block hoisting (top-level setup blocks move cleanly above user defs)
  PY_HOISTED_SETUP_BLOCKS.forEach((type) => {
    const generate = pythonGenerator.forBlock[type];
    if (!generate) return;
    pythonGenerator.forBlock[type] = function (block, generator) {
      const code = generate.call(this, block, generator);
      if (typeof code !== 'string') return code ?? '';
      if (block.getSurroundParent()) return code;
      const body: string[] = [];
      code.split('\n').forEach((line: string) => {
        if (/^(from\s+\S+\s+)?import\s+\S+/.test(line)) {
          defs(generator)[`import_${line}`] = line;
        } else if (line.trim()) {
          body.push(line);
        }
      });
      const genInternal = generator as unknown as GenInternal;
      if (!genInternal._hoistedSetup) genInternal._hoistedSetup = [];
      if (body.length) genInternal._hoistedSetup.push(body.join('\n'));
      return '';
    };
  });

  const pyInit = pythonGenerator.init.bind(pythonGenerator);
  pythonGenerator.init = function (ws: Blockly.Workspace) {
    (this as unknown as GenInternal)._hoistedSetup = [];
    pyInit(ws);
  };

  const pyFinish = pythonGenerator.finish.bind(pythonGenerator);
  pythonGenerator.finish = function (code: string) {
    const genInternal = this as unknown as GenInternal;
    const setup = (genInternal._hoistedSetup || []).join('\n');
    const rest: Record<string, string> = { ...genInternal.definitions_ };
    const vars = rest.variables || '';
    const ibInit = rest.ib_init || '';
    delete rest.variables;
    delete rest.ib_init;

    const ordered: Record<string, string> = {};
    if (vars) ordered.variables = vars;
    // Keep import_* first so Blockly's finish() buckets imports cleanly, then ib_init & _setup
    Object.entries(rest).forEach(([k, v]) => {
      if (k.startsWith('import_')) {
        ordered[k] = v;
        delete rest[k];
      }
    });
    if (ibInit) ordered.ib_init = ibInit;
    if (setup) ordered._setup = setup;
    Object.entries(rest).forEach(([k, v]) => {
      ordered[k] = v;
    });
    genInternal.definitions_ = ordered;
    return pyFinish(code);
  };
}

export function generateCircuitPythonFromWorkspace(
  workspace: Blockly.Workspace,
): string {
  const code = pythonGenerator.workspaceToCode(workspace).trim();
  if (!code) {
    return '# Arrastra bloques o escribe código CircuitPython aquí\nfrom ideaboard import IdeaBoard\n\nib = IdeaBoard()\n';
  }
  return `${code}\n`;
}

export function generateCircuitPythonWithBlockMap(
  workspace: Blockly.Workspace,
): StrippedCodeWithBlockMap {
  const prevPrefix = pythonGenerator.STATEMENT_PREFIX;
  pythonGenerator.STATEMENT_PREFIX = '#@blk:%1\n';
  try {
    const marked = pythonGenerator.workspaceToCode(workspace);
    return stripBlockMarkersAndBuildLineMap(marked);
  } finally {
    pythonGenerator.STATEMENT_PREFIX = prevPrefix;
  }
}

/* ============================================================================
 * 7. Full IdeaScratch v4.37 + CENFOTEC Toolbox Configuration
 * ============================================================================ */

export function getToolboxConfig(lang: LangCode) {
  const m = BLOCK_MESSAGES[lang];
  const isEs = lang === 'es';
  return {
    kind: 'categoryToolbox',
    contents: [
      {
        kind: 'category',
        name: m.CAT_CONTROL,
        colour: '#0fBD8C',
        contents: [
          { kind: 'block', type: 'controls_forever' },
          { kind: 'block', type: 'ib_forever' },
          {
            kind: 'block',
            type: 'controls_every',
            inputs: {
              SECONDS: { shadow: { type: 'math_number', fields: { NUM: 2 } } },
            },
          },
          {
            kind: 'block',
            type: 'time_sleep',
            inputs: {
              SECONDS: { shadow: { type: 'math_number', fields: { NUM: 1 } } },
            },
          },
          {
            kind: 'block',
            type: 'controls_repeat_ext',
            inputs: {
              TIMES: { shadow: { type: 'math_number', fields: { NUM: 10 } } },
            },
          },
          { kind: 'block', type: 'controls_whileUntil' },
          {
            kind: 'block',
            type: 'controls_for',
            inputs: {
              FROM: { shadow: { type: 'math_number', fields: { NUM: 1 } } },
              TO: { shadow: { type: 'math_number', fields: { NUM: 10 } } },
              BY: { shadow: { type: 'math_number', fields: { NUM: 1 } } },
            },
          },
          { kind: 'block', type: 'controls_forEach' },
          { kind: 'block', type: 'controls_flow_statements' },
        ],
      },
      {
        kind: 'category',
        name: m.CAT_LOGIC,
        colour: '#4C97FF',
        contents: [
          { kind: 'block', type: 'controls_if' },
          { kind: 'block', type: 'logic_compare' },
          { kind: 'block', type: 'logic_operation' },
          { kind: 'block', type: 'logic_negate' },
          { kind: 'block', type: 'logic_boolean' },
          { kind: 'block', type: 'logic_null' },
          { kind: 'block', type: 'logic_ternary' },
        ],
      },
      {
        kind: 'category',
        name: m.CAT_MATH,
        colour: '#59C059',
        contents: [
          { kind: 'block', type: 'math_number', fields: { NUM: 0 } },
          {
            kind: 'block',
            type: 'math_arithmetic',
            inputs: {
              A: { shadow: { type: 'math_number', fields: { NUM: 1 } } },
              B: { shadow: { type: 'math_number', fields: { NUM: 1 } } },
            },
          },
          { kind: 'block', type: 'math_single' },
          { kind: 'block', type: 'math_trig' },
          { kind: 'block', type: 'math_constant' },
          { kind: 'block', type: 'text_to_number' },
          {
            kind: 'block',
            type: 'math_number_property',
            inputs: {
              NUMBER_TO_CHECK: {
                shadow: { type: 'math_number', fields: { NUM: 0 } },
              },
            },
          },
          {
            kind: 'block',
            type: 'math_round',
            inputs: {
              NUM: { shadow: { type: 'math_number', fields: { NUM: 3.1 } } },
            },
          },
          { kind: 'block', type: 'math_on_list' },
          {
            kind: 'block',
            type: 'math_modulo',
            inputs: {
              DIVIDEND: { shadow: { type: 'math_number', fields: { NUM: 64 } } },
              DIVISOR: { shadow: { type: 'math_number', fields: { NUM: 10 } } },
            },
          },
          {
            kind: 'block',
            type: 'math_constrain',
            inputs: {
              VALUE: { shadow: { type: 'math_number', fields: { NUM: 50 } } },
              LOW: { shadow: { type: 'math_number', fields: { NUM: 1 } } },
              HIGH: { shadow: { type: 'math_number', fields: { NUM: 100 } } },
            },
          },
          {
            kind: 'block',
            type: 'math_random_int',
            inputs: {
              FROM: { shadow: { type: 'math_number', fields: { NUM: 1 } } },
              TO: { shadow: { type: 'math_number', fields: { NUM: 100 } } },
            },
          },
          { kind: 'block', type: 'math_random_float' },
          {
            kind: 'block',
            type: 'math_atan2',
            inputs: {
              X: { shadow: { type: 'math_number', fields: { NUM: 1 } } },
              Y: { shadow: { type: 'math_number', fields: { NUM: 1 } } },
            },
          },
        ],
      },
      {
        kind: 'category',
        name: m.CAT_TEXT,
        colour: '#FFBF00',
        contents: [
          {
            kind: 'block',
            type: 'text_print',
            inputs: {
              TEXT: {
                shadow: {
                  type: 'text',
                  fields: { TEXT: isEs ? 'Hola IdeaBoard' : 'Hello IdeaBoard' },
                },
              },
            },
          },
          { kind: 'block', type: 'text' },
          { kind: 'block', type: 'text_join' },
          { kind: 'block', type: 'text_length' },
          { kind: 'block', type: 'text_isEmpty' },
          { kind: 'block', type: 'text_changeCase' },
          { kind: 'block', type: 'text_trim' },
          {
            kind: 'block',
            type: 'text_prompt_ext',
            inputs: {
              TEXT: { shadow: { type: 'text', fields: { TEXT: 'abc' } } },
            },
          },
        ],
      },
      {
        kind: 'category',
        name: m.CAT_VARIABLES,
        custom: 'VARIABLE',
        colour: '#FF8C1A',
      },
      {
        kind: 'category',
        name: m.CAT_FUNCTIONS,
        custom: 'PROCEDURE',
        colour: '#FF6680',
      },
      {
        kind: 'category',
        name: m.CAT_LISTS,
        colour: '#745CA5',
        contents: [
          { kind: 'block', type: 'lists_create_with', extraState: { itemCount: 3 } },
          { kind: 'block', type: 'lists_create_with', extraState: { itemCount: 0 } },
          {
            kind: 'block',
            type: 'lists_repeat',
            inputs: {
              NUM: { shadow: { type: 'math_number', fields: { NUM: 5 } } },
            },
          },
          { kind: 'block', type: 'lists_length' },
          { kind: 'block', type: 'lists_isEmpty' },
          { kind: 'block', type: 'lists_sort' },
          { kind: 'block', type: 'lists_reverse' },
        ],
      },
      {
        kind: 'category',
        name: m.CAT_IDEABOARD,
        colour: '230',
        contents: [
          {
            kind: 'category',
            name: m.CAT_PIXEL,
            colour: '230',
            contents: [
              { kind: 'block', type: 'ib_pixel' },
              {
                kind: 'block',
                type: 'ib_pixel_rgb',
                inputs: {
                  R: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                  G: { shadow: { type: 'math_number', fields: { NUM: 255 } } },
                  B: { shadow: { type: 'math_number', fields: { NUM: 120 } } },
                },
              },
              {
                kind: 'block',
                type: 'ib_brightness',
                inputs: {
                  BRIGHTNESS: {
                    shadow: { type: 'math_number', fields: { NUM: 0.3 } },
                  },
                },
              },
              {
                kind: 'block',
                type: 'ib_arcoiris',
                inputs: {
                  VALUE: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                },
              },
            ],
          },
          {
            kind: 'category',
            name: m.CAT_MOTOR,
            colour: '230',
            contents: [
              {
                kind: 'block',
                type: 'ib_motors',
                inputs: {
                  MOTOR1: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                  MOTOR2: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                },
              },
              {
                kind: 'block',
                type: 'ib_motor_set',
                inputs: {
                  SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.7 } } },
                },
              },
            ],
          },
          {
            kind: 'category',
            name: m.CAT_SERVO,
            colour: '180',
            contents: [
              { kind: 'block', type: 'ib_servo_setup' },
              {
                kind: 'block',
                type: 'ib_servo_angle',
                inputs: {
                  ANGLE: { shadow: { type: 'math_number', fields: { NUM: 90 } } },
                },
              },
            ],
          },
          {
            kind: 'category',
            name: m.CAT_PINS,
            colour: '200',
            contents: [
              { kind: 'block', type: 'ib_digital_in_setup' },
              { kind: 'block', type: 'ib_digital_in_read' },
              { kind: 'block', type: 'ib_digital_out_setup' },
              { kind: 'block', type: 'ib_digital_out_write' },
              { kind: 'block', type: 'ib_analog_in_setup' },
              { kind: 'block', type: 'ib_analog_in_read' },
              { kind: 'block', type: 'ib_analog_out_setup' },
              {
                kind: 'block',
                type: 'ib_analog_out_write',
                inputs: {
                  VALUE: {
                    shadow: { type: 'math_number', fields: { NUM: 32768 } },
                  },
                },
              },
              { kind: 'block', type: 'ib_map_range' },
            ],
          },
          {
            kind: 'category',
            name: m.CAT_DATA,
            colour: '230',
            contents: [{ kind: 'block', type: 'data_log' }],
          },
          {
            kind: 'category',
            name: m.CAT_BUTTON,
            colour: '65',
            contents: [
              { kind: 'block', type: 'ib_event_handler' },
              { kind: 'block', type: 'ib_event_state' },
              { kind: 'block', type: 'ib_boot_pressed' },
            ],
          },
        ],
      },
      {
        kind: 'category',
        name: m.CAT_IOT,
        colour: '195',
        contents: [
          { kind: 'block', type: 'mqtt_setup' },
          {
            kind: 'block',
            type: 'mqtt_subscribe',
            inputs: {
              TOPIC: {
                shadow: { type: 'text', fields: { TEXT: 'iot/test/messages' } },
              },
            },
          },
          { kind: 'block', type: 'mqtt_loop' },
          {
            kind: 'block',
            type: 'mqtt_publish',
            inputs: {
              TOPIC: {
                shadow: { type: 'text', fields: { TEXT: 'iot/test/messages' } },
              },
              MESSAGE: { shadow: { type: 'text', fields: { TEXT: 'Hello!' } } },
            },
          },
          { kind: 'block', type: 'mqtt_on_message' },
          { kind: 'block', type: 'mqtt_received_message' },
          { kind: 'block', type: 'mqtt_received_topic' },
        ],
      },
      {
        kind: 'category',
        name: m.CAT_DASHBOARD,
        colour: '160',
        contents: [
          {
            kind: 'block',
            type: 'dashboard_send',
            extraState: { items: 1 },
            inputs: {
              KEY0: { shadow: { type: 'text', fields: { TEXT: 'temp' } } },
              VALUE0: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
            },
          },
          {
            kind: 'block',
            type: 'dashboard_send_metric',
            inputs: {
              LABEL: { shadow: { type: 'text', fields: { TEXT: 'dist' } } },
              VALUE: { shadow: { type: 'math_number', fields: { NUM: 25 } } },
            },
          },
          { kind: 'block', type: 'dashboard_on_receive' },
          { kind: 'block', type: 'dashboard_key' },
          { kind: 'block', type: 'dashboard_value' },
        ],
      },
      {
        kind: 'category',
        name: m.CAT_SUMOBOT,
        colour: '30',
        contents: [
          {
            kind: 'category',
            name: m.CAT_MOTION,
            colour: '30',
            contents: [
              {
                kind: 'block',
                type: 'sumo_move',
                inputs: {
                  SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.65 } } },
                },
              },
              { kind: 'block', type: 'sumo_stop' },
              {
                kind: 'block',
                type: 'sumo_calibrate_gyro',
                inputs: {
                  SECONDS: { shadow: { type: 'math_number', fields: { NUM: 2 } } },
                },
              },
              {
                kind: 'block',
                type: 'sumo_straight_move',
                inputs: {
                  DURATION: { shadow: { type: 'math_number', fields: { NUM: 2 } } },
                },
              },
              {
                kind: 'block',
                type: 'sumo_turn_degrees',
                inputs: {
                  DEGREES: { shadow: { type: 'math_number', fields: { NUM: 90 } } },
                  SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.25 } } },
                },
              },
            ],
          },
          {
            kind: 'category',
            name: m.CAT_INFRARED,
            colour: '30',
            contents: [
              { kind: 'block', type: 'sumo_ir_setup' },
              { kind: 'block', type: 'sumo_ir_read' },
              { kind: 'block', type: 'sumo_ir_value' },
              {
                kind: 'block',
                type: 'sumo_ir_on_white',
                inputs: {
                  THRESHOLD: {
                    shadow: { type: 'math_number', fields: { NUM: 10000 } },
                  },
                },
              },
              {
                kind: 'block',
                type: 'sumo_ir_bitmask',
                inputs: {
                  THRESHOLD: {
                    shadow: { type: 'math_number', fields: { NUM: 10000 } },
                  },
                },
              },
            ],
          },
          {
            kind: 'category',
            name: m.CAT_ULTRASONIC,
            colour: '30',
            contents: [
              { kind: 'block', type: 'sumo_ultrasonic_setup' },
              { kind: 'block', type: 'sumo_ultrasonic_read' },
              { kind: 'block', type: 'sumo_ultrasonic_cm' },
            ],
          },
          {
            kind: 'category',
            name: m.CAT_ACCELGYRO,
            colour: '30',
            contents: [
              { kind: 'block', type: 'sumo_accel_setup' },
              { kind: 'block', type: 'sumo_accel_read' },
              { kind: 'block', type: 'sumo_gyro_read' },
            ],
          },
        ],
      },
      {
        kind: 'category',
        name: m.CAT_SUMOBOTV2,
        colour: '260',
        contents: [
          {
            kind: 'category',
            name: m.CAT_SUMOV2_SETUP,
            colour: '260',
            contents: [
              { kind: 'block', type: 'sumov2_setup' },
              {
                kind: 'block',
                type: 'sumov2_led',
                inputs: {
                  R: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                  G: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                  B: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                },
              },
            ],
          },
          {
            kind: 'category',
            name: m.CAT_SUMOV2_SENSORS,
            colour: '260',
            contents: [
              { kind: 'block', type: 'sumov2_ir_read' },
              { kind: 'block', type: 'sumov2_measure_infrared' },
              { kind: 'block', type: 'sumov2_accel_read' },
              { kind: 'block', type: 'sumov2_gyro_read' },
              { kind: 'block', type: 'sumov2_detector' },
            ],
          },
          {
            kind: 'category',
            name: m.CAT_SUMOV2_COLOR,
            colour: '260',
            contents: [
              {
                kind: 'block',
                type: 'sumov2_color_table',
                inputs: {
                  ROWS: {
                    block: {
                      type: 'sumov2_color_row',
                      fields: { NAME: 'blue', R: 0.15, G: 0.15, B: 0.7 },
                    },
                  },
                },
              },
              { kind: 'block', type: 'sumov2_color_row' },
              { kind: 'block', type: 'sumov2_measure_color' },
              {
                kind: 'block',
                type: 'sumov2_color_name',
                inputs: {
                  COLOR: { block: { type: 'sumov2_measure_color' } },
                },
              },
              {
                kind: 'block',
                type: 'sumov2_color_is',
                inputs: {
                  COLOR: { block: { type: 'sumov2_measure_color' } },
                },
              },
            ],
          },
        ],
      },
      {
        kind: 'category',
        name: m.CAT_EXPLORER,
        colour: '290',
        contents: [
          {
            kind: 'category',
            name: m.CAT_EXPLORER_SETUP,
            colour: '290',
            contents: [{ kind: 'block', type: 'explorer_setup' }],
          },
          {
            kind: 'category',
            name: m.CAT_EXPLORER_MATRIX,
            colour: '290',
            contents: [
              {
                kind: 'block',
                type: 'explorer_show_char',
                inputs: {
                  CHAR: { shadow: { type: 'text', fields: { TEXT: 'A' } } },
                },
              },
              {
                kind: 'block',
                type: 'explorer_scroll_text',
                inputs: {
                  TEXT: { shadow: { type: 'text', fields: { TEXT: 'HELLO' } } },
                  SPEED: { shadow: { type: 'math_number', fields: { NUM: 0.08 } } },
                },
              },
              { kind: 'block', type: 'explorer_draw_icon' },
              { kind: 'block', type: 'explorer_matrix_draw' },
              {
                kind: 'block',
                type: 'explorer_matrix_set',
                inputs: {
                  X: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                  Y: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                },
              },
              { kind: 'block', type: 'explorer_matrix_fill' },
              {
                kind: 'block',
                type: 'explorer_matrix_brightness',
                inputs: {
                  BRIGHTNESS: {
                    shadow: { type: 'math_number', fields: { NUM: 0.3 } },
                  },
                },
              },
            ],
          },
          {
            kind: 'category',
            name: m.CAT_EXPLORER_SENSORS,
            colour: '290',
            contents: [
              { kind: 'block', type: 'explorer_temp' },
              { kind: 'block', type: 'explorer_humid' },
              { kind: 'block', type: 'explorer_light' },
              { kind: 'block', type: 'explorer_accel' },
              { kind: 'block', type: 'explorer_gyro' },
            ],
          },
          {
            kind: 'category',
            name: m.CAT_EXPLORER_BUTTONS,
            colour: '290',
            contents: [{ kind: 'block', type: 'explorer_button_state' }],
          },
        ],
      },
    ],
  };
}
