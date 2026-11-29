# Fix plan after the 29 Nov evening playtest (CONFIRMED 29 Nov ~22:00)

Source: Yasen's transcript of the playtest with Tal and Uroš (29 Nov, ~21:00), on Tal's France Central copy.
**Status:** confirmed by Yasen and Tal. Part A + the B decisions: Yasen's side (Claude) is building them now. **Part C is Tal's: start there.** Part D is archived in `docs/IDEAS-LATER.md`.

**Demo = Tal's France Central copy only.** Yasen's Germany copy was deleted on 29 Nov ~22:00. Yasen's side cannot deploy to France: when part A is pushed, **Tal deploys it** (`infra/up.sh`).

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

## B. Decided (29 Nov ~22:00)
1. **Scoring:** keep Tal's plain points (no change). Decks get updated to say so.
2. **Demo copy:** Tal's France Central. Yasen's Germany copy deleted.
3. **Host key:** keep it, typed in a box (A1), never in the address.
4. **Phones that can't shake:** if a phone sends no motion for **4 s**, it gets a TAP button (that phone only). Shaking phones stay shake-only.
5. **Asteroid gun:** no longer cooldown (as many players as possible should play it). Half points from the 3rd hit in a row by the same player (Tal: "half point after the second"). *Our reading; Tal, say if you meant something else.*
6. **Chart room task:** keep as is. **Suit colours:** keep as they are.

## C. For Tal (in his own chat): designs, art, animation, collisions
Yasen's side does not draw, animate or redesign these.
1. **Landing touchdown on the phone:** lander coming down, parachute, dust on touchdown, a "SOFT LANDING / CRASH" moment, and a touchdown sound. Landing is now 10 s (vote 4 s, brake 6 s), so the animation fits the last seconds of the brake or the first of Mars.
2. ~~Face crop in the helmet~~ **moved to Yasen's side (29 Nov 22:15): Tal, skip this one.**
3. ~~Ship collisions~~ **moved to Yasen's side (29 Nov 22:25): Tal, skip.** Players get stuck between chairs and can't pass the blue dots. Tal: "remove the hitboxes" (furniture obstacles in the floor plan, `tools/furniture_obstacles.json`, `ship/`).
4. ~~"What do I do" help per stage~~ **moved to Yasen's side (29 Nov 22:25), built from existing art: Tal, skip.** Was:, only if the one-line instructions (A8) are not enough after a test.

## D. Archive (done: moved to `docs/IDEAS-LATER.md`)
