# 한반도 칸지도
정적 사이트. 실행: `cd korea-hexmap && python3 -m http.server 8765` 후 http://localhost:8765/
데이터 다시 만들기: `uv run --with shapely,pyproj,numpy,pillow python tools/build.py` (raw/ 필요, tools/fetch_dem.py로 고도 타일 받기)
출처·한계: SOURCES.md, 제작 기록: BUILDLOG.md
