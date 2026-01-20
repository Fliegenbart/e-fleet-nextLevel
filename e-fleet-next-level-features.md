# E-Fleet in a Box – Next Level Feature Specification

**Version:** 1.0  
**Datum:** Januar 2025  
**Zielgruppe:** vibe (White-Label-Partner) und deren Flottenkunden  
**Autor:** David / E.ON Consulting

---

## Executive Summary

Dieses Dokument spezifiziert 10 Next-Level-Features, die E-Fleet in a Box von einer soliden Flottenplattform zu einem echten Wettbewerbsvorteil für vibe machen. Alle Features sind technisch realistisch, basieren auf verfügbaren APIs und können inkrementell implementiert werden.

**Gesamtaufwand:** 12-16 Wochen (bei einem Entwickler)  
**Erwarteter ROI für Flottenkunden:** 15-25% Kostenreduktion, 40% weniger Admin-Aufwand

---

## Feature-Übersicht

| # | Feature | Impact | Aufwand | Phase |
|---|---------|--------|---------|-------|
| 1 | Zero-Touch Erstattung | ⭐⭐⭐⭐⭐ | 2 Wochen | 1 |
| 2 | Smart Onboarding | ⭐⭐⭐⭐⭐ | 1 Woche | 1 |
| 3 | THG-Quote Bündelung | ⭐⭐⭐⭐ | 2 Wochen | 1 |
| 4 | Dynamisches Laden | ⭐⭐⭐⭐ | 2 Wochen | 2 |
| 5 | Gamification | ⭐⭐⭐ | 1 Woche | 2 |
| 6 | Poolfahrzeug-Modul | ⭐⭐⭐⭐ | 2 Wochen | 2 |
| 7 | Predictive Charging | ⭐⭐⭐⭐ | 2 Wochen | 3 |
| 8 | Predictive Maintenance | ⭐⭐⭐ | 1 Woche | 3 |
| 9 | Lade-Finder mit Firmenkonditionen | ⭐⭐⭐⭐ | 2 Wochen | 3 |
| 10 | Carbon Accounting (CSRD) | ⭐⭐⭐⭐⭐ | 2 Wochen | 3 |

---

# Phase 1: Foundation (Wochen 1-5)

---

## Feature 1: Zero-Touch Erstattung

### Problembeschreibung

**Status Quo:**
1. Fahrer lädt zuhause
2. Fahrer reicht manuell Beleg ein (oft vergessen)
3. HR prüft Plausibilität (zeitaufwändig)
4. Buchhaltung erstellt Überweisung
5. Fahrer erhält Erstattung nach 3-4 Wochen

**Schmerzpunkte:**
- 30% der Ladevorgänge werden nie eingereicht
- HR verbringt 2-3 Stunden/Woche mit Prüfung
- Fahrer frustriert über langsame Erstattung
- Fehleranfällig bei manueller Dateneingabe

### Lösung

Vollautomatische Pipeline: Ladevorgang → Erkennung → Berechnung → DATEV-Export → Gehaltsabrechnung

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐     ┌────────────┐
│ Enode API   │────▶│ Home-Detect  │────▶│ Tarif-Calc  │────▶│ DATEV      │
│ (Ladevorgang)│     │ (Geo + SoC)  │     │ (€/kWh)     │     │ (Export)   │
└─────────────┘     └──────────────┘     └─────────────┘     └────────────┘
                            │                    │
                            ▼                    ▼
                    ┌──────────────┐     ┌─────────────┐
                    │ Anomalie?    │     │ Beleg-PDF   │
                    │ → Flag HR    │     │ (Archiv)    │
                    └──────────────┘     └─────────────┘
```

### User Stories

**US-1.1: Automatische Erfassung**
> Als Fahrer möchte ich, dass meine Home-Ladevorgänge automatisch erfasst werden, damit ich keine Belege mehr einreichen muss.

**Akzeptanzkriterien:**
- [ ] Ladevorgang erscheint innerhalb von 24h im System
- [ ] Korrekte Zuordnung zu Heimadresse (±100m Toleranz)
- [ ] Berechnung mit hinterlegtem Stromtarif
- [ ] Push-Benachrichtigung: "12,4 kWh erkannt – €4,96 werden erstattet"

**US-1.2: Automatischer Export**
> Als HR-Mitarbeiter möchte ich, dass Erstattungen automatisch in DATEV erscheinen, damit ich keine manuelle Datenerfassung mehr mache.

**Akzeptanzkriterien:**
- [ ] Monatlicher Export am 25. (konfigurierbar)
- [ ] DATEV-ASCII Format (Lohnarten konfigurierbar)
- [ ] Nur freigegebene Erstattungen im Export
- [ ] Protokoll aller exportierten Vorgänge

**US-1.3: Anomalie-Handling**
> Als Flottenmanager möchte ich bei ungewöhnlichen Ladevorgängen benachrichtigt werden, damit ich Missbrauch verhindern kann.

**Akzeptanzkriterien:**
- [ ] Flag bei >100 kWh/Tag (konfigurierbar)
- [ ] Flag bei Laden außerhalb der Heimadresse mit Home-Tarif
- [ ] Flag bei Ladezeit <30min für >50 kWh (unrealistisch)
- [ ] Einfache Freigabe/Ablehnung im Dashboard

### Technische Implementierung

**Datenmodell-Erweiterungen:**

```prisma
model ChargingEvent {
  // Bestehende Felder...
  
  // Neu für Zero-Touch
  autoDetected        Boolean   @default(false)
  confidenceScore     Float?    // 0.0-1.0 für Home-Detection
  anomalyFlags        String[]  // ["HIGH_CONSUMPTION", "LOCATION_MISMATCH"]
  processedAt         DateTime?
  exportBatchId       String?
  
  // Beziehung zum Export
  exportBatch         ExportBatch? @relation(fields: [exportBatchId], references: [id])
}

model ExportBatch {
  id              String    @id @default(cuid())
  organizationId  String
  createdAt       DateTime  @default(now())
  exportedAt      DateTime?
  format          String    // "DATEV_ASCII", "CSV", "SAGE"
  periodStart     DateTime
  periodEnd       DateTime
  totalAmount     Float
  eventCount      Int
  fileUrl         String?
  
  events          ChargingEvent[]
  organization    Organization @relation(fields: [organizationId], references: [id])
}

model AnomalyRule {
  id              String    @id @default(cuid())
  organizationId  String
  ruleType        String    // "MAX_DAILY_KWH", "LOCATION_RADIUS", "CHARGING_SPEED"
  threshold       Float
  action          String    // "FLAG", "BLOCK", "NOTIFY"
  isActive        Boolean   @default(true)
}
```

**Home-Detection Algorithmus:**

```typescript
// /src/lib/home-detection.ts

interface HomeDetectionResult {
  isHomeCharging: boolean;
  confidenceScore: number;
  reasons: string[];
}

export async function detectHomeCharging(
  event: ChargingEvent,
  user: User,
  vehicle: Vehicle
): Promise<HomeDetectionResult> {
  const reasons: string[] = [];
  let score = 0;

  // 1. Standort-Check (50% Gewichtung)
  if (user.homeLatitude && user.homeLongitude) {
    const distance = calculateDistance(
      event.latitude,
      event.longitude,
      user.homeLatitude,
      user.homeLongitude
    );
    
    if (distance <= 0.05) { // <50m
      score += 0.5;
      reasons.push("Standort exakt an Heimadresse");
    } else if (distance <= 0.1) { // <100m
      score += 0.4;
      reasons.push("Standort nahe Heimadresse (±100m)");
    } else if (distance <= 0.2) { // <200m
      score += 0.2;
      reasons.push("Standort im Umkreis der Heimadresse (±200m)");
    }
  }

  // 2. Ladezeit-Check (25% Gewichtung)
  const hour = new Date(event.startedAt).getHours();
  if (hour >= 18 || hour <= 7) {
    score += 0.25;
    reasons.push("Typische Home-Charging Zeit (abends/nachts)");
  } else if (hour >= 7 && hour <= 9) {
    score += 0.15;
    reasons.push("Morgendliche Ladezeit");
  }

  // 3. Ladegeschwindigkeit-Check (15% Gewichtung)
  const chargingPower = event.energyKwh / (event.durationMinutes / 60);
  if (chargingPower <= 11) { // Typisch für Wallbox
    score += 0.15;
    reasons.push("Ladeleistung entspricht Wallbox (≤11 kW)");
  } else if (chargingPower <= 22) {
    score += 0.1;
    reasons.push("Ladeleistung bis 22 kW");
  }

  // 4. Historisches Pattern (10% Gewichtung)
  const similarEvents = await prisma.chargingEvent.count({
    where: {
      vehicleId: vehicle.id,
      locationType: "HOME",
      latitude: { gte: event.latitude - 0.001, lte: event.latitude + 0.001 },
      longitude: { gte: event.longitude - 0.001, lte: event.longitude + 0.001 },
    }
  });
  
  if (similarEvents >= 5) {
    score += 0.1;
    reasons.push("Bekannter Ladeort (≥5 vorherige Ladevorgänge)");
  }

  return {
    isHomeCharging: score >= 0.6,
    confidenceScore: Math.min(score, 1.0),
    reasons
  };
}
```

**DATEV Export Service:**

```typescript
// /src/lib/datev-export.ts

interface DATEVConfig {
  beraterNummer: string;
  mandantenNummer: string;
  lohnartHomeCharging: string; // z.B. "1234"
  kontoGegenrechnung: string;
  buchungstext: string;
}

export async function generateDATEVExport(
  organizationId: string,
  periodStart: Date,
  periodEnd: Date,
  config: DATEVConfig
): Promise<{ csv: string; summary: ExportSummary }> {
  
  const events = await prisma.chargingEvent.findMany({
    where: {
      vehicle: { organizationId },
      locationType: "HOME",
      reimbursementStatus: "APPROVED",
      startedAt: { gte: periodStart, lte: periodEnd },
      exportBatchId: null // Noch nicht exportiert
    },
    include: {
      user: true,
      vehicle: true
    }
  });

  // Aggregiere pro Mitarbeiter
  const byEmployee = groupBy(events, e => e.user.personnelNumber);
  
  const lines: string[] = [];
  let totalAmount = 0;

  for (const [personnelNumber, employeeEvents] of Object.entries(byEmployee)) {
    const amount = sum(employeeEvents.map(e => e.reimbursementAmountEur));
    totalAmount += amount;
    
    // DATEV ASCII Format (vereinfacht)
    lines.push([
      formatDATEVDate(periodEnd),           // Buchungsdatum
      config.lohnartHomeCharging,            // Lohnart
      personnelNumber,                       // Personalnummer
      formatDATEVAmount(amount),            // Betrag
      config.buchungstext,                   // Buchungstext
      `Home-Charging ${formatMonth(periodStart)}` // Verwendungszweck
    ].join(";"));
  }

  // Header nach DATEV-Spezifikation
  const header = [
    `"EXTF";510;21;"Buchungsstapel"`,
    `"${config.beraterNummer}";"${config.mandantenNummer}"`,
    // ... weitere DATEV-Header-Zeilen
  ].join("\n");

  return {
    csv: header + "\n" + lines.join("\n"),
    summary: {
      eventCount: events.length,
      employeeCount: Object.keys(byEmployee).length,
      totalAmount,
      periodStart,
      periodEnd
    }
  };
}
```

**Cron-Job für automatischen Export:**

```typescript
// /src/app/api/cron/monthly-export/route.ts

