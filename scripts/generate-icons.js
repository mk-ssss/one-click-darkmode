const fs = require('fs');
const path = require('path');

const ICON_SIZES = [16, 32, 48, 128];
const ICON_VARIANTS = ['on', 'off'];
const SRC_ICONS_DIR = path.join(__dirname, '..', 'src', 'icons');

async function generateIcons() {
    // Ensure icons directory exists
    if (!fs.existsSync(SRC_ICONS_DIR)) {
        fs.mkdirSync(SRC_ICONS_DIR, { recursive: true });
        console.log('Created icons directory:', SRC_ICONS_DIR);
    }

    // Check if icons already exist
    let allIconsExist = true;
    for (const variant of ICON_VARIANTS) {
        for (const size of ICON_SIZES) {
            const iconPath = path.join(SRC_ICONS_DIR, `icon-${variant}-${size}.png`);
            if (!fs.existsSync(iconPath)) {
                allIconsExist = false;
                console.log(`Missing icon: icon-${variant}-${size}.png`);
            }
        }
    }

    if (allIconsExist) {
        console.log('All icons already exist. Skipping generation.');
        return;
    }

    // Try to use sharp for image resizing if available
    try {
        const sharp = require('sharp');

        for (const variant of ICON_VARIANTS) {
            // Look for source image (128px version as base)
            const sourceIcon = path.join(SRC_ICONS_DIR, `icon-${variant}-128.png`);

            if (!fs.existsSync(sourceIcon)) {
                console.log(`Source icon not found: ${sourceIcon}`);
                continue;
            }

            for (const size of ICON_SIZES) {
                const outputPath = path.join(SRC_ICONS_DIR, `icon-${variant}-${size}.png`);

                if (fs.existsSync(outputPath)) {
                    console.log(`Icon already exists: icon-${variant}-${size}.png`);
                    continue;
                }

                await sharp(sourceIcon)
                    .resize(size, size)
                    .png()
                    .toFile(outputPath);

                console.log(`Generated: icon-${variant}-${size}.png`);
            }
        }
    } catch (err) {
        if (err.code === 'MODULE_NOT_FOUND') {
            console.log('sharp module not found. Please install it with: npm install sharp --save-dev');
            console.log('Or manually add icon files to src/icons/');
        } else {
            throw err;
        }
    }
}

generateIcons().catch(console.error);
