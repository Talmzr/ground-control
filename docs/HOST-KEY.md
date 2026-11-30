# Host link: control the game without typing a key

> **Out of date since 30 Nov:** lobbies replaced the host key. The big screen that opens `/screen/` is its lobby's
> host (docs/PROTOCOL.md), and the server no longer reads the key. Kept for the record.

**Written:** 29 Nov 2026, Tal with Claude Code. **Decision (Tal):** nobody types a host key. The host
(for example the teacher, on their own computer) opens **one secret link** and has host rights at once.

## How it works

- The host link is `https://<game address>/host/#<key>`. The key sits **after the `#`**: browsers never
  send that part to the server, so it is not in any server or Azure log.
- The host page reads the key from the link by itself and connects as host: Start, Add bots, Reset and
  Teams work at once. Refreshing the page keeps working (the key stays in the link).
- Without the link, `/host/` only says "Open the host link to control the game", and every button is
  ignored. So a student who guesses `/host/` cannot reset the demo.
- The server is unchanged: it still checks the key (in constant time) on every host connection.

**Keep the link private**, like a password: whoever has it can start and reset the game. Send it to the
teacher by email or chat; don't put it on a slide, the projector or in the repository. The big screen
is `/screen/` and the phones use `/play/`; neither needs the key.

## Get the host link (Tal's laptop, PowerShell)

This copies the full host link to the clipboard **without showing the key** on screen. Paste it into an
email or chat to the teacher.

```powershell
$k = (Get-Content C:\dev\ground-control\infra\.env) -replace "^export TF_VAR_host_key='(.*)'$",'$1'; "$(terraform -chdir=C:\dev\ground-control\infra output -raw game_url)/host/#$k" | Set-Clipboard
```

The command reads the game's address from Terraform, because it changes after every deploy into an empty
resource group (`./up.sh` also prints it at the end).

**Until the new page is deployed**, the copy running now (29 Nov) already accepts the older form
`…/host/?key=<key>`: replace `/host/#` with `/host/?key=` in the command above. That page then takes the
key out of the address and keeps host rights for that browser tab.

## Change the key (optional)

Do this before players join: it restarts the game server, which empties the lobby.

1. Edit `C:\dev\ground-control\infra\.env`: replace the text between the quotes in
   `export TF_VAR_host_key='…'` (8 characters or more; letters, digits, `-` and `_` keep the link clean).
   Don't commit it (git-ignored).
2. In Git Bash:
   ```bash
   cd /c/dev/ground-control/infra
   export PATH="$PATH:/c/Users/tmizr/AppData/Local/Microsoft/WinGet/Packages/Hashicorp.Terraform_Microsoft.Winget.Source_8wekyb3d8bbwe"
   source .env
   terraform apply -var "image_tag=$(cat .image-tag)"
   ```
   The plan should say `1 to change` (the `host-key` secret). Type `yes`.
3. Make a new host link with the PowerShell command above. The old link stops working.

## Why not remove the key altogether

Then `/host/` would give anyone in the room the Reset button, in the middle of the demo. The secret link
is as easy as no key for the host (open a link, nothing to type) but keeps everyone else out.
