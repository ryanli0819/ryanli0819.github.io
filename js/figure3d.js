/* First screen: Ryan's hockey player skates in and shoots, and the puck smashes through the glass.

   The opening always plays from a recording of Ryan's two Spline scenes (assets/hero/shot-*.mp4,
   recorded frame by frame from the live 3D), so nobody misses the skate-in:
   - it waits until the video can play through, showing its first frame meanwhile, then plays from 0:00;
   - it doesn't check the visitor's connection or device: everyone gets the same video, from this site;
   - nothing else heavy loads until the video has fully arrived.
   After that, Ryan's live glass scene ("Breakout", assets/hero/breakout-glass.splinecode) loads in the
   background, starts in step with the video, and takes over when the video ends, so the puck can be dragged
   around. If the 3D can't load, the last frame of the video simply stays. */
const stage = document.getElementById("stagePin");
const canvas = document.getElementById("figure");
const SCENE = "assets/hero/breakout-glass.splinecode";   // Ryan's puck-through-the-glass scene
const RUNTIME = "https://cdn.spline.design/@splinetool/runtime@2.0.183/build/runtime.js"; // the version the scene was published with

const REC_BREAK = 3.45;          // s into the recording: the shot puck reaches the screen and the glass scene takes over
const GLASS_GO = REC_BREAK - 0.2; // s into the recording where the glass scene's own clock started
const GLASS_LEN = 4.1;           // s: the glass scene's smash plays once, then holds still
const LITE_AFTER = 3000;         // ms: if the full-size video still can't play through by then, use the small one

const QS = new URLSearchParams(location.search);   // testing: ?rec=lite forces the small video, ?nolive keeps the video
const shape = innerWidth / innerHeight < 0.62 ? "tall" : "wide";   // phones held upright get the tall cut
const srcFor = (lite) => `assets/hero/shot-${shape}${lite ? "-lite" : ""}.mp4`;

const v = document.createElement("video");
v.className = "s3-video"; v.setAttribute("aria-hidden", "true");
v.muted = true; v.defaultMuted = true; v.setAttribute("muted", ""); v.playsInline = true; v.setAttribute("playsinline", "");
v.preload = "auto";
v.poster = `assets/hero/shot-${shape}.jpg`;   // the first frame: the player is already on screen while it loads
let lite = QS.get("rec") === "lite";
v.src = srcFor(lite);
stage.appendChild(v);
stage.classList.remove("pre-impact", "shooting", "glass-on", "drag-hint");
stage.classList.add("ready", "video-mode");

const broke = () => stage.classList.add("broken");          // name and intro text come in as the glass breaks
v.addEventListener("timeupdate", () => { if (v.currentTime >= REC_BREAK) broke(); });
v.addEventListener("ended", broke);

let started = false;
// the full-size video is taking too long: switch to the small one (still from the start)
const liteTimer = lite ? 0 : setTimeout(() => {
  if (started) return;
  lite = true; v.src = srcFor(true); v.load();
}, LITE_AFTER);
const evs = ["pointerdown", "touchstart", "keydown", "wheel", "scroll"];
const onGesture = () => { v.play().catch(() => {}); evs.forEach(e => removeEventListener(e, onGesture)); };
function start() {
  if (started) return; started = true;
  clearTimeout(liteTimer);
  v.currentTime = 0;
  v.play().catch(() => {
    // autoplay blocked (e.g. iPhone Low Power Mode): the first frame shows, and it plays from the start on the first touch or scroll
    evs.forEach(e => addEventListener(e, onGesture, { passive: true }));
  });
}
v.addEventListener("canplaythrough", start);
if (v.readyState >= 4) start();
setTimeout(start, 12000);   // never leave the first screen frozen

// if it stalls mid-play anyway, pick up the small version at the same moment
let stall = 0;
v.addEventListener("waiting", () => {
  if (lite || !v.currentTime) return;
  clearTimeout(stall);
  stall = setTimeout(() => {
    if (v.readyState >= 3) return;
    const t = v.currentTime; lite = true; v.src = srcFor(true);
    v.addEventListener("loadedmetadata", () => { v.currentTime = t; v.play().catch(() => {}); }, { once: true });
  }, 1200);
});
v.addEventListener("playing", () => clearTimeout(stall));
v.addEventListener("error", () => { if (!lite) { lite = true; v.src = srcFor(true); } else broke(); });

