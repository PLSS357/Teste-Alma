"use strict";

const $ = id => document.getElementById(id);
const CODES = ["DET","BRV","JUS","KND","PAT","INT","PER"];
const REDUCE = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const TAP_MODE = window.matchMedia("(max-width:1020px), (hover:none)");
const tapToSelect = () => TAP_MODE.matches;
function esc(text){ return String(text).replace(/[&<>]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;"}[c])); }

// saving some stuff locally so refreshing isn't hell
// Keep this standalone Portuguese edition from inheriting muted settings
// saved by the original site or by an older local copy.
const STORE_KEY = "soul-quiz-ptbr-v2";
const BLANK_SAVE = { v:1, qhash:"", idx:0, answers:null, lastSoul:null, done:false,
                     browse:false,
                     volMusic:25, volSfx:25,
                     background:null };
let SAVE = Object.assign({}, BLANK_SAVE), QHASH = "";

function readStore(){
  try{
    const raw = localStorage.getItem(STORE_KEY);
    if(!raw) return Object.assign({}, BLANK_SAVE);
    const parsed = JSON.parse(raw);
    if(!parsed || parsed.v !== 1) return Object.assign({}, BLANK_SAVE);
    return Object.assign({}, BLANK_SAVE, parsed);
  }catch(e){ return Object.assign({}, BLANK_SAVE); }
}
function writeStore(){
  try{ localStorage.setItem(STORE_KEY, JSON.stringify(SAVE)); }catch(e){}
}

// checking if the save has an old set of questions and killing it, in case I run updates to the questions set later
function hashSource(text){
  let hash = 0x811c9dc5;
  for(let i = 0; i < text.length; i++){
    hash ^= text.charCodeAt(i);
    hash = (hash + ((hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24))) >>> 0;
  }
  return hash.toString(16);
}
function saveProgress(){
  SAVE.qhash = QHASH; SAVE.idx = idx; SAVE.answers = answers.slice(); SAVE.done = false;
  writeStore();
}
function saveResult(){
  SAVE.qhash = QHASH; SAVE.idx = QUESTIONS.length; SAVE.answers = answers.slice(); SAVE.done = true;
  writeStore();
}
function clearProgress(){
  SAVE.idx = 0; SAVE.answers = null; SAVE.done = false;
  delete SAVE.egg;
  writeStore();
}

function hasResumable(){
  return !!(SAVE.answers && !SAVE.done && SAVE.qhash === QHASH &&
            SAVE.answers.length === QUESTIONS.length &&
            SAVE.answers.some(answer => answer !== null) &&
            SAVE.idx < QUESTIONS.length
  );
}

function hasResult(){
  return !!(SAVE.answers && SAVE.done && SAVE.qhash === QHASH &&
            SAVE.answers.length === QUESTIONS.length
  );
}

function textBottom(el){
  const range = document.createRange();
  range.selectNodeContents(el);
  const rects = range.getClientRects();
  let bottom = -Infinity;
  for(let i = 0; i < rects.length; i++) bottom = Math.max(bottom, rects[i].bottom);
  return bottom === -Infinity ? el.getBoundingClientRect().bottom : bottom;
}
function fitAbove(el, obstacleTop, minGap){
  el.style.top = "";
  if(!isFinite(obstacleTop)) return;
  const over = textBottom(el) - (obstacleTop - minGap);
  if(over > 0)
    el.style.top = Math.max(8, Math.round(el.getBoundingClientRect().top - over)) + "px";
}

const SCALE = 5;
const DEFAULT_LABELS = ["Discordo totalmente","Discordo","Neutro","Concordo","Concordo totalmente"];

function parseWeights(weightText, ln, raw, errors){
  const weights = {}; let valid = true;
  weightText.split(",").forEach(part => {
    const pair = part.trim();
    if(!pair) return;
    const match = pair.match(/^([A-Za-z]{3})\s+(-?\d+(?:\.\d+)?)$/);
    if(!match){ errors.push({ln, raw, msg:'A dupla traço/pontuação está errada, vai lá e conserta.'}); valid = false; return; }
    const code = match[1].toUpperCase();
    if(CODES.indexOf(code) < 0){ errors.push({ln, raw, msg:'Você digitou um dos códigos de alma errado.'}); valid = false; return; }
    if(weights[code] !== undefined){ errors.push({ln, raw, msg:code+" está listado duas vezes na mesma linha."}); valid = false; return; }
    weights[code] = parseFloat(match[2]);
  });
  if(valid && !Object.keys(weights).length){
    errors.push({ln, raw, msg:"Esta linha não indica nenhum traço."}); valid = false;
  }
  return valid ? weights : null;
}

function buildScale(item){
  item.a = item.labels.map((label, i) => {
    const step = i - (SCALE - 1) / 2;
    const weights = {};
    for(const trait in item.load) if(item.load[trait]) weights[trait] = item.load[trait] * step;
    return { t: label, w: weights, r: step };
  });
}

function parseQuestions(src){
  const errors = [], out = [];
  let cur = null;
  src.split(/\r?\n/).forEach((raw, i) => {
    const ln = i + 1;
    let line = raw.trim();
    if(!line || line.startsWith("#")) return;

    if(line.startsWith(">")){
      if(!cur || !cur.likert){ errors.push({ln, raw, msg:"Bagunçou a indentação de um >."}); return; }
      const labels = line.slice(1).split("|").map(label => label.trim()).filter(Boolean);
      if(labels.length !== SCALE){ errors.push({ln, raw, msg:"Bagunçou a quantidade de opções depois de um >"}); return; }
      cur.labels = labels;
      buildScale(cur);
      return;
    }

    if(line.startsWith("*")){
      if(!cur || !cur.gaster){ errors.push({ln, raw, msg:"Bagunçou a posição do * sob o diálogo do Gaster"}); return; }
      const body = line.slice(1).trim();
      const eq = body.lastIndexOf("=");
      const text = body.slice(0, eq).trim();
      const weightText = body.slice(eq + 1).trim();
      const weights = parseWeights(weightText, ln, raw, errors);
      if(weights) cur.a.push({ t:text, w:weights });
      return;
    }

    if(line.startsWith("!!")){
      let rest = line.slice(2);
      let condition = "S";
      const marker = rest.charAt(0).toUpperCase();
      if((marker === "Y" || marker === "N") && (rest.length === 1 || /\s/.test(rest.charAt(1)))){
        condition = marker; rest = rest.slice(1);
      }
      const text = rest.trim();
      if(!cur.fu) cur.fu = [];
      cur.fu.push({ c: condition, t: breaks(text) });
      return;
    }

    let gaster = false, alt = false;
    while(line.startsWith("!") || line.startsWith("~")){
      if(line[0] === "!") gaster = true; else alt = true;
      line = line.slice(1).trim();
    }

    const eq = line.lastIndexOf("=");
    if(eq < 0){
      if(gaster){ cur = { q: breaks(line), gaster: true, alt: alt, a: [], line: ln }; out.push(cur); return; }
      errors.push({ln, raw, msg:"Esta linha não tem sinal de =, então não pontua nada."});
      return;
    }
    const text = line.slice(0, eq).trim();
    const weightText = line.slice(eq + 1).trim();
    if(!text){ errors.push({ln, raw, msg:"Não há afirmação antes do sinal de =."}); return; }
    if(!weightText){ errors.push({ln, raw, msg:"Nada depois do sinal de =."}); return; }
    const weights = parseWeights(weightText, ln, raw, errors);
    if(!weights) return;
    cur = { q: gaster ? breaks(text) : text, likert: true, gaster: gaster, alt: alt, load: weights,
            labels: DEFAULT_LABELS.slice(), a: [], line: ln };
    buildScale(cur);
    out.push(cur);
  });

  return { questions: out.filter(question => question.a.length >= 2), errors: errors };
}

function parseSoulsFromDOM(){
  const souls = {};
  document.querySelectorAll("#souls-body .soul-entry").forEach(el => {
    const code = el.dataset.code;
    const one  = sel => { const n = el.querySelector(sel); return n ? n.innerHTML.trim() : ""; };
    const many = sel => Array.prototype.map.call(el.querySelectorAll(sel), n => n.outerHTML);
    const soul = {
      code: code,
      name: el.dataset.name,
      label: el.dataset.label,
      hex: el.dataset.hex,
      confuse: el.dataset.confuse || "",
      node: el,
      tag: one(".s-tag"),
      tagPlain: (el.querySelector(".s-tag") || {}).dataset ? el.querySelector(".s-tag").dataset.plain : "",
      what: many(".s-what > p"),
      shadow: many(".s-shadow > p"),
      confuseText: many(".s-confuse > p"),
      second: one(".s-second"),
      pair: {}
    };
    Array.prototype.forEach.call(el.querySelectorAll(".s-pair"), p => {
      soul.pair[p.dataset.with] = Array.prototype.map.call(p.querySelectorAll("p"), n => n.outerHTML);
    });
    souls[code] = soul;
  });
  return souls;
}

function breaks(text){
  const parts = text.split("|").map(part => part.replace(/\s+$/, ""));
  while(parts.length && !parts[0].trim()) parts.shift();
  while(parts.length && !parts[parts.length - 1].trim()) parts.pop();
  return parts.join("\n");
}
const SOUL_TAG = /\{([^}:]+)(?::([^}]*))?\}/g;
function soulTagCode(key){
  const upper = key.trim().toUpperCase();
  if(CODES.indexOf(upper) >= 0) return upper;
  return CODES.filter(code => SOULS[code] && SOULS[code].name.toUpperCase() === upper)[0] || "";
}

function soulText(text){
  return breaks(text).split("\n").map(esc).join("<br>").replace(SOUL_TAG, (whole, key, custom) => {
    const code = soulTagCode(key);
    if(!code) return whole;
    const form = custom !== undefined ? "custom"
               : CODES.indexOf(key.trim().toUpperCase()) >= 0 ? "name" : "name";
    const word = custom !== undefined ? custom
               : CODES.indexOf(key.trim().toUpperCase()) >= 0 ? SOULS[code].name : key.trim();
    return '<span class="sw" data-soul="' + code + '" data-form="' + form + '"' +
      (custom !== undefined ? ' data-orig="' + esc(custom) + '"' : "") +
      ' style="color:' + readable(SOULS[code].hex) + '">' + esc(word) + "</span>";
  });
}

const RENAMES = {};
function applyRenames(){
  const codes = Object.keys(RENAMES);
  if(!codes.length) return;
  document.querySelectorAll(".sw").forEach(el => {
    const r = RENAMES[el.dataset.soul];
    if(!r) return;
    const form = el.dataset.form;
    if(form === "custom"){
      const hit = r.custom[(el.dataset.orig || "").toLowerCase()];
      if(hit !== undefined) el.textContent = hit;
    }
    else if(form === "lower") el.textContent = r.name.toLowerCase();
    else el.textContent = r.name;
  });
}

function parseIntro(src){
  const before = [], after = [];
  let seenMarker = false;
  src.split(/\r?\n/).forEach(raw => {
    const line = raw.replace(/\s+$/, "");
    if(!line.trim() || line.trim().startsWith("#")) return;
    if(/^\[\s*soul\s*\]$/i.test(line.trim())){ seenMarker = true; return; }
    (seenMarker ? after : before).push(breaks(line));
  });
  return { before:before, after:after };
}

function showErrors(list){
  $("error-list").innerHTML = list.map(problem => {
    const where = problem.ln ? "line " + problem.ln : "";
    const src   = problem.raw ? String(problem.raw).slice(0,120) : "";
    return "<li>" + esc(problem.msg) +
      (where ? '<span class="where">' + where + "</span>" : "") +
      (src   ? '<span class="line">' + esc(src) + "</span>" : "") + "</li>";
  }).join("");
  show("error-screen");
}

