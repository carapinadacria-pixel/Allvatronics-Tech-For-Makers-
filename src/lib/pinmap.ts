import { Point } from '../types';

export const pinMap: Record<string, Point[]> = {
  a4988: [...Array.from({length: 8}).map((_, i) => ({x: -6.5, y: -7.5 + i * 2})), ...Array.from({length: 8}).map((_, i) => ({x: 6.5, y: -7.5 + i * 2}))],
  stepper_motor: [{x:-15, y:30}, {x:-5, y:30}, {x:5, y:30}, {x:15, y:30}],
  motor_driver: [...Array.from({length: 8}).map((_, i) => ({x: -15, y: -35 + i*10})), ...Array.from({length: 8}).map((_, i) => ({x: 15, y: -35 + i*10}))],
  digital_multimeter: [{x:-10, y:115}, {x:10, y:115}],
  esp32s3: [...Array.from({length: 22}).map((_, i) => ({x: -19.4, y: -84 + i * 8})), ...Array.from({length: 22}).map((_, i) => ({x: 19.4, y: -84 + i * 8}))],
  hc05: [{x:-15, y:24}, {x:-9, y:24}, {x:-3, y:24}, {x:3, y:24}, {x:9, y:24}, {x:15, y:24}],
  dht11: [{x:-10, y:20}, {x:0, y:20}, {x:10, y:20}],
  esp8266: [...Array.from({length: 8}).map((_, i) => ({x:-22, y:-17.5+i*5})), ...Array.from({length: 8}).map((_, i) => ({x:22, y:-17.5+i*5}))],

  
  
  ultrasonic: [{x:-15, y:15}, {x:-5, y:15}, {x:5, y:15}, {x:15, y:15}],
  gas_sensor: [{x:-15,y:20}, {x:-5,y:20}, {x:5,y:20}, {x:15,y:20}],
  accelerometer: [{x: -21, y: 24}, {x: -15, y: 24}, {x: -9, y: 24}, {x: -3, y: 24}, {x: 3, y: 24}, {x: 9, y: 24}, {x: 15, y: 24}, {x: 21, y: 24}],
  gps: [{x:-15,y:25}, {x:-5,y:25}, {x:5,y:25}, {x:15,y:25}],
  cr2032: [{x:-15,y:20}, {x:15,y:20}],
  crystal: [{x:-10,y:20}, {x:10,y:20}],
  lamp: [{x:-15, y:30}, {x:15, y:30}],
  switch: [{x:-15, y:0}, {x:15, y:0}],
  pushbutton: [{x:-15, y:0}, {x:15, y:0}],
  buzzer: [{x:-5, y:20}, {x:5, y:20}],
  speaker: [{x:-5, y:20}, {x:5, y:20}],
  potentiometer: [{x:-10, y:15}, {x:0, y:15}, {x:10, y:15}],
  relay: [{x:-10, y:20}, {x:10, y:20}, {x:-10, y:-20}, {x:0, y:-20}, {x:10, y:-20}],
  relay_module: [{x: -16, y: -7.5}, {x: -16, y: 0}, {x: -16, y: 7.5}, {x: 18, y: -3}, {x: 18, y: 0}, {x: 18, y: 3}],
  ldr: [{x:-15, y:0}, {x:15, y:0}],
  ntc: [{x:-15, y:0}, {x:15, y:0}],

  resistor: [{x:-30,y:0}, {x:30,y:0}],
  capacitor: [{x:-20,y:0}, {x:20,y:0}],
  capacitor_elec: [{x:-10,y:30}, {x:10,y:30}],
  battery: [{x:-10, y:-40}, {x:10, y:-40}],
  battery_9v: [{x:-10, y:-40}, {x:10, y:-40}],
  transistor: [{x:-10, y:30}, {x:0, y:30}, {x:10, y:30}],
  transistor_pnp: [{x:-10, y:30}, {x:0, y:30}, {x:10, y:30}],
  
  led: [{x:-10,y:10}, {x:10,y:0}],
  diode: [{x:-15,y:0}, {x:15,y:0}],
  zener_diode: [{x:-15,y:0}, {x:15,y:0}],
  
  powersupply: [{x:-10,y:40}, {x:10,y:40}],
  ac_source: [{x:0,y:-35}, {x:0,y:35}],
  inductor: [{x:-15,y:0}, {x:15,y:0}],
  
  ground: [{x:0,y:0}],
  
  
  motor: [{x:-10,y:30}, {x:10,y:30}],
  
  
  
  ic: [
    {x:-30,y:20}, {x:-20,y:20}, {x:-10,y:20}, {x:0,y:20}, {x:10,y:20}, {x:20,y:20}, {x:30,y:20},
    {x:30,y:-20}, {x:20,y:-20}, {x:10,y:-20}, {x:0,y:-20}, {x:-10,y:-20}, {x:-20,y:-20}, {x:-30,y:-20}
  ],
  timer555: [
    {x:-15,y:20},{x:-5,y:20},{x:5,y:20},{x:15,y:20},
    {x:15,y:-20},{x:5,y:-20},{x:-5,y:-20},{x:-15,y:-20}
  ],
  opamp: [
    {x:-15,y:20},{x:-5,y:20},{x:5,y:20},{x:15,y:20},
    {x:15,y:-20},{x:5,y:-20},{x:-5,y:-20},{x:-15,y:-20}
  ],
  logic_gate: [
    {x:-30,y:20}, {x:-20,y:20}, {x:-10,y:20}, {x:0,y:20}, {x:10,y:20}, {x:20,y:20}, {x:30,y:20},
    {x:30,y:-20}, {x:20,y:-20}, {x:10,y:-20}, {x:0,y:-20}, {x:-10,y:-20}, {x:-20,y:-20}, {x:-30,y:-20}
  ],
  logic_not: [
    {x:-30,y:20}, {x:-20,y:20}, {x:-10,y:20}, {x:0,y:20}, {x:10,y:20}, {x:20,y:20}, {x:30,y:20},
    {x:30,y:-20}, {x:20,y:-20}, {x:10,y:-20}, {x:0,y:-20}, {x:-10,y:-20}, {x:-20,y:-20}, {x:-30,y:-20}
  ],
  logic_and: [
    {x:-30,y:20}, {x:-20,y:20}, {x:-10,y:20}, {x:0,y:20}, {x:10,y:20}, {x:20,y:20}, {x:30,y:20},
    {x:30,y:-20}, {x:20,y:-20}, {x:10,y:-20}, {x:0,y:-20}, {x:-10,y:-20}, {x:-20,y:-20}, {x:-30,y:-20}
  ],
  logic_or: [
    {x:-30,y:20}, {x:-20,y:20}, {x:-10,y:20}, {x:0,y:20}, {x:10,y:20}, {x:20,y:20}, {x:30,y:20},
    {x:30,y:-20}, {x:20,y:-20}, {x:10,y:-20}, {x:0,y:-20}, {x:-10,y:-20}, {x:-20,y:-20}, {x:-30,y:-20}
  ],
  logic_nand: [
    {x:-30,y:20}, {x:-20,y:20}, {x:-10,y:20}, {x:0,y:20}, {x:10,y:20}, {x:20,y:20}, {x:30,y:20},
    {x:30,y:-20}, {x:20,y:-20}, {x:10,y:-20}, {x:0,y:-20}, {x:-10,y:-20}, {x:-20,y:-20}, {x:-30,y:-20}
  ],
  logic_nor: [
    {x:-30,y:20}, {x:-20,y:20}, {x:-10,y:20}, {x:0,y:20}, {x:10,y:20}, {x:20,y:20}, {x:30,y:20},
    {x:30,y:-20}, {x:20,y:-20}, {x:10,y:-20}, {x:0,y:-20}, {x:-10,y:-20}, {x:-20,y:-20}, {x:-30,y:-20}
  ],
  logic_xor: [
    {x:-30,y:20}, {x:-20,y:20}, {x:-10,y:20}, {x:0,y:20}, {x:10,y:20}, {x:20,y:20}, {x:30,y:20},
    {x:30,y:-20}, {x:20,y:-20}, {x:10,y:-20}, {x:0,y:-20}, {x:-10,y:-20}, {x:-20,y:-20}, {x:-30,y:-20}
  ],
  
  
  
  mosfet: [{x:-10,y:30}, {x:0,y:30}, {x:10,y:30}],
  mosfet_p: [{x:-10,y:30}, {x:0,y:30}, {x:10,y:30}],
  servo_motor: [{x:-10,y:20}, {x:0,y:20}, {x:10,y:20}],
  attiny85: [
    {x:-15,y:-15}, {x:-15,y:-5}, {x:-15,y:5}, {x:-15,y:15},
    {x:15,y:15}, {x:15,y:5}, {x:15,y:-5}, {x:15,y:-15}
  ],
  stm32_bluepill: [
    ...Array.from({length: 20}).map((_, i) => ({x: -20, y: -76 + i * 8})),
    ...Array.from({length: 20}).map((_, i) => ({x: 20, y: 76 - i * 8}))
  ],
  seven_segment: [
    {x:-20,y:-45}, {x:-10,y:-45}, {x:0,y:-45}, {x:10,y:-45}, {x:20,y:-45},
    {x:-20,y:45}, {x:-10,y:45}, {x:0,y:45}, {x:10,y:45}, {x:20,y:45}
  ],
  oled: [{x:-22, y:55}, {x:-7.3, y:55}, {x:7.3, y:55}, {x:22, y:55}],
  protoboard: Array.from({length: 60 * 10}).map((_, i) => ({
    x: -290 + (i % 60) * 10,
    y: (i < 300 ? -20 - Math.floor(i / 60) * 10 : 20 + Math.floor((i - 300) / 60) * 10)
  })).concat(Array.from({length: 60 * 4}).map((_, i) => ({
    x: -290 + (i % 60) * 10,
    y: (i < 120 ? -90 + Math.floor(i / 60) * 10 : 80 + Math.floor((i - 120) / 60) * 10)
  }))),
  usb_c: [
    {x:25, y:-4}, {x:25, y:4}
  ],
  micro_usb: [
    {x:-10, y:20}, {x:10, y:20}
  ],
  arduino_uno: [...Array.from({length: 14}).map((_, i) => ({x: (-41 + i * 6) * 1.6, y: -88})), ...Array.from({length: 6}).map((_, i) => ({x: (-41 + i * 6) * 1.6, y: 88})), ...Array.from({length: 6}).map((_, i) => ({x: (19 + i * 6) * 1.6, y: 88}))],
  esp32: [...Array.from({length: 15}).map((_, i) => ({x: -19.4, y: -28 + i * 4})), ...Array.from({length: 15}).map((_, i) => ({x: 19.4, y: -28 + i * 4}))],
  esp32_cam: [...Array.from({length: 8}).map((_, i) => ({x: -19.4, y: -14 + i * 4})), ...Array.from({length: 8}).map((_, i) => ({x: 19.4, y: -14 + i * 4}))],
  xiao_esp32_sense: [...Array.from({length: 7}).map((_, i) => ({x: -17.5, y: -15 + i * 5})), ...Array.from({length: 7}).map((_, i) => ({x: 17.5, y: -15 + i * 5}))],
  raspberry_pi: [...Array.from({length: 20}).map((_, i) => ({x: -63 + i * 5, y: -40})), ...Array.from({length: 20}).map((_, i) => ({x: -63 + i * 5, y: -35}))],
  audio_amp: [
    {x: -25, y: -15}, {x: -25, y: -5}, {x: -25, y: 5}, {x: -25, y: 15},
    {x: 25, y: 15}, {x: 25, y: 5}, {x: 25, y: -5}, {x: 25, y: -15}
  ],
  microphone: [{x: -10, y: 20}, {x: 10, y: 20}],
  photodiode: [{x: -30, y: 0}, {x: 30, y: 0}],
  phototransistor: [{x: 10, y: -20}, {x: -20, y: 0}, {x: 10, y: 20}],
  audio_jack: [{x: -15, y: 20}, {x: 0, y: 20}, {x: 15, y: 20}],
  dc_jack: [{x: -15, y: 20}, {x: 0, y: 20}, {x: 15, y: 20}],
  terminal_block: [{x: -10, y: 20}, {x: 10, y: 20}],
  transformer: [{x: -30, y: -15}, {x: -30, y: 15}, {x: 30, y: -15}, {x: 30, y: 0}, {x: 30, y: 15}],
  fuse: [{x: -30, y: 0}, {x: 30, y: 0}],
  led_rgb: [{x: -15, y: 25}, {x: -5, y: 25}, {x: 5, y: 25}, {x: 15, y: 25}],
  capacitor_var: [{x: -30, y: 0}, {x: 30, y: 0}],
  temp_sensor: [{x: -10, y: 20}, {x: 0, y: 20}, {x: 10, y: 20}],
  current_sensor: [{x: -25, y: -10}, {x: -25, y: 10}, {x: 25, y: -10}, {x: 25, y: 0}, {x: 25, y: 10}],
  voltage_reg: [{x: -15, y: 20}, {x: 0, y: 20}, {x: 15, y: 20}],
  bridge_rectifier: [{x: -20, y: -15}, {x: -20, y: 15}, {x: 20, y: -15}, {x: 20, y: 15}],
  optocoupler: [{x: -25, y: -10}, {x: -25, y: 10}, {x: 25, y: -10}, {x: 25, y: 10}]
};

