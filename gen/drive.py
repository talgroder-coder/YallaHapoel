# Builds the animated first-person "driving to the away game" scene (inline SVG), in daylight.
# Run: python3 gen/drive.py  -> rewrites both scenes in index.html and the scene CSS in src/style.css
import re, pathlib

# ---- road geometry: vanishing point (800, 430), edges reach x=-300 / 1900 at y=1000 ----
HZ, BOT = 430, 1000
def edges(y):
    k = (y - HZ) / (BOT - HZ)
    return 790 + (-300 - 790) * k, 810 + (1900 - 810) * k
def lane_x(lane, y):
    # lane 0 = left, 1 = ours (middle), 2 = right; three equal lanes
    xl, xr = edges(y)
    return xl + (xr - xl) * (lane + 0.5) / 3
def lane_div(i):
    # i = 1 or 2: the dashed line between lanes, as (top point, bottom point)
    xl, xr = edges(HZ); bl, br = edges(BOT)
    return (xl + (xr - xl) * i / 3, HZ), (bl + (br - bl) * i / 3, BOT)
def car_scale(y):
    xl, xr = edges(y)
    return 0.62 * (xr - xl) / 3 / 220  # the car (220 wide) fills ~62% of its lane


def roadside(side, i, kind):
    # a pole or a tree that rushes from the horizon to the edge of the screen
    base = {'pole': (560, 1040), 'tree': (470, 1130)}[kind]
    x = base[0] if side == 'l' else base[1]
    delay = -i * 0.9 - (0.45 if kind == 'tree' else 0)
    if kind == 'pole':
        arm = 40 if side == 'l' else -40
        body = (f'<rect x="{x-3}" y="300" width="6" height="140" fill="#8A9099"/>'
                f'<path d="M{x} 302 Q{x + arm} 292 {x + arm * 1.55} 300" stroke="#8A9099" stroke-width="5" fill="none"/>'
                f'<ellipse cx="{x + arm * 1.55}" cy="303" rx="11" ry="4" fill="#C9CED6"/>')
    else:
        body = (f'<rect x="{x-5}" y="370" width="10" height="70" fill="#6B4A2E"/>'
                f'<circle cx="{x}" cy="350" r="34" fill="#4E8F3A"/><circle cx="{x-20}" cy="368" r="24" fill="#5FA046"/>'
                f'<circle cx="{x+20}" cy="366" r="24" fill="#3F7E30"/>')
    return f'<g class="lamp lamp-{side}" style="animation-delay:{delay:.2f}s"><g class="lamp-inner">{body}</g></g>'


def scarf(side, delay):
    # an arm out of the side window; the scarf streams BACK in the wind (toward us, behind the car):
    # a wavy ribbon that ripples along its length, getting wider as it comes closer, tassels at the end
    sx = 1 if side == 'r' else -1
    fx, fy = 112 * sx, -32
    def wave(ph):
        import math
        pts = []
        for i in range(9):
            k = i / 8
            x = fx + sx * (10 + 34 * k + 9 * math.sin(ph + k * 7) * k)
            y = fy + 4 + 70 * k
            pts.append((x, y, 6 + 8 * k))
        left = ' '.join(f'{x - w:.1f},{y:.1f}' for x, y, w in pts)
        right = ' '.join(f'{x + w:.1f},{y:.1f}' for x, y, w in reversed(pts))
        return pts, f'{left} {right}'
    frames = [wave(ph) for ph in (0, 1.6, 3.2, 4.8, 0)]
    dur = f'{0.5 + (delay % 1) * 0.2:.2f}s'
    def ribbon(color, dash=''):
        vals = ';'.join(f for _, f in frames)
        return f'<polygon points="{frames[0][1]}" fill="{color}"{dash}><animate attributeName="points" values="{vals}" dur="{dur}" repeatCount="indefinite"/></polygon>'
    # white bands: short strokes across the ribbon, following the wave
    bands = ''
    for j in (2, 4, 6):
        vx = ';'.join(f'{fr[0][j][0]:.1f}' for fr in frames)
        vy = ';'.join(f'{fr[0][j][1]:.1f}' for fr in frames)
        x0, y0, w0 = frames[0][0][j]
        bands += (f'<ellipse cx="{x0:.1f}" cy="{y0:.1f}" rx="{w0:.1f}" ry="{2.5+w0*0.3:.1f}" fill="#FFFFFF">'
                  f'<animate attributeName="cx" values="{vx}" dur="{dur}" repeatCount="indefinite"/>'
                  f'<animate attributeName="cy" values="{vy}" dur="{dur}" repeatCount="indefinite"/></ellipse>')
    ex = ';'.join(f'{fr[0][8][0]:.1f}' for fr in frames)
    x8, y8, _ = frames[0][0][8]
    tassels = (f'<g><path d="M{x8-8:.1f} {y8+6:.1f} l-2 9 M{x8:.1f} {y8+8:.1f} l0 10 M{x8+8:.1f} {y8+6:.1f} l2 9" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>'
               f'<animateTransform attributeName="transform" type="translate" values="{";".join(f"{float(v)-x8:.1f} 0" for v in ex.split(";"))}" dur="{dur}" repeatCount="indefinite"/></g>')
    # the arm comes out of the side window (glass edge ≈ x 64 at this height) and rests on the door
    return (f'<path d="M{62*sx} -33 Q{80*sx} -38 {fx} {fy}" stroke="#E0AC82" stroke-width="10" fill="none" stroke-linecap="round"/>'
            f'<path d="M{60*sx} -27 L{74*sx} -27" stroke="#141418" stroke-width="3" stroke-linecap="round" opacity="0.5"/>'
            f'{ribbon("#E2001A")}{bands}{tassels}<circle cx="{fx}" cy="{fy}" r="8" fill="#E0AC82"/>')


