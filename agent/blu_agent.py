#!/usr/bin/env python3
# SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
# Copyright (c) 2026 Aryalleh (https://github.com/Aryalleh)
# Required Notice: keep this header in all copies. Noncommercial use only; see LICENSE and NOTICE. [id: f1183447-fe8b-4759-8220-853b6435a713]
"""
AryallehPay bank agent, server edition: reads Blu accounts headless and posts their deposits to AryallehPay.

Blu has no public API, so this drives Blu's web app (app.blubank.com) in a headless Chromium that looks like an iPhone
(the web app only opens as an installed iPhone app). Each account keeps its own browser profile, so the Blu login
(cookies + the device keys Blu stores in the browser) survives restarts. Based on Hamyar's bank-agent
(hamyar/bank-agent/hamyar_bank_agent.py), which did the same against Hamyar.

Accounts: those a service set up in its own panel (e.g. a Hamyar university's bank page), fetched each round from
AryallehPay with server.env (PAY_URL=..., AGENT_SERVER_TOKEN=..., chmod 600), and/or one file per Blu account:
accounts/<name>.env  (chmod 600)
  PAY_URL=https://pay.aryalleh.ir         AryallehPay
  PAY_TOKEN=apb_...                       panel → کارت‌ها → عامل بانک (the card of this Blu account)
  BLU_USER=...  BLU_PASS=...              the Blu login of this account
  HAMYAR_URL=https://<uni>-admin.hamyared.ir  HAMYAR_TOKEN=hbk_...   optional: money OUT rows go to Hamyar's ledger

Schedule (Blu must not take us for a bot): an account is read once every --interval seconds (5 h), right after its
login is set or changed, and at once when Blu's money SMS for its card ("واریز پول" …) reaches AryallehPay from the
owner's SMS forwarder (card_agents.sms_wake); between reads only /api/bank/wake is asked, every --tick seconds, without
opening Blu. A failed read is retried after 30 minutes.
Read (accounts one after another to keep memory low):
  1. open Blu; log in with the saved password when needed. When Blu texts an SMS code to the account owner, the agent
     asks AryallehPay (POST /api/bank/code/want): the card's panel page shows a box; the agent polls for 15 minutes.
  2. read the latest transactions, open the detail of each new deposit (sender card, name, tracking no.) and post
     them to AryallehPay (/api/bank/deposits), which matches them and forwards them to the seller (Hamyar).
This edition only READS. Sending money (refunds, transfers) is not done here yet.

  python blu_agent.py check <name>          token + Blu login once (asks for the code through the panel if needed)
  python blu_agent.py run [--interval 300]  all accounts, forever (the systemd service)
"""
import argparse
import datetime as dt
import glob
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
BASE_URL = "https://app.blubank.com/"
TX_LIST_PATH = "/openapi/v0/account/transaction/list/all"
NAME_RE = re.compile(r"[a-z][a-z0-9_-]{0,31}")


def log(name, *a):
    print(time.strftime("%Y-%m-%d %H:%M:%S"), "[%s]" % name, *a, flush=True)


def load_account(name):
    if not NAME_RE.fullmatch(name or ""):
        sys.exit("bad account name %r" % name)
    path = os.path.join(HERE, "accounts", name + ".env")
    cfg = {"NAME": name}
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                cfg[k.strip()] = v.strip().strip('"').strip("'")
    for k in ("PAY_URL", "PAY_TOKEN", "BLU_PASS"):
        if not cfg.get(k):
            raise RuntimeError("%s missing in %s" % (k, path))
    cfg["PROFILE_DIR"] = os.path.join(HERE, "profiles", name)
    os.makedirs(cfg["PROFILE_DIR"], mode=0o700, exist_ok=True)
    return cfg


def account_names():
    return sorted(os.path.basename(p)[:-4] for p in glob.glob(os.path.join(HERE, "accounts", "*.env")))


def load_server():
    """server.env (chmod 600): PAY_URL + AGENT_SERVER_TOKEN. With it the agent also reads every account a service set
    up in its own panel (e.g. a Hamyar university's bank page), fetched from AryallehPay each round. None without it."""
    path = os.path.join(HERE, "server.env")
    if not os.path.exists(path):
        return None
    cfg = {}
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                cfg[k.strip()] = v.strip().strip('"').strip("'")
    return cfg if cfg.get("PAY_URL") and cfg.get("AGENT_SERVER_TOKEN") else None


