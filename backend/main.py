"""
Discord Token Orchestrator - Standalone Backend
No master bot required. Tokens connect directly to Discord Gateway.
Auto VC Join + Auto React work without bot being in any server.
"""

import asyncio
import json
import os
import re
import sys
import base64
import random
import time
import logging
from typing import Optional, Dict, List
from pathlib import Path

import aiohttp
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

# ─── Logging ────────────────────────────────────────────────────────────────
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
log = logging.getLogger("orchestrator")

# ─── App ────────────────────────────────────────────────────────────────────
app = FastAPI(title="Discord Token Orchestrator", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Config ─────────────────────────────────────────────────────────────────
CONFIG_FILE = Path("config.json")

def load_config() -> dict:
    if CONFIG_FILE.exists():
        return json.loads(CONFIG_FILE.read_text())
    return {"accounts": [], "guild_id": "", "nope_captcha_key": ""}

def save_config(cfg: dict):
    CONFIG_FILE.write_text(json.dumps(cfg, indent=2))

# ─── Global State ───────────────────────────────────────────────────────────
active_workers: Dict[str, "TokenWorker"] = {}   # token -> TokenWorker
log_buffer: List[str] = []

USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:109.0) Gecko/20100101 Firefox/120.0",
]

def add_log(msg: str):
    ts = time.strftime("%H:%M:%S")
    entry = f"[{ts}] {msg}"
    log_buffer.append(entry)
    if len(log_buffer) > 500:
        log_buffer.pop(0)
    log.info(msg)

def decode_token_user_id(token: str) -> Optional[str]:
    try:
        part = token.split(".")[0]
        padded = part + "=" * ((4 - len(part) % 4) % 4)
        decoded = base64.urlsafe_b64decode(padded).decode("utf-8")
        if decoded.isdigit():
            return decoded
    except Exception:
        pass
    return None

