// Собирает страницы кейсов и About:  node src/build.mjs
// Тексты и порядок картинок — src/projects.json. Шапка и футер берутся из index.html.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const home = fs.readFileSync(root + 'index.html', 'utf8');
const projects = JSON.parse(fs.readFileSync(root + 'src/projects.json', 'utf8'));
const pick = re => { const m = home.match(re); if (!m) throw new Error('index.html: не найдено ' + re); return m[0]; };
const header = pick(/<header class="header">[\s\S]*?<\/header>/);
const footer = pick(/<footer class="footer"[\s\S]*?<\/footer>/);
const version = pick(/\?v=\d+/);
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const page = ({ title, description, body }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)} — Pavel Petukhov</title>
<meta name="description" content="${esc(description)}">
<link rel="stylesheet" href="fonts.css${version}">
<link rel="stylesheet" href="style.css${version}">
<script>document.documentElement.classList.add('js')</script>
</head>
<body>

${header}

<div class="stage">
  <main class="page" id="page">
    <div class="page__inner" id="page-inner">
${body}
    </div>
  </main>
  <div class="runway" id="runway" aria-hidden="true"></div>
</div>

${footer}

<script src="main.js${version}"></script>
</body>
</html>
`;

const SIZES = { bleed: '100vw', full: '100vw', half: '(min-width: 768px) 50vw, 100vw', third: '(min-width: 768px) 33vw, 100vw', quarter: '(min-width: 768px) 33vw, 100vw' };
const image = (im, { alt = '', size, eager, cls }) => {
  const small = im.src.replace('.', '-s.');
  const srcset = im.L > im.S ? ` srcset="img/cases/${small} ${im.S}w, img/cases/${im.src} ${im.L}w" sizes="${SIZES[size]}"` : '';
  const box = im.w ? ` width="${Math.round(im.w)}" height="${Math.round(im.h)}" style="aspect-ratio:${im.w}/${im.h};object-fit:cover"` : '';
  return `<img${cls ? ` class="${cls}"` : ''} src="img/cases/${im.src}"${srcset}${cls === 'cover__image' ? '' : box} alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>`;
};

for (const p of projects) {
  const cover = p.cover.bg
    ? `<div class="cover__band" style="background:${p.cover.bg}">${image(p.cover, { alt: p.title, size: 'half', eager: true })}</div>`
    : p.cover.vimeo
      ? `<div class="cover__video" data-vimeo="${p.cover.vimeo}"></div>`
      : image(p.cover, { alt: p.title, size: 'full', eager: true, cls: 'cover__image' });
  const rows = p.rows.map(r => `          <div class="row row--${r.type}">
${r.items.map(i => `            <div class="row__cell">${image(i, { size: i.size, cls: 'size-' + i.size })}</div>`).join('\n')}
          </div>`).join('\n');
  const body = `      <article class="project">
        <div class="cover cover--${p.slug}">${cover}</div>
        <section class="info">
          <h1>${esc(p.title)}</h1>
          <div class="info__text">
${p.text.map(t => `            <p>${esc(t)}</p>`).join('\n')}
            <p class="info__credits">${p.credits.map(esc).join('<br>')}</p>
          </div>
        </section>
        <section class="gallery gallery--${p.slug}" aria-label="Project images">
${rows}
        </section>
      </article>`;
  fs.writeFileSync(`${root}${p.slug}.html`, page({ title: p.title, description: p.text[0], body }));
}

const bio = [
  'Art and design director with 15 years of experience in design, advertising and branding. I have worked at leading agencies (VMLY&R, McCann, Mullenlowe, FCB, M&C Saatchi) with major international and Russian brands, including RedBull, Beluga Group, Takeda, KIA, LG, Danone, Unilever, British American Tobacco, VW, Raiffeisen Bank, Winline, Mondelez, Hasbro, Sber, Pepsico, IKEA, Tele2, Alfa Bank, Kronshtadt and etc.',
  'I specialize in creating visual communication and bringing structure to design: the team, the processes and the systems that let brand, product and marketing ship consistent work at speed.',
  'Since 2022, I have been involved in teaching practice.',
];
fs.writeFileSync(root + 'about.html', page({
  title: 'About',
  description: bio[1],
  body: `      <section class="about">
        <div>
          <h1>Pavel Petukhov</h1>
          <p>67.49718488702767, 64.06049679143514</p>
          <p>27.06.1989</p>
        </div>
        <div class="about__bio">
${bio.map(t => `          <p>${esc(t)}</p>`).join('\n')}
        </div>
        <p><a href="petukhov-portfolio-2022-2025.pdf" download>Download full portfolio 2022-2025</a></p>
      </section>`,
}));
console.log('Готово: ' + projects.map(p => p.slug + '.html').join(', ') + ', about.html');
