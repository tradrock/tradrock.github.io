/* 실손보험 자기부담금(1~5세대) · 연말정산 의료비 세액공제 계산 로직
   근거
   - 실손: 금융위원회·금융감독원 보도자료(2021.6.29., 2025.4.1., 2026.5.6.) 및 실손의료보험 표준약관
     · 1세대(~2009.9): 손해보험사 자기부담 0%(생명보험사 20%), 통원 1회 정액 5,000원 공제
     · 2세대(2009.10~2017.3): 10% 또는 20%, 통원은 병원 규모별 정액(의원 1만·병원/종합 1.5만·상급 2만) 공제
     · 3세대(2017.4~2021.6): 급여 10% 또는 20%, 비급여 20%, 통원 max(비율, 정액)
     · 4세대(2021.7~2026.5.5): 급여 20%, 비급여 30%, 통원 급여 최소 1만/2만, 비급여 최소 3만
     · 5세대(2026.5.6~): 급여 20%, 중증 비급여 30%(최소 3만), 비중증 비급여 50%(최소 5만)
   - 의료비 세액공제: 소득세법 제59조의4 — 총급여의 3% 초과분, 일반 15%·난임 30%·미숙아/선천성이상아 20%
     · 안경·콘택트렌즈 1인당 50만원, 산후조리원 200만원 한도 */
