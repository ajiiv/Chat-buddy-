// =========================================================
// ChatBuddy front end: sends messages to OUR server (never
// straight to Claude), and shows the reply as it streams in.
// =========================================================

const messagesEl = document.getElementById("messages");
const form = document.getElementById("composer");
const input = document.getElementById("user-input");
const sendBtn = document.getElementById("send-btn");
const quickRepliesEl = document.getElementById("quick-replies");
const statusText = document.getElementById("status-text");

// ---- The robots (see robot.js): a small head in the header, a big one on the welcome stage ----
ChatRobot.mount(document.getElementById("avatar"), "head");

const stage = document.createElement("div");
stage.className = "stage";
const stageRobotEl = document.createElement("div");
stageRobotEl.setAttribute("aria-label", "Say hi to ChatBuddy");
const stageHint = document.createElement("p");
stageHint.className = "stage-hint";
stageHint.textContent = "Tap me, or ask a question below";
stage.append(stageRobotEl, stageHint);
const stageRobot = ChatRobot.mount(stageRobotEl, "full");

const BOOP_LINES = [
  "Hi there! 👋",
  "Hehe, that tickles!",
  "Beep boop! Ask me anything.",
  "I know this website inside out.",
  "Need a hand? I've got two!",
];
let boopLine = 0;
ChatRobot.makeBoopable(stageRobot, (dizzy) => {
  if (dizzy) return ChatRobot.say(stageRobot, "Whoa… everything's spinning 😵‍💫", 2200);
  ChatRobot.say(stageRobot, BOOP_LINES[boopLine++ % BOOP_LINES.length]);
});

// Inside a website (opened by embed.js) we show a close button
const isEmbed = new URLSearchParams(location.search).has("embed");
if (isEmbed) document.body.classList.add("embed");

let config = null;
let history = []; // [{ role: "user" | "assistant", content: "..." }]
let storageKey = "chatbuddy-history";
let busy = false;

// ---- Robot mood: "idle" | "listening" | "thinking" | "talking" ----
function setMood(mood) {
  ChatRobot.setMood(mood);
  statusText.textContent =
    mood === "thinking" ? "Thinking…" : mood === "talking" ? "Typing…" : mood === "listening" ? "Listening…" : "Online";
}

// While you type, the robot looks down at the message box and listens
input.addEventListener("input", () => {
  if (!busy) setMood(input.value.trim() ? "listening" : "idle");
});
input.addEventListener("blur", () => {
  if (!busy) setMood("idle");
});

// ---- Saving the conversation in this browser ----
function loadHistory() {
  try { return JSON.parse(localStorage.getItem(storageKey)) || []; } catch { return []; }
}
function saveHistory() {
  try { localStorage.setItem(storageKey, JSON.stringify(history)); } catch {}
}

