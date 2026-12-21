import { pgTable, serial, integer, timestamp, unique } from 'drizzle-orm/pg-core';
import { orders } from './orders';
import { users } from './users';

export const pinnedOrders = pgTable('pinned_orders', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  userId: integer('user_id').notNull().references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ([
  unique().on(table.orderId, table.userId),
]));
