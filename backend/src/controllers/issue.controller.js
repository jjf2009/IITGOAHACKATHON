import { eq, and, or, desc, sql } from 'drizzle-orm';
import db from '../db/index.js';
import { issues, issueStatusHistory, issueComments, issueReactions, users } from '../db/schema/index.js';

// @desc    Create new issue
// @route   POST /api/issues
// @access  Private
export const createIssue = async (req, res) => {
    try {
        const { title, description, category, priority, visibility, location } = req.body;

        const hostelInfo = req.user.hostelInfo || {};

        const [issue] = await db.insert(issues).values({
            reportedBy: req.user.id,
            title,
            description,
            category,
            priority: priority || 'medium',
            visibility: visibility || 'public',
            location: location || '',
            hostel: hostelInfo.hostelName || 'Unknown',
            block: hostelInfo.blockWing || '',
            room: hostelInfo.roomNumber || '',
            media: req.body.media || []
        }).returning();

        // Add initial status history
        await db.insert(issueStatusHistory).values({
            issueId: issue.id,
            status: 'reported',
            changedBy: req.user.id,
            remarks: 'Issue reported'
        });

        // Emit real-time event
        const io = req.app.get('io');
        if (io) {
            io.to(issue.hostel).emit('new-issue', issue);
        }

        res.status(201).json({
            success: true,
            issue: {
                ...issue,
                reportedBy: { _id: req.user.id, name: req.user.name, email: req.user.email }
            }
        });
    } catch (error) {
        console.error('CreateIssue error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Get all issues with filters
// @route   GET /api/issues
// @access  Private
export const getIssues = async (req, res) => {
    try {
        const { status, category, hostel, priority, myIssues } = req.query;

        let conditions = [];

        // Role-based filtering
        if (req.user.role === 'student') {
            if (myIssues === 'true') {
                conditions.push(eq(issues.reportedBy, req.user.id));
            } else {
                conditions.push(or(
                    eq(issues.visibility, 'public'),
                    eq(issues.reportedBy, req.user.id)
                ));
            }
        }

        if (status) conditions.push(eq(issues.status, status));
        if (category) conditions.push(eq(issues.category, category));
        if (hostel) conditions.push(eq(issues.hostel, hostel));
        if (priority) conditions.push(eq(issues.priority, priority));

        const issuesList = await db.select({
            id: issues.id,
            title: issues.title,
            description: issues.description,
            category: issues.category,
            priority: issues.priority,
            status: issues.status,
            visibility: issues.visibility,
            hostel: issues.hostel,
            block: issues.block,
            room: issues.room,
            location: issues.location,
            media: issues.media,
            createdAt: issues.createdAt,
            resolvedAt: issues.resolvedAt,
            reportedById: issues.reportedBy,
            assignedToId: issues.assignedTo
        })
            .from(issues)
            .where(conditions.length > 0 ? and(...conditions) : undefined)
            .orderBy(desc(issues.createdAt));

        // Get user info for each issue
        const issuesWithUsers = await Promise.all(issuesList.map(async (issue) => {
            const [reporter] = await db.select({ id: users.id, name: users.name, email: users.email })
                .from(users).where(eq(users.id, issue.reportedById));

            let assignee = null;
            if (issue.assignedToId) {
                const [a] = await db.select({ id: users.id, name: users.name, email: users.email })
                    .from(users).where(eq(users.id, issue.assignedToId));
                assignee = a;
            }

            // Get comments count
            const comments = await db.select({ id: issueComments.id })
                .from(issueComments).where(eq(issueComments.issueId, issue.id));

            // Get reactions count
            const reactions = await db.select({ id: issueReactions.id })
                .from(issueReactions).where(eq(issueReactions.issueId, issue.id));

            return {
                _id: issue.id,
                ...issue,
                reportedBy: reporter ? { _id: reporter.id, name: reporter.name, email: reporter.email } : null,
                assignedTo: assignee ? { _id: assignee.id, name: assignee.name, email: assignee.email } : null,
                comments: comments,
                reactions: reactions
            };
        }));

        res.json({ success: true, count: issuesWithUsers.length, issues: issuesWithUsers });
    } catch (error) {
        console.error('GetIssues error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Get single issue by ID
// @route   GET /api/issues/:id
// @access  Private
export const getIssue = async (req, res) => {
    try {
        const [issue] = await db.select().from(issues).where(eq(issues.id, req.params.id));

        if (!issue) {
            return res.status(404).json({ success: false, message: 'Issue not found' });
        }

        // Get related data
        const [reporter] = await db.select({ id: users.id, name: users.name, email: users.email, phone: users.phone })
            .from(users).where(eq(users.id, issue.reportedBy));

        let assignee = null;
        if (issue.assignedTo) {
            const [a] = await db.select({ id: users.id, name: users.name, email: users.email, phone: users.phone })
                .from(users).where(eq(users.id, issue.assignedTo));
            assignee = a;
        }

        const comments = await db.select({
            id: issueComments.id,
            text: issueComments.text,
            timestamp: issueComments.timestamp,
            userId: issueComments.userId
        }).from(issueComments).where(eq(issueComments.issueId, issue.id));

        const commentsWithUsers = await Promise.all(comments.map(async (c) => {
            const [user] = await db.select({ name: users.name }).from(users).where(eq(users.id, c.userId));
            return { ...c, user: { name: user?.name } };
        }));

        const statusHistory = await db.select().from(issueStatusHistory).where(eq(issueStatusHistory.issueId, issue.id));
        const reactions = await db.select().from(issueReactions).where(eq(issueReactions.issueId, issue.id));

        res.json({
            success: true,
            issue: {
                _id: issue.id,
                ...issue,
                reportedBy: reporter,
                assignedTo: assignee,
                comments: commentsWithUsers,
                statusHistory,
                reactions
            }
        });
    } catch (error) {
        console.error('GetIssue error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Update issue status
// @route   PUT /api/issues/:id/status
// @access  Private
export const updateIssueStatus = async (req, res) => {
    try {
        const { status, remarks } = req.body;
        const [issue] = await db.select().from(issues).where(eq(issues.id, req.params.id));

        if (!issue) {
            return res.status(404).json({ success: false, message: 'Issue not found' });
        }

        if (req.user.role === 'student' && issue.reportedBy !== req.user.id) {
            return res.status(403).json({ success: false, message: 'Not authorized' });
        }

        const updateData = { status };
        if (status === 'resolved' || status === 'closed') {
            updateData.resolvedAt = new Date();
        }

        const [updatedIssue] = await db.update(issues)
            .set(updateData)
            .where(eq(issues.id, req.params.id))
            .returning();

        await db.insert(issueStatusHistory).values({
            issueId: issue.id,
            status,
            changedBy: req.user.id,
            remarks: remarks || ''
        });

        const io = req.app.get('io');
        if (io) {
            io.to(updatedIssue.hostel).emit('issue-updated', updatedIssue);
        }

        res.json({ success: true, issue: { _id: updatedIssue.id, ...updatedIssue } });
    } catch (error) {
        console.error('UpdateIssueStatus error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Assign issue to caretaker
// @route   PUT /api/issues/:id/assign
// @access  Private (management, caretaker)
export const assignIssue = async (req, res) => {
    try {
        const { caretakerId } = req.body;

        const [issue] = await db.update(issues)
            .set({ assignedTo: caretakerId, status: 'assigned' })
            .where(eq(issues.id, req.params.id))
            .returning();

        if (!issue) {
            return res.status(404).json({ success: false, message: 'Issue not found' });
        }

        await db.insert(issueStatusHistory).values({
            issueId: issue.id,
            status: 'assigned',
            changedBy: req.user.id,
            remarks: 'Assigned to caretaker'
        });

        const io = req.app.get('io');
        if (io) {
            io.to(issue.hostel).emit('issue-updated', issue);
        }

        res.json({ success: true, issue: { _id: issue.id, ...issue } });
    } catch (error) {
        console.error('AssignIssue error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Add comment to issue
// @route   POST /api/issues/:id/comment
// @access  Private
export const addComment = async (req, res) => {
    try {
        const { text } = req.body;

        if (!text || !text.trim()) {
            return res.status(400).json({ success: false, message: 'Comment text is required' });
        }

        const [issue] = await db.select().from(issues).where(eq(issues.id, req.params.id));
        if (!issue) {
            return res.status(404).json({ success: false, message: 'Issue not found' });
        }

        await db.insert(issueComments).values({
            issueId: issue.id,
            userId: req.user.id,
            text: text.trim()
        });

        res.json({ success: true, message: 'Comment added' });
    } catch (error) {
        console.error('AddComment error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Add reaction to issue
// @route   POST /api/issues/:id/reaction
// @access  Private
export const addReaction = async (req, res) => {
    try {
        const { type } = req.body;

        if (!['upvote', 'same-issue', 'urgent'].includes(type)) {
            return res.status(400).json({ success: false, message: 'Invalid reaction type' });
        }

        const [issue] = await db.select().from(issues).where(eq(issues.id, req.params.id));
        if (!issue) {
            return res.status(404).json({ success: false, message: 'Issue not found' });
        }

        // Check existing reaction
        const [existing] = await db.select()
            .from(issueReactions)
            .where(and(
                eq(issueReactions.issueId, issue.id),
                eq(issueReactions.userId, req.user.id)
            ));

        if (existing) {
            if (existing.type === type) {
                await db.delete(issueReactions).where(eq(issueReactions.id, existing.id));
            } else {
                await db.update(issueReactions).set({ type }).where(eq(issueReactions.id, existing.id));
            }
        } else {
            await db.insert(issueReactions).values({
                issueId: issue.id,
                userId: req.user.id,
                type
            });
        }

        res.json({ success: true, message: 'Reaction updated' });
    } catch (error) {
        console.error('AddReaction error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Merge duplicate issues
// @route   POST /api/issues/:id/merge
// @access  Private (management)
export const mergeDuplicates = async (req, res) => {
    try {
        const { duplicateIds } = req.body;
        const [mainIssue] = await db.select().from(issues).where(eq(issues.id, req.params.id));

        if (!mainIssue) {
            return res.status(404).json({ success: false, message: 'Main issue not found' });
        }

        if (!duplicateIds || !Array.isArray(duplicateIds) || duplicateIds.length === 0) {
            return res.status(400).json({ success: false, message: 'Please provide duplicate issue IDs' });
        }

        // Update duplicate issues
        for (const dupId of duplicateIds) {
            await db.update(issues).set({ duplicateOf: mainIssue.id, status: 'closed' }).where(eq(issues.id, dupId));
            await db.insert(issueStatusHistory).values({
                issueId: dupId,
                status: 'closed',
                changedBy: req.user.id,
                remarks: `Merged into issue ${mainIssue.id}`
            });
        }

        // Update main issue
        const currentMerged = mainIssue.mergedIssues || [];
        await db.update(issues)
            .set({ mergedIssues: [...currentMerged, ...duplicateIds] })
            .where(eq(issues.id, mainIssue.id));

        res.json({ success: true, message: 'Issues merged successfully' });
    } catch (error) {
        console.error('MergeDuplicates error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Delete issue
// @route   DELETE /api/issues/:id
// @access  Private
export const deleteIssue = async (req, res) => {
    try {
        const [issue] = await db.select().from(issues).where(eq(issues.id, req.params.id));

        if (!issue) {
            return res.status(404).json({ success: false, message: 'Issue not found' });
        }

        if (req.user.role !== 'management' && issue.reportedBy !== req.user.id) {
            return res.status(403).json({ success: false, message: 'Not authorized to delete this issue' });
        }

        // Delete related records
        await db.delete(issueComments).where(eq(issueComments.issueId, issue.id));
        await db.delete(issueReactions).where(eq(issueReactions.issueId, issue.id));
        await db.delete(issueStatusHistory).where(eq(issueStatusHistory.issueId, issue.id));
        await db.delete(issues).where(eq(issues.id, issue.id));

        res.json({ success: true, message: 'Issue deleted successfully' });
    } catch (error) {
        console.error('DeleteIssue error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};
