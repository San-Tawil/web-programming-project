import multer from 'multer';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const PHOTO_LIMIT = 2 * 1024 * 1024;
const CV_LIMIT = 5 * 1024 * 1024;

// Identify a file from its first bytes instead of trusting the browser's type
export function detectType(buffer) {
    if (!buffer || buffer.length < 12) return null;
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
    if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
    if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
    if (buffer.toString('ascii', 0, 4) === '%PDF') return 'application/pdf';
    return null;
}

// Returns an error message, or null when the file is fine (or absent)
export function checkUpload(file, kind) {
    if (!file) return null;
    const type = detectType(file.buffer);
    if (kind === 'photo') {
        if (!IMAGE_TYPES.includes(type)) return 'Profile photo must be a JPG, PNG, or WebP image.';
        if (file.size > PHOTO_LIMIT) return 'Profile photo must be 2 MB or smaller.';
        return null;
    }
    if (type !== 'application/pdf') return 'CV must be a PDF.';
    if (file.size > CV_LIMIT) return 'CV must be 5 MB or smaller.';
    return null;
}

export const safeFilename = (name) =>
    String(name || 'file').replace(/[\r\n"\\/]/g, '_').slice(0, 200);

const parse = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: CV_LIMIT, files: 2, fields: 20 },
}).fields([{ name: 'photo', maxCount: 1 }, { name: 'cv', maxCount: 1 }]);

// Express middleware: reads optional "photo" and "cv" files into req.files
export function acceptUploads(req, res, next) {
    parse(req, res, (error) => {
        if (!error) return next();
        const message = error.code === 'LIMIT_FILE_SIZE'
            ? 'Files must be 5 MB or smaller.'
            : 'The upload could not be read.';
        res.status(400).json({ message });
    });
}