import { UserRole } from "./authentication";

export type Permission =
  | "view_own_lots"
  | "view_authorized_lots"
  | "edit_farmer_inventory"
  | "view_farmer_debts"
  | "change_storage_tariffs"
  | "generate_passport"
  | "view_public_passport"
  | "delete_farmer_account"
  | "assign_organization_roles"
  | "view_security_dashboard";

export const ROLE_PERMISSION_MATRIX: Record<UserRole, Set<Permission>> = {
  platform_admin: new Set<Permission>([
    "view_public_passport",
    "view_security_dashboard",
    "assign_organization_roles"
  ]),
  fpo_admin: new Set<Permission>([
    "view_authorized_lots",
    "edit_farmer_inventory",
    "view_farmer_debts",
    "change_storage_tariffs",
    "generate_passport",
    "view_public_passport",
    "assign_organization_roles"
  ]),
  cold_storage_operator: new Set<Permission>([
    "view_authorized_lots",
    "edit_farmer_inventory",
    "view_farmer_debts",
    "change_storage_tariffs",
    "generate_passport",
    "view_public_passport"
  ]),
  farmer: new Set<Permission>([
    "view_own_lots",
    "edit_farmer_inventory",
    "view_farmer_debts",
    "generate_passport",
    "view_public_passport",
    "delete_farmer_account"
  ]),
  public_buyer: new Set<Permission>(["view_public_passport"])
};
