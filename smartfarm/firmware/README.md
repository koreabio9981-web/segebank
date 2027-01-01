# RD-03D 사람 감지 노드 (ATmega2560)

RD-03D 24 GHz 레이더를 ATmega2560 이 읽어 **Modbus RTU 슬레이브**로 제어반 PC 에 넘깁니다.
PC 프로그램(`app/presence.py`)이 이 값으로 다음 네 가지를 처리합니다.
1. 측창·커튼 일시정지
2. 영농일지 체류 시간 기록
3. 농약 재출입 경고
4. 야간 침입 알림

> 레이더는 **안전 인증 장치가 아닙니다**. 비상정지·리밋 스위치를 대신하지 않고 '알림·일시정지 보조'로만 씁니다.
> 정지한 물체(장애물)는 감지하지 못합니다.

## 1. 구성

```
[RD-03D] ─UART 3.3V 256000bps─ [레벨 변환] ─ Serial1 ─┐
                                                      [ATmega2560] ─ Serial2 ─ [MAX485 5V] ─ RS485 ─ 제어반 PC
[DC-DC 24V→5V] ─ 5V ─┬─ Mega 5V 핀                    │
                     └─ RD-03D 5V                     └ USB Serial 115200 (점검 로그)
```

| 파일 | 내용 |
|---|---|
| `rd03d_node/rd03d_node.ino` | 메인 (배선·통신·EEPROM·watchdog) |
| `rd03d_node/rd03d.h` | 레이더 프레임 해석 (PC 시험 가능) |
| `rd03d_node/modbus_rtu.h` | Modbus RTU 슬레이브 FC03·04·06 (PC 시험 가능) |
| `rd03d_node/node_logic.h` | 감지 판단·유지 시간·레지스터 표 (PC 시험 가능) |
| `test/test_node.cpp` | PC 시험 (pytest `tests/test_presence.py` 가 자동 실행) |

## 2. 배선

회로도: [`docs/layout/7_node_schematic.png`](../docs/layout/7_node_schematic.png) (도면 ⑦) · 기술자료 1권·소스 묶음: `docs/node_pack/` (`python docs/make_node_pack.py` 로 다시 생성)

조립용 부품 목록(부품 기호·배선표·조립 점검 순서): [`docs/bom/RD-03D_node_partlist.xlsx`](../docs/bom/RD-03D_node_partlist.xlsx)

| RD-03D | 연결 | Mega 2560 |
|---|---|---|
| 5V | DC-DC 5V | 5V 핀 (**VIN 에 24 V 금지**) |
| GND | 공통 GND | GND |
| TX (3.3 V) | 레벨 변환 LV→HV | RX1 (19) |
| RX (3.3 V) | 레벨 변환 HV→LV | TX1 (18) — **5 V 를 직접 물리면 레이더 손상** |

| MAX485 모듈 (5 V, 자동 방향) | Mega 2560 |
|---|---|
| RXD / RO | RX2 (17) |
| TXD / DI | TX2 (16) |
| VCC / GND | 5V / GND |
| A / B | 제어반 RS485 버스 A / B (차폐 꼬임선, 끝단 120 Ω) |

방향 핀(DE/RE)이 있는 모듈이면 `rd03d_node.ino` 의 `DE_PIN` 에 핀 번호를 넣습니다.

## 3. Modbus 레지스터 (기능코드 03 또는 04로 읽기, 20–23은 06으로 쓰기)

| 주소 | 이름 | 내용 |
|---|---|---|
| 0 | 상태 | bit0 = 사람 있음, bit1 = 레이더 정상 (1초 안에 프레임 수신) |
| 1 | 표적 수 | 감지 구역 안 0–3 |
| 2 | 가까운 거리 | cm (없으면 0) |
| 3 | 감지 지속 | 이번 감지가 이어진 초 |
| 4 | 프레임 수 | 계속 증가 (살아 있음 확인) |
| 5 | 펌웨어 | 100 = 1.0.0 |
| 6 | 출입 횟수 | 감지 시작 횟수 (계속 증가) |
| 7 | 가동 시간 | 분 |
| 8–16 | 표적 1–3 | X cm, Y cm, 속도 cm/s (부호 있는 16비트) |
| 20 | 유지 시간 | 표적이 사라진 뒤 '사람 있음' 유지 초 (기본 3) |
| 21 | 감지 거리 | cm, 50–800 (기본 600) |
| 22 | 좌우 반폭 | cm, 0 = 제한 없음 (통로 폭만 볼 때, 예: 100) |
| 23 | 주소 | Modbus 주소 1–247 (기본 7, **다시 켜야 적용**) |

