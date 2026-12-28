'use strict';

// Malaysia statutory payroll calculation engine (integer sen arithmetic, 1 RM = 100 sen).
// Covers KWSP EPF (Third Schedule), PERKESO SOCSO (Act 4, RM 6,000 cap),
// PERKESO EIS / SIP (Act 800, RM 6,000 cap), and LHDN PCB / MTD (YA 2025-2026).

const LAW_META = Object.freeze({
  region: 'MY',
  taxYear: '2025-2026',
  effectiveFrom: '2025-01-01',
  reviewDue: '2027-01-01',
  authority: 'KWSP (EPF), PERKESO (SOCSO/EIS) & LHDN (HASiL)',
  officialUrl: 'https://www.hasil.gov.my/'
});

const MAX_MONTHLY_SEN = 100_000_000; // RM 1,000,000.00/month
const EPF_EMPLOYER_CLIFF_SEN = 500_000; // RM 5,000.00
const EPF_SCHEDULE_CEILING_SEN = 2_000_000; // RM 20,000.00
const SOCSO_EIS_CEILING_SEN = 600_000; // RM 6,000.00 (effective Oct 2024+)

const EPF_RELIEF_ANNUAL_CAP_SEN = 400_000; // RM 4,000/yr
const SOCSO_EIS_RELIEF_ANNUAL_CAP_SEN = 35_000; // RM 350/yr
const INDIVIDUAL_RELIEF_SEN = 900_000; // RM 9,000/yr
const SPOUSE_RELIEF_SEN = 400_000; // RM 4,000/yr
const CHILD_RELIEF_SEN = 200_000; // RM 2,000/yr per child
const REBATE_THRESHOLD_SEN = 3_500_000; // RM 35,000/yr chargeable income
const INDIVIDUAL_REBATE_SEN = 40_000; // RM 400/yr
const SPOUSE_REBATE_SEN = 40_000; // RM 400/yr (Cat 2)
const PCB_MIN_SEN = 1_000; // RM 10.00/month minimum deduction

// LHDN YA 2025-2026 Resident Individual Tax Brackets (in sen).
// [upperSen, ratePct, baseTaxSen, bandFloorSen]
const TAX_BRACKETS = Object.freeze([
  Object.freeze({ minSen: 0, maxSen: 500_000, ratePct: 0, baseTaxSen: 0 }),
  Object.freeze({ minSen: 500_000, maxSen: 2_000_000, ratePct: 1, baseTaxSen: 0 }),
  Object.freeze({ minSen: 2_000_000, maxSen: 3_500_000, ratePct: 3, baseTaxSen: 15_000 }),
  Object.freeze({ minSen: 3_500_000, maxSen: 5_000_000, ratePct: 6, baseTaxSen: 60_000 }),
  Object.freeze({ minSen: 5_000_000, maxSen: 7_000_000, ratePct: 11, baseTaxSen: 150_000 }),
  Object.freeze({ minSen: 7_000_000, maxSen: 10_000_000, ratePct: 19, baseTaxSen: 370_000 }),
  Object.freeze({ minSen: 10_000_000, maxSen: 40_000_000, ratePct: 25, baseTaxSen: 940_000 }),
  Object.freeze({ minSen: 40_000_000, maxSen: 60_000_000, ratePct: 26, baseTaxSen: 8_440_000 }),
  Object.freeze({ minSen: 60_000_000, maxSen: 200_000_000, ratePct: 28, baseTaxSen: 13_640_000 }),
  Object.freeze({ minSen: 200_000_000, maxSen: Infinity, ratePct: 30, baseTaxSen: 52_840_000 })
]);

const PROFILES = ['citizen_u60', 'citizen_60plus', 'foreign'];
const PCB_CATEGORIES = ['cat1', 'cat2', 'cat3'];
const RESIDENCIES = ['resident', 'nonresident'];

function parseIsoDateUtc(isoDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || '').trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }
  return ms;
}

function isLawReviewDue(meta = LAW_META, nowMs = Date.now()) {
  const dueMs = parseIsoDateUtc(meta?.reviewDue);
  if (dueMs === null) return false;
  const d = new Date(nowMs);
  const todayUtc = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return todayUtc >= dueMs;
}

function ringgitToSen(val, fallbackSen = 0) {
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return fallbackSen;
    return Math.min(MAX_MONTHLY_SEN, Math.max(0, Math.round(val * 100)));
  }
  const cleaned = String(val ?? '').replace(/[,\sRMrm]/g, '').trim();
  if (!cleaned) return fallbackSen;
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return fallbackSen;
  return Math.min(MAX_MONTHLY_SEN, Math.max(0, Math.round(n * 100)));
}

