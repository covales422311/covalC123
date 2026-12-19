import type { LocalizedText, Product, ProductSpec } from '../types/store';

export type SourcingVehicleCategory =
  | 'quadricycles'
  | 'ebikes'
  | 'scooters'
  | 'electric_scooters'
  | 'evolutive';

export type SourcingConnectorMode = 'algorithmic_mock' | 'external_api';

export interface SourcingConnectorConfig {
  mode: SourcingConnectorMode;
  providerLabel: string;
  externalEndpointUrl: string;
  timeoutMs: number;
}

export interface SourcingSupplierContact {
  name: string;
  country: string;
  contactEmail: string;
  contactUrl: string;
  moq: number;
  leadTimeDays: number;
}

export interface SourcingModelSuggestion {
  id: string;
  sku: string;
  category: SourcingVehicleCategory;
  name: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  homologation: LocalizedText;
  weightKg: number;
  wholesalePriceEur: number;
  suggestedRetailEur: number;
  estimatedMarginEur: number;
  estimatedMarginPercent: number;
  profitabilityScore: number;
  profitabilityRationale: string;
  highlights: {
    range: LocalizedText;
    maxSpeed: LocalizedText;
    power: LocalizedText;
    weight: LocalizedText;
    chargingTime: LocalizedText;
  };
  specs: ProductSpec[];
  supplier: SourcingSupplierContact;
  gallery: string[];
  colorLabelFr: string;
  colorHex: string;
  batteryLabelFr: string;
}

export interface MarketOpportunityItem {
  id: string;
  sku: string;
  category: SourcingVehicleCategory;
  name: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  homologation: LocalizedText;
  weightKg: number;
  avgSupplierWholesaleEur: number;
  recommendedResaleEur: number;
  profitPotentialEur: number;
  profitPotentialPercent: number;
  shortageSignal: string;
  trendRationale: string;
  highlights: {
    range: LocalizedText;
    maxSpeed: LocalizedText;
    power: LocalizedText;
    weight: LocalizedText;
    chargingTime: LocalizedText;
  };
  specs: ProductSpec[];
  supplier: SourcingSupplierContact;
  gallery: string[];
  colorLabelFr: string;
  colorHex: string;
  batteryLabelFr: string;
}

export interface SourcingCacheState {
  byCategory: Partial<Record<SourcingVehicleCategory, SourcingModelSuggestion[]>>;
  categoryUpdatedAt: Partial<Record<SourcingVehicleCategory, string>>;
  opportunities: MarketOpportunityItem[];
  opportunitySources: { title: string; uri: string }[];
  opportunitiesUpdatedAt: string | null;
  connectorConfig?: SourcingConnectorConfig;
}

export const DEFAULT_CONNECTOR_CONFIG: SourcingConnectorConfig = {
  mode: 'algorithmic_mock',
  providerLabel: 'Google Search / Flux Fournisseurs B2B (Connecteur prêt)',
  externalEndpointUrl: '',
  timeoutMs: 12000,
};

const CATEGORY_PHOTO_POOLS: Record<SourcingVehicleCategory, string[]> = {
  quadricycles: [
    '/src/assets/images/quad_urban_l6e_1795076866352.jpg',
    '/src/assets/images/quad_touring_gt4_1795079604401.jpg',
    '/src/assets/images/quad_cargo_utility_1795076866209.jpg',
    '/src/assets/images/hero_coval_mobility_1795076865885.jpg',
    '/src/assets/images/acc_wallbox_charger_1795079604343.jpg',
    '/src/assets/images/acc_battery_pack_1795076866101.jpg',
    '/src/assets/images/acc_universal_lock_kit_1795950023459.jpg',
  ],
  ebikes: [
    '/src/assets/images/bike_urban_pro_1795076866358.jpg',
    '/src/assets/images/bike_trekking_allroad_1795076865960.jpg',
    '/src/assets/images/bike_cargo_compact_1795076865534.jpg',
    '/src/assets/images/hero_coval_mobility_1795076865885.jpg',
    '/src/assets/images/acc_battery_pack_1795076866101.jpg',
    '/src/assets/images/acc_smart_helmet_1795076866238.jpg',
    '/src/assets/images/acc_universal_lock_kit_1795950023459.jpg',
  ],
  scooters: [
    '/src/assets/images/scooter_pro_gt_1795950021676.jpg',
    '/src/assets/images/scooter_urban_s3_1795950021369.jpg',
    '/src/assets/images/hero_coval_mobility_1795076865885.jpg',
    '/src/assets/images/acc_smart_helmet_1795076866238.jpg',
    '/src/assets/images/acc_universal_lock_kit_1795950023459.jpg',
    '/src/assets/images/acc_battery_pack_1795076866101.jpg',
    '/src/assets/images/acc_wallbox_charger_1795079604343.jpg',
  ],
  electric_scooters: [
    '/src/assets/images/electric_scooter_moto_1796742295299.jpg',
    '/src/assets/images/hero_coval_mobility_1795076865885.jpg',
    '/src/assets/images/acc_smart_helmet_1795076866238.jpg',
    '/src/assets/images/acc_universal_lock_kit_1795950023459.jpg',
    '/src/assets/images/acc_battery_pack_1795076866101.jpg',
    '/src/assets/images/acc_wallbox_charger_1795079604343.jpg',
    '/src/assets/images/quad_urban_l6e_1795076866352.jpg',
  ],
  evolutive: [
    '/src/assets/images/evolutive_trike_6in1_1795950022663.jpg',
    '/src/assets/images/evolutive_scooter_4in1_1795950022944.jpg',
    '/src/assets/images/hero_coval_mobility_1795076865885.jpg',
    '/src/assets/images/acc_smart_helmet_1795076866238.jpg',
    '/src/assets/images/acc_universal_lock_kit_1795950023459.jpg',
    '/src/assets/images/scooter_urban_s3_1795950021369.jpg',
    '/src/assets/images/bike_cargo_compact_1795076865534.jpg',
  ],
};

