import type {
  BatteryPassport,
  ErpMarketCode,
  ErpWarehouseCode,
} from './erpTypes.ts';

export interface MarketTaxRule {
  market: ErpMarketCode;
  vatRatePct: number;
  localWarehouse: ErpWarehouseCode;
  shippingBaseHtEur: number;
  vehicleCarrierHtEur: number;
  leadTimeFrDays: number;
  leadTimeDeDays: number;
}

export const EU_MARKET_TAX_CONFIG: Record<ErpMarketCode, MarketTaxRule> = {
  FR: {
    market: 'FR',
    vatRatePct: 20,
    localWarehouse: 'FR-SEL',
    shippingBaseHtEur: 12.5,
    vehicleCarrierHtEur: 74.17,
    leadTimeFrDays: 3,
    leadTimeDeDays: 5,
  },
  DE: {
    market: 'DE',
    vatRatePct: 19,
    localWarehouse: 'DE-MUN',
    shippingBaseHtEur: 14.9,
    vehicleCarrierHtEur: 79.0,
    leadTimeFrDays: 5,
    leadTimeDeDays: 3,
  },
  BE: {
    market: 'BE',
    vatRatePct: 21,
    localWarehouse: 'FR-SEL',
    shippingBaseHtEur: 14.9,
    vehicleCarrierHtEur: 89.0,
    leadTimeFrDays: 4,
    leadTimeDeDays: 5,
  },
  ES: {
    market: 'ES',
    vatRatePct: 21,
    localWarehouse: 'FR-SEL',
    shippingBaseHtEur: 18.9,
    vehicleCarrierHtEur: 119.0,
    leadTimeFrDays: 5,
    leadTimeDeDays: 6,
  },
  IT: {
    market: 'IT',
    vatRatePct: 22,
    localWarehouse: 'DE-MUN',
    shippingBaseHtEur: 18.9,
    vehicleCarrierHtEur: 119.0,
    leadTimeFrDays: 5,
    leadTimeDeDays: 5,
  },
  NL: {
    market: 'NL',
    vatRatePct: 21,
    localWarehouse: 'DE-MUN',
    shippingBaseHtEur: 14.9,
    vehicleCarrierHtEur: 89.0,
    leadTimeFrDays: 4,
    leadTimeDeDays: 4,
  },
};

export interface EuTaxCalculation {
  market: ErpMarketCode;
  warehouse: ErpWarehouseCode;
  vatRatePct: number;
  vatRegime: 'OSS_EU' | 'LOCAL_FR' | 'LOCAL_DE';
  vatRegistrationNumber: string;
  ossThresholdEurHt: number;
  ossThresholdExceeded: boolean;
}

export function normalizeEuMarketCode(raw?: string): ErpMarketCode {
  const upper = String(raw || 'FR').trim().toUpperCase();
  if (
    upper === 'FR' ||
    upper === 'DE' ||
    upper === 'BE' ||
    upper === 'ES' ||
    upper === 'IT' ||
    upper === 'NL'
  ) {
    return upper;
  }
  return 'FR';
}

export function resolveEuVat(
  market: ErpMarketCode,
  warehouse: ErpWarehouseCode,
  cumulativeEuCrossBorderHt: number,
  fallbackFrVatNumber?: string
): EuTaxCalculation {
  const ossThresholdEurHt = Math.max(
    0,
    Number(process.env.EU_OSS_THRESHOLD_EUR_HT || 10000)
  );
  const ossThresholdExceeded = cumulativeEuCrossBorderHt >= ossThresholdEurHt;

  const frVat =
    (process.env.WAREHOUSE_FR_VAT_NUMBER || '').trim() ||
    (fallbackFrVatNumber || '').trim() ||
    'FR-CONFIG-PENDING';
  const deVat =
    (process.env.WAREHOUSE_DE_VAT_NUMBER || '').trim() || 'DE-CONFIG-PENDING';

  if (market === 'FR' && warehouse === 'FR-SEL') {
    return {
      market,
      warehouse,
      vatRatePct: EU_MARKET_TAX_CONFIG.FR.vatRatePct,
      vatRegime: 'LOCAL_FR',
      vatRegistrationNumber: frVat,
      ossThresholdEurHt,
      ossThresholdExceeded,
    };
  }

  if (market === 'DE' && warehouse === 'DE-MUN') {
    return {
      market,
      warehouse,
      vatRatePct: EU_MARKET_TAX_CONFIG.DE.vatRatePct,
      vatRegime: 'LOCAL_DE',
      vatRegistrationNumber: deVat,
      ossThresholdEurHt,
      ossThresholdExceeded,
    };
  }

  const ratePct = ossThresholdExceeded
    ? EU_MARKET_TAX_CONFIG[market].vatRatePct
    : warehouse === 'DE-MUN'
    ? EU_MARKET_TAX_CONFIG.DE.vatRatePct
    : EU_MARKET_TAX_CONFIG.FR.vatRatePct;

  return {
    market,
    warehouse,
    vatRatePct: ratePct,
    vatRegime: ossThresholdExceeded
      ? 'OSS_EU'
      : warehouse === 'DE-MUN'
      ? 'LOCAL_DE'
      : 'LOCAL_FR',
    vatRegistrationNumber: warehouse === 'DE-MUN' ? deVat : frVat,
    ossThresholdEurHt,
    ossThresholdExceeded,
  };
}

