import { eq, and, ne, desc } from 'drizzle-orm';
import db from '../db/index.js';
import { lostFound, claimRequests, users } from '../db/schema/index.js';

// @desc    Report lost/found item
// @route   POST /api/lost-found
// @access  Private
export const createReport = async (req, res) => {
    try {
        const { type, itemName, description, category, location, dateLostFound, images } = req.body;

        const [report] = await db.insert(lostFound).values({
            reportedBy: req.user.id,
            type,
            itemName,
            description: description || '',
            category: category || 'other',
            location,
            hostel: req.user.hostelInfo?.hostelName || '',
            dateLostFound: dateLostFound ? new Date(dateLostFound) : new Date(),
            images: images || []
        }).returning();

        res.status(201).json({
            success: true,
            report: {
                ...report,
                reportedBy: { name: req.user.name, email: req.user.email, phone: req.user.phone }
            }
        });
    } catch (error) {
        console.error('CreateReport error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Get all lost/found items
// @route   GET /api/lost-found
// @access  Private
export const getReports = async (req, res) => {
    try {
        const { type, status, category, myReports } = req.query;

        let conditions = [ne(lostFound.status, 'expired')];

        if (type) conditions.push(eq(lostFound.type, type));
        if (status) conditions.push(eq(lostFound.status, status));
        if (category) conditions.push(eq(lostFound.category, category));
        if (myReports === 'true') conditions.push(eq(lostFound.reportedBy, req.user.id));

        const reports = await db.select()
            .from(lostFound)
            .where(and(...conditions))
            .orderBy(desc(lostFound.dateReported));

        const reportsWithUsers = await Promise.all(reports.map(async (r) => {
            const [reporter] = await db.select({
                id: users.id, name: users.name, email: users.email, phone: users.phone,
                hostelName: users.hostelName, blockWing: users.blockWing, roomNumber: users.roomNumber
            }).from(users).where(eq(users.id, r.reportedBy));

            return {
                _id: r.id,
                ...r,
                reportedBy: reporter ? {
                    ...reporter,
                    hostelInfo: { hostelName: reporter.hostelName, blockWing: reporter.blockWing, roomNumber: reporter.roomNumber }
                } : null
            };
        }));

        res.json({ success: true, count: reportsWithUsers.length, reports: reportsWithUsers });
    } catch (error) {
        console.error('GetReports error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Get single report
// @route   GET /api/lost-found/:id
// @access  Private
export const getReport = async (req, res) => {
    try {
        const [report] = await db.select().from(lostFound).where(eq(lostFound.id, req.params.id));

        if (!report) {
            return res.status(404).json({ success: false, message: 'Report not found' });
        }

        const [reporter] = await db.select({
            id: users.id, name: users.name, email: users.email, phone: users.phone
        }).from(users).where(eq(users.id, report.reportedBy));

        const claims = await db.select().from(claimRequests).where(eq(claimRequests.lostFoundId, report.id));
        const claimsWithUsers = await Promise.all(claims.map(async (c) => {
            const [claimUser] = await db.select({ name: users.name, email: users.email, phone: users.phone })
                .from(users).where(eq(users.id, c.userId));
            return { _id: c.id, ...c, user: claimUser };
        }));

        res.json({
            success: true,
            report: { _id: report.id, ...report, reportedBy: reporter, claimRequests: claimsWithUsers }
        });
    } catch (error) {
        console.error('GetReport error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Submit claim request
// @route   POST /api/lost-found/:id/claim
// @access  Private
export const submitClaim = async (req, res) => {
    try {
        const { message } = req.body;
        const [report] = await db.select().from(lostFound).where(eq(lostFound.id, req.params.id));

        if (!report) {
            return res.status(404).json({ success: false, message: 'Report not found' });
        }

        // Check existing claim
        const [existing] = await db.select().from(claimRequests)
            .where(and(eq(claimRequests.lostFoundId, report.id), eq(claimRequests.userId, req.user.id)));

        if (existing) {
            return res.status(400).json({ success: false, message: 'You have already submitted a claim' });
        }

        await db.insert(claimRequests).values({
            lostFoundId: report.id,
            userId: req.user.id,
            message: message || ''
        });

        res.json({ success: true, message: 'Claim submitted' });
    } catch (error) {
        console.error('SubmitClaim error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Approve/reject claim
// @route   PUT /api/lost-found/:id/claim/process
// @access  Private (owner, management, caretaker)
export const processClaim = async (req, res) => {
    try {
        const { claimId, action } = req.body;
        const [report] = await db.select().from(lostFound).where(eq(lostFound.id, req.params.id));

        if (!report) {
            return res.status(404).json({ success: false, message: 'Report not found' });
        }

        if (report.reportedBy !== req.user.id && !['management', 'caretaker'].includes(req.user.role)) {
            return res.status(403).json({ success: false, message: 'Not authorized' });
        }

        await db.update(claimRequests).set({ status: action }).where(eq(claimRequests.id, claimId));

        if (action === 'approved') {
            await db.update(lostFound).set({
                status: 'claimed',
                resolvedBy: req.user.id,
                resolvedAt: new Date()
            }).where(eq(lostFound.id, report.id));
        }

        res.json({ success: true, message: `Claim ${action}` });
    } catch (error) {
        console.error('ProcessClaim error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Update report status
// @route   PUT /api/lost-found/:id/status
// @access  Private
export const updateStatus = async (req, res) => {
    try {
        const { status } = req.body;
        const [report] = await db.select().from(lostFound).where(eq(lostFound.id, req.params.id));

        if (!report) {
            return res.status(404).json({ success: false, message: 'Report not found' });
        }

        if (report.reportedBy !== req.user.id && !['management', 'caretaker'].includes(req.user.role)) {
            return res.status(403).json({ success: false, message: 'Not authorized' });
        }

        const updateData = { status };
        if (status === 'returned' || status === 'claimed') {
            updateData.resolvedAt = new Date();
            updateData.resolvedBy = req.user.id;
        }

        await db.update(lostFound).set(updateData).where(eq(lostFound.id, report.id));
        res.json({ success: true, message: 'Status updated' });
    } catch (error) {
        console.error('UpdateStatus error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Delete report
// @route   DELETE /api/lost-found/:id
// @access  Private
export const deleteReport = async (req, res) => {
    try {
        const [report] = await db.select().from(lostFound).where(eq(lostFound.id, req.params.id));

        if (!report) {
            return res.status(404).json({ success: false, message: 'Report not found' });
        }

        if (report.reportedBy !== req.user.id && req.user.role !== 'management') {
            return res.status(403).json({ success: false, message: 'Not authorized' });
        }

        await db.delete(claimRequests).where(eq(claimRequests.lostFoundId, report.id));
        await db.delete(lostFound).where(eq(lostFound.id, report.id));

        res.json({ success: true, message: 'Report deleted successfully' });
    } catch (error) {
        console.error('DeleteReport error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};
