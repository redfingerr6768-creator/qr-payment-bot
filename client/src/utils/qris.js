export function crc16ccitt(str) {
    let crc = 0xFFFF;
    for (let c = 0; c < str.length; c++) {
        crc ^= str.charCodeAt(c) << 8;
        for (let i = 0; i < 8; i++) {
            if (crc & 0x8000) {
                crc = (crc << 1) ^ 0x1021;
            } else {
                crc = crc << 1;
            }
        }
    }
    // Ensures we return unsigned 16-bit hex
    let hex = (crc & 0xFFFF).toString(16).toUpperCase();
    return hex.padStart(4, '0');
}

export function convertQris(payload, amount, qrisMethod = '12') {
    // 1. Remove existing CRC (Tag 63) from the end if present
    let cleanPayload = payload;
    const crcIndex = payload.lastIndexOf('6304');
    if (crcIndex !== -1 && crcIndex > payload.length - 10) {
        cleanPayload = payload.substring(0, crcIndex);
    }

    // 2. Parse existing tags
    let tags = {};
    let i = 0;
    while (i < cleanPayload.length) {
        const id = cleanPayload.substr(i, 2);
        const lenStr = cleanPayload.substr(i + 2, 2);
        const len = parseInt(lenStr, 10);

        if (isNaN(len)) break;

        const value = cleanPayload.substr(i + 4, len);
        tags[id] = value;

        i += 4 + len;
    }

    // 3. Update/Inject Tags
    // Tag 01: 11 (Static) or 12 (Dynamic)
    if (qrisMethod !== 'original') {
        tags['01'] = qrisMethod;
    }

    // Tag 53 (Currency): 360 (IDR)
    tags['53'] = '360';

    const cleanAmount = amount.toString().replace(/[^0-9.]/g, '');
    if (cleanAmount) {
        tags['54'] = cleanAmount;
    }

    tags['58'] = 'ID';

    // 4. Rebuild Payload
    let sortedKeys = Object.keys(tags).sort((a, b) => {
        return parseInt(a) - parseInt(b);
    });

    let newPayload = "";
    for (let key of sortedKeys) {
        const val = tags[key];
        const len = val.length.toString().padStart(2, '0');
        newPayload += `${key}${len}${val}`;
    }

    newPayload += "6304";
    const crc = crc16ccitt(newPayload);

    return newPayload + crc;
}
