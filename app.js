const $ = (id) => document.getElementById(id);
const chapters = [
  [
    'Know when to stop',
    'Health red flags, allergies, skin problems and medications',
    'Skin that is infected, inflamed, sunburned or damaged needs time to heal. A clinician should advise on bleeding disorders, immune suppression, diabetes, allergies, pregnancy or medication concerns. Never advise anyone to stop prescribed medication. Avoid high-strength numbing creams; excessive topical anesthetic can cause serious toxicity.',
  ],
  [
    'Your gloves are not magic',
    'Cross-contamination and hygiene',
    'Bloodborne pathogens can travel through contaminated gloves, surfaces and equipment. Hand hygiene, fresh single-use gloves, sterile single-use needles, approved sharps containers and appropriate disinfectants are basic infection-control principles. Disinfectants must stay wet for their labeled contact time. Proper infection-control and sterilization training are essential.',
  ],
  [
    'Germs don’t give a shit',
    'Bloodborne pathogens and training',
    'HIV, hepatitis B and hepatitis C can spread through blood exposure. Reusing needles or contaminated equipment is unsafe. A disposable cover is not a substitute for cleaning and disinfection. Seek formal bloodborne-pathogen training and discuss hepatitis B vaccination with a clinician.',
  ],
  [
    'Cheap ink. Expensive mistakes.',
    'Ink labels, contamination and recall checks',
    'Avoid unidentified, recalled, expired or damaged products. Keep original labels, brand, color and lot numbers. Even sealed ink may contain microbes. The FDA has not approved pigments for injection into skin. Check FDA alerts; do not assume a marketplace listing proves safety.',
  ],
  [
    'Keep your art, not their business',
    'Photo privacy and honest presentation',
    'Ask permission before photographing or sharing work. Remove faces, names and identifying details. Label fresh, healed, practice and digital mockup images honestly. Keep originals separately and avoid using unsecured apps for sensitive records.',
  ],
  [
    'No hero shit. Get help.',
    'Aftercare, blood exposure and emergencies',
    'Worsening redness, pain, pus, fever or red streaks need medical evaluation. Breathing difficulty, throat swelling or collapse warrant 911. After possible blood exposure seek urgent medical evaluation immediately; HIV PEP, if indicated, must start within 72 hours.',
  ],
  [
    'Fake skin. Real skill.',
    'Practice and artistic development',
    'Build a drawing portfolio, practice clean shapes and consistent lettering on synthetic skin, compare photographs of practice pieces and note what to improve. Focus on one skill at a time. Seek feedback and qualified instruction.',
  ],
];
function filterGuide() {
  let q = $('search').value.toLowerCase().trim();
  $('chapters').replaceChildren();
  for (const [title, sub, body] of chapters) {
    if (![title, sub, body].join(' ').toLowerCase().includes(q)) continue;
    let d = document.createElement('details'),
      s = document.createElement('summary'),
      p = document.createElement('p'),
      caption = document.createElement('small');
    s.textContent = title;
    caption.textContent = sub;
    p.textContent = body;
    d.append(s, caption, p);
    if (q) d.open = true;
    $('chapters').append(d);
  }
  if (!$('chapters').children.length) $('chapters').textContent = 'No matches. Try another word.';
}
filterGuide();
function go(id, workspace, focus = true) {
  if (id === 'studio') {
    setWorkspace(workspace || $('studio').dataset.mode);
  } else if (stream || starting) {
    stopCamera();
  }
  document.body.classList.toggle('on-deck', id === 'home');
  document.body.classList.toggle('on-emergency', id === 'help');
  for (const page of document.querySelectorAll('.page')) {
    page.hidden = page.id !== id;
  }
  visitRoom(id === 'studio' ? $('studio').dataset.mode : id);
  window.scrollTo(0, 0);
  if (focus) $(id === 'home' ? 'deckTitle' : id + 'Title').focus({ preventScroll: true });
}

function setWorkspace(workspace) {
  const section = $('studio');
  const live = workspace === 'live';
  if (!live && (stream || starting)) stopCamera();
  const changed = section.dataset.mode !== workspace;
  section.dataset.mode = workspace;
  section.classList.toggle('theme-live', live);
  section.classList.toggle('theme-overlay', !live);
  $('studioTitle').textContent = live ? 'Live Ink Preview' : 'Overlay Studio';
  $('liveWorkspace').setAttribute('aria-pressed', String(live));
  $('photoWorkspace').setAttribute('aria-pressed', String(!live));
  if (changed) {
    status(
      base
        ? 'Photo ready. Add or reposition a design.'
        : live
          ? 'Start the camera to see your design in real time.'
          : 'Import a photo to start your mockup.',
    );
  }
}
let state = { ink: [], practice: [] };
let storageOK = true;
try {
  let test = 'inkcheck_test';
  localStorage.setItem(test, '1');
  localStorage.removeItem(test);
  for (let k of Object.keys(state)) {
    let saved = JSON.parse(localStorage.getItem('inkcheck_cody_' + k) || '[]');
    if (Array.isArray(saved)) state[k] = saved;
  }
} catch (e) {
  storageOK = false;
  $('storageNote').textContent =
    'This browser blocks local storage for this file. Entries are temporary; export your logs before closing.';
}
function save(k) {
  if (storageOK)
    try {
      localStorage.setItem('inkcheck_cody_' + k, JSON.stringify(state[k]));
    } catch (e) {
      storageOK = false;
      $('storageNote').textContent = 'Storage unavailable. Export logs before closing.';
    }
  render(k);
}
function today() {
  let d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}
