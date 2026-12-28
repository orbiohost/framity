# AI video rebuild: plan

Status: all 7 phases built on 2026-12-27. Tested with Lune Lite. Lune High is not tested: the Google account is over its monthly cap.

What is different from the plan below:

- **Google model:** `gemini-helium`, at the same price as 3.8 Flash ($1.50 in, $7.50 out per million) and half the price for text it still has. It replaces 3.8 Flash everywhere.
- **Lune Lite** does not write a whole scene by itself. It gives stage directions (place, time of day, people, things, movement, its own drawings), and our kit plays them as code. Lune High writes the code itself.
- **Credits for an AI video:** Lune High 75 up to 15 seconds, 150 up to 30, 280 for longer; another version 60, 120, 220 (since 2026-12-28; before 150, 240, 380). Lune Lite 30 for any length, another version 20. The prices of the plans and the credits in them stay the same.
- **Library skills:** 22 of 31 reach the AI Editor now, and Lune chooses them by what the wish means.

Goal: the AI writes animation code for every prompt, as Claude Opus does. No templates and no AI pictures. The same in the AI Editor and in the Studio Assistant. Prices appear only when the user gave them. Skills in Admin really change the result. Design notes go. Lune Lite uses what Cueito's Lune can do now.

## 1. What is wrong today

Checked in the code, with test prompts on the real Lune model, and by drawing two of those plans in the editor.

| What you see | Cause | Proof |
|---|---|---|
| Every video looks the same | The AI can pick only 12 kinds of scene, each with one fixed design. Without files, most become "big words on a colour" | Story of a farmer, no files: 6 of 7 scenes are white words on the same purple |
| Product and price in a story | It was built for shops. The instructions say "for shops and creators", 5 of the 12 scenes are shop cards (product, product list, offer, greeting, contact), and the plan page has product, price, offer, shop and phone fields | There is no story style. The nearest one needs a voice recording |
| SaaS video looks poor | The app has SaaS scenes (opening with a device, dashboard, pricing, logos, button), but the AI Editor can't use them | "Modern SaaS video, dark theme": two colour cards with words, a white list, a contact card. The wish for dark was ignored: it became a title, "Clean Dark UI" |
| Wrong facts on screen | Address and website are not checked as prices are | The video showed "none" as the address and made up "taskflow.app" |
| Edits are not good | The check at the end may only change words, crop, price tag and photo. It can't change a dull scene | `review.js` |
| Library skills seem unused | They are connected, but weakly: 7 of the 31 library skills can reach the AI Editor, each as one or two sentences, and only when the wish has one of their exact words | 6 of 14 normal requests found no skill at all ("cinematic travel reel", "kinetic typography", "promo 20% off") |
| Lune High fails | The Google account is over its monthly spending cap | All 5 test calls were refused with that message on 2026-12-27 |
| Lune Lite fails too | Reading files always uses Google, so a Lite video with photos stops as well. And one slow answer (75 s) blocks Lune for everyone for a minute | 5 plans at once: 2 took about a minute, 3 failed. Two of those three again, with only 3 calls at a time: 15 s and 31 s |

**Design notes:** the AI Editor never reads them, so they are not why its videos look bad. They do go along with every Assistant request, so an old decision can push a new request the wrong way. They are removed (phase 1).

Not tested: Gemini 3.8 Flash itself, because of the cap. It gets the same scenes and rules, so it has the same limits.

## 2. What Lune can do now

From Cueito's documentation on 2026-12-27; the ones marked * were also tried.

| Ability | Limit | We use it today | Use in Framity |
|---|---|---|---|
| Look at pictures * | 5 in one request | No | Read the user's photos, look at the finished scenes |
| Watch a video | 60 s, 20 MB, 2 pictures a second, no sound | No | Read short clips |
| Think first * | low, medium, high | No | Plan the story before writing scenes |
| Answers in a fixed form * | follows our schema | Another way, through a function | Fewer broken plans |
| Answer word by word | | No | The Assistant's reply appears at once |
| Use our tools | | Yes | Stays |
| Length | 32,768 tokens in all, 4,096 for the answer | Yes | A long plan is made in two parts |

It can't make pictures or videos, hear sound, or browse the web. Cueito warns that it misreads small print and numbers, so a price it read from a photo is always shown to the user first. Price: ₹18.58 for 1 million tokens. In the test a picture took 21 s and a plan 14 s.

## 3. The new system: the AI writes the video as code

For every scene the AI writes a small program that draws each frame: shapes, light, depth, 3D, particles, moving type, charts, characters, app screens. There is no list of layouts or styles.

### The new "code scene"

| Part | How it works |
|---|---|
| What the code can use | Drawing (canvas), 3D (three.js, already in the app), shaders on the graphics card, SVG paths, all our fonts, helpers for timing, text fitting and sound beats |
| The user's own files | Clips, photos, logo and screenshots can be used inside the code: masked, tilted in 3D, cut on the beat, with drawings around them |
| Same picture every time | The code gets the time and draws that moment. So preview, export and the server give the same frame, and jumping in the timeline works |
| Safe | It runs in a closed box: no internet, no account, no other project. Endless loops are stopped. The app's scripts already run in such a box |
| Still editable | Words, colours, speed and pictures of each scene are fields in the panel. "Make the moon bigger" goes to the Assistant, which changes the code. The code can be opened and edited, and every version is kept |

Titles, captions, voice, music and the user's clips stay normal clips on the timeline, so they are edited as today.

### How a video is made

