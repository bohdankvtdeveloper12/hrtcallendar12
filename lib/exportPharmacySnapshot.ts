import type {
  HealthLogEntry,
  Medication,
  MedicationTemplate,
  Regimen,
  SupplyItem,
} from "../app/store/pharmacyTypes";

export type PharmacyExportPayload = {
  exportVersion: 1;
  exportedAt: string;
  selectedDate: string;
  data: Record<string, Medication[]>;
  regimens: Regimen[];
  healthLogs: HealthLogEntry[];
  supplies: SupplyItem[];
  templates: MedicationTemplate[];
};

export function buildPharmacyExportJson(payload: Omit<PharmacyExportPayload, "exportVersion" | "exportedAt">) {
  const doc: PharmacyExportPayload = {
    exportVersion: 1,
    exportedAt: new Date().toISOString(),
    ...payload,
  };
  return JSON.stringify(doc, null, 2);
}
