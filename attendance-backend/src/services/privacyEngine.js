const PrivacyEngine = require('../privacyEngine');
const path = require('path');

const dataDir = path.join(__dirname, '..', '..', '..', 'data');
const privacyEngine = new PrivacyEngine(dataDir);

async function initialize() {
    await privacyEngine.initialize();
}

async function getAttendanceByDate(date) {
    await initialize();
    try {
        return await privacyEngine.getAttendanceByDate(date);
    } finally {
        await privacyEngine.closeDatabase();
    }
}

module.exports = {
    getAttendanceByDate,
};
