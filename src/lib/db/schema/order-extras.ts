import { pgTable, serial, varchar, integer, numeric, text, timestamp } from 'drizzle-orm/pg-core';
import { orders } from './orders';

export const orderExtras = pgTable('order_extras', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 255 }).notNull(),
  quantity: integer('quantity').default(1),
  price: numeric('price', { precision: 10, scale: 2 }).default('0'),
  discount: numeric('discount', { precision: 10, scale: 2 }).default('0'),
  notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