def fan_car(lane, y, delay, sides='lr', body='#1C1D22', drift=14):
    # rear view of a supporters' car on its lane; it drifts a little forward/back, always on the lane line
    s = car_scale(y)
    def at(yy):
        ss = car_scale(yy)
        return lane_x(lane, yy), yy - 62 * ss, ss
    x1, y1, s1 = at(y)
    x2, y2, s2 = at(y - drift)
    dur = 6 + (delay * 3) % 4
    move = (f'<animateTransform attributeName="transform" type="translate" values="{x1:.1f} {y1:.1f};{x2:.1f} {y2:.1f};{x1:.1f} {y1:.1f}" dur="{dur:.1f}s" begin="{-delay*2:.1f}s" repeatCount="indefinite"/>'
            f'<animateTransform attributeName="transform" type="scale" additive="sum" values="{s1:.4f};{s2:.4f};{s1:.4f}" dur="{dur:.1f}s" begin="{-delay*2:.1f}s" repeatCount="indefinite"/>')
    scarves = ''.join(scarf(sd, delay + i * 0.3) for i, sd in enumerate(sides))
    return f'''<g class="fan-car" transform="translate({x1:.1f} {y1:.1f}) scale({s1:.4f})">{move}
    <ellipse cx="0" cy="62" rx="118" ry="9" fill="#000" opacity="0.35"/>
    <rect x="-96" y="40" width="34" height="24" rx="5" fill="#111"/><rect x="62" y="40" width="34" height="24" rx="5" fill="#111"/>
    <path d="M-110 50 L-104 6 Q-98 -10 -80 -14 L-62 -52 Q-56 -62 -44 -62 L44 -62 Q56 -62 62 -52 L80 -14 Q98 -10 104 6 L110 50 Q110 60 100 60 L-100 60 Q-110 60 -110 50 Z" fill="{body}"/>
    <path d="M-56 -50 L56 -50 L70 -18 L-70 -18 Z" fill="#6E8397"/>
    <path d="M-50 -46 L-6 -46 L-14 -22 L-62 -22 Z" fill="#B9CCDD" opacity="0.55"/>
    <g class="tail"><rect x="-104" y="0" width="34" height="13" rx="4" fill="#C8101E"/><rect x="70" y="0" width="34" height="13" rx="4" fill="#C8101E"/>
    <rect x="-104" y="0" width="34" height="13" rx="4" fill="#FF5A5A" opacity="0.6" class="brake"/><rect x="70" y="0" width="34" height="13" rx="4" fill="#FF5A5A" opacity="0.6" class="brake"/></g>
    <rect x="-34" y="20" width="68" height="18" rx="2" fill="#F5C518"/><rect x="-30" y="23" width="60" height="12" fill="none" stroke="#111" stroke-width="1"/>
    <rect x="-46" y="-16" width="92" height="12" rx="2" fill="#E2001A"/><text x="0" y="-6.5" text-anchor="middle" font-family="Heebo, Arial" font-weight="800" font-size="10" fill="#fff">הפועל ת״א</text>
    {scarves}
  </g>'''

