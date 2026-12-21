try {
  require('dotenv').config();
} catch (_) {
  // Optional when environment variables are provided by the host
}

module.exports = {
  botName: 'DARLENS BOT',
  ownerName: 'Darlenx',
  ownerLid: process.env.OWNER_LID || '',
  ownerNumber: process.env.OWNER_NUMBER || '50958070727',
  version: '8.0.0',
  prefix: '.',
  timezone: 'America/Port-au-Prince',
  pairing: true,
  pairingNumber: process.env.PAIRING_NUMBER || ''
};