function buildGallery7(category: SourcingVehicleCategory, offset: number): string[] {
  const pool = CATEGORY_PHOTO_POOLS[category];
  return Array.from({ length: 7 }, (_, i) => pool[(i + offset) % pool.length]);
}

function computeModelMetrics(wholesale: number, retail: number) {
  const safeWholesale = Math.max(20, Math.round(wholesale));
  const safeRetail = Math.max(safeWholesale + 40, Math.round(retail));
  const marginEur = safeRetail - safeWholesale;
  const marginPercent = Math.round((marginEur / safeRetail) * 100);
  const profitabilityScore = Math.min(97, Math.max(72, Math.round(62 + marginPercent * 0.72)));
  return {
    wholesalePriceEur: safeWholesale,
    suggestedRetailEur: safeRetail,
    estimatedMarginEur: marginEur,
    estimatedMarginPercent: marginPercent,
    profitabilityScore,
  };
}

function makeLoc(fr: string, de?: string, en?: string): LocalizedText {
  return { fr, de: de || fr, en: en || fr };
}

export function buildAlgorithmicMockCategory(
  category: SourcingVehicleCategory
): SourcingModelSuggestion[] {
  const presets: Record<SourcingVehicleCategory, SourcingModelSuggestion[]> = {
    quadricycles: [
      {
        id: 'src-quad-alpin-01',
        sku: 'LS-QUAD-ALPIN-01',
        category: 'quadricycles',
        name: makeLoc('Alpin City L6e Edition', 'Alpin City L6e Edition', 'Alpin City L6e Edition'),
        subtitle: makeLoc('Quadricycle 2 places sans permis · Chauffage & Caméra HD'),
        description: makeLoc(
          'Micro-voiture électrique urbaine homologuée L6e-BP accessible dès 14 ans (permis AM). Habitacle fermé avec climatisation légère, batterie LFP amovible ou fixe 7,2 kWh et coût d’entretien réduit.'
        ),
        homologation: makeLoc('CE L6e-BP · Sans permis'),
        weightKg: 425,
        ...computeModelMetrics(4350, 7490),
        profitabilityRationale:
          'Marge nette unitaire élevée (>41 %) sur le segment sans permis en forte croissance périurbaine.',
        highlights: {
          range: makeLoc('145 km'),
          maxSpeed: makeLoc('45 km/h'),
          power: makeLoc('6 kW Brushless'),
          weight: makeLoc('425 kg'),
          chargingTime: makeLoc('4h30 (prise 220V)'),
        },
        specs: [
          { label: makeLoc('Homologation'), value: makeLoc('Européenne COC L6e-BP') },
          { label: makeLoc('Batterie'), value: makeLoc('72V 100Ah LFP (7,2 kWh)') },
          { label: makeLoc('Freinage'), value: makeLoc('4 freins à disque hydrauliques') },
          { label: makeLoc('Équipements'), value: makeLoc('Caméra de recul, Bluetooth, chauffage') },
          { label: makeLoc('Garantie usine'), value: makeLoc('24 mois châssis & batterie') },
        ],
        supplier: {
          name: 'EuroMotion Assembly BV (Rotterdam Hub)',
          country: 'Pays-Bas / Assemblage UE',
          contactEmail: 'b2b-sourcing@euromotion-hub.example',
          contactUrl: 'https://euromotion-hub.example/l6e-alpin',
          moq: 2,
          leadTimeDays: 14,
        },
        gallery: buildGallery7('quadricycles', 0),
        colorLabelFr: 'Vert Forêt Métallisé',
        colorHex: '#003314',
        batteryLabelFr: 'Pack Lithium LFP 7,2 kWh',
      },
      {
        id: 'src-quad-cargo-02',
        sku: 'LS-QUAD-CARGO-02',
        category: 'quadricycles',
        name: makeLoc('Veloce Utility Van L6e', 'Veloce Utility Van L6e', 'Veloce Utility Van L6e'),
        subtitle: makeLoc('Utilitaire compact sans permis · Coffre 850 L'),
        description: makeLoc(
          'Quadricycle utilitaire conçu pour la livraison dernier kilomètre en ZFE, artisans et collectivités. Plateforme renforcée 300 kg de charge utile et recharge sur prise domestique standard.'
        ),
        homologation: makeLoc('CE L6e-BU · Utilitaire ZFE'),
        weightKg: 465,
        ...computeModelMetrics(4980, 8690),
        profitabilityRationale:
          'Forte demande B2B/artisans en zones ZFE avec faible concurrence directe et panier élevé.',
        highlights: {
          range: makeLoc('130 km'),
          maxSpeed: makeLoc('45 km/h'),
          power: makeLoc('6 kW Couple Élevé'),
          weight: makeLoc('465 kg'),
          chargingTime: makeLoc('5h00 (220V)'),
        },
        specs: [
          { label: makeLoc('Volume utile'), value: makeLoc('850 litres sécurisés') },
          { label: makeLoc('Charge utile'), value: makeLoc('300 kg hors conducteur') },
          { label: makeLoc('Batterie'), value: makeLoc('72V 120Ah Lithium LiFePO4') },
          { label: makeLoc('Pente franchissable'), value: makeLoc('22 % en charge') },
          { label: makeLoc('Rayon de braquage'), value: makeLoc('3,8 m urbain') },
        ],
        supplier: {
          name: 'Kinetix Light EV Manufacturing',
          country: 'Allemagne / Entrepôt Duisburg',
          contactEmail: 'fleet@kinetix-ev.example',
          contactUrl: 'https://kinetix-ev.example/utility-l6e',
          moq: 2,
          leadTimeDays: 18,
        },
        gallery: buildGallery7('quadricycles', 2),
        colorLabelFr: 'Blanc Glacier Pro',
        colorHex: '#E2E8F0',
        batteryLabelFr: 'LiFePO4 8,6 kWh Longue Durée',
      },
    ],
    ebikes: [
      {
        id: 'src-ebike-cargo-01',
        sku: 'LS-VAE-CARGO-01',
        category: 'ebikes',
        name: makeLoc('Rhein Cargo Longtail Pro', 'Rhein Cargo Longtail Pro', 'Rhein Cargo Longtail Pro'),
        subtitle: makeLoc('Vélo cargo compact moteur central 85 Nm · 2 enfants'),
        description: makeLoc(
          'Vélo électrique longtail homologué EN 15194 avec moteur pédalier couple 85 Nm, double porte-bagages renforcé 180 kg et freins hydrauliques 4 pistons.'
        ),
        homologation: makeLoc('CE EN 15194 · VAE 25 km/h'),
        weightKg: 27.5,
        ...computeModelMetrics(1120, 2390),
        profitabilityRationale:
          'Segment familial subventionné (bonus vélo cargo) offrant un volume de rotation rapide.',
        highlights: {
          range: makeLoc('110 km'),
          maxSpeed: makeLoc('25 km/h'),
          power: makeLoc('250 W / 85 Nm'),
          weight: makeLoc('27,5 kg'),
          chargingTime: makeLoc('4h00'),
        },
        specs: [
          { label: makeLoc('Motorisation'), value: makeLoc('Moteur central capteur de couple 85 Nm') },
          { label: makeLoc('Batterie'), value: makeLoc('48V 17,5Ah (840 Wh) cellules Samsung') },
          { label: makeLoc('Transmission'), value: makeLoc('Shimano Deore 10 vitesses') },
          { label: makeLoc('Freinage'), value: makeLoc('Disques hydrauliques 180 mm') },
          { label: makeLoc('Charge totale max'), value: makeLoc('180 kg') },
        ],
        supplier: {
          name: 'Baltic E-Cycle Factory',
          country: 'Pologne / UE',
          contactEmail: 'export@baltic-ecycle.example',
          contactUrl: 'https://baltic-ecycle.example/longtail-pro',
          moq: 5,
          leadTimeDays: 10,
        },
        gallery: buildGallery7('ebikes', 2),
        colorLabelFr: 'Gris Titane Satiné',
        colorHex: '#334155',
        batteryLabelFr: 'Samsung 840 Wh Intégrée',
      },
      {
        id: 'src-ebike-trek-02',
        sku: 'LS-VAE-TREK-02',
        category: 'ebikes',
        name: makeLoc('Alsace Trekking Carbon X', 'Alsace Trekking Carbon X', 'Alsace Trekking Carbon X'),
        subtitle: makeLoc('VTC électrique tout-chemin · Fourche air & batterie 720 Wh'),
        description: makeLoc(
          'Vélo polyvalent route et sentiers avec cadre aluminium hydroformé soudures lisses, capteur de couple haute précision et éclairage Busch+Müller intégré.'
        ),
        homologation: makeLoc('CE EN 15194 · VAE 25 km/h'),
        weightKg: 22.0,
        ...computeModelMetrics(980, 1990),
        profitabilityRationale:
          'Excellent ratio prix grossiste / valeur perçue pour clientèle loisir et vélotaf.',
        highlights: {
          range: makeLoc('125 km'),
          maxSpeed: makeLoc('25 km/h'),
          power: makeLoc('250 W / 75 Nm'),
          weight: makeLoc('22,0 kg'),
          chargingTime: makeLoc('3h45'),
        },
        specs: [
          { label: makeLoc('Cadre'), value: makeLoc('Aluminium 6061 soudures polies') },
          { label: makeLoc('Batterie'), value: makeLoc('36V 20Ah (720 Wh) amovible') },
          { label: makeLoc('Suspension'), value: makeLoc('Fourche pneumatique blocable 100 mm') },
          { label: makeLoc('Pneumatiques'), value: makeLoc('Anti-crevaison 29 x 2.15"') },
          { label: makeLoc('Connectivité'), value: makeLoc('Écran TFT couleur + port USB-C') },
        ],
        supplier: {
          name: 'VeloTech Assembly GmbH',
          country: 'Allemagne',
          contactEmail: 'sales@velotech-assembly.example',
          contactUrl: 'https://velotech-assembly.example/trekking-x',
          moq: 4,
          leadTimeDays: 7,
        },
        gallery: buildGallery7('ebikes', 1),
        colorLabelFr: 'Noir Onyx',
        colorHex: '#0F172A',
        batteryLabelFr: 'LG 720 Wh Amovible',
      },
    ],
    scooters: [
      {
        id: 'src-scoot-urban-01',
        sku: 'LS-TROT-EVO-01',
        category: 'scooters',
        name: makeLoc('Strass Glide Max S4', 'Strass Glide Max S4', 'Strass Glide Max S4'),
        subtitle: makeLoc('Trottinette urbaine étanche IPX6 · Clignotants & NFC'),
        description: makeLoc(
          'Trottinette électrique certifiée EN 17128 pensée pour les trajets quotidiens sous la pluie : pneus 10" auto-obturants sans chambre, déverrouillage NFC et double suspension.'
        ),
        homologation: makeLoc('CE EN 17128 · EDPM 25 km/h'),
        weightKg: 17.8,
        ...computeModelMetrics(295, 649),
        profitabilityRationale:
          'Marge >54 % et taux de SAV minimal grâce aux pneus gel anti-crevaison.',
        highlights: {
          range: makeLoc('65 km'),
          maxSpeed: makeLoc('25 km/h'),
          power: makeLoc('500 W Nominal'),
          weight: makeLoc('17,8 kg'),
          chargingTime: makeLoc('4h30'),
        },
        specs: [
          { label: makeLoc('Étanchéité'), value: makeLoc('Châssis IPX6 / Batterie IPX7') },
          { label: makeLoc('Roues'), value: makeLoc('10 pouces Tubeless gel anti-crevaison') },
          { label: makeLoc('Sécurité'), value: makeLoc('Clignotants guidon + antivol NFC') },
          { label: makeLoc('Freinage'), value: makeLoc('Tambour avant + E-ABS régénératif') },
          { label: makeLoc('Pliage'), value: makeLoc('Mécanisme sécurisé 3 secondes') },
        ],
        supplier: {
          name: 'Shenzhen MicroDrive EU Warehouse',
          country: 'Entrepôt France / Roissy',
          contactEmail: 'eu-orders@microdrive-mobility.example',
          contactUrl: 'https://microdrive-mobility.example/glide-s4',
          moq: 10,
          leadTimeDays: 5,
        },
        gallery: buildGallery7('scooters', 1),
        colorLabelFr: 'Noir Carbone / Émeraude',
        colorHex: '#1E293B',
        batteryLabelFr: '48V 15Ah Haute Densité',
      },
      {
        id: 'src-scoot-trail-02',
        sku: 'LS-TROT-TRAIL-02',
        category: 'scooters',
        name: makeLoc('Vosges Dual-Suspension GT', 'Vosges Dual-Suspension GT', 'Vosges Dual-Suspension GT'),
        subtitle: makeLoc('Trottinette grand confort longue autonomie · Pneus 11"'),
        description: makeLoc(
          'Modèle robuste avec bras oscillants hydrauliques avant/arrière, batterie 20Ah longue distance et freinage à disque ventilé pour trajets mixtes ville et chemins.'
        ),
        homologation: makeLoc('CE EN 17128 · Bridée 25 km/h'),
        weightKg: 24.5,
        ...computeModelMetrics(460, 990),
        profitabilityRationale:
          'Très recherchée par les utilisateurs quotidiens exigeant confort et vraie autonomie >75 km.',
        highlights: {
          range: makeLoc('85 km'),
          maxSpeed: makeLoc('25 km/h'),
          power: makeLoc('800 W Crête'),
          weight: makeLoc('24,5 kg'),
          chargingTime: makeLoc('5h30'),
        },
        specs: [
          { label: makeLoc('Suspensions'), value: makeLoc('Bras oscillants hydrauliques AV/AR') },
          { label: makeLoc('Batterie'), value: makeLoc('52V 20,8Ah Cellules 21700') },
          { label: makeLoc('Freinage'), value: makeLoc('Double disque hydraulique 160 mm') },
          { label: makeLoc('Charge max'), value: makeLoc('130 kg') },
          { label: makeLoc('Éclairage'), value: makeLoc('Projecteur LED 1200 lumens + feu stop') },
        ],
        supplier: {
          name: 'Apex Urban Tech Distribution',
          country: 'Espagne / Entrepôt Barcelone',
          contactEmail: 'wholesale@apex-urbantech.example',
          contactUrl: 'https://apex-urbantech.example/vosges-gt',
          moq: 6,
          leadTimeDays: 6,
        },
        gallery: buildGallery7('scooters', 0),
        colorLabelFr: 'Anthracite Sport',
        colorHex: '#0F172A',
        batteryLabelFr: '52V 20,8Ah 21700',
      },
    ],
    electric_scooters: [
      {
        id: 'src-escooter-50cc-01',
        sku: 'LS-SCOOT-50-01',
        category: 'electric_scooters',
        name: makeLoc('Nerva City-E 50 Homologué L1e', 'Nerva City-E 50 L1e', 'Nerva City-E 50 L1e'),
        subtitle: makeLoc('Scooter électrique 50cc équiv. · Batterie amovible 60V'),
        description: makeLoc(
          'Scooter électrique urbain homologué L1e-B (accessible dès 14 ans BSR/AM) doté d’un moteur roue 3 000 W silencieux, batterie lithium amovible et freinage combiné CBS.'
        ),
        homologation: makeLoc('CE L1e-B · Équiv. 50cc (45 km/h)'),
        weightKg: 78,
        ...computeModelMetrics(1350, 2490),
        profitabilityRationale:
          'Forte demande urbaine sans permis B ni stationnement payant ; marge >45 % avec livraison France 72h.',
        highlights: {
          range: makeLoc('85 km'),
          maxSpeed: makeLoc('45 km/h'),
          power: makeLoc('3 000 W'),
          weight: makeLoc('78 kg'),
          chargingTime: makeLoc('4h00'),
        },
        specs: [
          { label: makeLoc('Homologation'), value: makeLoc('L1e-B · Équivalent 50cc (COC fourni)') },
          { label: makeLoc('Batterie'), value: makeLoc('60V 32Ah Lithium amovible (1,92 kWh)') },
          { label: makeLoc('Freinage'), value: makeLoc('Disques hydrauliques AV/AR + CBS') },
          { label: makeLoc('Équipements'), value: makeLoc('Tableau TFT, alarme & port USB') },
          { label: makeLoc('Garantie'), value: makeLoc('24 mois constructeur & batterie') },
        ],
        supplier: {
          name: 'Iberia E-Scooter Assembly S.L.',
          country: 'Espagne / Entrepôt Madrid',
          contactEmail: 'export@iberia-escooter.example',
          contactUrl: 'https://iberia-escooter.example/nerva-50',
          moq: 3,
          leadTimeDays: 9,
        },
        gallery: buildGallery7('electric_scooters', 0),
        colorLabelFr: 'Noir Mat / Or',
        colorHex: '#0F172A',
        batteryLabelFr: '60V 32Ah Amovible',
      },
      {
        id: 'src-escooter-125cc-02',
        sku: 'LS-SCOOT-125-02',
        category: 'electric_scooters',
        name: makeLoc('Maxi-GT 125E Pro L3e', 'Maxi-GT 125E L3e', 'Maxi-GT 125E L3e'),
        subtitle: makeLoc('Maxi-scooter 125cc équiv. 95 km/h · Double batterie 5,6 kWh'),
        description: makeLoc(
          'Maxi-scooter GT biplace homologué L3e (permis A1 ou B + 7h) offrant 150 km d’autonomie réelle, ABS double canal et coffre sous selle pour 2 casques intégraux.'
        ),
        homologation: makeLoc('CE L3e · Équiv. 125cc (95 km/h)'),
        weightKg: 118,
        ...computeModelMetrics(2450, 4290),
        profitabilityRationale:
          'Modèle périurbain ZFE très rentable avec bonus écologique véhicules motorisés et forte demande flotte.',
        highlights: {
          range: makeLoc('150 km'),
          maxSpeed: makeLoc('95 km/h'),
          power: makeLoc('6 000 W'),
          weight: makeLoc('118 kg'),
          chargingTime: makeLoc('4h30'),
        },
        specs: [
          { label: makeLoc('Homologation'), value: makeLoc('L3e-A1 · Équivalent 125cc') },
          { label: makeLoc('Batterie'), value: makeLoc('Double pack 72V 78Ah (5,6 kWh)') },
          { label: makeLoc('Sécurité'), value: makeLoc('ABS double canal + antipatinage TCS') },
          { label: makeLoc('Coffre'), value: makeLoc('45 L (2 casques) + top-case compatible') },
          { label: makeLoc('Connectivité'), value: makeLoc('Écran TFT GPS & app smartphone') },
        ],
        supplier: {
          name: 'Milano Electric Two-Wheels Hub',
          country: 'Italie / Entrepôt Milan',
          contactEmail: 'b2b@milano-e2w.example',
          contactUrl: 'https://milano-e2w.example/maxi-gt-125',
          moq: 2,
          leadTimeDays: 12,
        },
        gallery: buildGallery7('electric_scooters', 0),
        colorLabelFr: 'Gris Titane Satiné',
        colorHex: '#334155',
        batteryLabelFr: 'Double Batterie 5,6 kWh',
      },
    ],
    evolutive: [
      {
        id: 'src-evol-6in1-01',
        sku: 'LS-EVOL-6IN1-01',
        category: 'evolutive',
        name: makeLoc('ModulKid 6-en-1 Premium LED', 'ModulKid 6-en-1 Premium LED', 'ModulKid 6-en-1 Premium LED'),
        subtitle: makeLoc('Porteur, Draisienne & Trottinette évolutive sans outil'),
        description: makeLoc(
          'Engin de déplacement évolutif 6 configurations (1 à 8 ans) à verrouillage mécanique sans outil, roues silencieuses PU à LED auto-alimentées et plateau antidérapant.'
        ),
        homologation: makeLoc('CE EN 71-1/2/3 · Sécurité Enfant'),
        weightKg: 4.8,
        ...computeModelMetrics(42, 129),
        profitabilityRationale:
          'Produit d’appel à marge >67 % générant des achats cadeaux toute l’année avec expédition colis standard.',
        highlights: {
          range: makeLoc('1 à 8 ans'),
          maxSpeed: makeLoc('Sans outil'),
          power: makeLoc('50 kg max'),
          weight: makeLoc('4,8 kg'),
          chargingTime: makeLoc('LED Dynamo'),
        },
        specs: [
          { label: makeLoc('Configurations'), value: makeLoc('6 modes évolutifs sans outil') },
          { label: makeLoc('Norme sécurité'), value: makeLoc('EN 71 certifiée laboratoire UE') },
          { label: makeLoc('Roues'), value: makeLoc('PU haute élasticité + LED dynamo') },
          { label: makeLoc('Guidon'), value: makeLoc('Télescopique 4 hauteurs crantées') },
          { label: makeLoc('Colisage'), value: makeLoc('Carton compact 62x28x18 cm') },
        ],
        supplier: {
          name: 'Nordic Play & Mobility Co.',
          country: 'Danemark / Entrepôt Hambourg',
          contactEmail: 'b2b@nordicplay-mobility.example',
          contactUrl: 'https://nordicplay-mobility.example/modulkid-6in1',
          moq: 15,
          leadTimeDays: 4,
        },
        gallery: buildGallery7('evolutive', 0),
        colorLabelFr: 'Vert Sauge & Noir',
        colorHex: '#059669',
        batteryLabelFr: 'Sans batterie (Dynamo LED)',
      },
      {
        id: 'src-evol-4in1-02',
        sku: 'LS-EVOL-4IN1-02',
        category: 'evolutive',
        name: makeLoc('AeroTrike 4-en-1 Pliable', 'AeroTrike 4-en-1 Pliable', 'AeroTrike 4-en-1 Pliable'),
        subtitle: makeLoc('Tricycle compact canne parentale -> Trottinette urbaine'),
        description: makeLoc(
          'Châssis aluminium ultraléger transformable d’un clic entre tricycle guidé, draisienne stable et trottinette 3 roues à direction inclinable.'
        ),
        homologation: makeLoc('CE EN 71 · Châssis Aluminium'),
        weightKg: 5.1,
        ...computeModelMetrics(54, 159),
        profitabilityRationale:
          'Format compact facile à stocker en réserve avec panier moyen supérieur au jouet classique.',
        highlights: {
          range: makeLoc('18 mois à 9 ans'),
          maxSpeed: makeLoc('Pliage 1 clic'),
          power: makeLoc('55 kg max'),
          weight: makeLoc('5,1 kg'),
          chargingTime: makeLoc('Mécanique'),
        },
        specs: [
          { label: makeLoc('Châssis'), value: makeLoc('Alliage aluminium aéronautique') },
          { label: makeLoc('Canne parentale'), value: makeLoc('Direction assistée télescopique') },
          { label: makeLoc('Roulements'), value: makeLoc('ABEC-7 haute fluidité') },
          { label: makeLoc('Frein arrière'), value: makeLoc('Pédale enveloppante renforcée') },
          { label: makeLoc('Poids'), value: makeLoc('5,1 kg tout équipé') },
        ],
        supplier: {
          name: 'Lyon Junior Mobility Imports',
          country: 'France',
          contactEmail: 'pro@lyon-junior-mobility.example',
          contactUrl: 'https://lyon-junior-mobility.example/aerotrike',
          moq: 10,
          leadTimeDays: 3,
        },
        gallery: buildGallery7('evolutive', 1),
        colorLabelFr: 'Bleu Nuit / Aluminium',
        colorHex: '#1E293B',
        batteryLabelFr: '100 % Mécanique Modulaire',
      },
    ],
  };

  return presets[category];
}

