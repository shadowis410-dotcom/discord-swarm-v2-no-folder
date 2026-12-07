# Discord Swarm v2.0 — Mobile App + Standalone Backend

## Kya badla (Changes from original)

| Feature | Old (v1) | New (v2) |
|---|---|---|
| Master Bot required | ✅ Haan | ❌ Nahi chahiye |
| Bot server mein hona | ✅ Zaruri tha | ❌ Zaruri nahi |
| VC Join | Sirf command se | Direct, kisi bhi server mein |
| Auto React | Bot server mein hona chahiye | Directly token se, koi bhi channel |
| Interface | Web dashboard | Mobile App (Android + iOS) |

---

## Structure

```
discord-mobile/
├── backend/          ← Python FastAPI server (deploy this)
│   ├── main.py
│   ├── requirements.txt
│   └── Dockerfile
└── mobile-app/       ← React Native + Expo app
    ├── app/
    │   ├── index.tsx    (Accounts tab)
    │   ├── vc.tsx       (Voice Channel tab)
    │   ├── react.tsx    (Reactions tab)
    │   ├── logs.tsx     (Live logs tab)
    │   └── settings.tsx (Backend URL config)
    └── src/
        ├── api.ts       (API calls)
        └── store.ts     (Global state)
```

---

## Step 1: Backend Deploy (Railway pe)

```bash
# Local test karna ho to:
cd backend
pip install -r requirements.txt
python main.py
# Backend chalega localhost:8000 pe
```

### Railway pe deploy:
1. Railway.app pe account banao
2. New Project → Deploy from GitHub
3. `backend/` folder upload karo (Dockerfile hai already)
4. Railway automatically build karega
5. URL copy karo (e.g. `https://abc.up.railway.app`)

---

## Step 2: Mobile App Setup

```bash
cd mobile-app
npm install
npx expo start
```

- Android: `npx expo start --android`
- iOS: `npx expo start --ios`
- Scan QR code with Expo Go app

### APK build karna ho:
```bash
npx expo build:android
# ya EAS use karo:
npx eas build -p android
```

---

## Step 3: App Use Karna

1. **Settings tab** → Backend URL daalo → Save & Test karo
2. **Accounts tab** → `+` button → Token daalo → Add
3. **Voice tab** → VC link paste karo (auto-fill hoga) → "Join All Tokens"
4. **React tab** → Message link paste karo → Emoji choose karo → "React with All Tokens"

---

## API Endpoints (Backend)

| Method | Path | Kya karta hai |
|---|---|---|
| GET | `/accounts` | Sab tokens ki list |
| POST | `/accounts/add` | Token add karo |
| POST | `/accounts/remove` | Token remove karo |
| POST | `/accounts/import` | Bulk import (alias:token format) |
| POST | `/vc/join` | Ek token ko VC join karwao |
| POST | `/vc/join-all` | Sab tokens VC join karein |
| POST | `/vc/leave-all` | Sab tokens VC chhod dein |
| POST | `/react/once` | Ek message pe react karo |
| POST | `/react/once-all` | Sab tokens ek message pe react karein |
| POST | `/react/auto` | Auto-react on/off (ek token) |
| POST | `/react/auto-all` | Auto-react on/off (sab tokens) |
| GET | `/logs` | Live logs |

---

## Important Notes

- **Self-botting Discord ToS ke against hai** — accounts ban ho sakte hain
- **Tokens ki security** — config.json mein hain, server pe safe rakhna
- Auto-rejoin: Agar token disconnect ho toh 5 seconds mein wapas join karega
- Auto-react: Gateway pe listen karta hai, bina kisi bot ke
