# Projects, styles and skills

Written and built on 2026-12-29: all six phases.

**Status**
- Done: projects, styles, own skills with the library, suggestions, the MCP search and the MCP tools for campaigns.
- Tool search, right tool in the first three: 103 of 103 on the requests it was tuned on (94 before), 48 of 50 on
  requests kept apart (42 before).
- Tried in the browser on test data, computer and phone, without a real AI model.
- Still open: the comparison of Lune High originals with Lune Lite follow-ups on real videos (needs the Google spending
  cap), and trying the search inside Claude and ChatGPT.

**The idea in one line:** a project holds many videos. The first video sets the style, made with a strong model
(Lune High, or Claude/ChatGPT through MCP). The next ones are new ideas in that same style, made cheaply with Lune Lite.

## 1. What the check found

### Projects

| Today | Problem |
|---|---|
| The Projects page (`client/src/app/(app)/projects/page.jsx`) lists only caption videos | Studio edits and AI videos are not there. They are only on Home and in the AI Editor |
| One "project" is one video, in three separate tables (`Project`, `StudioProject`, `AiEdit`) | Nothing can hold the 10 videos of one ad campaign |
| Brief, offer, link and files are given again for every video | More work, and the videos don't match |

### Style from one video to the next

- **The AI Editor is told to do the opposite of what you want.** For each new video it gets the user's last five with
  the words "Make something clearly different, in idea and look" (`server/api/src/lib/ai/plan.js`, `request`).
- **"Save as style" does not save the style.** It keeps the order and length of scenes, plus the colours of a general
  preset. The real colours, font, drawing style, characters and movement of the video are lost (`routes/ai.js`, `/styles`).
- **Another version always uses the model of the first video.** A Lune High video can't be continued with Lune Lite.
- Good news: the full look and the code of every scene are already saved with each AI video. They only have to be reused.

### Skills

- Only an admin can make skills. The older plan decided that on purpose; this plan changes it.
- 103 texts are built in: 66 skills, 16 guides, 11 styles, 10 jobs. Users never see them or know which one was used.
- They are found by exact words. I tried 22 ordinary requests: for 11 of them the Assistant (Lune High) got no skill,
  for example "gym promo", "real estate reel", "travel vlog", "ugc style ad", "make it viral".
- The AI Editor also lets Lune choose by meaning. The Assistant and MCP don't.

### MCP

The server does send all its tools (129). The problem is that apps don't see or choose the right ones:

1. **The list is very long:** about 244,000 characters, roughly 60,000 tokens. Many apps load only a few tools and
   search for the rest. The 12 we ask them to keep loaded include no music, no skills and no brand kit.
2. **The start text never mentions skills or the brand kit.** It is 1,984 characters and some apps cut at 2,048, so it
   has to be rewritten, not made longer.
3. **The skill list is hidden.** It only comes with `get_guide` without a topic, but we tell apps to open two topics.
4. **The short list** (`/api/mcp/short`) has no AI music and no `use_skill`.
5. **Search picks wrong tools.** 17 requests with one clear answer, tried on the current code:

| Place of the right tool | Requests |
|---|---|
| First | 7 |
| Second or third | 2 |
| Fourth to sixth | 6 |
| Not shown at all (only six are shown) | 2 |

   "add music that fits the video" gives `add_media` first and `add_music` fifth. "make a sad hindi song" gives captions
   first and AI music fifth; the live server did the same. In "music lagao" the word "lagao" counts more than "music".
6. "make it viral" and "make the video more engaging" find nothing.
7. A connection that may only read can't open a skill, because `use_skill` counts as an edit.

I tested our server, not every app. Which app failed for you still has to be checked in the server log.

## 2. The new Projects section

**Project** = one campaign, client or series. **Video** = one reel or edit inside it.

A new project asks for a name and a type (ad campaign, reel series, launch, client, other). All else can wait.

| Tab | What it holds |
|---|---|
| **Videos** | All videos of any kind, with status, model and credits used. Button: New video |
| **Brief** | What it is about, who it is for, offer, link, language, brand kit. Used for every new video |
| **Styles** | One or more saved looks, one is the default. "Festive", "Clean", "UGC" can live side by side |
| **Skills** | The user's skills that always apply here, and library ones that fit |
| **Files** | Logo, product photos, music, shared by all videos of the project |

- The Projects page shows project cards, and below them "Videos not in a project". Drag or "Move to project".
- Old videos stay as they are, links keep working, nothing is converted.
- Deleting a project asks: keep the videos (default) or delete them too.
- Sharing stays per video for now.

## 3. First video strong, next ones cheap

When a video is ready: **"Use this style for the project"**. This costs no credits, because the data is already there.

What is saved: colours, fonts, drawing style, characters, movement, transitions, pace, caption look, voice, kind of
music. No scene code is kept, so a new video can't copy the old one's scenes. For videos made by hand or through MCP it is read from the
timeline. The user can rename it and change colours, font, voice and music.

**New video** in a project then offers:

| Choice | What happens | Default model |
|---|---|---|
| **New idea, same style** | New story and new scenes in the saved look. It gets the earlier ideas, so it does not repeat them | Lune Lite |
| **Same video, small change** | Other words, language, length or opening | Lune Lite |
| **Something completely new** | As today | User chooses |

