# 스마트팜 환경·양액 제어 시스템

온습도 센서 → **습공기(모리에르) 선도 지표 계산(HD·VPD·이슬점·엔탈피)** → 팬·냉난방기·포그 제어,
EC·pH 자동 보정 양액 관리, InfluxDB 저장, Grafana 대시보드.

![대시보드](docs/dashboard.png)

## 1. 구조

```
센서(RS485 Modbus) ─▶ app/drivers.py ─▶ app/psychro.py (선도 지표)
                                          │
                     app/controller.py ◀──┘  팬·냉방·난방·포그 판단
                     app/nutrient.py        EC·pH 투입 판단
                          │
             릴레이/PLC ◀─┤─▶ InfluxDB ─▶ Grafana
```

| 파일 | 역할 |
|---|---|
| `app/psychro.py` | 온도·습도 → VPD, 포차(HD), 이슬점, 절대습도, 혼합비, 엔탈피 |
| `app/controller.py` | 히스테리시스, 최소 가동/정지 시간, 인터록, 포그 주기 분무, 센서 이상 시 안전 상태 |
| `app/nutrient.py` | EC 우선 → pH 보정, 교반 대기, 시간당 투입 횟수 제한, 저수위 정지 |
| `app/drivers.py` | `SimDriver`(장비 없이 시험), `ModbusDriver`(RTU/TCP) |
| `config/config.yaml` | 설정값·레지스터 지도 — **작물·장비에 맞게 수정** |
| `grafana/` | 데이터 소스·대시보드 자동 등록 |

## 2. 제어 규칙 요약

| 장치 | 켜짐 조건 | 차단(인터록) |
|---|---|---|
| 난방 | 온도 ≤ heat_on, 결로 위험(저온일 때) | 냉방과 동시 금지 |
| 냉방 | 온도 ≥ cool_on | 난방 우선, 최소 정지 5분 |
| 환기팬 | 온도 ≥ fan_on, HD ≤ hd_humid_on(과습), 결로 위험 | 포그 가습 중 과습 환기 중지 |
| 포그 | HD ≥ hd_fog_on (10초 분무/50초 휴지) | 결로 위험, 저온, 난방 중 |
| 센서 이상 | 연속 3회 실패 | 안전 상태(팬 ON, 나머지 OFF) |

## 3. 실행

```bash
# (1) 장비 없이 로직 시험
pip install -r requirements.txt
python -m pytest -q                       # 단위 시험 17개
python -m app.main --cycles 20            # 시뮬레이터 실행

# (2) 전체 스택 (InfluxDB + Grafana + 제어기)
cp .env.example .env                      # 비밀번호·토큰 변경
docker compose up -d --build
# Grafana: http://<서버IP>:3000  (admin / .env 의 비밀번호) → SmartFarm 폴더
```

실장비 전환: `config.yaml` 에서 `driver: modbus`, 포트·장치번호·레지스터 주소·배율(scale)을
센서/릴레이 사양서대로 입력하고, `docker-compose.yml` 의 `devices` 주석을 해제합니다.

## 4. 현장 점검 체크리스트

1. 센서 값을 기준 온습도계와 비교 (온도 ±0.5℃, 습도 ±3% 이내)
2. 센서 위치: 직사광선 차단 + 통풍형 차광통, 작물 생장점 높이
3. 릴레이 하나씩 수동 ON/OFF → 실제 장치 동작 확인
4. 냉난방기는 **접점 신호만** 릴레이로, 주전원은 전용 차단기·전자접촉기 경유
5. 센서 선 분리 시 30초 이내 안전 상태 전환 확인
6. 양액: EC·pH 센서 교정(표준액) 후 1회 투입량 → 변화량 측정해 `ec_dose_sec` 조정
7. 정전 후 재기동 시 자동 시작(`restart: unless-stopped`) 확인

## 5. 주의사항

- 기본 설정값은 **토마토 예시**입니다. 작물·생육 단계·계절별로 반드시 조정하세요.
- 제어기 고장 대비: 냉난방기 자체 온도 상·하한 보호, 수동/자동 전환 스위치를 제어반에 두세요.
- Grafana/InfluxDB 포트(3000/8086)는 외부에 직접 열지 말고 VPN 또는 리버스 프록시+HTTPS를 사용하세요.