# lane, ground y, delay, scarf sides, body colour  (sorted far → near so near cars are drawn on top)
CARS = [
    (1, 446, 0.0, 'lr', '#1C1D22'), (2, 450, 0.5, 'r', '#E2001A'), (0, 458, 0.9, 'l', '#F2F2F2'),
    (2, 478, 0.2, 'lr', '#1C1D22'), (1, 492, 0.7, 'lr', '#B80015'), (0, 505, 0.4, 'lr', '#2A2C33'),
    (2, 545, 0.8, 'lr', '#F2F2F2'), (0, 585, 0.1, 'lr', '#E2001A'), (2, 640, 0.6, 'lr', '#1C1D22'),
]

CLOUDS = [(160, 120, 1.0, 0), (520, 70, 0.7, -14), (980, 140, 1.15, -30), (1360, 90, 0.85, -8), (760, 230, 0.6, -40), (1500, 250, 0.7, -22), (300, 260, 0.55, -50)]
def cloud(x, y, s, delay):
    return (f'<g class="cloud" style="animation-delay:{delay}s"><g transform="translate({x} {y}) scale({s})">'
            '<ellipse cx="0" cy="18" rx="120" ry="30" fill="#FFFFFF"/><circle cx="-50" cy="6" r="40" fill="#FFFFFF"/>'
            '<circle cx="10" cy="-12" r="54" fill="#FFFFFF"/><circle cx="66" cy="8" r="38" fill="#FFFFFF"/>'
            '<ellipse cx="0" cy="34" rx="112" ry="12" fill="#DCE8F2"/></g></g>')