def remote_accounts(server):
    """The accounts services set up, as account configs (name card<id>, its own browser profile)."""
    out = []
    for a in post(server["PAY_URL"].rstrip("/") + "/api/bank/accounts", server["AGENT_SERVER_TOKEN"])["accounts"]:
        if a.get("bank") != "blu":
            continue
        name = "card%d" % int(a["card_id"])
        cfg = {"NAME": name, "PAY_URL": server["PAY_URL"], "PAY_TOKEN": server["AGENT_SERVER_TOKEN"],
               "CARD_ID": str(int(a["card_id"])), "BLU_USER": a["username"], "BLU_PASS": a["password"],
               "PROFILE_DIR": os.path.join(HERE, "profiles", name)}
        os.makedirs(cfg["PROFILE_DIR"], mode=0o700, exist_ok=True)
        out.append(cfg)
    return out


def all_accounts():
    """Local account files first, then the ones services set up (a card a local file already reads is skipped)."""
    accounts, cards = [], set()
    for name in account_names():
        try:
            cfg = load_account(name)
            cards.add(int(pay(cfg, "/api/bank/ping")["card"].get("id") or 0))
            accounts.append(cfg)
        except Exception as e:
            log(name, "skipped:", str(e)[:200])
    server = load_server()
    if server:
        try:
            accounts += [a for a in remote_accounts(server) if int(a["CARD_ID"]) not in cards]
        except Exception as e:
            log("server", "account list not read:", str(e)[:200])
    return accounts