// Exact 3D header coordinates matching ArduinoUno3DInner female headers in Meshes3D.tsx
export const ARDUINO_UNO_3D_PINS: Point[] = [
  // 14 Digital header pins: group [4, 3.8, -38], hx = -27 + i * 4.15
  ...Array.from({ length: 14 }).map((_, i) => ({ x: 4 + (-27 + i * 4.15), y: -38 })),
  // 6 Power header pins: group [-14, 3.8, 38], hx = -10.5 + i * 4.2
  ...Array.from({ length: 6 }).map((_, i) => ({ x: -14 + (-10.5 + i * 4.2), y: 38 })),
  // 6 Analog header pins: group [26, 3.8, 38], hx = -10.5 + i * 4.2
  ...Array.from({ length: 6 }).map((_, i) => ({ x: 26 + (-10.5 + i * 4.2), y: 38 })),
];

// Exact 1:1 3D header pin coordinates for ALL microcontrollers (matches Meshes3D.tsx exactly)
export const MCU_3D_PINS: Record<string, Point[]> = {
  arduino_uno: ARDUINO_UNO_3D_PINS,
  // RaspberryPi3D: w=136, l=89.6 -> -l/2+5 = -39.8, -l/2+10 = -34.8
  raspberry_pi: [
    ...Array.from({ length: 20 }).map((_, i) => ({ x: -63 + i * 5, y: -39.8 })),
    ...Array.from({ length: 20 }).map((_, i) => ({ x: -63 + i * 5, y: -34.8 })),
  ],
  // ESP32_3D (30-pin DevKit V1): x=±19.4, z=-28+i*4
  esp32: [
    ...Array.from({ length: 15 }).map((_, i) => ({ x: -19.4, y: -28 + i * 4 })),
    ...Array.from({ length: 15 }).map((_, i) => ({ x: 19.4, y: -28 + i * 4 })),
  ],
  // ESP32_3D (44-pin S3): x=±19.4, z=-42+i*4
  esp32s3: [
    ...Array.from({ length: 22 }).map((_, i) => ({ x: -19.4, y: -42 + i * 4 })),
    ...Array.from({ length: 22 }).map((_, i) => ({ x: 19.4, y: -42 + i * 4 })),
  ],
  // ESP32_CAM3D (16-pin): x=±19.4, z=-14+i*4
  esp32_cam: [
    ...Array.from({ length: 8 }).map((_, i) => ({ x: -19.4, y: -14 + i * 4 })),
    ...Array.from({ length: 8 }).map((_, i) => ({ x: 19.4, y: -14 + i * 4 })),
  ],
  // STM32BluePill3D: w=35.2, l=84.8 -> -w/2+3 = -14.6, -l/2+5 = -37.4
  stm32_bluepill: [
    ...Array.from({ length: 20 }).map((_, i) => ({ x: -14.6, y: -37.4 + i * 4 })),
    ...Array.from({ length: 20 }).map((_, i) => ({ x: 14.6, y: 38.6 - i * 4 })),
  ],
  // XIAO ESP32S3 Sense (14-pin): x=±17.5, z=-15+i*5
  xiao_esp32_sense: [
    ...Array.from({ length: 7 }).map((_, i) => ({ x: -17.5, y: -15 + i * 5 })),
    ...Array.from({ length: 7 }).map((_, i) => ({ x: 17.5, y: -15 + i * 5 })),
  ],
  // ESP8266 ESP-12E (16-pin): x=±22, z=-17.5+i*5
  esp8266: [
    ...Array.from({ length: 8 }).map((_, i) => ({ x: -22, y: -17.5 + i * 5 })),
    ...Array.from({ length: 8 }).map((_, i) => ({ x: 22, y: -17.5 + i * 5 })),
  ],
  // ATtiny85 DIP-8: x=-15,-5,5,15, z=±15
  attiny85: [
    { x: -15, y: -15 }, { x: -5, y: -15 }, { x: 5, y: -15 }, { x: 15, y: -15 },
    { x: 15, y: 15 }, { x: 5, y: 15 }, { x: -5, y: 15 }, { x: -15, y: 15 },
  ],
};