1. **Understand** the prompt. Product and price only when the user gave them.
2. **Three really different ideas.** The strongest is made; the others are one click away. Recent videos of the user are not repeated.
3. **Storyboard:** what happens, what is seen, camera, movement, sound, and how each scene flows into the next.
4. **Shared kit for this video:** the AI first writes the things that come back, such as the hero, the place, colours and type. So the farmer looks the same in every scene.
5. **Write the scenes** as code, several at a time.
6. **Run, look, improve.** Mistakes in the code go back to the AI. It sees the real frames and rewrites weak parts, two rounds at most.

Fixed are only quality and truth, checked by code: text readable and not cut off, no empty or frozen picture, fast enough, no made-up price, name, address or number.

### Editing real video

For footage the AI writes the edit itself: which parts, order, speed, zooms, cuts on the beat and captions, plus code scenes and code transitions made for that video.

### The Assistant in the Studio

- "Make me a SaaS video", "animate this title like liquid metal", "turn my clip into a comic": it writes code, runs it, looks at it and improves it.
- "3 other versions" gives three really different ones to compare.
- Small wishes ("title bigger") stay quick and cheap. One undo takes a whole change back.

### Skills

A skill teaches the AI how to do something well in code: camera moves, type in motion, physics, light, story. The AI finds skills by meaning. All 31 library skills are sorted: video, Assistant only, or off. Admin shows where each was used, and the result with and without it.

## 4. What the test showed

On 2026-12-27, one try each, no corrections, same rules and helpers for all.

| Who wrote the code | Result |
|---|---|
| Lune (Lite), 3 scenes | All ran without an error, in 15 to 56 s, but look weak: a tiny well, almost empty SaaS scene, words cut off |
| Claude Opus 5.6, the well scene | A finished picture: moon, village, stone well, water that rises and lights the houses, words one by one. About 6,300 characters of code |
| Gemini 3.8 Flash (High) | Not tested: the Google account is over its cap |

**So the method works, and the model decides how good it looks.** More rules will not turn Lune into Opus.

## 5. Which model writes the code

Estimate for one video of 8 scenes with corrections: 60,000 tokens read, 60,000 written, 1 dollar = ₹96. To be measured in phase 2.

| Model | Price per million tokens, read / written | Cost of a video | Credits by your rule (₹0.20 each) |
|---|---|---|---|
| Lune | ₹18.58 | about ₹2 | about 12 |
| Gemini 3.8 Flash, from 1 January 2027 | $1.50 / $7.50 | about ₹52 | about 260 |
| Claude Sonnet 5.6 | $2 / $10 | about ₹69 | about 345 |
| Claude Opus 5.6 | $4 / $20 | about ₹138 | about 690 |

Today a High video costs the user 80 credits, and the Plus plan (₹399) has 950 a month.

**Suggested:** write the same scenes with Gemini, Sonnet and Opus in phase 2, put them side by side, then you choose. If Gemini is good enough, nothing new is needed. Claude needs a key from you (console: platform.claude.com, at least $5).

- **Lune High:** the chosen model writes the code.
- **Lune Lite:** Lune chooses and changes ready pieces of code from a growing library, and writes simple ones itself. So Lite has good quality but less freedom. It also does story, words, reading photos and checking.

People who have their own Claude can already connect it to Framity. In phase 6 it gets the code scene too, at no AI cost to you.

## 6. Phases

| # | Phase | What you get | Done when |
|---|---|---|---|
| 1 | Clean up and stop the failures | Design notes removed: button, window, saved decisions in requests, app tools, features tile (a fresh summary of the project stays, unseen, because the Assistant needs it). No "none", no made-up address. Slow Lune answers block nobody. Lite works without Google | Lite makes a video with photos while Google is off |
| 2 | Code scene and model test | The code scene in preview, timeline and export. The same 4 scenes by Gemini, Sonnet and Opus side by side, with time and cost. **I stop here and you choose the model** | A code scene exports exactly as it looks in the preview, on computer and phone |
| 3 | Run, look, improve | Code mistakes repaired, frames looked at, weak parts rewritten. Lune's eyes for photos, clips and frames | A planted mistake (cut-off word, empty scene) is found and corrected |
| 4 | Whole videos | Three ideas, storyboard, shared kit, narrator, music, sounds on the movement. New plan page with moving previews; no product or price fields unless the user gave some | Farmer story, raja kahani and SaaS launch: each complete, each different |
| 5 | The user's own footage | Clips, photos and screenshots inside code scenes, edits on the beat, transitions made for the video | SaaS from screenshots and a travel reel from clips |
| 6 | Assistant and skills | The same power in the Studio, fields and versions for each scene, skills by meaning, code scenes for connected apps | The same prompts work in an empty and in an existing project |
| 7 | Compare and release | Old and new side by side for 12 prompts, Lite and High. You set the prices | You are happy with the results; then the old system is removed |

For admins only until phase 7. Old videos, uploads and the Studio stay as they are.

## 7. How we check it

12 prompts after every phase from 3 on: farmer story, story from photos, raja kahani in Hindi, SaaS launch, SaaS from screenshots, app demo, explainer, travel reel, moving type, kurta offer, Diwali greeting, talking video. Each runs three times and the three must differ. I look at the frames of every one, and note time and cost.

## 8. Good to know

- Code draws: illustration, motion graphics, 3D, type. It does not make real-looking photos or film. For those the user adds own clips or photos.
- Free code can fail where a template can't. Phase 3 exists for that.
- A video takes longer to make: several minutes. The page shows each scene as soon as it is ready.
- Heavy scenes can be slow on cheap phones. They are measured and simplified, or played from a small ready-made video.

## 9. Needed from you

- Raise the Google cap at https://aistudio.google.com/spend, so Gemini can be compared.
- For the comparison with Claude: a Claude API key, put in `/opt/framity/server/.env` by you, not sent in the chat.
- After phase 2: which model. In phase 7: the prices.
