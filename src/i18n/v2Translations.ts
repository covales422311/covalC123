import type { Language } from '../types/store';

export interface V2ModuleTranslations {
  nav: {
    catalog: string;
    compare: string;
    garage: string;
    compliance: string;
    darkMode: string;
    lightMode: string;
  };
  compare: {
    title: string;
    subtitle: string;
    empty: string;
    addBtn: string;
    addedBtn: string;
    specCol: string;
    homologation: string;
    range: string;
    power: string;
    topSpeed: string;
    weight: string;
    chargeTime: string;
    stock: string;
    warranty: string;
    addToCart: string;
    remove: string;
    browseCatalog: string;
    maxReached: string;
  };
  compliance: {
    title: string;
    subtitle: string;
    registryTitle: string;
    searchPlaceholder: string;
    empty: string;
    serial: string;
    chemistry: string;
    capacityVoltage: string;
    carbonFootprint: string;
    recycledContent: string;
    linkedVin: string;
    unassigned: string;
    safetyTransport: string;
    matrixTitle: string;
    imprintTitle: string;
    withdrawalTitle: string;
    privacyTitle: string;
    openLegal: string;
    merchantFeedLabel: string;
  };
  garage: {
    title: string;
    subtitle: string;
    loading: string;
    empty: string;
    printCoc: string;
    vin: string;
    batterySerial: string;
    chargerSerial: string;
    cocNumber: string;
    passportTitle: string;
    historyTitle: string;
    warrantyUntil: string;
  };
  product: {
    compatibleAccessories: string;
    bomLabel: string;
    reservationCardNote: string;
    reservationSepaNote: string;
  };
}

