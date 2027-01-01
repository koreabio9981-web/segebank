// 펌웨어 로직 PC 시험:  g++ -std=c++11 -I../rd03d_node test_node.cpp -o t && ./t
#include <cassert>
#include <cstdio>
#include <cstring>
#include <vector>

#include "modbus_rtu.h"
#include "node_logic.h"
#include "rd03d.h"

static int passed = 0;
#define CHECK(c) do { if (!(c)) { std::printf("FAIL %s:%d %s\n", __FILE__, __LINE__, #c); return 1; } } while (0)

// x,y(mm), 속도(cm/s) → 레이더 부호 규칙으로 인코딩
static uint16_t enc(int v) { return v >= 0 ? (uint16_t)(0x8000 + v) : (uint16_t)(-v); }

static std::vector<uint8_t> frame(int n, const int (*t)[3]) {
  std::vector<uint8_t> f = {0xAA, 0xFF, 0x03, 0x00};
  for (int i = 0; i < 3; i++) {
    uint16_t x = 0, y = 0, s = 0;
    if (i < n) { x = enc(t[i][0]); y = enc(t[i][1]); s = enc(t[i][2]); }
    uint16_t v[4] = {x, y, s, (uint16_t)(i < n ? 360 : 0)};
    for (uint16_t w : v) { f.push_back(w & 0xFF); f.push_back(w >> 8); }
  }
  f.push_back(0x55); f.push_back(0xCC);
  return f;
}

static bool feed_all(rd03d::Parser& p, const std::vector<uint8_t>& f, rd03d::Report& r) {
  bool got = false;
  for (uint8_t b : f) got = p.feed(b, r) || got;
  return got;
}

int test_decode() {
  CHECK(rd03d::decode_signed(0x030E) == -782);     // 제조사 문서 예시
  CHECK(rd03d::decode_signed(0x86B1) == 1713);
  CHECK(rd03d::isqrt(10000) == 100 && rd03d::isqrt(99) == 9);
  passed++; return 0;
}

int test_parser() {
  rd03d::Parser p; rd03d::Report r;
  const int t[2][3] = {{-782, 1713, -16}, {500, 3000, 0}};
  std::vector<uint8_t> f = frame(2, t);
  std::vector<uint8_t> noisy = {0x00, 0xAA, 0x12, 0xAA};    // 쓰레기 바이트 뒤에 프레임
  noisy.insert(noisy.end(), f.begin(), f.end());
  CHECK(feed_all(p, noisy, r));
  CHECK(r.count == 2 && r.t[0].x_mm == -782 && r.t[0].y_mm == 1713 && r.t[0].speed_cms == -16);
  CHECK(!r.t[2].valid);
  std::vector<uint8_t> bad = f; bad[29] = 0x00;            // 꼬리 깨짐 → 버림
  CHECK(!feed_all(p, bad, r));
  CHECK(feed_all(p, f, r));                                  // 다음 정상 프레임은 다시 받음
  passed++; return 0;
}

int test_presence_and_hold() {
  node::Node nd; rd03d::Parser p; rd03d::Report r;
  const int one[1][3] = {{0, 2000, 10}};
  feed_all(p, frame(1, one), r); nd.on_report(r, 1000);
  CHECK(nd.regs[node::R_STATUS] == 3 && nd.regs[node::R_COUNT] == 1 && nd.regs[node::R_NEAREST_CM] == 200);
  CHECK(nd.regs[node::R_ENTER_COUNT] == 1);
  feed_all(p, frame(0, one), r);                            // 표적 사라짐
  nd.on_report(r, 2000);
  CHECK(nd.present());                                       // 유지 3초 안
  nd.on_report(r, 3500); nd.on_report(r, 4100);
  CHECK(!nd.present() && nd.regs[node::R_STATUS] == 2);     // 레이더 정상, 사람 없음
  feed_all(p, frame(1, one), r); nd.on_report(r, 5000);
  nd.on_report(r, 15000);
  CHECK(nd.regs[node::R_ENTER_COUNT] == 2 && nd.regs[node::R_PRESENCE_SEC] == 10);
  passed++; return 0;
}