$('day').value = today();
$('inkForm').onsubmit = (e) => {
  e.preventDefault();
  state.ink.unshift({
    brand: $('brand').value.trim(),
    color: $('color').value.trim(),
    lot: $('lot').value.trim(),
    expiry: $('expiry').value,
    status: $('status').value,
  });
  save('ink');
  logReceipt('inkReceipt', 'Bottle logged.', 'vault', 'Look at you, keeping your shelves in order. Disgusting.');
  e.target.reset();
};
$('practiceForm').onsubmit = (e) => {
  e.preventDefault();
  state.practice.unshift({
    design: $('design').value.trim(),
    date: $('day').value,
    minutes: Number($('minutes').value),
    notes: $('notes').value.trim(),
  });
  save('practice');
  logReceipt('practiceReceipt', 'Study logged.', 'practice', 'That wobbly line just paid for tomorrow’s steady one.');
  e.target.reset();
  $('day').value = today();
};
function render(k) {
  let list = $(k === 'ink' ? 'inkList' : 'practiceList');
  list.replaceChildren();
  if (k === 'ink') $('inkCount').textContent = state.ink.length;
  else
    $('practiceCount').textContent =
      state.practice.reduce((a, b) => a + Number(b.minutes || 0), 0) + ' min';
  if (!state[k].length) {
    let p = document.createElement('p');
    p.className = 'muted';
    p.textContent = k === 'ink' ? 'Empty shelves. Start with the label on your first bottle.' : 'A clean page. Give the next study somewhere to land.';
    list.append(p);
  }
  state[k].forEach((r, i) => {
    let entry = document.createElement('div');
    entry.className = 'entry';
    let content = document.createElement('div'),
      b = document.createElement('b'),
      p = document.createElement('div'),
      tag = document.createElement('div');
    b.textContent = k === 'ink' ? r.brand + ' / ' + r.color : r.design;
    p.className = 'muted';
    p.textContent =
      k === 'ink'
        ? 'Lot: ' + (r.lot || 'UNKNOWN') + ' · Exp: ' + (r.expiry || 'UNKNOWN')
        : r.date + ' · ' + r.minutes + ' min';
    tag.className = 'tag';
    tag.textContent =
      k === 'ink'
        ? r.status === 'Discarded'
          ? 'Discarded'
          : r.expiry && r.expiry < today()
            ? 'Expired — do not use'
            : !r.lot || !r.expiry
              ? 'Incomplete label — quarantine'
              : r.status
        : r.notes || 'Practice logged';
    if (k === 'ink' && tag.textContent !== 'Unverified') tag.classList.add('danger');
    content.append(b, p, tag);
    let actions = document.createElement('div');
    if (k === 'ink' && r.status !== 'Discarded') {
      let btn = document.createElement('button');
      btn.textContent = r.status === 'Quarantined' ? 'Discard' : 'Quarantine';
      btn.onclick = () => {
        r.status = r.status === 'Quarantined' ? 'Discarded' : 'Quarantined';
        save(k);
      };
      actions.append(btn);
    }
    let del = document.createElement('button');
    del.textContent = 'Delete';
    del.onclick = () => {
      if (confirm('Delete this entry?')) {
        state[k].splice(i, 1);
        save(k);
      }
    };
    actions.append(del);
    entry.append(content, actions);
    list.append(entry);
  });
}
render('ink');
render('practice');
function exportData(k) {
  let data = new Blob([JSON.stringify(state[k], null, 2)], { type: 'application/json' }),
    url = URL.createObjectURL(data),
    a = document.createElement('a');
  a.href = url;
  a.download = 'sinister-strokes-' + k + '-' + today() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const tips = [
  [
    'Design',
    'The squint test',
    'Shrink the drawing until it is thumbnail-sized. If the silhouette turns into mush, simplify it.',
  ],
  [
    'Design',
    'A mirror is a cheap asshole',
    'Flip artwork horizontally to expose uneven lettering and lopsided shapes.',
  ],
  [
    'Design',
    'Blank space is not wasted space',
    'Negative space separates shapes; fine details may lose clarity over time.',
  ],
  [
    'Design',
    'Black and white before the rainbow',
    'Two different colors can share nearly the same lightness. Compare them in the Color Lab.',
  ],
  [
    'Design',
    'The spelling tax',
    'Check every letter and date against the original written reference.',
  ],
  ['Design', 'Do not marry the first draft', 'Try three small compositions before polishing one.'],
  [
    'Existing work',
    'More black is not always the answer',
    'Try negative-space frames or a new focal point digitally. Actual cover-ups require qualified assessment.',
  ],
  [
    'Existing work',
    'Fresh is not final',
    'Fresh photos may look shiny or swollen; healed work shows how the design settled.',
  ],
  [
    'Existing work',
    'Photoshop is not skin',
    'Digital opacity cannot predict how real pigment and skin will behave.',
  ],
  [
    'Photos',
    'Stop murdering the evidence with filters',
    'Heavy contrast and color filters distort the real artwork. Keep an unedited original.',
  ],
  [
    'Photos',
    'Same angle, different day',
    'Use consistent framing, neutral lighting and a simple background for visual comparisons.',
  ],
  [
    'Supplies',
    'A label beats a sales pitch',
    'Avoid unknown, recalled or damaged products. Sealed inks may still be contaminated. Quarantine questionable bottles and check FDA alerts.',
  ],
  [
    'Supplies',
    'Cheap gear is not cheap twice',
    'Prioritize traceable supplies and quality synthetic practice materials rather than huge mystery kits.',
  ],
  [
    'Safety',
    'The clean-looking trap',
    'Pathogens do not announce themselves. Formal infection-control training matters.',
  ],
  [
    'Safety',
    'Do not play dermatologist',
    'Worsening redness, heat, pain, pus or fever needs medical evaluation. Breathing difficulty or throat swelling means 911.',
  ],
  [
    'Design',
    'The 10-foot test',
    'Look at your artwork from across the room. Can you tell what it is before you see the details? Make the focal point obvious.',
  ],
  [
    'Design',
    'Three versions beat one expensive obsession',
    'Make a simple, medium and detailed version of the same artwork. Compare them at the same size instead of polishing the first draft forever.',
  ],
  [
    'Existing work',
    'Try the silhouette before the detail',
    'In Overlay Studio, use a simple transparent shape or a rough sketch first. Compare how the addition balances the old composition before investing time in a finished drawing.',
  ],
  [
    'Existing work',
    'Take a breath and freeze the damn thing',
    'Live preview moves with the phone, not the body. Freeze a frame, compare a couple of design positions, and save separate mockups so you can review them without camera movement.',
  ],
  [
    'Existing work',
    'White paper is not part of the design',
    'Use Blend White Paper in the camera studio for black line drawings on a white background. Transparent PNGs are better for colored designs when you want the colors to remain visible.',
  ],
  [
    'Photos',
    'Save the before, not just the after',
    "Keep a permissioned, non-identifying original image and a separate edited mockup. It is much easier to compare alternatives when you haven't overwritten the starting point.",
  ],
  [
    'Photos',
    'Make your portfolio work for you',
    'Give related images a consistent artwork title and mark the stage. Use the gallery to find patterns in composition and visual clarity over time.',
  ],
  [
    'Supplies',
    'Buy fewer things, learn more from them',
    'For synthetic practice, keep notes about which materials behaved consistently. Change one variable at a time when comparing practice supplies.',
  ],
  [
    'Design',
    "Don't let symmetry bully you",
    'Flip your sketch to find accidental imbalances, then decide whether the asymmetry is intentional. Not every good composition needs to look like a Rorschach test.',
  ],
];
let tipCat = 'All';
function showTips() {
  let fs = $('tipFilters'),
    ls = $('tipList');
  fs.replaceChildren();
  ls.replaceChildren();
  for (let cat of ['All', ...new Set(tips.map((t) => t[0]))]) {
    let b = document.createElement('button');
    b.textContent = cat;
    b.classList.toggle('primary', cat === tipCat);
    b.setAttribute('aria-pressed', String(cat === tipCat));
    b.onclick = () => {
      tipCat = cat;
      showTips();
      [...fs.children].find((button) => button.textContent === cat)?.focus();
    };
    fs.append(b);
  }
  for (let [cat, title, body] of tips) {
    if (tipCat !== 'All' && cat !== tipCat) continue;
    let d = document.createElement('details'),
      h = document.createElement('summary'),
      p = document.createElement('p');
    d.className = 'tip-card';
    d.dataset.topic = cat.toLowerCase().replaceAll(' ', '-');
    h.textContent = title;
    p.textContent = body;
    d.append(h, p);
    ls.append(d);
  }
}
showTips();
function swatches() {
  let b = $('swatchView');
  b.replaceChildren();
  let vals = [];
  for (let id of ['swatchA', 'swatchB']) {
    let h = $(id).value;
    let rgb = h
      .slice(1)
      .match(/../g)
      .map((x) => parseInt(x, 16));
    vals.push(Math.round(0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]));
    let d = document.createElement('div');
    d.style.background = h;
    b.append(d);
  }
  for (let v of vals) {
    let d = document.createElement('div');
    d.style.background = 'rgb(' + v + ',' + v + ',' + v + ')';
    b.append(d);
  }
  $('valueNote').textContent =
    'Approximate grayscale values: ' +
    vals.join(' vs ') +
    ' / 255. Compare the lower row for visual separation.';
}
for (let id of ['swatchA', 'swatchB']) $(id).oninput = swatches;
swatches();
function care() {
  return $('careText').innerText;
}
async function copyCare() {
  try {
    await navigator.clipboard.writeText(care());
    $('copyStatus').textContent = 'Copied.';
  } catch (e) {
    let r = document.createRange();
    r.selectNodeContents($('careText'));
    let s = window.getSelection();
    s.removeAllRanges();
    s.addRange(r);
    $('copyStatus').textContent = 'Text selected. Use your device’s Copy command.';
  }
}
async function shareCare() {
  if (navigator.share)
    try {
      await navigator.share({ title: 'Tattoo aftercare', text: care() });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  copyCare();
}

const benchNotes = {
  home: [
    ['skeptical', 'Back to make more beautiful mistakes?'],
    ['amused', 'Make good shit. Leave the mediocre shit to somebody else.'],
    ['skeptical', 'If it looks like a blob across the room, congratulations on your extremely detailed blob.'],
    ['approving', 'Negative space is doing a job. Let it work.'],
    ['amused', 'The expensive lessons are overrated.'],
    ['skeptical', 'Flip that sketch. Your brain has been lying to you about symmetry.'],
    ['approving', 'Details are great. Legibility is greater.'],
  ],
  portfolio: [['skeptical','An empty wall? Even chaos has to start somewhere.'], ['approving','Hang the work you want to make more of.']],
  vault: [['skeptical','Let’s inspect your questionable financial decisions.'], ['amused','Know your shit before you use your shit.']],
  practice: [['amused','Fuck it up here, not on somebody’s arm.'], ['skeptical','The undo button is a luxury skin doesn’t have.']],
  overlay: [['skeptical','A good mockup is cheaper than a bad apology.'], ['approving','Squint at the mockup. Your eyes know when it reads.']],
  live: [['skeptical','Check that silhouette from across the room.'], ['approving','A good design survives a second angle.']],
  quiz: [['amused','I already made the expensive mistakes. Read the damn notes.'], ['skeptical','Check the spelling. Then check it like somebody else wrote it.']],
};
const scabbyRemarks = [
  ['amused','Well, shit. You found the resident asshole.'],
  ['skeptical','I’m not judging you. Actually, yes I am.'],
  ['approving','Make it bold enough to survive a bad lighting decision.'],
  ['amused','I’d clap, but the bones make a hell of a racket.'],
  ['startled','Did you just poke a dead man? Bold strategy.'],
  ['skeptical','Do I look like a damn doorbell?'],
  ['approving','A good design doesn’t need to explain itself.'],
  ['amused','Outlaw, not an unpaid motivational speaker.'],
];
const visits = new Map();
let lastRoom;
let lastBenchNote;
let whispers = 0;
let lastTap = 0;
function setScabby(aside, mood, line, react = false) {
  const button = aside.querySelector('.scabby-avatar');
  if (!button) return;
  button.dataset.mood = mood;
  aside.querySelector('p').textContent = line;
  if (react && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    button.getAnimations().forEach(animation => animation.cancel());
    button.animate([
      {transform:'rotate(0deg) scale(1)'},
      {transform: mood === 'startled' ? 'rotate(-7deg) scale(1.07)' : 'rotate(5deg) scale(1.05)', offset:.35},
      {transform:'rotate(0deg) scale(1)'}
    ], {duration:360,easing:'ease-out'});
  }
}
function pokeScabby(aside) {
  const now = Date.now();
  if (now - lastTap < 450) return;
  lastTap = now;
  whispers++;
  const [mood,line] = scabbyRemarks[(whispers-1)%scabbyRemarks.length];
  setScabby(aside,mood,line,true);
}
function roomNote(room, line, mood = 'skeptical', react = false) {
  if (!benchNotes[room] || room === 'home') return;
  const section = $(room === 'overlay' || room === 'live' ? 'studio' : room);
  let aside = section.querySelector('.room-aside');
  if (!aside) {
    aside = document.createElement('aside');
    aside.className = 'scabby room-aside';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'scabby-avatar';
    button.setAttribute('aria-label','Tap Scabby for a remark');
    const face = document.createElement('span');
    face.className = 'scabby-face';
    face.setAttribute('aria-hidden','true');
    button.append(face);
    const body = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = 'Scabby';
    const note = document.createElement('p');
    note.setAttribute('aria-live','polite');
    body.append(name, note);
    aside.append(button, body);
    button.addEventListener('click',()=>pokeScabby(aside));
    section.append(aside);
  }
  setScabby(aside,mood,line,react);
}
function visitRoom(room) {
  if (lastRoom === room) return;
  const visitsSoFar = visits.get(room) || 0;
  const notes = benchNotes[room];
  if (notes) {
    const [mood,line] = notes[visitsSoFar % notes.length];
    if (room === 'home') {
      setScabby($('askScabby').closest('.scabby'),lastBenchNote?'approving':mood,lastBenchNote||line);
      lastBenchNote = null;
    } else {
      roomNote(room,line,mood);
    }
  }
  visits.set(room,visitsSoFar+1);
  lastRoom = room;
}
function showReceipt(id, message, room, line) {
  const receipt = $(id);
  receipt.textContent = message;
  receipt.classList.add('receipt');
  receipt.getAnimations().forEach(animation => animation.cancel());
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    receipt.animate([{backgroundColor:'rgb(216 164 92 / .30)'},{backgroundColor:'transparent'}],550);
  roomNote(room,line,'approving',true);
  lastBenchNote = line;
}
function logReceipt(id,message,room,line) {
  if(storageOK) showReceipt(id,message,room,line);
  else $(id).textContent='Held for this session only. Export the log before closing.';
}
$('askScabby').addEventListener('click',()=>pokeScabby($('askScabby').closest('.scabby')));
let galleryRequest = 0;
const photoReady = new Promise((resolve, reject) => {
  try {
    const r = indexedDB.open('inkcheck_cody_photos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  } catch (e) {
    reject(e);
  }
});
photoReady.catch(() => {
  $('photoStatus').textContent = 'Local photo storage unavailable.';
});
async function photoOp(mode, fn) {
  const db = await photoReady;
  return new Promise((resolve, reject) => {
    const tx = db.transaction('photos', mode),
      req = fn(tx.objectStore('photos'));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || Error('Transaction aborted'));
  });
}
function readPic(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) return reject(Error('Choose a supported image.'));
    let url = URL.createObjectURL(file),
      im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(url);
      resolve(im);
    };
    im.onerror = () => {
      URL.revokeObjectURL(url);
      reject(Error('Unable to read image. Try PNG or JPEG.'));
    };
    im.src = url;
  });
}
function loadPic(src) {
  return new Promise((resolve, reject) => {
    let im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(Error('Cannot load photo'));
    im.src = src;
  });
}
function dataPic(im) {
  let c = document.createElement('canvas'),
    r = Math.min(1, 1400 / Math.max(im.width, im.height));
  c.width = Math.max(1, Math.round(im.width * r));
  c.height = Math.max(1, Math.round(im.height * r));
  let ctx = c.getContext('2d');
  ctx.fillStyle = '#151416';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(im, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.86);
}
function photoId() {
  return (
    globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2)
  );
}
async function storePhoto(src, title, stage, notes) {
  await photoOp('readwrite', (st) =>
    st.put({ id: photoId(), src, title, stage, notes, date: new Date().toISOString() }),
  );
  await renderPhotos();
}
function downloadImage(src, name) {
  let a = document.createElement('a');
  a.href = src;
  a.download = name;
  a.click();
}
async function renderPhotos() {
  const request = ++galleryRequest;
  const g = $('photoGallery');
  try {
    const photos = (await photoOp('readonly', (st) => st.getAll())).sort((a, b) =>
      b.date.localeCompare(a.date),
    );
    if (request !== galleryRequest) return;
    const stage = $('photoFilter').value;
    const list = photos.filter((photo) => stage === 'All stages' || photo.stage === stage);
    g.replaceChildren();
    if (!list.length) {
      const empty = document.createElement('div');
      empty.className = 'gallery-empty';
      const title = document.createElement('h3');
      const copy = document.createElement('p');
      const filtered = stage !== 'All stages';
      title.textContent = filtered ? 'No artwork at this stage' : 'An empty gallery.';
      copy.textContent = filtered
        ? 'Try another gallery stage.'
        : 'Even chaos has to start somewhere. Add artwork or save a studio mockup.';
      empty.append(title, copy);
      g.append(empty);
      return;
    }
    for (let p of list) {
      let card = document.createElement('article'),
        im = document.createElement('img'),
        body = document.createElement('div'),
        title = document.createElement('h3'),
        meta = document.createElement('p'),
        note = document.createElement('p'),
        actions = document.createElement('div');
      card.className = 'photoCard';
      im.src = p.src;
      im.alt = p.title;
      im.loading = 'lazy';
      title.textContent = p.title;
      meta.className = 'muted';
      meta.textContent = p.stage + ' · ' + new Date(p.date).toLocaleDateString();
      note.textContent = p.notes;
      actions.className = 'actions';
      for (let [label, fn] of [
        [
          'Overlay',
          async () => {
            try {
              const image = await loadPic(p.src);
              clearImport('baseFile');
              setBase(image);
              go('studio', 'overlay');
            } catch (e) {
              $('photoStatus').textContent = e.message;
            }
          },
        ],
        ['Download', () => downloadImage(p.src, 'sinister-strokes-' + p.id + '.jpg')],
        [
          'Delete',
          async () => {
            if (confirm('Delete this local photo?'))
              try {
                await photoOp('readwrite', (st) => st.delete(p.id));
                await renderPhotos();
              } catch (e) {
                $('photoStatus').textContent = e.message;
              }
          },
        ],
      ]) {
        let b = document.createElement('button');
        b.textContent = label;
        b.onclick = fn;
        actions.append(b);
      }
      body.append(title, meta, note, actions);
      card.append(im, body);
      g.append(card);
    }
  } catch {
    if (request === galleryRequest) g.textContent = 'Local gallery unavailable.';
  }
}
$('photoFilter').onchange = renderPhotos;
$('photoForm').onsubmit = async (e) => {
  e.preventDefault();
  let b = e.target.querySelector('button');
  b.disabled = true;
  try {
    let im = await readPic($('photoFile').files[0]);
    await storePhoto(
      dataPic(im),
      $('photoTitle').value.trim(),
      $('photoStage').value,
      $('photoNotes').value.trim(),
    );
    e.target.reset();
    showReceipt('photoStatus', 'Saved locally. Fresh work on the wall.', 'portfolio', 'Well, shit. That’s actually pretty good.');
  } catch (e) {
    $('photoStatus').textContent = 'Not saved: ' + e.message;
  } finally {
    b.disabled = false;
  }
};
renderPhotos();
const cv = $('overlayCanvas'),
  cx = cv.getContext('2d'),
  video = $('cameraVideo');
