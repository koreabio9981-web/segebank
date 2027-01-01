// RD-03D(24 GHz 레이더) 보고 프레임 해석기 — 하드웨어와 무관한 순수 C++ (PC 시험 가능)
//
// 프레임 30바이트:  AA FF 03 00 | 표적1 8B | 표적2 8B | 표적3 8B | 55 CC
// 표적 8B (리틀엔디언): X(2) Y(2) 속도(2) 거리해상도(2)
//   X·Y(mm)·속도(cm/s) 부호 규칙: 최상위 비트 1 = 양수(값 = raw - 0x8000), 0 = 음수(값 = -raw)
//   모두 0 이면 빈 표적.
// ※ 형식은 제조사 문서(HLK-LD2450 과 같은 형식) 기준 — 실물 레이더로 한 번 확인할 것.
#pragma once
#include <stdint.h>

namespace rd03d {

const uint8_t FRAME_LEN = 30;
const uint8_t MAX_TARGETS = 3;

struct Target {
  int16_t x_mm;      // 좌우 (레이더 정면 기준, +/-)
  int16_t y_mm;      // 정면 거리
  int16_t speed_cms; // 접근/이탈 속도
  bool valid;
};

struct Report {
  Target t[MAX_TARGETS];
  uint8_t count;     // 유효 표적 수
};

inline int16_t decode_signed(uint16_t raw) {
  if (raw & 0x8000) return (int16_t)(raw - 0x8000);
  return (int16_t)(-(int16_t)raw);
}

// 정수 제곱근 (cm 단위 거리 계산용, 부동소수 없이)
inline uint32_t isqrt(uint32_t v) {
  uint32_t r = 0, bit = 1UL << 30;
  while (bit > v) bit >>= 2;
  while (bit) {
    if (v >= r + bit) { v -= r + bit; r = (r >> 1) + bit; } else { r >>= 1; }
    bit >>= 2;
  }
  return r;
}

// 표적까지 직선거리 (cm)
inline uint16_t distance_cm(const Target& t) {
  int32_t x = t.x_mm / 10, y = t.y_mm / 10;
  return (uint16_t)isqrt((uint32_t)(x * x + y * y));
}

// 한 바이트씩 넣는 상태 기계. 프레임이 완성되면 true 와 함께 report 를 채운다.
class Parser {
 public:
  Parser() : pos_(0) {}

  bool feed(uint8_t b, Report& out) {
    static const uint8_t HEAD[4] = {0xAA, 0xFF, 0x03, 0x00};
    if (pos_ < 4) {
      if (b == HEAD[pos_]) { buf_[pos_++] = b; }
      else { pos_ = (b == HEAD[0]) ? 1 : 0; if (pos_) buf_[0] = b; }
      return false;
    }
    buf_[pos_++] = b;
    if (pos_ < FRAME_LEN) return false;
    pos_ = 0;
    if (buf_[28] != 0x55 || buf_[29] != 0xCC) return false;   // 꼬리 불일치 → 버림
    out.count = 0;
    for (uint8_t i = 0; i < MAX_TARGETS; i++) {
      const uint8_t* p = buf_ + 4 + i * 8;
      uint16_t rx = p[0] | (p[1] << 8), ry = p[2] | (p[3] << 8), rs = p[4] | (p[5] << 8);
      Target& t = out.t[i];
      t.valid = (rx | ry | rs) != 0;
      t.x_mm = t.valid ? decode_signed(rx) : 0;
      t.y_mm = t.valid ? decode_signed(ry) : 0;
      t.speed_cms = t.valid ? decode_signed(rs) : 0;
      if (t.valid) out.count++;
    }
    return true;
  }

 private:
  uint8_t buf_[FRAME_LEN];
  uint8_t pos_;
};

// 다중 표적 모드 명령 (설정 진입 → 다중 표적 → 설정 종료).
// ※ 명령 바이트는 제조사 프로토콜 문서로 확인 필요. 틀려도 레이더는 기본(단일 표적) 모드로 동작.
const uint8_t CMD_ENABLE_CFG[] = {0xFD, 0xFC, 0xFB, 0xFA, 0x04, 0x00, 0xFF, 0x00, 0x01, 0x00, 0x04, 0x03, 0x02, 0x01};
const uint8_t CMD_MULTI[]      = {0xFD, 0xFC, 0xFB, 0xFA, 0x02, 0x00, 0x90, 0x00, 0x04, 0x03, 0x02, 0x01};
const uint8_t CMD_END_CFG[]    = {0xFD, 0xFC, 0xFB, 0xFA, 0x02, 0x00, 0xFE, 0x00, 0x04, 0x03, 0x02, 0x01};

}  // namespace rd03d
