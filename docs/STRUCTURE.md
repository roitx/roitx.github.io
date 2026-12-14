# Roitx — folder structure

```
/ (root)        saare *.html pages + sw.js, manifest.json, CNAME, robots.txt, sitemap.xml/xsl,
                favicon.ico, google/verify files, README.md, aur SEO/share ki images
                (banner.png, profile.png, calendar.png, books.png, study.png, notes.png, board.png)
js/             saari JavaScript files (script.js, auth.js, ask-*.js, calc-*.js, admin*.js ...)
css/            saari CSS files
assets/img/     baaki images (profile.jpg, auth.jpg, notif.png ...)
assets/         icons/, screenshot/, 3d/ (pehle se)
auth/           sounds + webp images (pehle se)
database/       PYQ / question data
src/            ask-chat.src.js (ask-chat.js ka readable source)
docs/           UPDATE.txt, PROGRESS.md, RELEASE.md, STRUCTURE.md
supabase/ scraper/ tools/ .github/   backend, scripts, workflows
```

## Naya file kahan rakhein
- Nayi `.html` page  -> root
- Nayi `.js`  -> `js/`   (HTML me `<script src="js/naam.js">`)
- Nayi `.css` -> `css/`  (HTML me `<link href="css/naam.css">`)
- Nayi image  -> `assets/img/`  (agar absolute URL se share/SEO me chahiye to root)
- CSS ke andar image: `url(../assets/img/naam.png)`

## Zip upload
Zip ko repo ke root me upload karo. Workflow (`.github/workflows/unzip.yml`) khud:
1. zip khol ke files sahi jagah rakhta hai,
2. zip me `_delete.txt` ho to purani/bachi files hata deta hai,
3. zip aur `_delete.txt` delete karke commit kar deta hai.
Manual delete ki zarurat nahi.