export async function GET(request: Request) {
  // Validiere Cron-Secret (Vercel Cron oder eigener Scheduler)
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const today = new Date();
  
  // Nur am 25. des Monats ausführen
  if (today.getDate() !== 25) {
    return Response.json({ message: "Not export day" });
  }

  const organizations = await prisma.organization.findMany({
    where: { autoExportEnabled: true }
  });

  const results = [];

  for (const org of organizations) {
    try {
      const periodStart = startOfMonth(subMonths(today, 1));
      const periodEnd = endOfMonth(subMonths(today, 1));
      
      const { csv, summary } = await generateDATEVExport(
        org.id,
        periodStart,
        periodEnd,
        org.datevConfig
      );

      // Speichere Export
      const batch = await prisma.exportBatch.create({
        data: {
          organizationId: org.id,
          format: "DATEV_ASCII",
          periodStart,
          periodEnd,
          totalAmount: summary.totalAmount,
          eventCount: summary.eventCount,
          exportedAt: new Date()
        }
      });

      // Markiere Events als exportiert
      await prisma.chargingEvent.updateMany({
        where: { id: { in: summary.eventIds } },
        data: { 
          exportBatchId: batch.id,
          reimbursementStatus: "EXPORTED"
        }
      });

      // Sende Email an HR
      await sendExportNotification(org, batch, csv);
      
      results.push({ org: org.name, success: true, summary });
    } catch (error) {
      results.push({ org: org.name, success: false, error: error.message });
    }
  }

  return Response.json({ results });
}
```

### API-Endpunkte

| Methode | Pfad | Beschreibung |
|---------|------|--------------|
| GET | `/api/reimbursement/pending` | Offene Erstattungen mit Anomalie-Flags |
| POST | `/api/reimbursement/approve` | Batch-Freigabe von Erstattungen |
| POST | `/api/reimbursement/reject` | Ablehnung mit Begründung |
| GET | `/api/export/preview` | Vorschau des DATEV-Exports |
| POST | `/api/export/generate` | Export auslösen (manuell) |
| GET | `/api/export/history` | Liste vergangener Exports |

### UI-Komponenten

**Reimbursement Dashboard (HR-Ansicht):**

```
┌─────────────────────────────────────────────────────────────────────┐
│ Home-Charging Erstattungen                          Januar 2025    │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐           │
│  │ €4.827   │  │ 847 kWh  │  │ 12       │  │ 3        │           │
│  │ Gesamt   │  │ Geladen  │  │ Fahrer   │  │ Anomalien│           │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘           │
│                                                                     │
│  ⚠️ Anomalien prüfen (3)                              [Alle freigeben] │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │ 🚨 Max Müller – 127 kWh am 15.01. (Limit: 100 kWh/Tag)     │   │
│  │    VW ID.4 · Heimadresse · Confidence: 94%                  │   │
│  │    [Details] [Freigeben] [Ablehnen]                         │   │
│  ├─────────────────────────────────────────────────────────────┤   │
│  │ ⚠️ Anna Schmidt – Standort 450m von Heimadresse            │   │
│  │    Tesla Model 3 · 23:15-06:30 · 45 kWh · €14,85           │   │
│  │    [Details] [Freigeben] [Ablehnen]                         │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  ✅ Automatisch freigegeben (284 Vorgänge)           [Export →]    │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### Business Value

| Metrik | Vorher | Nachher | Verbesserung |
|--------|--------|---------|--------------|
| Erfassungsquote | 70% | 99% | +41% |
| HR-Aufwand/Monat | 8h | 1h | -87% |
| Zeit bis Erstattung | 21 Tage | 5 Tage | -76% |
| Fehlerquote | 12% | <1% | -92% |

### Abhängigkeiten

- Enode/Tronity API-Integration (Fahrzeugdaten)
- Geocoding-Service (Standort → Adresse)
- DATEV-Dokumentation (Export-Format)
- Email-Service (Benachrichtigungen)

---

## Feature 2: Smart Onboarding per Deep Link

### Problembeschreibung

**Status Quo:**
1. HR schickt Excel mit Zugangsdaten per Email
2. Fahrer muss App suchen und installieren
3. Fahrer erstellt Account manuell
4. Fahrer muss Fahrzeug verbinden (OAuth verwirrt viele)
5. Fahrer muss Heimadresse eingeben
6. Fahrer muss Stromtarif nachschlagen

**Ergebnis:** 40% der Fahrer brechen ab, IT-Support überlastet

### Lösung

One-Link-Onboarding: SMS/Email mit Magic Link → App öffnet → OAuth → Fertig

```
SMS: "Willkommen zur E-Flotte! Starte hier: https://fleet.vibe.de/start/abc123"

┌──────────────┐     ┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  Deep Link   │────▶│  Auto-Login  │────▶│  Fahrzeug    │────▶│  Heimadresse │
│  öffnet App  │     │  (Token)     │     │  verbinden   │     │  bestätigen  │
└──────────────┘     └──────────────┘     └──────────────┘     └──────────────┘
                                                                       │
                                                                       ▼
                                                               ┌──────────────┐
                                                               │  Stromtarif  │
                                                               │  (Auto-PLZ)  │
                                                               └──────────────┘
                                                                       │
                                                                       ▼
                                                               ┌──────────────┐
                                                               │  ✅ Fertig   │
                                                               │  < 2 Min     │
                                                               └──────────────┘
```

### User Stories

**US-2.1: Magic Link Generierung**
> Als HR-Mitarbeiter möchte ich mit einem Klick Einladungslinks für neue Fahrer erstellen, damit das Onboarding ohne IT-Support funktioniert.

**Akzeptanzkriterien:**
- [ ] Bulk-Import via CSV (Name, Email, Telefon, Fahrzeug)
- [ ] Automatischer Versand per SMS und/oder Email
- [ ] Link 7 Tage gültig, danach neuer Link nötig
- [ ] Tracking: Wer hat geklickt, wer hat abgeschlossen

**US-2.2: Guided Onboarding Flow**
> Als Fahrer möchte ich in unter 2 Minuten startklar sein, ohne technisches Wissen zu benötigen.

**Akzeptanzkriterien:**
- [ ] Kein manuelles Passwort-Erstellen (Magic Link = Auth)
- [ ] Fahrzeugmarke vorausgewählt wenn bekannt
- [ ] Heimadresse aus Google Places mit Autocomplete
- [ ] Stromtarif-Vorschlag basierend auf PLZ

**US-2.3: Fahrzeug-Verbindung**
> Als Fahrer möchte ich mein Auto mit 2-3 Klicks verbinden, ohne zu verstehen was OAuth ist.

**Akzeptanzkriterien:**
- [ ] Visuelle Anleitung mit Screenshots pro Marke
- [ ] "Mit Tesla verbinden" Button → Tesla Login → Zurück zur App
- [ ] Erfolgsbestätigung mit Fahrzeugbild und Daten
- [ ] Fallback: "Hilfe benötigt?" → Support-Chat

### Technische Implementierung

**Datenmodell:**

```prisma
model OnboardingInvite {
  id              String    @id @default(cuid())
  organizationId  String
  
  // Fahrer-Daten (vorab von HR)
  email           String
  phone           String?
  firstName       String
  lastName        String
  personnelNumber String?
  
  // Fahrzeug-Daten (optional vorab)
  vehicleVin      String?
  vehicleMake     String?   // "TESLA", "VW", "BMW"
  vehicleModel    String?
  licensePlate    String?
  
  // Token & Status
  token           String    @unique @default(cuid())
  expiresAt       DateTime
  status          String    @default("PENDING") // PENDING, CLICKED, VEHICLE_CONNECTED, COMPLETED, EXPIRED
  
  // Tracking
  clickedAt       DateTime?
  vehicleConnectedAt DateTime?
  completedAt     DateTime?
  
  // Ergebnis
  userId          String?   @unique
  user            User?     @relation(fields: [userId], references: [id])
  
  createdAt       DateTime  @default(now())
  createdBy       String    // HR User ID
}

model OnboardingStep {
  id              String    @id @default(cuid())
  inviteId        String
  step            String    // "LINK_CLICKED", "VEHICLE_OAUTH_START", "VEHICLE_CONNECTED", "ADDRESS_ENTERED", "TARIFF_SELECTED"
  completedAt     DateTime  @default(now())
  metadata        Json?     // Zusätzliche Daten pro Step
  
  invite          OnboardingInvite @relation(fields: [inviteId], references: [id])
}
```

**Deep Link Handler:**

```typescript
// /src/app/start/[token]/page.tsx

export default async function OnboardingStart({ params }: { params: { token: string } }) {
  const invite = await prisma.onboardingInvite.findUnique({
    where: { token: params.token },
    include: { organization: true }
  });

  if (!invite) {
    return <InvalidLinkPage />;
  }

  if (invite.expiresAt < new Date()) {
    return <ExpiredLinkPage inviteId={invite.id} />;
  }

  if (invite.status === "COMPLETED") {
    return <AlreadyCompletedPage />;
  }

  // Markiere als geklickt
  await prisma.onboardingInvite.update({
    where: { id: invite.id },
    data: { 
      status: "CLICKED",
      clickedAt: new Date()
    }
  });

  // Erstelle temporäre Session
  const sessionToken = await createOnboardingSession(invite);

  return (
    <OnboardingWizard 
      invite={invite}
      sessionToken={sessionToken}
      organization={invite.organization}
    />
  );
}
```

**Onboarding Wizard Komponente:**

