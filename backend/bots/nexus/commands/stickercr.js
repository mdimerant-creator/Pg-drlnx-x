const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

module.exports = {
  name: 'stickercr',
  alias: ['stickerrecherche','srecherche'],
  desc: 'Chèche foto epi fè sticker - Vèsyon Fix',
  async execute(sock, msg, args) {
    const query = args.join(' ');
    const jid = msg.key.remoteJid;
    if(!query) return sock.sendMessage(jid, { text: '✍️ Itilize: *.stickercr naruto*' }, { quoted: msg });
    await sock.sendMessage(jid, { text: `🎨 Ap chèche: ${query}...` }, { quoted: msg });

    async function searchOpenverse(q){
      try{
        const r = await axios.get(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=10`, {timeout:12000, headers:{'User-Agent':'Mozilla/5.0'}});
        return r.data.results.map(x=>x.url).filter(Boolean);
      }catch(e){ console.log('Openverse fail', e.message); return []; }
    }
    async function searchDuck(q){
      try{
        const r = await axios.get(`https://duckduckgo.com/?q=${encodeURIComponent(q)}&iax=images&ia=images`, {timeout:12000, headers:{'User-Agent':'Mozilla/5.0'}});
        const token = r.data.match(/vqd=([\d-]+)/)?.[1];
        if(!token) return [];
        const r2 = await axios.get(`https://duckduckgo.com/i.js?l=us-en&o=json&q=${encodeURIComponent(q)}&vqd=${token}`, {timeout:12000, headers:{'User-Agent':'Mozilla/5.0','Referer':'https://duckduckgo.com/'}});
        return r2.data.results.map(x=>x.image).filter(Boolean);
      }catch(e){ console.log('Duck fail', e.message); return []; }
    }
    async function searchWallhaven(q){
      try{ const r = await axios.get(`https://wallhaven.cc/api/v1/search?q=${encodeURIComponent(q)}&sorting=relevance`, {timeout:10000}); return r.data.data.map(x=>x.path); }catch(e){ return []; }
    }
    async function searchBing(q){
      try{
        const r = await axios.get(`https://www.bing.com/images/search?q=${encodeURIComponent(q)}`, {timeout:12000, headers:{'User-Agent':'Mozilla/5.0 Windows NT 10.0'}});
        let m = r.data.match(/"murl":"(.*?)"/g);
        if(m) return [...new Set(m.map(x=>x.replace('"murl":"','').replace('"','')))];
        return [];
      }catch(e){ return []; }
    }
    async function searchWikimedia(q){
      try{ const r = await axios.get(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrnamespace=6&prop=imageinfo&iiprop=url&format=json&gsrlimit=10`, {timeout:10000}); return Object.values(r.data.query?.pages||{}).map(p=>p.imageinfo?.[0]?.url).filter(Boolean); }catch(e){ return []; }
    }

    const sources = [searchOpenverse, searchDuck, searchWallhaven, searchBing, searchWikimedia];
    let allImages = [];
    for(let fn of sources){
      console.log('Testing source:', fn.name);
      let res = await fn(query);
      console.log(fn.name, '->', res.length);
      if(res && res.length > 0){ allImages = res; break; }
    }

    // FALLBACK - si tout echwe, pran yon imaj o aza ki gen rapò ak mo a
    if(allImages.length === 0){
      console.log('Tout sous echwe, fallback Unsplash Source');
      allImages = [`https://source.unsplash.com/512x512/?${encodeURIComponent(query)}`, `https://loremflickr.com/512/512/${encodeURIComponent(query)}`];
    }

    let picked = allImages[Math.floor(Math.random() * Math.min(5, allImages.length))];
    const tmpIn = `/tmp/stickercr_${Date.now()}.jpg`;
    const tmpOut = `/tmp/stickercr_${Date.now()}.webp`;
    try{
      const imgRes = await axios.get(picked, { responseType: 'arraybuffer', timeout: 15000, headers:{'User-Agent':'Mozilla/5.0','Referer':'https://www.google.com/'} });
      fs.writeFileSync(tmpIn, Buffer.from(imgRes.data));
      await execPromise(`ffmpeg -y -i "${tmpIn}" -vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000" -vcodec libwebp -q:v 80 "${tmpOut}"`);
      let webpBuffer = fs.readFileSync(tmpOut);
      await sock.sendMessage(jid, { sticker: webpBuffer }, { quoted: msg });
      try{ fs.unlinkSync(tmpIn); fs.unlinkSync(tmpOut); }catch(e){}
    }catch(e){
      console.log('Stickercr convert err:', e.message);
      return sock.sendMessage(jid, { text: `❌ Imaj jwenn (${picked.slice(0,60)}) men konvèsyon echwe: ${e.message.slice(0,100)}` }, { quoted: msg });
    }
  }
};