This is not a template: only the look stays. Idea, scenes and layouts are new each time.

### What it saves (15 seconds each, today's default prices, AI music not counted)

| Five videos | Credits |
|---|---|
| All with Lune High | 5 x 75 = 375 |
| First High, four with Lite | 75 + 4 x 30 = **195** |

That is 48% less, and it fits the 200 credits of Mini. If the first video is made with Claude or ChatGPT through MCP,
its thinking costs no credits (voice, AI music and captions still do).

**The risk:** Lite is the weaker model. It may not draw as well as High, even with a good example. So phase 2 has a
test before release: 5 projects with 3 Lite videos each, next to the High original. If it is not good enough, the
fallback is High for the opening scene and Lite for the rest, at a price in between.

## 4. Skills for users

**Style** = how it looks. **Skill** = how the work is done ("price only at the end, hook as a question, cut every 2 seconds").

A page **Library -> Skills** with two tabs:

- **My skills:** make, edit, switch off, delete. Four ways to make one:
  1. write it in own words; Lune turns it into the right form once
  2. "Save as skill" on a finished video or an Assistant conversation
  3. copy one from the library and change it
  4. upload a `SKILL.md`
- **Library:** everything admins published, with search, categories, what it does and a "Use" button.

**Which one is used**, in this order: chosen by the user, fixed to the project, the user's own that fits, the library.
At most one style and two skills per request, so the cost stays low. The screen always shows it: "Using: Festival
offer x", and one click removes it.

**Finding by meaning:** words first (free). When nothing fits, Lune picks from the list, as the AI Editor does today.

**Limits:** 30 skills per user, 600 tokens each, private. A skill is only advice: it can't unlock tools, spend credits
without the usual question, or reach other people's projects.

## 5. Suggestions, the same everywhere

One set of rules on the server looks at the video and gives at most three next steps, each with a reason and price.
No AI call, so it is free. Nothing that costs credits starts by itself.

| It sees | It suggests |
|---|---|
| No music | Free music, or AI music that fits (1 credit for 3 seconds) |
| Speech without captions | Captions (10 credits a minute) |
| Hard cuts without sound | Sound effects |
| Long pauses | Remove silence |
| A brand kit that is not used | Apply it |
| Words under the app's buttons | Move into the safe area |
| A fitting library skill | "Use: Price drop" |
| A finished video without a saved style | "Use this style for the project" |

- **Assistant:** as buttons above the text box.
- **AI Editor:** skills while the user types, AI music in the plan, next steps on the result page.
- **MCP:** in the answers of `get_project`, `create_project`, `find_tools` and `review_video`, with the exact tool to call.

## 6. MCP fixes

1. Rewrite the start text: project, style, skills, music. Under 2,000 characters.
2. Keep loaded: add `use_skill`, `add_ai_music`, `apply_brand_kit`. Add the first two to the short list.
3. Better search: the main word counts most, "lagao / hatao / banao" count as filler, song = gaana = music, and the
   tools a matching skill names come first.
4. Vague wishes ("viral", "engaging") lead to a skill and the suggestions.
5. Reading a skill needs no edit rights and no video.
6. New tools: `list_campaigns`, `get_campaign` (brief, styles, skills, files), `save_style`, `save_skill`. `create_project`
   gets a campaign, so the video starts with the right style. For AIs the new thing is called "campaign", because
   `project_id` already means one video and must keep working.
7. A fixed test of 150 requests in English, Hinglish and Hindi. Goal: right tool in the first three for 95%.
8. Count which skills and tools are used through MCP, without the user's words.

Users may have to reconnect once, because some apps remember the old tool list.

## 7. Phases

| # | Phase | Done when |
|---|---|---|
| 1 | **MCP and search fixes** (section 6: 1 to 5, 7) | The 150 requests pass, tried in Claude and ChatGPT |
| 2 | **Style and Lite follow-up** (section 3), in the AI Editor | You have seen the 15 test videos and are happy |
| 3 | **Projects** (section 2) | One campaign with captions, Studio and AI videos works on computer and phone |
| 4 | **User skills** and Library page (section 4) | A skill made from a video changes the next one in all three places |
| 5 | **Suggestions** (section 5) | All three places show the same ones |
| 6 | **MCP for campaigns** (section 6: 6 and 8), full test, release | High or Claude first, three Lite videos after it, start to end |

Phase 1 is first because it is small and helps every user now. Phase 2 comes before the big redesign because the whole
idea depends on Lite being good enough.

## 8. Technical notes

- New tables: `Campaign`, `CampaignStyle`, `UserSkill`. `StudioProject`, `Project`, `AiEdit` and `Folder` get an optional
  `campaignId`. Empty means "not in a project", so live data needs no conversion.
- `campaignId` stays outside the Studio document, or an older open browser could overwrite it.
- Videos that are only in the browser must sync before they can join a project.
- The line "make something clearly different" stays for videos without a style. With a style it becomes: another idea, this look.
- User skills go through the same checks as admin ones (`skills/check.js`) and always load by user id.
- Local work uses the live database: tests run on a separate test database only.

## 9. Needed from you

- A yes to users making their own skills, as the older plan said no.
- The Google spending cap has to allow the phase 2 test: 5 Lune High originals, roughly ₹120 to ₹220 in total at the
  ₹24 to ₹43 measured per 15-second video.