function clampSen(sen, fallback = 0) {
  const n = Number(sen);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(MAX_MONTHLY_SEN, Math.max(0, Math.round(n)));
}

function normalizeConfig(input = {}) {
  const dir = input.dir === 'netToGross' ? 'netToGross' : 'grossToNet';
  const amountSen = clampSen(input.amountSen, 550_000);
  const profile = PROFILES.includes(input.profile) ? input.profile : 'citizen_u60';
  const pcbCategory = PCB_CATEGORIES.includes(input.pcbCategory) ? input.pcbCategory : 'cat1';
  const childrenRaw = Number(input.children);
  const children = Number.isFinite(childrenRaw) ? Math.min(10, Math.max(0, Math.round(childrenRaw))) : 0;
  const residency = RESIDENCIES.includes(input.residency) ? input.residency : 'resident';
  const tp1AnnualSen = clampSen(input.tp1AnnualSen, 0);
  const zakatMonthlySen = clampSen(input.zakatMonthlySen, 0);
  return { dir, amountSen, profile, pcbCategory, children, residency, tp1AnnualSen, zakatMonthlySen };
}

function calculateEpf(grossSen, profile = 'citizen_u60') {
  const wageSen = clampSen(grossSen, 0);
  if (wageSen <= 1_000) {
    return { employeeSen: 0, employerSen: 0, employeeRatePct: 0, employerRatePct: 0, bracketUpperSen: 0 };
  }

  let employeeRatePct = 11;
  let employerRatePct = wageSen <= EPF_EMPLOYER_CLIFF_SEN ? 13 : 12;

  if (profile === 'citizen_60plus') {
    employeeRatePct = 0;
    employerRatePct = 4;
  } else if (profile === 'foreign') {
    employeeRatePct = 2;
    employerRatePct = 2;
  }

  if (wageSen <= EPF_SCHEDULE_CEILING_SEN) {
    const stepSen = wageSen <= EPF_EMPLOYER_CLIFF_SEN ? 2_000 : 10_000;
    const bracketUpperSen = Math.ceil(wageSen / stepSen) * stepSen;
    const bracketUpperRm = bracketUpperSen / 100;
    const employeeRm = employeeRatePct > 0 ? Math.ceil((bracketUpperRm * employeeRatePct) / 100) : 0;
    const employerRm = employerRatePct > 0 ? Math.ceil((bracketUpperRm * employerRatePct) / 100) : 0;
    return {
      employeeSen: employeeRm * 100,
      employerSen: employerRm * 100,
      employeeRatePct,
      employerRatePct,
      bracketUpperSen
    };
  }

  // Above RM 20,000: calculated on exact wage, rounded up to the next Ringgit.
  const employeeSen = employeeRatePct > 0 ? Math.ceil((wageSen * employeeRatePct) / 10_000) * 100 : 0;
  const employerSen = employerRatePct > 0 ? Math.ceil((wageSen * employerRatePct) / 10_000) * 100 : 0;
  return {
    employeeSen,
    employerSen,
    employeeRatePct,
    employerRatePct,
    bracketUpperSen: wageSen
  };
}

function roundToNearest5Sen(tenthSenNum, tenthSenDen) {
  // Round (num / den) sen to nearest 5 sen using integer arithmetic.
  // Result = Math.round((num / den) / 5) * 5
  return Math.floor((tenthSenNum * 2 + tenthSenDen * 5) / (tenthSenDen * 10)) * 5;
}

