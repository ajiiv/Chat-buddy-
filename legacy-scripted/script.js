// =========================================================
// ChatBuddy: a scripted chat bot in plain JavaScript
// The bot's knowledge (rules, greeting, buttons) lives in answers.js,
// which loads first. This file is the "engine" that uses it.
// =========================================================

// ---- 1. Grab the elements we need ----
const messagesEl = document.getElementById("messages");
const form = document.getElementById("composer");
const input = document.getElementById("user-input");
const quickRepliesEl = document.getElementById("quick-replies");
const clearBtn = document.getElementById("clear-chat");

// ---- 2. Pick a rule for what the user typed ----
// \b = "word boundary", so "hi" only matches the whole word, not "this".
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); // so "d'ate" or "10x10" can't break the pattern
}

function matchesWord(text, word) {
  return new RegExp(`\\b${escapeRegex(word)}\\b`, "i").test(text);
}

// Strip accents so "Duniatè" matches the keyword "duniate".
// normalize("NFD") splits "è" into "e" + an accent mark; the regex removes the marks.
function removeAccents(text) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function findRule(text) {
  const clean = removeAccents(text);
  return rules.find((rule) => rule.keywords.some((word) => matchesWord(clean, word)));
}

// ---- 3. Saving the conversation (localStorage) ----
const STORAGE_KEY = "duniate-chat-history";
let history = [];

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveHistory() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch {
    // storage blocked or full: chat still works, it just won't be remembered
  }
}

// ---- 4. Show a message bubble (with an optional link) ----
function addMessage(text, sender, link = null, save = true) {
  const bubble = document.createElement("div");
  bubble.className = `msg ${sender}`;
  bubble.textContent = text; // textContent, NOT innerHTML (safe from typed-in HTML)

  if (link) {
    // Build the link with DOM methods too, never by pasting HTML strings
    const a = document.createElement("a");
    a.className = "msg-link";
    a.href = link.url;
    a.textContent = `${link.label} →`;
    a.target = "_blank";      // open the website in a new tab
    a.rel = "noopener";       // security: new tab can't control this page
    bubble.appendChild(a);
  }

  messagesEl.appendChild(bubble);
  messagesEl.scrollTop = messagesEl.scrollHeight;

  if (save) {
    history.push({ text, sender, link });
    saveHistory();
  }
  return bubble;
}

// ---- 5. Bot replies after a short "typing…" pause ----
function botReply(text, link = null) {
  const typing = addMessage("ChatBuddy is typing…", "bot typing", null, false);
  setTimeout(() => {
    typing.remove();
    addMessage(text, "bot", link);
  }, 700);
}

// ---- 6. Sending: used by both the form and the buttons ----
function sendMessage(text) {
  text = text.trim();
  if (!text) return;
  addMessage(text, "user");
  const rule = findRule(text);
  if (rule) {
    botReply(rule.reply, rule.link);
  } else {
    botReply(fallbackReply);
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  sendMessage(input.value);
  input.value = "";
});

// ---- 7. Quick-reply buttons ----
quickReplies.forEach((label) => {
  const chip = document.createElement("button");
  chip.type = "button";
  chip.className = "chip";
  chip.textContent = label;
  chip.addEventListener("click", () => sendMessage(label));
  quickRepliesEl.appendChild(chip);
});

// ---- 8. Start up: restore the saved chat, or greet a new visitor ----
function startChat() {
  history = loadHistory();
  messagesEl.innerHTML = ""; // safe: emptying, not inserting user text
  if (history.length) {
    history.forEach((m) => addMessage(m.text, m.sender, m.link, false));
  } else {
    botReply(greeting);
  }
}

clearBtn.addEventListener("click", () => {
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
  startChat();
});

startChat();
input.focus();
