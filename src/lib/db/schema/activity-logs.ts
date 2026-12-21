import {
  pgTable,
  serial,
  timestamp,
  varchar,
  integer,
  json,
} from "drizzle-orm/pg-core";
import { users } from "./users";

export const activityLogs = pgTable("activity_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id),
  action: varchar("action", { length: 255 }).notNull(),
  entityType: varchar("entity_type", { length: 50 }),
  entityId: integer("entity_id"),
  details: json("details"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
