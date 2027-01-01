// 사람 감지 노드 로직 (레이더 보고 → 감지 판단 → Modbus 레지스터) — 순수 C++ (PC 시험 가능)
#pragma once
#include <stdint.h>
#include "rd03d.h"

namespace node {

// ---- Modbus 레지스터 표 (FC03/FC04 읽기, 20–23 은 FC06 쓰기) ----
enum Reg : uint8_t {
  R_STATUS = 0,       // b0 사람 있음, b1 레이더 정상(1초 안에 프레임 수신)
  R_COUNT = 1,        // 감지 구역 안 표적 수 0–3
  R_NEAREST_CM = 2,   // 가장 가까운 표적 거리 cm (없으면 0)
  R_PRESENCE_SEC = 3, // 이번 감지가 이어진 시간 s (최대 65535)
  R_FRAMES = 4,       // 받은 프레임 수 (돌아감) — 살아 있음 확인용
  R_FW = 5,           // 펌웨어 버전 (100 = 1.0.0)
  R_ENTER_COUNT = 6,  // 감지 시작 횟수 (돌아감) — 출입 횟수
  R_UPTIME_MIN = 7,   // 켜진 뒤 분 (돌아감)
  R_T1_X = 8,         // 표적1 X cm(부호 있음), Y cm, 속도 cm/s … 표적3 까지 (8–16)
  R_HOLD_SEC = 20,    // [설정] 표적이 사라진 뒤 '사람 있음' 유지 s (기본 3)
  R_MAX_RANGE = 21,   // [설정] 감지 거리 한계 cm (기본 600)
  R_HALF_WIDTH = 22,  // [설정] 좌우 반폭 cm, 0 = 제한 없음 (통로 폭만 보게 할 때)
  R_UNIT_ID = 23,     // [설정] Modbus 주소 (다시 켜면 적용, 기본 7)
  REG_COUNT = 24
};
const uint16_t FW_VERSION = 100;
const uint16_t CFG_LO = R_HOLD_SEC, CFG_HI = R_UNIT_ID;

inline uint16_t clamp16(uint32_t v) { return v > 65535 ? 65535 : (uint16_t)v; }

class Node {
 public:
  uint16_t regs[REG_COUNT];

  Node() : present_(false), last_frame_ms_(0), last_seen_ms_(0), since_ms_(0), any_frame_(false) {
    for (uint8_t i = 0; i < REG_COUNT; i++) regs[i] = 0;
    regs[R_FW] = FW_VERSION;
    regs[R_HOLD_SEC] = 3;
    regs[R_MAX_RANGE] = 600;
    regs[R_HALF_WIDTH] = 0;
    regs[R_UNIT_ID] = 7;
  }

  bool in_zone(const rd03d::Target& t) const {
    if (!t.valid) return false;
    if (rd03d::distance_cm(t) > regs[R_MAX_RANGE]) return false;
    uint16_t hw = regs[R_HALF_WIDTH];
    int16_t x = t.x_mm / 10;
    return hw == 0 || (x <= (int16_t)hw && x >= -(int16_t)hw);
  }

  // 프레임 하나 반영
  void on_report(const rd03d::Report& r, uint32_t now_ms) {
    any_frame_ = true;
    last_frame_ms_ = now_ms;
    regs[R_FRAMES]++;
    uint8_t n = 0;
    uint16_t nearest = 0;
    for (uint8_t i = 0; i < rd03d::MAX_TARGETS; i++) {
      const rd03d::Target& t = r.t[i];
      bool ok = in_zone(t);
      regs[R_T1_X + i * 3] = (uint16_t)(ok ? t.x_mm / 10 : 0);
      regs[R_T1_X + i * 3 + 1] = (uint16_t)(ok ? t.y_mm / 10 : 0);
      regs[R_T1_X + i * 3 + 2] = (uint16_t)(ok ? t.speed_cms : 0);
      if (!ok) continue;
      n++;
      uint16_t d = rd03d::distance_cm(t);
      if (nearest == 0 || d < nearest) nearest = d;
    }
    regs[R_COUNT] = n;
    regs[R_NEAREST_CM] = nearest;
    if (n) last_seen_ms_ = now_ms;
    tick(now_ms);
  }

  // 주기 갱신 (프레임이 없어도 불러야 '사람 있음' 해제·레이더 이상이 반영됨)
  void tick(uint32_t now_ms) {
    bool radar_ok = any_frame_ && (uint32_t)(now_ms - last_frame_ms_) < 1000;
    bool seen = radar_ok && regs[R_COUNT] > 0;
    bool hold = present_ && (uint32_t)(now_ms - last_seen_ms_) < (uint32_t)regs[R_HOLD_SEC] * 1000;
    bool now_present = radar_ok && (seen || hold);
    if (now_present && !present_) { since_ms_ = now_ms; regs[R_ENTER_COUNT]++; }
    present_ = now_present;
    if (!radar_ok) { regs[R_COUNT] = 0; regs[R_NEAREST_CM] = 0; }
    regs[R_STATUS] = (present_ ? 1 : 0) | (radar_ok ? 2 : 0);
    regs[R_PRESENCE_SEC] = present_ ? clamp16((now_ms - since_ms_) / 1000) : 0;
    regs[R_UPTIME_MIN] = (uint16_t)(now_ms / 60000UL);
  }

  // 설정값 검증 (범위를 벗어나면 기본값으로)
  void sanitize() {
    if (regs[R_HOLD_SEC] > 600) regs[R_HOLD_SEC] = 3;
    if (regs[R_MAX_RANGE] < 50 || regs[R_MAX_RANGE] > 800) regs[R_MAX_RANGE] = 600;
    if (regs[R_HALF_WIDTH] > 800) regs[R_HALF_WIDTH] = 0;
    if (regs[R_UNIT_ID] < 1 || regs[R_UNIT_ID] > 247) regs[R_UNIT_ID] = 7;
  }

  bool present() const { return present_; }

 private:
  bool present_;
  uint32_t last_frame_ms_, last_seen_ms_, since_ms_;
  bool any_frame_;
};

}  // namespace node