function readable(hex){
  const rgb = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
  const lum = (0.2126*rgb + 0.7152*g + 0.0722*b) / 255;
  if(lum >= 0.32) return hex;
  const boost = 0.32 / Math.max(lum, 0.02);
  const lifted = v => Math.round(Math.min(255, v*boost + 40));
  return "#" + [lifted(rgb),lifted(g),lifted(b)].map(channel => channel.toString(16).padStart(2,"0")).join("");
}

let QUESTIONS = [], SOULS = {}, INTRO = { before:[], after:[] };
function loadData(){
  const parsedQuestions = parseQuestions(QUESTIONS_SOURCE);
  const problems = parsedQuestions.errors.slice();
  SOULS = parseSoulsFromDOM();
  CODES.forEach(code => {
    if(!SOULS[code]) problems.push({ln:0, raw:"", msg:"O index.html não tem a alma ["+code+"]. Você bagunçou tudo de novo."});
  });
  if(problems.length){ showErrors(problems); return false; }

  QUESTIONS = parsedQuestions.questions;
  INTRO = parseIntro(INTRO_SOURCE);
  CODES.forEach(code => document.documentElement.style.setProperty("--" + code.toLowerCase(), SOULS[code].hex));
  return true;
}

const SOUL_ROWS = [
  [[2,3],[12,13]],
  [[1,5],[10,14]],
  [[0,6],[9,15]],
  [[0,6],[9,15]],
  [[0,15]],
  [[0,15]],
  [[0,15]],
  [[0,15]],
  [[0,15]],
  [[0,15]],
  [[2,13]],
  [[2,13]],
  [[4,11]],
  [[4,11]],
  [[6,9]],
  [[6,9]]
];
const SOUL_PATH = SOUL_ROWS.map((spans,y) =>
  spans.map(span => "M" + span[0] + " " + y + "h" + (span[1]-span[0]+1) + "v1h" + (-(span[1]-span[0]+1)) + "z").join("")
).join("");

const SOUL_GRID = SOUL_ROWS.map(spans => {
  const row = new Array(16).fill(false);
  spans.forEach(span => { for(let x = span[0]; x <= span[1]; x++) row[x] = true; });
  return row;
});
const SOUL_RIM_PATH = (function(){
  const H = SOUL_GRID.length, out = [];
  const at = (x,y) => x >= 0 && x < 16 && y >= 0 && y < H && SOUL_GRID[y][x];
  for(let y = 0; y < H; y++) for(let x = 0; x < 16; x++){
    if(!SOUL_GRID[y][x]) continue;
    if(!at(x,y-1) || !at(x,y+1) || !at(x-1,y) || !at(x+1,y))
      out.push("M" + x + " " + y + "h1v1h-1z");
  }
  return out.join("");
})();

function fillSoul(el, rimColor){
  el.innerHTML =
    '<svg viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges" ' +
    'style="width:100%;height:100%;display:block" aria-hidden="true">' +
    '<path d="' + SOUL_PATH + '"/>' +
    (rimColor ? '<path d="' + SOUL_RIM_PATH + '" fill="' + rimColor + '"/>' : "") +
    "</svg>";
}

let splitSeq = 0;
function fillSoulSplit(el, leftHex, rightHex, rimColor){
  const id = "soul-split-" + (++splitSeq);
  el.innerHTML =
    '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" ' +
    'style="width:100%;height:100%;display:block" aria-hidden="true">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="0">' +
        '<stop offset="50%" stop-color="' + leftHex + '"/>' +
        '<stop offset="50%" stop-color="' + rightHex + '"/>' +
      "</linearGradient></defs>" +
      '<path d="' + SOUL_PATH + '" fill="url(#' + id + ')"/>' +
      (rimColor ? '<path d="' + SOUL_RIM_PATH + '" fill="' + rimColor + '"/>' : "") +
    "</svg>";
}

function applySoulColour(trait){
  const hex = (SOULS[trait] && SOULS[trait].hex) || "#ff0000";
  const rim = "#" + [1,3,5]
    .map(at => Math.round(parseInt(hex.substr(at,2),16) * 0.62).toString(16).padStart(2,"0"))
    .join("");
  ["beam-main","beam-l","beam-r","beam-b"].forEach(id => {
    $(id).style.background = hex;
    $(id).style.borderColor = rim;
  });
  $("floating-soul").style.color = hex;
  $("main-screen-soul").style.color = hex;
  fillSoul($("floating-soul"), rim);
  fillSoul($("main-screen-soul"), rim);
}

const BGM_FILE     = "AUDIO_ANOTHERHIM.ogg";
const DRONE_FILE   = "AUDIO_DRONE.wav";
const APPEAR_FILE  = "AUDIO_APPEARANCE.wav";
const MOVE_FILE    = "snd_menumove.wav";
const CONFIRM_FILE = "snd_select.wav";
const SANS_FILE    = "snd_txtsans.wav";
const TEXT_FILE    = "snd_text.wav";
const FLOWERY_FILE = "flowery.wav";

function setAudioFile(el, file){
  if(!el || !file || el.dataset.ready) return;
  el.src = file;
  el.dataset.ready = "1";
  el.load();
}

function tryPlay(el){
  try{ const promise = el.play(); if(promise && promise.catch) promise.catch(() => {}); }catch(e){}
}
const SFX_IDS = ["sfx-flowery","sfx-move","sfx-confirm","sfx-appear","sfx-sans"];
function playCue(id, file){
  if(!SAVE.volSfx) return;
  const audio = $(id);
  setAudioFile(audio, file);
  audio.volume = SAVE.volSfx / 100;
  try{ audio.currentTime = 0; }catch(e){}
  tryPlay(audio);
}
function playMove(){ playCue("sfx-move", MOVE_FILE); }
function playConfirm(){ playCue("sfx-confirm", CONFIRM_FILE); }

const TYPE_SOUNDS = {
  sans: { id:"sfx-sans", file:SANS_FILE, spares:3, pool:null, next:0 },
  text: { id:"sfx-text", file:TEXT_FILE, spares:5, pool:null, next:0 }
};
function playTypeSound(kind){
  if(!SAVE.volSfx) return;
  const cue = TYPE_SOUNDS[kind];
  if(!cue.pool){
    const first = $(cue.id);
    setAudioFile(first, cue.file);
    first.load();
    cue.pool = [first];
    for(let i = 0; i < cue.spares; i++){
      const copy = first.cloneNode(true);
      copy.removeAttribute("id");
      first.parentNode.appendChild(copy);
      copy.load();
      cue.pool.push(copy);
    }
  }
  const audio = cue.pool[cue.next];
  cue.next = (cue.next + 1) % cue.pool.length;
  audio.volume = SAVE.volSfx / 100;
  try{ audio.currentTime = 0; }catch(e){}
  tryPlay(audio);
}

// I couldn't figure out how fast sans spoke lol
const SANS_PACE = 0.5;

const SANS_HOLD = 6;
let sansCharMs = 70;
function playAppear(){
  if(!SAVE.volSfx) return;
  const audio = $("sfx-appear");
  setAudioFile(audio, APPEAR_FILE);
  audio.volume = SAVE.volSfx / 100;
  try{ audio.currentTime = 0; }catch(e){}
  tryPlay(audio);
}

function startMusic(){
  const music = $("bgm");
  if(!SAVE.volMusic || roomOn) return;
  setAudioFile(music, BGM_FILE);
  music.volume = SAVE.volMusic / 100;
  tryPlay(music);
}

// Browsers may reject the first play request while a page is opening.
// Retrying from a real user gesture keeps the background music reliable,
// including when index.html is opened directly instead of through a server.
function resumeMusicFromGesture(){
  if(!$("intro-screen").classList.contains("on") && !roomOn && $("bgm").paused)
    startMusic();
}
document.addEventListener("pointerdown", resumeMusicFromGesture);
document.addEventListener("keydown", resumeMusicFromGesture);

let droneFade = 1, droneTimer = null;
function droneVolume(){
  $("drone").volume = Math.max(0, Math.min(1, (SAVE.volMusic / 100) * droneFade));
}
function startDrone(){
  if(!SAVE.volMusic) return;
  const drone = $("drone");
  setAudioFile(drone, DRONE_FILE);
  droneFade = 1; droneVolume();
  tryPlay(drone);
}
function stopDrone(){
  const drone = $("drone");
  if(droneTimer){ clearInterval(droneTimer); droneTimer = null; }
  if(drone.paused) return;
  if(REDUCE){ drone.pause(); try{ drone.currentTime = 0; }catch(e){} return; }

  let fade = 0; const steps = 48;
  droneTimer = setInterval(() => {
    fade++;
    droneFade = Math.max(0, 1 - fade / steps);
    droneVolume();
    if(fade >= steps){
      clearInterval(droneTimer); droneTimer = null;
      drone.pause(); try{ drone.currentTime = 0; }catch(e){}
      droneFade = 1;
    }
  }, 1000/30);
}
function paintRange(el){
  const pct = (el.value - el.min) / (el.max - el.min) * 100;
  el.style.background = "linear-gradient(#fff,#fff) 0 0 / " + pct + "% 100% no-repeat, #000";
}
function backgroundOn(){
  return (SAVE.background === null || SAVE.background === undefined) ? !REDUCE : !!SAVE.background;
}
function applyBackground(){
  const on = backgroundOn(), video = $("background"), button = $("opt-background");
  document.documentElement.classList.toggle("no-background", !on);
  if(on){
    video.setAttribute("autoplay", "");
    if(video.play){ const promise = video.play(); if(promise && promise.catch) promise.catch(() => {}); }
  } else {
    video.removeAttribute("autoplay");
    try{ video.pause(); }catch(e){}
  }
  if(button) button.setAttribute("aria-checked", on ? "true" : "false");
}
function applyVolumes(){
  $("bgm").volume = SAVE.volMusic / 100;
  SFX_IDS.forEach(id => { $(id).volume = SAVE.volSfx / 100; });
  $("alt-cue").volume = SAVE.volSfx / 100;
  if(roomOn) $("alt-track").volume = SAVE.volMusic / 100;
  const music = $("vol-music"), x = $("vol-sfx");
  music.value = SAVE.volMusic; x.value = SAVE.volSfx;
  paintRange(music); paintRange(x);
}
function wireAudioPanel(){
  applyVolumes();
  applyBackground();

  $("opt-background").addEventListener("click", () => {
    SAVE.background = backgroundOn() ? 0 : 1;
    writeStore();
    applyBackground();
  });

  const sans = $("sfx-sans");
  sans.addEventListener("loadedmetadata", () => {
    if(isFinite(sans.duration) && sans.duration > 0.02)
      sansCharMs = Math.max(12, Math.round(sans.duration * 1000 * SANS_PACE));
  });
  setAudioFile(sans, SANS_FILE);
  const body = $("audio-control-body"), toggle = $("audio-toggle");
  toggle.addEventListener("click", () => {
    const opening = body.hasAttribute("hidden");
    if(opening) body.removeAttribute("hidden"); else body.setAttribute("hidden", "");
    toggle.setAttribute("aria-expanded", opening ? "true" : "false");
  });
  $("vol-music").addEventListener("input", e => {
    SAVE.volMusic = +e.target.value; writeStore(); paintRange(e.target);
    const m = $("bgm"), d = $("drone");
    m.volume = SAVE.volMusic / 100;
    droneVolume();
    if(SAVE.volMusic){
      if($("intro-screen").classList.contains("on")){ setAudioFile(d, DRONE_FILE); tryPlay(d); }
      else { setAudioFile(m, BGM_FILE); tryPlay(m); }
    } else { m.pause(); d.pause(); }
  });
  $("vol-sfx").addEventListener("input", e => {
    SAVE.volSfx = +e.target.value; writeStore(); paintRange(e.target);
    SFX_IDS.forEach(id => { $(id).volume = SAVE.volSfx / 100; });
  });

  $("vol-sfx").addEventListener("change", playConfirm);

  const unlock = () => {
    document.removeEventListener("pointerdown", unlock);
    document.removeEventListener("keydown", unlock);
    if($("intro-screen").classList.contains("on")) startDrone();
    else startMusic();
  };
  document.addEventListener("pointerdown", unlock);
  document.addEventListener("keydown", unlock);
}

