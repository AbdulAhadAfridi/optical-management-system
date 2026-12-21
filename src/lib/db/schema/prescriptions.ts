import {
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
  integer,
  date,
} from "drizzle-orm/pg-core";
import { customers } from "./customers";
import { familyMembers } from "./family-members";
import { users } from "./users";

export const prescriptions = pgTable("prescriptions", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "cascade" }),
  familyMemberId: integer("family_member_id").references(
    () => familyMembers.id,
    { onDelete: "set null" }
  ),
  personName: varchar('person_name', { length: 255 }),
  source: varchar("source", { length: 50 }).notNull().default("Optical Management System"),
  otherSourceName: varchar("other_source_name", { length: 255 }),

  // OD (Right Eye)
  odSph: varchar("od_sph", { length: 20 }),
  odCyl: varchar("od_cyl", { length: 20 }),
  odAxis: varchar("od_axis", { length: 20 }),
  odVa: varchar("od_va", { length: 20 }),
  odAdd: varchar("od_add", { length: 20 }),

  // OS (Left Eye)
  osSph: varchar("os_sph", { length: 20 }),
  osCyl: varchar("os_cyl", { length: 20 }),
  osAxis: varchar("os_axis", { length: 20 }),
  osVa: varchar("os_va", { length: 20 }),
  osAdd: varchar("os_add", { length: 20 }),

  // Additional
  pd: varchar("pd", { length: 20 }),
  nearPd: varchar("near_pd", { length: 20 }),
  prism: varchar("prism", { length: 50 }),
  remarks: text("remarks"),
  prescriptionDate: date("prescription_date"),

  createdBy: integer("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
