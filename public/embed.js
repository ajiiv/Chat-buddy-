// =========================================================
// EMBED: add ChatBuddy to ANY website with one line:
//   <script src="https://YOUR-SERVER/embed.js" defer></script>
// It adds a floating, animated chat button in the corner.
// Clicking it opens the chat (served by your ChatBuddy server)
// in a small window on top of the page.
// =========================================================

(function () {
  if (window.__chatbuddyLoaded) return; // don't add it twice
  window.__chatbuddyLoaded = true;

  const scriptEl = document.currentScript;
  const origin = new URL(scriptEl.src).origin; // where the ChatBuddy server lives

  const style = document.createElement("style");
  style.textContent = `
    #chatbuddy-launcher {
      position: fixed; right: 20px; bottom: 20px; z-index: 2147483646;
      width: 62px; height: 62px; border: 1px solid #2c2c30; border-radius: 50%;
      background: radial-gradient(circle at 50% 75%, rgba(255,95,174,.35), #0a0a0b 70%);
      box-shadow: 0 10px 30px rgba(0,0,0,.45), 0 0 24px rgba(255,95,174,.25); cursor: pointer;
      display: grid; place-items: center; font-size: 22px; color: #f2f1ee;
      overflow: hidden; padding: 0;
      animation: cb-pop .6s cubic-bezier(.2,.9,.3,1.4) both, cb-float 3s ease-in-out .6s infinite;
      transition: transform .2s;
    }
    #chatbuddy-launcher img {
      width: 54px; margin-top: 10px; pointer-events: none;
      animation: cb-peek 6s ease-in-out 1.5s infinite; transform-origin: 50% 100%;
    }
    #chatbuddy-launcher:hover { transform: scale(1.1) rotate(-6deg); }
    #chatbuddy-launcher:hover img { animation: cb-wave .5s ease-in-out 2; }
    #chatbuddy-launcher::after {
      content: ""; position: absolute; inset: 0; border-radius: 50%;
      border: 1px solid #ff5fae; animation: cb-ring 2.4s ease-out infinite;
    }
    #chatbuddy-launcher.open::after { display: none; }
    #chatbuddy-frame {
      position: fixed; right: 20px; bottom: 96px; z-index: 2147483647;
      width: min(400px, calc(100vw - 40px)); height: min(620px, calc(100vh - 120px));
      border: 1px solid #2c2c30; border-radius: 6px; box-shadow: 0 30px 80px rgba(0,0,0,.6);
      opacity: 0; transform: translateY(20px) scale(.95); transform-origin: bottom right;
      pointer-events: none; transition: opacity .25s, transform .3s cubic-bezier(.2,.9,.3,1.2);
    }
    #chatbuddy-frame.open { opacity: 1; transform: none; pointer-events: auto; }
    @media (max-width: 500px) {
      #chatbuddy-frame { right: 0; bottom: 0; width: 100vw; height: 100dvh; border-radius: 0; }
    }
    @keyframes cb-pop { from { transform: scale(0); } }
    @keyframes cb-float { 50% { transform: translateY(-5px); } }
    @keyframes cb-ring { from { transform: scale(1); opacity: .8; } to { transform: scale(1.6); opacity: 0; } }
    /* every few seconds the robot ducks down and pops back up to say hi */
    @keyframes cb-peek { 0%, 80%, 100% { transform: none; } 86% { transform: translateY(14px); } 93% { transform: translateY(-3px) rotate(-8deg); } }
    @keyframes cb-wave { 50% { transform: rotate(10deg); } }
    @media (prefers-reduced-motion: reduce) {
      #chatbuddy-launcher, #chatbuddy-launcher::after, #chatbuddy-launcher img { animation: none; }
    }
  `;
  document.head.appendChild(style);

  const button = document.createElement("button");
  button.id = "chatbuddy-launcher";
  button.type = "button";
  button.setAttribute("aria-label", "Open chat");
  button.setAttribute("aria-expanded", "false");
  // The robot's head (made with Higgsfield), loaded from the ChatBuddy server
  const face = document.createElement("img");
  face.src = `${origin}/art/robot-head.webp`;
  face.alt = "";
  button.appendChild(face);

  let frame = null; // created on first open, so the page loads fast

  function toggle(open) {
    if (open && !frame) {
      frame = document.createElement("iframe");
      frame.id = "chatbuddy-frame";
      frame.title = "Chat with us";
      frame.src = `${origin}/?embed=1`;
      document.body.appendChild(frame);
      void frame.offsetWidth; // let the browser draw it before animating
    }
    if (frame) frame.classList.toggle("open", open);
    button.classList.toggle("open", open);
    button.textContent = open ? "✕" : "";
    if (!open) button.appendChild(face);
    button.setAttribute("aria-expanded", String(open));
    button.setAttribute("aria-label", open ? "Close chat" : "Open chat");
  }

  button.addEventListener("click", () => toggle(button.getAttribute("aria-expanded") !== "true"));

  // The close button inside the chat sends us a message
  window.addEventListener("message", (e) => {
    if (e.origin === origin && e.data && e.data.chatbuddy === "close") toggle(false);
  });

  document.body.appendChild(button);
})();