const HOVER_OK = window.matchMedia("(hover: hover)");
function cueable(el){
  if(!el || el.disabled) return false;
  if(el.classList.contains("opt") || el.classList.contains("pt")) return false;
  const source = getComputedStyle(el);
  return source.visibility !== "hidden" && source.display !== "none";
}
function wireCues(){
  let hovered = null;
  document.addEventListener("mouseover", e => {
    if(!HOVER_OK.matches) return;
    const el = e.target.closest ? e.target.closest("button, summary, input[type=range]") : null;
    if(el === hovered) return;
    hovered = el;
    if(cueable(el)) try{ playMove(); }catch(err){}
  });
  document.addEventListener("click", e => {
    const el = e.target.closest ? e.target.closest("button, summary") : null;
    if(cueable(el)) try{ playConfirm(); }catch(err){}
  }, true);
}

const FLOWERY_WORD = "flowery", FLOWERY_HEX = "#ffd94a";
let flowerBuf = "";

const BLK_WORD = atob("Z2FzdGVy");
let blkBuf = "", blkOn = false;

let flowery = false;

const BALL_SHIT = "ballgame", BALL_NAME = "BALL GAME";
let ballBuf = "", ballGame = false;

function triggerBlk(){
  if(blkOn) return;
  blkOn = true;
  stopAllFrames();
  roomDriftRun(false);
  document.querySelectorAll("audio").forEach(audio => { try{ audio.pause(); }catch(e){} });
  $("gaster-blackout").classList.add("on");
  SAVE.browse = false;
  SAVE.lastSoul = null;
  clearProgress();
  setTimeout(() => { try{ location.reload(); }catch(e){} }, 3000);
}

// Jarona
function triggerFlowery(){
  const audio = $("sfx-flowery");
  if(audio){
    try{
      setAudioFile(audio, FLOWERY_FILE);
      audio.volume = SAVE.volSfx / 100;
      audio.currentTime = 0;
      const promise = audio.play();
      if(promise && promise.catch) promise.catch(() => {});
    }catch(e){}
  }
  flowery = true;
  if($("result-screen").classList.contains("on") && lastResult) computeAndShow();
  else if($("souls-screen").classList.contains("on")){ buildSoulPicker(); renderSoulBrowse(); }

}

// I don't really hate it I've just been asked for this a lot.
function iHateBallGame(soulCode, newName, relabel, newAbbr){
  const soul = SOULS[soulCode];
  if(!soul || soul.name === newName) return;
  soul.name = newName;
  if(newAbbr) soul.abbr = newAbbr;

  const entry = RENAMES[soulCode] = RENAMES[soulCode] || { name:newName, custom:{} };
  entry.name = newName;
  Object.keys(relabel || {}).forEach(from => {
    entry.custom[from.toLowerCase()] = relabel[from];
  });
  applyRenames();
}

function triggerBallGame(){
  if(ballGame) return;
  ballGame = true;
  iHateBallGame("DET", BALL_NAME, { "Determined": "Ball Gamed" }, "BLG");
  if($("result-screen").classList.contains("on") && lastResult) computeAndShow();
  else if($("souls-screen").classList.contains("on")){ buildSoulPicker(); renderSoulBrowse(); }
}

const TOP_L = {cx:1/4, w:1/2}, TOP_R = {cx:3/4, w:1/2}, BOTTOM = {cx:1/2, w:1};
const BEAM_CY = 0.5;

function show(id){
  document.querySelectorAll(".screen").forEach(screen => screen.classList.remove("on"));
  $(id).classList.add("on");
  window.scrollTo(0,0);
}
let liveTimers = [];
function runFrames(n, onFrame, done){
  if(REDUCE){ onFrame(1, n); done && done(); return; }
  let i = 0;
  const id = setInterval(() => {
    i++;
    onFrame(i / n, i);
    if(i >= n){ clearInterval(id); liveTimers = liveTimers.filter(timer => timer !== id); done && done(); }
  }, 1000/30);
  liveTimers.push(id);
  return id;
}
function stopAllFrames(){ liveTimers.forEach(clearInterval); liveTimers = []; }
const easeInOut = t => t < .5 ? 2*t*t : 1 - Math.pow(-2*t + 2, 2)/2;

function shrinkWidth(startWidth, progress){
  const even = startWidth % 2 === 0, wMin = even ? 2 : 1;
  let width = Math.round(startWidth + (wMin - startWidth) * progress);
  if((width % 2 === 0) !== even) width -= 1;
  return Math.max(wMin, width);
}
function setBeam(el, centreX, width, unit){
  const rim = width <= 2 ? 0 : Math.max(1, Math.min(unit, Math.round(width / 4)));
  el.style.width = width + "px";
  el.style.left = Math.round(centreX - width/2) + "px";
  el.style.borderLeftWidth = rim + "px";
  el.style.borderRightWidth = rim + "px";
}

function spawnSoul(done){
  const soul = $("floating-soul");
  const rect = soul.getBoundingClientRect();
  const size = rect.width, vh = window.innerHeight;
  const unit = Math.max(1, Math.round(size / 16));
  const main = $("beam-main");

  main.style.top = "0px";
  main.style.height = vh + "px";
  main.classList.add("on");

  try{ playAppear(); }catch(e){}

  runFrames(20, t => {
    setBeam(main, rect.left + size/2, Math.max(2, Math.round(2 + (size - 2) * t)), unit);
  }, () => {
    main.classList.remove("on");
    soul.classList.add("visible");

    const mid = rect.top + BEAM_CY * size;
    const specs = [
      { el:$("beam-l"), cx:rect.left + TOP_L.cx*size,  anchor:mid, w:Math.round(TOP_L.w*size),  up:true },
      { el:$("beam-r"), cx:rect.left + TOP_R.cx*size,  anchor:mid, w:Math.round(TOP_R.w*size),  up:true },
      { el:$("beam-b"), cx:rect.left + BOTTOM.cx*size, anchor:mid, w:Math.round(BOTTOM.w*size), up:false }
    ];
    specs.forEach(spec => {
      spec.el.style.top    = Math.round(spec.up ? 0 : spec.anchor) + "px";
      spec.el.style.height = Math.round(spec.up ? spec.anchor : vh - spec.anchor) + "px";
      setBeam(spec.el, spec.cx, spec.w, unit);
      spec.el.classList.add("on");
    });

    runFrames(20, progress => {
      specs.forEach(spec => setBeam(spec.el, spec.cx, shrinkWidth(spec.w, progress), unit));
    }, () => {
      specs.forEach(spec => spec.el.classList.remove("on"));
      soul.classList.add("hovering");
      done && done();
    });
  });
}

function showBackground(){
  const video = $("background");
  video.classList.add("on");
  $("credits").classList.add("on");
  stopDrone();
  startMusic();
  if(backgroundOn() && video.play) { const playPromise = video.play(); if(playPromise && playPromise.catch) playPromise.catch(() => {}); }
}

function flyToTitle(){
  const soul = $("floating-soul");
  const from = soul.getBoundingClientRect();

  $("intro-screen").classList.add("fading");
  showBackground();
  setTimeout(() => {
    $("intro-screen").classList.remove("on","fading");
    $("main-screen").classList.add("on","staged");
    window.scrollTo(0,0);

    const slot = $("main-screen-soul").getBoundingClientRect();
    const toX = slot.left + slot.width/2, toY = slot.top + slot.height/2;
    const fromX = from.left + from.width/2, fromY = from.top + from.height/2;

    soul.classList.remove("hovering");
    runFrames(22, t => {
      const eased = easeInOut(t);
      soul.style.left = Math.round(fromX + (toX - fromX) * eased) + "px";
      soul.style.top  = Math.round(fromY + (toY - fromY) * eased) + "px";
      const width = Math.round(from.width + (slot.width - from.width) * eased);
      soul.style.width = width + "px"; soul.style.height = width + "px";
      soul.style.marginLeft = (-width/2) + "px"; soul.style.marginTop = (-width/2) + "px";
    }, () => {
      soul.classList.remove("visible");
      $("main-screen-soul").classList.add("landed","hovering");
      assembleTitle();
    });
  }, REDUCE ? 0 : 260);
}

function assembleTitle(){
  setTimeout(() => {
    $("main-screen").classList.remove("staged");
    setTimeout(() => typeBlurb(() => $("title-reveal").classList.add("shown")), REDUCE ? 0 : 380);
  }, REDUCE ? 0 : 260);
}

function prepareBlurb(){
  Array.prototype.forEach.call($("blurb").children, para => {
    const full = para.textContent.trim();
    para.className = "type-line";
    para.innerHTML =
      '<span class="ghost"><span class="dialogue-asterisk">*</span>' + esc(full) + "</span>" +
      '<span class="typed"><span class="dialogue-asterisk" style="visibility:hidden">*</span><span class="tt"></span></span>';
    para.dataset.full = full;
  });
}

let blurbTimer = null, blurbDone = null;
function typeBlurb(done){
  const paras = Array.prototype.slice.call($("blurb").children);
  paras.forEach(para => para.querySelector(".typed .dialogue-asterisk").style.visibility = "visible");
  if(REDUCE){ paras.forEach(para => setTyped(para.querySelector(".tt"), para.dataset.full, para.dataset.full.length)); done && done(); return; }
  blurbDone = done;
  const max = Math.max.apply(null, paras.map(para => para.dataset.full.length));
  let i = 0;
  blurbTimer = setInterval(() => {
    i++;
    paras.forEach(para => setTyped(para.querySelector(".tt"), para.dataset.full, i));
    if(paras.some(para => i <= para.dataset.full.length && !/\s/.test(para.dataset.full.charAt(i-1)))) try{ playTypeSound("text"); }catch(e){}
    if(i >= max){ clearInterval(blurbTimer); liveTimers = liveTimers.filter(timer => timer !== blurbTimer); blurbTimer = null; blurbDone = null; done && done(); }
  }, 15);
  liveTimers.push(blurbTimer);
}
function finishBlurb(){
  if(blurbTimer === null) return false;
  clearInterval(blurbTimer); liveTimers = liveTimers.filter(timer => timer !== blurbTimer); blurbTimer = null;
  Array.prototype.forEach.call($("blurb").children, para => setTyped(para.querySelector(".tt"), para.dataset.full, para.dataset.full.length));
  const onDone = blurbDone; blurbDone = null; onDone && onDone();
  return true;
}
function revealTitleInstantly(){
  stopAllFrames();
  if(blurbTimer !== null){ clearInterval(blurbTimer); blurbTimer = null; }
  blurbDone = null;
  try{ const a = $("sfx-appear"); a.pause(); a.currentTime = 0; }catch(e){}
  showBackground();
  $("floating-soul").classList.remove("visible");
  ["beam-main","beam-l","beam-r","beam-b"].forEach(id => $(id).classList.remove("on"));
  $("intro-screen").classList.remove("on","fading");
  $("main-screen").classList.add("on"); $("main-screen").classList.remove("staged");
  $("main-screen-soul").classList.add("landed","hovering");
  Array.prototype.forEach.call($("blurb").children, para => {
    para.querySelector(".typed .dialogue-asterisk").style.visibility = "visible";
    para.querySelector(".tt").textContent = para.dataset.full;
  });
  $("title-reveal").classList.add("shown");
  window.scrollTo(0,0);
}

