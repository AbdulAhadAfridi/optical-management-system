import { pgTable, serial, integer, text, timestamp, varchar } from 'drizzle-orm/pg-core';
import { users } from './users';

export const financialCycles = pgTable('financial_cycles', {
  id: serial('id').primaryKey(),
  cycleType: varchar('cycle_type', { length: 20 }).notNull().default('daily'),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  startedBy: integer('started_by').notNull().references(() => users.id),
  notes: text('notes'),
});