def scene(view_box='0 0 1600 1000', cls='drive-art', align='xMidYMax slice', scarf_x=430, uid='d'):
    side = ''.join(roadside(s, i, k) for k in ('tree', 'pole') for s in 'lr' for i in range(3))
    stripes = ''.join(f'<rect x="{x}" y="0" width="38" height="60" fill="{"#E2001A" if k % 2 == 0 else "#FFFFFF"}"/>' for k, x in enumerate(range(0, 760, 38)))
    fringe = ''.join(f'<path d="M{x} 60 l0 18" stroke="{"#E2001A" if k % 2 else "#FFFFFF"}" stroke-width="5" stroke-linecap="round"/>' for k, x in enumerate(range(8, 760, 14)))
    (a1, b1), (a2, b2) = lane_div(1)
    (c1, d1), (c2, d2) = lane_div(2)
    cars = ''.join(fan_car(*c) for c in sorted(CARS, key=lambda c: c[1]))
    clouds = ''.join(cloud(*c) for c in CLOUDS)
    out = f'''<svg class="{cls}" viewBox="{view_box}" preserveAspectRatio="{align}" role="img" data-i18n-aria="pubArt" aria-label="Driving to an away game" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2F7FD0"/><stop offset="0.6" stop-color="#7DBBEA"/><stop offset="1" stop-color="#D6ECF8"/>
    </linearGradient>
    <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#FFFBE6"/><stop offset="0.25" stop-color="#FFF3B8" stop-opacity="0.9"/><stop offset="1" stop-color="#FFF3B8" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="field" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9CC46A"/><stop offset="1" stop-color="#5E9640"/>
    </linearGradient>
    <linearGradient id="road" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8A8E94"/><stop offset="1" stop-color="#4A4D53"/>
    </linearGradient>
    <linearGradient id="dash" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#26272B"/><stop offset="1" stop-color="#0C0C0E"/>
    </linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.10"/><stop offset="0.5" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0.06"/>
    </linearGradient>
    <linearGradient id="scarfshade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.3"/>
    </linearGradient>
  </defs>
  <rect width="1600" height="1000" fill="url(#sky)"/>
  <circle cx="1230" cy="150" r="150" fill="url(#sun)"/>
  <g class="clouds">{clouds}</g>
  <!-- hills, the city on the horizon and the away ground ahead -->
  <path d="M0 400 Q200 330 420 380 Q620 340 800 392 Q1000 330 1220 372 Q1420 320 1600 380 L1600 440 L0 440 Z" fill="#8FB3A0"/>
  <g class="city" fill="#A9B9CB">
    <rect x="80" y="352" width="60" height="80"/><rect x="160" y="330" width="40" height="100"/><rect x="230" y="362" width="90" height="70"/>
    <rect x="360" y="342" width="50" height="90"/><rect x="1180" y="347" width="70" height="85"/><rect x="1270" y="327" width="40" height="105"/>
    <rect x="1340" y="357" width="100" height="75"/><rect x="1460" y="337" width="50" height="95"/>
  </g>
  <g fill="#C3D0DE">{''.join(f'<rect x="{x}" y="{y}" width="5" height="6"/>' for x,y in [(92,364),(110,374),(170,345),(182,365),(372,352),(390,368),(1192,360),(1215,372),(1282,340),(1292,360),(1350,368),(1470,350),(1488,372)])}</g>
  <!-- graffiti on the grey building -->
  <g class="graffiti" transform="translate(1215 398) rotate(-6)" font-family="'Permanent Marker', 'Comic Sans MS', 'Arial Black', sans-serif">
    <text x="0" y="0" text-anchor="middle" font-size="26" font-weight="900" font-style="italic" fill="#111" letter-spacing="1">HTA</text>
    <path d="M-17 3 l0 7 M-4 4 l0 11 M11 3 l0 6 M19 2 l0 9" stroke="#111" stroke-width="1.6" stroke-linecap="round"/>
  </g>
  <g class="stadium-far">
    <path d="M840 420 Q840 386 905 384 Q970 386 970 420 Z" fill="#D9DEE5"/>
    <path d="M846 396 Q905 380 964 396" stroke="#E2001A" stroke-width="5" fill="none"/>
    <g stroke="#7D8590" stroke-width="3"><path d="M850 420 L846 346"/><path d="M960 420 L964 346"/></g>
    <g fill="#EEF1F5" stroke="#7D8590" stroke-width="1"><rect x="838" y="338" width="16" height="9" rx="1"/><rect x="956" y="338" width="16" height="9" rx="1"/></g>
    <path d="M905 384 L905 362" stroke="#555" stroke-width="2"/><path class="flag" d="M905 362 L925 367 L905 372 Z" fill="#E2001A"/>
  </g>
  <!-- fields and the road -->
  <rect x="0" y="430" width="1600" height="570" fill="url(#field)"/>
  {side}
  <path d="M790 430 L810 430 L1900 1000 L-300 1000 Z" fill="url(#road)"/>
  <path d="M790 430 L-300 1000" stroke="#FFFFFF" stroke-width="8"/>
  <path d="M810 430 L1900 1000" stroke="#FFFFFF" stroke-width="8"/>
  <path class="lane lane-a" d="M{a1:.1f} {b1} L{a2:.1f} {b2}" stroke="#FFFFFF" stroke-width="10" stroke-dasharray="70 90" fill="none"/>
  <path class="lane lane-b" d="M{c1:.1f} {d1} L{c2:.1f} {d2}" stroke="#FFFFFF" stroke-width="10" stroke-dasharray="70 90" fill="none"/>
  <!-- the convoy: Hapoel fans on the way, each car in its lane, scarves streaming back in the wind -->
  <g class="convoy">{cars}</g>
  <!-- windscreen: pillars, mirror, reflections -->
  <rect width="1600" height="1000" fill="url(#glass)"/>
  <path d="M0 0 L250 0 L60 760 L0 800 Z" fill="#141518"/>
  <path d="M1600 0 L1350 0 L1540 760 L1600 800 Z" fill="#141518"/>
  <path d="M0 0 L1600 0 L1600 40 Q800 70 0 40 Z" fill="#141518"/>
  <g class="mirror"><rect x="770" y="40" width="10" height="40" fill="#141518"/><rect x="680" y="76" width="190" height="56" rx="18" fill="#141518"/><rect x="690" y="84" width="170" height="40" rx="13" fill="#9DBBD6"/><rect x="690" y="104" width="170" height="20" rx="8" fill="#7B8289"/>
    <g class="freshener"><path d="M775 132 L775 158" stroke="#ddd" stroke-width="2"/><path d="M775 156 L800 188 L792 188 L816 222 L806 222 L828 258 L722 258 L744 222 L734 222 L758 188 L750 188 Z" fill="#E2001A" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><rect x="769" y="258" width="12" height="10" fill="#E2001A" stroke="#fff" stroke-width="2"/><text x="775" y="246" text-anchor="middle" font-family="Heebo, Arial" font-weight="800" font-size="19" fill="#fff">הפועל</text></g>
  </g>
  <!-- dashboard -->
  <path d="M-20 1000 L-20 790 Q300 720 800 712 Q1300 720 1620 790 L1620 1000 Z" fill="url(#dash)"/>
  <path d="M-20 790 Q300 720 800 712 Q1300 720 1620 790" stroke="#3a3b40" stroke-width="3" fill="none"/>
  <!-- steering wheel (driver on the left) -->
  <g class="wheel"><circle cx="360" cy="1060" r="250" fill="none" stroke="#111113" stroke-width="46"/><circle cx="360" cy="1060" r="250" fill="none" stroke="#2a2a2e" stroke-width="4"/>
    <path d="M150 1000 Q360 930 570 1000" stroke="#111113" stroke-width="40" fill="none"/><circle cx="360" cy="990" r="50" fill="#18181b"/>
    <circle cx="360" cy="990" r="22" fill="#E2001A"/></g>
  <g class="gauge"><circle cx="360" cy="828" r="40" fill="#141416" stroke="#3a3a3f" stroke-width="3"/><path class="needle" d="M360 828 L388 806" stroke="#FF3B3B" stroke-width="4" stroke-linecap="round"/></g>
  <!-- the scarf on the dashboard -->
  <g class="scarf" transform="translate({scarf_x} 740) rotate(-2)">
    <g class="scarf-wave">
      <g transform="skewX(-8)">{stripes}<rect x="0" y="0" width="760" height="60" fill="url(#scarfshade)"/>
      <rect x="190" y="8" width="380" height="44" fill="#E2001A"/>
      <text x="380" y="42" text-anchor="middle" font-family="Heebo, Arial" font-weight="800" font-size="32" fill="#FFFFFF">הפועל תל אביב</text>
      </g>
    </g>
  </g>
  <g class="dash-glow"><rect x="1080" y="880" width="160" height="28" rx="6" fill="#120607"/><text x="1160" y="900" text-anchor="middle" font-family="Heebo, Arial" font-weight="700" font-size="16" fill="#FF5A5A">⚽ 90:00</text></g>
</svg>'''
    for gid in ('sky', 'sun', 'field', 'road', 'dash', 'glass', 'scarfshade'):
        out = out.replace(f'id="{gid}"', f'id="{uid}-{gid}"').replace(f'url(#{gid})', f'url(#{uid}-{gid})')
    return out