let introQueue = [], introPos = -1, introPhase = "before", introTyping = false, introTimer = null, introLocked = false, introFading = false;

function startIntro(){
  if(!INTRO.before.length && !INTRO.after.length){ revealTitleInstantly(); return; }
  show("intro-screen");
  introQueue = INTRO.before.slice(); introPos = -1; introPhase = "before";
  introAdvance();
}
function introAdvance(){
  if(introLocked || introFading) return;
  if(introTyping){ introSkipType(); return; }

  const el = $("goner-intro-text");
  if(!REDUCE && el.textContent.trim()){
    introFading = true;
    el.classList.add("out");
    setTimeout(() => {
      el.textContent = "";
      el.style.transition = "none";
      el.classList.remove("out");
      void el.offsetWidth;
      el.style.transition = "";
      introFading = false;
      introStep();
    }, 310);
    return;
  }
  introStep();
}
function introStep(){
  introPos++;
  if(introPos < introQueue.length){ introType(introQueue[introPos]); return; }

  if(introPhase === "before"){
    introPhase = "spawn"; introLocked = true;
    $("goner-intro-text").textContent = "";
    spawnSoul(() => {
      introPhase = "after"; introQueue = INTRO.after.slice(); introPos = -1;
      introLocked = false;
      introAdvance();
    });
    return;
  }
  introPhase = "done"; introLocked = true;
  flyToTitle();
}

// hold after a | line break, ms. gaster bullshit
function gasterDelay(ch){
  return ch === "\n" ? 420
       : ch === "."  ? 430
       : ch === ","  ? 250
       : 86;
}

function setTyped(el, full, n){
  let shown = el.firstElementChild;
  if(!shown || !shown.classList || !shown.classList.contains("typewriter-on")){
    el.textContent = "";
    shown = document.createElement("span"); shown.className = "typewriter-on";
    const tail = document.createElement("span"); tail.className = "typewriter-off";
    el.appendChild(shown); el.appendChild(tail);
  }
  shown.textContent = full.slice(0, n);
  shown.nextElementSibling.textContent = full.slice(n);
}

function freezeWidth(box, textEl, full){
  box.style.width = "";
  setTyped(textEl, full, full.length);

  const widest = document.createRange();
  widest.selectNodeContents(box);
  const rects = widest.getClientRects(), lines = new Map();
  for(let i = 0; i < rects.length; i++){
    const lineRects = rects[i];
    if(lineRects.width < 0.5) continue;
    const key = Math.round(lineRects.top);
    const cur = lines.get(key) || { l: Infinity, r: -Infinity };
    if(lineRects.left < cur.l) cur.l = lineRects.left;
    if(lineRects.right > cur.r) cur.r = lineRects.right;
    lines.set(key, cur);
  }
  let width = 0;
  lines.forEach(line => { if(line.r - line.l > width) width = line.r - line.l; });
  box.style.width = Math.ceil(width || box.getBoundingClientRect().width) + "px";
}
function layoutIntroText(){
  const soul = $("floating-soul");
  const showing = soul.classList.contains("visible");
  const optionsTop = soul.getBoundingClientRect();
  fitAbove($("goner-intro-text"), showing ? optionsTop.top : Infinity, Math.max(30, Math.round(optionsTop.height * 0.4)));
}
function introType(text){
  clearTimeout(introTimer);
  const el = $("goner-intro-text");

  freezeWidth(el, el, text);
  layoutIntroText();
  introTyping = true; setTyped(el, text, 0);
  if(REDUCE){ setTyped(el, text, text.length); introTyping = false; return; }
  let i = 0;
  (function step(){
    if(i >= text.length){ introTyping = false; return; }
    setTyped(el, text, ++i);
    const ch = text[i-1];
    introTimer = setTimeout(step, gasterDelay(ch));
  })();
}
function introSkipType(){
  clearTimeout(introTimer);
  const text = introQueue[introPos];
  setTyped($("goner-intro-text"), text, text.length);
  introTyping = false;
}

const PAYOUT = [-1.2, -0.72, -0, 0.6, 1];
const CURVE  = 0.6;
const counts = q => !q.gaster;

let MAXP = {};
function computeNormalisation(){
  MAXP = {};
  CODES.forEach(trait => {
    MAXP[trait] = 0;
    QUESTIONS.forEach(question => {
      if(!counts(question)) return;
      if(question.likert) MAXP[trait] += Math.abs(question.load[trait] || 0);
      else MAXP[trait] += Math.max(0, Math.max.apply(null, question.a.map(option => option.w[trait] || 0)));
    });
  });
}
// the curve is there to help avoid trending towards 50%
function normPct(trait, raw){
  if(!MAXP[trait]) return 50;
  let n = Math.max(-1, Math.min(1, raw / MAXP[trait]));
  n = n < 0 ? -Math.pow(-n, CURVE) : Math.pow(n, CURVE);
  return Math.max(0, Math.min(100, (n + 1) / 2 * 100));
}
function computeScores(){
  const raw = {}; CODES.forEach(trait => raw[trait] = 0);
  answers.forEach((answerIndex, qi) => {
    const question = QUESTIONS[qi];
    if(answerIndex === null || !question || !question.a[answerIndex] || !counts(question)) return;
    if(question.likert){
      const lean = answerIndex - 2;
      CODES.forEach(trait => {
        const weight = question.load[trait] || 0;
        if(weight) raw[trait] += Math.abs(weight) * PAYOUT[lean * (weight < 0 ? -1 : 1) + 2];
      });
    } else {
      const weights = question.a[answerIndex].w;
      for(const trait in weights) raw[trait] += weights[trait];
    }
  });
  const pct = {}; CODES.forEach(trait => pct[trait] = normPct(trait, raw[trait]));
  return { raw:raw, pct:pct, ranked: CODES.slice().sort((left, right) => pct[right] - pct[left]) };
}

let idx = 0, cursor = 0, answers = [], typing = false, typeTimer = null;
let optEls = [], hopTimer = null;

function pad(n){ return String(n).padStart(2,"0"); }
// i can already foresee people trying to see what happens if they just mash the same answer the whole time
function countedQuestions(){
  return QUESTIONS.filter(question => !question.gaster).length;
}
function renderQuestion(){
  const q = QUESTIONS[idx];
  const totalQ = countedQuestions();
  const doneQ = QUESTIONS.slice(0, idx).filter(item => !item.gaster).length;
  $("hud-count").style.visibility = q.gaster ? "hidden" : "visible";
  $("hud-count").textContent = pad(Math.min(doneQ + 1, totalQ)) + " / " + pad(totalQ);
  $("completion-bar-fill").style.width = (doneQ / totalQ * 100) + "%";
  $("back-button").style.visibility = idx === 0 ? "hidden" : "visible";
  $("quiz-screen").classList.toggle("gaster", !!q.gaster);
  $("quiz-screen").classList.toggle("altfont", !!q.alt);
  $("controls-hint").innerHTML = (q.likert ? "ESQUERDA / DIREITA movem &nbsp;·&nbsp; 1-5 escolhem" : "CIMA / BAIXO movem") +
                        " &nbsp;·&nbsp; Z ou ENTER confirma &nbsp;·&nbsp; X volta";
  cursor = answers[idx] !== null ? answers[idx] : (q.likert ? (SCALE - 1) / 2 : 0);
  buildOptions(q);
  typeOut(q.q);
}
function buildOptions(q){
  const wrap = $("options");
  wrap.querySelectorAll(".opt,.pt,.scale-extremes,.scale-row,.scale-labels").forEach(el => el.remove());
  wrap.classList.toggle("scale", !!q.likert);

  if(q.likert){
    const ends = document.createElement("div");
    ends.className = "scale-extremes";
    ends.innerHTML = "<span>" + esc(q.labels[0]) + "</span><span>" + esc(q.labels[SCALE-1]) + "</span>";
    const row = document.createElement("div");
    row.className = "scale-row";
    optEls = q.a.map((option, i) => {
      const button = document.createElement("button");
      button.className = "pt"; button.type = "button"; button.dataset.i = i;
      button.setAttribute("aria-label", option.t);
      button.innerHTML = '<span class="dot"></span>';
      button.addEventListener("click", () => { setCursor(i); if(!tapToSelect()) choose(i); });
      button.addEventListener("mouseenter", () => setCursor(i));
      row.appendChild(button);
      return button;
    });
    const lab = document.createElement("div");
    lab.className = "scale-labels"; lab.id = "scale-labels";
    wrap.appendChild(ends); wrap.appendChild(row); wrap.appendChild(lab);
  } else {
    optEls = q.a.map((option, i) => {
      const button = document.createElement("button");
      button.className = "opt"; button.type = "button"; button.dataset.i = i;
      button.textContent = option.t;
      button.addEventListener("click", () => { setCursor(i); if(!tapToSelect()) choose(i); });
      button.addEventListener("mouseenter", () => setCursor(i));
      wrap.appendChild(button);
      return button;
    });
  }
  wrap.style.visibility = "hidden";
  wrap.style.transition = "none";
  wrap.classList.remove("entering","leaving");
  void wrap.offsetWidth;
  wrap.style.transition = "";
  const cursorSoul = $("soul-selector");
  cursorSoul.classList.remove("on","leaving");
  cursorSoul.style.opacity = ""; cursorSoul.style.transform = "";
}
function setCursor(i, instant){
  const dir = i === cursor ? 0 : (i > cursor ? 1 : -1);
  cursor = i;
  optEls.forEach((el,n) => el.classList.toggle("sel", n === i));
  const lab = $("scale-labels");
  if(lab) lab.textContent = QUESTIONS[idx].a[i].t;
  moveCursor(i, instant ? 0 : dir);

  if(dir && !instant){ try{ playMove(); }catch(e){} }
}
function moveCursor(i, dir){
  const opt = optEls[i], c = $("soul-selector");
  if(!opt) return;
  const horiz = !!(QUESTIONS[idx] && QUESTIONS[idx].likert);
  const axis = horiz ? "X" : "Y";
  let top, left;
  if(horiz){
    top  = opt.offsetTop + opt.offsetHeight/2 - c.offsetHeight/2;
    left = opt.offsetLeft + opt.offsetWidth/2 - c.offsetWidth/2;
  } else {
    const style = getComputedStyle(opt);
    const lineHeight = parseFloat(style.lineHeight) || 28;
    const padTop = parseFloat(style.paddingTop) || 0;
    top = opt.offsetTop + padTop + lineHeight/2 - c.offsetHeight/2;
    left = QUESTIONS[idx] && QUESTIONS[idx].gaster ? opt.offsetLeft + 12 : null;
  }
  const place = () => {
    c.style.top = top + "px";
    c.style.left = left === null ? "" : left + "px";
  };
  c.classList.add("on");
  if(hopTimer !== null){
    clearInterval(hopTimer);
    liveTimers = liveTimers.filter(timer => timer !== hopTimer);
    hopTimer = null;
    c.style.opacity = "";
  }
  if(REDUCE || !dir){ place(); c.style.transform = "none"; return; }

  const OUT = 8, BACK = 9, nOut = 2, nBack = 3;
  hopTimer = runFrames(nOut + nBack, (t, f) => {
    let off;
    if(f <= nOut){
      off = dir * OUT * (f / nOut);
    } else {
      if(f === nOut + 1) place();
      off = dir * -BACK * (1 - easeInOut((f - nOut) / nBack));
    }
    c.style.transform = "translate" + axis + "(" + Math.round(off) + "px)";
  }, () => {
    c.style.transform = "translate" + axis + "(0)";
    hopTimer = null;
  });
}
function layoutGasterText(){
  const q = QUESTIONS[idx], t = $("questions-text");
  if(!q || !q.gaster){ t.style.top = ""; return; }
  fitAbove(t, $("options").getBoundingClientRect().top, 28);
}
function typeOut(text){
  clearTimeout(typeTimer);
  const el = $("questions-type");
  const isGaster = !!(QUESTIONS[idx] && QUESTIONS[idx].gaster);
  const isSans  = !!(QUESTIONS[idx] && QUESTIONS[idx].alt);
  $("question-asterisk").style.visibility = "visible";
  if(isGaster) freezeWidth($("questions-text"), el, text);
  else { $("questions-text").style.width = ""; setTyped(el, text, text.length); }
  layoutGasterText();
  typing = true; setTyped(el, text, 0);
  if(REDUCE){ setTyped(el, text, text.length); finishTyping(); return; }
  let i = 0;
  (function step(){
    if(i >= text.length){ finishTyping(); return; }
    setTyped(el, text, ++i);
    const ch = text[i-1];

    if(isSans && !/\s/.test(ch)) try{ playTypeSound("sans"); }catch(e){}
    else if(!isGaster && !isSans && !/\s/.test(ch)) try{ playTypeSound("text"); }catch(e){}
    typeTimer = setTimeout(step, isGaster ? gasterDelay(ch)
                               : isSans ? (ch === "?" || ch === "!" ? sansCharMs * SANS_HOLD : sansCharMs)
                               : (ch === "." || ch === ",") ? 110 : 14);
  })();
}
function finishTyping(){
  typing = false;
  if(fuOn) return;
  const q = QUESTIONS[idx], opts = $("options");
  opts.style.visibility = "visible";
  if(q && q.gaster && !REDUCE){
    opts.style.transition = "none";
    opts.classList.add("entering");
    void opts.offsetWidth;
    opts.style.transition = "";
    opts.classList.remove("entering");
    setCursor(cursor, true);
    slideCursorIn();
  } else {
    setCursor(cursor, true);
  }
}

