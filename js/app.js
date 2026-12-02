(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const STREAM = 'https://a7.asurahosting.com:9110/radio.mp3';
const API = 'https://a7.asurahosting.com/api/nowplaying_static/radyong_sira.json';
const ART = 'favicons/web-app-manifest-512x512.png', DJ = 'img/derp.png';
const text = (s, t) => { $(s).textContent = t; };
const img = (el, src, fb) => { el.onerror = () => { el.onerror = null; el.src = fb; }; if (el.getAttribute('src') !== src) el.src = src; };

/* ---- player ---- */
const audio = new Audio(); audio.preload = 'none';
let wanted = false, fails = 0;
const state = s => { document.body.dataset.state = s; $$('[data-play]').forEach(b => b.setAttribute('aria-pressed', s !== 'idle')); };
function play() { wanted = true; state('loading'); audio.src = STREAM + '?t=' + Date.now(); audio.play().catch(() => {}); }
function pause() { wanted = false; audio.pause(); audio.removeAttribute('src'); audio.load(); state('idle'); }
const toggle = () => (wanted ? pause() : play());
$$('[data-play]').forEach(b => b.addEventListener('click', toggle));
audio.addEventListener('playing', () => { fails = 0; state('playing'); });
audio.addEventListener('waiting', () => wanted && state('loading'));
audio.addEventListener('error', () => {
  if (!wanted) return;
  if (++fails <= 5) setTimeout(() => wanted && play(), 400 * 2 ** fails);
  else pause();
});
if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('play', play);
  navigator.mediaSession.setActionHandler('pause', pause);
}

const vol = $('#vol');
let v = 1;
try { v = parseFloat(localStorage.getItem('rs_vol')); if (isNaN(v)) v = 1; } catch (e) {}
audio.volume = v; vol.value = v * 100;
vol.addEventListener('input', () => {
  audio.volume = vol.value / 100;
  try { localStorage.setItem('rs_vol', audio.volume); } catch (e) {}
});

$('#share').addEventListener('click', async () => {
  const data = { title: 'Radyong Sira!', text: 'Listen to Radyong Sira!', url: location.origin + location.pathname };
  const label = $('#share span');
  try {
    if (navigator.share) await navigator.share(data);
    else { await navigator.clipboard.writeText(data.url); label.textContent = 'Link copied'; setTimeout(() => { label.textContent = 'Share'; }, 1800); }
  } catch (e) {}
});

/* ---- views (hash routing keeps the audio playing between pages) ---- */
const views = ['home', 'charts', 'schedule'], side = $('#side'), menu = $('#menu');
function setMenu(open) { side.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); }
function route() {
  const h = location.hash.slice(1), name = views.includes(h) ? h : 'home';
  views.forEach(n => $('#v-' + n).classList.toggle('on', n === name));
  $$('[data-view]').forEach(a => a.classList.toggle('active', a.dataset.view === name));
  const f = $('#v-' + name + ' iframe');
  if (f && !f.src) f.src = f.dataset.src;
  setMenu(false); scrollTo(0, 0);
}
addEventListener('hashchange', route); route();
menu.addEventListener('click', () => setMenu(!side.classList.contains('open')));
addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

/* ---- now playing ---- */
let lastArt = '', lastHist = '';
function row(s) {
  const li = document.createElement('li'), i = new Image(), d = document.createElement('div');
  const b = document.createElement('b'), sm = document.createElement('small');
  i.alt = ''; i.loading = 'lazy'; img(i, s.art || ART, ART);
  b.textContent = s.title; sm.textContent = s.artist;
  d.append(b, sm); li.append(i, d);
  return li;
}
function paint(d) {
  const n = d.now_playing.song, nx = d.playing_next && d.playing_next.song, live = !!(d.live && d.live.is_live);
  const art = n.art || ART, total = d.listeners.total;
  document.body.classList.toggle('live', live);
  text('#t', n.title); text('#ar', n.artist); text('#al', n.album || '');
  $('#al').hidden = !n.album;
  text('#bt', n.title); text('#bar-a', n.artist);
  text('#status', live ? 'Live: ' + d.live.streamer_name : 'AutoDJ');
  text('#listeners', total + (total === 1 ? ' listener' : ' listeners'));
  img($('#hero-img'), art, ART); img($('#bar-img'), art, ART);
  if (lastArt !== art) { lastArt = art; $('.hero-bg').style.backgroundImage = 'url(' + JSON.stringify(art) + ')'; }

  text('#dj-name', live ? d.live.streamer_name : 'AutoDJ');
  text('#dj-note', live ? 'is on the mic right now' : 'No DJ is live. The music keeps going.');
  img($('#dj-img'), live && d.live.art ? d.live.art : DJ, DJ);
  $('#next').hidden = live || !nx;
  if (nx && !live) { text('#nt', nx.title); text('#na', nx.artist); img($('#next-img'), nx.art || ART, ART); }

  const hist = (d.song_history || []).slice(0, 8).map(h => h.song);
  const key = hist.map(s => s.title + s.artist).join('|');
  if (key !== lastHist) { lastHist = key; $('#hist').replaceChildren(...hist.map(row)); }

  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: n.title, artist: n.artist, album: n.album || 'Radyong Sira!', artwork: [{ src: art }] });
  }
}
let misses = 0;
async function poll() {
  if (!document.hidden) {
    try {
      const r = await fetch(API, { cache: 'no-store', signal: AbortSignal.timeout(6000) });
      if (!r.ok) throw new Error(r.status);
      paint(await r.json()); misses = 0;
    } catch (e) { misses = Math.min(misses + 1, 4); }
  }
  setTimeout(poll, 5000 * (misses + 1));
}
poll();
addEventListener('load', () => { try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {} });
})();
