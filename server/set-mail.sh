#!/bin/sh
# Has the portal send its email (invitations, "set a new password") through
# this server's own mail system, as noreply@humanpracticekenya.org, then
# sends a test:   sh set-mail.sh you@example.org
# Switch on DKIM for the domain first (DirectAdmin → E-mail Manager → DKIM),
# so the messages are signed and don't land in spam. No keys or passwords.
set -eu
HPF="${HPF_HOME:-$HOME/hpf}"
DENO="${DENO:-$HOME/bin/deno}"
FROM="${MAIL_FROM_ADDRESS:-noreply@humanpracticekenya.org}"
to="${1:-}"
printf '%s' "$to" | grep -Eq '^[^@ <>]+@[^@ <>]+\.[^@ <>]+$' || { echo "usage: sh set-mail.sh you@example.org"; exit 2; }
SENDMAIL=/usr/sbin/sendmail
[ -x "$SENDMAIL" ] || { echo "No $SENDMAIL on this server — ask the hosting company."; exit 1; }
# Replace the MAIL_ lines in ~/hpf/env, keep everything else.
tmp=$(mktemp "$HPF/env.XXXXXX")
grep -v '^MAIL_\(PROVIDER\|API_KEY\|FROM\|SENDMAIL\)=' "$HPF/env" >"$tmp"
cat >>"$tmp" <<ENV
MAIL_PROVIDER='sendmail'
MAIL_API_KEY=''
MAIL_FROM='$FROM'
MAIL_SENDMAIL='$SENDMAIL'
ENV
chmod 600 "$tmp" && mv "$tmp" "$HPF/env"
echo "settings: email through this server, from $FROM"
# The API picks the new settings up when it starts again.
[ -f "$HPF/api.pid" ] && kill "$(cat "$HPF/api.pid")" 2>/dev/null || true
sleep 2
sh "$HPF/app/server/run-api.sh"
cd "$HPF/app/supabase/functions/api"
set -a; . "$HPF/env"; set +a
TO="$to" "$DENO" eval --cached-only '
const { sendMail } = await import("./mail.ts");
const text = "This is a test of the HPF Digital Learning Portal email, sent from HPF Kenya server. Nothing to do.";
const r = await sendMail({ to: Deno.env.get("TO")!, subject: "Test from the HPF Digital Learning Portal", html: "<p>" + text + "</p>", text });
console.log(r.ok ? "test email: handed to the mail system" : "test email failed: " + r.error);
'
echo "Check that inbox (and its spam folder) in a minute."
