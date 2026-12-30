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

// Version texte complète, lisible sans jouer
export function resumeHTML() {
  const sec = (t, body) => `<section><h2>${t}</h2>${body}</section>`;
  const item = (title, right, sub, body) => `<div class="item"><div class="ih"><strong>${title}</strong><span>${right}</span></div>${sub ? `<div class="sub">${sub}</div>` : ''}${body}</div>`;
  return `
    <header>
      <h1>${CV.name}</h1>
      <p class="lead">${CV.tagline}</p>
      <p class="meta">${CV.location}</p>
      ${links()}
    </header>
    ${sec('Education', CV.education.map(s => item(s.school, s.dates, `${s.degree} · ${s.place}`, list(s.points))).join(''))}
    ${sec('Experience', CV.experience.map(j => item(j.role, j.dates, `${j.org} · ${j.place}`, list(j.points))).join(''))}
    ${sec('Projects', CV.projects.map(p => item(p.name + (p.badge ? ` (${p.badge})` : ''), p.dates, `${p.stack.join(', ')} · ${p.team.toLowerCase()}`, list(p.points))).join(''))}
    ${sec('Technical skills', Object.entries(CV.skills).map(([k, arr]) => `<p><strong>${k}:</strong> ${arr.join(', ')}</p>`).join(''))}
    ${sec('Awards & additional information',
      CV.awards.map(a => `<p><strong>${a.name}:</strong> ${a.detail} (${a.dates})</p>`).join('') +
      `<p><strong>Languages:</strong> ${CV.languages.join(', ')}</p><p><strong>Interests:</strong> ${CV.interests.join(', ')}</p>`)}
    <p class="pdf"><a href="CV.pdf" target="_blank" rel="noopener">Open the PDF version</a></p>`;
}
