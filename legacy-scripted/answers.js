// =========================================================
// ANSWERS: everything the bot knows, taken from www.duniate.org
// (read on 2026-11-24). When the website changes, update THIS file.
//
// How a rule works:
//   keywords: words/phrases to look for (whole words, any capitals)
//   reply:    what the bot says
//   link:     (optional) a button-style link shown under the reply
//
// The FIRST rule that matches wins, so specific topics come first
// and general ones (greetings, "programs") come last.
// Tip: leave accents off keywords ("duniate", not "duniatè").
// =========================================================

const SITE = "https://www.duniate.org";

const rules = [
  // ---- Specific programs ----
  {
    keywords: ["peersource", "peer source", "consulting", "consultant", "branding", "grant writing"],
    reply:
      "PeerSource is our arts consulting service. It gives administrative, production, writing and branding/design support to independent emerging artists and grassroots arts and culture organizations, Monday to Friday, 8 to 5.",
    link: { label: "See programs", url: `${SITE}/programs` },
  },
  {
    keywords: ["arc", "resource center", "resource centre", "space", "venue", "studio"],
    reply:
      "ARC Kaduna (Art Resource Center) is our hybrid information center. It hosts art making, research, residencies, performances, festivals, exhibitions, workshops, partnerships, mentorship and education.",
    link: { label: "About ARC Kaduna", url: `${SITE}/arc` },
  },
  {
    keywords: ["residency", "residencies", "10x10", "yea", "artist in residence"],
    reply:
      "We've run two residencies: the 10X10 Global Artist Residency, a creative lab for 20 Nigerian and African diasporic emerging artists, curators and organizers, and the Young and Emerging Artist (YEA) Creative Residency, a one-week residency for two solo emerging artists based in Kaduna State. The website doesn't list current application dates.",
    link: { label: "See programs", url: `${SITE}/programs` },
  },
  {
    keywords: ["muryan mata", "women", "woman"],
    reply:
      "Muryan Mata (Voice of Women) Festival 2025 creates a supportive environment for women. You can apply through the form on our programs page.",
    link: { label: "See programs", url: `${SITE}/programs` },
  },
  {
    keywords: ["festival", "festivals", "ate festival", "performance fest"],
    reply:
      "Our festivals include the D'atè Festival, a multidisciplinary international arts festival, the Kaduna Performance Festival and Muryan Mata (Voice of Women) Festival. Details are on the programs page.",
    link: { label: "See programs", url: `${SITE}/programs` },
  },
  {
    keywords: ["no man's land", "no mans land", "theatre", "theater"],
    reply: "No Man's Land is our theatre and performance project. You can read about it on the projects page.",
    link: { label: "See projects", url: `${SITE}/projects` },
  },

  // ---- Getting involved ----
  {
    keywords: ["donate", "donation", "donating", "gift", "sponsor", "support us", "contribute"],
    reply:
      "Thank you! A gift of any amount helps cover the running costs of our programs and workshops, including our international D'atè Festival. You can give through the Donate button on our donate page.",
    link: { label: "Donate", url: `${SITE}/about/donate` },
  },
  {
    keywords: ["newsletter", "subscribe", "mailing list", "updates"],
    reply: "You can sign up for our newsletter with the Subscribe box at the bottom of any page on our website.",
    link: { label: "Go to website", url: SITE },
  },
  {
    keywords: ["volunteer", "volunteers", "volunteering", "intern", "interns", "internship", "internships", "job", "jobs", "hiring", "career", "work with you", "work with us", "join the team"],
    reply:
      "We're looking for Kaduna-based volunteers and interns, short or long term. Open roles: Marketing Coordinator and Design Team (8 to 10 hours a week). Experience in arts admin is a plus but not required. Internships are unpaid, but work-related travel is covered.",
    link: { label: "Work with us", url: `${SITE}/about/work-with-us` },
  },
  {
    keywords: ["apply", "application", "applications", "deadline", "deadlines", "open call"],
    reply:
      "Each program has its own application form, linked on the programs page. The website doesn't list current deadlines, so for dates email info@duniate.org.",
    link: { label: "See programs", url: `${SITE}/programs` },
  },
  {
    keywords: ["event", "events", "upcoming", "happening", "calendar", "workshop", "workshops", "talk kd", "talkkd", "book club", "bookclub", "nollyphiles"],
    reply:
      "We host events at ARC Kaduna like TalkKD talks, the Rambling Thoughts Bookclub, Nollyphiles and themed nights. The website doesn't show upcoming dates right now, so check the events page or follow our YouTube channel.",
    link: { label: "See events", url: `${SITE}/events` },
  },

  // ---- About us ----
  {
    keywords: ["team", "staff", "director", "leadership", "who runs", "founders", "founder", "co-founder"],
    reply:
      "Duniatè Culture was co-founded by Joshua Akubo Gabriel (Co-Founder/Director) and Brianna Alexis Heath (Co-Founder Emeritus). The team includes Barnabas Johnnie Bamanja (Creative Director), David Deeglo Ndirmbita (Programs Coordinator), Sunday Collins (Operations & Logistics) and Ivan Ajidagba (Public Relations).",
    link: { label: "Meet the team", url: `${SITE}/about/our-team` },
  },
  {
    keywords: ["history", "story", "started", "begin", "began", "founded", "how did"],
    reply:
      "It started in 2019, when our founders organized Artist Convening, a one-day gathering for young artists in Kaduna. It later grew into a full arts and culture organization.",
    link: { label: "Our story", url: `${SITE}/about/our-story` },
  },
  {
    keywords: ["mission", "about", "what do you do", "what is duniate", "duniate", "organization", "organisation", "who are you guys"],
    reply:
      "Duniatè Culture is an arts and culture organization in Kaduna, Nigeria. Our mission is to increase opportunities for established and emerging artists in Kaduna, across Africa and in the diaspora, so they can build fulfilling careers in the arts.",
    link: { label: "Our story", url: `${SITE}/about/our-story` },
  },
  {
    keywords: ["program", "programs", "programme", "programmes", "projects", "offer", "opportunities"],
    reply:
      "Our programs include PeerSource arts consulting, artist residencies (10X10 and YEA), festivals like D'atè Festival and Muryan Mata, Collaborations Month, the TalkKD series and Arts & Culture Week, mostly at ARC Kaduna. Ask me about any of them!",
    link: { label: "See programs", url: `${SITE}/programs` },
  },

  // ---- Contact ----
  {
    keywords: ["youtube", "instagram", "facebook", "social", "socials", "social media"],
    reply: "Our website links to our YouTube channel, @duniateculturefoundation.",
    link: { label: "YouTube", url: "https://www.youtube.com/@duniateculturefoundation" },
  },
  {
    keywords: ["where", "address", "located", "location", "directions", "office", "visit"],
    reply:
      "We're at No. 15 CMBU Road, Nuhu Aliyu Street, after Invicta FM, Barnawa GRA, Kaduna, Nigeria.",
    link: { label: "Contact page", url: `${SITE}/contact` },
  },
  {
    keywords: ["hours", "open", "opening", "closing"],
    reply:
      "PeerSource runs Monday to Friday, 8 to 5. Other opening hours aren't on the website, so call +234 (803)-872-0064 before visiting.",
    link: { label: "Contact page", url: `${SITE}/contact` },
  },
  {
    keywords: ["contact", "email", "phone", "call", "reach", "talk to someone", "human"],
    reply: "You can email info@duniate.org or call +234 (803)-872-0064.",
    link: { label: "Email us", url: "mailto:info@duniate.org" },
  },

  // ---- Small talk (last, so "hi, how do I donate?" answers the donate part) ----
  {
    keywords: ["are you a bot", "are you human", "your name", "who are you"],
    reply:
      "I'm ChatBuddy, a simple assistant for Duniatè Culture. I answer from what's on our website, so keep questions short. For anything else, email info@duniate.org.",
  },
  {
    keywords: ["help", "what can you do"],
    reply: "I can tell you about our programs, events, ARC Kaduna, donating, volunteering and how to contact us.",
  },
  {
    keywords: ["hello", "hi", "hey", "good morning", "good afternoon", "good evening"],
    reply: "Hello! 👋 Ask me about our programs, events, donating or volunteering.",
  },
  {
    keywords: ["bye", "goodbye", "thanks", "thank you"],
    reply: "You're welcome! Thanks for supporting artists in Kaduna. 🎨",
  },
];

const fallbackReply =
  "Sorry, I don't have an answer for that. You can email info@duniate.org or call +234 (803)-872-0064, or try one of the buttons below.";

const greeting = "Hi! I'm ChatBuddy from Duniatè Culture. What would you like to know?";

// Buttons shown under the chat
const quickReplies = ["Programs", "Events", "Donate", "Volunteer", "Contact"];
