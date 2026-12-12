// গল্প ও অধ্যায়। An original retelling built on the motifs of the Bengali rupkatha tradition
// (Lalkamal-Neelkamal, the pran-bhomra, the sona/rupa kathi, Byangoma-Byangomi).

export const SPEAKERS = {
  thakuma: { name: 'ঠাকুমা', look: 'thakuma' },
  lal: { name: 'লালকমল', look: 'lal' },
  nil: { name: 'নীলকমল', look: 'nil' },
  bird: { name: 'ব্যাঙ্গমা', look: 'byangoma' },
  birdi: { name: 'ব্যাঙ্গমী', look: 'byangomi' },
  brahmo: { name: 'ব্রহ্মদৈত্য', look: 'brahmo' },
  khokkhos: { name: 'খোক্ষস সর্দার', look: 'khokkhosBoss' },
  princess: { name: 'রাজকন্যা কাঞ্চনমালা', look: 'princess' },
  queen: { name: 'রাক্ষসী রানী', look: 'queen' },
  narrator: { name: '', look: null },
};

const s = (who, text) => ({ who, text });

export const PROLOGUE = [
  s('thakuma', 'আয় দাদুভাই, প্রদীপের কাছে ঘেঁষে বস। আজ তোকে লালকমল আর নীলকমলের গল্প বলি।'),
  s('thakuma', 'এক যে ছিল রাজা। রাজার দুই রানী — একজন মানুষ, আর একজন... মানুষের রূপ ধরা রাক্ষসী।'),
  s('thakuma', 'মানুষ-রানীর কোল আলো করে এল লালকমল, আর রাক্ষসী রানীর ঘরে জন্মাল নীলকমল।'),
  s('thakuma', 'রক্ত আলাদা হলে কী হবে, দুই ভাই যেন এক বোঁটার দুটি পদ্ম। একজনের গায়ে আঁচড় লাগলে অন্যজনের চোখে জল।'),
  s('thakuma', 'একদিন রাক্ষসী রানী স্বরূপ ধরল। রাজ্যের ঘরে ঘরে নামল ভয়। আর সেই রাতেই দুই ভাই পথে বেরোল...'),
];

