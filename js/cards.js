// Contenu HTML des cartes d'info et de la version texte du CV
import { CV } from './data/cv.js';

const list = pts => pts && pts.length ? `<ul>${pts.map(p => `<li>${p}</li>`).join('')}</ul>` : '';
const chips = arr => `<div class="chips">${arr.map(s => `<span class="chip">${s}</span>`).join('')}</div>`;
const logo = file => file ? `<img class="logo" src="assets/logos/${file}" alt="">` : '';
const meta = (...parts) => `<p class="meta">${parts.filter(Boolean).join(' · ')}</p>`;
const links = () => `
  <div class="contact">
    <div class="row"><span class="k">Email</span><span class="v">${CV.contact.email}</span><button type="button" class="mini" data-copy="${CV.contact.email}">Copy</button></div>
    <div class="row"><span class="k">LinkedIn</span><a href="${CV.contact.linkedin}" target="_blank" rel="noopener">${CV.contact.linkedin.replace('https://', '')}</a></div>
    <div class="row"><span class="k">GitHub</span><a href="${CV.contact.github}" target="_blank" rel="noopener">${CV.contact.github.replace('https://', '')}</a></div>
  </div>`;

export const cards = {
  contact: () => ({
    title: CV.name,
    html: `<p class="lead">${CV.tagline}</p>${meta(CV.location)}<p>${CV.summary}</p>${links()}`
  }),
  project: i => {
    const p = CV.projects[i];
    return { title: p.name, html: `${logo(p.logo)}${p.badge ? `<p class="badge">★ ${p.badge}</p>` : ''}${meta(p.team, p.dates)}${list(p.points)}${chips(p.stack)}` };
  },
  job: i => {
    const j = CV.experience[i];
    return { title: j.role, html: `${logo(j.logo)}${meta(j.org, j.place, j.dates)}${list(j.points)}${chips(j.tags)}` };
  },
  school: i => {
    const s = CV.education[i];
    return { title: s.school, html: `${logo(s.logo)}<p class="lead">${s.degree}</p>${meta(s.place, s.dates)}${list(s.points)}` };
  },
  icpc: () => {
    const a = CV.awards[0];
    return {
      title: a.name,
      html: `${logo('icpc.png')}<p class="badge">★ ${a.detail}</p>${meta(a.dates, 'Honolulu, during my exchange semester at Hawaii Pacific University')}`
    };
  },
  iqm: () => {
    const p = CV.projects[0];
    return { title: 'IQM QEC Challenge', html: `${logo(p.logo)}<p class="badge">★ ${p.badge}</p>${meta(p.team, p.dates)}${list(p.points)}${chips(p.stack)}` };
  },
  interests: () => ({
    title: 'Off the keyboard',
    html: `<h3>Interests</h3>${chips(CV.interests)}<p class="meta">Jam on stage at the Aero Riffs music store, or fly the FPV drone parked by the entrance.</p><h3>Languages</h3>${chips(CV.languages)}`
  })
};

// Version texte complète, lisible sans jouer : en-tête en bandeau, colonne principale en frise, colonne latérale
export function resumeHTML() {
  const sec = (icon, t, body) => `<section><h2><span aria-hidden="true">${icon}</span>${t}</h2>${body}</section>`;
  const item = (title, date, sub, body, badge = '') =>
    `<div class="rv-item"><div class="rv-ih"><strong>${title}</strong><span class="rv-date">${date}</span></div>` +
    `${badge ? `<span class="rv-badge">★ ${badge}</span>` : ''}${sub ? `<div class="rv-sub">${sub}</div>` : ''}${body}</div>`;
  const tags = arr => `<div class="rv-tags">${arr.map(x => `<span>${x}</span>`).join('')}</div>`;
  const c = CV.contact;
  return `
    <header class="rv-head">
      <h1>${CV.name}</h1>
      <p class="rv-tag">${CV.tagline}</p>
      <p class="rv-loc">${CV.location}</p>
      <div class="rv-links">
        <span class="rv-pill"><span class="v">${c.email}</span><button type="button" class="mini" data-copy="${c.email}">Copy</button></span>
        <a class="rv-pill" href="${c.linkedin}" target="_blank" rel="noopener">LinkedIn</a>
        <a class="rv-pill" href="${c.github}" target="_blank" rel="noopener">GitHub</a>
        <a class="rv-pill rv-pdf" href="CV.pdf" target="_blank" rel="noopener">PDF ↓</a>
      </div>
    </header>
    <div class="rv-grid">
      <div class="rv-main">
        ${sec('🎓', 'Education', CV.education.map(e => item(e.school, e.dates, `${e.degree} · ${e.place}`, list(e.points))).join(''))}
        ${sec('💼', 'Experience', CV.experience.map(j => item(j.role, j.dates, `${j.org} · ${j.place}`, list(j.points))).join(''))}
        ${sec('🧪', 'Projects', CV.projects.map(p => item(p.name, p.dates, `${p.team} · ${p.stack.join(', ')}`, list(p.points), p.badge)).join(''))}
      </div>
      <aside class="rv-side">
        ${sec('🛠️', 'Skills', Object.entries(CV.skills).map(([k, arr]) => `<h3>${k}</h3>${tags(arr)}`).join(''))}
        ${sec('🏆', 'Awards', CV.awards.map(a => `<div class="rv-award"><strong>${a.name}</strong><span>${a.detail}</span><span class="rv-date">${a.dates}</span></div>`).join(''))}
        ${sec('🌍', 'Languages', tags(CV.languages))}
        ${sec('🎸', 'Interests', tags(CV.interests))}
      </aside>
    </div>`;
}