// Exact 1:1 3D terminal coordinates for ALL 16 recently added components (matches ExtraComponents3D.tsx exactly)
export const EXTRA_3D_PINS: Record<string, Point[]> = {
  audio_amp: [
    { x: -20, y: -15 }, { x: -20, y: -5 }, { x: -20, y: 5 }, { x: -20, y: 15 },
    { x: 20, y: 15 }, { x: 20, y: 5 }, { x: 20, y: -5 }, { x: 20, y: -15 },
  ],
  microphone: [{ x: -8, y: 14 }, { x: 8, y: 14 }],
  photodiode: [{ x: -20, y: 0 }, { x: 20, y: 0 }],
  phototransistor: [{ x: -10, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 }],
  audio_jack: [{ x: -15, y: 14 }, { x: 0, y: 14 }, { x: 15, y: 14 }],
  dc_jack: [{ x: -15, y: 14 }, { x: 0, y: 14 }, { x: 15, y: 14 }],
  terminal_block: [{ x: -10, y: 12 }, { x: 10, y: 12 }],
  transformer: [
    { x: -30, y: -16 }, { x: -30, y: 16 },
    { x: 30, y: -16 }, { x: 30, y: 0 }, { x: 30, y: 16 },
  ],
  fuse: [{ x: -24, y: 0 }, { x: 24, y: 0 }],
  led_rgb: [{ x: -15, y: 0 }, { x: -5, y: 0 }, { x: 5, y: 0 }, { x: 15, y: 0 }],
  capacitor_var: [{ x: -18, y: 0 }, { x: 18, y: 0 }],
  temp_sensor: [{ x: -10, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 }],
  current_sensor: [
    { x: -24, y: -10 }, { x: -24, y: 10 },
    { x: 24, y: -10 }, { x: 24, y: 0 }, { x: 24, y: 10 },
  ],
  voltage_reg: [{ x: -10, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 }],
  bridge_rectifier: [
    { x: -18, y: -12 }, { x: -18, y: 12 },
    { x: 18, y: -12 }, { x: 18, y: 12 },
  ],
  optocoupler: [
    { x: -20, y: -10 }, { x: -20, y: 10 },
    { x: 20, y: -10 }, { x: 20, y: 10 },
  ],
};

