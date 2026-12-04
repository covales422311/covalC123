import type { Language } from '../types/store';

export interface CheckoutCopy {
  title: string;
  subtitle: string;
  close: string;
  stepCustomer: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  postalCode: string;
  city: string;
  country: string;
  vatBadgeEu: string;
  vatBadgeExport: string;
  stepDelivery: string;
  pickupTitle: string;
  pickupFree: string;
  courierTitle: string;
  courierDesc: string;
  shippingTitle: string;
  shippingDesc: string;
  shippingFreeBadge: string;
  shippingThresholdProgress: string;
  stepPaymentPlan: string;
  planFullTitle: string;
  planFullDesc: string;
  planDepositTitle: string;
  planDepositDesc: string;
  dueTodayLabel: string;
  balanceDeliveryLabel: string;
  stepGateway: string;
  gatewaySubtitle: string;
  stripeGroupTitle: string;
  stripeCardAppleGoogle: string;
  mollieGroupTitle: string;
  mollieCard: string;
  mollieKlarna: string;
  mollieSofort: string;
  mollieGiropay: string;
  paypalGroupTitle: string;
  paypalBusiness: string;
  demoGroupTitle: string;
  demoDesc: string;
  demoPayBtn: string;
  summaryTitle: string;
  totalWeight: string;
  subtotalHt: string;
  vatLabel: string;
  deliveryLabel: string;
  freeLabel: string;
  grandTotal: string;
  payNowTotal: string;
  balanceLaterTotal: string;
  reservationNotice: string;
  validationError: string;
  courierInvalidError: string;
  processing: string;
  confirmedTitle: string;
  confirmedSub: string;
  confirmedOrderNo: string;
  confirmedTxNo: string;
  confirmedProvider: string;
  backToStore: string;
}