let base = null,
  layer = null,
  strokes = [],
  drag = null,
  mode = 'move',
  stream = null,
  raf = 0,
  requestToken = 0,
  facing = 'environment',
  flip = false,
  starting = false;
const v = (id) => Number($(id).value);
const status = (t) => ($('studioStatus').textContent = t);
function fitCanvas(w, h) {
  let r = Math.min(1, 1400 / Math.max(w, h));
  cv.width = Math.max(1, Math.round(w * r));
  cv.height = Math.max(1, Math.round(h * r));
}
function sourceFrame(ctx, w, h) {
  if (stream && video.readyState >= 2) {
    ctx.save();
    if ($('mirrorCam').checked) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, w, h);
    ctx.restore();
    return true;
  }
  if (base) {
    ctx.drawImage(base, 0, 0, w, h);
    return true;
  }
  return false;
}
function paint(grid = true) {
  if (stream && video.videoWidth && video.videoHeight) {
    let r = Math.min(1, 1400 / Math.max(video.videoWidth, video.videoHeight)),
      w = Math.round(video.videoWidth * r),
      h = Math.round(video.videoHeight * r);
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
      strokes = [];
    }
  }
  cx.fillStyle = '#151416';
  cx.fillRect(0, 0, cv.width, cv.height);
  if (!sourceFrame(cx, cv.width, cv.height)) {
    cx.fillStyle = '#d8b57d';
    cx.font = '24px system-ui';
    cx.textAlign = 'center';
    cx.fillText('Start camera or import a photo', cv.width / 2, cv.height / 2);
  }
  if (layer) {
    let r = (Math.min(cv.width / layer.width, cv.height / layer.height) * v('layerScale')) / 100,
      w = layer.width * r,
      h = layer.height * r;
    cx.save();
    cx.translate((cv.width * v('layerX')) / 100, (cv.height * v('layerY')) / 100);
    cx.rotate((v('layerRotation') * Math.PI) / 180);
    if (flip) cx.scale(-1, 1);
    cx.globalAlpha = v('layerOpacity') / 100;
    cx.globalCompositeOperation = $('blendMode').value;
    cx.drawImage(layer, -w / 2, -h / 2, w, h);
    cx.restore();
  }
  for (let st of strokes) {
    if (!st.pts.length) continue;
    cx.strokeStyle = st.color;
    cx.fillStyle = st.color;
    cx.lineWidth = st.size;
    cx.lineCap = 'round';
    cx.lineJoin = 'round';
    cx.beginPath();
    if (st.pts.length === 1) {
      cx.arc(st.pts[0][0], st.pts[0][1], st.size / 2, 0, Math.PI * 2);
      cx.fill();
    } else {
      cx.moveTo(...st.pts[0]);
      for (let p of st.pts.slice(1)) cx.lineTo(...p);
      cx.stroke();
    }
  }
  if (grid && $('showGrid').checked) {
    cx.save();
    cx.strokeStyle = 'rgba(255,255,255,.55)';
    cx.lineWidth = 1;
    cx.setLineDash([7, 7]);
    for (let i of [1 / 3, 2 / 3]) {
      cx.beginPath();
      cx.moveTo(cv.width * i, 0);
      cx.lineTo(cv.width * i, cv.height);
      cx.stroke();
      cx.beginPath();
      cx.moveTo(0, cv.height * i);
      cx.lineTo(cv.width, cv.height * i);
      cx.stroke();
    }
    cx.restore();
  }
}
function renderLoop() {
  if (!stream) return;
  paint();
  raf = requestAnimationFrame(renderLoop);
}
function buttons() {
  let on = !!stream;
  $('studio').dataset.camera = starting ? 'pending' : on ? 'live' : 'idle';
  $('startCam').disabled = on || starting;
  $('freezeCam').disabled = !on;
  $('stopCam').disabled = !on && !starting;
  $('switchCam').disabled = !on;
  $('cameraBadge').textContent = on ? '● LIVE CAMERA' : base ? 'FROZEN / PHOTO' : 'PHOTO MODE';
  $('stageIdle').hidden = on || !!base;
}
function stopCamera(quiet = true) {
  requestToken++;
  starting = false;
  cancelAnimationFrame(raf);
  if (stream) {
    for (let t of stream.getTracks()) t.stop();
    stream = null;
  }
  video.pause();
  video.srcObject = null;
  buttons();
  paint();
  if (!quiet) status('Camera stopped. Import a photo or restart the camera.');
}
async function startCamera() {
  if (stream || starting) return;
  if (!navigator.mediaDevices?.getUserMedia) {
    status(
      'Camera unavailable here. Open this app on HTTPS (GitHub Pages) in Chrome or Safari, or use the photo option.',
    );
    return;
  }
  let token = ++requestToken;
  starting = true;
  buttons();
  status('Requesting camera permission…');
  let incoming;
  try {
    incoming = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 1280 } },
    });
    if (token !== requestToken) {
      incoming.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = incoming;
    video.srcObject = stream;
    await video.play();
    if (token !== requestToken) return;
    starting = false;
    base = null;
    clearImport('baseFile');
    strokes = [];
    for (let t of stream.getVideoTracks())
      t.onended = () => {
        if (stream === incoming) {
          stopCamera();
          status('Camera disconnected. Start it again.');
        }
      };
    buttons();
    status('Live preview. Drag the design to position it; freeze to inspect or save.');
    renderLoop();
  } catch (e) {
    if (token !== requestToken) return;
    stopCamera();
    status(
      e.name === 'NotAllowedError'
        ? 'Camera permission denied. Allow camera access in your browser settings, or import a photo.'
        : 'Camera could not start: ' + e.message,
    );
  }
}
function freezeFrame() {
  if (!stream || video.readyState < 2) return;
  let c = document.createElement('canvas');
  c.width = cv.width;
  c.height = cv.height;
  sourceFrame(c.getContext('2d'), c.width, c.height);
  base = c;
  stopCamera();
  status('Frame frozen. Design remains editable. Start camera to return to live mode.');
  paint();
}
function setBase(im) {
  stopCamera();
  base = im;
  fitCanvas(im.width, im.height);
  strokes = [];
  buttons();
  paint();
  status('Photo loaded. Add or reposition a design.');
}
$('startCam').onclick = startCamera;
$('stopCam').onclick = () => stopCamera(false);
$('freezeCam').onclick = freezeFrame;
$('switchCam').onclick = async () => {
  facing = facing === 'environment' ? 'user' : 'environment';
  stopCamera();
  await startCamera();
};
$('mirrorCam').onchange = paint;
$('showGrid').onchange = () => paint();

