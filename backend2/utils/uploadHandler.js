import multer from 'multer';
import path from 'path';
import { ensureDirectoryExists, getUploadPath } from './fileHelpers.js';

// Configure upload storage
const storage = multer.diskStorage({
    destination: async function(req, file, cb) {
        try {
            const type = req.body.type || 'uploads';
            const schoolId = req.user.school_id;
            const uploadPath = await getUploadPath(type, schoolId);
            cb(null, uploadPath);
        } catch (error) {
            cb(error);
        }
    },
    filename: function(req, file, cb) {
        // Generate a unique filename
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, file.fieldname + '-' + uniqueSuffix + ext);
    }
});

// Configure file filter
const fileFilter = (req, file, cb) => {
    // Accept only specific file types
    const allowedTypes = {
        'text/csv': ['.csv'],
        'application/pdf': ['.pdf'],
        'application/vnd.ms-excel': ['.xls'],
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx']
    };
    
    const ext = path.extname(file.originalname).toLowerCase();
    const mime = file.mimetype;
    
    if (allowedTypes[mime] && allowedTypes[mime].includes(ext)) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only CSV, PDF, XLS and XLSX files are allowed.'));
    }
};

// Create multer instance with configuration
const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB limit
        files: 1 // Only allow one file per request
    }
});

// Wrapper for handling file uploads with proper error handling
export const handleFileUpload = (fieldName) => {
    return (req, res, next) => {
        upload.single(fieldName)(req, res, (err) => {
            if (err instanceof multer.MulterError) {
                if (err.code === 'LIMIT_FILE_SIZE') {
                    return res.status(413).json({
                        error: 'File too large. Maximum size is 10MB.'
                    });
                }
                return res.status(400).json({ error: err.message });
            } else if (err) {
                return res.status(400).json({ error: err.message });
            }
            next();
        });
    };
};

// Initialize upload directories
export const initializeUploadDirectories = async () => {
    const baseDir = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
    const subDirs = ['documents', 'imports', 'exports', 'temp'];
    
    for (const dir of subDirs) {
        await ensureDirectoryExists(path.join(baseDir, dir));
    }
    
    console.log('Upload directories initialized successfully');
};

export default upload;