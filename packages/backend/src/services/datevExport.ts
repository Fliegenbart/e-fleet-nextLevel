import { prisma } from '../utils/prisma.js';

interface DATEVConfig {
  beraterNummer: string;
  mandantenNummer: string;
  lohnartHomeCharging: string;
  buchungstext: string;
}

interface ExportSummary {
  eventCount: number;
  employeeCount: number;
  totalAmount: number;
  periodStart: Date;
  periodEnd: Date;
  eventIds: string[];
}

interface EmployeeReimbursement {
  personnelNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  totalKwh: number;
  totalAmount: number;
  eventCount: number;
}

/**
 * Formatiert ein Datum fuer DATEV (TTMMJJJJ)
 */
function formatDATEVDate(date: Date): string {
  const day = date.getDate().toString().padStart(2, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const year = date.getFullYear().toString();
  return `${day}${month}${year}`;
}

/**
 * Formatiert einen Betrag fuer DATEV (Komma als Dezimaltrenner)
 */
function formatDATEVAmount(amount: number): string {
  return amount.toFixed(2).replace('.', ',');
}

/**
 * Formatiert einen Monat als lesbaren String
 */
function formatMonth(date: Date): string {
  const months = ['Januar', 'Februar', 'Maerz', 'April', 'Mai', 'Juni',
    'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  return `${months[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * Gruppiert Events nach Mitarbeiter
 */
function groupByEmployee<T extends { personnelNumber: string | null }>(
  items: T[]
): Record<string, T[]> {
  return items.reduce((acc, item) => {
    const key = item.personnelNumber || 'UNKNOWN';
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {} as Record<string, T[]>);
}

/**
 * Generiert einen DATEV-kompatiblen CSV-Export
 */
export async function generateDATEVExport(
  organizationId: string,
  periodStart: Date,
  periodEnd: Date,
  config: DATEVConfig
): Promise<{ csv: string; summary: ExportSummary }> {

  // Hole alle genehmigten, noch nicht exportierten Events
  const events = await prisma.chargingEvent.findMany({
    where: {
      vehicle: { organizationId },
      locationType: 'HOME',
      reimbursementStatus: 'APPROVED',
      startedAt: { gte: periodStart, lte: periodEnd },
      exportBatchId: null
    },
    include: {
      vehicle: {
        include: {
          user: true
        }
      }
    }
  });

  if (events.length === 0) {
    return {
      csv: '',
      summary: {
        eventCount: 0,
        employeeCount: 0,
        totalAmount: 0,
        periodStart,
        periodEnd,
        eventIds: []
      }
    };
  }

  // Aggregiere pro Mitarbeiter
  const employeeData: Record<string, EmployeeReimbursement> = {};

  for (const event of events) {
    const user = event.vehicle.user;
    const key = user.personnelNumber || user.email;

    if (!employeeData[key]) {
      employeeData[key] = {
        personnelNumber: user.personnelNumber || '',
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        totalKwh: 0,
        totalAmount: 0,
        eventCount: 0
      };
    }

    employeeData[key].totalKwh += event.energyKwh;
    employeeData[key].totalAmount += event.reimbursementAmountEur || 0;
    employeeData[key].eventCount += 1;
  }

  // Generiere CSV-Zeilen
  const lines: string[] = [];
  let totalAmount = 0;

  for (const [key, data] of Object.entries(employeeData)) {
    totalAmount += data.totalAmount;

    // DATEV Lohn-Buchungssatz Format
    lines.push([
      formatDATEVDate(periodEnd),                    // Buchungsdatum
      config.lohnartHomeCharging,                     // Lohnart
      data.personnelNumber || key,                    // Personalnummer
      formatDATEVAmount(data.totalAmount),           // Betrag
      `"${config.buchungstext}"`,                     // Buchungstext
      `"Home-Charging ${formatMonth(periodStart)}"`, // Verwendungszweck
      data.eventCount.toString(),                     // Anzahl Ladevorgaenge
      formatDATEVAmount(data.totalKwh)               // Gesamt kWh
    ].join(';'));
  }

  // DATEV Header
  const header = [
    `"EXTF";510;21;"Buchungsstapel";${config.beraterNummer};${config.mandantenNummer}`,
    '"Datum";"Lohnart";"Personalnummer";"Betrag";"Buchungstext";"Verwendungszweck";"Anzahl";"kWh"'
  ].join('\n');

  const csv = header + '\n' + lines.join('\n');

  return {
    csv,
    summary: {
      eventCount: events.length,
      employeeCount: Object.keys(employeeData).length,
      totalAmount,
      periodStart,
      periodEnd,
      eventIds: events.map(e => e.id)
    }
  };
}

/**
 * Generiert eine Vorschau des Exports (ohne zu markieren)
 */
export async function getExportPreview(
  organizationId: string,
  periodStart: Date,
  periodEnd: Date
): Promise<{
  employees: EmployeeReimbursement[];
  totalAmount: number;
  totalKwh: number;
  eventCount: number;
}> {
  const events = await prisma.chargingEvent.findMany({
    where: {
      vehicle: { organizationId },
      locationType: 'HOME',
      reimbursementStatus: 'APPROVED',
      startedAt: { gte: periodStart, lte: periodEnd },
      exportBatchId: null
    },
    include: {
      vehicle: {
        include: {
          user: true
        }
      }
    }
  });

  const employeeData: Record<string, EmployeeReimbursement> = {};
  let totalKwh = 0;
  let totalAmount = 0;

  for (const event of events) {
    const user = event.vehicle.user;
    const key = user.personnelNumber || user.email;

    if (!employeeData[key]) {
      employeeData[key] = {
        personnelNumber: user.personnelNumber || '',
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        totalKwh: 0,
        totalAmount: 0,
        eventCount: 0
      };
    }

    employeeData[key].totalKwh += event.energyKwh;
    employeeData[key].totalAmount += event.reimbursementAmountEur || 0;
    employeeData[key].eventCount += 1;
    totalKwh += event.energyKwh;
    totalAmount += event.reimbursementAmountEur || 0;
  }

  return {
    employees: Object.values(employeeData),
    totalAmount,
    totalKwh,
    eventCount: events.length
  };
}
