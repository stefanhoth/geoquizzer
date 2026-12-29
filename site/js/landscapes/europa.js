// Landschaft von der Küste über die Alpen bis zum Mittelmeer
// Eine Landschaft besteht aus dem Höhenprofil (points) und einer Funktion, die das Bild als SVG zeichnet.
// h(x) liefert die Geländehöhe an der Stelle x, line(f) einen gefüllten Pfad entlang der Funktion f.
export const label =
  'Landschaft von der Küste über die Alpen bis zum Mittelmeer, durch die eine Wanderin läuft';

export const points = [[0,312],[90,312],[125,284],[230,274],[400,270],[470,262],[540,214],[600,232],[660,208],[720,246],[790,238],[840,176],[868,190],[925,138],[960,172],[1010,146],[1060,214],[1110,262],[1210,270],[1290,216],[1350,236],[1420,262],[1475,286],[1510,312],[1600,312]];

export function draw({ h, line }) {
const fir=(x,k=1)=>`<g transform="translate(${x} ${h(x)+3}) scale(${k})"><path d="M-2 0h4v-8h-4z" fill="#5b3a21"/><path d="M0-44 13-6H-13z" fill="#1d6a43"/><path d="M0-44 13-6H3z" fill="#124a30"/></g>`;
const cyp=x=>`<g transform="translate(${x} ${h(x)+3})"><path d="M0-46C9-30 8-8 0 0-8-8-9-30 0-46" fill="#2c7048"/><path d="M0-46C9-30 8-8 0 0 3-14 3-30 0-46" fill="#1b4c31"/></g>`;
const mill=(x,k)=>`<g transform="translate(${x} ${h(x)+3}) scale(${k})"><path d="M-2 0-1-66h2L2 0z" fill="#fff"/><g fill="#fff" stroke="#9fb8c2" stroke-width=".6"><path d="M0-66-3-90 0-102 3-90z"/><path d="M0-66-3-90 0-102 3-90z" transform="rotate(120 0 -66)"/><path d="M0-66-3-90 0-102 3-90z" transform="rotate(240 0 -66)"/></g></g>`;
const boat=(x,y,c)=>`<g transform="translate(${x} ${y})"><path d="M-16 0H16L10 8H-11z" fill="#7a2e1d"/><path d="M1-34V-2H17z" fill="${c}"/><path d="M-2-28V-2H-13z" fill="#fff"/></g>`;
return `<defs><linearGradient id="hyp" gradientUnits="userSpaceOnUse" x1="0" y1="130" x2="0" y2="330">
${[[0,'#fff'],[.17,'#fff'],[.17,'#a9714b'],[.33,'#a9714b'],[.33,'#cf9a55'],[.47,'#cf9a55'],[.47,'#ecc76a'],[.6,'#ecc76a'],[.6,'#a9c65a'],[.71,'#a9c65a'],[.71,'#5fa552'],[1,'#5fa552']].map(([o,c])=>`<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>
<clipPath id="g"><path d="${line(h)}"/></clipPath></defs>
<circle cx="1240" cy="124" r="34" fill="var(--sun)"/>
<path d="${line(x=>Math.min(300,h(x)*.55+118-16*Math.sin(x/47)-9*Math.sin(x/19)))}" fill="var(--far)"/>
<g fill="#fff" opacity=".75"><path d="M560 150c0-12 18-16 25-7 8-12 30-7 30 6h9c7 0 7 10 0 10h-66c-9 0-8-9 2-9"/><path d="M1130 172c0-12 18-16 25-7 8-12 30-7 30 6h9c7 0 7 10 0 10h-66c-9 0-8-9 2-9"/></g>
<g fill="#1c86b8"><path d="M0 291H160V340H0zM1440 291H1600V340H1440z"/></g>
${boat(48,284,'#ffcf33')}${boat(1552,284,'#e2572f')}
${mill(255,.75)}${mill(310,.9)}${mill(372,.7)}
<g transform="translate(128 288)"><path d="M-9 0-6-62H6L9 0z" fill="#fff"/><path d="M-8.2-16-7.4-32H7.4l.8 16zM-6.7-46-6-62H6l.7 16z" fill="#d43d2a"/><path d="M-7-62H7V-65H-7z" fill="#23323b"/><path d="M-4-65V-74H4V-65z" fill="#ffe58a"/><path d="M-6-74 0-81 6-74z" fill="#23323b"/></g>
<path d="${line(h)}" fill="url(#hyp)"/>
<g clip-path="url(#g)" fill="#3b2415" opacity=".17"><path d="M925 130 952 190 938 215 975 262 1060 262 958 168zM1010 138 1034 190 1022 214 1052 262H1110L1060 205zM840 168 856 206 846 226 872 262 900 262 868 186zM540 210 562 236 556 262H620L600 228zM660 204 684 236 676 262H740L716 244zM1290 212 1312 240 1304 262H1370L1346 234z"/></g>
<g transform="translate(436 268)"><path d="M-17 2V-18H17V2z" fill="#fff"/><path d="M-21-17 0-36 21-17z" fill="#c4452d"/><path d="M0-36 21-17H8z" fill="#92301f"/><path d="M-17-8H17M-6-18V2M7-18V2M-17 2-6-8M7-8 17 2" stroke="#5b3a21" stroke-width="2.4" fill="none"/></g>
${[498,516,560,578,596,616,634,690,706,724].map((x,i)=>fir(x,.62+(i*7%4)*.1)).join('')}
<g transform="translate(661 211)"><path d="M-26 6V-20H-14V-10H12V-34H26V6z" fill="#e6dcc8"/><path d="M12-34H26V6H19z" fill="#bfb196"/><path d="M-29-20-20-36-11-20zM9-34 19-52 29-34z" fill="#3f5f7a"/><path d="M-4 6V-2a4 4 0 018 0V6z" fill="#5b3a21"/></g>
${[768,783,1082].map(x=>fir(x,.6)).join('')}
${[1140,1158,1176,1262,1326].map(cyp).join('')}
<g transform="translate(1222 270)"><path d="M-32 4V0H32V4zM-28-36V-41H28V-36z" fill="#fff4dc"/><path d="M-32-41 0-56 32-41z" fill="#e8d3a8"/>${[-24,-10,4,18].map(x=>`<path d="M${x}-36h7V0h-7z" fill="#fff4dc"/><path d="M${x+4}-36h3V0h-3z" fill="#d3bb8b"/>`).join('')}</g>`;
}
