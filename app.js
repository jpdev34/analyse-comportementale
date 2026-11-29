/* Analyse comportementale · Parcours de formation
   Contenu pédagogique : data/parcours.json, data/fiches.json et data/exercices.json (mis à jour par versions).
   Données personnelles : localStorage, une entrée par profil, jamais touchées par une mise à jour. */
(function () {
  'use strict';
  var APP_VERSION = '2.5.2';
  /* Réglages de publication : à remplir une fois l'adresse en ligne connue. */
  var SITE = { url: 'https://jpdev34.github.io/analyse-comportementale/', editeur: 'JPdev34', contact: 'jptdev34@gmail.com', qr: true, dons: 'https://ko-fi.com/jpdev34', autres: [] };
  var AVIS_KEY = 'acpf-avis';
  var STORE_KEY = 'acpf-donnees';
  var NAV_KEY = 'acpf-nav';
  var THEME_KEY = 'acpf-theme';
  var HOST_THEME = document.documentElement.hasAttribute('data-theme-app') ? null : document.documentElement.getAttribute('data-theme');
  function getTheme() { try { var t = localStorage.getItem(THEME_KEY); return t === 'light' || t === 'auto' ? t : 'dark'; } catch (e) { return 'dark'; } }
  function applyTheme() {
    var t = getTheme(), root = document.documentElement;
    if (t !== 'auto') root.setAttribute('data-theme', t);
    else if (HOST_THEME) root.setAttribute('data-theme', HOST_THEME);
    else root.removeAttribute('data-theme');
  }
  applyTheme();
  function themeHtml() {
    var t = getTheme(), o = [['dark', 'Sombre'], ['light', 'Clair'], ['auto', 'Automatique']];
    return '<section class="panel stack" id="theme"><h2>Affichage</h2><p class="small muted">Le thème sombre est utilisé par défaut. « Automatique » suit le réglage de ton appareil. Ce choix est enregistré sur cet appareil.</p><div class="seg" role="group" aria-label="Thème de l\'application">' +
      o.map(function (x) { return '<button type="button" data-theme-set="' + x[0] + '" aria-pressed="' + (t === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div></section>';
  }
  var D = null, FI = null, FBY = {}, EX = null, EXBY = {}, CAS = {};
  var app = document.getElementById('app');

  /* ---------- Stockage local (profils, statuts, notes) ---------- */
  var mem = null;
  function blank() { return { schema: 1, actif: 'p1', profils: { p1: { nom: 'Mon profil', seances: {}, fiches: {}, notes: {}, derniere: null } } }; }
  function load() {
    if (mem) return mem;
    try { var raw = localStorage.getItem(STORE_KEY); mem = raw ? JSON.parse(raw) : blank(); } catch (e) { mem = blank(); }
    if (!mem.profils || !mem.profils[mem.actif]) mem = blank();
    return mem;
  }
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(mem)); } catch (e) { /* stockage indisponible : les données restent pour cette visite */ } }
  function ensure(p) { ['seances', 'fiches', 'notes', 'cartes', 'exos', 'questions', 'cas', 'grilles', 'discours', 'chercheurs', 'mythes', 'reglages', 'repondre', 'examens', 'favoris'].forEach(function (k) { if (!p[k] || typeof p[k] !== 'object') p[k] = {}; }); return p; }
  function P() { return ensure(load().profils[load().actif]); }

  /* ---------- Outils ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function mod(n) { return D.modules[n - 1]; }
  function sem(n) { return D.semaines[n - 1]; }
  function sea(n) { return D.seances[n - 1]; }
  function weekLabel(w) { return 'Semaine ' + w; }
  var ST = {
    '': { t: 'Pas commencée', c: '' },
    etudiee: { t: 'Étudiée', c: 'done' },
    revoir: { t: 'À revoir', c: 'redo' },
    maitrisee: { t: 'Maîtrisée', c: 'ok' }
  };
  var LVL = { etabli: 'Établi par la recherche', nuance: 'Établi, avec des nuances', methode: 'Notion de méthode', clinique: 'Concept clinique, peu vérifié par l\'expérience', pratique: 'Repère de praticien, peu testé scientifiquement', vulgarisation: 'Notion de vulgarisation, peu étudiée', officiel: 'Trouble décrit dans les classifications (DSM, CIM)', debattu: 'Notion débattue entre spécialistes', droit: 'Règle de droit, présentée simplement' };
  var NATURE = { trait: 'Trait de personnalité', concept: 'Concept de recherche', diagnostic: 'Diagnostic clinique (DSM, CIM)', populaire: 'Expression populaire', methode: 'Notion de méthode' };
  var ETH = { honnete: 'Technique honnête', 'selon-usage': 'Honnête ou trompeuse selon l\'usage', 'a-reperer': 'À repérer, pas à utiliser' };
  function modsOf(list) { var m = {}; list.forEach(function (x) { var se = sea(+x.seance || (FBY[x.fiche] ? FBY[x.fiche].seance : 0)); if (se) m[se.module] = 1; }); return Object.keys(m).map(Number).sort(function (a, b) { return a - b; }); }
  function modsLabel(ms) { if (!ms.length) return ''; var parts = [], i = 0; while (i < ms.length) { var j = i; while (j + 1 < ms.length && ms[j + 1] === ms[j] + 1) j++; parts.push(j - i >= 2 ? ms[i] + ' à ' + ms[j] : j > i ? ms[i] + ', ' + ms[j] : '' + ms[i]); i = j + 1; } var t = parts.join(', '); var k = t.lastIndexOf(', '); if (k > 0) t = t.slice(0, k) + ' et ' + t.slice(k + 2); return (ms.length > 1 ? 'Modules ' : 'Module ') + t; }
  function status(n) { return P().seances[n] || ''; }
  function statusPill(n) { var s = status(n); return s ? '<span class="pill ' + ST[s].c + ' st">' + ST[s].t + '</span>' : ''; }
  function hasContent(s) { return s.notions.some(function (x) { return x.fiche; }) || (s.fiches_complementaires || []).length || !!CAS[s.num] || !!(s.revision || s.examen_final || s.bilan); }
  function availPill(s) { return hasContent(s) ? '' : '<span class="pill soon">Contenu à venir</span>'; }
  function fmtPill(s) { var cls = /cas|Évaluation|Examen/.test(s.format) ? 'case' : 'fmt'; return '<span class="pill ' + cls + '">' + esc(s.format) + '</span>'; }
  function seanceTitle(s) { return esc(s.intitule); }
  function toast(msg) { var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200); }
  function nextSeance() {
    var p = P();
    if (p.derniere) { var m = /^seance-(\d+)$/.exec(p.derniere); if (m) return +m[1]; }
    for (var i = 1; i <= 125; i++) if (!p.seances[i]) return i;
    return 125;
  }
  function firstPending() { var p = P(); for (var i = 1; i <= 125; i++) if (!p.seances[i]) return i; return null; }

  /* ---------- Routage par ancre (#seance-8) ---------- */
  function route() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    if (!h) return { name: 'accueil' };
    var m = /^([a-z-]+?)-(\d+)$/.exec(h);
    if (m && ['module', 'semaine', 'seance', 'atelier', 'cartes', 'exercices', 'cas', 'discours'].indexOf(m[1]) >= 0) return { name: m[1], n: +m[2] };
    if (h.indexOf('fiche-') === 0) return { name: 'fiche', id: h.slice(6) };
    return { name: h };
  }
  function go(hash) { if (location.hash === '#' + hash) render(); else location.hash = hash; }

  /* Pile de navigation interne : sert au bouton Retour quand on arrive directement sur un écran. */
  function navStack() { try { return JSON.parse(sessionStorage.getItem(NAV_KEY) || '[]'); } catch (e) { return []; } }
  function setStack(s) { try { sessionStorage.setItem(NAV_KEY, JSON.stringify(s.slice(-60))); } catch (e) {} }
  function track() {
    var h = location.hash || '#accueil', s = navStack();
    if (s.length >= 2 && s[s.length - 2] === h) s.pop();          /* retour arrière */
    else if (s[s.length - 1] !== h) s.push(h);
    setStack(s);
  }

  /* Écran parent logique de chaque écran (utilisé si l'historique est vide). */
  function parentOf(r) {
    switch (r.name) {
      case 'module': return 'modules';
      case 'semaine': return 'module-' + sem(r.n).module;
      case 'seance': return 'semaine-' + sea(r.n).semaine;
      case 'fiche': var f = FBY[r.id]; return f ? 'seance-' + f.seance : 'fiches';
      case 'atelier': return 'module-' + (r.n === 1 ? 1 : 10);
      case 'cartes': return r.n ? 'seance-' + r.n : 'revision';
      case 'exercices': case 'cas': case 'discours': return 'seance-' + r.n;
      case 'chercheurs': case 'mythes': case 'repondre': case 'glossaire': case 'examen': case 'erreurs': case 'favoris': return 'revision';
      case 'bilan': return 'progression';
      default: return 'accueil';
    }
  }
  function back() {
    var s = navStack();
    if (s.length > 1) { history.back(); }
    else { var t = '#' + parentOf(route()); setStack([t]); location.replace(t); }
  }

  function crumbs(r) {
    var c = [['accueil', 'Accueil']];
    function addMod(n) { c.push(['modules', 'Modules']); c.push(['module-' + n, 'Module ' + n]); }
    switch (r.name) {
      case 'modules': c.push([null, 'Modules']); break;
      case 'module': c.push(['modules', 'Modules']); c.push([null, 'Module ' + r.n]); break;
      case 'semaine': addMod(sem(r.n).module); c.push([null, weekLabel(r.n)]); break;
      case 'seance': var s = sea(r.n); addMod(s.module); c.push(['semaine-' + s.semaine, weekLabel(s.semaine)]); c.push([null, 'Séance ' + r.n]); break;
      case 'fiche': var f = FBY[r.id]; if (f) { var s2 = sea(f.seance); addMod(s2.module); c.push(['semaine-' + s2.semaine, weekLabel(s2.semaine)]); c.push(['seance-' + f.seance, 'Séance ' + f.seance]); c.push([null, f.titre]); } else c.push([null, 'Fiche']); break;
      case 'atelier': var mn = r.n === 1 ? 1 : 10; addMod(mn); c.push([null, 'Atelier ' + r.n]); break;
      case 'fiches': c.push(['revision', 'Révision']); c.push([null, 'Fiches de notions']); break;
      case 'chercheurs': c.push(['revision', 'Révision']); c.push([null, 'Chercheurs et expériences']); break;
      case 'mythes': c.push(['revision', 'Révision']); c.push([null, 'Mythe ou réalité ?']); break;
      case 'repondre': c.push(['revision', 'Révision']); c.push([null, 'S\'entraîner à répondre']); break;
      case 'glossaire': c.push(['revision', 'Révision']); c.push([null, 'Glossaire']); break;
      case 'examen': c.push(['revision', 'Révision']); c.push([null, 'Examen blanc']); break;
      case 'erreurs': c.push(['revision', 'Révision']); c.push([null, 'Mes erreurs']); break;
      case 'favoris': c.push(['revision', 'Révision']); c.push([null, 'Mes favoris']); break;
      case 'bilan': c.push(['progression', 'Progression']); c.push([null, 'Bilan de parcours']); break;
      case 'cartes': if (!r.n) { c.push(['revision', 'Révision']); c.push([null, 'Cartes mémoire']); break; } /* sinon : même fil que la séance */
      case 'exercices': case 'cas': case 'discours': var s3 = sea(r.n); if (!s3) { c.push([null, '']); break; } addMod(s3.module); c.push(['semaine-' + s3.semaine, weekLabel(s3.semaine)]); c.push(['seance-' + r.n, 'Séance ' + r.n]); c.push([null, r.name === 'cartes' ? 'Cartes mémoire' : r.name === 'cas' ? 'Étude de cas d\'entraînement' : r.name === 'discours' ? 'Repérer dans un discours' : 'Exercices']); break;
      default: c.push([null, TITLES[r.name] || '']);
    }
    return c.map(function (x, i) {
      var sep = i ? '<span class="sep" aria-hidden="true">›</span>' : '';
      return sep + (x[0] ? '<a href="#' + x[0] + '">' + esc(x[1]) + '</a>' : '<span aria-current="page">' + esc(x[1]) + '</span>');
    }).join('');
  }
  var TITLES = { cartes: 'Cartes mémoire', revision: 'Révision', progression: 'Progression', prudence: 'Règles de prudence', metier: 'Le métier', complementaires: 'Modules complémentaires', profils: 'Profils et données', 'a-propos': 'À propos', mentions: 'Mentions légales et données' };

  /* ---------- Écrans ---------- */
  function vAccueil() {
    var n = nextSeance(), s = sea(n), p = P();
    var done = Object.keys(p.seances).filter(function (k) { return p.seances[k]; }).length;
    var html = '<section class="hero"><div class="eyebrow">Parcours de formation · 12 modules</div>' +
      '<h1>Analyse comportementale</h1>' +
      '<p>Un outil de révision clair pour comprendre les biais, les mécanismes psychologiques, l\'observation, l\'influence éthique et la conduite d\'entretien. Chaque notion est expliquée simplement, avec ses limites.</p>' +
      '<div class="actions"><a class="btn" href="#seance-' + n + '">Reprendre : séance ' + n + '</a><a class="btn ghost" href="#modules">Voir le parcours</a></div>' +
      '<div class="figures"><span><b>12</b>modules</span><span><b>25</b>semaines</span><span><b>125</b>séances</span><span><b>' + done + '</b>séance' + (done > 1 ? 's' : '') + ' suivie' + (done > 1 ? 's' : '') + '</span></div></section>';
    html += '<section class="stack"><div class="eyebrow">Séance à reprendre</div>' + rowSeance(s) + '</section>';
    html += '<section class="stack"><h2>Accès rapides</h2><div class="grid quick">' +
      card('#modules', 'Parcours', 'Les modules', 'Les 12 modules, leurs semaines et leurs 125 séances.') +
      card('#fiches', 'Révision', 'Fiches de notions', FI.length + ' fiches disponibles, avec auteurs et références.') +
      card('#prudence', 'À garder en tête', 'Règles de prudence', 'Les trois règles du plan et le test de transparence.') +
      card('#progression', 'Suivi', 'Ma progression', 'Séances étudiées, à revoir ou maîtrisées.') +
      '</div></section>';
    html += donBox('accueil');
    html += '<section class="panel tint stack"><div class="eyebrow">Règle n°3</div><h3>' + esc(D.prudence.regles[2].titre) + '</h3><p>' + esc(D.prudence.regles[2].texte) + ' <a href="#prudence">Toutes les règles</a></p></section>';
    html += '<p class="small muted foot-links"><a href="#a-propos">À propos</a> · <a href="#mentions">Mentions légales et données</a> · <a href="#profils">Thème clair ou sombre</a> · ' + (SITE.dons ? '<a href="' + esc(SITE.dons) + '" target="_blank" rel="noopener">Faire un don</a> · ' : '') + '<button type="button" class="linklike" data-share>Partager l\'application</button></p>';
    return html;
  }
  function card(href, eyebrow, title, text) { return '<a class="card" href="' + href + '"><span class="num">' + esc(eyebrow) + '</span><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p></a>'; }

  function vModules() {
    var html = '<header class="stack"><div class="eyebrow">Parcours complet</div><h1>Les modules</h1><p class="lead">12 modules répartis sur 25 semaines. Chaque semaine compte 5 séances, du lundi au vendredi, et chaque séance dure environ 30 minutes. Deux ateliers complémentaires prolongent les modules 1 et 10.</p></header>';
    html += slotFilters();
    html += '<div class="grid">';
    D.modules.forEach(function (m) {
      var ss = D.seances.filter(function (s) { return s.module === m.num; });
      var d = ss.filter(function (s) { return status(s.num); }).length;
      html += '<a class="card" href="#module-' + m.num + '"><span class="num">Module ' + m.num + ' · ' + (m.semaines.length > 1 ? 'Semaines ' + m.semaines[0] + ' à ' + m.semaines[m.semaines.length - 1] : 'Semaine ' + m.semaines[0]) + '</span><h3>' + esc(m.titre) + '</h3><p>' + esc(m.description) + '</p><div class="meta"><span>' + ss.length + ' séances</span><span>' + esc(m.domaine) + '</span>' + (d ? '<span>' + d + ' suivie' + (d > 1 ? 's' : '') + '</span>' : '') + '</div></a>';
      if (m.num === 1) html += atelierCard(1);
      if (m.num === 10) html += atelierCard(2);
    });
    html += '<a class="card" href="#complementaires"><span class="num">Après le module 11</span><h3>Modules complémentaires envisagés</h3><p>Trois thèmes mis de côté dans le plan, à ajouter plus tard.</p><div class="meta"><span class="pill soon">À venir</span></div></a>';
    return html + '</div>';
  }
  function atelierCard(n) { var a = D.ateliers[n - 1]; return '<a class="card" href="#atelier-' + n + '" style="background:var(--surface-2)"><span class="num">Atelier complémentaire ' + n + ' · après le module ' + a.apres_module + '</span><h3>' + esc(a.titre) + '</h3><p>' + esc(a.objectif.split('. ')[0]) + '.</p></a>'; }

  function slotFilters() {
    var st = searchState;
    return '<section class="panel stack search" aria-label="Recherche et filtres"><h2>Rechercher</h2>' +
      '<div class="filters"><label>Rechercher<input type="search" id="q" placeholder="Une notion, un auteur, une expérience…" value="' + esc(st.q) + '" autocomplete="off"></label>' +
      '<label>Format<select id="f-format"><option value="">Tous les formats</option>' + D.formats.map(function (f) { return '<option' + (st.format === f.id ? ' selected' : '') + '>' + esc(f.id) + '</option>'; }).join('') + '</select></label>' +
      '<label>Domaine de compétences<select id="f-dom"><option value="">Tous les domaines</option>' + D.domaines.map(function (d) { return '<option' + (st.dom === d.id ? ' selected' : '') + '>' + esc(d.id) + '</option>'; }).join('') + '</select></label>' +
      '<label>État de révision<select id="f-st"><option value="">Tous les états</option>' + Object.keys(ST).map(function (k) { return '<option value="' + (k || 'aucun') + '"' + (st.etat === (k || 'aucun') ? ' selected' : '') + '>' + ST[k].t + '</option>'; }).join('') + '</select></label></div>' +
      '<div id="results" aria-live="polite">' + searchResults() + '</div></section>';
  }
  var searchState = { q: '', format: '', dom: '', etat: '' };
  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function searchResults() {
    var st = searchState, q = norm(st.q).trim(), words = q ? q.split(/\s+/) : [];
    if (!words.length && !st.format && !st.dom && !st.etat) return '<p class="small muted">Tape un mot (par exemple « Milgram », « preuve », « emprise ») ou choisis un filtre.</p>';
    var mods = st.dom ? (D.domaines.filter(function (d) { return d.id === st.dom; })[0] || { modules: [] }).modules : null;
    function hit(txt) { var t = norm(txt); return words.every(function (w) { return t.indexOf(w) >= 0; }); }
    var ss = D.seances.filter(function (s) {
      if (st.format && s.format !== st.format) return false;
      if (mods && mods.indexOf(s.module) < 0) return false;
      if (st.etat && (status(s.num) || 'aucun') !== st.etat) return false;
      if (!words.length) return true;
      return hit([s.intitule, s.affaire, s.objectif, s.format, mod(s.module).titre].concat(s.notions.map(function (x) { return x.titre + ' ' + (x.elements || []).join(' '); })).join(' '));
    });
    var ff = words.length ? FI.filter(function (f) {
      var s = sea(f.seance); if (mods && mods.indexOf(s.module) < 0) return false; if (st.format && s.format !== st.format) return false;
      return hit([f.titre, f.definition, f.reconnaitre, f.experience, f.exemple, f.note_niveau].concat(f.references.map(function (r) { return r.texte; })).join(' '));
    }) : [];
    var html = '';
    if (ff.length) html += '<h3>Fiches (' + ff.length + ')</h3><ul class="row-list">' + ff.slice(0, 40).map(function (f) { return '<li><a class="row" href="#fiche-' + f.id + '"><span class="n">S. ' + f.seance + '</span><span class="t"><b>' + esc(f.titre) + '</b><span>' + LVL[f.niveau] + '</span></span>' + fichePill(f.id) + '</a></li>'; }).join('') + '</ul>';
    if (ss.length) html += '<h3>Séances (' + ss.length + ')</h3><ul class="row-list">' + ss.slice(0, 40).map(function (s) { return '<li>' + rowSeance(s) + '</li>'; }).join('') + '</ul>' + (ss.length > 40 ? '<p class="small muted">Les 40 premières séances sont affichées : précise ta recherche.</p>' : '');
    return html || '<p class="small">Aucun résultat. Essaie un autre mot ou retire un filtre.</p>';
  }
  function bindSearch() {
    var q = document.getElementById('q'), tm;
    function upd() { document.getElementById('results').innerHTML = searchResults(); }
    q.oninput = function () { clearTimeout(tm); tm = setTimeout(function () { searchState.q = q.value; upd(); }, 150); };
    [['f-format', 'format'], ['f-dom', 'dom'], ['f-st', 'etat']].forEach(function (x) { var el = document.getElementById(x[0]); el.onchange = function () { searchState[x[1]] = el.value; upd(); }; });
  }

  function vModule(n) {
    var m = mod(n); if (!m) return notFound();
    var html = '<header class="stack"><div class="eyebrow">Module ' + n + ' sur 12 · ' + esc(m.domaine) + '</div><h1>' + esc(m.titre) + '</h1><p class="lead">' + esc(m.description) + '</p></header>';
    m.semaines.forEach(function (w) {
      html += '<section class="stack"><div class="actions" style="justify-content:space-between"><h2>' + weekLabel(w) + '</h2><a href="#semaine-' + w + '" class="small">Ouvrir la semaine</a></div><ul class="row-list">';
      sem(w).seances.forEach(function (k) { html += '<li>' + rowSeance(sea(k)) + '</li>'; });
      html += '</ul></section>';
    });
    if (n === 1) html += '<section class="stack"><h2>Atelier complémentaire</h2><div class="grid">' + atelierCard(1) + '</div></section>';
    if (n === 10) html += '<section class="stack"><h2>Atelier complémentaire</h2><div class="grid">' + atelierCard(2) + '</div></section>';
    html += pagerLinks(n > 1 ? ['#module-' + (n - 1), 'Module précédent', mod(n - 1).titre] : null, n < 12 ? ['#module-' + (n + 1), 'Module suivant', mod(n + 1).titre] : null);
    return html;
  }
  function rowSeance(s) {
    return '<a class="row" href="#seance-' + s.num + '"><span class="n">S. ' + s.num + '</span><span class="t"><b>' + seanceTitle(s) + '</b><span>' + esc(s.format) + (s.affaire ? ' · affaire « ' + esc(s.affaire) + ' »' : '') + ' · ' + s.jour + '</span></span>' + (statusPill(s.num) || availPill(s)) + '</a>';
  }

  function vSemaine(w) {
    var W = sem(w); if (!W) return notFound();
    var m = mod(W.module);
    var html = '<header class="stack"><div class="eyebrow">Module ' + m.num + ' · ' + esc(m.titre) + '</div><h1>' + weekLabel(w) + '</h1><p class="lead">5 séances par semaine, du lundi au vendredi, d\'environ 30 minutes chacune. La séance du vendredi est une étude de cas ou une évaluation.</p></header><ul class="row-list">';
    W.seances.forEach(function (k) { html += '<li>' + rowSeance(sea(k)) + '</li>'; });
    html += '</ul>';
    html += pagerLinks(w > 1 ? ['#semaine-' + (w - 1), 'Semaine précédente', weekLabel(w - 1)] : null, w < 25 ? ['#semaine-' + (w + 1), 'Semaine suivante', weekLabel(w + 1)] : null);
    return html;
  }

  function vSeance(n) {
    var s = sea(n); if (!s) return notFound();
    P().derniere = 'seance-' + n; save();
    var m = mod(s.module);
    var html = '<header class="stack"><div class="meta">' + fmtPill(s) + '<span>Module ' + m.num + ' · ' + weekLabel(s.semaine) + ' · ' + s.jour + '</span></div><div class="eyebrow">Séance ' + n + ' sur 125</div><h1>' + seanceTitle(s) + '</h1>' +
      (s.affaire ? '<p class="lead">Affaire étudiée : « ' + esc(s.affaire) + ' »</p>' : '') + '</header>';
    var fmt = D.formats.filter(function (f) { return f.id === s.format; })[0];
    if (fmt) html += '<p class="small muted">' + esc(s.format) + ' : ' + esc(fmt.principe) + '</p>';
    html += '<section class="panel stack"><h2>Mon état pour cette séance</h2><div class="seg" role="group" aria-label="État de la séance">' +
      Object.keys(ST).map(function (k) { return '<button type="button" data-st="' + k + '" aria-pressed="' + (status(n) === k) + '">' + ST[k].t + '</button>'; }).join('') + '</div></section>';
    if (s.objectif) html += '<section class="stack"><h2>Objectif de la séance</h2><p>' + esc(s.objectif) + '</p></section>';
    if (s.notions.length) {
      html += '<section class="stack"><h2>Notions de la séance</h2><ul class="notions">';
      s.notions.forEach(function (x) {
        var t = x.fiche ? '<a class="nt" href="#fiche-' + x.fiche + '">' + esc(x.titre) + '</a>' : (x.lien_atelier ? '<a class="nt" href="#atelier-2">' + esc(x.titre) + '</a>' : '<span class="nt">' + esc(x.titre) + '</span>');
        var sub = x.elements ? '<ul>' + x.elements.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>' : '';
        var pill = x.fiche ? fichePill(x.fiche) : (x.lien_atelier ? '<span class="pill">Atelier 2</span>' : '<span class="pill soon">Fiche à venir</span>');
        html += '<li><div>' + t + sub + '</div>' + pill + '</li>';
      });
      html += '</ul></section>';
    }
    if ((s.fiches_complementaires || []).length) {
      html += '<section class="stack"><h2>' + (s.notions.length ? 'Points vus en séance' : 'Points clés de l\'étude de cas') + '</h2><ul class="notions">';
      s.fiches_complementaires.forEach(function (id) { var f = FBY[id]; html += '<li><div><a class="nt" href="#fiche-' + id + '">' + esc(f.titre) + '</a></div>' + fichePill(id) + '</li>'; });
      html += '</ul></section>';
    }
    if (!hasContent(s)) html += '<p class="small muted">Les fiches détaillées de cette séance seront ajoutées après la séance, à partir de sources vérifiées.</p>';
    if (CAS[n] && CAS[n].aide || s.notions.some(function (x) { return x.fiche && FBY[x.fiche] && FBY[x.fiche].aide; })) html += aideBox([].concat(CAS[n] && CAS[n].aide_plus || [], s.notions.reduce(function (a, x) { return a.concat(x.fiche && FBY[x.fiche] && FBY[x.fiche].aide_plus || []); }, [])), s.module === 6);
    html += seanceExtra(s);
    html += reviseBlock(s);
    html += pagerLinks(n > 1 ? ['#seance-' + (n - 1), 'Séance ' + (n - 1), sea(n - 1).intitule] : null, n < 125 ? ['#seance-' + (n + 1), 'Séance ' + (n + 1), sea(n + 1).intitule] : null);
    return html;
  }
  var examPre = null;
  function modOfFiche(fid) { var f = FBY[fid], se = f && sea(f.seance); return se ? se.module : 0; }
  function seanceExtra(s) {
    var p = P(), html = '';
    if (s.revision) {
      var ms = s.revision.modules;
      var err = EX.items.filter(function (x) { var e = p.exos[x.fiche]; return ms.indexOf(modOfFiche(x.fiche)) >= 0 && e && (e.ok === false || e.preuve === false || e.autres === false || e.conclure === false); }).map(function (x) { return x.fiche; });
      var rev = Object.keys(p.fiches).filter(function (k) { return p.fiches[k] === 'revoir' && ms.indexOf(modOfFiche(k)) >= 0; });
      var dur = EX.items.filter(function (x) { var c = p.cartes[x.fiche]; return c && c.niveau === 1 && ms.indexOf(modOfFiche(x.fiche)) >= 0; }).map(function (x) { return x.fiche; });
      var all = []; err.concat(rev, dur).forEach(function (k) { if (all.indexOf(k) < 0 && FBY[k]) all.push(k); });
      html += '<section class="panel stack"><h2>Révision guidée</h2><p>Cette séance reprend les ' + modsLabel(ms).toLowerCase() + ' : ' + ms.map(function (m) { var mm = mod(m); return '<a href="#module-' + m + '">' + esc(mm ? mm.titre : 'Module ' + m) + '</a>'; }).join(', ') + (s.revision.atelier ? ', et <a href="#atelier-' + s.revision.atelier + '">l\'atelier ' + s.revision.atelier + '</a>' : '') + '.</p>' +
        '<h3>1. Mes points à reprendre</h3>' + (all.length ? '<p class="small muted">Tirés de tes exercices ratés, des fiches marquées « à revoir » et des cartes difficiles dans ces modules.</p><ul class="row-list">' + all.slice(0, 15).map(function (k) { return '<li><div><a href="#fiche-' + k + '">' + esc(FBY[k].titre) + '</a></div><span class="small muted">Séance ' + FBY[k].seance + '</span></li>'; }).join('') + '</ul>' + (all.length > 15 ? '<p class="small muted">Et ' + (all.length - 15) + ' autres : voir <a href="#erreurs">Mes erreurs</a>.</p>' : '') : '<p>Aucune erreur ni fiche « à revoir » enregistrée dans ces modules pour l\'instant. Commence par l\'examen ci-dessous : tes erreurs apparaîtront ensuite ici.</p>') +
        '<h3>2. Me tester</h3><div class="actions"><button type="button" class="btn" data-revexam="' + ms.join(',') + '">Examen blanc sur ces modules (20 questions)</button><a class="btn ghost" href="#cartes">Cartes mémoire</a><a class="btn ghost" href="#erreurs">Mes erreurs</a></div></section>';
    }
    if (s.examen_final) {
      var fin = Object.keys(p.examens).map(function (k) { return p.examens[k]; }).filter(function (h) { return h.final; });
      html += '<section class="panel stack"><h2>Examen final</h2><p>40 questions réparties sur tous les modules, tirées des situations et des quiz. Ta note sur 20 et la correction s\'affichent à la fin ; tes erreurs rejoignent la page « Mes erreurs ».</p>' +
        (fin.length ? '<p class="small">Meilleure note à l\'examen final : <b>' + Math.max.apply(null, fin.map(function (h) { return h.note; })) + ' / 20</b> (' + fin.length + ' passage' + (fin.length > 1 ? 's' : '') + ').</p>' : '') +
        '<div class="actions"><button type="button" class="btn" id="final-go">Commencer l\'examen final</button></div></section>';
    }
    if (s.bilan) html += '<section class="panel stack"><h2>Rapport final et bilan</h2><p>Rédige ton rapport final dans les notes de la fiche <a href="#fiche-rapport-final">Le rapport final</a> (modèle et grille de relecture fournis), puis consulte ton <a href="#bilan">bilan de parcours</a>, à imprimer si tu le souhaites.</p></section>';
    return html;
  }
  function startFinal() {
    var mods = examMods(), pool = examPool(mods), by = {};
    pool.forEach(function (q) { (by[q.m] = by[q.m] || []).push(q); });
    Object.keys(by).forEach(function (k) { by[k] = shuffle(by[k]); });
    var qs = [], ks = Object.keys(by), i = 0;
    while (qs.length < 40 && ks.some(function (k) { return by[k].length; })) { var k = ks[i++ % ks.length]; if (by[k].length) qs.push(by[k].pop()); }
    qs = shuffle(qs).map(function (q) { q.ordre = shuffle(q.choix.map(function (c, j) { return j; })); return q; });
    exam = { qs: qs, rep: {}, mods: mods, fini: false, final: true }; go('examen');
  }
  function vBilan() {
    var p = P(), cnt = { etudiee: 0, revoir: 0, maitrisee: 0 };
    Object.keys(p.seances).forEach(function (k) { if (cnt[p.seances[k]] != null) cnt[p.seances[k]]++; });
    var ex = Object.keys(p.examens).map(function (k) { return p.examens[k]; }), fin = ex.filter(function (h) { return h.final; });
    var exOk = EX.items.filter(function (x) { var e = p.exos[x.fiche]; return e && e.ok === true; }).length;
    var html = '<header class="stack"><div class="eyebrow">Profil : ' + esc(p.nom) + ' · ' + esc(new Date().toLocaleDateString('fr-FR')) + '</div><h1>Bilan de parcours</h1><p class="lead">Un résumé de ton travail dans l\'application, à garder ou à imprimer.</p></header>' +
      '<aside class="nodiag" role="note"><h2>Document personnel, non officiel</h2><p>Ce bilan n\'est <b>ni un diplôme, ni une certification, ni une attestation de compétence</b>. Il résume seulement ce que tu as fait dans cette application, sur cet appareil.</p></aside>' +
      '<section class="panel stack"><h2>En chiffres</h2><div class="stats"><div><b>' + (cnt.etudiee + cnt.maitrisee + cnt.revoir) + ' / 125</b><span>séances suivies</span></div><div><b>' + cnt.maitrisee + '</b><span>séances maîtrisées</span></div><div><b>' + Object.keys(p.fiches).filter(function (k) { return p.fiches[k] === 'maitrisee'; }).length + ' / ' + FI.length + '</b><span>fiches maîtrisées</span></div><div><b>' + exOk + ' / ' + EX.items.length + '</b><span>situations réussies</span></div><div><b>' + ex.length + '</b><span>examens blancs passés' + (ex.length ? ' · meilleure note ' + Math.max.apply(null, ex.map(function (h) { return h.note; })) + ' / 20' : '') + '</span></div><div><b>' + (fin.length ? Math.max.apply(null, fin.map(function (h) { return h.note; })) + ' / 20' : '–') + '</b><span>examen final</span></div></div></section>' +
      '<section class="stack"><h2>Par module</h2><div class="table-wrap"><table><thead><tr><th>Module</th><th>Séances suivies</th><th>Fiches maîtrisées</th></tr></thead><tbody>' + D.modules.map(function (m) {
        var ss = D.seances.filter(function (x) { return x.module === m.num; }), sv = ss.filter(function (x) { return p.seances[x.num]; }).length;
        var fs = FI.filter(function (f) { var se = sea(f.seance); return se && se.module === m.num; }), fm = fs.filter(function (f) { return p.fiches[f.id] === 'maitrisee'; }).length;
        return '<tr><td><b>' + m.num + '.</b> ' + esc(m.titre) + '</td><td>' + sv + ' / ' + ss.length + '</td><td>' + fm + ' / ' + fs.length + '</td></tr>';
      }).join('') + '</tbody></table></div></section>' +
      '<p class="small muted">Rappel des trois règles de prudence : aucun signe isolé ne prouve un mensonge ; un trouble psychique n\'est pas un indice de culpabilité ; le profil oriente, il n\'accuse pas.</p>' +
      '<div class="actions noprint"><button type="button" class="btn" id="bilan-print">Imprimer le bilan</button></div>';
    html += donBox('bilan');
    return html;
  }
  function fichePill(id) { var st = P().fiches[id]; return st === 'maitrisee' ? '<span class="pill ok">Maîtrisée</span>' : st === 'revoir' ? '<span class="pill redo">À revoir</span>' : '<span class="pill">Fiche</span>'; }
  function slotRevision(title) {
    return '<section class="slot"><h3>' + esc(title) + '</h3><p class="small muted">Emplacement prévu pour les cartes mémoire et les exercices de reconnaissance, ajoutés dans un prochain bloc.</p></section>';
  }

  function vFiche(id) {
    var f = FBY[id]; if (!f) return notFound();
    var s = sea(f.seance), p = P(), st = p.fiches[id] || '';
    var html = '<article class="fiche"><header class="stack"><div class="meta"><span class="pill lvl-' + f.niveau + '">' + LVL[f.niveau] + '</span>' + (f.nature && f.nature !== 'methode' ? '<a class="pill nat nat-' + f.nature + '" href="#fiche-trait-concept-diagnostic" title="Trait, concept ou diagnostic : la différence">' + NATURE[f.nature] + '</a>' : '') + (f.ethique ? '<a class="pill eth-' + f.ethique + '" href="#fiche-test-de-transparence" title="Voir le test de transparence">' + ETH[f.ethique] + '</a>' : '') + '<span>Séance ' + f.seance + ' · ' + esc(s.intitule) + '</span></div><h1>' + esc(f.titre) + '</h1>' +
      (f.aussi ? '<p class="small">Vue aussi en ' + f.aussi.map(function (k) { return '<a href="#seance-' + k + '">séance ' + k + '</a>'; }).join(', ') + '.</p>' : '') + '</header>';
    html += ficheTools(id);
    if (s.module === 6) html += '<aside class="nodiag" role="note"><h2>Ceci n\'est pas un outil de diagnostic</h2><p>Un comportement isolé, ou un exercice, ne permet jamais de dire qu\'une personne a un trouble : seul un professionnel peut le faire, après un vrai bilan. Un trouble n\'est pas un indice de culpabilité, et la plupart des personnes concernées ne sont pas violentes. Si tu te reconnais dans cette fiche, parles-en à ton médecin, ou informe-toi sur <a href="https://www.psycom.org" target="_blank" rel="noopener">psycom.org</a>.</p></aside>';
    if (s.module === 10) html += '<aside class="nodiag safe" role="note"><h2>Un entretien éthique</h2><p>Ce module apprend à <b>recueillir</b> un récit fiable : écouter, poser des questions ouvertes, respecter les droits de la personne. Les techniques de pression (intimidation, ruse, fatigue, questions suggestives) sont décrites <b>pour être reconnues et évitées</b> : elles produisent des faux aveux et des faux souvenirs. Aucune technique ne détecte le mensonge à coup sûr.</p></aside>';
    if (s.module === 11) html += '<aside class="nodiag" role="note"><h2>Aucun indice isolé n\'est une preuve</h2><p>Un mot, une faute, un pronom ou un emoji ne prouvent <b>ni qui a écrit, ni qu\'une personne ment, ni ce qu\'elle compte faire</b>. Le langage oriente des questions et des vérifications ; les preuves viennent d\'éléments indépendants. Une menace ou un message inquiétant se signale toujours, sans attendre d\'être sûr.</p></aside>';
    if (s.module === 8) html += '<aside class="nodiag" role="note"><h2>Pas de diagnostic à distance</h2><p>Ce module mélange des <b>expressions populaires</b> (« pervers narcissique », « hoovering », « personne toxique »), qui ne sont pas des diagnostics, et des <b>troubles</b> décrits dans le DSM et la CIM, que seul un professionnel peut évaluer après une rencontre. On apprend ici à reconnaître des <b>comportements</b> pour se protéger et soutenir les personnes concernées, jamais à classer quelqu\'un qu\'on n\'a pas évalué. Les situations réelles sont toujours plus complexes qu\'une fiche.</p></aside>';
    if (s.module === 9) html += '<aside class="nodiag safe" role="note"><h2>La sécurité d\'abord</h2><p>Ces fiches aident à <b>reconnaître</b> la violence psychologique, à <b>conserver</b> des éléments utiles et à <b>écouter</b> sans juger. Elles ne remplacent ni un avocat, ni une association, ni la police. Si tu crains que quelqu\'un voie ton écran, le bouton <b>« Quitter vite »</b> en bas de l\'écran ouvre un site de météo. En cas de danger immédiat : <a href="tel:17"><b>17</b></a> ou <a href="tel:112"><b>112</b></a>, <b>114</b> par SMS.</p></aside>';
    if (s.module === 7) html += '<aside class="nodiag" role="note"><h2>Pas de diagnostic, pas d\'étiquette</h2><p>Ce module décrit des <b>traits</b> (présents chez tout le monde, plus ou moins), des <b>concepts de recherche</b> et des <b>troubles</b> que seuls des professionnels formés peuvent évaluer, après de longs entretiens et un dossier. Les échelles présentées ici ne se remplissent pas sur un collègue, un voisin ou un ex : les exemples de questions et de calcul sont inventés, juste pour comprendre. Un trait n\'est pas un crime, et un diagnostic ne prouve aucun fait. Le <b>DSM</b> est le manuel américain des troubles mentaux ; la <b>CIM</b> est la classification de l\'Organisation mondiale de la santé. <a href="#fiche-trait-concept-diagnostic">Trait, concept ou diagnostic : la différence</a></p></aside>';
    if (f.aide) html += aideBox(f.aide_plus, s.module === 6);
    html += field('Définition', f.definition);
    if (f.classif) html += '<p class="small muted classif"><b>Classifications :</b> ' + esc(f.classif) + '</p>';
    if (f.vecu) html += field('Ce que vit la personne', f.vecu);
    if (f.etapes) html += '<section class="stack"><h2>Les ' + f.etapes.length + ' étapes, dans l\'ordre</h2><ol class="row-list steps">' + f.etapes.map(function (e, i) { return '<li class="panel stack"><div class="eyebrow">Étape ' + (i + 1) + '</div><h3>' + esc(e[0]) + '</h3><p>' + esc(e[1]) + '</p></li>'; }).join('') + '</ol></section>';
    if (f.reconnaitre) html += field('Le reconnaître', f.reconnaitre);
    if (f.tableau && f.tableau_filtre) html += '<label class="lbl" for="tq">Filtrer le tableau</label><input id="tq" type="search" class="input" placeholder="Par exemple : méfiance, groupe C, populaire" autocomplete="off">';
    if (f.tableau) html += '<div class="table-wrap"><table><thead><tr>' + f.tableau.colonnes.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + f.tableau.lignes.map(function (r) { return '<tr>' + r.map(function (v, i) { return i ? '<td>' + esc(v) + '</td>' : '<td><b>' + esc(v) + '</b></td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
    if (f.demos) html += f.demos.map(function (d) { return '<section class="panel stack demo"><div class="eyebrow">Exemple inventé, juste pour apprendre</div><h2>' + esc(d.titre) + '</h2><p>' + esc(d.intro) + '</p>' + (d.tableau ? '<div class="table-wrap"><table><thead><tr>' + d.tableau.colonnes.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + d.tableau.lignes.map(function (r) { return '<tr>' + r.map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' : '') + '<p class="calc">' + esc(d.calcul) + '</p></section>'; }).join('');
    if (f.schema) html += '<figure class="schema panel">' + f.schema + (f.schema_legende ? '<figcaption class="small muted">' + esc(f.schema_legende) + '</figcaption>' : '') + '</figure>';
    if (f.experience) html += field('L\'expérience de référence', f.experience);
    if (f.exemple) html += field('Exemple', f.exemple);
    if (f.effets) html += field('Ses effets sur toi', f.effets);
    if (f.enquete) html += field('En enquête ou en entretien', f.enquete);
    if (f.parade) html += field('S\'en protéger, vérifier', f.parade);
    if (f.sensible) html += '<details class="panel sensible"><summary>' + esc(f.sensible.titre) + '</summary><p class="small muted">Encadré fermé par défaut : ouvre-le seulement si tu as plus de 15 ans. C\'est un avertissement, pas un verrou.</p><p>' + esc(f.sensible.texte) + '</p></details>';
    if (f.alertes_adulte) html += '<section class="field alertes"><h3>Comportements d\'adulte qui doivent alerter</h3><p>' + esc(f.alertes_adulte) + '</p></section>';
    if (f.idees) html += '<section class="stack"><h2>Idées reçues</h2><ul class="row-list idees">' + f.idees.map(function (x) { return '<li class="panel"><p class="myth"><b>Idée reçue :</b> ' + esc(x[0]) + '</p><p><b>Ce qu\'on sait :</b> ' + esc(x[1]) + '</p></li>'; }).join('') + '</ul></section>';
    if (f.ecoute) html += '<section class="field ecoute"><h3>Bien écouter la personne</h3><p>' + esc(f.ecoute) + '</p></section>';
    if (f.violence) html += '<section class="panel stack violence"><h2>Violence et trouble : ce que dit la recherche</h2><p>' + esc(f.violence) + '</p></section>';
    if (f.methodes) html += f.methodes.map(function (m) { return '<section class="panel stack method"><div class="eyebrow">' + esc(m.auteur) + '</div><h2>' + esc(m.titre) + '</h2><p>' + esc(m.principe) + '</p><ol>' + m.etapes.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ol><p class="small muted"><b>Quand l\'utiliser :</b> ' + esc(m.quand) + '</p></section>'; }).join('');
    if (f.usages) html += '<section class="usages"><div class="use ok"><h3>Usage honnête</h3><p>' + esc(f.usages.honnete) + '</p></div><div class="use ko"><h3>Usage malhonnête</h3><p>' + esc(f.usages.malhonnete) + '</p></div><p class="small muted">Test de transparence : l\'usage honnête reste acceptable si l\'autre sait ce que tu fais ; l\'usage malhonnête ne marche que caché.</p></section>';
    if (f.pieges) html += '<section class="field traps"><h3>Pièges et confusions</h3><p>' + esc(f.pieges) + '</p></section>';
    if (f.debiaisage) html += '<section class="field"><h3>Méthode de débiaisage</h3><p><b>' + esc(f.debiaisage.titre) + ' :</b> ' + esc(f.debiaisage.texte) + ' <a href="#fiche-methodes-de-debiaisage">Voir la boîte à outils</a></p></section>';
    if (f.lien_atelier) { var la = (D.ateliers || []).filter(function (a) { return a.num === f.lien_atelier; })[0]; if (la) html += '<p class="panel">Pour aller plus loin : <a href="#atelier-' + la.num + '">atelier ' + la.num + ' · ' + esc(la.titre) + '</a></p>'; }
    if (f.limites) html += '<section class="panel stack limits"><h2>L\'expérience et ses limites</h2><dl><dt>Ce qu\'elle montre</dt><dd>' + esc(f.limites.montre) + '</dd><dt>Ce qu\'elle ne montre pas</dt><dd>' + esc(f.limites.ne_montre_pas) + '</dd><dt>Ce que lui reprochent les critiques</dt><dd>' + esc(f.limites.critiques) + '</dd></dl></section>';
    if (f.note_niveau) html += '<div class="note-niv"><b>Ce que dit la recherche :</b> ' + esc(f.note_niveau) + '</div>';
    if (f.conclure) html += '<section class="field noconc"><h3>Ce qu\'on ne peut pas conclure sur une personne</h3><p>' + esc(f.conclure) + '</p></section>';
    if (f.references.length) html += '<section class="field"><h3>Références</h3><ul class="refs">' + f.references.map(function (r) { return '<li>' + (r.url ? '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.texte) + '</a>' : esc(r.texte)) + '</li>'; }).join('') + '</ul></section>';
    var gl = glossFor(f);
    if (gl.length) html += '<details class="panel gloss-in"><summary>Mots difficiles de cette fiche (' + gl.length + ')</summary><dl>' + gl.map(function (g) { return '<dt>' + esc(g.terme) + '</dt><dd>' + esc(g.definition) + '</dd>'; }).join('') + '</dl><p class="small"><a href="#glossaire">Ouvrir le glossaire complet</a></p></details>';
    if (EXBY[id]) html += '<section class="panel tint stack"><h2>S\'entraîner sur cette notion</h2><p class="small">Une carte mémoire, une situation à analyser et deux questions de révision.</p><div class="actions"><a class="btn" href="#exercices-' + f.seance + '">Exercices de la séance ' + f.seance + '</a><a class="btn ghost" href="#cartes-' + f.seance + '">Cartes de la séance</a></div></section>';
    html += '<div class="actions noprint"><button class="btn ghost" type="button" id="print-fiche">Imprimer cette fiche</button><a class="btn ghost" href="#glossaire">Glossaire</a></div>';
    html += '<section class="panel stack mysuivi"><h2>Mon suivi</h2><div class="seg" role="group" aria-label="État de la notion">' +
      [['', 'Non évaluée'], ['revoir', 'À revoir'], ['maitrisee', 'Maîtrisée']].map(function (x) { return '<button type="button" data-fst="' + x[0] + '" aria-pressed="' + (st === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      (f.modele ? '<div class="stack modele"><div class="actions"><button class="btn ghost" type="button" id="modele-ins">' + esc(f.modele_titre || 'Insérer le modèle dans mes notes') + '</button></div>' + (f.modele_alerte ? '<p class="small warn">' + esc(f.modele_alerte) + '</p>' : '') + '</div>' : '') + '<label class="lbl" for="notes">Mes notes</label><textarea id="notes" data-key="' + esc(id) + '" placeholder="Tes exemples, tes questions, ce que tu veux retenir…">' + esc(p.notes[id] || '') + '</textarea><div class="saved" id="saved" aria-live="polite"></div>' + (s.module === 3 ? (FBY['grille-d-observation'] ? '<div class="actions"><button class="btn ghost" type="button" id="grille-ins">Insérer une grille d\'observation vierge dans mes notes</button></div>' : '') : '') + (FBY['preparation-entretien'] && (s.num >= 51 && s.num <= 55) ? '<div class="actions"><button class="btn ghost" type="button" id="prep-ins">Insérer « Ma préparation d\'entretien » dans mes notes</button></div>' : '') + '</section>';
    html += '</article>';
    return html;
  }
  function field(t, v) { return '<section class="field"><h3>' + esc(t) + '</h3><p>' + esc(v) + '</p></section>'; }

  function vFiches() {
    var html = '<header class="stack"><div class="eyebrow">Référentiel</div><h1>Fiches de notions</h1><p class="lead">' + FI.length + ' fiches, classées par séance et rédigées à partir de sources vérifiées. La recherche et les filtres sont en bas de la page.</p></header>';
    html += '<section class="stack"><h2>Fiches de méthode, à garder sous la main</h2><div class="grid">' + ['indice-hypothese-preuve', 'methodes-de-debiaisage'].filter(function (k) { return FBY[k]; }).map(function (k) { var f = FBY[k]; return '<a class="card" href="#fiche-' + f.id + '" style="background:var(--surface-2)"><span class="num">' + LVL[f.niveau] + '</span><h3>' + esc(f.titre) + '</h3><p>' + esc(f.definition.split('. ')[0]) + '.</p></a>'; }).join('') + '</div></section>';
    var by = {};
    FI.forEach(function (f) { (by[f.seance] = by[f.seance] || []).push(f); });
    Object.keys(by).forEach(function (k) {
      var s = sea(+k);
      html += '<section class="stack"><h2>Séance ' + k + ' · ' + esc(s.intitule) + '</h2><div class="grid">';
      by[k].forEach(function (f) { html += '<a class="card" href="#fiche-' + f.id + '"><span class="num">' + LVL[f.niveau] + '</span><h3>' + esc(f.titre) + '</h3><p>' + esc(f.definition) + '</p><div class="meta">' + fichePill(f.id) + '</div></a>'; });
      html += '</div></section>';
    });
    return html;
  }

  function vRevision() {
    var due = dueCards().length, all = EX.items.length;
    var html = '<header class="stack"><div class="eyebrow">Réviser</div><h1>Révision</h1><p class="lead">Fiches, cartes mémoire, exercices et études de cas. Pour l\'instant, les exercices couvrent les ' + modsLabel(modsOf(EX.items)).toLowerCase() + ' ; ils s\'ajoutent module par module.</p></header><div class="grid">' +
      card('#fiches', 'Référentiel', 'Fiches de notions', FI.length + ' fiches avec définition, exemples, pièges, limites et références.') +
      card('#cartes', due ? due + ' carte' + (due > 1 ? 's' : '') + ' à revoir aujourd\'hui' : 'À jour', 'Cartes mémoire', all + ' cartes (' + modsLabel(modsOf(EX.items)).toLowerCase() + '), en 5 niveaux : une carte ratée revient vite, une carte sue revient plus tard.') +
      card('#chercheurs', EX.chercheurs.length + ' expériences', 'Chercheurs et expériences', 'Retrouver qui a mené chaque expérience, ce qu\'elle montre et ses limites.') +
      card('#mythes', (EX.mythes || []).length + ' affirmations', 'Mythe ou réalité ?', 'Ce que l\'on croit savoir sur le langage du corps, confronté à la recherche.') +
      card('#examen', 'Note sur 20', 'Examen blanc', '20 questions tirées au hasard dans les modules de ton choix, avec la correction.') +
      (EX.glossaire ? card('#glossaire', EX.glossaire.length + ' mots', 'Glossaire', 'Les mots difficiles expliqués simplement, avec un lien vers la fiche.') : '') +
      card('#erreurs', 'À retravailler', 'Mes erreurs', 'Tout ce que tu as raté, au même endroit, avec la bonne réponse et le lien vers la fiche.') +
      card('#favoris', Object.keys(P().favoris).length + ' fiche' + (Object.keys(P().favoris).length > 1 ? 's' : ''), 'Mes favoris', 'Les fiches que tu as marquées d\'une étoile.') +
      (EX.repondre ? card('#repondre', EX.repondre.length + ' dialogues', 'S\'entraîner à répondre', 'Face à une pression, choisis la réplique qui te protège, sans attaquer.') : '') + '</div>';
    html += '<section class="stack"><h2>Exercices par séance</h2><ul class="row-list">';
    D.seances.filter(function (x) { return exFor(x.num).length || CAS[x.num]; }).forEach(function (x) {
      var href = exFor(x.num).length ? '#exercices-' + x.num : '#cas-' + x.num, k = exFor(x.num).length, nd = discFor(x.num).length;
      html += '<li><a class="row" href="' + href + '"><span class="n">S. ' + x.num + '</span><span class="t"><b>' + esc(x.intitule) + '</b><span>' + (k ? k + ' notion' + (k > 1 ? 's' : '') + ' · ' + k + ' situation' + (k > 1 ? 's' : '') + ' · ' + (2 * k) + ' questions' + (nd ? ' · ' + nd + ' phrases à analyser' : '') : 'Étude de cas d\'entraînement') + '</span></span>' + exPill(x.num) + '</a></li>';
    });
    html += '</ul></section>';
    return html + slotFilters();
  }

  function vProgression() {
    var p = P(), cnt = { etudiee: 0, revoir: 0, maitrisee: 0 };
    Object.keys(p.seances).forEach(function (k) { if (cnt[p.seances[k]] != null) cnt[p.seances[k]]++; });
    var fc = { revoir: 0, maitrisee: 0 }; Object.keys(p.fiches).forEach(function (k) { if (fc[p.fiches[k]] != null) fc[p.fiches[k]]++; });
    var html = '<header class="stack"><div class="eyebrow">Profil : ' + esc(p.nom) + '</div><h1>Ma progression</h1><p class="lead">Ton suivi est enregistré sur cet appareil, dans ton profil. Il n\'est jamais effacé par une mise à jour de l\'application.</p></header>';
    html += '<section class="panel stack"><h2>Séances</h2><div class="legend"><span><i style="background:var(--petrol)"></i>Étudiées : ' + cnt.etudiee + '</span><span><i style="background:var(--sage)"></i>Maîtrisées : ' + cnt.maitrisee + '</span><span><i style="background:var(--coral)"></i>À revoir : ' + cnt.revoir + '</span><span>Sur 125 séances</span></div>';
    D.modules.forEach(function (m) {
      var ss = D.seances.filter(function (s) { return s.module === m.num; }), t = ss.length;
      var c = { etudiee: 0, revoir: 0, maitrisee: 0 }; ss.forEach(function (s) { var x = status(s.num); if (c[x] != null) c[x]++; });
      html += '<a href="#module-' + m.num + '" style="display:grid;gap:6px;text-decoration:none;color:inherit"><div class="actions" style="justify-content:space-between"><span class="small"><b>Module ' + m.num + '</b> · ' + esc(m.titre) + '</span><span class="small muted">' + (c.etudiee + c.revoir + c.maitrisee) + ' / ' + t + '</span></div>' +
        '<div class="bar" aria-hidden="true"><i class="b-done" style="width:' + (c.etudiee / t * 100) + '%"></i><i class="b-ok" style="width:' + (c.maitrisee / t * 100) + '%"></i><i class="b-redo" style="width:' + (c.revoir / t * 100) + '%"></i></div></a>';
    });
    html += '</section>';
    html += '<section class="panel stack"><h2>Notions</h2><p>' + fc.maitrisee + ' maîtrisée' + (fc.maitrisee > 1 ? 's' : '') + ' · ' + fc.revoir + ' à revoir · sur ' + FI.length + ' fiches disponibles.</p>' +
      (fc.revoir ? '<div class="actions">' + FI.filter(function (f) { return p.fiches[f.id] === 'revoir'; }).map(function (f) { return '<a class="pill redo" href="#fiche-' + f.id + '">' + esc(f.titre) + '</a>'; }).join('') + '</div>' : '') + '</section>';
    html += resultsBlock();
    html += '<p><a href="#profils">Gérer les profils, exporter ou importer ma progression</a></p>';
    html += donBox('progression');
    return html;
  }

  function vAtelier(n) {
    var a = D.ateliers[n - 1]; if (!a) return notFound();
    var html = '<header class="stack"><div class="eyebrow">Atelier complémentaire ' + n + ' · après le module ' + a.apres_module + '</div><h1>' + esc(a.titre) + '</h1><p class="lead">' + esc(a.objectif) + '</p></header>';
    (a.contenu || []).forEach(function (c) { html += '<p>' + esc(c) + '</p>'; });
    if (a.methode) html += atelierRef(a, n);
    (a.parties || []).forEach(function (pt) {
      html += '<section class="stack"><h2>' + esc(pt.titre) + '</h2>';
      if (pt.tableau) html += '<div class="table-wrap"><table' + (pt.entetes ? ' class="compare"' : '') + '><thead><tr>' + (pt.entetes || ['Élément', 'Ce qui apaise', 'Ce que dit la recherche']).map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' + pt.tableau.map(function (r) { return '<tr>' + r.map(function (v, i) { return '<td>' + (i ? esc(v) : '<b>' + esc(v) + '</b>') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
      if (pt.texte) html += '<div class="note-niv">' + esc(pt.texte) + '</div>';
      html += '</section>';
    });
    if (n === 1) html += '<p class="small muted">Cet atelier se déroule après l\'évaluation de la séance 10.</p>';
    if (n === 2) html += '<p class="small muted">Cet atelier se déroule après l\'évaluation de la séance 105, en deux temps.</p>';
    return html;
  }
  function vComplementaires() {
    var html = '<header class="stack"><div class="eyebrow">Après le module 11</div><h1>Modules complémentaires envisagés</h1><p class="lead">Ces trois thèmes ont été mis de côté dans le plan. Ils pourront être ajoutés au parcours par une mise à jour.</p></header><div class="grid">';
    D.complementaires.forEach(function (c) { html += '<div class="card"><span class="pill soon" style="justify-self:start">À venir</span><h3>' + esc(c.titre) + '</h3><p>' + c.contenu.map(esc).join(' · ') + '</p></div>'; });
    return html + '</div>';
  }
  function vPrudence() {
    var html = '<header class="stack"><div class="eyebrow">À relire avant chaque analyse</div><h1>Règles de prudence</h1><p class="lead">Ces règles du plan s\'appliquent à toutes les séances.</p></header><ol class="row-list">';
    D.prudence.regles.forEach(function (r, i) { html += '<li class="panel stack"><div class="eyebrow">Règle ' + (i + 1) + '</div><h2>' + esc(r.titre) + '</h2><p>' + esc(r.texte) + '</p></li>'; });
    html += '</ol><section class="panel tint stack"><div class="eyebrow">Pour toutes les techniques d\'influence</div><h2>Le test de transparence</h2><p>' + esc(D.prudence.transparence) + '</p></section>';
    html += '<section class="stack"><h2>Ce que cette application n\'est pas</h2><p>Ni un outil de diagnostic, ni un outil d\'accusation. Un profil n\'est pas un diagnostic, et un trouble psychique n\'est jamais une preuve de mensonge ou de culpabilité. Les personnes entendues et les victimes ont droit au respect de leur dignité.</p></section>';
    html += '<p><a href="#bilan">Mon bilan de parcours (imprimable)</a> · <a href="#metier">Le métier en France</a></p>';
    return html;
  }
  function vMetier() {
    return '<header class="stack"><div class="eyebrow">Repères</div><h1>Le métier en France</h1></header><p class="lead">' + esc(D.metier) + '</p>' +
      '<section class="panel stack"><h2>Pour aller plus loin</h2><p>Une présentation du profilage criminel, de ses méthodes et de ses limites (article d\'un organisme de formation privé, à lire avec un regard critique) : <a href="https://iforcrim.fr/decryptages/profilage-criminel/" target="_blank" rel="noopener">IFORCRIM, « Profilage criminel : définition, méthodes et limites »</a>.</p></section>' + (FBY['le-metier-en-france'] ? '<p><a class="btn ghost" href="#fiche-le-metier-en-france">Lire la fiche détaillée : services, parcours, métiers voisins</a></p>' : '');
  }

  function vProfils() {
    var s = load(), html = '<header class="stack"><div class="eyebrow">Sur cet appareil</div><h1>Profils et données</h1><p class="lead">Chaque profil a ses propres notes et sa propre progression. Tout reste sur cet appareil : rien n\'est envoyé sur Internet.</p></header>';
    html += '<section class="panel stack"><h2>Profils</h2><ul class="row-list">';
    Object.keys(s.profils).forEach(function (id) {
      var pr = s.profils[id], on = id === s.actif;
      html += '<li class="row" style="grid-template-columns:1fr auto"><span class="t"><b>' + esc(pr.nom) + '</b><span>' + Object.keys(pr.seances).filter(function (k) { return pr.seances[k]; }).length + ' séances suivies · ' + Object.keys(pr.notes).filter(function (k) { return pr.notes[k]; }).length + ' notes</span></span><span class="actions">' +
        (on ? '<span class="pill ok">Profil actif</span>' : '<button class="btn ghost" data-use="' + id + '">Utiliser</button>') +
        '<button class="btn ghost" data-ren="' + id + '">Renommer</button>' + (Object.keys(s.profils).length > 1 ? '<button class="btn ghost" data-del="' + id + '">Supprimer</button>' : '') + '</span></li>';
    });
    html += '</ul><div id="pf-edit"></div><form class="actions" id="pf-add"><label class="lbl" for="pf-name" style="width:100%">Ajouter un profil</label><input type="text" id="pf-name" placeholder="Prénom ou pseudo" maxlength="40" style="flex:1;min-width:12rem"><button class="btn" type="submit">Ajouter</button></form></section>';
    html += '<section class="panel stack"><h2>Exporter ou importer</h2><p class="small muted">Pour passer ta progression d\'un appareil à un autre, ou la sauvegarder. L\'export contient le profil actif.</p>' +
      '<div class="actions"><button class="btn" id="exp">Exporter mon profil</button><label class="btn ghost" for="imp-file" style="cursor:pointer">Importer un fichier</label><input type="file" id="imp-file" accept="application/json,.json" hidden></div>' +
      '<details><summary class="small">Copier ou coller le texte de sauvegarde</summary><div class="stack" style="margin-top:10px"><textarea id="exp-text" aria-label="Texte de sauvegarde"></textarea><div class="actions"><button class="btn ghost" id="exp-copy">Copier</button><button class="btn ghost" id="imp-text">Importer ce texte</button></div></div></details><div id="imp-msg" class="saved" aria-live="polite"></div></section>';
    html += themeHtml();
    html += '<p><a href="#a-propos">À propos de l\'application</a></p>';
    return html;
  }
  function vApropos() {
    return '<header class="stack"><div class="eyebrow">Version ' + esc(APP_VERSION) + '</div><h1>À propos</h1></header>' +
      '<section class="panel stack"><p>Contenu : version ' + esc(D.version) + ' du ' + esc(D.date_version) + ', d\'après le ' + esc(D.source) + '.</p><p>Les mises à jour remplacent seulement le contenu pédagogique. Tes profils, tes notes et ta progression sont rangés à part et ne sont jamais effacés.</p><p class="small muted">Les fiches distinguent ce qui est établi par la recherche, ce qui est nuancé ou débattu, et les notions de méthode. Les références sont citées avec un lien quand il existe.</p></section>' +
      '<section class="panel stack"><h2>Partager l\'application</h2><p>Tu peux l\'envoyer à des amis, des camarades ou des collègues : elle est gratuite, et chacun garde sa progression sur son propre appareil.</p>' +
      (SITE.qr ? '<img src="icons/qr.png" width="180" height="180" alt="QR code qui ouvre l\'application">' : '') +
      '<div class="actions"><button type="button" class="btn" data-share>Partager</button><button type="button" class="btn ghost" data-copy>Copier le lien</button></div></section>' +
      '<section class="panel stack no-print"><h2>Mises à jour</h2><p>L\'application se met à jour toute seule quand tu l\'ouvres avec Internet. Tu peux aussi vérifier maintenant.</p><div class="actions"><button type="button" class="btn ghost" data-upd>⟳ Vérifier les mises à jour</button></div><p class="small muted" id="upd-state" role="status">Version installée : ' + esc(APP_VERSION) + '</p></section>' +
      (SITE.dons ? '<section class="panel stack"><h2>Soutenir le projet</h2><p>L\'application est gratuite et le restera. Si elle t\'est utile, tu peux soutenir son développement par un don, du montant de ton choix. Rien n\'est débloqué en échange : tout le contenu reste accessible à tous.</p><p class="small muted">Les dons sont réservés aux personnes majeures.</p><div class="actions"><a class="btn ghost" href="' + esc(SITE.dons) + '" target="_blank" rel="noopener">Faire un don</a></div></section>' : '') +
      (SITE.autres.length ? '<section class="panel stack"><h2>Nos autres applications</h2><ul class="row-list">' + SITE.autres.map(function (a) { return '<li><div><a href="' + esc(a.url) + '" target="_blank" rel="noopener"><b>' + esc(a.nom) + '</b></a><div class="small muted">' + esc(a.texte || '') + '</div></div></li>'; }).join('') + '</ul></section>' : '') +
      '<p><a href="#mentions">Mentions légales et données</a></p>';
  }
  function donBox(kind) {
    if (!SITE.dons) return '';
    var t = kind === 'bilan' ? 'Ce parcours t\'a été utile ?' : kind === 'progression' ? 'Tu avances bien !' : 'Une application gratuite, sans publicité';
    var p = kind === 'accueil' ? 'Elle est développée bénévolement et le restera. Si elle t\'aide dans tes révisions, tu peux soutenir le projet par un petit don.' : 'L\'application est gratuite et le restera. Si elle t\'aide, tu peux soutenir son développement par un petit don.';
    return '<section class="panel don stack no-print"><div class="don-row"><div class="stack" style="gap:4px"><h3>' + t + '</h3><p>' + p + '</p><p class="small muted">Rien n\'est débloqué en échange. Dons réservés aux personnes majeures.</p></div>' +
      '<a class="btn don-btn" href="' + esc(SITE.dons) + '" target="_blank" rel="noopener">Soutenir le projet</a></div></section>';
  }
  function siteUrl() { return SITE.url || (location.origin + location.pathname); }
  function doShare() {
    var data = { title: 'Analyse comportementale · Parcours de formation', text: 'Une application gratuite pour réviser les biais, l\'observation, l\'entretien éthique et la protection des victimes.', url: siteUrl() };
    if (navigator.share) navigator.share(data).catch(function () {});
    else doCopy();
  }
  function doCopy() {
    var u = siteUrl();
    if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { toast('Lien copié : ' + u); }, function () { toast(u); });
    else toast(u);
  }
  function avisHtml() {
    return '<div class="avis-bg" role="dialog" aria-modal="true" aria-labelledby="avis-t"><div class="avis panel stack"><h2 id="avis-t">Avant de commencer</h2>' +
      '<p>Cette application de révision s\'adresse aux <b>adultes</b> et aux <b>jeunes de 15 ans et plus</b>. Si tu as moins de 15 ans, utilise-la avec un adulte de confiance.</p>' +
      '<p>Certains modules parlent de sujets difficiles : violences, emprise, troubles psychiques. Ils sont expliqués pour <b>comprendre, repérer et se protéger</b>, jamais pour nuire.</p>' +
      '<p>Ce n\'est <b>ni un diplôme, ni un outil de diagnostic, ni un service d\'urgence</b>. En cas de danger : <a href="tel:17">17</a> ou <a href="tel:112">112</a> (<b>114</b> par SMS). Enfant en danger : <a href="tel:119">119</a>.</p>' +
      '<p class="small muted">Aucune donnée n\'est envoyée : ta progression reste sur cet appareil. <a href="#mentions" data-avis-ok>Mentions légales et données</a></p>' +
      '<div class="actions"><button type="button" class="btn" data-avis-ok>J\'ai compris</button></div></div></div>';
  }
  function vMentions() {
    return '<header class="stack"><div class="eyebrow">Informations</div><h1>Mentions légales et données</h1></header>' +
      '<section class="panel stack"><h2>Qui publie cette application</h2><p>' + (SITE.editeur ? 'Éditeur : ' + esc(SITE.editeur) + ', particulier, à titre non professionnel. L\'application est gratuite ; elle peut être soutenue par des dons volontaires.' : 'Éditeur : à compléter avant la publication.') + '</p><p>' + (SITE.contact ? 'Contact : ' + (/^https?:/.test(SITE.contact) ? '<a href="' + esc(SITE.contact) + '" target="_blank" rel="noopener">' + esc(SITE.contact) + '</a>' : /@/.test(SITE.contact) ? '<a href="mailto:' + esc(SITE.contact) + '?subject=' + encodeURIComponent('Application Analyse comportementale') + '">' + esc(SITE.contact) + '</a>' : esc(SITE.contact)) : 'Contact : à compléter avant la publication.') + '</p>' +
      '<p>Hébergement : GitHub Pages, service de GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.</p></section>' +
      '<section class="panel stack"><h2>Tes données</h2><p>L\'application ne demande ni compte, ni adresse e-mail, ni nom réel. Tes profils, notes et résultats sont enregistrés <b>uniquement dans le navigateur de ton appareil</b>. Ils ne sont envoyés à personne, pas même à l\'éditeur.</p><p>Pour les supprimer, utilise « Profils et données », ou efface les données du site dans les réglages de ton navigateur.</p><p>L\'application n\'utilise ni publicité, ni outil de mesure d\'audience, ni cookie de suivi.</p></section>' +
      '<section class="panel stack"><h2>Contenu</h2><p>Les fiches sont rédigées à partir de sources citées. Elles servent à apprendre : elles ne remplacent ni un professionnel de santé, ni un avocat, ni les services d\'urgence. Les numéros d\'aide ont été vérifiés en novembre 2026.</p><p>Si tu repères une erreur, signale-la : elle sera corrigée.</p></section>';
  }

  function notFound() { return '<h1>Écran introuvable</h1><p><a href="#accueil">Revenir à l\'accueil</a></p>'; }
  function pagerLinks(prev, next) {
    return '<nav class="pager" aria-label="Précédent et suivant">' + (prev ? '<a href="' + prev[0] + '"><span>← ' + esc(prev[1]) + '</span><b>' + esc(prev[2]) + '</b></a>' : '<span></span>') + (next ? '<a class="next" href="' + next[0] + '"><span>' + esc(next[1]) + ' →</span><b>' + esc(next[2]) + '</b></a>' : '<span></span>') + '</nav>';
  }

  /* ---------- Révision active (bloc 2) : cartes, exercices, études de cas ---------- */
  /* Cartes mémoire : 5 niveaux (boîte de Leitner). Niveau 1 = à revoir aujourd'hui ; puis 1, 3, 7, 14 jours. */
  var GAP = { 1: 0, 2: 1, 3: 3, 4: 7, 5: 14 };
  function today() { var d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5); }
  function exFor(n) { return FI.filter(function (f) { return f.seance === n && EXBY[f.id]; }).map(function (f) { return EXBY[f.id]; }); }
  function dueCards() { var c = P().cartes, t = today(); return EX.items.filter(function (x) { var k = c[x.fiche]; return !k || k.prochaine <= t; }).map(function (x) { return x.fiche; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function exPill(n) {
    var p = P(), it = exFor(n), done = it.filter(function (x) { return p.exos[x.fiche]; }).length;
    if (CAS[n] && !it.length) return p.cas[n] ? '<span class="pill ok">Cas terminé</span>' : '<span class="pill">À faire</span>';
    return done ? '<span class="pill ' + (done === it.length ? 'ok' : 'done') + '">' + done + ' / ' + it.length + ' situations</span>' : '<span class="pill">À faire</span>';
  }
  function reviseBlock(s) {
    var it = exFor(s.num), c = CAS[s.num];
    if (!it.length && !c) return slotRevision('Révision de cette séance');
    var html = '<section class="panel tint stack"><h2>Réviser cette séance</h2><div class="grid quick">';
    if (it.length) {
      html += card('#cartes-' + s.num, it.length + ' carte' + (it.length > 1 ? 's' : ''), 'Cartes mémoire', 'Retourne la carte, puis dis si tu savais.') +
        card('#exercices-' + s.num, it.length + ' situation' + (it.length > 1 ? 's' : '') + ' · ' + (2 * it.length) + ' questions', 'Exercices', 'Analyser une situation, dire si c\'est une preuve, répondre aux questions.');
    }
    if (discFor(s.num).length) html += card('#discours-' + s.num, discFor(s.num).length + ' phrases', 'Repérer dans un discours', 'Quel mécanisme pourrait se cacher derrière chaque phrase ?');
    if (EX.repondre && (s.num === 38 || s.num === 39 || EX.repondre.some(function (r) { return r.seance === s.num; }))) html += card('#repondre', EX.repondre.length + ' dialogues', 'S\'entraîner à répondre', 'Choisis la réplique qui te protège face à une pression.');
    if (s.num === 28 && EX.mythes) html += card('#mythes', EX.mythes.length + ' affirmations', 'Mythe ou réalité ?', 'Vrai ou faux : ce qu\'on raconte sur le langage du corps.');
    if (c) html += card('#cas-' + s.num, P().cas[s.num] ? 'Terminé' : 'Cas fictif', 'Étude de cas d\'entraînement', c.titre + ' : ' + c.sous_titre.split(' · ')[1] + '.');
    return html + '</div></section>';
  }

  var sess = null;
  function newSession(key, ids) { sess = { key: key, queue: shuffle(ids), i: 0, flip: false, sues: 0, ratees: 0, vues: {} }; }
  function vCartes(n) {
    var key = location.hash, html;
    if (n && !sea(n)) return notFound();
    if (!sess || sess.key !== key) newSession(key, n ? exFor(n).map(function (x) { return x.fiche; }) : dueCards());
    html = '<header class="stack"><div class="eyebrow">' + (n ? 'Séance ' + n + ' · ' + esc(sea(n).intitule) : 'Cartes du jour, tous modules') + '</div><h1>Cartes mémoire</h1><p class="lead">Lis la question, réponds dans ta tête, puis retourne la carte. Sois honnête : une carte ratée revient vite, c\'est ce qui la fait retenir.</p></header>';
    if (!sess.queue.length) {
      return html + '<section class="panel stack"><h2>Aucune carte à revoir aujourd\'hui</h2><p>Tes cartes reviendront au jour prévu. Tu peux quand même toutes les réviser.</p><div class="actions"><button class="btn" id="all-cards">Réviser toutes les cartes</button><a class="btn ghost" href="#progression">Voir mes résultats</a></div></section>';
    }
    if (sess.i >= sess.queue.length) {
      return html + '<section class="panel stack"><h2>Série terminée</h2><p>' + sess.sues + ' réponse' + (sess.sues > 1 ? 's' : '') + ' sue' + (sess.sues > 1 ? 's' : '') + ', ' + sess.ratees + ' à revoir. Les cartes ratées sont repassées au niveau 1 et reviendront dès ta prochaine révision.</p><div class="actions"><button class="btn" id="again">Recommencer cette série</button><a class="btn ghost" href="#progression">Voir mes résultats</a></div></section>' + levelsBar();
    }
    var id = sess.queue[sess.i], x = EXBY[id], f = FBY[id], lv = (P().cartes[id] || {}).niveau || 0;
    html += '<div class="cardmeta small muted"><span>Carte ' + (sess.i + 1) + ' sur ' + sess.queue.length + '</span><span>' + (lv ? 'Niveau ' + lv + ' sur 5' : 'Nouvelle carte') + '</span></div>';
    html += '<section class="flash panel stack" aria-live="polite"><div class="eyebrow">Séance ' + f.seance + '</div><p class="q">' + esc(x.carte.recto) + '</p>' +
      (sess.flip ? '<div class="a"><p>' + esc(x.carte.verso) + '</p></div><div class="actions"><button class="btn ok" id="c-ok">Je savais</button><button class="btn ghost ko" id="c-ko">À revoir</button><a class="small" href="#fiche-' + id + '">Ouvrir la fiche</a></div>'
        : '<div class="actions"><button class="btn" id="c-flip">Retourner la carte</button></div>') + '</section>';
    return html;
  }
  function bindCartes() {
    var el;
    if ((el = document.getElementById('c-flip'))) { el.onclick = function () { sess.flip = true; render(); var b = document.getElementById('c-ok'); if (b) b.focus(); }; el.focus(); }
    if ((el = document.getElementById('c-ok'))) el.onclick = function () { grade(true); };
    if ((el = document.getElementById('c-ko'))) el.onclick = function () { grade(false); };
    if ((el = document.getElementById('again'))) el.onclick = function () { newSession(location.hash, sess.queue.filter(function (v, i, a) { return a.indexOf(v) === i; })); render(); };
    if ((el = document.getElementById('all-cards'))) el.onclick = function () { newSession(location.hash, EX.items.map(function (x) { return x.fiche; })); render(); };
  }
  function grade(ok) {
    var id = sess.queue[sess.i], c = P().cartes, k = c[id] || { niveau: 0 };
    if (ok) { k.niveau = Math.min(5, (k.niveau || 0) + 1); if (k.niveau < 2) k.niveau = 2; sess.sues++; }
    else { k.niveau = 1; sess.ratees++; if (!sess.vues[id]) { sess.queue.splice(Math.min(sess.i + 4, sess.queue.length), 0, id); } }
    sess.vues[id] = 1;
    k.prochaine = today() + GAP[k.niveau]; k.vue = today(); k.ok = (k.ok || 0) + (ok ? 1 : 0); k.ko = (k.ko || 0) + (ok ? 0 : 1);
    c[id] = k; save(); sess.i++; sess.flip = false; render();
  }
  function levelsBar() {
    var c = P().cartes, n = [0, 0, 0, 0, 0, 0];
    EX.items.forEach(function (x) { n[(c[x.fiche] || {}).niveau || 0]++; });
    var html = '<div class="levels" role="img" aria-label="Répartition des cartes par niveau">';
    ['Jamais vues', 'Niveau 1', 'Niveau 2', 'Niveau 3', 'Niveau 4', 'Niveau 5'].forEach(function (t, i) { html += '<div><b>' + n[i] + '</b><span>' + t + '</span></div>'; });
    return html + '</div>';
  }

  function vExercices(n) {
    var s = sea(n); if (!s) return notFound();
    var it = exFor(n), p = P();
    if (!it.length) return '<h1>Pas encore d\'exercices pour cette séance</h1><p><a href="#seance-' + n + '">Revenir à la séance</a></p>';
    var html = '<header class="stack"><div class="eyebrow">Séance ' + n + ' · ' + esc(s.intitule) + '</div><h1>Exercices</h1><p class="lead">' + (s.module === 10 ? 'Pour chaque notion : une situation d\'entretien à analyser, la question « Peut-on se fier, sans autre vérification, à ce qui a été obtenu ainsi ? », les risques de cette façon de faire (faux aveu, souvenir contaminé…), puis la meilleure façon de faire. Les mauvaises pratiques sont montrées pour être reconnues, jamais reproduites.' : s.module === 11 ? 'Pour chaque notion : un écrit ou un trait de langage à analyser, la question « Ce trait prouve-t-il qui a écrit, ou que la personne ment ? » (la réponse est toujours non), les autres explications possibles, puis ce qu\'on peut écrire dans un rapport, avec le bon niveau de certitude.' : s.module === 8 ? 'Pour chaque notion : une situation à analyser, la question « Peut-on dire que cette personne est un pervers narcissique ou qu\'elle a un trouble ? » (la réponse est toujours non : on décrit des comportements), les hypothèses à garder ouvertes, puis la meilleure façon d\'agir ou de se protéger.' : s.module === 9 ? 'Pour chaque notion : une situation à analyser, la question « Peut-on conclure à partir de ce seul élément ? », les éléments qu\'il est utile de conserver, puis la réponse qui aide sans mettre la personne en danger. Les situations sont inventées ; si l\'une d\'elles te touche personnellement, le 3919 et le 116 006 sont là pour en parler.' : s.module === 7 ? 'Pour chaque notion : une situation à analyser, la question « Peut-on dire que cette personne est narcissique, psychopathe ou machiavélique ? » (la réponse est toujours non : on observe des comportements, pas une personnalité), les hypothèses à garder ouvertes, puis quoi vérifier et quelle attitude adopter. Revois au besoin <a href="#fiche-trait-concept-diagnostic">la différence entre trait, concept et diagnostic</a>.' : s.module === 6 ? 'Pour chaque notion : une situation à analyser, la question « Peut-on en conclure… ? » (la réponse est toujours non : un comportement ne suffit jamais pour un diagnostic ni pour une culpabilité), les explications à envisager, puis la meilleure façon d\'écouter. Garde en tête les <a href="#fiche-ecouter-sans-diagnostiquer">5 étapes pour écouter sans diagnostiquer</a>.' : s.module === 5 ? 'Pour chaque notion : reconnais la technique, applique le <a href="#fiche-test-de-transparence">test de transparence</a> (est-ce que ça reste acceptable si l\'autre sait ?), puis choisis la meilleure réponse. Ces situations apprennent à convaincre et négocier honnêtement, et à repérer la tromperie ou la pression cachée, jamais à les utiliser.' : s.module === 4 ? 'Pour chaque notion : reconnais la technique, demande-toi si l\'on peut dire que la personne le fait exprès, repère les <a href="#fiche-questions-alarmes">questions-alarmes</a> qui s\'allument, puis choisis la réponse qui te protège. Ces situations apprennent à repérer et à se protéger, jamais à manipuler.' : s.module === 3 ? 'Pour chaque notion : une situation à analyser, la question « Peut-on dire que sa déclaration est fausse ? », les autres explications possibles, puis deux questions de révision. Garde en tête la <a href="#fiche-grille-d-observation">grille en 5 étapes</a> : un geste ne prouve rien, seul un fait vérifié peut contredire une déclaration.' : 'Pour chaque notion : une situation à analyser, la question « Est-ce une preuve ? », puis deux questions de révision.') + ' Les situations sont fictives.</p></header>';
    var conf = !!p.reglages.confiance;
    html += '<div class="panel stack conf-set"><div class="actions" style="justify-content:space-between"><span><b>Ma confiance</b><span class="small muted"> · avant de répondre, indique la confiance que tu as dans ta réponse. La page Progression compare ensuite ta confiance et tes résultats.</span></span><button type="button" class="btn ghost" id="conf-tog" aria-pressed="' + conf + '">' + (conf ? 'Activée' : 'Désactivée') + '</button></div></div>';
    it.forEach(function (x) {
      var f = FBY[x.fiche], st = x.situation, prev = p.exos[x.fiche];
      var order = shuffle(st.choix.map(function (c, i) { return i; }));
      html += '<article class="panel stack exo" data-f="' + x.fiche + '"><div class="actions" style="justify-content:space-between"><h2>' + esc(f.titre) + '</h2>' + (prev ? '<span class="pill ' + (prev.ok ? 'ok' : 'redo') + '">' + (prev.ok ? 'Déjà réussie' : 'À retravailler') + '</span>' : '') + '</div>' +
        '<div class="field"><h3>Situation</h3><p>' + esc(st.texte) + '</p></div><p><b>Qu\'est-ce qui est en jeu ici ?</b></p>' +
        '<div class="choices" role="group" aria-label="Réponses possibles">' + order.map(function (i) { return '<button type="button" data-c="' + i + '">' + esc(st.choix[i]) + '</button>'; }).join('') + '</div>' +
        '<div class="fb" data-fb hidden></div>' +
        '<div class="proof stack" data-pf hidden><p><b>' + esc(st.preuve_q || 'Est-ce une preuve ?') + '</b></p>' +
        (conf ? '<div class="seg conf" role="group" aria-label="Ma confiance"><span class="small muted">Ma confiance :</span>' + CONF.map(function (c, i) { return '<button type="button" data-cf="' + (i + 1) + '" aria-pressed="false">' + c + '</button>'; }).join('') + '</div>' : '') +
        '<div class="choices two"><button type="button" data-pv="1">' + esc(st.preuve_oui || 'Oui, c\'est une preuve') + '</button><button type="button" data-pv="0">' + esc(st.preuve_non || 'Non, c\'est un indice, une impression ou un avis') + '</button></div><div class="fb" data-pfb hidden></div></div>' +
        (st.explications ? '<fieldset class="proof stack xp" data-xp hidden><legend><b>' + esc(st.explications.titre || 'Quelles autres explications seraient possibles ici ?') + '</b> <span class="small muted">' + esc(st.explications.aide || '(plusieurs réponses, ou aucune)') + '</span></legend>' + st.explications.options.map(function (o, i) { return '<label><input type="checkbox" data-xo="' + i + '"> ' + esc(o) + '</label>'; }).join('') + '<div class="actions"><button type="button" class="btn" data-xv>Valider</button></div><div class="fb" data-xfb hidden></div></fieldset>' : '') +
        (st.conclure ? '<div class="proof stack" data-cc hidden><p><b>' + esc(st.conclure.titre || 'Que peut-on conclure sur la personne ?') + '</b></p><div class="choices" role="group">' + shuffle(st.conclure.choix.map(function (c, i) { return i; })).map(function (i) { return '<button type="button" data-k="' + i + '">' + esc(st.conclure.choix[i]) + '</button>'; }).join('') + '</div><div class="fb" data-kfb hidden></div></div>' : '') +
        '<div class="stack qs"><div class="eyebrow">Questions de révision</div>' + x.questions.map(function (q, i) {
          var k = x.fiche + '|' + i, v = p.questions[k];
          return '<div class="qa" data-q="' + k + '"><p><b>' + esc(q.q) + '</b></p><details><summary>Voir la réponse</summary><p>' + esc(q.r) + '</p><div class="seg" role="group" aria-label="Auto-évaluation"><button type="button" data-qv="su" aria-pressed="' + (v === 'su') + '">Je savais</button><button type="button" data-qv="revoir" aria-pressed="' + (v === 'revoir') + '">À revoir</button></div></details></div>';
        }).join('') + '</div><p class="small"><a href="#fiche-' + x.fiche + '">Relire la fiche « ' + esc(f.titre) + ' »</a></p></article>';
    });
    html += pagerLinks(['#seance-' + n, 'Revenir à la séance', s.intitule], ['#cartes-' + n, 'Continuer', 'Cartes mémoire de la séance']);
    return html;
  }
  var CONF = ['Faible', 'Moyenne', 'Forte'];
  function bindExercices() {
    var tg = document.getElementById('conf-tog'); if (tg) tg.onclick = function () { var p = P(); p.reglages.confiance = !p.reglages.confiance; save(); render(); toast(p.reglages.confiance ? 'Ma confiance : activée' : 'Ma confiance : désactivée'); };
    app.querySelectorAll('.exo').forEach(function (art) {
      var id = art.getAttribute('data-f'), x = EXBY[id], st = x.situation, res = {};
      art.querySelectorAll('[data-c]').forEach(function (b) {
        b.onclick = function () {
          var i = +b.getAttribute('data-c'), ok = i === st.bonne;
          art.querySelectorAll('[data-c]').forEach(function (o) { o.disabled = true; var j = +o.getAttribute('data-c'); if (j === st.bonne) o.className = 'right'; else if (j === i) o.className = 'wrong'; });
          var fb = art.querySelector('[data-fb]'); fb.hidden = false; fb.className = 'fb ' + (ok ? 'ok' : 'ko');
          fb.innerHTML = '<b>' + (ok ? 'Bonne réponse.' : 'Pas tout à fait. La bonne réponse : ' + esc(st.choix[st.bonne]) + '.') + '</b> ' + esc(st.explication);
          res.ok = ok; art.querySelector('[data-pf]').hidden = false;
        };
      });
      art.querySelectorAll('[data-pv]').forEach(function (b) {
        b.onclick = function () {
          var v = b.getAttribute('data-pv') === '1', ok = v === st.preuve;
          art.querySelectorAll('[data-pv]').forEach(function (o) { o.disabled = true; var w = o.getAttribute('data-pv') === '1'; if (w === st.preuve) o.className = 'right'; else if (o === b) o.className = 'wrong'; });
          var fb = art.querySelector('[data-pfb]'); fb.hidden = false; fb.className = 'fb ' + (ok ? 'ok' : 'ko');
          fb.innerHTML = '<b>' + (ok ? 'Exact.' : 'Attention.') + '</b> ' + esc(st.preuve_texte);
          res.preuve = ok; var rec = { ok: !!res.ok, preuve: ok, jour: today() }; if (res.conf) rec.conf = res.conf; P().exos[id] = rec; save(); toast('Résultat enregistré');
          art.querySelectorAll('[data-cf]').forEach(function (o) { o.disabled = true; });
          var cc = art.querySelector('[data-cc]'); if (cc) cc.hidden = false;
          var xp = art.querySelector('[data-xp]'); if (xp) xp.hidden = false;
        };
      });
      art.querySelectorAll('[data-cf]').forEach(function (b) {
        b.onclick = function () { res.conf = +b.getAttribute('data-cf'); b.parentNode.querySelectorAll('[data-cf]').forEach(function (o) { o.setAttribute('aria-pressed', o === b); }); };
      });
      var xv = art.querySelector('[data-xv]');
      if (xv) xv.onclick = function () {
        var X = st.explications, good = 0, bad = 0;
        art.querySelectorAll('[data-xo]').forEach(function (cb) { var i = +cb.getAttribute('data-xo'), b2 = X.bonnes.indexOf(i) >= 0; cb.disabled = true; if (b2) { cb.parentNode.className = 'right'; if (cb.checked) good++; } else if (cb.checked) { cb.parentNode.className = 'wrong'; bad++; } });
        xv.disabled = true;
        var all = X.bonnes.length, ok = good === all && !bad, fb = art.querySelector('[data-xfb]'); fb.hidden = false; fb.className = 'fb ' + (ok ? 'ok' : 'ko');
        var al = !!X.titre; fb.innerHTML = '<b>' + (all ? (ok ? 'Bien vu.' : (al ? 'Les alarmes à retenir sont en vert.' : 'Les explications à retenir sont en vert.')) : (ok ? (al ? 'Exact : aucune alarme forte ici.' : 'Exact : aucune de ces explications ne s\'applique ici.') : (al ? 'Ici, aucune alarme forte ne s\'allume.' : 'Ici, aucune de ces explications ne s\'applique.'))) + '</b> ' + esc(X.texte);
        var e = P().exos[id] || {}; e.autres = ok; P().exos[id] = e; save();
      };
      art.querySelectorAll('[data-k]').forEach(function (b) {
        b.onclick = function () {
          var c = st.conclure, i = +b.getAttribute('data-k'), ok = i === c.bonne;
          art.querySelectorAll('[data-k]').forEach(function (o) { o.disabled = true; var j = +o.getAttribute('data-k'); if (j === c.bonne) o.className = 'right'; else if (j === i) o.className = 'wrong'; });
          var fb = art.querySelector('[data-kfb]'); fb.hidden = false; fb.className = 'fb ' + (ok ? 'ok' : 'ko');
          fb.innerHTML = '<b>' + (ok ? 'Exact.' : 'Attention.') + '</b> ' + esc(c.explication);
          var e = P().exos[id] || {}; e.conclure = ok; P().exos[id] = e; save();
        };
      });
      art.querySelectorAll('[data-qv]').forEach(function (b) {
        b.onclick = function () {
          var k = b.closest('[data-q]').getAttribute('data-q'), v = b.getAttribute('data-qv');
          P().questions[k] = v; save();
          b.parentNode.querySelectorAll('button').forEach(function (o) { o.setAttribute('aria-pressed', o === b); });
          toast('Réponse notée');
        };
      });
    });
  }

  function vCas(n) {
    var c = CAS[n], s = sea(n); if (!c || !s) return notFound();
    var p = P(), done = p.cas[n];
    var html = (c.aide ? aideBox(c.aide_plus, s.module === 6) : '') + '<header class="stack"><div class="meta"><span class="pill case">Étude de cas d\'entraînement</span><span>Séance ' + n + ' · affaire « ' + esc(s.affaire) + ' »</span></div><h1>' + esc(c.titre) + '</h1><p class="lead">' + esc(c.sous_titre.split(' · ')[1]) + '</p><p class="small muted">' + esc(c.avertissement) + ' Compte environ 30 minutes.</p></header>';
    html += '<section class="stack"><h2>Le contexte</h2><p>' + esc(c.contexte) + '</p></section>';
    html += '<section class="stack"><h2>Les pièces du dossier</h2><div class="grid">' + c.pieces.map(function (pc) { return '<div class="card piece"><h3>' + esc(pc.titre) + '</h3><p>' + esc(pc.texte) + '</p></div>'; }).join('') + '</div></section>';
    html += '<section class="stack"><h2>Ta mission</h2><p class="small muted">Réfléchis d\'abord, note ta réponse dans « Mes notes » si tu veux, puis ouvre la correction.</p><ol class="row-list casq">' + c.questions.map(function (q, i) {
      var k = 'cas' + n + '|' + i, v = p.questions[k];
      return '<li class="panel stack qa" data-q="' + k + '"><p><b>' + (i + 1) + '. ' + esc(q.q) + '</b></p><details><summary>Voir la correction</summary><p>' + esc(q.r) + '</p><div class="seg" role="group" aria-label="Auto-évaluation"><button type="button" data-qv="su" aria-pressed="' + (v === 'su') + '">J\'avais trouvé</button><button type="button" data-qv="revoir" aria-pressed="' + (v === 'revoir') + '">À revoir</button></div></details></li>';
    }).join('') + '</ol></section>';
    var k2 = c.correction;
    html += '<details class="panel stack corr"><summary><b>Correction complète</b> (à ouvrir à la fin)</summary><div class="stack" style="margin-top:12px">' +
      '<h3>Ce qui s\'était réellement passé</h3><p>' + esc(k2.verite) + '</p>' +
      '<h3>' + esc(k2.biais_titre || 'Les biais de l\'enquête') + '</h3><div class="table-wrap"><table><thead><tr><th>Biais ou mécanisme</th><th>Où on le voit</th></tr></thead><tbody>' + k2.biais.map(function (b) { var fid = FI.filter(function (f) { return f.titre === b[0] || f.titre.indexOf(b[0] + ' (') === 0; })[0]; return '<tr><td><b>' + (fid ? '<a href="#fiche-' + fid.id + '">' + esc(b[0]) + '</a>' : esc(b[0])) + '</b></td><td>' + esc(b[1]) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<h3>Est-ce une preuve ? Pièce par pièce</h3><div class="table-wrap"><table><thead><tr><th>Élément</th><th>Ce qu\'il vaut</th></tr></thead><tbody>' + k2.preuves.map(function (b) { return '<tr><td><b>' + esc(b[0]) + '</b></td><td>' + esc(b[1]) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="note-niv"><b>À retenir :</b> ' + esc(k2.lecon) + '</div></div></details>';
    html += '<section class="panel stack"><h2>Mes notes sur ce cas</h2><label class="lbl" for="notes">Mes réponses et remarques</label><textarea id="notes" data-key="cas-' + n + '" placeholder="Tes réponses aux questions, les biais que tu as repérés…">' + esc(p.notes['cas-' + n] || '') + '</textarea><div class="saved" id="saved" aria-live="polite"></div>' + (s.module === 3 ? (FBY['grille-d-observation'] ? '<div class="actions"><button class="btn ghost" type="button" id="grille-ins">Insérer une grille d\'observation vierge dans mes notes</button></div>' : '') : '') + (FBY['preparation-entretien'] && (s.num >= 51 && s.num <= 55) ? '<div class="actions"><button class="btn ghost" type="button" id="prep-ins">Insérer « Ma préparation d\'entretien » dans mes notes</button></div>' : '') +
      '<div class="actions"><button class="btn' + (done ? ' ghost' : '') + '" id="cas-done">' + (done ? 'Cas terminé ✓ (cliquer pour annuler)' : 'J\'ai terminé ce cas') + '</button></div></section>';
    html += '<p class="small">' + (s.module === 3 ? '<a href="#fiche-grille-d-observation">Grille d\'observation en 5 étapes</a> · ' : '') + '<a href="#fiche-indice-hypothese-preuve">Fiche de méthode : indice, hypothèse, preuve</a> · <a href="#fiche-methodes-de-debiaisage">Boîte à outils de débiaisage</a></p>';
    return html;
  }
  function bindCas(n) {
    app.querySelectorAll('[data-qv]').forEach(function (b) {
      b.onclick = function () { var k = b.closest('[data-q]').getAttribute('data-q'); P().questions[k] = b.getAttribute('data-qv'); save(); b.parentNode.querySelectorAll('button').forEach(function (o) { o.setAttribute('aria-pressed', o === b); }); toast('Réponse notée'); };
    });
    var d = document.getElementById('cas-done');
    if (d) d.onclick = function () { var p = P(); if (p.cas[n]) delete p.cas[n]; else p.cas[n] = { jour: today() }; save(); render(); toast(p.cas[n] ? 'Cas marqué comme terminé' : 'Marque retirée'); };
  }

  function resultsBlock() {
    var p = P(), t = today(), items = EX.items;
    var due = dueCards().length;
    var ex = items.filter(function (x) { return p.exos[x.fiche]; }), exOk = ex.filter(function (x) { return p.exos[x.fiche].ok; }).length, pvOk = ex.filter(function (x) { return p.exos[x.fiche].preuve; }).length;
    var qk = Object.keys(p.questions), qSu = qk.filter(function (k) { return p.questions[k] === 'su'; }).length;
    var casDone = Object.keys(CAS).filter(function (k) { return p.cas[k]; }).length;
    var html = '<section class="panel stack"><h2>Résultats aux exercices</h2>';
    html += '<div class="stats"><div><b>' + exOk + ' / ' + ex.length + '</b><span>situations réussies' + (items.length ? ' (sur ' + items.length + ')' : '') + '</span></div><div><b>' + pvOk + ' / ' + ex.length + '</b><span>bonnes réponses à la question sur la preuve ou la transparence</span></div><div><b>' + qSu + ' / ' + qk.length + '</b><span>questions sues</span></div><div><b>' + casDone + ' / ' + Object.keys(CAS).length + '</b><span>études de cas terminées</span></div></div>';
    var dk = Object.keys(p.discours), dOk = dk.filter(function (k) { return p.discours[k]; }).length, ck = Object.keys(p.chercheurs), cOk = ck.filter(function (k) { return p.chercheurs[k]; }).length;
    html += '<div class="stats"><div><b>' + dOk + ' / ' + dk.length + '</b><span>phrases bien analysées (sur ' + EX.discours.length + ')</span></div><div><b>' + cOk + ' / ' + ck.length + '</b><span>chercheurs retrouvés (sur ' + EX.chercheurs.length + ')</span></div></div>';
    var rk = Object.keys(p.repondre), rOk = rk.filter(function (k) { return p.repondre[k]; }).length;
    var exk = Object.keys(P().examens || {});
    if (exk.length) { var best = Math.max.apply(null, exk.map(function (k) { return P().examens[k].note; })); html += '<div class="stats"><div><b>' + exk.length + '</b><span>examen' + (exk.length > 1 ? 's' : '') + ' blanc' + (exk.length > 1 ? 's' : '') + ' passé' + (exk.length > 1 ? 's' : '') + '</span></div><div><b>' + best + ' / 20</b><span>meilleure note</span></div></div>' + examCurve(); }
    if (EX.repondre) html += '<div class="stats"><div><b>' + rOk + ' / ' + rk.length + '</b><span>bonnes répliques choisies (sur ' + EX.repondre.length + ' dialogues)</span></div></div>';
    var mk = Object.keys(p.mythes), mOk = mk.filter(function (k) { return p.mythes[k]; }).length;
    if (EX.mythes) html += '<div class="stats"><div><b>' + mOk + ' / ' + mk.length + '</b><span>bonnes réponses à « Mythe ou réalité ? » (sur ' + EX.mythes.length + ')</span></div>' + (function () { var a = items.filter(function (x) { var e = p.exos[x.fiche]; return e && e.autres != null; }); return a.length ? '<div><b>' + a.filter(function (x) { return p.exos[x.fiche].autres; }).length + ' / ' + a.length + '</b><span>autres explications ou alarmes bien trouvées</span></div>' : ''; })() + '</div>';
    var cf = [1, 2, 3].map(function (lv) { var r = ex.filter(function (x) { return p.exos[x.fiche].conf === lv; }); return [lv, r.length, r.filter(function (x) { return p.exos[x.fiche].preuve; }).length]; });
    if (cf.some(function (c) { return c[1]; })) html += '<h3>Ma confiance et mes résultats</h3><p class="small muted">Compare ta confiance avant de répondre et tes bonnes réponses à la question sur la preuve. Si tu te trompes souvent avec une confiance forte, c\'est le signe qu\'il faut ralentir et vérifier.</p><div class="table-wrap"><table><thead><tr><th>Ma confiance</th><th>Réponses</th><th>Justes</th></tr></thead><tbody>' + cf.map(function (c) { return '<tr><td>' + CONF[c[0] - 1] + '</td><td>' + c[1] + '</td><td>' + (c[1] ? c[2] + ' (' + Math.round(c[2] / c[1] * 100) + ' %)' : '–') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    html += '<h3>Cartes mémoire</h3>' + levelsBar() + '<p class="small">' + (due ? due + ' carte' + (due > 1 ? 's' : '') + ' à revoir aujourd\'hui. <a href="#cartes">Réviser maintenant</a>' : 'Aucune carte à revoir aujourd\'hui.') + '</p>';
    var weak = items.filter(function (x) { var e = p.exos[x.fiche], c = p.cartes[x.fiche]; return (e && (!e.ok || !e.preuve)) || (c && c.niveau === 1) || p.questions[x.fiche + '|0'] === 'revoir' || p.questions[x.fiche + '|1'] === 'revoir'; });
    if (weak.length) html += '<h3>À retravailler</h3><div class="actions">' + weak.map(function (x) { return '<a class="pill redo" href="#exercices-' + FBY[x.fiche].seance + '">' + esc(FBY[x.fiche].titre) + '</a>'; }).join('') + '</div>';
    return html + '</section>';
  }

  function atelierRef(a, n) {
    var p = P(), g = p.grilles['atelier-' + n] || [];
    var html = '<section class="stack"><h2>La méthode, en 7 étapes</h2><ol class="row-list steps">' + a.methode.map(function (m, i) { return '<li class="panel stack"><div class="eyebrow">Étape ' + (i + 1) + '</div><h3>' + esc(m[0]) + '</h3><p>' + esc(m[1]) + '</p></li>'; }).join('') + '</ol></section>';
    html += '<section class="stack"><h2>Le modèle de fiche</h2><pre class="tpl">' + esc(a.modele) + '</pre></section>';
    html += '<section class="stack"><h2>Un exemple rempli</h2><div class="table-wrap"><table><tbody>' + a.exemple.map(function (r) { return '<tr><th scope="row">' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
    html += '<section class="panel tint stack"><h2>Exercice : rédige ta propre fiche</h2><p>' + esc(a.exercice) + '</p>' +
      '<div class="actions"><button class="btn" id="tpl-ins">Insérer le modèle dans mes notes</button></div>' +
      '<label class="lbl" for="notes">Mes notes</label><textarea id="notes" data-key="atelier-' + n + '" placeholder="Ta fiche, avec tes mots…" style="min-height:16rem">' + esc(p.notes['atelier-' + n] || '') + '</textarea><div class="saved" id="saved" aria-live="polite"></div>' +
      '<fieldset class="grille"><legend>Grille de relecture</legend>' + a.grille.map(function (t, i) { return '<label><input type="checkbox" data-g="' + i + '"' + (g.indexOf(i) >= 0 ? ' checked' : '') + '> ' + esc(t) + '</label>'; }).join('') + '</fieldset></section>';
    html += '<section class="field"><h3>Références</h3><ul class="refs">' + a.references.map(function (r) { return '<li><a href="' + esc(r[1]) + '" target="_blank" rel="noopener">' + esc(r[0]) + '</a></li>'; }).join('') + '</ul></section>';
    html += '<p class="small">Pour t\'entraîner : <a href="#cartes">cartes mémoire du module 1</a> · <a href="#fiches">toutes les fiches</a></p>';
    return html;
  }
  function bindAtelier(n) {
    var a = D.ateliers[n - 1], b = document.getElementById('tpl-ins'), ta = document.getElementById('notes');
    if (b && ta) b.onclick = function () { ta.value = (ta.value ? ta.value.replace(/\s+$/, '') + '\n\n' : '') + a.modele + '\n'; P().notes['atelier-' + n] = ta.value; save(); ta.focus(); toast('Modèle ajouté à tes notes'); };
    app.querySelectorAll('[data-g]').forEach(function (c) {
      c.onchange = function () { var p = P(), k = 'atelier-' + n; p.grilles[k] = Array.prototype.filter.call(app.querySelectorAll('[data-g]'), function (x) { return x.checked; }).map(function (x) { return +x.getAttribute('data-g'); }); save(); };
    });
  }

  /* ---------- Bloc 3 : quiz « Repérer dans un discours », « Chercheurs et expériences », aide ---------- */
  var AIDE_PLUS = {
    secte: '<li><b>Miviludes</b> (dérives sectaires) : conseil et signalement sur <a href="https://www.miviludes.interieur.gouv.fr" target="_blank" rel="noopener">miviludes.interieur.gouv.fr</a></li>',
    escroquerie: '<li><a href="tel:0805805817"><b>0 805 805 817</b></a> Info Escroqueries, numéro gratuit du ministère de l\'Intérieur ; aide en ligne sur <a href="https://www.cybermalveillance.gouv.fr" target="_blank" rel="noopener">cybermalveillance.gouv.fr</a></li>',
    suicide: '<li><a href="tel:3114"><b>3114</b></a> Numéro national de prévention du suicide : gratuit, 24 h/24 et 7 j/7, pour toi ou pour un proche ; en cas de danger immédiat, <a href="tel:15"><b>15</b></a> (SAMU)</li>',
    psy: '<li><b>Psycom</b> : informations fiables sur la santé mentale et annuaire des lieux d\'aide sur <a href="https://www.psycom.org" target="_blank" rel="noopener">psycom.org</a> ; ton médecin traitant est la première porte d\'entrée vers les soins</li>',
    addiction: '<li><a href="tel:0800231313"><b>0 800 23 13 13</b></a> Drogues Info Service, anonyme, tous les jours ; <a href="tel:0980980930"><b>0 980 980 930</b></a> Alcool Info Service, 7 j/7, appel non surtaxé</li>',
    jeunes: '<li><a href="tel:0800235236"><b>0 800 235 236</b></a> Fil Santé Jeunes (12-25 ans) : anonyme, gratuit depuis un fixe, de 9 h à 23 h</li>',
    discrimination: '<li><a href="tel:3928"><b>39 28</b></a> Défenseur des droits, en cas de discrimination (embauche, travail, logement) ; aussi sur <a href="https://www.antidiscriminations.fr" target="_blank" rel="noopener">antidiscriminations.fr</a></li>',
    enfant: '<li><a href="tel:119"><b>119</b></a> Allô Enfance en danger : gratuit, 24 h/24 et 7 j/7, pour un enfant ou pour un adulte inquiet ; en cas de danger immédiat, <a href="tel:17"><b>17</b></a> ou <a href="tel:112"><b>112</b></a> (<b>114</b> par SMS) ; harcèlement en ligne : <a href="tel:3018"><b>3018</b></a> ; contenu illégal sur Internet : <a href="https://www.internet-signalement.gouv.fr" target="_blank" rel="noopener">Pharos</a></li>',
    travail: '<li><b>Harcèlement au travail</b> : parles-en au médecin du travail, aux représentants du personnel ou à l\'inspection du travail</li>'
  };
  function aideBox(extra, sante) {
    var lst = (extra || []).filter(function (k, i, a) { return AIDE_PLUS[k] && a.indexOf(k) === i; }).map(function (k) { return AIDE_PLUS[k]; }).join('');
    if (sante) return '<aside class="aide" role="note" aria-label="Numéros d\'aide"><h2>Besoin d\'aide ou d\'en parler ?</h2><ul>' + lst + '<li>En cas d\'urgence médicale ou de danger immédiat : <a href="tel:15"><b>15</b></a> (SAMU) ou <a href="tel:112"><b>112</b></a> ; <b>114</b> par SMS si tu ne peux pas parler</li></ul></aside>';
    return '<aside class="aide" role="note" aria-label="Numéros d\'aide"><h2>Besoin d\'aide ou d\'en parler ?</h2><ul>' + lst +
      '<li><a href="tel:3919"><b>3919</b></a> Violences Femmes Info : gratuit, anonyme, 24 h/24 et 7 j/7</li>' +
      '<li><a href="tel:119"><b>119</b></a> Allô Enfance en danger : gratuit, 24 h/24</li>' +
      '<li><a href="tel:17"><b>17</b></a> Police secours en cas d\'urgence, ou <a href="tel:112"><b>112</b></a> ; <b>114</b> par SMS si tu ne peux pas parler</li>' +
      '<li><a href="https://arretonslesviolences.gouv.fr" target="_blank" rel="noopener">arretonslesviolences.gouv.fr</a> : signaler en ligne et échanger avec un policier ou un gendarme</li></ul></aside>';
  }
  function discFor(n) { return (EX.discours || []).filter(function (x) { return x.seance === n; }); }
  function discKey(x) { return x.seance + '|' + EX.discours.indexOf(x); }
  function vDiscours(n) {
    var s = sea(n), it = discFor(n); if (!s || !it.length) return notFound();
    var p = P();
    var html = '<header class="stack"><div class="eyebrow">Séance ' + n + ' · ' + esc(s.intitule) + '</div><h1>Repérer dans un discours</h1><p class="lead">Pour chaque phrase, choisis le mécanisme qui <b>pourrait</b> l\'expliquer. Une phrase ne suffit jamais à juger une personne : on repère une façon de parler, pas un caractère.</p></header>';
    html += '<ol class="row-list disc">' + it.map(function (x, i) {
      var k = discKey(x), prev = p.discours[k];
      return '<li class="panel stack" data-d="' + k + '"><div class="actions" style="justify-content:space-between"><span class="eyebrow">Phrase ' + (i + 1) + ' sur ' + it.length + '</span>' + (prev != null ? '<span class="pill ' + (prev ? 'ok' : 'redo') + '">' + (prev ? 'Déjà réussie' : 'À retravailler') + '</span>' : '') + '</div><blockquote>' + esc(x.phrase) + '</blockquote>' +
        '<div class="choices two" role="group" aria-label="Mécanismes possibles">' + x.choix.map(function (c, j) { return '<button type="button" data-dc="' + j + '">' + esc(c) + '</button>'; }).join('') + '</div><div class="fb" hidden></div></li>';
    }).join('') + '</ol>';
    html += pagerLinks(['#seance-' + n, 'Revenir à la séance', s.intitule], exFor(n).length ? ['#exercices-' + n, 'Continuer', 'Exercices de la séance'] : null);
    return html;
  }
  function bindDiscours() {
    app.querySelectorAll('[data-d]').forEach(function (li) {
      var k = li.getAttribute('data-d'), x = EX.discours[+k.split('|')[1]];
      li.querySelectorAll('[data-dc]').forEach(function (b) {
        b.onclick = function () {
          var i = +b.getAttribute('data-dc'), ok = i === x.bonne;
          li.querySelectorAll('[data-dc]').forEach(function (o) { o.disabled = true; var j = +o.getAttribute('data-dc'); if (j === x.bonne) o.className = 'right'; else if (j === i) o.className = 'wrong'; });
          var fb = li.querySelector('.fb'); fb.hidden = false; fb.className = 'fb ' + (ok ? 'ok' : 'ko');
          fb.innerHTML = '<b>' + (ok ? 'Oui.' : 'Plutôt : ' + esc(x.choix[x.bonne]) + '.') + '</b> ' + esc(x.explication);
          P().discours[k] = ok; save();
        };
      });
    });
  }

  /* ---------- Bloc 8 : favoris, écoute de la fiche, mes erreurs, courbe d'examen ---------- */
  function ficheTools(id) {
    var fav = !!P().favoris[id], tts = 'speechSynthesis' in window;
    var html = '<div class="panel ftools noprint"><div class="actions"><button type="button" class="btn ghost" id="fav" aria-pressed="' + fav + '">' + (fav ? '★ Dans mes favoris' : '☆ Ajouter aux favoris') + '</button>';
    if (tts) {
      var g = (P().reglages.voix || {}).genre || 'femme', v = (P().reglages.voix || {}).vitesse || 1;
      html += '<button type="button" class="btn ghost" id="tts-go">▶ Écouter la fiche</button><button type="button" class="btn ghost" id="tts-stop" hidden>■ Arrêter</button>' +
        '<label class="small">Voix <select id="tts-genre"><option value="femme"' + (g === 'femme' ? ' selected' : '') + '>Femme</option><option value="homme"' + (g === 'homme' ? ' selected' : '') + '>Homme</option></select></label>' +
        '<label class="small">Vitesse <select id="tts-vit">' + [[0.8, 'Lente'], [1, 'Normale'], [1.2, 'Rapide']].map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === v ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>';
    }
    return html + '</div>' + (tts ? '<p class="small muted" id="tts-info" aria-live="polite"></p>' : '<p class="small muted">L\'écoute de la fiche n\'est pas possible dans ce navigateur. Si tu as ouvert l\'appli depuis WhatsApp, Facebook ou Messenger, ouvre-la plutôt dans Chrome (Android) ou Safari (iPhone).</p>') + '</div>';
  }
  var FEM = /(amelie|amélie|audrey|aurelie|aurélie|marie|julie|hortense|denise|celine|céline|virginie|elsa|eloise|éloïse|brigitte|chantal|claire|coralie|jacqueline|josephine|léa|lea|manon|sylvie|vivienne|female|femme|woman)/i;
  var MAS = /(thomas|paul|henri|nicolas|claude|daniel|guillaume|jean|remi|rémi|yves|alain|antoine|fabrice|gerard|gérard|jerome|jérôme|louis|mathieu|maurice|olivier|male|homme|man\b)/i;
  function voixFr(genre) {
    var all = VOIX.filter(function (x) { return /^fr/i.test(x.lang); }).sort(function (a, b) { return (b.localService ? 1 : 0) - (a.localService ? 1 : 0); });
    var re = genre === 'homme' ? MAS : FEM, other = genre === 'homme' ? FEM : MAS;
    var hit = all.filter(function (x) { return re.test(x.name) && !other.test(x.name); })[0];
    return { voix: hit || all[0] || null, exact: !!hit };
  }
  function stopVoix() { try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) {} }
  function ficheTexte() {
    var a = app.querySelector('article.fiche'); if (!a) return [];
    var parts = [];
    a.querySelectorAll('h1, .nodiag, .field, .panel.limits, .demo, .idees, .violence, .method, .usages, .note-niv, .table-wrap').forEach(function (el) {
      if (el.closest('.ftools, .mysuivi, details') || (el.classList.contains('table-wrap') && el.closest('.demo'))) return;
      if (el.closest('.field, .panel.limits, .demo, .idees, .violence, .method, .usages, .nodiag') && el.closest('.field, .panel.limits, .demo, .idees, .violence, .method, .usages, .nodiag') !== el) return;
      if (el.closest('.refs') || (el.querySelector && el.querySelector('.refs'))) return;
      parts.push(el.innerText.replace(/\s+/g, ' ').trim());
    });
    return parts.join('. ').replace(/([.!?…])\s+/g, '$1\u0001').split('\u0001').filter(function (t) { return t.replace(/[.\s]/g, ''); });
  }
  function bindFicheTools(id) {
    var fv = document.getElementById('fav');
    if (fv) fv.onclick = function () { var f = P().favoris; if (f[id]) delete f[id]; else f[id] = today(); save(); render(); toast(f[id] ? 'Ajoutée à tes favoris' : 'Retirée de tes favoris'); };
    var go = document.getElementById('tts-go'); if (!go) return;
    var st = document.getElementById('tts-stop'), gs = document.getElementById('tts-genre'), vs = document.getElementById('tts-vit'), info = document.getElementById('tts-info');
    function reg() { P().reglages.voix = { genre: gs.value, vitesse: +vs.value }; save(); }
    gs.onchange = reg; vs.onchange = reg;
    st.onclick = function () { stopVoix(); st.hidden = true; go.hidden = false; info.textContent = ''; };
    go.onclick = function () {
      var ss = window.speechSynthesis, phr = ficheTexte(), i = 0, parti = false, garde = [];
      if (!phr.length) return;
      chargerVoix();
      var choix = voixFr(gs.value);
      info.textContent = choix.voix ? (choix.exact ? 'Voix : ' + choix.voix.name : 'Ton appareil n\'a pas de voix française « ' + gs.value + ' » : la voix disponible est ajustée (plus grave ou plus aiguë).') : 'Lecture avec la voix française par défaut de ton appareil.';
      go.hidden = true; st.hidden = false;
      function fin() { st.hidden = true; go.hidden = false; }
      function next() {
        if (go.hidden === false) return;
        if (i >= phr.length) { fin(); return; }
        var u = new SpeechSynthesisUtterance(phr[i++]); u.lang = 'fr-FR'; u.rate = +vs.value;
        if (choix.voix) u.voice = choix.voix;
        if (!choix.exact) u.pitch = gs.value === 'homme' ? 0.8 : 1.2;
        u.onstart = function () { parti = true; };
        u.onend = next;
        u.onerror = function (e) { if (e && (e.error === 'interrupted' || e.error === 'canceled')) return; if (choix.voix && !u._bis) { choix.voix = null; i--; next(); return; } fin(); aide(); };
        garde.push(u); if (garde.length > 4) garde.shift();
        try { ss.resume(); } catch (e) {}
        ss.speak(u);
      }
      function aide() {
        info.innerHTML = '<strong>Pas de son ?</strong> Vérifie : le volume <em>multimédia</em> de ton téléphone ; sur iPhone, que le bouton « silencieux » sur le côté est désactivé ; sur Android, Paramètres › Accessibilité › Synthèse vocale (moteur Google installé, langue français téléchargée). Ouvre aussi l\'appli dans Chrome ou Safari, pas depuis WhatsApp ou Facebook.';
      }
      if (ss.speaking || ss.pending) { ss.cancel(); setTimeout(next, 250); } else next();
      setTimeout(function () { if (!parti && go.hidden) aide(); }, 4000);
    };
  }
  var VOIX = [];
  function chargerVoix() { try { var v = window.speechSynthesis.getVoices(); if (v && v.length) VOIX = v; } catch (e) {} }
  if ('speechSynthesis' in window) { try { chargerVoix(); if (window.speechSynthesis.addEventListener) window.speechSynthesis.addEventListener('voiceschanged', chargerVoix); else window.speechSynthesis.onvoiceschanged = chargerVoix; } catch (e) {} }

  function vFavoris() {
    var f = P().favoris, ids = Object.keys(f).filter(function (k) { return FBY[k]; });
    var html = '<header class="stack"><div class="eyebrow">Réviser</div><h1>Mes favoris</h1><p class="lead">Les fiches marquées d\'une étoile. Pour en ajouter, ouvre une fiche et appuie sur « Ajouter aux favoris ».</p></header>';
    if (!ids.length) return html + '<p class="panel">Aucun favori pour l\'instant. <a href="#fiches">Parcourir les fiches</a></p>';
    return html + '<div class="grid">' + ids.map(function (k) { var x = FBY[k]; return '<a class="card" href="#fiche-' + k + '"><span class="num">Séance ' + x.seance + '</span><h3>★ ' + esc(x.titre) + '</h3><p>' + esc(x.definition.split('. ')[0]) + '.</p></a>'; }).join('') + '</div>';
  }

  function vErreurs() {
    var p = P(), blocs = [];
    function bloc(t, lis, note) { if (lis.length) blocs.push('<section class="panel stack"><h2>' + esc(t) + ' (' + lis.length + ')</h2>' + (note ? '<p class="small muted">' + note + '</p>' : '') + '<ul class="row-list err">' + lis.join('') + '</ul></section>'); }
    function lien(fid) { return fid && FBY[fid] ? ' <a href="#fiche-' + fid + '">Revoir la fiche « ' + esc(FBY[fid].titre) + ' »</a>' : ''; }
    var sit = EX.items.filter(function (x) { var e = p.exos[x.fiche]; return e && (e.ok === false || e.preuve === false || e.autres === false || e.conclure === false); });
    bloc('Situations à refaire', sit.map(function (x) {
      var e = p.exos[x.fiche], f = FBY[x.fiche], quoi = [];
      if (e.ok === false) quoi.push('l\'analyse de la situation'); if (e.preuve === false) quoi.push('la question sur la preuve'); if (e.autres === false) quoi.push('les autres explications'); if (e.conclure === false) quoi.push('la conclusion');
      return '<li><div><b>' + esc(f ? f.titre : x.fiche) + '</b> · raté : ' + quoi.join(', ') + '</div><div class="small"><a href="#exercices-' + (f ? f.seance : '') + '">Refaire les exercices de la séance ' + (f ? f.seance : '') + '</a>' + lien(x.fiche) + '</div></li>';
    }), 'Quand tu réussis un exercice, il disparaît de cette liste.');
    var ca = EX.items.filter(function (x) { var c = p.cartes[x.fiche]; return c && c.niveau === 1; });
    bloc('Cartes mémoire difficiles', ca.map(function (x) { return '<li><div><b>' + esc(x.carte.recto) + '</b></div><div class="small">Réponse : ' + esc(x.carte.verso) + lien(x.fiche) + '</div></li>'; }));
    var qs = Object.keys(p.questions).filter(function (k) { return p.questions[k] === 'revoir' && k.indexOf('|') > 0; });
    bloc('Questions de révision à revoir', qs.map(function (k) { var a = k.split('|'), x = EXBY[a[0]], q = x && x.questions && x.questions[+a[1]]; return '<li><div><b>' + esc(q ? q.q || q[0] || '' : (FBY[a[0]] ? FBY[a[0]].titre : k)) + '</b></div><div class="small">' + (q ? 'Réponse : ' + esc(q.r || q[1] || '') : '') + lien(a[0]) + '</div></li>'; }));
    var di = Object.keys(p.discours).filter(function (k) { return p.discours[k] === false; });
    bloc('Phrases mal classées', di.map(function (k) { var d = EX.discours[+k.split('|')[1]]; if (!d) return ''; return '<li><div><b>' + esc(d.phrase) + '</b></div><div class="small">Bonne réponse : ' + esc(d.choix[d.bonne]) + '. ' + esc(d.explication) + ' <a href="#discours-' + d.seance + '">Refaire</a></div></li>'; }).filter(Boolean));
    var rp = (EX.repondre || []).filter(function (x) { return p.repondre[x.id] === false; });
    bloc('Dialogues à refaire', rp.map(function (x) { var c = x.choix[x.bonne]; return '<li><div><b>' + esc(x.contexte) + '</b> ' + esc(x.replique) + '</div><div class="small">Meilleure réplique : ' + esc(Array.isArray(c) ? c[0] : c) + ' <a href="#repondre">Refaire</a>' + lien(x.fiche) + '</div></li>'; }));
    var my = (EX.mythes || []).filter(function (x) { return p.mythes[x.id] === false; });
    bloc('Mythe ou réalité ?', my.map(function (x) { return '<li><div><b>' + esc(x.affirmation) + '</b></div><div class="small">' + esc(x.explication) + lien(x.fiche) + '</div></li>'; }));
    var ch = (EX.chercheurs || []).filter(function (x) { return p.chercheurs[x.id] === false; });
    bloc('Chercheurs à retenir', ch.map(function (x) { return '<li><div><b>' + esc(x.chercheur) + ' (' + esc(x.annee) + ')</b> : ' + esc(x.experience) + '</div><div class="small">' + esc(x.montre) + lien(x.fiche) + '</div></li>'; }));
    var ek = Object.keys(p.examens).filter(function (k) { return (p.examens[k].erreurs || []).length; }).sort(function (a, b) { return parseInt(b, 36) - parseInt(a, 36); })[0];
    if (ek) { var ex = p.examens[ek]; bloc('Dernier examen blanc (' + ex.date + ', ' + ex.note + ' / 20)', ex.erreurs.map(function (e) { return '<li><div><b>' + esc(e.q) + '</b></div><div class="small">Réponse attendue : ' + esc(e.r) + lien(e.fiche) + '</div></li>'; })); }
    var html = '<header class="stack"><div class="eyebrow">Réviser</div><h1>Mes erreurs</h1><p class="lead">Tout ce que tu as raté, au même endroit, avec la bonne réponse. Se tromper fait partie de l\'apprentissage : ce qu\'on corrige, on le retient mieux.</p></header>';
    return html + (blocs.length ? blocs.join('') : '<p class="panel">Aucune erreur enregistrée pour l\'instant. Fais des exercices, des cartes ou un examen blanc : ce que tu rates apparaîtra ici.</p>');
  }

  function examCurve() {
    var ex = P().examens, ks = Object.keys(ex).sort(function (a, b) { return parseInt(a, 36) - parseInt(b, 36); }).slice(-20);
    if (ks.length < 2) return '<p class="small muted">Passe au moins deux examens blancs pour voir la courbe de tes notes.</p>';
    var W = 400, H = 200, L = 30, Rr = 14, T = 14, B = 30, n = ks.length;
    function x(i) { return L + (W - L - Rr) * (n === 1 ? 0.5 : i / (n - 1)); }
    function y(v) { return T + (H - T - B) * (1 - v / 20); }
    var g = [0, 5, 10, 15, 20].map(function (v) { return '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="gr"/><text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end" class="ax">' + v + '</text>'; }).join('');
    var pts = ks.map(function (k, i) { return [x(i), y(ex[k].note), ex[k]]; });
    var path = '<polyline class="ln" points="' + pts.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' ') + '"/>';
    var dots = pts.map(function (q, i) { return '<g class="pt" tabindex="0" aria-label="Examen ' + (i + 1) + ', ' + esc(q[2].date) + ' : ' + q[2].note + ' sur 20"><circle class="hit" cx="' + q[0] + '" cy="' + q[1] + '" r="14"/><circle class="dot" cx="' + q[0] + '" cy="' + q[1] + '" r="5"/><title>' + esc(q[2].date) + ' : ' + q[2].note + ' / 20 (modules ' + q[2].modules.join(', ') + ')</title></g>'; }).join('');
    var xl = '<text x="' + x(0) + '" y="' + (H - 8) + '" class="ax">' + esc(pts[0][2].date) + '</text><text x="' + x(n - 1) + '" y="' + (H - 8) + '" text-anchor="end" class="ax">' + esc(pts[n - 1][2].date) + '</text>';
    return '<figure class="curve"><figcaption><b>Mes notes aux examens blancs</b> <span class="small muted">(sur 20, du plus ancien au plus récent)</span></figcaption><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Courbe des notes aux examens blancs">' + g + path + dots + xl + '</svg>' +
      '<details class="small"><summary>Voir les notes en tableau</summary><div class="table-wrap"><table><thead><tr><th>Date</th><th>Note</th><th>Modules</th></tr></thead><tbody>' + pts.slice().reverse().map(function (q) { return '<tr><td>' + esc(q[2].date) + '</td><td>' + q[2].note + ' / 20</td><td>' + q[2].modules.join(', ') + '</td></tr>'; }).join('') + '</tbody></table></div></details></figure>';
  }
  /* ---------- Bloc 7 : glossaire, examen blanc ---------- */
  function normTxt(t) { return (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function glossFor(f) {
    if (!EX.glossaire) return [];
    var txt = normTxt([f.definition, f.vecu, f.reconnaitre, f.exemple, f.ecoute, f.enquete, f.parade, f.violence, f.conclure].concat((f.idees || []).map(function (x) { return x.join(' '); })).join(' '));
    return EX.glossaire.filter(function (g) { var k = normTxt(g.terme.split(' (')[0]); return g.fiche !== f.id && k.length > 2 && new RegExp('(^|[^a-z])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z]|$)').test(txt); });
  }
  function vGlossaire() {
    var L = (EX.glossaire || []).slice().sort(function (a, b) { return normTxt(a.terme) < normTxt(b.terme) ? -1 : 1; });
    return '<header class="stack"><div class="eyebrow">Réviser</div><h1>Glossaire</h1><p class="lead">Les mots difficiles des fiches, expliqués simplement. Tape un mot pour filtrer, ou ouvre la fiche liée pour aller plus loin.</p></header>' +
      '<label class="lbl" for="gq">Chercher un mot</label><input id="gq" type="search" class="input" placeholder="Par exemple : dissociation" autocomplete="off">' +
      '<dl class="gloss" id="gl">' + L.map(function (g) { return '<div class="panel" data-g="' + esc(normTxt(g.terme + ' ' + g.definition)) + '"><dt>' + esc(g.terme) + '</dt><dd>' + esc(g.definition) + (g.fiche && FBY[g.fiche] ? ' <a href="#fiche-' + g.fiche + '">Voir la fiche « ' + esc(FBY[g.fiche].titre) + ' »</a>' : '') + '</dd></div>'; }).join('') + '</dl><p class="small muted" id="gnone" hidden>Aucun mot trouvé.</p>';
  }
  function bindGlossaire() {
    var q = document.getElementById('gq'); if (!q) return;
    q.oninput = function () { var v = normTxt(q.value.trim()), n = 0; app.querySelectorAll('[data-g]').forEach(function (el) { var ok = !v || el.getAttribute('data-g').indexOf(v) >= 0; el.hidden = !ok; if (ok) n++; }); document.getElementById('gnone').hidden = n > 0; };
  }
  var exam = null;
  function examPool(mods) {
    var pool = [];
    EX.items.forEach(function (x) { var se = sea(FBY[x.fiche] ? FBY[x.fiche].seance : 0); if (se && mods.indexOf(se.module) >= 0 && x.situation && x.situation.choix) pool.push({ m: se.module, q: x.situation.texte, ask: 'Que se passe-t-il ici ?', choix: x.situation.choix, bonne: x.situation.bonne, expl: x.situation.explication, fiche: x.fiche }); });
    (EX.discours || []).forEach(function (d) { var se = sea(d.seance); if (se && mods.indexOf(se.module) >= 0) pool.push({ m: se.module, q: d.phrase, ask: 'Comment classer cette phrase ?', choix: d.choix, bonne: d.bonne, expl: d.explication }); });
    return pool;
  }
  function examMods() { var m = {}; EX.items.forEach(function (x) { var f = FBY[x.fiche], se = f && sea(f.seance); if (se) m[se.module] = 1; }); return Object.keys(m).map(Number).sort(function (a, b) { return a - b; }); }
  function vExamen() {
    var p = P(), hist = Object.keys(p.examens).sort().reverse().slice(0, 5).map(function (k) { return p.examens[k]; });
    var html = '<header class="stack"><div class="eyebrow">Réviser</div><h1>' + (exam && exam.final ? 'Examen final' : 'Examen blanc') + '</h1><p class="lead">' + (exam ? exam.qs.length : 20) + ' questions tirées au hasard parmi les situations et les phrases des modules choisis. Réponds à tout, puis découvre ta note sur 20 et la correction.</p></header>';
    if (!exam) {
      html += '<section class="panel stack"><h2>Choisir les modules</h2><div class="checks">' + examMods().map(function (n) { var m = D.modules.filter(function (x) { return x.num === n; })[0]; return '<label><input type="checkbox" data-em="' + n + '"' + (!examPre || examPre.indexOf(n) >= 0 ? ' checked' : '') + '> Module ' + n + (m ? ' · ' + esc(m.titre) : '') + '</label>'; }).join('') + '</div><div class="actions"><button class="btn" type="button" id="ex-go">Commencer l\'examen</button></div><p class="small muted" id="ex-msg" aria-live="polite"></p></section>';
      if (hist.length) html += '<section class="panel stack"><h2>Mes derniers examens</h2><ul class="row-list">' + hist.map(function (h) { return '<li><div><b>' + h.note + ' / 20</b> · ' + esc(h.date) + (h.final ? ' · examen final' : '') + '</div><span class="small muted">Modules ' + h.modules.join(', ') + '</span></li>'; }).join('') + '</ul></section>';
      return html;
    }
    html += '<form id="ex-form" class="stack">' + exam.qs.map(function (q, i) {
      var a = exam.rep[i], done = exam.fini;
      return '<fieldset class="panel stack exq' + (done ? (a === q.bonne ? ' ok' : ' ko') : '') + '"><legend class="eyebrow">Question ' + (i + 1) + ' / ' + exam.qs.length + ' · module ' + q.m + '</legend><p>' + esc(q.q) + '</p><p><b>' + esc(q.ask) + '</b></p>' +
        q.ordre.map(function (k) { return '<label class="opt' + (done && k === q.bonne ? ' right' : done && k === a ? ' wrong' : '') + '"><input type="radio" name="q' + i + '" value="' + k + '"' + (a === k ? ' checked' : '') + (done ? ' disabled' : '') + '> ' + esc(q.choix[k]) + '</label>'; }).join('') +
        (done ? '<div class="fb ' + (a === q.bonne ? 'ok' : 'ko') + '">' + (a === q.bonne ? 'Exact. ' : 'Réponse attendue : ' + esc(q.choix[q.bonne]) + '. ') + esc(q.expl || '') + (q.fiche && FBY[q.fiche] ? ' <a href="#fiche-' + q.fiche + '">Revoir la fiche</a>' : '') + '</div>' : '') + '</fieldset>';
    }).join('') + '</form>';
    if (exam.fini) html = html.replace('</header>', '</header><section class="panel tint stack" id="ex-note"><h2>Ta note : ' + exam.note + ' / 20</h2><p>' + (exam.note >= 16 ? 'Très bon résultat.' : exam.note >= 10 ? 'Bonne base : revois les fiches des questions ratées.' : 'Revois les fiches liées aux questions ratées, puis recommence.') + ' La correction est sous chaque question.</p><div class="actions"><button class="btn" type="button" id="ex-new">Nouvel examen</button><a class="btn ghost" href="#revision">Retour à la révision</a></div></section>');
    else html += '<div class="actions"><button class="btn" type="button" id="ex-end">Terminer et voir ma note</button><button class="btn ghost" type="button" id="ex-quit">Abandonner</button></div><p class="small muted" id="ex-msg" aria-live="polite"></p>';
    return html;
  }
  function bindExamen() {
    var g = document.getElementById('ex-go');
    if (g) g.onclick = function () {
      var mods = []; app.querySelectorAll('[data-em]').forEach(function (c) { if (c.checked) mods.push(+c.getAttribute('data-em')); });
      var pool = examPool(mods); if (pool.length < 5) { document.getElementById('ex-msg').textContent = 'Choisis au moins un module.'; return; }
      var qs = shuffle(pool).slice(0, 20).map(function (q) { q.ordre = shuffle(q.choix.map(function (c, k) { return k; })); return q; });
      exam = { qs: qs, rep: {}, mods: mods, fini: false }; examPre = null; render(); window.scrollTo(0, 0);
    };
    app.querySelectorAll('#ex-form input[type=radio]').forEach(function (el) { el.onchange = function () { exam.rep[+el.name.slice(1)] = +el.value; }; });
    var e = document.getElementById('ex-end');
    if (e) e.onclick = function () {
      var miss = exam.qs.filter(function (q, i) { return exam.rep[i] == null; }).length;
      if (miss) { document.getElementById('ex-msg').textContent = 'Il reste ' + miss + ' question' + (miss > 1 ? 's' : '') + ' sans réponse.'; return; }
      var ok = exam.qs.filter(function (q, i) { return exam.rep[i] === q.bonne; }).length;
      exam.fini = true; exam.note = Math.round(ok * 20 / exam.qs.length * 2) / 2;
      P().examens[Date.now().toString(36)] = { date: new Date().toLocaleDateString('fr-FR'), note: exam.note, modules: exam.mods, final: !!exam.final, erreurs: exam.qs.filter(function (q, i) { return exam.rep[i] !== q.bonne; }).map(function (q) { return { q: q.q, r: q.choix[q.bonne], fiche: q.fiche || null }; }) }; save();
      render(); window.scrollTo(0, 0);
    };
    var q = document.getElementById('ex-quit'); if (q) q.onclick = function () { exam = null; render(); };
    var n = document.getElementById('ex-new'); if (n) n.onclick = function () { exam = null; render(); window.scrollTo(0, 0); };
  }
  function vRepondre() {
    var p = P(), all = EX.repondre || [];
    var html = '<header class="stack"><div class="eyebrow">' + modsLabel(modsOf(EX.repondre || [])) + '</div><h1>S\'entraîner à répondre</h1><p class="lead">Quelqu\'un fait pression sur toi, te provoque en entretien, négocie avec toi, ou a besoin d\'être écouté. Choisis la réplique la plus juste : sans céder, sans attaquer, sans mentir. Ces dialogues servent à te défendre et à rester honnête, jamais à manipuler.</p><p class="small">Les outils utilisés sont dans la <a href="#fiche-boite-a-outils-de-defense">boîte à outils de défense</a> (module 4) et dans les fiches du module 5, par exemple <a href="#fiche-desescalade-verbale">la désescalade verbale</a>.</p></header>';
    html += '<ol class="row-list disc">' + all.map(function (x, i) {
      var prev = p.repondre[x.id], order = shuffle(x.choix.map(function (c, j) { return j; }));
      return '<li class="panel stack" data-rp="' + x.id + '"><div class="actions" style="justify-content:space-between"><span class="eyebrow">Dialogue ' + (i + 1) + ' sur ' + all.length + ' · séance ' + x.seance + '</span>' + (prev != null ? '<span class="pill ' + (prev ? 'ok' : 'redo') + '">' + (prev ? 'Déjà réussi' : 'À retravailler') + '</span>' : '') + '</div><p class="small muted">' + esc(x.contexte) + '</p><blockquote>' + esc(x.replique) + '</blockquote><p><b>Que réponds-tu ?</b></p>' +
        '<div class="choices" role="group" aria-label="Répliques possibles">' + order.map(function (j) { return '<button type="button" data-rc="' + j + '">' + esc(x.choix[j][0]) + '</button>'; }).join('') + '</div><div class="fb" hidden></div></li>';
    }).join('') + '</ol>';
    return html;
  }
  function bindRepondre() {
    app.querySelectorAll('[data-rp]').forEach(function (li) {
      var x = EX.repondre.filter(function (r) { return r.id === li.getAttribute('data-rp'); })[0];
      li.querySelectorAll('[data-rc]').forEach(function (b) {
        b.onclick = function () {
          var j = +b.getAttribute('data-rc'), ok = j === x.bonne;
          li.querySelectorAll('[data-rc]').forEach(function (o) { o.disabled = true; var k = +o.getAttribute('data-rc'); if (k === x.bonne) o.className = 'right'; else if (k === j) o.className = 'wrong'; });
          var fb = li.querySelector('.fb'); fb.hidden = false; fb.className = 'fb ' + (ok ? 'ok' : 'ko');
          fb.innerHTML = '<b>' + (ok ? 'Bien joué.' : 'Pas la meilleure.') + '</b> ' + (ok ? '' : esc(x.choix[j][1]) + ' ') + esc(x.explication) + ' <span class="pill">' + esc(x.outil) + '</span> <a href="#fiche-' + x.fiche + '">Voir la fiche</a>';
          P().repondre[x.id] = ok; save();
        };
      });
    });
  }
  function vMythes() {
    var p = P(), all = EX.mythes || [], done = all.filter(function (m) { return p.mythes[m.id] != null; }), ok = done.filter(function (m) { return p.mythes[m.id]; }).length;
    var html = '<header class="stack"><div class="eyebrow">Module 3</div><h1>Mythe ou réalité ?</h1><p class="lead">Ce que l\'on entend sur le langage du corps et le mensonge, confronté à la recherche. Pour chaque phrase, décide si c\'est une réalité ou un mythe.</p>' + (done.length ? '<p class="small"><b>' + ok + ' / ' + done.length + '</b> bonnes réponses pour l\'instant.</p>' : '') + '</header>';
    html += '<ol class="row-list disc">' + all.map(function (m, i) {
      var prev = p.mythes[m.id];
      return '<li class="panel stack" data-my="' + m.id + '"><div class="actions" style="justify-content:space-between"><span class="eyebrow">Affirmation ' + (i + 1) + ' sur ' + all.length + '</span>' + (prev != null ? '<span class="pill ' + (prev ? 'ok' : 'redo') + '">' + (prev ? 'Déjà juste' : 'À retravailler') + '</span>' : '') + '</div><blockquote>' + esc(m.affirmation) + '</blockquote>' +
        '<div class="choices two" role="group" aria-label="Ta réponse"><button type="button" data-mv="1">Réalité</button><button type="button" data-mv="0">Mythe</button></div><div class="fb" hidden></div></li>';
    }).join('') + '</ol>';
    html += '<div class="actions"><button class="btn ghost" type="button" id="my-reset">Effacer mes réponses et recommencer</button></div>';
    html += '<p class="small">À relire : <a href="#fiche-signe-unique">le signe unique</a> · <a href="#fiche-detecteur-de-mensonge-humain">le détecteur de mensonge humain</a> · <a href="#fiche-grille-d-observation">la grille d\'observation</a></p>';
    return html;
  }
  function bindMythes() {
    app.querySelectorAll('[data-my]').forEach(function (li) {
      var m = EX.mythes.filter(function (x) { return x.id === li.getAttribute('data-my'); })[0];
      li.querySelectorAll('[data-mv]').forEach(function (b) {
        b.onclick = function () {
          var v = b.getAttribute('data-mv') === '1', ok = v === m.vrai;
          li.querySelectorAll('[data-mv]').forEach(function (o) { o.disabled = true; if ((o.getAttribute('data-mv') === '1') === m.vrai) o.className = 'right'; else if (o === b) o.className = 'wrong'; });
          var fb = li.querySelector('.fb'); fb.hidden = false; fb.className = 'fb ' + (ok ? 'ok' : 'ko');
          fb.innerHTML = '<b>' + (ok ? 'Exact.' : 'Pas tout à fait.') + '</b> ' + esc(m.explication) + (FBY[m.fiche] ? ' <a href="#fiche-' + m.fiche + '">Voir la fiche « ' + esc(FBY[m.fiche].titre) + ' »</a>' : '');
          P().mythes[m.id] = ok; save();
        };
      });
    });
    var r = document.getElementById('my-reset'); if (r) r.onclick = function () { P().mythes = {}; save(); render(); toast('Réponses effacées'); };
  }
  function vChercheurs() {
    var p = P(), all = EX.chercheurs, names = all.map(function (c) { return c.chercheur; });
    var html = '<header class="stack"><div class="eyebrow">' + modsLabel(modsOf(EX.chercheurs)) + '</div><h1>Chercheurs et expériences</h1><p class="lead">Lis l\'expérience, retrouve qui l\'a menée, puis découvre ce qu\'elle montre. Les dates et les noms viennent des fiches, vérifiés sur des sources fiables.</p></header>';
    html += '<ol class="row-list disc">' + all.map(function (c, i) {
      var others = shuffle(names.filter(function (nm) { return nm !== c.chercheur; })).slice(0, 3), opts = shuffle(others.concat([c.chercheur])), prev = p.chercheurs[c.id];
      return '<li class="panel stack" data-ch="' + c.id + '"><div class="actions" style="justify-content:space-between"><span class="eyebrow">Expérience ' + (i + 1) + ' sur ' + all.length + ' · ' + esc(c.annee) + '</span>' + (prev != null ? '<span class="pill ' + (prev ? 'ok' : 'redo') + '">' + (prev ? 'Déjà retrouvé' : 'À retravailler') + '</span>' : '') + '</div><p><b>' + esc(c.experience) + '</b></p><p class="small muted">Qui a mené cette expérience ?</p>' +
        '<div class="choices two" role="group" aria-label="Chercheurs possibles">' + opts.map(function (o) { return '<button type="button" data-cn="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div><div class="fb" hidden></div></li>';
    }).join('') + '</ol>';
    return html;
  }
  function bindChercheurs() {
    app.querySelectorAll('[data-ch]').forEach(function (li) {
      var c = EX.chercheurs.filter(function (x) { return x.id === li.getAttribute('data-ch'); })[0];
      li.querySelectorAll('[data-cn]').forEach(function (b) {
        b.onclick = function () {
          var ok = b.getAttribute('data-cn') === c.chercheur;
          li.querySelectorAll('[data-cn]').forEach(function (o) { o.disabled = true; if (o.getAttribute('data-cn') === c.chercheur) o.className = 'right'; else if (o === b) o.className = 'wrong'; });
          var fb = li.querySelector('.fb'); fb.hidden = false; fb.className = 'fb ' + (ok ? 'ok' : 'ko');
          fb.innerHTML = '<b>' + (ok ? 'Oui : ' : 'C\'était : ') + esc(c.chercheur) + ' (' + esc(c.annee) + ').</b> Ce qu\'elle montre : ' + esc(c.montre) + ' <a href="#fiche-' + c.fiche + '">Voir la fiche et ses limites</a>';
          P().chercheurs[c.id] = ok; save();
        };
      });
    });
  }

  /* ---------- Rendu ---------- */
  var ICON = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1z"/></svg>',
    mods: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>',
    rev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 5h10a3 3 0 0 1 3 3v11H8a3 3 0 0 1-3-3z"/><path d="M9 9h5M9 13h5"/></svg>',
    prog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 19V11M12 19V5M19 19v-6"/></svg>'
  };
  var SECTION = { accueil: 'accueil', modules: 'modules', module: 'modules', semaine: 'modules', seance: 'modules', atelier: 'modules', complementaires: 'modules', revision: 'revision', fiches: 'revision', fiche: 'revision', cartes: 'revision', exercices: 'revision', cas: 'revision', discours: 'revision', chercheurs: 'revision', mythes: 'revision', repondre: 'revision', glossaire: 'revision', examen: 'revision', erreurs: 'revision', favoris: 'revision', progression: 'progression' };
  function modOfRoute(r) { if (r.name === 'fiche') { var f = FBY[r.id]; return f ? sea(f.seance).module : 0; } if (['seance', 'exercices', 'cas', 'discours', 'cartes'].indexOf(r.name) >= 0 && r.n && sea(r.n)) return sea(r.n).module; return 0; }
  function shell(r, body) {
    var sec = SECTION[r.name] || '';
    function nav(h, label, ic) { return '<a href="#' + h + '"' + (sec === h ? ' aria-current="page"' : '') + '>' + (ic ? ICON[ic] : '') + '<span>' + label + '</span></a>'; }
    var primary = r.name === 'accueil';
    return '<header class="top"><div class="wrap"><a class="brand" href="#accueil" aria-label="Accueil"><svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#1f6170"/><circle cx="16" cy="16" r="8.5" fill="none" stroke="#d8b46a" stroke-width="2"/><circle cx="16" cy="16" r="3" fill="#f3e9d2"/></svg><span><small>Parcours de formation</small><b>Analyse comportementale</b></span></a>' +
      '<nav class="topnav" aria-label="Navigation principale">' + nav('accueil', 'Accueil') + nav('modules', 'Modules') + nav('revision', 'Révision') + nav('progression', 'Progression') + '<a href="#prudence"' + (r.name === 'prudence' ? ' aria-current="page"' : '') + '>Prudence</a></nav>' +
      '<a class="profile-chip" href="#profils" title="Changer de profil"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><span>' + esc(P().nom) + '</span></a></div></header>' +
      (primary ? '' : '<div class="context"><div class="wrap"><button class="back" type="button" id="back" aria-label="Retour à l\'écran précédent">← Retour</button><nav class="crumbs" aria-label="Fil d\'Ariane">' + crumbs(r) + '</nav></div></div>') +
      '<main class="wrap stack" id="main" tabindex="-1">' + body + '</main>' + ((modOfRoute(r) === 9 || r.id === 'proteger-un-enfant') ? '<button type="button" class="quit noprint" id="quit-vite" title="Ouvre un site de météo à la place de cette page">Quitter vite</button>' : '') +
      '<nav class="tabbar" aria-label="Navigation principale">' + nav('accueil', 'Accueil', 'home') + nav('modules', 'Modules', 'mods') + nav('revision', 'Révision', 'rev') + nav('progression', 'Progression', 'prog') + '</nav>';
  }
  var scrollMem = {};
  var lastHash = null;
  function render() {
    if (!D) return;
    var r = route(), body;
    stopVoix();
    switch (r.name) {
      case 'accueil': body = vAccueil(); break;
      case 'modules': body = vModules(); break;
      case 'module': body = vModule(r.n); break;
      case 'semaine': body = vSemaine(r.n); break;
      case 'seance': body = vSeance(r.n); break;
      case 'fiche': body = vFiche(r.id); break;
      case 'fiches': body = vFiches(); break;
      case 'revision': body = vRevision(); break;
      case 'progression': body = vProgression(); break;
      case 'atelier': body = vAtelier(r.n); break;
      case 'complementaires': body = vComplementaires(); break;
      case 'prudence': body = vPrudence(); break;
      case 'metier': body = vMetier(); break;
      case 'profils': body = vProfils(); break;
      case 'a-propos': body = vApropos(); break;
      case 'mentions': body = vMentions(); break;
      case 'cartes': body = vCartes(r.n); break;
      case 'exercices': body = vExercices(r.n); break;
      case 'cas': body = vCas(r.n); break;
      case 'discours': body = vDiscours(r.n); break;
      case 'chercheurs': body = vChercheurs(); break;
      case 'mythes': body = vMythes(); break;
      case 'repondre': body = vRepondre(); break;
      case 'glossaire': body = vGlossaire(); break;
      case 'examen': body = vExamen(); break;
      case 'erreurs': body = vErreurs(); break;
      case 'favoris': body = vFavoris(); break;
      case 'bilan': body = vBilan(); break;
      default: body = notFound();
    }
    app.innerHTML = shell(r, body);
    document.title = docTitle(r);
    bind(r);
    var h = location.hash || '#accueil';
    if (h !== lastHash) { window.scrollTo(0, scrollMem[h] || 0); lastHash = h; }
  }
  function docTitle(r) {
    var base = 'Analyse comportementale';
    if (r.name === 'seance') return 'Séance ' + r.n + ' · ' + base;
    if (r.name === 'module') return 'Module ' + r.n + ' · ' + base;
    if (r.name === 'fiche' && FBY[r.id]) return FBY[r.id].titre + ' · ' + base;
    if (r.name === 'cartes') return 'Cartes mémoire · ' + base;
    if (r.name === 'exercices') return 'Exercices, séance ' + r.n + ' · ' + base;
    if (r.name === 'cas') return 'Étude de cas, séance ' + r.n + ' · ' + base;
    if (r.name === 'discours') return 'Repérer dans un discours, séance ' + r.n + ' · ' + base;
    if (r.name === 'chercheurs') return 'Chercheurs et expériences · ' + base;
    if (r.name === 'mythes') return 'Mythe ou réalité ? · ' + base;
    if (r.name === 'repondre') return 'S\'entraîner à répondre · ' + base;
    if (r.name === 'glossaire') return 'Glossaire · ' + base;
    if (r.name === 'examen') return 'Examen blanc · ' + base;
    if (r.name === 'erreurs') return 'Mes erreurs · ' + base;
    if (r.name === 'favoris') return 'Mes favoris · ' + base;
    if (r.name === 'bilan') return 'Bilan de parcours · ' + base;
    return base;
  }

  /* ---------- Interactions ---------- */
  function bind(r) {
    var b = document.getElementById('back'); if (b) b.onclick = back;
    var cr = app.querySelector('.crumbs'); if (cr) cr.scrollLeft = cr.scrollWidth;
    app.querySelectorAll('[data-st]').forEach(function (el) { el.onclick = function () { var v = el.getAttribute('data-st'); if (v) P().seances[r.n] = v; else delete P().seances[r.n]; save(); render(); toast('État enregistré'); }; });
    app.querySelectorAll('[data-fst]').forEach(function (el) { el.onclick = function () { var v = el.getAttribute('data-fst'); if (v) P().fiches[r.id] = v; else delete P().fiches[r.id]; save(); render(); toast('Suivi enregistré'); }; });
    var ta = document.getElementById('notes');
    if (ta) { var tm, nk = ta.getAttribute('data-key'); ta.oninput = function () { clearTimeout(tm); tm = setTimeout(function () { P().notes[nk] = ta.value; save(); var sv = document.getElementById('saved'); if (sv) sv.textContent = 'Notes enregistrées sur cet appareil'; }, 400); }; }
    if (r.name === 'profils') bindProfils();
    if (r.name === 'cartes') bindCartes();
    if (r.name === 'exercices') bindExercices();
    if (r.name === 'cas') bindCas(r.n);
    if (r.name === 'discours') bindDiscours();
    if (r.name === 'chercheurs') bindChercheurs();
    if (r.name === 'mythes') bindMythes();
    if (r.name === 'repondre') bindRepondre();
    if (r.name === 'glossaire') bindGlossaire();
    if (r.name === 'examen') bindExamen();
    if (r.name === 'fiche') bindFicheTools(r.id);
    app.querySelectorAll('[data-share]').forEach(function (b) { b.onclick = doShare; });
    app.querySelectorAll('[data-theme-set]').forEach(function (b) { b.onclick = function () {
      var v = b.getAttribute('data-theme-set');
      try { localStorage.setItem(THEME_KEY, v); } catch (e) {}
      applyTheme();
      app.querySelectorAll('[data-theme-set]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    }; });
    app.querySelectorAll('[data-copy]').forEach(function (b) { b.onclick = doCopy; });
    app.querySelectorAll('[data-upd]').forEach(function (b) { b.onclick = checkUpdate; });
    var seen = false; try { seen = !!localStorage.getItem(AVIS_KEY) || (navigator.webdriver && !/avis=1/.test(location.search)); } catch (e) { seen = true; }
    if (!seen && !document.querySelector('.avis-bg')) {
      var w = document.createElement('div'); w.innerHTML = avisHtml(); var bg = w.firstChild; document.body.appendChild(bg);
      bg.querySelectorAll('[data-avis-ok]').forEach(function (x) { x.addEventListener('click', function () { try { localStorage.setItem(AVIS_KEY, new Date().toISOString()); } catch (e) {} bg.remove(); }); });
      var ok = bg.querySelector('button[data-avis-ok]'); if (ok) ok.focus();
    }
    app.querySelectorAll('[data-revexam]').forEach(function (b) { b.onclick = function () { exam = null; examPre = b.getAttribute('data-revexam').split(',').map(Number); go('examen'); }; });
    var fg = document.getElementById('final-go'); if (fg) fg.onclick = startFinal;
    var bp = document.getElementById('bilan-print'); if (bp) bp.onclick = function () { window.print(); };
    var mi = document.getElementById('modele-ins'), mt = document.getElementById('notes');
    if (mi && mt && r.name === 'fiche' && FBY[r.id] && FBY[r.id].modele) mi.onclick = function () { mt.value = (mt.value ? mt.value.replace(/\s+$/, '') + '\n\n' : '') + FBY[r.id].modele + '\n'; P().notes[mt.getAttribute('data-key')] = mt.value; save(); mt.focus(); toast('Modèle ajouté à tes notes'); };
    var tq = document.getElementById('tq');
    if (tq) tq.oninput = function () { var v = normTxt(tq.value.trim()); app.querySelectorAll('article.fiche .table-wrap tbody tr').forEach(function (tr) { tr.hidden = v && normTxt(tr.textContent).indexOf(v) < 0; }); };
    var qv = document.getElementById('quit-vite'); if (qv) qv.onclick = function () { try { sessionStorage.clear(); } catch (e) {} location.replace('https://meteofrance.com'); };
    var pr = document.getElementById('print-fiche'); if (pr) pr.onclick = function () { window.print(); };
    var pi = document.getElementById('prep-ins'), pt = document.getElementById('notes');
    if (pi && pt && FBY['preparation-entretien']) pi.onclick = function () { pt.value = (pt.value ? pt.value.replace(/\s+$/, '') + '\n\n' : '') + FBY['preparation-entretien'].modele_prep + '\n'; P().notes[pt.getAttribute('data-key')] = pt.value; save(); pt.focus(); toast('Modèle de préparation ajouté à tes notes'); };
    var gi = document.getElementById('grille-ins'), gt = document.getElementById('notes');
    if (gi && gt && FBY['grille-d-observation']) gi.onclick = function () { gt.value = (gt.value ? gt.value.replace(/\s+$/, '') + '\n\n' : '') + FBY['grille-d-observation'].modele_grille + '\n'; P().notes[gt.getAttribute('data-key')] = gt.value; save(); gt.focus(); toast('Grille vierge ajoutée à tes notes'); };
    if (document.getElementById('q')) bindSearch();
    if (r.name === 'atelier') bindAtelier(r.n);
  }
  function bindProfils() {
    var s = load();
    app.querySelectorAll('[data-use]').forEach(function (el) { el.onclick = function () { s.actif = el.getAttribute('data-use'); save(); render(); toast('Profil changé'); }; });
    app.querySelectorAll('[data-ren]').forEach(function (el) { el.onclick = function () { editBox(el.getAttribute('data-ren'), 'ren'); }; });
    app.querySelectorAll('[data-del]').forEach(function (el) { el.onclick = function () { editBox(el.getAttribute('data-del'), 'del'); }; });
    document.getElementById('pf-add').onsubmit = function (e) {
      e.preventDefault(); var v = document.getElementById('pf-name').value.trim(); if (!v) return;
      var id = 'p' + Date.now().toString(36); s.profils[id] = { nom: v, seances: {}, fiches: {}, notes: {}, derniere: null }; s.actif = id; save(); render(); toast('Profil « ' + v + ' » créé et activé');
    };
    var payload = function () { return JSON.stringify({ type: 'acpf-profil', schema: 1, exporte_le: new Date().toISOString().slice(0, 10), app: APP_VERSION, profil: P() }, null, 1); };
    document.getElementById('exp-text').value = payload();
    document.getElementById('exp').onclick = function () {
      try { var blob = new Blob([payload()], { type: 'application/json' }); var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'progression-' + P().nom.replace(/[^\w-]+/g, '_') + '.json'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); msg('Fichier préparé. S\'il ne se télécharge pas, utilise « Copier ou coller le texte de sauvegarde ».'); }
      catch (e) { msg('Le téléchargement n\'est pas possible ici : utilise « Copier ou coller le texte de sauvegarde ».'); }
    };
    document.getElementById('exp-copy').onclick = function () { var t = document.getElementById('exp-text'); t.value = payload(); if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(function () { msg('Texte copié'); }, function () { t.select(); msg('Sélectionne le texte et copie-le'); }); else { t.select(); msg('Sélectionne le texte et copie-le'); } };
    document.getElementById('imp-text').onclick = function () { doImport(document.getElementById('exp-text').value); };
    document.getElementById('imp-file').onchange = function (e) { var f = e.target.files[0]; if (!f) return; var rd = new FileReader(); rd.onload = function () { doImport(String(rd.result)); }; rd.readAsText(f); };
  }
  function msg(t) { var m = document.getElementById('imp-msg'); if (m) m.textContent = t; }
  function doImport(txt) {
    var o; try { o = JSON.parse(txt); } catch (e) { msg('Ce texte n\'est pas une sauvegarde valide.'); return; }
    if (!o || o.type !== 'acpf-profil' || !o.profil) { msg('Ce fichier n\'est pas une sauvegarde de cette application.'); return; }
    var s = load(), pr = o.profil, id = 'p' + Date.now().toString(36);
    s.profils[id] = ensure({ nom: (pr.nom || 'Profil importé') + ' (importé)', seances: pr.seances || {}, fiches: pr.fiches || {}, notes: pr.notes || {}, cartes: pr.cartes, exos: pr.exos, questions: pr.questions, cas: pr.cas, grilles: pr.grilles, discours: pr.discours, chercheurs: pr.chercheurs, mythes: pr.mythes, reglages: pr.reglages, repondre: pr.repondre, examens: pr.examens, favoris: pr.favoris, derniere: pr.derniere || null });
    s.actif = id; save(); render(); toast('Profil importé et activé');
  }
  function editBox(id, kind) {
    var s = load(), box = document.getElementById('pf-edit'), pr = s.profils[id];
    if (kind === 'ren') {
      box.innerHTML = '<form class="actions" id="ren-f"><label class="lbl" for="ren-i" style="width:100%">Nouveau nom pour « ' + esc(pr.nom) + ' »</label><input type="text" id="ren-i" maxlength="40" value="' + esc(pr.nom) + '" style="flex:1;min-width:12rem"><button class="btn" type="submit">Enregistrer</button><button class="btn ghost" type="button" id="ren-x">Annuler</button></form>';
      document.getElementById('ren-f').onsubmit = function (e) { e.preventDefault(); var v = document.getElementById('ren-i').value.trim(); if (v) { pr.nom = v; save(); render(); toast('Profil renommé'); } };
      document.getElementById('ren-x').onclick = function () { box.innerHTML = ''; };
      document.getElementById('ren-i').focus();
    } else {
      box.innerHTML = '<div class="panel stack" style="border-color:var(--coral)"><p><b>Supprimer « ' + esc(pr.nom) + ' » ?</b> Ses notes et sa progression seront effacées de cet appareil. Pense à l\'exporter avant si tu veux les garder.</p><div class="actions"><button class="btn danger" id="del-ok">Supprimer définitivement</button><button class="btn ghost" id="del-x">Annuler</button></div></div>';
      document.getElementById('del-ok').onclick = function () { delete s.profils[id]; if (s.actif === id) s.actif = Object.keys(s.profils)[0]; save(); render(); toast('Profil supprimé'); };
      document.getElementById('del-x').onclick = function () { box.innerHTML = ''; };
    }
  }

  window.addEventListener('hashchange', function () { track(); render(); var m = document.getElementById('main'); if (m) m.focus({ preventScroll: true }); });
  window.addEventListener('scroll', function () { scrollMem[location.hash || '#accueil'] = window.scrollY; }, { passive: true });

  /* ---------- Mises à jour (service worker, quand l'application est installée ou en ligne) ---------- */
  function updateBanner(reg) {
    if (document.getElementById('upd')) return;
    var d = document.createElement('div'); d.className = 'update'; d.id = 'upd'; d.setAttribute('role', 'status');
    d.innerHTML = '<p>Une nouvelle version du contenu est disponible. Tes notes et ta progression sont conservées.</p><button class="btn" type="button">Mettre à jour</button>';
    d.querySelector('button').onclick = function () { if (reg.waiting) reg.waiting.postMessage('skipWaiting'); };
    document.body.appendChild(d);
  }
  var swReg = null;
  function checkUpdate() {
    var st = document.getElementById('upd-state');
    var say = function (t) { if (st) st.textContent = t; };
    if (!swReg) { say('Vérification impossible ici. Ouvre l\'application depuis son adresse internet.'); return; }
    say('Vérification en cours…');
    swReg.update().then(function () {
      setTimeout(function () {
        if (swReg.waiting || swReg.installing) say('Nouvelle version trouvée : l\'application va se recharger toute seule.');
        else say('Tu as déjà la dernière version (' + APP_VERSION + ').');
      }, 1500);
    }).catch(function () { say('Pas de connexion : réessaie plus tard. Version installée : ' + APP_VERSION); });
  }
  function initSW() {
    if (!('serviceWorker' in navigator) || !/^(https:|http:\/\/localhost|http:\/\/127\.0\.0\.1)/.test(location.href)) return;
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      if (reg.waiting && navigator.serviceWorker.controller) updateBanner(reg);
      reg.addEventListener('updatefound', function () {
        var w = reg.installing; if (!w) return;
        w.addEventListener('statechange', function () { if (w.state === 'installed' && navigator.serviceWorker.controller) updateBanner(reg); });
      });
      swReg = reg;
      reg.update().catch(function () {});
      setInterval(function () { reg.update().catch(function () {}); }, 60 * 60 * 1000);
      document.addEventListener('visibilitychange', function () { if (!document.hidden) reg.update().catch(function () {}); });
    }).catch(function () { /* service worker indisponible (aperçu) : l'application fonctionne en ligne */ });
    var reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (!reloading) { reloading = true; location.reload(); } });
  }

  /* ---------- Démarrage ---------- */
  app.innerHTML = '<div class="wrap loading">Chargement du parcours…</div>';
  Promise.all(['data/parcours.json', 'data/fiches.json', 'data/exercices.json'].map(function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); })).then(function (res) {
    D = res[0]; FI = res[1].fiches; FI.forEach(function (f) { FBY[f.id] = f; });
    EX = res[2]; EX.items.forEach(function (x) { EXBY[x.fiche] = x; }); (EX.cas || []).forEach(function (c) { CAS[c.seance] = c; });
    track(); render();
  }).catch(function () {
    app.innerHTML = '<div class="wrap loading"><h1>Le parcours n\'a pas pu être chargé</h1><p>Vérifie ta connexion, puis recharge la page. Une fois installée, l\'application fonctionne aussi sans Internet.</p></div>';
  });
  initSW();
})();