# ----------------------------- HTTP -----------------------------
def post(url, token, payload=None, unwrap=None, card_id=None):
    if not url.startswith("https://") and not os.environ.get("ALLOW_HTTP"):
        raise RuntimeError("only https:// (%s)" % url)
    headers = {"Authorization": "Bearer " + token, "Content-Type": "application/json", "User-Agent": "aryalleh-blu-agent/1"}
    if card_id:
        headers["X-Card-Id"] = str(card_id)  # the agent server's token acts for the card named here
    req = urllib.request.Request(url, data=json.dumps(payload or {}).encode("utf-8"), method="POST", headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            body = json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raise RuntimeError("%s -> HTTP %s: %s" % (url, e.code, e.read().decode("utf-8", "replace")[:200]))
    if not body.get("ok"):
        raise RuntimeError("%s -> %s" % (url, body.get("error")))
    return body[unwrap] if unwrap else body


def pay(cfg, path, payload=None):
    return post(cfg["PAY_URL"].rstrip("/") + path, cfg["PAY_TOKEN"], payload, card_id=cfg.get("CARD_ID"))


def hamyar(cfg, path, payload=None):
    return post(cfg["HAMYAR_URL"].rstrip("/") + path, cfg["HAMYAR_TOKEN"], payload, unwrap="data")


def status(cfg, text):
    log(cfg["NAME"], text)
    try:
        pay(cfg, "/api/bank/status", {"status": time.strftime("%m-%d %H:%M ") + text})
    except Exception as e:
        log(cfg["NAME"], "status not sent:", str(e)[:120])


# ----------------------------- browser (iPhone imitation, from the Blu PWA notes) -----------------------------
IPHONE = {
    "user_agent": ("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) "
                   "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"),
    "viewport": {"width": 390, "height": 844}, "device_scale_factor": 2, "is_mobile": True, "has_touch": True,
    "locale": "fa-IR", "timezone_id": "Asia/Tehran",
}
IOS_INIT_SCRIPT = """
Object.defineProperty(navigator, 'platform', {get: () => 'iPhone'});
Object.defineProperty(navigator, 'vendor', {get: () => 'Apple Computer, Inc.'});
Object.defineProperty(navigator, 'maxTouchPoints', {get: () => 5});
try { Object.defineProperty(navigator, 'standalone', {get: () => true}); } catch (e) {}
const _mm = window.matchMedia.bind(window);
window.matchMedia = (q) => {
  if (q && q.indexOf('display-mode') !== -1) {
    return { matches: /standalone|fullscreen|minimal-ui/.test(q), media: q, onchange: null, addListener(){}, removeListener(){},
             addEventListener(){}, removeEventListener(){}, dispatchEvent(){return false;} };
  }
  return _mm(q);
};
"""
# a small server: fewer processes and no GPU
CHROME_ARGS = ["--disable-blink-features=AutomationControlled", "--disable-gpu", "--disable-dev-shm-usage",
               "--renderer-process-limit=1", "--disable-extensions", "--no-first-run"]


def open_context(pw, cfg):
    ctx = pw.chromium.launch_persistent_context(user_data_dir=cfg["PROFILE_DIR"], headless=True, args=CHROME_ARGS, **IPHONE)
    ctx.add_init_script(IOS_INIT_SCRIPT)
    return ctx


def has_text(page, t):
    try:
        return t in (page.inner_text("body", timeout=3000) or "")
    except Exception:
        return False


def click_text(page, t, timeout=4000):
    try:
        el = page.get_by_text(t, exact=True).first
        if el.is_visible():
            el.click(timeout=timeout)
            return True
    except Exception:
        pass
    return False


def logged_in(page):
    return any(p in page.url for p in ("/dashboard", "/payment/hub"))


def code_boxes(page):
    return page.evaluate("""() => [...document.querySelectorAll('input')].filter(e => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && e.type !== 'password' && e.getAttribute('autocomplete') !== 'username'; }).length""")


def wait(page, seconds, cond):
    end = time.time() + seconds
    while time.time() < end:
        try:
            if cond():
                return True
        except Exception:
            pass
        page.wait_for_timeout(500)
    return False


def ask_code(cfg):
    """Blu texted a code to the account owner: ask the panel and wait for it (15 minutes)."""
    pay(cfg, "/api/bank/code/want")
    status(cfg, "بلو کد پیامک می‌خواهد؛ منتظر کد در پنل")
    end = time.time() + 15 * 60
    while time.time() < end:
        time.sleep(8)
        code = pay(cfg, "/api/bank/code/take").get("code")
        if code:
            return re.sub(r"\D", "", code)
    return None


def type_code(page, code):
    sel = "input:not([type=password]):not([autocomplete=username])"
    first = page.locator(sel).first
    first.click()
    page.keyboard.type(code, delay=120)
    page.wait_for_timeout(800)
    got = re.sub(r"\D", "", page.evaluate("(s) => [...document.querySelectorAll(s)].map(e => e.value || '').join('')", sel))
    if got != code:  # one box per digit that doesn't move on by itself
        boxes = page.locator(sel)
        for i, ch in enumerate(code[: boxes.count()]):
            boxes.nth(i).fill(ch)


def blu_login(page, cfg):
    if logged_in(page) and not page.locator("input[type=password]").count():
        return True
    page.goto(BASE_URL, wait_until="domcontentloaded", timeout=90000)
    ready = lambda: logged_in(page) or page.locator("input[type=password]").count() or page.locator("input[autocomplete=username]").count() \
        or has_text(page, "حساب بلو دارم") or "device-verify" in page.url
    if not wait(page, 120, ready):
        raise RuntimeError("Blu did not open in 2 minutes (%s)" % page.url)
    click_text(page, "الان نه!") or click_text(page, "الان نه")
    if logged_in(page):
        return True
    if click_text(page, "حساب بلو دارم"):
        wait(page, 15, lambda: page.locator("input[autocomplete=username]").count() or page.locator("input[type=password]").count())
    if page.locator("input[autocomplete=username]").count():
        if not cfg.get("BLU_USER"):
            raise RuntimeError("Blu wants the username: BLU_USER missing")
        page.locator("input[autocomplete=username]").first.fill(cfg["BLU_USER"])
    if page.locator("input[type=password]").count():
        page.locator("input[type=password]").first.fill(cfg["BLU_PASS"])
        click_text(page, "ورود به بلو") or click_text(page, "ورود")
        wait(page, 40, lambda: logged_in(page) or "device-verify" in page.url or has_text(page, "اشتباه")
             or (not page.locator("input[type=password]").count() and code_boxes(page) >= 4))
        if page.locator("input[type=password]").count() and has_text(page, "اشتباه"):
            raise RuntimeError("Blu says the username or password is wrong")
    if "device-verify" in page.url or (not logged_in(page) and not page.locator("input[type=password]").count() and code_boxes(page) >= 4):
        code = ask_code(cfg)
        if not code:
            raise RuntimeError("no SMS code was entered in the panel within 15 minutes")
        type_code(page, code)
        if not wait(page, 4, lambda: logged_in(page)):
            for t in ("تایید", "تأیید", "ادامه", "ورود"):
                if click_text(page, t):
                    break
        wait(page, 40, lambda: logged_in(page))
    click_text(page, "الان نه!") or click_text(page, "الان نه")
    if not logged_in(page):
        page.goto(BASE_URL + "dashboard", wait_until="domcontentloaded", timeout=60000)
        wait(page, 15, lambda: logged_in(page))
    if not logged_in(page):
        raise RuntimeError("not logged in to Blu (%s)" % page.url)
    return True


# ----------------------------- protobuf (decode only) -----------------------------
def _varint(b, i):
    r = s = 0
    while True:
        x = b[i]; i += 1; r |= (x & 0x7F) << s; s += 7
        if x < 0x80:
            return r, i


def parse(b):
    i, out = 0, []
    while i < len(b):
        key, i = _varint(b, i); f, t = key >> 3, key & 7
        if t == 0:
            v, i = _varint(b, i)
        elif t == 2:
            n, i = _varint(b, i); v = b[i:i + n]; i += n
        elif t == 1:
            v = int.from_bytes(b[i:i + 8], "little"); i += 8
        elif t == 5:
            v = int.from_bytes(b[i:i + 4], "little"); i += 4
        else:
            raise ValueError("wire type %d" % t)
        out.append((f, v))
    return out


def get(msg, *path):
    for f in path:
        if not isinstance(msg, (bytes, bytearray)):
            return None
        try:
            vals = [v for k, v in parse(msg) if k == f]
        except Exception:
            return None
        if not vals:
            return None
        msg = vals[0]
    return msg


def dec(v):
    return v.decode("utf-8", "replace") if isinstance(v, (bytes, bytearray)) else v


FA = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")


def decode_list(body):
    """account/transaction/list/all -> rows (Blu PWA notes §4)."""
    rows = []
    for tx in (v for k, v in parse(body) if k == 3):
        epoch = get(tx, 5, 1, 1, 1)
        if epoch is None:
            continue
        try:
            amt = str(int(float(dec(get(tx, 4, 1, 1, 1)) or "0")))
        except ValueError:
            continue
        rows.append({
            "id": dec(get(tx, 1)) or None,
            "tx_date": dt.datetime.fromtimestamp(epoch, dt.timezone.utc).strftime("%Y-%m-%d %H:%M:%S"),
            "direction": {1: "OUT", 2: "IN"}.get(get(tx, 6, 1), "OUT"),
            "amount_rial": amt,
            "description": dec(get(tx, 3, 2)) or "",
        })
    return rows


def decode_detail(body):
    """One transaction's detail: counterparty card + name, tracking no. (§4.4)."""
    tx = next((v for k, v in parse(body) if k == 3), None)
    if tx is None:
        return {}
    card = (dec(get(tx, 10, 1, 1)) or "").translate(FA)
    out = {"counterparty_card": card if re.search(r"\d", card) else "", "counterparty_name": dec(get(tx, 10, 2, 1)) or ""}
    for k, row in parse(tx):
        if k == 11 and "پیگیری" in (dec(get(row, 1)) or ""):
            out["tracking_no"] = (dec(get(row, 2)) or "").translate(FA)
    return out


# ----------------------------- one round -----------------------------
def sync(page, cfg, max_details=15):
    with page.expect_response(lambda r: r.url.endswith(TX_LIST_PATH) and r.ok, timeout=60000) as ri:
        # inside the open app: leave the dashboard and come back so it fetches the list again
        if "/dashboard" in page.url:
            page.goto(BASE_URL + "payment/hub", wait_until="domcontentloaded", timeout=60000)
            page.wait_for_timeout(800)
        page.goto(BASE_URL + "dashboard", wait_until="domcontentloaded", timeout=60000)
    rows = [r for r in decode_list(ri.value.body()) if r["id"]]
    ins = [r for r in rows if r["direction"] == "IN"]
    outs = [r for r in rows if r["direction"] != "IN"]
    new_in = set(pay(cfg, "/api/bank/known", {"ids": [r["id"] for r in ins]})["new"]) if ins else set()
    fresh = [r for r in ins if r["id"] in new_in]
    for r in fresh[:max_details]:
        try:
            with page.expect_response(lambda x: x.url.endswith(TX_LIST_PATH) and x.ok, timeout=30000) as di:
                page.goto(BASE_URL + "transaction-detail/" + urllib.parse.quote(r["id"], safe=""), wait_until="domcontentloaded", timeout=60000)
            r.update({k: v for k, v in decode_detail(di.value.body()).items() if v})
        except Exception as e:
            log(cfg["NAME"], "detail of one deposit not read:", str(e)[:120])
    msg = []
    if fresh:
        res = pay(cfg, "/api/bank/deposits", {"transactions": fresh[:max_details]})
        msg.append("%d واریزی تازه، %d تطبیق، %d تطبیق‌نخورده" % (res.get("inserted", 0), res.get("matched", 0), res.get("unmatched", 0)))
        if res.get("forward_failed"):
            msg.append("%d به سرویس نرسید" % res["forward_failed"])
    # money out: only Hamyar's ledger cares (links it to the refund it sent)
    if outs and cfg.get("HAMYAR_URL") and cfg.get("HAMYAR_TOKEN"):
        new_out = set(hamyar(cfg, "/agent/bank/known", {"ids": [r["id"] for r in outs]})["new"])
        fresh_out = [r for r in outs if r["id"] in new_out]
        if fresh_out:
            hamyar(cfg, "/agent/bank/reconcile", {"transactions": fresh_out})
            msg.append("%d برداشت به همیار" % len(fresh_out))
    return "، ".join(msg) or "تراکنش تازه‌ای نیست"


def bad_login(cfg, mark=False):
    """True while the username/password Blu rejected are still the ones set (kept in the account's profile folder)."""
    import hashlib
    path = os.path.join(cfg["PROFILE_DIR"], ".bad-login")
    h = hashlib.sha256(("%s\n%s" % (cfg.get("BLU_USER", ""), cfg.get("BLU_PASS", ""))).encode("utf-8")).hexdigest()
    if mark:
        with open(path, "w") as f:
            f.write(h)
        return True
    try:
        with open(path) as f:
            return f.read().strip() == h
    except OSError:
        return False


RETRY_AFTER_ERROR = 30 * 60


def login_key(cfg):
    import hashlib
    return hashlib.sha256(("%s\n%s" % (cfg.get("BLU_USER", ""), cfg.get("BLU_PASS", ""))).encode("utf-8")).hexdigest()[:16]


def due(cfg, interval):
    """Why this account should be read now, or None. Blu is opened rarely so it does not take us for a bot: every
    `interval` seconds, right after a new or changed login, and when a money SMS from Blu for this card reached
    AryallehPay since the last read (asked without opening Blu)."""
    try:
        with open(os.path.join(cfg["PROFILE_DIR"], ".last-read")) as f:
            at, key = f.read().split()
        at = float(at)
    except (OSError, ValueError):
        return "first read"
    if key != login_key(cfg):
        return "login changed"
    if time.time() - at >= interval:
        return "every %dh" % max(1, interval // 3600)
    try:
        if pay(cfg, "/api/bank/wake").get("wake"):
            return "Blu money SMS"
    except Exception as e:
        log(cfg["NAME"], "wake check failed:", str(e)[:120])
    return None


def mark_read(cfg, retry_in=None, interval=None):
    """Remembers the read (or, after an error, schedules a retry in retry_in seconds instead of a whole interval)."""
    at = time.time() if retry_in is None else time.time() - interval + retry_in
    with open(os.path.join(cfg["PROFILE_DIR"], ".last-read"), "w") as f:
        f.write("%f %s" % (at, login_key(cfg)))
    if retry_in is None:
        try:
            pay(cfg, "/api/bank/wake", {"read": True})
        except Exception as e:
            log(cfg["NAME"], "read time not sent:", str(e)[:120])


def round_for(pw, cfg):
    ctx = open_context(pw, cfg)
    try:
        page = ctx.pages[0] if ctx.pages else ctx.new_page()
        blu_login(page, cfg)
        status(cfg, "✓ " + sync(page, cfg))
    finally:
        ctx.close()  # one Chromium at a time: the server is small


def main():
    ap = argparse.ArgumentParser(description="AryallehPay Blu agent (server)")
    sub = ap.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("check"); c.add_argument("name")
    r = sub.add_parser("run")
    r.add_argument("--interval", type=int, default=5 * 3600, help="seconds between reads of one account (Blu must not see a bot)")
    r.add_argument("--tick", type=int, default=60, help="seconds between the cheap wake checks (no bank login)")
    args = ap.parse_args()
    from playwright.sync_api import sync_playwright
    if args.cmd == "check":
        if args.name.startswith("card") and load_server():
            cfg = next((a for a in remote_accounts(load_server()) if a["NAME"] == args.name), None)
            if not cfg:
                sys.exit("no account %s on AryallehPay" % args.name)
        else:
            cfg = load_account(args.name)
        log(args.name, "AryallehPay:", pay(cfg, "/api/bank/ping")["card"])
        with sync_playwright() as pw:
            round_for(pw, cfg)
        return
    with sync_playwright() as pw:
        while True:
            for cfg in all_accounts():
                if bad_login(cfg):
                    continue  # Blu said this password is wrong: wait for a new one instead of getting the account locked
                why = due(cfg, args.interval)
                if not why:
                    continue
                log(cfg["NAME"], "reading Blu:", why)
                try:
                    round_for(pw, cfg)
                    mark_read(cfg)
                except Exception as e:
                    if "password is wrong" in str(e):
                        bad_login(cfg, mark=True)
                    mark_read(cfg, retry_in=RETRY_AFTER_ERROR, interval=args.interval)
                    try:
                        status(cfg, "✗ " + str(e)[:250])
                    except Exception:
                        log(cfg["NAME"], "error:", str(e)[:300])
            time.sleep(max(30, args.tick))

if __name__ == "__main__":
    main()
