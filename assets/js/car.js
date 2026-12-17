/* 자동차 취득세 · 자동차세 · 할부 · 유류비 계산 로직
   근거(2026년 12월 기준)
   - 취득세: 지방세법 제12조 — 비영업용 승용 7%, 경차 4%, 비영업용 승합·화물 5%, 영업용 4%
     · 자동차 취득에는 지방교육세·농어촌특별세가 붙지 않습니다(지방세법 제150조 제1호).
     · 경차 감면: 취득세액 75만원 이하 면제, 초과 시 75만원 공제 (2027.12.31 취득분까지)
     · 전기차 140만원 감면(2026.12.31 취득분까지), 수소차 140만원 감면(2027.12.31 취득분까지)
     · 과세표준 = 부가세를 뺀 공급가액(부가세 포함가 × 10/11)
     · 공채(지역개발채권·도시철도채권)는 세금이 아니지만 등록 때 함께 내는 비용으로 표시
   - 자동차세: 지방세법 제127조 — 비영업용 승용 cc당 1,000cc 이하 80원, 1,600cc 이하 140원, 초과 200원
     · 지방교육세 = 자동차세의 30%
     · 차령 3년 이상부터 매년 5% 경감(최대 50%)
     · 1월 연납 시 남은 기간(2~12월)에 대해 5% 공제 = 연세액 × 334/365 × 5% */