function slideCursorIn(){
  const soul = $("soul-selector"), D = 56;
  if(hopTimer !== null){ clearInterval(hopTimer); liveTimers = liveTimers.filter(timer => timer !== hopTimer); }
  soul.style.opacity = "0";
  hopTimer = runFrames(9, t => {
    const eased = easeInOut(t);
    soul.style.transform = "translateX(" + Math.round(-D * (1 - eased)) + "px)";
    soul.style.opacity = String(Math.min(1, t * 1.7));
  }, () => {
    soul.style.transform = "translateX(0)"; soul.style.opacity = "";
    hopTimer = null;
  });
}

function skipTyping(){
  if(!typing) return false;
  clearTimeout(typeTimer);
  const text = fuOn ? fuList[fuPos] : QUESTIONS[idx].q;
  setTyped($("questions-type"), text, text.length);
  finishTyping();
  return true;
}

const ROOM_AT   = 57;
const ROOM_ODDS = 0.02;

const ROOM_W = 252, ROOM_H = 387;
const ROOM_PAL = ["#612c61","#e02040","#a00080","#c00080","#202040","#402080"];

const ROOM_ART = "014,15,4g,5k|00,29,14,3c|05k,29,14,3c|028,6p,28,42";

const ROOM_LV  = "21j,g,1,1|216,h,1,1|21b,h,1,2|2l,r,1,1|2a,u,1,1|2w,u,1,1|2t,w,2,1|2o,x,1,1|2d,10,1,4|2k,11,1,2|2h,12,1,1|2a,13,1,1|28,14,2,1|26,15,2,1|2h,16,2,1|2w,16,5,1|2o,17,6,1|3n,0,b,1|3m,1,1,1|3y,1,1,1|3l,2,1,p|3z,2,1,j|31k,g,2,1|31f,h,4,1|316,i,1,2|31c,i,3,1|31b,j,1,2|310,k,6,1|31a,l,1,2|317,n,3,1|3x,o,a,1|3x,p,1,6|3k,r,1,1|3c,s,8,1|3a,t,2,1|39,u,1,7|3w,v,1,2|3v,w,1,1|3p,x,6,1|3n,y,2,1|3n,z,1,4|38,11,1,2|35,13,3,1|3h,13,1,2|3k,13,1,1|3o,13,2,1|31,14,4,1|3d,14,1,2|3l,14,2,1|3q,14,3,1|31,15,1,1|3c,15,1,2|3i,15,1,1|3n,15,3,1|3t,15,3,1|30,16,1,2|33,16,4,1|39,16,3,1|3j,16,1,2|3q,16,1,1|32,17,1,1|38,17,1,1|3f,17,4,1|4n,1,b,n|4m,2,1,12|4y,2,1,m|417,f,f,1|417,g,c,1|417,h,4,4|41c,h,3,1|416,k,1,4|4z,l,7,3|417,l,3,2|4n,o,a,6|4k,s,2,8|4c,t,8,4|4b,u,1,c|4n,u,9,2|4a,v,1,7|4n,w,6,1|4c,x,2,1|4f,x,5,4|4n,x,1,1|4c,y,1,7|4e,y,1,a|4l,10,1,4|49,11,1,3|4f,11,2,6|4i,11,2,4|48,13,1,1|4n,13,1,2|45,14,3,1|4a,14,1,2|4k,14,1,4|4o,14,2,1|42,15,4,1|48,15,2,1|4h,15,1,1|4j,15,1,1|4l,15,2,3|4q,15,3,1|41,16,2,1|47,16,2,1|4d,16,1,2|4n,16,3,1|4r,16,5,1|41,17,1,1|43,17,5,1|49,17,4,1|4n,17,1,1|4u,17,2,1|5e,x,1,1|5d,y,1,2|5k,10,1,1|5h,11,1,1|5a,12,1,1;2j,0,1j,m|2i,1,1,k|222,1,1,16|28,4,a,h|27,5,1,g|223,e,b,l|22e,f,1,j|21,g,6,5|20,h,1,l|21,l,5,1|21,m,4,h|2k,m,1i,2|2k,o,6,1|216,o,w,1|2k,p,5,e|217,p,v,i|25,r,1,c|2j,r,1,c|26,s,d,b|2p,x,1,6|216,x,1,e|2q,y,g,5|223,z,9,7|2t,13,d,7|223,16,8,1|217,17,t,3|2u,1a,c,1|217,1a,s,1|36,l,d,7|35,m,1,5|3j,m,1,5|3q,o,g,a|3p,p,1,8|316,p,1,8;11,0,h,7|10,1,1,5|1i,1,1,5;116,0,h,8|115,1,1,6|11n,1,1,6|1t,8,j,1|1s,9,j,3|14,a,h,k|13,b,1,7|1l,b,1,j|1t,c,j,1|1x,d,x,6|1m,e,b,g|11u,e,1,9|11,j,3,b|1x,j,1,1|11b,j,j,1|10,k,1,9|11c,k,i,4|11c,o,f,h|11r,p,i,g|1x,q,1,p|11b,q,1,p|129,q,1,h|1y,r,d,o|1n,u,a,k|1k,v,3,t|11c,15,e,1|126,15,3,1|11c,16,d,2|127,16,2,2|11c,18,9,1|11c,19,8,5|1j,1b,1,c|14,1c,f,b|13,1d,1,9|1n,1e,2,2|1r,1e,6,1|11c,1e,5,1|1n,1g,1,g|1o,1m,c,a|110,1n,1,8|1l,1o,2,7|1m,1v,1,1|315,7,1,1|3s,c,1,2|3m,d,1,1|3r,d,1,1|3t,d,4,1|33,i,1,1|3y,j,d,8|3x,k,1,6|31b,k,1,6|31u,n,1,2|31r,o,3,1|31v,o,1,1|3f,u,8,1|31q,15,g,9|31p,16,1,7|326,16,1,7|3p,1e,2,1|31h,1e,2,1";
const ROOM_FC  = "00000000100000/00000000120000/00000000122000/00000111112000/00004411222111/00014444122111/00011434122222/00011444202020/11112112222100/02212220020000/00222222200000/00001120100000/00001122000000/00001120000000";
const ROOM_S   = "KFdlbGwsIHRoZXJlIGlzIGEgbWFuIGhlcmUuKQooSGUgb2ZmZXJlZCB5b3Ugc29tZXRoaW5nLikKWW91IGdvdCB0aGUgZWdnLgptYW4ub2dnCnNuZF9lZ2cud2F2";
const ROOM_TOK = "002200/031120/411112/211112/211112/251152/022220";
const ROOM_TOK_PAL = ["#ffffff", "#2a2a2a", "#3c1005", "#3c041f", "#a6aba9"];
const ROOM_HIT = [96,125,209,182];

let roomBits = null;
function roomStrings(){
  if(!roomBits){ try{ roomBits = atob(ROOM_S).split("\n"); }catch(e){ roomBits = []; } }
  return roomBits;
}

function roomPaths(list){
  const byCol = {};
  list.split("|").forEach(entry => {
    const colour = entry.charCodeAt(0) - 48;
    const parts = entry.slice(1).split(",");
    const x0 = parseInt(parts[0],36), y = parseInt(parts[1],36), w = parseInt(parts[2],36), h = parseInt(parts[3],36);
    (byCol[colour] = byCol[colour] || []).push("M"+x0+" "+y+"h"+w+"v"+h+"h-"+w+"z");
  });
  let out = "";
  for(const colour in byCol) out += '<path fill="' + ROOM_PAL[colour] + '" d="' + byCol[colour].join("") + '"/>';
  return out;
}

let roomLayers = null, roomTick = null;

function roomDrift(seconds){
  if(!roomLayers) return;
  const TAU = Math.PI * 2;
  const magentaX = Math.round(8.251  +       Math.cos((seconds - 1.12) / 3.02 * TAU));
  const magentaY = Math.round(15.251 +       Math.cos((seconds - 4.40) / 5.04 * TAU));
  const redX = Math.round(23.202 + 0.6 * Math.cos((seconds - 3.76) / 3.52 * TAU));
  const redY = Math.round(0.202  + 0.6 * Math.cos((seconds - 6.40) / 6.04 * TAU));
  const spots = [94, 95, 40 + 2*magentaX, 1 + 2*magentaY, 2*redX - 6, 2*redY + 63, 40 + 2*redX, 1 + 2*redY];
  for(let i = 0; i < roomLayers.length; i++)
    roomLayers[i].setAttribute("transform",
      "translate(" + spots[i*2] + " " + spots[i*2+1] + ") scale(2)");
}
function roomDriftRun(on){
  if(roomTick !== null){ cancelAnimationFrame(roomTick); roomTick = null; }
  if(!on || REDUCE) return;
  let start = null, last = -1;
  const step = ts => {
    if(start === null) start = ts;
    const frame = Math.floor((ts - start) / (1000/30));
    if(frame !== last){ last = frame; roomDrift((ts - start) / 1000); }
    roomTick = requestAnimationFrame(step);
  };
  roomTick = requestAnimationFrame(step);
}
function buildRoom(){
  if($("room-between-art").firstChild) return;
  let inner = roomPaths(ROOM_ART);

  ROOM_LV.split(";").forEach(layer => {
    inner += '<g class="sl" transform="translate(0 0) scale(2)">' + roomPaths(layer) + '</g>';
  });
  $("room-between-art").innerHTML =
    '<svg viewBox="0 0 ' + ROOM_W + ' ' + ROOM_H + '" shape-rendering="crispEdges" aria-hidden="true">' + inner + '</svg>';
  roomLayers = $("room-between-art").querySelectorAll("g.sl");
  roomDrift(0);

  const paths = ["","","",""];
  ROOM_FC.split("/").forEach((row, y) => { for(let x0=0;x0<row.length;x0++){ const ink = +row[x0];
    if(ink) paths[ink-1] += "M"+x0+" "+y+"h1v1h-1z"; } });
  const ink = ["#fcfefc","#acaeb4","#acfee4","#000000"];
  let svg = '<svg viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">';
  [3,1,0,2].forEach(slot => { if(paths[slot]) svg += '<path fill="'+ink[slot]+'" d="'+paths[slot]+'"/>'; });
  svg += '</svg>';
  document.querySelectorAll(".corner-flourish").forEach(el => el.innerHTML = svg);
  window.addEventListener("resize", placeRoomHitbox);
}
function placeRoomHitbox(){
  const art = $("room-between-art"), hit = $("room-between-hitbox");
  if(!art.firstChild) return;
  const rect = art.getBoundingClientRect();
  const scaleX = rect.width / ROOM_W, scaleY = rect.height / ROOM_H;
  hit.style.left   = Math.round(rect.left + ROOM_HIT[0]*scaleX) + "px";
  hit.style.top    = Math.round(rect.top  + ROOM_HIT[1]*scaleY) + "px";
  hit.style.width  = Math.round((ROOM_HIT[2]-ROOM_HIT[0])*scaleX) + "px";
  hit.style.height = Math.round((ROOM_HIT[3]-ROOM_HIT[1])*scaleY) + "px";
}