function calculateSocso(grossSen, profile = 'citizen_u60') {
  const wageSen = clampSen(grossSen, 0);
  if (wageSen <= 0) return { employeeSen: 0, employerSen: 0, category: profile === 'citizen_u60' ? 1 : 2 };

  const cat1 = profile === 'citizen_u60';
  if (wageSen <= 3_000) {
    return cat1 ? { employeeSen: 10, employerSen: 40, category: 1 } : { employeeSen: 0, employerSen: 30, category: 2 };
  }
  if (wageSen <= 5_000) {
    return cat1 ? { employeeSen: 20, employerSen: 70, category: 1 } : { employeeSen: 0, employerSen: 50, category: 2 };
  }
  if (wageSen <= 7_000) {
    return cat1 ? { employeeSen: 30, employerSen: 105, category: 1 } : { employeeSen: 0, employerSen: 75, category: 2 };
  }
  if (wageSen <= 10_000) {
    return cat1 ? { employeeSen: 40, employerSen: 150, category: 1 } : { employeeSen: 0, employerSen: 110, category: 2 };
  }

  const cappedSen = Math.min(wageSen, SOCSO_EIS_CEILING_SEN);
  const bracketIdx = Math.min(59, Math.ceil(cappedSen / 10_000) - 1);
  const midpointRm = bracketIdx * 100 + 50;

  if (cat1) {
    const employeeSen = roundToNearest5Sen(midpointRm * 50, 100); // 0.50% -> RM 29.75 at 5950
    const employerSen = roundToNearest5Sen(midpointRm * 175, 100); // 1.75% -> RM 104.15 at 5950
    return { employeeSen, employerSen, category: 1 };
  }
  const employerSen = roundToNearest5Sen(midpointRm * 125, 100); // 1.25% -> RM 74.40 at 5950
  return { employeeSen: 0, employerSen, category: 2 };
}

function calculateEis(grossSen, profile = 'citizen_u60') {
  const wageSen = clampSen(grossSen, 0);
  if (profile !== 'citizen_u60' || wageSen <= 0) {
    return { employeeSen: 0, employerSen: 0, applicable: false };
  }
  if (wageSen <= 3_000) return { employeeSen: 5, employerSen: 5, applicable: true };
  if (wageSen <= 7_000) return { employeeSen: 10, employerSen: 10, applicable: true };
  if (wageSen <= 10_000) return { employeeSen: 20, employerSen: 20, applicable: true };

  const cappedSen = Math.min(wageSen, SOCSO_EIS_CEILING_SEN);
  const bracketIdx = Math.min(59, Math.ceil(cappedSen / 10_000) - 1);
  const midpointRm = bracketIdx * 100 + 50;
  const shareSen = Math.round(midpointRm * 20 / 100); // 0.2% of midpoint RM in sen (exact 10-sen multiple)
  return { employeeSen: shareSen, employerSen: shareSen, applicable: true };
}

function calculateResidentAnnualTaxSen(chargeableSen, pcbCategory = 'cat1') {
  const p = Math.max(0, Math.round(chargeableSen));
  let grossTaxSen = 0;
  let marginalRatePct = 0;

  for (const band of TAX_BRACKETS) {
    if (p <= band.maxSen) {
      grossTaxSen = band.baseTaxSen + Math.round(((p - band.minSen) * band.ratePct) / 100);
      marginalRatePct = band.ratePct;
      break;
    }
  }

  let rebateSen = 0;
  if (p <= REBATE_THRESHOLD_SEN) {
    rebateSen = pcbCategory === 'cat2' ? INDIVIDUAL_REBATE_SEN + SPOUSE_REBATE_SEN : INDIVIDUAL_REBATE_SEN;
  }

  const netAnnualTaxSen = Math.max(0, grossTaxSen - rebateSen);
  return { grossTaxSen, rebateSen, netAnnualTaxSen, marginalRatePct };
}

function calculatePcb(grossSen, epfEmployeeSen, socsoEisEmployeeSen, cfg) {
  const wageSen = clampSen(grossSen, 0);
  if (wageSen <= 0) {
    return {
      monthlyPcbSen: 0,
      annualGrossSen: 0,
      annualReliefsSen: 0,
      chargeableIncomeSen: 0,
      annualTaxSen: 0,
      marginalRatePct: 0,
      effectiveTaxRatePct: 0
    };
  }

  if (cfg.residency === 'nonresident') {
    const monthlyPcbSen = roundToNearest5Sen(wageSen * 30, 100);
    return {
      monthlyPcbSen,
      annualGrossSen: wageSen * 12,
      annualReliefsSen: 0,
      chargeableIncomeSen: wageSen * 12,
      annualTaxSen: monthlyPcbSen * 12,
      marginalRatePct: 30,
      effectiveTaxRatePct: 30
    };
  }

  const annualGrossSen = wageSen * 12;
  const annualEpfReliefSen = Math.min(epfEmployeeSen * 12, EPF_RELIEF_ANNUAL_CAP_SEN);
  const annualSocsoEisReliefSen = Math.min(socsoEisEmployeeSen * 12, SOCSO_EIS_RELIEF_ANNUAL_CAP_SEN);
  const spouseReliefSen = cfg.pcbCategory === 'cat2' ? SPOUSE_RELIEF_SEN : 0;
  const childReliefSen = cfg.children * CHILD_RELIEF_SEN;
  const annualReliefsSen =
    INDIVIDUAL_RELIEF_SEN +
    spouseReliefSen +
    childReliefSen +
    annualEpfReliefSen +
    annualSocsoEisReliefSen +
    cfg.tp1AnnualSen;

  const chargeableIncomeSen = Math.max(0, annualGrossSen - annualReliefsSen);
  const tax = calculateResidentAnnualTaxSen(chargeableIncomeSen, cfg.pcbCategory);

  const rawMonthlyBeforeZakat = Math.round(tax.netAnnualTaxSen / 12);
  const afterZakatSen = Math.max(0, rawMonthlyBeforeZakat - cfg.zakatMonthlySen);
  const monthlyPcbSen = afterZakatSen < PCB_MIN_SEN ? 0 : roundToNearest5Sen(afterZakatSen, 1);

  return {
    monthlyPcbSen,
    annualGrossSen,
    annualReliefsSen,
    chargeableIncomeSen,
    annualTaxSen: tax.netAnnualTaxSen,
    marginalRatePct: tax.marginalRatePct,
    effectiveTaxRatePct: annualGrossSen > 0 ? +((monthlyPcbSen * 12 * 100) / annualGrossSen).toFixed(2) : 0
  };
}

