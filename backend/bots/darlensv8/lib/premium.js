const fs=require('fs');
const path='lib/premium.json';
function load(){ try{ return JSON.parse(fs.readFileSync(path,'utf8')); }catch(e){ return []; } }
function save(list){ fs.writeFileSync(path, JSON.stringify(list,null,2)); }
function isPremium(num){ let l=load(); return l.includes(num); }
function add(num){ let l=load(); if(!l.includes(num)){ l.push(num); save(l); return true; } return false; }
function remove(num){ let l=load(); let n=l.filter(x=>x!==num); save(n); return l.length!==n.length; }
module.exports={load,isPremium,add,remove};
