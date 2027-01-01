// RD-03D 사람 감지 노드 — ATmega2560 (Arduino Mega 2560 / Mega 2560 PRO)
//
//   레이더 RD-03D ──(3.3 V UART 256000 bps, 레벨 변환)── Serial1 (RX1 19, TX1 18)
//   RS485 MAX485 모듈(5 V, 자동 방향) ─────────────────── Serial2 (RX2 17, TX2 16) → 제어반 PC
//   USB Serial (115200) : 점검용 로그
//   전원: DC-DC 24 V → 5 V 를 보드 5V 핀과 레이더 5V 에 공급 (VIN 핀에 24 V 금지)
//
// 제어반 PC 는 Modbus RTU 로 레지스터 0–16 을 읽는다 (표는 node_logic.h, 설명은 README.md).
// 설정(20–23)은 FC06 으로 쓰면 EEPROM 에 저장된다. 주소(23) 변경은 다시 켜야 적용.
#include <avr/wdt.h>
#include <EEPROM.h>

#include "modbus_rtu.h"
#include "node_logic.h"
#include "rd03d.h"

// ---- 배선·통신 설정 ----
const uint32_t RADAR_BAUD = 256000;   // 16 MHz 에서 실제 250000 (-2.3 %) → 통신 시험 필수
const uint32_t BUS_BAUD = 9600;       // config.yaml modbus.baudrate 와 같게
const int8_t DE_PIN = -1;             // 방향 핀 있는 MAX485 면 핀 번호 (자동 방향 모듈은 -1)
const int8_t LED_PIN = 13;            // 사람 있음 = 켜짐, 레이더 이상 = 빠르게 깜빡임
const bool MULTI_TARGET = true;       // 부팅 시 다중 표적 모드 명령 보냄

const uint16_t EE_MAGIC = 0x5244;     // 'RD'
const int EE_ADDR = 0;

node::Node nd;
rd03d::Parser parser;
rd03d::Report report;
uint8_t unit_id = 7;

uint8_t rx[256];
uint16_t rx_len = 0;
uint32_t last_byte_us = 0;
uint32_t frame_gap_us = 0;
uint8_t tx[256];

void load_config() {
  uint16_t magic;
  EEPROM.get(EE_ADDR, magic);
  if (magic == EE_MAGIC) {
    for (uint8_t r = node::CFG_LO; r <= node::CFG_HI; r++) {
      uint16_t v;
      EEPROM.get(EE_ADDR + 2 + (r - node::CFG_LO) * 2, v);
      nd.regs[r] = v;
    }
  }
  nd.sanitize();
  unit_id = (uint8_t)nd.regs[node::R_UNIT_ID];
}

void save_config() {
  EEPROM.put(EE_ADDR, EE_MAGIC);
  for (uint8_t r = node::CFG_LO; r <= node::CFG_HI; r++)
    EEPROM.put(EE_ADDR + 2 + (r - node::CFG_LO) * 2, nd.regs[r]);
}

void send_radar(const uint8_t* cmd, uint8_t n) {
  Serial1.write(cmd, n);
  Serial1.flush();
  delay(100);
}

void bus_write(const uint8_t* p, uint16_t n) {
  if (DE_PIN >= 0) digitalWrite(DE_PIN, HIGH);
  Serial2.write(p, n);
  Serial2.flush();                      // 마지막 바이트까지 나간 뒤 수신으로
  if (DE_PIN >= 0) digitalWrite(DE_PIN, LOW);
}

void setup() {
  wdt_disable();
  Serial.begin(115200);
  Serial1.begin(RADAR_BAUD);
  Serial2.begin(BUS_BAUD);
  if (DE_PIN >= 0) { pinMode(DE_PIN, OUTPUT); digitalWrite(DE_PIN, LOW); }
  pinMode(LED_PIN, OUTPUT);
  load_config();
  // 프레임 끝 판단: 3.5 문자 시간 (9600 bps 이하), 19200 초과는 1.75 ms 고정 (Modbus 규격)
  frame_gap_us = BUS_BAUD > 19200 ? 1750 : 38500000UL / BUS_BAUD;
  if (MULTI_TARGET) {
    send_radar(rd03d::CMD_ENABLE_CFG, sizeof(rd03d::CMD_ENABLE_CFG));
    send_radar(rd03d::CMD_MULTI, sizeof(rd03d::CMD_MULTI));
    send_radar(rd03d::CMD_END_CFG, sizeof(rd03d::CMD_END_CFG));
  }
  while (Serial1.available()) Serial1.read();   // 명령 응답 버림
  Serial.print(F("RD-03D node fw ")); Serial.print(node::FW_VERSION);
  Serial.print(F(" unit ")); Serial.println(unit_id);
  wdt_enable(WDTO_2S);                  // 프로그램이 멈추면 2초 뒤 자동 재시작
}

void handle_bus() {
  while (Serial2.available()) {
    uint8_t b = Serial2.read();
    if (rx_len < sizeof(rx)) rx[rx_len++] = b;
    last_byte_us = micros();
  }
  if (rx_len && (uint32_t)(micros() - last_byte_us) > frame_gap_us) {
    mb::Table t = {nd.regs, node::REG_COUNT, node::CFG_LO, node::CFG_HI};
    uint16_t written;
    uint16_t n = mb::handle(rx, rx_len, unit_id, t, tx, written);
    rx_len = 0;
    if (n) bus_write(tx, n);
    if (written != 0xFFFF) { nd.sanitize(); save_config(); }
  }
}

uint32_t last_log = 0;

void loop() {
  wdt_reset();
  while (Serial1.available()) {
    if (parser.feed(Serial1.read(), report)) nd.on_report(report, millis());
  }
  uint32_t now = millis();
  nd.tick(now);
  handle_bus();

  bool radar_ok = nd.regs[node::R_STATUS] & 2;
  digitalWrite(LED_PIN, radar_ok ? nd.present() : ((now / 150) & 1));

  if (now - last_log >= 1000) {          // 1초마다 점검용 로그
    last_log = now;
    Serial.print(F("ok=")); Serial.print(radar_ok);
    Serial.print(F(" present=")); Serial.print(nd.present());
    Serial.print(F(" n=")); Serial.print(nd.regs[node::R_COUNT]);
    Serial.print(F(" near_cm=")); Serial.print(nd.regs[node::R_NEAREST_CM]);
    Serial.print(F(" frames=")); Serial.println(nd.regs[node::R_FRAMES]);
  }
}