# ─── Token Worker ────────────────────────────────────────────────────────────
class TokenWorker:
    """
    Maintains a persistent Discord Gateway WebSocket connection.
    No master bot needed — works in ANY server or NO server.
    """

    def __init__(self, alias: str, token: str, proxy: str = ""):
        self.alias      = alias
        self.token      = token
        self.proxy      = proxy or None
        self.user_id    = decode_token_user_id(token)
        self.user_agent = random.choice(USER_AGENTS)

        # State
        self.status          = "online"
        self.is_running      = False
        self.ws              = None
        self.session         = None
        self.sequence        = None
        self._hb_task        = None
        self._run_task       = None

        # VC state
        self.vc_guild_id     = None
        self.vc_channel_id   = None
        self.auto_rejoin_vc  = True
        self.self_mute       = False
        self.self_deaf       = True

        # React-on-message state
        self.react_enabled   = False
        self.react_channel_id = None   # watch this channel
        self.react_emoji     = "👍"

    # ── start / stop ──────────────────────────────────────────────────────
    def start(self):
        if self.is_running:
            return
        self.is_running = True
        self._run_task = asyncio.create_task(self._gateway_loop())

    async def stop(self):
        self.is_running = False
        if self._hb_task:
            self._hb_task.cancel()
        if self.ws and not self.ws.closed:
            await self.ws.close()
        if self.session and not self.session.closed:
            await self.session.close()
        if self._run_task:
            self._run_task.cancel()

    # ── gateway ───────────────────────────────────────────────────────────
    async def _gateway_loop(self):
        url = "wss://gateway.discord.gg/?v=9&encoding=json"
        while self.is_running:
            try:
                self.session = aiohttp.ClientSession()
                async with self.session.ws_connect(url, timeout=aiohttp.ClientTimeout(total=20)) as ws:
                    self.ws = ws
                    add_log(f"[{self.alias}] Gateway connected ✓")

                    hello = await ws.receive_json()
                    hb_interval = hello["d"]["heartbeat_interval"] / 1000.0
                    self._hb_task = asyncio.create_task(self._heartbeat(hb_interval))

                    await self._identify()

                    async for msg in ws:
                        if not self.is_running:
                            break
                        if msg.type == aiohttp.WSMsgType.TEXT:
                            await self._handle(json.loads(msg.data))
                        elif msg.type in (aiohttp.WSMsgType.CLOSED, aiohttp.WSMsgType.ERROR):
                            break

            except Exception as e:
                add_log(f"[{self.alias}] Gateway error: {e}")
            finally:
                if self._hb_task:
                    self._hb_task.cancel()
                if self.session and not self.session.closed:
                    await self.session.close()

            if self.is_running:
                add_log(f"[{self.alias}] Reconnecting in 5s…")
                await asyncio.sleep(5)

    async def _heartbeat(self, interval: float):
        await asyncio.sleep(interval * random.uniform(0.5, 0.9))
        while True:
            try:
                if self.ws and not self.ws.closed:
                    await self.ws.send_json({"op": 1, "d": self.sequence})
            except Exception:
                break
            await asyncio.sleep(interval)

    async def _identify(self):
        payload = {
            "op": 2,
            "d": {
                "token": self.token,
                "capabilities": 16381,
                "properties": {
                    "os": "Windows",
                    "browser": "Chrome",
                    "device": "",
                    "system_locale": "en-US",
                    "browser_user_agent": self.user_agent,
                    "browser_version": "120.0.0.0",
                    "os_version": "10",
                    "referrer": "",
                    "referring_domain": "",
                    "referrer_current": "",
                    "referring_domain_current": "",
                    "release_channel": "stable",
                    "client_build_number": 263477,
                    "client_event_source": None,
                },
                "presence": {
                    "status": self.status,
                    "since": 0,
                    "activities": [],
                    "afk": False,
                },
                "compress": False,
                "client_state": {
                    "guild_versions": {},
                    "highest_last_message_id": "0",
                    "read_state_version": 0,
                    "user_guild_settings_version": -1,
                    "user_settings_version": -1,
                    "private_channels_version": "0",
                    "api_code_version": 0,
                },
            },
        }
        await self.ws.send_json(payload)

    async def _handle(self, data: dict):
        op = data.get("op")
        t  = data.get("t")
        if data.get("s"):
            self.sequence = data["s"]

        if op == 1:
            await self.ws.send_json({"op": 1, "d": self.sequence})

        elif t == "READY":
            user = data["d"].get("user", {})
            self.user_id = user.get("id")
            add_log(f"[{self.alias}] READY — Discord ID: {self.user_id}")
            # Auto-rejoin VC after ready
            if self.auto_rejoin_vc and self.vc_channel_id and self.vc_guild_id:
                await asyncio.sleep(2)
                await self._send_voice_state()

        elif t == "MESSAGE_CREATE":
            # Auto-react on new messages in watched channel
            if self.react_enabled and self.react_channel_id:
                msg_channel = data["d"].get("channel_id")
                msg_id      = data["d"].get("id")
                if msg_channel == self.react_channel_id and msg_id:
                    asyncio.create_task(self._react_to_message(msg_channel, msg_id))

    # ── actions ──────────────────────────────────────────────────────────
    async def join_vc(self, guild_id: str, channel_id: str,
                      self_mute: bool = False, self_deaf: bool = True,
                      auto_rejoin: bool = True):
        self.vc_guild_id    = guild_id
        self.vc_channel_id  = channel_id
        self.self_mute      = self_mute
        self.self_deaf      = self_deaf
        self.auto_rejoin_vc = auto_rejoin
        await self._send_voice_state()
        add_log(f"[{self.alias}] Joined VC {channel_id} in guild {guild_id}")

    async def leave_vc(self):
        self.vc_guild_id   = None
        self.vc_channel_id = None
        self.auto_rejoin_vc = False
        if self.ws and not self.ws.closed:
            await self.ws.send_json({
                "op": 4,
                "d": {"guild_id": None, "channel_id": None,
                      "self_mute": False, "self_deaf": False}
            })
        add_log(f"[{self.alias}] Left VC")

    async def _send_voice_state(self):
        if not self.ws or self.ws.closed:
            return
        await self.ws.send_json({
            "op": 4,
            "d": {
                "guild_id":   self.vc_guild_id,
                "channel_id": self.vc_channel_id,
                "self_mute":  self.self_mute,
                "self_deaf":  self.self_deaf,
            }
        })

    async def react_to_message(self, channel_id: str, message_id: str, emoji: str):
        """React once to a specific message."""
        encoded = aiohttp.helpers.quote(emoji) if hasattr(aiohttp.helpers, "quote") else emoji.replace(":", "%3A")
        # Use URL-safe encoding for custom emoji too
        url = f"https://discord.com/api/v9/channels/{channel_id}/messages/{message_id}/reactions/{emoji}/@me"
        headers = {
            "Authorization": self.token,
            "User-Agent": self.user_agent,
            "Content-Type": "application/json",
            "X-Super-Properties": base64.b64encode(json.dumps({
                "os": "Windows", "browser": "Chrome", "device": "",
                "system_locale": "en-US",
                "browser_user_agent": self.user_agent,
                "browser_version": "120.0.0.0", "os_version": "10",
                "release_channel": "stable", "client_build_number": 263477,
            }).encode()).decode(),
        }
        try:
            async with aiohttp.ClientSession() as sess:
                async with sess.put(url, headers=headers) as resp:
                    if resp.status in (200, 204):
                        add_log(f"[{self.alias}] Reacted {emoji} to msg {message_id} ✓")
                        return True
                    else:
                        body = await resp.text()
                        add_log(f"[{self.alias}] React failed {resp.status}: {body[:80]}")
                        return False
        except Exception as e:
            add_log(f"[{self.alias}] React error: {e}")
            return False

    async def _react_to_message(self, channel_id: str, message_id: str):
        await asyncio.sleep(random.uniform(0.5, 2.0))
        await self.react_to_message(channel_id, message_id, self.react_emoji)

    def set_auto_react(self, channel_id: str, emoji: str, enabled: bool):
        self.react_enabled    = enabled
        self.react_channel_id = channel_id
        self.react_emoji      = emoji
        add_log(f"[{self.alias}] Auto-react {'ON' if enabled else 'OFF'} → #{channel_id} with {emoji}")

    async def set_status(self, status: str):
        self.status = status
        if self.ws and not self.ws.closed:
            await self.ws.send_json({
                "op": 3,
                "d": {"since": 0, "activities": [], "status": status, "afk": False}
            })

    # ── info ─────────────────────────────────────────────────────────────
    def to_dict(self) -> dict:
        return {
            "alias":           self.alias,
            "token_preview":   self.token[:10] + "•••" + self.token[-4:],
            "user_id":         self.user_id,
            "status":          self.status,
            "is_running":      self.is_running,
            "vc_guild_id":     self.vc_guild_id,
            "vc_channel_id":   self.vc_channel_id,
            "auto_rejoin_vc":  self.auto_rejoin_vc,
            "react_enabled":   self.react_enabled,
            "react_channel_id":self.react_channel_id,
            "react_emoji":     self.react_emoji,
        }