// ---- Show text with clickable links and emails (built safely, no innerHTML) ----
const LINK_PATTERN = /(https?:\/\/[^\s<>()"]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g;
function renderText(el, text) {
  el.textContent = "";
  text.split(LINK_PATTERN).forEach((part, i) => {
    if (i % 2 === 0) return el.append(part); // plain text
    const clean = part.replace(/[.,!?;:]+$/, ""); // don't swallow the sentence's full stop
    const a = document.createElement("a");
    a.textContent = clean;
    a.href = clean.includes("@") && !clean.startsWith("http") ? `mailto:${clean}` : clean;
    a.target = "_blank";
    a.rel = "noopener";
    el.append(a, part.slice(clean.length));
  });
}

function addBubble(text, sender) {
  const bubble = document.createElement("div");
  bubble.className = `msg ${sender}`;
  renderText(bubble, text);
  messagesEl.appendChild(bubble);
  scrollDown();
  return bubble;
}

function addTypingDots() {
  const dots = document.createElement("div");
  dots.className = "msg bot typing";
  dots.innerHTML = "<span></span><span></span><span></span>"; // fixed markup, no user text
  messagesEl.appendChild(dots);
  scrollDown();
  return dots;
}

function scrollDown() {
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

// ---- Ask the server, and read the answer as it streams ----
async function askServer() {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages: history }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Something went wrong. Please try again.");
  }
  return res.body.getReader();
}

async function sendMessage(text) {
  text = text.trim();
  if (!text || busy) return;
  busy = true;
  sendBtn.disabled = true;
  sendBtn.classList.remove("whoosh");
  void sendBtn.offsetWidth; // restart the animation
  sendBtn.classList.add("whoosh");

  history.push({ role: "user", content: text });
  saveHistory();
  addBubble(text, "user");

  setMood("thinking");
  const dots = addTypingDots();
  let bubble = null;
  let answer = "";

  try {
    const reader = await askServer();
    const decoder = new TextDecoder();
    let buffer = "";

    // The server sends one JSON object per line
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop(); // last piece may be incomplete; keep it for next time

      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.type === "text") {
          if (!bubble) {
            dots.remove();
            bubble = addBubble("", "bot streaming");
            setMood("talking");
          }
          answer += event.text;
          bubble.textContent = answer; // plain text while streaming (fast)
          scrollDown();
        } else if (event.type === "error") {
          throw new Error(event.message);
        }
      }
    }

    if (!answer) throw new Error("No reply came back. Please try again.");
    bubble.classList.remove("streaming");
    renderText(bubble, answer); // turn URLs into links once it's finished
    history.push({ role: "assistant", content: answer });
    saveHistory();
    ChatRobot.emote("happy", 1100); // a little smile when it finishes
  } catch (err) {
    dots.remove();
    if (bubble) bubble.classList.remove("streaming");
    addBubble(err.message, "bot error");
    ChatRobot.emote("sad", 2000);
    history.pop(); // forget the unanswered question so it can be asked again
    saveHistory();
  } finally {
    setMood("idle");
    busy = false;
    sendBtn.disabled = false;
    input.focus();
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = input.value;
  input.value = "";
  sendMessage(text);
});

// ---- Start-up ----
function showGreeting() {
  setMood("talking");
  const bubble = addBubble(config.greeting, "bot");
  setTimeout(() => setMood("idle"), 900);
  return bubble;
}

function startChat() {
  history = loadHistory();
  messagesEl.textContent = "";
  messagesEl.append(stage); // the big interactive robot sits at the top of the chat
  showGreeting();
  setTimeout(() => ChatRobot.say(stageRobot, history.length ? "Welcome back! 👋" : "Hi! I'm ChatBuddy 👋", 2600), 500);
  history.forEach((m) => addBubble(m.content, m.role === "user" ? "user" : "bot"));
}

document.getElementById("clear-chat").addEventListener("click", () => {
  history = [];
  saveHistory();
  startChat();
});

document.getElementById("close-chat").addEventListener("click", () => {
  window.parent.postMessage({ chatbuddy: "close" }, "*");
});

(async function init() {
  try {
    config = await (await fetch("/api/config")).json();
  } catch {
    config = { siteName: "ChatBuddy", siteUrl: "", greeting: "Hi! How can I help?", quickReplies: [] };
  }
  document.getElementById("site-name").textContent = config.siteName;
  // Demo mode: answers come straight from the website, not the AI. Say so honestly.
  if (config.demo) {
    const badge = document.createElement("span");
    badge.className = "demo-badge";
    badge.textContent = "Demo";
    badge.title = "Demo mode: answers are taken straight from the website, without the AI";
    document.getElementById("site-name").append(" ", badge);
  }
  document.title = `${config.siteName} · ChatBuddy`;
  storageKey = `chatbuddy:${config.siteUrl}`; // separate history per website

  config.quickReplies.forEach((label, i) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.style.setProperty("--i", i); // used by CSS to stagger the entrance
    chip.textContent = label;
    chip.addEventListener("click", () => sendMessage(label));
    quickRepliesEl.appendChild(chip);
  });

  startChat();
  input.focus();
})();
