import { eq, and, gte, lte, sql, desc, inArray } from 'drizzle-orm';
import db from '../db/index.js';
import { issues, users } from '../db/schema/index.js';

// @desc    Get dashboard analytics
// @route   GET /api/analytics/dashboard
// @access  Private (management)
export const getDashboardStats = async (req, res) => {
    try {
        const { hostel, startDate, endDate } = req.query;

        let conditions = [];
        if (hostel) conditions.push(eq(issues.hostel, hostel));
        if (startDate && endDate) {
            conditions.push(gte(issues.createdAt, new Date(startDate)));
            conditions.push(lte(issues.createdAt, new Date(endDate)));
        }

        const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

        // Get all issues matching filter
        const allIssues = await db.select().from(issues).where(whereClause);

        // Calculate stats
        const total = allIssues.length;
        const pending = allIssues.filter(i => ['reported', 'assigned', 'in-progress'].includes(i.status)).length;
        const resolved = allIssues.filter(i => ['resolved', 'closed'].includes(i.status)).length;

        // By category
        const categoryCount = {};
        allIssues.forEach(i => {
            categoryCount[i.category] = (categoryCount[i.category] || 0) + 1;
        });
        const byCategory = Object.entries(categoryCount).map(([_id, count]) => ({ _id, count }));

        // By hostel
        const hostelCount = {};
        allIssues.forEach(i => {
            hostelCount[i.hostel] = (hostelCount[i.hostel] || 0) + 1;
        });
        const byHostel = Object.entries(hostelCount).map(([_id, count]) => ({ _id, count }));

        // By status
        const statusCount = {};
        allIssues.forEach(i => {
            statusCount[i.status] = (statusCount[i.status] || 0) + 1;
        });
        const byStatus = Object.entries(statusCount).map(([_id, count]) => ({ _id, count }));

        // By priority
        const priorityCount = {};
        allIssues.forEach(i => {
            priorityCount[i.priority] = (priorityCount[i.priority] || 0) + 1;
        });
        const byPriority = Object.entries(priorityCount).map(([_id, count]) => ({ _id, count }));

        // Average resolution time
        const resolvedIssues = allIssues.filter(i => i.resolvedAt && i.createdAt);
        let avgResolutionTimeHours = 0;
        if (resolvedIssues.length > 0) {
            const totalMs = resolvedIssues.reduce((sum, i) => {
                return sum + (new Date(i.resolvedAt) - new Date(i.createdAt));
            }, 0);
            avgResolutionTimeHours = (totalMs / resolvedIssues.length / (1000 * 60 * 60)).toFixed(2);
        }

        // Recent issues
        const recentIssues = await db.select()
            .from(issues)
            .where(whereClause)
            .orderBy(desc(issues.createdAt))
            .limit(5);

        res.json({
            success: true,
            stats: {
                total,
                pending,
                resolved,
                avgResolutionTimeHours,
                byCategory,
                byHostel,
                byStatus,
                byPriority,
                recentIssues
            }
        });
    } catch (error) {
        console.error('GetDashboardStats error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Get issue trends over time
// @route   GET /api/analytics/trends
// @access  Private (management)
export const getIssueTrends = async (req, res) => {
    try {
        const { days = 30 } = req.query;
        const startDate = new Date(Date.now() - parseInt(days) * 24 * 60 * 60 * 1000);

        const recentIssues = await db.select()
            .from(issues)
            .where(gte(issues.createdAt, startDate))
            .orderBy(issues.createdAt);

        // Group by date
        const trendsMap = {};
        recentIssues.forEach(issue => {
            const date = new Date(issue.createdAt).toISOString().split('T')[0];
            trendsMap[date] = (trendsMap[date] || 0) + 1;
        });

        const trends = Object.entries(trendsMap)
            .map(([_id, count]) => ({ _id, count }))
            .sort((a, b) => a._id.localeCompare(b._id));

        // Resolution trends
        const resolvedIssues = await db.select()
            .from(issues)
            .where(and(
                gte(issues.resolvedAt, startDate),
                inArray(issues.status, ['resolved', 'closed'])
            ));

        const resolutionMap = {};
        resolvedIssues.forEach(issue => {
            if (issue.resolvedAt) {
                const date = new Date(issue.resolvedAt).toISOString().split('T')[0];
                resolutionMap[date] = (resolutionMap[date] || 0) + 1;
            }
        });

        const resolutionTrends = Object.entries(resolutionMap)
            .map(([_id, count]) => ({ _id, count }))
            .sort((a, b) => a._id.localeCompare(b._id));

        res.json({ success: true, trends, resolutionTrends });
    } catch (error) {
        console.error('GetIssueTrends error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Get performance metrics
// @route   GET /api/analytics/performance
// @access  Private (management)
export const getPerformanceMetrics = async (req, res) => {
    try {
        // Get resolved issues with assignees
        const resolvedIssues = await db.select()
            .from(issues)
            .where(and(
                inArray(issues.status, ['resolved', 'closed']),
                sql`${issues.assignedTo} IS NOT NULL`
            ));

        // Group by caretaker
        const caretakerStats = {};
        resolvedIssues.forEach(issue => {
            if (!caretakerStats[issue.assignedTo]) {
                caretakerStats[issue.assignedTo] = { resolvedCount: 0, totalTime: 0 };
            }
            caretakerStats[issue.assignedTo].resolvedCount++;
            if (issue.resolvedAt && issue.createdAt) {
                caretakerStats[issue.assignedTo].totalTime += new Date(issue.resolvedAt) - new Date(issue.createdAt);
            }
        });

        // Get caretaker names
        const caretakerPerformance = await Promise.all(
            Object.entries(caretakerStats).map(async ([caretakerId, stats]) => {
                const [caretaker] = await db.select({ name: users.name }).from(users).where(eq(users.id, caretakerId));
                return {
                    _id: caretakerId,
                    name: caretaker?.name || 'Unknown',
                    resolvedCount: stats.resolvedCount,
                    avgResolutionTimeHours: stats.resolvedCount > 0
                        ? (stats.totalTime / stats.resolvedCount / (1000 * 60 * 60)).toFixed(2)
                        : 0
                };
            })
        );

        res.json({ success: true, caretakerPerformance });
    } catch (error) {
        console.error('GetPerformanceMetrics error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};
