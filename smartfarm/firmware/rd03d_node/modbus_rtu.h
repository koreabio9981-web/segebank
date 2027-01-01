// 최소 Modbus RTU 슬레이브 — 하드웨어와 무관한 순수 C++ (PC 시험 가능)
// 지원 기능: 03 보유 레지스터 읽기, 04 입력 레지스터 읽기(03 과 같은 표), 06 단일 레지스터 쓰기
// 레지스터 표는 호출자가 uint16_t 배열로 넘긴다. 쓰기 허용 범위는 [wr_lo, wr_hi].
#pragma once
#include <stdint.h>

namespace mb {

inline uint16_t crc16(const uint8_t* p, uint16_t n) {
  uint16_t crc = 0xFFFF;
  while (n--) {
    crc ^= *p++;
    for (uint8_t i = 0; i < 8; i++) crc = (crc & 1) ? (crc >> 1) ^ 0xA001 : crc >> 1;
  }
  return crc;
}

inline uint16_t put_crc(uint8_t* p, uint16_t n) {
  uint16_t c = crc16(p, n);
  p[n] = c & 0xFF;
  p[n + 1] = c >> 8;
  return n + 2;
}

struct Table {
  uint16_t* regs;
  uint16_t size;
  uint16_t wr_lo, wr_hi;    // 쓰기 가능한 주소 범위 (설정값)
};

inline uint16_t exception(uint8_t unit, uint8_t fc, uint8_t code, uint8_t* out) {
  out[0] = unit; out[1] = fc | 0x80; out[2] = code;
  return put_crc(out, 3);
}

// 수신 프레임 1개 처리 → 응답 길이 (0 = 응답 안 함: 다른 주소·CRC 오류).
// written 에는 06 으로 바뀐 주소(없으면 0xFFFF)를 돌려준다. out 버퍼는 256바이트 이상.
inline uint16_t handle(const uint8_t* in, uint16_t n, uint8_t unit, Table& t, uint8_t* out,
                       uint16_t& written) {
  written = 0xFFFF;
  if (n < 8) return 0;
  if (crc16(in, n - 2) != (uint16_t)(in[n - 2] | (in[n - 1] << 8))) return 0;
  if (in[0] != unit) return 0;                  // 브로드캐스트(0)도 응답 안 함
  uint8_t fc = in[1];
  uint16_t addr = (in[2] << 8) | in[3], val = (in[4] << 8) | in[5];
  if (fc == 3 || fc == 4) {
    if (val == 0 || val > 125) return exception(unit, fc, 3, out);
    if ((uint32_t)addr + val > t.size) return exception(unit, fc, 2, out);
    out[0] = unit; out[1] = fc; out[2] = val * 2;
    for (uint16_t i = 0; i < val; i++) {
      out[3 + i * 2] = t.regs[addr + i] >> 8;
      out[4 + i * 2] = t.regs[addr + i] & 0xFF;
    }
    return put_crc(out, 3 + val * 2);
  }
  if (fc == 6) {
    if (addr < t.wr_lo || addr > t.wr_hi || addr >= t.size) return exception(unit, fc, 2, out);
    t.regs[addr] = val;
    written = addr;
    for (uint8_t i = 0; i < 6; i++) out[i] = in[i];
    return put_crc(out, 6);
  }
  return exception(unit, fc, 1, out);
}

}  // namespace mb