/* ---------- after the video: Ryan's live glass scene, so the puck can be dragged ---------- */
function webglOK() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}
const fullyLoaded = () => v.duration > 0 && v.buffered.length && v.buffered.end(v.buffered.length - 1) >= v.duration - 0.1;
let liveAsked = false;
function maybeLoadLive() {
  if (liveAsked || QS.has("nolive") || !started || !(fullyLoaded() || v.ended)) return;
  liveAsked = true;
  if (webglOK()) loadGlass().catch((e) => console.warn("live glass scene not loaded; the video's last frame stays", e));
}
["progress", "timeupdate", "playing", "ended"].forEach(e => v.addEventListener(e, maybeLoadLive));

async function loadGlass() {
  const { Application } = await import(RUNTIME);
  const glassCanvas = canvas.cloneNode(false); glassCanvas.id = "figureGlass"; glassCanvas.classList.add("glass-scene");
  canvas.after(glassCanvas);
  const app = new Application(glassCanvas, { htmlContentMode: "inline" }); window.ryanSplineGlass = app;
  window.glassGo = false;   // his glass script waits at frame 0 until this, then plays the smash once
  await app.load(SCENE);
  const oc = app.controls && app.controls.orbitControls;
  if (oc) { oc.enableZoom = false; oc.enablePan = false; oc.enableRotate = true; if (oc.target) oc.target.set(0, 0, 0); } // drag rotates around the puck; the page still scrolls
  app.setBackgroundColor("rgba(0,0,0,0)");

  // start its clock at the same moment it started in the recording (or now, if that moment has passed)
  let goAt = 0;
  await new Promise((res) => {
    const tick = () => {
      if (v.ended || v.currentTime >= GLASS_GO) { window.glassGo = true; goAt = performance.now() - (v.ended ? GLASS_LEN : Math.max(0, v.currentTime - GLASS_GO)) * 1000; return res(); }
      requestAnimationFrame(tick);
    };
    tick();
  });
  const inStep = !v.ended && v.currentTime - GLASS_GO < 0.5;
  // hand over when the video ends (in step, the frames match); otherwise once the smash has settled
  const handOver = () => {
    stage.classList.add("live-glass", "drag-hint");
    stage.classList.remove("video-mode");
    setTimeout(() => v.remove(), 700);
    let settled = false, onScreen = true;   // after the smash, only render while the first screen is on screen
    const pauseIfAway = () => { if (!settled) return; try { if (onScreen) app.play(); else app.stop(); } catch {} };
    new IntersectionObserver(es => { onScreen = es[0].isIntersecting; pauseIfAway(); }).observe(stage);
    setTimeout(() => { settled = true; pauseIfAway(); }, Math.max(0, GLASS_LEN * 1000 - (performance.now() - goAt)) + 400);
    glassCanvas.addEventListener("pointerdown", () => stage.classList.add("dragging"));
    addEventListener("pointerup", () => stage.classList.remove("dragging"));
    addEventListener("pointercancel", () => stage.classList.remove("dragging"));
  };
  const waitFor = () => {
    const smashDone = performance.now() - goAt >= GLASS_LEN * 1000;
    if (v.ended && (inStep || smashDone)) return handOver();
    setTimeout(waitFor, 30);
  };
  waitFor();
}

// scroll progress through the first screen, for the CSS
const wrap = document.getElementById("stage3d");
function cssScroll() {
  const r = wrap.getBoundingClientRect(), span = Math.max(1, wrap.offsetHeight - innerHeight);
  wrap.style.setProperty("--sp", Math.min(1, Math.max(0, -r.top / span)).toFixed(3));
}
let sRaf = 0; addEventListener("scroll", () => { if (!sRaf) sRaf = requestAnimationFrame(() => { sRaf = 0; cssScroll(); }); }, { passive: true }); cssScroll();
