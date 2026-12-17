/* 2027년 공휴일·연차 계산기 로직
   - 순수 계산 함수는 CalcHoliday 로 내보내 테스트에서 그대로 호출합니다.
   - 화면 연결(render)은 document 가 있을 때만 실행합니다. */
(function (global) {
  'use strict';

  var HOLIDAYS = global.HOLIDAY_2027 || [];
  var MAP = {};
  for (var i = 0; i < HOLIDAYS.length; i++) MAP[HOLIDAYS[i].date] = HOLIDAYS[i];

  var DOW_NAME = ['일', '월', '화', '수', '목', '금', '토'];

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function iso(y, m, d) { return y + '-' + pad2(m) + '-' + pad2(d); }
  function parse(s) {
    var p = String(s).split('-');
    return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
  }
  function addDays(s, n) {
    var d = parse(s);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function dow(s) { return parse(s).getUTCDay(); }
  function diffDays(a, b) { return Math.round((parse(b) - parse(a)) / 86400000); }
  function isHolidayDate(s) { return Object.prototype.hasOwnProperty.call(MAP, s); }
  function holidayInfo(s) { return MAP[s] || null; }
  function isOff(s) {
    var w = dow(s);
    return w === 0 || w === 6 || isHolidayDate(s);
  }
  function fmtK(s) {
    var p = String(s).split('-');
    return (+p[1]) + '월 ' + (+p[2]) + '일';
  }
  function fmtFull(s) {
    return fmtK(s) + '(' + DOW_NAME[dow(s)] + ')';
  }

  /* 한 해의 날짜 배열 */
  function buildYear(year) {
    year = year || 2027;
    var out = [];
    var d = iso(year, 1, 1);
    while (String(d).slice(0, 4) === String(year)) {
      var info = holidayInfo(d);
      out.push({
        iso: d,
        day: +String(d).slice(8, 10),
        month: +String(d).slice(5, 7),
        dow: dow(d),
        off: isOff(d),
        weekend: dow(d) === 0 || dow(d) === 6,
        name: info ? info.name : '',
        type: info ? info.type : '',
        forName: info && info.forName ? info.forName : '',
        note: info ? (info.note || '') : ''
      });
      d = addDays(d, 1);
    }
    return out;
  }

  /* 이어진 휴무 블록 (토·일·공휴일이 붙어 있는 구간) */
  function offBlocks(year) {
    var days = buildYear(year);
    var blocks = [];
    var cur = null;
    for (var i = 0; i < days.length; i++) {
      if (days[i].off) {
        if (!cur) cur = { start: days[i].iso, end: days[i].iso, len: 1, names: [] };
        else { cur.end = days[i].iso; cur.len += 1; }
        if (days[i].name) cur.names.push(days[i].name);
      } else if (cur) {
        blocks.push(cur);
        cur = null;
      }
    }
    if (cur) blocks.push(cur);
    return blocks;
  }

  function stats(year) {
    var days = buildYear(year);
    var weekend = 0, holidayWeekday = 0, subCount = 0, off = 0;
    for (var i = 0; i < days.length; i++) {
      if (days[i].weekend) weekend++;
      else if (days[i].name) holidayWeekday++;
      if (days[i].off) off++;
      if (days[i].type === 'substitute') subCount++;
    }
    var blocks = offBlocks(year).filter(function (b) { return b.len >= 3; });
    return {
      weekdayHolidays: holidayWeekday,
      namedHolidays: HOLIDAYS.length,
      substitutes: subCount,
      weekendDays: weekend,
      totalOff: off,
      longWeekends: blocks.length,
      blocks: blocks
    };
  }

  /* 연차 N일로 만들 수 있는 최장 연속 휴가 후보
     s~e 구간에서 평일(휴무가 아닌 날)을 모두 연차로 쓰면 span = e-s+1 일 */
  function findPlans(maxLeave, year, limit) {
    year = year || 2027;
    limit = limit || 8;
    var start = iso(year, 1, 1);
    var total = diffDays(start, iso(year + 1, 1, 1));
    var all = [];
    for (var s = 0; s < total; s++) {
      var sIso = addDays(start, s);
      var cost = 0;
      for (var e = s; e < Math.min(total, s + 80); e++) {
        var eIso = addDays(start, e);
        if (!isOff(eIso)) {
          cost++;
          if (cost > maxLeave) break;
          continue;
        }
        var span = e - s + 1;
        if (span >= 3) {
          all.push({
            start: sIso,
            end: eIso,
            days: span,
            leave: cost,
            efficiency: cost === 0 ? 0 : Math.round((span / cost) * 10) / 10,
            names: blockNamesIn(sIso, eIso)
          });
        }
      }
    }
    all.sort(function (a, b) {
      if (b.days !== a.days) return b.days - a.days;
      if (a.leave !== b.leave) return a.leave - b.leave;
      return a.start < b.start ? -1 : 1;
    });
    var picked = [];
    for (var k = 0; k < all.length && picked.length < limit; k++) {
      var p = all[k];
      var overlap = false;
      for (var m = 0; m < picked.length; m++) {
        if (p.start <= picked[m].end && picked[m].start <= p.end) { overlap = true; break; }
      }
      if (!overlap) picked.push(p);
    }
    return picked;
  }

  function blockNamesIn(s, e) {
    var out = [];
    var d = s, guard = 0;
    while (d <= e && guard < 400) {
      var info = holidayInfo(d);
      if (info) {
        var label = info.type === 'substitute' ? '대체공휴일(' + info.forName + ')' : info.name;
        if (out.indexOf(label) === -1) out.push(label);
      }
      d = addDays(d, 1);
      guard++;
    }
    return out;
  }

  /* 연차 N일 기준 최대 연속 휴가 일수 표 */
  function leaveTable(year, max) {
    max = max || 10;
    var rows = [];
    for (var n = 1; n <= max; n++) {
      var plans = findPlans(n, year, 1);
      rows.push({ leave: n, days: plans.length ? plans[0].days : 0, plan: plans[0] || null });
    }
    return rows;
  }

  /* 입사일 기준 연차 (근로기준법 제60조) */
  function annualLeave(hireIso, asOfIso) {
    if (!hireIso) return null;
    var asOf = asOfIso || '2026-12-17';
    if (parse(hireIso) > parse(asOf)) {
      return { valid: false, message: '입사일이 기준일보다 늦습니다.' };
    }
    var h = parse(hireIso), a = parse(asOf);
    var months = (a.getUTCFullYear() - h.getUTCFullYear()) * 12 + (a.getUTCMonth() - h.getUTCMonth());
    if (a.getUTCDate() < h.getUTCDate()) months -= 1;
    if (months < 0) months = 0;
    var years = Math.floor(months / 12);
    var total, basis;
    if (years >= 1) {
      total = Math.min(25, 15 + Math.floor((years - 1) / 2));
      basis = '1년 이상 근속: 15일 + 2년마다 1일(최대 25일)';
    } else {
      total = Math.min(11, months);
      basis = '1년 미만: 1개월 개근 시 1일(최대 11일)';
    }
    var nextYears = years + 1;
    var nextDate;
    var nd = new Date(Date.UTC(h.getUTCFullYear() + nextYears, h.getUTCMonth(), h.getUTCDate()));
    nextDate = nd.toISOString().slice(0, 10);
    var nextTotal = nextYears >= 1 ? Math.min(25, 15 + Math.floor((nextYears - 1) / 2)) : 15;
    return {
      valid: true,
      months: months,
      years: years,
      total: total,
      basis: basis,
      nextDate: nextDate,
      nextTotal: nextTotal,
      daysToNext: diffDays(asOf, nextDate)
    };
  }

  global.CalcHoliday = {
    pad2: pad2,
    iso: iso,
    parse: parse,
    addDays: addDays,
    dow: dow,
    diffDays: diffDays,
    isOff: isOff,
    isHolidayDate: isHolidayDate,
    holidayInfo: holidayInfo,
    buildYear: buildYear,
    offBlocks: offBlocks,
    stats: stats,
    findPlans: findPlans,
    leaveTable: leaveTable,
    annualLeave: annualLeave,
    fmtK: fmtK,
    fmtFull: fmtFull,
    DOW_NAME: DOW_NAME,
    holidays: HOLIDAYS
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.CalcHoliday;

  /* ---------------- 화면 ---------------- */
  if (typeof document === 'undefined') return;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function won(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  function renderCalendar() {
    var host = $('#year-calendar');
    if (!host) return;
    var year = 2027;
    var blocks = offBlocks(year);
    var html = '';
    for (var m = 1; m <= 12; m++) {
      var days = buildYear(year).filter(function (d) { return d.month === m; });
      var firstDow = days[0].dow;
      var offCount = days.filter(function (d) { return d.off; }).length;
      var monthName = ['일', '월', '화', '수', '목', '금', '토'];
      html += '<div class="month"><h3>' + m + '월 <small>휴무 ' + offCount + '일</small></h3><div class="cal" aria-label="2027년 ' + m + '월 달력">';
      for (var w = 0; w < 7; w++) {
        html += '<div class="dow' + (w === 0 ? ' sun' : w === 6 ? ' sat' : '') + '">' + monthName[w] + '</div>';
      }
      for (var b = 0; b < firstDow; b++) html += '<div class="day empty"></div>';
      for (var i = 0; i < days.length; i++) {
        var d = days[i];
        var cls = 'day';
        if (d.dow === 6) cls += ' sat';
        if (d.dow === 0) cls += ' sun';
        if (d.type === 'holiday') cls += ' holiday';
        if (d.type === 'substitute') cls += ' substitute';
        var label = d.name ? (d.name + (d.forName ? '(' + d.forName + ')' : '')) : (d.off ? '휴무' : '');
        html += '<div class="' + cls + '" title="' + d.iso + ' ' + label + '">' + d.day + '</div>';
      }
      html += '</div><ul class="month-list">';
      var names = days.filter(function (x) { return !!x.name; });
      for (var n = 0; n < names.length; n++) {
        html += '<li><time datetime="' + names[n].iso + '">' + (+names[n].iso.slice(8, 10)) + '일</time><span>' +
          names[n].name + (names[n].forName ? '(' + names[n].forName + ')' : '') + '</span></li>';
      }
      if (!names.length) html += '<li><span>공휴일 없음</span></li>';
      html += '</ul></div>';
    }
    host.innerHTML = html;
  }

  function renderTable() {
    var body = $('#holiday-table');
    if (!body) return;
    var html = '';
    for (var i = 0; i < HOLIDAYS.length; i++) {
      var h = HOLIDAYS[i];
      html += '<tr><td>' + fmtK(h.date) + '</td><td>' + DOW_NAME[dow(h.date)] + '</td><td>' +
        (h.type === 'substitute'
          ? '<span class="badge">' + h.name + '</span> ' + h.forName + ' 대체'
          : h.name) + '</td><td>' + (h.note || '–') + '</td></tr>';
    }
    body.innerHTML = html;
  }

  function renderStats() {
    var host = $('#holiday-stats');
    if (!host) return;
    var s = stats(2027);
    host.innerHTML =
      '<div class="kpi"><b>' + s.namedHolidays + '일</b><span>이름 있는 공휴일</span></div>' +
      '<div class="kpi"><b>' + s.substitutes + '일</b><span>대체공휴일</span></div>' +
      '<div class="kpi"><b>' + s.weekdayHolidays + '일</b><span>평일 공휴일</span></div>' +
      '<div class="kpi"><b>' + s.totalOff + '일</b><span>주 5일제 총 휴일</span></div>' +
      '<div class="kpi"><b>' + s.longWeekends + '번</b><span>3일 이상 연휴</span></div>';
  }

  function renderLeavePlanner(n) {
    var host = $('#leave-result');
    if (!host) return;
    var plans = findPlans(n, 2027, 5);
    var best = plans[0];
    var html = '';
    if (!best) {
      host.innerHTML = '<p class="result-sub">연차 ' + n + '일로는 3일 이상 이어지는 휴가를 만들기 어렵습니다.</p>';
      return;
    }
    html += '<p class="result-label">연차 ' + n + '일 사용 시 최장 연속 휴가</p>';
    html += '<p class="result-amount">' + best.days + '일</p>';
    html += '<p class="result-sub">' + fmtFull(best.start) + ' ~ ' + fmtFull(best.end) +
      (best.leave ? ' · 연차 ' + best.leave + '일 사용' : ' · 연차 없이 가능') + '</p>';
    html += '<div class="table-wrap"><table><caption>추천 조합 (겹치지 않는 순서)</caption><thead><tr><th>휴가 기간</th><th class="num">일수</th><th class="num">연차</th><th>포함된 공휴일</th></tr></thead><tbody>';
    for (var i = 0; i < plans.length; i++) {
      var p = plans[i];
      html += '<tr><td>' + fmtK(p.start) + '(' + DOW_NAME[dow(p.start)] + ') ~ ' + fmtK(p.end) + '(' + DOW_NAME[dow(p.end)] + ')</td>' +
        '<td class="num"><strong>' + p.days + '일</strong></td>' +
        '<td class="num">' + p.leave + '일</td>' +
        '<td>' + (p.names.length ? p.names.join(', ') : '주말') + '</td></tr>';
    }
    html += '</tbody></table></div>';
    host.innerHTML = html;
  }

  function renderLeaveTable() {
    var body = $('#leave-table');
    if (!body) return;
    var rows = leaveTable(2027, 10);
    var html = '';
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      html += '<tr><td class="num">' + r.leave + '일</td><td class="num"><strong>' + (r.days ? r.days + '일' : '–') + '</strong></td><td>' +
        (r.plan ? fmtK(r.plan.start) + ' ~ ' + fmtK(r.plan.end) : '–') + '</td></tr>';
    }
    body.innerHTML = html;
  }

  function renderAnnual() {
    var hire = $('#hire-date').value;
    var asOf = $('#asof-date').value || '2026-12-17';
    var out = $('#annual-result');
    if (!hire) {
      out.innerHTML = '<p class="result-sub">입사일을 입력하면 연차 일수를 계산합니다.</p>';
      return;
    }
    var r = annualLeave(hire, asOf);
    if (!r.valid) {
      out.innerHTML = '<p class="result-sub">' + r.message + '</p>';
      return;
    }
    out.innerHTML =
      '<p class="result-label">' + fmtFull(asOf) + ' 기준 법정 연차</p>' +
      '<p class="result-amount">' + r.total + '일</p>' +
      '<p class="result-sub">근속 ' + r.years + '년 ' + (r.months % 12) + '개월 · ' + r.basis + '</p>' +
      '<div class="kpi-row">' +
      '<div class="kpi"><b>' + r.nextDate + '</b><span>다음 연차 발생일</span></div>' +
      '<div class="kpi"><b>' + r.nextTotal + '일</b><span>그때까지의 연차</span></div>' +
      '<div class="kpi"><b>' + r.daysToNext + '일</b><span>발생일까지 남은 날</span></div>' +
      '</div>' +
      '<p class="note">1년 미만 근속자는 1개월 개근마다 1일(최대 11일)이 발생하고, 입사 1년이 되는 날 15일이 한꺼번에 발생합니다. 회사가 회계연도 기준으로 운영하면 실제 부여일은 달라질 수 있습니다.</p>';
  }

  function init() {
    renderCalendar();
    renderTable();
    renderStats();
    renderLeaveTable();
    renderLeavePlanner(2);

    var range = $('#leave-days');
    if (range) {
      range.addEventListener('input', function () {
        $('#leave-days-out').textContent = range.value;
        renderLeavePlanner(+range.value);
      });
    }
    var hire = $('#hire-date');
    if (hire) {
      hire.addEventListener('input', renderAnnual);
      hire.addEventListener('change', renderAnnual);
      $('#asof-date').addEventListener('change', renderAnnual);
      renderAnnual();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : this);