```tsx
// /src/components/onboarding/OnboardingWizard.tsx

const STEPS = [
  { id: "welcome", title: "Willkommen" },
  { id: "vehicle", title: "Fahrzeug verbinden" },
  { id: "address", title: "Heimadresse" },
  { id: "tariff", title: "Stromtarif" },
  { id: "complete", title: "Fertig!" }
];

export function OnboardingWizard({ invite, sessionToken, organization }) {
  const [currentStep, setCurrentStep] = useState(0);
  const [vehicleData, setVehicleData] = useState(null);
  const [addressData, setAddressData] = useState(null);
  const [tariffData, setTariffData] = useState(null);

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-900 to-emerald-900">
      {/* Progress Bar */}
      <div className="h-1 bg-gray-700">
        <div 
          className="h-full bg-emerald-500 transition-all"
          style={{ width: `${(currentStep / (STEPS.length - 1)) * 100}%` }}
        />
      </div>

      {/* Logo & Branding */}
      <header className="p-6">
        <img src={organization.logoUrl} alt={organization.name} className="h-8" />
      </header>

      {/* Step Content */}
      <main className="p-6">
        {currentStep === 0 && (
          <WelcomeStep 
            firstName={invite.firstName}
            onContinue={() => setCurrentStep(1)}
          />
        )}
        
        {currentStep === 1 && (
          <VehicleConnectionStep
            suggestedMake={invite.vehicleMake}
            onConnected={(data) => {
              setVehicleData(data);
              setCurrentStep(2);
            }}
          />
        )}
        
        {currentStep === 2 && (
          <AddressStep
            onConfirmed={(data) => {
              setAddressData(data);
              setCurrentStep(3);
            }}
          />
        )}
        
        {currentStep === 3 && (
          <TariffStep
            postalCode={addressData?.postalCode}
            onSelected={(data) => {
              setTariffData(data);
              completeOnboarding();
              setCurrentStep(4);
            }}
          />
        )}
        
        {currentStep === 4 && (
          <CompleteStep
            vehicleData={vehicleData}
            monthlyEstimate={calculateEstimate(vehicleData, tariffData)}
          />
        )}
      </main>
    </div>
  );
}
```

**Enode OAuth Integration:**

```typescript
// /src/lib/enode-oauth.ts

const ENODE_VENDORS = {
  TESLA: { name: "Tesla", icon: "🚗", color: "#cc0000" },
  VOLKSWAGEN: { name: "Volkswagen", icon: "🚙", color: "#001e50" },
  BMW: { name: "BMW", icon: "🚘", color: "#0066b1" },
  MERCEDES: { name: "Mercedes", icon: "🚗", color: "#00adef" },
  AUDI: { name: "Audi", icon: "🚗", color: "#bb0a30" },
  PORSCHE: { name: "Porsche", icon: "🏎️", color: "#000000" },
  HYUNDAI: { name: "Hyundai", icon: "🚗", color: "#002c5f" },
  KIA: { name: "Kia", icon: "🚗", color: "#05141f" },
  // ... weitere Marken
};

export async function initiateVehicleConnection(
  inviteId: string,
  vendor: string,
  redirectUri: string
): Promise<string> {
  // Enode Link Session erstellen
  const response = await fetch("https://enode-api.production.enode.io/users/link", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.ENODE_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      vendorType: "vehicle",
      vendor: vendor,
      scopes: ["vehicle:read:data", "vehicle:read:location", "vehicle:control:charging"],
      redirectUri: redirectUri,
      state: inviteId
    })
  });

  const { linkUrl } = await response.json();
  return linkUrl;
}

export async function handleOAuthCallback(
  code: string,
  state: string // = inviteId
): Promise<VehicleData> {
  // Token austauschen
  const tokenResponse = await fetch("https://enode-api.production.enode.io/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: code,
      client_id: process.env.ENODE_CLIENT_ID,
      client_secret: process.env.ENODE_CLIENT_SECRET
    })
  });

  const { access_token, user_id } = await tokenResponse.json();

  // Fahrzeugdaten abrufen
  const vehiclesResponse = await fetch(
    `https://enode-api.production.enode.io/users/${user_id}/vehicles`,
    { headers: { "Authorization": `Bearer ${access_token}` } }
  );

  const vehicles = await vehiclesResponse.json();
  
  return vehicles[0]; // Erstes Fahrzeug (bei Flotten meist nur eins)
}
```

**Stromtarif-Suggestion:**

```typescript
// /src/lib/tariff-suggestion.ts

interface TariffSuggestion {
  provider: string;
  tariffName: string;
  pricePerKwh: number;
  isGreenEnergy: boolean;
  source: "USER_INPUT" | "REGIONAL_DEFAULT" | "NATIONAL_DEFAULT";
}

// Regionale Grundversorger-Tarife (vereinfacht)
const REGIONAL_DEFAULTS: Record<string, TariffSuggestion> = {
  "20": { provider: "Vattenfall", tariffName: "Easy Strom", pricePerKwh: 0.32, isGreenEnergy: false, source: "REGIONAL_DEFAULT" },
  "22": { provider: "Hamburg Energie", tariffName: "Basis", pricePerKwh: 0.31, isGreenEnergy: true, source: "REGIONAL_DEFAULT" },
  "80": { provider: "SWM", tariffName: "M-Strom", pricePerKwh: 0.33, isGreenEnergy: false, source: "REGIONAL_DEFAULT" },
  "50": { provider: "RheinEnergie", tariffName: "FairRegio", pricePerKwh: 0.32, isGreenEnergy: true, source: "REGIONAL_DEFAULT" },
  // ... weitere PLZ-Bereiche
};

const NATIONAL_DEFAULT: TariffSuggestion = {
  provider: "Durchschnitt DE",
  tariffName: "Haushaltsstrom",
  pricePerKwh: 0.33,
  isGreenEnergy: false,
  source: "NATIONAL_DEFAULT"
};

export function suggestTariff(postalCode: string): TariffSuggestion {
  const prefix = postalCode.substring(0, 2);
  return REGIONAL_DEFAULTS[prefix] || NATIONAL_DEFAULT;
}
```

### API-Endpunkte

| Methode | Pfad | Beschreibung |
|---------|------|--------------|
| POST | `/api/onboarding/invite` | Einzelne Einladung erstellen |
| POST | `/api/onboarding/invite/bulk` | Bulk-Import via CSV |
| GET | `/api/onboarding/invite/[token]` | Einladung validieren |
| POST | `/api/onboarding/vehicle/connect` | OAuth-Flow starten |
| GET | `/api/onboarding/vehicle/callback` | OAuth-Callback |
| POST | `/api/onboarding/complete` | Onboarding abschließen |
| GET | `/api/onboarding/status` | Status aller Einladungen (HR) |

### UI-Screens

**Screen 1: Willkommen**
```
┌─────────────────────────────────────┐
│ [vibe Logo]                         │
│                                     │
│     👋                              │
│                                     │
│ Hallo Max!                          │
│                                     │
│ Willkommen in der E-Flotte von      │
│ ACME GmbH.                          │
│                                     │
│ In 2 Minuten ist dein Auto          │
│ verbunden und du kannst loslegen.   │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │         Los geht's →            │ │
│ └─────────────────────────────────┘ │
│                                     │
└─────────────────────────────────────┘
```

**Screen 2: Fahrzeug verbinden**
```
┌─────────────────────────────────────┐
│ [vibe Logo]                    2/4  │
│                                     │
│ Welches Auto fährst du?             │
│                                     │
│ ┌───────────┐ ┌───────────┐        │
│ │   Tesla   │ │    VW     │        │
│ │   🚗      │ │    🚙     │        │
│ └───────────┘ └───────────┘        │
│ ┌───────────┐ ┌───────────┐        │
│ │   BMW     │ │  Mercedes │        │
│ │   🚘      │ │    🚗     │        │
│ └───────────┘ └───────────┘        │
│                                     │
│ [Andere Marke ▼]                    │
│                                     │
└─────────────────────────────────────┘
```

**Screen 3: OAuth (Tesla Beispiel)**
```
┌─────────────────────────────────────┐
│ [vibe Logo]                         │
│                                     │
│ Verbinde dein Tesla-Konto           │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │ [Tesla Logo]                    │ │
│ │                                 │ │
│ │ Du wirst zu Tesla weitergeleitet│ │
│ │ um dich anzumelden.             │ │
│ │                                 │ │
│ │ Wir erhalten nur:               │ │
│ │ ✓ Ladestand & Reichweite        │ │
│ │ ✓ Standort (für Home-Erkennung) │ │
│ │ ✓ Ladevorgänge                  │ │
│ │                                 │ │
│ │ Wir können NICHT:               │ │
│ │ ✗ Dein Auto steuern             │ │
│ │ ✗ Persönliche Daten sehen       │ │
│ └─────────────────────────────────┘ │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │    Mit Tesla anmelden →         │ │
│ └─────────────────────────────────┘ │
│                                     │
└─────────────────────────────────────┘
```

### Business Value

| Metrik | Vorher | Nachher | Verbesserung |
|--------|--------|---------|--------------|
| Onboarding-Zeit | 15 Min | 2 Min | -87% |
| Abbruchrate | 40% | 5% | -87% |
| IT-Support-Tickets | 3/Fahrer | 0,1/Fahrer | -97% |
| Time-to-Value | 3 Tage | 5 Minuten | -99% |

### Abhängigkeiten

- Enode OAuth (Fahrzeug-Verbindung)
- SMS-Gateway (Twilio, MessageBird)
- Google Places API (Adress-Autocomplete)

---

## Feature 3: One-Click THG-Quote

### Problembeschreibung

Jedes E-Fahrzeug in Deutschland generiert durch die Treibhausgasquote 300-400€/Jahr. Das Geld liegt auf der Straße – aber der Prozess ist nervig:

1. Fahrzeugschein beschaffen
2. Bei THG-Plattform registrieren
3. Fahrzeugschein hochladen
4. 6-12 Wochen warten
5. Auszahlung erhalten
6. Nächstes Jahr: Alles von vorne

**Ergebnis:** 80% der Fahrer machen es nicht, das Geld verfällt.

### Lösung

Die Plattform sammelt automatisch alle Fahrzeugdaten, bündelt sie, reicht sie bei einem THG-Partner ein, und verteilt die Erlöse.

```
┌──────────────────────────────────────────────────────────────────────────┐
│                           THG-Quote Pipeline                             │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌────────────┐    ┌────────────┐    ┌────────────┐    ┌────────────┐   │
│  │ Fahrzeuge  │───▶│ Daten-     │───▶│ THG-Partner│───▶│ Erlös-     │   │
│  │ sammeln    │    │ validieren │    │ API        │    │ verteilung │   │
│  └────────────┘    └────────────┘    └────────────┘    └────────────┘   │
│        │                 │                 │                 │          │
│        ▼                 ▼                 ▼                 ▼          │
│  • VIN aus Enode    • Zulassung DE?   • Batch-Upload    • Pro Fahrzeug │
│  • Kennzeichen      • Erstzulassung   • Status-Track    • oder Pool    │
│  • Halter-Daten     • BEV/PHEV?       • Auszahlung      • DATEV-Export │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
```

### Verteilungsmodelle

| Modell | Beschreibung | Für wen? |
|--------|--------------|----------|
| **Pro Fahrer** | Jeder Fahrer erhält Quote seines Fahrzeugs | Dienstwagen mit Privatnutzung |
| **Firmen-Pool** | Alles geht ans Unternehmen | Reine Firmenflotte |
| **Split** | 50/50 oder anderer Schlüssel | Hybrid-Modelle |
| **Reinvestition** | Quote finanziert Ladeinfrastruktur | Nachhaltigkeitsfokus |

### User Stories

**US-3.1: Automatische Erfassung**
> Als Flottenmanager möchte ich, dass alle Fahrzeuge automatisch für die THG-Quote registriert werden, damit uns kein Geld entgeht.

**Akzeptanzkriterien:**
- [ ] Alle BEV mit deutscher Zulassung automatisch erkannt
- [ ] Fehlende Daten (z.B. Fahrzeugschein) werden angefragt
- [ ] Jährliche automatische Neu-Registrierung
- [ ] Dashboard zeigt: Registriert / Ausstehend / Ausgezahlt

**US-3.2: Bulk-Einreichung**
> Als System möchte ich alle Fahrzeuge einer Organisation gebündelt beim THG-Partner einreichen, damit der Admin-Aufwand minimal ist.

**Akzeptanzkriterien:**
- [ ] API-Integration mit mind. einem THG-Partner
- [ ] Batch-Upload aller validen Fahrzeuge
- [ ] Status-Tracking pro Fahrzeug
- [ ] Automatische Wiedervorlage bei Ablehnung

**US-3.3: Erlösverteilung**
> Als HR-Mitarbeiter möchte ich die THG-Erlöse korrekt auf die Fahrer verteilen können, damit die Gehaltsabrechnung stimmt.

**Akzeptanzkriterien:**
- [ ] Konfigurierbare Verteilungsmodelle pro Organisation
- [ ] DATEV-Export für Sonderzahlungen
- [ ] Transparente Aufstellung pro Fahrer
- [ ] Steuerliche Hinweise (geldwerter Vorteil)

### Technische Implementierung

**Datenmodell:**

```prisma
model ThgQuotaClaim {
  id              String    @id @default(cuid())
  vehicleId       String
  year            Int       // Quotenjahr
  
  // Status-Tracking
  status          String    @default("PENDING_DATA")
  // PENDING_DATA → READY → SUBMITTED → APPROVED → PAID_OUT → DISTRIBUTED
  
  // Fahrzeug-Daten für THG
  vin             String
  licensePlate    String
  firstRegistration DateTime
  vehicleClass    String    // "M1" für PKW
  fuelType        String    // "BEV", "PHEV"
  
  // Dokumente
  registrationDocUrl String?  // Fahrzeugschein-Scan
  
  // THG-Partner Daten
  partnerClaimId  String?   // ID beim THG-Partner
  submittedAt     DateTime?
  approvedAt      DateTime?
  
  // Finanzen
  estimatedAmount Float?    // Geschätzte Quote
  actualAmount    Float?    // Tatsächliche Auszahlung
  paidOutAt       DateTime?
  
  // Verteilung
  distributionModel String? // "DRIVER", "COMPANY", "SPLIT"
  distributedAt   DateTime?
  
  vehicle         Vehicle   @relation(fields: [vehicleId], references: [id])
  distributions   ThgDistribution[]
  
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
  
  @@unique([vehicleId, year])
}

