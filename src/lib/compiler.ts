export function compileCppToJS(code: string): string {
  // Strip single-line and multi-line C++ comments while preserving strings
  let jsCode = code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');

  // Track declared Servo & OLED instance names for safe method rewriting
  const servoNames = new Set<string>();
  jsCode.replace(/\bServo\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*;/g, (_m, name) => {
    servoNames.add(name);
    return _m;
  });
  const oledNames = new Set<string>();
  jsCode.replace(
    /\b(?:Adafruit_SSD1306|Adafruit_SH1106G?|Adafruit_SH110X|U8G2_[A-Z0-9_]+)\s+([a-zA-Z_][a-zA-Z0-9_]*)/g,
    (_m, name) => {
      oledNames.add(name);
      return _m;
    }
  );
  if (oledNames.size === 0) oledNames.add('display');

  jsCode = jsCode
    // Includes & defines
    .replace(/#include\s+[<"][^>"]+[>"]/g, '// include')
    .replace(/#define\s+([a-zA-Z_][a-zA-Z0-9_]*)\s+([^\n]+)/g, 'const $1 = $2;')

    // Common Arduino constants
    .replace(/\bLED_BUILTIN\b/g, '13')
    .replace(/\bPI\b/g, 'Math.PI')

    // Remove C-style type casts e.g. (int)x -> x
    .replace(/\(\s*(?:const\s+)?(?:unsigned\s+)?(?:int|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t|float|double|String|bool|boolean|char|byte|long|short)\s*\)/g, '')

    // Map standard Arduino structure
    .replace(/\bvoid\s+setup\s*\(\s*\)\s*\{/g, 'Mcu._setup = async function() {')
    .replace(/\bvoid\s+loop\s*\(\s*\)\s*\{/g, 'Mcu._loop = async function() {')

    // Map custom functions and remove argument types
    .replace(
      /\b(?:void|int|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t|float|double|String|bool|boolean|char|byte|long|short)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]*)\)\s*\{/g,
      (_match, fnName, rawParams) => {
        const params = rawParams.replace(
          /\b(?:const\s+)?(?:unsigned\s+)?(?:int|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t|float|double|String|bool|boolean|char|byte|long|short)\s+/g,
          ''
        );
        return `async function ${fnName}(${params}) {`;
      }
    )

    // Convert Servo / Wire / DHT declarations
    .replace(/\bServo\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*;/g, 'const $1 = Mcu.createServo();')
    .replace(/\bDHT\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]*)\)\s*;/g, 'const $1 = Mcu.createDHT($2);')
    .replace(/\b(?:Adafruit_SSD1306|Adafruit_SH1106G?|Adafruit_SH110X|U8G2_[A-Z0-9_]+)\s+([a-zA-Z_][a-zA-Z0-9_]*)[^;]*;/g, 'const $1 = Mcu.OLED;')

    // Map variable declarations (including inside for loops)
    .replace(/\bconst\s+(?:unsigned\s+)?(?:int|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t|float|double|String|bool|boolean|char|byte|long|short)\s+/g, 'const ')
    .replace(/\bunsigned\s+(?:int|long|char|short|byte)\s+/g, 'let ')
    .replace(/\b(?:static\s+)?(?:int|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t|float|double|String|bool|boolean|char|byte|long|short)\s+/g, 'let ')

    // Convert C++ array syntax: let arr[] = {1,2,3}; -> let arr = [1,2,3];
    .replace(/(\b(?:let|const)\s+[a-zA-Z_][a-zA-Z0-9_]*)\s*\[\s*\d*\s*\]\s*=\s*\{([^}]*)\}/g, '$1 = [$2]')

    // Support Serial monitor output
    .replace(/\bSerial\.println\s*\(/g, 'Mcu.serialPrintln(')
    .replace(/\bSerial\.print\s*\(/g, 'Mcu.serialPrint(')
    .replace(/\bSerial\.begin\([^)]*\);?/g, '')
    .replace(/\bSerial\.available\(\)/g, '0')

    // Support Wire I2C stubs so real sketches using Wire.h run cleanly
    .replace(/\bWire\.begin\([^)]*\);?/g, '')
    .replace(/\bWire\.beginTransmission\([^)]*\);?/g, '')
    .replace(/\bWire\.write\([^)]*\);?/g, '')
    .replace(/\bWire\.endTransmission\([^)]*\)/g, '0')

    // Delays & timing (adds await + abort guard)
    .replace(/\bdelay\(([^)]+)\);?/g, 'await Mcu.delay(Number($1) || 0); if(Mcu._abort) return;')
    .replace(/\bdelayMicroseconds\(([^)]+)\);?/g, 'await Mcu.delay(Math.max(1, (Number($1) || 0) / 1000)); if(Mcu._abort) return;')
    .replace(/\bmillis\(\)/g, '(Date.now() - (Mcu._startTime || Date.now()))')
    .replace(/\bmicros\(\)/g, '((Date.now() - (Mcu._startTime || Date.now())) * 1000)')

    // Yield inside while loops so tight loops never freeze UI
    .replace(/\bwhile\s*\(([^)]+)\)\s*\{/g, 'while ($1) { await Mcu.delay(15); if(Mcu._abort) return;')

    // Arduino helper math functions
    .replace(/\bmap\s*\(/g, 'Mcu.map(')
    .replace(/\bconstrain\s*\(/g, 'Mcu.constrain(')
    .replace(/\brandom\s*\(/g, 'Mcu.random(')
    .replace(/\bpulseIn\s*\(/g, 'Mcu.pulseIn(')
    .replace(/\babs\s*\(/g, 'Math.abs(')
    .replace(/\bpow\s*\(/g, 'Math.pow(')
    .replace(/\bsqrt\s*\(/g, 'Math.sqrt(')
    .replace(/\bsin\s*\(/g, 'Math.sin(')
    .replace(/\bcos\s*\(/g, 'Math.cos(')

    // MCU I/O & tone calls
    .replace(/\bpinMode\s*\(/g, 'Mcu.pinMode(')
    .replace(/\bdigitalWrite\s*\(/g, 'Mcu.digitalWrite(')
    .replace(/\bdigitalRead\s*\(/g, 'Mcu.digitalRead(')
    .replace(/\banalogWrite\s*\(/g, 'Mcu.analogWrite(')
    .replace(/\banalogRead\s*\(/g, 'Mcu.analogRead(')
    .replace(/\btone\s*\(([^,]+),\s*([^,)]+)(?:,\s*([^)]+))?\);?/g, 'Mcu.tone($1, $2, $3);')
    .replace(/\bnoTone\s*\(([^)]+)\);?/g, 'Mcu.noTone($1);')

    // OLED color constants
    .replace(/\b(SSD1306_WHITE|SH110X_WHITE|WHITE)\b/g, '1')
    .replace(/\b(SSD1306_BLACK|SH110X_BLACK|BLACK)\b/g, '0')
    .replace(/\bSSD1306_INVERSE\b/g, '2')

    // Pin constants A0..A5 preserved as strings ONLY when unquoted (avoids breaking "A0")
    .replace(/(["'`])(?:\\.|(?!\1)[^\\])*\1|\b(A[0-5])\b/g, (m, quote, pin) => (quote ? m : `"${pin}"`))

    // Logic Constants
    .replace(/\bHIGH\b/g, '1')
    .replace(/\bLOW\b/g, '0')
    .replace(/\bOUTPUT\b/g, '1')
    .replace(/\bINPUT\b/g, '0')
    .replace(/\bINPUT_PULLUP\b/g, '2');

  // Rewrite OLED methods only on declared OLED instances
  oledNames.forEach((name) => {
    const safe = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    jsCode = jsCode
      .replace(new RegExp(`\\b${safe}\\.begin\\([^)]*\\);?`, 'g'), `${name}.begin();`)
      .replace(new RegExp(`\\b${safe}\\.clearDisplay\\(\\);?`, 'g'), `${name}.clearDisplay();`)
      .replace(new RegExp(`\\b${safe}\\.display\\(\\);?`, 'g'), `${name}.display();`)
      .replace(new RegExp(`\\b${safe}\\.setCursor\\(([^)]+)\\);?`, 'g'), `${name}.setCursor($1);`)
      .replace(new RegExp(`\\b${safe}\\.setTextSize\\(([^)]+)\\);?`, 'g'), `${name}.setTextSize($1);`)
      .replace(new RegExp(`\\b${safe}\\.setTextColor\\(([^)]+)\\);?`, 'g'), `${name}.setTextColor($1);`)
      .replace(new RegExp(`\\b${safe}\\.invertDisplay\\(([^)]+)\\);?`, 'g'), `${name}.invertDisplay($1);`)
      .replace(new RegExp(`\\b${safe}\\.drawPixel\\(([^)]+)\\);?`, 'g'), `${name}.drawPixel($1);`)
      .replace(new RegExp(`\\b${safe}\\.drawLine\\(([^)]+)\\);?`, 'g'), `${name}.drawLine($1);`)
      .replace(new RegExp(`\\b${safe}\\.drawRect\\(([^)]+)\\);?`, 'g'), `${name}.drawRect($1);`)
      .replace(new RegExp(`\\b${safe}\\.fillRect\\(([^)]+)\\);?`, 'g'), `${name}.fillRect($1);`)
      .replace(new RegExp(`\\b${safe}\\.drawRoundRect\\(([^)]+)\\);?`, 'g'), `${name}.drawRoundRect($1);`)
      .replace(new RegExp(`\\b${safe}\\.fillRoundRect\\(([^)]+)\\);?`, 'g'), `${name}.fillRoundRect($1);`)
      .replace(new RegExp(`\\b${safe}\\.drawCircle\\(([^)]+)\\);?`, 'g'), `${name}.drawCircle($1);`)
      .replace(new RegExp(`\\b${safe}\\.fillCircle\\(([^)]+)\\);?`, 'g'), `${name}.fillCircle($1);`)
      .replace(new RegExp(`\\b${safe}\\.drawTriangle\\(([^)]+)\\);?`, 'g'), `${name}.drawTriangle($1);`)
      .replace(new RegExp(`\\b${safe}\\.fillTriangle\\(([^)]+)\\);?`, 'g'), `${name}.fillTriangle($1);`)
      .replace(new RegExp(`\\b${safe}\\.print\\(([^)]+)\\);?`, 'g'), `${name}.print($1);`)
      .replace(new RegExp(`\\b${safe}\\.println\\(([^)]+)\\);?`, 'g'), `${name}.println($1);`);
  });

  // Also ensure String(x) works cleanly
  jsCode = jsCode.replace(/\bString\s*\(/g, 'String(');
  return jsCode;
}
