# Legal and store drafts (ROOM 12 app)

Drafted 2026-11-29. I am an AI drafting assistant, NOT a lawyer. Every legal point below needs human review before use. Nothing here is final, none of it is wired into the app (app/data/copy.json and native/src/data/copy.json are untouched). Store-questionnaire answers are UNVERIFIED against the live forms. Policy facts come from RESEARCH_POLICY_VERIFIED.md.

How the app really behaves today (basis for every statement below): no accounts, no analytics, no ads, no backend, no payments (monetization flag off). Progress, likes, My List and settings are saved on the device only. Web PWA also caches app files (not videos) in the browser. Videos and .vtt captions are fetched from a host not yet chosen. Content: the fictional series ROOM 12; images, video and voices are AI-generated; script and music authorship are not yet confirmed.

---

## 1. Terms of Use (draft)

**ROOM 12 Terms of Use**. Effective date: [OWNER: effective date]. Provider: [OWNER: legal entity name], [OWNER: country] ("we").

1. **What this is.** This app plays a fictional series, ROOM 12, made by us. You can watch it on your phone or in your browser.
2. **Free for now.** The app is free to use today. We may add paid features, change what is free, or stop offering the app, at any time. We do not promise it will stay free. If we add a charge, we will tell you clearly in the app before you are asked to pay, and nothing is charged without your separate agreement. [OWNER: decide whether to promise that already-free episodes stay free (grandfathering); do not include unless you mean it.]
3. **Fiction and AI.** ROOM 12 is fiction. Its pictures, video and voices are generated with AI tools. [OWNER: confirm who wrote the script and music, then state it here, e.g. "written by ..." or "also AI-assisted".] Any resemblance to a real person, living or dead, is unintended. We do not use real people's faces or voices. If you think a character looks like you or someone you know, contact us (section 10).
4. **Using the app.** Use it for personal, non-commercial viewing. Do not: copy, download, re-upload or resell the episodes from the app; try to break, overload or reverse-engineer the app or its video host; use the app to break the law; or remove labels such as the "AI-generated" label. Sharing a link to the app is fine.
5. **Our rights.** The series, artwork, captions and app are ours or used with permission. [OWNER: confirm; AI-output copyright status is uncertain in many countries and the licences of the tools used do not settle it. Lawyer to advise.] We give you a limited, personal, non-exclusive right to watch. All other rights are reserved. The app does not let you upload anything.
6. **Age.** The series is a thriller for [OWNER: age rating, see section 3] and above. [OWNER/lawyer: minimum age and any parental-consent wording for your country.]
7. **No warranty.** The app and episodes are provided "as is" and "as available". We do not promise it will always work, be error-free or be available. [LAWYER: some countries do not allow excluding certain warranties or liability; add the required consumer-rights wording and a liability limit suited to [OWNER: country].]
8. **Changes.** We may update these Terms. The effective date above will change, and for material changes we will show a notice in the app. Continuing to use the app after that means you accept the update. [LAWYER: confirm this is enough in your country.]
9. **Takedown and complaints.** To report content (rights, likeness, safety) write to [OWNER: takedown address]. See also the in-app Report option (section 3.8).
10. **Contact.** [OWNER: contact email]. [OWNER: postal address if the law or the stores require one.]
11. **Governing law.** [OWNER: governing law and where disputes go; lawyer to decide.]

---

## 2. Privacy Policy (draft)

**ROOM 12 Privacy Policy**. Effective date: [OWNER: effective date]. Controller: [OWNER: legal entity name], [OWNER: country], [OWNER: contact email]. [LAWYER: confirm whether a representative or data-protection contact is required for the countries you launch in.]

**Short version.** The app itself does not collect your personal data and sends nothing about you to us. There are no accounts, no analytics, no ads and no third-party tracking.

**What stays on your device.** Your watch progress, last episode, likes, My List and settings (for example captions on/off) are saved in your device's app storage, or your browser's local storage on the web. We cannot see them. On the web version, the app also keeps a copy of its own files (not the videos) in your browser cache so it can open offline.

