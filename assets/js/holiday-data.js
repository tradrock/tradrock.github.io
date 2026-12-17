/* 2027년 대한민국 공휴일 데이터
   근거: 우주항공청 「2027년 월력요항」(2026-06-29 발표) + 「관공서의 공휴일에 관한 규정」 제2조·제3조
   · 일요일 52일을 포함한 명목 공휴일 76일, 주말과 겹친 4일(설날·현충일·광복절·개천절)을 빼면 실질 72일
   · 주 5일제 기준 실제 휴일 119일, 3일 이상 연휴 10회
   · 노동절(5.1)·제헌절(7.17)은 2026년부터 공휴일(2026.4.30. 개정, 2026.5.1. 시행)
   · 2027년에는 임기만료 선거일이 없습니다(대선 2030.3.27., 총선 2028.4.12., 지방선거 2030.6.12. 예정).
     재·보궐선거일(2027.4.7., 2027.10.6. 예상)은 공휴일이 아닙니다.
   · 임시공휴일은 정부가 지정하면 추가됩니다. */
(function (global) {
  'use strict';

  var HOLIDAY_2027 = [
    { date: '2027-01-01', name: '신정', type: 'holiday', note: '1월 1일' },
    { date: '2027-02-06', name: '설날 연휴', type: 'holiday', note: '설날 전날(음력 12.30)' },
    { date: '2027-02-07', name: '설날', type: 'holiday', note: '음력 1.1' },
    { date: '2027-02-08', name: '설날 연휴', type: 'holiday', note: '음력 1.2' },
    { date: '2027-02-09', name: '대체공휴일', type: 'substitute', forName: '설날' },
    { date: '2027-03-01', name: '삼일절', type: 'holiday', note: '국경일' },
    { date: '2027-05-01', name: '노동절', type: 'holiday', note: '2026년부터 공휴일' },
    { date: '2027-05-03', name: '대체공휴일', type: 'substitute', forName: '노동절' },
    { date: '2027-05-05', name: '어린이날', type: 'holiday' },
    { date: '2027-05-13', name: '부처님오신날', type: 'holiday', note: '음력 4.8' },
    { date: '2027-06-06', name: '현충일', type: 'holiday', note: '대체공휴일 없음' },
    { date: '2027-07-17', name: '제헌절', type: 'holiday', note: '국경일, 2026년부터 공휴일' },
    { date: '2027-07-19', name: '대체공휴일', type: 'substitute', forName: '제헌절' },
    { date: '2027-08-15', name: '광복절', type: 'holiday', note: '국경일' },
    { date: '2027-08-16', name: '대체공휴일', type: 'substitute', forName: '광복절' },
    { date: '2027-09-14', name: '추석 연휴', type: 'holiday', note: '추석 전날(음력 8.14)' },
    { date: '2027-09-15', name: '추석', type: 'holiday', note: '음력 8.15' },
    { date: '2027-09-16', name: '추석 연휴', type: 'holiday', note: '음력 8.16' },
    { date: '2027-10-03', name: '개천절', type: 'holiday', note: '국경일' },
    { date: '2027-10-04', name: '대체공휴일', type: 'substitute', forName: '개천절' },
    { date: '2027-10-09', name: '한글날', type: 'holiday', note: '국경일' },
    { date: '2027-10-11', name: '대체공휴일', type: 'substitute', forName: '한글날' },
    { date: '2027-12-25', name: '기독탄신일', type: 'holiday', note: '성탄절' },
    { date: '2027-12-27', name: '대체공휴일', type: 'substitute', forName: '기독탄신일' }
  ];

  /* 연차 없이 이어지는 3일 이상 연휴 (주 5일제 기준, 월력요항 발표 10회와 일치) */
  var LONG_WEEKENDS_2027 = [
    { label: '신정', start: '2027-01-01', end: '2027-01-03', days: 3 },
    { label: '설날', start: '2027-02-06', end: '2027-02-09', days: 4 },
    { label: '삼일절', start: '2027-02-27', end: '2027-03-01', days: 3 },
    { label: '노동절', start: '2027-05-01', end: '2027-05-03', days: 3 },
    { label: '제헌절', start: '2027-07-17', end: '2027-07-19', days: 3 },
    { label: '광복절', start: '2027-08-14', end: '2027-08-16', days: 3 },
    { label: '추석', start: '2027-09-14', end: '2027-09-16', days: 3 },
    { label: '개천절', start: '2027-10-02', end: '2027-10-04', days: 3 },
    { label: '한글날', start: '2027-10-09', end: '2027-10-11', days: 3 },
    { label: '기독탄신일', start: '2027-12-25', end: '2027-12-27', days: 3 }
  ];

  global.HOLIDAY_2027 = HOLIDAY_2027;
  global.LONG_WEEKENDS_2027 = LONG_WEEKENDS_2027;
  global.HOLIDAY_2027_SOURCE = {
    title: '2027년 월력요항',
    publisher: '우주항공청',
    published: '2026-06-29',
    url: 'https://www.kasa.go.kr/prog/plcyBrf/brief/kor/sub01_01_04/view.do?plcyBrfNo=431'
  };
})(typeof window !== 'undefined' ? window : this);