function drawToken(){
  const el = $("room-between-token");
  if(el.firstChild) return;
  const paths = ["","","","",""];
  ROOM_TOK.split("/").forEach((row, y) => { for(let x0=0;x0<row.length;x0++){ const ink = +row[x0];
    if(ink) paths[ink-1] += "M"+x0+" "+y+"h1v1h-1z"; } });
  let svg = '<svg viewBox="0 0 6 7" shape-rendering="crispEdges" aria-hidden="true">';
  paths.forEach((path, ink) => { if(path) svg += '<path fill="'+ROOM_TOK_PAL[ink]+'" d="'+path+'"/>'; });
  el.innerHTML = svg + '</svg>';
}

let roomOn = false, roomStep = -1, roomTyping = false, roomTimer = null, roomBack = 0;
function roomEnter(){
  if(roomOn) return;
  roomOn = true; roomBack = idx;

  if(document.activeElement && document.activeElement.blur) document.activeElement.blur();
  buildRoom();
  $("room-between").classList.add("on");
  $("deltarune-text-box").classList.remove("on");
  $("him-dialogue").textContent = "";
  roomStep = -1;
  roomDriftRun(true);
  requestAnimationFrame(placeRoomHitbox);
  const track = $("alt-track"), s = roomStrings();
  $("bgm").pause();
  if(SAVE.volMusic && s[3]){ setAudioFile(track, s[3]); track.volume = SAVE.volMusic/100; tryPlay(track); }
}
function roomTap(){
  const lines = roomStrings();
  if(roomTyping){ clearTimeout(roomTimer); setTyped($("him-dialogue"), lines[roomStep], lines[roomStep].length);
                   roomTyping = false; return; }
  roomStep++;
  if(roomStep >= 3){ roomLeave(); return; }
  $("deltarune-text-box").classList.add("on");
  const text = lines[roomStep];
  setTyped($("him-dialogue"), text, 0);
  if(roomStep === 2){ SAVE.egg = 1; writeStore(); }
  if(roomStep === 2 && SAVE.volSfx && lines[4]){
    const cue = $("alt-cue"); setAudioFile(cue, lines[4]); cue.volume = SAVE.volSfx/100;
    try{ cue.currentTime = 0; }catch(e){} tryPlay(cue);
  }
  roomTyping = true;
  let i = 0;
  (function step(){
    if(i >= text.length){ roomTyping = false; return; }
    setTyped($("him-dialogue"), text, ++i);
    if(roomStep < 2 && !/\lines/.test(text.charAt(i-1))) try{ playTypeSound("text"); }catch(e){}
    roomTimer = setTimeout(step, 26);
  })();
}
function roomLeave(){
  $("deltarune-text-box").classList.remove("on");
  $("room-between-veil").classList.add("on");
  const track = $("alt-track");
  const fade = setInterval(() => {
    track.volume = Math.max(0, track.volume - (SAVE.volMusic/100)/26);
    if(track.volume <= 0.001){ clearInterval(fade); track.pause(); }
  }, 1000/30);
  setTimeout(() => {
    track.pause(); try{ track.currentTime = 0; }catch(e){}
    roomOn = false; roomStep = -1;
    roomDriftRun(false);
    $("room-between").classList.remove("on");
    idx = Math.min(roomBack, QUESTIONS.length - 1);
    show("quiz-screen"); renderQuestion();
    startMusic();
    const veil = $("room-between-veil");
    veil.style.transition = "none"; veil.classList.remove("on");
    void veil.offsetWidth; veil.style.transition = "";
  }, 1000);
}
function maybeRoom(from, target){
  if(SAVE.egg) return false;
  const lower = ROOM_AT - 1, b = ROOM_AT;
  if((from === lower && target === b) || (from === b && target === lower)){
    if(Math.random() < ROOM_ODDS){ roomEnter(); return true; }
  }
  return false;
}

let leaving = false;
let fuOn = false, fuList = null, fuPos = -1, fuAfter = null;
function startFollowUps(list, after){
  fuOn = true; fuList = list; fuAfter = after; fuPos = 0;
  $("next-button").style.visibility = "hidden";
  $("back-button").style.visibility = "hidden";
  $("controls-hint").style.visibility = "hidden";
  fuShow();
}
function fuShow(){
  const box = $("options");
  Array.prototype.slice.call(box.children).forEach(child => { if(child.id !== "soul-selector") child.remove(); });
  optEls = [];
  box.style.visibility = "hidden";
  $("soul-selector").classList.remove("on");
  typeOut(fuList[fuPos]);
}
function fuNext(){
  fuPos++;
  if(fuPos >= fuList.length){
    fuOn = false; fuList = null; fuPos = -1;
    $("next-button").style.visibility = "";
    $("controls-hint").style.visibility = "";
    const after = fuAfter; fuAfter = null;
    after && after();
    return;
  }
  fuShow();
}
function choose(i){
  if(leaving) return;
  if(skipTyping()) return;
  try{ playConfirm(); }catch(e){}
  answers[idx] = i;
  const q = QUESTIONS[idx];
  const lean = answerLean();
  const fuMatch = [];
  if(q && q.gaster && q.fu && lean !== null && lean !== "mixed"){
    const answerText = (q.a[i] && q.a[i].t ? q.a[i].t : "").trim().toUpperCase();
    q.fu.forEach(followUp => {
      if(followUp.c === "S" || (followUp.c === "Y" ? answerText === "SIM" : answerText === "NÃO"))
        fuMatch.push(followUp.t);
    });
  }
  const advance = () => {
    if(idx < QUESTIONS.length - 1){
      const from = idx; idx++;
      saveProgress();
      if(maybeRoom(from, idx)) return;
      renderQuestion();
    }
    else computeAndShow();
  };

  if(q && q.gaster && !REDUCE){
    leaving = true;
    $("options").classList.add("leaving");
    $("soul-selector").classList.add("leaving");
    setTimeout(() => {
      leaving = false;
      $("options").classList.remove("leaving");
      $("soul-selector").classList.remove("leaving");
      if(fuMatch.length) startFollowUps(fuMatch, advance); else advance();
    }, 310);
    return;
  }
  if(fuMatch.length) startFollowUps(fuMatch, advance); else advance();
}
function goBack(){
  if(fuOn) return;
  if(idx > 0){
    const from = idx; idx--;
    saveProgress();
    if(maybeRoom(from, idx)) return;
    renderQuestion();
  }
}

let lastResult = null;
function answerLean(){
  const picks = [];

  QUESTIONS.forEach((question, i) => {
    if(question.gaster || !question.likert) return;
    picks.push(answers[i]);
  });
  const half = picks.length / 2;

  if(!picks.length || picks.some(pick => pick === null || pick === undefined)) return null;
  if(picks.length % 2 === 0 && picks.slice(0, half).every(pick => pick === 0) && picks.slice(half).every(pick => pick === 4)) return "all-switch";
  if(picks.every(pick => pick === 0)) return "all-disagree";
  if(picks.every(pick => pick === 2)) return "all-neutral";
  if(picks.every(pick => pick === 4)) return "all-agree";
  if(picks.every(pick => pick <= 1)) return "disagreeing";
  if(picks.every(pick => pick >= 3)) return "agreeing";
  return "mixed";
}
const SPECIAL_SCREENS = { "all-disagree":"special-disagree", "all-neutral":"special-neutral", "all-agree":"special-agree", "all-switch":"special-switch" };
const SPECIAL_SKIN_DEFAULT = {
  trait: "N U L A",
  color: 'SEM ALMA &nbsp;·&nbsp; #??????',
  tag:   "Não tendo nada de seu, apenas esperará para ser um vaso para algo maior.",
  conf:  "Não há nada para medir. Um vaso sem alma é apenas uma jaula com partes humanas.",
  border: "#ffffff", accent: "#c9c9c9",
  glow: "drop-shadow(0 0 12px #ffffff)",
  rim: "#ffffff",
  split: null, bars: null,
  note: "Está vazio. Espera pelo seu desejo.",
  flip: true
};
const SPECIAL_SKINS = {
  "special-switch": {
    trait: "{PAT:NINTENDO} {DET:SWITCH}",
    color: 'ALMA EXCLUSIVA DO SWITCH &nbsp;·&nbsp; #FF0000 / #42FCFF',
    tag:   "Você escolheu equilibrar a balança, mas suas virtudes se dispersam.",
    conf:  "Você se dividiu ao meio. O aparelho fez duas leituras e se recusa a tirar a média delas.",
    border: "#ffffff",
    glow: "drop-shadow(0 0 12px #ffffff)",
    split: ["#42fcff", "#ff0000"],
    rim: "#ffffff",
    bars: { PAT: 50, DET: 50 },
    note: "Está... cheia de algo?",
    flip: false
  }
};

function buildBars(container, rows){
  container.innerHTML = "";
  const fills = rows.map(row => {
    const line = document.createElement("div");
    line.className = "row";
    line.innerHTML =
      '<span class="soul-name" style="color:' + readable(row.hex) + '" title="' + esc(row.name) + '">' +
        '<span class="soul-name-full">' + esc(row.name) + "</span>" +
        '<span class="soul-name-abbreviated">' + esc(row.abbr) + "</span>" +
      "</span>" +
      '<span class="trait-bar"><span class="trait-bar-filling" style="background:' + row.hex + '"></span></span>' +
      '<span class="percentage">' + row.label + "</span>";
    container.appendChild(line);
    return line.querySelector(".trait-bar-filling");
  });
  requestAnimationFrame(() => fills.forEach((fill, i) => { fill.style.width = rows[i].width + "%"; }));
}