model ThgDistribution {
  id              String    @id @default(cuid())
  claimId         String
  userId          String?   // Null wenn an Firma
  organizationId  String
  
  amount          Float
  type            String    // "SALARY", "BONUS", "COMPANY_CREDIT"
  exportBatchId   String?   // Für DATEV
  
  claim           ThgQuotaClaim @relation(fields: [claimId], references: [id])
  user            User?     @relation(fields: [userId], references: [id])
}

model ThgPartnerConfig {
  id              String    @id @default(cuid())
  organizationId  String    @unique
  
  partnerId       String    // "GELD_FUER_EAuto", "EMOVY", "JUICIFY"
  apiKey          String
  webhookSecret   String?
  
  distributionModel String  @default("COMPANY")
  splitRatio      Float?    // Bei SPLIT: Anteil Fahrer (0.0-1.0)
  
  organization    Organization @relation(fields: [organizationId], references: [id])
}
```

**THG-Partner Integration (Beispiel: Geld-für-eAuto API):**

```typescript
// /src/lib/thg-partner.ts

interface ThgPartner {
  name: string;
  submitClaim(claim: ThgClaimData): Promise<string>; // Returns partner claim ID
  getClaimStatus(partnerClaimId: string): Promise<ThgClaimStatus>;
  registerWebhook(url: string): Promise<void>;
}

class GeldFuerEAutoPartner implements ThgPartner {
  name = "Geld für eAuto";
  
  private apiKey: string;
  private baseUrl = "https://api.geldfuereauto.de/v1";

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async submitClaim(claim: ThgClaimData): Promise<string> {
    const response = await fetch(`${this.baseUrl}/claims`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${this.apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        vin: claim.vin,
        license_plate: claim.licensePlate,
        first_registration: claim.firstRegistration,
        vehicle_class: claim.vehicleClass,
        fuel_type: claim.fuelType,
        registration_document: claim.registrationDocBase64,
        year: claim.year,
        callback_url: `${process.env.APP_URL}/api/thg/webhook`
      })
    });

    const { claim_id, estimated_payout } = await response.json();
    return claim_id;
  }

  async getClaimStatus(partnerClaimId: string): Promise<ThgClaimStatus> {
    const response = await fetch(`${this.baseUrl}/claims/${partnerClaimId}`, {
      headers: { "Authorization": `Bearer ${this.apiKey}` }
    });

    const data = await response.json();
    
    return {
      status: this.mapStatus(data.status),
      estimatedAmount: data.estimated_payout,
      actualAmount: data.actual_payout,
      rejectionReason: data.rejection_reason
    };
  }

  private mapStatus(partnerStatus: string): string {
    const mapping = {
      "pending": "SUBMITTED",
      "in_review": "SUBMITTED",
      "approved": "APPROVED",
      "rejected": "REJECTED",
      "paid": "PAID_OUT"
    };
    return mapping[partnerStatus] || "UNKNOWN";
  }
}

// Factory für verschiedene Partner
export function getThgPartner(config: ThgPartnerConfig): ThgPartner {
  switch (config.partnerId) {
    case "GELD_FUER_EAUTO":
      return new GeldFuerEAutoPartner(config.apiKey);
    case "EMOVY":
      return new EmovyPartner(config.apiKey);
    // ... weitere Partner
    default:
      throw new Error(`Unknown THG partner: ${config.partnerId}`);
  }
}
```

**Automatische Jahres-Registrierung (Cron):**

```typescript
// /src/app/api/cron/thg-annual/route.ts

export async function GET(request: Request) {
  const currentYear = new Date().getFullYear();
  
  // Finde alle Fahrzeuge ohne Claim für dieses Jahr
  const vehiclesWithoutClaim = await prisma.vehicle.findMany({
    where: {
      fuelType: "BEV",
      registrationCountry: "DE",
      thgClaims: {
        none: { year: currentYear }
      }
    },
    include: {
      organization: {
        include: { thgPartnerConfig: true }
      }
    }
  });

  const results = [];

  for (const vehicle of vehiclesWithoutClaim) {
    // Erstelle Claim
    const claim = await prisma.thgQuotaClaim.create({
      data: {
        vehicleId: vehicle.id,
        year: currentYear,
        vin: vehicle.vin,
        licensePlate: vehicle.licensePlate,
        firstRegistration: vehicle.firstRegistrationDate,
        vehicleClass: "M1",
        fuelType: "BEV",
        status: vehicle.registrationDocUrl ? "READY" : "PENDING_DATA"
      }
    });

    // Wenn Fahrzeugschein vorhanden, direkt einreichen
    if (claim.status === "READY" && vehicle.organization.thgPartnerConfig) {
      const partner = getThgPartner(vehicle.organization.thgPartnerConfig);
      const partnerClaimId = await partner.submitClaim({
        vin: claim.vin,
        licensePlate: claim.licensePlate,
        firstRegistration: claim.firstRegistration,
        vehicleClass: claim.vehicleClass,
        fuelType: claim.fuelType,
        registrationDocBase64: await fetchDocAsBase64(vehicle.registrationDocUrl),
        year: currentYear
      });

      await prisma.thgQuotaClaim.update({
        where: { id: claim.id },
        data: {
          partnerClaimId,
          status: "SUBMITTED",
          submittedAt: new Date()
        }
      });
    }

    results.push({ vehicleId: vehicle.id, claimId: claim.id, status: claim.status });
  }

  return Response.json({ 
    processed: results.length,
    results 
  });
}
```

### API-Endpunkte

| Methode | Pfad | Beschreibung |
|---------|------|--------------|
| GET | `/api/thg/claims` | Liste aller Claims |
| GET | `/api/thg/claims/[year]` | Claims für bestimmtes Jahr |
| POST | `/api/thg/claims/submit` | Manuelle Einreichung |
| POST | `/api/thg/webhook` | Callback vom THG-Partner |
| GET | `/api/thg/dashboard` | Übersicht & Statistiken |
| POST | `/api/thg/distribute` | Erlösverteilung auslösen |

### UI-Komponenten

**THG-Dashboard:**

```
┌─────────────────────────────────────────────────────────────────────────┐
│ THG-Quote 2025                                                          │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐│
│  │    €4.200    │  │     12       │  │      9       │  │      3       ││
│  │  Erwartet    │  │  Fahrzeuge   │  │  Eingereicht │  │  Ausstehend  ││
│  │  (12 × €350) │  │  Registriert │  │  ✓           │  │  ⏳          ││
│  └──────────────┘  └──────────────┘  └──────────────┘  └──────────────┘│
│                                                                         │
│  Fahrzeuge                                                   [Alle einreichen] │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │ Status │ Fahrzeug          │ Fahrer        │ Quote    │ Aktion  │   │
│  ├────────┼───────────────────┼───────────────┼──────────┼─────────┤   │
│  │ ✓ Paid │ VW ID.4 HH-EF1001 │ Max Müller    │ €347,00  │ Verteilt│   │
│  │ ✓ Appr │ Tesla M3 HH-EF1002│ Anna Schmidt  │ ~€350    │ Warten  │   │
│  │ ⏳ Sub │ BMW iX3 HH-EF1003 │ Tom Weber     │ ~€350    │ Prüfung │   │
│  │ ⚠️ Data│ Audi Q4 HH-EF1004 │ Lisa Klein    │ ~€350    │ [Upload]│   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                         │
│  Verteilungsmodell: [Fahrer erhält 100% ▼]                             │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

### Business Value

| Metrik | Ohne Feature | Mit Feature |
|--------|--------------|-------------|
| THG-Nutzung | 20% der Flotte | 95% der Flotte |
| Erlös/Jahr (50 Fzg) | €3.500 | €16.500 |
| Admin-Aufwand | 2h/Fahrzeug | 5min/Flotte |
| Time-to-Cash | 8-12 Wochen | 6-8 Wochen |

### Abhängigkeiten

- THG-Partner API (Geld-für-eAuto, Emovy, o.ä.)
- Fahrzeugschein-Upload oder Enode-Daten
- DATEV-Export (für Gehaltsabrechnung)

---

# Phase 2: Engagement (Wochen 6-10)

---

## Feature 4: Dynamisches Laden nach Strompreis

### Problembeschreibung

E-Autos laden oft sofort wenn sie eingesteckt werden – auch wenn der Strompreis gerade hoch ist. Bei dynamischen Tarifen (Tibber, aWATTar) schwankt der Preis zwischen 5ct und 50ct/kWh.

