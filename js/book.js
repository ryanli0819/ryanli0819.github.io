/* The camera move into the book, the page turning, the sidebar, and the pictures that move.
   - The room is drawn in a 1600 x 1000 space. BOOK_AT is where the book lies on the desk in that space.
   - The book is one real HTML element. In the wide shot it is shrunk and tipped back onto the desk; opening it runs the
     camera (p: 0 = wide shot, 1 = reading), and the reader and the room move at different speeds around it.
   - A turning page is cut into strips joined edge to edge. The outer edge leads and the spine follows, so the paper bends.
   - What's on the pages lives in js/book-pages.js. */
(function () {
  const $ = (id) => document.getElementById(id), body = document.body, root = document.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), saver = () => !!(navigator.connection && navigator.connection.saveData);
  const BOOK_AT = { x: 962, y: 694, w: 392 };   // centre and width of the open book on the desk
  const TILT = 57, SPIN = -1.5;                 // degrees
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const inOut = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const smooth = (t) => t * t * (3 - 2 * t), out = (t) => 1 - Math.pow(1 - t, 3);
  const shown = (el) => el.getClientRects().length > 0;

  /* ---------- build the pages ---------- */
  const book = $("book"), slotL = $("slotL"), slotR = $("slotR");
  const pages = window.BOOK.map((d, i) => {
    const el = document.createElement("section");
    el.className = "page pre " + (d.cls || "");   // .pre: hasn't been looked at yet, so its entrance is still to come
    el.innerHTML = (i < 2 ? d.html : d.html.replace(/<img /g, '<img loading="lazy" ')) + `<span class="folio"></span>`;
    return { ...d, el };
  });
  const paper = document.createElement("section"); paper.className = "page";

  // contents list, and the picture facing it
  const chapters = pages.filter(q => q.chap), list = pages.find(q => q.id === "contents").el.querySelector("#tocList"), plate = pages.map(q => q.el.querySelector("#plate")).find(Boolean);
  list.innerHTML = chapters.map((c, i) => `<button data-go="${c.id}" style="--i:${i}"><b>${c.chap}</b><span></span><i>${c.note}</i></button>`).join("");
  plate.innerHTML = chapters.map(c => `<div class="pl${c.fit ? " fit " + c.fit : ""}">${c.loop ? `<img loading="lazy" alt="" draggable="false" src="assets/book/${c.loop}.jpg"><video muted loop playsinline preload="none" tabindex="-1" src="assets/book/${c.loop}.mp4"></video>` : c.plate[0] === "<" ? c.plate : `<img loading="lazy" alt="" draggable="false" src="${c.plate}">`}</div>`).join("");
  let picked = 0, held = false;
  function pick(i) { picked = i; [...plate.children].forEach((el, n) => el.classList.toggle("on", n === i)); [...list.children].forEach((el, n) => el.classList.toggle("now", n === i && !solo)); if (isOpen) roll(); }
  const hold = (e) => { const b = e.target.closest("button"); if (b) { held = true; pick([...list.children].indexOf(b)); } };
  list.addEventListener("pointerover", (e) => { if (e.pointerType === "mouse") hold(e); }); list.addEventListener("pointerleave", () => { held = false; });
  list.addEventListener("focusin", hold); list.addEventListener("focusout", () => { held = false; });

  // sidebar
  const nav = $("tabs"), marks = pages.filter(q => q.tab), me = window.SITE.person;
  nav.innerHTML = marks.map((q, i) => `<button data-go="${q.id}" style="--i:${i}">${q.tab}</button>`).join("") + `<a href="${me.resume}" target="_blank" rel="noopener">Résumé</a><a href="${me.github}" target="_blank" rel="noopener">GitHub</a>`;
  function drawer(on) {
    body.classList.toggle("tabs-open", on); $("btnTabs").setAttribute("aria-expanded", on); $("bookSpace").inert = on;
    if (on) (nav.querySelector("[aria-current]") || nav.firstElementChild).focus({ preventScroll: true }); else if (nav.contains(document.activeElement) && drawered) $("btnTabs").focus({ preventScroll: true });
  }
  nav.addEventListener("click", (e) => { const b = e.target.closest("[data-go]"); if (b) { drawer(false); go(b.dataset.go); } });
  $("btnTabs").addEventListener("click", () => drawer(!body.classList.contains("tabs-open"))); $("scrim").addEventListener("click", () => drawer(false));

  // the scrapbook: every print holds a stack of pictures and shows one of them
  const prints = [];
  pages.forEach(q => q.el.querySelectorAll(".print").forEach((el, i) => {
    el.innerHTML = `<span class="win"></span><span class="cap"></span>`; el.style.setProperty("--i", i);
    const pr = { el, stack: window.STACKS[el.dataset.stack], i: 0 }; el._print = pr; prints.push(pr); fill(pr, 0);
  }));
  // slide the photo inside its print so the people in it are in view, whatever shape the print is
  function aim(pr) {
    const it = pr.stack[pr.i], box = pr.el.firstElementChild, im = box.querySelector("img:last-of-type"); if (!it.at || !im.naturalWidth || !box.clientHeight) return;
    const r = im.naturalWidth / im.naturalHeight / (box.clientWidth / box.clientHeight), to = (f, s) => s > 1 ? (clamp((f * s - .5) / (s - 1)) * 100).toFixed(1) + "%" : "50%";
    [im, it.loop && box.querySelector("video:last-of-type")].forEach(m => { if (m) m.style.objectPosition = to(it.at[0], r) + " " + to(it.at[1], 1 / r); });
  }
  function trim(pr) {
    aim(pr); const c = pr.el.lastElementChild; c.style.fontSize = ""; const r = c.clientWidth / c.scrollWidth; if (r < 1) c.style.fontSize = Math.max(.72, 1.12 * r * .985).toFixed(3) + "em"; }
  function fill(pr, n) {
    const it = pr.stack[pr.i = n % pr.stack.length], [win, cap] = pr.el.children, old = [...win.children];
    win.insertAdjacentHTML("beforeend", `<img ${old.length ? 'class="new"' : 'loading="lazy"'} src="${it.src}" alt="" draggable="false">` + (it.loop ? `<video muted loop playsinline preload="none" tabindex="-1" src="${it.loop}"></video>` : ""));
    win.querySelector("img:last-of-type").addEventListener("load", () => aim(pr));
    cap.textContent = it.small || it.cap; pr.el.classList.toggle("plays", !!it.full); pr.el.setAttribute("aria-label", (it.full ? "Play: " : "Open photo: ") + it.cap);
    if (old.length) { const ms = calm.matches ? 0 : 700; setTimeout(() => old.forEach(o => o.remove()), ms); if (it.loop) roll(); trim(pr); }
  }

  /* ---------- layout ---------- */
  let solo = false, drawered = false, PW = 0, PH = 0, CX = 0, STRIPS = 12, spreads = [], at = 0, p = 0, W = 0, H = 0, view = { k: 1, x: 0, y: 0 };
  function layout() {
    const here = spreads[at] && (spreads[at][1] || spreads[at][0]);
    W = innerWidth; H = innerHeight;
    solo = W < 760 || W / H < .95 || H < 500;     // one page at a time
    drawered = solo || W < 1000;                  // no room beside the book: the chapters go in a drawer
    const side = drawered ? 0 : clamp(W * .096, 138, 200);
    STRIPS = solo ? 8 : 12;
    PH = Math.round(Math.min(H - (solo ? 74 : 86), solo ? 900 : 1120));
    PW = solo ? Math.min(W - 20, 620) : Math.min((W - side - 74) / 2, PH * .8);
    PW = Math.floor(PW / STRIPS) * STRIPS;
    CX = W / 2 + side / 2;
    const css = (k, v) => root.style.setProperty(k, v);
    css("--pw", PW + "px"); css("--ph", PH + "px"); css("--cx", CX + "px"); css("--tabfs", clamp(W / 104, 14.5, 20).toFixed(1) + "px");
    css("--fs", (solo ? clamp(Math.min(PW / 23, PH / 40), 14.2, 19) : clamp(Math.min(PH / 45, PW / 35), 12.5, 23)).toFixed(2) + "px");
    body.classList.toggle("solo", solo); body.classList.toggle("drawer", drawered); if (!drawered) drawer(false);
    if (drawered) nav.removeAttribute("style");
    else { const right = CX - PW - 14 + 2, w = Math.min(side + 14, right - 6), top = midY() - PH / 2 + 16; nav.style.cssText = `left:${right - w}px;top:${top}px;width:${w}px;height:${PH - 32}px`; }
    // spreads: [left, right] on a computer, one page at a time on a phone
    const seq = solo ? pages.filter(q => q.solo !== false) : pages;
    seq.forEach((q, i) => { q.no = i + 1; q.el.lastElementChild.textContent = i + 1; });
    chapters.forEach((c, i) => { list.children[i].children[1].textContent = c.no; });
    spreads = []; if (solo) seq.forEach(q => spreads.push([null, q])); else for (let i = 0; i < seq.length; i += 2) spreads.push([seq[i], seq[i + 1]]);
    slotL.textContent = ""; slotR.textContent = "";
    if (solo) slotL.append(pages[0].el);   // phones: only seen in the wide shot
    spreads.forEach(([l, r]) => { if (l) slotL.append(l.el); if (r) slotR.append(r.el); });
    if (here) at = Math.max(0, spreads.findIndex(s => s.includes(here)));
    // the room covers the window; on tall screens it frames the reader and the book
    const tall = W / H < 1.05; body.classList.toggle("tall", tall);
    view.k = tall ? Math.max(W / 900, H / 2000) : Math.max(W / 1600, H / 1000);
    view.x = tall ? W / 2 - 748 * view.k : clamp(W * .52 - 830 * view.k, W - 1600 * view.k, 0);
    view.y = tall ? H * .56 - 640 * view.k : clamp(H * .56 - 525 * view.k, H - 1000 * view.k, 0);
    pick(picked); show(at); camera(p);
  }
  const midY = () => (H - (solo ? 54 : 58)) / 2 + (solo ? 0 : 4);   // the book's middle once it's open

  /* ---------- camera ---------- */
  const far = $("layerFar"), near = $("layerNear"), surface = $("surface"), hint = $("hint");
  let mx = 0, my = 0;   // the wide shot leans slightly with the mouse
  function camera(v) {
    p = v;
    const s0 = BOOK_AT.w * view.k / (PW * 2), s = Math.pow(s0, 1 - v), k = s / s0;
    const bx0 = view.x + BOOK_AT.x * view.k, by0 = view.y + BOOK_AT.y * view.k, bx1 = solo ? W / 2 - PW / 2 : CX;
    // aim first, then close in: the book reaches the middle of the frame ahead of the zoom
    const a = smooth(clamp(v * 1.25)), bx = mix(bx0, bx1, a), by = mix(by0, midY(), a);
    const tilt = TILT * (1 - smooth(clamp((v - .3) / .7))), spin = SPIN * (1 - smooth(v)), lean = 1 - smooth(clamp(v * 3));
    book.style.transform = `translate(${(bx - PW + mx * -6 * lean).toFixed(2)}px, ${(by - PH / 2 + my * -4 * lean).toFixed(2)}px) perspective(${Math.round(PW * 4)}px) scale(${s.toFixed(5)}) rotateX(${tilt.toFixed(3)}deg) rotateZ(${spin.toFixed(3)}deg)`;
    const place = (el, z, px, dy = 0) => { const kk = view.k * z; el.style.transform = `translate(${(bx - BOOK_AT.x * kk + mx * px * lean).toFixed(2)}px, ${(by - BOOK_AT.y * kk + my * px * .6 * lean + dy).toFixed(2)}px) scale(${kk.toFixed(5)})`; };
    place(far, k, -6);
    place(near, Math.pow(k, 1.5), -16, v * H * .1);     // he's nearer the camera, so he leaves the frame faster
    near.style.opacity = 1 - smooth(clamp((v - .32) / .36));
    surface.style.opacity = smooth(clamp((v - .5) / .4));
    far.style.visibility = v === 1 ? "hidden" : ""; near.style.visibility = v > .7 ? "hidden" : "";
    if (v === 0) {
      const tall = W / H < 1.05, r = hint.offsetWidth || 300, hx = tall ? view.x + 1150 * view.k - r : Math.max(view.x + 1016 * view.k - r / 2, view.x + 806 * view.k), hy = view.y + (tall ? 800 : 520) * view.k;
      hint.style.transform = `translate(${clamp(hx, 10, W - r - 10).toFixed(1)}px, ${hy.toFixed(1)}px)`;
    }
  }
  let run = 0, rush = 1;   // rush: someone's already asking for the next thing, so finish this one faster
  function animate(ms, step) {   // resolves true if it finished, false if something newer took over
    return new Promise((res) => { const id = ++run; let t = 0, was = performance.now(); (function f(now) { if (id !== run) return res(false); t = clamp(t + Math.max(0, now - was) / ms * rush); was = now; step(t); t < 1 ? requestAnimationFrame(f) : res(true); })(was); });
  }
  let isOpen = false, moving = false, turned = false;
  try { turned = !!sessionStorage.turned; } catch (e) { /* storage is off: the hint just shows again */ }
  async function open(instant) {
    if (isOpen || moving) return; moving = true; rush = 1;
    body.classList.remove("is-wide"); body.classList.add("is-moving"); warm();
    if (instant || calm.matches) camera(1); else await animate(2100, t => camera(inOut(t)));
    body.classList.remove("is-moving"); body.classList.add("is-open"); isOpen = true; moving = false; rush = 1; show(at); land();
    setTimeout(() => nav.classList.add("ready"), 900);
    if (!turned) setTimeout(() => { if (isOpen && !turned && at === 0 && !matchMedia("(pointer: coarse)").matches) $("turnHint").classList.add("show"); }, 1100);
  }
  async function close() {
    if (!isOpen || moving) return; if (turning) return later(close);
    moving = true; halt(); drawer(false); $("turnHint").classList.remove("show");
    if (at !== 0) await jump(0, true);
    halt(); isOpen = false; nav.classList.remove("ready"); body.classList.remove("is-open"); body.classList.add("is-moving");
    if (calm.matches) camera(0); else await animate(1500, t => camera(1 - inOut(t)));
    body.classList.remove("is-moving"); body.classList.add("is-wide"); moving = false; show(at); camera(0);
    history.replaceState(null, "", location.pathname + location.search); $("openBook").focus({ preventScroll: true });
  }

  /* ---------- which pages are showing ---------- */
  let want = null;   // the chapter that was asked for, when two start on the same spread
  function put(slot, page) { [...slot.children].forEach(el => el.classList.toggle("on", !!page && el === page.el)); }
  function show(i) {
    const moved = i !== at; at = i; const [l, r] = spreads[i], on = [l, r].filter(Boolean);
    put(slotL, solo ? pages[0] : l); put(slotR, r); if (moved) on.forEach(q => { q.el.scrollTop = 0; });
    on.forEach(q => more(q.el)); [slotL, slotR].forEach(s => { s.inert = !isOpen; });
    $("btnPrev").disabled = i === 0; $("btnNext").disabled = i === spreads.length - 1;
    $("where").textContent = l && r ? `${l.no}–${r.no} of ${pages.length}` : `${i + 1} of ${spreads.length}`;
    const here = on.find(q => q.tab && q.id === want) || on.find(q => q.tab) || marks.filter(q => pages.indexOf(q) <= pages.indexOf(on[0])).pop();
    [...nav.children].forEach(b => { if (b.dataset.go === here.id) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
    if (isOpen) history.replaceState(null, "", i ? "#" + here.id : location.pathname + location.search);
  }
  const wanted = (im) => !im.closest(solo ? ".only-wide" : ".only-phone, .hook-pic");
  function warm() {   // get the next pages' pictures ready before they're needed
    for (let i = at; i < Math.min(spreads.length, at + 3); i++) spreads[i].forEach(q => q && q.el.querySelectorAll("img").forEach(im => { if (!wanted(im)) return; im.loading = "eager"; im.decode && im.decode().catch(() => {}); }));
    if (!solo && !saver() && !calm.matches && spreads[at + 1]) spreads[at + 1].forEach(q => q && q.el.querySelectorAll("video").forEach(v => { if (wanted(v)) v.preload = "auto"; }));
  }

  /* ---------- what moves on an open page ---------- */
  let beat = 0, cycle = 0, turnOf = 0;
  function land() {
    if (!isOpen || turning) return; const on = spreads[at].filter(Boolean);
    on.forEach(q => { if (!q.el.classList.contains("pre")) return; q.el.offsetWidth; q.el.classList.remove("pre"); if (!calm.matches) q.el.querySelectorAll("[data-n]").forEach(count); });
    roll(); clearInterval(beat); clearInterval(cycle); if (calm.matches) return;
    if (!solo && on.some(q => q.id === "contents")) cycle = setInterval(() => { if (!held) pick((picked + 1) % chapters.length); }, 1900);
    prints.forEach(pr => { if (shown(pr.el)) trim(pr); });
    const live = prints.filter(pr => pr.stack.length > 1 && shown(pr.el));
    if (live.length) beat = setInterval(() => swap(live[(turnOf = (turnOf + 1) % live.length)]), 1900);
  }
  function roll() {   // the small loops play while their page is open
    if (!isOpen || turning || viewer.open) return;
    spreads[at].forEach(q => q && q.el.querySelectorAll("video").forEach(v => {
      if (!shown(v)) return; if (v.closest(".pl:not(.on)")) return v.pause(); const box = v.closest("button") || v.parentElement;
      if (calm.matches || saver()) return box.classList.add("still");
      v.muted = true; v.play().then(() => { v.classList.add("live"); box.classList.remove("still"); }, (e) => { if (e.name !== "AbortError") box.classList.add("still"); });
    }));
  }
  function halt() { clearInterval(beat); clearInterval(cycle); counts.forEach(end => end()); book.querySelectorAll("video").forEach(v => v.pause()); }
  function swap(pr) {
    if (pr.el.matches(":hover, :focus-visible")) return; const n = pr.i + 1, im = new Image(); im.src = pr.stack[n % pr.stack.length].src;
    im.decode().then(() => { if (isOpen && !turning && !viewer.open) fill(pr, n); }).catch(() => {});
  }
  const counts = new Set();
  function count(el) {   // "185,000+" runs up from 0
    const full = el.dataset.n, n = +full.replace(/\D/g, ""), tail = full.replace(/[\d,]/g, ""), t0 = performance.now(); let on = true;
    const end = () => { on = false; el.textContent = full; counts.delete(end); }; counts.add(end);
    (function f(now) { if (!on) return; const t = clamp((now - t0) / 1000); if (t >= 1) return end(); el.textContent = Math.round(n * out(t)).toLocaleString("en-US") + tail; requestAnimationFrame(f); })(t0);
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) halt(); else land(); });

  // on short screens a page can be longer than the window: it scrolls, and its last lines fade until you're at the end
  const more = (el) => el.classList.toggle("more", solo && el.scrollHeight - el.clientHeight - el.scrollTop > 6);
  pages.forEach(q => q.el.addEventListener("scroll", () => more(q.el), { passive: true }));

  /* ---------- a turning leaf ---------- */
  const leaves = $("leaves"), castL = $("castL"), castR = $("castR");
  let turning = false, after = null, steps = 0;
  function later(fn, d) {   // asked for while a page is still turning: finish it quickly, then do this
    rush = 4; if (d) { steps += d; after = () => { const to = clamp(at + steps, 0, spreads.length - 1); steps = 0; jump(to); }; } else { steps = 0; after = fn; }
  }
  function settle() {
    castL.style.opacity = castR.style.opacity = 0; turning = false; rush = 1; body.classList.remove("is-turning"); warm(); land();
    const f = after; after = null; if (f) f();
  }
  function sheet(pg) {   // a copy of a page to cut into strips; its loops are frozen on the frame they stopped at
    const c = (pg ? pg.el : paper).cloneNode(true), frames = []; c.classList.remove("on"); c.querySelectorAll("[id]").forEach(e => e.removeAttribute("id"));
    const from = pg ? pg.el.querySelectorAll("video") : [];
    c.querySelectorAll("video").forEach((v, i) => {
      const src = from[i]; v.removeAttribute("src"); if (!src.classList.contains("live") || src.readyState < 2 || !shown(src) && !wanted(src)) return v.remove();
      const f = document.createElement("canvas"); f.width = Math.min(src.videoWidth, 900); f.height = Math.round(f.width * src.videoHeight / src.videoWidth); f.getContext("2d").drawImage(src, 0, 0, f.width, f.height); frames.push(f); v.replaceWith(f.cloneNode());
    });
    return (x) => { const k = c.cloneNode(true); k.style.left = -x + "px"; k.querySelectorAll("canvas").forEach((cv, i) => cv.getContext("2d").drawImage(frames[i], 0, 0)); return k; };
  }
  function makeLeaf(front, back, n = 0) {
    const w = PW / STRIPS, leaf = document.createElement("div"); leaf.className = "leaf";
    const f0 = sheet(front), b0 = sheet(back), parts = []; let parent = leaf;
    for (let i = 0; i < STRIPS; i++) {
      const s = document.createElement("div"); s.className = "strip"; s.style.width = w + "px"; if (i) s.style.left = w + "px";
      // each strip reaches 1px under the next one, so no seam shows; two gradients carry the shade from one joint to the next
      const f = document.createElement("div"), b = document.createElement("div"), sh = () => [document.createElement("i"), document.createElement("u")], fs = sh(), bs = sh(), lap = i < STRIPS - 1 ? 1 : 0;
      f.className = "face f"; b.className = "face b"; f.style.right = b.style.right = -lap + "px"; f.append(f0(i * w), ...fs); b.append(b0(PW - (i + 1) * w - lap), ...bs); s.append(f, b);
      parent.append(s); parent = s; parts.push({ s, fs, bs });
    }
    leaves.append(leaf);
    [[front, "f"], [back, "b"]].forEach(([pg, c]) => { if (pg && pg.el.scrollTop) leaf.querySelectorAll(`.face.${c} > .page`).forEach(e => { e.scrollTop = pg.el.scrollTop; }); });
    const LAG = .42;
    return {
      set(t) {
        const turn = parts.map((q, i) => { const u = clamp(t * (1 + LAG) - LAG * (1 - i / (STRIPS - 1))); return 180 * smooth(u) * .5 + 180 * u * .5; });
        const light = (j) => Math.sin((turn[Math.max(0, j - 1)] + turn[Math.min(STRIPS - 1, j)]) / 2 * Math.PI / 180);   // how much the paper stands up at each joint
        parts.forEach((q, i) => {
          q.s.style.transform = `rotateY(${((i ? turn[i - 1] : 0) - turn[i]).toFixed(3)}deg)`; const l = light(i), r = light(i + 1);
          q.fs[0].style.opacity = (l * .3).toFixed(3); q.fs[1].style.opacity = (r * .3).toFixed(3); q.bs[0].style.opacity = (r * .42).toFixed(3); q.bs[1].style.opacity = (l * .42).toFixed(3);
        });
        leaf.style.transform = `translateZ(${mix(1.2 + (6 - n) * .5, 1.2 + n * .5, t).toFixed(2)}px)`;
      },
      done() { leaf.remove(); }
    };
  }
  const shade = (t) => { castR.style.opacity = (1 - t) * .7 * clamp(t * 8); castL.style.opacity = clamp((t - .3) / .7) * clamp((1 - t) * 5) * .7; };
  // the leaf between spread i and i+1
  function lift(i) {
    turning = true; body.classList.add("is-turning"); halt();
    const [l0, r0] = spreads[i], [l1, r1] = spreads[i + 1], leaf = makeLeaf(r0, l1), fwd = at === i;
    let cur = fwd ? 0 : 1; leaf.set(cur); put(slotR, r1); if (fwd) r1.el.scrollTop = 0; if (!solo) put(slotL, l0);
    return {
      get t() { return cur; },
      set(t) { cur = clamp(t); leaf.set(cur); shade(cur); },
      async finish(to, ms) {
        const from = cur; await animate(ms, t => this.set(mix(from, to, ms > 700 ? smooth(t) : out(t))));
        show(i + to); leaf.done(); if (to === (fwd ? 1 : 0)) { turned = true; try { sessionStorage.turned = 1; } catch (e) { /* storage is off */ } $("turnHint").classList.remove("show"); }
        settle();
      }
    };
  }
  async function step(d) {
    if (!isOpen || moving) return; if (turning) return later(null, d); const to = at + d; if (to < 0 || to >= spreads.length) return;
    want = null; if (calm.matches) { halt(); show(to); warm(); return land(); }
    await lift(Math.min(at, to)).finish(d > 0 ? 1 : 0, 950);
  }
  // several pages at once: a few leaves riffle past
  async function jump(to, force) {
    if ((!isOpen || moving) && !force) return; if (turning) return later(() => jump(to)); if (to < 0) return; $("turnHint").classList.remove("show");
    if (to === at) return show(at);
    if (calm.matches) { halt(); show(to); warm(); return land(); }
    if (Math.abs(to - at) === 1) return lift(Math.min(at, to)).finish(to > at ? 1 : 0, 950);
    turning = true; body.classList.add("is-turning"); halt();
    const fwd = to > at, lo = fwd ? at : to, hi = fwd ? to : at, n = Math.min(5, hi - lo);
    spreads[to].forEach(q => q && q.el.querySelectorAll("img").forEach(im => { if (wanted(im)) im.loading = "eager"; }));
    const ls = Array.from({ length: n }, (_, i) => makeLeaf(i === 0 ? spreads[lo][1] : null, i === n - 1 ? spreads[hi][0] : null, i));
    ls.forEach(l => l.set(fwd ? 0 : 1)); put(slotR, spreads[hi][1]); if (fwd) spreads[hi][1].el.scrollTop = 0; if (!solo) put(slotL, spreads[lo][0]);
    const one = 760, gap = 120, total = one + gap * (n - 1);
    await animate(total, t => { ls.forEach((l, i) => { const q = clamp((t * total - (fwd ? i : n - 1 - i) * gap) / one), e = smooth(q); l.set(fwd ? e : 1 - e); }); shade(fwd ? t : 1 - t); });
    show(to); ls.forEach(l => l.done()); settle();
  }
  const find = (id) => spreads.findIndex(s => s.some(q => q && (q.id === id || q.alias === id)));
  function go(id) {
    if (/^[+-]\d+$/.test(id)) return step(+id);
    const i = find(id); if (i >= 0) { want = id; jump(i); }
  }

  /* ---------- a photo or video, up close ---------- */
  const viewer = $("viewer"), vIn = $("viewerIn"); let pool = [], vi = 0;
  function see(all, i) {
    pool = all; vi = (i + all.length) % all.length; const it = all[vi]; vIn.textContent = "";
    const m = document.createElement(it.full ? "video" : "img");
    if (it.full) { m.controls = m.playsInline = true; m.loop = it.full.includes("assets/book/"); if (it.src) m.poster = it.src; m.src = it.full; } else { m.src = it.src; m.alt = it.cap; }
    vIn.append(m); $("viewerCap").textContent = it.cap; $("vPrev").hidden = $("vNext").hidden = all.length < 2;
    if (!viewer.open) { halt(); viewer.showModal(); }
    if (it.full) m.play().catch(() => {}); else if (all.length > 1) [1, -1].forEach(d => { const n = all[(vi + d + all.length) % all.length]; if (!n.full) new Image().src = n.src; });
  }
  viewer.addEventListener("close", () => { vIn.textContent = ""; land(); });
  viewer.addEventListener("click", (e) => { if (e.target === viewer || e.target === vIn) viewer.close(); });
  $("viewerX").addEventListener("click", () => viewer.close()); $("vPrev").addEventListener("click", () => see(pool, vi - 1)); $("vNext").addEventListener("click", () => see(pool, vi + 1));
  const zoomed = () => !!(window.visualViewport && visualViewport.scale > 1.05);   // pinched in: one finger looks around instead
  if (window.visualViewport) visualViewport.addEventListener("resize", () => body.classList.toggle("zoomed", zoomed()));
  {
    let x = null;
    vIn.addEventListener("pointerdown", (e) => { x = e.isPrimary && e.pointerType !== "mouse" && e.target.tagName !== "VIDEO" && !zoomed() ? e.clientX : null; });
    vIn.addEventListener("pointerup", (e) => { if (x !== null && e.isPrimary && Math.abs(e.clientX - x) > 45 && pool.length > 1) see(pool, vi + (e.clientX < x ? 1 : -1)); x = null; });
    vIn.addEventListener("pointercancel", () => { x = null; });
  }

  /* ---------- input ---------- */
  $("openBook").addEventListener("click", () => open());
  $("btnClose").addEventListener("click", close); $("btnPrev").addEventListener("click", () => step(-1)); $("btnNext").addEventListener("click", () => step(1));
  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest("video")) return; const k = e.key, fwd = k === "ArrowRight" || k === "PageDown", back = k === "ArrowLeft" || k === "PageUp";
    if (viewer.open) { if (pool.length > 1 && (fwd || back)) { e.preventDefault(); see(pool, vi + (fwd ? 1 : -1)); } return; }
    if (body.classList.contains("tabs-open")) { if (k === "Escape") drawer(false); return; }
    if (!isOpen) { if (fwd || k === "ArrowDown") { e.preventDefault(); open(); } return; }
    if (fwd) step(1); else if (back) step(-1); else if (k === "Home") jump(0); else if (k === "End") jump(spreads.length - 1); else if (k === "Escape") close(); else return;
    e.preventDefault();
  });
  let dragged = false, d = null;
  const EDGE = .15;
  const spot = (x) => (x - (solo ? W / 2 - PW / 2 : CX)) / PW;   // -1 = left edge, 0 = spine, 1 = right edge
  const edgeAt = (x) => { const u = spot(x); return u > 1 - EDGE ? 1 : (solo ? u < EDGE : u < EDGE - 1) ? -1 : 0; };
  addEventListener("pointerdown", () => { if (moving) rush = 3.5; }, true);   // a click during the zoom hurries it along
  book.addEventListener("pointerdown", (e) => {
    if (d && !e.isPrimary) return drop({ pointerId: d.id, type: "pointercancel", timeStamp: 0 });   // a second finger: they're pinching
    dragged = false; if (!isOpen || turning || moving || e.button || !e.isPrimary || zoomed()) return;
    const touch = e.pointerType !== "mouse", press = e.target.closest("a,button"), edge = press ? 0 : edgeAt(e.clientX);
    if (!touch && !edge) return;
    d = { x: e.clientX, y: e.clientY, id: e.pointerId, edge, leaf: null, vx: 0, lx: e.clientX, lt: e.timeStamp };
  });
  addEventListener("pointermove", (e) => {
    const mouse = e.pointerType === "mouse";
    if (mouse && body.classList.contains("is-wide")) { mx = e.clientX / W * 2 - 1; my = e.clientY / H * 2 - 1; camera(0); }
    if (mouse && isOpen && !d) book.classList.toggle("edge-cursor", !!e.target.closest && !!e.target.closest(".book") && !e.target.closest("a,button") && !!edgeAt(e.clientX));
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.leaf) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { d = null; return; }
      if (Math.abs(dx) < 8) return;
      const dir = dx < 0 ? 1 : -1; if (turning || at + dir < 0 || at + dir >= spreads.length || calm.matches) { if (calm.matches && Math.abs(dx) > 40) { dragged = true; d = null; step(dir); } else if (!calm.matches) d = null; return; }
      dragged = true; want = null; d.dir = dir; d.leaf = lift(dir > 0 ? at : at - 1); body.classList.add("is-dragging"); getSelection().removeAllRanges();
    }
    const travel = Math.abs(d.dir > 0 ? Math.min(0, dx) : Math.max(0, dx)) / (solo ? PW * 1.15 : PW * 1.9);
    d.leaf.set(d.dir > 0 ? travel : 1 - travel);
    const dt = e.timeStamp - d.lt; if (dt > 0) { d.vx = mix(d.vx, (e.clientX - d.lx) / dt, .5); d.lx = e.clientX; d.lt = e.timeStamp; }
  });
  function drop(e) {
    if (!d || e.pointerId !== d.id) return; const q = d; d = null; body.classList.remove("is-dragging");
    if (!q.leaf) { if (q.edge && e.type === "pointerup" && Math.abs(e.clientX - q.x) < 8 && Math.abs(e.clientY - q.y) < 8) step(q.edge); return; }
    const vx = e.timeStamp - q.lt > 80 ? 0 : q.vx;   // held still before letting go: that's not a flick
    const forward = Math.abs(vx) > .35 ? vx < 0 : q.leaf.t > .5, to = e.type === "pointercancel" ? (q.dir > 0 ? 0 : 1) : forward ? 1 : 0;
    q.leaf.finish(to, 260 + 420 * Math.abs(to - q.leaf.t));
  }
  addEventListener("pointerup", drop); addEventListener("pointercancel", drop);
  // scrolling: one page per push, unless the page itself still has something to scroll to
  let sum = 0, quiet = 0, spent = 0;
  addEventListener("wheel", (e) => {
    if (viewer.open || moving || e.ctrlKey || body.classList.contains("tabs-open")) return;
    clearTimeout(quiet); quiet = setTimeout(() => { sum = 0; spent = 0; }, 170);
    const side = Math.abs(e.deltaX) > Math.abs(e.deltaY), by = (side ? e.deltaX : e.deltaY) * (e.deltaMode ? 33 : 1);
    if (!isOpen) { if (!side && by > 0 && (sum += by) > 40) { spent = performance.now(); open(); } return; }
    if (!side) { const pg = e.target.closest(".page"); if (pg && (by > 0 ? pg.scrollTop < pg.scrollHeight - pg.clientHeight - 2 : pg.scrollTop > 1)) { spent = performance.now(); return; } }
    if (spent && !(performance.now() - spent > 1100 && Math.abs(by) >= 90)) return;
    sum += by; if (Math.abs(sum) > 45) { step(sum > 0 ? 1 : -1); sum = 0; spent = performance.now(); }
  }, { passive: true });
  book.addEventListener("click", (e) => {
    if (dragged) { e.preventDefault(); return; }
    const g = e.target.closest("[data-go]"), w = e.target.closest("[data-watch]"), pr = e.target.closest(".print");
    if (g) go(g.dataset.go);
    else if (w) see([{ full: w.dataset.watch, cap: w.dataset.cap, src: w.querySelector("img").src }], 0);
    else if (pr) { const it = pr._print.stack[pr._print.i], all = it.pool; see(all, Math.max(0, it.full ? all.findIndex(x => x.full === it.full) : all.indexOf(it))); }
  });

  /* ---------- start ---------- */
  $("snow").innerHTML = Array.from({ length: 44 }, (_, i) => { const r = (n) => { const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); }; return `<circle class="flake" cx="${(944 + r(1) * 452).toFixed(0)}" cy="60" r="${(1.5 + r(2) * 2.6).toFixed(1)}" style="--drift:${(r(3) * 60 - 30).toFixed(0)}px;--rest:${(r(4) * 320).toFixed(0)}px;animation-duration:${(7 + r(5) * 8).toFixed(1)}s;animation-delay:-${(r(6) * 15).toFixed(1)}s"/>`; }).join("");
  layout();
  addEventListener("resize", () => { if (turning || moving) { setTimeout(() => dispatchEvent(new Event("resize")), 400); return; } halt(); layout(); land(); });
  document.fonts && document.fonts.ready.then(() => camera(p));
  // links people already have to parts of the earlier site (the READMEs on GitHub use the project ones) open the matching chapter
  const OLD = { intro: "start", projects: "contents", skills: "purdue", timeline: "road", life: "fun", reel: "fun", "fun-side": "fun", "project-asabc": "llm", "project-hockey-cv": "hockey-ai", "project-tennis101": "tennis", "project-aviation": "flight", "project-datamine": "purdue", "project-drowning": "pitch", "project-ventrix": "ventrix" };
  const asked = () => { const id = location.hash.slice(1); return OLD[id] || id; };
  const h = asked(); if (h && find(h) >= 0) { want = h; show(find(h)); open(true); }
  addEventListener("hashchange", () => { const id = asked(), i = find(id); if (i < 0) return; want = id; if (isOpen) { if (i !== at) jump(i); } else { show(i); open(); } });
})();
