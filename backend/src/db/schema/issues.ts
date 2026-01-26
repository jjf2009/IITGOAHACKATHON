import { pgTable, uuid, text, timestamp, pgEnum, jsonb } from 'drizzle-orm/pg-core';
import { users } from './users';

// Enums
export const issueCategoryEnum = pgEnum('issue_category', ['plumbing', 'electrical', 'cleanliness', 'internet', 'furniture', 'security', 'other']);
export const issuePriorityEnum = pgEnum('issue_priority', ['low', 'medium', 'high', 'emergency']);
export const issueStatusEnum = pgEnum('issue_status', ['reported', 'assigned', 'in-progress', 'resolved', 'closed']);
export const issueVisibilityEnum = pgEnum('issue_visibility', ['public', 'private']);

// Issues table
export const issues = pgTable('issues', {
    id: uuid('id').primaryKey().defaultRandom(),
    reportedBy: uuid('reported_by').references(() => users.id).notNull(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    category: issueCategoryEnum('category').notNull(),
    priority: issuePriorityEnum('priority').notNull().default('medium'),
    status: issueStatusEnum('status').notNull().default('reported'),
    visibility: issueVisibilityEnum('visibility').notNull().default('public'),
    hostel: text('hostel').notNull(),
    block: text('block').default(''),
    room: text('room').default(''),
    location: text('location').default(''),
    media: jsonb('media').$type<string[]>().default([]),
    assignedTo: uuid('assigned_to').references(() => users.id),
    duplicateOf: uuid('duplicate_of'),
    mergedIssues: jsonb('merged_issues').$type<string[]>().default([]),
    createdAt: timestamp('created_at').defaultNow(),
    resolvedAt: timestamp('resolved_at')
});

// Issue status history
export const issueStatusHistory = pgTable('issue_status_history', {
    id: uuid('id').primaryKey().defaultRandom(),
    issueId: uuid('issue_id').references(() => issues.id).notNull(),
    status: text('status').notNull(),
    changedBy: uuid('changed_by').references(() => users.id).notNull(),
    remarks: text('remarks').default(''),
    timestamp: timestamp('timestamp').defaultNow()
});

// Issue comments
export const issueComments = pgTable('issue_comments', {
    id: uuid('id').primaryKey().defaultRandom(),
    issueId: uuid('issue_id').references(() => issues.id).notNull(),
    userId: uuid('user_id').references(() => users.id).notNull(),
    text: text('text').notNull(),
    timestamp: timestamp('timestamp').defaultNow()
});

// Issue reactions
export const reactionTypeEnum = pgEnum('reaction_type', ['upvote', 'same-issue', 'urgent']);

export const issueReactions = pgTable('issue_reactions', {
    id: uuid('id').primaryKey().defaultRandom(),
    issueId: uuid('issue_id').references(() => issues.id).notNull(),
    userId: uuid('user_id').references(() => users.id).notNull(),
    type: reactionTypeEnum('type').notNull()
});

export type Issue = typeof issues.$inferSelect;
export type NewIssue = typeof issues.$inferInsert;
