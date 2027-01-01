# Darts scorer

A score counter for darts games such as 501, for the browser of a phone. The user interface is in Finnish and English.

Open it here: https://akheron.github.io/darts-scorer/

- 1 to 8 players, which you can drag into a different order
- 301, 501, 701 or a custom starting score
- Double out or straight out, which you can change during the game
- Checkout suggestions, averages and won legs
- Undo to the start of the leg

The browser keeps the game in its local storage. The page sends no data to a server.

You can install the page as an app on a phone. After the first visit, it also works without a network connection.

## Run it locally

The page has no build step. JavaScript modules do not load from `file://` URLs, so start a web server:

    python3 -m http.server

Then open http://localhost:8000/.

The service worker shows the cached files first and updates them in the background. Load the page two times to see a change. If you add a file to the page, add it to the list in `service-worker.js` too.

## License

The code has the MIT license, see `LICENSE`. The IBM Plex Sans fonts in `fonts/` have the SIL Open Font License 1.1, see `fonts/LICENSE`.
