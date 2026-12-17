/* 연봉 실수령액 · 예적금 이자 · 대출 상환 계산 로직
   기준: 2026~2027년 4대보험 요율과 소득세법(근로소득공제·기본세율·근로소득세액공제)
   - 2026년: 국민연금 9.5%(근로자 4.75%), 건강보험 7.19%(3.595%), 장기요양 = 건강보험료의 13.14%, 고용보험 0.9%
   - 2027년: 국민연금 10.0%(근로자 5.0%), 건강보험 7.19%(3.595% 동결), 장기요양 = 건강보험료의 13.90%, 고용보험 0.9%
   - 국민연금 기준소득월액 하한 41만원 / 상한 659만원 (2026.7.1~2027.6.30 적용분)
   - 결과는 근사치입니다. 회사·원천징수 방식에 따라 실제 금액과 차이가 있습니다. */
(function (global) {
  'use strict';

  var RATES = {
    2026: {
      label: '2026년',
      pensionEmployee: 0.0475,
      healthEmployee: 0.03595,
      ltcOfHealth: 0.1314,
      employEmployee: 0.009,
      pensionMin: 410000,
      pensionMax: 6590000
    },
    2027: {
      label: '2027년',
      pensionEmployee: 0.05,
      healthEmployee: 0.03595,
      ltcOfHealth: 0.1390,
      employEmployee: 0.009,
      pensionMin: 410000,
      pensionMax: 6590000
    }
  };

  var TAX_BRACKETS = [
    { upTo: 14000000, rate: 0.06, progressive: 0 },
    { upTo: 50000000, rate: 0.15, progressive: 1260000 },
    { upTo: 88000000, rate: 0.24, progressive: 5760000 },
    { upTo: 150000000, rate: 0.35, progressive: 15440000 },
    { upTo: 300000000, rate: 0.38, progressive: 19940000 },
    { upTo: 500000000, rate: 0.40, progressive: 25940000 },
    { upTo: 1000000000, rate: 0.42, progressive: 35940000 },
    { upTo: Infinity, rate: 0.45, progressive: 65940000 }
  ];

  function floorWon(n) { return Math.floor(n); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round10(n) { return Math.round(n / 10) * 10; }

  /* 근로소득공제 (소득세법 제47조, 한도 2,000만원) */
  function earnedIncomeDeduction(gross) {
    var d;
    if (gross <= 5000000) d = gross * 0.70;
    else if (gross <= 15000000) d = 3500000 + (gross - 5000000) * 0.40;
    else if (gross <= 45000000) d = 7500000 + (gross - 15000000) * 0.15;
    else if (gross <= 100000000) d = 12000000 + (gross - 45000000) * 0.05;
    else d = 14750000 + (gross - 100000000) * 0.02;
    return Math.min(d, 20000000);
  }

  /* 산출세액 (소득세법 제55조) */
  function incomeTaxByBracket(taxBase) {
    if (taxBase <= 0) return 0;
    for (var i = 0; i < TAX_BRACKETS.length; i++) {
      var b = TAX_BRACKETS[i];
      if (taxBase <= b.upTo) return Math.max(0, Math.floor(taxBase * b.rate - b.progressive));
    }
    return 0;
  }

  /* 근로소득세액공제 (소득세법 제59조) */
  function wageIncomeTaxCredit(calculatedTax, gross) {
    var credit;
    if (calculatedTax <= 1300000) credit = calculatedTax * 0.55;
    else credit = 715000 + (calculatedTax - 1300000) * 0.30;

    var limit;
    if (gross <= 33000000) limit = 740000;
    else if (gross <= 70000000) limit = Math.max(660000, 740000 - (gross - 33000000) * 0.008);
    else if (gross <= 120000000) limit = Math.max(500000, 660000 - (gross - 70000000) * 0.5);
    else limit = Math.max(200000, 500000 - (gross - 120000000) * 0.5);

    return Math.min(Math.floor(credit), Math.floor(limit));
  }

  /* 자녀세액공제 (소득세법 제59조의2) */
  function childTaxCredit(children) {
    if (!children || children <= 0) return 0;
    if (children === 1) return 250000;
    if (children === 2) return 550000;
    return 550000 + (children - 2) * 400000;
  }

  /* 연봉 실수령액 */
  function calcNetSalary(opts) {
    opts = opts || {};
    var year = RATES[opts.year] ? +opts.year : 2027;
    var r = RATES[year];
    var annualSalary = Math.max(0, +opts.annualSalary || 0);
    var nontaxMonthly = Math.max(0, Math.min(+opts.nontaxMonthly || 0, annualSalary / 12));
    var dependents = Math.max(0, +opts.dependents || 0); /* 본인 제외 부양가족 수 */
    var children = Math.max(0, +opts.children || 0);
    var useStandard = opts.useStandardCredit !== false;

    var monthlyGross = annualSalary / 12;
    var monthlyTaxable = monthlyGross - nontaxMonthly;

    var pensionBase = clamp(monthlyTaxable, r.pensionMin, r.pensionMax);
    var pension = floorWon(pensionBase * r.pensionEmployee);
    var health = floorWon(monthlyTaxable * r.healthEmployee);
    var ltc = floorWon(health * r.ltcOfHealth);
    var employ = floorWon(monthlyTaxable * r.employEmployee);

    var grossAnnual = monthlyTaxable * 12; /* 총급여 */
    var earnedDed = earnedIncomeDeduction(grossAnnual);
    var basicDed = (1 + dependents) * 1500000;
    var insuranceDed = (pension + health + ltc + employ) * 12;
    var taxBase = Math.max(0, Math.floor(grossAnnual - earnedDed - basicDed - insuranceDed));
    var calculatedTax = incomeTaxByBracket(taxBase);
    var wageCredit = wageIncomeTaxCredit(calculatedTax, grossAnnual);
    var childCredit = childTaxCredit(children);
    var standardCredit = useStandard ? 130000 : 0;
    var decidedTax = Math.max(0, calculatedTax - wageCredit - childCredit - standardCredit);

    var monthlyIncomeTax = round10(decidedTax / 12);
    var monthlyLocalTax = round10(monthlyIncomeTax * 0.1);
    var totalDeduction = pension + health + ltc + employ + monthlyIncomeTax + monthlyLocalTax;
    var netMonthly = monthlyGross - totalDeduction;

    return {
      year: year,
      rates: r,
      monthlyGross: Math.round(monthlyGross),
      annualSalary: annualSalary,
      nontaxMonthly: nontaxMonthly,
      pension: pension,
      health: health,
      ltc: ltc,
      employ: employ,
      incomeTax: monthlyIncomeTax,
      localTax: monthlyLocalTax,
      totalDeduction: Math.round(totalDeduction),
      netMonthly: Math.round(netMonthly),
      netAnnual: Math.round(netMonthly * 12),
      grossAnnual: Math.round(grossAnnual),
      taxBase: taxBase,
      calculatedTax: calculatedTax,
      wageCredit: wageCredit,
      childCredit: childCredit,
      standardCredit: standardCredit,
      decidedTax: decidedTax,
      deductionRate: monthlyGross > 0 ? totalDeduction / monthlyGross : 0,
      netRate: monthlyGross > 0 ? netMonthly / monthlyGross : 0
    };
  }

  /* 예·적금 이자 */
  function calcDeposit(opts) {
    opts = opts || {};
    var principal = Math.max(0, +opts.principal || 0);
    var months = Math.max(0, +opts.months || 0);
    var rate = Math.max(0, +opts.annualRate || 0) / 100;
    var compound = opts.compound === 'monthly' ? 'monthly' : 'simple';
    var taxMode = opts.tax || 'general';
    var taxRate = taxMode === 'none' ? 0 : taxMode === 'low' ? 0.095 : 0.154;

    var interest;
    if (months === 0) interest = 0;
    else if (compound === 'monthly') {
      interest = principal * (Math.pow(1 + rate / 12, months) - 1);
    } else {
      interest = principal * rate * (months / 12);
    }
    var tax = interest * taxRate;
    var netInterest = interest - tax;
    return {
      principal: principal,
      months: months,
      annualRate: +opts.annualRate || 0,
      compound: compound,
      taxMode: taxMode,
      taxRate: taxRate,
      grossInterest: Math.round(interest),
      tax: Math.round(tax),
      netInterest: Math.round(netInterest),
      total: Math.round(principal + netInterest),
      effectiveRate: principal > 0 && months > 0 ? (netInterest / principal) * (12 / months) * 100 : 0
    };
  }

  /* 대출 상환 */
  function calcLoan(opts) {
    opts = opts || {};
    var principal = Math.max(0, +opts.principal || 0);
    var months = Math.max(1, Math.round(+opts.months || 1));
    var annualRate = Math.max(0, +opts.annualRate || 0);
    var monthlyRate = annualRate / 100 / 12;
    var method = opts.method || 'equalPayment';

    var totalInterest = 0;
    var firstPayment = 0;
    var lastPayment = 0;
    var monthlyFirst = 0;

    if (method === 'bullet') {
      firstPayment = principal * monthlyRate;
      if (principal > 0 && months === 1) firstPayment = principal * monthlyRate;
      lastPayment = principal * monthlyRate + principal;
      totalInterest = principal * monthlyRate * months;
      monthlyFirst = firstPayment;
    } else if (method === 'equalPrincipal') {
      var pPart = principal / months;
      firstPayment = pPart + principal * monthlyRate;
      lastPayment = pPart + pPart * monthlyRate;
      totalInterest = principal * monthlyRate * (months + 1) / 2;
      monthlyFirst = firstPayment;
    } else {
      if (monthlyRate === 0) {
        firstPayment = principal / months;
        lastPayment = firstPayment;
        totalInterest = 0;
      } else {
        var pay = principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
        firstPayment = pay;
        lastPayment = pay;
        totalInterest = pay * months - principal;
      }
      monthlyFirst = firstPayment;
    }

    return {
      principal: principal,
      months: months,
      annualRate: annualRate,
      method: method,
      monthlyPayment: Math.round(monthlyFirst),
      firstPayment: Math.round(firstPayment),
      lastPayment: Math.round(lastPayment),
      totalInterest: Math.round(totalInterest),
      totalPayment: Math.round(principal + totalInterest)
    };
  }

  /* 상환 스케줄 (첫 n개월 또는 전체) */
  function loanSchedule(opts, limit) {
    opts = opts || {};
    var principal = Math.max(0, +opts.principal || 0);
    var months = Math.max(1, Math.round(+opts.months || 1));
    var monthlyRate = Math.max(0, +opts.annualRate || 0) / 100 / 12;
    var method = opts.method || 'equalPayment';
    var rows = [];
    var balance = principal;
    var pay = 0;
    if (method === 'equalPayment') {
      pay = monthlyRate === 0 ? principal / months : principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
    }
    var pPart = principal / months;
    var n = limit ? Math.min(limit, months) : months;
    for (var m = 1; m <= n; m++) {
      var interest = balance * monthlyRate;
      var principalPart, payment;
      if (method === 'bullet') {
        principalPart = m === months ? balance : 0;
        payment = interest + principalPart;
      } else if (method === 'equalPrincipal') {
        principalPart = pPart;
        payment = principalPart + interest;
      } else {
        payment = pay;
        principalPart = payment - interest;
      }
      balance = Math.max(0, balance - principalPart);
      rows.push({
        month: m,
        payment: Math.round(payment),
        principal: Math.round(principalPart),
        interest: Math.round(interest),
        balance: Math.round(balance)
      });
    }
    return rows;
  }

  global.CalcSalary = {
    RATES: RATES,
    TAX_BRACKETS: TAX_BRACKETS,
    earnedIncomeDeduction: earnedIncomeDeduction,
    incomeTaxByBracket: incomeTaxByBracket,
    wageIncomeTaxCredit: wageIncomeTaxCredit,
    childTaxCredit: childTaxCredit,
    calcNetSalary: calcNetSalary,
    calcDeposit: calcDeposit,
    calcLoan: calcLoan,
    loanSchedule: loanSchedule
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.CalcSalary;

  /* ---------------- 화면 ---------------- */
  if (typeof document === 'undefined') return;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var num = function (v) { return Number(String(v).replace(/[^0-9.-]/g, '')) || 0; };
  var won = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  var pct = function (n) { return (Math.round(n * 1000) / 10).toFixed(1) + '%'; };

  function readSalary() {
    return {
      annualSalary: num($('#salary-annual').value.replace(/,/g, '')) * 10000,
      year: $('#salary-year').value,
      dependents: num($('#salary-dependents').value),
      children: num($('#salary-children').value),
      nontaxMonthly: num($('#salary-nontax').value.replace(/,/g, '')) * 10000,
      useStandardCredit: $('#salary-standard').checked
    };
  }

  function renderSalary() {
    var o = readSalary();
    var out = $('#salary-result');
    if (!o.annualSalary) {
      out.innerHTML = '<p class="result-sub">연봉을 입력하면 월 실수령액을 계산합니다.</p>';
      return;
    }
    var r = calcNetSalary(o);
    out.innerHTML =
      '<p class="result-label">월 실수령액 (' + r.rates.label + ' 기준)</p>' +
      '<p class="result-amount">' + won(r.netMonthly) + '원</p>' +
      '<p class="result-sub">연 실수령 약 ' + won(r.netAnnual) + '원 · 공제율 ' + pct(r.deductionRate) + '</p>' +
      '<div class="kpi-row">' +
      '<div class="kpi"><b>' + won(r.monthlyGross) + '원</b><span>월 세전 급여</span></div>' +
      '<div class="kpi"><b>' + won(r.totalDeduction) + '원</b><span>월 공제 합계</span></div>' +
      '<div class="kpi"><b>' + won(r.decidedTax) + '원</b><span>연 소득세(결정세액)</span></div>' +
      '</div>' +
      '<div class="table-wrap"><table><caption>월 급여명세서 기준 공제 내역</caption>' +
      '<thead><tr><th>항목</th><th class="num">금액(원)</th><th class="num">비율</th></tr></thead><tbody>' +
      '<tr><td>세전 급여</td><td class="num">' + won(r.monthlyGross) + '</td><td class="num">100.0%</td></tr>' +
      '<tr><td>국민연금 (근로자 ' + (r.rates.pensionEmployee * 100).toFixed(2) + '%)</td><td class="num">-' + won(r.pension) + '</td><td class="num">' + pct(r.pension / r.monthlyGross) + '</td></tr>' +
      '<tr><td>건강보험 (근로자 ' + (r.rates.healthEmployee * 100).toFixed(3) + '%)</td><td class="num">-' + won(r.health) + '</td><td class="num">' + pct(r.health / r.monthlyGross) + '</td></tr>' +
      '<tr><td>장기요양보험 (건강보험료의 ' + (r.rates.ltcOfHealth * 100).toFixed(2) + '%)</td><td class="num">-' + won(r.ltc) + '</td><td class="num">' + pct(r.ltc / r.monthlyGross) + '</td></tr>' +
      '<tr><td>고용보험 (0.9%)</td><td class="num">-' + won(r.employ) + '</td><td class="num">' + pct(r.employ / r.monthlyGross) + '</td></tr>' +
      '<tr><td>소득세 (연말정산 기준 월 환산)</td><td class="num">-' + won(r.incomeTax) + '</td><td class="num">' + pct(r.incomeTax / r.monthlyGross) + '</td></tr>' +
      '<tr><td>지방소득세 (소득세의 10%)</td><td class="num">-' + won(r.localTax) + '</td><td class="num">' + pct(r.localTax / r.monthlyGross) + '</td></tr>' +
      '<tr class="total"><td>실수령액</td><td class="num">' + won(r.netMonthly) + '</td><td class="num">' + pct(r.netRate) + '</td></tr>' +
      '</tbody></table></div>' +
      '<p class="note">계산 과정: 총급여 ' + won(r.grossAnnual) + '원 → 근로소득공제·기본공제(' + (1 + o.dependents) + '명)·보험료공제 적용 → 과세표준 ' + won(r.taxBase) +
      '원 → 산출세액 ' + won(r.calculatedTax) + '원 → 근로소득세액공제 ' + won(r.wageCredit) + '원' +
      (r.childCredit ? ' · 자녀세액공제 ' + won(r.childCredit) + '원' : '') +
      (r.standardCredit ? ' · 표준세액공제 ' + won(r.standardCredit) + '원' : '') +
      ' → 결정세액 ' + won(r.decidedTax) + '원.</p>';
  }

  function renderDeposit() {
    var o = {
      principal: num($('#dep-principal').value.replace(/,/g, '')) * 10000,
      months: num($('#dep-months').value),
      annualRate: num($('#dep-rate').value),
      compound: $('#dep-compound').value,
      tax: $('#dep-tax').value
    };
    var out = $('#dep-result');
    if (!o.principal || !o.months) {
      out.innerHTML = '<p class="result-sub">원금과 기간을 입력하세요.</p>';
      return;
    }
    var r = calcDeposit(o);
    out.innerHTML =
      '<p class="result-label">세후 만기 수령액</p>' +
      '<p class="result-amount">' + won(r.total) + '원</p>' +
      '<p class="result-sub">세전 이자 ' + won(r.grossInterest) + '원 · 세금 ' + won(r.tax) + '원</p>' +
      '<div class="kpi-row">' +
      '<div class="kpi"><b>' + won(r.netInterest) + '원</b><span>세후 이자</span></div>' +
      '<div class="kpi"><b>' + (Math.round(r.effectiveRate * 100) / 100).toFixed(2) + '%</b><span>세후 연 환산 수익률</span></div>' +
      '<div class="kpi"><b>' + (r.compound === 'monthly' ? '월복리' : '단리') + '</b><span>이자 방식</span></div>' +
      '</div>';
  }

  function readLoan() {
    return {
      principal: num($('#loan-principal').value.replace(/,/g, '')) * 10000,
      months: num($('#loan-months').value),
      annualRate: num($('#loan-rate').value),
      method: $('#loan-method').value
    };
  }

  function renderLoan() {
    var o = readLoan();
    var out = $('#loan-result');
    if (!o.principal || !o.months) {
      out.innerHTML = '<p class="result-sub">대출 금액과 기간을 입력하세요.</p>';
      return;
    }
    var r = calcLoan(o);
    var label = o.method === 'equalPayment' ? '월 납입액(원리금균등)' :
      o.method === 'equalPrincipal' ? '첫 달 납입액(원금균등)' : '월 이자(만기일시)';
    out.innerHTML =
      '<p class="result-label">' + label + '</p>' +
      '<p class="result-amount">' + won(r.monthlyPayment) + '원</p>' +
      '<p class="result-sub">총 이자 ' + won(r.totalInterest) + '원 · 총 상환액 ' + won(r.totalPayment) + '원</p>' +
      '<div class="kpi-row">' +
      '<div class="kpi"><b>' + won(r.firstPayment) + '원</b><span>첫 달 납입</span></div>' +
      '<div class="kpi"><b>' + won(r.lastPayment) + '원</b><span>마지막 달 납입</span></div>' +
      '<div class="kpi"><b>' + pct(r.totalInterest / r.principal) + '</b><span>총 이자 / 원금</span></div>' +
      '</div>';

    var rows = loanSchedule(o, 12);
    var html = '<div class="table-wrap"><table><caption>상환 스케줄 (첫 12개월)</caption><thead><tr>' +
      '<th class="num">회차</th><th class="num">납입액</th><th class="num">원금</th><th class="num">이자</th><th class="num">잔액</th>' +
      '</tr></thead><tbody>';
    for (var i = 0; i < rows.length; i++) {
      html += '<tr><td class="num">' + rows[i].month + '</td><td class="num">' + won(rows[i].payment) +
        '</td><td class="num">' + won(rows[i].principal) + '</td><td class="num">' + won(rows[i].interest) +
        '</td><td class="num">' + won(rows[i].balance) + '</td></tr>';
    }
    html += '</tbody></table></div>';
    out.insertAdjacentHTML('beforeend', html);
  }

  function init() {
    var form = $('#salary-form');
    if (form) {
      form.addEventListener('submit', function (e) { e.preventDefault(); renderSalary(); });
      ['#salary-annual', '#salary-year', '#salary-dependents', '#salary-children', '#salary-nontax', '#salary-standard']
        .forEach(function (sel) {
          var el = $(sel);
          if (el) el.addEventListener('change', renderSalary);
        });
      renderSalary();
    }
    if ($('#dep-form')) {
      $('#dep-form').addEventListener('submit', function (e) { e.preventDefault(); renderDeposit(); });
      ['#dep-principal', '#dep-months', '#dep-rate', '#dep-compound', '#dep-tax'].forEach(function (sel) {
        var el = $(sel);
        if (el) el.addEventListener('change', renderDeposit);
      });
      renderDeposit();
    }
    if ($('#loan-form')) {
      $('#loan-form').addEventListener('submit', function (e) { e.preventDefault(); renderLoan(); });
      ['#loan-principal', '#loan-months', '#loan-rate', '#loan-method'].forEach(function (sel) {
        var el = $(sel);
        if (el) el.addEventListener('change', renderLoan);
      });
      renderLoan();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : this);