int test_zone_limits() {
  node::Node nd; rd03d::Parser p; rd03d::Report r;
  nd.regs[node::R_MAX_RANGE] = 300; nd.regs[node::R_HALF_WIDTH] = 100;
  const int t[3][3] = {{0, 4000, 0}, {1500, 2000, 0}, {-500, 2500, 0}};   // 멀리·옆으로 벗어남·안
  feed_all(p, frame(3, t), r); nd.on_report(r, 100);
  CHECK(nd.regs[node::R_COUNT] == 1 && nd.regs[node::R_NEAREST_CM] == 254);
  CHECK((int16_t)nd.regs[node::R_T1_X + 6] == -50);          // 표적3 X = -50 cm
  passed++; return 0;
}

int test_radar_timeout() {
  node::Node nd; rd03d::Parser p; rd03d::Report r;
  nd.tick(500);
  CHECK(nd.regs[node::R_STATUS] == 0);                       // 프레임 없음 → 레이더 이상
  const int one[1][3] = {{0, 1000, 0}};
  feed_all(p, frame(1, one), r); nd.on_report(r, 1000);
  nd.tick(2500);                                             // 1.5초 동안 프레임 없음
  CHECK(nd.regs[node::R_STATUS] == 0 && !nd.present() && nd.regs[node::R_COUNT] == 0);
  passed++; return 0;
}

int test_modbus() {
  node::Node nd;
  nd.regs[node::R_COUNT] = 2; nd.regs[node::R_NEAREST_CM] = 345;
  mb::Table t = {nd.regs, node::REG_COUNT, node::CFG_LO, node::CFG_HI};
  uint8_t out[256]; uint16_t w;
  uint8_t req[8] = {7, 3, 0, 0, 0, 6};
  mb::put_crc(req, 6);
  uint16_t n = mb::handle(req, 8, 7, t, out, w);
  CHECK(n == 3 + 12 + 2 && out[2] == 12 && out[6] == 2 && ((out[7] << 8) | out[8]) == 345);
  CHECK(mb::crc16(out, n - 2) == (uint16_t)(out[n - 2] | (out[n - 1] << 8)));
  CHECK(mb::handle(req, 8, 8, t, out, w) == 0);              // 다른 주소 → 응답 없음
  req[7] ^= 0xFF;
  CHECK(mb::handle(req, 8, 7, t, out, w) == 0);              // CRC 오류 → 응답 없음
  uint8_t wr[8] = {7, 6, 0, node::R_HOLD_SEC, 0, 10};
  mb::put_crc(wr, 6);
  n = mb::handle(wr, 8, 7, t, out, w);
  CHECK(n == 8 && w == node::R_HOLD_SEC && nd.regs[node::R_HOLD_SEC] == 10);
  uint8_t ro[8] = {7, 6, 0, node::R_COUNT, 0, 1};             // 읽기 전용 → 예외 02
  mb::put_crc(ro, 6);
  n = mb::handle(ro, 8, 7, t, out, w);
  CHECK(n == 5 && out[1] == 0x86 && out[2] == 2 && w == 0xFFFF);
  uint8_t over[8] = {7, 4, 0, 20, 0, 10};                     // 범위 밖 → 예외 02
  mb::put_crc(over, 6);
  CHECK(mb::handle(over, 8, 7, t, out, w) == 5 && out[1] == 0x84);
  // 잘 알려진 CRC 값 확인: 01 03 00 00 00 01 → 84 0A
  uint8_t k[6] = {1, 3, 0, 0, 0, 1};
  CHECK(mb::crc16(k, 6) == 0x0A84);
  passed++; return 0;
}

int test_sanitize() {
  node::Node nd;
  nd.regs[node::R_UNIT_ID] = 0; nd.regs[node::R_MAX_RANGE] = 5000; nd.regs[node::R_HOLD_SEC] = 9999;
  nd.sanitize();
  CHECK(nd.regs[node::R_UNIT_ID] == 7 && nd.regs[node::R_MAX_RANGE] == 600 && nd.regs[node::R_HOLD_SEC] == 3);
  passed++; return 0;
}

int main() {
  int (*tests[])() = {test_decode, test_parser, test_presence_and_hold, test_zone_limits,
                      test_radar_timeout, test_modbus, test_sanitize};
  for (auto f : tests) if (f()) return 1;
  std::printf("%d passed\n", passed);
  return 0;
}