# ─── Pydantic Models ─────────────────────────────────────────────────────────
class AddTokenReq(BaseModel):
    token:  str
    alias:  str = ""
    proxy:  str = ""
    status: str = "online"

class VCJoinReq(BaseModel):
    token:      str
    guild_id:   str
    channel_id: str
    self_mute:  bool = False
    self_deaf:  bool = True
    auto_rejoin:bool = True

class ReactOnceReq(BaseModel):
    token:      str
    channel_id: str
    message_id: str
    emoji:      str = "👍"

class AutoReactReq(BaseModel):
    token:      str
    channel_id: str
    emoji:      str = "👍"
    enabled:    bool = True

class MassVCReq(BaseModel):
    guild_id:   str
    channel_id: str
    self_mute:  bool = False
    self_deaf:  bool = True
    auto_rejoin:bool = True

class MassReactReq(BaseModel):
    channel_id: str
    message_id: str
    emoji:      str = "👍"

class StatusReq(BaseModel):
    token:  str
    status: str  # online | idle | dnd | offline


# ─── Routes ──────────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {"status": "ok", "version": "2.0", "workers": len(active_workers)}

@app.get("/logs")
def get_logs():
    return {"logs": log_buffer[-100:]}

@app.get("/accounts")
def list_accounts():
    return {"accounts": [w.to_dict() for w in active_workers.values()]}

# ── Token management ─────────────────────────────────────────────────────────

@app.post("/accounts/add")
async def add_account(req: AddTokenReq):
    if req.token in active_workers:
        return {"success": True, "message": "Already running"}

    alias = req.alias or f"Token-{len(active_workers)+1}"
    worker = TokenWorker(alias=alias, token=req.token, proxy=req.proxy)
    worker.status = req.status
    active_workers[req.token] = worker
    worker.start()

    # Persist to config
    cfg = load_config()
    existing = [a for a in cfg.get("accounts", []) if a.get("token") != req.token]
    existing.append({"alias": alias, "token": req.token, "proxy": req.proxy, "status": req.status})
    cfg["accounts"] = existing
    save_config(cfg)

    add_log(f"Added token: {alias}")
    return {"success": True, "alias": alias}

@app.post("/accounts/remove")
async def remove_account(req: dict):
    token = req.get("token")
    if token not in active_workers:
        raise HTTPException(404, "Token not found")
    await active_workers[token].stop()
    del active_workers[token]

    cfg = load_config()
    cfg["accounts"] = [a for a in cfg.get("accounts", []) if a.get("token") != token]
    save_config(cfg)
    add_log(f"Removed token {token[:10]}…")
    return {"success": True}