export function buildAlgorithmicMockOpportunities(
  focusPrompt?: string
): {
  opportunities: MarketOpportunityItem[];
  sources: { title: string; uri: string }[];
} {
  const focusNote = focusPrompt ? ` (ciblage : ${focusPrompt})` : '';
  const opp1Metrics = computeModelMetrics(1190, 2490);
  const opp2Metrics = computeModelMetrics(4650, 7990);

  const opportunities: MarketOpportunityItem[] = [
    {
      id: 'opp-ebike-fold-01',
      sku: 'LS-OPP-FOLD-01',
      category: 'ebikes',
      name: makeLoc('CompactFold 20" Transmission Courroie'),
      subtitle: makeLoc(`Vélo pliant urbain sans chaîne · Forte tension Europe${focusNote}`),
      description: makeLoc(
        'Vélo électrique pliant 20 pouces à transmission par courroie carbone (zéro graisse, zéro entretien) très demandé par les usagers train + bureau en France et Allemagne.'
      ),
      homologation: makeLoc('CE EN 15194 · VAE Pliant'),
      weightKg: 16.9,
      avgSupplierWholesaleEur: opp1Metrics.wholesalePriceEur,
      recommendedResaleEur: opp1Metrics.suggestedRetailEur,
      profitPotentialEur: opp1Metrics.estimatedMarginEur,
      profitPotentialPercent: opp1Metrics.estimatedMarginPercent,
      shortageSignal:
        'Ruptures fréquentes chez 4 distributeurs français sur les vélos pliants à courroie <17 kg.',
      trendRationale:
        'Croissance intermodale TER/Tramway + demande forte d’appareils propres pour appartements et coffres.',
      highlights: {
        range: makeLoc('85 km'),
        maxSpeed: makeLoc('25 km/h'),
        power: makeLoc('250 W / Capteur couple'),
        weight: makeLoc('16,9 kg'),
        chargingTime: makeLoc('3h30'),
      },
      specs: [
        { label: makeLoc('Transmission'), value: makeLoc('Courroie carbone sans entretien') },
        { label: makeLoc('Pliage'), value: makeLoc('Magnétique en 10 secondes') },
        { label: makeLoc('Batterie'), value: makeLoc('Tige de selle intégrée 36V 14Ah') },
        { label: makeLoc('Freins'), value: makeLoc('Disques hydrauliques 160 mm') },
        { label: makeLoc('Garantie'), value: makeLoc('24 mois Europe') },
      ],
      supplier: {
        name: 'Benelux Urban E-Mobility Supply',
        country: 'Belgique / Entrepôt Anvers',
        contactEmail: 'sourcing@benelux-emobility.example',
        contactUrl: 'https://benelux-emobility.example/compactfold-belt',
        moq: 5,
        leadTimeDays: 8,
      },
      gallery: buildGallery7('ebikes', 0),
      colorLabelFr: 'Sable Titane',
      colorHex: '#475569',
      batteryLabelFr: 'Batterie Tige de Selle 504 Wh',
    },
    {
      id: 'opp-quad-sun-02',
      sku: 'LS-OPP-QUAD-02',
      category: 'quadricycles',
      name: makeLoc('MicroCar Solar-Roof L6e'),
      subtitle: makeLoc(`Quadricycle sans permis avec panneau solaire de toit${focusNote}`),
      description: makeLoc(
        'Quadricycle L6e équipé d’un panneau solaire intégré au pavillon offrant +15 à 20 km d’autonomie gratuite par jour en stationnement extérieur.'
      ),
      homologation: makeLoc('CE L6e-BP · Toit Solaire'),
      weightKg: 430,
      avgSupplierWholesaleEur: opp2Metrics.wholesalePriceEur,
      recommendedResaleEur: opp2Metrics.suggestedRetailEur,
      profitPotentialEur: opp2Metrics.estimatedMarginEur,
      profitPotentialPercent: opp2Metrics.estimatedMarginPercent,
      shortageSignal:
        'Délais de livraison >10 semaines chez les marques historiques sur les versions L6e autonomie étendue.',
      trendRationale:
        'Fort attrait écologique et autonomie d’appoint idéale pour zones rurales et stations balnéaires.',
      highlights: {
        range: makeLoc('160 km (+20 km solaire)'),
        maxSpeed: makeLoc('45 km/h'),
        power: makeLoc('6 kW'),
        weight: makeLoc('430 kg'),
        chargingTime: makeLoc('4h00 ou Solaire'),
      },
      specs: [
        { label: makeLoc('Panneau solaire'), value: makeLoc('Monocristallin 180W intégré') },
        { label: makeLoc('Batterie'), value: makeLoc('72V 110Ah LFP') },
        { label: makeLoc('Places'), value: makeLoc('2 adultes + coffre 320 L') },
        { label: makeLoc('Vitrage'), value: makeLoc('Pare-brise feuilleté + essuie-glace') },
        { label: makeLoc('Homologation'), value: makeLoc('COC L6e prêt immatriculation ANTS') },
      ],
      supplier: {
        name: 'Mediterranean Light Vehicles S.L.',
        country: 'Espagne / Entrepôt Valence',
        contactEmail: 'dealers@med-lightvehicles.example',
        contactUrl: 'https://med-lightvehicles.example/solar-l6e',
        moq: 2,
        leadTimeDays: 15,
      },
      gallery: buildGallery7('quadricycles', 1),
      colorLabelFr: 'Vert Émeraude Solaire',
      colorHex: '#003314',
      batteryLabelFr: 'LFP 7,9 kWh + Appoint Solaire',
    },
  ];

  return {
    opportunities,
    sources: [
      {
        title: 'Structure prête pour Google Search Grounding / API Fournisseurs B2B',
        uri: 'https://developers.google.com/custom-search/v1/overview',
      },
    ],
  };
}

export async function parseSafeJsonResponse<T>(res: Response): Promise<{
  ok: boolean;
  status: number;
  data: T | null;
  rawError?: string;
}> {
  const rawText = await res.text();
  if (!rawText) {
    return {
      ok: res.ok,
      status: res.status,
      data: null,
      rawError: res.ok ? undefined : `Réponse vide du serveur (HTTP ${res.status}).`,
    };
  }
  try {
    const parsed = JSON.parse(rawText) as T & { error?: string };
    return {
      ok: res.ok,
      status: res.status,
      data: parsed,
      rawError: parsed?.error,
    };
  } catch {
    const looksHtml = rawText.trim().startsWith('<');
    return {
      ok: false,
      status: res.status,
      data: null,
      rawError: looksHtml
        ? `Le serveur ou proxy a renvoyé une page HTTP ${res.status} (délai dépassé ou redémarrage).`
        : `Réponse non-JSON reçue (HTTP ${res.status}).`,
    };
  }
}

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), Math.max(2000, timeoutMs));
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}
