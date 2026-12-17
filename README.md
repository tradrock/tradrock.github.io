# 생활계산소

생활 계산기 4종을 한 묶음으로 만든 정적 웹사이트입니다. 빌드 도구 없이 폴더를 그대로 올리면 동작합니다.

- 운영 주소: https://tradrock.github.io/
- 외부 CDN 의존성 없음 (시스템 폰트 사용, 이미지 1장)
- 모든 계산은 브라우저에서만 실행 (입력값 서버 전송 없음)
- 모바일·PC 반응형, 다크 모드 대응, 인쇄 스타일 지원
- SEO·애드센스용 페이지 포함 (about.html, privacy.html, sitemap.xml, robots.txt, ads.txt)

## 페이지

| 경로 | 내용 |
| --- | --- |
| index.html | 허브 메인 (계산기 카드 4개, 2027 연휴 요약) |
| 2027-holiday.html | 2027 공휴일·대체공휴일 달력, 연차 플래너, 연차 계산기 |
| salary-finance.html | 연봉 실수령액 · 예적금 이자 · 대출 상환 |
| car-cost.html | 자동차 취득세 · 자동차세 · 유류비 · 할부 |
| medical-tax.html | 실손보험 자기부담금(1~5세대) · 의료비 세액공제 |
| about.html | 사이트 소개 (계산 기준·출처) |
| privacy.html | 개인정보처리방침 (쿠키·구글 애드센스 안내 포함) |

계산 로직은 assets/js/에 페이지별로 나뉘어 있고, 스타일은 assets/css/style.css 하나입니다.

## 업데이트가 필요한 시점

| 항목 | 바뀌는 시점 | 수정 위치 |
| --- | --- | --- |
| 4대보험 요율 | 매년 1월 (건강보험은 9월 결정, 장기요양은 10월) | assets/js/salary.js의 RATES |
| 국민연금 기준소득월액 상한 | 매년 7월 | assets/js/salary.js의 pensionMin/pensionMax |
| 자동차세·취득세율·감면 기한 | 법 개정 시 | assets/js/car.js의 ACQ, calcCarTax |
| 공휴일 | 매년 6월 월력요항 발표 + 임시공휴일 지정 시 | assets/js/holiday-data.js |
| 실손 세대별 자기부담 | 표준약관 개정 시 | assets/js/medical.js의 GEN |

기준일은 각 페이지 하단과 about.html 표에 적혀 있으니, 수정할 때 함께 갱신하세요.

## 문의

tradrock@naver.com
