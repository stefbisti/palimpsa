# Palimpsa should sell the domain, not storage

Market research for Palimpsa. Research date: 2026-12-21. All prices were checked on 2026-12-21 unless a row says otherwise. Product plan referred to: `docs/brainstorm/2026-12-20-palimpsa-brainstorm.md`.

## Summary

- **Open notes have a large audience that does not pay.** Dontpad, the closest match, gets about 0.7–1.1M visits a month, 65% from Brazil and 24% from India. Rentry (about 12M) and Pastebin (about 10M) are bigger, but flat or falling, and earn little ([Semrush Dontpad](https://semrush.com/website/dontpad.com/overview), [Semrush Rentry](https://www.semrush.com/website/rentry.co/overview/), [Semrush Pastebin](https://www.semrush.com/website/pastebin.com/overview/)). Judgement: open notes are how people find Palimpsa, not where the money comes from.
- **No evidence shows people want open notes and publishing in one product.** Notion, HackMD and Write.as added publishing to an editor that already had users ([TechCrunch](https://techcrunch.com/2024/06/25/notion-sites/), [HackMD](https://hackmd.io:443/blog/2019/06/03/publish-permalinks-to-profile)). Standard Notes is closing its Listed blogs on 2026-12-31 because they were "virtually unused" ([Listed](https://listed.to/@Listed/76799/an-update-about-listed)). The combination is a bet, not a proven demand.
- **The custom domain is what peers charge for.** Almost every simple blog host puts it behind payment, at about $4–6 a month or $40–60 a year: Bear Blog $6/$49, Hashnode $5/$50, Pika $6/$60, Typlog $4/$40 ([Bear](https://docs.bearblog.dev/pricing/), [Hashnode](https://hashnode.com/pro.md), [Pika](https://pika.page/), [Typlog](https://typlog.com/pricing)). Notion charges $8–10 a month for the domain alone, on top of a paid seat ([Notion help](https://www.notion.com/help/notion-sites-availability-and-pricing)). Keep the custom domain in the paid plan from launch.
- **Suggested price: €5 a month or €50 a year, VAT included** (range €4–6 and €40–60). Judgement, based on the peer prices above and on fees: below €4 a month, merchant-of-record fees take more than 12% of each payment.
- **The 10 MB free tier is 10 times smaller than any peer.** Anytype gives 100 MB, Mataroa 100 MB of images, Notion 512 MB, Neocities 1 GB ([Anytype](https://anytype.io/pricing), [Mataroa](https://mataroa.blog/), [Notion help](https://www.notion.com/help/images-files-and-media), [Neocities](https://neocities.org/supporter)). Hetzner storage costs about €6.47 per TB a month ([Hetzner](https://www.hetzner.com/storage/object-storage/)). Judgement: give 100 MB free and at least 10 GB paid. The cost is negligible.
- **The biggest risk is a domain-wide block caused by abuse.** Notion's domain was taken offline for hours over phishing complaints in 2021, Glitch-hosted phishing grew 3.3 times in early 2025, and one bad subdomain got Immich's whole domain flagged ([TechCrunch](https://techcrunch.com/2021/02/15/notions-hours-long-outage-was-caused-by-phishing-complaints), [Netskope](https://threatlabs.netskope.com/blog/2025/06/glitch-hosted-phishing-uses-telegram-fake-captchas-to-target-navy-federal-credit-union-customers), [Immich](https://immich.app/blog/google-flags-immich-as-dangerous)). Judgement: put personal spaces, and ideally open notes, on a second domain listed on the Public Suffix List. Keep `palimpsa.app` for accounts and billing.
- **A 60-day expiry is normal, but notes that vanish are the main complaint.** Riseup's old default was 30 days and CryptPad uses 3 months ([Riseup](https://help.riseup.net/hi/about-us/newsletter/2016/02), [CryptPad](https://blog.cryptpad.org/2017/05/17/You-gotta-log-in/)). Riseup still gets requests from people whose pads expired ([Riseup 2022](https://help.riseup.net/en/about-us/newsletter/2022/09)). Judgement: keep 60 days, show it on every note, and count only real visits.
- **The EU Digital Services Act (DSA) waives most platform duties for micro companies, but not the core ones.** Notice-and-action, statements of reasons, contact points and reporting threats to life still apply, and terrorist content must come down within one hour of an order ([DSA](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32022R2065), [EC TCO](https://home-affairs.ec.europa.eu/policies/internal-security/counter-terrorism-and-radicalisation/prevention-radicalisation/terrorist-content-online_en)). Add the Report link to open notes, not only to spaces.
- **Use a merchant of record (MoR) for payments.** Stripe Managed Payments costs about 5.7% + €0.25 on EEA cards, including Billing. That is cheaper than Paddle's 5% + 50¢ below about €10 ([Stripe](https://support.stripe.com/questions/managed-payments-pricing), [Paddle](https://www.paddle.com/pricing)). Lemon Squeezy takes no new sellers and shuts down on 2027-03-31 ([Lemon Squeezy](https://www.lemonsqueezy.com/pricing)). Selling direct means UK VAT from the first UK sale and EU OSS filing above €10,000 ([GOV.UK](https://www.gov.uk/guidance/the-vat-rules-if-you-supply-digital-services-to-private-consumers), [Irish Revenue](https://www.revenue.ie/en/vat/vat-on-services/electronic-services/vat-and-electronically-supplied-services/index.aspx)).
- **Running costs are tiny.** A server is €5.49–15 a month, object storage €6.49, and email $0.10–€0.25 per 1,000 ([Hetzner Cloud](https://www.hetzner.com/cloud/), [AWS SES](https://aws.amazon.com/ses/pricing/), [Scaleway TEM](https://scaleway.com/en/transactional-email-tem)). Judgement: the real costs are abuse handling and compliance time. "Pay for what costs money" works as a message, but the price should follow peers, not costs.

## How to read this report

Facts carry a source link. Judgement is labelled "Judgement" or sits in a subsection called "Judgement". Traffic figures are Semrush estimates for September–November 2026. Third-party estimators often disagree by 2 times or more, so read them as orders of magnitude ([Semrush Dontpad](https://semrush.com/website/dontpad.com/overview)). Evidence on use cases, complaints and upgrade triggers is thin. No survey or conversion data exists for any of the open-note tools. Where evidence is thin, the report says so.

## Open notes draw millions of visits but almost no revenue

### Facts: size of open-note tools

| Tool | What it is | Visits/month, Nov 2026 (Semrush estimate) | Trend Sep–Nov | Top countries | Source |
|---|---|---|---|---|---|
| Rentry.co | Markdown paste, custom URLs, optional edit codes | 12.3M | Flat | US 35%, Indonesia 9% | [Semrush](https://www.semrush.com/website/rentry.co/overview/) |
| Pastebin.com | Paste site | 9.75M | Down 3 months in a row | US 36%, Brazil 10% | [Semrush](https://www.semrush.com/website/pastebin.com/overview/) |
| aNotepad.com | Online notepad | 6.61M | Falling | Vietnam 26%, US 16%, Brazil 15% | [Semrush](https://www.semrush.com/website/anotepad.com/overview/) |
| HackMD.io | Collaborative Markdown | 2.03M | Down 19% Oct→Nov | US 28%, Taiwan 21% | [Semrush](https://www.semrush.com/website/hackmd.io/overview/) |
| ProtectedText.com | Password-per-URL notepad | 1.23M | Falling | US 37%, India 14%, Brazil 12% | [Semrush](https://www.semrush.com/website/protectedtext.com/overview/) |
| Dontpad.com | Type any URL and edit, no login | 718K (Sep: 1.11M) | Volatile | Brazil 65%, India 24% | [Semrush](https://semrush.com/website/dontpad.com/overview) |
| Notepad.pw | Online notepad | 510K | Rising | US 60% | [Semrush](https://www.semrush.com/website/notepad.pw/overview/) |

Rentry says it gets about 25,000 new posts and 500,000 visits a day ([Rentry](https://rentry.co/what)). HackMD claims about 1 million users and 30,000 teams on an undated page ([HackMD About](https://hackmd.io/about)). No public user counts exist for Dontpad, Pastebin or aNotepad.

Dontpad visitors stay about 7.6 minutes, view 3.6 pages and bounce 36% of the time ([Semrush](https://semrush.com/website/dontpad.com/overview)). That fits repeat working sessions more than one-off reads. New clones keep launching with the same idea: Collaborative Notepad, Mistshare, NoteXO ([Product Hunt](https://www.producthunt.com/p/collaborative-notepad/collaborative-notepad-2), [HN](https://news.ycombinator.com/item?id=48680900), [Product Hunt](https://www.producthunt.com/products/notexo-type-a-url-get-a-notepad)).

### Facts: who uses them

Direct evidence on use is thin. Dontpad has been used as a "minimal and disposable browser notepad" and even as a makeshift database ([HN 2013](https://news.ycombinator.com/item?id=5136067), [HN 2021](https://news.ycombinator.com/item?id=26965179)). Wikimedia, IETF, Mozilla and Open Knowledge ran public Etherpads for meetings and working groups ([Wikimedia](https://phabricator.wikimedia.org/T415237), [IETF](https://mailarchive.ietf.org/arch/msg/wgchairs/2rg9IdPKtDinVWYOvoo8X8PrE_k/), [Mozilla](https://discourse.mozilla.org/t/mozilla-etherpad-is-getting-decomissioned/135378), [OKFN](https://discuss.okfn.org/t/shutting-down-pad-okfn-org/4893)). When Wikimedia planned to purge its pads in 2026, volunteers backed up "thousands" of them ([Wikimedia](https://phabricator.wikimedia.org/T415237)). People treat "temporary" pads as records.

### Facts: what users complain about

Public complaint data is sparse; Dontpad has almost no footprint on Reddit or Hacker News. The documented pain points are:

| Complaint | Evidence | Source |
|---|---|---|
| Expiry deletes notes people wanted | Riseup "sometimes" gets requests to restore expired pads | [Riseup 2022](https://help.riseup.net/en/about-us/newsletter/2022/09) |
| Purges anger communities | Wikimedia users pushed for longer notice and archives | [Wikimedia](https://phabricator.wikimedia.org/T415237) |
| A lost URL or password means lost notes | ProtectedText cannot recover them; Trustpilot about 2.7/5 | [Trustpilot](https://www.trustpilot.com/review/protectedtext.com) |
| Guessable URLs get vandalised | An open-note project warns simple titles lead to notes "edited by anyone who stumbles upon them" | [publicnote.com](https://github.com/routman/publicnote.com) |
| Hosted clones vanish | A Dontpad clone died when Heroku's free tier ended | [GitHub](https://www.github.com/huynhsamha/dontpad) |

New entrants list these wishes: optional passwords, expiry choices, Markdown, offline use, live user counts, unguessable URLs ([FOSS Hack](https://fossunited.org/hack/fosshack26/p/5oglktnl70), [HN Mistshare](https://news.ycombinator.com/item?id=48680900)).

### Facts: how open-note tools make money

Mostly they don't. Rentry calls itself "fast, simple and free" ([Rentry](https://rentry.co/what)); one research note reports paid memberships and donations on the same page, so whether Rentry has a paid tier is **unverified**. ProtectedText is free with no ads ([ProtectedText](https://www.protectedtext.com)). Dontpad shows ads and links to a "Your Subscription" page with no visible price ([Dontpad](https://dontpad.com)). Pastebin PRO is "currently sold out" with no price shown ([Pastebin](https://pastebin.com/pro)).

### Judgement

The audience is real and loyal, but it is concentrated in low-income markets (Brazil, India, Vietnam) and expects everything free. Palimpsa is English-only, so its closest open-note audience is the US-heavy Rentry, Pastebin and Notepad.pw crowd, not Dontpad's. Open notes should be judged by how many people they send to personal spaces, not by revenue.

## Simple publishing pays, but at about $5 a month

### Facts: size

| Product | Size signal | Source |
|---|---|---|
| Ghost | ARR $11,094,112; 29,915 customers; net churn 3.36% (live dashboard, fetched 2026-12-21) | [Ghost About](https://ghost.org/about/) |
| Substack | 5M paid subscriptions (March 2025); 35M active free and paid (Sept 2025) | [Tubefilter](https://www.tubefilter.com/2025/03/12/substack-five-million-paid-subscribers-journalist-reporter-newsletter/), [Search Engine Land](https://searchengineland.com/guide/substack-users) |
| Notion | 100M users (date of post not verified) | [Notion blog](https://www.notion.com/ko/blog/100-million-of-you) |
| Bear Blog | About 5,500 blogs (May 2022); founder says it pays "a decent quality of life" (Dec 2025) | [Herman](https://herman.bearblog.dev/running-a-blogging-platform/), [Herman 2025](https://herman.bearblog.dev/grow-slowly-stay-small/) |
| Carrd | Over $1M ARR, 2.5M sites, 1.6M users (older AMA); about $2M ARR later | [Indie Hackers AMA](https://www.indiehackers.com/post/hi-im-aj-maker-of-carrd-and-after-2-5m-sites-1m-arr-and-a-funding-round-probably-time-for-an-ama-1b7fcf52fe), [Indie Hackers](https://www.indiehackers.com/post/dbeoP4bDlEL3zzsivdgj) |
| Buttondown | 2025 revenue up 61%, authors up 45% (no absolute figures) | [Buttondown](https://marketing.buttondown.com/blog/2025) |

Ghost earns about $371 per customer a year (my arithmetic from the figures above), but it serves professional publishers. Personal blog hosts sit at $5 a month or $9–50 a year (see the price tables below).

### Facts: what publishing users complain about

| Tool | Complaint | Source |
|---|---|---|
| Notion as a website | Slow; Notion's own engineers acknowledge it | [Notion blog](https://www.notion.com/blog/faster-page-load-navigation) |
| Notion as a website | Long URLs with random IDs, weak SEO (vendor claim) | [Super.so](https://super.so/blog/is-notion-good-for-seo), [Indie Hackers](https://www.indiehackers.com/post/should-i-make-a-website-on-notion-c2862587d1) |
| Notion as a website | A paid wrapper market (Super, Bullet) exists to fix speed and SEO | [Bullet](https://bullet.so/blog/how-to-make-notion-website-faster/), [Super](https://super.so/blog/why-is-notion-slow-and-fixes) |
| Substack | The 10% cut; network politics; audience lock-in | [Ghost forum](https://forum.ghost.org/t/considering-leaving-substack/37677), [Multidots](https://www.multidots.com/blog/why-are-people-leaving-substack/), [Blog Herald](https://blogherald.com/content-digital-publishing/n-publishers-are-leaving-substack-for-ghost-and-the-reasons-reveal-something-uncomfortable-about-what-owning-your-audience-actually-means/) |
| Ghost | Price increases; Starter lost paid memberships in 2025 | [Ghost forum](https://forum.ghost.org/t/updated-ghost-pro-pricing-july-2025-15-mo-starter-29-mo-publisher-199-mo-business/59090) |
| Obsidian Publish | Too expensive for some; free alternatives need setup | [Obsidian forum](https://forum.obsidian.md/t/is-obsidian-publish-worth-the-purchase/80072), [Unmarkdown](https://unmarkdown.com/blog/obsidian-publish-alternatives) |

Much of the anti-Notion material comes from vendors who sell Notion wrappers, so it is biased. Notion added custom domains and SEO fields in June 2024, so older complaints are partly out of date ([TechCrunch](https://techcrunch.com/2024/06/25/notion-sites/)). Minimal blogging keeps drawing attention: Bear Blog's 2020 launch got 685 points on Hacker News ([HN](https://news.ycombinator.com/item?id=23312339)).

### Facts: is there demand for both in one product?

Evidence is thin and indirect. Notion Sites grew out of Notion's "make page public" feature ([TechCrunch](https://techcrunch.com/2024/06/25/notion-sites/)). HackMD added public profiles in 2019 and a Community feed in July 2026 ([HackMD 2019](https://hackmd.io:443/blog/2019/06/03/publish-permalinks-to-profile), [HackMD 2026](https://hackmd.io/blog/2026/07/08/community-announcement-2026)). Write.as lets you post without signing up and also offers blogs ([Write.as](https://people.kernel.org/oauth/write.as)). No source shows that the combination drove growth. No product found pairs a Dontpad-style anonymous pad with a personal publishing space as its core idea.

Two counter-signals: Standard Notes is retiring Listed, its built-in blog, on 2026-12-31 because it was "virtually unused" ([Listed](https://listed.to/@Listed/76799/an-update-about-listed)). Mem is closing on 2027-01-15 ([Mem](https://get.mem.ai/pricing)).

### Judgement

The demand for each half is proven. The demand for both together is not. Listed shows a notes app can bolt on publishing and nobody uses it. The precedents that worked (Notion, HackMD) made publishing one switch away from where people already write, which matches Palimpsa's "one switch to public". The specific pain Palimpsa answers best is "my Notion page is slow and ugly as a website": server-rendered, clean public pages from nested Markdown pages.

## Peers charge about $5 a month, and the domain is the paywall

All rows were checked on 2026-12-21. "Official" means the vendor's own pricing page, help centre or docs. "Unverified" means only third-party sources or search snippets showed the price. USD unless marked.

### Publishing tools

| Product | Free tier | Paid tier and price | What the paid tier adds | Subscriber email | Official URL | Checked | Status |
|---|---|---|---|---|---|---|---|
| Bear Blog | 1 blog on bearblog.dev, Markdown, RSS | Upgraded: $6/mo, $49/yr, $189 lifetime | Up to 10 blogs, custom domain, media uploads, analytics, email capture, branding removal, discovery feed | Collects addresses only; Bear does not send email ([docs](https://docs.bearblog.dev/sending-emails/)) | https://docs.bearblog.dev/pricing/ | 2026-12-21 | Official. Third-party sites list $5/mo and $50/yr; official page wins |
| Write.as | 1 blog, 3–15 posts/day, no custom domain | Pro: $9/mo monthly, or $6/mo billed yearly ($72/yr), "from" | 3 blogs, custom domain, themes, analytics, photo hosting | 1–500 subscribers on Pro | https://write.as/pricing | 2026-12-21 | Official. Price scale above the base not visible |
| Mataroa | "Most features" | Premium: $9/yr (yearly only) | Custom domain, post by email | Newsletter listed without plan limit; 15,000 soft cap | https://mataroa.blog/ | 2026-12-21 | Official. 100 MB image storage per account |
| Micro.blog | None (trial falls back to free) | Micro.one $1/mo; standard $5/mo; Premium $10/mo; Family $15; Studio $20 | Micro.one: own domain; $5: cross-posting, themes; $10: 5 blogs, newsletters | Premium ($10) | https://micro.blog/pricing | 2026-12-21 | Official. Yearly prices ($50/$100/$150) and their plan mapping unverified. Founder post says Micro.one is being retired ([manton.org](https://www.manton.org/2026/05/13/retiring-microone.html), snippet only) |
| Ghost(Pro) | None | Starter $18/mo billed yearly; Publisher $29; Business $199 | Starter: custom domain, 1,000 members, 1 newsletter, no paid subscriptions, default theme only | Unlimited sends; price grows with members | https://ghost.org/pricing/ | 2026-12-21 | Official. Was $15 (July 2025); date of rise to $18 unverified. Monthly-billing prices not visible |
| Substack | Free hosting and email, no subscriber limit | 10% of paid subscriptions + Stripe fees | Custom domain: one-time $50 | Free, unlimited | https://substack.com/pricing | 2026-12-21 | Official. Remits VAT on subscriptions since 2026-12-01 |
| Hashnode | Blog on hashnode.dev, branding | Pro: $5/mo per seat, $50/yr | Custom domain, branding removal, API, up to 10 publications | Not mentioned | https://hashnode.com/pro.md | 2026-12-21 | Official |
| Telegra.ph | Free, no account | None found | None | None | https://telegra.ph/ | 2026-12-21 | No pricing anywhere; "no paid tier" is absence of evidence |
| Pika | 50 posts, 3 pages, 0 subscribers | Pro: $6/mo monthly, $5/mo yearly ($60/yr) | Unlimited posts, 1,000 subscribers | 1,000 on Pro | https://pika.page/ | 2026-12-21 | Official. Custom domain and branding removal likely Pro, unverified |
| Blot | None | $6/mo or $72/yr per site | Hosting, custom domain, SSL; 1 TB/yr soft limit | Not mentioned | https://blot.im/pricing | 2026-12-21 | Official |
| Scribbles | 14-day trial | $9/mo or $90/yr | 5 blogs, custom domain, themes | Newsletters in preview, no subscriber limit | https://scribbles.page/ | 2026-12-21 | Official |
| Typlog | None | Basic $4/mo or $40/yr; Standard $8/$80; Professional $12/$120 | Custom domain on all plans | Professional only | https://typlog.com/pricing | 2026-12-21 | Official |
| prose.sh (pico) | 25 MB, invite needed | pico+: $2/mo or $24/yr | 5 GB storage, no invite | None | https://pico.sh/plus | 2026-12-21 | Official. Custom domain unverified |
| WordPress.com | 1 GB, ads, subdomain only | Personal: $9 monthly, or $4/mo yearly (about $48/yr) | 6 GB, no ads; free domain for a year on yearly plans only | Unlimited on all plans | https://wordpress.com/pricing/ | 2026-12-21 | Official. Prices exclude tax |
| Carrd | 3 sites on Carrd subdomains | Pro Lite $9/yr (no domain); Pro Standard $19/yr | Custom domain from Pro Standard | Form integrations | https://carrd.com/pro | 2026-12-21 | Official. Landing pages, not blogs |
| Neocities | 1 GB storage, 200 GB bandwidth | Supporter: $5/mo | 50 GB, 3,000 GB bandwidth, custom domain | None | https://neocities.org/supporter | 2026-12-21 | Official |
| Medium | Free to publish | Member $5/mo or $50/yr; Friend $15/mo or $150/yr | Ad-free reading | — | https://help.medium.com/hc/en-us/articles/115004545567 | 2026-12-21 | **Unverified**: official pages returned 403; search snippet only |
| Buttondown | Free to 100 subscribers | Basic $9/mo, Professional $29/mo (by active subscribers) | Add-ons: custom-domain archive +$29/mo, branding removal +$79/mo | Core product | https://buttondown.com/pricing | 2026-12-21 | Add-ons official. Base prices **unverified** (slider unreadable; figures from an older note) |
| Beehiiv | Free to 2,500 subscribers, no custom domain | Lite $59/mo monthly or $49/mo yearly (≤1,000 subs) | Custom domain | Core product | https://www.beehiiv.com/pricing | 2026-12-21 | Official |
| Kit | Free to 10,000 subscribers, custom domain allowed | Creator $33/mo or $390/yr at 1,000 subs | Branding removal | Core product | https://kit.com/pricing | 2026-12-21 | Official |
| Listed (Standard Notes) | Free | — | — | — | https://listed.to/ | 2026-12-21 | Shutting down 2026-12-31 |

### Notes, workspace and Notion-to-website tools

| Product | Free tier | Paid tier and price | What the paid tier adds | Official URL | Checked | Status |
|---|---|---|---|---|---|---|
| Notion | 512 MB per workspace, 5 MB per file, 7-day history, 1 notion.site domain | Plus $10/seat/mo yearly (about $12 monthly); Business $20 | 30-day history (Plus), up to 5 notion.site domains | https://www.notion.com/pricing | 2026-12-21 | $10/$20 official (US page snippet; my fetch showed €9.50/€19.50). $12 monthly is third-party ([Flexprice](https://flexprice.io/pricing-index/notion)) |
| Notion Sites custom domain | Not available on Free | Add-on: $10/mo monthly or $8/mo yearly, per domain, up to 25 | Custom domain plus branding removal. Cheapest total: about $18/mo yearly with Plus | https://www.notion.com/help/notion-sites-availability-and-pricing | 2026-12-21 | Official |
| Obsidian Publish | None | $10/mo monthly or $8/mo yearly, per site | 4 GB hosting per site, custom domain | https://obsidian.md/publish | 2026-12-21 | Official |
| HackMD | 3 teammates, 1 MB images, last 10 versions | Prime: $5/seat/mo yearly; $8 monthly | 20 MB images, unlimited versions; custom domain only on Enterprise (sales) | https://hackmd.io/pricing | 2026-12-21 | $5 official. $8 monthly from HackMD help docs dated 2022 ([docs](https://hackmd.io/@docs/yearly-payment-faq-en)) |
| Super.so | super.site domain, badge, 1,000 views/30 days | Personal: $16/mo monthly or $12/mo yearly ($144/yr), per site | Custom domain, no badge | https://super.so/pricing | 2026-12-21 | Official |
| Simple.ink | 3 sites, badge | Starter $9/mo or $6.30/mo yearly ($75.60/yr) | Custom domain | https://www.simple.ink/pricing | 2026-12-21 | Official |
| Feather.so | 7-day trial | From $39/mo (10K pageviews) | Unlimited sites and domains | https://feather.so/pricing | 2026-12-21 | Official |
| Typedream (owned by beehiiv) | 1 page | Launch $20/mo monthly or $15/mo yearly | Custom domain | https://typedream.com/pricing | 2026-12-21 | Official. New signups unverified |
| Potion.so | — | Was about $10/mo for 1 site | — | https://potion.so/pricing | 2026-12-21 | Apparently offline: dead deployment, TLS certificate expired May 2026 (direct check). Old prices third-party ([Starter Story](https://www.starterstory.com/businesses/potion-so/monetization)) |
| Craft | 1 GB, unlimited published pages, branding | Plus $10/mo or $96/yr | 1 TB, custom domain, no branding | https://support.craft.do/en/account-and-subscription/subscription-plans/plans-and-pricing | 2026-12-21 | Official base USD; prices vary by country |
| Anytype | 100 MB remote storage | Plus $4/mo (1 GB), Pro $8 (10 GB), Ultra $16 (100 GB) | Storage; publishing URL from ANY ID; no custom domain mentioned | https://anytype.io/pricing | 2026-12-21 | Official. Yearly gives "-20%"; third-party listings read $4/$8/$16 as yearly rates and $5/$10/$20 as monthly ([toolguide.io](https://toolguide.io/en/tool/anytype/index.md)). Billing period unclear |
| Slite | 14-day trial | Basic $10, Pro $20 per member/mo yearly | Custom domain for public docs on Pro | https://slite.com/pricing | 2026-12-21 | Official |

### Facts: what the tables show

A custom domain is a paid feature on almost every simple blog host. The exceptions are Kit (free tier, for landing pages) and Substack (one-time $50) ([Kit](https://kit.com/pricing), [Substack](https://substack.com/pricing)). Subscriber email comes in three forms. Some platforms include it up to a cap in one flat plan (Write.as 500, Pika 1,000). Some price by subscriber count (Buttondown, Beehiiv, Ghost). Bear Blog does not send email at all ([Write.as](https://write.as/pricing), [Pika](https://pika.page/), [Bear docs](https://docs.bearblog.dev/sending-emails/)). None of the official pages charges per email sent.

Published free storage limits:

| Product | Free storage | Source |
|---|---|---|
| pico (prose.sh) | 25 MB, invite only | [pico+](https://pico.sh/plus) |
| Anytype | 100 MB | [Anytype](https://anytype.io/pricing) |
| Mataroa | 100 MB of images (plan not stated), 1 MB per file | [Mataroa](https://mataroa.blog/) |
| Notion | 512 MB per workspace, 5 MB per file | [Notion help](https://www.notion.com/help/images-files-and-media) |
| Neocities | 1 GB | [Neocities](https://neocities.org/supporter) |
| Craft | 1 GB | [Craft](https://support.craft.do/en/account-and-subscription/subscription-plans/plans-and-pricing) |
| WordPress.com | 1 GB | [WordPress.com](https://wordpress.com/pricing/) |
| Capacities | 5 GB of media, then 100 MB/month | [Capacities](https://capacities.io/pricing) |
| **Palimpsa (plan)** | **10 MB** | brainstorm notes |

Prices are rising in the category. Ghost Starter went from $9 to $15 (July 2025) and now shows $18 ([Ghost forum](https://forum.ghost.org/t/updated-ghost-pro-pricing-july-2025-15-mo-starter-29-mo-publisher-199-mo-business/59090), [Ghost](https://ghost.org/pricing/)). Notion Business rose from $15 to $20 in 2025 ([Engadget](https://www.engadget.com/ai/notion-ai-can-transcribe-conversations-and-write-reports-but-itll-cost-you-130018464.html)). Bear (the notes app) went from $2.99 to $3.99 a month ([Bear FAQ](https://bear.app/faq/features-and-price-of-bear-pro/)).

## Willingness to pay centres on the domain

### Facts: what drives upgrades

Bear Blog, Mataroa, Neocities and Notion Sites all put the custom domain behind payment ([Herman](https://herman.bearblog.dev/running-a-blogging-platform/), [Mataroa](https://hey.mataroa.blog/blog/mataroa-is-cheap/), [Neocities](https://neocities.org/supporter), [Notion help](https://www.notion.com/help/notion-sites-availability-and-pricing)). Mataroa's free plan has "most features" and Premium adds only the custom domain and post by email ([Mataroa](https://mataroa.blog/)). Bear Blog's founder wrote that "99.9% of people will not contribute to anything they can receive for free", an opinion from when Bear moved from donations to paid perks ([Herman](https://herman.bearblog.dev/running-a-blogging-platform/)). Framer has a changelog entry titled "free custom domains"; its details were not checked ([Framer](https://www.framer.com/updates/free-custom-domains)).

**No published data ranks features by how many upgrades they cause.** The case for the custom domain rests on how peers package their plans, not on measured results.

### Facts: conversion

| Source | Figure | Quality | Link |
|---|---|---|---|
| Lenny Rachitsky / Kyle Poyar / Pendo, 1,000+ products, mostly B2B | Self-serve freemium: good 3–5%, great 6–8% paying within 6 months | Survey | [Lenny's Newsletter](https://www.lennysnewsletter.com/p/what-is-a-good-free-to-paid-conversion) |
| Bear Blog | "About 5%" of free users convert (around 2021–22) | Search snippet only | [Indie Hackers](https://www.indiehackers.com/product/bear-blog) |
| Carrd | $1M ARR over 1.6M users ≈ $0.63 per user per year | My arithmetic, weak | [Indie Hackers AMA](https://www.indiehackers.com/post/hi-im-aj-maker-of-carrd-and-after-2-5m-sites-1m-arr-and-a-funding-round-probably-time-for-an-ama-1b7fcf52fe) |

### Facts: price points and fees

Personal publishing clusters at about $5 a month: Neocities $5, Micro.blog $5, Hashnode $5, Bear Blog $6, Pika $6 ([Neocities](https://neocities.org/supporter), [Micro.blog](https://micro.blog/pricing), [Hashnode](https://hashnode.com/pro.md), [Bear](https://docs.bearblog.dev/pricing/), [Pika](https://pika.page/)). Micro.blog's founder says $5, $10, $15 and $20 "feels right" (search snippet only) ([manton.org](https://www.manton.org/2026/05/13/retiring-microone.html)). Mataroa charges $9 a year to cover about €7 a month of upkeep, and its founder says competitors charge about 10 times more ([Mataroa](https://hey.mataroa.blog/blog/mataroa-is-cheap/)).

Stripe charges 1.5% + €0.25 on standard EEA cards ([Stripe](https://stripe.com/en-sk/payments/pricing)). The fixed €0.25 dominates small payments: it is about 10% of a €3 charge and about 2% of a €49 yearly charge (arithmetic from Stripe's rate).

### Facts: monthly vs yearly

The common yearly discount is about 20%, or "two months free": Notion domain $10 → $8, Bear $6 → $49/yr, Hashnode $5 → $50/yr ([Notion help](https://www.notion.com/help/notion-sites-availability-and-pricing), [Bear](https://docs.bearblog.dev/pricing/), [Hashnode](https://hashnode.com/pro.md)). Carrd and Mataroa sell yearly only ([Carrd](https://carrd.com/pro), [Mataroa](https://mataroa.blog/)). Paddle's docs say yearly customers have 2–4 times the lifetime value of monthly ones, with no method given ([Paddle](https://developer.paddle.com/concepts/retain/term-optimization)). ProfitWell's 2019 figures (about 80% lower churn for annual-only companies; low-price products often above 50% annual) could not be verified on the page ([ProfitWell](https://paddle.com/studios/shows/profitwell-report/annual-vs-monthly)). Yearly plans hide churn for 12 months: Bear Blog's "0% churn" came from yearly plans that had not yet renewed ([Indie Hackers](https://www.indiehackers.com/product/bear-blog)).

### Facts: storage-based pricing

Storage tiers are common in notes and sync tools: Anytype 1/10/100 GB, Obsidian Sync 1 GB for $4–5 and 10 GB for $8–10, Neocities 1 GB free vs 50 GB for $5 ([Anytype](https://anytype.io/pricing), [Obsidian Sync](https://obsidian.md/sync), [Neocities](https://neocities.org/supporter)). An Anytype community thread asks for a plan between two tiers (title only) ([Anytype community](https://community.anytype.io/t/membership-plan-between-explorer-and-builder/24848)). When Notion quietly added limits to free plans (5,000 blocks, 512 MB), Fast Company framed it as "alienating the users who made it popular" ([Fast Company](https://fastcompany.com/91654035/notions-ai-pivot-is-alienating-the-users-who-made-it-popular)). No tool sells storage alone for public publishing.

### Facts: subscriber email

Buttondown's paid tiers reportedly start at $9 a month (unverified, see table). Personal blog hosts bundle email into their single plan with a cap: Write.as 500, Pika 1,000 ([Write.as](https://write.as/pricing), [Pika](https://pika.page/)). Sending costs are tiny (see running costs below).

### Judgement

The custom domain will drive most upgrades. Storage alone will not sell, because at 300 KB per image very few people will fill even 100 MB. Plan for 1–3% of active account holders paying; 5% is optimistic. The B2B benchmarks overstate what a consumer tool gets. Offer monthly and yearly, with yearly at about two months free, and do not judge retention before the first yearly renewals. Avoid a lifetime plan: storage and email cost money every month. When subscriber email arrives, include it in the one plan with a cap (around 1,000 subscribers) rather than pricing per subscriber.

## Abuse and domain blocks hurt similar apps more than lawsuits

### Facts: what killed or hurt similar services

| Service | What happened | When | Stated reason | Source |
|---|---|---|---|---|
| Glitch | Project hosting ended | 2025-07-08 | Ageing platform, misuse by "bad actors" | [The Register](https://tollbit.theregister.com/2025/05/23/glitch_app_hosting_gone), [Glitch](https://blog.glitch.com/post/changes-are-coming-to-glitch/) |
| Notion | Domain put on registry hold for hours | 2021-02-12 | Phishing complaints about a user page | [TechCrunch](https://techcrunch.com/2021/02/15/notions-hours-long-outage-was-caused-by-phishing-complaints) |
| Wikimedia Etherpad | Purge proposed, then a replacement instance | 2026 | 233 GB table slowing backups; unmoderated anonymous content; PII removal | [Wikimedia](https://phabricator.wikimedia.org/T415237) |
| pad.okfn.org | Closed | Date not captured | Over $150/month and frequent downtime | [OKFN](https://discuss.okfn.org/t/shutting-down-pad-okfn-org/4893) |
| Framapad | Kept, but public pads now live at most 1 year | — | Database growth | [Framapad](https://framapad.org/en) |
| CryptPad | Anonymous pads deleted after 3 months idle | 2017-05-17 | Storage | [CryptPad](https://blog.cryptpad.org/2017/05/17/You-gotta-log-in/) |
| Pastebin | Removed search, cut scraping API | April 2020 | Commercial abuse by third parties | [PortSwigger](https://portswigger.net/daily-swig/pastebin-hints-at-new-research-subscription-model-after-axing-scraping-api) |
| Telegra.ph | Links blocked by Facebook (2017); blocked in Russia 2019–2020 | 2017, 2019 | Abuse; court order | [Meduza](https://meduza.io/en/news/2017/12/13/facebook-has-started-blocking-hyperlinks-to-the-telegraph-blogging-platform-launched-by-pavel-durov-s-telegram), [kod.ru](https://kod.ru/pochemu-telegraph-razblokirovan) |
| AnonFiles | Shut down | 2023 | "Years of abuse" | [TechRadar](https://www.techradar.com/pro/security/anonymous-file-sharing-site-has-shut-down-after-years-of-abuse) |
| Ghostbin | Offline, archive mostly lost | 2019 | None given | [Archive Team](https://wiki.archiveteam.org/index.php/Ghostbin) |
| Listed | Closing | 2026-12-31 | "Virtually unused" | [Listed](https://listed.to/@Listed/76799/an-update-about-listed) |
| Mem | Read-only 2026-12-18, closing 2027-01-15 | 2026 | Not stated | [Mem](https://get.mem.ai/pricing) |
| Lemon Squeezy | No new sellers from 2026-11-16, closing 2027-03-31 | 2026 | Replaced by Stripe Managed Payments | [Lemon Squeezy](https://www.lemonsqueezy.com/pricing), [TechStartups](https://techstartups.com/2026/11/16/stripe-shuts-down-lemon-squeezy-just-two-years-after-acquisition-giving-businesses-until-march-2027-to-migrate) |

Two patterns stand out. Unbounded anonymous storage slowly kills pad services (Wikimedia, Framapad, CryptPad). Abuse multiplies cost and can trigger a sudden domain-wide block (Notion, Glitch).

### Facts: how abuse works on note and subdomain platforms

Anonymous publishing gets used for phishing lures and malware staging. Rentry raw URLs appeared as ClearFake malware delivery indicators ([ThreatFox](https://threatfox.abuse.ch/ioc/1338516)). Attackers store payload parts in Pastebin pastes ([Fortinet](https://www.fortinet.com/resources/articles/pastebin)). INKY counted 1,429 malicious emails linking to Telegraph pages from 2019 to May 2022, attracted by no-account publishing on a trusted domain ([INKY](https://www.inky.com/en/blog/fresh-phish-phishers-take-advantage-of-telegraphs-loose-governance)). Email-security vendors now flag any link to Telegraph ([Sublime rule](https://detection.fyi/sublime-security/sublime-rules/link_telegraph/)). Glitch-hosted phishing traffic rose 3.32 times from January to April 2025; attackers liked instant free subdomains and the "Remix" cloning feature ([Netskope](https://threatlabs.netskope.com/blog/2025/06/glitch-hosted-phishing-uses-telegram-fake-captchas-to-target-navy-federal-credit-union-customers)). Free website builders hosted 25,200 of 34,700 labelled phishing URLs in one study ([arXiv](https://arxiv.org/html/2212.02563v2)).

Blocks hit the whole domain. Google may flag a whole domain when "a significant number of subdomains" are malicious ([SERoundtable](https://www.seroundtable.com/malware-google-subdomains-13577.html)). One preview subdomain got Immich's whole domain flagged in Safe Browsing, and the flag came back after it was cleared ([Immich](https://immich.app/blog/google-flags-immich-as-dangerous)). Norton blocked all of glitch.me after one subdomain was flagged ([Glitch forum](https://support.glitch.com/t/glitch-me-reported-for-phishing-attacks/6412)). Hosts advise keeping user content on a different domain from the login and app domain ([Vinay Sahni](https://www.vinaysahni.com/google-safe-browsing-decides-your-saas-is-dangerous), [statichost.eu](https://www.statichost.eu/blog/google-safe-browsing/)). The Public Suffix List (PSL) makes browsers treat `user.platform.tld` as separate sites for cookies; github.io uses it. Changes reach users only as browsers ship, and critics say small platforms may not qualify ([publicsuffix.org](https://publicsuffix.org/learn/), [sleevi/psl-problems](https://github.com/sleevi/psl-problems)). Whether Safe Browsing respects the PSL when it lists domains is not documented in the sources found.

Glitch's 2021 response kept logged-out creation but added a captcha, reduced anonymous privileges, partner feeds (PhishLabs, Netcraft, OpenPhish, urlscan.io), and a report button on every page with a 24-business-hour response ([Glitch blog](https://blog.glitch.com/post/keeping-glitch-sites-secure-and-trusted)).

### Facts: EU Digital Services Act obligations

Public pages at `username.domain` make Palimpsa an "online platform": a host that stores and disseminates content to the public at users' request (Art. 3(i), 3(k)) ([DSA](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32022R2065)). "Micro" means under 10 staff and €2M turnover or less; "small" means under 50 staff and €10M or less ([Rec. 2003/361](https://eur-lex.europa.eu/eli/reco/2003/361/oj)).

| Obligation | Article | Applies to a micro company? | What Palimpsa needs |
|---|---|---|---|
| Contact point for authorities | Art. 11 | Yes | An email address on a contact page |
| Contact point for users, not only automated | Art. 12 | Yes | Same, answered by a person |
| Terms stating restrictions and moderation policy | Art. 14 | Yes | Terms of service that say how moderation works |
| Yearly transparency report | Art. 15 | No (Art. 15(2) exempts micro and small) | Nothing while micro |
| Notice-and-action for illegal content | Art. 16 | Yes, all hosting | Report link on every note and page; timely, objective handling |
| Statement of reasons on removal or suspension | Art. 17 | Yes | Template email to account holders. For anonymous notes there is no contact; whether an exception covers this is unverified |
| Inform police of threats to life or safety | Art. 18 | Yes | A written escalation procedure |
| Platform duties: complaint system, trusted flaggers, etc. | Art. 19–28 | No, except giving user numbers on request (Art. 24(3)) | Be able to count monthly users |
| Statements of reasons to the EU transparency database | Art. 24(5) | **Unclear**; check the Commission's database FAQ | — |
| Remove terrorist content within 1 hour of an order | TCO Reg. 2021/784, Art. 3 | Yes, no size exemption | A monitored contact and a takedown tool usable from a phone |

Sources: [DSA](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32022R2065), [EC TCO](https://home-affairs.ec.europa.eu/policies/internal-security/counter-terrorism-and-radicalisation/prevention-radicalisation/terrorist-content-online_en), [TCO text](https://eur-lex.europa.eu/eli/reg/2021/784/oj) (article details not re-fetched). DSA fines reach 6% of worldwide turnover ([DSA](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32022R2065)). The first DSA fines hit X (€120M) and Temu (€200M); no fines against small platforms were found ([eucrim](https://eucrim.eu/news/eu-fines-x-120-million-in-first-dsa-non-compliance-decision/), [Loyens & Loeff](https://www.loyensloeff.com/insights/news--events/news/dsa-enforcement-in-practice-from-rules-to-commitments-and-fines/)). The DSA enforcer is the regulator of the country of establishment: ANCOM in Romania, the Bundesnetzagentur in Germany ([ANCOM](https://www.ancom.ro/en/about-us/media-en/press-releases/what-is-ancoms-role-as-coordinator-of-digital-services/), [BNetzA](https://bundesnetzagentur.de/SharedDocs/Pressemitteilungen/EN/2026/20260430_TB_DSC.html?nn=666514)). A host with no actual knowledge keeps its safe harbour if it acts quickly once notified (Art. 6). Knowing in general that a service is misused does not count as knowledge (Recital 22) ([DSA](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32022R2065)). EU rules on CSAM scanning are voluntary and impose no duty on small hosts ([EDPS](https://www.edps.europa.eu/press-publications/press-news/press-releases/2026/extension-interim-rules-combat-child-sexual-abuse-online-must-address-shortcomings-and-prevent-indiscriminate-scanning)).

### Facts: GDPR and cookies

| Duty | Detail | Source |
|---|---|---|
| Privacy notice | Identity, purposes, legal bases, recipients, retention, rights (Art. 13) | [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj) |
| Processor contracts | Art. 28 contract with every processor; Hetzner's is a click-through in the console | [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj), [Hetzner](https://docs.hetzner.com/general/company-and-policy/data-protection-at-hetzner) |
| User requests | Answer within one month (Art. 12(3)) | [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj) |
| Breaches | Notify the authority within 72 hours (Art. 33) | [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj) |
| Record of processing | The under-250-staff exemption does not cover continuous processing (Art. 30(5)) | [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj) |
| IP logs | IP addresses can be personal data; a legitimate interest in storing them for security is accepted (CJEU *Breyer*) | [C-582/14](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:62014CJ0582) |
| Cookies and localStorage | Consent rules cover cookies, localStorage and fingerprinting; strictly necessary storage (login session, CSRF) is exempt | [EDPB 2/2023](https://edpb.europa.eu:443/system/files/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf), [ePrivacy Directive](https://eur-lex.europa.eu/eli/dir/2002/58/oj) |

Judgement: with only a session cookie and no third-party analytics, no cookie banner is needed. Log IP and time per open-note edit for abuse response, and state a short retention period. No official retention number exists.

### Facts: payment providers

Fees per payment, computed by the research notes on 2026-12-21. The percentage applies to the VAT-inclusive amount, and USD fixed fees are treated as euro cents.

| Provider | Model | Rate used | €3/mo | €5/mo | €8/mo | €30/yr | €50/yr | Source |
|---|---|---|---|---|---|---|---|---|
| Stripe direct, EEA card, + Billing | You are the seller | 2.2% + €0.25 | 10.5% | 7.2% | 5.3% | 3.0% | 2.7% | [Stripe IE](https://stripe.com/ie/pricing) |
| Stripe direct, + Tax Basic | You are the seller | 2.7% + €0.25 | 11.0% | 7.7% | 5.8% | 3.5% | 3.2% | [Stripe IE](https://stripe.com/ie/pricing) |
| Stripe direct, international card | You are the seller | 3.85% + €0.25 | 12.2% | 8.8% | 7.0% | 4.7% | 4.3% | [Stripe SK](https://stripe.com/en-sk/payments/pricing) |
| Stripe Managed Payments, EEA card | MoR | 5.7% + €0.25 | 14.0% | 10.7% | 8.8% | 6.5% | 6.2% | [Stripe MP](https://support.stripe.com/questions/managed-payments-pricing) |
| Stripe Managed Payments, international card | MoR | 7.35% + €0.25 | 15.7% | 12.3% | 10.5% | 8.2% | 7.8% | [Stripe MP](https://stripe.com/ie/managed-payments/pricing) |
| Paddle | MoR | 5% + 50¢ | 21.7% | 15.0% | 11.2% | 6.7% | 6.0% | [Paddle](https://www.paddle.com/pricing) |
| Polar Starter, non-US card | MoR | 6.5% + 50¢ | 23.2% | 16.5% | 12.8% | 8.2% | 7.5% | [Polar](https://polar.sh/resources/pricing) |
| Creem | MoR | 3.9% + 40¢ | 17.2% | 11.9% | 8.9% | 5.2% | 4.7% | [Creem](https://www.creem.io/pricing) |
| Dodo, non-US card, subscription | MoR | 6% + 40¢ | 19.3% | 14.0% | 11.0% | 7.3% | 6.8% | [Dodo](https://dodopayments.com/pricing) |
| Lemon Squeezy | MoR | 5% + 50¢ | Closed to new sellers | | | | | [Lemon Squeezy](https://www.lemonsqueezy.com/pricing) |

Paddle offers custom pricing for products under $10 ([Paddle](https://www.paddle.com/pricing)). Stripe Managed Payments' eligibility rules for EU sellers and this product type were not checked ([Stripe docs](https://docs.stripe.com/payments/managed-payments/eligibility)). Stripe Tax only calculates and collects tax; the seller still registers and files ([Stripe](https://stripe.com/en-be/guides/tax-registration-process-europe)).

What selling direct means for tax:

| Market | Rule | Source |
|---|---|---|
| EU | Home-country VAT below €10,000 a year of cross-border consumer sales; above it, VAT of the customer's country via quarterly OSS returns | [Irish Revenue](https://www.revenue.ie/en/vat/vat-on-services/electronic-services/vat-and-electronically-supplied-services/index.aspx), [EC OSS](https://vat-one-stop-shop.ec.europa.eu/one-stop-shop/declare-and-pay-oss_en) |
| EU records | Keep OSS records 10 years (law text not re-fetched) | [Reg. 282/2011](https://eur-lex.europa.eu/eli/reg_impl/2011/282/oj) |
| UK | Register from the first sale to a UK consumer | [GOV.UK](https://www.gov.uk/guidance/the-vat-rules-if-you-supply-digital-services-to-private-consumers) |
| Norway | Register above NOK 50,000 in 12 months | [Stripe docs](https://docs.stripe.com/tax/supported-countries/europe/norway) |
| Switzerland | From CHF 100,000 worldwide turnover; tax representative needed (secondary sources) | [lookuptax](https://lookuptax.com/docs/explainers/vat-on-digital-services-non-resident-suppliers) |
| US | State thresholds, mostly $100,000; SaaS taxed in more than half of states | [TaxJar](https://www.taxjar.com/sales-tax/economic-nexus) |

A merchant of record is the legal seller and files these returns itself ([Paddle](https://www.paddle.com/pricing), [Stripe MP](https://support.stripe.com/questions/managed-payments-pricing)).

### Facts: running costs

| Item | Price (excl. VAT) | Source |
|---|---|---|
| Hetzner Object Storage | €6.49/month including 1 TB storage and 1 TB egress; extra storage about €6.47/TB-month; extra egress €1/TB; API calls free | [Hetzner](https://www.hetzner.com/storage/object-storage/) |
| Hetzner Cloud server | From €5.49/month; 20 TB traffic in EU locations | [Hetzner Cloud](https://www.hetzner.com/cloud/), [Hetzner traffic](https://docs.hetzner.com/robot/general/traffic/) |
| Cloudflare R2 (comparison) | $0.0185/GB-month (rising from $0.015 in March 2027), free egress | [Cloudflare](https://developers.cloudflare.com/r2/pricing/) |
| Amazon SES | $0.10 per 1,000 emails | [AWS](https://aws.amazon.com/ses/pricing/) |
| Scaleway TEM (France) | 300 free/month, then €0.25 per 1,000 | [Scaleway](https://scaleway.com/en/transactional-email-tem) (live price page returned 403) |
| Postmark | $15/month for 10,000; bulk only on separate "Broadcast" streams | [Postmark](https://postmarkapp.com/pricing) |
| Mailgun | $15/month for 10,000; EU region available | [Mailgun](https://www.mailgun.com/pricing/) |
| Resend | $20/month for 50,000; marketing broadcasts priced by contacts ($40 for 5,000) | [Resend](https://resend.com/pricing) |
| TLS | Free. Let's Encrypt allows 50 certificates per registered domain per week; Caddy on-demand TLS needs an "ask" endpoint to approve each custom domain | [Let's Encrypt](https://letsencrypt.org/docs/rate-limits/), [Caddy](https://caddyserver.com/docs/automatic-https) |

Arithmetic from these prices: a paid user who fills 10 GB costs about €0.065 a month in storage. 10,000 free users at 100 MB each use 1 TB, which fits inside the €6.49 base. A blogger emailing 500 subscribers four times a month sends 2,000 emails: about $0.20 on SES or €0.50 on Scaleway.

### Judgement

The money risks are small. The time risks are large: abuse reports, takedowns, the one-hour terrorist-content deadline, and a possible domain block that takes the paid product down with the free one. Two people can handle this if the tools exist from day one: a report link everywhere, a phone-usable admin takedown, rate limits and proof-of-work on anonymous creation, link checks against Google Safe Browsing, and no raw or plain-text endpoint for open notes (the feature that makes Rentry and Pastebin useful for malware staging).

## Recommendations: keep the shape, fix five things

Everything in this section is judgement, based on the facts above.

### What the evidence says about the brainstorm notes

| Brainstorm item | What the evidence says | Recommendation |
|---|---|---|
| Free tier 10 MB per space | 10 times smaller than the smallest peer (Anytype and Mataroa 100 MB); peers commonly give 512 MB–1 GB. 10 MB is about 30 web images, and "Copy to my space" copies images into your quota | **Change** to 100 MB (about 300 images). Cost: about €0.00065 per user a month. The plan already says the limit can be raised but not lowered; Notion's backlash shows it is better to start at the final number |
| Paid storage ("more storage") | Peers: Obsidian Publish 4 GB, Anytype Pro 10 GB, Neocities 50 GB | **Set** at least 10 GB. Even 50 GB costs about €0.33 a month if full |
| Open notes and spaces on `palimpsa.app` | One bad page or subdomain can get the whole domain blocked (Notion, Immich, Glitch). Hosts advise separating user content from login | **Change.** Put personal spaces on a second registrable domain and apply to the PSL early, because inclusion is slow and not guaranteed. Keep accounts, billing and the API on `palimpsa.app`. Open notes are anonymous and closest to the Telegraph and Rentry abuse pattern, so ideally serve them from the content domain too. If you keep `palimpsa.app/happy-cheetah` because it is the product's core promise, accept that risk knowingly and apply the mitigations above |
| Custom domain in the paid plan from launch | It is the most common paid feature among peers; without it the plan is storage only, which almost nobody buys | **Keep.** Gate Caddy on-demand TLS with an "ask" endpoint that checks the database. Use one wildcard certificate (DNS challenge) for user subdomains, not one per user |
| 60-day expiry after no visits | Within the industry range (30 days to 1 year); vanished notes are the main complaint; crawler visits could keep every note alive forever | **Keep 60 days.** Show "deleted after 60 days without visits" on every note. Count only human visits (for example, a browser that loads the editor), not crawler requests. "Copy to my space" is the right way to keep a note |
| "Made with Palimpsa · Report" footer on space pages only | DSA Art. 16 notice-and-action covers all hosted content, including anonymous notes | **Add** the Report link to every open note |
| "Abuse reporting and takedowns (DSA)" | The TCO one-hour order and Art. 18 threat reporting apply regardless of size | **Add** a monitored contact address, a phone-usable takedown tool and a written escalation procedure |
| No custom HTML, CSS or scripts | Matches what the abuse evidence recommends | **Keep** |
| Reserved and blocked names | Lookalike and brand names are used for phishing | **Keep**, and also block well-known brand and bank names in usernames |
| No version history on open notes | Decided. Residual risk: a vandalised or wiped note cannot be restored. No direct complaints found; the evidence is thin | No change. Accept the risk knowingly |
| Free version history on space pages | More generous than peers (Notion Free 7 days, HackMD Free last 10 versions). Text is cheap to store | **Keep.** Do not count history toward the storage quota |
| Emailing posts to subscribers, later | Peers bundle a capped amount (Write.as 500, Pika 1,000). Sending costs pennies. Postmark and Resend separate bulk mail from transactional mail | **Keep for later.** Include it in the one plan with a cap of about 1,000 subscribers. Use double opt-in and one-click unsubscribe, on a provider and stream that allow bulk mail |
| Payment provider (not chosen) | Lemon Squeezy is closing. Stripe Managed Payments is cheapest among MoRs on EEA cards at €5–8. Paddle negotiates under $10 | **Choose** Stripe Managed Payments after confirming eligibility. Fall back to Paddle. Consider selling direct through Stripe only once revenue justifies OSS and UK VAT filings |
| "Bloggers are the group most likely to pay" | Consistent: blog hosts are where custom domains sell | No change |

### Suggested price for the paid plan

**€5 a month or €50 a year, VAT included. Acceptable range: €4–6 a month, €40–60 a year.**

Reasons:

1. **Peers anchor at $5–6 a month and about $50 a year** for a custom domain on a personal site: Bear $6/$49, Hashnode $5/$50, Pika $6/$60, Neocities $5, Micro.blog $5. Notion's domain add-on alone is $8–10 on top of a $10 seat, so €5 for domain plus storage is clearly cheaper.
2. **Fees punish low prices.** With Stripe Managed Payments on an EEA card, €3 a month loses 14% to fees, €5 loses 10.7% and a €50 yearly payment loses 6.2%.
3. **Net revenue per payer.** With 21% VAT (Romania's rate, not verified this session) and Stripe Managed Payments, €5 a month nets about €3.60 (€5.00 − €0.87 VAT − €0.53 fee), and €50 a year nets about €38.20, or €3.19 a month. At €4 a month the net drops to about €2.83; at €6 it is about €4.37.
4. **Above €6 a month, Palimpsa competes with Write.as ($9) and Obsidian Publish ($10)**, which offer more paid extras, while Palimpsa's principle gives every feature away free.
5. **Do not offer lifetime.** Storage and email cost money every month.

For scale, arithmetic only: at about €3.40 net per payer per month, €1,000 a month net needs about 300 payers. At 1–3% conversion, that means 10,000–30,000 active account holders.

### What to add, cut or watch

- **Add:** abuse tooling at launch (see the judgement under abuse), and a clear note on every open note about expiry and the Report link.
- **Possible later paid extras that genuinely cost money:** subscriber email, and file attachments such as PDFs, which the plan defers. Both fit the "pay for what costs money" rule.
- **A tension to decide on:** peers often sell branding removal (Bear, Hashnode, Notion, Super). It costs nothing to run, so selling it would break Palimpsa's pricing rule. The Report link must stay either way.
- **Cut:** nothing in the current plan needs cutting.
- **Watch:** the "pay only for what costs money" message is good, but costs do not justify €5. Storage for a paid user costs under €0.10 a month. Say "every feature is free; pay for your own domain and more room", not "pay our costs".

## What remains unknown

The evidence is thin in five places. First, no data shows whether open-note users ever create accounts or publish, on any platform. Second, no tool publishes which feature triggers upgrades. Third, Similarweb figures and use-case surveys for open-note tools do not exist publicly. Fourth, eligibility for Stripe Managed Payments, the DSA transparency-database duty for micro platforms, and current Romanian and German VAT thresholds need checking against primary sources before launch. Fifth, PSL acceptance for a new small platform is not guaranteed.

The main shift from this research is where the risk lies. Before it, the open question was price. The price question has a clear answer from peers: about €5. The harder questions are architectural (which domain hosts user content) and operational (how two people handle abuse fast enough to avoid a domain block). Both are cheaper to settle before launch than after.