(function (global) {
  'use strict';

  var ACQ = {
    passenger: { rate: 0.07, label: '비영업용 승용 (일반)' },
    compact: { rate: 0.04, label: '경차 (비영업용 승용)' },
    van: { rate: 0.05, label: '비영업용 승합·화물' },
    commercial: { rate: 0.04, label: '영업용' },
    ev: { rate: 0.07, label: '전기차 (승용)' },
    hydrogen: { rate: 0.07, label: '수소차 (승용)' }
  };

  function floor10(n) { return Math.floor(n / 10) * 10; }

  /* 취득세 + 감면 + 공채 */
  function calcAcquisition(opts) {
    opts = opts || {};
    var priceWithVat = Math.max(0, +opts.priceWithVat || 0);
    var type = ACQ[opts.type] ? opts.type : 'passenger';
    var info = ACQ[type];
    var supply = Math.floor(priceWithVat * 10 / 11);
    var tax = floor10(supply * info.rate);

    var discount = 0;
    var discountLabel = '';
    if (type === 'compact') {
      discount = Math.min(750000, tax);
      discountLabel = '경차 취득세 감면(75만원 한도)';
    } else if (type === 'ev') {
      discount = Math.min(1400000, tax);
      discountLabel = '전기차 감면(140만원 한도, 2026.12.31 취득분까지)';
    } else if (type === 'hydrogen') {
      discount = Math.min(1400000, tax);
      discountLabel = '수소차 감면(140만원 한도, 2027.12.31 취득분까지)';
    }
    var payable = Math.max(0, tax - discount);

    var bondRatePct = Math.max(0, +opts.bondRatePct || 0);
    var bondDiscountPct = Math.max(0, Math.min(100, +opts.bondDiscountPct || 0));
    var bondFace = Math.floor(supply * bondRatePct / 100);
    var bondCost = Math.floor(bondFace * bondDiscountPct / 100);

    return {
      type: type,
      typeLabel: info.label,
      rate: info.rate,
      priceWithVat: priceWithVat,
      taxableBase: supply,
      taxBeforeDiscount: tax,
      discount: discount,
      discountLabel: discountLabel,
      taxPayable: payable,
      bondFace: bondFace,
      bondCost: bondCost,
      totalRegistration: payable + bondCost
    };
  }

  /* 자동차세 (비영업용 승용) */
  function calcCarTax(opts) {
    opts = opts || {};
    var cc = Math.max(0, +opts.cc || 0);
    var age = Math.max(0, +opts.ageYears || 0);
    var rate = cc <= 1000 ? 80 : cc <= 1600 ? 140 : 200;
    var base = cc * rate;
    var depRate = age >= 3 ? Math.min(0.5, (age - 2) * 0.05) : 0;
    var carTax = Math.floor(base * (1 - depRate));
    var eduTax = Math.floor(carTax * 0.3);
    var annualTotal = carTax + eduTax;
    /* 1월 연납: 2월~12월분(334일)에 5% 공제 */
    var prepayDeduction = Math.floor(annualTotal * (334 / 365) * 0.05);
    return {
      cc: cc,
      ageYears: age,
      ratePerCc: rate,
      baseTax: base,
      depreciationRate: depRate,
      carTax: carTax,
      educationTax: eduTax,
      annualTotal: annualTotal,
      halfPayment: Math.floor(annualTotal / 2),
      prepayDeduction: prepayDeduction,
      prepayAmount: annualTotal - prepayDeduction,
      prepaySavingRate: annualTotal > 0 ? prepayDeduction / annualTotal : 0
    };
  }

  /* 유류비 */
  function calcFuel(opts) {
    opts = opts || {};
    var monthlyKm = Math.max(0, +opts.monthlyKm || 0);
    var kmPerL = Math.max(0.1, +opts.kmPerL || 1);
    var pricePerL = Math.max(0, +opts.pricePerL || 0);
    var monthly = (monthlyKm / kmPerL) * pricePerL;
    return {
      monthlyKm: monthlyKm,
      kmPerL: kmPerL,
      pricePerL: pricePerL,
      litersMonthly: monthlyKm / kmPerL,
      monthlyCost: Math.round(monthly),
      yearlyCost: Math.round(monthly * 12),
      costPerKm: monthlyKm > 0 ? pricePerL / kmPerL : 0
    };
  }

  global.CalcCar = {
    ACQ: ACQ,
    calcAcquisition: calcAcquisition,
    calcCarTax: calcCarTax,
    calcFuel: calcFuel
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.CalcCar;

  /* ---------------- 화면 ---------------- */
  if (typeof document === 'undefined') return;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var num = function (v) { return Number(String(v).replace(/[^0-9.-]/g, '')) || 0; };
  var won = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  var pct = function (n) { return (Math.round(n * 1000) / 10).toFixed(1) + '%'; };

  function renderAcq() {
    var o = {
      priceWithVat: num($('#acq-price').value.replace(/,/g, '')) * 10000,
      type: $('#acq-type').value,
      bondRatePct: num($('#acq-bond-rate').value),
      bondDiscountPct: num($('#acq-bond-discount').value)
    };
    var out = $('#acq-result');
    if (!o.priceWithVat) {
      out.innerHTML = '<p class="result-sub">차량 가격을 입력하세요.</p>';
      return;
    }
    var r = calcAcquisition(o);
    out.innerHTML =
      '<p class="result-label">납부할 취득세</p>' +
      '<p class="result-amount">' + won(r.taxPayable) + '원</p>' +
      '<p class="result-sub">' + r.typeLabel + ' · 세율 ' + pct(r.rate) + ' · 과세표준(공급가액) ' + won(r.taxableBase) + '원</p>' +
      '<div class="kpi-row">' +
      '<div class="kpi"><b>' + won(r.taxBeforeDiscount) + '원</b><span>감면 전 취득세</span></div>' +
      '<div class="kpi"><b>' + won(r.discount) + '원</b><span>감면' + (r.discountLabel ? ' (' + r.discountLabel + ')' : '') + '</span></div>' +
      '<div class="kpi"><b>' + won(r.bondCost) + '원</b><span>공채 실부담(즉시매도)</span></div>' +
      '<div class="kpi"><b>' + won(r.totalRegistration) + '원</b><span>취득세+공채 합계</span></div>' +
      '</div>' +
      '<div class="table-wrap"><table><caption>등록 비용 계산 과정</caption><tbody>' +
      '<tr><td>차량 가격(부가세 포함)</td><td class="num">' + won(r.priceWithVat) + '원</td></tr>' +
      '<tr><td>과세표준 = 가격 × 10/11</td><td class="num">' + won(r.taxableBase) + '원</td></tr>' +
      '<tr><td>취득세 = 과세표준 × ' + pct(r.rate) + '</td><td class="num">' + won(r.taxBeforeDiscount) + '원</td></tr>' +
      '<tr><td>감면</td><td class="num">-' + won(r.discount) + '원</td></tr>' +
      '<tr><td>공채 매입액(액면, 과세표준의 ' + o.bondRatePct + '%)</td><td class="num">' + won(r.bondFace) + '원</td></tr>' +
      '<tr><td>공채 즉시매도 비용(할인율 ' + o.bondDiscountPct + '%)</td><td class="num">' + won(r.bondCost) + '원</td></tr>' +
      '<tr class="total"><td>실제 부담 합계</td><td class="num">' + won(r.totalRegistration) + '원</td></tr>' +
      '</tbody></table></div>' +
      '<p class="note">자동차 취득에는 <strong>지방교육세와 농어촌특별세가 붙지 않습니다</strong>(지방세법 제150조 제1호). 공채는 지방자치단체 조례에 따라 매입률이 다르고, 즉시매도 할인율은 시장금리에 따라 매일 달라지므로 참고값으로 넣었습니다. 번호판·인지대·등록대행료는 포함하지 않았습니다.</p>';
  }

  function renderCarTax() {
    var o = {
      cc: num($('#tax-cc').value),
      ageYears: num($('#tax-age').value)
    };
    var out = $('#tax-result');
    if (!o.cc) {
      out.innerHTML = '<p class="result-sub">배기량을 입력하세요.</p>';
      return;
    }
    var r = calcCarTax(o);
    out.innerHTML =
      '<p class="result-label">연간 자동차세 (지방교육세 포함)</p>' +
      '<p class="result-amount">' + won(r.annualTotal) + '원</p>' +
      '<p class="result-sub">' + won(r.cc) + 'cc × ' + r.ratePerCc + '원' +
      (r.depreciationRate ? ' × 차령 경감 ' + pct(1 - r.depreciationRate) : '') + '</p>' +
      '<div class="kpi-row">' +
      '<div class="kpi"><b>' + won(r.carTax) + '원</b><span>자동차세 본세</span></div>' +
      '<div class="kpi"><b>' + won(r.educationTax) + '원</b><span>지방교육세(30%)</span></div>' +
      '<div class="kpi"><b>' + won(r.halfPayment) + '원</b><span>6월·12월 각각</span></div>' +
      '<div class="kpi"><b>' + won(r.prepayAmount) + '원</b><span>1월 연납 시(' + won(r.prepayDeduction) + '원 공제)</span></div>' +
      '</div>' +
      '<p class="note">1월에 한 번에 내면 2월~12월분에 5%가 공제되어 연세액의 약 ' + pct(r.prepaySavingRate) + '를 아낄 수 있습니다. 신청은 위택스·스마트위택스에서 하며 자동이체는 되지 않습니다.</p>';
  }

  function renderFuel() {
    var o = {
      monthlyKm: num($('#fuel-km').value),
      kmPerL: num($('#fuel-eff').value),
      pricePerL: num($('#fuel-price').value)
    };
    var out = $('#fuel-result');
    if (!o.monthlyKm || !o.kmPerL) {
      out.innerHTML = '<p class="result-sub">월 주행거리와 연비를 입력하세요.</p>';
      return;
    }
    var r = calcFuel(o);
    out.innerHTML =
      '<p class="result-label">월 유류비</p>' +
      '<p class="result-amount">' + won(r.monthlyCost) + '원</p>' +
      '<p class="result-sub">월 ' + (Math.round(r.litersMonthly * 10) / 10) + 'L · 연 ' + won(r.yearlyCost) + '원</p>' +
      '<div class="kpi-row">' +
      '<div class="kpi"><b>' + won(r.costPerKm) + '원</b><span>1km당 연료비</span></div>' +
      '<div class="kpi"><b>' + won(r.yearlyCost) + '원</b><span>연간 유류비</span></div>' +
      '</div>';
  }

  function renderInstallment() {
    if (!global.CalcSalary) return;
    var principal = num($('#ins-price').value.replace(/,/g, '')) * 10000;
    var down = num($('#ins-down').value.replace(/,/g, '')) * 10000;
    var months = num($('#ins-months').value);
    var rate = num($('#ins-rate').value);
    var out = $('#ins-result');
    if (!principal || !months) {
      out.innerHTML = '<p class="result-sub">차량 가격과 할부 기간을 입력하세요.</p>';
      return;
    }
    var loanAmount = Math.max(0, principal - down);
    var r = global.CalcSalary.calcLoan({ principal: loanAmount, months: months, annualRate: rate, method: 'equalPayment' });
    out.innerHTML =
      '<p class="result-label">월 할부금 (원리금균등)</p>' +
      '<p class="result-amount">' + won(r.monthlyPayment) + '원</p>' +
      '<p class="result-sub">할부원금 ' + won(loanAmount) + '원 · 총 이자 ' + won(r.totalInterest) + '원 · 총 납입 ' + won(r.totalPayment) + '원</p>' +
      '<p class="note">선수금(다운페이)을 뺀 금액에 대해 금리를 적용했습니다. 실제 할부는 카드사·캐피탈의 수수료와 취급 비용이 더해질 수 있습니다.</p>';
  }

  function init() {
    if ($('#acq-form')) {
      $('#acq-form').addEventListener('submit', function (e) { e.preventDefault(); renderAcq(); });
      ['#acq-price', '#acq-type', '#acq-bond-rate', '#acq-bond-discount'].forEach(function (s) {
        var el = $(s); if (el) el.addEventListener('change', renderAcq);
      });
      renderAcq();
    }
    if ($('#tax-form')) {
      $('#tax-form').addEventListener('submit', function (e) { e.preventDefault(); renderCarTax(); });
      ['#tax-cc', '#tax-age'].forEach(function (s) {
        var el = $(s); if (el) el.addEventListener('change', renderCarTax);
      });
      renderCarTax();
    }
    if ($('#fuel-form')) {
      $('#fuel-form').addEventListener('submit', function (e) { e.preventDefault(); renderFuel(); });
      ['#fuel-km', '#fuel-eff', '#fuel-price'].forEach(function (s) {
        var el = $(s); if (el) el.addEventListener('change', renderFuel);
      });
      renderFuel();
    }
    if ($('#ins-form')) {
      $('#ins-form').addEventListener('submit', function (e) { e.preventDefault(); renderInstallment(); });
      ['#ins-price', '#ins-down', '#ins-months', '#ins-rate'].forEach(function (s) {
        var el = $(s); if (el) el.addEventListener('change', renderInstallment);
      });
      renderInstallment();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : this);
