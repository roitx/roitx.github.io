# Release checklist

Har deploy se pehle ye **teen kaam** zaroor karo. Koi bhi file badli ho (HTML, JS, CSS), to teeno karne hain.

## 1. `CACHE_NAME` badhao (`sw.js`)

```js
const CACHE_NAME = 'roitx-study-cache-v3.3.2.1';
```

Format: `v MAJOR . MINOR . PATCH . BUILD`

| Kya kiya | Kya badhao | Example |
|---|---|---|
| Chhota fix | PATCH | 3.3.2.1 -> 3.3.3.1 |
| Naya feature | MINOR | 3.3.2.1 -> 3.4.0.1 |
| Poora naya design | MAJOR | 3.3.2.1 -> 4.0.0.1 |
| Sirf dobara deploy, koi badlav nahi | BUILD | 3.3.2.1 -> 3.3.2.2 |

Jo hissa badhao, uske baad wale ko reset karo. `'roitx-study-cache-v'` ke baad sirf numbers aur dots.

Ye na badla to purane users ko purani cached files hi dikhti rahengi, aur "Updated to..." chip bhi nahi aayega.

## 2. `WHATS_NEW` badlo (`sw.js`)

Isi list se teeno jagah text aata hai: update banner, "Updated to vX" chip, aur menu ka App Info (What's new). Alag kuch likhna nahi.

```js
{ page: 'Calculator', path: '/calculator.html', icon: 'calc', note: 'Ab bina internet ke bhi chalta hai' }
```

- `page`: page ka naam
- `path`: `/page.html` (khali `''` to sirf text, link nahi)
- `icon`: `sw.js` ke upar comment me list hai
- `note`: 1 chhoti Hinglish line, user ke fayde ki baat
- Max 10 entries dikhti hain. Puraani release ki entries hata do.

## 3. Phone me ek baar test karo

Asli phone par (ho sake to purana ya sasta), **deploy ke baad**:

- [ ] Pehle se install app kholo -> update banner aaya?
- [ ] Refresh ke baad chhota "Updated to vX · Kya naya hai" chip dikha, aur sirf ek baar?
- [ ] Menu me App Version par tap -> sheet khuli, sahi version aur "Kya naya hai" list?
- [ ] App Version par tap -> sheet me "Refresh App" dabaya -> app dobara khula?
- [ ] Offline downloaded PDFs abhi bhi khul rahe hain?
- [ ] Menu -> App Version -> "Problem batao" -> feedback form me version dikha?

## Analytics events

Sirf un users ke jinhone cookie **Accept** kiya hai.

| Event | Kab |
|---|---|
| `update_shown` | Update ke baad chip dikha |
| `whatsnew_opened` | Kisi ne What's new khola (`source`: chip / banner / menu_version) |
| `refresh_clicked` | Refresh dabaya (`source`: banner / app_info) |

`whatsnew_opened` / `update_shown` bahut kam ho to list chhoti karo ya zyada dikhne wali jagah rakho.

## Debug

Local ya `?debugUpdate=1` ke saath console me `__previewUpdateBanner()` chalao, banner bina SW ke dikhega.