**Verschenktes Potenzial:** 30-40% Stromkostenersparnis

### Lösung

Integration mit dynamischen Stromtarifen. Das System optimiert automatisch den Ladezeitpunkt basierend auf:
- Strompreis-Prognose (nächste 24h)
- Benötigte Reichweite (aus Kalender)
- Abfahrtszeit des Fahrers

```
┌────────────────────────────────────────────────────────────────────────┐
│                      Smart Charging Optimizer                          │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│   Strompreis (ct/kWh)          Ladeplan                               │
│   50│     ╱╲                   ┌─────────────────────────────┐        │
│   40│    ╱  ╲                  │ 02:00 - 05:00: Laden (45kWh)│        │
│   30│   ╱    ╲    ╱╲           │ Ø 12ct/kWh statt 28ct      │        │
│   20│──╱──────╲──╱──╲──        │ Ersparnis: €7,20           │        │
│   10│ ████████████████         │                             │        │
│     └──────────────────        │ Ziel: 80% um 07:00         │        │
│       18  22  02  06           └─────────────────────────────┘        │
│              ▲                                                         │
│         Ladezeit                                                       │
│                                                                        │
└────────────────────────────────────────────────────────────────────────┘
```

### User Stories

**US-4.1: Tarif-Integration**
> Als Fahrer möchte ich meinen dynamischen Stromtarif (Tibber/aWATTar) verbinden, damit das System die Preise kennt.

**Akzeptanzkriterien:**
- [ ] OAuth-Verbindung zu Tibber, aWATTar, Octopus
- [ ] Alternativ: Manueller Tarif mit Hoch-/Niedrigtarifzeiten
- [ ] Echtzeit-Preisanzeige in der App

**US-4.2: Automatische Ladeoptimierung**
> Als Fahrer möchte ich nur angeben wann ich losfahren muss, und das System plant den günstigsten Ladezeitpunkt.

**Akzeptanzkriterien:**
- [ ] Abfahrtszeit manuell oder aus Kalender
- [ ] Ziel-SoC einstellbar (Default: 80%)
- [ ] Push bei Ladestart und Ladeende
- [ ] Manuelle Override-Option ("Jetzt laden!")

**US-4.3: Flottenweite Optimierung**
> Als Flottenmanager möchte ich sehen, wie viel die Flotte durch Smart Charging spart.

**Akzeptanzkriterien:**
- [ ] Dashboard: Ersparnis vs. Sofort-Laden
- [ ] Aggregiert pro Monat und pro Fahrer
- [ ] CO₂-Einsparung durch günstigen Grünstrom

### Technische Implementierung

**Datenmodell:**

```prisma
model DynamicTariff {
  id              String    @id @default(cuid())
  userId          String    @unique
  
  provider        String    // "TIBBER", "AWATTAR", "OCTOPUS", "MANUAL"
  accessToken     String?   // Für OAuth-Provider
  refreshToken    String?
  
  // Für manuelle Tarife
  lowTariffStart  String?   // "22:00"
  lowTariffEnd    String?   // "06:00"
  lowTariffPrice  Float?    // ct/kWh
  highTariffPrice Float?    // ct/kWh
  
  user            User      @relation(fields: [userId], references: [id])
}

model ChargingSchedule {
  id              String    @id @default(cuid())
  vehicleId       String
  userId          String
  
  // Anforderung
  targetSoc       Int       // Ziel-Ladestand in %
  departureTime   DateTime  // Wann muss das Auto bereit sein?
  
  // Berechneter Plan
  plannedStart    DateTime?
  plannedEnd      DateTime?
  plannedKwh      Float?
  estimatedCost   Float?    // Geschätzte Kosten
  baselineCost    Float?    // Kosten bei Sofort-Laden
  savings         Float?    // Ersparnis
  
  // Status
  status          String    @default("PLANNED")
  // PLANNED → WAITING → CHARGING → COMPLETED → CANCELLED
  
  actualStart     DateTime?
  actualEnd       DateTime?
  actualKwh       Float?
  actualCost      Float?
  
  vehicle         Vehicle   @relation(fields: [vehicleId], references: [id])
  user            User      @relation(fields: [userId], references: [id])
  priceSlots      PriceSlot[]
}

model PriceSlot {
  id              String    @id @default(cuid())
  scheduleId      String
  
  startTime       DateTime
  endTime         DateTime
  pricePerKwh     Float     // ct/kWh
  plannedKwh      Float     // Wie viel in diesem Slot laden
  
  schedule        ChargingSchedule @relation(fields: [scheduleId], references: [id])
}
```

**Tibber API Integration:**

```typescript
// /src/lib/tibber.ts

const TIBBER_API = "https://api.tibber.com/v1-beta/gql";

interface TibberPrice {
  startsAt: string;
  total: number; // €/kWh inkl. Steuern
  energy: number;
  tax: number;
}

export async function getTibberPrices(accessToken: string): Promise<TibberPrice[]> {
  const query = `
    {
      viewer {
        homes {
          currentSubscription {
            priceInfo {
              today { startsAt total energy tax }
              tomorrow { startsAt total energy tax }
            }
          }
        }
      }
    }
  `;

  const response = await fetch(TIBBER_API, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ query })
  });

  const data = await response.json();
  const priceInfo = data.data.viewer.homes[0].currentSubscription.priceInfo;
  
  return [...priceInfo.today, ...priceInfo.tomorrow];
}
```

**Ladeoptimierungs-Algorithmus:**

```typescript
// /src/lib/charging-optimizer.ts

interface OptimizationResult {
  slots: PriceSlot[];
  totalCost: number;
  baselineCost: number;
  savings: number;
  co2Savings: number;
}

export async function optimizeChargingSchedule(
  vehicleId: string,
  userId: string,
  targetSoc: number,
  departureTime: Date
): Promise<OptimizationResult> {
  // 1. Aktuelle Fahrzeugdaten
  const vehicle = await getVehicleData(vehicleId);
  const currentSoc = vehicle.currentSocPercent;
  const batteryCapacity = vehicle.batteryCapacityKwh;
  
  // 2. Benötigte Energie berechnen
  const requiredKwh = ((targetSoc - currentSoc) / 100) * batteryCapacity;
  const chargingPower = 11; // kW (Wallbox)
  const requiredHours = requiredKwh / chargingPower;
  
  // 3. Strompreise holen
  const tariff = await prisma.dynamicTariff.findUnique({ where: { userId } });
  const prices = await getPrices(tariff, new Date(), departureTime);
  
  // 4. Günstigste Stunden finden (Greedy)
  const sortedPrices = [...prices].sort((a, b) => a.pricePerKwh - b.pricePerKwh);
  const selectedSlots: PriceSlot[] = [];
  let remainingKwh = requiredKwh;
  
  for (const slot of sortedPrices) {
    if (remainingKwh <= 0) break;
    if (new Date(slot.endTime) > departureTime) continue; // Muss vor Abfahrt fertig sein
    
    const slotKwh = Math.min(remainingKwh, chargingPower); // 1h Slots
    selectedSlots.push({
      ...slot,
      plannedKwh: slotKwh
    });
    remainingKwh -= slotKwh;
  }
  
  // 5. Kosten berechnen
  const totalCost = selectedSlots.reduce(
    (sum, slot) => sum + (slot.plannedKwh * slot.pricePerKwh / 100), 
    0
  );
  
  // Baseline: Sofort laden zum aktuellen Preis
  const currentPrice = prices[0].pricePerKwh;
  const baselineCost = requiredKwh * currentPrice / 100;
  
  // 6. CO₂ (vereinfacht: nachts mehr Grünstrom)
  const avgCo2 = selectedSlots.reduce((sum, slot) => {
    const hour = new Date(slot.startTime).getHours();
    const co2Factor = (hour >= 22 || hour <= 6) ? 0.3 : 0.4; // kg/kWh
    return sum + (slot.plannedKwh * co2Factor);
  }, 0);
  const baselineCo2 = requiredKwh * 0.4;
  
  return {
    slots: selectedSlots.sort((a, b) => 
      new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
    ),
    totalCost,
    baselineCost,
    savings: baselineCost - totalCost,
    co2Savings: baselineCo2 - avgCo2
  };
}
```

**Enode Charging Control:**

```typescript
// /src/lib/enode-charging.ts

export async function startCharging(vehicleId: string): Promise<void> {
  const vehicle = await prisma.vehicle.findUnique({
    where: { id: vehicleId },
    include: { enodeConnection: true }
  });

  await fetch(
    `https://enode-api.production.enode.io/vehicles/${vehicle.enodeVehicleId}/charging`,
    {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.ENODE_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ action: "START" })
    }
  );
}

export async function stopCharging(vehicleId: string): Promise<void> {
  // Analog zu startCharging mit action: "STOP"
}

export async function setChargeLimit(vehicleId: string, limitPercent: number): Promise<void> {
  // Setzt Ladegrenze im Fahrzeug
}
```

### API-Endpunkte

| Methode | Pfad | Beschreibung |
|---------|------|--------------|
| POST | `/api/tariff/connect/tibber` | Tibber OAuth starten |
| POST | `/api/tariff/manual` | Manuellen Tarif speichern |
| GET | `/api/tariff/prices` | Aktuelle & kommende Preise |
| POST | `/api/charging/schedule` | Ladeplan erstellen |
| DELETE | `/api/charging/schedule/[id]` | Ladeplan abbrechen |
| POST | `/api/charging/now` | Sofort laden (Override) |
| GET | `/api/charging/savings` | Ersparnisstatistik |

### Business Value

| Metrik | Ohne Feature | Mit Feature |
|--------|--------------|-------------|
| Ø Strompreis | 32 ct/kWh | 18 ct/kWh |
| Kosten/Monat (300kWh) | €96 | €54 |
| Ersparnis/Jahr/Fahrzeug | - | €504 |
| CO₂-Reduktion | - | -15% (mehr Nachtstrom) |

---

## Feature 5: Gamification & Fahrer-Engagement

### Problembeschreibung

Fahrer laden aus Bequemlichkeit oft am teuren Public Charger statt zuhause. Keine Motivation, das Verhalten zu ändern.

### Lösung

Gamification-Layer mit persönlichem Score, Team-Challenges und Belohnungen.

### Elemente

**1. Persönlicher Impact Score:**
```
┌─────────────────────────────────────┐
│ Dein E-Fleet Score: 847 🌟          │
│ ████████████████░░░░ Top 15%       │
│                                     │
│ 🏠 Home-Charging    78%  (+12%)    │
│ 🌱 CO₂ gespart      124kg          │
│ ⚡ Effizienz        15.2 kWh/100km │
│ 💰 Ersparnis        €47 diesen Monat│
└─────────────────────────────────────┘
```

**2. Achievements:**
- 🏆 "Home Sweet Home" – 100% Home-Charging einen Monat
- 🌳 "Tree Hugger" – 500kg CO₂ gespart
- ⚡ "Efficiency King" – Unter 14 kWh/100km Durchschnitt
- 🌙 "Night Owl" – 80% der Ladevorgänge mit günstigem Nachtstrom
- 📈 "Improver" – Score 3 Monate in Folge verbessert

**3. Team-Challenges:**
```
┌─────────────────────────────────────────────────────┐
│ Januar-Challenge: "Home Run" 🏠                     │
│                                                     │
│ Wer schafft den höchsten Home-Charging-Anteil?     │
│                                                     │
│ 1. 🥇 Anna S.     94%  ████████████████████░       │
│ 2. 🥈 Max M.      87%  █████████████████░░░░       │
│ 3. 🥉 Tom W.      82%  ████████████████░░░░░       │
│ 4.    Du          78%  ███████████████░░░░░░       │
│ ...                                                 │
│                                                     │
│ Preis: €50 Tankgutschein 🎁                        │
└─────────────────────────────────────────────────────┘
```

**4. Monatlicher Report (Push/Email):**
```
Dein E-Fleet Monat: Januar 2025

