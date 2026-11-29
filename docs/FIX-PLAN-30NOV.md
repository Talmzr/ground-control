# Fix plan after the 29 Nov evening playtest (for Yasen + Tal to confirm)

Source: Yasen's transcript of the playtest with Tal and Uroš (29 Nov, ~21:00), on Tal's France Central copy.
Nothing here is built yet. Part A runs after "yes"; part B needs a decision first; part C is Tal's (designs and animations: we don't draw or animate on our own); part D waits.

## What I found (the "find the issue and tell me" part)
1. **Host key.** The host page reads the key from the address (`/host/?key=…`). Anyone who sees the address bar, the projector, a screenshot or browser history has the key. Without the key the host page connects but every button is ignored, so it looks broken. That is why your link "had no rights": it had no key in it.
2. **Bots.** "Add bots" is a host button, so it does nothing without the key either. Reset also removes bots. Most likely nobody was able to add them; I will confirm on Azure.
3. **Sabotage / rooms on fire.** Not new and not a player: it is the **director function on Azure**. Every 10 s it gets a game summary and breaks a room, more often for the leading team. Hold 2 s at a broken room to repair it. The phone never explains this.
4. **Sound.** Browsers allow sound only after a click or tap on that page. Nobody clicks the big screen, so it stays silent. On phones, sound starts after the first tap.
5. **Shake on Android.** The code reads the motion sensor the standard way and needs a fairly hard shake. What can stop it on an Android: a browser that blocks motion sensors (Brave, Samsung Internet or Firefox settings), or a phone whose readings stay under our threshold. The motion status line on the launch screen shows which one it is. **Needs Uroš's phone + browser name to confirm.**
6. **Two Azure copies are running.** Tal's in France Central (the one you played, current code) and Yasen's in Germany (older code, score out of 500). The repo now says France. If Yasen's deploy script ran as it is, it would try to move everything to France: my check (0 destroyed) would stop it, but we must pick one.
7. **Scoring changed tonight (Tal, 20:19):** plain points, launch 50/40/30, landing 10/5/0 per brake, **winner by total points, not per player**. Both decks still say "out of 500, per player". See B1.
8. **"Why don't I see my points at the end?"** The result card shows the team's place, not your points. Easy to add.
9. **"I forgot my face" after reconnecting.** A phone that drops can come back without its selfie. To check.

## A. Fix now (after your yes)
1. **Host key out of the address.** The host page asks for the key once in a password box, keeps it only in that browser tab, and removes any `?key=` from the address. The server still checks it. Old `?key=` links keep working once, then the key disappears from the address.
2. **Secrets sweep** of the repo and its full history (keys, passwords, connection strings, SAS links, `.tfvars`, state files, logs). Report what is found; anything real gets rotated (new host key) and removed. Add a test that fails if a secret-looking string is committed.
3. **Big-screen sound:** a "Click for sound" banner on the big screen until the first click (also any key). Phones: sound on after the first tap, as now.
4. **Bots:** confirm "Add bots" works on the live copy with the key, after reset too; fix anything that doesn't.
5. **Landing: 10 seconds** (Yasen): vote 4 s, brake 6 s. The game gets 25 s shorter (≈ 5:05), good for the 8-minute slot. Tie in the vote: leftmost site wins (as now).
6. **Waiting bars:** on every screen where the phone just waits (lobby after joining, team reveal, classified card, between stages), a bar that empties with the seconds left.
7. **Everything you can tap flashes** (a slow colour pulse, under 3 times a second) so people know to press it.
8. **One instruction line on every phone screen:** "SHAKE YOUR PHONE!", "WALK TO A ROOM WITH ! AND HOLD", "ROOM ON FIRE: HOLD 2 S AT IT TO REPAIR", "TILT TO DODGE", "TAP BRAKE WHEN THE BAR IS GREEN", "CARRY MODULES TO THE PLOTS".
9. **Your points on the result card:** your own points and your team's total.
10. **Selfie after reconnect:** a phone that rejoins the same game keeps its face.
11. **Decks:** update both to the final scoring rule (after B1) and the final URL (after B2).
Then tests, push, deploy to the copy chosen in B2, check on Azure with bots.

## B. Decide first (you disagreed or it's a trade-off)
1. **Scoring.** Tal's plain total points (now in the code) or Yasen's points per player (fair to small teams). *Recommend:* keep Tal's points as they are, but rank by **points per player** (one line), since team sizes will differ in class.
2. **Which Azure copy is the demo.** *Recommend:* Tal's France copy (current code, the URL already in the deck). Then Yasen's Germany copy is deleted (Yasen's yes needed for the delete), or kept as a backup at about €0.15 a day.
3. **Host key at all?** Yasen: "should not require the key". Without a key, anyone in the room can open /host and reset the game mid-demo. *Recommend:* keep the key, but typed in a box (A1), never in the address.
4. **Phones without working shake.** Shake-only (Yasen's rule) leaves those players unable to fuel. *Recommend:* if a phone sends no motion at all for 3 s, show a TAP button for that phone only. Phones that shake keep shake-only.
5. **Gun console farming.** The asteroid gun resets every 4 s, so one player can camp it for lots of points. *Recommend:* lower gun points after a few hits in a row (e.g. half points after 5 in a row), or a 10 s cooldown.

## C. For Tal (designs, art and animation, in his chat)
Describe, don't build; Tal makes them.
1. **Landing touchdown on the phone:** lander coming down, parachute, dust on touchdown, a "SOFT LANDING / CRASH" moment, plus a touchdown sound.
2. **Face crop in the helmet:** zooms in too much on real selfies (drawn faces only so far).
3. **Ship collisions:** players get stuck between chairs and can't pass the blue dots (furniture obstacles / door markers in the floor plan).
4. **Chart room task** felt too hard (Uroš skipped it): easier version.
5. **Suit colours:** no blue/green/red (team colours) confused players; keep or rename the rule on the lobby screen.
6. **Clear "what do I do" art** per stage, if the one-line text (A8) isn't enough.

## D. Archive (not now)
- End of game: each team jumps onto its own coloured podium stage (Yasen: "put that in archives").
- Bots at scale for a load test (14 Dec).
