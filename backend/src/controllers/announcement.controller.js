import { eq, and, or, desc, sql } from 'drizzle-orm';
import db from '../db/index.js';
import { announcements, announcementComments, users } from '../db/schema/index.js';

// @desc    Create announcement
// @route   POST /api/announcements
// @access  Private (management)
export const createAnnouncement = async (req, res) => {
    try {
        const { title, content, category, targetAudience, priority, startDate, endDate, attachments } = req.body;

        const [announcement] = await db.insert(announcements).values({
            title,
            content,
            category: category || 'general',
            targetHostels: targetAudience?.hostels || [],
            targetBlocks: targetAudience?.blocks || [],
            targetRoles: targetAudience?.roles || ['student', 'caretaker', 'management'],
            priority: priority || 'medium',
            startDate: startDate ? new Date(startDate) : null,
            endDate: endDate ? new Date(endDate) : null,
            attachments: attachments || [],
            createdBy: req.user.id
        }).returning();

        const io = req.app.get('io');
        if (io) {
            const targetHostels = announcement.targetHostels;
            if (targetHostels && targetHostels.length > 0) {
                targetHostels.forEach(hostel => {
                    io.to(hostel).emit('new-announcement', announcement);
                });
            } else {
                io.emit('new-announcement', announcement);
            }
        }

        res.status(201).json({
            success: true,
            announcement: {
                ...announcement,
                createdBy: { name: req.user.name, role: req.user.role }
            }
        });
    } catch (error) {
        console.error('CreateAnnouncement error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Get announcements for current user
// @route   GET /api/announcements
// @access  Private
export const getAnnouncements = async (req, res) => {
    try {
        const userHostel = req.user.hostelInfo?.hostelName || '';
        const userRole = req.user.role;

        // Get all active announcements
        const announcementsList = await db.select()
            .from(announcements)
            .where(eq(announcements.isActive, true))
            .orderBy(desc(announcements.createdAt));

        // Filter by target audience
        const filtered = announcementsList.filter(a => {
            const targetHostels = a.targetHostels || [];
            const targetRoles = a.targetRoles || ['student', 'caretaker', 'management'];

            const hostelMatch = targetHostels.length === 0 || targetHostels.includes(userHostel);
            const roleMatch = targetRoles.includes(userRole);

            return hostelMatch && roleMatch;
        });

        // Add creator info
        const withCreators = await Promise.all(filtered.map(async (a) => {
            const [creator] = await db.select({ name: users.name, role: users.role })
                .from(users).where(eq(users.id, a.createdBy));

            const comments = await db.select({
                id: announcementComments.id,
                text: announcementComments.text,
                timestamp: announcementComments.timestamp,
                userId: announcementComments.userId
            }).from(announcementComments).where(eq(announcementComments.announcementId, a.id));

            const commentsWithUsers = await Promise.all(comments.map(async (c) => {
                const [user] = await db.select({ name: users.name }).from(users).where(eq(users.id, c.userId));
                return { _id: c.id, text: c.text, timestamp: c.timestamp, user: { name: user?.name } };
            }));

            return {
                _id: a.id,
                ...a,
                createdBy: creator,
                comments: commentsWithUsers
            };
        }));

        res.json({ success: true, count: withCreators.length, announcements: withCreators });
    } catch (error) {
        console.error('GetAnnouncements error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Get single announcement
// @route   GET /api/announcements/:id
// @access  Private
export const getAnnouncement = async (req, res) => {
    try {
        const [announcement] = await db.select().from(announcements).where(eq(announcements.id, req.params.id));

        if (!announcement) {
            return res.status(404).json({ success: false, message: 'Announcement not found' });
        }

        const [creator] = await db.select({ name: users.name, role: users.role })
            .from(users).where(eq(users.id, announcement.createdBy));

        res.json({ success: true, announcement: { _id: announcement.id, ...announcement, createdBy: creator } });
    } catch (error) {
        console.error('GetAnnouncement error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Add comment to announcement
// @route   POST /api/announcements/:id/comment
// @access  Private
export const addComment = async (req, res) => {
    try {
        const { text } = req.body;

        if (!text || !text.trim()) {
            return res.status(400).json({ success: false, message: 'Comment text is required' });
        }

        const [announcement] = await db.select().from(announcements).where(eq(announcements.id, req.params.id));
        if (!announcement) {
            return res.status(404).json({ success: false, message: 'Announcement not found' });
        }

        await db.insert(announcementComments).values({
            announcementId: announcement.id,
            userId: req.user.id,
            text: text.trim()
        });

        res.json({ success: true, message: 'Comment added' });
    } catch (error) {
        console.error('AddComment error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Update announcement
// @route   PUT /api/announcements/:id
// @access  Private (management)
export const updateAnnouncement = async (req, res) => {
    try {
        const { title, content, category, targetAudience, priority, isActive } = req.body;

        const updateData = {};
        if (title) updateData.title = title;
        if (content) updateData.content = content;
        if (category) updateData.category = category;
        if (targetAudience) {
            updateData.targetHostels = targetAudience.hostels;
            updateData.targetBlocks = targetAudience.blocks;
            updateData.targetRoles = targetAudience.roles;
        }
        if (priority) updateData.priority = priority;
        if (typeof isActive === 'boolean') updateData.isActive = isActive;

        const [announcement] = await db.update(announcements)
            .set(updateData)
            .where(eq(announcements.id, req.params.id))
            .returning();

        if (!announcement) {
            return res.status(404).json({ success: false, message: 'Announcement not found' });
        }

        res.json({ success: true, announcement: { _id: announcement.id, ...announcement } });
    } catch (error) {
        console.error('UpdateAnnouncement error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Delete announcement
// @route   DELETE /api/announcements/:id
// @access  Private (management)
export const deleteAnnouncement = async (req, res) => {
    try {
        await db.delete(announcementComments).where(eq(announcementComments.announcementId, req.params.id));
        const result = await db.delete(announcements).where(eq(announcements.id, req.params.id)).returning();

        if (result.length === 0) {
            return res.status(404).json({ success: false, message: 'Announcement not found' });
        }

        res.json({ success: true, message: 'Announcement deleted successfully' });
    } catch (error) {
        console.error('DeleteAnnouncement error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};