export const pcbPinMap: Record<string, Point[]> = {
  transistor: [{x: -10, y: 0}, {x: 0, y: 0}, {x: 10, y: 0}],
  transistor_pnp: [{x: -10, y: 0}, {x: 0, y: 0}, {x: 10, y: 0}],
  resistor: [{x: -15, y: 0}, {x: 15, y: 0}],
  capacitor: [{x: -10, y: 0}, {x: 10, y: 0}],
  capacitor_elec: [{x: -5, y: 0}, {x: 5, y: 0}],
  inductor: [{x: -15, y: 0}, {x: 15, y: 0}],
  diode: [{x: -15, y: 0}, {x: 15, y: 0}],
  zener_diode: [{x: -15, y: 0}, {x: 15, y: 0}],
  led: [{x: -5, y: 0}, {x: 5, y: 0}],
  battery: [{x: -10, y: 0}, {x: 10, y: 0}],
  battery_9v: [{x: -16, y: 0}, {x: 16, y: 0}],
  powersupply: [{x: -10, y: 0}, {x: 10, y: 0}],
  ac_source: [{x: -10, y: 0}, {x: 10, y: 0}],
  dc_source: [{x: -10, y: 0}, {x: 10, y: 0}],
  switch: [{x: -10, y: -7.5}, {x: 10, y: -7.5}, {x: -10, y: 7.5}, {x: 10, y: 7.5}],
  pushbutton: [{x: -10, y: -7.5}, {x: 10, y: -7.5}, {x: -10, y: 7.5}, {x: 10, y: 7.5}],
  buzzer: [{x: -5, y: 0}, {x: 5, y: 0}],
  speaker: [{x: -5, y: 0}, {x: 5, y: 0}],
  lamp: [{x: -9, y: 0}, {x: 9, y: 0}],
  motor: [{x: -10, y: -11}, {x: 10, y: -11}],
  servo_motor: [{x: -11, y: -10}, {x: -11, y: 0}, {x: -11, y: 10}],
  stepper_motor: [{x: -15, y: 30}, {x: -5, y: 30}, {x: 5, y: 30}, {x: 15, y: 30}],
  pad: [{x: 0, y: 0}],
  via: [{x: 0, y: 0}],
  smd: [{x: -10, y: 0}, {x: 10, y: 0}],
  dip8: [
    {x: -15, y: -15}, {x: -5, y: -15}, {x: 5, y: -15}, {x: 15, y: -15},
    {x: 15, y: 15}, {x: 5, y: 15}, {x: -5, y: 15}, {x: -15, y: 15}
  ],
  timer555: [
    {x: -15, y: -15}, {x: -5, y: -15}, {x: 5, y: -15}, {x: 15, y: -15},
    {x: 15, y: 15}, {x: 5, y: 15}, {x: -5, y: 15}, {x: -15, y: 15}
  ],
  opamp: [
    {x: -15, y: -15}, {x: -5, y: -15}, {x: 5, y: -15}, {x: 15, y: -15},
    {x: 15, y: 15}, {x: 5, y: 15}, {x: -5, y: 15}, {x: -15, y: 15}
  ],
  attiny85: [
    {x: -15, y: -15}, {x: -5, y: -15}, {x: 5, y: -15}, {x: 15, y: -15},
    {x: 15, y: 15}, {x: 5, y: 15}, {x: -5, y: 15}, {x: -15, y: 15}
  ],
  logic_gate: [
    {x: -30, y: -15}, {x: -20, y: -15}, {x: -10, y: -15}, {x: 0, y: -15}, {x: 10, y: -15}, {x: 20, y: -15}, {x: 30, y: -15},
    {x: 30, y: 15}, {x: 20, y: 15}, {x: 10, y: 15}, {x: 0, y: 15}, {x: -10, y: 15}, {x: -20, y: 15}, {x: -30, y: 15}
  ],
  logic_and: [
    {x: -30, y: -15}, {x: -20, y: -15}, {x: -10, y: -15}, {x: 0, y: -15}, {x: 10, y: -15}, {x: 20, y: -15}, {x: 30, y: -15},
    {x: 30, y: 15}, {x: 20, y: 15}, {x: 10, y: 15}, {x: 0, y: 15}, {x: -10, y: 15}, {x: -20, y: 15}, {x: -30, y: 15}
  ],
  logic_or: [
    {x: -30, y: -15}, {x: -20, y: -15}, {x: -10, y: -15}, {x: 0, y: -15}, {x: 10, y: -15}, {x: 20, y: -15}, {x: 30, y: -15},
    {x: 30, y: 15}, {x: 20, y: 15}, {x: 10, y: 15}, {x: 0, y: 15}, {x: -10, y: 15}, {x: -20, y: 15}, {x: -30, y: 15}
  ],
  logic_not: [
    {x: -30, y: -15}, {x: -20, y: -15}, {x: -10, y: -15}, {x: 0, y: -15}, {x: 10, y: -15}, {x: 20, y: -15}, {x: 30, y: -15},
    {x: 30, y: 15}, {x: 20, y: 15}, {x: 10, y: 15}, {x: 0, y: 15}, {x: -10, y: 15}, {x: -20, y: 15}, {x: -30, y: 15}
  ],
  logic_nand: [
    {x: -30, y: -15}, {x: -20, y: -15}, {x: -10, y: -15}, {x: 0, y: -15}, {x: 10, y: -15}, {x: 20, y: -15}, {x: 30, y: -15},
    {x: 30, y: 15}, {x: 20, y: 15}, {x: 10, y: 15}, {x: 0, y: 15}, {x: -10, y: 15}, {x: -20, y: 15}, {x: -30, y: 15}
  ],
  logic_nor: [
    {x: -30, y: -15}, {x: -20, y: -15}, {x: -10, y: -15}, {x: 0, y: -15}, {x: 10, y: -15}, {x: 20, y: -15}, {x: 30, y: -15},
    {x: 30, y: 15}, {x: 20, y: 15}, {x: 10, y: 15}, {x: 0, y: 15}, {x: -10, y: 15}, {x: -20, y: 15}, {x: -30, y: 15}
  ],
  logic_xor: [
    {x: -30, y: -15}, {x: -20, y: -15}, {x: -10, y: -15}, {x: 0, y: -15}, {x: 10, y: -15}, {x: 20, y: -15}, {x: 30, y: -15},
    {x: 30, y: 15}, {x: 20, y: 15}, {x: 10, y: 15}, {x: 0, y: 15}, {x: -10, y: 15}, {x: -20, y: 15}, {x: -30, y: 15}
  ],
  relay: [{x: -10, y: -10}, {x: -10, y: 0}, {x: -10, y: 10}, {x: 10, y: -10}, {x: 10, y: 10}],
  relay_module: [{x: -24, y: -10}, {x: -24, y: 0}, {x: -24, y: 10}, {x: 24, y: -10}, {x: 24, y: 0}, {x: 24, y: 10}],
  usb_c: [{x: -12, y: 10}, {x: 12, y: 10}],
  micro_usb: [{x: -6, y: 10}, {x: 6, y: 10}],
  oled: [{x: -15, y: -22}, {x: -5, y: -22}, {x: 5, y: -22}, {x: 15, y: -22}],
  seven_segment: [
    {x:-20,y:-28}, {x:-10,y:-28}, {x:0,y:-28}, {x:10,y:-28}, {x:20,y:-28},
    {x:-20,y:28}, {x:-10,y:28}, {x:0,y:28}, {x:10,y:28}, {x:20,y:28}
  ],
  potentiometer: [{x: -12, y: 16}, {x: 0, y: 16}, {x: 12, y: 16}],
  accelerometer_pcb: [{x: -28, y: 24}, {x: -20, y: 24}, {x: -12, y: 24}, {x: -4, y: 24}, {x: 4, y: 24}, {x: 12, y: 24}, {x: 20, y: 24}, {x: 28, y: 24}],
  accelerometer: [{x: -28, y: 24}, {x: -20, y: 24}, {x: -12, y: 24}, {x: -4, y: 24}, {x: 4, y: 24}, {x: 12, y: 24}, {x: 20, y: 24}, {x: 28, y: 24}],
  gas_sensor_pcb: [{x:-15,y:10}, {x:-5,y:10}, {x:5,y:10}, {x:15,y:10}],
  gas_sensor: [{x:-15,y:10}, {x:-5,y:10}, {x:5,y:10}, {x:15,y:10}],
  gps_pcb: [{x:-15,y:-22}, {x:-5,y:-22}, {x:5,y:-22}, {x:15,y:-22}],
  gps: [{x:-15,y:-22}, {x:-5,y:-22}, {x:5,y:-22}, {x:15,y:-22}],
  sot23: [{x:-10, y:-10}, {x:-10, y:10}, {x:10, y:0}],
  to220: [{x:-10, y:0}, {x:0, y:0}, {x:10, y:0}],
  mosfet: [{x:-10, y:0}, {x:0, y:0}, {x:10, y:0}],
  mosfet_p: [{x:-10, y:0}, {x:0, y:0}, {x:10, y:0}],
  sop: [
    {x:-15, y:-12}, {x:-15, y:-4}, {x:-15, y:4}, {x:-15, y:12},
    {x:15, y:12}, {x:15, y:4}, {x:15, y:-4}, {x:15, y:-12}
  ],
  soic: [
    {x:-15, y:-12}, {x:-15, y:-4}, {x:-15, y:4}, {x:-15, y:12},
    {x:15, y:12}, {x:15, y:4}, {x:15, y:-4}, {x:15, y:-12}
  ],
  qfp: [
    {x:-24, y:-15}, {x:-24, y:-5}, {x:-24, y:5}, {x:-24, y:15},
    {x:-15, y:24}, {x:-5, y:24}, {x:5, y:24}, {x:15, y:24},
    {x:24, y:15}, {x:24, y:5}, {x:24, y:-5}, {x:24, y:-15},
    {x:15, y:-24}, {x:5, y:-24}, {x:-5, y:-24}, {x:-15, y:-24}
  ],
  bga: [
    {x:-12, y:-12}, {x:-12, y:0}, {x:-12, y:12},
    {x:0, y:-12},   {x:0, y:0},   {x:0, y:12},
    {x:12, y:-12},  {x:12, y:0},  {x:12, y:12}
  ],
  pinheader: [{x:-15, y:0}, {x:-5, y:0}, {x:5, y:0}, {x:15, y:0}],
  cr2032: [{x:-16, y:0}, {x:16, y:0}],
  ldr_smd: [{x:-8, y:0}, {x:8, y:0}],
  ldr: [{x:-8, y:0}, {x:8, y:0}],
  ntc_smd: [{x:-8, y:0}, {x:8, y:0}],
  ntc: [{x:-8, y:0}, {x:8, y:0}],
  thermistor: [{x:-8, y:0}, {x:8, y:0}],
  crystal: [{x:-8, y:0}, {x:8, y:0}],
  dht11: [{x:-10, y:20}, {x:0, y:20}, {x:10, y:20}],
  hc05: [{x:-25, y:24}, {x:-15, y:24}, {x:-5, y:24}, {x:5, y:24}, {x:15, y:24}, {x:25, y:24}],
  ultrasonic: [{x:-15, y:18}, {x:-5, y:18}, {x:5, y:18}, {x:15, y:18}],
  // Exact 1:1 2D/3D synchronized header coordinates matching Meshes3D.tsx
  arduino_uno: MCU_3D_PINS.arduino_uno,
  esp32: MCU_3D_PINS.esp32,
  esp32_cam: MCU_3D_PINS.esp32_cam,
  esp8266: MCU_3D_PINS.esp8266,
  xiao_esp32_sense: MCU_3D_PINS.xiao_esp32_sense,
  esp32s3: MCU_3D_PINS.esp32s3,
  raspberry_pi: MCU_3D_PINS.raspberry_pi,
  stm32_bluepill: MCU_3D_PINS.stm32_bluepill,
  // Exact 1:1 2D/3D synchronized terminal coordinates matching ExtraComponents3D.tsx
  audio_amp: EXTRA_3D_PINS.audio_amp,
  microphone: EXTRA_3D_PINS.microphone,
  photodiode: EXTRA_3D_PINS.photodiode,
  phototransistor: EXTRA_3D_PINS.phototransistor,
  audio_jack: EXTRA_3D_PINS.audio_jack,
  dc_jack: EXTRA_3D_PINS.dc_jack,
  terminal_block: EXTRA_3D_PINS.terminal_block,
  transformer: EXTRA_3D_PINS.transformer,
  fuse: EXTRA_3D_PINS.fuse,
  led_rgb: EXTRA_3D_PINS.led_rgb,
  capacitor_var: EXTRA_3D_PINS.capacitor_var,
  temp_sensor: EXTRA_3D_PINS.temp_sensor,
  current_sensor: EXTRA_3D_PINS.current_sensor,
  voltage_reg: EXTRA_3D_PINS.voltage_reg,
  bridge_rectifier: EXTRA_3D_PINS.bridge_rectifier,
  optocoupler: EXTRA_3D_PINS.optocoupler,
};

