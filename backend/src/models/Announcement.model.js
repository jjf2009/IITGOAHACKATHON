const mongoose = require('mongoose');

const announcementSchema = new mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Title is required'],
        trim: true,
        maxlength: 200
    },
    content: {
        type: String,
        required: [true, 'Content is required'],
        trim: true
    },
    category: {
        type: String,
        enum: ['cleaning', 'maintenance', 'pest-control', 'electricity', 'water', 'general'],
        required: [true, 'Category is required'],
        default: 'general'
    },
    targetAudience: {
        hostels: [String], // Array of hostel names, empty = all hostels
        blocks: [String],
        roles: {
            type: [String],
            default: ['student', 'caretaker', 'management']
        }
    },
    priority: {
        type: String,
        enum: ['low', 'medium', 'high'],
        default: 'medium'
    },
    startDate: { type: Date },
    endDate: { type: Date },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    attachments: [String],
    isActive: {
        type: Boolean,
        default: true
    },
    comments: [{
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        text: String,
        timestamp: { type: Date, default: Date.now }
    }],
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Indexes
announcementSchema.index({ isActive: 1, createdAt: -1 });
announcementSchema.index({ 'targetAudience.hostels': 1 });

module.exports = mongoose.model('Announcement', announcementSchema);
