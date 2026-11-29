# Builds the animated first-person "driving to the away game" scene (inline SVG).
def lamp(side, i):
    # one street lamp that rushes from the horizon to the edge of the screen
    x = 560 if side == 'l' else 1040
    pole = f'<g class="lamp lamp-{side}" style="animation-delay:{-i*0.9:.2f}s"><g class="lamp-inner">' \
           f'<rect x="{x-3}" y="300" width="6" height="140" fill="#1b1b1b"/>' \
           f'<path d="M{x} 302 Q{x + (40 if side=="l" else -40)} 292 {x + (62 if side=="l" else -62)} 300" stroke="#1b1b1b" stroke-width="5" fill="none"/>' \
           f'<ellipse cx="{x + (62 if side=="l" else -62)}" cy="303" rx="11" ry="4" fill="#FFE6B3"/>' \
           f'<circle cx="{x + (62 if side=="l" else -62)}" cy="306" r="30" fill="url(#lampglow)"/></g></g>'
    return pole


def scarf_strip(x, y, flip, delay, length=70):
    # a red/white scarf blowing back from a car window (flip=-1 for the left side)
    segs = ''.join(f'<rect x="{i*10}" y="0" width="10" height="11" fill="{"#E2001A" if i % 2 == 0 else "#FFFFFF"}"/>' for i in range(length // 10))
    fringe = f'<path d="M{length} 1 l7 -2 M{length} 5 l8 0 M{length} 9 l7 2" stroke="#fff" stroke-width="1.6"/>'
    return (f'<g transform="translate({x} {y}) scale({flip} 1)"><g class="flutter" style="animation-delay:{delay}s">'
            f'{segs}{fringe}</g></g>')

def fan_car(cx, cy, scale, delay):
    # rear view of a supporters' car, scarves out of both back windows
    return f'''<g class="fan-car" style="animation-delay:{delay}s" transform="translate({cx} {cy}) scale({scale})">
    <ellipse cx="0" cy="62" rx="120" ry="10" fill="#000" opacity="0.6"/>
    <path d="M-110 50 L-104 6 Q-98 -10 -80 -14 L-62 -52 Q-56 -62 -44 -62 L44 -62 Q56 -62 62 -52 L80 -14 Q98 -10 104 6 L110 50 Q110 60 100 60 L-100 60 Q-110 60 -110 50 Z" fill="#141418"/>
    <path d="M-56 -50 L56 -50 L70 -18 L-70 -18 Z" fill="#2A2F3A"/>
    <path d="M-50 -46 L-6 -46 L-14 -22 L-62 -22 Z" fill="#3A4150" opacity="0.6"/>
    <g class="tail"><rect x="-104" y="0" width="34" height="13" rx="4" fill="#FF1A1A"/><rect x="70" y="0" width="34" height="13" rx="4" fill="#FF1A1A"/>
    <rect x="-104" y="0" width="34" height="13" rx="4" fill="#FF6B6B" opacity="0.5" class="brake"/><rect x="70" y="0" width="34" height="13" rx="4" fill="#FF6B6B" opacity="0.5" class="brake"/></g>
    <rect x="-34" y="20" width="68" height="18" rx="2" fill="#F5C518"/><rect x="-30" y="23" width="60" height="12" fill="none" stroke="#111" stroke-width="1"/>
    <rect x="-46" y="-16" width="92" height="12" rx="2" fill="#E2001A"/><text x="0" y="-6.5" text-anchor="middle" font-family="Heebo, Arial" font-weight="800" font-size="10" fill="#fff">הפועל ת״א</text>
    {scarf_strip(64, -40, 1, delay)}
    {scarf_strip(-64, -40, -1, delay + 0.3)}
  </g>'''

def scene(view_box='0 0 1600 1000', cls='drive-art', align='xMidYMax slice', scarf_x=430):
    lamps = ''.join(lamp(s, i) for s in 'lr' for i in range(3))
    stripes = ''.join(f'<rect x="{x}" y="0" width="38" height="60" fill="{"#E2001A" if k % 2 == 0 else "#FFFFFF"}"/>' for k, x in enumerate(range(0, 760, 38)))
    fringe = ''.join(f'<path d="M{x} 60 l0 18" stroke="{"#E2001A" if k % 2 else "#FFFFFF"}" stroke-width="5" stroke-linecap="round"/>' for k, x in enumerate(range(8, 760, 14)))
    return f'''<svg class="{cls}" viewBox="{view_box}" preserveAspectRatio="{align}" role="img" data-i18n-aria="pubArt" aria-label="Night drive to an away game" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#020203"/><stop offset="0.6" stop-color="#07070A"/><stop offset="1" stop-color="#1A0709"/>
    </linearGradient>
    <radialGradient id="stadiumglow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#FFF3D6" stop-opacity="0.95"/><stop offset="0.35" stop-color="#FF6B5B" stop-opacity="0.45"/><stop offset="1" stop-color="#E2001A" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="lampglow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#FFD58A" stop-opacity="0.7"/><stop offset="1" stop-color="#FFD58A" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="road" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0C0C0F"/><stop offset="1" stop-color="#18181C"/>
    </linearGradient>
    <linearGradient id="dash" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1A1A1E"/><stop offset="1" stop-color="#050506"/>
    </linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.06"/><stop offset="0.5" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0.04"/>
    </linearGradient>
    <linearGradient id="scarfshade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.35"/>
    </linearGradient>
  </defs>
  <rect width="1600" height="1000" fill="url(#sky)"/>
  <g class="stars" fill="#fff">{''.join(f'<circle cx="{x}" cy="{y}" r="{r}" opacity="{o}"/>' for x,y,r,o in [(120,80,1.4,.7),(260,150,1,.5),(420,60,1.2,.6),(680,120,1,.4),(940,70,1.3,.6),(1180,140,1,.5),(1350,60,1.5,.7),(1490,170,1,.4),(820,40,1,.5),(1040,190,1,.3)])}</g>
  <!-- city on the horizon and the away ground lit up ahead -->
  <g class="city" fill="#0B0B0F">
    <rect x="0" y="380" width="1600" height="60"/>
    <rect x="80" y="350" width="60" height="40"/><rect x="160" y="330" width="40" height="60"/><rect x="230" y="360" width="90" height="30"/>
    <rect x="360" y="340" width="50" height="50"/><rect x="1180" y="345" width="70" height="45"/><rect x="1270" y="325" width="40" height="65"/>
    <rect x="1340" y="355" width="100" height="35"/><rect x="1460" y="335" width="50" height="55"/>
  </g>
  <g class="windows" fill="#FFC870" opacity="0.6">{''.join(f'<rect x="{x}" y="{y}" width="4" height="5"/>' for x,y in [(92,360),(110,370),(170,345),(182,365),(372,352),(390,368),(1192,360),(1215,372),(1282,340),(1292,360),(1350,368),(1470,350),(1488,372)])}</g>
  <g class="stadium-far">
    <circle class="glow-pulse" cx="905" cy="368" r="130" fill="url(#stadiumglow)" opacity="0.75"/>
    <path d="M845 392 Q905 360 965 392 Z" fill="#0B0B0F"/>
    <g stroke="#0B0B0F" stroke-width="3"><path d="M850 392 L846 340"/><path d="M960 392 L964 340"/></g>
    <g fill="#FFF6E0"><rect x="838" y="334" width="16" height="7" rx="1"/><rect x="956" y="334" width="16" height="7" rx="1"/></g>
  </g>
  <!-- the road -->
  <path d="M790 430 L810 430 L1900 1000 L-300 1000 Z" fill="url(#road)"/>
  <path d="M790 430 L-300 1000" stroke="#C9C9C9" stroke-width="6" opacity="0.5"/>
  <path d="M810 430 L1900 1000" stroke="#C9C9C9" stroke-width="6" opacity="0.5"/>
  <path class="lane lane-a" d="M796 430 L360 1000" stroke="#F5F5F5" stroke-width="10" stroke-dasharray="70 90" fill="none"/>
  <path class="lane lane-b" d="M804 430 L1240 1000" stroke="#F5F5F5" stroke-width="10" stroke-dasharray="70 90" fill="none"/>
  <!-- the convoy: Hapoel fans on the way, scarves out of the windows -->
  <g class="convoy">{fan_car(806, 446, 0.12, 0.0)}{fan_car(850, 468, 0.22, 0.6)}{fan_car(735, 520, 0.42, 0.9)}{fan_car(930, 508, 0.42, 0.3)}{fan_car(1080, 590, 0.85, 0.2)}</g>
  <!-- windscreen: pillars, mirror, reflections -->
  <rect width="1600" height="1000" fill="url(#glass)"/>
  <path d="M0 0 L250 0 L60 760 L0 800 Z" fill="#050506"/>
  <path d="M1600 0 L1350 0 L1540 760 L1600 800 Z" fill="#050506"/>
  <path d="M0 0 L1600 0 L1600 40 Q800 70 0 40 Z" fill="#050506"/>
  <g class="mirror"><rect x="770" y="40" width="10" height="40" fill="#0a0a0a"/><rect x="680" y="76" width="190" height="56" rx="18" fill="#0a0a0a"/><rect x="690" y="84" width="170" height="40" rx="13" fill="#1d1418"/>
    <g class="freshener"><path d="M775 132 L775 168" stroke="#bbb" stroke-width="2"/><path d="M760 168 L790 168 L784 206 L766 206 Z" fill="#E2001A"/><text x="775" y="193" text-anchor="middle" font-family="Heebo, Arial" font-weight="800" font-size="12" fill="#fff">הפועל</text></g>
  </g>
  <!-- dashboard -->
  <path d="M-20 1000 L-20 790 Q300 720 800 712 Q1300 720 1620 790 L1620 1000 Z" fill="url(#dash)"/>
  <path d="M-20 790 Q300 720 800 712 Q1300 720 1620 790" stroke="#2c2c30" stroke-width="3" fill="none"/>
  <!-- steering wheel (driver on the left) -->
  <g class="wheel"><circle cx="360" cy="1060" r="250" fill="none" stroke="#0b0b0c" stroke-width="46"/><circle cx="360" cy="1060" r="250" fill="none" stroke="#1e1e22" stroke-width="4"/>
    <path d="M150 1000 Q360 930 570 1000" stroke="#0b0b0c" stroke-width="40" fill="none"/><circle cx="360" cy="990" r="50" fill="#121214"/>
    <circle cx="360" cy="990" r="22" fill="#E2001A"/></g>
  <g class="gauge"><circle cx="360" cy="828" r="40" fill="#0e0e10" stroke="#2b2b2f" stroke-width="3"/><path class="needle" d="M360 828 L388 806" stroke="#FF3B3B" stroke-width="4" stroke-linecap="round"/></g>
  <!-- the scarf on the dashboard -->
  <g class="scarf" transform="translate({scarf_x} 740) rotate(-2)">
    <g class="scarf-wave">
      <g transform="skewX(-8)">{stripes}<rect x="0" y="0" width="760" height="60" fill="url(#scarfshade)"/>
      <rect x="190" y="8" width="380" height="44" fill="#E2001A"/>
      <text x="380" y="42" text-anchor="middle" font-family="Heebo, Arial" font-weight="800" font-size="32" fill="#FFFFFF">הפועל תל אביב</text>
      {fringe}</g>
    </g>
  </g>
  <g class="dash-glow"><rect x="1080" y="880" width="160" height="28" rx="6" fill="#120607"/><text x="1160" y="900" text-anchor="middle" font-family="Heebo, Arial" font-weight="700" font-size="16" fill="#FF5A5A">⚽ 90:00</text></g>
</svg>'''

ANIM_CSS = '''
.drive-art .lane { animation: drive-lane 0.7s linear infinite; }
@keyframes drive-lane { to { stroke-dashoffset: -160; } }
.drive-art .lamp { transform-box: view-box; transform-origin: 800px 430px; }
.drive-art .lamp-inner { transform-box: view-box; transform-origin: 800px 430px; }
.drive-art .lamp-l { animation: lamp-l 2.7s cubic-bezier(.55,0,1,.45) infinite; }
.drive-art .lamp-r { animation: lamp-r 2.7s cubic-bezier(.55,0,1,.45) infinite; }
@keyframes lamp-l { 0% { transform: translate(0,0) scale(0.15); opacity: 0; } 15% { opacity: 1; } 100% { transform: translate(-900px, 420px) scale(2.6); opacity: 1; } }
@keyframes lamp-r { 0% { transform: translate(0,0) scale(0.15); opacity: 0; } 15% { opacity: 1; } 100% { transform: translate(900px, 420px) scale(2.6); opacity: 1; } }
.drive-art .sign { transform-box: view-box; transform-origin: 800px 430px; animation: sign-pass 9s cubic-bezier(.6,0,1,.4) infinite; }
@keyframes sign-pass { 0% { transform: scale(0.25); opacity: 0; } 10% { opacity: 1; } 80% { transform: translate(260px, 60px) scale(1.6); opacity: 1; } 86%, 100% { transform: translate(420px, 120px) scale(2.4); opacity: 0; } }
.drive-art .glow-pulse { animation: glow-pulse 3s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
@keyframes glow-pulse { 50% { opacity: 0.75; transform: scale(1.06); } }
.drive-art .fan-car > * { }
.drive-art .convoy > g { animation: car-sway 3.2s ease-in-out infinite; }
@keyframes car-sway { 50% { translate: 3px 1px; } }
.drive-art .flutter { transform-box: fill-box; transform-origin: 0 50%; animation: flutter 0.5s ease-in-out infinite alternate; }
@keyframes flutter { from { transform: skewY(-6deg) scaleX(1); } to { transform: skewY(7deg) scaleX(0.92); } }
.drive-art .brake { animation: brake 4s steps(1) infinite; }
@keyframes brake { 0%, 70% { opacity: 0; } 72%, 85% { opacity: 0.9; } 87% { opacity: 0; } }
.drive-art .freshener { transform-box: fill-box; transform-origin: 50% 0; animation: swing 2.2s ease-in-out infinite; }
@keyframes swing { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(6deg); } }
.drive-art .scarf-wave { animation: scarf 3.4s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
@keyframes scarf { 50% { transform: translateY(2px) rotate(0.4deg); } }
.drive-art .needle { transform-box: view-box; transform-origin: 360px 828px; animation: needle 1.4s ease-in-out infinite; }
@keyframes needle { 50% { transform: rotate(6deg); } }
.drive-art .wheel, .drive-art .gauge, .drive-art .dash-glow { animation: bob 0.9s ease-in-out infinite; }
@keyframes bob { 50% { transform: translateY(1.5px); } }
.leaving .drive-art .lane { animation-duration: 0.25s; }
.leaving .drive-art .lamp-l, .leaving .drive-art .lamp-r { animation-duration: 0.9s; }
@media (prefers-reduced-motion: reduce) { .drive-art * { animation: none !important; } }
'''
