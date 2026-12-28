# Lillypad Plumbing and Heating website

Plain HTML, CSS and JavaScript. Nothing to install or build.

## Before it goes live

1. Open `js/config.js` and fill in the phone, WhatsApp, email, area and Gas Safe number.
   Anything left blank shows as an orange dashed marker on the site.
2. Read through the wording in `index.html` with your Dad. The list of jobs and
   the heat pump section should only describe work he actually takes on.
3. Check `privacy.html` matches how he handles enquiries.
4. Optional: put his official Gas Safe badge in `assets/` and set `gasSafeBadge`.

## Looking at it on this computer

Run `node serve.mjs` in this folder and open http://localhost:8747

## Putting it online with GitHub Pages

The `github-pages` folder holds only the files that go online. It is a copy: edit
the main files, then copy the changed ones into it and upload them again.

1. On github.com, make a new public repository. Do not add a README.
2. Choose "uploading an existing file", drag in everything from inside
   `github-pages`, and press "Commit changes".
3. Settings > Pages > Deploy from a branch > `main` and `/ (root)` > Save.

### Using lillypadplumbing.com

DNS and email stay at one.com. Do not change nameservers, DNSSEC, MX or TXT records.

1. In the repository, Settings > Pages > Custom domain: `www.lillypadplumbing.com`.
2. In one.com DNS, replace the web records for the bare domain and www with:

       lillypadplumbing.com      A      185.199.108.153
       lillypadplumbing.com      A      185.199.109.153
       lillypadplumbing.com      A      185.199.110.153
       lillypadplumbing.com      A      185.199.111.153
       www.lillypadplumbing.com  CNAME  YOUR-GITHUB-NAME.github.io

3. Once GitHub's check passes, tick "Enforce HTTPS".
4. Set `website` in `js/config.js` to the final address and upload that file again.

## What is where

- `js/pond.js` opening pond, `js/water.js` tap, `js/flame.js` hob,
  `js/flush.js` power flush house, `js/air.js` heat pump
- `js/main.js` contact letter, pad transitions, and the code that pauses hidden animations
- `contact.php` optional direct sending, only for a host with PHP. Not used on GitHub Pages.
  It emails the address set at its top
- `assets/` logos for dark and light backgrounds, browser icon and fonts

The M PLUS Rounded 1c typeface is used under the SIL Open Font License
(`assets/fonts/OFL.txt`).