function clearImport(id) {
  $(id).value = '';
  $(id + 'Name').textContent = 'Choose image';
}

$('baseFile').onchange = async () => {
  const file = $('baseFile').files[0];
  if (!file) return;
  try {
    const image = await readPic(file);
    if ($('baseFile').files[0] !== file) return;
    $('baseFileName').textContent = file.name;
    setBase(image);
  } catch (e) {
    status(e.message);
  }
};
$('layerFile').onchange = async () => {
  const file = $('layerFile').files[0];
  if (!file) return;
  try {
    const image = await readPic(file);
    if ($('layerFile').files[0] !== file) return;
    layer = image;
    $('layerFileName').textContent = file.name;
    flip = false;
    centerLayer();
    status(
      'Design loaded. Drag it with your finger or use the sliders. For white paper sketches, try Blend white paper.',
    );
  } catch (e) {
    status(e.message);
  }
};
function updateLabels() {
  $('opacityLabel').textContent = v('layerOpacity') + '%';
  $('scaleLabel').textContent = v('layerScale') + '%';
  $('rotationLabel').textContent = v('layerRotation') + '°';
}
function centerLayer() {
  $('layerX').value = 50;
  $('layerY').value = 50;
  $('layerScale').value = 65;
  $('layerRotation').value = 0;
  updateLabels();
  paint();
}
$('fitLayer').onclick = centerLayer;
$('removeLayer').onclick = () => {
  layer = null;
  clearImport('layerFile');
  paint();
};
$('flipLayer').onclick = () => {
  flip = !flip;
  paint();
};
for (let id of ['layerOpacity', 'layerScale', 'layerRotation', 'layerX', 'layerY', 'blendMode'])
  $(id).oninput = () => {
    updateLabels();
    paint();
  };
