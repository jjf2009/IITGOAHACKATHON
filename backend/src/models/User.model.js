const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        trim: true
    },
    password: {
        type: String,
        required: [true, 'Password is required'],
        minlength: 6
    },
    role: {
        type: String,
        enum: ['student', 'caretaker', 'management'],
        required: [true, 'Role is required'],
        default: 'student'
    },
    hostelInfo: {
        hostelName: { type: String, default: '' },
        blockWing: { type: String, default: '' },
        roomNumber: { type: String, default: '' }
    },
    phone: {
        type: String,
        default: ''
    },
    isActive: {
        type: Boolean,
        default: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Index for faster queries
userSchema.index({ email: 1 });
userSchema.index({ role: 1 });
userSchema.index({ 'hostelInfo.hostelName': 1 });

module.exports = mongoose.model('User', userSchema);
