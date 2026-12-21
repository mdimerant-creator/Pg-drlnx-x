// Korije pou LID - WhatsApp kounya voye manm yo kòm @lid
function norm(id){
  if(!id) return '';
  return id.toString().split(':')[0].split('@')[0];
}
async function isAdmin(sock, jid, user){
  try{
    const g = await sock.groupMetadata(jid);
    const uNum = norm(user);
    const p = g.participants.find(x => {
      if(x.id === user) return true;
      if(norm(x.id) === uNum) return true;
      if(x.phoneNumber && norm(x.phoneNumber) === uNum) return true;
      // Si user se LID, tcheke phoneNumber tou
      return false;
    });
    return p && (p.admin === 'admin' || p.admin === 'superadmin');
  }catch(e){ return false; }
}
async function isBotAdmin(sock, jid){
  try{
    const g = await sock.groupMetadata(jid);
    const botNum = norm(sock.user.id);
    const botLid = sock.user.lid ? norm(sock.user.lid) : null;
    const p = g.participants.find(x => {
      if(norm(x.id) === botNum) return true;
      if(botLid && norm(x.id) === botLid) return true;
      if(x.phoneNumber && norm(x.phoneNumber) === botNum) return true;
      return false;
    });
    return p && (p.admin === 'admin' || p.admin === 'superadmin');
  }catch(e){ return false; }
}
function isOwner(user, ownerNumber){
  if(!user || !ownerNumber) return false;
  const u = norm(user);
  const o = norm(ownerNumber);
  // Tcheke nimewo a dirèkteman
  if(u === o) return true;
  // Si user se LID, nou pa ka konpare nimewo - nap tcheke nan handler ak phoneNumber
  return false;
}
module.exports = { isAdmin, isBotAdmin, isOwner, norm };