🚗 2.340 km elektrisch gefahren
🏠 89% zuhause geladen (Team-Durchschnitt: 72%)
🌱 187 kg CO₂ gespart vs. Diesel
💰 €67 Erstattung erhalten

Neues Achievement: 🏆 "Home Sweet Home"

Nächstes Ziel: Noch 23 kg bis "Tree Hugger" 🌳
```

### Technische Implementierung

**Datenmodell:**

```prisma
model DriverScore {
  id              String    @id @default(cuid())
  userId          String
  month           DateTime  // Monatsbeginn
  
  // Metriken
  homeChargingPercent Float
  totalKwhCharged Float
  avgEfficiency   Float     // kWh/100km
  co2SavedKg      Float
  totalSavingsEur Float
  
  // Berechneter Score
  totalScore      Int
  percentileRank  Int       // Welches Perzentil im Team
  
  user            User      @relation(fields: [userId], references: [id])
  
  @@unique([userId, month])
}

model Achievement {
  id              String    @id @default(cuid())
  code            String    @unique // "HOME_SWEET_HOME", "TREE_HUGGER", etc.
  name            String
  description     String
  icon            String    // Emoji oder Icon-URL
  criteria        Json      // { "homeChargingPercent": { "gte": 100 }, "months": 1 }
  points          Int       // Bonus-Punkte für Erreichen
}

model UserAchievement {
  id              String    @id @default(cuid())
  userId          String
  achievementId   String
  earnedAt        DateTime  @default(now())
  
  user            User      @relation(fields: [userId], references: [id])
  achievement     Achievement @relation(fields: [achievementId], references: [id])
  
  @@unique([userId, achievementId])
}

model Challenge {
  id              String    @id @default(cuid())
  organizationId  String
  
  name            String
  description     String
  metric          String    // "homeChargingPercent", "co2SavedKg", etc.
  startDate       DateTime
  endDate         DateTime
  
  prizeDescription String?
  prizeValue      Float?
  
  organization    Organization @relation(fields: [organizationId], references: [id])
  participants    ChallengeParticipant[]
}

model ChallengeParticipant {
  id              String    @id @default(cuid())
  challengeId     String
  userId          String
  
  currentValue    Float     @default(0)
  rank            Int?
  
  challenge       Challenge @relation(fields: [challengeId], references: [id])
  user            User      @relation(fields: [userId], references: [id])
  
  @@unique([challengeId, userId])
}
```

**Score-Berechnung:**

```typescript
// /src/lib/gamification.ts

interface ScoreCalculation {
  homeChargingScore: number;  // Max 300
  efficiencyScore: number;    // Max 200
  co2Score: number;           // Max 300
  consistencyScore: number;   // Max 200
  total: number;              // Max 1000
}

export async function calculateMonthlyScore(
  userId: string,
  month: Date
): Promise<ScoreCalculation> {
  const events = await getMonthlyChargingEvents(userId, month);
  const trips = await getMonthlyTrips(userId, month);
  
  // 1. Home-Charging Score (0-300)
  const homeEvents = events.filter(e => e.locationType === "HOME");
  const homePercent = (homeEvents.length / events.length) * 100;
  const homeChargingScore = Math.min(300, Math.round(homePercent * 3));
  
  // 2. Effizienz Score (0-200)
  // Benchmark: 15 kWh/100km = 100 Punkte, besser = mehr
  const totalKm = trips.reduce((sum, t) => sum + t.distanceKm, 0);
  const totalKwh = events.reduce((sum, e) => sum + e.energyKwh, 0);
  const efficiency = totalKm > 0 ? (totalKwh / totalKm) * 100 : 20;
  const efficiencyScore = Math.min(200, Math.max(0, Math.round((20 - efficiency) * 20)));
  
  // 3. CO₂ Score (0-300)
  // 1 Punkt pro 2kg gespart
  const co2Saved = calculateCo2Savings(totalKm, totalKwh);
  const co2Score = Math.min(300, Math.round(co2Saved / 2));
  
  // 4. Konsistenz Score (0-200)
  // Bonus für regelmäßiges Home-Charging
  const weeksWithHomeCharging = countWeeksWithHomeCharging(homeEvents, month);
  const consistencyScore = weeksWithHomeCharging * 50; // 4 Wochen = 200
  
  return {
    homeChargingScore,
    efficiencyScore,
    co2Score,
    consistencyScore,
    total: homeChargingScore + efficiencyScore + co2Score + consistencyScore
  };
}

export async function checkAchievements(userId: string): Promise<Achievement[]> {
  const newAchievements: Achievement[] = [];
  const allAchievements = await prisma.achievement.findMany();
  const userAchievements = await prisma.userAchievement.findMany({
    where: { userId }
  });
  const earnedCodes = new Set(userAchievements.map(ua => ua.achievement.code));
  
  for (const achievement of allAchievements) {
    if (earnedCodes.has(achievement.code)) continue;
    
    if (await meetsAchievementCriteria(userId, achievement.criteria)) {
      await prisma.userAchievement.create({
        data: { userId, achievementId: achievement.id }
      });
      newAchievements.push(achievement);
    }
  }
  
  return newAchievements;
}
```

### Business Value

| Metrik | Ohne Gamification | Mit Gamification |
|--------|-------------------|------------------|
| Home-Charging Quote | 62% | 78% |
| App-Engagement | 1x/Monat | 3x/Woche |
| Fahrer-Zufriedenheit | - | +25% |
| Kostenreduktion | - | €1.200/Jahr (Flotte 20 Fzg) |

---

## Feature 6: Poolfahrzeug-Modul

### Problembeschreibung

Shared Fleet Management ist manuell:
- Excel für Buchungen
- Keiner weiß, ob Fahrzeug geladen ist
- Keine Verantwortlichkeit bei Schäden
- Doppelbuchungen und No-Shows

### Lösung

Integriertes Buchungssystem mit Echtzeit-Fahrzeugdaten.

```
┌────────────────────────────────────────────────────────────────────────┐
│ Pool-Fahrzeuge buchen                               Heute: 20.01.2025 │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│ ┌──────────────────────────────────────────────────────────────────┐  │
│ │    VW ID.Buzz          Tesla Model Y       BMW iX1               │  │
│ │    ⚡ 89% · 340km       ⚡ 45% · 180km      ⚡ 72% · 290km        │  │
│ │    ✅ Verfügbar         ⏳ Bis 14:00        ✅ Verfügbar          │  │
│ │    [Buchen]             [Ab 14:00]         [Buchen]              │  │
│ └──────────────────────────────────────────────────────────────────┘  │
│                                                                        │
│ Deine Buchungen                                                        │
│ ┌──────────────────────────────────────────────────────────────────┐  │
│ │ 📅 Mo 20.01. | VW ID.Buzz | 09:00-17:00 | Kundenbesuch Hamburg  │  │
│ │    └─ [Schlüssel holen] [Stornieren]                             │  │
│ │ 📅 Mi 22.01. | Tesla Model Y | 13:00-18:00 | Meeting Hannover    │  │
│ └──────────────────────────────────────────────────────────────────┘  │
│                                                                        │
└────────────────────────────────────────────────────────────────────────┘
```

### Features

**Buchungsflow:**
1. Fahrzeug auswählen (mit aktuellem SoC)
2. Zeitraum wählen
3. Zweck angeben
4. Automatische Prüfung: Reicht die Reichweite?
5. Erinnerung vor Abholung
6. Digitale Schlüsselübergabe (optional: KeySafe-Integration)

**Rückgabe-Check:**
1. Push: "Bitte Fahrzeug zurückgeben"
2. Foto-Upload für Zustandsdokumentation
3. Ladestand-Check: "Bitte laden, nächste Buchung in 2h"
4. Schadensmeldung mit Foto

**Flottenmanager-Sicht:**
- Auslastungsstatistik pro Fahrzeug
- Problematische Nutzer (No-Shows, nicht geladen)
- Wartungsplanung basierend auf Buchungen

### Technische Implementierung

**Datenmodell:**

```prisma
model PoolVehicle {
  id              String    @id @default(cuid())
  vehicleId       String    @unique
  organizationId  String
  
  location        String    // "Parkhaus P2, Ebene 3, Platz 47"
  keyLocation     String?   // "Schlüsselkasten Empfang" oder KeySafe-ID
  
  minBookingMinutes Int     @default(60)
  maxBookingDays  Int       @default(5)
  advanceBookingDays Int    @default(30)
  
  isActive        Boolean   @default(true)
  
  vehicle         Vehicle   @relation(fields: [vehicleId], references: [id])
  organization    Organization @relation(fields: [organizationId], references: [id])
  bookings        PoolBooking[]
}

model PoolBooking {
  id              String    @id @default(cuid())
  poolVehicleId   String
  userId          String
  
  startTime       DateTime
  endTime         DateTime
  purpose         String
  destination     String?
  estimatedKm     Int?
  
  // Status
  status          String    @default("CONFIRMED")
  // CONFIRMED → PICKED_UP → RETURNED → COMPLETED / CANCELLED / NO_SHOW
  
  pickedUpAt      DateTime?
  returnedAt      DateTime?
  
  // Rückgabe-Daten
  returnSocPercent Int?
  returnOdometer  Int?
  returnPhotos    String[]  // URLs
  damageReported  Boolean   @default(false)
  damageNotes     String?
  
  // Bewertung
  rating          Int?      // 1-5
  feedback        String?
  
  poolVehicle     PoolVehicle @relation(fields: [poolVehicleId], references: [id])
  user            User      @relation(fields: [userId], references: [id])
}
```

**Verfügbarkeits-Check:**

```typescript
// /src/lib/pool-booking.ts

interface AvailabilityCheck {
  available: boolean;
  reason?: string;
  suggestedAlternatives?: PoolVehicle[];
}