ANIM_CSS = '''.drive-art .lane { animation: drive-lane 0.7s linear infinite; }
@keyframes drive-lane { to { stroke-dashoffset: -160; } }
.drive-art .lamp { transform-box: view-box; transform-origin: 800px 430px; }
.drive-art .lamp-inner { transform-box: view-box; transform-origin: 800px 430px; }
.drive-art .lamp-l { animation: lamp-l 2.7s cubic-bezier(.55,0,1,.45) infinite; }
.drive-art .lamp-r { animation: lamp-r 2.7s cubic-bezier(.55,0,1,.45) infinite; }
@keyframes lamp-l { 0% { transform: translate(0,0) scale(0.15); opacity: 0; } 15% { opacity: 1; } 100% { transform: translate(-900px, 420px) scale(2.6); opacity: 1; } }
@keyframes lamp-r { 0% { transform: translate(0,0) scale(0.15); opacity: 0; } 15% { opacity: 1; } 100% { transform: translate(900px, 420px) scale(2.6); opacity: 1; } }
.drive-art .cloud { animation: cloud-drift 60s ease-in-out infinite alternate; }
@keyframes cloud-drift { from { transform: translateX(0); } to { transform: translateX(-140px); } }
.drive-art .flag { transform-box: fill-box; transform-origin: 0 50%; animation: flutter 0.5s ease-in-out infinite alternate; }
@keyframes flutter { from { transform: scaleX(1) skewY(-6deg); } to { transform: scaleX(0.85) skewY(6deg); } }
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
'''

if __name__ == '__main__':
    root = pathlib.Path(__file__).resolve().parent.parent
    html = (root / 'index.html').read_text()
    scenes = iter([scene(scarf_x=820), scene('350 80 900 920', 'drive-art drive-phone', scarf_x=430, uid='p')])
    html, n = re.subn(r'<svg class="drive-art[^"]*"[\s\S]*?</svg>', lambda m: next(scenes), html)
    assert n == 2, n
    (root / 'index.html').write_text(html)
    css = (root / 'src/style.css').read_text()
    start = css.index('.drive-art .lane {')
    end = css.index('.leaving .drive-art .lane')
    css = css[:start] + ANIM_CSS + '\n' + css[end:]
    (root / 'src/style.css').write_text(css)
    print('scenes rebuilt')