function applyFlipX(pins: Point[], comp: any): Point[] {
  if (!comp?.customProps?.flipX) return pins;
  return pins.map((p) => ({ ...p, x: -p.x }));
}

export function getComponentPins(comp: any): Point[] {
  const basePins = pinMap[comp.componentType] || [{ x: 0, y: 0 }];
  if (comp.componentType === "digital_multimeter") {
     const blackX = comp.customProps?.probeBlackX ?? basePins[0].x;
     const blackY = comp.customProps?.probeBlackY ?? basePins[0].y;
     const redX = comp.customProps?.probeRedX ?? basePins[1].x;
     const redY = comp.customProps?.probeRedY ?? basePins[1].y;
     return [{ x: blackX, y: blackY }, { x: redX, y: redY }];
  }
  const offsetPins =
    comp.customProps && comp.customProps.pinOffsets && Object.keys(comp.customProps.pinOffsets).length > 0
      ? basePins.map((p, i) => {
          const offset = comp.customProps.pinOffsets[i];
          return offset ? { x: p.x + offset.x, y: p.y + offset.y } : p;
        })
      : basePins;
  return applyFlipX(offsetPins, comp);
}

export function getPcbComponentPins(comp: any): Point[] {
  const pcbType = comp.componentType;
  const numPins = comp.customProps?.pins ? parseInt(comp.customProps.pins) : 0;

  if (pcbType === "pinheader" && numPins > 0) {
    const pins: Point[] = [];
    const pinGap = 10;
    const startX = -((numPins - 1) * pinGap) / 2;
    for (let i = 0; i < numPins; i++) {
      pins.push({ x: startX + i * pinGap, y: 0 });
    }
    return applyFlipX(pins, comp);
  }

  if (["dip8", "attiny85", "timer555", "opamp"].includes(pcbType)) {
    return applyFlipX([
      { x: -15, y: -15 }, { x: -5, y: -15 }, { x: 5, y: -15 }, { x: 15, y: -15 },
      { x: 15, y: 15 }, { x: 5, y: 15 }, { x: -5, y: 15 }, { x: -15, y: 15 }
    ], comp);
  }

  if (["logic_gate", "logic_and", "logic_or", "logic_not", "logic_nand", "logic_nor", "logic_xor"].includes(pcbType)) {
    return applyFlipX([
      { x: -30, y: -15 }, { x: -20, y: -15 }, { x: -10, y: -15 }, { x: 0, y: -15 }, { x: 10, y: -15 }, { x: 20, y: -15 }, { x: 30, y: -15 },
      { x: 30, y: 15 }, { x: 20, y: 15 }, { x: 10, y: 15 }, { x: 0, y: 15 }, { x: -10, y: 15 }, { x: -20, y: 15 }, { x: -30, y: 15 }
    ], comp);
  }

  if (pcbType === "ic") {
    const p = numPins || 8;
    const pinGap = 10;
    const half = p / 2;
    const pins: Point[] = [];
    for (let i = 0; i < half; i++) {
      const px = (i - (half - 1) / 2) * pinGap;
      pins.push({ x: px, y: -15 });
    }
    for (let i = half - 1; i >= 0; i--) {
      const px = (i - (half - 1) / 2) * pinGap;
      pins.push({ x: px, y: 15 });
    }
    return applyFlipX(pins, comp);
  }

  if (pcbType === "sop" || pcbType === "soic") {
    const p = numPins || 8;
    const pinGap = 10;
    const half = p / 2;
    const pins: Point[] = [];
    for (let i = 0; i < half; i++) {
      const py = (i - (half - 1) / 2) * pinGap;
      pins.push({ x: -15, y: py });
    }
    for (let i = half - 1; i >= 0; i--) {
      const py = (i - (half - 1) / 2) * pinGap;
      pins.push({ x: 15, y: py });
    }
    return applyFlipX(pins, comp);
  }

  if (pcbPinMap[pcbType]) {
    return applyFlipX(pcbPinMap[pcbType], comp);
  }

  if (pinMap[pcbType]) {
    return applyFlipX(pinMap[pcbType], comp);
  }

  return [{ x: 0, y: 0 }];
}
