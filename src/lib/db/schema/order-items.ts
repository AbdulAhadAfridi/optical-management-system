import { pgTable, serial, varchar, integer, numeric, text, timestamp, boolean, json, check } from 'drizzle-orm/pg-core';
import { orders } from './orders';
import { frames } from './frames';
import { lenses } from './lenses';
import { contactLenses } from './contact-lenses';
import { sql } from 'drizzle-orm';

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  itemType: varchar('item_type', { length: 30 }).notNull(),
  frameId: integer('frame_id').references(() => frames.id, { onDelete: 'set null' }),
  lensId: integer('lens_id').references(() => lenses.id, { onDelete: 'set null' }),
  contactLensId: integer('contact_lens_id').references(() => contactLenses.id, { onDelete: 'set null' }),
  brand: varchar('brand', { length: 255 }),
  model: varchar('model', { length: 255 }),
  itemTypeDetail: varchar('item_type_detail', { length: 100 }),
  color: varchar('color', { length: 100 }),
  material: varchar('material', { length: 100 }),
  size: varchar('size', { length: 50 }),
  lensIndex: varchar('lens_index', { length: 10 }),
  lensSign: varchar('lens_sign', { length: 5 }),
  features: json('features').$type<string[]>().default([]),
  power: varchar('power', { length: 50 }),
  isClear: boolean('is_clear').default(false),
  price: numeric('price', { precision: 10, scale: 2 }).default('0'),
  discount: numeric('discount', { precision: 10, scale: 2 }).default('0'),
  quantity: varchar('quantity', { length: 50 }).default('1'),
  notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ([
  check('chk_item_type_frame', sql`${table.itemType} != 'frame' OR (${table.frameId} IS NOT NULL AND ${table.lensId} IS NULL AND ${table.contactLensId} IS NULL) OR (${table.frameId} IS NULL AND ${table.lensId} IS NULL AND ${table.contactLensId} IS NULL)`),
  check('chk_item_type_lens', sql`${table.itemType} != 'lens' OR (${table.lensId} IS NOT NULL AND ${table.frameId} IS NULL AND ${table.contactLensId} IS NULL) OR (${table.frameId} IS NULL AND ${table.lensId} IS NULL AND ${table.contactLensId} IS NULL)`),
  check('chk_item_type_contact', sql`${table.itemType} NOT IN ('contact_lens','cosmetic_lens') OR (${table.contactLensId} IS NOT NULL AND ${table.frameId} IS NULL AND ${table.lensId} IS NULL) OR (${table.frameId} IS NULL AND ${table.lensId} IS NULL AND ${table.contactLensId} IS NULL)`),
]));
