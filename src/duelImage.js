// The picture shared at the end of a ראש בראש in אחרייך הפועל (1080×1080, drawn on a canvas, no emoji, no yellow).
// d: { res: 'win' | 'lose' | 'draw', me, op, ms, os, mc, oc, steps, logo }  (logo: the club logo's URL)
export async function duelImage(d) {
  try { await Promise.all([document.fonts.load('900 80px Heebo'), document.fonts.load('800 40px Heebo')]); } catch { /* draw anyway */ }
  const W = 1080, H = 1080, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.direction = 'rtl'; x.textAlign = 'center';
  const num = (n) => Math.round(n || 0).toLocaleString('en-US');
  const g = x.createRadialGradient(W / 2, 0, 40, W / 2, 220, 1050); g.addColorStop(0, '#5a0c18'); g.addColorStop(0.6, '#1d070c'); g.addColorStop(1, '#07070a');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // a red band and the club logo at the top
  x.fillStyle = '#e30613'; x.fillRect(0, 0, W, 14);
  x.beginPath(); x.arc(W / 2, 150, 92, 0, 7); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 7; x.strokeStyle = '#e30613'; x.stroke();
  try {
    const logo = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = d.logo; });
    const r = Math.min(136 / logo.width, 136 / logo.height); x.drawImage(logo, W / 2 - logo.width * r / 2, 150 - logo.height * r / 2, logo.width * r, logo.height * r);
  } catch { /* no logo */ }
  x.fillStyle = '#ff8a94'; x.font = '800 40px Heebo, sans-serif'; x.fillText('ראש בראש · אחרייך הפועל', W / 2, 305);
  // the headline, smaller when the name is long
  const head = d.res === 'win' ? `ניצחתי את ${d.op}!` : d.res === 'lose' ? `הפסדתי ל${d.op}...` : `תיקו מול ${d.op}!`;
  let fs = 84; x.fillStyle = '#fff'; x.font = `900 ${fs}px Heebo, sans-serif`;
  while (x.measureText(head).width > W - 100 && fs > 50) { fs -= 4; x.font = `900 ${fs}px Heebo, sans-serif`; }
  x.fillText(head, W / 2, 415);
  // the two scores (me on the right, as Hebrew reads)
  const box = (bx, name, score, right, hi) => {
    x.fillStyle = 'rgba(255,255,255,.08)'; x.strokeStyle = hi ? '#e30613' : 'rgba(255,255,255,.25)'; x.lineWidth = hi ? 8 : 3;
    x.beginPath(); x.roundRect(bx, 470, 420, 320, 36); x.fill(); x.stroke();
    x.fillStyle = '#fff'; x.font = '800 50px Heebo, sans-serif'; x.fillText(String(name).slice(0, 14), bx + 210, 555);
    x.fillStyle = hi ? '#4ade80' : '#fff'; x.font = '900 108px Heebo, sans-serif'; x.fillText(num(score), bx + 210, 690);
    x.fillStyle = '#c7cede'; x.font = '700 36px Heebo, sans-serif'; x.fillText(`${right} מתוך ${d.steps} נכון`, bx + 210, 755);
  };
  box(580, d.me, d.ms, d.mc, d.res === 'win');
  box(80, d.op, d.os, d.oc, d.res === 'lose');
  x.fillStyle = '#fff'; x.font = '800 46px Heebo, sans-serif'; x.fillText('חושב שתעשה יותר טוב? בוא לשחק מולי', W / 2, 890);
  x.fillStyle = '#ff8a94'; x.font = '800 40px Heebo, sans-serif'; x.fillText('yallahapoel.com', W / 2, 970);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}
