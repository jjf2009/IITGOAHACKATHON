import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import supabase from '../db/supabase.js';

// Configure multer for memory storage
const storage = multer.memoryStorage();

export const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/quicktime'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only images and videos are allowed.'));
        }
    }
});

// Upload file to Supabase Storage
export const uploadToSupabase = async (file, bucket = 'issues') => {
    try {
        const fileExt = file.originalname.split('.').pop();
        const fileName = `${uuidv4()}.${fileExt}`;
        const filePath = `uploads/${fileName}`;

        const { data, error } = await supabase.storage
            .from(bucket)
            .upload(filePath, file.buffer, {
                contentType: file.mimetype,
                upsert: false
            });

        if (error) throw error;

        // Get public URL
        const { data: urlData } = supabase.storage
            .from(bucket)
            .getPublicUrl(filePath);

        return urlData.publicUrl;
    } catch (error) {
        console.error('Upload error:', error);
        throw new Error('Failed to upload file');
    }
};

// Middleware to handle file upload and add URL to request
export const handleFileUpload = (fieldName, maxCount = 5) => {
    return async (req, res, next) => {
        try {
            upload.array(fieldName, maxCount)(req, res, async (err) => {
                if (err) {
                    return res.status(400).json({ success: false, message: err.message });
                }

                if (req.files && req.files.length > 0) {
                    const urls = await Promise.all(
                        req.files.map(file => uploadToSupabase(file))
                    );
                    req.body.media = urls;
                }

                next();
            });
        } catch (error) {
            res.status(500).json({ success: false, message: 'File upload failed' });
        }
    };
};

export default upload;