export async function checkAvailability(
  poolVehicleId: string,
  startTime: Date,
  endTime: Date,
  estimatedKm?: number
): Promise<AvailabilityCheck> {
  const poolVehicle = await prisma.poolVehicle.findUnique({
    where: { id: poolVehicleId },
    include: { 
      vehicle: true,
      bookings: {
        where: {
          status: { in: ["CONFIRMED", "PICKED_UP"] },
          OR: [
            { startTime: { lte: endTime }, endTime: { gte: startTime } }
          ]
        }
      }
    }
  });

  // 1. Check: Überschneidende Buchung?
  if (poolVehicle.bookings.length > 0) {
    return {
      available: false,
      reason: "Fahrzeug ist in diesem Zeitraum bereits gebucht",
      suggestedAlternatives: await findAlternatives(startTime, endTime)
    };
  }

  // 2. Check: Genug Reichweite?
  if (estimatedKm) {
    const vehicle = await getVehicleData(poolVehicle.vehicleId);
    const currentRange = vehicle.currentRangeKm;
    
    if (currentRange < estimatedKm * 1.2) { // 20% Puffer
      return {
        available: false,
        reason: `Aktuelle Reichweite (${currentRange}km) reicht nicht für ${estimatedKm}km`,
        suggestedAlternatives: await findAlternatives(startTime, endTime, estimatedKm)
      };
    }
  }

  return { available: true };
}
```

### Business Value

| Metrik | Ohne Feature | Mit Feature |
|--------|--------------|-------------|
| Fahrzeugauslastung | 40% | 65% |
| No-Show-Rate | 15% | 3% |
| "Fahrzeug leer"-Vorfälle | 8/Monat | 1/Monat |
| Admin-Aufwand | 5h/Woche | 1h/Woche |

---

# Phase 3: Enterprise (Wochen 11-16)

---

## Feature 7: Predictive Charging Intelligence

### Problembeschreibung

Fahrer vergessen zu laden und stehen morgens mit leerem Akku da. Oder sie laden mehr als nötig und blockieren damit die Wallbox.

### Lösung

KI-basierte Vorhersage des Ladebedarfs basierend auf:
- Kalender (nächster Termin mit Wegstrecke)
- Historisches Fahrprofil
- Wetter (Kälte = weniger Reichweite)
- Aktuellem Ladestand

```
┌────────────────────────────────────────────────────────────────────────┐
│ 🔮 Smart Charging Empfehlung                                           │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│ Morgen: Termin in München (380km)                                      │
│                                                                        │
│ Aktuell:  ⚡ 45% · 180km                                               │
│ Benötigt: ⚡ 85% · 340km (inkl. Rückfahrt + Puffer)                    │
│                                                                        │
│ ⚠️ Bitte heute Nacht laden!                                            │
│                                                                        │
│ ┌────────────────────────────────────────────────────────────────┐    │
│ │ Option A: Zuhause laden (empfohlen)                            │    │
│ │ • Optimaler Ladezeitpunkt: 02:00-06:00 (günstiger Strom)       │    │
│ │ • Kosten: ~€8,50                                               │    │
│ │ [Ladeplan aktivieren]                                          │    │
│ ├────────────────────────────────────────────────────────────────┤    │
│ │ Option B: Unterwegs laden                                      │    │
│ │ • EnBW Schnelllader A9 Ingolstadt (Firmentarif: 0,45€/kWh)    │    │
│ │ • +25 Min Pause, Kosten: ~€18                                  │    │
│ │ [Route mit Ladestopp planen]                                   │    │
│ └────────────────────────────────────────────────────────────────┘    │
│                                                                        │
└────────────────────────────────────────────────────────────────────────┘
```

### Technische Implementierung

**Kalender-Integration:**

```typescript
// /src/lib/calendar-integration.ts

interface CalendarEvent {
  id: string;
  title: string;
  startTime: Date;
  endTime: Date;
  location?: string;
  distance?: number; // Berechnet via Google Maps
}

export async function getUpcomingEventsWithTravel(
  userId: string,
  lookaheadHours: number = 24
): Promise<CalendarEvent[]> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { calendarIntegration: true }
  });

  if (!user.calendarIntegration) return [];

  // Microsoft Graph oder Google Calendar API
  const events = await fetchCalendarEvents(
    user.calendarIntegration,
    new Date(),
    addHours(new Date(), lookaheadHours)
  );

  // Für jeden Event mit Location: Distanz berechnen
  const eventsWithDistance = await Promise.all(
    events
      .filter(e => e.location)
      .map(async (event) => {
        const distance = await calculateDistance(
          user.homeAddress,
          event.location
        );
        return { ...event, distance };
      })
  );

  return eventsWithDistance.filter(e => e.distance && e.distance > 20); // >20km relevant
}
```

**Predictive Bedarfsberechnung:**

```typescript
// /src/lib/predictive-charging.ts

interface ChargingRecommendation {
  urgency: "CRITICAL" | "WARNING" | "INFO";
  message: string;
  requiredSoc: number;
  currentSoc: number;
  options: ChargingOption[];
}

interface ChargingOption {
  type: "HOME" | "WORK" | "ENROUTE";
  location?: string;
  estimatedCost: number;
  estimatedTime: number; // Minuten
  recommended: boolean;
}

export async function getChargingRecommendation(
  vehicleId: string,
  userId: string
): Promise<ChargingRecommendation | null> {
  // 1. Aktuelle Fahrzeugdaten
  const vehicle = await getVehicleData(vehicleId);
  const currentSoc = vehicle.currentSocPercent;
  const currentRange = vehicle.currentRangeKm;
  
  // 2. Kommende Termine
  const upcomingEvents = await getUpcomingEventsWithTravel(userId, 24);
  if (upcomingEvents.length === 0) return null;
  
  const nextEvent = upcomingEvents[0];
  const requiredKm = nextEvent.distance * 2.2; // Hin + Rück + 10% Puffer
  
  // 3. Wetter-Faktor
  const weather = await getWeatherForecast(nextEvent.startTime);
  const weatherFactor = weather.tempCelsius < 5 ? 1.15 : 1.0; // 15% mehr bei Kälte
  
  const adjustedRequiredKm = requiredKm * weatherFactor;
  
  // 4. Check: Reicht es?
  if (currentRange >= adjustedRequiredKm) {
    return null; // Alles gut
  }
  
  // 5. Berechne benötigten SoC
  const kmPerPercent = vehicle.batteryCapacityKwh * 5 / 100; // ~5km pro kWh
  const requiredSoc = Math.ceil((adjustedRequiredKm / kmPerPercent) + currentSoc);
  
  // 6. Urgency bestimmen
  const hoursUntilEvent = differenceInHours(nextEvent.startTime, new Date());
  const urgency = 
    hoursUntilEvent < 8 ? "CRITICAL" :
    hoursUntilEvent < 16 ? "WARNING" : "INFO";
  
  // 7. Optionen generieren
  const options: ChargingOption[] = [];
  
  // Option A: Zuhause laden
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (vehicle.locationNearHome) {
    const homeChargeKwh = (requiredSoc - currentSoc) * vehicle.batteryCapacityKwh / 100;
    options.push({
      type: "HOME",
      estimatedCost: homeChargeKwh * (user.electricityTariffCentPerKwh / 100),
      estimatedTime: homeChargeKwh / 11 * 60, // 11kW Wallbox
      recommended: true
    });
  }
  
  // Option B: Unterwegs laden
  const enrouteChargers = await findChargersAlongRoute(
    user.homeAddress,
    nextEvent.location
  );
  if (enrouteChargers.length > 0) {
    const charger = enrouteChargers[0];
    options.push({
      type: "ENROUTE",
      location: charger.name,
      estimatedCost: charger.pricePerKwh * (requiredSoc - currentSoc) * vehicle.batteryCapacityKwh / 100,
      estimatedTime: 25, // Schnelllader
      recommended: false
    });
  }
  
  return {
    urgency,
    message: `Termin "${nextEvent.title}" in ${hoursUntilEvent}h benötigt ${adjustedRequiredKm.toFixed(0)}km Reichweite`,
    requiredSoc,
    currentSoc,
    options
  };
}
```

**Proaktive Push-Benachrichtigung:**

```typescript
// /src/app/api/cron/charging-reminders/route.ts

export async function GET() {
  const users = await prisma.user.findMany({
    where: { 
      vehicle: { isNot: null },
      pushNotificationsEnabled: true
    },
    include: { vehicle: true }
  });

  for (const user of users) {
    const recommendation = await getChargingRecommendation(
      user.vehicle.id,
      user.id
    );

    if (recommendation && recommendation.urgency !== "INFO") {
      await sendPushNotification(user.pushToken, {
        title: recommendation.urgency === "CRITICAL" 
          ? "⚠️ Bitte heute laden!" 
          : "🔋 Ladeempfehlung",
        body: recommendation.message,
        data: { screen: "charging-recommendation" }
      });
    }
  }

  return Response.json({ processed: users.length });
}
```

### Business Value

| Metrik | Ohne Feature | Mit Feature |
|--------|--------------|-------------|
| "Liegenbleiber" | 2/Monat | 0/Monat |
| Ungeplante DC-Ladungen | 15% | 5% |
| Fahrer-Zufriedenheit | - | +30% |

---

## Feature 8: Predictive Maintenance Alerts

### Lösung

Nutzung von Enode-Diagnosedaten für proaktive Wartungshinweise:
- Batterie-Health Degradation
- 12V-Batterie Schwäche
- Reifendruck-Warnung
- Service-Intervalle

```typescript
// /src/lib/predictive-maintenance.ts

interface MaintenanceAlert {
  type: "BATTERY_HEALTH" | "12V_BATTERY" | "TIRE_PRESSURE" | "SERVICE_DUE";
  severity: "INFO" | "WARNING" | "CRITICAL";
  message: string;
  recommendedAction: string;
  estimatedCost?: number;
}

