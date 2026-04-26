# Legal pages without buying a domain

Use **https** URLs only (App Store / Play require them). You do **not** need a paid domain if you use a free subdomain from a host below.

## Free places that give you a stable `https://…` link

| Platform | Typical URL | Good for |
|----------|-------------|----------|
| **Notion** (Share → Publish to web) | `https://something.notion.site/...` | Privacy + Terms on separate pages; easy edits. |
| **GitHub Pages** | `https://YOURNAME.github.io/REPO/privacy.html` | Full control; keep HTML/Markdown in a public repo. |
| **Google Sites** | `https://sites.google.com/view/your-site/...` | Simple WYSIWYG; fine for policies. |
| **Cloudflare Pages** | `https://your-project.pages.dev` | If you already use Cloudflare; free tier. |

**Notion (fastest):** Create a page → write your policy → **Share** → **Publish to web** → copy the public link → use it as `EXPO_PUBLIC_PRIVACY_POLICY_URL`. Repeat for Terms on a second page → `EXPO_PUBLIC_TERMS_OF_SERVICE_URL`.

**GitHub Pages:** Create a public repo → add `privacy.html` (or `docs/index.html` with GitHub Pages from `/docs`) → enable Pages in repo **Settings** → **Pages** → copy the `https://….github.io/…` URL.

Replace bracketed placeholders below before publishing. This is **not legal advice**; have a qualified professional review anything you ship, especially for health-adjacent apps.

---

## Privacy policy (template)

**Suggested page title:** Privacy Policy — HRT Calendar  
**Replace:** `[APP_NAME]`, `[OPERATOR]`, `[CONTACT_EMAIL]`, `[LAST_UPDATED]`.

---

### 1. Who we are

**[OPERATOR]** (“we”, “us”) provides **[APP_NAME]** (the “App”).  
Contact: **[CONTACT_EMAIL]**  
Last updated: **[LAST_UPDATED]**

### 2. What the App does

The App helps you **organize medication schedules, reminders, notes, and related calendar information on your device**. Features may include optional **sign-in** and **cloud sync** for backup across devices, as described in the App.

### 3. Data we process

- **On your device:** Schedules, logs, preferences, and similar content you enter may be stored **locally** on your phone or tablet.  
- **If you create an account or use cloud features:** We may process **account identifiers** (e.g. email), **authentication data**, and **content you choose to sync** on servers we operate, to provide sync, backup, and support.  
- **Health-related information:** Information you enter may be sensitive. We treat it as **confidential** and use it only to run the App and related services you request.

We **do not sell your personal information**.

### 4. Legal bases (if EEA / UK applies)

Where GDPR-style rules apply, we rely on **contract** (to provide the App), **legitimate interests** (security, improvement, support), and where required **consent** (e.g. optional analytics or marketing, if you add them later).

### 5. Retention and deletion

We keep information **as long as your account exists** or as needed to provide the App. You may **delete data in the App** and, where offered, **delete your account**; we will delete or anonymize server copies within a reasonable time unless law requires retention.

### 6. Security

We use **industry-standard measures** (encryption in transit, access controls) appropriate to the service. No method is 100% secure.

### 7. Children

The App is **not intended for children under 13** (or the age required in your region). Do not use the App if you are under that age.

### 8. International transfers

If servers are located outside your country, we take steps consistent with applicable law to protect your information.

### 9. Your rights

Depending on where you live, you may have rights to **access, correct, delete, export, or restrict** processing of your personal data, and to **object** or **withdraw consent**. Contact **[CONTACT_EMAIL]** to exercise these rights.

### 10. Changes

We may update this policy. We will post the new version at this URL and, where appropriate, notify you in the App or by email.

### 11. Contact

Questions: **[CONTACT_EMAIL]**

---

## Terms of use (template)

**Suggested page title:** Terms of Use — HRT Calendar  
**Replace:** `[APP_NAME]`, `[OPERATOR]`, `[CONTACT_EMAIL]`, `[LAST_UPDATED]`, `[JURISDICTION]` (e.g. “the State of California, USA”).

---

### 1. Agreement

By downloading or using **[APP_NAME]**, you agree to these Terms. If you disagree, do not use the App.

### 2. Not medical advice

The App is a **planning and record-keeping tool only**. It **does not** diagnose, treat, or replace professional medical care. **Always follow your clinician’s advice.** **[OPERATOR]** is not liable for medical decisions you make using the App.

### 3. Eligibility

You must be **old enough to form a binding contract** in your region and not barred from using the services under applicable law.

### 4. Accounts and security

You are responsible for **your account credentials** and for activity under your account. Notify **[CONTACT_EMAIL]** if you suspect unauthorized access.

### 5. Acceptable use

You will not misuse the App (e.g. no unlawful content, no attempt to break security or overload systems, no reverse engineering except as allowed by law).

### 6. Subscription / fees

*(If you have no paid features, say:)*  
The App may be offered **free of charge** or with optional paid features as described in the App Store listing. *(If you add payments later, describe billing, renewal, and cancellation here.)*

### 7. Intellectual property

The App, branding, and content we provide are owned by **[OPERATOR]** or its licensors. You receive a **limited, revocable license** to use the App for personal, non-commercial purposes.

### 8. Third-party services

The App may link to or integrate third parties (e.g. sign-in providers). Their terms and privacy policies apply to those services.

### 9. Disclaimer of warranties

The App is provided **“as is”** to the fullest extent permitted by law. We disclaim implied warranties of merchantability, fitness for a particular purpose, and non-infringement where allowed.

### 10. Limitation of liability

To the maximum extent permitted by law, **[OPERATOR]** is not liable for **indirect, incidental, special, consequential, or punitive damages**, or for loss of profits, data, or goodwill. Our total liability for claims relating to the App is **limited to the greater of (a) amounts you paid us in the twelve months before the claim or (b) USD $50**, unless mandatory law says otherwise.

### 11. Indemnity

You agree to **defend and indemnify** **[OPERATOR]** against claims arising from your misuse of the App or violation of these Terms, to the extent permitted by law.

### 12. Termination

We may suspend or terminate access for breach of these Terms or for operational reasons. You may stop using the App at any time.

### 13. Governing law

These Terms are governed by the laws of **[JURISDICTION]**, without regard to conflict-of-law rules, except where consumer protection laws require otherwise.

### 14. Changes

We may update these Terms. Continued use after changes means you accept the updated Terms where allowed by law.

### 15. Contact

**[CONTACT_EMAIL]**

---

## Where to put the URLs in this project

1. Publish the two pages (Notion, GitHub Pages, etc.) and copy each **https** URL.  
2. In **`MyCalendarApp/.env`** (or **EAS Secrets** for production builds):

```bash
EXPO_PUBLIC_PRIVACY_POLICY_URL=https://…
EXPO_PUBLIC_TERMS_OF_SERVICE_URL=https://…
```

3. Paste the **same** Privacy Policy URL into **App Store Connect** → your app → **App Information** → **Privacy Policy URL** (and complete **App Privacy**).  
4. Rebuild the app so `EXPO_PUBLIC_*` values are embedded.

Optional:

```bash
EXPO_PUBLIC_SUPPORT_URL=https://…        # one “help / contact” page
EXPO_PUBLIC_APP_STORE_URL=https://apps.apple.com/app/id…
EXPO_PUBLIC_SUPPORT_EMAIL=you@yourmail.com
```
