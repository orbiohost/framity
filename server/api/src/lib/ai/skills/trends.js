// Video formats people ask for right now, and the jobs they install AI skills for elsewhere. Written by us after
// reading weekly trend reports and skill directories on 2026-12-29 (docs/TRENDING-SKILLS.md says which and why).
// Only formats that last: no joke of one week, no licensed song, no name of a creator. Look again every few months;
// one that is over is switched off in Admin -> AI skills. The fields are those of own.js.
const text = (key, about, more) => ({ key, about, type: 'text', ...more });
const need = { needed: true };
const list = (key, about, more) => ({ key, about, type: 'list', ...more });
const accent = (value) => ({ key: 'accent', about: 'main colour as #rrggbb', type: 'color', brand: true, value });

const ALL = ['high', 'lite', 'editor', 'apps'], PLANNED = ['high', 'editor', 'apps'];
const TITLE = { font: 'Montserrat', weight: 800, color: '#ffffff', shadow: true, box: true, boxW: 920, boxH: 420, boxFit: 'shrink' };

export const TRENDS = [
  {
    id: 'trend-ugc-ad', name: 'Ad like a customer video', about: 'UGC style: filmed on a phone, honest, straight to the point', on: PLANNED,
    words: ['ugc', 'ugc ad', 'ugc ads', 'ugc video', 'ugc style', 'user generated', 'customer style ad', 'creator style ad', 'ad that looks real', 'looks like a real customer', 'yapper', 'yapper ad', 'natural ad', 'यूजीसी'],
    text: `It works because it looks like a friend's video, not like an ad. 15 to 30 seconds, upright.
1. 0 to 3 s: a person or the product in use, already in the middle of a sentence. One line: a problem everybody knows, or a surprising result.
2. 3 to 10 s: the problem in one real situation. Then the product in the hand, close.
3. 10 to 22 s: two or three things it does, each shown while it is said.
4. End: the offer and one thing to do.
- Keep the room sound, small breaths and the phone look: no colour grade, no logo at the start, no slow transitions. Hard cuts every 1.5 to 3 s, every second piece at scale 1.08.
- Captions like in the app: plain white, two to four words. Music at a quarter of the voice, or none.
- It is an ad. Words of a customer only when the user gave them. An AI voice speaks as the shop ("we made this for..."), never as a buyer who doesn't exist.`,
    plan: 'Looks like a phone video of a friend: open in the middle of a sentence with a problem everybody knows, then the product in use, two or three things it does shown while they are said, the offer, one thing to do. Hard cuts, plain captions, quiet music. The voice speaks as the shop, never as an invented customer.',
  },
  {
    id: 'trend-in-out', name: 'In and out list', about: '"Ins and outs", "leaving this in 2026": what is over and what comes instead', on: ALL,
    words: ['ins and outs', 'in and out list', 'whats in and whats out', "what's in and what's out", 'leaving in 2026', 'leaving behind', 'things we are leaving', 'out in 2027', 'in for 2027', 'trends for 2027', '2027 predictions', '2027 trends', 'kya in kya out'],
    text: `- Title on the first frame, with the year or season, and it stays small at the top.
- Three to six pairs. For each: the OUT thing crossed out, then the IN thing in its place. 1.6 s each, 0.8 s longer for the last.
- OUT in grey, IN in the accent colour, always in the same place, so nobody has to search. "error" on each out and "ding" on each in, both quiet.
- A photo behind each one when there are files: out slightly colourless (update_clip saturation -60), in with full colour.
- The last IN is what the user offers, or the joke. Then one line: which one do you agree with?
- Tease habits, never people, bodies or a named competitor.`,
    lite: 'The ready-made steps do it: a title, then each pair, first what is out in grey, then what is in. Write each pair as "out | in", at most 5 words each. The last one is what the user offers.',
    plan: 'A title with the year, then three to six pairs: first what is out, then what comes instead, in the same place and the same rhythm. The last "in" is what the user offers. End with a question to the viewer.',
    recipe: {
      blanks: [text('title', 'heading, with the year or season', need), list('outs', 'what is out, at most 5 words each', need), list('ins', 'what comes instead, in the same order', need), accent('#3ddc84')],
      steps: [
        { tool: 'add_text', args: { text: '{title}', start: '{start}', duration: '{outs_count*3.2}', style: { font: 'Montserrat', weight: 800, size: 58, color: '#ffffff', background: true, bgColor: '#000000', bgMode: 'fit', bgPadding: 18, bgRadius: 14 }, transform: { y: -0.34 } } },
        { each: 'outs', tool: 'add_text', args: { text: 'OUT: {item}', start: '{start+i*3.2}', duration: 1.6, style: { ...TITLE, size: 92, color: '#9a9a9a' }, animation: { in: 'slideUp', out: 'fade' } } },
        { each: 'ins', tool: 'add_text', args: { text: 'IN: {item}', start: '{start+i*3.2+1.6}', duration: 1.6, style: { ...TITLE, size: 104, color: '{accent}' }, animation: { in: 'pop', out: 'fade' } } },
        { each: 'ins', tool: 'add_sfx', args: { sounds: [{ sound: 'ding', time: '{start+i*3.2+1.6}' }] } },
      ],
    },
  },
  {
    id: 'trend-vision', name: 'Pictures pop up around me', about: '"2027, I\'m ready": wishes or products appear round a person, one by one', on: ['high', 'apps'],
    words: ["2027 i'm ready", '2027 im ready', 'i am ready for 2027', 'vision board', 'pictures around me', 'photos around me', 'images around my head', 'pictures around my head', 'pop up around me', 'photos pop up around', 'manifestation reel', 'mere aas paas photos'],
    text: `One calm shot of a person (eyes closed, looking up, or simply still), 8 to 12 s, and pictures that appear round the head.
1. The person fills the lower two thirds. One line at the top from the first frame.
2. Six to ten pictures with add_media_clip on_top, scale 0.2 to 0.28, turned -8 to 8 degrees. Spread them in an arc: left, right, top, then the gaps. Never on the face; look with get_frames.
3. One every 0.6 s, on the beat when there is one (detect_beats). All stay until the end.
4. animate_clips in "pop" and loop "float", with a "popBubble" for each.
5. Pictures with a plain background look better cut out: cut_out_photo.
6. The largest and last one is the wish that matters, or what the user sells. Then hold for 2 s.
Not enough pictures: ask for them, or show the wishes as short words in the same places.`,
  },
  {
    id: 'trend-twist', name: 'Question with a twist', about: 'A question, everybody guesses wrong, then the answer', on: ALL,
    words: ['plot twist', 'twist at the end', 'twist ending', 'with a twist', 'question and answer reel', 'guess what i do', 'guess my job', 'funny reveal', 'unexpected ending', 'ulta jawab', 'ट्विस्ट'],
    text: `Two shots are enough, 6 to 10 seconds in all.
1. Set-up (2.5 to 3.5 s): a picture that makes people sure of the wrong answer, with the question on it as one line. It is true, only not complete.
2. A hard cut exactly on the beat or on the last word. No transition: it would give the twist away.
3. Answer (3 s or longer): the second picture and at most 6 words. Hold it, so that people can read it and look round. This is where they watch it again.
- Same font and place for question and answer. In shot 1 nothing hints at the answer, and neither does the cover.
- One sound at the cut ("punch" or a stop of the music), nothing before it.
- The joke is on the guess, never on a person, a religion or a body.`,
    lite: 'Two texts: the question over the first clip for 3 seconds, the answer (at most 6 words) over the second for 3 seconds, same size and place. No transition between the clips: a hard cut makes the joke.', liteTools: ['set_time'],
    plan: 'Two scenes: first a picture with a question that makes people guess wrong, about 3 seconds, then the answer in at most 6 words over the second picture, held at least 3 seconds. Hard cut between them; nothing in the first scene or the title gives it away.',
  },
  {
    id: 'trend-crop-reveal', name: 'Hidden, then shown', about: 'Starts on a small part of a photo and opens to the whole picture', on: ['high', 'lite', 'apps'],
    words: ['hidden reveal', 'reveal the photo', 'reveal the whole photo', 'zoom out to reveal', 'start cropped', 'crop reveal', 'open up the photo', 'reveal the outfit', 'reveal the product', 'dramatic reveal', 'reveal transition', 'photo reveal'],
    text: `- Choose the part that raises a question: a hand, a corner, the other person in the photo. The best thing in the picture is NOT in it yet.
- Scale the photo up (1.8 to 3) with x and y so that only this part shows, 1.5 to 2.5 s, with one line of text.
- Then open it: set_keyframes scale and x, y back to the whole picture in 0.5 s, ease "easeOut". Or, harder: a straight cut.
- "suckIn" just before, "boom" or "sparkle" as it lands. The first text goes, the answer comes 0.2 s later.
- Hold the whole picture at least 3 s: it is the reason for the video.
- Large crops need a large photo: below about 1500 px it looks soft. Say so when it does.
- A customer in the photo: the user needs their OK.`,
    lite: 'The same photo twice, one after the other. First one: place with size 2.2 and x, y so that only a small part shows, 2 seconds, with one line of text. Second one: whole, 3 seconds or more. It opens with the transition "zoomOut".', liteTools: ['transition', 'set_time'],
  },
  {
    id: 'trend-photo-recap', name: 'Photo recap', about: 'Photo dump: many photos of a month, trip or party in one lively video', on: ALL,
    words: ['photo dump', 'photo recap', 'photos into a montage', 'photos into a reel', 'photo reel', 'photo montage', 'photo slideshow', 'slideshow', 'memories video', 'trip recap', 'trip video', 'photo grid', 'photo inside a photo', 'scrapbook video', 'photos ki video', 'photo se video', 'photos ka reel', 'फोटो से वीडियो', 'फोटो वीडियो'],
    text: `12 to 30 photos in 15 to 25 seconds. Choose one of these, not all:
- Pop and settle: a page in one colour, every photo comes large in the middle, then shrinks to its place in a grid (set_keyframes scale, x, y in 0.4 s). At the end the full page.
- Photo in a photo: zoom into a spot of one photo (scale 1 to 3 in 0.5 s) and cut to the next one there.
- Straight cuts on the beat (detect_beats): 0.4 to 0.8 s each, and the 3 best ones 1.5 s.
Then for all:
- The strongest photo is first, the one with the most people or feeling last, held 2 s.
- No two alike in a row: close, wide, detail. Upright and wide ones mixed: a blurred copy behind instead of black bars.
- One line at the start ("Goa, December"), small month or place names, no other text.
- A slow move on every photo that stays longer than 1 s (animate_clips loop "slowZoom"). A shutter sound only on the first three.`,
    lite: 'All photos one after another, 0.8 seconds each, the best one first and last with 2 seconds. ready_animation with always "slowZoom" on all of them. One title over the first photo. A transition at most on the first and the last one.', liteTools: ['set_time', 'transition'],
    plan: 'The strongest photo first, then the others fast, 0.5 to 1 second each, never two alike in a row, three of the best ones longer. Only a title at the start and small place or month names. The last photo has the most feeling and stays 2 seconds.',
  },
  {
    id: 'trend-then-now', name: 'Then and now', about: 'An old photo and today: same pose, same place, years between', on: ALL,
    words: ['then and now', 'then vs now', 'then versus now', 'years ago and today', 'how it started', 'how it started how its going', 'glow up video', 'glow up reel', '10 years ago', 'tab aur ab', 'pehle kaisa tha', 'तब और अब'],
    text: `- Then: 2 to 3 s, with the year in large figures. Slightly warm and soft (set_filter "vintage"), a slow push-in.
- The cut lands on the strongest beat of the music (detect_beats). Put face, building or product in the same place and size in both pictures: that is what makes it work. Use update_clip x, y, scale and check with get_frames.
- Now: full colour, sharp, 3 s or longer, with this year.
- More than one pair: 1.2 s each, the oldest first, the best at the end.
- With "how it started / how it's going" these are the only words.
- Years and facts only from the user. Don't make up what changed in between.`,
    lite: 'The old photo first, 2.5 seconds, look filter "vintage", with its year as a large text. Then the new one, 3 seconds or more, without filter, with this year in the same place. Only years the user gave.', liteTools: ['look', 'set_time'],
    plan: 'The old picture with its year for 2 to 3 seconds, then today\'s picture with this year, held longer. The same thing is in the same place of both. Several pairs: oldest first, best last. Only years and facts from the user.',
  },
  {
    id: 'trend-silent-text', name: 'Quiet text reel', about: 'No talking: calm pictures, a few honest lines and soft music', on: ALL,
    words: ['silent reel', 'silent video', 'quiet reel', 'text only reel', 'text only video', 'reel without voice', 'without talking', 'without speaking', 'no talking', 'faceless reel', 'faceless video', 'faceless', 'aesthetic reel', 'lofi reel', 'bina bole', 'bina awaaz', '-remove the voice', '-mute'],
    text: `- One thought, told in 3 to 6 lines. Written as people speak, first person, no advert words. The first line is the most honest one.
- Each line alone, 6 to 10 words at most, 2.5 to 3.5 s: long enough to read twice. Same place, same font, medium size (56 to 72), sentence case.
- Picture: one calm shot, or two or three that last. Hands at work, a window, making tea, a street. No fast cuts.
- Lines come with a soft fade or typewriter, without a sound. Let 0.4 s pass between two lines.
- Music low and slow: add_music "lofi" or "ambient". Room sound under it is good.
- The last line is the turn of the story, or what the user offers in plain words. Hold it 1 s longer.
- Text needs contrast: darken the footage a little (brightness -20).`,
    lite: '3 to 6 short lines, one after another in the middle, 3 seconds each, size 64, all with comes_in "fade". Written in first person, as people speak. The last line stays 4 seconds. No sounds, no other graphics.',
    plan: 'No voice. One thought in 3 to 6 short lines in first person, one per scene, over calm pictures that stay long, 3 seconds or more each. No advert words, no fast cuts, quiet music. The last line is the turn of the story or a plain offer.',
    recipe: {
      blanks: [list('lines', '3 to 6 lines, at most 10 words each', need)],
      steps: [{ each: 'lines', tool: 'add_text', args: { text: '{item}', start: '{start+i*3.2}', duration: 3, style: { ...TITLE, weight: 600, size: 66 }, animation: { in: 'fade', out: 'fade' } } }],
    },
  },
  {
    id: 'trend-chat-story', name: 'Chat story', about: 'A little story or an ad told as messages on a phone', on: ALL,
    words: ['chat story', 'chat video', 'text message story', 'text message video', 'text messages', 'text exchange', 'whatsapp chat', 'chat bubbles', 'message bubbles', 'fake chat', 'conversation on phone', 'dm story', 'chat wali video', 'chat ki reel', 'चैट वीडियो'],
    text: `- 5 to 9 messages, at most 7 words each, as people really type. Message 1 already has the problem or the surprise.
- add_motion "chat": one message per line, the lines take turns (them, you, them). gap 1.1 to 1.5 so that everyone can read; typing dots on before the important one.
- The bubbles fill two thirds of the width. Behind them a plain colour or a blurred clip that fits.
- "message" with each one, "send" for your own ones. Nothing else but quiet music.
- A pause of 1.5 s before the punchline. After it hold 2 s, then the product or the offer in one line.
- It is a made-up story: no real names, numbers or logos of a messenger. As a review only with a customer's own words and their OK.`,
    lite: 'One add_graphic "chat", settings {"messages":"line 1\\nline 2","gap":1.2}, place middle, size 1.3. One message per line, they take turns: them, you, them. 5 to 9 lines, at most 7 words each. After it one text with the offer, 2.5 seconds.', liteTools: ['add_graphic'],
    plan: 'Told as 5 to 9 short phone messages that take turns, one after another. The first already has the problem or surprise, a pause before the punchline, then the product or offer in one line. A made-up story: no real names, and never shown as a real review.',
  },
  {
    id: 'trend-pick-one', name: 'Swipe through the options', about: 'Colours, dishes or models one by one: which one is yours?', on: ALL,
    words: ['which one would you pick', 'which one is yours', 'this or that', 'swipe through options', 'swipe through the options', 'swipe through products', 'show all colours', 'show all colors', 'product options', 'konsa pasand', 'kaunsa pasand', 'कौन सा पसंद'],
    text: `- The question is there from the first frame and stays: "Which one is yours?"
- 3 to 7 options. Each fills the same place at the same size (update_clip x, y, scale), 0.9 to 1.3 s. Only the product changes, so the eye compares.
- A large number and the name with each; the price only when the user gave it.
- set_transition "cardSwipe" or "push", always the same direction, with "swipe" each time.
- The background changes to a colour of the product; everything else stays still.
- End: all options side by side, 2.5 s, with their numbers, and "Comment the number". That is easier to answer than a name.
- This or that: two at once, a line between them, 3 s, then the next pair.`,
    lite: 'The pictures one after another, 1.2 seconds each, transition "push" between them. A number as large text for each, top left. The question "Which one is yours?" at the bottom the whole time. The last text: "Comment the number".', liteTools: ['transition', 'set_time'],
    plan: 'The question "Which one is yours?" at once, then 3 to 7 options, one per scene, same size and place, about a second each, with number and name. End with all of them together and "Comment the number". Prices only from the user.',
  },
  {
    id: 'trend-process', name: 'Made from start to finish', about: 'First the finished thing, then how it is made: food, craft, repairs, art', on: PLANNED,
    words: ['how it is made', "how it's made", 'how its made', 'process video', 'behind the scenes', 'bts', 'recipe video', 'recipe reel', 'cooking video', 'cooking reel', 'food reel', 'packing orders', 'pack an order', 'packing video', 'kaise banta hai', 'kaise banate hain', 'कैसे बनता है', 'रेसिपी'],
    text: `- 0 to 2 s: the finished thing at its best, close and moving: the spoon goes in, the light goes on, the box opens. Then "from the beginning".
- The steps in order, 0.8 to 2 s each. Cut into the movement of the hand and out before it stops. Waiting is left out, or sped up 4 to 8 times.
- Shots change: hands close, the whole table, one detail.
- The real sounds are the music: cutting, sizzling, tape, brush. Keep them loud, music at a fifth. Missing: generate_sound, only for what is seen.
- Words only for what can't be seen: amount, time, temperature. Two to four words, always in the same corner.
- End: the finished thing again from another side, 2.5 s, and how to get it.
- Amounts and times only from the user or the speech in the clip.`,
    plan: 'Open on the finished thing at its best for 2 seconds, then the steps in order, 1 to 2 seconds each, waiting left out, and the finished thing again at the end with how to get it. Short words only for amounts, times and names, all from the user. Keep the real sounds of the clips.',
  },
  {
    id: 'trend-challenge', name: 'Challenge or mission', about: 'A task with rules, will it work? The product is part of the answer', on: PLANNED,
    words: ['challenge video', 'challenge reel', 'mission video', 'mission complete', 'under 500 rupees', 'budget challenge', '24 hour challenge', 'i tried it for', 'chunauti', 'चैलेंज'],
    text: `- The first 3 s say the whole task with its limit: "Lunch for four under ₹300". A limit (money, time, one hand) is what makes people stay.
- The rules as a small add_motion "checklist" or a "timer" that stays in a corner. The running amount as "counter" after each step.
- Three to five attempts or steps, 2 to 4 s each. One goes wrong: leave it in, it makes the rest believable.
- Just before the end the doubt: 0.5 s of silence, then the result large, with "success" or "error". Show the proof: the bill, the clock, the full plate.
- The product helps to solve it on the way. It is not presented on its own.
- Result, amounts and times are what really happened. It failed: say so, those videos work as well.`,
    plan: 'The first scene says the task with its limit of money or time. Then three to five steps with the running amount or time, one that goes wrong, a moment of doubt, and the result with proof. The product helps on the way. Only what really happened.',
  },
  {
    id: 'trend-mini-vlog', name: 'Mini vlog', about: 'A day, a trip or a shift in 30 seconds, with short sentences over it', on: PLANNED,
    words: ['vlog', 'mini vlog', 'day in my life', 'day in the life', 'a day at', 'my day video', 'morning routine', 'daily routine', 'travel vlog', 'come with me', 'spend the day with me', 'mera ek din', 'mera din', 'व्लॉग', 'मेरा दिन'],
    text: `- 12 to 20 clips, 1 to 2 s each, in the order of the day. The first is the best moment of the day, not the alarm clock.
- One voice over it: 6 to 10 short sentences, first person, present tense ("Seven o'clock. The oven is already on."). The user's own voice is best; an AI voice (add_voiceover) if they agree to the credits. Cut the pictures to the sentences, half a second ahead of them.
- Clock times or places as small text, always in one corner.
- Each place: wide, then close, then a detail. Never two clips of the same size in a row.
- Straight cuts. A set_transition "whipLeft" at most twice, when the place changes.
- Keep the real sound under the voice: door, street, laughter. add_music "lofi", quiet.
- One small thing that goes wrong or is funny. The end is calm and looks ahead to tomorrow.`,
    plan: 'Best moment first, then the day in order: 1 to 2 seconds per clip, wide, close and detail in turn. 6 to 10 short sentences in first person over it, small clock times or places. One small thing that goes wrong or is funny, and a calm end. Nothing that is not in the files or the wish.',
  },
  {
    id: 'trend-mini-film', name: 'Mini film for a brand', about: 'A 30 to 60 second trailer: a person, a wish, an obstacle, the turn', on: PLANNED,
    words: ['mini film', 'micro movie', 'micro film', 'short film for my brand', 'brand film', 'brand story', 'founder story', 'movie trailer', 'film trailer', 'trailer', 'documentary style', 'netflix documentary', 'our story video', 'hamari kahani', 'ब्रांड की कहानी', 'ट्रेलर'],
    text: `Built like a trailer, not like an advert. The brand comes after the turn, never before.
1. World (5 s): who and where, one quiet picture and one sentence.
2. Wish and obstacle (10 to 15 s): what they want, what is in the way. Shots get shorter, music grows.
3. Turn (5 s): silence or black for 0.6 s, one sentence, then "braam" or "cinematicHit" and the strongest picture.
4. New world (10 to 15 s): what is different now. The product is part of it, in use.
5. Name and one line (3 to 4 s) on a calm picture.
- Bars at the top and bottom, one look for all shots (set_filter "cinematic"), slow pushes, no captions style of a reel.
- One narrator, few words, long pauses. Two to four title cards at most, 4 words each.
- The story of a real person or founder: only facts from the user. Ask for the obstacle; without one there is no story.`,
    plan: 'Like a trailer: a person and a place, what they want and what is in the way, a moment of silence and the turn, then what is different now, and only at the end the name with one line. Few words, long pauses, shots that get shorter up to the turn. Facts about real people only from the user.',
  },
  {
    id: 'trend-explainer', name: 'Explainer in a minute', about: 'One question answered with a voice and drawings that move with the words', on: PLANNED,
    words: ['explainer', 'explainer video', 'explain video', 'explain in one minute', 'explain this topic', 'educational video', 'educational reel', 'teaching video', 'lesson video', 'science video', 'whiteboard video', 'vox style', 'samjhao', 'samjhane wali video', 'समझाओ', 'समझाने वाला वीडियो'],
    text: `1. One question, one answer. Script of 130 to 150 words for a minute: a surprising fact or common mistake, the question, three steps, the answer in one sentence that people can repeat.
2. Voice first: add_voiceover with one line per thought (it uses credits). Its times decide everything else.
3. One picture per thought, drawn with add_code_scene or built from add_motion, add_map, add_data_chart. What is said appears the moment it is said, not before.
4. Keep one object through the whole video that grows and changes (a drop, a coin, a map). That explains better than ten new pictures.
5. Key words only on screen, at most 5. Numbers large, with what they compare to.
6. Something new every 2 to 4 s; a "whooshSoft" or "pop" with it. Quiet music.
- Facts, years and numbers: from the user, or ones you are sure of. Unsure: leave it out and say so.
- Hindi or Hinglish: use everyday words and keep the English term people know.`,
    plan: 'One question, one answer, about 140 words for a minute: a surprising fact, the question, three steps, an answer people can repeat. One picture per thought, and one object that stays and changes through all scenes. Few words on screen. Only facts that are certain.',
  },
  {
    id: 'trend-many-shorts', name: 'Long video to shorts', about: 'Finds the best moments of a long video and makes one short of each', on: ['high', 'apps'],
    words: ['long video to shorts', 'long video into shorts', 'shorts from this video', 'shorts from my video', 'clips from this video', 'reels from this video', 'viral clips', 'viral moments', 'find the best moments', 'best clips', 'match highlights', 'highlights video', 'highlight reel', 'cut into shorts', 'cut into reels', 'multiple reels', 'lambi video se', 'is video se reels', 'हाइलाइट'],
    text: `1. get_transcript of everything. No transcript: make_captions first, if the user agrees to the credits.
2. Look for parts of 20 to 60 s that need no explanation: a strong claim, a story with an end, a number that surprises, a disagreement, real laughter. Give a list with start, end, first sentence and why. The user chooses.
3. For each: begin on the first strong word and end right after the point. No "so, as I said".
4. Upright: fit "cover", face in the upper half. Something is shown on screen: let the whole picture stay and put it under the speaker.
5. A line at the top that says what it is about (5 to 7 words), captions of two to four words, remove_silence with keep 0.2.
- One short needs one project. An app that can copy a project makes a copy for each and uses cut_ranges there, so the long video stays whole.
- Can't copy: say before the cut that this project becomes the short, and that the user can copy it first on the Projects page.
- Never cut so that somebody seems to say something else.`,
  },
  {
    id: 'trend-stream-clip', name: 'Gaming and stream clip', about: 'Game below, face above, the big moment first', on: ['high', 'editor', 'apps'],
    words: ['gaming', 'gaming clip', 'gaming video', 'gaming montage', 'gameplay', 'stream clip', 'stream highlights', 'twitch', 'livestream', 'live stream clip', 'facecam', 'face cam', 'bgmi', 'free fire', 'valorant', 'minecraft', 'gta', 'kill montage', 'गेमिंग'],
    text: `- 15 to 40 s, upright. The face camera on top (a third), the game below (two thirds): the same clip twice, each with crop and its own place. No face camera: the game fills the frame, the action in the middle.
- Start 2 to 4 s before the big moment, not in the lobby. First a half second of the moment itself, then back.
- The moment: slow motion 0.4 for 0.6 s, a punch-in to 1.25 on the thing that counts, "boom" or "metalHit", then normal speed. Once or twice per clip, or it wears off.
- Shouts and laughter stay loud. Game sound a bit lower, music only under a montage.
- Captions for what is said: large, bold, with an outline (update_captions). Red arrow or circle (add_motion) only for what people would miss.
- Montage: one move per beat (detect_beats), the best one last. set_transition "velocityZoom" between moves.
- Names in the chat and other players' messages: blur them when they are private.`,
    plan: 'Half a second of the big moment first, then 2 to 4 seconds before it, the moment itself, and the reaction. 15 to 40 seconds, no lobby and no waiting. Several moments: one after another, the best last. Loud shouts and laughter stay in; captions true when people speak.',
  },
  {
    id: 'trend-speed-ramp', name: 'Speed edit', about: 'Velocity edit: fast into the moment, slow in it, fast out again', on: ['high', 'lite', 'apps'], category: 'craft',
    words: ['speed ramp', 'speed ramping', 'velocity edit', 'velocity', 'velocity video', 'slow fast slow', 'fast then slow', 'slow mo edit', 'slow-mo edit', 'smooth slow motion edit', 'car edit', 'bike edit', 'gym edit', 'sports edit', 'cricket edit', 'speed edit', 'स्लो मोशन एडिट'],
    text: `- One movement per clip: a jump, a turn, a car passing, a lift. Find its peak with get_frames.
- split_clips round the peak into three: before (speed 2 to 3), the peak (0.4 to 0.5, 0.6 to 1 s long), after (2 to 3). Close the gaps, so that nothing jumps.
- The peak starts exactly on a beat: detect_beats first, then move the cuts there.
- Footage with 50 or 60 frames a second stays smooth at 0.4. With 25 or 30 don't go below 0.6, it stutters; say so.
- Between clips: cut from fast to fast in the same direction, or set_transition "velocityZoom" for 0.3 s.
- A punch-in of 1 to 1.12 during the slow part. "riserShort" before the peak, "subDrop" on it.
- Two normal seconds after every three peaks. Take the clip's own sound out where it is slow, except a voice.`,
    lite: 'Split the clip just before and just after its best moment. Speed 2 for the first and last piece, 0.5 for the middle one. Then move the pieces so that there is no gap (set_time). Transition "zoomPunch" only between different clips.', liteTools: ['split', 'speed', 'set_time', 'transition'],
  },
  {
    id: 'trend-dub', name: 'Same video in another language', about: 'New voice and captions in Hindi, English, Tamil and more, timed to the picture', on: ['high', 'apps'], category: 'business',
    words: ['dub', 'dubbing', 'dub this', 'dub the video', 'video in another language', 'voice in another language', 'translate the video', 'translate this video', 'translate my video', 'hindi dub', 'english dub', 'tamil dub', 'telugu dub', 'convert the video to hindi', 'convert the video to english', 'multi language', 'hindi mein dub', 'dusri bhasha', 'डब', 'दूसरी भाषा'],
    text: `1. get_transcript with its times. Correct names, prices and brands first: a mistake is translated too.
2. Translate by meaning, as people speak there. Aim for the same length as the original line; Hindi and Tamil get longer, so shorten the sentence, not the speaking time. Keep English words that everybody uses.
3. Show the user the translation before the voice is made: it uses credits.
4. add_voiceover with every line and its own start. One voice per speaker, close in age and mood. A line runs into the next: speed up to 1.12, otherwise shorten it.
5. The original voice to volume 0, or 0.12 for an interview. Music and effects stay. It is one sound together with the voice: say that they can't be parted, and put quiet music under it.
6. Captions, titles and prices on screen in the new language too. Check that a font has the script (list_catalog "fonts").
- Lips won't match: hide it with pictures over the longest close-ups.
- It is an AI voice. Never present it as the person's own words in a language they don't speak without their OK.`,
  },
].map((s) => ({ type: 'skill', category: 'trends', lite: '', plan: '', liteTools: [], recipe: null, ...s }));
