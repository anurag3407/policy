export const profiles = {
  arjun: { name: "Arjun", role: "Accounts", site: "Chennai HQ", approvedWfh: true, cl: 5, balanceDate: "2026-11-02" },
  selvi: { name: "Selvi", role: "Quality supervisor", site: "Hosur plant", approvedWfh: false },
  vikram: { name: "Vikram", role: "Sales", site: "Field", approvedWfh: true },
  nisha: { name: "Nisha", role: "HR", site: "Chennai HQ", approvedWfh: true },
  rahul: { name: "Rahul", role: "Engineering", site: "Chennai HQ", approvedWfh: true },
  meenakshi: { name: "Meenakshi", role: "Plant admin", site: "Hosur plant", approvedWfh: false, coveredSettlement: true },
  priya: { name: "Priya", role: "Production", site: "Sriperumbudur plant", approvedWfh: false },
} as const;
export type ProfileId = keyof typeof profiles;
export type Profile = { name: string; role: string; site: string; approvedWfh: boolean; coveredSettlement?: boolean; cl?: number; balanceDate?: string };
export const profileIds = Object.keys(profiles) as [ProfileId, ...ProfileId[]];
