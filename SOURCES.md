# 데이터 출처 (모두 2026-11-27 KST 내려받음, 로그인·API 키 없음)

| # | 데이터 | 원 출처 / 내려받은 곳 | 라이선스·조건 | 쓴 곳 |
|---|---|---|---|---|
| 1 | 시군구 행정경계 2018 (250곳, 울릉군 제외 249곳 사용) | 통계청 SGIS 센서스용 행정구역경계, GitHub 미러 `southkorea/southkorea-maps` `kostat/2018/json/skorea-municipalities-2018-geo.json` https://github.com/southkorea/southkorea-maps | 레포에 라이선스 파일 없음. 원자료는 통계청 공공데이터라 출처 표기. 재배포는 확인 필요 | 칸-시군구 대응, 윤곽선 |
| 2 | 고도 | AWS Open Data `elevation-tiles-prod` terrarium z8 타일 36장 (`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`). SRTM 등 합성 | 타일 문서의 출처 표기 조건 (Mapzen/SRTM 등). https://github.com/tilezen/joerd/blob/master/docs/attribution.md | 칸 평균·최고 고도 |
| 3 | 주민등록 인구·연령 (2026년 7월, 시군구) | 행정안전부 주민등록 인구통계. 공식 CSV를 올려 둔 미러 `SimpleisNice/korea-population-dashboard` `data/raw/202607_202607_*_월간.csv` https://github.com/SimpleisNice/korea-population-dashboard (jumin.mois.go.kr 원본) | 원자료 공공누리·공공데이터. 미러 레포 라이선스 표기 없음 | 인구, 20대·60세 이상 비율 |
| 4 | 대학 위치 | OpenStreetMap, Overpass API `amenity=university` in KR | ODbL 1.0 (c) OpenStreetMap contributors | 대학 수·이름 |
| 5 | 철도·전철역 | OpenStreetMap, Overpass `railway=station` + network/operator가 KTX·SRT·코레일 | ODbL 1.0 | 역 수·이름 |
| 6 | 발전소 | OpenStreetMap, Overpass `power=plant` (4,233곳, 용량 표기 있는 곳 407곳) | ODbL 1.0 | 전력 용량(MW) |

## 건너뛴 것
- 기후 평년값: 키 없이 받을 수 있는 시군구 단위 표를 못 찾음(Open-Meteo는 가능하나 격자 호출량이 많아 범위 밖). 건너뜀.
- KOSIS 직접 조회: 키 필요. 대신 행안부 CSV 미러 사용.
- 울릉군·독도: 본토에서 130km 떨어져 지도 폭이 늘어나 제외.

## 알려진 한계
- 인구는 시군구 값을 육지 면적 비례로 칸에 나눈 값. 도시 안 밀집은 반영 못 함.
- 경계는 2018년, 인구는 2026년 7월. 인천은 2026년 개편(제물포·영종·서해·검단)으로 2018 경계와 1:1이 안 맞아 구 묶음 단위로 면적 비례 배분. 군위군은 대구로 편입된 2023년 이후 인구를 경북 경계에 매칭.
- 광주·전남은 2026년 통합특별시 표기 그대로 매칭.
- OSM은 자원봉사 입력이라 누락·중복이 있음. 대학은 이름의 '대학'으로 거르고 캠퍼스는 한 학교로 합침. 발전소는 태양광이 대부분이고 용량 없는 곳은 MW 합계에서 빠짐.
- 육지 비율 20% 미만 칸은 바다로 취급해 뺌(해안·섬 대학 8곳 누락).
- 칸 단위 값과 시군구 단위 값은 경계가 달라 숫자가 맞지 않을 수 있음(예: 유성구 칸 대학 9, 유성구 전체 8).
