import { pgTable, serial, varchar, integer, text, timestamp, date } from 'drizzle-orm/pg-core';
import { orders } from './orders';
import { prescriptions } from './prescriptions';

export const orderPrescriptions = pgTable('order_prescriptions', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  prescriptionId: integer('prescription_id').references(() => prescriptions.id, { onDelete: 'set null' }),
  personName: varchar('person_name', { length: 255 }).notNull(),
  source: varchar('source', { length: 255 }),
  prescriptionDate: date('prescription_date'),
  odSph: varchar('od_sph', { length: 20 }),
  odCyl: varchar('od_cyl', { length: 20 }),
  odAxis: varchar('od_axis', { length: 20 }),
  odVa: varchar('od_va', { length: 20 }),
  odAdd: varchar('od_add', { length: 20 }),
  osSph: varchar('os_sph', { length: 20 }),
  osCyl: varchar('os_cyl', { length: 20 }),
  osAxis: varchar('os_axis', { length: 20 }),
  osVa: varchar('os_va', { length: 20 }),
  osAdd: varchar('os_add', { length: 20 }),
  pd: varchar('pd', { length: 20 }),
  nearPd: varchar('near_pd', { length: 20 }),
  prism: varchar('prism', { length: 50 }),
  remarks: text('remarks'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