function setMode(m) {
  mode = m;
  for (let [id, x] of [
    ['drawMode', 'draw'],
    ['moveMode', 'move'],
  ]) {
    $(id).classList.toggle('primary', m === x);
    $(id).setAttribute('aria-pressed', String(m === x));
  }
}
$('moveMode').onclick = () => setMode('move');
$('drawMode').onclick = () => setMode('draw');
function point(e) {
  let b = cv.getBoundingClientRect(),
    r = Math.min(b.width / cv.width, b.height / cv.height),
    left = b.left + (b.width - cv.width * r) / 2,
    top = b.top + (b.height - cv.height * r) / 2;
  return [(e.clientX - left) / r, (e.clientY - top) / r];
}
cv.onpointerdown = (e) => {
  if ((!stream && !base) || drag || e.button > 0 || (mode === 'move' && !layer)) return;
  cv.setPointerCapture(e.pointerId);
  let p = point(e);
  drag = { id: e.pointerId, mode, p, x: v('layerX'), y: v('layerY') };
  if (mode === 'draw') strokes.push({ color: $('penColor').value, size: v('penSize'), pts: [p] });
  paint();
};
cv.onpointermove = (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  let p = point(e);
  if (drag.mode === 'draw') strokes.at(-1).pts.push(p);
  else {
    $('layerX').value = Math.max(0, Math.min(100, drag.x + ((p[0] - drag.p[0]) * 100) / cv.width));
    $('layerY').value = Math.max(0, Math.min(100, drag.y + ((p[1] - drag.p[1]) * 100) / cv.height));
  }
  paint();
};
cv.onpointerup =
  cv.onpointercancel =
  cv.onlostpointercapture =
    (e) => {
      if (drag && drag.id === e.pointerId) drag = null;
    };
