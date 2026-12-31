
export type Industry =
  | "real_estate"
  | "gym"
  | "coaching"
  | "construction"
  | "retail"
  | "consultancy"
  | "healthcare"
  | "other";

export type UserRole = "owner" | "manager" | "employee";

export type BusinessModule =
  | "employees"
  | "payroll"
  | "attendance"
  | "expenses"
  | "revenue"
  | "projects"
  | "crm"
  | "documents"
  | "reports"
  | "industry";

export interface Business {
  id: string;
  businessName: string;
  ownerId: string;
  industry: Industry;
  customIndustry?: string;
  currency: string;
  timezone: string;
  enabledModules: BusinessModule[];
  createdAt?: unknown;
}

export interface BusinessMember {
  uid: string;
  role: UserRole;
  employeeId?: string;
  status: "active" | "inactive";
}

export interface CreateBusinessInput {
  businessName: string;
  industry: Industry;
  customIndustry?: string;
  currency: string;
}
