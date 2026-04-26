/** @deprecated Prefer `usePharmacy` from `./PharmacyContext` */
export { usePharmacy as usePharmacyStore } from "./PharmacyContext";
export { PharmacyProvider } from "./PharmacyContext";
export type {
  HealthLogEntry,
  Medication,
  MedicationTemplate,
  Regimen,
  RepeatMode,
  SupplyItem,
} from "./pharmacyTypes";
export type { ThemeMode } from "./PharmacyContext";

export default function UsePharmacyStoreRouteStub() {
  return null;
}