@app.post("/accounts/import")
async def import_tokens(req: dict):
    """Bulk import tokens from raw text — one per line, alias:token or just token."""
    raw   = req.get("text", "")
    added = 0
    for line in raw.splitlines():
        line = line.strip()
        if not line:
            continue
        if ":" in line:
            parts = line.split(":", 1)
            alias, token = parts[0].strip(), parts[1].strip()
        else:
            alias, token = f"Token-{len(active_workers)+added+1}", line
        if token in active_workers:
            continue
        worker = TokenWorker(alias=alias, token=token)
        active_workers[token] = worker
        worker.start()
        added += 1

    cfg = load_config()
    for token, w in active_workers.items():
        if not any(a["token"] == token for a in cfg.get("accounts", [])):
            cfg.setdefault("accounts", []).append(
                {"alias": w.alias, "token": token, "proxy": "", "status": "online"})
    save_config(cfg)
    add_log(f"Imported {added} tokens")
    return {"success": True, "imported": added, "total": len(active_workers)}

# ── VC actions ───────────────────────────────────────────────────────────────

@app.post("/vc/join")
async def vc_join(req: VCJoinReq):
    """Join a voice channel — bot does NOT need to be in the server."""
    worker = active_workers.get(req.token)
    if not worker:
        raise HTTPException(404, "Token not found / not running")
    await worker.join_vc(req.guild_id, req.channel_id,
                         req.self_mute, req.self_deaf, req.auto_rejoin)
    return {"success": True, "message": f"{worker.alias} joined VC {req.channel_id}"}

@app.post("/vc/leave")
async def vc_leave(req: dict):
    worker = active_workers.get(req.get("token"))
    if not worker:
        raise HTTPException(404, "Token not found")
    await worker.leave_vc()
    return {"success": True}

@app.post("/vc/join-all")
async def vc_join_all(req: MassVCReq):
    """Make ALL active tokens join a VC — no server membership required."""
    results = []
    for token, worker in active_workers.items():
        if worker.is_running:
            await worker.join_vc(req.guild_id, req.channel_id,
                                 req.self_mute, req.self_deaf, req.auto_rejoin)
            results.append(worker.alias)
            await asyncio.sleep(0.5)   # small stagger
    add_log(f"Mass VC join: {len(results)} tokens → {req.channel_id}")
    return {"success": True, "joined": results}

@app.post("/vc/leave-all")
async def vc_leave_all():
    for worker in active_workers.values():
        await worker.leave_vc()
    return {"success": True}

# ── React actions ────────────────────────────────────────────────────────────

@app.post("/react/once")
async def react_once(req: ReactOnceReq):
    """React to a specific message — no server bot needed."""
    worker = active_workers.get(req.token)
    if not worker:
        raise HTTPException(404, "Token not found")
    ok = await worker.react_to_message(req.channel_id, req.message_id, req.emoji)
    return {"success": ok}

@app.post("/react/once-all")
async def react_once_all(req: MassReactReq):
    """All tokens react to a specific message."""
    results = []
    for token, worker in active_workers.items():
        if worker.is_running:
            ok = await worker.react_to_message(req.channel_id, req.message_id, req.emoji)
            results.append({"alias": worker.alias, "success": ok})
            await asyncio.sleep(0.3)
    return {"success": True, "results": results}

@app.post("/react/auto")
async def set_auto_react(req: AutoReactReq):
    """Enable/disable auto-react on new messages in a channel."""
    worker = active_workers.get(req.token)
    if not worker:
        raise HTTPException(404, "Token not found")
    worker.set_auto_react(req.channel_id, req.emoji, req.enabled)
    return {"success": True}

@app.post("/react/auto-all")
async def set_auto_react_all(req: AutoReactReq):
    """Enable/disable auto-react on ALL tokens."""
    for worker in active_workers.values():
        worker.set_auto_react(req.channel_id, req.emoji, req.enabled)
    return {"success": True, "count": len(active_workers)}

# ── Status ───────────────────────────────────────────────────────────────────

@app.post("/accounts/status")
async def set_status(req: StatusReq):
    worker = active_workers.get(req.token)
    if not worker:
        raise HTTPException(404, "Token not found")
    await worker.set_status(req.status)
    return {"success": True}

# ── Startup: load saved tokens ────────────────────────────────────────────────

@app.on_event("startup")
async def on_startup():
    cfg = load_config()
    for acc in cfg.get("accounts", []):
        token = acc.get("token", "")
        if not token or token in active_workers:
            continue
        alias = acc.get("alias", "Worker")
        proxy = acc.get("proxy", "")
        status = acc.get("status", "online")
        worker = TokenWorker(alias=alias, token=token, proxy=proxy)
        worker.status = status
        active_workers[token] = worker
        worker.start()
        add_log(f"Auto-loaded: {alias}")
        await asyncio.sleep(0.3)
    add_log(f"Startup complete — {len(active_workers)} tokens loaded")


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)
