import { relations } from "drizzle-orm";
import { users } from "./schema/users";
import { customers } from "./schema/customers";
import { familyMembers } from "./schema/family-members";
import { prescriptions } from "./schema/prescriptions";
import { frames } from "./schema/frames";
import { lenses } from "./schema/lenses";
import { contactLenses } from "./schema/contact-lenses";
import { orders } from "./schema/orders";
import { payments } from "./schema/payments";
import { activityLogs } from "./schema/activity-logs";
import { orderItems } from "./schema/order-items";
import { orderPrescriptions } from "./schema/order-prescriptions";
import { orderExtras } from "./schema/order-extras";
import { pinnedOrders } from "./schema/pinned-orders";
import { financialCycles } from "./schema/financial-cycles";

// Users relations
export const usersRelations = relations(users, ({ many }) => ({
  customers: many(customers),
  prescriptions: many(prescriptions),
  orders: many(orders),
  payments: many(payments),
  activityLogs: many(activityLogs),
}));

// Customers relations
export const customersRelations = relations(customers, ({ one, many }) => ({
  createdByUser: one(users, {
    fields: [customers.createdBy],
    references: [users.id],
  }),
  familyMembers: many(familyMembers),
  prescriptions: many(prescriptions),
  orders: many(orders),
  payments: many(payments),
}));

// Family Members relations
export const familyMembersRelations = relations(familyMembers, ({ one, many }) => ({
  customer: one(customers, {
    fields: [familyMembers.customerId],
    references: [customers.id],
  }),
  prescriptions: many(prescriptions),
  orders: many(orders),
}));

// Prescriptions relations
export const prescriptionsRelations = relations(prescriptions, ({ one }) => ({
  customer: one(customers, {
    fields: [prescriptions.customerId],
    references: [customers.id],
  }),
  familyMember: one(familyMembers, {
    fields: [prescriptions.familyMemberId],
    references: [familyMembers.id],
  }),
  createdByUser: one(users, {
    fields: [prescriptions.createdBy],
    references: [users.id],
  }),
}));

// Orders relations
export const ordersRelations = relations(orders, ({ one, many }) => ({
  customer: one(customers, {
    fields: [orders.customerId],
    references: [customers.id],
  }),
  familyMember: one(familyMembers, {
    fields: [orders.familyMemberId],
    references: [familyMembers.id],
  }),
  prescription: one(prescriptions, {
    fields: [orders.prescriptionId],
    references: [prescriptions.id],
  }),
  createdByUser: one(users, {
    fields: [orders.createdBy],
    references: [users.id],
  }),
  payments: many(payments),
  orderItems: many(orderItems),
  orderPrescriptions: many(orderPrescriptions),
  orderExtras: many(orderExtras),
  pinnedOrders: many(pinnedOrders),
}));

// Payments relations
export const paymentsRelations = relations(payments, ({ one }) => ({
  customer: one(customers, {
    fields: [payments.customerId],
    references: [customers.id],
  }),
  order: one(orders, {
    fields: [payments.orderId],
    references: [orders.id],
  }),
  recordedByUser: one(users, {
    fields: [payments.recordedBy],
    references: [users.id],
  }),
}));

// Activity Logs relations
export const activityLogsRelations = relations(activityLogs, ({ one }) => ({
  user: one(users, {
    fields: [activityLogs.userId],
    references: [users.id],
  }),
}));

// Order Items relations
export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  frame: one(frames, {
    fields: [orderItems.frameId],
    references: [frames.id],
  }),
  lens: one(lenses, {
    fields: [orderItems.lensId],
    references: [lenses.id],
  }),
  contactLens: one(contactLenses, {
    fields: [orderItems.contactLensId],
    references: [contactLenses.id],
  }),
}));

// Order Prescriptions relations
export const orderPrescriptionsRelations = relations(orderPrescriptions, ({ one }) => ({
  order: one(orders, {
    fields: [orderPrescriptions.orderId],
    references: [orders.id],
  }),
  prescription: one(prescriptions, {
    fields: [orderPrescriptions.prescriptionId],
    references: [prescriptions.id],
  }),
}));

// Order Extras relations
export const orderExtrasRelations = relations(orderExtras, ({ one }) => ({
  order: one(orders, {
    fields: [orderExtras.orderId],
    references: [orders.id],
  }),
}));

// Pinned Orders relations
export const pinnedOrdersRelations = relations(pinnedOrders, ({ one }) => ({
  order: one(orders, {
    fields: [pinnedOrders.orderId],
    references: [orders.id],
  }),
  user: one(users, {
    fields: [pinnedOrders.userId],
    references: [users.id],
  }),
}));

// Financial Cycles relations
export const financialCyclesRelations = relations(financialCycles, ({ one }) => ({
  startedByUser: one(users, {
    fields: [financialCycles.startedBy],
    references: [users.id],
  }),
}));
