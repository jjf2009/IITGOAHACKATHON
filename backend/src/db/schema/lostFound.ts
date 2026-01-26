import { pgTable, uuid, text, timestamp, pgEnum, jsonb } from 'drizzle-orm/pg-core';
import { users } from './users';

// Enums
export const lostFoundTypeEnum = pgEnum('lost_found_type', ['lost', 'found']);
export const lostFoundCategoryEnum = pgEnum('lost_found_category', ['electronics', 'documents', 'keys', 'clothing', 'accessories', 'books', 'other']);
export const lostFoundStatusEnum = pgEnum('lost_found_status', ['active', 'claimed', 'returned', 'expired']);
export const claimStatusEnum = pgEnum('claim_status', ['pending', 'approved', 'rejected']);

// Lost & Found table
export const lostFound = pgTable('lost_found', {
    id: uuid('id').primaryKey().defaultRandom(),
    reportedBy: uuid('reported_by').references(() => users.id).notNull(),
    type: lostFoundTypeEnum('type').notNull(),
    itemName: text('item_name').notNull(),
    description: text('description').default(''),
    category: lostFoundCategoryEnum('category').default('other'),
    location: text('location').notNull(),
    hostel: text('hostel').default(''),
    dateReported: timestamp('date_reported').defaultNow(),
    dateLostFound: timestamp('date_lost_found'),
    images: jsonb('images').$type<string[]>().default([]),
    status: lostFoundStatusEnum('status').default('active'),
    resolvedBy: uuid('resolved_by').references(() => users.id),
    resolvedAt: timestamp('resolved_at')
});

// Claim requests
export const claimRequests = pgTable('claim_requests', {
    id: uuid('id').primaryKey().defaultRandom(),
    lostFoundId: uuid('lost_found_id').references(() => lostFound.id).notNull(),
    userId: uuid('user_id').references(() => users.id).notNull(),
    message: text('message').default(''),
    status: claimStatusEnum('status').default('pending'),
    timestamp: timestamp('timestamp').defaultNow()
});

export type LostFound = typeof lostFound.$inferSelect;
export type NewLostFound = typeof lostFound.$inferInsert;
