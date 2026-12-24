// Night stages, pure data. Written by make-stages.mjs, adjust.mjs (extra) and merge.mjs (stars).
// stars: [ropes left for 2 stars, ropes left for 3 stars]; 1 star for clearing. extra: rope correction for heights <610 / <720 / >=720.
export const NIGHT_STAGES = {
 "n1_1": {
  "night": 1,
  "pos": 1,
  "name": "ふうせん よこちょう",
  "line": "ふうせん 7こ わる！",
  "time": 75,
  "loops": 13,
  "tall": 0,
  "events": [],
  "thorns": 0,
  "colors": 3,
  "pieces": [
   {
    "t": "balloon",
    "u": 0.2,
    "v": 0.2
   },
   {
    "t": "balloon",
    "u": 0.8,
    "v": 0.35
   },
   {
    "t": "balloon",
    "u": 0.45,
    "v": 0.75
   }
  ],
  "goal": {
   "type": "balloon",
   "n": 7
  },
  "card": [
   "ふうせんだ！",
   "ぶつけると まわりも ぱーん"
  ],
  "pic": "きんとと → ふうせん → ほしと まわりの こが とびあがる",
  "smile": "おびえた ふうせんが ぷるぷる",
  "stars": [
   2,
   4
  ]
 },
 "n1_2": {
  "night": 1,
  "pos": 2,
  "name": "かべぎわ どおり",
  "line": "かべドン 8かい！",
  "time": 75,
  "loops": 12,
  "tall": 0,
  "events": [],
  "thorns": 0,
  "colors": 3,
  "herd": 1.05,
  "pieces": [],
  "goal": {
   "type": "bank",
   "n": 8
  },
  "card": [
   "かべドン！",
   "かべで はねて なかまに どん"
  ],
  "pic": "やじるしが かべで おれて ハート",
  "smile": "やたいの かべが どんと ゆれる",
  "stars": [
   3,
   5
  ]
 },
 "n1_3": {
  "night": 1,
  "pos": 3,
  "name": "たいこの ひろば",
  "line": "たいこを 12かい どん！",
  "time": 75,
  "loops": 11,
  "tall": 10,
  "events": [],
  "thorns": 0,
  "colors": 3,
  "pieces": [
   {
    "t": "drum",
    "u": 0.3,
    "v": 0.32
   },
   {
    "t": "drum",
    "u": 0.7,
    "v": 0.68
   }
  ],
  "goal": {
   "type": "drum",
   "n": 12
  },
  "card": [
   "たいこだ！",
   "はねかえって もっと とぶよ"
  ],
  "pic": "とぶ こ → たいこ → おれた やじるし",
  "smile": "たいこが にっこり してから どん",
  "stars": [
   3,
   5
  ]
 },
 "n1_4": {
  "night": 1,
  "pos": 4,
  "name": "なかまの わ",
  "line": "×16を 4かい！",
  "time": 75,
  "loops": 10,
  "tall": 0,
  "events": [],
  "thorns": 0,
  "colors": 3,
  "pieces": [],
  "goal": {
   "type": "combo",
   "mult": 16,
   "n": 4
  },
  "card": [
   "なかまを たくさん！",
   "ならんだ こを とおろう"
  ],
  "pic": "ハート3つの れつと ×16",
  "smile": "れつに なった こが てを ふる",
  "stars": [
   3,
   5
  ],
  "extra": [
   2,
   1,
   -1
  ]
 },
 "n1_5": {
  "night": 1,
  "pos": 5,
  "name": "くりと ふうせん",
  "line": "ふうせん 8こ わる！",
  "time": 75,
  "loops": 15,
  "tall": 20,
  "events": [],
  "thorns": 4,
  "colors": 3,
  "pieces": [
   {
    "t": "balloon",
    "u": 0.15,
    "v": 0.15
   },
   {
    "t": "balloon",
    "u": 0.85,
    "v": 0.5
   },
   {
    "t": "balloon",
    "u": 0.2,
    "v": 0.85
   }
  ],
  "goal": {
   "type": "balloon",
   "n": 8
  },
  "card": [
   "くりに ちゅうい！",
   "5ひきで おすと こわせる"
  ],
  "pic": "くりの むこうに ふうせん",
  "smile": "ふうせんが くりを みて あおざめる",
  "stars": [
   4,
   7
  ]
 },
 "n1_6": {
  "night": 1,
  "pos": 6,
  "name": "とりい くぐり",
  "line": "とりいを 7かい くぐる！",
  "time": 75,
  "loops": 15,
  "tall": 10,
  "events": [],
  "thorns": 0,
  "colors": 3,
  "pieces": [
   {
    "t": "gate",
    "u": 0.5,
    "v": 0.3,
    "a": 0
   },
   {
    "t": "gate",
    "u": 0.25,
    "v": 0.72,
    "a": 1.5708
   }
  ],
  "goal": {
   "type": "gate",
   "n": 7
  },
  "card": [
   "とりいだ！",
   "くぐると ×2"
  ],
  "pic": "とぶ こ → とりい → ×2",
  "smile": "くぐった こが ぺこりと おじぎ",
  "stars": [
   5,
   8
  ]
 },
 "n1_7": {
  "night": 1,
  "pos": 7,
  "name": "いがぐり だいこ",
  "line": "かべドン 8かい！",
  "time": 75,
  "loops": 13,
  "tall": -10,
  "events": [],
  "thorns": 4,
  "colors": 3,
  "pieces": [
   {
    "t": "drum",
    "u": 0.5,
    "v": 0.5,
    "sway": 90
   }
  ],
  "goal": {
   "type": "bank",
   "n": 8
  },
  "card": [
   "くりと たいこ！",
   "たいこも かべと おなじ"
  ],
  "pic": "たいこで はねて なかまに どん",
  "smile": "たいこが くりを はじいて とくいがお",
  "stars": [
   2,
   4
  ],
  "extra": [
   0,
   0,
   1
  ]
 },
 "n1_8": {
  "night": 1,
  "pos": 8,
  "name": "だるま たいしょう",
  "line": "だるまに 4かい あてる！",
  "time": 75,
  "loops": 16,
  "tall": 20,
  "events": [],
  "thorns": 0,
  "colors": 3,
  "pieces": [
   {
    "t": "boss",
    "u": 0.5,
    "v": 0.42,
    "c": 0,
    "need": "colour",
    "sway": 70
   }
  ],
  "goal": {
   "type": "boss",
   "n": 4
  },
  "card": [
   "だるま たいしょう！",
   "かおの いろを ぶつけよう"
  ],
  "pic": "だるまの おなかの いろ = とばす こ",
  "smile": "あたると かおの いろが くるり、さいごは わらって りょうめが はいる",
  "stars": [
   7,
   10
  ]
 },
 "n2_1": {
  "night": 2,
  "pos": 1,
  "name": "ねぼすけ ながや",
  "line": "ねぼすけを 6ひき おこす！",
  "time": 90,
  "loops": 11,
  "tall": 20,
  "events": [],
  "thorns": 0,
  "colors": 3,
  "pieces": [
   {
    "t": "sleeper",
    "u": 0.2,
    "v": 0.22,
    "c": 0
   },
   {
    "t": "sleeper",
    "u": 0.8,
    "v": 0.45,
    "c": 1
   },
   {
    "t": "sleeper",
    "u": 0.4,
    "v": 0.8,
    "c": 2
   }
  ],
  "sleeperColours": true,
  "goal": {
   "type": "wake",
   "n": 6
  },
  "card": [
   "ねぼすけだ！",
   "おなじ いろなら いっぱつ"
  ],
  "pic": "ねている こ + おなじ いろ → ぱっ",
  "smile": "はなちょうちんが ぱちんと われる",
  "stars": [
   3,
   5
  ]
 },
 "n2_2": {
  "night": 2,
  "pos": 2,
  "name": "ぎゅっと いっせい",
  "line": "いっせい 3かい！",
  "time": 90,
  "loops": 16,
  "tall": 20,
  "events": [],
  "thorns": 0,
  "colors": 3,
  "herd": 1.05,
  "pieces": [],
  "goal": {
   "type": "gang",
   "n": 3
  },
  "card": [
   "ぎゅっと まとめて！",
   "まとめてから ぶつけよう"
  ],
  "pic": "1) おなじ いろ 3ひきを わで かこむ 2) そこへ とばす",
  "smile": "たばが いっせいに ばんざい",
  "stars": [
   7,
   11
  ]
 },
 "n2_3": {
  "night": 2,
  "pos": 3,
  "name": "ちょうちん ともし",
  "line": "ちょうちんを 5こ ともす！",
  "time": 90,
  "loops": 16,
  "tall": 20,
  "events": [],
  "thorns": 0,
  "colors": 3,
  "pieces": [
   {
    "t": "lantern",
    "u": 0.15,
    "v": 0.18,
    "c": 0
   },
   {
    "t": "lantern",
    "u": 0.85,
    "v": 0.3,
    "c": 1
   },
   {
    "t": "lantern",
    "u": 0.5,
    "v": 0.72,
    "c": 2
   }
  ],
  "goal": {
   "type": "light",
   "n": 5
  },
  "card": [
   "ちょうちんだ！",
   "おなじ いろで ともるよ"
  ],
  "pic": "きいろの こ → きいろの ちょうちん → ひが つく",
  "smile": "ともると ちょうちんが ウインク",
  "stars": [
   6,
   9
  ]
 },
 "n2_4": {
  "night": 2,
  "pos": 4,
  "name": "ゆれる たいこ",
  "line": "ふうせん 8こ わる！",
  "time": 90,
  "loops": 16,
  "tall": 10,
  "events": [],
  "thorns": 0,
  "colors": 3,
  "pieces": [
   {
    "t": "drum",
    "u": 0.5,
    "v": 0.28,
    "sway": 110
   },
   {
    "t": "drum",
    "u": 0.5,
    "v": 0.7,
    "sway": -110
   },
   {
    "t": "balloon",
    "u": 0.12,
    "v": 0.1
   },
   {
    "t": "balloon",
    "u": 0.88,
    "v": 0.5
   },
   {
    "t": "balloon",
    "u": 0.15,
    "v": 0.9
   }
  ],
  "goal": {
   "type": "balloon",
   "n": 8
  },
  "card": [
   "たいこが ゆれるよ",
   "はねかえりを つかおう"
  ],
  "pic": "ゆれる たいこの ざんぞうと ふうせん",
  "smile": "たいこが おどりながら いどう",
  "stars": [
   3,
   6
  ]
 },
 "n2_5": {
  "night": 2,
  "pos": 5,
  "name": "いろとりい",
  "line": "いろとりいを 5かい！",
  "time": 90,
  "loops": 16,
  "tall": 10,
  "events": [],
  "thorns": 0,
  "colors": 3,
  "pieces": [
   {
    "t": "gate",
    "u": 0.5,
    "v": 0.18,
    "a": 0,
    "c": 0
   },
   {
    "t": "gate",
    "u": 0.22,
    "v": 0.55,
    "a": 1.5708,
    "c": 1
   },
   {
    "t": "gate",
    "u": 0.7,
    "v": 0.76,
    "a": 0.5,
    "c": 2
   }
  ],
  "goal": {
   "type": "gate",
   "n": 5
  },
  "card": [
   "いろの とりいだ！",
   "おなじ いろで くぐろう"
  ],
  "pic": "あかい こ → あかい とりい → ×2",
  "smile": "くぐると とりいの すずが しゃらん",
  "stars": [
   6,
   9
  ],
  "extra": [
   0,
   1,
   4
  ]
 },
 "n2_6": {
  "night": 2,
  "pos": 6,
  "name": "ぎょうれつ あいのり",
  "line": "ぎょうれつから 7ひき なかまに！",
  "time": 90,
  "loops": 16,
  "tall": 0,
  "events": [
   "parade",
   "parade",
   "parade",
   "parade",
   "parade",
   "parade",
   "parade",
   "parade",
   "parade",
   "parade",
   "parade",
   "parade",
   "parade",
   "parade"
  ],
  "thorns": 0,
  "colors": 4,
  "at": [
   [
    1,
    1
   ],
   [
    7,
    1
   ],
   [
    13,
    1
   ],
   [
    19,
    1
   ],
   [
    25,
    1
   ],
   [
    31,
    1
   ],
   [
    37,
    1
   ],
   [
    43,
    1
   ],
   [
    49,
    1
   ],
   [
    55,
    1
   ],
   [
    61,
    1
   ],
   [
    67,
    1
   ],
   [
    73,
    1
   ],
   [
    79,
    1
   ]
  ],
  "gap": 5,
  "pieces": [],
  "goal": {
   "type": "parade",
   "n": 7
  },
  "card": [
   "ぎょうれつだ！",
   "おなじ いろで れつに そって"
  ],
  "pic": "よこ れつと それに そう やじるし、ハート",
  "smile": "ついてくる こが はたを ふる",
  "stars": [
   6,
   8
  ],
  "extra": [
   0,
   2,
   -1
  ]
 },
 "n2_7": {
  "night": 2,
  "pos": 7,
  "name": "ねぼすけ やしき",
  "line": "ねぼすけを 6ひき おこす！",
  "time": 90,
  "loops": 11,
  "tall": 0,
  "events": [],
  "thorns": 3,
  "colors": 4,
  "pieces": [
   {
    "t": "drum",
    "u": 0.5,
    "v": 0.5
   },
   {
    "t": "sleeper",
    "u": 0.12,
    "v": 0.12,
    "c": 0
   },
   {
    "t": "sleeper",
    "u": 0.88,
    "v": 0.14,
    "c": 1
   },
   {
    "t": "sleeper",
    "u": 0.14,
    "v": 0.86,
    "c": 2
   },
   {
    "t": "sleeper",
    "u": 0.86,
    "v": 0.86,
    "c": 3
   }
  ],
  "sleeperColours": true,
  "goal": {
   "type": "wake",
   "n": 6
  },
  "card": [
   "よすみで ねてるよ",
   "くりに きをつけて"
  ],
  "pic": "よすみの ねぼすけ 4ひき",
  "smile": "ねがえりで まくらが ころん",
  "stars": [
   2,
   3
  ]
 },
 "n2_8": {
  "night": 2,
  "pos": 8,
  "name": "おばけ ちょうちん",
  "line": "おばけに 6かい あてる！",
  "time": 90,
  "loops": 16,
  "tall": 0,
  "events": [],
  "thorns": 0,
  "colors": 3,
  "pieces": [
   {
    "t": "boss",
    "u": 0.5,
    "v": 0.3,
    "need": "bounce",
    "path": [
     [
      0.5,
      0.3
     ],
     [
      0.22,
      0.62
     ],
     [
      0.78,
      0.72
     ],
     [
      0.75,
      0.2
     ],
     [
      0.3,
      0.18
     ]
    ]
   },
   {
    "t": "drum",
    "u": 0.5,
    "v": 0.72,
    "sway": 90
   }
  ],
  "goal": {
   "type": "boss",
   "n": 6
  },
  "card": [
   "おばけ ちょうちん！",
   "かべか たいこで はねてから"
  ],
  "pic": "かべで おれた やじるし → おばけ = まる、まっすぐ = ばつ",
  "smile": "したを だして にげる。まけると てれる",
  "stars": [
   5,
   9
  ],
  "extra": [
   0,
   2,
   4
  ]
 },
 "n3_1": {
  "night": 3,
  "pos": 1,
  "name": "おみこし わっしょい",
  "line": "おみこしを おやしろへ！",
  "time": 90,
  "loops": 15,
  "tall": 20,
  "events": [],
  "thorns": 0,
  "colors": 3,
  "pieces": [
   {
    "t": "mikoshi",
    "u": 0.5,
    "v": 0.6
   },
   {
    "t": "shrine",
    "u": 0.5,
    "v": 0.1
   }
  ],
  "goal": {
   "type": "carry",
   "n": 1
  },
  "card": [
   "おみこしだ！",
   "ぶつけた ほうへ すすむよ"
  ],
  "pic": "とぶ こ → おみこし → おやしろ。やじるし 2つ",
  "smile": "おみこしが わっしょいと はねる",
  "stars": [
   10,
   14
  ]
 },
 "n3_2": {
  "night": 3,
  "pos": 2,
  "name": "ふたごの よる",
  "line": "ふたご 7かい！",
  "time": 90,
  "loops": 15,
  "tall": 10,
  "events": [],
  "thorns": 0,
  "colors": 4,
  "pieces": [],
  "goal": {
   "type": "twin",
   "n": 7
  },
  "card": [
   "ふたごを とばそう",
   "すくない いろを 2ひき"
  ],
  "pic": "2ひきの おなじ いろ + 3ひきいじょうの ほか → 2ほんの やじるし",
  "smile": "ふたごが てを つないで とぶ",
  "stars": [
   4,
   6
  ]
 },
 "n3_3": {
  "night": 3,
  "pos": 3,
  "name": "よすみの あかり",
  "line": "ちょうちんを 4こ ともす！",
  "time": 90,
  "loops": 12,
  "tall": 20,
  "events": [],
  "thorns": 0,
  "colors": 4,
  "pieces": [
   {
    "t": "lantern",
    "u": 0.12,
    "v": 0.12,
    "c": 0
   },
   {
    "t": "lantern",
    "u": 0.88,
    "v": 0.12,
    "c": 1
   },
   {
    "t": "lantern",
    "u": 0.12,
    "v": 0.88,
    "c": 2
   },
   {
    "t": "lantern",
    "u": 0.88,
    "v": 0.88,
    "c": 3
   }
  ],
  "goal": {
   "type": "light",
   "n": 4
  },
  "card": [
   "よすみに あかり！",
   "4いろ そろえて"
  ],
  "pic": "4すみの 4しょくの ちょうちん",
  "smile": "ともるたび そらの ほしが ふえる",
  "stars": [
   4,
   7
  ],
  "extra": [
   2,
   -3,
   0
  ]
 },
 "n3_4": {
  "night": 3,
  "pos": 4,
  "name": "くりざかの みこし",
  "line": "おみこしを おやしろへ！",
  "time": 90,
  "loops": 14,
  "tall": 20,
  "events": [],
  "thorns": 2,
  "colors": 3,
  "pieces": [
   {
    "t": "mikoshi",
    "u": 0.35,
    "v": 0.4
   },
   {
    "t": "shrine",
    "u": 0.72,
    "v": 0.68,
    "path": [
     [
      0.8,
      0.8
     ],
     [
      0.2,
      0.85
     ],
     [
      0.8,
      0.15
     ],
     [
      0.2,
      0.15
     ],
     [
      0.5,
      0.5
     ]
    ]
   }
  ],
  "goal": {
   "type": "carry",
   "n": 1
  },
  "card": [
   "くりが じゃま！",
   "5ひきで おして こわそう"
  ],
  "pic": "くり → 5ひき → ばきーん → みち",
  "smile": "おみこしの うえの とりが あせる",
  "stars": [
   13,
   16
  ],
  "extra": [
   4,
   0,
   0
  ]
 },
 "n3_5": {
  "night": 3,
  "pos": 5,
  "name": "とりいと おおもの",
  "line": "おおもの 5ひき！",
  "time": 90,
  "loops": 10,
  "tall": 10,
  "events": [
   "giant",
   "giant",
   "giant",
   "giant",
   "giant",
   "giant",
   "giant",
   "giant",
   "giant",
   "giant",
   "giant",
   "giant",
   "giant",
   "giant"
  ],
  "thorns": 0,
  "colors": 3,
  "at": [
   [
    1,
    1
   ],
   [
    6,
    1
   ],
   [
    11,
    1
   ],
   [
    16,
    1
   ],
   [
    21,
    1
   ],
   [
    26,
    1
   ],
   [
    31,
    1
   ],
   [
    36,
    1
   ],
   [
    41,
    1
   ],
   [
    46,
    1
   ],
   [
    51,
    1
   ],
   [
    56,
    1
   ],
   [
    61,
    1
   ],
   [
    66,
    1
   ]
  ],
  "gap": 3,
  "strictGiant": true,
  "pieces": [
   {
    "t": "gate",
    "u": 0.5,
    "v": 0.35,
    "a": 0
   },
   {
    "t": "gate",
    "u": 0.5,
    "v": 0.7,
    "a": 0
   }
  ],
  "goal": {
   "type": "giant",
   "n": 5
  },
  "card": [
   "とりいと おおもの",
   "くぐって ぶつけると ×2"
  ],
  "pic": "とりいを くぐって おおものへ",
  "smile": "おおものが とりいに あたまを ぶつける",
  "stars": [
   4,
   5
  ]
 },
 "n3_6": {
  "night": 3,
  "pos": 6,
  "name": "すず まわり",
  "line": "すずを 3かい！",
  "time": 90,
  "loops": 15,
  "tall": -10,
  "events": [
   "bell"
  ],
  "thorns": 0,
  "colors": 4,
  "at": [
   [
    1,
    0
   ]
  ],
  "moveBell": true,
  "strictBell": true,
  "pieces": [
   {
    "t": "drum",
    "u": 0.25,
    "v": 0.45
   },
   {
    "t": "drum",
    "u": 0.75,
    "v": 0.6
   }
  ],
  "goal": {
   "type": "bell",
   "n": 3
  },
  "card": [
   "すずと たいこ",
   "たいこで はねて すずへ"
  ],
  "pic": "たいこで おれて すずへ とどく やじるし",
  "smile": "すずが くるくる にげる",
  "stars": [
   4,
   6
  ],
  "extra": [
   0,
   -1,
   0
  ]
 },
 "n3_7": {
  "night": 3,
  "pos": 7,
  "name": "おおまつり みこし",
  "line": "おみこしを おやしろへ！",
  "time": 90,
  "loops": 10,
  "tall": 0,
  "events": [],
  "thorns": 3,
  "colors": 4,
  "pieces": [
   {
    "t": "mikoshi",
    "u": 0.5,
    "v": 0.5
   },
   {
    "t": "shrine",
    "u": 0.15,
    "v": 0.1,
    "path": [
     [
      0.15,
      0.1
     ],
     [
      0.85,
      0.9
     ],
     [
      0.15,
      0.9
     ],
     [
      0.85,
      0.1
     ],
     [
      0.5,
      0.08
     ]
    ]
   },
   {
    "t": "drum",
    "u": 0.15,
    "v": 0.55
   },
   {
    "t": "drum",
    "u": 0.85,
    "v": 0.45
   }
  ],
  "goal": {
   "type": "carry",
   "n": 1
  },
  "card": [
   "おおきな おまつり！",
   "たいこも つかって はこぼう"
  ],
  "pic": "おみこし・たいこ 2つ・おやしろ",
  "smile": "かんせいで みこしから かみふぶき",
  "stars": [
   6,
   9
  ],
  "extra": [
   -1,
   0,
   4
  ]
 },
 "n3_8": {
  "night": 3,
  "pos": 8,
  "name": "かみなり おやじ",
  "line": "かみなりに 7かい あてる！",
  "time": 90,
  "loops": 10,
  "tall": 10,
  "events": [],
  "thorns": 0,
  "colors": 3,
  "pieces": [
   {
    "t": "boss",
    "u": 0.5,
    "v": 0.25,
    "need": "pal",
    "path": [
     [
      0.5,
      0.25
     ],
     [
      0.8,
      0.55
     ],
     [
      0.5,
      0.8
     ],
     [
      0.2,
      0.55
     ]
    ]
   },
   {
    "t": "drum",
    "u": 0.12,
    "v": 0.2
   },
   {
    "t": "drum",
    "u": 0.88,
    "v": 0.82
   }
  ],
  "goal": {
   "type": "boss",
   "n": 7
  },
  "card": [
   "かみなり おやじ！",
   "なかまを つれて ぶつけよう"
  ],
  "pic": "ハート → そのまま かみなり = まる、ひとり = ばつ",
  "smile": "たいこが はねて、さいごは へそを かくして てれる",
  "stars": [
   2,
   5
  ]
 }
};
