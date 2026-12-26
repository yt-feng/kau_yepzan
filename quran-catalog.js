/*
Recitation by Muhammad Jumah for OpenDua.
OpenDua dataset v0.0.5 (https://opendua.org), by Ihsan Labs at the Human Development Fund. Based on Hisn al-Muslim by Sa'id ibn Ali ibn Wahf al-Qahtani. OpenDua editorial text, dataset structure and the recitation by Muhammad Jumah are licensed CC BY 4.0. OpenDua makes no ownership claim over the underlying religious texts.
https://creativecommons.org/licenses/by/4.0/
Source entries https://opendua.org/dua/{slug}
Original recordings https://audio.opendua.org/hisn/v0.0.3/
Adaptations include verse boundaries and brief multilingual study prompts.
No endorsement by OpenDua, Ihsan Labs or the Human Development Fund.
*/
(function (root) {
  // Seconds refer to the original, uncut MP3. Cue 0 is the unnumbered basmala.
  // OD-001 repeats a short phrase in performance. The written prayer appears once.
  root.QuranCatalog = [
    {
      id: "112", kind: "surah", title: ["Al-Ikhlāṣ", "忠诚章", "سورة الإخلاص"],
      slug: "before-sleeping-1", source: "Qur’an 112 · Hisn al-Muslim 99",
      audio: "assets/quran/OD-099.mp3",
      cues: [
        { n: 0, start: 0, end: 5.17, ar: "بسم الله الرحمن الرحيم",
          hint: ["In Allah’s name", "奉真主之名", "البسملة"] },
        { n: 1, start: 5.17, end: 8.86, ar: "قُلْ هُوَ اللَّهُ أَحَدٌ",
          hint: ["Allah is One", "真主独一", "وحدانية الله"] },
        { n: 2, start: 8.86, end: 11.98, ar: "اللَّهُ الصَّمَدُ",
          hint: ["All depend on Him", "万物都仰赖他", "افتقار الخلق إلى الله"] },
        { n: 3, start: 11.98, end: 15.6, ar: "لَمْ يَلِدْ وَلَمْ يُولَدْ",
          hint: ["He neither begets nor was born", "他没有子嗣，也无父母", "تنزّه الله عن الوالد والولد"] },
        { n: 4, start: 15.6, end: 20.61, ar: "وَلَمْ يَكُن لَّهُ كُفُواً أَحَدٌ",
          hint: ["None is His equal", "没有谁能与他匹敌", "لا مثيل له"] }
      ]
    },
    {
      id: "113", kind: "surah", title: ["Al-Falaq", "曙光章", "سورة الفلق"],
      slug: "before-sleeping-1", source: "Qur’an 113 · Hisn al-Muslim 99",
      audio: "assets/quran/OD-099.mp3",
      cues: [
        { n: 0, start: 20.61, end: 25.45, ar: "بسم الله الرحمن الرحيم",
          hint: ["In Allah’s name", "奉真主之名", "البسملة"] },
        { n: 1, start: 25.45, end: 29.58, ar: "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ",
          hint: ["I seek refuge with the Lord of daybreak", "我求曙光之主庇护", "الاستعاذة برب الفلق"] },
        { n: 2, start: 29.58, end: 33.43, ar: "مِن شَرِّ مَا خَلَقَ",
          hint: ["From the evil of what He created", "免受被造物之害", "الاستعاذة من شر ما خلق"] },
        { n: 3, start: 33.43, end: 38.66, ar: "وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ",
          hint: ["From the harm of gathering darkness", "免受夜幕降临时的伤害", "شر الليل إذا أظلم"] },
        { n: 4, start: 38.66, end: 45.04, ar: "وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ",
          hint: ["From the evil of those who blow on knots", "免受在绳结上吹气者之害", "شر النفاثات في العقد"] },
        { n: 5, start: 45.04, end: 50.94, ar: "وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ",
          hint: ["From the harm of an envious person", "免受嫉妒者之害", "شر الحاسد إذا حسد"] }
      ]
    },
    {
      id: "114", kind: "surah", title: ["An-Nās", "世人章", "سورة الناس"],
      slug: "before-sleeping-1", source: "Qur’an 114 · Hisn al-Muslim 99",
      audio: "assets/quran/OD-099.mp3",
      cues: [
        { n: 0, start: 50.94, end: 55.72, ar: "بسم الله الرحمن الرحيم",
          hint: ["In Allah’s name", "奉真主之名", "البسملة"] },
        { n: 1, start: 55.72, end: 62.62, ar: "قُلْ أَعُوذُ بِرَبِّ النَّاسِ",
          hint: ["I seek refuge with the Lord of humankind", "我求世人之主庇护", "الاستعاذة برب الناس"] },
        { n: 2, start: 62.62, end: 67.9, ar: "مَلِكِ النَّاسِ",
          hint: ["The King of humankind", "世人的君王", "ملك الناس"] },
        { n: 3, start: 67.9, end: 73.26, ar: "إِلَهِ النَّاسِ",
          hint: ["The God of humankind", "世人所崇拜的主", "إله الناس"] },
        { n: 4, start: 73.26, end: 80.4, ar: "مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ",
          hint: ["From the evil of the retreating whisperer", "免受潜藏的低语者之害", "شر الوسواس الخناس"] },
        { n: 5, start: 80.4, end: 87.04, ar: "الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ",
          hint: ["Whispers in people’s hearts", "在世人心中低语", "الوسوسة في صدور الناس"] },
        { n: 6, start: 87.04, end: 92.066, ar: "مِنَ الْجِنَّةِ وَ النَّاسِ",
          hint: ["From jinn and humankind", "来自精灵和人类", "من الجن والإنس"] }
      ]
    },
    {
      id: "OD-121", kind: "dua", title: ["When worried", "忧虑时", "عند الهم والحزن"],
      slug: "times-of-worry-and-grief-2", source: "Hisn al-Muslim 121",
      audio: "assets/quran/OD-121.mp3",
      cues: [
        { n: 1, start: 0, end: 20.314833, ar: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْبُخْلِ وَالْجُبْنِ، وَضَلَعِ الدَّيْنِ وَغَلَبَةِ الرِّجَالِ",
          hint: ["Seeking refuge from worry and sorrow", "求真主庇护，免于忧愁", "الاستعاذة من الهم والحزن"] }
      ]
    },
    {
      id: "OD-139", kind: "dua", title: ["Facing difficulty", "遇到困难时", "عند تعسّر الأمور"],
      slug: "when-you-find-something-becoming-difficult-for-you", source: "Hisn al-Muslim 139",
      audio: "assets/quran/OD-139.mp3",
      cues: [
        { n: 1, start: 0, end: 13.457708, ar: "اللَّهُمَّ لاَ سَهْلَ إِلاَّ مَا جَعَلْتَهُ سَهْلاً، وَأَنْتَ تَجْعَلُ الْحَزْنَ إِذَا شِئْتَ سَهْلاً",
          hint: ["Asking Allah for ease", "求真主化难为易", "سؤال الله تيسير الصعب"] }
      ]
    },
    {
      id: "OD-001", kind: "dua", title: ["Waking up", "醒来时", "عند الاستيقاظ"],
      slug: "when-you-wake-up-1", source: "Hisn al-Muslim 1",
      audio: "assets/quran/OD-001.mp3",
      cues: [
        { n: 1, start: 0, end: 16.006042, ar: "الْحَمْدُ للَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا، وَإِلَيْهِ النُّشُورُ",
          hint: ["Praise for life and remembrance of resurrection", "赞颂真主赐予生命，记起复活", "حمد الله على الحياة وتذكّر النشور"] }
      ]
    },
    {
      id: "OD-017", kind: "dua", title: ["Leaving home", "出门时", "عند الخروج من المنزل"],
      slug: "when-leaving-the-home-2", source: "Hisn al-Muslim 17",
      audio: "assets/quran/OD-017.mp3",
      cues: [
        { n: 1, start: 0, end: 18.170375, ar: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ أَنْ أَضِلَّ، أَوْ أُضَلَّ، أَوْ أَزِلَّ، أَوْ أُزَلَّ، أَوْ أَظْلِمَ، أَوْ أُظْلَمَ، أَوْ أَجْهَلَ، أَوْ يُجْهَلَ عَلَيَّ",
          hint: ["Seeking refuge from going astray or doing wrong", "求真主庇护，免于迷途和不义", "الاستعاذة من الضلال والظلم"] }
      ]
    },
    {
      id: "OD-180", kind: "dua", title: ["After eating", "饭后", "بعد الطعام"],
      slug: "after-eating-1", source: "Hisn al-Muslim 180",
      audio: "assets/quran/OD-180.mp3",
      cues: [
        { n: 1, start: 0, end: 14.850875, ar: "الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَذَا، وَرَزَقَنِيهِ، مِنْ غَيْرِ حَوْلٍ مِنِّي وَلاَ قُوَّةٍ",
          hint: ["Praising Allah for the food He provided", "赞颂真主赐予食物", "حمد الله على ما رزق من طعام"] }
      ]
    },
    {
      id: "OD-193", kind: "dua", title: ["When angry", "生气时", "عند الغضب"],
      slug: "anger", source: "Hisn al-Muslim 193",
      audio: "assets/quran/OD-193.mp3",
      cues: [
        { n: 1, start: 0, end: 5.569958, ar: "أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ",
          hint: ["Seeking refuge in Allah from Satan", "求真主庇护，远离恶魔", "الاستعاذة بالله من الشيطان"] }
      ]
    },
    {
      id: "OD-097", kind: "dua", title: ["At dusk", "傍晚时", "عند المساء"],
      slug: "morning-and-evening-23", source: "Hisn al-Muslim 97",
      audio: "assets/quran/OD-097.mp3",
      cues: [
        { n: 1, start: 0, end: 8.694542, ar: "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ",
          hint: ["Seeking refuge in Allah’s perfect words", "借真主完美的言辞求庇护", "الاستعاذة بكلمات الله التامات"] }
      ]
    }
  ];
})(typeof window === 'undefined' ? globalThis : window);
