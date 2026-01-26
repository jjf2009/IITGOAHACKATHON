import { pgTable, uuid, text, timestamp, boolean, pgEnum, jsonb } from 'drizzle-orm/pg-core';
import { users } from './users';

// Enums
export const announcementCategoryEnum = pgEnum('announcement_category', ['cleaning', 'maintenance', 'pest-control', 'electricity', 'water', 'general']);
export const announcementPriorityEnum = pgEnum('announcement_priority', ['low', 'medium', 'high']);

// Announcements table
export const announcements = pgTable('announcements', {
    id: uuid('id').primaryKey().defaultRandom(),
    title: text('title').notNull(),
    content: text('content').notNull(),
    category: announcementCategoryEnum('category').notNull().default('general'),
    targetHostels: jsonb('target_hostels').$type<string[]>().default([]),
    targetBlocks: jsonb('target_blocks').$type<string[]>().default([]),
    targetRoles: jsonb('target_roles').$type<string[]>().default(['student', 'caretaker', 'management']),
    priority: announcementPriorityEnum('priority').notNull().default('medium'),
    startDate: timestamp('start_date'),
    endDate: timestamp('end_date'),
    createdBy: uuid('created_by').references(() => users.id).notNull(),
    attachments: jsonb('attachments').$type<string[]>().default([]),
    isActive: boolean('is_active').default(true),
    createdAt: timestamp('created_at').defaultNow()
});

// Announcement comments
export const announcementComments = pgTable('announcement_comments', {
    id: uuid('id').primaryKey().defaultRandom(),
    announcementId: uuid('announcement_id').references(() => announcements.id).notNull(),
    userId: uuid('user_id').references(() => users.id).notNull(),
    text: text('text').notNull(),
    timestamp: timestamp('timestamp').defaultNow()
});

export type Announcement = typeof announcements.$inferSelect;
export type NewAnnouncement = typeof announcements.$inferInsert;
