export type ModuleKey =
  | 'hr'
  | 'payroll'
  | 'crm'
  | 'lms'
  | 'recruitment'
  | 'equipment'
  | 'reception'
  | 'staff_tasks'
  | 'finance';

export interface ModuleCatalogItem {
  key: ModuleKey;
  name: string;
  shortName: string;
  monthlyPriceUsd: number;
}

export const MODULE_CATALOG: ModuleCatalogItem[] = [
  { key: 'hr', name: 'Human Resources', shortName: 'HR', monthlyPriceUsd: 49 },
  { key: 'payroll', name: 'Payroll', shortName: 'Payroll', monthlyPriceUsd: 59 },
  { key: 'crm', name: 'CRM & Pipeline', shortName: 'CRM', monthlyPriceUsd: 49 },
  { key: 'lms', name: 'Learning Management (LMS)', shortName: 'LMS', monthlyPriceUsd: 79 },
  { key: 'recruitment', name: 'Recruitment & ATS', shortName: 'Recruitment', monthlyPriceUsd: 39 },
  { key: 'equipment', name: 'Equipment & Assets', shortName: 'Equipment', monthlyPriceUsd: 29 },
  { key: 'reception', name: 'Reception & Visitors', shortName: 'Reception', monthlyPriceUsd: 29 },
  { key: 'staff_tasks', name: 'Staff Tasks', shortName: 'Staff Tasks', monthlyPriceUsd: 35 },
  { key: 'finance', name: 'Finance & Accounting', shortName: 'Finance', monthlyPriceUsd: 69 },
];

export const VALID_MODULE_KEYS = new Set<string>(MODULE_CATALOG.map((m) => m.key));

export function getModulePrice(key: string): number {
  return MODULE_CATALOG.find((m) => m.key === key)?.monthlyPriceUsd ?? 39;
}

export function computeMonthlyTotal(modules: string[], billingInterval: 'monthly' | 'annual'): number {
  const rawMonthly = modules.reduce((sum, key) => sum + getModulePrice(key), 0);
  const discount = billingInterval === 'annual' ? 0.85 : 1;
  return Math.round(rawMonthly * discount);
}