$('undoStroke').onclick = () => {
  if (!drag) {
    strokes.pop();
    paint();
  }
};
$('clearStrokes').onclick = () => {
  if (!drag && confirm('Clear the drawn marks?')) {
    strokes = [];
    paint();
  }
};
function snapshot(type) {
  paint(false);
  let src = cv.toDataURL(type, 0.9);
  paint();
  return src;
}
function hasFrame() {
  return !!base || !!(stream && video.readyState >= 2);
}
$('exportOverlay').onclick = () => {
  if (!hasFrame()) return status('Start the camera or import a photo first.');
  if (
    !confirm(
      'Export this mockup? Make sure you have permission and no identifying details are visible.',
    )
  )
    return;
  downloadImage(snapshot('image/png'), 'sinister-strokes-mockup.png');
  status('Mockup exported (without grid).');
};
$('saveOverlay').onclick = async () => {
  if (!hasFrame()) return status('Start the camera or import a photo first.');
  if (
    !confirm('Save to this browser? Confirm permission and that identifying details are removed.')
  )
    return;
  try {
    await storePhoto(
      snapshot('image/jpeg'),
      'Overlay study',
      'Design mockup',
      'Digital composition study',
    );
    showReceipt('studioStatus', 'Mockup saved to your local portfolio. That’s a keeper.', $('studio').dataset.mode, 'That’s a keeper. Don’t let it go to your head.');
  } catch (e) {
    status('Not saved: ' + e.message);
  }
};
$('resetOverlay').onclick = () => {
  if (!confirm('Destroy this masterpiece? This clears the current mockup and sketch.')) return;
  stopCamera();
  base = layer = drag = null;
  strokes = [];
  flip = false;
  cv.width = 900;
  cv.height = 650;
  clearImport('baseFile');
  clearImport('layerFile');
  centerLayer();
  buttons();
  status('Ready for a new design.');
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden && (stream || starting)) stopCamera();
});
window.addEventListener('pagehide', () => stopCamera());
updateLabels();
buttons();
paint();

