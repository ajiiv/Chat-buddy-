// =========================================================
// ChatBuddy's interactive robot.
// The body is a picture made with Higgsfield (art/robot*.webp).
// Its face is drawn ON TOP of the dark screen with HTML + CSS,
// so the eyes and mouth can move freely:
//   - eyes follow your mouse / finger
//   - random blinking
//   - moods set by the chat: idle, listening, thinking, talking
//   - short reactions ("emotes"): happy, sad, sleepy, dizzy
//   - click / tap the robot to "boop" it
// Everything is exposed as window.ChatRobot for app.js to use.
// =========================================================

(function () {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const robots = [];
  let mood = "idle";

  // Build one robot inside `host`. variant: "head" (small) or "full" (whole body)
  function mount(host, variant) {
    host.classList.add("robot");
    host.dataset.variant = variant;
    host.dataset.mood = mood;
    host.innerHTML = `
      <div class="r-body">
        <img class="r-img" src="art/robot${variant === "head" ? "-head" : ""}.webp" alt="" draggable="false" />
        <span class="r-bulb"></span>
        <div class="r-screen">
          <div class="r-eyes"><span class="r-eye"></span><span class="r-eye"></span></div>
          <div class="r-mouth"><span class="r-smile"></span><i></i><i></i><i></i><i></i></div>
        </div>
        <span class="r-zzz">z<b>z</b><b>Z</b></span>
      </div>
      <span class="r-say" role="status"></span>`; // fixed markup, no user text

    const robot = { el: host, say: host.querySelector(".r-say"), sayTimer: 0 };
    robots.push(robot);
    scheduleBlink(robot);
    return robot;
  }

  // ---- Blinking: at random moments, like a real face ----
  function scheduleBlink(robot) {
    setTimeout(() => {
      if (!robot.el.dataset.emote) {
        robot.el.classList.add("blink");
        setTimeout(() => robot.el.classList.remove("blink"), 150);
      }
      scheduleBlink(robot);
    }, 2200 + Math.random() * 3800);
  }

  // ---- Moods (set by the chat) and emotes (short reactions) ----
  function setMood(next) {
    mood = next;
    robots.forEach((r) => (r.el.dataset.mood = next));
  }

  let emoteTimer = 0;
  function emote(name, ms = 1200) {
    clearTimeout(emoteTimer);
    robots.forEach((r) => (r.el.dataset.emote = name));
    if (ms) emoteTimer = setTimeout(clearEmote, ms);
  }
  function clearEmote() {
    robots.forEach((r) => delete r.el.dataset.emote);
  }

  // ---- A little speech bubble next to the big robot ----
  function say(robot, text, ms = 2200) {
    if (!robot) return;
    clearTimeout(robot.sayTimer);
    robot.say.textContent = text;
    robot.say.classList.remove("show");
    void robot.say.offsetWidth; // restart the pop-in animation
    robot.say.classList.add("show");
    robot.sayTimer = setTimeout(() => robot.say.classList.remove("show"), ms);
  }

  // ---- Boop! Click or tap the robot ----
  let boops = [];
  function makeBoopable(robot, onBoop) {
    const el = robot.el;
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    const boop = () => {
      el.classList.remove("boop");
      void el.offsetWidth; // restart the jump animation
      el.classList.add("boop");
      const now = Date.now();
      boops = boops.filter((t) => now - t < 3000).concat(now);
      const dizzy = boops.length >= 5;
      if (dizzy) boops = [];
      emote(dizzy ? "dizzy" : "happy", dizzy ? 2200 : 1000);
      onBoop?.(dizzy);
    };
    el.addEventListener("click", boop);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); boop(); }
    });
  }

  // ---- Eyes follow the pointer (one listener for every robot) ----
  let pointer = null;
  let frameQueued = false;
  function track() {
    frameQueued = false;
    if (!pointer || reduceMotion.matches) return;
    robots.forEach(({ el }) => {
      const box = el.getBoundingClientRect();
      if (!box.width) return; // hidden
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height * 0.3; // roughly where the face is
      // -1 … 1 in each direction; the face reacts more when you're close
      const lx = Math.max(-1, Math.min(1, (pointer.x - cx) / 220));
      const ly = Math.max(-1, Math.min(1, (pointer.y - cy) / 220));
      el.style.setProperty("--lx", lx.toFixed(3));
      el.style.setProperty("--ly", ly.toFixed(3));
    });
  }
  document.addEventListener("pointermove", (e) => {
    pointer = { x: e.clientX, y: e.clientY };
    wake();
    if (!frameQueued) { frameQueued = true; requestAnimationFrame(track); }
  }, { passive: true });

  // ---- Falls asleep when nobody is around; wakes up happy ----
  const SLEEP_AFTER = 30000;
  let sleepTimer = 0;
  let asleep = false;
  function wake() {
    clearTimeout(sleepTimer);
    if (asleep) { asleep = false; emote("happy", 900); }
    sleepTimer = setTimeout(() => {
      if (mood !== "idle") return wake(); // never doze off mid-answer
      asleep = true;
      emote("sleepy", 0); // stays until woken
    }, SLEEP_AFTER);
  }
  ["keydown", "pointerdown", "focusin"].forEach((t) => document.addEventListener(t, wake, { passive: true }));
  wake();

  window.ChatRobot = { mount, makeBoopable, setMood, emote, say };
})();
