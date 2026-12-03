# Melihova Cake Stories: live order demo

A clickable concept for a Minsk cake shop: order a cake from abroad for someone in Minsk, and the owner sees it live. Made without the business's involvement.

Live: https://guzerchuk.site/demo/melihova/

| Path | What it is |
| --- | --- |
| `site/index.html` | Customer page: pick a cake, recipient and delivery slot, mock card payment with 3-D Secure, live order tracking |
| `site/owner/` | Owner view: Viber-like order chat with status buttons, calendar load, money |
| `site/img/` | Stock photos from Wikimedia Commons, credited in the footer |
| `server/server.js` | Tiny Node API with no dependencies: orders and live status over SSE (port 8796) |

The two pages are linked live through the API. nginx proxies `/demo/melihova/api/` to the server.

Run locally:

```bash
node server/server.js            # API on :8796
cd site && python3 -m http.server 8080
```

Deploy with `./deploy.sh`. To reset demo orders on the VPS: stop `lead-demos`, remove `/opt/lead-demos/data.json`, start it again.

Author: Dmitry Guzerchuk, [guzerchuk.site](https://guzerchuk.site), [@guzerchuk](https://t.me/guzerchuk)
