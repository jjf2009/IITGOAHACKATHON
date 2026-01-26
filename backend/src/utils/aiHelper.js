const Issue = require('../models/Issue.model');

/**
 * AI-powered duplicate issue detection
 * Uses Gemini AI if API key is available, otherwise returns null
 */
exports.detectDuplicateIssue = async (newIssue) => {
    try {
        // Check if Gemini API key is configured
        if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'your-gemini-api-key-here') {
            console.log('Gemini API key not configured, skipping AI duplicate detection');
            return null;
        }

        const { GoogleGenerativeAI } = require('@google/generative-ai');
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

        // Get recent issues from same hostel and category
        const recentIssues = await Issue.find({
            hostel: newIssue.hostel,
            category: newIssue.category,
            status: { $in: ['reported', 'assigned', 'in-progress'] },
            _id: { $ne: newIssue._id },
            createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } // Last 7 days
        }).limit(10);

        if (recentIssues.length === 0) return null;

        // Use Gemini AI to compare issues
        const model = genAI.getGenerativeModel({ model: 'gemini-pro' });

        const prompt = `
You are an assistant helping detect duplicate issue reports in a hostel management system.

New Issue:
Title: ${newIssue.title}
Description: ${newIssue.description}
Category: ${newIssue.category}
Location: ${newIssue.location || newIssue.room}

Recent Issues:
${recentIssues.map((issue, idx) => `
${idx + 1}. Title: ${issue.title}
   Description: ${issue.description}
   Location: ${issue.location || issue.room}
   ID: ${issue._id}
`).join('\n')}

Analyze if the new issue is a duplicate of any recent issue. Consider:
- Similar problem description
- Same or nearby location
- Same category

Respond with JSON only:
{
  "isDuplicate": true/false,
  "duplicateOfId": "issue_id" or null,
  "confidence": 0-100,
  "reason": "brief explanation"
}
`;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        // Extract JSON from response
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            const analysis = JSON.parse(jsonMatch[0]);

            if (analysis.isDuplicate && analysis.confidence > 70) {
                return {
                    duplicateOf: analysis.duplicateOfId,
                    confidence: analysis.confidence,
                    reason: analysis.reason
                };
            }
        }

        return null;
    } catch (error) {
        console.error('AI duplicate detection error:', error.message);
        return null;
    }
};

/**
 * Smart issue categorization using AI
 */
exports.categorizeIssue = async (title, description) => {
    try {
        if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'your-gemini-api-key-here') {
            return null;
        }

        const { GoogleGenerativeAI } = require('@google/generative-ai');
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: 'gemini-pro' });

        const prompt = `
Categorize this hostel issue into one of these categories:
- plumbing
- electrical
- cleanliness
- internet
- furniture
- security
- other

Title: ${title}
Description: ${description}

Respond with JSON only:
{
  "category": "category_name",
  "suggestedPriority": "low/medium/high/emergency",
  "confidence": 0-100
}
`;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            return JSON.parse(jsonMatch[0]);
        }

        return null;
    } catch (error) {
        console.error('AI categorization error:', error.message);
        return null;
    }
};
