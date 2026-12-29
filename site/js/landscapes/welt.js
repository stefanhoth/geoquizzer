// Landschaft vom Palmenstrand über Wüste, Savanne und Hochgebirge bis zum Polareis
// Eine Landschaft besteht aus dem Höhenprofil (points) und einer Funktion, die das Bild als SVG zeichnet.
// h(x) liefert die Geländehöhe an der Stelle x, line(f) einen gefüllten Pfad entlang der Funktion f.
export const label =
  'Landschaft vom Palmenstrand über Wüste, Savanne und Hochgebirge bis zum Polareis, durch die eine Wanderin läuft';

export const points = [[0,350],[80,350],[128,284],[210,272],[270,252],[340,274],[420,250],[500,272],[600,268],[760,266],[815,218],[850,228],[925,140],[965,178],[1015,150],[1070,216],[1125,262],[1230,268],[1330,262],[1360,246],[1480,246],[1496,350],[1600,350]];

export function draw({ h, line }) {
const at=(x,k,d)=>`<g transform="translate(${x} ${h(x)+3}) scale(${k})">${d}</g>`;
const palm=(x,k)=>at(x,k,'<path d="M-3 0Q-1-26 7-48l4 1Q5-24 4 0z" fill="#8a5a33"/><path d="M9-48Q-6-62-19-46-6-52 9-48-8-46-14-32-2-42 9-48 10-66 26-64 14-58 9-48 28-54 34-38 22-46 9-48 22-40 22-28 14-38 9-48" fill="#1f7f4a" stroke="#1f7f4a" stroke-width="3" stroke-linejoin="round"/>');
const pyr=(x,k)=>at(x,k,'<path d="M-46 4 0-52 46 4z" fill="#ffe08a"/><path d="M0-52 46 4H10z" fill="#d9954a"/>');
const aca=(x,k)=>at(x,k,'<path d="M-2 0-1-22-14-34M-1-22 12-34M3 0 1-22" stroke="#6b4426" stroke-width="4" fill="none"/><path d="M-32-34Q-24-47-4-46 22-50 31-34z" fill="#6d9a3a"/><path d="M4-34Q20-36 24-44 30-40 31-34z" fill="#4c7427"/>');
const ele=(x,k)=>at(x,k,'<path d="M-24 0V-20Q-24-34-6-34H8Q14-42 24-38 32-34 31-22L33-6Q33 0 38-2 38 4 32 3 27 2 26-8L24-16Q20-12 16-13V0H8V-10H-12V0z" fill="#7d8b95"/><path d="M12-36Q3-26 11-16 20-20 19-34z" fill="#5f6d78"/><path d="M26-14Q32-10 36-14L27-19z" fill="#fff"/><circle cx="24" cy="-29" r="1.500" fill="#1d2a33"/>');
const pag=(x,k)=>at(x,k,'<path d="M-15 0V-18H15V0zM-11-24V-38H11V-24zM-7-44V-56H7V-44z" fill="#f6e3c2"/><path d="M4-18H15V0H4zM3-38h8v14H3zM2-56H7v12H2z" fill="#d9bb8d"/><path d="M-25-16Q-15-19-12-27H12Q15-19 25-16zM-20-36Q-11-39-8-46H8Q11-39 20-36zM-15-54Q-7-57 0-68 7-57 15-54z" fill="#c4362b"/><path d="M0-66V-78" stroke="#8d231b" stroke-width="2"/><path d="M-4 0V-10H4V0z" fill="#6b2a1d"/>');
const pen=(x,k)=>at(x,k,'<path d="M-8-2Q-12-26 0-30 12-26 8-2z" fill="#1b2733"/><path d="M-5-2Q-7-20 1-22 8-18 6-2z" fill="#fff"/><path d="M5-25 13-23 5-21z" fill="#ff9d2e"/><path d="M-7 0h6M2 0h6" stroke="#ff9d2e" stroke-width="3" stroke-linecap="round"/><circle cx="3" cy="-25" r="1.300" fill="#fff"/>');
const boat=(x,y,c)=>`<g transform="translate(${x} ${y})"><path d="M-16 0H16L10 8H-11z" fill="#7a2e1d"/><path d="M1-34V-2H17z" fill="${c}"/><path d="M-2-28V-2H-13z" fill="#fff"/></g>`;
const stops=a=>a.map(([o,c])=>`<stop offset="${o}" stop-color="${c}"/>`).join('');
return `<defs><linearGradient id="land" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1600" y2="0">${stops([[0,'#ffc4e4'],[.31,'#ffa6d6'],[.36,'#ff8ccb'],[.47,'#ff79c2'],[.5,'#f25fb2'],[.8,'#ec4aa6'],[.835,'#fff0f9'],[1,'#fff']])}</linearGradient>
<linearGradient id="rock" gradientUnits="userSpaceOnUse" x1="0" y1="130" x2="0" y2="250">${stops([[0,'#fff'],[.32,'#fff'],[.32,'#a3246f'],[.58,'#a3246f'],[.58,'#c93a8b'],[.8,'#c93a8b'],[.8,'#e14c9f'],[1,'#e14c9f']])}</linearGradient>
<clipPath id="g"><path d="${line(h)}"/></clipPath></defs>
<circle cx="1290" cy="128" r="32" fill="var(--sun)"/>
<path d="${line(x=>Math.min(300,h(x)*.5+134-14*Math.sin(x/53)-8*Math.sin(x/21)))}" fill="var(--far)"/>
<g fill="#fff" opacity=".8"><path d="M500 176c0-12 18-16 25-7 8-12 30-7 30 6h9c7 0 7 10 0 10h-66c-9 0-8-9 2-9"/><path d="M1130 162c0-12 18-16 25-7 8-12 30-7 30 6h9c7 0 7 10 0 10h-66c-9 0-8-9 2-9"/></g>
<path d="M0 291H160V340H0zM1440 291H1600V340H1440z" fill="#9a4dff"/>${boat(46,284,'#e2572f')}
<path d="M1536 292 1550 262 1564 272 1580 248 1600 292z" fill="#fff"/><path d="M1580 248 1600 292H1572z" fill="#ffc9e6"/>
${pyr(352,.9)}${pyr(292,1.1)}
<path d="${line(h)}" fill="url(#land)"/>
<g clip-path="url(#g)"><path d="M772 130H1112V250H772z" fill="url(#rock)"/><path d="M925 130 950 186 936 212 968 250H1052L964 172zM1015 140 1038 190 1024 214 1050 250H1112L1068 208zM815 210 834 236 828 250H872L852 226z" fill="#2b1c14" opacity=".18"/><path d="M270 240 300 276 280 300H380L335 274zM420 240 446 272 430 300H530L490 270z" fill="#8a5a1a" opacity=".2"/></g>
${palm(150,.95)}${palm(186,.75)}${palm(460,.6)}
${aca(560,1)}${aca(700,.85)}${ele(628,.95)}${ele(662,.55)}
${pag(1190,1)}${[1146,1238,1262].map((x,i)=>at(x,.8+i*.1,'<path d="M-2 0h4v-12h-4z" fill="#6b4426"/><circle cy="-22" r="13" fill="#f2a5b8"/><path d="M4-34a13 13 0 010 24Q12-22 4-34" fill="#d97f97"/>')).join('')}
${pen(1382,.9)}${pen(1406,.7)}${pen(1452,1)}`;
}