(function (global) {
  'use strict';

  var GEN = {
    g1: {
      label: '1세대 (2009년 9월 이전)',
      coveredRate: 0,
      uncoveredRate: 0,
      minOutpatient: 5000,
      minOutpatientTertiary: 5000,
      note: '손해보험사 기준. 생명보험사 상품은 20% 자기부담이 있습니다.'
    },
    g2a: {
      label: '2세대 선택형Ⅰ (10%, 2009.10~2015.8)',
      coveredRate: 0.10,
      uncoveredRate: 0.10,
      minOutpatient: 10000,
      minOutpatientTertiary: 20000,
      fixedOutpatient: true,
      note: '통원은 비율 없이 병원 규모별 정액만 공제합니다.'
    },
    g2b: {
      label: '2세대 표준형 (20%, 2013.1~2017.3)',
      coveredRate: 0.20,
      uncoveredRate: 0.20,
      minOutpatient: 10000,
      minOutpatientTertiary: 20000,
      note: '통원은 비율과 정액 중 큰 금액을 공제합니다.'
    },
    g2c: {
      label: '2세대 선택형Ⅱ (급여 10%·비급여 20%)',
      coveredRate: 0.10,
      uncoveredRate: 0.20,
      minOutpatient: 10000,
      minOutpatientTertiary: 20000
    },
    g3a: {
      label: '3세대 표준형 (급여·비급여 20%, 2017.4~2021.6)',
      coveredRate: 0.20,
      uncoveredRate: 0.20,
      minOutpatient: 10000,
      minOutpatientTertiary: 20000,
      note: '도수·주사·MRI 3대 비급여 특약은 30%·2만원 중 큰 금액을 공제합니다.'
    },
    g3b: {
      label: '3세대 선택형Ⅱ (급여 10%·비급여 20%)',
      coveredRate: 0.10,
      uncoveredRate: 0.20,
      minOutpatient: 10000,
      minOutpatientTertiary: 20000
    },
    g4: {
      label: '4세대 (급여 20%·비급여 30%, 2021.7~2026.5.5)',
      coveredRate: 0.20,
      uncoveredRate: 0.30,
      minOutpatient: 10000,
      minOutpatientTertiary: 20000,
      minUncoveredOutpatient: 30000
    },
    g5: {
      label: '5세대 (2026.5.6 이후, 급여 20%·중증 30%·비중증 50%)',
      coveredRate: 0.20,
      uncoveredRate: 0.30,
      minOutpatient: 10000,
      minOutpatientTertiary: 20000,
      minUncoveredOutpatient: 30000,
      note: '중증 비급여는 산정특례 대상 질환(암·뇌혈관·심장·희귀난치 등) 치료비입니다. 그 밖의 비급여는 50%·5만원 중 큰 금액을 공제합니다.'
    }
  };

  /* 실손보험 자기부담금 */
  function calcSilson(opts) {
    opts = opts || {};
    var gen = GEN[opts.generation] ? opts.generation : 'g4';
    var g = GEN[gen];
    var kind = opts.kind === 'inpatient' ? 'inpatient' : 'outpatient';
    var level = opts.hospitalLevel === 'tertiary' ? 'tertiary' : opts.hospitalLevel === 'hospital' ? 'hospital' : 'clinic';
    var covered = Math.max(0, +opts.coveredAmount || 0);
    var uncovered = Math.max(0, +opts.uncoveredAmount || 0);
    var severe = !!opts.severeUncovered;
    var ghRate = Math.max(0, Math.min(100, +opts.ghRate || 0)) / 100; /* 5세대 급여 통원용 건강보험 본인부담률 */

    var minFixed = level === 'tertiary' ? g.minOutpatientTertiary : g.minOutpatient;
    var uncoveredRate = g.uncoveredRate;
    if (gen === 'g5' && !severe) uncoveredRate = 0.50;
    var uncoveredMin = g.minUncoveredOutpatient ? (gen === 'g5' && !severe ? 50000 : g.minUncoveredOutpatient) : 0;

    var coveredCopay, uncoveredCopay;

    if (kind === 'inpatient') {
      coveredCopay = covered * g.coveredRate;
      uncoveredCopay = uncovered * uncoveredRate;
    } else {
      if (g.fixedOutpatient) {
        coveredCopay = Math.min(covered, Math.max(minFixed, 0));
        uncoveredCopay = Math.min(uncovered, Math.max(minFixed, 0));
      } else {
        var ghPart = gen === 'g5' ? covered * ghRate : 0;
        coveredCopay = Math.max(Math.max(covered * g.coveredRate, ghPart), covered > 0 ? minFixed : 0);
        uncoveredCopay = Math.max(uncovered * uncoveredRate, uncovered > 0 ? uncoveredMin : 0);
      }
      coveredCopay = Math.min(coveredCopay, covered);
      uncoveredCopay = Math.min(uncoveredCopay, uncovered);
    }

    var total = covered + uncovered;
    var copay = coveredCopay + uncoveredCopay;
    var payout = Math.max(0, total - copay);
    return {
      generation: gen,
      label: g.label,
      kind: kind,
      hospitalLevel: level,
      coveredRate: g.coveredRate,
      uncoveredRate: uncoveredRate,
      coveredAmount: covered,
      uncoveredAmount: uncovered,
      ghRate: ghRate,
      coveredCopay: Math.round(coveredCopay),
      uncoveredCopay: Math.round(uncoveredCopay),
      copay: Math.round(copay),
      payout: Math.round(payout),
      payoutRate: total > 0 ? payout / total : 0,
      note: g.note || ''
    };
  }

  /* 연말정산 의료비 세액공제 */
  function calcMedicalCredit(opts) {
    opts = opts || {};
    var gross = Math.max(0, +opts.grossSalary || 0);
    var general = Math.max(0, +opts.generalMedical || 0);
    var infertility = Math.max(0, +opts.infertility || 0);
    var premature = Math.max(0, +opts.premature || 0);
    var glasses = Math.min(Math.max(0, +opts.glasses || 0), 500000);
    var postpartum = Math.min(Math.max(0, +opts.postpartum || 0), 2000000);

    var total = general + infertility + premature + glasses + postpartum;
    var threshold = gross * 0.03;
    var eligible = Math.max(0, total - threshold);

    /* 공제율이 높은 항목부터 배분 */
    var left = eligible;
    var incPart = Math.min(infertility, left); left -= incPart;
    var prePart = Math.min(premature, left); left -= prePart;
    var postPart = Math.min(postpartum, left); left -= postPart;
    var glassPart = Math.min(glasses, left); left -= glassPart;
    var genPart = left;

    var credit = incPart * 0.30 + prePart * 0.20 + (postPart + glassPart + genPart) * 0.15;

    return {
      grossSalary: gross,
      totalMedical: total,
      threshold: Math.round(threshold),
      eligible: Math.round(eligible),
      generalPart: Math.round(genPart),
      infertilityPart: Math.round(incPart),
      prematurePart: Math.round(prePart),
      glassesPart: Math.round(glassPart),
      postpartumPart: Math.round(postPart),
      credit: Math.round(credit),
      creditRate: total > 0 ? credit / total : 0
    };
  }

  global.CalcMedical = {
    GEN: GEN,
    calcSilson: calcSilson,
    calcMedicalCredit: calcMedicalCredit
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.CalcMedical;

  /* ---------------- 화면 ---------------- */
  if (typeof document === 'undefined') return;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var num = function (v) { return Number(String(v).replace(/[^0-9.-]/g, '')) || 0; };
  var won = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  var pct = function (n) { return (Math.round(n * 1000) / 10).toFixed(1) + '%'; };

  function renderSilson() {
    var o = {
      generation: $('#sil-gen').value,
      kind: $('#sil-kind').value,
      hospitalLevel: $('#sil-level').value,
      ghRate: num($('#sil-gh-rate').value),
      coveredAmount: num($('#sil-covered').value.replace(/,/g, '')) * 10000,
      uncoveredAmount: num($('#sil-uncovered').value.replace(/,/g, '')) * 10000,
      severeUncovered: $('#sil-severe') ? $('#sil-severe').checked : false
    };
    var out = $('#sil-result');
    var r = calcSilson(o);
    out.innerHTML =
      '<p class="result-label">내가 내는 자기부담금</p>' +
      '<p class="result-amount">' + won(r.copay) + '원</p>' +
      '<p class="result-sub">예상 보험금 ' + won(r.payout) + '원 · 보장률 ' + pct(r.payoutRate) + '</p>' +
      '<div class="table-wrap"><table><caption>' + r.label + ' · ' + (r.kind === 'inpatient' ? '입원' : '통원') + '</caption>' +
      '<thead><tr><th>구분</th><th class="num">낸 의료비</th><th class="num">자기부담률</th><th class="num">자기부담금</th></tr></thead><tbody>' +
      '<tr><td>급여</td><td class="num">' + won(r.coveredAmount) + '</td><td class="num">' +
        pct(r.coveredAmount > 0 ? r.coveredCopay / r.coveredAmount : r.coveredRate) + '</td><td class="num">' + won(r.coveredCopay) + '</td></tr>' +
      '<tr><td>비급여</td><td class="num">' + won(r.uncoveredAmount) + '</td><td class="num">' +
        pct(r.uncoveredAmount > 0 ? r.uncoveredCopay / r.uncoveredAmount : r.uncoveredRate) + '</td><td class="num">' + won(r.uncoveredCopay) + '</td></tr>' +
      '<tr class="total"><td>합계</td><td class="num">' + won(r.coveredAmount + r.uncoveredAmount) + '</td><td class="num">' + pct(r.coveredAmount + r.uncoveredAmount > 0 ? r.copay / (r.coveredAmount + r.uncoveredAmount) : 0) + '</td><td class="num">' + won(r.copay) + '</td></tr>' +
      '</tbody></table></div>' +
      (r.note ? '<p class="note">' + r.note + '</p>' : '') +
      (r.generation === 'g5' && r.kind === 'outpatient' ? '<p class="note">5세대 급여 통원은 20%·건강보험 본인부담률·최소 공제금액 중 가장 큰 금액을 공제합니다(입력한 건보 본인부담률 ' + Math.round(r.ghRate * 100) + '%).</p>' : '') +
     '<p class="note warn">통원은 자기부담률과 최소 공제금액 중 큰 금액을 공제합니다. 회당·연간 보장한도, 처방조제비 공제, 상급병실료 차액, 자기부담금 연간 상한(급여 200만원)은 반영하지 않았으므로 실제 지급액은 약관에 따라 달라집니다.</p>';
  }

  function renderMedicalCredit() {
    var o = {
      grossSalary: num($('#med-gross').value.replace(/,/g, '')) * 10000,
      generalMedical: num($('#med-general').value.replace(/,/g, '')) * 10000,
      infertility: num($('#med-infertility').value.replace(/,/g, '')) * 10000,
      premature: num($('#med-premature').value.replace(/,/g, '')) * 10000,
      glasses: num($('#med-glasses').value.replace(/,/g, '')) * 10000,
      postpartum: num($('#med-postpartum').value.replace(/,/g, '')) * 10000
    };
    var out = $('#med-result');
    if (!o.grossSalary) {
      out.innerHTML = '<p class="result-sub">총급여를 입력하면 세액공제액을 계산합니다.</p>';
      return;
    }
    var r = calcMedicalCredit(o);
    out.innerHTML =
      '<p class="result-label">예상 세액공제(환급)액</p>' +
      '<p class="result-amount">' + won(r.credit) + '원</p>' +
      '<p class="result-sub">의료비 ' + won(r.totalMedical) + '원 중 ' + won(r.eligible) + '원이 공제 대상</p>' +
      '<div class="kpi-row">' +
      '<div class="kpi"><b>' + won(r.threshold) + '원</b><span>총급여 3% 문턱</span></div>' +
      '<div class="kpi"><b>' + won(r.eligible) + '원</b><span>3% 초과분</span></div>' +
      '<div class="kpi"><b>' + pct(r.creditRate) + '</b><span>의료비 대비 절감률</span></div>' +
      '</div>' +
      '<div class="table-wrap"><table><caption>공제 대상 배분</caption><thead><tr><th>구분</th><th class="num">공제 대상</th><th class="num">공제율</th><th class="num">세액공제</th></tr></thead><tbody>' +
      '<tr><td>일반 의료비</td><td class="num">' + won(r.generalPart) + '</td><td class="num">15%</td><td class="num">' + won(r.generalPart * 0.15) + '</td></tr>' +
      '<tr><td>난임시술비</td><td class="num">' + won(r.infertilityPart) + '</td><td class="num">30%</td><td class="num">' + won(r.infertilityPart * 0.30) + '</td></tr>' +
      '<tr><td>미숙아·선천성이상아</td><td class="num">' + won(r.prematurePart) + '</td><td class="num">20%</td><td class="num">' + won(r.prematurePart * 0.20) + '</td></tr>' +
      '<tr><td>안경·콘택트렌즈(50만원 한도)</td><td class="num">' + won(r.glassesPart) + '</td><td class="num">15%</td><td class="num">' + won(r.glassesPart * 0.15) + '</td></tr>' +
      '<tr><td>산후조리원(200만원 한도)</td><td class="num">' + won(r.postpartumPart) + '</td><td class="num">15%</td><td class="num">' + won(r.postpartumPart * 0.15) + '</td></tr>' +
      '<tr class="total"><td>합계</td><td class="num">' + won(r.eligible) + '</td><td class="num">–</td><td class="num">' + won(r.credit) + '</td></tr>' +
      '</tbody></table></div>' +
      '<p class="note">총급여 3% 문턱은 의료비 총액에 먼저 적용하고, 남은 금액을 공제율이 높은 항목(난임 → 미숙아 → 산후조리원·안경 → 일반)부터 배분했습니다. 부양가족 의료비를 합쳐 계산할 수 있으며, 실제 환급액은 다른 소득·세액공제와 기납부세액에 따라 달라집니다.</p>';
  }

  function init() {
    if ($('#sil-form')) {
      $('#sil-form').addEventListener('submit', function (e) { e.preventDefault(); renderSilson(); });
      ['#sil-gen', '#sil-kind', '#sil-level', '#sil-covered', '#sil-uncovered', '#sil-severe', '#sil-gh-rate'].forEach(function (s) {
        var el = $(s); if (el) el.addEventListener('change', renderSilson);
      });
      renderSilson();
    }
    if ($('#med-form')) {
      $('#med-form').addEventListener('submit', function (e) { e.preventDefault(); renderMedicalCredit(); });
      ['#med-gross', '#med-general', '#med-infertility', '#med-premature', '#med-glasses', '#med-postpartum'].forEach(function (s) {
        var el = $(s); if (el) el.addEventListener('change', renderMedicalCredit);
      });
      renderMedicalCredit();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : this);