function computeAndShow(){
  const lean = answerLean();
  const special = SPECIAL_SCREENS[lean];

  if(special){
    const skin = Object.assign({}, SPECIAL_SKIN_DEFAULT, SPECIAL_SKINS[special] || {});
    const soulEl = $("monster-soul");

    if(skin.split) fillSoulSplit(soulEl, skin.split[0], skin.split[1], skin.rim);
    else fillSoul(soulEl, skin.rim);
    
    soulEl.style.filter = skin.glow;
    soulEl.style.transform = skin.flip ? "scaleY(-1)" : "none";
    $("special-trait").innerHTML = soulText(skin.trait);
    $("special-color").innerHTML   = skin.color;
    $("special-tag").textContent   = skin.tag;
    $("special-conf").textContent  = skin.conf;
    $("special-note").innerHTML = soulText(skin.note);
    $("special-box").style.borderColor = skin.border;
    $("special-box").style.setProperty("--accent", skin.accent);

    Object.keys(SPECIAL_SCREENS).forEach(key => $(SPECIAL_SCREENS[key]).classList.remove("on"));
    $(special).classList.add("on");

    buildBars($("special-bars"), CODES.map(trait => {
      const pct = (skin.bars && skin.bars[trait]) || 0;
      return {
        name: SOULS[trait].name,
        abbr: SOULS[trait].abbr || trait,
        hex: pct ? SOULS[trait].hex : "#3a3a3a",
        label: pct + "%", width: String(pct)
      };
    }));

    applyRenames();
    show("special-screen");
    saveResult();
    return;
  }

  const scores = computeScores();
  lastResult = scores;
  const top = scores.ranked[0], second = scores.ranked[1], low = scores.ranked[CODES.length-1];
  const soul = SOULS[top];
  const gap = scores.pct[top] - scores.pct[second];

  $("res-box").style.setProperty("--accent", readable(soul.hex));
  $("res-box").style.borderColor = soul.hex;
  $("results-soul").style.color = soul.hex;
  $("results-soul").style.filter = "drop-shadow(0 0 12px " + soul.hex + ")";
  $("results-soul").classList.add("hovering");
  $("results-trait").textContent = soul.name;
  $("results-trait").style.color = readable(soul.hex);
  $("results-color").textContent = soul.label + " ALMA  ·  " + soul.hex.toUpperCase();
  $("results-tag").innerHTML = soul.tag;

  $("results-conf").textContent =
    (lean === "disagreeing" || lean === "agreeing") ? "VOCÊ TEM OPINIÕES MUITO FORTES. EU GOSTO DE VOCÊ!"
  : gap < 3  ? "Foi por pouco. " + SOULS[second].name.toLowerCase() + " terminou " + gap.toFixed(1) + " pontos atrás. Respostas um pouco diferentes poderiam gerar outro resultado"
  : gap < 8  ? "Um resultado claro, mas não avassalador: " + SOULS[second].name.toLowerCase() + " vem logo atrás, " + gap.toFixed(1) + " pontos abaixo."
             : "Um resultado decisivo: " + gap.toFixed(1) + " pontos à frente de " + SOULS[second].name.toLowerCase() + ".";

  const rows = scores.ranked.map(trait => ({
    name: SOULS[trait].name, abbr: SOULS[trait].abbr || trait, hex: SOULS[trait].hex,
    label: scores.pct[trait].toFixed(0) + "%", width: scores.pct[trait].toFixed(1)
  }));
  if(flowery) rows.push({ name:"FLORESCÊNCIA", abbr:"FLW", hex:FLOWERY_HEX, label:"1%", width:"1" });
  buildBars($("bars"), rows);

  $("h-what").textContent = "O que é " + soul.name.toLowerCase() + "?";
  $("res-what").innerHTML   = soul.what.join("");
  $("res-shadow").innerHTML = soul.shadow.join("");
  $("h-confuse").textContent = soul.confuse && SOULS[soul.confuse]
    ? "Frequentemente confundida com " + SOULS[soul.confuse].name.toLowerCase() : "Em que ela difere";
  $("res-confuse").innerHTML = soul.confuseText.join("");
  const pairTexts = soul.pair && soul.pair[second];
  $("res-second").innerHTML =
    (pairTexts && pairTexts.length
      ? '<p>Sua segunda virtude mais forte é <strong style="color:' + readable(SOULS[second].hex) + '">' + esc(SOULS[second].name) + "</strong>, com " + scores.pct[second].toFixed(0) + "%.</p>" +
        pairTexts.join("")
      : '<p>Sua segunda virtude mais forte é <strong style="color:' + readable(SOULS[second].hex) + '">' + esc(SOULS[second].name) + "</strong>, com " +
        scores.pct[second].toFixed(0) + "%. Isso faz da sua uma " + esc(soul.name.toLowerCase()) + " " + SOULS[second].second + "</p>") +
    '<p style="color:#9a9a9a">Sua virtude menos presente é ' + esc(SOULS[low].name.toLowerCase()) + " (" + scores.pct[low].toFixed(0) + "%). " +
    "Claro, ninguém pode ser perfeito em tudo.</p>";

  const tok = $("room-between-token");
  if(SAVE.egg){ drawToken(); tok.removeAttribute("hidden"); delete SAVE.egg; }
  else tok.setAttribute("hidden", "");

  applyRenames();
  show("result-screen");

  SAVE.lastSoul = top;
  SAVE.browse = true;

  saveResult();
  applySoulColour(top);
}

function cardWrap(ctx, text, maxW){
  const out = [];
  String(text).split("\n").forEach(segment => {
    let cur = "";
    segment.split(" ").forEach(word => {
      const grown = cur ? cur + " " + word : word;
      if(ctx.measureText(grown).width <= maxW) cur = grown;
      else { if(cur) out.push(cur); cur = word; }
    });
    out.push(cur);
  });
  return out;
}

let soulPick = null, soulsReturn = "result-screen";

function soulsOpen(from){
  soulsReturn = from || "result-screen";
  soulPick = null;
  buildSoulPicker();
  renderSoulBrowse();
  show("souls-screen");
}
function soulsClose(){
  show(soulsReturn);
  applySoulColour(SAVE.lastSoul || "DET");
}
function buildSoulPicker(){
  const host = $("soul-picker");
  host.innerHTML = "";
  CODES.forEach(code => {
    const soul = SOULS[code];
    if(!soul) return;
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "soul-chip";
    chip.dataset.code = code;
    chip.setAttribute("aria-pressed", "false");
    chip.style.setProperty("--soul", soul.hex);
    chip.style.setProperty("--soulink", readable(soul.hex));
    chip.innerHTML = '<span class="chip-heart"></span><span class="chip-name"></span>';
    chip.querySelector(".chip-name").textContent = soul.name;
    fillSoul(chip.querySelector(".chip-heart"));
    chip.addEventListener("click", () => pickSoul(code));
    host.appendChild(chip);
  });
}
function pickSoul(code){
  soulPick = (soulPick === code) ? null : code;
  renderSoulBrowse();
}
function renderSoulBrowse(){
  document.querySelectorAll("#soul-picker .soul-chip").forEach(chip => {
    const on = chip.dataset.code === soulPick;
    chip.classList.toggle("picked", on);
    chip.setAttribute("aria-pressed", on ? "true" : "false");
  });

  document.querySelectorAll("#souls-body .soul-entry").forEach(entry => {
    entry.classList.toggle("on", entry.dataset.code === soulPick);
  });

  if(!soulPick){
    $("souls-hint").textContent = "Escolha uma alma para ler sobre ela.";
    applySoulColour(SAVE.lastSoul || "DET");
  } else {
    $("souls-hint").textContent = "Escolha outra alma para trocar para ela.";
    applySoulColour(soulPick);
  }
}

function drawShareCard(){
  const canvas = $("share-image-card"), scores = lastResult, soul = SOULS[scores.ranked[0]];
  const rows = scores.ranked.length + (flowery ? 1 : 0);
  const cardW = 460;
  const measure = canvas.getContext("2d");
  measure.font = '16px "Determination Mono", monospace';
  const tag = cardWrap(measure, soul.tagPlain, cardW - 76);
  const tagY = 60 + 96 + 87;
  const barsTop = tagY + tag.length * 22 + 8;
  const eggOn = !$("room-between-token").hasAttribute("hidden");
  const cardH = barsTop + rows * 34 + 66 + (eggOn ? 18 : 0);
  canvas.width = cardW * 2; canvas.height = cardH * 2;
  canvas.style.aspectRatio = cardW + " / " + cardH;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, cardW, cardH);
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 4; ctx.strokeRect(7, 7, cardW - 14, cardH - 14);

  ctx.textAlign = "center";
  ctx.fillStyle = "#8a8a8a"; ctx.font = '15px "Determination Mono", monospace';
  ctx.fillText("EXTRATOR DE VIRTUDES DA ALMA", cardW / 2, 42);

  const unit = 6, soulPx = 16 * unit;
  const soulCanvas = document.createElement("canvas"); soulCanvas.width = soulPx; soulCanvas.height = soulPx;
  const soulCtx = soulCanvas.getContext("2d"); soulCtx.fillStyle = soul.hex;
  SOUL_ROWS.forEach((spans, ry) => spans.forEach(span =>
    soulCtx.fillRect(span[0] * unit, ry * unit, (span[1] - span[0] + 1) * unit, unit)));
  ctx.save(); ctx.shadowColor = soul.hex; ctx.shadowBlur = 16;
  ctx.drawImage(soulCanvas, Math.round(cardW / 2 - soulPx / 2), 60);
  ctx.restore();

  ctx.fillStyle = readable(soul.hex); ctx.font = '31px "Determination Mono", monospace';
  ctx.fillText(soul.name, cardW / 2, 60 + soulPx + 37);
  ctx.fillStyle = "#bbb"; ctx.font = '15px "Determination Mono", monospace';
  ctx.fillText(soul.label + " ALMA", cardW / 2, 60 + soulPx + 60);
  ctx.fillStyle = "#dedede"; ctx.font = '16px "Determination Mono", monospace';
  tag.forEach((line, i) => {
    const baseY = tagY + i * 22;
    ctx.save();
    ctx.transform(1, 0, -0.18, 1, 0.18 * baseY, 0);
    ctx.fillText(line, cardW / 2, baseY);
    ctx.restore();
  });

  let y = barsTop;
  const padX = 28, bw = cardW - 2 * padX, nameW = 152, pctW = 44;
  ctx.font = '15px "Determination Mono", monospace';
  const bar = (name, hex, pct, label) => {
    ctx.textAlign = "left"; ctx.fillStyle = readable(hex); ctx.fillText(name, padX, y + 13);
    ctx.fillStyle = "#1d1d1d"; ctx.fillRect(padX + nameW, y, bw - nameW - pctW, 16);
    ctx.fillStyle = hex; ctx.fillRect(padX + nameW, y, (bw - nameW - pctW) * Math.min(100, pct) / 100, 16);
    ctx.textAlign = "right"; ctx.fillStyle = "#eee"; ctx.fillText(label, padX + bw, y + 13);
    y += 34;
  };
  scores.ranked.forEach(trait => bar(SOULS[trait].name, SOULS[trait].hex, scores.pct[trait], scores.pct[trait].toFixed(0) + "%"));
  if(flowery) bar("FLORESCÊNCIA", FLOWERY_HEX, 1, "1%");

  y += 2;
  if(eggOn) y += 18;
  ctx.strokeStyle = "#333"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(padX, y + 0.5); ctx.lineTo(cardW - padX, y + 0.5); ctx.stroke();
  if(eggOn){
    const eggPx = 4, eggRows = ROOM_TOK.split("/");
    const eggX = cardW - padX - 6 * eggPx - 8, eggY = y - 7 * eggPx;
    eggRows.forEach((row, ry) => { for(let cx = 0; cx < row.length; cx++){
      const value = +row[cx];
      if(value){ ctx.fillStyle = ROOM_TOK_PAL[value - 1]; ctx.fillRect(eggX + cx * eggPx, eggY + ry * eggPx, eggPx, eggPx); }
    }});
  }
  ctx.textAlign = "center"; ctx.fillStyle = "#8a8a8a"; ctx.font = '14px "Determination Mono", monospace';
  ctx.fillText("undertale.jadenthejaded.uk", cardW / 2, y + 32);
}
function shareOpen(){
  if(!lastResult) return;
  const draw = () => { drawShareCard(); $("share-note").textContent = ""; $("share-overlay").classList.add("on"); };
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(draw, draw); else draw();
}
function shareClose(){ $("share-overlay").classList.remove("on"); }
function creditsOpen(){ $("credits-overlay").classList.add("on"); }
function creditsClose(){ $("credits-overlay").classList.remove("on"); }
function contactOpen(){ $("contact-overlay").classList.add("on"); }
function contactClose(){ $("contact-overlay").classList.remove("on"); }

