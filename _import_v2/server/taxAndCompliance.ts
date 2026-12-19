import { MARKET_TAX_CONFIG } from './catalogData.ts';
import type { BatteryPassport, MarketCode, WarehouseCode } from './types.ts';

export interface TaxCalculation {
  market: MarketCode;
  warehouse: WarehouseCode;
  vatRatePct: number;
  vatRegime: 'OSS_EU' | 'LOCAL_FR' | 'LOCAL_DE';
  vatRegistrationNumber: string;
  ossThresholdEurHt: number;
  ossThresholdExceeded: boolean;
}

export function resolveEuVat(
  market: MarketCode,
  warehouse: WarehouseCode,
  cumulativeEuCrossBorderHt: number
): TaxCalculation {
  const ossThresholdEurHt = Number(process.env.EU_OSS_THRESHOLD_EUR_HT || 10000);
  const ossThresholdExceeded = cumulativeEuCrossBorderHt >= ossThresholdEurHt;

  const frVat = process.env.WAREHOUSE_FR_VAT_NUMBER || 'FR-CONFIG-PENDING';
  const deVat = process.env.WAREHOUSE_DE_VAT_NUMBER || 'DE-CONFIG-PENDING';

  // Local physical warehouse stock triggers local VAT registration when shipping domestically
  if (market === 'FR' && warehouse === 'FR-LYO') {
    return {
      market,
      warehouse,
      vatRatePct: MARKET_TAX_CONFIG.FR.vatRatePct,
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
      vatRatePct: MARKET_TAX_CONFIG.DE.vatRatePct,
      vatRegime: 'LOCAL_DE',
      vatRegistrationNumber: deVat,
      ossThresholdEurHt,
      ossThresholdExceeded,
    };
  }

  // Intra-EU B2C distance sales above €10,000 HT threshold apply destination country VAT under OSS
  const ratePct = ossThresholdExceeded
    ? MARKET_TAX_CONFIG[market].vatRatePct
    : MARKET_TAX_CONFIG.FR.vatRatePct;

  return {
    market,
    warehouse,
    vatRatePct: ratePct,
    vatRegime: ossThresholdExceeded ? 'OSS_EU' : 'LOCAL_FR',
    vatRegistrationNumber: warehouse === 'DE-MUN' ? deVat : frVat,
    ossThresholdEurHt,
    ossThresholdExceeded,
  };
}

export function createPassportForUnit(params: {
  batterySerial: string;
  sku: string;
  modelName: string;
  batteryWh: number;
  warehouse: WarehouseCode;
  orderId?: string | null;
  vin?: string | null;
}): BatteryPassport {
  const suffix = params.batterySerial.replace(/[^A-Z0-9]/gi, '').slice(-8);
  const passportId = `EUBP-2026-${suffix}`;
  const isLfp = params.batteryWh >= 6000;
  return {
    passportId,
    batterySerial: params.batterySerial,
    sku: params.sku,
    modelName: params.modelName,
    regulationRef: 'EU 2023/1542 Art. 77',
    effectiveDate: '2027-02-18',
    manufacturer: 'E-Mobility Premium Europe SAS',
    manufacturingPlant: params.warehouse === 'DE-MUN' ? 'Munich Assembly DE' : 'Lyon Atelier FR',
    manufacturingDate: new Date().toISOString().slice(0, 10),
    chemistry: isLfp ? 'LFP Prismatic' : 'NMC 21700',
    capacityKwh: Number((params.batteryWh / 1000).toFixed(2)),
    nominalVoltageV: params.batteryWh >= 10000 ? 360 : 72,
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
    linkedOrderId: params.orderId ?? null,
    linkedVin: params.vin ?? null,
    qrPayload: `https://passport.emobility-europe.eu/v1/${passportId}`,
  };
}

export function generateCocNumber(homologation: string, vin: string): string {
  const shortVin = vin.slice(-6).toUpperCase();
  const cleanClass = homologation.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  return `COC-EU-${cleanClass}-2026-${shortVin}`;
}
