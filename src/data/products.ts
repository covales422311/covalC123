import type { Product } from '../types/store.ts';
import { EXTRA_CATEGORY_PRODUCTS } from './extraCategoryProducts.ts';

export const PRODUCTS: Product[] = [
  // ================= 3 VÉLOS ÉLECTRIQUES =================
  {
    id: 'coval-urban-glide-s7',
    sku: 'CEC-EB-S7',
    category: 'ebikes',
    name: {
      fr: 'Urban Glide S7 — Courroie Carbone',
      de: 'Urban Glide S7 — Carbon-Riemenantrieb',
      en: 'Urban Glide S7 — Carbon Belt Drive',
    },
    subtitle: {
      fr: 'Vélo électrique urbain léger · Moteur central 250W · Courroie carbone Gates',
      de: 'Leichtes City-E-Bike · 250W Mittelmotor · Gates Carbon-Riemen',
      en: 'Lightweight urban e-bike · 250W mid-drive · Gates carbon belt',
    },
    description: {
      fr: 'Conçu pour les trajets quotidiens exigeants, l’Urban Glide S7 associe une transmission par courroie carbone Gates sans entretien à un moteur central silencieux de 85 Nm. Assemblé et calibré dans notre atelier en France avec freins à disque hydrauliques et éclairage automatique StVZO.',
      de: 'Entwickelt für anspruchsvolle Pendlerstrecken: Das Urban Glide S7 kombiniert einen wartungsfreien Gates Carbon-Riemenantrieb mit einem leisen 85 Nm Mittelmotor. In unserer französischen Werkstatt endmontiert und mit hydraulischen Scheibenbremsen ausgestattet.',
      en: 'Engineered for daily commuting, the Urban Glide S7 pairs a maintenance-free Gates carbon belt drive with a whisper-quiet 85 Nm mid-drive motor. Assembled and calibrated at our French workshop with hydraulic disc brakes and automatic StVZO lighting.',
    },
    priceEur: 1843,
    weightKg: 20.8,
    image: '/src/assets/images/bike_urban_pro_1795076866358.jpg',
    gallery: [
      '/src/assets/images/bike_urban_pro_1795076866358.jpg',
      '/src/assets/images/hero_coval_mobility_1795076865885.jpg',
      '/src/assets/images/acc_battery_pack_1795076866101.jpg',
    ],
    inStock: true,
    stockCount: 14,
    rating: 4.9,
    reviewCount: 128,
    homologation: {
      fr: 'CE EN 15194 · VAE 25 km/h',
      de: 'CE EN 15194 · Pedelec 25 km/h',
      en: 'CE EN 15194 · EPAC 25 km/h',
    },
    deliveryWindow: {
      fr: 'Livraison assurée en 48–72h ouvrées',
      de: 'Versicherter Versand in 48–72 Std.',
      en: 'Insured delivery in 48–72 business hours',
    },
    warranty: {
      fr: 'Garantie 2 ans cadre, moteur & batterie (SAV France)',
      de: '2 Jahre Garantie auf Rahmen, Motor & Akku',
      en: '2-year warranty on frame, motor & battery',
    },
    highlights: {
      range: { fr: '120 km', de: '120 km', en: '120 km' },
      maxSpeed: { fr: '25 km/h', de: '25 km/h', en: '25 km/h' },
      power: { fr: '250 W (85 Nm)', de: '250 W (85 Nm)', en: '250 W (85 Nm)' },
      weight: { fr: '20,8 kg', de: '20,8 kg', en: '20.8 kg' },
      chargingTime: { fr: '3h30 (4A)', de: '3,5 Std. (4A)', en: '3.5h (4A)' },
    },
    colorOptions: [
      {
        id: 'anthracite',
        label: { fr: 'Gris Anthracite Mat', de: 'Anthrazit Matt', en: 'Matte Charcoal' },
        colorHex: '#27272A',
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: 'arctic-slate',
        label: { fr: 'Ardoise Satinée', de: 'Schiefer Satin', en: 'Satin Slate' },
        colorHex: '#475569',
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: 'copper-bronze',
        label: { fr: 'Bronze Métallisé', de: 'Bronze Metallic', en: 'Metallic Bronze' },
        colorHex: '#92400E',
        priceDeltaEur: 67,
        inStock: false,
      },
    ],
    batteryOptions: [
      {
        id: '630wh',
        label: { fr: '630 Wh (120 km)', de: '630 Wh (120 km)', en: '630 Wh (120 km)' },
        rangeOverride: { fr: '120 km', de: '120 km', en: '120 km' },
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: '750wh',
        label: { fr: '750 Wh (145 km)', de: '750 Wh (145 km)', en: '750 Wh (145 km)' },
        rangeOverride: { fr: '145 km', de: '145 km', en: '145 km' },
        priceDeltaEur: 178,
        inStock: false,
      },
    ],
    specs: [
      {
        label: { fr: 'Autonomie', de: 'Reichweite', en: 'Range' },
        value: { fr: '120 km (630 Wh) · jusqu’à 145 km (750 Wh)', de: '120 km (630 Wh) · bis zu 145 km (750 Wh)', en: '120 km (630 Wh) · up to 145 km (750 Wh)' },
      },
      {
        label: { fr: 'Vitesse maximale', de: 'Höchstgeschwindigkeit', en: 'Max Speed' },
        value: { fr: '25 km/h (assistance progressive normée)', de: '25 km/h (Pedelec-Abregelung)', en: '25 km/h (regulated pedal assist)' },
      },
      {
        label: { fr: 'Puissance moteur', de: 'Motorleistung', en: 'Motor Power' },
        value: { fr: '250 W nominal · Moteur central 85 Nm avec capteur de couple', de: '250 W Nennleistung · 85 Nm Mittelmotor', en: '250 W rated · 85 Nm mid-drive torque sensor' },
      },
      {
        label: { fr: 'Poids', de: 'Gewicht', en: 'Weight' },
        value: { fr: '20,8 kg (batterie incluse) · Charge max 140 kg', de: '20,8 kg (inkl. Akku) · Zul. Gesamtgewicht 140 kg', en: '20.8 kg (incl. battery) · Max load 140 kg' },
      },
      {
        label: { fr: 'Homologation européenne CE', de: 'EU/CE-Zulassung', en: 'EU CE Homologation' },
        value: { fr: 'Conforme CE EN 15194 · Éligible subventions vélo France / UE', de: 'CE EN 15194 konform · EU-zertifiziert', en: 'CE EN 15194 certified · EU grant eligible' },
      },
      {
        label: { fr: 'Transmission & Freins', de: 'Antrieb & Bremsen', en: 'Drivetrain & Brakes' },
        value: { fr: 'Courroie carbone Gates CDX · Disques hydrauliques Shimano 180/160 mm', de: 'Gates CDX Carbon-Riemen · Shimano MT410 180/160 mm', en: 'Gates CDX carbon belt · Shimano 180/160 mm hydraulic discs' },
      },
    ],
    reviews: [
      {
        id: 'rev-s7-1',
        author: 'Marc-Antoine Delacroix',
        location: 'Lyon, FR',
        rating: 5,
        date: '2026-10-18',
        verified: true,
        title: {
          fr: 'Silencieux, fluide et prêt à rouler dès le déballage',
          de: 'Leise, geschmeidig und sofort fahrbereit',
          en: 'Whisper-quiet, smooth, and ready to ride out of the box',
        },
        comment: {
          fr: 'Reçu en 48h. Aucun réglage hasardeux à faire : freins purgés et courroie parfaitement tendue. Je fais 26 km par jour entre Confluence et Villeurbanne, je recharge tous les 4 jours.',
          de: 'Nach 48 Stunden geliefert. Perfekt eingestellt ab Werk. Ich fahre täglich 26 km und lade nur alle 4 Tage.',
          en: 'Delivered in 48 hours. Zero guesswork setup—brakes bled and belt tensioned properly. I ride 26 km daily and only charge every 4 days.',
        },
      },
      {
        id: 'rev-s7-2',
        author: 'Katrin Weber',
        location: 'Freiburg, DE',
        rating: 5,
        date: '2026-09-29',
        verified: true,
        title: {
          fr: 'Finition exemplaire et livraison rapide en Allemagne',
          de: 'Erstklassige Verarbeitung und schneller Versand nach Deutschland',
          en: 'Superb finish and fast cross-border delivery to Germany',
        },
        comment: {
          fr: 'Livraison vers Fribourg sans encombre. La facture conforme et le support technique en allemand ont été très appréciés.',
          de: 'Lieferung nach Freiburg verlief reibungslos. Die Kommunikation auf Deutsch und die Steifigkeit des Rahmens überzeugen.',
          en: 'Smooth shipping to Freiburg. Clean documentation and very stiff, reassuring frame geometry.',
        },
      },
    ],
  },
  {
    id: 'coval-terra-trek-x9',
    sku: 'CEC-EB-X9',
    category: 'ebikes',
    name: {
      fr: 'Terra Trek X9 — Tout-Chemin',
      de: 'Terra Trek X9 — All-Road Trekking',
      en: 'Terra Trek X9 — All-Road Trekking',
    },
    subtitle: {
      fr: 'VAE polyvalent longue distance · Couple 90 Nm · Fourche hydraulique 100 mm',
      de: 'Langstrecken-Trekking-E-Bike · 90 Nm · 100 mm Federgabel',
      en: 'Long-range trekking e-bike · 90 Nm torque · 100 mm suspension fork',
    },
    description: {
      fr: 'Taillé pour les routes départementales, chemins forestiers et grands trajets périurbains, le Terra Trek X9 embarque une batterie haute capacité offrant jusqu’à 155 km d’autonomie, associée à des pneus anti-crevaison Schwalbe et un dérailleur Shimano Deore 10 vitesses.',
      de: 'Gebaut für Landstraßen, Waldwege und weite Pendelstrecken: Das Terra Trek X9 bietet bis zu 155 km Reichweite, pannensichere Schwalbe-Bereifung und eine präzise Shimano Deore 10-Gang-Schaltung.',
      en: 'Built for country roads, gravel trails, and extended commutes, the Terra Trek X9 packs a high-capacity battery delivering up to 155 km of range, Schwalbe puncture-resistant tires, and Shimano Deore 10-speed gearing.',
    },
    priceEur: 2139,
    weightKg: 23.2,
    image: '/src/assets/images/bike_trekking_allroad_1795076865960.jpg',
    gallery: [
      '/src/assets/images/bike_trekking_allroad_1795076865960.jpg',
      '/src/assets/images/bike_urban_pro_1795076866358.jpg',
      '/src/assets/images/acc_battery_pack_1795076866101.jpg',
    ],
    inStock: true,
    stockCount: 9,
    rating: 4.8,
    reviewCount: 74,
    homologation: {
      fr: 'CE EN 15194 · VAE 25 km/h',
      de: 'CE EN 15194 · Pedelec 25 km/h',
      en: 'CE EN 15194 · EPAC 25 km/h',
    },
    deliveryWindow: {
      fr: 'Livraison assurée en 48–72h ouvrées',
      de: 'Versicherter Versand in 48–72 Std.',
      en: 'Insured delivery in 48–72 business hours',
    },
    warranty: {
      fr: 'Garantie 2 ans pièces & batterie en France',
      de: '2 Jahre Vollgarantie auf Teile & Akku',
      en: '2-year full parts & battery warranty',
    },
    highlights: {
      range: { fr: '145 km', de: '145 km', en: '145 km' },
      maxSpeed: { fr: '25 km/h', de: '25 km/h', en: '25 km/h' },
      power: { fr: '250 W (90 Nm)', de: '250 W (90 Nm)', en: '250 W (90 Nm)' },
      weight: { fr: '23,2 kg', de: '23,2 kg', en: '23.2 kg' },
      chargingTime: { fr: '4h00 (4A)', de: '4,0 Std. (4A)', en: '4.0h (4A)' },
    },
    colorOptions: [
      {
        id: 'forest-green',
        label: { fr: 'Vert Forêt Mat', de: 'Waldgrün Matt', en: 'Matte Forest Green' },
        colorHex: '#334B42',
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: 'obsidian-black',
        label: { fr: 'Noir Obsidienne', de: 'Obsidianschwarz', en: 'Obsidian Black' },
        colorHex: '#18181B',
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    batteryOptions: [
      {
        id: '750wh',
        label: { fr: '750 Wh (145 km)', de: '750 Wh (145 km)', en: '750 Wh (145 km)' },
        rangeOverride: { fr: '145 km', de: '145 km', en: '145 km' },
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: '840wh',
        label: { fr: '840 Wh Dual (155 km)', de: '840 Wh (155 km)', en: '840 Wh (155 km)' },
        rangeOverride: { fr: '155 km', de: '155 km', en: '155 km' },
        priceDeltaEur: 215,
        inStock: true,
      },
    ],
    specs: [
      {
        label: { fr: 'Autonomie', de: 'Reichweite', en: 'Range' },
        value: { fr: '145 km (750 Wh) · 155 km (840 Wh)', de: '145 km (750 Wh) · 155 km (840 Wh)', en: '145 km (750 Wh) · 155 km (840 Wh)' },
      },
      {
        label: { fr: 'Vitesse maximale', de: 'Höchstgeschwindigkeit', en: 'Max Speed' },
        value: { fr: '25 km/h (assistance capteur de couple)', de: '25 km/h', en: '25 km/h' },
      },
      {
        label: { fr: 'Puissance moteur', de: 'Motorleistung', en: 'Motor Power' },
        value: { fr: '250 W · Couple maximal 90 Nm · 5 modes', de: '250 W · 90 Nm Drehmoment · 5 Stufen', en: '250 W · 90 Nm torque · 5 modes' },
      },
      {
        label: { fr: 'Poids', de: 'Gewicht', en: 'Weight' },
        value: { fr: '23,2 kg · Porte-bagages MIK HD 27 kg', de: '23,2 kg · MIK HD Träger 27 kg', en: '23.2 kg · MIK HD 27 kg rack' },
      },
      {
        label: { fr: 'Homologation européenne CE', de: 'EU/CE-Zulassung', en: 'EU CE Homologation' },
        value: { fr: 'CE EN 15194 · Directive Machines 2006/42/CE', de: 'CE EN 15194 · Maschinenrichtlinie', en: 'CE EN 15194 · Machinery Directive' },
      },
      {
        label: { fr: 'Suspension & Pneus', de: 'Federung & Reifen', en: 'Suspension & Tires' },
        value: { fr: 'Fourche hydraulique 100 mm · Schwalbe G-One 28 × 2.0"', de: '100 mm Federgabel · Schwalbe G-One 28"', en: '100 mm hydraulic fork · Schwalbe G-One 28"' },
      },
    ],
    reviews: [
      {
        id: 'rev-x9-1',
        author: 'Sébastien Girard',
        location: 'Annecy, FR',
        rating: 5,
        date: '2026-10-04',
        verified: true,
        title: {
          fr: 'Couple impressionnant dans les montées de Haute-Savoie',
          de: 'Beeindruckendes Drehmoment an steilen Anstiegen',
          en: 'Effortless climbing torque on Alpine hills',
        },
        comment: {
          fr: 'Avec 90 Nm et la batterie de 750 Wh, j’enchaîne les cols autour du lac d’Annecy sans angoisse d’autonomie. Très rassurant en descente grâce aux freins 180 mm.',
          de: 'Mit 90 Nm und dem 750 Wh Akku meistere ich jede Steigung rund um Annecy mühelos.',
          en: 'With 90 Nm and the 750 Wh pack, climbing around Lake Annecy feels effortless. Strong braking confidence on descents.',
        },
      },
    ],
  },
  {
    id: 'coval-fold-cargo-c4',
    sku: 'CEC-EB-C4',
    category: 'ebikes',
    name: {
      fr: 'Fold Cargo C4 — Pliant & Utilitaire',
      de: 'Fold Cargo C4 — Falt- & Cargo-Bike',
      en: 'Fold Cargo C4 — Folding Cargo',
    },
    subtitle: {
      fr: 'Pliant en 15 sec · Porte-bagages renforcé 45 kg · Roues 20"',
      de: 'In 15 Sek. faltbar · Verstärkter 45 kg Gepäckträger · 20"-Räder',
      en: '15-sec folding chassis · Reinforced 45 kg rear carrier · 20" wheels',
    },
    description: {
      fr: 'Pensé pour l’intermodalité train + ville ou les camping-cars, le Fold Cargo C4 offre une capacité de chargement rare sur un châssis pliant rigide. Livré avec béquille double centrale et éclairage intégré.',
      de: 'Ideal für Pendler mit Bahnanschluss oder Wohnmobile: Das Fold Cargo C4 vereint hohe Zuladung mit einem verwindungssteifen Faltrahmen.',
      en: 'Built for multimodal train-and-city commutes or campervans, the Fold Cargo C4 combines heavy-duty carrying capacity with a stiff 15-second folding alloy frame.',
    },
    priceEur: 1399,
    weightKg: 22.4,
    image: '/src/assets/images/bike_cargo_compact_1795076865534.jpg',
    gallery: [
      '/src/assets/images/bike_cargo_compact_1795076865534.jpg',
      '/src/assets/images/hero_coval_mobility_1795076865885.jpg',
      '/src/assets/images/acc_smart_helmet_1795076866238.jpg',
    ],
    inStock: false,
    stockCount: 0,
    rating: 4.7,
    reviewCount: 62,
    homologation: {
      fr: 'CE EN 15194 · VAE 25 km/h',
      de: 'CE EN 15194 · Pedelec 25 km/h',
      en: 'CE EN 15194 · EPAC 25 km/h',
    },
    deliveryWindow: {
      fr: 'Disponible sur réservation / précommande (15 jours)',
      de: 'Auf Vorbestellung / Reservierung verfügbar (15 Tage)',
      en: 'Available on reservation / pre-order (15 days)',
    },
    warranty: {
      fr: 'Garantie 2 ans constructeur',
      de: '2 Jahre Herstellergarantie',
      en: '2-year manufacturer warranty',
    },
    highlights: {
      range: { fr: '85 km', de: '85 km', en: '85 km' },
      maxSpeed: { fr: '25 km/h', de: '25 km/h', en: '25 km/h' },
      power: { fr: '250 W (60 Nm)', de: '250 W (60 Nm)', en: '250 W (60 Nm)' },
      weight: { fr: '22,4 kg', de: '22,4 kg', en: '22.4 kg' },
      chargingTime: { fr: '3h15 (3A)', de: '3,25 Std. (3A)', en: '3.25h (3A)' },
    },
    colorOptions: [
      {
        id: 'pearl-white',
        label: { fr: 'Blanc Nacré & Cuir Tan', de: 'Perlweiß & Tan-Sattel', en: 'Pearl White & Tan' },
        colorHex: '#E5E7EB',
        priceDeltaEur: 0,
        inStock: false,
      },
      {
        id: 'mineral-gray',
        label: { fr: 'Gris Minéral', de: 'Mineralgrau', en: 'Mineral Gray' },
        colorHex: '#64748B',
        priceDeltaEur: 0,
        inStock: false,
      },
    ],
    batteryOptions: [
      {
        id: '504wh',
        label: { fr: '504 Wh (85 km)', de: '504 Wh (85 km)', en: '504 Wh (85 km)' },
        rangeOverride: { fr: '85 km', de: '85 km', en: '85 km' },
        priceDeltaEur: 0,
        inStock: false,
      },
      {
        id: '672wh',
        label: { fr: '672 Wh (110 km)', de: '672 Wh (110 km)', en: '672 Wh (110 km)' },
        rangeOverride: { fr: '110 km', de: '110 km', en: '110 km' },
        priceDeltaEur: 133,
        inStock: false,
      },
    ],
    specs: [
      {
        label: { fr: 'Autonomie', de: 'Reichweite', en: 'Range' },
        value: { fr: '85 km (504 Wh) · 110 km (672 Wh)', de: '85 km (504 Wh) · 110 km (672 Wh)', en: '85 km (504 Wh) · 110 km (672 Wh)' },
      },
      {
        label: { fr: 'Vitesse maximale', de: 'Höchstgeschwindigkeit', en: 'Max Speed' },
        value: { fr: '25 km/h', de: '25 km/h', en: '25 km/h' },
      },
      {
        label: { fr: 'Puissance moteur', de: 'Motorleistung', en: 'Motor Power' },
        value: { fr: '250 W brushless moyeu arrière · 60 Nm', de: '250 W Heckmotor bürstenlos · 60 Nm', en: '250 W brushless rear hub · 60 Nm' },
      },
      {
        label: { fr: 'Poids', de: 'Gewicht', en: 'Weight' },
        value: { fr: '22,4 kg · Dimensions plié 89 × 46 × 74 cm', de: '22,4 kg · Faltmaß 89 × 46 × 74 cm', en: '22.4 kg · Folded 89 × 46 × 74 cm' },
      },
      {
        label: { fr: 'Homologation européenne CE', de: 'EU/CE-Zulassung', en: 'EU CE Homologation' },
        value: { fr: 'CE EN 15194 · Charnière double verrouillage certifiée', de: 'CE EN 15194 · Geprüftes Faltscharnier', en: 'CE EN 15194 · Certified dual-lock hinge' },
      },
    ],
    reviews: [
      {
        id: 'rev-c4-1',
        author: 'Claire Moreau',
        location: 'Nantes, FR',
        rating: 5,
        date: '2026-09-12',
        verified: true,
        title: {
          fr: 'Rentre dans le coffre et porte toutes les courses',
          de: 'Passt in den Kofferraum und trägt den Wocheneinkauf',
          en: 'Fits in our car trunk and carries weekly groceries',
        },
        comment: {
          fr: 'Très stable grâce aux pneus larges 20 pouces et à la béquille double. Le pliage prend littéralement 15 secondes.',
          de: 'Sehr stabil durch die breiten 20-Zoll-Reifen und den Doppelständer.',
          en: 'Very stable thanks to wide 20-inch tires and the dual kickstand. Folds in 15 seconds flat.',
        },
      },
    ],
  },

  // ================= 3 QUADRICYCLES LÉGERS À MOTEUR =================
  {
    id: 'coval-quad-city-e2',
    sku: 'CEC-L6E-E2',
    category: 'quadricycles',
    name: {
      fr: 'Quad City E2 — Quadricycle Léger L6e',
      de: 'Quad City E2 — L6e Leichtkraftfahrzeug',
      en: 'Quad City E2 — L6e Light Quadricycle',
    },
    subtitle: {
      fr: 'Sans permis (dès 14 ans AM) · 2 places · Chauffage & toit panoramique',
      de: 'Führerscheinfrei (Klasse AM) · 2-Sitzer · Heizung & Panoramadach',
      en: 'AM category (from age 14 FR) · 2 seats · Cabin heater & glass roof',
    },
    description: {
      fr: 'Alternative sûre et abritée aux deux-roues, le Quad City E2 est un quadricycle léger à moteur électrique homologué L6e (45 km/h). Habitacle fermé deux places avec vitres électriques, caméra de recul, chauffage céramique et recharge directe sur prise domestique 230V.',
      de: 'Die wetterfeste Alternative zum Roller: Der Quad City E2 ist ein vollverkleidetes L6e-Elektrofahrzeug (45 km/h) mit 2 Sitzen, elektrischen Fensterhebern, Rückfahrkamera, Heizung und Aufladung an jeder 230V-Steckdose.',
      en: 'A weather-protected, safe alternative to two-wheelers, the Quad City E2 is a street-legal L6e electric light quadricycle (45 km/h). Features an enclosed two-seat cabin with power windows, rearview camera, cabin heater, and standard 230V household charging.',
    },
    priceEur: 6653,
    weightKg: 425,
    image: '/src/assets/images/quad_urban_l6e_1795076866352.jpg',
    gallery: [
      '/src/assets/images/quad_urban_l6e_1795076866352.jpg',
      '/src/assets/images/hero_coval_mobility_1795076865885.jpg',
      '/src/assets/images/acc_wallbox_charger_1795079604343.jpg',
    ],
    inStock: true,
    stockCount: 5,
    rating: 4.9,
    reviewCount: 49,
    homologation: {
      fr: 'CE / Règlement UE 168/2013 · Catégorie L6e-BP',
      de: 'CE / EU-Verordnung 168/2013 · Klasse L6e-BP',
      en: 'CE / EU Reg 168/2013 · L6e-BP Approval',
    },
    deliveryWindow: {
      fr: 'Livraison par transporteur spécialisé en 5–7 j. ouvrés',
      de: 'Speditionslieferung frei Haus in 5–7 Werktagen',
      en: 'Specialized enclosed carrier delivery in 5–7 business days',
    },
    warranty: {
      fr: 'Garantie 2 ans véhicule & batterie LFP (SAV France)',
      de: '2 Jahre Fahrzeug- & LFP-Batteriegarantie',
      en: '2-year vehicle & LFP battery warranty',
    },
    highlights: {
      range: { fr: '150 km', de: '150 km', en: '150 km' },
      maxSpeed: { fr: '45 km/h', de: '45 km/h', en: '45 km/h' },
      power: { fr: '6 kW (72V)', de: '6 kW (72V)', en: '6 kW (72V)' },
      weight: { fr: '425 kg', de: '425 kg', en: '425 kg' },
      chargingTime: { fr: '5h30 (230V)', de: '5,5 Std. (230V)', en: '5.5h (230V)' },
    },
    colorOptions: [
      {
        id: 'midnight-blue',
        label: { fr: 'Bleu Nuit Métallisé', de: 'Mitternachtsblau Metallic', en: 'Metallic Midnight Blue' },
        colorHex: '#334E68',
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: 'titanium-slate',
        label: { fr: 'Gris Titane', de: 'Titangrau', en: 'Titanium Gray' },
        colorHex: '#475569',
        priceDeltaEur: 185,
        inStock: true,
      },
      {
        id: 'crimson-matte',
        label: { fr: 'Rouge Carmin', de: 'Karminrot', en: 'Crimson Red' },
        colorHex: '#991B1B',
        priceDeltaEur: 259,
        inStock: false,
      },
    ],
    batteryOptions: [
      {
        id: 'lfp-10kwh',
        label: { fr: 'LFP 10,4 kWh (150 km)', de: 'LFP 10,4 kWh (150 km)', en: 'LFP 10.4 kWh (150 km)' },
        rangeOverride: { fr: '150 km', de: '150 km', en: '150 km' },
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: 'lfp-13kwh',
        label: { fr: 'LFP 13,2 kWh (190 km)', de: 'LFP 13,2 kWh (190 km)', en: 'LFP 13.2 kWh (190 km)' },
        rangeOverride: { fr: '190 km', de: '190 km', en: '190 km' },
        priceDeltaEur: 659,
        inStock: false,
      },
    ],
    specs: [
      {
        label: { fr: 'Autonomie', de: 'Reichweite', en: 'Range' },
        value: { fr: '150 km (LFP 10,4 kWh) · 190 km (13,2 kWh)', de: '150 km (10,4 kWh) · 190 km (13,2 kWh)', en: '150 km (10.4 kWh) · 190 km (13.2 kWh)' },
      },
      {
        label: { fr: 'Vitesse maximale', de: 'Höchstgeschwindigkeit', en: 'Max Speed' },
        value: { fr: '45 km/h (limitation réglementaire L6e)', de: '45 km/h (gesetzlich L6e)', en: '45 km/h (L6e legal limit)' },
      },
      {
        label: { fr: 'Puissance moteur', de: 'Motorleistung', en: 'Motor Power' },
        value: { fr: '6 kW nominaux (8,2 ch) · Moteur synchrone 72V', de: '6 kW Nennleistung · 72V Synchronmotor', en: '6 kW continuous · 72V synchronous motor' },
      },
      {
        label: { fr: 'Poids', de: 'Gewicht', en: 'Weight' },
        value: { fr: '425 kg à vide (hors batterie L6e) · Coffre 280 L', de: '425 kg Leergewicht (o. Akku) · 280 L Kofferraum', en: '425 kg curb weight (excl. battery) · 280 L boot' },
      },
      {
        label: { fr: 'Homologation européenne CE', de: 'EU/CE-Zulassung', en: 'EU CE Homologation' },
        value: { fr: 'CE L6e-BP (Règlement UE 168/2013) · Certificat CoC inclus', de: 'CE L6e-BP (EU 168/2013) · inkl. CoC-Dokument', en: 'CE L6e-BP (EU 168/2013) · CoC Certificate included' },
      },
      {
        label: { fr: 'Recharge & Équipements', de: 'Laden & Ausstattung', en: 'Charging & Cabin' },
        value: { fr: 'Prise 230V 16A (5h30) · Caméra de recul, chauffage 1 200W, 4 disques', de: '230V Schuko (5,5 Std.) · Rückfahrkamera, Heizung 1.200W', en: '230V socket (5.5h) · Rearview cam, 1200W heater, 4 discs' },
      },
    ],
    reviews: [
      {
        id: 'rev-e2-1',
        author: 'Jean-Philippe Laurent',
        location: 'Bordeaux, FR',
        rating: 5,
        date: '2026-10-22',
        verified: true,
        title: {
          fr: 'Idéal pour les trajets périurbains toute l’année au sec',
          de: 'Perfekt für trockenes Pendeln das ganze Jahr über',
          en: 'Ideal dry all-weather commuter for suburban trips',
        },
        comment: {
          fr: 'Livré devant la maison avec tous les documents d’immatriculation prêts. Chauffage efficace dès les premiers kilomètres et autonomie réelle mesurée autour de 135 km.',
          de: 'Fertig für die Zulassung nach Hause geliefert. Heizung arbeitet schnell, reale Reichweite rund 135 km.',
          en: 'Delivered to our driveway with registration paperwork ready. Cabin heater warms up fast and real range averages 135 km.',
        },
      },
      {
        id: 'rev-e2-2',
        author: 'Thomas Baumann',
        location: 'Zürich, CH',
        rating: 5,
        date: '2026-09-15',
        verified: true,
        title: {
          fr: 'Très bien fini, facile à garer en centre-ville',
          de: 'Sehr sauber verarbeitet, perfekt für die Zürcher Innenstadt',
          en: 'Solid build quality, effortless city parking',
        },
        comment: {
          fr: 'Le service client en France a géré le certificat CoC pour l’immatriculation suisse sans aucun souci.',
          de: 'Der französische Kundendienst hat das CoC-Dokument für die Schweizer Zulassung problemlos bereitgestellt.',
          en: 'French customer support handled the Swiss CoC registration paperwork smoothly.',
        },
      },
    ],
  },
  {
    id: 'coval-quad-touring-gt4',
    sku: 'CEC-L6E-GT4',
    category: 'quadricycles',
    name: {
      fr: 'Quad Touring GT4 — Coupé L6e',
      de: 'Quad Touring GT4 — L6e Coupé',
      en: 'Quad Touring GT4 — L6e Touring',
    },
    subtitle: {
      fr: 'Édition Grand Confort L6e · Suspension indépendante · Climatisation & GPS',
      de: 'Komfort-Edition L6e · Einzelradaufhängung · Klima & Navigation',
      en: 'Comfort Edition L6e · Independent suspension · A/C & Navigation',
    },
    description: {
      fr: 'Le Quad Touring GT4 repousse les standards du quadricycle léger sans permis : insonorisation renforcée, suspension à 4 roues indépendantes MacPherson, jantes alliage 15 pouces, climatisation réversible et phares Full LED de série.',
      de: 'Das Quad Touring GT4 setzt neue Maßstäbe in der L6e-Klasse: verstärkte Geräuschdämmung, MacPherson-Einzelradaufhängung, 15-Zoll-Leichtmetallfelgen, Klimaanlage und Voll-LED-Scheinwerfer.',
      en: 'The Quad Touring GT4 elevates the licence-free L6e class with acoustic cabin insulation, 4-wheel independent MacPherson suspension, 15-inch alloy wheels, reversible A/C, and standard Full-LED headlights.',
    },
    priceEur: 7319,
    weightKg: 425,
    image: '/src/assets/images/quad_touring_gt4_1795079604401.jpg',
    gallery: [
      '/src/assets/images/quad_touring_gt4_1795079604401.jpg',
      '/src/assets/images/quad_urban_l6e_1795076866352.jpg',
      '/src/assets/images/acc_wallbox_charger_1795079604343.jpg',
    ],
    inStock: false,
    stockCount: 0,
    rating: 4.9,
    reviewCount: 27,
    homologation: {
      fr: 'CE / Règlement UE 168/2013 · Catégorie L6e-BP',
      de: 'CE / EU-Verordnung 168/2013 · Klasse L6e-BP',
      en: 'CE / EU Reg 168/2013 · L6e-BP Approval',
    },
    deliveryWindow: {
      fr: 'Disponible sur réservation / précommande (15 jours)',
      de: 'Auf Vorbestellung / Reservierung verfügbar (15 Tage)',
      en: 'Available on reservation / pre-order (15 days)',
    },
    warranty: {
      fr: 'Garantie 2 ans constructeur & assistance dépannage 0 km',
      de: '2 Jahre Werksgarantie inkl. Pannenhilfe',
      en: '2-year warranty & roadside assistance',
    },
    highlights: {
      range: { fr: '175 km', de: '175 km', en: '175 km' },
      maxSpeed: { fr: '45 km/h', de: '45 km/h', en: '45 km/h' },
      power: { fr: '6 kW (Peak 9 kW)', de: '6 kW (Peak 9 kW)', en: '6 kW (9 kW peak)' },
      weight: { fr: '425 kg', de: '425 kg', en: '425 kg' },
      chargingTime: { fr: '4h30 (3,7 kW)', de: '4,5 Std. (3,7 kW)', en: '4.5h (3.7 kW)' },
    },
    colorOptions: [
      {
        id: 'pearl-bi-tone',
        label: { fr: 'Blanc Nacré / Toit Noir', de: 'Perlweiß / Dach Schwarz', en: 'Pearl White / Black Roof' },
        colorHex: '#F1F5F9',
        priceDeltaEur: 0,
        inStock: false,
      },
      {
        id: 'graphite-bi-tone',
        label: { fr: 'Gris Nardo / Toit Noir', de: 'Nardograu / Dach Schwarz', en: 'Nardo Gray / Black Roof' },
        colorHex: '#64748B',
        priceDeltaEur: 141,
        inStock: false,
      },
    ],
    batteryOptions: [
      {
        id: 'lfp-12kwh',
        label: { fr: 'LFP 12,0 kWh (175 km)', de: 'LFP 12,0 kWh (175 km)', en: 'LFP 12.0 kWh (175 km)' },
        rangeOverride: { fr: '175 km', de: '175 km', en: '175 km' },
        priceDeltaEur: 0,
        inStock: false,
      },
      {
        id: 'lfp-15kwh',
        label: { fr: 'LFP 15,0 kWh (210 km)', de: 'LFP 15,0 kWh (210 km)', en: 'LFP 15.0 kWh (210 km)' },
        rangeOverride: { fr: '210 km', de: '210 km', en: '210 km' },
        priceDeltaEur: 814,
        inStock: false,
      },
    ],
    specs: [
      {
        label: { fr: 'Autonomie', de: 'Reichweite', en: 'Range' },
        value: { fr: '175 km (12 kWh) · 210 km (15 kWh LFP)', de: '175 km (12 kWh) · 210 km (15 kWh LFP)', en: '175 km (12 kWh) · 210 km (15 kWh LFP)' },
      },
      {
        label: { fr: 'Vitesse maximale', de: 'Höchstgeschwindigkeit', en: 'Max Speed' },
        value: { fr: '45 km/h (homologation L6e sans permis B)', de: '45 km/h (Klasse L6e)', en: '45 km/h (L6e regulated)' },
      },
      {
        label: { fr: 'Puissance moteur', de: 'Motorleistung', en: 'Motor Power' },
        value: { fr: '6 kW nominaux (9 kW crête en côte 22 %)', de: '6 kW Nennleistung (9 kW Spitze)', en: '6 kW rated (9 kW peak · 22% grade)' },
      },
      {
        label: { fr: 'Poids', de: 'Gewicht', en: 'Weight' },
        value: { fr: '425 kg à vide (hors batterie) · Charge 250 kg', de: '425 kg Leergewicht (o. Akku)', en: '425 kg curb weight (excl. battery)' },
      },
      {
        label: { fr: 'Homologation européenne CE', de: 'EU/CE-Zulassung', en: 'EU CE Homologation' },
        value: { fr: 'CE L6e-BP · Crash-test structure tubulaire & ceintures 3 points', de: 'CE L6e-BP · Sicherheitszelle & 3-Punkt-Gurte', en: 'CE L6e-BP · Reinforced safety cell & 3-point belts' },
      },
    ],
    reviews: [
      {
        id: 'rev-gt4-1',
        author: 'Éric & Sophie Marchand',
        location: 'Aix-en-Provence, FR',
        rating: 5,
        date: '2026-11-02',
        verified: true,
        title: {
          fr: 'Confort de suspension bluffant et vraie climatisation en été',
          de: 'Überraschend guter Federungskomfort und echte Klimaanlage',
          en: 'Impressive suspension comfort and real summer A/C',
        },
        comment: {
          fr: 'Nous avons réservé la version blanc nacré livrée en 12 jours. Le silence à bord et la qualité de l’écran tactile sont nettement au-dessus des autres voiturettes.',
          de: 'Nach 12 Tagen geliefert. Sehr leiser Innenraum und deutlich hochwertiger als vergleichbare Leichtmobile.',
          en: 'Delivered in 12 days on reservation. Cabin quietness and touchscreen responsiveness beat every competitor.',
        },
      },
    ],
  },
  {
    id: 'coval-quad-utility-u1',
    sku: 'CEC-L6E-U1',
    category: 'quadricycles',
    name: {
      fr: 'Quad Pro Utility U1 — Fourgon L6e',
      de: 'Quad Pro Utility U1 — L6e Nutzfahrzeug',
      en: 'Quad Pro Utility U1 — L6e Utility',
    },
    subtitle: {
      fr: 'Quadricycle utilitaire L6e · Caisson alu 1 100 L · Charge utile 320 kg',
      de: 'L6e Elektro-Transporter · 1.100 L Alu-Aufbau · 320 kg Nutzlast',
      en: 'L6e commercial micro-van · 1,100 L alloy cargo box · 320 kg payload',
    },
    description: {
      fr: 'Conçu pour les artisans, collectivités, campings et livraisons dernier kilomètre en ZFE, l’Utility U1 combine l’accessibilité sans permis L6e avec un caisson arrière en aluminium verrouillable de 1,1 m³ et une batterie LFP endurante.',
      de: 'Konzipiert für Handwerker, Kommunen und die letzte Meile in Umweltzonen: Der Utility U1 bietet einen abschließbaren 1,1 m³ Aluminium-Kofferaufbau und eine langlebige LFP-Batterie.',
      en: 'Purpose-built for tradespeople, municipalities, resorts, and zero-emission last-mile delivery. Pairs L6e accessibility with a lockable 1.1 m³ aluminum cargo box and an enduring LFP battery.',
    },
    priceEur: 7763,
    weightKg: 425,
    image: '/src/assets/images/quad_cargo_utility_1795076866209.jpg',
    gallery: [
      '/src/assets/images/quad_cargo_utility_1795076866209.jpg',
      '/src/assets/images/hero_coval_mobility_1795076865885.jpg',
      '/src/assets/images/acc_wallbox_charger_1795079604343.jpg',
    ],
    inStock: true,
    stockCount: 3,
    rating: 4.9,
    reviewCount: 31,
    homologation: {
      fr: 'CE L6e-BU Utilitaire · TVA récupérable pro',
      de: 'CE L6e-BU Nutzfahrzeug · MwSt. ausweisbar',
      en: 'CE L6e-BU Commercial · VAT deductible',
    },
    deliveryWindow: {
      fr: 'Livraison transporteur spécialisé en 5–7 j. ouvrés',
      de: 'Speditionslieferung in 5–7 Werktagen',
      en: 'Specialized carrier delivery in 5–7 business days',
    },
    warranty: {
      fr: 'Garantie 2 ans pro & batterie LFP (France)',
      de: '2 Jahre Gewerbe- & Batteriegarantie',
      en: '2-year commercial & LFP battery warranty',
    },
    highlights: {
      range: { fr: '140 km', de: '140 km', en: '140 km' },
      maxSpeed: { fr: '45 km/h', de: '45 km/h', en: '45 km/h' },
      power: { fr: '6 kW · 320 kg utile', de: '6 kW · 320 kg Last', en: '6 kW · 320 kg load' },
      weight: { fr: '425 kg', de: '425 kg', en: '425 kg' },
      chargingTime: { fr: '5h00 (230V)', de: '5,0 Std. (230V)', en: '5.0h (230V)' },
    },
    colorOptions: [
      {
        id: 'titanium-silver',
        label: { fr: 'Gris Titane Pro', de: 'Titansilber Pro', en: 'Titanium Silver Pro' },
        colorHex: '#94A3B8',
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: 'fleet-white',
        label: { fr: 'Blanc Flotte', de: 'Flottenweiß', en: 'Fleet White' },
        colorHex: '#E2E8F0',
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    batteryOptions: [
      {
        id: 'lfp-12-8kwh',
        label: { fr: 'LFP 12,8 kWh (140 km)', de: 'LFP 12,8 kWh (140 km)', en: 'LFP 12.8 kWh (140 km)' },
        rangeOverride: { fr: '140 km', de: '140 km', en: '140 km' },
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: 'lfp-15-4kwh',
        label: { fr: 'LFP 15,4 kWh (175 km)', de: 'LFP 15,4 kWh (175 km)', en: 'LFP 15.4 kWh (175 km)' },
        rangeOverride: { fr: '175 km', de: '175 km', en: '175 km' },
        priceDeltaEur: 703,
        inStock: false,
      },
    ],
    specs: [
      {
        label: { fr: 'Autonomie', de: 'Reichweite', en: 'Range' },
        value: { fr: '140 km (12,8 kWh) · 175 km (15,4 kWh)', de: '140 km (12,8 kWh) · 175 km (15,4 kWh)', en: '140 km (12.8 kWh) · 175 km (15.4 kWh)' },
      },
      {
        label: { fr: 'Vitesse maximale', de: 'Höchstgeschwindigkeit', en: 'Max Speed' },
        value: { fr: '45 km/h (accès ZFE 100 % autorisé)', de: '45 km/h (Umweltzonen-frei)', en: '45 km/h (Zero-emission zone exempt)' },
      },
      {
        label: { fr: 'Puissance moteur', de: 'Motorleistung', en: 'Motor Power' },
        value: { fr: '6 kW 72V couple renforcé utilitaire', de: '6 kW 72V Nutzfahrzeug-Antrieb', en: '6 kW 72V high-torque utility drive' },
      },
      {
        label: { fr: 'Poids & Charge utile', de: 'Gewicht & Nutzlast', en: 'Weight & Payload' },
        value: { fr: '425 kg (hors batt.) · 320 kg charge utile · 1 100 L', de: '425 kg (o. Akku) · 320 kg Nutzlast · 1.100 L', en: '425 kg (excl. batt.) · 320 kg payload · 1,100 L' },
      },
      {
        label: { fr: 'Homologation européenne CE', de: 'EU/CE-Zulassung', en: 'EU CE Homologation' },
        value: { fr: 'CE L6e-BU Utilitaire · CoC européen & facture pro TVA', de: 'CE L6e-BU Nutzfahrzeug · inkl. CoC-Zertifikat', en: 'CE L6e-BU Commercial · EU CoC included' },
      },
    ],
    reviews: [
      {
        id: 'rev-u1-1',
        author: 'Domaine des Roches (M. Perrin)',
        location: 'Beaune, FR',
        rating: 5,
        date: '2026-10-08',
        verified: true,
        title: {
          fr: 'Indispensable pour nos déplacements techniques et livraisons',
          de: 'Unverzichtbar für unseren Betriebs- und Lieferverkehr',
          en: 'Essential for daily estate maintenance and local deliveries',
        },
        comment: {
          fr: 'Silencieux, passe partout et nos jeunes apprentis titulaires du BSR peuvent le conduire légalement.',
          de: 'Leise, wendig und unsere Auszubildenden dürfen ihn mit AM-Führerschein fahren.',
          en: 'Quiet, nimble, and apprentices with an AM permit can drive it legally.',
        },
      },
    ],
  },

  // ================= ACCESSOIRES ORGANISÉS PAR UNIVERS =================
  {
    id: 'coval-pack-securite-lumos',
    sku: 'CEC-AC-SEC1',
    category: 'accessories',
    subCategory: 'Sécurité & Sûreté',
    name: {
      fr: 'Pack Sécurité Urbain : Casque LED + Antivol Pliant',
      de: 'Urban-Sicherheitspaket: LED-Helm + Faltschloss',
      en: 'Urban Safety Bundle: LED Helmet + Folding Lock',
    },
    subtitle: {
      fr: 'Casque homologué CE EN 1078 feu LED USB-C + Antivol acier trempé ART 2*',
      de: 'CE EN 1078 Helm mit USB-C LED-Rücklicht + Gehärtetes ART-2* Faltschloss',
      en: 'CE EN 1078 helmet with USB-C rear LED + ART 2* hardened folding lock',
    },
    description: {
      fr: 'L’essentiel de la protection urbaine réuni en un pack certifié : un casque léger ventilé doté d’un feu arrière LED haute visibilité rechargeable par USB-C, accompagné d’un antivol pliant en acier cémenté de 85 cm homologué assurance.',
      de: 'Zertierter Rundumschutz für die Stadt: Leichter belüfteter Helm mit integriertem USB-C-Rücklicht plus versicherungsanerkanntes 85-cm-Faltschloss aus gehärtetem Stahl.',
      en: 'Complete urban protection in one certified bundle: lightweight ventilated helmet with USB-C rechargeable high-visibility LED tail light, paired with an insurance-approved 85 cm hardened steel folding lock.',
    },
    priceEur: 125,
    weightKg: 1.44,
    compatibiliteTags: [
      'Urban Glide S7',
      'Terra Trek X9',
      'Fold Cargo C4',
      'Aero S3 Pro',
      'Trail GT 1000',
      'KiddyMove 6-en-1',
      'FlexRide 4-en-1 / 5-en-1',
    ],
    image: '/src/assets/images/acc_smart_helmet_1795076866238.jpg',
    gallery: [
      '/src/assets/images/acc_smart_helmet_1795076866238.jpg',
      '/src/assets/images/bike_urban_pro_1795076866358.jpg',
      '/src/assets/images/acc_battery_pack_1795076866101.jpg',
    ],
    inStock: true,
    stockCount: 42,
    rating: 4.8,
    reviewCount: 93,
    homologation: {
      fr: 'CE EN 1078 · Antivol SRA / ART 2*',
      de: 'CE EN 1078 · Schloss SRA / ART 2*',
      en: 'CE EN 1078 · Lock SRA / ART 2*',
    },
    deliveryWindow: {
      fr: 'Expédition sous 24h · Livraison 48h',
      de: 'Versand innerhalb 24 Std.',
      en: 'Dispatches within 24h · 48h delivery',
    },
    warranty: {
      fr: 'Garantie 2 ans constructeur',
      de: '2 Jahre Garantie',
      en: '2-year warranty',
    },
    highlights: {
      range: { fr: 'LED 18h USB-C', de: 'LED 18 Std.', en: '18h LED USB-C' },
      maxSpeed: { fr: 'Certifié 45 km/h', de: 'Bis 45 km/h', en: '45 km/h rated' },
      power: { fr: 'LED 45 lm · Acier 5,5 mm', de: '45 lm LED · 5,5 mm Stahl', en: '45 lm LED · 5.5 mm steel' },
      weight: { fr: '1,44 kg (pack)', de: '1,44 kg (Set)', en: '1.44 kg (set)' },
      chargingTime: { fr: '1h30 (USB-C)', de: '1,5 Std. (USB-C)', en: '1.5h (USB-C)' },
    },
    colorOptions: [
      {
        id: 'matte-charcoal',
        label: { fr: 'Noir Carbone Mat', de: 'Mattschwarz', en: 'Matte Charcoal' },
        colorHex: '#1F2937',
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: 'sand-stone',
        label: { fr: 'Gris Pierre', de: 'Steingrau', en: 'Stone Gray' },
        colorHex: '#9CA3AF',
        priceDeltaEur: 0,
        inStock: false,
      },
    ],
    batteryOptions: [
      {
        id: 'pack-m',
        label: { fr: 'Batterie LED 800 mAh · Taille M (54–58 cm)', de: '800 mAh LED-Akku · M (54–58 cm)', en: '800 mAh LED · Size M (54–58 cm)' },
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: 'pack-l',
        label: { fr: 'Batterie LED 800 mAh · Taille L (58–62 cm)', de: '800 mAh LED-Akku · L (58–62 cm)', en: '800 mAh LED · Size L (58–62 cm)' },
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    specs: [
      {
        label: { fr: 'Autonomie LED', de: 'LED-Laufzeit', en: 'LED Battery Life' },
        value: { fr: '18 heures en mode continu · Batterie Li-Po 800 mAh USB-C', de: '18 Std. Laufzeit · 800 mAh USB-C Akku', en: '18 hours continuous · 800 mAh USB-C Li-Po' },
      },
      {
        label: { fr: 'Vitesse maximale homologuée', de: 'Zulässige Geschwindigkeit', en: 'Rated Speed' },
        value: { fr: 'Homologué usage urbain jusqu’à 45 km/h (VAE & Speedbike)', de: 'Geprüft bis 45 km/h', en: 'Certified up to 45 km/h' },
      },
      {
        label: { fr: 'Puissance / Sécurité', de: 'Leistung / Sicherheit', en: 'Output / Security' },
        value: { fr: 'Éclairage 45 lumens IPX5 · Antivol 6 maillons 5,5 mm ART 2*', de: '45 Lumen IPX5 · Faltschloss 5,5 mm ART 2*', en: '45-lumen IPX5 light · 5.5 mm ART 2* lock' },
      },
      {
        label: { fr: 'Poids', de: 'Gewicht', en: 'Weight' },
        value: { fr: 'Casque 340 g + Antivol 1,10 kg (1,44 kg total)', de: 'Helm 340 g + Schloss 1,10 kg', en: 'Helmet 340 g + Lock 1.10 kg' },
      },
      {
        label: { fr: 'Homologation européenne CE', de: 'EU/CE-Zulassung', en: 'EU CE Homologation' },
        value: { fr: 'CE EN 1078:2012+A1 · Antivol certifié SRA / ART 2*', de: 'CE EN 1078:2012+A1 · SRA / ART 2*', en: 'CE EN 1078:2012+A1 · SRA / ART 2*' },
      },
    ],
    reviews: [
      {
        id: 'rev-acc1-1',
        author: 'Nicolas Bernard',
        location: 'Strasbourg, FR',
        rating: 5,
        date: '2026-10-11',
        verified: true,
        title: {
          fr: 'Très rassurant de nuit, antivol reconnu par mon assureur',
          de: 'Sehr gute Sichtbarkeit nachts, Schloss von Versicherung anerkannt',
          en: 'Great night visibility, insurer-approved lock',
        },
        comment: {
          fr: 'La lumière LED arrière est vraiment visible sous la pluie et l’antivol ne fait aucun bruit sur le porte-bidon.',
          de: 'Das Rücklicht ist auch bei Regen sehr hell und das Schloss klappert nicht.',
          en: 'Rear LED strip cuts right through rain and the lock bracket stays completely rattle-free.',
        },
      },
    ],
  },
  {
    id: 'coval-battery-charger-kit',
    sku: 'CEC-AC-BAT48',
    category: 'accessories',
    subCategory: 'Batteries & Chargeurs',
    name: {
      fr: 'Batterie Amovible 48V + Chargeur Rapide 4A',
      de: 'Wechselakku 48V + 4A Schnellladegerät',
      en: 'Removable 48V Battery + 4A Fast Charger',
    },
    subtitle: {
      fr: 'Cellules LG/Samsung 21700 · Double autonomie · Boîtier aluminium ventilé',
      de: 'LG/Samsung 21700 Zellen · Doppelte Reichweite · Alu-Schnelllader',
      en: 'LG/Samsung 21700 cells · Double your range · Vented alloy fast charger',
    },
    description: {
      fr: 'Doublez votre rayon d’action avec cette batterie supplémentaire haute densité 48V livrée avec son chargeur rapide intelligent 4A en aluminium brossé. Compatible avec nos gammes électriques avec contrôleur BMS anti-surtension intégré.',
      de: 'Verdoppeln Sie Ihre Reichweite mit diesem 48V Zusatzakku inklusive intelligentem 4A-Aluminium-Schnellladegerät mit Überspannungsschutz-BMS.',
      en: 'Double your riding range with this high-density 48V spare battery pack bundled with a brushed aluminum 4A smart fast charger and over-voltage BMS protection.',
    },
    priceEur: 362,
    weightKg: 3.4,
    compatibiliteTags: [
      'Urban Glide S7',
      'Terra Trek X9',
      'Fold Cargo C4',
      'Aero S3 Pro',
      'Trail GT 1000',
    ],
    image: '/src/assets/images/acc_battery_pack_1795076866101.jpg',
    gallery: [
      '/src/assets/images/acc_battery_pack_1795076866101.jpg',
      '/src/assets/images/bike_trekking_allroad_1795076865960.jpg',
      '/src/assets/images/acc_wallbox_charger_1795079604343.jpg',
    ],
    inStock: true,
    stockCount: 16,
    rating: 4.9,
    reviewCount: 41,
    homologation: {
      fr: 'CE / UN38.3 · Cellules Grade A',
      de: 'CE / UN38.3 · Grade-A Zellen',
      en: 'CE / UN38.3 · Grade-A Cells',
    },
    deliveryWindow: {
      fr: 'Expédition ADR sécurisée en 48–72h',
      de: 'Sicherer Versand in 48–72 Std.',
      en: 'Certified hazmat courier in 48–72h',
    },
    warranty: {
      fr: 'Garantie 2 ans ou 600 cycles (>75 %)',
      de: '2 Jahre oder 600 Zyklen Garantie',
      en: '2-year or 600-cycle warranty',
    },
    highlights: {
      range: { fr: '+110 km', de: '+110 km', en: '+110 km' },
      maxSpeed: { fr: 'Compatible 25/45 km/h', de: '25/45 km/h kompatibel', en: '25/45 km/h ready' },
      power: { fr: '48V · 210W charge 4A', de: '48V · 210W 4A-Lader', en: '48V · 210W 4A output' },
      weight: { fr: '3,4 kg', de: '3,4 kg', en: '3.4 kg' },
      chargingTime: { fr: '3h30 (4A)', de: '3,5 Std. (4A)', en: '3.5h (4A)' },
    },
    colorOptions: [
      {
        id: 'anodized-black',
        label: { fr: 'Noir Anodisé & Alu', de: 'Schwarz Eloxiert & Alu', en: 'Anodized Black & Alloy' },
        colorHex: '#18181B',
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    batteryOptions: [
      {
        id: '672wh-4a',
        label: { fr: '672 Wh (14 Ah) + Chargeur 4A', de: '672 Wh (14 Ah) + 4A Lader', en: '672 Wh (14 Ah) + 4A Charger' },
        rangeOverride: { fr: '+110 km', de: '+110 km', en: '+110 km' },
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: '840wh-4a',
        label: { fr: '840 Wh (17,5 Ah) + Chargeur 4A', de: '840 Wh (17,5 Ah) + 4A Lader', en: '840 Wh (17.5 Ah) + 4A Charger' },
        rangeOverride: { fr: '+140 km', de: '+140 km', en: '+140 km' },
        priceDeltaEur: 104,
        inStock: false,
      },
    ],
    specs: [
      {
        label: { fr: 'Autonomie ajoutée', de: 'Zusatz-Reichweite', en: 'Added Range' },
        value: { fr: '+110 km (672 Wh) · +140 km (840 Wh)', de: '+110 km (672 Wh) · +140 km (840 Wh)', en: '+110 km (672 Wh) · +140 km (840 Wh)' },
      },
      {
        label: { fr: 'Vitesse maximale supportée', de: 'Unterstützte Geschw.', en: 'Supported Speed' },
        value: { fr: 'Décharge continue 30A (VAE 25 km/h & L1e 45 km/h)', de: '30A Dauerstrom (25 & 45 km/h)', en: '30A continuous (25 & 45 km/h)' },
      },
      {
        label: { fr: 'Puissance / Sortie', de: 'Leistung / Ausgang', en: 'Power / Output' },
        value: { fr: 'BMS 1 400W crête · Chargeur rapide 48V 4A (210W)', de: '1.400W Peak-BMS · 48V 4A Lader', en: '1,400W peak BMS · 48V 4A charger' },
      },
      {
        label: { fr: 'Poids', de: 'Gewicht', en: 'Weight' },
        value: { fr: '3,4 kg (672 Wh) · Chargeur aluminium 620 g', de: '3,4 kg (672 Wh) · Ladegerät 620 g', en: '3.4 kg (672 Wh) · Charger 620 g' },
      },
      {
        label: { fr: 'Homologation européenne CE', de: 'EU/CE-Zulassung', en: 'EU CE Homologation' },
        value: { fr: 'CE · UN38.3 transport sécurisé · Indice IP65', de: 'CE · UN38.3 zertifiziert · IP65', en: 'CE · UN38.3 certified · IP65' },
      },
    ],
    reviews: [
      {
        id: 'rev-bat-1',
        author: 'Stefan Krüger',
        location: 'München, DE',
        rating: 5,
        date: '2026-10-14',
        verified: true,
        title: {
          fr: 'Chargeur silencieux et finition aluminium impeccable',
          de: 'Leises Aluminium-Ladegerät und echte Zellenkapazität',
          en: 'Solid aluminum charger and true cell capacity',
        },
        comment: {
          fr: 'Permet de laisser un chargeur au bureau et d’avoir une batterie de secours pour les week-ends.',
          de: 'Ideal als Zweitakku fürs Wochenende, lädt spürbar schneller als das 2A-Standardgerät.',
          en: 'Great as a weekend range extender; charges noticeably faster than standard 2A bricks.',
        },
      },
    ],
  },
  {
    id: 'coval-wallbox-home-37',
    sku: 'CEC-AC-WB37',
    category: 'accessories',
    subCategory: 'Batteries & Chargeurs',
    name: {
      fr: 'Borne Murale Compacte 3,7 kW Type 2 / Schuko',
      de: 'Kompakte Wallbox 3,7 kW Typ 2 / Schuko',
      en: 'Compact Home Wallbox 3.7 kW Type 2 / Schuko',
    },
    subtitle: {
      fr: 'Recharge dédiée quadricycles L6e & véhicules électriques · Câble 5 m · Écran LCD',
      de: 'Ladestation für L6e-Leichtkraftfahrzeuge · 5 m Kabel · LCD-Anzeige',
      en: 'Dedicated charger for L6e quadricycles & EVs · 5 m cable · LCD meter',
    },
    description: {
      fr: 'Sécurisez la recharge nocturne de votre quadricycle léger L6e à domicile ou en entreprise. Équipée d’un disjoncteur différentiel Type B intégré, d’un compteur kWh en temps réel et d’un boîtier étanche IP65 en aluminium brossé.',
      de: 'Sicheres Laden Ihres L6e-Elektrofahrzeugs zu Hause oder im Betrieb: Mit integriertem FI-Schutzschalter Typ B, Echtzeit-kWh-Zähler und wetterfestem IP65-Aluminiumgehäuse.',
      en: 'Safeguard overnight charging for your L6e quadricycle at home or work. Features an integrated Type-B RCD breaker, live kWh metering, and weatherproof IP65 brushed aluminum housing.',
    },
    priceEur: 406,
    weightKg: 4.6,
    compatibiliteTags: [
      'Quad City E2',
      'Quad Touring GT4',
      'Quad Pro Utility U1',
    ],
    image: '/src/assets/images/acc_wallbox_charger_1795079604343.jpg',
    gallery: [
      '/src/assets/images/acc_wallbox_charger_1795079604343.jpg',
      '/src/assets/images/quad_touring_gt4_1795079604401.jpg',
      '/src/assets/images/quad_urban_l6e_1795076866352.jpg',
    ],
    inStock: false,
    stockCount: 0,
    rating: 4.8,
    reviewCount: 19,
    homologation: {
      fr: 'CE / IEC 61851-1 · Protection IP65 / IK10',
      de: 'CE / IEC 61851-1 · Schutzart IP65 / IK10',
      en: 'CE / IEC 61851-1 · IP65 / IK10 Rated',
    },
    deliveryWindow: {
      fr: 'Disponible sur réservation / précommande (15 jours)',
      de: 'Auf Vorbestellung / Reservierung verfügbar (15 Tage)',
      en: 'Available on reservation / pre-order (15 days)',
    },
    warranty: {
      fr: 'Garantie 2 ans matériel électrique France',
      de: '2 Jahre Gerätegarantie',
      en: '2-year hardware warranty',
    },
    highlights: {
      range: { fr: 'Charge 100 % en 3h–5h', de: '100 % in 3–5 Std.', en: '100% in 3–5h' },
      maxSpeed: { fr: '16A régulé', de: '16A geregelt', en: '16A regulated' },
      power: { fr: '3,7 kW (230V)', de: '3,7 kW (230V)', en: '3.7 kW (230V)' },
      weight: { fr: '4,6 kg', de: '4,6 kg', en: '4.6 kg' },
      chargingTime: { fr: '3h30 (16A)', de: '3,5 Std. (16A)', en: '3.5h (16A)' },
    },
    colorOptions: [
      {
        id: 'slate-alu',
        label: { fr: 'Ardoise & Alu Brossé', de: 'Schiefer & Gebürstetes Alu', en: 'Slate & Brushed Alloy' },
        colorHex: '#475569',
        priceDeltaEur: 0,
        inStock: false,
      },
      {
        id: 'matte-black',
        label: { fr: 'Noir Mat', de: 'Mattschwarz', en: 'Matte Black' },
        colorHex: '#111827',
        priceDeltaEur: 22,
        inStock: false,
      },
    ],
    batteryOptions: [
      {
        id: 'type2-5m',
        label: { fr: 'Prise Type 2 · Câble 5 m (L6e / VE)', de: 'Typ 2 Stecker · 5 m Kabel', en: 'Type 2 Plug · 5 m Cable' },
        priceDeltaEur: 0,
        inStock: false,
      },
      {
        id: 'dual-type2-schuko',
        label: { fr: 'Type 2 + Adaptateur Schuko 16A', de: 'Typ 2 + Schuko 16A Adapter', en: 'Type 2 + Schuko 16A Adapter' },
        priceDeltaEur: 36,
        inStock: false,
      },
    ],
    specs: [
      {
        label: { fr: 'Temps de charge / Autonomie', de: 'Ladezeit / Reichweite', en: 'Charge Speed / Range' },
        value: { fr: 'Restaure 150 km L6e en 3h30 à 5h (jusqu’à 3,7 kW)', de: 'Lädt 150 km L6e in 3,5–5 Std.', en: 'Restores 150 km L6e range in 3.5–5h' },
      },
      {
        label: { fr: 'Intensité / Vitesse de charge', de: 'Ladestrom', en: 'Charge Rate' },
        value: { fr: 'Réglable 8A / 10A / 13A / 16A monophasé 230V', de: 'Einstellbar 8A / 10A / 13A / 16A 230V', en: 'Selectable 8A / 10A / 13A / 16A 230V' },
      },
      {
        label: { fr: 'Puissance nominale', de: 'Nennleistung', en: 'Rated Power' },
        value: { fr: '3,7 kW · Protection différentielle Type B (AC 30mA + DC 6mA)', de: '3,7 kW · FI Typ B integriert', en: '3.7 kW · Integrated Type-B RCD' },
      },
      {
        label: { fr: 'Poids', de: 'Gewicht', en: 'Weight' },
        value: { fr: '4,6 kg (câble 5 m inclus) · Dimensions 24 × 19 × 9 cm', de: '4,6 kg (inkl. 5 m Kabel)', en: '4.6 kg (incl. 5 m cable)' },
      },
      {
        label: { fr: 'Homologation européenne CE', de: 'EU/CE-Zulassung', en: 'EU CE Homologation' },
        value: { fr: 'CE · IEC 61851-1 · Conforme norme française NF C 15-100', de: 'CE · IEC 61851-1 · IP65 / IK10', en: 'CE · IEC 61851-1 · IP65 / IK10' },
      },
    ],
    reviews: [
      {
        id: 'rev-wb-1',
        author: 'Laurent Vasseur',
        location: 'Toulouse, FR',
        rating: 5,
        date: '2026-10-29',
        verified: true,
        title: {
          fr: 'Installation propre dans le garage, compteur très pratique',
          de: 'Saubere Wandmontage, integrierter Zähler sehr praktisch',
          en: 'Clean garage install, built-in kWh display is handy',
        },
        comment: {
          fr: 'Réservée en même temps que notre Quad City E2, livrée en 12 jours. L’affichage de la consommation en kWh est précis.',
          de: 'Zusammen mit dem Quad City E2 vorbestellt, in 12 Tagen geliefert.',
          en: 'Reserved alongside our Quad City E2 and delivered in 12 days. Live kWh readout is crisp.',
        },
      },
    ],
  },

  // ================= 2 TROTTINETTES ÉLECTRIQUES =================
  {
    id: 'coval-scooter-aero-s3',
    sku: 'CEC-SC-S3',
    category: 'scooters',
    name: {
      fr: 'Aero S3 Pro — Trottinette Électrique Urbaine',
      de: 'Aero S3 Pro — Urban E-Scooter',
      en: 'Aero S3 Pro — Urban Electric Scooter',
    },
    subtitle: {
      fr: 'Moteur 500W · Pneus increvables 10" · Pliage 3 secondes · Clignotants intégrés',
      de: '500W Motor · Pannensichere 10"-Reifen · 3-Sek.-Faltmechanismus · Blinker',
      en: '500W motor · 10" puncture-proof tires · 3-sec fold · Integrated turn signals',
    },
    description: {
      fr: 'Taillée pour le vélotaf et les trajets multimodaux, l’Aero S3 Pro associe un châssis magnésium-aluminium ultra-rigide de 16,2 kg à un double freinage disque + régénératif E-ABS. Certifiée EDPM 25 km/h pour la France et l’Europe.',
      de: 'Entwickelt für Pendler: Der Aero S3 Pro kombiniert ein 16,2 kg leichtes Chassis mit Scheibenbremse + E-ABS Rekuperation und Straßenzulassung bis 25 km/h.',
      en: 'Designed for effortless multimodal commuting, the Aero S3 Pro pairs a 16.2 kg magnesium-alloy frame with dual disc + regenerative E-ABS braking.',
    },
    priceEur: 590,
    weightKg: 16.2,
    image: '/src/assets/images/scooter_urban_s3_1795950021369.jpg',
    gallery: [
      '/src/assets/images/scooter_urban_s3_1795950021369.jpg',
      '/src/assets/images/acc_universal_lock_kit_1795950023459.jpg',
      '/src/assets/images/acc_smart_helmet_1795076866238.jpg',
    ],
    inStock: true,
    stockCount: 19,
    rating: 4.8,
    reviewCount: 84,
    homologation: {
      fr: 'CE EN 17128 · EDPM 25 km/h',
      de: 'CE EN 17128 · E-Scooter',
      en: 'CE EN 17128 · 25 km/h Legal',
    },
    deliveryWindow: {
      fr: 'Expédition sous 24h · Livraison assurée 48h',
      de: 'Versand innerhalb 24 Std. · Lieferung 48 Std.',
      en: 'Dispatches within 24h · 48h insured delivery',
    },
    warranty: {
      fr: 'Garantie 2 ans châssis, moteur & batterie (SAV France)',
      de: '2 Jahre Garantie auf Rahmen, Motor & Akku',
      en: '2-year frame, motor & battery warranty',
    },
    highlights: {
      range: { fr: '55 km', de: '55 km', en: '55 km' },
      maxSpeed: { fr: '25 km/h', de: '25 km/h', en: '25 km/h' },
      power: { fr: '500 W (36V)', de: '500 W (36V)', en: '500 W (36V)' },
      weight: { fr: '16,2 kg', de: '16,2 kg', en: '16.2 kg' },
      chargingTime: { fr: '4h00', de: '4,0 Std.', en: '4.0h' },
    },
    colorOptions: [
      {
        id: 'graphite-black',
        label: { fr: 'Noir Graphite & Cuivre', de: 'Graphitschwarz & Kupfer', en: 'Graphite Black & Copper' },
        colorHex: '#18181B',
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: 'forest-sage',
        label: { fr: 'Vert Forêt Mat', de: 'Waldgrün Matt', en: 'Matte Forest' },
        colorHex: '#003314',
        priceDeltaEur: 20,
        inStock: true,
      },
    ],
    batteryOptions: [
      {
        id: '468wh',
        label: { fr: '468 Wh (55 km)', de: '468 Wh (55 km)', en: '468 Wh (55 km)' },
        rangeOverride: { fr: '55 km', de: '55 km', en: '55 km' },
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: '612wh',
        label: { fr: '612 Wh Longue Portée (72 km)', de: '612 Wh Long Range (72 km)', en: '612 Wh Long Range (72 km)' },
        rangeOverride: { fr: '72 km', de: '72 km', en: '72 km' },
        priceDeltaEur: 95,
        inStock: true,
      },
    ],
    specs: [
      {
        label: { fr: 'Autonomie', de: 'Reichweite', en: 'Range' },
        value: { fr: '55 km (468 Wh) · 72 km (612 Wh)', de: '55 km (468 Wh) · 72 km (612 Wh)', en: '55 km (468 Wh) · 72 km (612 Wh)' },
      },
      {
        label: { fr: 'Vitesse maximale', de: 'Höchstgeschwindigkeit', en: 'Max Speed' },
        value: { fr: '25 km/h (bridage légal EDPM 3 modes)', de: '25 km/h (3 Fahrmodi)', en: '25 km/h (3 modes)' },
      },
      {
        label: { fr: 'Puissance moteur', de: 'Motorleistung', en: 'Motor Power' },
        value: { fr: '500 W nominaux (800 W crête) · Pentes 20 %', de: '500 W Nennleistung (800 W Peak)', en: '500 W continuous (800 W peak)' },
      },
      {
        label: { fr: 'Poids & Étanchéité', de: 'Gewicht & Schutzart', en: 'Weight & Rating' },
        value: { fr: '16,2 kg · Étanchéité IPX5 pluie', de: '16,2 kg · IPX5 Regenschutz', en: '16.2 kg · IPX5 water-resistant' },
      },
    ],
    reviews: [
      {
        id: 'rev-s3-1',
        author: 'Julien Mercier',
        location: 'Strasbourg, FR',
        rating: 5,
        date: '2026-11-05',
        verified: true,
        title: {
          fr: 'Légère dans le tramway et très stable sur pavés',
          de: 'Leicht in der Straßenbahn und stabil auf Kopfsteinpflaster',
          en: 'Light enough for trams and rock solid on cobblestones',
        },
        comment: {
          fr: 'Les clignotants intégrés au guidon changent la vie le soir. Freinage progressif très rassurant.',
          de: 'Die integrierten Lenkerblinker sind im Dunkeln ein echtes Plus.',
          en: 'Built-in handlebar turn signals make night commuting much safer.',
        },
      },
    ],
  },
  {
    id: 'coval-scooter-trail-gt1000',
    sku: 'CEC-SC-GT10',
    category: 'scooters',
    name: {
      fr: 'Trail GT 1000 — Double Suspension Tout-Terrain',
      de: 'Trail GT 1000 — Vollgefederter E-Scooter',
      en: 'Trail GT 1000 — Dual-Suspension Off-Road Scooter',
    },
    subtitle: {
      fr: 'Double suspension hydraulique · Freins hydrauliques · Autonomie 85 km · 1000W',
      de: 'Hydraulische Vollfederung · Hydraulikbremsen · 85 km Reichweite · 1000W',
      en: 'Dual hydraulic suspension · Hydraulic disc brakes · 85 km range · 1000W',
    },
    description: {
      fr: 'Pensée pour les grands rouleurs exigeant confort absolu et motricité sur pavés, voies vertes ou côtes abruptes. Suspensions avant/arrière réglables, pneus tubeless 10,5 pouces anti-crevaison et deck antidérapant extra-large.',
      de: 'Für anspruchsvolle Langstrecken auf Pflaster und Feldwegen: Einstellbare Vollfederung, 10,5" Tubeless-Reifen und extrabreites Trittbrett.',
      en: 'Built for long-distance riders demanding plush damping on rough roads and steep hills, featuring adjustable front/rear hydraulic suspension and 10.5" tubeless tires.',
    },
    priceEur: 940,
    weightKg: 24.5,
    image: '/src/assets/images/scooter_pro_gt_1795950021676.jpg',
    gallery: [
      '/src/assets/images/scooter_pro_gt_1795950021676.jpg',
      '/src/assets/images/scooter_urban_s3_1795950021369.jpg',
      '/src/assets/images/acc_universal_lock_kit_1795950023459.jpg',
    ],
    inStock: true,
    stockCount: 8,
    rating: 4.9,
    reviewCount: 46,
    homologation: {
      fr: 'CE EN 17128 · Bridée 25 km/h voie publique',
      de: 'CE EN 17128 · 25 km/h abgeregelt',
      en: 'CE EN 17128 · 25 km/h street-legal cap',
    },
    deliveryWindow: {
      fr: 'Livraison offerte dès 500 € · Expédition 48h',
      de: 'Kostenloser Versand ab 500 € · 48 Std.',
      en: 'Free shipping over €500 · 48h dispatch',
    },
    warranty: {
      fr: 'Garantie 2 ans pièces, moteur & batterie (SAV Sélestat)',
      de: '2 Jahre Vollgarantie',
      en: '2-year full warranty',
    },
    highlights: {
      range: { fr: '85 km', de: '85 km', en: '85 km' },
      maxSpeed: { fr: '25 km/h', de: '25 km/h', en: '25 km/h' },
      power: { fr: '1 000 W (48V)', de: '1.000 W (48V)', en: '1,000 W (48V)' },
      weight: { fr: '24,5 kg', de: '24,5 kg', en: '24.5 kg' },
      chargingTime: { fr: '5h30 (3A)', de: '5,5 Std. (3A)', en: '5.5h (3A)' },
    },
    colorOptions: [
      {
        id: 'obsidian-orange',
        label: { fr: 'Noir Carbone & Terracotta', de: 'Karbonschwarz & Terrakotta', en: 'Carbon Black & Terracotta' },
        colorHex: '#C2410C',
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    batteryOptions: [
      {
        id: '864wh',
        label: { fr: '48V 864 Wh (85 km)', de: '48V 864 Wh (85 km)', en: '48V 864 Wh (85 km)' },
        rangeOverride: { fr: '85 km', de: '85 km', en: '85 km' },
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: '1056wh',
        label: { fr: '48V 1 056 Wh Pro (105 km)', de: '48V 1.056 Wh Pro (105 km)', en: '48V 1,056 Wh Pro (105 km)' },
        rangeOverride: { fr: '105 km', de: '105 km', en: '105 km' },
        priceDeltaEur: 145,
        inStock: true,
      },
    ],
    specs: [
      {
        label: { fr: 'Autonomie', de: 'Reichweite', en: 'Range' },
        value: { fr: '85 km (864 Wh) · 105 km (1 056 Wh)', de: '85 km · 105 km', en: '85 km (864 Wh) · 105 km (1,056 Wh)' },
      },
      {
        label: { fr: 'Vitesse maximale', de: 'Höchstgeschwindigkeit', en: 'Max Speed' },
        value: { fr: '25 km/h conforme réglementation EDPM', de: '25 km/h (EDPM/CE)', en: '25 km/h street regulated' },
      },
      {
        label: { fr: 'Puissance moteur', de: 'Motorleistung', en: 'Motor Power' },
        value: { fr: '1 000 W 48V brushless · Pentes jusqu’à 28 %', de: '1.000 W 48V · Steigungen bis 28 %', en: '1,000 W 48V · Up to 28% climb' },
      },
      {
        label: { fr: 'Poids & Freinage', de: 'Gewicht & Bremsen', en: 'Weight & Brakes' },
        value: { fr: '24,5 kg · Double disque hydraulique 140 mm', de: '24,5 kg · Hydraulische 140-mm-Scheiben', en: '24.5 kg · Dual 140 mm hydraulic discs' },
      },
    ],
    reviews: [
      {
        id: 'rev-gt10-1',
        author: 'David Schmitt',
        location: 'Colmar, FR',
        rating: 5,
        date: '2026-10-30',
        verified: true,
        title: {
          fr: 'Un tapis volant sur les routes abîmées',
          de: 'Fährt sich extrem komfortabel auf unebenen Straßen',
          en: 'Floats over rough pavement like a dream',
        },
        comment: {
          fr: 'La double suspension absorbe tout. Livraison gratuite rapide et déjà assemblée à 95 %.',
          de: 'Die Vollfederung schluckt jede Unebenheit. Blitzschnelle kostenlose Lieferung.',
          en: 'Dual suspension soaks up every bump. Free fast delivery and nearly ready out of the box.',
        },
      },
    ],
  },

  // ================= 2 SCOOTERS ÉLECTRIQUES HOMOLOGUÉS ROUTE =================
  {
    id: 'coval-escoot-volt-50',
    sku: 'CEC-EM-50L1',
    category: 'electric_scooters',
    subCategory: 'Scooters Urbains 50cc équiv.',
    name: {
      fr: 'Volt Urban 50e — Scooter Électrique 50cc Équivalent',
      de: 'Volt Urban 50e — Elektroroller 45 km/h (L1e)',
      en: 'Volt Urban 50e — 50cc Equivalent Electric Scooter',
    },
    subtitle: {
      fr: 'Équivalent 50cc · 45 km/h · Batterie amovible 60V · Sans permis avec BSR / AM',
      de: '45 km/h Klasse L1e-B · Herausnehmbarer 60V-Akku · Ideal für die Stadt',
      en: '50cc equivalent · 45 km/h · Removable 60V battery · CE L1e-B street-legal',
    },
    description: {
      fr: 'Conçu pour remplacer efficacement le scooter thermique 50cc en ville, le Volt Urban 50e combine un moteur brushless roue arrière 3 000 W Bosch à une batterie lithium amovible 60V rechargeable sur prise domestique 220V. Homologation européenne CE L1e-B avec carte grise et certificat de conformité COC fournis.',
      de: 'Entwickelt als leiser, emissionsfreier Ersatz für 50ccm-Verbrenner: Der Volt Urban 50e bietet einen 3.000W Bosch Radnabenmotor, einen herausnehmbaren 60V-Lithium-Akku und vollständige L1e-B Straßenzulassung inkl. COC.',
      en: 'Engineered to replace petrol 50cc mopeds in urban traffic, the Volt Urban 50e pairs a 3,000W brushless hub motor with a removable 60V lithium pack charged from any 220V wall outlet. Full CE L1e-B homologation with COC included.',
    },
    priceEur: 2490,
    weightKg: 78,
    isBulky: true,
    image: '/src/assets/images/electric_scooter_moto_1796742295299.jpg',
    gallery: [
      '/src/assets/images/electric_scooter_moto_1796742295299.jpg',
      '/src/assets/images/acc_smart_helmet_1795076866238.jpg',
      '/src/assets/images/acc_universal_lock_kit_1795950023459.jpg',
    ],
    inStock: true,
    stockCount: 8,
    rating: 4.9,
    reviewCount: 41,
    homologation: {
      fr: 'CE L1e-B · Équiv. 50cc (45 km/h · BSR/AM ou Permis B)',
      de: 'CE L1e-B · Klasse 50ccm (45 km/h)',
      en: 'CE L1e-B · 50cc Eq. (45 km/h)',
    },
    deliveryWindow: {
      fr: 'Livraison sur palette sécurisée en 4–6 jours ouvrés',
      de: 'Versicherter Speditionsversand in 4–6 Werktagen',
      en: 'Insured pallet delivery in 4–6 business days',
    },
    warranty: {
      fr: 'Garantie 2 ans véhicule & batterie (SAV France)',
      de: '2 Jahre Garantie auf Fahrzeug & Akku',
      en: '2-year vehicle & battery warranty',
    },
    highlights: {
      range: { fr: '90 km', de: '90 km', en: '90 km' },
      maxSpeed: { fr: '45 km/h', de: '45 km/h', en: '45 km/h' },
      power: { fr: '3 000 W (60V)', de: '3.000 W (60V)', en: '3,000 W (60V)' },
      weight: { fr: '78 kg', de: '78 kg', en: '78 kg' },
      chargingTime: { fr: '4h30 (220V)', de: '4,5 Std. (220V)', en: '4.5h (220V)' },
    },
    colorOptions: [
      {
        id: 'slate-emerald',
        label: { fr: 'Gris Titanium & Vert Émeraude', de: 'Titangrau & Smaragd', en: 'Titanium Grey & Emerald' },
        colorHex: '#1E293B',
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: 'pearl-white',
        label: { fr: 'Blanc Nacré Satin', de: 'Perlweiß Satin', en: 'Satin Pearl White' },
        colorHex: '#F8FAFC',
        priceDeltaEur: 60,
        inStock: true,
      },
    ],
    batteryOptions: [
      {
        id: '60v30ah',
        label: { fr: '60V 30Ah Amovible (90 km)', de: '60V 30Ah (90 km)', en: '60V 30Ah (90 km)' },
        rangeOverride: { fr: '90 km', de: '90 km', en: '90 km' },
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: 'dual-60v60ah',
        label: { fr: 'Double Batterie 60V 60Ah (175 km)', de: 'Doppelakku 60V 60Ah (175 km)', en: 'Dual Battery 60V 60Ah (175 km)' },
        rangeOverride: { fr: '175 km', de: '175 km', en: '175 km' },
        priceDeltaEur: 590,
        inStock: true,
      },
    ],
    specs: [
      {
        label: { fr: 'Homologation & Permis', de: 'Zulassung & Führerschein', en: 'Homologation & License' },
        value: { fr: 'CE L1e-B (50cc) · Permis AM / BSR ou Permis B', de: 'CE L1e-B (45 km/h) · AM / B', en: 'CE L1e-B (50cc) · AM / B license' },
      },
      {
        label: { fr: 'Motorisation & Couple', de: 'Motor & Drehmoment', en: 'Motor & Torque' },
        value: { fr: 'Brushless 3 000 W · Freinage combiné CBS disque av./ar.', de: '3.000 W Brushless · CBS Scheibenbremsen', en: '3,000 W Brushless · Dual CBS disc brakes' },
      },
      {
        label: { fr: 'Batterie & Recharge', de: 'Akku & Laden', en: 'Battery & Charging' },
        value: { fr: 'Lithium amovible 60V 30Ah · Charge 220V en 4h30', de: 'Herausnehmbar 60V 30Ah · 4,5 Std.', en: 'Removable 60V 30Ah · 4.5h on 220V' },
      },
    ],
    reviews: [
      {
        id: 'rev-escoot-50-1',
        author: 'Nicolas Bernard',
        location: 'Lyon, FR',
        rating: 5,
        date: '2026-11-18',
        verified: true,
        title: {
          fr: 'Silencieux, nerveux au démarrage et batterie facile à monter chez soi',
          de: 'Leise, spritzig und praktischer Wechselakku',
          en: 'Quiet, punchy off the line and easy removable battery',
        },
        comment: {
          fr: 'Carte grise reçue rapidement avec le COC. Aucun bruit ni odeur d’essence pour mes 25 km quotidiens.',
          de: 'Schnelle Zulassung mit COC. Perfekt für den täglichen Arbeitsweg.',
          en: 'Smooth registration with the included COC. Ideal for daily urban commuting.',
        },
      },
    ],
  },
  {
    id: 'coval-escoot-apex-125',
    sku: 'CEC-EM-125L3',
    category: 'electric_scooters',
    subCategory: 'Scooters 125cc équiv.',
    name: {
      fr: 'Apex GT 125e — Scooter Électrique 125cc Équivalent',
      de: 'Apex GT 125e — Elektroroller 95 km/h (L3e)',
      en: 'Apex GT 125e — 125cc Equivalent Electric Scooter',
    },
    subtitle: {
      fr: 'Équivalent 125cc · 95 km/h · Moteur 6 000 W · Double batterie 72V · ABS',
      de: '125ccm Klasse L3e · 95 km/h · 6.000W Motor · Doppelakku 72V · ABS',
      en: '125cc equivalent · 95 km/h · 6,000W motor · Dual 72V battery · ABS',
    },
    description: {
      fr: 'Taillé pour le périphérique et les trajets périurbains à deux, l’Apex GT 125e délivre 6 000 W en crête (8 500 W) pour atteindre 95 km/h en silence avec freinage ABS double canal et écran TFT connecté. Homologué CE L3e-A1 (Permis A1 ou Permis B + formation 7h).',
      de: 'Perfekt für Stadtautobahn und Überlandfahrten zu zweit: Der Apex GT 125e erreicht 95 km/h mit 6.000W Nennleistung, Zweikanal-ABS und TFT-Cockpit (Klasse L3e-A1).',
      en: 'Built for ring roads and two-up peri-urban commuting, the Apex GT 125e delivers 6,000W continuous power up to 95 km/h with dual-channel ABS and a connected TFT dash. CE L3e-A1 certified.',
    },
    priceEur: 3890,
    weightKg: 108,
    isBulky: true,
    image: '/src/assets/images/electric_scooter_moto_1796742295299.jpg',
    gallery: [
      '/src/assets/images/electric_scooter_moto_1796742295299.jpg',
      '/src/assets/images/acc_wallbox_charger_1795079604343.jpg',
      '/src/assets/images/acc_smart_helmet_1795076866238.jpg',
    ],
    inStock: true,
    stockCount: 5,
    rating: 4.9,
    reviewCount: 27,
    homologation: {
      fr: 'CE L3e-A1 · Équiv. 125cc (95 km/h · Permis A1 / B+7h)',
      de: 'CE L3e-A1 · Klasse 125ccm (95 km/h)',
      en: 'CE L3e-A1 · 125cc Eq. (95 km/h)',
    },
    deliveryWindow: {
      fr: 'Livraison sur palette sécurisée en 4–6 jours ouvrés',
      de: 'Versicherter Speditionsversand in 4–6 Werktagen',
      en: 'Insured pallet delivery in 4–6 business days',
    },
    warranty: {
      fr: 'Garantie 2 ans véhicule & double batterie (SAV France)',
      de: '2 Jahre Garantie auf Fahrzeug & Akkus',
      en: '2-year vehicle & dual-battery warranty',
    },
    highlights: {
      range: { fr: '140 km', de: '140 km', en: '140 km' },
      maxSpeed: { fr: '95 km/h', de: '95 km/h', en: '95 km/h' },
      power: { fr: '6 000 W (72V)', de: '6.000 W (72V)', en: '6,000 W (72V)' },
      weight: { fr: '108 kg', de: '108 kg', en: '108 kg' },
      chargingTime: { fr: '4h00 (Chargeur rapide)', de: '4,0 Std. (Schnelllader)', en: '4.0h (Fast charger)' },
    },
    colorOptions: [
      {
        id: 'obsidian-black',
        label: { fr: 'Noir Obsidienne Mat', de: 'Obsidianschwarz Matt', en: 'Matte Obsidian' },
        colorHex: '#0F172A',
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: 'forest-british',
        label: { fr: 'Vert Racing Métallisé', de: 'Racing-Grün Metallic', en: 'Metallic Racing Green' },
        colorHex: '#064E3B',
        priceDeltaEur: 90,
        inStock: true,
      },
    ],
    batteryOptions: [
      {
        id: 'dual-72v60ah',
        label: { fr: 'Double Lithium 72V 60Ah (140 km)', de: 'Dual-Akku 72V 60Ah (140 km)', en: 'Dual 72V 60Ah (140 km)' },
        rangeOverride: { fr: '140 km', de: '140 km', en: '140 km' },
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: 'dual-72v80ah',
        label: { fr: 'Pack Endurance 72V 80Ah (185 km)', de: 'Endurance-Pack 72V 80Ah (185 km)', en: 'Endurance 72V 80Ah (185 km)' },
        rangeOverride: { fr: '185 km', de: '185 km', en: '185 km' },
        priceDeltaEur: 490,
        inStock: true,
      },
    ],
    specs: [
      {
        label: { fr: 'Homologation & Permis', de: 'Zulassung & Führerschein', en: 'Homologation & License' },
        value: { fr: 'CE L3e-A1 (125cc) · Permis A1 ou Permis B + formation 7h', de: 'CE L3e-A1 (95 km/h) · A1 / B196', en: 'CE L3e-A1 (125cc) · A1 / B+7h' },
      },
      {
        label: { fr: 'Performances & Sécurité', de: 'Leistung & Sicherheit', en: 'Performance & Safety' },
        value: { fr: '95 km/h · 6 000 W nominaux · ABS Bosch double canal', de: '95 km/h · 6.000 W · Zweikanal-ABS', en: '95 km/h · 6,000 W · Dual-channel ABS' },
      },
      {
        label: { fr: 'Autonomie & Biplace', de: 'Reichweite & Zweisitzer', en: 'Range & Two-Up' },
        value: { fr: 'Jusqu’à 140 km (185 km Endurance) · Homologué 2 places', de: 'Bis zu 140 km · Zugelassen für 2 Personen', en: 'Up to 140 km · Two-seat homologated' },
      },
    ],
    reviews: [
      {
        id: 'rev-escoot-125-1',
        author: 'Sophie Laurent',
        location: 'Bordeaux, FR',
        rating: 5,
        date: '2026-11-22',
        verified: true,
        title: {
          fr: 'Vraie tenue de route à 90 km/h et coût d’usage dérisoire',
          de: 'Stabil bei 90 km/h und extrem niedrige Betriebskosten',
          en: 'Planted at 90 km/h with negligible running cost',
        },
        comment: {
          fr: 'Utilisé chaque jour sur rocade en duo. Les reprises sont instantanées et l’ABS inspire confiance.',
          de: 'Jeden Tag zu zweit auf der Schnellstraße unterwegs – top Beschleunigung und sicheres ABS.',
          en: 'Used daily two-up on the ring road. Instant torque and reassuring ABS.',
        },
      },
    ],
  },

  // ================= 2 ENGINS DE DÉPLACEMENT ÉVOLUTIFS =================
  {
    id: 'coval-evolutive-kiddymove-6in1',
    sku: 'CEC-EV-6IN1',
    category: 'evolutive',
    name: {
      fr: 'KiddyMove 6-en-1 — Tricycle, Draisienne & Trottinette Évolutive',
      de: 'KiddyMove 6-in-1 — Mitwachsendes Laufrad, Dreirad & Roller',
      en: 'KiddyMove 6-in-1 — Convertible Trike, Balance Bike & Scooter',
    },
    subtitle: {
      fr: 'Transformation sans outil · De 1 à 8 ans · 6 configurations · Roues LED sans pile',
      de: 'Werkzeugloser Umbau · 1 bis 8 Jahre · 6 Modi · LED-Räder ohne Batterien',
      en: 'Tool-free transformation · Ages 1 to 8 · 6 configurations · Battery-free LED wheels',
    },
    description: {
      fr: 'Un seul investissement. Des années d’évolution. Conçu pour suivre chaque étape de la motricité de l’enfant de 12 mois à 8 ans : mode poussette canne parentale, tricycle guidé, tricycle autonome, draisienne 2 roues, puis trottinette 3 roues stable et trottinette 2 roues. Châssis magnésium-aluminium à verrouillage sécurisé sans outil.',
      de: 'Eine Investition für Jahre: Begleitet Kinder von 1 bis 8 Jahren vom Schubstangen-Dreirad über das Laufrad bis hin zum Roller. Werkzeugloser Click-Lock-Umbau in Sekunden.',
      en: 'One investment, years of growth. Adapts effortlessly without tools from parent push-trike and balance bike to a 3-wheel lean-to-steer and 2-wheel scooter for ages 1 to 8.',
    },
    priceEur: 169,
    weightKg: 5.8,
    image: '/src/assets/images/evolutive_trike_6in1_1795950022663.jpg',
    gallery: [
      '/src/assets/images/evolutive_trike_6in1_1795950022663.jpg',
      '/src/assets/images/evolutive_scooter_4in1_1795950022944.jpg',
      '/src/assets/images/acc_smart_helmet_1795076866238.jpg',
    ],
    inStock: true,
    stockCount: 24,
    rating: 4.9,
    reviewCount: 112,
    homologation: {
      fr: 'CE EN 71-1/2/3 · Sécurité Jouet & Mobilité Enfant',
      de: 'CE EN 71-1/2/3 · Geprüfte Kindersicherheit',
      en: 'CE EN 71-1/2/3 · Child Safety Certified',
    },
    deliveryWindow: {
      fr: 'Livraison offerte dès 150 € · Expédition 24h',
      de: 'Gratisversand ab 150 € · 24-Std.-Versand',
      en: 'Free shipping over €150 · 24h dispatch',
    },
    warranty: {
      fr: 'Garantie 3 ans châssis & mécanismes de verrouillage',
      de: '3 Jahre Garantie auf Rahmen & Click-System',
      en: '3-year warranty on frame & locking joints',
    },
    highlights: {
      range: { fr: 'De 1 à 8 ans', de: '1 bis 8 Jahre', en: 'Ages 1–8 yrs' },
      maxSpeed: { fr: '6 modes sans outil', de: '6 Modi werkzeuglos', en: '6 tool-free modes' },
      power: { fr: 'Charge max 50 kg', de: 'Bis 50 kg Traglast', en: '50 kg max load' },
      weight: { fr: '5,8 kg', de: '5,8 kg', en: '5.8 kg' },
      chargingTime: { fr: 'Roues LED dynamo', de: 'Dynamo LED-Räder', en: 'Dynamo LED wheels' },
    },
    colorOptions: [
      {
        id: 'forest-terracotta',
        label: { fr: 'Vert Forêt & Terracotta', de: 'Waldgrün & Terrakotta', en: 'Forest Green & Terracotta' },
        colorHex: '#003314',
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: 'nordic-sand',
        label: { fr: 'Sable Nordique & Sauge', de: 'Nordischer Sand & Salbei', en: 'Nordic Sand & Sage' },
        colorHex: '#D6D3D1',
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    batteryOptions: [
      {
        id: 'kit-complet-6en1',
        label: { fr: 'Kit Complet 6-en-1 + Canne Parentale & Panier', de: 'Komplett-Set 6-in-1 + Schubstange', en: 'Complete 6-in-1 Kit + Push Bar' },
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    specs: [
      {
        label: { fr: 'Évolutivité sans outil', de: 'Werkzeugloser Umbau', en: 'Tool-Free Modularity' },
        value: { fr: 'Boutons poussoirs sécurisés : 6 engins en 1 seul châssis', de: 'Sicherheits-Klickverschlüsse: 6 Modi in einem Rahmen', en: 'Safety click-locks: 6 configurations in one frame' },
      },
      {
        label: { fr: 'Tranche d’âge & Charge', de: 'Alter & Belastbarkeit', en: 'Age & Capacity' },
        value: { fr: '12 mois à 8 ans · Jusqu’à 25 kg assis / 50 kg debout', de: '12 Monate bis 8 Jahre · Bis 50 kg', en: '12 months to 8 yrs · Up to 50 kg' },
      },
      {
        label: { fr: 'Sécurité & Ergonomie', de: 'Sicherheit & Ergonomie', en: 'Safety & Ergonomics' },
        value: { fr: 'Frein arrière enveloppant · Poignées TPE sans phtalates · Roulements ABEC-7', de: 'Hinterradbremse · Schadstofffreie Griffe · ABEC-7', en: 'Rear fender brake · Phthalate-free grips · ABEC-7' },
      },
      {
        label: { fr: 'Normes CE', de: 'CE-Norm', en: 'CE Certification' },
        value: { fr: 'Certifié CE EN 71-1/2/3 & EN 14619', de: 'Geprüft nach EN 71 & EN 14619', en: 'CE EN 71-1/2/3 & EN 14619 certified' },
      },
    ],
    reviews: [
      {
        id: 'rev-6in1-1',
        author: 'Amélie & Thomas R.',
        location: 'Lyon, FR',
        rating: 5,
        date: '2026-10-19',
        verified: true,
        title: {
          fr: 'Ultra solide, on passe du tricycle à la draisienne en 10 secondes',
          de: 'Super robust, in 10 Sekunden vom Dreirad zum Laufrad',
          en: 'Rock-solid build, converts from trike to balance bike in 10 seconds',
        },
        comment: {
          fr: 'Zéro clé Allen à chercher : mon fils de 2 ans l’adore en draisienne et le verrouillage ne prend aucun jeu.',
          de: 'Kein Werkzeug nötig, der Klickmechanismus sitzt bombenfest.',
          en: 'Zero Allen keys needed and the locking mechanism has zero wobble.',
        },
      },
    ],
  },
  {
    id: 'coval-evolutive-flexride-4in1',
    sku: 'CEC-EV-4IN1',
    category: 'evolutive',
    name: {
      fr: 'FlexRide 4-en-1 / 5-en-1 — Trottinette & Draisienne Évolutive LED',
      de: 'FlexRide 4-in-1 / 5-in-1 — Mitwachsender LED-Roller',
      en: 'FlexRide 4-in-1 / 5-in-1 — Convertible LED Balance Scooter',
    },
    subtitle: {
      fr: 'De 15 mois à 10 ans · Direction intuitive à bascule · Siège amovible 3 hauteurs',
      de: '15 Monate bis 10 Jahre · Gewichts-Lenkung · 3-fach verstellbarer Sitz',
      en: '15 months to 10 yrs · Lean-to-steer deck · 3-height removable seat',
    },
    description: {
      fr: 'Compact et ultra-maniable, le FlexRide évolue sans outil : draisienne guidée pour les tout-petits, trottinette avec assise puis trottinette grand enfant à guidon télescopique (jusqu’à 1,45 m). Roues larges silencieuses PU à éclairage LED auto-alimenté.',
      de: 'Kompakt und wendig: wächst vom Sitzroller bis zum Kinderroller mit Teleskoplenker (bis 1,45 m Körpergröße) mit.',
      en: 'Compact lean-to-steer system that grows seamlessly without tools from a seated toddler ride-on to a full big-kid telescopic scooter with glowing dynamo wheels.',
    },
    priceEur: 119,
    weightKg: 4.2,
    image: '/src/assets/images/evolutive_scooter_4in1_1795950022944.jpg',
    gallery: [
      '/src/assets/images/evolutive_scooter_4in1_1795950022944.jpg',
      '/src/assets/images/evolutive_trike_6in1_1795950022663.jpg',
    ],
    inStock: true,
    stockCount: 31,
    rating: 4.8,
    reviewCount: 77,
    homologation: {
      fr: 'CE EN 71 · Roulements ABEC-7 haute précision',
      de: 'CE EN 71 · ABEC-7 Kugellager',
      en: 'CE EN 71 · ABEC-7 precision bearings',
    },
    deliveryWindow: {
      fr: 'Expédition sous 24h · Colis livré en 48h (8,90 € ou offert dès 150 €)',
      de: 'Versand innerhalb 24 Std. (ab 150 € gratis)',
      en: 'Dispatches within 24h · 48h delivery',
    },
    warranty: {
      fr: 'Garantie 3 ans châssis & pièces d’usure disponibles',
      de: '3 Jahre Garantie & Ersatzteilversorgung',
      en: '3-year frame warranty & spare parts support',
    },
    highlights: {
      range: { fr: 'De 15 mois à 10 ans', de: '15 Mon. bis 10 Jahre', en: '15m to 10 yrs' },
      maxSpeed: { fr: '4-en-1 / 5-en-1', de: '4-in-1 / 5-in-1', en: '4-in-1 / 5-in-1' },
      power: { fr: 'Deck fibreglass 50 kg', de: 'Glasfaser-Deck 50 kg', en: '50 kg fiberglass deck' },
      weight: { fr: '4,2 kg', de: '4,2 kg', en: '4.2 kg' },
      chargingTime: { fr: 'Roues LED PU 120 mm', de: '120 mm LED PU-Rollen', en: '120 mm LED PU wheels' },
    },
    colorOptions: [
      {
        id: 'mint-cream',
        label: { fr: 'Sauge & Crème', de: 'Salbei & Creme', en: 'Sage & Cream' },
        colorHex: '#6EE7B7',
        priceDeltaEur: 0,
        inStock: true,
      },
      {
        id: 'copper-forest',
        label: { fr: 'Vert Forêt & Cuivre', de: 'Waldgrün & Kupfer', en: 'Forest & Copper' },
        colorHex: '#C2410C',
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    batteryOptions: [
      {
        id: 'edition-5en1',
        label: { fr: 'Édition 5-en-1 (Canne + Siège + Repose-pieds)', de: '5-in-1 Edition (komplett)', en: '5-in-1 Full Edition' },
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    specs: [
      {
        label: { fr: 'Configurations incluses', de: 'Enthaltene Modi', en: 'Included Modes' },
        value: { fr: 'Poussette draisienne · Draisienne · Trottinette assise · Trottinette 3 roues · Mode grand enfant', de: '5 werkzeuglose Umbau-Modi', en: '5 tool-free convertible stages' },
      },
      {
        label: { fr: 'Réglage guidon', de: 'Lenkerhöhe', en: 'Handlebar Height' },
        value: { fr: '4 hauteurs crantées (58 cm à 82 cm)', de: '4-fach höhenverstellbar (58–82 cm)', en: '4 notched heights (58–82 cm)' },
      },
    ],
    reviews: [
      {
        id: 'rev-4in1-1',
        author: 'Camille Dupont',
        location: 'Nantes, FR',
        rating: 5,
        date: '2026-10-25',
        verified: true,
        title: {
          fr: 'Économique et évolutif : sert autant au petit frère qu’à la grande sœur',
          de: 'Wächst perfekt mit und erspart mehrere Einzelkäufe',
          en: 'Smart long-term value for growing siblings',
        },
        comment: {
          fr: 'Très facile à nettoyer et les roues LED lumineuses rassurent à la tombée du jour.',
          de: 'Leicht zu reinigen und die leuchtenden LED-Räder sorgen für Sichtbarkeit.',
          en: 'Easy to clean and the glowing wheels boost dusk visibility.',
        },
      },
    ],
  },

  // ================= ACCESSOIRE UNIVERSEL =================
  {
    id: 'coval-acc-ulock-kit',
    sku: 'CEC-AC-ULOCK',
    category: 'accessories',
    subCategory: 'Sécurité & Sûreté',
    name: {
      fr: 'Kit Sécurité U-Lock Acier + Support Smartphone Alu + Sacoche Charge',
      de: 'Sicherheitsset U-Bügelschloss + Alu-Handyhalter + Ladetasche',
      en: 'U-Lock Steel Security Kit + Alloy Phone Mount + Charger Pouch',
    },
    subtitle: {
      fr: 'Compatible Vélos Électriques, Trottinettes & Engins Évolutifs · Montage rapide',
      de: 'Passend für E-Bikes, E-Scooter & mitwachsende Fahrzeuge · Schnellmontage',
      en: 'Fits E-Bikes, Electric Scooters & Evolutive Rides · Quick mount',
    },
    description: {
      fr: 'Protégez et équipez votre véhicule en un seul coffret : antivol en U acier trempé 14 mm gainé anti-rayures, support smartphone usiné CNC avec amortisseur de vibrations et sacoche étanche de potence/guidon pour transporter votre chargeur.',
      de: 'Komplett-Set für Alltag & Pendeln: 14-mm-Stahlbügelschloss mit Kratzschutz, CNC-Alu-Smartphonehalter und wasserdichte Lenkertasche.',
      en: 'Complete daily commuter kit: 14 mm hardened steel U-lock with scratch sleeve, CNC alloy vibration-damped phone mount, and weatherproof handlebar pouch.',
    },
    priceEur: 69,
    weightKg: 1.8,
    compatibiliteTags: [
      'Urban Glide S7',
      'Terra Trek X9',
      'Fold Cargo C4',
      'Aero S3 Pro',
      'Trail GT 1000',
      'KiddyMove 6-en-1',
      'FlexRide 4-en-1 / 5-en-1',
    ],
    image: '/src/assets/images/acc_universal_lock_kit_1795950023459.jpg',
    gallery: [
      '/src/assets/images/acc_universal_lock_kit_1795950023459.jpg',
      '/src/assets/images/scooter_urban_s3_1795950021369.jpg',
    ],
    inStock: true,
    stockCount: 37,
    rating: 4.9,
    reviewCount: 53,
    homologation: {
      fr: 'Antivol certifié SRA / Sold Secure Gold',
      de: 'Zertifiziert nach Sold Secure Gold / SRA',
      en: 'SRA / Sold Secure Gold rated lock',
    },
    deliveryWindow: {
      fr: 'Livraison 48h · Offerte (0,00 €) si commandé avec un véhicule',
      de: '48-Std.-Versand · Kostenlos (0,00 €) zusammen mit einem Fahrzeug',
      en: '48h delivery · Free (€0.00) when paired with any vehicle',
    },
    warranty: {
      fr: 'Garantie 2 ans constructeur',
      de: '2 Jahre Herstellergarantie',
      en: '2-year warranty',
    },
    highlights: {
      range: { fr: 'Acier 14 mm', de: '14 mm Stahl', en: '14 mm steel' },
      maxSpeed: { fr: 'Cintre 22–35 mm', de: 'Lenker 22–35 mm', en: '22–35 mm bar' },
      power: { fr: 'Sacoche 2,5 L IPX6', de: '2,5 L Tasche IPX6', en: '2.5 L IPX6 pouch' },
      weight: { fr: '1,80 kg', de: '1,80 kg', en: '1.80 kg' },
      chargingTime: { fr: '3 clés codées', de: '3 Sicherheitsschlüssel', en: '3 coded keys' },
    },
    colorOptions: [
      {
        id: 'obsidian-black',
        label: { fr: 'Noir Anodisé', de: 'Eloxiertes Schwarz', en: 'Anodized Black' },
        colorHex: '#18181B',
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    batteryOptions: [
      {
        id: 'universal-fit',
        label: { fr: 'Fixation Universelle Guidon & Potence', de: 'Universal-Halterung', en: 'Universal Bar & Stem Mount' },
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    specs: [
      {
        label: { fr: 'Compatibilité véhicules', de: 'Kompatibilität', en: 'Vehicle Compatibility' },
        value: { fr: 'Tous Vélos Électriques, Trottinettes Électriques & Châssis Évolutifs', de: 'Alle E-Bikes, E-Scooter & Kinderfahrzeuge', en: 'All E-Bikes, E-Scooters & Evolutive rides' },
      },
      {
        label: { fr: 'Protection antivol', de: 'Diebstahlschutz', en: 'Security Rating' },
        value: { fr: 'Anse acier trempé 14 mm double verrouillage + câble boucle acier 120 cm', de: '14 mm gehärteter Bügel + 120 cm Schlaufenkabel', en: '14 mm hardened shackle + 120 cm loop cable' },
      },
    ],
    reviews: [
      {
        id: 'rev-ulock-1',
        author: 'Romain Lefèvre',
        location: 'Lille, FR',
        rating: 5,
        date: '2026-11-08',
        verified: true,
        title: {
          fr: 'Livraison accessoire passée à 0 € avec ma trottinette Aero S3 Pro',
          de: 'Zubehör-Versand war 0 € zusammen mit meinem E-Scooter',
          en: 'Accessory shipping dropped to €0 with my Aero S3 Pro',
        },
        comment: {
          fr: 'Le support smartphone tient parfaitement sur les pavés et la sacoche range le chargeur sans prendre de place.',
          de: 'Der Handyhalter sitzt bombenfest und in der Tasche ist das Ladegerät immer dabei.',
          en: 'Phone mount never shifts over cobblestones and the pouch fits the charger cleanly.',
        },
      },
    ],
  },

  // ================= 6 NOUVEAUX ACCESSOIRES SPÉCIALISÉS =================
  {
    id: 'coval-acc-rack-pannier-25l',
    sku: 'CEC-AC-BAG25',
    category: 'accessories',
    subCategory: 'Stockage & Transport',
    name: {
      fr: 'Porte-Bagages MIK HD 27 kg + Double Sacoche Étanche 25L',
      de: 'MIK HD Gepäckträger 27 kg + Wasserdichte Doppeltasche 25L',
      en: 'MIK HD 27 kg Rear Rack + Waterproof 25L Double Pannier',
    },
    subtitle: {
      fr: 'Tissus TPU étanches IPX6 · Fixation rapide sans outil · Charge 27 kg',
      de: 'IPX6 TPU-Gewebe · Werkzeuglose Schnellbefestigung · 27 kg Traglast',
      en: 'IPX6 waterproof TPU · Tool-free quick release · 27 kg load rated',
    },
    description: {
      fr: 'Transportez courses, ordinateur 16 pouces et équipements en toute sécurité par tous les temps. Porte-bagages aluminium renforcé compatible système MIK HD et sacoche double 25L thermosoudée avec sangles réfléchissantes.',
      de: 'Sicherer Transport von Einkäufen und Laptop bei jedem Wetter: Verstärkter Aluminiumträger (MIK HD) mit wasserdichter 25L-Tasche.',
      en: 'Carry groceries, a 16-inch laptop, and gear safely in any weather with a reinforced MIK HD alloy rack and heat-welded 25L waterproof pannier set.',
    },
    priceEur: 139,
    weightKg: 2.1,
    compatibiliteTags: [
      'Urban Glide S7',
      'Terra Trek X9',
      'Fold Cargo C4',
    ],
    image: '/src/assets/images/acc_bike_rack_bag_1796710682828.jpg',
    gallery: [
      '/src/assets/images/acc_bike_rack_bag_1796710682828.jpg',
      '/src/assets/images/bike_urban_pro_1795076866358.jpg',
    ],
    inStock: true,
    stockCount: 22,
    rating: 4.9,
    reviewCount: 38,
    homologation: {
      fr: 'CE · ISO 11243 (27 kg) · Étanchéité IPX6',
      de: 'CE · ISO 11243 (27 kg) · IPX6 wasserdicht',
      en: 'CE · ISO 11243 (27 kg) · IPX6 waterproof',
    },
    deliveryWindow: {
      fr: 'Expédition sous 24h · Livraison assurée 48h',
      de: 'Versand innerhalb 24 Std. · 48 Std.',
      en: 'Dispatches within 24h · 48h delivery',
    },
    warranty: {
      fr: 'Garantie 2 ans constructeur',
      de: '2 Jahre Herstellergarantie',
      en: '2-year warranty',
    },
    highlights: {
      range: { fr: 'Volume 25 L', de: '25 L Volumen', en: '25 L capacity' },
      maxSpeed: { fr: 'MIK HD 27 kg', de: 'MIK HD 27 kg', en: 'MIK HD 27 kg' },
      power: { fr: 'Étanche IPX6', de: 'IPX6 Schutz', en: 'IPX6 sealed' },
      weight: { fr: '2,10 kg', de: '2,10 kg', en: '2.10 kg' },
      chargingTime: { fr: 'Montage 2 min', de: '2 Min. Montage', en: '2-min mount' },
    },
    colorOptions: [
      {
        id: 'slate-forest',
        label: { fr: 'Noir Mat & Forêt', de: 'Mattschwarz & Waldgrün', en: 'Matte Black & Forest' },
        colorHex: '#1E293B',
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    batteryOptions: [
      {
        id: 'pack-mik-25l',
        label: { fr: 'Porte-bagages + Sacoche 25L', de: 'Träger + 25L Tasche', en: 'Rack + 25L Pannier' },
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    specs: [
      {
        label: { fr: 'Charge maximale certifiée', de: 'Maximale Zuladung', en: 'Rated Load' },
        value: { fr: '27 kg (ISO 11243 · siège enfant MIK HD compatible)', de: '27 kg (ISO 11243 · MIK HD)', en: '27 kg (ISO 11243 · MIK HD)' },
      },
      {
        label: { fr: 'Étanchéité & Matériaux', de: 'Material & Schutz', en: 'Material & Sealing' },
        value: { fr: 'TPU 600D coutures soudées IPX6 · Aluminium 6061 anodisé', de: 'TPU 600D IPX6 · Aluminium 6061', en: 'Heat-welded 600D TPU IPX6 · 6061 Alloy' },
      },
    ],
    reviews: [],
  },
  {
    id: 'coval-acc-safety-repair-kit',
    sku: 'CEC-AC-TOOL8',
    category: 'accessories',
    subCategory: 'Sécurité & Sûreté',
    name: {
      fr: 'Pack Sûreté & Dépannage : Rétroviseur HD + Mini-Pompe + Multi-Outils',
      de: 'Pannenset: HD-Rückspiegel + Minipumpe + Multitool',
      en: 'Safety & Roadside Kit: HD Mirror + Alloy Mini-Pump + Multi-Tool',
    },
    subtitle: {
      fr: 'Rétroviseur anti-éblouissement gauche · Pompe manomètre 110 PSI · 12 embouts Cr-V',
      de: 'Blendfreier Spiegel · 110 PSI Pumpe mit Manometer · 12-fach Multitool',
      en: 'Anti-glare bar mirror · 110 PSI gauge pump · 12-bit Cr-V tool',
    },
    description: {
      fr: 'Restez autonome sur chaque trajet. Ce pack regroupe un rétroviseur HD grand-angle certifié E-mark pour cintre 22 mm, une mini-pompe aluminium haute pression Presta/Schrader et un multi-outils acier chrome-vanadium.',
      de: 'Unabhängig auf jeder Fahrt: E-geprüfter Weitwinkelspiegel, Hochdruck-Alupumpe mit Manometer und Chrome-Vanadium-Multitool.',
      en: 'Stay self-sufficient on every ride with an E-marked wide-angle bar mirror, Presta/Schrader gauge mini-pump, and chrome-vanadium multi-tool.',
    },
    priceEur: 64,
    weightKg: 0.78,
    compatibiliteTags: [
      'Urban Glide S7',
      'Terra Trek X9',
      'Fold Cargo C4',
      'Aero S3 Pro',
      'Trail GT 1000',
    ],
    image: '/src/assets/images/acc_repair_pump_mirror_1796710685987.jpg',
    gallery: [
      '/src/assets/images/acc_repair_pump_mirror_1796710685987.jpg',
    ],
    inStock: true,
    stockCount: 35,
    rating: 4.8,
    reviewCount: 44,
    homologation: {
      fr: 'Rétroviseur homologué CE E-mark · Outillage Cr-V',
      de: 'E-geprüfter Spiegel · Cr-V Werkzeug',
      en: 'CE E-mark mirror · Cr-V Steel tools',
    },
    deliveryWindow: {
      fr: 'Expédition sous 24h · Livraison 48h',
      de: 'Versand innerhalb 24 Std.',
      en: 'Dispatches within 24h · 48h delivery',
    },
    warranty: {
      fr: 'Garantie 2 ans constructeur',
      de: '2 Jahre Garantie',
      en: '2-year warranty',
    },
    highlights: {
      range: { fr: 'Pression 110 PSI', de: 'Bis 110 PSI', en: 'Up to 110 PSI' },
      maxSpeed: { fr: 'Homologué E-mark', de: 'E-Prüfzeichen', en: 'E-mark rated' },
      power: { fr: '12 fonctions Cr-V', de: '12 Funktionen', en: '12-in-1 Cr-V' },
      weight: { fr: '0,78 kg', de: '0,78 kg', en: '0.78 kg' },
      chargingTime: { fr: 'Presta & Schrader', de: 'Presta & Schrader', en: 'Dual valve' },
    },
    colorOptions: [
      {
        id: 'anodized-graphite',
        label: { fr: 'Noir & Argent CNC', de: 'Schwarz & Silber CNC', en: 'Black & CNC Silver' },
        colorHex: '#334155',
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    batteryOptions: [
      {
        id: 'kit-3-pieces',
        label: { fr: 'Coffret complet 3 pièces', de: 'Komplett-Set 3-teilig', en: 'Complete 3-Piece Kit' },
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    specs: [
      {
        label: { fr: 'Rétroviseur', de: 'Rückspiegel', en: 'Mirror' },
        value: { fr: 'Verre bleuté anti-reflets incassable · Rotule 360° aluminium', de: 'Bruchsicheres Blauglas · 360° Alu-Arm', en: 'Shatterproof blue anti-glare glass · 360° arm' },
      },
      {
        label: { fr: 'Pompe & Outillage', de: 'Pumpe & Werkzeug', en: 'Pump & Tools' },
        value: { fr: 'Corps alu usiné 7,5 bar + manomètre · Clés Allen 2–8 mm, Torx T25', de: 'Alupumpe 7,5 bar + Inbus 2–8 mm, T25', en: 'Alloy pump 7.5 bar + Hex 2–8 mm, T25' },
      },
    ],
    reviews: [],
  },
  {
    id: 'coval-acc-ebike-upgrade-pro',
    sku: 'CEC-AC-UPG48',
    category: 'accessories',
    subCategory: 'Vélo électrique amélioré',
    name: {
      fr: 'Kit Upgrade Confort & Performance VAE : Tige Suspendue + Selle Gel + Pédales CNC',
      de: 'E-Bike Komfort- & Performance-Upgrade: Federsattelstütze + Gelsattel + CNC-Pedale',
      en: 'E-Bike Pro Upgrade Kit: Suspension Seatpost + Gel Saddle + CNC Pedals',
    },
    subtitle: {
      fr: 'Parallélogramme débattement 50 mm · Selle à mémoire de forme · Pédales grip Cr-Mo',
      de: '50 mm Parallelogramm-Federung · Memory-Foam Sattel · CNC Cr-Mo Pedale',
      en: '50 mm parallelogram damping · Memory foam saddle · Cr-Mo CNC pedals',
    },
    description: {
      fr: 'Transformez votre confort et votre rendement au pédalage : tige de selle parallélogramme filtrant chocs et pavés, selle anatomique haute densité sans pression périnéale et paire de pédales plateforme en aluminium CNC avec picots antidérapants.',
      de: 'Spürbar mehr Komfort und Kraftübertragung: Parallelogramm-Federsattelstütze, ergonomischer Gelsattel und rutschfeste CNC-Plattformpedale.',
      en: 'Upgrade ride plushness and pedaling efficiency with a parallelogram suspension seatpost, pressure-relief gel saddle, and sealed-bearing CNC alloy platform pedals.',
    },
    priceEur: 179,
    weightKg: 1.65,
    compatibiliteTags: [
      'Urban Glide S7',
      'Terra Trek X9',
      'Fold Cargo C4',
    ],
    image: '/src/assets/images/acc_ebike_upgrade_kit_1796710684474.jpg',
    gallery: [
      '/src/assets/images/acc_ebike_upgrade_kit_1796710684474.jpg',
      '/src/assets/images/bike_trekking_allroad_1795076865960.jpg',
    ],
    inStock: true,
    stockCount: 15,
    rating: 4.9,
    reviewCount: 29,
    homologation: {
      fr: 'ISO 4210-9 · Résistance VAE / VTT électrique jusqu’à 130 kg',
      de: 'ISO 4210-9 · Bis 130 kg Fahrergewicht',
      en: 'ISO 4210-9 · E-Bike rated up to 130 kg',
    },
    deliveryWindow: {
      fr: 'Expédition sous 24h · Livraison offerte dès 150 €',
      de: 'Versand innerhalb 24 Std. · Gratisversand ab 150 €',
      en: 'Dispatches within 24h · Free shipping over €150',
    },
    warranty: {
      fr: 'Garantie 2 ans constructeur',
      de: '2 Jahre Garantie',
      en: '2-year warranty',
    },
    highlights: {
      range: { fr: 'Débattement 50 mm', de: '50 mm Federweg', en: '50 mm travel' },
      maxSpeed: { fr: 'Diamètre 27,2 / 31,6 mm', de: '27,2 / 31,6 mm', en: '27.2 / 31.6 mm' },
      power: { fr: 'Roulements étanches CNC', de: 'Industrielager CNC', en: 'Sealed CNC bearings' },
      weight: { fr: '1,65 kg (kit)', de: '1,65 kg (Set)', en: '1.65 kg (kit)' },
      chargingTime: { fr: 'Installation 10 min', de: '10 Min. Einbau', en: '10-min install' },
    },
    colorOptions: [
      {
        id: 'obsidian-pro',
        label: { fr: 'Noir Anodisé & Titane', de: 'Schwarz & Titan', en: 'Anodized Black & Titanium' },
        colorHex: '#18181B',
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    batteryOptions: [
      {
        id: 'diam-31-6',
        label: { fr: 'Diamètre 31,6 mm + adaptateur 27,2 mm inclus', de: '31,6 mm inkl. 27,2 mm Hülse', en: '31.6 mm + 27.2 mm shim included' },
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    specs: [
      {
        label: { fr: 'Suspension tige de selle', de: 'Federung', en: 'Seatpost Travel' },
        value: { fr: 'Parallélogramme 4 pivots · Réglage précharge 55–130 kg', de: '4-Gelenk Parallelogramm · 55–130 kg einstellbar', en: '4-bar parallelogram · 55–130 kg preload adjust' },
      },
      {
        label: { fr: 'Selle & Pédales', de: 'Sattel & Pedale', en: 'Saddle & Pedals' },
        value: { fr: 'Gel haute densité + canal central · Pédales plateforme 9/16" Cr-Mo', de: 'Ergonomischer Gelsattel · 9/16" Cr-Mo CNC Pedale', en: 'Vented gel saddle · 9/16" Cr-Mo CNC pedals' },
      },
    ],
    reviews: [],
  },
  {
    id: 'coval-acc-lighting-stvz0-1200',
    sku: 'CEC-AC-LUX12',
    category: 'accessories',
    subCategory: 'Éclairage & Visibilité',
    name: {
      fr: 'Kit Éclairage Full LED StVZO 1200 lm + Feu Stop Radar USB-C',
      de: 'StVZO LED-Lichtset 1200 lm + Radar-Bremslicht USB-C',
      en: 'StVZO 1200 lm Full-LED Light Set + Brake Sensor Rear Light',
    },
    subtitle: {
      fr: 'Faisceau anti-éblouissement 140 m · Capteur de freinage arrière · Boîtier alu IPX6',
      de: '140 m blendfreier Lichtkegel · Integrierter Bremssensor · IPX6 Alu-Gehäuse',
      en: '140 m anti-glare cutoff beam · Auto brake-sensing tail light · IPX6 alloy',
    },
    description: {
      fr: 'Voyez et soyez vu jusqu’à 1,2 km. Phare avant CNC de 1 200 lumens à coupure nette conforme StVZO (n’éblouit pas les véhicules en face) couplé à un feu arrière intelligent qui s’intensifie instantanément à chaque décélération.',
      de: 'Sehen und gesehen werden bis 1,2 km: Blendfreier 1.200-Lumen StVZO-Frontscheinwerfer und intelligentes Brems-Rücklicht mit USB-C.',
      en: 'Dual StVZO-cut front beam (1,200 lumens, 140 m throw) paired with an accelerometer rear brake light housed in waterproof IPX6 CNC aluminum.',
    },
    priceEur: 89,
    weightKg: 0.34,
    compatibiliteTags: [
      'Urban Glide S7',
      'Terra Trek X9',
      'Fold Cargo C4',
      'Aero S3 Pro',
      'Trail GT 1000',
      'KiddyMove 6-en-1',
      'FlexRide 4-en-1 / 5-en-1',
    ],
    image: '/src/assets/images/acc_bike_lights_set_1796710684938.jpg',
    gallery: [
      '/src/assets/images/acc_bike_lights_set_1796710684938.jpg',
    ],
    inStock: true,
    stockCount: 29,
    rating: 4.9,
    reviewCount: 61,
    homologation: {
      fr: 'StVZO / CE R10 · Étanchéité IPX6',
      de: 'StVZO zugelassen · IPX6',
      en: 'StVZO / CE R10 · IPX6 Rated',
    },
    deliveryWindow: {
      fr: 'Expédition sous 24h · Livraison 48h',
      de: 'Versand innerhalb 24 Std.',
      en: 'Dispatches within 24h · 48h delivery',
    },
    warranty: {
      fr: 'Garantie 2 ans constructeur',
      de: '2 Jahre Garantie',
      en: '2-year warranty',
    },
    highlights: {
      range: { fr: 'Autonomie 36h éco', de: 'Bis 36 Std. Eco', en: 'Up to 36h Eco' },
      maxSpeed: { fr: 'Portée 140 mètres', de: '140 m Leuchtweite', en: '140 m beam throw' },
      power: { fr: '1 200 lm · Capteur stop', de: '1.200 lm · Bremslicht', en: '1,200 lm · Brake LED' },
      weight: { fr: '0,34 kg (paire)', de: '0,34 kg (Set)', en: '0.34 kg (pair)' },
      chargingTime: { fr: '2h30 (USB-C)', de: '2,5 Std. (USB-C)', en: '2.5h (USB-C)' },
    },
    colorOptions: [
      {
        id: 'matte-alu',
        label: { fr: 'Aluminium Noir Mat', de: 'Alu Mattschwarz', en: 'Matte Black Alloy' },
        colorHex: '#18181B',
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    batteryOptions: [
      {
        id: 'usb-c-4000mah',
        label: { fr: 'Pack Avant 4 000 mAh + Arrière 900 mAh', de: 'Front 4.000 mAh + Rück 900 mAh', en: 'Front 4,000 mAh + Rear 900 mAh' },
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    specs: [
      {
        label: { fr: 'Puissance & Faisceau', de: 'Leuchtkraft', en: 'Output & Beam' },
        value: { fr: '1 200 lm CREE LED · Coupure optique StVZO anti-éblouissement', de: '1.200 lm CREE · Blendfreie StVZO Optik', en: '1,200 lm CREE LED · StVZO anti-glare cutoff' },
      },
      {
        label: { fr: 'Batterie & Recharge', de: 'Akku & Laden', en: 'Battery & Charging' },
        value: { fr: '4 000 mAh (6h pleine puissance / 36h éco) · USB-C charge rapide', de: '4.000 mAh · USB-C Schnellladung', en: '4,000 mAh · USB-C fast charge' },
      },
    ],
    reviews: [],
  },
  {
    id: 'coval-acc-gps-cockpit-pro',
    sku: 'CEC-AC-GPS5',
    category: 'accessories',
    subCategory: 'Compteurs, GPS & Électronique',
    name: {
      fr: 'Compteur GPS Couleur ANT+/BLE + Support Smartphone Aluminium CNC',
      de: 'ANT+/BLE Farb-GPS-Computer + CNC Alu-Handyhalter',
      en: 'ANT+/BLE Color GPS Bike Computer + CNC Alloy Phone Mount',
    },
    subtitle: {
      fr: 'Navigation virage par virage · Synchronisation batterie VAE · Fixation quart-de-tour',
      de: 'Abbiegehinweise · E-Bike Akku-Telemetrie · Quarter-Turn CNC-Halterung',
      en: 'Turn-by-turn navigation · E-bike telemetry · Quarter-turn CNC clamp',
    },
    description: {
      fr: 'Pilotez chaque kilomètre avec précision. Compteur GPS multi-constellations (GPS + Galileo + GLONASS) à écran couleur anti-reflets 2,6" avec alertes autonomie VAE, accompagné d’un support smartphone alu usiné anti-vibrations pour cintres 22–35 mm.',
      de: 'Präzise Navigation auf jeder Tour: Multi-GNSS Farb-Bikecomputer mit 2,6"-Display und E-Bike-Reichweitenanzeige plus gefederter Alu-Handyhalterung.',
      en: 'Multi-GNSS 2.6" anti-glare color GPS cycling computer with live e-bike range & battery telemetry, paired with a vibration-damped CNC bar mount.',
    },
    priceEur: 119,
    weightKg: 0.28,
    compatibiliteTags: [
      'Urban Glide S7',
      'Terra Trek X9',
      'Fold Cargo C4',
      'Aero S3 Pro',
      'Trail GT 1000',
    ],
    image: '/src/assets/images/acc_phone_gps_mount_1796710684031.jpg',
    gallery: [
      '/src/assets/images/acc_phone_gps_mount_1796710684031.jpg',
    ],
    inStock: true,
    stockCount: 27,
    rating: 4.9,
    reviewCount: 34,
    homologation: {
      fr: 'CE RED · Étanchéité IPX7 immersion · ANT+ / BLE 5.2',
      de: 'CE RED · IPX7 wasserdicht · ANT+ / BLE 5.2',
      en: 'CE RED · IPX7 waterproof · ANT+ / BLE 5.2',
    },
    deliveryWindow: {
      fr: 'Expédition sous 24h · Livraison 48h',
      de: 'Versand innerhalb 24 Std.',
      en: 'Dispatches within 24h · 48h delivery',
    },
    warranty: {
      fr: 'Garantie 2 ans constructeur',
      de: '2 Jahre Garantie',
      en: '2-year warranty',
    },
    highlights: {
      range: { fr: 'Autonomie 32h GPS', de: '32 Std. GPS-Laufzeit', en: '32h GPS runtime' },
      maxSpeed: { fr: 'GPS / Galileo / GLONASS', de: 'Multi-GNSS', en: 'Multi-GNSS' },
      power: { fr: 'ANT+ / Bluetooth 5.2', de: 'ANT+ / BLE 5.2', en: 'ANT+ / BLE 5.2' },
      weight: { fr: '0,28 kg (pack)', de: '0,28 kg (Set)', en: '0.28 kg (set)' },
      chargingTime: { fr: '2h00 (USB-C)', de: '2 Std. (USB-C)', en: '2h (USB-C)' },
    },
    colorOptions: [
      {
        id: 'stealth-cnc',
        label: { fr: 'Noir CNC Anodisé', de: 'CNC Schwarz Eloxiert', en: 'Anodized Black CNC' },
        colorHex: '#18181B',
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    batteryOptions: [
      {
        id: 'bundle-gps-alu',
        label: { fr: 'Compteur GPS + Support Alu déporté', de: 'GPS-Computer + Alu-Halter', en: 'GPS Computer + Out-Front Alloy Mount' },
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    specs: [
      {
        label: { fr: 'Écran & Autonomie', de: 'Display & Akku', en: 'Display & Battery' },
        value: { fr: 'LCD transflectif couleur 2,6" haute lisibilité · 32h USB-C', de: '2,6" transflexives Farbdisplay · 32 Std. Laufzeit', en: '2.6" transflective color screen · 32h USB-C' },
      },
      {
        label: { fr: 'Connectivité', de: 'Konnektivität', en: 'Connectivity' },
        value: { fr: 'ANT+ LEV (VAE), Bluetooth 5.2 (Strava/Komoot GPX sync), altimètre barométrique', de: 'ANT+ LEV, BLE 5.2, Barometer', en: 'ANT+ LEV, BLE 5.2, Barometric altimeter' },
      },
    ],
    reviews: [],
  },
  {
    id: 'coval-acc-sport-sensors-kit',
    sku: 'CEC-AC-SPT3',
    category: 'accessories',
    subCategory: 'Sport, Performance & Capteurs',
    name: {
      fr: 'Pack Sport & Capteurs : Montre GPS Endurance + Cardio + Capteur Cadence',
      de: 'Sport- & Sensoren-Set: GPS-Sportuhr + Herzfrequenzgurt + Trittfrequenzsensor',
      en: 'Sport & Telemetry Bundle: GPS Watch + Heart Rate Strap + Cadence Sensor',
    },
    subtitle: {
      fr: 'Suivi cadence, puissance & zones cardio · Double protocole ANT+ / BLE · IP68',
      de: 'Trittfrequenz-, Leistungs- & Puls-Analyse · Dual ANT+ / BLE · IP68',
      en: 'Cadence, wattage & HR zone tracking · Dual ANT+ / BLE · IP68',
    },
    description: {
      fr: 'Optimisez vos entraînements et votre cadence sur vélo électrique ou musculaire. Inclut une montre GPS multi-sports 14 jours d’autonomie, une ceinture cardio optique/ECG et un capteur combiné vitesse/cadence sans aimant.',
      de: 'Perfekte Leistungssteuerung beim Training und Pendeln: GPS-Sportuhr (14 Tage Akku), präziser Brustgurt und magnetloser Trittfrequenzsensor.',
      en: 'Track pedaling efficiency, cardiac zones, and range effort with a 14-day GPS sport watch, ECG chest strap, and magnet-free cadence/speed pod.',
    },
    priceEur: 199,
    weightKg: 0.22,
    compatibiliteTags: [
      'Urban Glide S7',
      'Terra Trek X9',
      'Fold Cargo C4',
    ],
    image: '/src/assets/images/acc_sport_sensors_watch_1796710684655.jpg',
    gallery: [
      '/src/assets/images/acc_sport_sensors_watch_1796710684655.jpg',
    ],
    inStock: true,
    stockCount: 18,
    rating: 4.9,
    reviewCount: 23,
    homologation: {
      fr: 'CE / RoHS · Étanche 5 ATM (IP68)',
      de: 'CE / RoHS · Wasserdicht 5 ATM',
      en: 'CE / RoHS · 5 ATM Waterproof (IP68)',
    },
    deliveryWindow: {
      fr: 'Expédition sous 24h · Livraison offerte dès 150 €',
      de: 'Versand innerhalb 24 Std. · Gratisversand ab 150 €',
      en: 'Dispatches within 24h · Free shipping over €150',
    },
    warranty: {
      fr: 'Garantie 2 ans constructeur',
      de: '2 Jahre Garantie',
      en: '2-year warranty',
    },
    highlights: {
      range: { fr: 'Autonomie 14 jours', de: '14 Tage Akkulaufzeit', en: '14-day battery' },
      maxSpeed: { fr: 'GPS + Cardio + Cadence', de: 'GPS + Puls + Kadenz', en: 'GPS + HR + Cadence' },
      power: { fr: 'Zones VO2 & Puissance', de: 'VO2 & Leistungszonen', en: 'VO2 & Power zones' },
      weight: { fr: '0,22 kg (pack)', de: '0,22 kg (Set)', en: '0.22 kg (bundle)' },
      chargingTime: { fr: '1h30 magnétique', de: '1,5 Std. Magnetlader', en: '1.5h magnetic' },
    },
    colorOptions: [
      {
        id: 'forest-slate',
        label: { fr: 'Ardoise & Vert Forêt', de: 'Schiefer & Waldgrün', en: 'Slate & Forest' },
        colorHex: '#003314',
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    batteryOptions: [
      {
        id: 'full-telemetry-kit',
        label: { fr: 'Montre GPS + Ceinture Cardio + Capteur Cadence', de: 'Uhr + Brustgurt + Kadenzsensor', en: 'GPS Watch + HR Strap + Cadence Pod' },
        priceDeltaEur: 0,
        inStock: true,
      },
    ],
    specs: [
      {
        label: { fr: 'Capteurs inclus', de: 'Enthaltene Sensoren', en: 'Included Sensors' },
        value: { fr: 'Cardiofréquencemètre ±1 bpm · Capteur cadence & vitesse sans aimant', de: 'Herzfrequenz ±1 bpm · Magnetloser Kadenz- & Speedsensor', en: '±1 bpm HR strap · Magnetless cadence & speed pod' },
      },
      {
        label: { fr: 'Compatibilité applications', de: 'App-Kompatibilität', en: 'App Compatibility' },
        value: { fr: 'ANT+ & Bluetooth 5.3 · Export Strava, Komoot, Garmin & Apple Santé', de: 'ANT+ & BLE 5.3 · Strava, Komoot, Apple Health', en: 'ANT+ & BLE 5.3 · Strava, Komoot & Apple Health sync' },
      },
    ],
    reviews: [],
  },
  ...EXTRA_CATEGORY_PRODUCTS,
];