function resultText(){
  const scores = lastResult, top = scores.ranked[0];
  let out = "MINHA ALMA: " + SOULS[top].name + " (" + SOULS[top].label + ")\n\"" + SOULS[top].tagPlain + "\"\n\n";
  scores.ranked.forEach(trait => { out += SOULS[trait].name.padEnd(14) + " " + scores.pct[trait].toFixed(0) + "%\n"; });
  if(flowery) out += "FLORESCÊNCIA".padEnd(14) + " 1%\n";
  return out.trim();
}
function buildReview(){
  $("review-list").innerHTML = QUESTIONS.map((question, i) => {
    const answer = answers[i];
    return '<p style="margin-bottom:21px"><span style="color:#777">' + pad(i+1) + ".</span> " + esc(question.q) + "<br>" +
           '<span style="color:#ffff00">&nbsp;&nbsp;&gt; ' + (answer === null ? "(pulada)" : esc(question.a[answer].t)) + "</span></p>";
  }).join("");
}

document.addEventListener("keydown", e => {
  if(blkOn){ e.preventDefault(); return; }
  if(e.target && e.target.closest && e.target.closest("#audio-controller") &&
     (/^(Arrow|Home|End|Page)/.test(e.key) || e.key === " " || e.key === "Enter")) return;

  if($("share-overlay").classList.contains("on") || $("credits-overlay").classList.contains("on") || $("contact-overlay").classList.contains("on")){
    const ok = e.key.toLowerCase();
    if(ok === "escape" || ok === "x" || ok === "z" || ok === "enter"){
      e.preventDefault(); shareClose(); creditsClose(); contactClose();
    }
    return;
  }

  if($("souls-screen").classList.contains("on")){
    const sk = e.key.toLowerCase();
    if(sk === "escape" || sk === "x"){ e.preventDefault(); soulsClose(); }
    return;
  }

  if(roomOn){
    if(e.key === "Enter" || e.key === " ") e.preventDefault();

    if(roomStep >= 0){
      const sk = e.key.toLowerCase();
      if(sk === "z" || sk === "enter" || sk === " ") roomTap();
    }
    return;
  }
  const k = e.key.toLowerCase();
  if($("intro-screen").classList.contains("on")){
    if(k === "z" || k === "enter" || k === " "){ e.preventDefault(); introAdvance(); }
    if(k === "escape" || k === "x") revealTitleInstantly();
    return;
  }
  if($("main-screen").classList.contains("on") && (k === "z" || k === "enter" || k === " ")){
    if(finishBlurb()){ e.preventDefault(); return; }
  }
  if(!$("quiz-screen").classList.contains("on")) return;
  if(fuOn){
    if(k === "z" || k === "enter" || k === " "){ e.preventDefault(); if(!skipTyping()) fuNext(); }
    return;
  }
  if(["arrowup","arrowdown","arrowleft","arrowright"," ","z","x","enter","backspace"].indexOf(k) >= 0) e.preventDefault();
  if(k === "z" || k === "enter" || k === " "){ if(!skipTyping()) choose(cursor); return; }
  if(k === "x" || k === "backspace"){ goBack(); return; }
  const n = optEls.length;
  if(/^[1-9]$/.test(k) && +k <= n){ e.preventDefault(); if(!skipTyping()) setCursor(+k - 1); return; }
  if(k === "arrowup" || k === "arrowleft")         setCursor((cursor - 1 + n) % n);
  else if(k === "arrowdown" || k === "arrowright") setCursor((cursor + 1) % n);
});
$("intro-screen").addEventListener("click", introAdvance);
$("main-screen").addEventListener("click", finishBlurb);
$("questions-text").addEventListener("click", skipTyping);

$("room-between-hitbox").addEventListener("click", e => { e.stopPropagation(); if(roomStep < 0) roomTap(); });
$("room-between").addEventListener("click", () => { if(roomStep >= 0) roomTap(); });

$("quiz-screen").addEventListener("click", e => {
  if(typing && !e.target.closest("button")) skipTyping();
  else if(fuOn && !typing && !e.target.closest("button")) fuNext();
});

function beginQuiz(){
  idx = 0; cursor = 0;
  answers = new Array(QUESTIONS.length).fill(null);
  clearProgress();
  show("quiz-screen");
  renderQuestion();
}
function resumeQuiz(){
  answers = SAVE.answers.slice();
  idx = Math.max(0, Math.min(SAVE.idx, QUESTIONS.length - 1));
  cursor = 0;
  hideResumePrompt();
  show("quiz-screen");
  renderQuestion();
}
function showResumePrompt(){
  const done = SAVE.answers.filter(answer => answer !== null).length;
  $("resume-text").textContent =
    " Uma tentativa incompleta está salva neste dispositivo. " + done + " de " + QUESTIONS.length + " respondidas.";
  $("resume-note").style.display = "";
  $("load-btn").style.display = "";
  $("reset-btn").style.display = "";
  $("start-btn").style.display = "none";
}
function hideResumePrompt(){
  $("resume-note").style.display = "none";
  $("load-btn").style.display = "none";
  $("reset-btn").style.display = "none";
  $("start-btn").style.display = "";
}

if(loadData()){
  computeNormalisation();
  SAVE = readStore();
  QHASH = hashSource(QUESTIONS_SOURCE);

  applySoulColour(SAVE.lastSoul && SOULS[SAVE.lastSoul] ? SAVE.lastSoul : "DET");
  fillSoul($("soul-selector"));
  fillSoul($("results-soul"));
  $("sub-count").textContent = countedQuestions() + " PERGUNTAS";

  $("skip-intro").addEventListener("click", e => {
    e.stopPropagation();
    revealTitleInstantly();
    startMusic();
  });
  $("start-btn").addEventListener("click", () => {
    startMusic();
    beginQuiz();
  });
  $("load-btn").addEventListener("click", resumeQuiz);
  $("reset-btn").addEventListener("click", () => { clearProgress(); hideResumePrompt(); });
  $("back-button").addEventListener("click", goBack);
  $("next-button").addEventListener("click", () => { if(!skipTyping()) choose(cursor); });
  wireAudioPanel();
  wireCues();
  $("retake-btn").addEventListener("click", () => {
    clearProgress();
    hideResumePrompt();
    show("main-screen"); revealTitleInstantly();
  });
  $("review-btn").addEventListener("click", () => { buildReview(); show("review-screen"); });
  $("review-back").addEventListener("click", () => show("result-screen"));
  $("share-button").addEventListener("click", shareOpen);
  $("share-close").addEventListener("click", shareClose);
  $("share-overlay").addEventListener("click", e => { if(e.target === $("share-overlay")) shareClose(); });
  $("share-save").addEventListener("click", () => {
    $("share-image-card").toBlob(b => {
      if(!b){ $("share-note").textContent = "* Não deu pra salvar. Tira um print em vez disso."; return; }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = "soul-" + (lastResult ? lastResult.ranked[0].toLowerCase() : "result") + ".png";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      $("share-note").textContent = "* Salvo.";
    });
  });

  if(navigator.share){
    $("share-native").style.display = "";
    $("share-native").addEventListener("click", () => {
      $("share-image-card").toBlob(async b => {
        try{
          const f = b ? new File([b], "soul.png", {type:"image/png"}) : null;
          if(f && navigator.canShare && navigator.canShare({files:[f]}))
            await navigator.share({files:[f], title:"Minhas virtudes da alma"});
          else
            await navigator.share({text: resultText(), url: location.href});
        }catch(err){}
      });
    });
  }
  $("share-copy").addEventListener("click", async () => {
    try{ await navigator.clipboard.writeText(resultText()); $("share-note").textContent = "* Copiado como texto."; }
    catch(err){ $("share-note").textContent = "* Não consegui acessar a área de transferência."; }
  });

  $("souls-button").addEventListener("click", () => soulsOpen("result-screen"));
  $("main-souls-btn").addEventListener("click", () => soulsOpen("main-screen"));
  $("souls-back").addEventListener("click", soulsClose);
  if(SAVE.browse) $("main-souls-btn").style.display = "";

  $("credits-link").addEventListener("click", e => { e.preventDefault(); creditsOpen(); });
  $("credits-close").addEventListener("click", creditsClose);
  $("credits-overlay").addEventListener("click", e => { if(e.target === $("credits-overlay")) creditsClose(); });
  $("mail-link").addEventListener("click", e => { e.preventDefault(); contactOpen(); });
  $("contact-close").addEventListener("click", contactClose);
  $("contact-overlay").addEventListener("click", e => { if(e.target === $("contact-overlay")) contactClose(); });
  $("special-reset-button").addEventListener("click", () => {
    clearProgress(); hideResumePrompt();
    show("main-screen"); revealTitleInstantly();
  });

  document.addEventListener("keydown", e => {
    if(blkOn) return;
    if(e.key.length !== 1) return;
    const c = e.key.toLowerCase();
    if(c < "a" || c > "z") return;
    flowerBuf = (flowerBuf + c).slice(-FLOWERY_WORD.length);
    if(flowerBuf === FLOWERY_WORD){ flowerBuf = ""; triggerFlowery(); }
    blkBuf = (blkBuf + c).slice(-BLK_WORD.length);
    if(blkBuf === BLK_WORD){ blkBuf = ""; triggerBlk(); }
    ballBuf = (ballBuf + c).slice(-BALL_SHIT.length);
    if(ballBuf === BALL_SHIT){ ballBuf = ""; triggerBallGame(); }
  });

  let relayout = null;
  window.addEventListener("resize", () => {
    clearTimeout(relayout);
    relayout = setTimeout(() => {
      const it = $("goner-intro-text");
      if($("intro-screen").classList.contains("on") && !introTyping){
        if(it.textContent) freezeWidth(it, it, it.textContent);
        layoutIntroText();
      }
      if($("quiz-screen").classList.contains("on") && !typing){
        const q = QUESTIONS[idx];
        if(q && q.gaster) freezeWidth($("questions-text"), $("questions-type"), fuOn ? fuList[fuPos] : q.q);
        layoutGasterText(); setCursor(cursor, true);
      }
    }, 120);
  });

  if(document.fonts && document.fonts.ready){
    document.fonts.ready.then(() => {
      if($("intro-screen").classList.contains("on") && !introTyping) layoutIntroText();
      if($("quiz-screen").classList.contains("on") && !typing) layoutGasterText();
    }).catch(() => {});
  }

  document.querySelectorAll("#souls-body .panel-heart").forEach(el => fillSoul(el));
  applyRenames();

  prepareBlurb();
  if(hasResult()){
    answers = SAVE.answers.slice();
    idx = QUESTIONS.length - 1;
    revealTitleInstantly();
    computeAndShow();
  } else if(hasResumable()){
    revealTitleInstantly();
    showResumePrompt();
  } else {
    startIntro();
  }

  // a few internals left reachable from the console, just in case I fucked something
  window.__SOUL__ = { get QUESTIONS(){return QUESTIONS;}, get SOULS(){return SOULS;}, get INTRO(){return INTRO;},
    CODES, computeScores, normPct, beginQuiz, revealTitleInstantly,
    get MAXP(){return MAXP;},
    setAnswers: a => { answers = a.slice(); }, get answers(){return answers;},
    get SAVE(){return SAVE;}, get flowery(){return flowery;}, hasResumable, hasResult, resumeQuiz, saveProgress, clearProgress, triggerFlowery };
}