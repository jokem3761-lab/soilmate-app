/*
  Soilmate MMU - ESP32 sensor uploader
  Reads soil moisture, temperature, humidity and light, adds the date and time,
  and uploads them to Firebase Realtime Database every 10 seconds.

  Firebase path written:  pots/<POT_ID>
  Fields:
    moisture     0-100  (percent)
    temperature  degrees C
    humidity     0-100  (percent)
    light        lux (BH1750) or approximate 0-1000 scale (LDR)
    lastUpdated  Unix time in SECONDS (UTC). The web app uses this field.
    dateTime     readable Malaysia time, e.g. "2026-12-19 22:00:05"

  Every 5 minutes it ALSO saves one reading to history/<POT_ID>/<unix seconds>
  (moisture, temperature, humidity, light). The web app draws its graphs from this.

  Libraries to install (Arduino IDE -> Tools -> Manage Libraries):
    1. "DHT sensor library" by Adafruit  (also install "Adafruit Unified Sensor" when asked)
    2. "BH1750" by Christopher Laws       (only needed if USE_BH1750 is 1)
  Board: "ESP32 Dev Module" (install "esp32 by Espressif Systems" in Boards Manager)
*/

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <time.h>
#include <DHT.h>

// ======================= 1. SETTINGS YOU MUST CHECK =======================

// Wi-Fi (must be 2.4 GHz; ESP32 cannot use 5 GHz)
const char* WIFI_SSID     = "YOUR_WIFI_NAME";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

// Copy this from "databaseURL" in src/firebase.js. No "/" at the end.
const char* DATABASE_URL = "https://soilmate-ae58d-default-rtdb.asia-southeast1.firebasedatabase.app";

// Which pot is this board? Use "pot1", "pot2" or "pot3". One board = one pot.
const char* POT_ID = "pot1";

// Temperature/humidity sensor: DHT22 or DHT11
#define DHT_TYPE DHT22

// Light sensor: 1 = BH1750 (I2C, real lux), 0 = LDR on an analog pin
#define USE_BH1750 1

// 1 = only print raw soil values to the Serial Monitor (for calibration), no upload
#define CALIBRATION_MODE 0

// ======================= 2. PINS =======================
const int SOIL_PIN = 34;  // soil sensor AOUT  (GPIO34 = ADC1, works with Wi-Fi)
const int LDR_PIN  = 35;  // LDR divider       (only used when USE_BH1750 is 0)
const int DHT_PIN  = 4;   // DHT data pin
// BH1750 uses I2C: SDA = GPIO21, SCL = GPIO22 (fixed by the ESP32 defaults)

// ======================= 3. SOIL CALIBRATION =======================
// A capacitive sensor reads HIGH when dry and LOW when wet.
// Set CALIBRATION_MODE to 1, upload, open Serial Monitor (115200), then:
//   - hold the sensor in the AIR            -> write that number in SOIL_RAW_DRY
//   - put the sensor in a glass of WATER
//     up to the line on the sensor          -> write that number in SOIL_RAW_WET
// The numbers below are only examples. Replace them with YOUR readings.
const int SOIL_RAW_DRY = 3000;
const int SOIL_RAW_WET = 1300;

// ======================= 4. OTHER SETTINGS =======================
const unsigned long UPLOAD_INTERVAL_MS = 10000;  // upload the latest reading every 10 seconds
const unsigned long HISTORY_INTERVAL_MS = 300000;  // save a history point every 5 minutes
const long GMT_OFFSET_SEC = 8 * 3600;            // Malaysia = UTC+8
const unsigned long WIFI_TIMEOUT_MS = 20000;
const time_t MIN_VALID_TIME = 1700000000;        // anything lower means the clock is not set

#if USE_BH1750
  #include <Wire.h>
  #include <BH1750.h>
  BH1750 lightMeter;
#endif

DHT dht(DHT_PIN, DHT_TYPE);

struct Reading {
  int   moisture;
  float temperature;
  float humidity;
  int   light;
};

// ---------------------------------------------------------------
// Average several analog readings to reduce noise
int readAnalogAverage(int pin) {
  long sum = 0;
  for (int i = 0; i < 16; i++) {
    sum += analogRead(pin);
    delay(5);
  }
  return (int)(sum / 16);
}

// ---------------------------------------------------------------
int readMoisturePercent() {
  int raw = readAnalogAverage(SOIL_PIN);
  int pct = map(raw, SOIL_RAW_DRY, SOIL_RAW_WET, 0, 100);
  return constrain(pct, 0, 100);
}

// ---------------------------------------------------------------
// Returns true and fills the reading only if every sensor gave a valid value
bool readSensors(Reading &r) {
  // DHT sensors fail now and then, so try up to 3 times
  float t = NAN, h = NAN;
  for (int i = 0; i < 3; i++) {
    h = dht.readHumidity();
    t = dht.readTemperature();
    if (!isnan(h) && !isnan(t)) break;
    delay(2000);
  }
  if (isnan(h) || isnan(t)) {
    Serial.println("ERROR: DHT sensor read failed. Check wiring, pin and DHT_TYPE.");
    return false;
  }

#if USE_BH1750
  float lux = lightMeter.readLightLevel();
  if (lux < 0) {
    Serial.println("ERROR: BH1750 read failed. Check SDA/SCL wiring.");
    return false;
  }
  r.light = (int)(lux + 0.5f);
#else
  // Approximate scale 0-1000 (higher = brighter) when the LDR is wired
  // between 3.3V and the pin, with a 10k resistor from the pin to GND.
  int raw = readAnalogAverage(LDR_PIN);
  r.light = map(raw, 0, 4095, 0, 1000);
#endif

  r.moisture    = readMoisturePercent();
  r.temperature = t;
  r.humidity    = h;
  return true;
}