export function createBatteryPassportForUnit(params: {
  batterySerial: string;
  sku: string;
  modelName: string;
  batteryWh: number;
  warehouse: ErpWarehouseCode;
  manufacturer?: string;
  orderNumber?: string | null;
  vin?: string | null;
  baseUrl?: string;
}): BatteryPassport {
  const cleanSuffix = params.batterySerial.replace(/[^A-Z0-9]/gi, '').slice(-8);
  const passportId = `EUBP-2026-${cleanSuffix}`;
  const isLfp = params.batteryWh >= 6000;
  const capacityKwh = Number(Math.max(0.25, params.batteryWh / 1000).toFixed(2));
  const originBase = (
    params.baseUrl ||
    process.env.APP_URL ||
    'https://libertysport.eu'
  )
    .trim()
    .replace(/\/+$/, '');

  return {
    passportId,
    batterySerial: params.batterySerial,
    sku: params.sku,
    modelName: params.modelName,
    regulationRef: 'EU 2023/1542 Art. 77',
    effectiveDate: '2027-02-18',
    manufacturer: params.manufacturer || 'FREIHEITSSPORT /LIBERTY SPORT SAS',
    manufacturingPlant:
      params.warehouse === 'DE-MUN'
        ? 'Munich Hub DE (DE-MUN)'
        : 'Sélestat Atelier FR (FR-SEL)',
    manufacturingDate: new Date().toISOString().slice(0, 10),
    chemistry: isLfp ? 'LFP Prismatic' : 'NMC 21700',
    capacityKwh,
    nominalVoltageV: params.batteryWh >= 9000 ? 72 : params.batteryWh >= 2000 ? 60 : 48,
    carbonFootprintKgCo2ePerKwh: isLfp ? 56.4 : 61.8,
    recycledCobaltPct: isLfp ? 0 : 18.2,
    recycledLithiumPct: 8.6,
    recycledNickelPct: isLfp ? 0 : 11.4,
    expectedCycles: isLfp ? 3500 : 1500,
    stateOfHealthPct: 100,
    safetyCompliance: ['UN 38.3', 'IEC 62133', 'CE LVD/EMC'],
    recyclingInstructions: {
      fr: 'Collecte obligatoire via réseau agréé batteries industrielles / LMT. Transport lithium-ion ADR UN3480/UN3481.',
      de: 'Pflichtrückgabe über zugelassene Sammelstellen für Industrie-/LMT-Batterien. Gefahrgut ADR UN3480/UN3481.',
      en: 'Mandatory take-back via certified EU industrial/LMT battery partners. ADR Class 9 UN3480/UN3481.',
    },
    linkedOrderNumber: params.orderNumber ?? null,
    linkedVin: params.vin ?? null,
    qrPayload: `${originBase}/?view=compliance&passport=${encodeURIComponent(passportId)}`,
  };
}

export function generateCocCertificateNumber(
  homologation: string,
  vin: string
): string {
  const shortVin = vin.replace(/[^A-Z0-9]/gi, '').slice(-6).toUpperCase();
  const cleanClass =
    homologation
      .replace(/[^A-Z0-9]/gi, '')
      .toUpperCase()
      .slice(0, 8) || 'CE';
  return `COC-EU-${cleanClass}-2026-${shortVin}`;
}
