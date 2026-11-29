# Host key: why the host page says "WRONG HOST KEY", and how to fix it

**Written:** 29 Nov 2026, Tal with Claude Code. **For:** Tal to review before anything is changed.

## What is happening

Nothing is broken on the server. Checked on 29 Nov, ~23:50, against the France Central copy
(`game-server.delightfulmoss-b54027c5.francecentral.azurecontainerapps.io`):

- The host key running in Azure (the Container App secret `host-key`) is **exactly** the key saved on
  Tal's laptop in `infra/.env` (compared by fingerprint, never printed).
- That key was generated at random (32 characters) when we first deployed, and saved only in
  `infra/.env`, which is git-ignored. **Nobody was ever shown it**, so nobody could type it.
- The host page shows **"WRONG HOST KEY" as soon as it opens**, before anything is typed: it first
  connects with no key, and the server's "wrong key" answer is shown as if a wrong key had been typed.

Without the key the host page connects but every button (Start, Add bots, Reset, Teams) is ignored.

## Fix 1, now (no code, no deploy): use the existing key

On Tal's laptop, in PowerShell. This copies the key to the clipboard **without showing it on screen**:

```powershell
((Get-Content C:\dev\ground-control\infra\.env) -replace "^export TF_VAR_host_key='(.*)'$",'$1') | Set-Clipboard
```

Then on the host page: click the **Host key** box, paste (Ctrl+V), press **Unlock**. The status should
change to **Connected** and the buttons start working. The page remembers the key until that browser
tab is closed.

**To give it to Yasen or another host:** send it privately (Signal, WhatsApp, in person). Never in the
repository, a slide, the projector, or an AI chat.

## Fix 2, optional: change it to a key you can remember

Do this **before players join**: it restarts the game server (a new revision), which empties the lobby.

1. Open `C:\dev\ground-control\infra\.env` in a text editor. It has one line:
   `export TF_VAR_host_key='…'`. Replace the text between the quotes with a new key: at least 8
   characters (Terraform refuses shorter), no `'` in it. Save. Do not commit this file (it is git-ignored).
2. In **Git Bash**, update only the secret in Azure (about 1–2 minutes; the image is not rebuilt):
   ```bash
   cd /c/dev/ground-control/infra
   export PATH="$PATH:/c/Users/tmizr/AppData/Local/Microsoft/WinGet/Packages/Hashicorp.Terraform_Microsoft.Winget.Source_8wekyb3d8bbwe"
   source .env
   terraform apply -var "image_tag=$(cat .image-tag)"
   ```
   The plan should say `1 to change` (the `game-server` container app: the `host-key` secret).
   Type `yes`.
3. Open the host page again, type the new key, **Unlock**.

## Fix 3, small code change (proposed, not done): don't say "wrong" before anything was typed

In `src/game-server/public/host/index.html`:

- When the page opens with no saved key, show **"Enter the host key"** (and the key box), instead of
  sending an empty key and printing the server's "Wrong host key".
- Show **"Wrong host key"** only after a key was typed and **Unlock** was pressed.
- Optional: a small "Where is the key?" line under the box: "In `infra/.env` on the laptop that deployed
  the game (Fix 1 copies it)".

No server change is needed: the server already checks the key in constant time and ignores host
commands without it. After the change, test locally (`/host/` with and without the key), then redeploy
the game server (image only, about 2 minutes).

## What not to do

- Do not put the key back in the address (`/host/?key=…`): the projector, screenshots and browser
  history show it (fix plan A1). The page still accepts an old link once, then removes it from the address.
- Do not paste the key into an AI chat, a commit, a slide or `docs/`.
- Do not turn the key off: anyone in the room could then reset the game.