설정값(20–23)은 EEPROM 에 저장되어 전원을 꺼도 유지됩니다.

## 4. 빌드·업로드

1. Arduino IDE 2.x 를 설치하고 보드를 **Arduino Mega or Mega 2560** 으로 선택합니다. 추가 라이브러리는 필요 없습니다.
2. `rd03d_node/rd03d_node.ino` 를 열고 업로드합니다. 확인된 크기는 플래시 약 9 KB, RAM 약 1.4 KB 입니다.
3. 노드마다 주소를 다르게 합니다. 기본은 7번이고 `config.yaml` 의 `presence.nodes` 는 7·8·9번을 씁니다.
   - 방법 ①: `.ino` 를 업로드하기 전에 `node_logic.h` 의 기본값 `regs[R_UNIT_ID] = 7` 을 고칩니다.
   - 방법 ②: 7번으로 켠 다음, PC 에서 레지스터 23 에 새 주소를 쓰고 다시 켭니다. 한 번에 한 노드만 버스에 연결한 상태에서 합니다.

명령줄로 빌드하려면 아래처럼 합니다.
```bash
arduino-cli compile --fqbn arduino:avr:mega firmware/rd03d_node
```

## 5. 시험

PC(보드 없이)에서는 아래 명령으로 시험합니다.
```bash
g++ -std=c++11 -Ifirmware/rd03d_node firmware/test/test_node.cpp -o t && ./t    # 7 passed
```
현장(보드 연결 후)에서는 다음 순서로 확인합니다.
1. [ ] USB 시리얼 모니터(115200)에 `ok=1` 이 나오는지 확인합니다. `ok=0` 이면 레이더 배선·전원·통신 속도를 봅니다.
   - 레이더 256000 bps 는 16 MHz 보드에서 실제 250000 bps 가 됩니다(오차 -2.3 %).
   - 프레임이 안 잡히면 레이더 쪽 통신 속도를 낮추는 명령을 제조사 문서에서 확인합니다.
2. [ ] 사람이 앞에 서면 `present=1` 과 LED 켜짐, 떠나고 3초 뒤 `present=0` 이 되는지 확인합니다.
3. [ ] 팬·커튼·펄럭이는 비닐만 있을 때 `present=0` 인지 확인합니다. 잘못 감지되면 레지스터 21(거리)·22(폭)를 줄입니다.
4. [ ] PC 에서 읽기 시험을 합니다. 예: `python -c "from pymodbus.client import ModbusSerialClient as C; c=C(port='/dev/ttyUSB0',baudrate=9600); c.connect(); print(c.read_holding_registers(0, count=8, device_id=7).registers)"`
5. [ ] 레이더 선을 뽑으면 LED 가 빠르게 깜빡이고, 대시보드에 '사람 감지 센서 이상' 경고가 나오는지 확인합니다.
6. [ ] 측창 통로 노드 앞에 서면 측창이 멈추고, 비가 올 때는 2분 뒤 닫히는지 확인합니다.

## 6. 확인이 필요한 사항

- **다중 표적 모드 명령 바이트** (`rd03d.h` 의 `CMD_MULTI` 등): 제조사 프로토콜 문서로 확인해야 합니다. 틀려도 단일 표적 모드로 동작합니다.
- **프레임 형식과 좌표 부호 규칙**: HLK-LD2450 과 같은 형식 기준으로 만들었습니다. 실물 레이더로 한 번 확인해야 합니다.
- **RD-03D KC 전파인증 여부**: 판매처에 확인합니다.
