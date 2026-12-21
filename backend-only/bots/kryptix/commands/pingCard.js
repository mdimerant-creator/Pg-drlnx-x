'use strict';

const os = require('os');
const { BOT_NAME } = require('./sysCard');

function formatUptime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${h}h ${m}m ${r}s`;
}

function formatRam() {
  const usedMb = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2);
  const totalMb = (os.totalmem() / 1024 / 1024).toFixed(0);
  return `${usedMb} MB / ${totalMb} MB`;
}

function formatHaitiTime() {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'America/Port-au-Prince',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(11, 19);
  }
}

function pingCard(user, rank, uptime, ram, time, mode = 'PUBLIC', commandsCount = 500) {
  const safeUser = String(user || 'Utilisateur').trim() || 'Utilisateur';
  const safeRank = String(rank || 'USER').trim() || 'USER';
  const safeMode = mode === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC';

  return [
    '▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰',
    `  ✧ [ ${BOT_NAME} ] ✧`,
    '▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰',
    ` ▹ *𝘜𝘚𝘌𝘙* : ${safeUser}`,
    ` ▹ *𝘙𝘈𝘕𝘒* : ${safeRank}`,
    ` ▹ *𝘊𝘖𝘔𝘔𝘈𝘕𝘋𝘚* : ${commandsCount}`,
    ' ▹ *𝘗𝘙𝘌𝘍𝘐𝘟* : [.]',
    ` ▹ *𝘔𝘖𝘋𝘌* : ${safeMode}`,
    ` ▹ *𝘙𝘈𝘔* : ${ram}`,
    ` ▹ *𝘜𝘗𝘛𝘐𝘔𝘌* : ${uptime}`,
    ` ▹ *𝘛𝘐𝘔𝘌* : ${time}`,
    '▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱'
  ].join('\n');
}

module.exports = {
  pingCard,
  formatUptime,
  formatRam,
  formatHaitiTime
};