// ---------------------------------------------------------------
bool connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return true;
  Serial.print("Connecting to Wi-Fi");
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < WIFI_TIMEOUT_MS) {
    delay(500);
    Serial.print(".");
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print(" connected, IP ");
    Serial.println(WiFi.localIP());
    return true;
  }
  Serial.println(" FAILED (check name/password, 2.4 GHz only)");
  return false;
}

// ---------------------------------------------------------------
// Get the real date and time from the internet (NTP)
bool syncTime() {
  configTime(GMT_OFFSET_SEC, 0, "pool.ntp.org", "time.google.com");
  for (int i = 0; i < 30; i++) {
    if (time(nullptr) > MIN_VALID_TIME) return true;
    delay(500);
  }
  Serial.println("ERROR: could not get the time from the internet.");
  return false;
}

// ---------------------------------------------------------------
// path example: "/pots/pot1.json".  usePut = true replaces the data, false updates (PATCH).
bool sendToFirebase(const String &path, const String &json, bool usePut) {
  WiFiClientSecure client;
  client.setInsecure();  // OK for a class demo: skips certificate checking

  HTTPClient http;
  String url = String(DATABASE_URL) + path;
  if (!http.begin(client, url)) {
    Serial.println("ERROR: http.begin failed. Check DATABASE_URL.");
    return false;
  }
  http.addHeader("Content-Type", "application/json");
  http.setTimeout(10000);

  int code = usePut ? http.PUT(json) : http.PATCH(json);
  if (code == 200) {
    http.end();
    return true;
  }
  Serial.print("ERROR: upload failed, HTTP code ");
  Serial.print(code);
  if (code > 0) {
    Serial.print(" - ");
    Serial.print(http.getString());
  }
  Serial.println();
  http.end();
  return false;
}

// ---------------------------------------------------------------
void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println();
  Serial.println("Soilmate ESP32 starting...");

  analogReadResolution(12);  // 0-4095
  pinMode(SOIL_PIN, INPUT);

#if CALIBRATION_MODE
  Serial.println("CALIBRATION MODE: printing raw soil values, nothing is uploaded.");
  return;
#endif

  dht.begin();
#if USE_BH1750
  Wire.begin();
  if (!lightMeter.begin()) {
    Serial.println("ERROR: BH1750 not found. Check SDA(21)/SCL(22) wiring.");
  }
#else
  pinMode(LDR_PIN, INPUT);
#endif

  delay(2000);  // DHT sensors need about 2 seconds after power-up
  if (connectWiFi()) syncTime();
}

// ---------------------------------------------------------------
void loop() {
#if CALIBRATION_MODE
  Serial.print("Soil raw value: ");
  Serial.println(readAnalogAverage(SOIL_PIN));
  delay(1000);
  return;
#endif

  static bool firstRun = true;
  static unsigned long lastRun = 0;
  if (!firstRun && millis() - lastRun < UPLOAD_INTERVAL_MS) return;
  firstRun = false;
  lastRun = millis();

  // 1. Wi-Fi
  if (!connectWiFi()) return;

  // 2. Time (retry if it was not available earlier)
  time_t now = time(nullptr);
  if (now < MIN_VALID_TIME) {
    if (!syncTime()) return;
    now = time(nullptr);
  }

  // 3. Sensors
  Reading r;
  if (!readSensors(r)) return;

  // 4. Build the date/time text (Malaysia time)
  struct tm timeInfo;
  localtime_r(&now, &timeInfo);
  char dateText[24];
  strftime(dateText, sizeof(dateText), "%Y-%m-%d %H:%M:%S", &timeInfo);

  // 5. Build the JSON text
  char body[240];
  snprintf(body, sizeof(body),
           "{\"moisture\":%d,\"temperature\":%.1f,\"humidity\":%.1f,\"light\":%d,"
           "\"lastUpdated\":%lu,\"dateTime\":\"%s\"}",
           r.moisture, r.temperature, r.humidity, r.light,
           (unsigned long)now, dateText);

  Serial.println(body);

  // 6. Upload the latest reading (PATCH keeps any other fields)
  String latestPath = String("/pots/") + POT_ID + ".json";
  if (sendToFirebase(latestPath, String(body), false)) {
    Serial.println("Latest reading uploaded");
  }

  // 7. Every 5 minutes, also save a history point for the graphs
  static unsigned long lastHistory = 0;
  static bool historySaved = false;
  if (!historySaved || millis() - lastHistory >= HISTORY_INTERVAL_MS) {
    char hist[160];
    snprintf(hist, sizeof(hist),
             "{\"moisture\":%d,\"temperature\":%.1f,\"humidity\":%.1f,\"light\":%d}",
             r.moisture, r.temperature, r.humidity, r.light);
    String historyPath = String("/history/") + POT_ID + "/" + String((unsigned long)now) + ".json";
    if (sendToFirebase(historyPath, String(hist), true)) {
      Serial.println("History point saved");
      historySaved = true;
      lastHistory = millis();
    }
  }
}
