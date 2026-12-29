// Ordinary requests and the tools that do them, for check-mcp.js: "request | tool or tool …". One of the
// tools has to be among the first three of find_tools. UNSEEN were written at the same time, and are never
// used to improve the search: they show how it does with words nobody prepared it for.
const read = (text) => text.trim().split('\n').map((l) => { const [goal, tools] = l.split('|'); return { goal: goal.trim(), want: tools.trim().split(/\s+/) }; });

export const SEEN = read(`
add music that fits the video | add_music add_ai_music
make a sad hindi song | add_ai_music
background music | add_music
add emotional music | add_ai_music add_music
add a song | add_ai_music add_music
romantic music in background | add_ai_music add_music
music lagao | add_music add_ai_music
gaana lagao | add_music add_ai_music
gaana banao | add_ai_music
make a song about my shop | add_ai_music
real tabla and sitar music | add_ai_music
music with singing | add_ai_music
lower the music under the voice | update_clip
add a voice over | add_voiceover
awaaz do hindi me | add_voiceover
hindi voice lagao | add_voiceover
someone should read this script | add_voiceover
make the voice sound happier | update_voiceover
change the voice to a woman | update_voiceover add_voiceover
add sound effects | add_sfx
whoosh sound on every cut | add_sfx
sound effect daalo | add_sfx
make a custom logo jingle | generate_sound
caption lagao | make_captions
add subtitles | make_captions
captions in hinglish | make_captions
make the captions bigger | update_captions
change the caption style to yellow | update_captions
fix a wrong word in the captions | update_captions
remove the pauses | remove_silence
cut the silent parts | remove_silence
remove um and uh | remove_words
cut the boring part | cut_ranges
remove background noise | update_clip
background hatao | cut_out_photo update_clip
remove the background of the photo | cut_out_photo
remove background from the video | update_clip
put my logo at the end | apply_brand_kit add_media_clip
use my brand colours | apply_brand_kit
mera logo lagao | apply_brand_kit
add my logo in the corner | apply_brand_kit
use my file from storage | search_storage add_storage_file
find the video I uploaded last week | search_storage
download a photo from this link | add_media
make a title | add_text
text likho | add_text
title lagao | add_text
make the text pop letter by letter | set_text_animator
typewriter effect | set_text_animator add_text
make one word red | style_words
add a smooth transition | set_transition
transition lagao | set_transition transition_all
same transition everywhere | transition_all
make it slow motion | update_clip
speed up this part | update_clip
video ko fast karo | update_clip
zoom in slowly on the photo | animate_clips set_keyframes
animate all photos | animate_clips
animation lagao | animate_clips set_keyframes
make the logo bounce | set_keyframes animate_clips
shake the screen when it hits | add_effect set_keyframes
make it look cinematic | set_filter grade_color
colour theek karo | grade_color set_filter update_clip
make it black and white | set_filter
warm vintage look | set_filter
add glow to the text | add_layer_effect
neon text | add_layer_effect add_text
blur the background | ai_video set_layer add_layer_effect
blur a face | track_video set_mask
text should follow the car | track_video
remove a person from the video | remove_object
text behind the person | update_clip set_layer track_video
make it vertical | duplicate_project update_project
make a square version | duplicate_project
copy this project | duplicate_project
start a new reel | create_project
naya video banao | create_project
open my last video | list_projects
trim the clip | trim_clip
split it here | split_clips
delete this clip | delete_clips
is clip ko hatao | delete_clips
move this clip to the start | move_clip
add an arrow | add_shape
draw a circle around the product | add_shape
subscribe button | add_motion
countdown timer | add_motion
number that counts up | add_motion
bar chart of my sales | add_data_chart
map from delhi to goa | add_map
show my app on a phone | add_device_mockup
zoom into the clicks of my screen recording | auto_zoom
cartoon character that talks | add_character add_code_scene
animated story of a farmer | add_code_scene
kahani banao | add_code_scene
offer reel for my shop | use_skill add_scene
price drop video | use_skill add_scene
diwali greeting | use_skill add_scene
cut on the beat | detect_beats
is anything hidden by the instagram buttons | check_safe_area
export the video | request_export
go back to the version before | restore_checkpoint
check if the video is good | review_video
`);

export const UNSEEN = read(`
put some calm music under it | add_music add_ai_music
I need a rap song with my lyrics | add_ai_music
flute music chahiye | add_ai_music
peeche music daalo | add_music add_ai_music
a male narrator for the explainer | add_voiceover
is script ko bolo | add_voiceover
voice ko thoda slow karo | update_voiceover
click sound when the button is pressed | add_sfx
boom when the logo lands | add_sfx
subtitle lagana hai | make_captions
what does the speaker say | get_transcript
captions ka colour change karo | update_captions
shorten the talking and take out dead air | remove_silence
filler words hatao | remove_words
the photo should have no background | cut_out_photo
put our brand font on everything | apply_brand_kit
which colours does my brand have | get_brand_kit
get a picture from the internet | add_media
heading at the top | add_text
words should come in one after another | set_text_animator
highlight the price in yellow | style_words
fade between the two clips | set_transition
half speed | update_clip
make it louder | update_clip
photo ko bada karo | update_clip
ken burns on the pictures | animate_clips set_keyframes
everything should come in from the left | animate_clips
logo ko ghumao | set_keyframes animate_clips
old film look | set_filter add_effect
teal and orange colours | grade_color set_filter
snow falling | add_layer_effect set_custom_shader
hide the number plate | track_video set_mask
take the pole out of the shot | remove_object
youtube shorts version | duplicate_project
make another copy to try something | duplicate_project save_checkpoint
last 5 seconds hatao | cut_ranges trim_clip
swap these two clips | move_clip
replace the video in the phone | replace_media
star shape with gradient | add_shape
progress bar at the bottom | add_motion
follow button animation | add_motion
route on a globe | add_map
show the website in a laptop | add_device_mockup
mouse cursor that clicks | add_cursor
video inside the letters | text_to_masks set_layer
menu of my restaurant with prices | use_skill add_scene
before and after of the makeover | use_skill add_scene
sync the cuts to the song | detect_beats
which templates are there | list_reel_templates
undo everything you did | restore_checkpoint
`);
