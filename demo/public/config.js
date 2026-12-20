//
// config.js - which store the demo keeps letters in
//
// Static hosting (like GitHub Pages) has no server, so letters are kept in
// this browser's localStorage, and links to them only work in this browser.
// The Node.js server (app.js) answers for this file itself, with a config
// that uses the server.
//

var demoConfig = {
    server: null  // base URL of a blackhighlighter server, e.g. "/"
};