export const V2_TRANSLATIONS: Record<Language, V2ModuleTranslations> = {
  fr: {
    nav: {
      catalog: 'Catalogue',
      compare: 'Comparateur',
      garage: 'Garage & COC',
      compliance: 'Conformité UE',
      darkMode: 'Mode sombre',
      lightMode: 'Mode clair',
    },
    compare: {
      title: 'Comparateur côte à côte',
      subtitle:
        'Comparez jusqu’à trois véhicules électriques selon leur homologation, autonomie, puissance et disponibilité réelle.',
      empty:
        'Sélectionnez jusqu’à 3 véhicules dans le catalogue pour comparer leurs fiches techniques côte à côte.',
      addBtn: 'Comparer',
      addedBtn: 'Comparé',
      specCol: 'Caractéristique',
      homologation: 'Homologation',
      range: 'Autonomie',
      power: 'Puissance',
      topSpeed: 'Vitesse max.',
      weight: 'Poids',
      chargeTime: 'Recharge',
      stock: 'Stock réel',
      warranty: 'Garantie',
      addToCart: 'Ajouter au panier',
      remove: 'Retirer',
      browseCatalog: 'Parcourir le catalogue',
      maxReached: 'Maximum 3 véhicules dans le comparateur.',
    },
    compliance: {
      title: 'Conformité UE & Passeport Batterie',
      subtitle:
        'Règlement (UE) 2023/1542 Article 77 applicable dès le 18 février 2027, TVA OSS intracommunautaire et recyclage ADR.',
      registryTitle: 'Registre Passeports Batteries UE 2023/1542',
      searchPlaceholder: 'Rechercher un ID passeport, n° série batterie, SKU ou VIN…',
      empty: 'Sélectionnez un passeport batterie pour consulter ses métadonnées réglementaires UE.',
      serial: 'N° Série Batterie',
      chemistry: 'Chimie',
      capacityVoltage: 'Capacité / Tension',
      carbonFootprint: 'Empreinte carbone',
      recycledContent: 'Contenu recyclé',
      linkedVin: 'VIN / Commande lié',
      unassigned: 'En stock (non attribué)',
      safetyTransport: 'Sécurité & Transport',
      matrixTitle: 'Matrice d’homologation routière FR / DE',
      imprintTitle: 'Mentions légales & Archives 10 ans',
      withdrawalTitle: 'Droit de rétractation UE (14 jours)',
      privacyTitle: 'Confidentialité & RGPD',
      openLegal: 'Consulter le document officiel',
      merchantFeedLabel: 'Flux Google Merchant Center (XML stock réel)',
    },
    garage: {
      title: 'Garage personnel & Dossiers COC',
      subtitle:
        'Retrouvez vos numéros VIN, certificats de conformité (COC), garanties et passeports numériques de batterie.',
      loading: 'Chargement des dossiers véhicules…',
      empty:
        'Aucun dossier sérialisé rattaché pour le moment. Une commande confirmée génère automatiquement votre dossier VIN, COC et passeport batterie.',
      printCoc: 'Imprimer Dossier / COC',
      vin: 'VIN',
      batterySerial: 'Série Batterie',
      chargerSerial: 'ID Chargeur',
      cocNumber: 'Certificat COC',
      passportTitle: 'Passeport Batterie Numérique',
      historyTitle: 'Historique atelier',
      warrantyUntil: 'Garantie jusqu’au',
    },
    product: {
      compatibleAccessories: 'Accessoires compatibles en stock',
      bomLabel: 'Stock virtuel calculé depuis les unités sérialisées FR-SEL / DE-MUN',
      reservationCardNote: 'Réservation stock garantie 15 min (carte / PayPal / Mobile Money)',
      reservationSepaNote: 'Réservation stock garantie 48 h ouvrées (virement SEPA)',
    },
  },
  de: {
    nav: {
      catalog: 'Katalog',
      compare: 'Vergleich',
      garage: 'Garage & COC',
      compliance: 'EU-Konformität',
      darkMode: 'Dunkelmodus',
      lightMode: 'Hellmodus',
    },
    compare: {
      title: 'Direktvergleich',
      subtitle:
        'Vergleichen Sie bis zu drei Elektrofahrzeuge nach Zulassung, Reichweite, Leistung und realer Verfügbarkeit.',
      empty:
        'Wählen Sie bis zu 3 Fahrzeuge im Katalog aus, um die technischen Daten direkt zu vergleichen.',
      addBtn: 'Vergleichen',
      addedBtn: 'Im Vergleich',
      specCol: 'Merkmal',
      homologation: 'Zulassung',
      range: 'Reichweite',
      power: 'Leistung',
      topSpeed: 'Höchstgeschw.',
      weight: 'Gewicht',
      chargeTime: 'Ladezeit',
      stock: 'Realbestand',
      warranty: 'Garantie',
      addToCart: 'In den Warenkorb',
      remove: 'Entfernen',
      browseCatalog: 'Zum Katalog',
      maxReached: 'Maximal 3 Fahrzeuge im Vergleich.',
    },
    compliance: {
      title: 'EU-Konformität & Batteriepass',
      subtitle:
        'Verordnung (EU) 2023/1542 Artikel 77 ab 18. Februar 2027, OSS-USt. und ADR-Recycling.',
      registryTitle: 'EU-Batteriepass-Register 2023/1542',
      searchPlaceholder: 'Pass-ID, Batterie-Seriennr., SKU oder FIN suchen…',
      empty: 'Wählen Sie einen Batteriepass zur Einsicht der EU-Daten aus.',
      serial: 'Batterie-Seriennr.',
      chemistry: 'Zellchemie',
      capacityVoltage: 'Kapazität / Spannung',
      carbonFootprint: 'CO₂-Fußabdruck',
      recycledContent: 'Recyclinganteil',
      linkedVin: 'Verknüpfte FIN / Bestellung',
      unassigned: 'Auf Lager (frei)',
      safetyTransport: 'Sicherheit & Transport',
      matrixTitle: 'FR / DE Straßenzulassungs-Matrix',
      imprintTitle: 'Impressum & 10-Jahres-Archiv',
      withdrawalTitle: 'EU-Widerrufsrecht (14 Tage)',
      privacyTitle: 'Datenschutz & DSGVO',
      openLegal: 'Offizielles Dokument öffnen',
      merchantFeedLabel: 'Google Merchant Center Feed (XML Echtbestand)',
    },
    garage: {
      title: 'Persönliche Garage & COC-Akten',
      subtitle:
        'Ihre FIN-Nummern, COC-Zertifikate, Garantien und digitalen Batteriepässe an einem Ort.',
      loading: 'Fahrzeugakten werden geladen…',
      empty:
        'Noch keine serialisierte Fahrzeugakte verknüpft. Nach bestätigter Bestellung wird Ihre FIN-/COC-Akte automatisch erstellt.',
      printCoc: 'Akte / COC drucken',
      vin: 'FIN',
      batterySerial: 'Akku-Seriennr.',
      chargerSerial: 'Ladegerät-ID',
      cocNumber: 'COC-Zertifikat',
      passportTitle: 'Digitaler Batteriepass',
      historyTitle: 'Wartungshistorie',
      warrantyUntil: 'Garantie bis',
    },
    product: {
      compatibleAccessories: 'Kompatibles Zubehör auf Lager',
      bomLabel: 'Virtueller Bestand aus serialisierten Einheiten FR-SEL / DE-MUN',
      reservationCardNote: 'Bestandsreservierung 15 Min. (Karte / PayPal / Mobile Money)',
      reservationSepaNote: 'Bestandsreservierung 48 Std. werktags (SEPA-Überweisung)',
    },
  },
  en: {
    nav: {
      catalog: 'Catalog',
      compare: 'Compare',
      garage: 'Garage & COC',
      compliance: 'EU Compliance',
      darkMode: 'Dark mode',
      lightMode: 'Light mode',
    },
    compare: {
      title: 'Side-by-Side Comparator',
      subtitle:
        'Compare up to three electric vehicles across homologation, range, power, and real stock availability.',
      empty:
        'Select up to 3 vehicles from the catalog to compare specifications side by side.',
      addBtn: 'Compare',
      addedBtn: 'Comparing',
      specCol: 'Specification',
      homologation: 'Homologation',
      range: 'Range',
      power: 'Power',
      topSpeed: 'Top Speed',
      weight: 'Weight',
      chargeTime: 'Charge Time',
      stock: 'Real Stock',
      warranty: 'Warranty',
      addToCart: 'Add to Cart',
      remove: 'Remove',
      browseCatalog: 'Browse Catalog',
      maxReached: 'Maximum 3 vehicles in comparator.',
    },
    compliance: {
      title: 'EU Compliance & Battery Passport',
      subtitle:
        'Regulation (EU) 2023/1542 Article 77 effective 18 February 2027, OSS VAT, and ADR recycling.',
      registryTitle: 'EU 2023/1542 Battery Passport Registry',
      searchPlaceholder: 'Search passport ID, battery serial, SKU, or VIN…',
      empty: 'Select a battery passport to inspect its regulated EU metadata.',
      serial: 'Battery Serial',
      chemistry: 'Chemistry',
      capacityVoltage: 'Capacity / Voltage',
      carbonFootprint: 'Carbon Footprint',
      recycledContent: 'Recycled Content',
      linkedVin: 'Linked VIN / Order',
      unassigned: 'In stock (unassigned)',
      safetyTransport: 'Safety & Transport',
      matrixTitle: 'FR / DE Road Homologation Matrix',
      imprintTitle: 'Legal Notice & 10-Year Archive',
      withdrawalTitle: 'EU Right of Withdrawal (14d)',
      privacyTitle: 'Privacy & GDPR',
      openLegal: 'Open official document',
      merchantFeedLabel: 'Google Merchant Center XML Feed (live stock)',
    },
    garage: {
      title: 'Personal Garage & COC Dossiers',
      subtitle:
        'Access your VINs, COC certificates, warranties, and EU digital battery passports.',
      loading: 'Loading vehicle dossiers…',
      empty:
        'No serialized vehicle dossiers linked yet. Confirming an order automatically generates your VIN, COC, and battery passport dossier.',
      printCoc: 'Print Dossier / COC',
      vin: 'VIN',
      batterySerial: 'Battery Serial',
      chargerSerial: 'Charger ID',
      cocNumber: 'COC Certificate',
      passportTitle: 'Digital Battery Passport',
      historyTitle: 'Maintenance History',
      warrantyUntil: 'Warranty until',
    },
    product: {
      compatibleAccessories: 'Compatible Accessories in Stock',
      bomLabel: 'Virtual stock calculated from FR-SEL / DE-MUN serialized units',
      reservationCardNote: '15-min stock hold (Card / PayPal / Mobile Money)',
      reservationSepaNote: '48 business-hour stock hold (SEPA bank transfer)',
    },
  },
};
