<div align="center">

<img src="logo.svg" alt="Clausewise logo" width="420">

### 📄 AI Contract Risk & Obligation Tracker

**Know what you signed before it costs you.**
Upload a contract, get a plain-language summary, red flags and deadlines, and track everything on one dashboard.

![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES2022-F7DF1E?logo=javascript&logoColor=black)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?logo=supabase&logoColor=white)
![Gemini](https://img.shields.io/badge/AI-Gemini%20API-8E75B2?logo=googlegemini&logoColor=white)
![Render](https://img.shields.io/badge/Deployed%20on-Render-46E3B7?logo=render&logoColor=black)

[🚀 Live demo](https://clausewise-k1f3.onrender.com/) · [✨ Features](#-features) · [⚙️ Setup](#️-run-it-locally) · [🔌 API](#-api)

</div>

---

## 💡 The problem

Freelancers and small businesses sign contracts they don't fully understand, then miss deadlines buried inside them. Auto-renewals, one-sided termination and unlimited liability clauses are easy to overlook, and they can cost real money.

**Clausewise** reads the contract for you and keeps track of it afterwards.

## ✨ Features

| | Feature | What it does |
|---|---|---|
| 📝 | **Plain-language summary** | Contract type, value and the main concerns in a few sentences |
| 🚩 | **Red-flag detection** | Finds auto-renewals, unlimited liability, IP ownership grabs, late fees, one-sided termination, slow payment terms, non-competes and forced arbitration. Each flag shows the exact clause and why it matters |
| 📊 | **Risk score** | An overall 0 to 100 score with an animated gauge |
| 📅 | **Deadlines and obligations** | Pulls out dated obligations and shows days remaining |
| 🔔 | **Calendar export** | Download all deadlines as an `.ics` file with a 7-day reminder |
| ⚖️ | **Version comparison** | Paste two drafts and see what was added or removed, and how the risk changed |
| 🗂️ | **Dashboard** | Saved contracts, risk distribution and upcoming deadlines in one place |
| 📎 | **PDF and text upload** | Upload a PDF or `.txt` file, or paste the contract text |
| 🛡️ | **Resilient AI calls** | Retries busy models and falls back to other free models automatically |
| 📴 | **Offline demo mode** | If no AI key is set, a simple rule engine keeps the interface usable |

<!-- Add screenshots here after you take them, for example:
![Home](docs/home.png)
![Analysis](docs/analysis.png)
![Dashboard](docs/dashboard.png)
-->

## 🧰 Tech stack

| Layer | Technology |
|---|---|
| 🎨 Frontend | HTML, CSS and vanilla JavaScript (single page, no framework) |
| ⚙️ Backend | Node.js, Express 5, Multer for uploads |
| 🗄️ Database | Supabase (PostgreSQL) |
| 🤖 AI | Google Gemini API (free tier). Anthropic Claude is also supported |
| 📄 PDF | `pdf-parse` for text extraction |
| ☁️ Hosting | Render |

## 🏗️ How it works

```mermaid
flowchart LR
    A[🌐 Browser] -->|PDF or pasted text| B[⚙️ Express server]
    B --> C[📄 PDF text extraction]
    B -->|prompt + contract| D[🤖 Gemini API]
    D -->|structured JSON| B
    B -->|validated result| A
    B <-->|save and load| E[(🗄️ Supabase PostgreSQL)]
```

1. The user uploads a PDF or pastes the contract text.
2. The server extracts the text and sends it to the AI with a strict JSON prompt.
3. The AI's answer is **validated and cleaned** before it reaches the app, so unexpected output can't break the page.
4. The user reviews the result and saves it to the database.

## 📁 Project structure

```
clausewise/
├── frontend/
│   └── index.html          # UI: home, analyze, compare, dashboard
├── backend/
│   ├── server.js           # Express server and REST API
│   ├── analyzer.js         # AI call, prompt, retries and JSON validation
│   └── db.js               # Supabase client
├── supabase/
│   └── schema.sql          # Tables: contracts, red_flags, obligations
├── .env.example            # Environment variable template
├── logo.svg
└── package.json
```

## ⚙️ Run it locally

**Requirements:** Node.js 20 or newer, a free [Supabase](https://supabase.com) project, and a free [Gemini API key](https://aistudio.google.com/apikey).

**1. Install**
```bash
git clone https://github.com/YOUR-USERNAME/clausewise.git
cd clausewise
npm install
```

**2. Create the database.** In Supabase open **SQL Editor > New query**, paste everything from [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.

**3. Add your keys.** Copy `.env.example` to `.env` and fill it in:

| Variable | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | ✅ | Free key from Google AI Studio |
| `SUPABASE_URL` | ✅ | Project URL. Must end at `.supabase.co` with nothing after it |
| `SUPABASE_SERVICE_KEY` | ✅ | Supabase **secret** key (`sb_secret_...`). Server only |
| `GEMINI_MODEL` | ➖ | Override the default model if it is not found |
| `ANTHROPIC_API_KEY` | ➖ | Optional alternative AI provider |
| `PORT` | ➖ | Defaults to `3000` |

**4. Start**
```bash
npm start
```
Open **http://localhost:3000** 🎉

> 💡 On Windows, if PowerShell blocks `npm`, use `npm.cmd start` or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.

## ☁️ Deploy on Render

1. Push the project to GitHub (never commit `.env`).
2. On [Render](https://render.com) choose **New + > Web Service** and select the repository.
3. Set **Build command** `npm install` and **Start command** `npm start`, with the **Free** instance type.
4. Add `GEMINI_API_KEY`, `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` as environment variables.
5. Click **Create Web Service**.

Free Render services sleep after inactivity, so the first visit can take about a minute.

## 🔌 API

| Method | Route | Description |
|---|---|---|
| `POST` | `/api/analyze` | PDF upload (field `file`) or JSON `{ "text": "..." }`. Returns score, summary, flags and obligations |
| `POST` | `/api/contracts` | Save an analysis |
| `GET` | `/api/contracts` | List saved contracts |
| `DELETE` | `/api/contracts/:id` | Delete a contract and its related rows |

## 🗄️ Database schema

```
contracts (id, name, score, created_at)
   ├── red_flags   (id, contract_id → contracts, sev, title, why)
   └── obligations (id, contract_id → contracts, date, kind, text)
```
Deleting a contract removes its flags and obligations automatically (`ON DELETE CASCADE`).

## 🔒 Security notes

- 🔑 The Supabase secret key lives only in environment variables on the server. Never put it in `frontend/`.
- 🧱 Row Level Security is enabled with no public policies, so the public Supabase key cannot read or write the tables.
- 🧹 AI output is validated and length-limited, and everything shown in the page is HTML-escaped.
- ⚠️ Contract text is sent to the AI provider for analysis. Free tiers may use submitted text to improve their products, so don't upload confidential contracts.

## 🚧 Limitations and roadmap

- [ ] 👤 User accounts and login (Supabase Auth), so each user sees only their own contracts
- [ ] 📧 Email reminders before deadlines
- [ ] 🔍 OCR for scanned PDFs
- [ ] 🔐 Encryption at rest
- [ ] 💬 Ask-a-question chat on a single contract
- [ ] 📑 Downloadable PDF risk report

## ⚖️ Disclaimer

Clausewise is an informational tool and **not legal advice**. AI can miss clauses or misread them. Always read the full contract and consult a qualified lawyer for important decisions.

---

<div align="center">

Built as a Web Technology course project by **YOUR NAME** 🎓

</div>
