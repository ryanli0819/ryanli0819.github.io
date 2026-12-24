/* The pages of the book, in order. Two entries = one spread (left, right).
   chap  = starts a chapter (listed on the contents page and in the sidebar); tab = its short name in the sidebar;
   note  = the few words under it on the contents page; plate / loop = the picture (still / moving) beside the contents list
   solo: false = left out on phones, where one page shows at a time
   Links, résumé, email, dates and photo lists come from js/data.js. Moving pictures are the small loops in assets/book/. */
(function () {
  const S = window.SITE, L = window.LIFE, me = S.person, P = Object.fromEntries(S.projects.map(p => [p.id, p]));
  const PHOTO = "assets/life/img/", REEL = "assets/life/video/", GAME = "https://imryanli.com/Tennis101/";
  const ext = (label, url) => `<a href="${url}" target="_blank" rel="noopener">${label}</a>`;
  const links = (...a) => `<p class="links">${a.join("")}</p>`;
  const head = (t, sub) => `<header><h2>${t}</h2>${sub ? `<p class="sub">${sub}</p>` : ""}</header>`;
  const pic = (src, alt, cap = "") => `<figure><img src="${src}" alt="${alt}" decoding="async" draggable="false">${cap ? `<figcaption>${cap}</figcaption>` : ""}</figure>`;
  // a picture that moves once its page is open; a click opens the whole video
  const loop = (id, cap, full = `assets/book/${id}.mp4`, ratio = "16 / 9") => `<figure class="film"><button class="reel" style="aspect-ratio:${ratio}" data-watch="${full}" data-cap="${cap}" aria-label="Open the video: ${cap}">
      <img src="assets/book/${id}.jpg" alt="" decoding="async" draggable="false"><video src="assets/book/${id}.mp4" muted loop playsinline preload="none" tabindex="-1"></video></button><figcaption>${cap}</figcaption></figure>`;

  // accuracy on each test set (the paper's table; the same rows js/viz.js uses)
  const sets = [["Same room, held out", "1,786", 83.5], ["Same room, later", "65,065", 77.4], ["Same game, other rooms", "50,659", 75.9], ["Other games", "28,507", 77.3], ["Food, outdoor, shopping", "41,191", 76.2]];

  // the scrapbook: each print works through its own stack, and opens the whole set it came from
  // where the people are in each photo (0-1 across, 0-1 down), so no print crops them out
  const FOCUS = {
    "hockey-shot": [.36, .3], "hockey-back-19": [.5, .4], "hockey-anthem": [.42, .4], "hockey-lexington": [.48, .5], "hockey-laugh": [.5, .3], "hockey-carry": [.6, .5], "hockey-big-hit": [.5, .4], "hockey-bond": [.6, .2],
    "hockey-skate": [.52, .5], "hockey-boys": [.6, .4], "hockey-chase": [.55, .5], "hockey-pose": [.73, .5], "hockey-rush": [.72, .4], "hockey-battle": [.6, .4], "hockey-bench": [.5, .6], "hockey-phone-case": [.42, .5],
    "japan-torii": [.45, .62], "surf-barrel": [.46, .5], "china-hohhot-horses": [.55, .6], "ski-copper": [.44, .65], "seoul-brother": [.5, .45], "surf-young": [.45, .5], "japan-nature": [.35, .72], "world-cup-flag": [.45, .5],
    "surf-seoul": [.44, .5], "china-horse": [.5, .65], "surf-long-island": [.5, .58], "space-saturn-v": [.5, .64], "space-patches": [.5, .4], "moon-night": [.5, .45]
  };
  const SMALL = { "china-hohhot-horses": "Horse riding in Hohhot", "china-horse": "On the grassland, Hohhot", "world-cup-flag": "World Cup flag bearer" };   // captions too long for a print; the whole one shows when it's opened
  const photos = (list) => { const set = list.map(([f, cap]) => ({ id: f, src: PHOTO + f + ".jpg", cap, small: SMALL[f], at: FOCUS[f] })); set.forEach(x => { x.pool = set; }); return set; };
  const reel = (id, file, cap, at) => ({ at, src: `assets/book/fun-${id}.jpg`, loop: `assets/book/fun-${id}.mp4`, full: REEL + file, cap });
  const hockey = photos(L.hockey), world = photos(L.world);
  const surf = reel("surf", "reel/surf.mp4", "Seoul wave pool", [.5, .3]), wake = reel("wake", "reel/surf.mp4", "Wakesurfing at sunset", [.5, .3]), ski = reel("ski", "reel/ski.mp4", "Skiing"), golf = reel("golf", "reel/golf.mp4", "280-yard drive in China"), tennis = reel("tennis", "reel/tennis.mp4", "Tennis"), rink = reel("hockey", "reel/hockey.mp4", "Game day");
  const sports = [surf, golf, tennis, ski, rink]; [...sports, wake].forEach(x => { x.pool = sports; });
  const some = (set, ids) => ids.split(" ").map(id => set.find(x => x.id === id)), rest = (set, ...used) => set.filter(x => !used.flat().includes(x));
  // upright photos go in upright prints, wide ones in wide prints
  const hockeyUp = some(hockey, "hockey-back-19 hockey-laugh hockey-big-hit hockey-phone-case"), hockeyWide = rest(hockey, hockeyUp);
  const worldWide = some(world, "surf-barrel ski-copper space-patches surf-young moon-night surf-seoul"), worldUp = some(world, "china-hohhot-horses japan-torii seoul-brother japan-nature world-cup-flag china-horse surf-long-island space-saturn-v");
  window.STACKS = {
    surf: [surf, wake], ski: [ski], golf: [golf], tennis: [tennis], rink: [rink],
    hockeyUp, hockeyWide: [rink, ...hockeyWide], hockeyAll: [hockeyUp[0], ...rest(hockey, hockeyUp[0])], worldUp, worldWide
  };
  const print = (k, tilt, c = "") => `<button class="print ${c}" data-stack="${k}" style="--r:${tilt}deg"></button>`;

  // the timeline's titles in a few words, and the chapter each one belongs to
  const SHORT = { "Varsity Hockey, Assistant Captain": ["Varsity hockey, assistant captain", "fun"], "Varsity Ultimate Frisbee": ["Varsity ultimate frisbee"], "LexMACS": ["LexMACS, the math and CS club"], "Youth Entrepreneurship Service": ["Startup pitch, 2nd in the state", "pitch"],
    "AI & Art Camp at the MIT Media Lab": ["AI and art camp, MIT Media Lab"], "LLM research → IEEE paper": ["LLM research with a Purdue PhD team", "llm"], "Hockey computer vision": ["Hockey computer vision, IEYI award", "hockey-ai"], "Ventrix Supply internship": ["Ventrix Supply internship", "ventrix"], "Purdue · Data Analytics": ["Purdue, data analytics", "purdue"] };
  const stop = (t, i) => { const [name, id] = SHORT[t.title] || [t.title], when = t.when.replace(" →", "").replace("Summer after Grade", "After grade"); return `<li style="--i:${i}"><span>${when}</span>${id ? `<button class="jump" data-go="${id}">${name}</button>` : `<b>${name}</b>`}</li>`; };

  window.BOOK = [
    /* ---- who he is ---- */
    { id: "start", tab: "Start", cls: "bleed", solo: false, html: `<figure><picture><source media="(max-width: 759px), (max-aspect-ratio: 95/100), (max-height: 499px)" srcset="assets/img/ryan-smile-phone.jpg"><img src="assets/img/ryan-smile.jpg" alt="Ryan Li smiling, at work in a boba shop" draggable="false"></picture><figcaption class="hand">Here's a lil something about me</figcaption></figure>` },
    { alias: "start", cls: "hook", html: `
      <img class="hook-pic" loading="lazy" src="assets/img/ryan-smile-phone.jpg" alt="Ryan Li smiling, at work in a boba shop" draggable="false">
      <h2>I'm Ryan&nbsp;Li.</h2>
      <p class="big">A curious Purdue student trying to find my way into <mark>computer science</mark>.</p>
      <p>I play hockey, and breaking down game tape by hand was slow. So I trained a program to do it.</p>
      ${links(ext("Résumé", me.resume), ext("GitHub", me.github), `<a href="mailto:${me.email}">Email</a>`)}
      <button class="next" data-go="+1"><span class="on-mouse">Turn the page</span><span class="on-touch">Swipe to turn the page</span></button>` },

    /* ---- contents ---- */
    { cls: "bleed plate", solo: false, html: `<div id="plate"></div>` },
    { cls: "toc", id: "contents", tab: "Contents", html: `<h2>Contents</h2><div id="tocList"></div>` },

    /* ---- Purdue ---- */
    { chap: "Purdue", tab: "Purdue", note: "Data analytics, May 2029", id: "purdue", plate: `<p>B.S. Data Analytics Application and Technology</p>`, html: `
      ${head("Purdue", S.purdue.college + ", West Lafayette")}
      <p class="big">${S.purdue.degree}</p>
      <dl><dt>Graduating</dt><dd>${S.purdue.grad.replace("Expected ", "")} (expected)</dd><dt>Going into</dt><dd>Computer science</dd></dl>
      <h3>Right now</h3>
      <ul><li>SQL on real datasets in ${ext("The Data Mine", "https://datamine.purdue.edu/")}</li><li>Cleaning <button class="jump" data-go="flight">flight-simulator data</button></li><li>Looking for research and internships</li></ul>
      <h3>Before</h3>
      <dl><dt>School</dt><dd>Lexington High School, MA</dd><dt>GPA</dt><dd>3.78 unweighted</dd><dt>SAT</dt><dd>1530, 800 in Math</dd></dl>` },
    { html: `
      ${head("My tools", "and where I used each one")}
      <ul class="tools">${[
        ["PyTorch, CNNs, YOLO, OpenCV", "hockey-ai", "Hockey computer vision"], ["LLM prompt-tuning, evaluation", "llm", "LLM research"], ["HTML, JavaScript, pose detection, SQLite", "tennis", "Tennis101"],
        ["Python, data cleaning, validation", "flight", "Flight-simulator data"], ["Exploratory analysis, statistics", "ventrix", "Ventrix internship"], ["Market analysis, pitching", "pitch", "Startup pitch"]
      ].map(([t, id, n], i) => `<li style="--i:${i}"><b>${t}</b><button class="jump" data-go="${id}">${n}</button></li>`).join("")}</ul>
      <p class="also">Also SQL, C++, Java, R (basic), scikit-learn, NumPy and Matplotlib.</p>
      ${links(ext("Résumé", me.resume), ext("GitHub", me.github))}` },

    /* ---- LLM research ---- */
    { chap: "LLM research", tab: "LLM research", note: "Co-author, IEEE AIxHeart 2024", id: "llm", loop: "asabc", fit: "dark", html: `
      ${head('An LLM that filters <span class="nb">live-stream</span> chat', "Co-author, IEEE AIxHeart 2024")}
      ${loop("asabc", "How the filter works (illustration)")}
      <p>Chat on Douyu is full of slang and sarcasm that keyword filters miss. We prompt-tuned a pre-trained LLM to catch the negative messages.</p>
      <div class="nums"><p><b data-n="8,925">8,925</b> messages to train on</p><p><b data-n="185,000+">185,000+</b> messages to test on</p></div>` },
    { html: `
      <figure class="wide"><img src="${me.photo}" alt="Ryan and a colleague at the AIx conference" decoding="async" draggable="false"><figcaption>At AIxHeart 2024. I'm on the right.</figcaption></figure>
      <h3>Accuracy on chat it hadn't seen</h3>
      <ul class="bars">${sets.map(([n, c, v], i) => `<li style="--v:${v / 100};--i:${i}"><span>${n} <i>${c}</i></span><b>${v}%</b></li>`).join("")}</ul>
      <p>About 270 hours over one summer with Prof. Yang's PhD team at Purdue.</p>
      <p class="cite">${P.asabc.citation}</p>
      ${links(ext("Research code", P.asabc.links[0].url), ext("Project page", P.asabc.repo))}` },

    /* ---- hockey computer vision ---- */
    { chap: "Hockey computer vision", tab: "Hockey vision", note: "Distinction Award, IEYI China", id: "hockey-ai", loop: "hockey-cv", html: `
      ${head("A program that watches hockey film", "Distinction Award, International Exhibition for Young Inventors, China")}
      ${loop("hockey-cv", "Its real output on game film", P["hockey-cv"].demo, "1132 / 634")}
      <div class="nums"><p><b data-n="90%+">90%+</b> classification accuracy</p><p><b data-n="90">90</b> hours of independent research in grade 12</p></div>
      ${links(ext("Code", P["hockey-cv"].repo), ext("More output", P["hockey-cv"].repo + "/tree/main/demo"))}` },
    { html: `
      ${loop("rink", "What it keeps track of (illustration)", undefined, "2 / 1")}
      <h3>How it works</h3>
      <ol class="pipe" style="--n:4">${[["YOLO", "finds everyone on the ice"], ["A CNN", "sorts them into teams by jersey"], ["Tracking", "follows each one frame by frame"], ["Pixels to meters", "gives speed and distance"]].map(([b, t], i) => `<li style="--i:${i}"><b>${b}</b> ${t}</li>`).join("")}</ol>
      <h3>What I added</h3>
      <p>It builds on ${ext("Raúl Vizcarra Chirinos's open-source tracker", P["hockey-cv"].links[0].url)}. I trained the team classifier and added the puck as a class.</p>` },

    /* ---- Tennis101 ---- */
    { chap: "Tennis101", tab: "Tennis101", note: "A game built from real serves", id: "tennis", loop: "tennis", html: `
      ${head("Tennis101", "A browser game I'm building. You can play it now.")}
      ${loop("tennis", "Sinner's serve in the game, with the joints behind it", undefined, "16 / 10")}
      <p>Written in HTML and JavaScript, with Python for the motion data. Each pro's real height, weight and reach change how they play.</p>
      ${links(ext("Play it", GAME), ext("Code", P.tennis101.repo))}` },
    { html: `
      <h3>From match film to the game</h3>
      <div class="serve"><b></b><b>Toss</b><b>Trophy</b><b>Contact</b>
        <span>Film</span>${["toss", "trophy", "contact"].map((k, i) => `<img style="--i:${i}" src="assets/projects/tennis101/video-${k}.jpg" alt="Match film at the ${k}, with the detected joints drawn on" decoding="async" draggable="false">`).join("")}
        <span>Game</span>${["toss", "trophy", "contact"].map((k, i) => `<img style="--i:${i + 3}" src="assets/projects/tennis101/game-${k}.jpg" alt="The game at the ${k}" decoding="async" draggable="false">`).join("")}</div>
      <ol class="pipe" style="--n:3">${[["Pose detection", "finds his joints on film"], ["Cleaning", "fixes the positions it got wrong"], ["The game", "plays the same motion back"]].map(([b, t], i) => `<li style="--i:${i}"><b>${b}</b> ${t}</li>`).join("")}</ol>
      <p class="cite">Slow-motion film: @hitwithme</p>` },

    /* ---- data work ---- */
    { chap: "Flight-simulator data", tab: "Flight data", note: "Purdue, ongoing", id: "flight", loop: "aviation", fit: "light", html: `
      ${head("Flight-simulator data", "Purdue, ongoing")}
      ${loop("aviation", "What the cleaning does (illustration)")}
      <p>A Bay Area company is training an AI to help student pilots. It learns from Purdue's flight simulators, and I clean, structure and check that data first.</p>
      ${links(ext("Project page", P.aviation.repo))}` },
    { chap: "Ventrix Supply", tab: "Ventrix", note: "Internship, summer 2026", id: "ventrix", loop: "ventrix", fit: "light", html: `
      ${head("Ventrix Supply", "Storage management intern, May to July 2026")}
      ${loop("ventrix", "Stock by storage bay (illustration)")}
      <p>A New England distributor of TCL air conditioners. I analyzed the warehouse stock every day, caught the counts that didn't match, and confirmed shipping orders with sales.</p>
      ${links(ext("Project page", P.ventrix.repo))}` },

    /* ---- pitch, timeline ---- */
    { chap: "Startup pitch", tab: "Startup pitch", note: "2nd in the state", id: "pitch", loop: "drowning", fit: "light", html: `
      ${head("A camera that spots drowning", "Startup pitch, 2nd place in the state competition")}
      ${loop("drowning", "The idea (illustration)")}
      <p>Software that notices when a swimmer stops moving and alerts a lifeguard. I did the market analysis and pitched it, through the Youth Entrepreneurship Service.</p>
      ${links(ext("Project page", P.drowning.repo))}` },
    { chap: "Timeline", tab: "Timeline", note: "Grade 9 to Purdue", id: "road", plate: PHOTO + "surf-long-island.jpg", html: `
      ${head("Timeline")}
      <ol class="road">${S.timeline.map(stop).join("")}</ol>` },

    /* ---- fun: all of it on one spread ---- */
    { chap: "Fun", tab: "Fun", note: "Sports, Lexington #19, around the world", id: "fun", plate: PHOTO + "hockey-back-19.jpg", cls: "album", html: `
      <h2>Fun</h2><p>I surf, play hockey and ultimate, make art, and sing.</p>
      <div class="scrap scrap-l only-wide">${print("surf", -1.6)}${print("golf", 1.4)}${print("tennis", -1.2)}${print("ski", 1.8)}</div>
      <div class="scrap scrap-p only-phone">${print("surf", -1.6)}${print("hockeyAll", 1.4)}${print("golf", 1.1)}${print("rink", -1.3)}${print("worldUp", -1.2)}${print("tennis", 1.6)}${print("ski", 1.2)}${print("worldWide", -1)}</div>` },
    { cls: "album", solo: false, html: `
      <h3>Lexington #19</h3>
      <div class="scrap scrap-h">${print("hockeyUp", -1.4)}${print("hockeyWide", 1.1)}</div>
      <h3>Around the world</h3>
      <div class="scrap scrap-w">${print("worldWide", -1.2)}${print("worldUp", 1.3)}</div>` },

    /* ---- contact ---- */
    { cls: "bleed", solo: false, html: pic("assets/img/ryan-portrait.jpg", "Ryan at a lookout above green hills in Japan") },
    { chap: "Contact", tab: "Contact", note: "Email, résumé, GitHub", id: "contact", plate: "assets/img/ryan-portrait.jpg", cls: "contact", html: `
      ${head("Get in touch")}
      <p class="big">I'm looking for research and internships.</p>
      <p class="links col"><a href="mailto:${me.email}">${me.email}</a>${ext("Résumé (PDF)", me.resume)}${ext("github.com/ryanli0819", me.github)}</p>
      <button class="next" data-go="contents">Back to contents</button>` }
  ];
})();
