const fs = require('fs');
const PNG = require('pngjs').PNG;
const jsQR = require('jsqr');

const imagePath = 'C:/Users/Administrator/.gemini/antigravity/brain/495f0e9a-c7d1-482c-80b6-e0ac884431ee/uploaded_image_1767417345537.png';

fs.createReadStream(imagePath)
    .pipe(new PNG())
    .on('parsed', function () {
        const code = jsQR(new Uint8ClampedArray(this.data), this.width, this.height);
        if (code) {
            console.log('QRIS_STRING:', code.data);
        } else {
            console.log('QR code not found');
        }
    })
    .on('error', function (err) {
        console.error('Error:', err);
    });