/*
  A chapter is a path along +x and a list of steps that run in order:
    say    – dialogue          walk  – go to a marker
    fight  – clear enemies     riddle / choice – answer in dialogue
    boss   – boss fight
*/
export const CHAPTERS = [
  {
    id: 1,
    title: 'অজয়নগরের রাত',
    sub: 'গ্রামে নেমেছে ভূতের দল',
    env: 'village',
    music: 'village',
    length: 92,
    treasures: [[18, -8], [47, 8], [74, -8]],
    steps: [
      { type: 'say', lines: [
        s('lal', 'নীলু, শুনছিস? গ্রামের দিক থেকে কান্না আসছে।'),
        s('nil', 'কান্না না দাদা, ওটা নাকি সুরে হাসি। ভূত! আমার রাক্ষস-রক্ত গন্ধ পায়।'),
        s('lal', 'তাহলে চল। তলোয়ার আমার, গায়ের জোর তোর।'),
      ] },
      { type: 'walk', x: 16, label: 'গ্রামের দিকে এগোও' },
      { type: 'fight', x: 22, label: 'মামদো ভূত তাড়াও', waves: [['mamdo', 'mamdo'], ['mamdo', 'mamdo', 'mamdo']] },
      { type: 'say', lines: [
        s('nil', 'দাদা, বিপদে পড়লে জায়গা বদল কর! আমার গর্জনে ওরা থমকে যায়।'),
        s('lal', 'আর আমার ঘূর্ণি তলোয়ারে একসঙ্গে সবাই কাবু।'),
      ] },
      { type: 'walk', x: 45, label: 'ধানখেতের পথ ধরো' },
      { type: 'fight', x: 50, label: 'পেত্নীদের হারাও', waves: [['mamdo', 'petni'], ['petni', 'mamdo', 'mamdo']] },
      { type: 'walk', x: 70, label: 'বুড়ো বটতলায় যাও' },
      { type: 'fight', x: 74, label: 'বটতলা মুক্ত করো', waves: [['mecho', 'mecho'], ['petni', 'mecho', 'mamdo', 'mamdo']] },
      { type: 'walk', x: 84, label: 'বটগাছের নিচে দাঁড়াও' },
      { type: 'say', lines: [
        s('bird', 'ওগো ব্যাঙ্গমী, গাছতলায় কারা? রাজার দুই ছেলে নাকি?'),
        s('birdi', 'হ্যাঁ গো। রাক্ষসী রানীকে মারতে চায়। কিন্তু তলোয়ারে তো সে মরবে না!'),
        s('bird', 'তার প্রাণ আছে এক ভোমরার ভেতর। ভোমরা আছে সোনার কৌটোয়, কৌটো আছে রাক্ষসপুরীর দিঘির তলায়।'),
        s('birdi', 'আর দিঘির পথ জানে কেবল ঘুমন্তপুরীর রাজকন্যা। যাও বাছা, শেওড়া বন পেরিয়ে যাও।'),
        s('lal', 'ধন্য হলাম, ব্যাঙ্গমা দাদা। চল নীলু, শেওড়া বন।'),
      ] },
    ],
  },
  {
    id: 2,
    title: 'শেওড়া বন',
    sub: 'ব্রহ্মদৈত্যের গাছ আর খোক্ষসের ডেরা',
    env: 'forest',
    music: 'forest',
    length: 104,
    treasures: [[14, 8], [52, -8], [80, 8]],
    steps: [
      { type: 'walk', x: 14, label: 'বনের ভেতরে যাও' },
      { type: 'fight', x: 20, label: 'শাঁকচুন্নিদের হারাও', waves: [['petni', 'petni'], ['mecho', 'petni', 'mecho']] },
      { type: 'walk', x: 40, label: 'বেলগাছের কাছে যাও' },
      { type: 'say', lines: [
        s('brahmo', 'হুঁ হুঁ হুঁ! আমার বেলতলা দিয়ে কে যায়? আমি ব্রহ্মদৈত্য, গলায় পৈতে, পায়ে খড়ম।'),
        s('lal', 'প্রণাম ঠাকুর। আমরা পথিক, রাক্ষসী রানীর খোঁজে যাচ্ছি।'),
        s('brahmo', 'মুখের কথায় হবে না। গায়ের জোর দেখাও, তবে পথ ছাড়ব।'),
      ] },
      { type: 'boss', x: 46, label: 'ব্রহ্মদৈত্যের পরীক্ষা', boss: 'brahmo' },
      { type: 'say', lines: [
        s('brahmo', 'বাহ্! বহুদিন পরে এমন বীর দেখলাম। এই নাও আশীর্বাদ — তোমাদের প্রাণ আরও শক্ত হোক।'),
        s('brahmo', 'সামনে খোক্ষসদের ডেরা। ওরা রাতে প্রশ্ন করে। মনে রেখো — নীলকমল জেগে আছে জানলে ওরা ভয় পায়।'),
      ], bless: 25 },
      { type: 'walk', x: 66, label: 'ভাঙা ঘরে রাত কাটাও' },
      { type: 'say', lines: [
        s('narrator', 'রাত দুপুর। নীলকমল জেগে পাহারায়, তারপর লালকমলের পালা। দরজার বাইরে খড়খড় শব্দ...'),
        s('khokkhos', 'ঘরে কে জাগে রে? অ্যাঁ? কে জাগে?'),
      ] },
      { type: 'riddle', who: 'khokkhos', question: 'খোক্ষস জানতে চায় — কে জাগে? কী উত্তর দেবে?', answers: [
        { text: '“নীলকমলের আগে লালকমল জাগে, আর জাগে তরোয়াল!”', good: false },
        { text: '“লালকমলের আগে নীলকমল জাগে, আর জাগে তরোয়াল!”', good: true },
        { text: '“কেউ জাগে না, সবাই ঘুমায়।”', good: false },
      ],
        good: [s('khokkhos', 'ওরে বাবা! নীলকমল! রাক্ষস-রানীর ব্যাটা জেগে আছে! ভয়ে আমার হাঁটু কাঁপে!')],
        bad: [s('khokkhos', 'হি হি হি! নীলকমল জাগে না! আয় রে খোক্ষসের দল, আজ পেট ভরে খাব!')],
      },
      { type: 'fight', x: 72, label: 'খোক্ষসের ঝাঁক ঠেকাও', waves: [['khokkhos', 'khokkhos'], ['khokkhos', 'khokkhos', 'khokkhos']], riddleWaves: true },
      { type: 'boss', x: 90, label: 'খোক্ষস সর্দার', boss: 'khokkhosBoss' },
      { type: 'say', lines: [
        s('khokkhos', 'মরলাম রে... ঘুমন্তপুরী ওই টিলার ওপারে... সেখানে সবাই পাথরের মতো ঘুমোয়...'),
        s('nil', 'দেখলি দাদা, নামেই কাজ হয়।'),
        s('lal', 'নামে ভয় পায়, কিন্তু হারে তলোয়ারে।'),
      ] },
    ],
  },
  {
    id: 3,
    title: 'ঘুমন্তপুরী',
    sub: 'সোনার কাঠি, রূপার কাঠি',
    env: 'palace',
    music: 'palace',
    length: 96,
    treasures: [[24, -8], [50, 8], [68, -8]],
    steps: [
      { type: 'say', lines: [
        s('lal', 'হাতিশালে হাতি ঘুমায়, ঘোড়াশালে ঘোড়া। পাহারাদার দাঁড়িয়ে দাঁড়িয়ে নাক ডাকছে।'),
        s('nil', 'এই ঘুম জাদুর ঘুম। আর যারা জেগে আছে, তারা মানুষ নয়।'),
      ] },
      { type: 'walk', x: 18, label: 'সিংহদুয়ার পেরোও' },
      { type: 'fight', x: 24, label: 'রাক্ষস প্রহরী হারাও', waves: [['rakshas'], ['mamdo', 'rakshas', 'mamdo']] },
      { type: 'walk', x: 46, label: 'নাটমন্দিরে যাও' },
      { type: 'fight', x: 52, label: 'নাটমন্দির মুক্ত করো', waves: [['petni', 'petni', 'khokkhos'], ['rakshas', 'khokkhos', 'khokkhos']] },
      { type: 'walk', x: 66, label: 'অন্দরমহলে যাও' },
      { type: 'fight', x: 70, label: 'শেষ প্রহরীদের হারাও', waves: [['rakshas', 'rakshas'], ['mecho', 'mecho', 'petni', 'petni']] },
      { type: 'walk', x: 85, label: 'ঘুমন্ত রাজকন্যার কাছে যাও' },
      { type: 'say', lines: [
        s('narrator', 'সোনার খাটে রাজকন্যা ঘুমিয়ে। মাথার কাছে একটি সোনার কাঠি, পায়ের কাছে একটি রূপার কাঠি।'),
        s('lal', 'ব্যাঙ্গমী বলেছিল — রূপায় ঘুম, সোনায় জাগরণ।'),
      ] },
      { type: 'riddle', who: 'lal', question: 'কোন কাঠি রাজকন্যার কপালে ছোঁয়াবে?', retry: true, answers: [
        { text: 'রূপার কাঠি', good: false },
        { text: 'সোনার কাঠি', good: true },
      ],
        good: [
          s('princess', 'কতকাল ঘুমিয়েছি! তোমরা কে? পালাও — রাক্ষসী রানী ফিরলে রক্ষা নেই।'),
          s('lal', 'পালাতে আসিনি। দিঘির পথ বলো, প্রাণভোমরা চাই।'),
          s('princess', 'রাক্ষসপুরীর কালো দিঘি। এক ডুবে, এক নিশ্বাসে কৌটো তুলতে হয়। সোনার কাঠিটা নিয়ে যাও, পথ দেখাবে।'),
        ],
        bad: [s('narrator', 'রূপার কাঠি ছোঁয়াতেই ঘুম আরও গভীর হল। দীর্ঘশ্বাস ফেলে কাঠিটা রেখে দিলে।')],
      },
    ],
  },
  {
    id: 4,
    title: 'রাক্ষসপুরী',
    sub: 'কালো দিঘির প্রাণভোমরা',
    env: 'lair',
    music: 'lair',
    length: 76,
    treasures: [[14, -8], [30, 8], [44, -8]],
    steps: [
      { type: 'walk', x: 12, label: 'হাড়ের পাহাড় পেরোও' },
      { type: 'fight', x: 18, label: 'রাক্ষসের পাল ঠেকাও', waves: [['rakshas', 'khokkhos', 'khokkhos'], ['rakshas', 'rakshas', 'petni']] },
      { type: 'walk', x: 34, label: 'কালো দিঘির দিকে যাও' },
      { type: 'fight', x: 38, label: 'দিঘির পাহারা ভাঙো', waves: [['mecho', 'mecho', 'mecho'], ['rakshas', 'petni', 'petni', 'mamdo']] },
      { type: 'walk', x: 52, label: 'দিঘিতে ডুব দাও' },
      { type: 'say', lines: [
        s('narrator', 'এক ডুব, এক নিশ্বাস। লালকমল উঠে এল হাতে সোনার কৌটো — ভেতরে গুনগুন করছে কালো ভোমরা।'),
        s('queen', 'কে রে! কে ছুঁল আমার কৌটো! নীল... তুই? আমার পেটের ছেলে হয়ে আমার সঙ্গে শত্রুতা?'),
        s('nil', 'মা, তুমি মানুষের ঘর ভেঙেছ। আমার দাদার মাকে কাঁদিয়েছ। আমি ন্যায়ের দিকে।'),
        s('queen', 'তবে দুটোকেই খাব! হাঁউ মাঁউ খাঁউ!'),
      ] },
      { type: 'boss', x: 60, label: 'ভোমরা ধরো! রানীর প্রাণ ওতেই', boss: 'queen' },
      { type: 'say', lines: [
        s('narrator', 'ভোমরা গুঁড়িয়ে যেতেই বিকট চিৎকারে রাক্ষসী রানী লুটিয়ে পড়ল। রাক্ষসপুরীর আঁধার কেটে ভোর হল।'),
        s('nil', 'দাদা... আমার গায়েও তো ওর রক্ত।'),
        s('lal', 'রক্তে কী আসে যায়? তুই আমার ভাই। লালকমল আর নীলকমল — চিরকাল।'),
        s('thakuma', 'তারপর দুই ভাই রাজকন্যাকে নিয়ে দেশে ফিরল, আর রাজ্যে সাত দিন সাত রাত উৎসব হল।'),
        s('thakuma', 'আমার কথাটি ফুরোলো, নটে গাছটি মুড়োলো। এবার ঘুমো দাদুভাই।'),
      ] },
    ],
  },
];
