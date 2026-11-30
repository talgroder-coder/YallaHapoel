// On a phone held upright, the dashboard scarf ("הפועל תל אביב") sits at the bottom of the
// drawing, where the kickoff button covers it. Lift the drawing just enough to show the
// whole scarf above the button. Measured live, because the art scales with the screen.
const GAP = 10;

function fit() {
  const bg = document.querySelector('#home .pov-bg');
  const btn = document.querySelector('#home .btn-kickoff');
  if (!bg || !btn) return;
  const phone = innerWidth <= 900 && innerHeight > innerWidth;
  bg.style.transform = '';
  if (!phone) return;
  const art = [...bg.querySelectorAll('svg.drive-art')].find((s) => s.getBoundingClientRect().width > 0);
  const scarf = art && art.querySelector('.scarf');
  if (!scarf) return;
  const lift = Math.ceil(scarf.getBoundingClientRect().bottom + GAP - btn.getBoundingClientRect().top);
  if (lift > 0) bg.style.transform = `translateY(${-lift}px)`;
}

let raf = 0;
const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit); };
addEventListener('resize', schedule);
addEventListener('orientationchange', schedule);
addEventListener('load', schedule);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
schedule();
