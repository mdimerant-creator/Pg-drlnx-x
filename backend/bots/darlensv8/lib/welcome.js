async function welcomeGoodbye(sock, update){
  try{
    const { id, participants, action } = update;
    if(action!=='add' && action!=='remove') return;
    const meta = await sock.groupMetadata(id);
    const botNum = sock.user.id.split(':')[0].split('@')[0];
    const botLid = sock.user.lid ? sock.user.lid.split(':')[0].split('@')[0] : null;
    console.log('Bot Num:', botNum, '| Bot LID:', botLid);

    // Chèche bot la pa LID, pa nimewo telefòn, oswa pa phoneNumber
    const me = meta.participants.find(p=>{
      const pid = p.id.split('@')[0];
      if(botLid && pid===botLid) return true;
      if(pid===botNum) return true;
      if(p.phoneNumber && p.phoneNumber===botNum) return true;
      return false;
    });
    console.log('Bot jwenn?', me ? JSON.stringify(me) : 'PA JWENN - nap voye kanmenm paske ou di l admin');
    if(me && !me.admin){
      console.log('Bot pa admin vre, welcome pa voye');
      return;
    }

    const groupName = meta.subject;
    const totalMembers = meta.participants.length;
    const totalAdmins = meta.participants.filter(p=>p.admin).length;

    for(const raw of participants){
      // KOREKSYON 1: raw ka objè {id: ...} oswa tèks
      const userId = typeof raw === 'string' ? raw : (raw.id || raw.jid);
      if(!userId) continue;
      const userNum = userId.split('@')[0].split(':')[0];
      let text = '';
      if(action==='add'){
        text = `╭───────────────⭓\n│ DARLENS BOT V.1.0\n╰───────────────⭓\n\n╭─ BIENVENUE \n│ • GROUP: ${groupName}\n│ • USER: @${userNum}\n│ • MEMBERS: ${totalMembers}\n│ • ADMIN: ${totalAdmins}\n╰───────────────⭓`;
      }else{
        text = `╭───────────────⭓\n│ DARLENS BOT V.1.0\n╰───────────────⭓\n\n╭─ GOODBYE\n│ • GROUP: ${groupName}\n│ • USER: @${userNum}\n│ • MEMBERS: ${totalMembers}\n│ • ADMIN: ${totalAdmins}\n╰───────────────⭓`;
      }
      await sock.sendMessage(id, {text, mentions:[userId]});
      console.log('Welcome/Goodbye voye pou:', userId);
    }
  }catch(e){ console.log('Welcome error:', e.message); }
}
module.exports = welcomeGoodbye;