export const CHECKOUT_COPY: Record<Language, CheckoutCopy> = {
  fr: {
    title: 'Tunnel de commande international',
    subtitle:
      'Calcul automatique de la TVA, logistique depuis la France et 4 passerelles de paiement',
    close: 'Fermer',
    stepCustomer: '1. Coordonnées & Pays de facturation (TVA automatique)',
    fullName: 'Nom complet / Raison sociale',
    email: 'E-mail de confirmation',
    phone: 'Téléphone',
    address: 'Adresse postale',
    postalCode: 'Code postal',
    city: 'Ville',
    country: 'Pays de livraison',
    vatBadgeEu: 'TVA {vat}% appliquée automatiquement (France & Union européenne)',
    vatBadgeExport: 'TVA {vat}% — Exonération exportation hors Union européenne',
    stepDelivery: '2. Logistique & Livraison depuis la France',
    pickupTitle: '1. Retrait gratuit en point de collecte en France',
    pickupFree: 'Gratuit (0 €)',
    courierTitle: '2. Livraison locale par coursier selon le code postal',
    courierDesc:
      'Remise en main propre autour de {city} et départements limitrophes ({courierDepts})',
    shippingTitle:
      '3. Expédition nationale et internationale (France, Allemagne, UE, Monde)',
    shippingDesc:
      'Tarif dynamique par tranches de poids (<30 kg, 30–60 kg, >60 kg) · Offert dès {threshold}',
    shippingFreeBadge: 'Offerte',
    shippingThresholdProgress:
      'Ajoutez encore {amount} pour bénéficier de la livraison gratuite.',
    stepPaymentPlan: '3. Option de paiement',
    planFullTitle: 'Option A — Paiement intégral en ligne (100 %)',
    planFullDesc:
      'Règlement complet en ligne aujourd’hui. Aucun solde à régler à la réception.',
    planDepositTitle:
      'Option B — Réservation avec acompte de {pct} % en ligne + solde {balancePct} % à la livraison',
    planDepositDesc:
      'Payez {pct} % aujourd’hui pour bloquer votre véhicule/commande et réglez les {balancePct} % restants à la livraison.',
    dueTodayLabel: 'À payer immédiatement',
    balanceDeliveryLabel: 'Solde {balancePct} % à la livraison',
    stepGateway: '4. Passerelle de paiement sécurisée',
    gatewaySubtitle:
      'Sélectionnez l’une des passerelles actives ou testez gratuitement en Mode Démonstration.',
    stripeGroupTitle: 'Stripe — Cartes bancaires, Apple Pay & Google Pay',
    stripeCardAppleGoogle: 'Payer via Stripe (CB / Apple Pay / Google Pay)',
    mollieGroupTitle: 'Mollie — Europe (Cartes, Klarna, SOFORT, Giropay)',
    mollieCard: 'Carte bancaire',
    mollieKlarna: 'Klarna',
    mollieSofort: 'SOFORT',
    mollieGiropay: 'Giropay',
    paypalGroupTitle: 'PayPal Business — Express & Cartes',
    paypalBusiness: 'Payer avec PayPal Business',
    demoGroupTitle: 'Mode Démonstration / Test gratuit intégré (sans clé API)',
    demoDesc:
      'Validez immédiatement une commande de test complète avec génération de facture PDF et suivi de commande.',
    demoPayBtn: 'Valider en Mode Démonstration (Test gratuit)',
    summaryTitle: 'Récapitulatif de commande',
    totalWeight: 'Poids total du panier',
    subtotalHt: 'Sous-total articles HT',
    vatLabel: 'TVA',
    deliveryLabel: 'Frais de livraison',
    freeLabel: 'Offerte',
    grandTotal: 'Total commande TTC',
    payNowTotal: 'Montant réglé aujourd’hui',
    balanceLaterTotal: 'Solde restant à la livraison',
    reservationNotice:
      'Inclut article(s) sur réservation / précommande (expédition sous 15 jours)',
    validationError:
      'Veuillez renseigner vos coordonnées complètes (nom, e-mail, téléphone, adresse, code postal et ville).',
    courierInvalidError:
      'Veuillez saisir un code postal éligible au coursier local ({courierDepts}) ou choisir l’expédition nationale/internationale.',
    processing: 'Initialisation du paiement...',
    confirmedTitle: 'Commande enregistrée avec succès',
    confirmedSub:
      'Votre commande et votre dossier d’expédition depuis {city} (France) ont été créés.',
    confirmedOrderNo: 'Numéro de commande',
    confirmedTxNo: 'Référence transaction',
    confirmedProvider: 'Passerelle sélectionnée',
    backToStore: 'Retourner à la boutique',
  },
  de: {
    title: 'Internationaler Bestell- & Zahlungsabschluss',
    subtitle:
      'Automatische MwSt.-Berechnung, Versand ab Frankreich & 4 Zahlungsanbieter',
    close: 'Schließen',
    stepCustomer: '1. Kundendaten & Zielland (automatische MwSt.)',
    fullName: 'Vollständiger Name / Firma',
    email: 'Bestätigungs-E-Mail',
    phone: 'Telefonnummer',
    address: 'Straße und Hausnummer',
    postalCode: 'Postleitzahl',
    city: 'Stadt',
    country: 'Zielland',
    vatBadgeEu: '{vat} % MwSt. automatisch berechnet (Frankreich & EU)',
    vatBadgeExport: '{vat} % MwSt. — Steuerfreie Ausfuhr außerhalb der EU',
    stepDelivery: '2. Logistik & Versand aus Frankreich',
    pickupTitle: '1. Kostenlose Abholung in Frankreich',
    pickupFree: 'Kostenlos (0 €)',
    courierTitle: '2. Lokaler Kurierdienst nach Postleitzahl',
    courierDesc:
      'Persönliche Zustellung im Raum {city} (PLZ {courierDepts})',
    shippingTitle:
      '3. Nationaler & internationaler Versand (Frankreich, Deutschland, EU, Welt)',
    shippingDesc:
      'Dynamisch nach Gewicht (<30 kg, 30–60 kg, >60 kg) · Kostenlos ab {threshold}',
    shippingFreeBadge: 'Kostenlos',
    shippingThresholdProgress:
      'Noch {amount} bis zum kostenlosen Versand.',
    stepPaymentPlan: '3. Zahlungsoption',
    planFullTitle: 'Option A — Sofortige Vollzahlung (100 %)',
    planFullDesc:
      'Vollständige Online-Zahlung heute. Keine Restzahlung bei Zustellung.',
    planDepositTitle:
      'Option B — Reservierung mit {pct} % Anzahlung + {balancePct} % bei Lieferung',
    planDepositDesc:
      'Zahlen Sie heute {pct} % online zur Reservierung und {balancePct} % bei Lieferung.',
    dueTodayLabel: 'Heute fällig',
    balanceDeliveryLabel: 'Restbetrag {balancePct} % bei Lieferung',
    stepGateway: '4. Zahlungsanbieter wählen',
    gatewaySubtitle:
      'Wählen Sie Stripe, Mollie, PayPal Business oder den kostenlosen Demo-Testmodus.',
    stripeGroupTitle: 'Stripe — Kreditkarte, Apple Pay & Google Pay',
    stripeCardAppleGoogle: 'Mit Stripe bezahlen (Karte / Apple Pay / Google Pay)',
    mollieGroupTitle: 'Mollie — Europa (Karte, Klarna, SOFORT, Giropay)',
    mollieCard: 'Kreditkarte',
    mollieKlarna: 'Klarna',
    mollieSofort: 'SOFORT',
    mollieGiropay: 'Giropay',
    paypalGroupTitle: 'PayPal Business — Express & Karten',
    paypalBusiness: 'Mit PayPal Business bezahlen',
    demoGroupTitle: 'Kostenloser Demo- / Testmodus (ohne API-Keys)',
    demoDesc:
      'Testen Sie den kompletten Bestellprozess inklusive PDF-Rechnung und Bestellübersicht.',
    demoPayBtn: 'Testbestellung im Demo-Modus abschließen',
    summaryTitle: 'Bestellübersicht',
    totalWeight: 'Gesamtgewicht',
    subtotalHt: 'Zwischensumme Netto',
    vatLabel: 'MwSt.',
    deliveryLabel: 'Versandkosten',
    freeLabel: 'Kostenlos',
    grandTotal: 'Gesamtsumme inkl. MwSt.',
    payNowTotal: 'Heute zu zahlen',
    balanceLaterTotal: 'Restbetrag bei Lieferung',
    reservationNotice: 'Enthält Artikel auf Vorbestellung / Reservierung',
    validationError: 'Bitte füllen Sie alle Adressfelder vollständig aus.',
    courierInvalidError:
      'Bitte gültige Kurier-PLZ ({courierDepts}) eingeben oder Versand wählen.',
    processing: 'Zahlung wird initialisiert...',
    confirmedTitle: 'Bestellung erfolgreich erfasst',
    confirmedSub:
      'Ihre Bestellung und die Versandpapiere ab {city} (Frankreich) wurden erstellt.',
    confirmedOrderNo: 'Bestellnummer',
    confirmedTxNo: 'Transaktions-ID',
    confirmedProvider: 'Zahlungsanbieter',
    backToStore: 'Zurück zum Shop',
  },
  en: {
    title: 'International Checkout & Payment',
    subtitle:
      'Automatic EU VAT, weight-tiered shipping from France & 4 modular payment gateways',
    close: 'Close',
    stepCustomer: '1. Billing & Delivery Country (Auto VAT)',
    fullName: 'Full name / Company',
    email: 'Confirmation email',
    phone: 'Phone number',
    address: 'Street address',
    postalCode: 'Postal code',
    city: 'City',
    country: 'Destination country',
    vatBadgeEu: '{vat}% VAT applied automatically (France & European Union)',
    vatBadgeExport: '{vat}% VAT — Export tax exemption outside the EU',
    stepDelivery: '2. Logistics & Shipping from France',
    pickupTitle: '1. Free Pickup Point in France',
    pickupFree: 'Free (€0)',
    courierTitle: '2. Local Courier Delivery by Postal Code',
    courierDesc:
      'Direct courier handover around {city} (postal codes {courierDepts})',
    shippingTitle:
      '3. National & International Shipping (France, Germany, EU, Worldwide)',
    shippingDesc:
      'Calculated dynamically by weight tier (<30 kg, 30–60 kg, >60 kg) · Free from {threshold}',
    shippingFreeBadge: 'Free',
    shippingThresholdProgress: 'Add {amount} more for complimentary shipping.',
    stepPaymentPlan: '3. Payment Option',
    planFullTitle: 'Option A — Full Online Payment (100%)',
    planFullDesc:
      'Settle the full balance online today with zero balance due at delivery.',
    planDepositTitle:
      'Option B — Reservation with {pct}% Deposit Online + {balancePct}% on Delivery',
    planDepositDesc:
      'Pay {pct}% online today to reserve your order and settle the remaining {balancePct}% on delivery.',
    dueTodayLabel: 'Due immediately',
    balanceDeliveryLabel: '{balancePct}% balance due on delivery',
    stepGateway: '4. Payment Gateway',
    gatewaySubtitle:
      'Choose Stripe, Mollie, PayPal Business, or the built-in Free Demo Test Mode.',
    stripeGroupTitle: 'Stripe — International Cards, Apple Pay & Google Pay',
    stripeCardAppleGoogle: 'Pay with Stripe (Cards / Apple Pay / Google Pay)',
    mollieGroupTitle: 'Mollie — Europe (Cards, Klarna, SOFORT, Giropay)',
    mollieCard: 'Credit Card',
    mollieKlarna: 'Klarna',
    mollieSofort: 'SOFORT',
    mollieGiropay: 'Giropay',
    paypalGroupTitle: 'PayPal Business — Express & Cards',
    paypalBusiness: 'Pay with PayPal Business',
    demoGroupTitle: 'Built-in Free Demo / Test Mode (no API keys required)',
    demoDesc:
      'Complete a full test checkout instantly with downloadable PDF invoice & instant order tracking.',
    demoPayBtn: 'Complete Free Demo / Test Order',
    summaryTitle: 'Order Summary',
    totalWeight: 'Total cart weight',
    subtotalHt: 'Items subtotal (excl. VAT)',
    vatLabel: 'VAT',
    deliveryLabel: 'Delivery fee',
    freeLabel: 'Free',
    grandTotal: 'Order total (incl. VAT)',
    payNowTotal: 'Amount paid today',
    balanceLaterTotal: 'Balance due on delivery',
    reservationNotice: 'Includes item(s) available on reservation / pre-order',
    validationError: 'Please complete all customer and shipping address fields.',
    courierInvalidError:
      'Enter an eligible local postal code ({courierDepts}) or select shipping.',
    processing: 'Initializing payment...',
    confirmedTitle: 'Order Confirmed',
    confirmedSub:
      'Your order and dispatch file from {city}, France have been created.',
    confirmedOrderNo: 'Order Reference',
    confirmedTxNo: 'Transaction ID',
    confirmedProvider: 'Payment Gateway',
    backToStore: 'Return to store',
  },
};