go('home', undefined, false);
let deferredInstall = null;
const installButton = document.getElementById('installApp'),
  installStatus = document.getElementById('installStatus'),
  installSteps = document.getElementById('installSteps');
function installedMode() {
  return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}
function refreshInstall() {
  document.body.classList.toggle('installed', installedMode());
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstall = e;
  installButton.textContent = 'Install Sinister Strokes';
  installStatus.textContent = 'Ready to install.';
});
window.addEventListener('appinstalled', () => {
  deferredInstall = null;
  document.body.classList.add('installed');
});
installButton.addEventListener('click', async () => {
  if (deferredInstall) {
    try {
      const p = deferredInstall;
      deferredInstall = null;
      await p.prompt();
      const result = await p.userChoice;
      installStatus.textContent =
        result.outcome === 'accepted' ? 'Installation accepted.' : 'Installation dismissed.';
    } catch (e) {
      installSteps.open = true;
      installStatus.textContent = 'Use your browser menu to install.';
    }
  } else {
    installSteps.open = true;
    installStatus.textContent = 'Use the browser instructions above.';
  }
});
refreshInstall();

if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () =>
    navigator.serviceWorker.register('./sw.js').catch(console.warn),
  );
}

const settings = $('deckSettings');
const toggle = $('toggleInstall');
toggle.addEventListener('click', () => {
  settings.hidden = !settings.hidden;
  toggle.setAttribute('aria-expanded', String(!settings.hidden));
  if (!settings.hidden) settings.scrollIntoView({ block: 'nearest' });
});
