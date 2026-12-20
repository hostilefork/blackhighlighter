![Blackhighlighter logo](https://raw.github.com/hostilefork/blackhighlighter/master/blackhighlighter-logo.png)

Blackhighlighter combines novel editing with in-browser cryptography to facilitate new ways of communicating.  It is packaged as a plain JavaScript widget *(with no dependencies)*, along with a server library that can be integrated into Node.JS projects as an [npm module](https://www.npmjs.org/package/blackhighlighter).

The best way to understand the idea is to try the demo:

https://blackhighlighter.metaeducation.com

For philosophy, videos, and more articles about the project, see [http://blackhighlighter.hostilefork.com/](http://blackhighlighter.hostilefork.com).


# THIS PACKAGE

This repository contains:

* `blackhighlighter.js` - The server side logic for committing, retreiving, and revealing blackhighlighter commits.  Commits and reveals are stored in a SQLite database, using the `node:sqlite` module built into Node.js (22.13 or later), so there is nothing else to install.

* `widget/blackhighlighter-widget.js` - Code implementing the browser widget, as well as shared code loaded as a dependency by blackhighlighter.js.  When loaded with `require()` in Node, it skips the widget and only returns the shared code (hashing, etc.).

* `demo/` - The demonstration sandbox (see [its README](demo/README.md)).  It runs with a Node.js server using `blackhighlighter.js`, or as static pages keeping letters in the browser's localStorage.  The static version is published to GitHub Pages by `.github/workflows/pages.yml`.

The demo was originally a separate repository (blackhighlighter.org).


# USAGE

To include and configure blackhighlighter on the server side, give it the path of a SQLite database file where commits and reveals will be read/written (it is created if it doesn't exist).  If you don't configure a path, an in-memory database is used, which is lost when the process exits.

    var blackhighlighter = require('blackhighlighter');

    blackhighlighter.configure({
        databasePath: "/path/to/blackhighlighter.db"
    });

You can serve the `blackhighlighter-widget.js` and `blackhighlighter-widget.css` files from directly inside of `./node_modules/blackhighlighter`.  The path to those files is given with `blackhighlighter.pathForWidget()`.  So for instance:

    app.use("/public/widget",
        express.static(blackhighlighter.pathForWidget())
    );

For the moment, there are expectations on the URL suffixes of the REST services hardcoded in the widget (relative to a `base_url` you pass it).  See this issue for discussion:

https://github.com/hostilefork/blackhighlighter/issues/57

Thus the way to try using blackhighlighter in your project is essentially "do what the demo does".  A good first start would be to get the demo working and understand it.

Going forward, the API is adapting so that the widget can integrate more easily into other applications with a different workflow from the demo.  Feedback is  welcome.