function calculateGrossToNet(grossSen, cfg) {
  const gross = clampSen(grossSen, 0);
  const epf = calculateEpf(gross, cfg.profile);
  const socso = calculateSocso(gross, cfg.profile);
  const eis = calculateEis(gross, cfg.profile);
  const pcb = calculatePcb(gross, epf.employeeSen, socso.employeeSen + eis.employeeSen, cfg);

  const totalEeStatutorySen = epf.employeeSen + socso.employeeSen + eis.employeeSen;
  const totalEeDeductionSen = totalEeStatutorySen + pcb.monthlyPcbSen;
  const netSen = gross - totalEeDeductionSen;

  const totalErContribSen = epf.employerSen + socso.employerSen + eis.employerSen;
  const employerCostSen = gross + totalErContribSen;

  return {
    grossSen: gross,
    netSen,
    epf,
    socso,
    eis,
    pcb,
    totalEeStatutorySen,
    totalEeDeductionSen,
    totalErContribSen,
    employerCostSen,
    takeHomePct: gross > 0 ? +((netSen * 100) / gross).toFixed(1) : 0
  };
}

function solveGrossForTargetNet(targetNetSen, cfg) {
  if (targetNetSen > MAX_MONTHLY_SEN || calculateGrossToNet(MAX_MONTHLY_SEN, cfg).netSen < targetNetSen) {
    return {unreachable:true};
  }
  const target = clampSen(targetNetSen, 0);
  if (target === 0) return calculateGrossToNet(0, cfg);

  let lo = target;
  let hi = Math.min(MAX_MONTHLY_SEN, target * 2 + 500_000);
  while (hi < MAX_MONTHLY_SEN && calculateGrossToNet(hi, cfg).netSen < target) {
    hi = Math.min(MAX_MONTHLY_SEN, hi * 2);
  }

  let best = calculateGrossToNet(hi, cfg);
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const res = calculateGrossToNet(mid, cfg);
    if (res.netSen >= target) {
      best = res;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }
  return best.netSen >= target ? best : {unreachable:true};
}

function evaluatePayroll(input) {
  const cfg = normalizeConfig(input);
  if (input?.amountSen > MAX_MONTHLY_SEN) return {config:cfg,unreachable:true};
  const result = cfg.dir === 'netToGross'
    ? solveGrossForTargetNet(cfg.amountSen, cfg)
    : calculateGrossToNet(cfg.amountSen, cfg);
  return { config: cfg, ...result };
}

if (typeof module !== 'undefined') {
  module.exports = {
    LAW_META,
    MAX_MONTHLY_SEN,
    EPF_EMPLOYER_CLIFF_SEN,
    EPF_SCHEDULE_CEILING_SEN,
    SOCSO_EIS_CEILING_SEN,
    TAX_BRACKETS,
    parseIsoDateUtc,
    isLawReviewDue,
    ringgitToSen,
    clampSen,
    normalizeConfig,
    calculateEpf,
    calculateSocso,
    calculateEis,
    calculatePcb,
    calculateGrossToNet,
    solveGrossForTargetNet,
    evaluatePayroll
  };
}
