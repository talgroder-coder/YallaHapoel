// "זהה את התפאורה": tifos picked by the user from the U.H99 gallery (used with their permission).
// Every game was checked against its ויקיפועל page (date, venue, result). Results use the game's
// convention: the winner's goals are read first (on the right), e.g. "ניצחון 0:3" = won 3–0.
const G = 'https://www.ultrashapoel.com/gallery/var/resizes/football/';

export const TIFOS = [
  { opp: 'בית״ר ירושלים', home: true, season: '26/27', round: 'מחזור 1', result: 'ניצחון 0:3', date: '3.9.2026', img: 'regel-26-27-m1-beitar-jerusalem-home-3-0/IMG_8759-19.jpg?m=1788699562' },
  { opp: 'בית״ר ירושלים', home: true, season: '25/26', round: 'מחזור 3', result: 'ניצחון 2:3', date: '15.9.2025', img: 'regel-25-26-m3-beitar-jerusalem-home-3-2/IMG_2326-1-02.jpg?m=1758029373' },
  { opp: 'מכבי ת״א', home: true, season: '18/19', round: 'מחזור 18', result: 'תיקו 1:1', date: '14.1.2019', img: 'regel-18-19-m18-maccabi-tel-aviv-home-1-1/IMG_8919.jpg?m=1640703398' },
  { opp: 'מכבי ת״א', home: true, season: '19/20', round: 'מחזור 12', result: 'מכבי ניצחה 0:3', date: '4.12.2019', img: 'regel-19-20-m12-maccabi-tel-aviv-home-0-3/99455_G.jpg?m=1640704876' },
  { opp: 'הפועל פ״ת', home: true, season: '14/15', round: 'פלייאוף תחתון, מחזור 3', result: 'הפועל פ״ת ניצחה 1:2', date: '18.4.2015', img: 'regel-14-15-m29-hapoel-petah-tikva-home-1-2/Image26.jpg?m=1640700623' },
  { opp: 'בית״ר ירושלים', home: true, season: '13/14', round: 'מחזור 19', result: 'ניצחון 1:3', date: '26.1.2014', img: 'regel-13-14-m19-beitar-jerusalem-home-3-1/F22.jpg?m=1640701642' },
  { opp: 'הפועל ב״ש', home: true, season: '12/13', round: 'מחזור 11', result: 'ניצחון 1:4', date: '26.11.2012', img: 'regel-12-13-m11-hapoel-beer-sheva-home-4-1/Dfgg.jpg?m=1640696365' },
  { opp: 'בית״ר ירושלים', home: true, season: '10/11', round: 'מחזור 10', result: 'תיקו 0:0', date: '15.11.2010', img: 'regel-10-11-m10-beitar-jerusalem-home-0-0/Image11.jpg?m=1640705948' },
  { opp: 'בנפיקה', home: true, season: '10/11', round: 'ליגת האלופות', result: 'ניצחון 0:3', date: '24.11.2010', img: 'regel-10-11-champions-league-group-stage-m5-benfica-home-3-0/Image13.jpg?m=1640706712' },
  { opp: 'מכבי פ״ת', home: false, season: '26/27', round: 'מחזור 11', result: 'מכבי פ״ת ניצחה 0:2', date: '27.11.2026', img: 'regel-26-27-m11-maccabi-petah-tikva-away-2-0/IMG_-2537.jpg?m=1795819634' },
  { opp: 'בית״ר ירושלים', home: false, season: '25/26', round: 'מחזור 16', result: 'בית״ר ניצחה 0:1', date: '1.1.2026', img: 'regel-25-26-m16-beitar-jerusalem-away-1-0/IMG_1360.jpg?m=1767303785' },
  { opp: 'עירוני ק״ש', home: false, season: '25/26', round: 'מחזור 14', result: 'תיקו 2:2', date: '13.12.2025', img: 'regel-25-26-m14-ironi-kiryat-shmona-away-2-2/IMG_3844-2.jpg?m=1765920915' },
  { opp: 'הפועל פ״ת', home: false, season: '24/25', round: 'מחזור 17', result: 'ניצחון 0:1', date: '6.1.2025', img: 'regel-24-25-m17-hapoel-petah-tikva-away-0-1/Z666.jpg?m=1739199898' },
  { opp: 'בני סכנין', home: false, season: '22/23', round: 'פלייאוף תחתון, מחזור 5', result: 'ניצחון 0:1', date: '30.4.2023', img: 'regel-22-23-m31-bnei-sakhnin-away-0-1/IMG_6247-1.jpg?m=1682943277' },
  { opp: 'סקציה נס ציונה', home: false, season: '22/23', round: 'מחזור 5', result: 'נס ציונה ניצחה 3:4', date: '17.9.2022', img: 'regel-22-23-m5-sektzia-ness-ziona-away-4-3/IMG_7284.jpg?m=1663500215' },
  { opp: 'הפועל ב״ש', home: false, season: '18/19', round: 'מחזור 9', result: 'באר שבע ניצחה 1:2', date: '4.11.2018', img: 'regel-18-19-m9-hapoel-beer-sheva-away-2-1/5432654264235999_G.jpeg?m=1640705278' },
  { opp: 'הפועל ב״ש', home: false, season: '15/16', round: 'מחזור 8', result: 'באר שבע ניצחה 1:3', date: '25.10.2015', img: 'regel-15-16-m8-hapoel-beer-sheva-away-3-1/12182419_G.jpg?m=1640697283' },
  { opp: 'מכבי חיפה', home: false, season: '14/15', round: 'מחזור 10', result: 'מכבי חיפה ניצחה 1:3', date: '30.11.2014', img: 'regel-14-15-m10-maccabi-haifa-away-3-1/P423453.jpg?m=1640703300' },
  { opp: 'מכבי ת״א', home: false, season: '08/09', round: 'מחזור 22', result: 'ניצחון 1:3', date: '9.3.2009', img: 'regel-08-09-m22-maccabi-tel-aviv-away-1-3/z14.jpg?m=1640703103' },
].map((t) => ({ ...t, img: G + t.img }));

export const tifoLabel = (t) => `${t.opp}\n${t.home ? 'בבית' : 'בחוץ'} · ${t.season}`;

// One question per tifo. Wrong answers: one game against the same opponent when there is one,
// the rest spread across the list; the right answer's position moves with the index.
export const TIFO_QUESTIONS = TIFOS.map((t, i) => {
  const others = TIFOS.map((_, j) => j).filter((j) => j !== i);
  const same = others.filter((j) => TIFOS[j].opp === t.opp);
  const picks = [];
  if (same.length) picks.push(same[i % same.length]);
  for (let k = 1; picks.length < 3; k++) {
    const j = others[(i * 7 + k * 5) % others.length];
    if (!picks.includes(j)) picks.push(j);
  }
  const options = picks.map((j) => tifoLabel(TIFOS[j]));
  const answer = i % 4;
  options.splice(answer, 0, tifoLabel(t));
  return {
    question: 'מאיזה משחק התפאורה הזאת?',
    options,
    answer,
    seconds: 10,
    img: t.img,
    credit: 'צילום: U.H99',
    note: `${t.opp}, ${t.round} ${t.season} · ${t.result} · ${t.date}`,
    source: [`ויקיפועל – ${t.date}`],
  };
});
