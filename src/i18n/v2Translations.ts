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
      title: 'Conformité européenne & passeport batterie',
      subtitle:
        'Véhicules homologués route, passeport numérique de batterie conforme à la réglementation européenne, TVA incluse et filière de recyclage agréée.',
      registryTitle: 'Registre des passeports batterie',
      searchPlaceholder: 'Rechercher un numéro de passeport, de batterie ou de véhicule…',
      empty: 'Sélectionnez un passeport batterie pour consulter ses informations de traçabilité.',
      serial: 'N° Série Batterie',
      chemistry: 'Chimie',
      capacityVoltage: 'Capacité / Tension',
      carbonFootprint: 'Empreinte carbone',
      recycledContent: 'Contenu recyclé',
      linkedVin: 'Véhicule / Commande lié',
      unassigned: 'Disponible en stock',
      safetyTransport: 'Sécurité & Transport',
      matrixTitle: 'Conditions de circulation France / Allemagne',
      imprintTitle: 'Mentions légales & conservation 10 ans',
      withdrawalTitle: 'Droit de rétractation (14 jours)',
      privacyTitle: 'Confidentialité & protection des données',
      openLegal: 'Consulter le document officiel',
      merchantFeedLabel: 'Disponibilité vérifiée en temps réel',
    },
    garage: {
      title: 'Mon garage & documents officiels',
      subtitle:
        'Retrouvez les numéros de châssis, certificats de conformité (COC), garanties et passeports numériques de batterie de vos véhicules.',
      loading: 'Chargement de vos véhicules…',
      empty:
        'Aucun véhicule n’est encore rattaché à votre espace. Dès confirmation d’une commande, votre certificat de conformité (COC) et votre passeport batterie y apparaissent automatiquement.',
      printCoc: 'Imprimer le dossier / COC',
      vin: 'N° de châssis (VIN)',
      batterySerial: 'Série batterie',
      chargerSerial: 'Réf. chargeur',
      cocNumber: 'Certificat COC',
      passportTitle: 'Passeport Batterie Numérique',
      historyTitle: 'Historique atelier',
      warrantyUntil: 'Garantie jusqu’au',
    },
    product: {
      compatibleAccessories: 'Accessoires compatibles en stock',
      bomLabel: 'Disponibilité vérifiée en temps réel depuis Sélestat (France) et Munich (Allemagne)',
      reservationCardNote: 'Stock réservé 15 min pendant votre paiement sécurisé',
      reservationSepaNote: 'Stock réservé 48 h ouvrées pour votre virement bancaire',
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
        'Straßenzugelassene Fahrzeuge, digitaler Batteriepass nach EU-Standard, transparente Mehrwertsteuer und zugelassenes Recycling.',
      registryTitle: 'Batteriepass-Register',
      searchPlaceholder: 'Passnummer, Akku-Seriennr. oder Fahrzeugnummer suchen…',
      empty: 'Wählen Sie einen Batteriepass aus, um die Rückverfolgbarkeitsdaten einzusehen.',
      serial: 'Batterie-Seriennr.',
      chemistry: 'Zellchemie',
      capacityVoltage: 'Kapazität / Spannung',
      carbonFootprint: 'CO₂-Fußabdruck',
      recycledContent: 'Recyclinganteil',
      linkedVin: 'Verknüpftes Fahrzeug / Bestellung',
      unassigned: 'Sofort verfügbar',
      safetyTransport: 'Sicherheit & Transport',
      matrixTitle: 'Straßenzulassung Frankreich / Deutschland',
      imprintTitle: 'Impressum & 10-Jahres-Aufbewahrung',
      withdrawalTitle: 'Widerrufsrecht (14 Tage)',
      privacyTitle: 'Datenschutz & Privatsphäre',
      openLegal: 'Offizielles Dokument öffnen',
      merchantFeedLabel: 'Echtzeit-Verfügbarkeit geprüft',
    },
    garage: {
      title: 'Meine Garage & offizielle Unterlagen',
      subtitle:
        'Ihre Fahrgestellnummern, COC-Zertifikate, Garantien und digitalen Batteriepässe an einem Ort.',
      loading: 'Fahrzeuge werden geladen…',
      empty:
        'Noch kein Fahrzeug verknüpft. Nach bestätigter Bestellung erscheinen Ihr COC-Zertifikat und Ihr Batteriepass automatisch hier.',
      printCoc: 'Unterlagen / COC drucken',
      vin: 'Fahrgestellnummer (FIN)',
      batterySerial: 'Akku-Seriennr.',
      chargerSerial: 'Ladegerät-Nr.',
      cocNumber: 'COC-Zertifikat',
      passportTitle: 'Digitaler Batteriepass',
      historyTitle: 'Wartungshistorie',
      warrantyUntil: 'Garantie bis',
    },
    product: {
      compatibleAccessories: 'Kompatibles Zubehör auf Lager',
      bomLabel: 'Verfügbarkeit in Echtzeit geprüft ab Sélestat (Frankreich) & München (Deutschland)',
      reservationCardNote: 'Bestand 15 Min. während der sicheren Zahlung reserviert',
      reservationSepaNote: 'Bestand 48 Std. werktags für Ihre Überweisung reserviert',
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
      title: 'European Compliance & Battery Passport',
      subtitle:
        'Road-homologated vehicles, EU digital battery passport traceability, VAT-inclusive pricing, and certified recycling.',
      registryTitle: 'Battery Passport Registry',
      searchPlaceholder: 'Search passport ID, battery serial, or vehicle number…',
      empty: 'Select a battery passport to view its traceability details.',
      serial: 'Battery Serial',
      chemistry: 'Chemistry',
      capacityVoltage: 'Capacity / Voltage',
      carbonFootprint: 'Carbon Footprint',
      recycledContent: 'Recycled Content',
      linkedVin: 'Linked Vehicle / Order',
      unassigned: 'Available in stock',
      safetyTransport: 'Safety & Transport',
      matrixTitle: 'Road Homologation Guide (France / Germany)',
      imprintTitle: 'Legal Notice & 10-Year Records',
      withdrawalTitle: 'Right of Withdrawal (14 days)',
      privacyTitle: 'Privacy & Data Protection',
      openLegal: 'Open official document',
      merchantFeedLabel: 'Live availability verified',
    },
    garage: {
      title: 'My Garage & Official Documents',
      subtitle:
        'Access your frame numbers, COC certificates, warranties, and digital battery passports.',
      loading: 'Loading your vehicles…',
      empty:
        'No vehicle linked yet. Once your order is confirmed, your COC certificate and battery passport appear here automatically.',
      printCoc: 'Print Dossier / COC',
      vin: 'Frame Number (VIN)',
      batterySerial: 'Battery Serial',
      chargerSerial: 'Charger Ref.',
      cocNumber: 'COC Certificate',
      passportTitle: 'Digital Battery Passport',
      historyTitle: 'Maintenance History',
      warrantyUntil: 'Warranty until',
    },
    product: {
      compatibleAccessories: 'Compatible Accessories in Stock',
      bomLabel: 'Live availability checked from Sélestat (France) and Munich (Germany)',
      reservationCardNote: 'Stock held for 15 min during secure checkout',
      reservationSepaNote: 'Stock held for 48 business hours for bank transfer',
    },
  },
};
