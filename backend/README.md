# DRLNX Pairing Backend (Baileys vre — 0 similasyon)

Backend Node.js + Express + `@whiskeysockets/baileys@latest` ki jenere **vre kòd pairing WhatsApp** (`sock.requestPairingCode(number)`) epi sove sesyon chak bot nan `sessions/{bot}/{number}`.

## API yo

- **`POST /api/pairing`**
  - Body JSON : `{ "bot": "DRLNX - X", "number": "50958070727" }`
  - Retounen : `{ "code": "ABCD-1234", "expiresIn": 60, "connected": false }` (oubyen `{ "connected": true }` si bot la deja konekte)
  - Si nimewo a pa valab : HTTP `400` `{ "error": "Nimewo a pa valab" }`
- **`GET /api/status?bot=DRLNX%20-%20X&number=50958070727`**
  - Retounen : `{ "connected": true/false, "registered": true/false, "expired": true/false }`
- **`GET /health`** — pou Render verifye sèvè a vivan.

---

## Kijan pou w deplwaye backend lan sou Render gratis (etap pa etap)

1. **Asire w repo GitHub la gen dosye `backend/` la**
   - Pouse dènye chanjman yo sou GitHub (`mdimerant-creator/Pg-drlnx-x`) depuis pano **GitHub** nan AI Studio.

2. **Kreye yon kont / konekte sou Render**
   - Ale sou [https://render.com](https://render.com) epi konekte ak kont **GitHub** ou.

3. **Kreye yon Web Service**
   - Klike sou **New +** → **Web Service**.
   - Chwazi repo **`mdimerant-creator/Pg-drlnx-x`**.

4. **Ranpli paramèt yo konsa :**
   - **Name :** `drlnx-pairing-backend`
   - **Root Directory :** `backend` *(TRÈ ENPÒTAN)*
   - **Runtime :** `Node`
   - **Build Command :** `npm install`
   - **Start Command :** `npm start`
   - **Instance Type :** `Free`

5. **(Opsyonèl men rekòmande) Varyab anviwònman**
   - Nan **Environment Variables**, ou ka mete :
     - `ALLOWED_ORIGIN` = `https://mdimerant-creator.github.io`
   - Pa bezwen mete `PORT`, Render ba l otomatikman.

6. **Klike sou "Deploy Web Service"**
   - Tann 1–2 minit jiskaske status la vin **Live**.
   - Kopye URL Render ba w la (egzanp : `https://drlnx-pairing-backend.onrender.com`).

7. **Konekte frontend lan (`website/index.html`)**
   - Louvri `website/index.html`.
   - Nan liy kòd la anwo nan `<script>`, ranplase :
     ```js
     const API_URL = "https://URL-BACKEND-MWEN-SOU-RENDER";
     ```
     ak vrè URL Render ou a :
     ```js
     const API_URL = "https://drlnx-pairing-backend.onrender.com";
     ```
   - Pouse chanjman an sou GitHub : GitHub Actions ap mete sit la ajou otomatikman !

## Nòt enpòtan sou plan gratis Render
- Sou plan **Free** Render, sèvè a ka dòmi apre 15 minit san trafik (premye demann lan ka pran ~30 segonn pou l reveye).
- Disk plan gratis la pa pèmanan lè Render rebati sèvis la : pou sesyon `/sessions/{bot}/{number}` yo rete sove pou tout tan menm apre restart/redeploy, ajoute yon **Render Persistent Disk** (oswa deplwaye sou yon VPS).