export async function checkVehicleHealth(vehicleId: string): Promise<MaintenanceAlert[]> {
  const alerts: MaintenanceAlert[] = [];
  const diagnostics = await getEnodeDiagnostics(vehicleId);
  const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } });

  // Batterie-Health Check
  if (diagnostics.batteryHealth && diagnostics.batteryHealth < 85) {
    alerts.push({
      type: "BATTERY_HEALTH",
      severity: diagnostics.batteryHealth < 70 ? "CRITICAL" : "WARNING",
      message: `Batterie-Kapazität bei ${diagnostics.batteryHealth}%`,
      recommendedAction: "Batteriecheck beim Händler empfohlen",
      estimatedCost: diagnostics.batteryHealth < 70 ? 8000 : 200
    });
  }

  // 12V Batterie
  if (diagnostics.auxBatteryVoltage && diagnostics.auxBatteryVoltage < 11.8) {
    alerts.push({
      type: "12V_BATTERY",
      severity: "WARNING",
      message: "12V-Batterie schwächelt",
      recommendedAction: "Austausch in den nächsten 2 Wochen empfohlen",
      estimatedCost: 150
    });
  }

  // Service-Intervall
  const kmSinceService = vehicle.currentOdometer - vehicle.lastServiceOdometer;
  if (kmSinceService > 28000) { // Annahme: 30.000km Intervall
    alerts.push({
      type: "SERVICE_DUE",
      severity: kmSinceService > 30000 ? "CRITICAL" : "INFO",
      message: `${kmSinceService.toLocaleString()}km seit letztem Service`,
      recommendedAction: "Service-Termin vereinbaren",
      estimatedCost: 400
    });
  }

  return alerts;
}
```

---

## Feature 9: Lade-Finder mit Firmenkonditionen

### Lösung

In-App Ladestations-Finder der Firmentarife hervorhebt:

```
┌────────────────────────────────────────────────────────────────────────┐
│ 🔌 Ladestationen in der Nähe                           [Filter ▼]      │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│  [Karte mit Markern]                                                   │
│                                                                        │
│  ⭐ Mit Firmentarif                                                    │
│  ┌──────────────────────────────────────────────────────────────────┐ │
│  │ 🟢 EnBW HPC Autohof A7        2,1 km                             │ │
│  │    150 kW · 2/4 frei · 0,39 €/kWh (Firmentarif -20%)            │ │
│  │    [Navigation starten]                                          │ │
│  ├──────────────────────────────────────────────────────────────────┤ │
│  │ 🟢 Shell Recharge Tankstelle  3,4 km                             │ │
│  │    50 kW · 1/2 frei · 0,45 €/kWh (Firmentarif)                  │ │
│  └──────────────────────────────────────────────────────────────────┘ │
│                                                                        │
│  Andere Ladestationen                                                  │
│  ┌──────────────────────────────────────────────────────────────────┐ │
│  │ 🟡 Ionity Rastplatz           5,2 km                             │ │
│  │    350 kW · 4/6 frei · 0,79 €/kWh                               │ │
│  │    ⚠️ Kein Firmentarif – 80% teurer                             │ │
│  └──────────────────────────────────────────────────────────────────┘ │
│                                                                        │
└────────────────────────────────────────────────────────────────────────┘
```

### Technische Integration

```typescript
// /src/lib/charging-finder.ts

interface ChargingStation {
  id: string;
  name: string;
  operator: string;
  location: { lat: number; lng: number };
  distance: number;
  power: number;
  available: number;
  total: number;
  pricePerKwh: number;
  hasCorporateRate: boolean;
  corporateDiscount?: number;
}

export async function findNearbyChargers(
  lat: number,
  lng: number,
  organizationId: string,
  radiusKm: number = 10
): Promise<ChargingStation[]> {
  // 1. Firmenladekartenverträge laden
  const contracts = await prisma.chargingContract.findMany({
    where: { organizationId, isActive: true }
  });
  const contractOperators = new Set(contracts.map(c => c.operator));
  
  // 2. Ladestationen via Open Charge Map oder Eigene DB
  const stations = await fetchChargingStations(lat, lng, radiusKm);
  
  // 3. Firmentarife anwenden
  return stations.map(station => {
    const contract = contracts.find(c => c.operator === station.operator);
    return {
      ...station,
      hasCorporateRate: !!contract,
      corporateDiscount: contract?.discountPercent,
      pricePerKwh: contract 
        ? station.pricePerKwh * (1 - contract.discountPercent / 100)
        : station.pricePerKwh
    };
  }).sort((a, b) => {
    // Firmentarife zuerst, dann nach Entfernung
    if (a.hasCorporateRate && !b.hasCorporateRate) return -1;
    if (!a.hasCorporateRate && b.hasCorporateRate) return 1;
    return a.distance - b.distance;
  });
}
```

---

## Feature 10: Carbon Accounting (CSRD-Ready)

### Problembeschreibung

Ab 2025 müssen viele Unternehmen nach CSRD/ESRS berichten. Scope 1 (Fuhrpark) ist oft ein Blindspot.

### Lösung

Automatische Berechnung nach GHG Protocol mit audit-fähigen Exports:

```
┌────────────────────────────────────────────────────────────────────────┐
│ 🌱 ESG Carbon Report                               Q4 2024 │ [Export] │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│  Scope 1: Direkte Emissionen (Fuhrpark)                               │
│  ┌──────────────────────────────────────────────────────────────────┐ │
│  │                                                                  │ │
│  │  E-Flotte:        1,2 t CO₂e  ████░░░░░░░░░░░░░░░░░░░░░░░░░░░  │ │
│  │  (Stromverbrauch × Strommix)                                    │ │
│  │                                                                  │ │
│  │  Vergleich Verbrenner-Flotte (hypothetisch):                    │ │
│  │                    8,4 t CO₂e  █████████████████████████████░░  │ │
│  │                                                                  │ │
│  │  ═══════════════════════════════════════════════════════════   │ │
│  │  Vermiedene Emissionen: 7,2 t CO₂e (86% Reduktion)             │ │
│  │                                                                  │ │
│  └──────────────────────────────────────────────────────────────────┘ │
│                                                                        │
│  Berechnungsmethodik: GHG Protocol Corporate Standard                 │
│  Emissionsfaktoren: UBA 2024 (Strommix DE: 380g CO₂/kWh)             │
│  Referenzflotte: 0,12 kg CO₂/km (WLTP Durchschnitt Diesel)           │
│                                                                        │
│  [PDF-Report herunterladen]  [CSRD-Export (XBRL)]  [Audit-Trail]     │
│                                                                        │
└────────────────────────────────────────────────────────────────────────┘
```

### Technische Implementierung

```typescript
// /src/lib/carbon-accounting.ts

interface CarbonReport {
  period: { start: Date; end: Date };
  scope1: {
    totalCo2e: number;
    bySource: {
      electricity: number;
      // Weitere Scopes wenn nötig
    };
  };
  baseline: {
    totalCo2e: number;
    methodology: string;
  };
  avoidedEmissions: number;
  emissionFactors: EmissionFactor[];
  auditTrail: AuditEntry[];
}

interface EmissionFactor {
  source: string;
  value: number;
  unit: string;
  reference: string;
  validFrom: Date;
}

export async function generateCarbonReport(
  organizationId: string,
  periodStart: Date,
  periodEnd: Date
): Promise<CarbonReport> {
  // 1. Alle Ladevorgänge im Zeitraum
  const chargingEvents = await prisma.chargingEvent.findMany({
    where: {
      vehicle: { organizationId },
      startedAt: { gte: periodStart, lte: periodEnd }
    }
  });

  const totalKwh = chargingEvents.reduce((sum, e) => sum + e.energyKwh, 0);

  // 2. Emissionsfaktoren (UBA Strommix Deutschland 2024)
  const electricityFactor = 0.380; // kg CO₂/kWh (Strommix DE)
  const greenElectricityFactor = 0.025; // kg CO₂/kWh (Ökostrom)

  // Anteil Ökostrom (aus Nutzerdaten)
  const greenEnergyShare = await calculateGreenEnergyShare(organizationId, chargingEvents);
  
  const avgFactor = (greenEnergyShare * greenElectricityFactor) + 
                   ((1 - greenEnergyShare) * electricityFactor);

  const electricityCo2 = totalKwh * avgFactor / 1000; // in Tonnen

  // 3. Baseline (hypothetische Verbrenner-Flotte)
  const totalKm = await getTotalKmDriven(organizationId, periodStart, periodEnd);
  const dieselFactor = 0.12; // kg CO₂/km (WLTP Durchschnitt)
  const baselineCo2 = totalKm * dieselFactor / 1000; // in Tonnen

  // 4. Audit Trail
  const auditTrail: AuditEntry[] = [
    { timestamp: new Date(), action: "REPORT_GENERATED", details: { method: "GHG Protocol" } },
    { timestamp: new Date(), action: "DATA_SOURCE", details: { source: "Enode API", events: chargingEvents.length } },
    { timestamp: new Date(), action: "FACTOR_APPLIED", details: { factor: avgFactor, source: "UBA 2024" } },
  ];

  return {
    period: { start: periodStart, end: periodEnd },
    scope1: {
      totalCo2e: electricityCo2,
      bySource: { electricity: electricityCo2 }
    },
    baseline: {
      totalCo2e: baselineCo2,
      methodology: "Vergleich mit Referenzflotte (WLTP Diesel Durchschnitt)"
    },
    avoidedEmissions: baselineCo2 - electricityCo2,
    emissionFactors: [
      { source: "Strommix DE", value: 0.380, unit: "kg CO₂/kWh", reference: "UBA 2024", validFrom: new Date("2024-01-01") },
      { source: "Ökostrom", value: 0.025, unit: "kg CO₂/kWh", reference: "UBA 2024", validFrom: new Date("2024-01-01") },
      { source: "Diesel PKW", value: 0.12, unit: "kg CO₂/km", reference: "WLTP", validFrom: new Date("2024-01-01") },
    ],
    auditTrail
  };
}
```

### Export-Formate

| Format | Zweck | Standard |
|--------|-------|----------|
| PDF | Management-Report | Intern |
| CSV | Datenanalyse | Intern |
| XBRL | CSRD-Berichterstattung | ESRS E1 |
| GRI | Nachhaltigkeitsbericht | GRI 305 |

---

# Zusammenfassung & Roadmap

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        IMPLEMENTATION TIMELINE                          │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│ PHASE 1: Foundation (Wochen 1-5)                                       │
│ ├── Zero-Touch Erstattung      ████████████████░░░░ 2 Wo              │
│ ├── Smart Onboarding           ████████░░░░░░░░░░░░ 1 Wo              │
│ └── THG-Quote Bündelung        ████████████████░░░░ 2 Wo              │
│                                                                         │
│ PHASE 2: Engagement (Wochen 6-10)                                      │
│ ├── Dynamisches Laden          ████████████████░░░░ 2 Wo              │
│ ├── Gamification               ████████░░░░░░░░░░░░ 1 Wo              │
│ └── Poolfahrzeug-Modul         ████████████████░░░░ 2 Wo              │
│                                                                         │
│ PHASE 3: Enterprise (Wochen 11-16)                                     │
│ ├── Predictive Charging        ████████████████░░░░ 2 Wo              │
│ ├── Predictive Maintenance     ████████░░░░░░░░░░░░ 1 Wo              │
│ ├── Lade-Finder Corporate      ████████████████░░░░ 2 Wo              │
│ └── Carbon Accounting CSRD     ████████████████░░░░ 2 Wo              │
│                                                                         │
├─────────────────────────────────────────────────────────────────────────┤
│ TOTAL: 16 Wochen (1 Entwickler) | BUDGET-ESTIMATE: €80-120k           │
└─────────────────────────────────────────────────────────────────────────┘
```

---

# Nächste Schritte

1. **Review mit vibe** – Welche Features haben höchste Priorität für ihre Kunden?
2. **Enode Account Setup** – API-Zugang für Entwicklung
3. **THG-Partner Evaluierung** – Geld-für-eAuto, Emovy, oder eigener Deal?
4. **Pilot-Kunde identifizieren** – 10-20 Fahrzeuge für MVP-Test
5. **Sprint Planning** – Phase 1 in 2-Wochen-Sprints aufteilen

---

*Dokument erstellt: Januar 2025*  
*Kontakt: David / E.ON Consulting*
