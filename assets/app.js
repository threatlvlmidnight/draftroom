const ids=['rating','watt','range','mixed','notes'],key='draftroom-mnf-v03';const get=()=>Object.fromEntries(ids.map(id=>{let e=document.getElementById(id);return [id,e.type==='checkbox'?e.checked:e.value]}));try{let d=JSON.parse(localStorage.getItem(key)||'{}');ids.forEach(id=>{if(id in d){let e=document.getElementById(id);if(e.type==='checkbox')e.checked=d[id];else e.value=d[id]}})}catch{}document.getElementById('save').onclick=()=>{try{localStorage.setItem(key,JSON.stringify(get()));document.getElementById('status').textContent='Saved on this browser.'}catch{document.getElementById('status').textContent='Storage unavailable. Copy your feedback instead.'}};document.getElementById('copy').onclick=async()=>{try{await navigator.clipboard.writeText('Draftroom MNF v0.5\n'+JSON.stringify(get(),null,2));document.getElementById('status').textContent='Copied.'}catch{document.getElementById('status').textContent='Clipboard unavailable. Copy notes manually.'}};

const playerProfiles = {
  'pit-warren': ['Xin Zhao · Jaylen Warren', 'Steelers · Top / RB', 'Bruiser — Physical rushing in contested space.'],
  'pit-watt': ['Vi · T.J. Watt', 'Steelers · Jungle / EDGE', 'Primary defensive carry — Explosive access to the opposing quarterback.'],
  'pit-metcalf': ['Akali · DK Metcalf', 'Steelers · Mid / WR', 'Tentative assassin analogy — Explosive separation and physicality.'],
  'pit-rudolph': ['Ashe · Mason Rudolph', 'Steelers · ADC / QB', 'Utility carry — Distributes opportunities rather than dominating the draft.'],
  'pit-washington': ['Braum · Darnell Washington', 'Steelers · Support / TE', 'Warden — Blocking and protection.'],
  'jax-walker': ['Poppy · Travon Walker', 'Jaguars · Top / EDGE', 'Warden — Disruption and containment.'],
  'jax-tuten': ['Hecarim · Bhayshul Tuten', 'Jaguars · Jungle / RB', 'Bruiser — Acceleration and rushing threat.'],
  'jax-thomas': ['Zoe · Brian Thomas Jr.', 'Jaguars · Mid / WR', 'Tentative artillery analogy — Explosive downfield threat.'],
  'jax-lawrence': ['Caitlyn · Trevor Lawrence', 'Jaguars · ADC / QB', 'Primary carry — Range and precision from a protected pocket.'],
  'jax-meyers': ['Karma · Jakobi Meyers', 'Jaguars · Support / WR', 'Tentative utility analogy — Reliable underneath option.']
};
const playerTip = document.getElementById('player-tip');
let activeMarker = null, pinnedMarker = null;
function positionTip(marker) {
  const rect = marker.getBoundingClientRect(), width = playerTip.offsetWidth, height = playerTip.offsetHeight;
  playerTip.style.left = Math.max(12, Math.min(window.innerWidth - width - 12, rect.left + rect.width/2 - width/2)) + 'px';
  playerTip.style.top = (rect.top - height - 10 >= 8 ? rect.top - height - 10 : Math.min(window.innerHeight - height - 8, rect.bottom + 10)) + 'px';
}
function showTip(marker) {
  const profile = playerProfiles[marker.dataset.profile];
  if (!profile) return;
  playerTip.replaceChildren();
  const title = document.createElement('strong'), meta = document.createElement('span'), note = document.createElement('span');
  title.textContent = profile[0]; meta.textContent = profile[1]; note.textContent = profile[2];
  meta.className = 'tip-meta'; playerTip.append(title, meta, note);
  playerTip.hidden = false; marker.setAttribute('aria-describedby', 'player-tip');
  if (activeMarker && activeMarker !== marker) activeMarker.removeAttribute('aria-describedby');
  activeMarker = marker; positionTip(marker);
}
function hideTip() {
  if (activeMarker) activeMarker.removeAttribute('aria-describedby');
  activeMarker = null; playerTip.hidden = true;
}
for (const marker of document.querySelectorAll('.marker[data-profile]')) {
  marker.removeAttribute('title');
  marker.addEventListener('mouseenter', () => { if (!pinnedMarker) showTip(marker); });
  marker.addEventListener('mouseleave', () => { if (!pinnedMarker && document.activeElement !== marker) hideTip(); });
  marker.addEventListener('focus', () => showTip(marker));
  marker.addEventListener('blur', () => { if (pinnedMarker !== marker) hideTip(); });
  marker.addEventListener('click', () => {
    if (pinnedMarker === marker) { pinnedMarker = null; hideTip(); }
    else { pinnedMarker = marker; showTip(marker); }
  });
}
document.addEventListener('pointerdown', event => {
  if (pinnedMarker && !event.target.closest('.marker[data-profile]')) { pinnedMarker = null; hideTip(); }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') { pinnedMarker = null; hideTip(); }
});
window.addEventListener('resize', () => { if (activeMarker) positionTip(activeMarker); });
window.addEventListener('scroll', () => { if (activeMarker) positionTip(activeMarker); }, {passive:true});