**What the app does not collect.** Name, email, phone, location, contacts, photos, device advertising ID, payment details, usage analytics, crash reports. [OWNER: re-check this list against the final build and any SDK added (Expo modules, crash tools) before publishing; a single added SDK can make it false.]

**What the video host sees.** To play an episode, your device requests the video and caption files from a server run by [OWNER: video host name and country]. Like any server, it receives your IP address and ordinary request details (time, file requested, device/browser type) and may keep logs for [OWNER: depends on host: log retention period and whether the host shares or processes them]. We do not use this to identify you. [OWNER: depends on host. Read the host's terms and data-processing terms; the host may count as a processor or independent controller.] The web version is also served from [OWNER: web host], which sees the same kind of data.

**Legal basis.** [LAWYER: if GDPR/UK GDPR or similar applies, state the basis (likely legitimate interest for delivering the files and basic security) and retention.]

**Children.** The app is not directed at children under [OWNER: age, depends on rating and country, e.g. 13 or 16; lawyer to set]. Because we collect nothing, we hold no children's data; the video host's logs are the only exception. If you believe a child's data reached us, contact us.

**Your choices and deletion.** There is nothing on our side to delete because we hold no account data. To remove what the app stores on your device: use Reset/Clear data in the app if offered, or clear the app's data in system settings (Android: Settings > Apps > ROOM 12 > Storage > Clear data; iOS: delete the app; web: clear site data). To ask about host logs, write to [OWNER: contact email].

**If this changes.** We plan to possibly add accounts, progress sync, analytics or payments later. Before any of those is switched on, we will update this policy, show a notice in the app, and (where the law or store rules require it) ask for consent first. Until then the statements above are true.

**Changes and contact.** The effective date shows the last update. Contact: [OWNER: contact email].

---

## 3. Store listing drafts

### 3.1 Basics
- **Name (30 max):** ROOM 12 (Apple and Google both limit names to 30 characters; UNVERIFIED limits, check live). [OWNER: check name is free to use and not a trademark conflict.]
- **Subtitle (Apple, 30 max):** `Vertical AI thriller series` (27 chars)
- **Short description (Google, 80 max):** `Watch ROOM 12, a free vertical AI-made thriller series.` (54 chars)
- **Promotional text (Apple, 170 max):** `Episode 1 is ready. One phone call, eight years ago. Tonight she hears who answered. Watch free, no sign-up. An AI-generated fictional series.` (about 142 chars)
- **Description:**
  > ROOM 12 is a short vertical thriller series made for your phone. Eight years ago she made one call. Tonight she hears who answered.
  >
  > - Watch free for now. No account, no sign-up.
  > - Short vertical episodes, about 1-2 minutes each.
  > - Captions you can turn on or off.
  > - Your progress, likes and My List stay on your device.
  >
  > ROOM 12 is fiction. Its images, video and voices are generated with AI. Characters are not real people. [OWNER: add script/music credit once confirmed.]
  >
  > We may add paid features in future; we will tell you clearly before you are ever asked to pay.
- **Keywords (Apple, 100 max, comma-separated, no spaces):** `thriller,drama,short,series,vertical,episodes,mystery,suspense,AI,micro,mini,watch` (82 chars; do not repeat the app name; UNVERIFIED rules).
- **Category:** Primary Entertainment (both stores). [OWNER: confirm.] Apple has no "free for now" field; the price is Free.
- **Support URL / privacy policy URL / marketing URL:** [OWNER: URLs; the policy must be reachable at a public URL, and in the app].
- **Pitfall:** "AI" in keywords and description is honest; do not imply real actors, celebrity names or other apps' names.

### 3.2 Age-rating questionnaires (UNVERIFIED against the live forms; answer from the finished episodes, not from this draft)
Answer each as the content really is. Known facts: fictional thriller, no user-generated content, no chat, no web browsing, no purchases (today), no gambling, no location, no ads.
| Topic | Proposed answer | Note |
|---|---|---|
| Violence (cartoon / realistic) | [OWNER: depends on episodes] | Thriller; realistic AI visuals; judge honestly |
| Horror / fear themes | [OWNER: likely "infrequent/mild" or higher] | Drives tier |
| Sexual content, nudity | None (confirm per episode) | |
| Profanity | [OWNER: check scripts/captions] | |
| Drugs, alcohol, tobacco | [OWNER: check] | |
| Gambling / contests | None | |
| In-app purchases | None today | Re-answer when payments arrive |
| User-generated content, chat, social | None | Report link is not UGC |
| Unrestricted web access | None | Confirm no in-app browser |
| Location sharing | None | |
| Result | [OWNER: age rating] | Expect roughly 12+/13+ to 16+; only the forms decide |
Apple: tiers 4+/9+/13+/16+/18+ (verified). Google: IARC-style questionnaire (IARC not confirmed on the page read). Wrong answers can cause removal.

### 3.3 Apple privacy label ("App Privacy")
- Proposed answer: **Data Not Collected**, because the app has no accounts or analytics and on-device-only data is not "collected" (Apple page, verified in RESEARCH_POLICY_VERIFIED.md).
- **Dependency on the host:** this is only true if the video host and any SDK in the build do not receive data that Apple counts as collected. A host that only serves files and keeps standard server logs is a grey area (IP addresses). Apple's rule is about the developer and third-party partners collecting data from the app. [OWNER/lawyer: decide after choosing the host; if the host logs identifiable data for its own purposes, or a host SDK/analytics runs, declare "Identifiers/Usage data, not linked to identity, not used for tracking" instead.] Do not tick "Data Not Collected" until the host terms are read.
- Tracking: No. Privacy policy URL required: section 2.

### 3.4 Google Play Data safety
- Does the app collect or share user data? Proposed: **No**, if data is only processed on the device (Google page: locally processed and not sent off device need not be disclosed).
- The same host dependency applies: if the host's logs are treated as data the app transmits (IP address), the form may require declaring "Device or other IDs"/"App activity" as collected for app functionality/security, not shared, encrypted in transit. [OWNER: decide after host choice; UNVERIFIED how Google treats plain file-host IP logs.]
- Encryption in transit: Yes (HTTPS only; confirm the host serves HTTPS). Data deletion request: not applicable (no account data). Privacy policy link required even for "no data" apps (verified).
- Target API 36 requirement applies (verified); check native/app.json.
- Also complete: content rating questionnaire, ads declaration (No ads), app access (no login needed), AI-generated content declaration if the form asks (UNVERIFIED).

### 3.5 Screenshots to capture (9:16 phone; also a tablet size if required [UNVERIFIED])
1. Home with series title, tagline and "AI-generated fictional series" label visible.
2. Player mid-episode, captions on.
3. Episode list with Free / Soon statuses.
4. My List / likes.
5. Settings (captions, reset data).
6. Terms and Privacy pages (shows policy is reachable in-app).
7. Report content dialog (once built).
Use only final artwork, no real people, no store trademarks, no "TEST ONLY"/placeholder banners; episodes must be the real ones first (bundle gate is RED while placeholders remain).

### 3.6 Review notes for App Review / Play reviewers
> ROOM 12 is a free player for a fictional series made by us. Its images, video and voices are AI-generated and labelled as such in the app and the listing. The app does not generate content for users, has no user-generated content, no accounts, no login, no analytics, no ads and no purchases. Watch progress, likes and settings are stored on the device only. Videos are streamed over HTTPS from [OWNER: host]. No demo account is needed.
> Test steps: 1. Open the app; Home shows the series and the AI label. 2. Tap "Watch episode 1"; tap the screen for sound. 3. Toggle captions in the player or Settings. 4. Let the episode end; the next one starts or a clear message appears. 5. Open Terms/Privacy from Settings. 6. Use Report on any episode to see the report flow. 7. Reset data in Settings returns the app to first launch.
> Contact for questions: [OWNER: contact email].
Apple risk to prepare for: guideline 4.2 (minimum functionality, verified as the main rejection risk). Mention native player, offline-ready progress, captions, My List. Guideline 1.2 probably does not apply (no UGC), but the report link and published contact are cheap insurance (my reading).

### 3.7 Mock sign-in must stay hidden
Native mock sign-in must not be reachable in review builds (accountsEnabled() is off). Never mention accounts in the listing.

### 3.8 In-app "Report content" mechanism (requirement for a later engineering task, not code)
Why: Google's AI-generated content policy asks for in-app user reporting or flagging (verified); Apple 1.2 asks for a report mechanism and published contact if it applies (verified, probably not applicable).
Simplest compliant design:
- A "Report a problem with this episode" item on the player menu and in Settings, reachable in at most two taps, on iOS, Android and web.
- Opens a small form: reason (pick one: harmful or offensive; looks like a real person; copyright or rights; other), optional free-text, episode number auto-filled, optional reply email field clearly marked optional.
- Delivery with no backend and no new service: open the user's mail app with a pre-filled message to [OWNER: takedown address] (mailto), so the app itself sends nothing. This keeps the "no data collected" statements true. If no mail app exists, show the address to copy.
- Show the promised response window text [OWNER: how fast you will really respond, e.g. "within N days"] and do not state one you cannot meet.
- Tests: reachable from the player, no network call from the app, works offline, accessible (labels, focus, screen reader).
- Revisit when a backend exists (store reports, rate-limit, acknowledgement).

---

## 4. Disclosures checklist for clip posts (TikTok, Instagram, YouTube)

For every post of an episode clip:
- [ ] Turn on the platform's AI-content label/toggle (all three).
- [ ] Keep the burned-in "AI-generated" label visible in the clip.
- [ ] Caption/description says: fictional AI-generated series, no real people; link to the app.
- [ ] No claim, caption or hashtag suggesting the events or people are real; no real person's name, face or voice; no copyrighted music or characters.
- [ ] Never remove a platform or tool watermark.
- [ ] Do not post "TEST ONLY"-labelled builds or free-tier/watermarked test clips.
- [ ] Brand account bio states it is an AI-generated fictional series.

Platform status:
- **YouTube: VERIFIED** (support.google.com/youtube/answer/14328491, per RESEARCH_POLICY_VERIFIED.md). Disclose realistic content showing a scene that did not occur; realistic AI actors in a drama count, so disclose. Disclosure alone does not limit reach or monetisation; repeated non-disclosure risks removal or Partner Program suspension.
- **TikTok: UNVERIFIED.** Official page returned an error earlier. Owner reads https://support.tiktok.com/en/using-tiktok/creating-videos/ai-generated-content before posting. A secondary summary says realistic AI media must be labelled and C2PA auto-labels may apply.
- **Instagram/Meta: UNVERIFIED.** Official page not read. Owner finds and reads Meta's current AI-label help page; a secondary summary mentions a "Label as made with AI" toggle and possible account-level "AI-generated" tags. Check whether the brand account counts.
Re-read each page on the day of the first post; rules change.

---

## 5. Owner placeholders

| Placeholder | Where used | Notes |
|---|---|---|
| Legal entity name | Terms, Privacy | Seller/controller; undecided (ADR-009) |
| Country | Terms, Privacy | Drives law, store tax/seller forms |
| Contact email | Terms, Privacy, review notes | Real mailbox, monitored |
| Postal address (if required) | Terms | Law/store dependent |
| Takedown address | Terms, report flow | Can equal contact email |
| Response time promise | Report flow | Only what you can meet |
| Video host (name, country) | Privacy, review notes, labels | Not chosen; read terms and log retention |
| Host log retention and processor terms | Privacy | Depends on host |
| Web host | Privacy | May equal video host |
| Effective date | Terms, Privacy | Set on publish |
| Age rating and minimum age | Terms, Privacy, stores | After final episodes and questionnaires |
| Script and music authorship | Terms, description | Per app's own disclosure, unconfirmed |
| Free-forever / grandfathering decision | Terms 2 | Default: no promise |
| Governing law and disputes | Terms | Lawyer |
| Legal basis and retention wording | Privacy | Lawyer |
| App name availability/trademark | Listing | Owner check |
| Support, privacy-policy, marketing URLs | Listing | Must be public |
| Questionnaire answers (violence, horror, profanity, etc.) | Listing 3.2 | From final content |
| Privacy-label / Data-safety final answers | Listing 3.3-3.4 | After host decision |
| TikTok and Meta label rules | Section 4 | Owner reads |
