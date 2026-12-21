// Fallback dataset for lib/handler.js game commands (games_data.js was not included in DARLENS-V8-TEXT.txt)
module.exports = {
  trivia: [
    { q: 'Ki kapital peyi Ayiti?', options: ['Okap', 'Pòtoprens', 'Jakmèl'], a: 'B' },
    { q: 'Konbyen planèt ki nan sistèm solè a?', options: ['7', '8', '9'], a: 'B' },
    { q: 'Ki pi gwo oseyan sou tè a?', options: ['Atlantik', 'Endyen', 'Pasifik'], a: 'C' },
    { q: 'Ki lang ki pi pale nan Ayiti?', options: ['Kreyòl Ayisyen', 'Panyòl', 'Anglè'], a: 'A' },
    { q: 'Ki animal yo rele wa forè a?', options: ['Tig', 'Lyon', 'Elefan'], a: 'B' }
  ],
  scramble: [
    { q: 'AYTII', a: 'AYITI' },
    { q: 'ZOMIK', a: 'MIZIK' },
    { q: 'OBT', a: 'BOT' },
    { q: 'ELOSY', a: 'SOLEY' },
    { q: 'AWKO', a: 'KAWO' }
  ],
  wordle: [
    { a: 'AYITI' },
    { a: 'SOLEL' },
    { a: 'MANJE' },
    { a: 'DANSE' },
    { a: 'MIZIK' }
  ],
  hangman: [
    { a: 'DARLENS' },
    { a: 'WHATSAPP' },
    { a: 'PREMIUM' },
    { a: 'BONJOU' },
    { a: 'CHANS' }
  ],
  riddles: [
    { q: 'Kisa ki mache san pye?', a: 'Tan an' },
    { q: 'M gen kle men m pa ka ouvè pòt, kisa m ye?', a: 'Piano' },
    { q: 'Plis ou retire ladan l, plis li vin pi gwo. Kisa l ye?', a: 'Yon twou' },
    { q: 'Mwen gen dlo men mwen pa gen pwason. Kisa m ye?', a: 'Yon nwaj' },
    { q: 'Li gen dan men li pa janm mòde. Kisa l ye?', a: 'Yon peny' }
  ],
  guessflag: [
    { q: '🇭🇹 Ki peyi drapo sa a ye?', a: 'Ayiti' },
    { q: '🇧🇷 Ki peyi drapo sa a ye?', a: 'Brezil' },
    { q: '🇫🇷 Ki peyi drapo sa a ye?', a: 'Frans' },
    { q: '🇯🇵 Ki peyi drapo sa a ye?', a: 'Japon' },
    { q: '🇺🇸 Ki peyi drapo sa a ye?', a: 'Etazini' }
  ],
  guessanime: [
    { q: 'Ti gason ki vle vin Hokage epi ki gen Kyubi ladan l?', a: 'Naruto' },
    { q: 'Pirat ki gen chapo pay epi ki vle jwenn One Piece?', a: 'One Piece' },
    { q: 'Chasè demon ki vle sove sè li Nezuko?', a: 'Demon Slayer' },
    { q: 'Goku ap chèche 7 boul majik...', a: 'Dragon Ball' }
  ],
  guessgenshin: [
    { q: 'Eleman Electro, Archon Inazuma?', a: 'Raiden Shogun' },
    { q: 'Archon Geo ki soti Liyue?', a: 'Zhongli' },
    { q: 'Archon Anemo ki jwe li nan Mondstadt?', a: 'Venti' },
    { q: 'Vwayajè ki gen Paimon kòm gid?', a: 'Traveler' }
  ],
  guessgame: [
    { q: 'Jwèt blòk kote ou ka konstwi tout sa ou vle epi ki gen Creeper?', a: 'Minecraft' },
    { q: 'Battle Royale popilè sou telefòn ak Alok ak Chrono?', a: 'Free Fire' },
    { q: 'Jwèt foutbòl pi popilè nan mond lan pa EA?', a: 'FIFA' },
    { q: 'Jwèt kote ou ap chèche imposter nan yon veso espasyal?', a: 'Among Us' }
  ],
  guesslogo: [
    { q: '🍎 Yon pòm ki gen yon mòde?', a: 'Apple' },
    { q: '✓ Yon gwo check blan/nwa pou soulye?', a: 'Nike' },
    { q: 'M jòn sou yon fon wouj?', a: 'McDonald' },
    { q: 'Yon ti zwazo / X nwa pou rezo sosyal?', a: 'X' }
  ],
  guesshero: [
    { q: 'Milyadè nan yon kostim fè wouj ak lò?', a: 'Iron Man' },
    { q: 'Ti gason ki gen pouvwa arenyen nan New York?', a: 'Spider-Man' },
    { q: 'Ewo nwa ki pwoteje Gotham City?', a: 'Batman' },
    { q: 'Ewo ki soti Krypton epi ki ka vole?', a: 'Superman' }
  ],
  wyr: [
    { q: 'Ou ta pito ka vole oswa vin envizib?' },
    { q: 'Ou ta pito viv san entènèt 1 mwa oswa san mizik 1 ane?' },
    { q: 'Ou ta pito rich men sèl oswa gen bon zanmi ak mwens lajan?' }
  ],
  truth: [
    { q: 'Ki dènye manti ou te bay?' },
    { q: 'Ki moun ou renmen an kachèt?' },
    { q: 'Ki pi gwo wont ou?' },
    { q: 'Ki pi gwo rèv ou nan lavi a?' }
  ],
  dare: [
    { q: 'Voye yon selfie kounya!' },
    { q: 'Chante yon mizik nan gwoup la.' },
    { q: 'Di m renmen ou bay 3 moun.' },
    { q: 'Ekri yon deklarasyon lanmou pou pwochen moun ki pale a.' }
  ],
  eightball: [
    { a: 'Wi, san dout! ✅' },
    { a: 'Non, pa konte sou sa. ❌' },
    { a: 'Petèt pita... 🔮' },
    { a: 'Mwen sèten se wi! 👑' },
    { a: 'Rekòmanse kesyon an ankò. ⏳' }
  ]
};
