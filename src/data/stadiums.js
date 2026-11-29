// Stadium facts shown on the result screen, keyed by stadium name in clubs.js.
// Checked against Wikipedia, Stadium Guide, StadiumDB and news reports (Nov 2026).
// Each entry has English facts and a Hebrew version (he): name, city and facts.

import EN from './facts/en.js';
import ES from './facts/es.js';
import IT from './facts/it.js';
import DE from './facts/de.js';
import AR from './facts/ar.js';
import FR from './facts/fr.js';

export const STADIUM_INFO = {
  'Estadio La Cartuja': {
    opened: 1999, seats: 70000, approx: true,
    facts: [
      'Real Betis’ temporary home while the Benito Villamarín is rebuilt.',
      'Built for the 1999 World Athletics Championships, on the Isla de la Cartuja by the Guadalquivir.',
    ],
    he: { name: 'אצטדיון לה קרטוחה', city: 'סביליה', facts: [
      'הבית הזמני של בטיס, בזמן שהבניטו וייאמרין נבנה מחדש.',
      'נבנה לאליפות העולם באתלטיקה 1999, על האי לה קרטוחה ליד נהר הגוואדלקיביר.',
    ] },
  },
  'Rehovot Stadium': {
    opened: 2026, seats: 6000, approx: true,
    facts: [
      'Brand new: Hapoel Ramat Gan christened it in July 2026, back in the top flight after 13 years.',
      'Ramat Gan host here until the old national stadium in Ramat Gan meets top-flight standards.',
    ],
    he: { name: 'אצטדיון רחובות', city: 'רחובות', facts: [
      'חדש לגמרי: הפועל רמת גן חנכה אותו ביולי 2026, בחזרה לליגת העל אחרי 13 שנה.',
      'רמת גן מארחת כאן עד שהאצטדיון הלאומי לשעבר ברמת גן יעמוד בדרישות ליגת העל.',
    ] },
  },
  ...EN, ...ES, ...IT, ...DE, ...AR, ...FR,
  'Bloomfield Stadium': {
    opened: 1962,
    seats: 29400,
    facts: [
      'Built in eastern Jaffa, on the site of Hapoel Tel Aviv’s old Basa ground.',
      'Named after the Canadian brothers Bernard and Louis Bloomfield, whose charity helped pay for it.',
      'Closed from 2016 to 2019 for a rebuild that roughly doubled it to about 29,400 seats. Its clubs played in Petah Tikva and Netanya meanwhile.',
      'Home to three clubs: Maccabi Tel Aviv, Hapoel Tel Aviv and Bnei Yehuda.',
    ],
    he: {
      name: 'אצטדיון בלומפילד',
      city: 'תל אביב־יפו',
      facts: [
        'נבנה במזרח יפו, במקום שבו עמד בעבר מגרש באסה של הפועל תל אביב.',
        'נקרא על שם האחים הקנדים ברנרד ולואי בלומפילד, שהקרן שלהם עזרה במימון הבנייה.',
        'היה סגור בין 2016 ל־2019 לשיפוץ שהכפיל בערך את מספר המושבים לכ־29,400. בינתיים הקבוצות שיחקו בפתח תקווה ובנתניה.',
        'הבית של שלוש קבוצות: מכבי תל אביב, הפועל תל אביב ובני יהודה.',
      ],
    },
  },
  'Teddy Stadium': {
    opened: 1991,
    seats: 31733,
    facts: [
      'Named after Teddy Kollek, Jerusalem’s long-time mayor, who pushed for it to be built.',
      'It opened with only two side stands. The south stand was finished in June 2013.',
      'Hosted the 2013 UEFA Under-21 Euro final: Spain beat Italy 4–2.',
      'The biggest ground in the game, shared by Beitar and Hapoel Jerusalem.',
    ],
    he: {
      name: 'אצטדיון טדי',
      city: 'ירושלים',
      facts: [
        'נקרא על שם טדי קולק, ראש העיר הוותיק של ירושלים, שדחף להקמתו.',
        'נפתח עם שתי יציעים בלבד בצדדים. היציע הדרומי הושלם ביוני 2013.',
        'אירח את גמר אליפות אירופה עד גיל 21 ב־2013: ספרד ניצחה את איטליה 4–2.',
        'האצטדיון הגדול ביותר במשחק, ובו משחקות בית״ר והפועל ירושלים.',
      ],
    },
  },
  'Sammy Ofer Stadium': {
    opened: 2014,
    seats: 30900,
    approx: true,
    facts: [
      'Cost about ₪530 million and opened in August 2014.',
      'Its first goal was scored by Hapoel Haifa’s Tosaint Ricketts, in a 2–0 win over Hapoel Acre.',
      'In October 2022 Maccabi Haifa beat Juventus 2–0 here in the Champions League, with two goals from Omer Atzili.',
      'Record crowd: 30,464, for Maccabi Haifa vs Benfica in November 2022.',
    ],
    he: {
      name: 'אצטדיון סמי עופר',
      city: 'חיפה',
      facts: [
        'עלה כ־530 מיליון ₪ ונפתח באוגוסט 2014.',
        'את השער הראשון בו כבש טוסאן ריקטס מהפועל חיפה, בניצחון 2–0 על הפועל עכו.',
        'באוקטובר 2022 מכבי חיפה ניצחה כאן את יובנטוס 2–0 בליגת האלופות, עם צמד של עומר אצילי.',
        'שיא הקהל: 30,464 צופים, במשחק מכבי חיפה נגד בנפיקה בנובמבר 2022.',
      ],
    },
  },
  'Turner Stadium': {
    opened: 2015,
    seats: 16126,
    facts: [
      'Named after Yaakov Turner, a former mayor of Be’er Sheva.',
      'The south stand carries the name of Arthur Vasermil, the boy the club’s old stadium was named after. He was murdered by the Nazis at Majdanek at age seven.',
      'The first match here was a 0–0 draw with Maccabi Haifa in September 2015.',
      'Hapoel sold a record 12,000 season tickets for the first season.',
    ],
    he: {
      name: 'אצטדיון טרנר',
      city: 'באר שבע',
      facts: [
        'נקרא על שם יעקב טרנר, ראש עיריית באר שבע לשעבר.',
        'היציע הדרומי נושא את שמו של ארתור וסרמיל, הילד שעל שמו נקרא האצטדיון הקודם של הקבוצה. הוא נרצח בידי הנאצים במיידנק בגיל שבע.',
        'המשחק הראשון כאן הסתיים 0–0 מול מכבי חיפה, בספטמבר 2015.',
        'הפועל מכרה שיא של 12,000 מנויים לעונה הראשונה.',
      ],
    },
  },
  'Netanya Stadium': {
    opened: 2012,
    seats: 13610,
    facts: [
      'Nicknamed “the Diamond”, with a golden ball sculpture outside.',
      'Its first game, in November 2012, was a 2–1 Maccabi Netanya win over Hapoel Tel Aviv.',
      'It replaced the old Sar-Tov Stadium, known to fans as HaKufsa, “the Box”.',
      'Ironi Kiryat Shmona also play their home games here, while their own ground in the north is repaired after war damage.',
    ],
    he: {
      name: 'אצטדיון נתניה',
      city: 'נתניה',
      facts: [
        'מכונה "היהלום", ובכניסה עומד פסל של כדור זהב.',
        'המשחק הראשון בו, בנובמבר 2012, הסתיים בניצחון 2–1 של מכבי נתניה על הפועל תל אביב.',
        'הוא החליף את אצטדיון שר־טוב הישן, שהאוהדים קראו לו "הקופסה".',
        'גם עירוני קריית שמונה מארחת כאן, עד שהמגרש שלה בצפון ישוקם מנזקי המלחמה.',
      ],
    },
  },
  'Doha Stadium': {
    opened: 2006,
    seats: 8000,
    approx: true,
    facts: [
      'Named after Qatar’s capital: Qatar’s Olympic Committee helped fund it, together with the Israeli state.',
      'Closed for renovations from August 2024. Bnei Sakhnin played in Acre until it reopened in March 2025.',
      'Sakhnin marked their return with a 2–1 win over Ironi Tiberias.',
    ],
    he: {
      name: 'אצטדיון דוחא',
      city: 'סכנין',
      facts: [
        'נקרא על שם בירת קטאר: הוועד האולימפי של קטאר עזר במימון, יחד עם מדינת ישראל.',
        'נסגר לשיפוץ באוגוסט 2024. בני סכנין שיחקו בעכו עד שנפתח מחדש במרץ 2025.',
        'סכנין חגגו את החזרה בניצחון 2–1 על עירוני טבריה.',
      ],
    },
  },
  'Barel Stadium': {
    opened: 1965,
    seats: 5200,
    facts: [
      'Better known as the Green Stadium, and before that George Meany Stadium.',
      'Ironi Tiberias play their top-flight games here, because their own stadium in Tiberias doesn’t meet the league’s standards.',
      'Clubs from Nof HaGalil and the area use it too.',
    ],
    he: {
      name: 'אצטדיון בראל',
      city: 'נוף הגליל',
      facts: [
        'מוכר יותר בשם אצטדיון גרין, ולפני כן אצטדיון ג׳ורג׳ מיני.',
        'עירוני טבריה משחקת כאן בליגת העל, כי האצטדיון שלה בטבריה לא עומד בדרישות הליגה.',
        'גם קבוצות מנוף הגליל והסביבה משחקות בו.',
      ],
    },
  },
  'Ramat Gan Stadium': {
    facts: [
      'Opened in the early 1950s and was Israel’s national stadium until 2014.',
      'It hosted the Maccabiah Games for decades and the 1964 AFC Asian Cup.',
      'Hapoel Ramat Gan started the 2026/27 season in Rehovot and come back here during the season.',
    ],
    he: {
      name: 'אצטדיון רמת גן',
      city: 'רמת גן',
      facts: [
        'נפתח בתחילת שנות ה־50 ושימש כאצטדיון הלאומי של ישראל עד 2014.',
        'אירח במשך עשרות שנים את המכביה, וגם את גביע אסיה 1964.',
        'הפועל רמת גן פתחה את עונת 2026/27 ברחובות וחוזרת לכאן במהלך העונה.',
      ],
    },
  },
  'Yud-Alef Stadium': {
    opened: 1966,
    seats: 7000,
    approx: true,
    facts: [
      '“Yud-Alef” is 11 in Hebrew numerals. The stadium was named in 1973 after the 11 Israeli athletes murdered at the Munich Olympics.',
      'Built for Ashdod’s old clubs, which later merged into today’s MS Ashdod.',
    ],
    he: {
      name: 'אצטדיון הי״א',
      city: 'אשדוד',
      facts: [
        'השם ניתן ב־1973 לזכר 11 הספורטאים הישראלים שנרצחו באולימפיאדת מינכן.',
        'נבנה לקבוצות הוותיקות של אשדוד, שהתאחדו לימים למ.ס. אשדוד של היום.',
      ],
    },
  },
  'HaMoshava Stadium': {
    opened: 2011,
    seats: 11500,
    facts: [
      'Named after Petah Tikva’s nickname, “Em HaMoshavot”, the mother of the moshavot.',
      'Shared by Hapoel and Maccabi Petah Tikva.',
      'Hosted games at the 2013 UEFA Under-21 Euro and the 2014 United Supercup.',
    ],
    he: {
      name: 'אצטדיון המושבה',
      city: 'פתח תקווה',
      facts: [
        'נקרא על שם הכינוי של פתח תקווה, "אם המושבות".',
        'משמש את הפועל ומכבי פתח תקווה.',
        'אירח משחקים באליפות אירופה עד גיל 21 ב־2013 ובטורניר יונייטד סופרקאפ ב־2014.',
      ],
    },
  },
  'Kiryat Shmona Municipal Stadium': {
    opened: 1989,
    seats: 5300,
    facts: [
      'Kiryat Shmona is the smallest city in Israel with a top-flight club.',
      'Upgraded as the club climbed the leagues: plastic seats, a new pitch, floodlights and TV facilities.',
    ],
    he: {
      name: 'האצטדיון העירוני קריית שמונה',
      city: 'קריית שמונה',
      facts: [
        'קריית שמונה היא העיר הקטנה ביותר בישראל עם קבוצה בליגת העל.',
        'שודרג ככל שהקבוצה עלתה בליגות: כיסאות פלסטיק, דשא חדש, תאורה ומתקני שידור.',
      ],
    },
  },
};
