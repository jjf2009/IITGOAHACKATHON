const mongoose = require('mongoose');

const lostFoundSchema = new mongoose.Schema({
    reportedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    type: {
        type: String,
        enum: ['lost', 'found'],
        required: [true, 'Type is required']
    },
    itemName: {
        type: String,
        required: [true, 'Item name is required'],
        trim: true
    },
    description: {
        type: String,
        trim: true,
        default: ''
    },
    category: {
        type: String,
        enum: ['electronics', 'documents', 'keys', 'clothing', 'accessories', 'books', 'other'],
        default: 'other'
    },
    location: {
        type: String,
        required: [true, 'Location is required']
    },
    hostel: { type: String },
    dateReported: {
        type: Date,
        default: Date.now
    },
    dateLostFound: { type: Date },
    images: [String],
    status: {
        type: String,
        enum: ['active', 'claimed', 'returned', 'expired'],
        default: 'active'
    },
    claimRequests: [{
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        message: String,
        timestamp: { type: Date, default: Date.now },
        status: {
            type: String,
            enum: ['pending', 'approved', 'rejected'],
            default: 'pending'
        }
    }],
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: Date
});

// Indexes
lostFoundSchema.index({ status: 1, dateReported: -1 });
lostFoundSchema.index({ type: 1 });
lostFoundSchema.index({ category: 1 });

module.exports = mongoose.model('LostFound', lostFoundSchema);
