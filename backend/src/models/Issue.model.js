const mongoose = require('mongoose');

const issueSchema = new mongoose.Schema({
    reportedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    title: {
        type: String,
        required: [true, 'Title is required'],
        trim: true,
        maxlength: 200
    },
    description: {
        type: String,
        required: [true, 'Description is required'],
        trim: true
    },
    category: {
        type: String,
        enum: ['plumbing', 'electrical', 'cleanliness', 'internet', 'furniture', 'security', 'other'],
        required: [true, 'Category is required']
    },
    priority: {
        type: String,
        enum: ['low', 'medium', 'high', 'emergency'],
        required: [true, 'Priority is required'],
        default: 'medium'
    },
    status: {
        type: String,
        enum: ['reported', 'assigned', 'in-progress', 'resolved', 'closed'],
        default: 'reported'
    },
    visibility: {
        type: String,
        enum: ['public', 'private'],
        default: 'public'
    },
    hostel: {
        type: String,
        required: [true, 'Hostel is required']
    },
    block: { type: String, default: '' },
    room: { type: String, default: '' },
    location: { type: String, default: '' }, // Specific location description
    media: [{ type: String }], // URLs to images/videos
    assignedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    statusHistory: [{
        status: String,
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        timestamp: { type: Date, default: Date.now },
        remarks: String
    }],
    duplicateOf: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Issue'
    },
    mergedIssues: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Issue'
    }],
    comments: [{
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        text: String,
        timestamp: { type: Date, default: Date.now }
    }],
    reactions: [{
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        type: { type: String, enum: ['upvote', 'same-issue', 'urgent'] }
    }],
    createdAt: {
        type: Date,
        default: Date.now
    },
    resolvedAt: Date
});

// Indexes for faster queries
issueSchema.index({ hostel: 1, status: 1 });
issueSchema.index({ category: 1 });
issueSchema.index({ priority: 1 });
issueSchema.index({ reportedBy: 1 });
issueSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Issue', issueSchema);
