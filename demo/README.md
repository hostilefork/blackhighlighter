This is the demonstration sandbox for the [blackhighlighter](https://github.com/hostilefork/blackhighlighter) widget.  It offers a step-by-step workflow of how the component works, narrated one page at a time: writing a letter, protecting parts of it, then verifying and revealing them with certificates.  Many other workflows are possible, and this demo can expand to include more.

Please see [http://blackhighlighter.hostilefork.com/](http://blackhighlighter.hostilefork.com) for philosophy, videos, and more articles about the Blackhighlighter project.


# WITH OR WITHOUT A SERVER

The pages are static files, and they run two ways:

* **With a server** (`app.js`): letters are stored in a SQLite database by the [blackhighlighter](https://github.com/hostilefork/blackhighlighter) package, and links to them work for anyone.  The server also vouches for when each letter was written.

* **Without a server** (static hosting, such as GitHub Pages): letters are stored in the browser's localStorage, which stands in for the server, doing the same checks.  Links only work in the browser that wrote the letter, and the dates come from its clock.  `letters.html` (linked from the note on the write page) lists the letters stored in the browser, and can delete them.

Either way, links are short: `read.html?s=<commit_id>` shows a letter, and `read.html?v=<commit_id>` opens it for verifying certificates.  Which store is used is set by `public/config.js`; the server answers for that file itself, pointing the pages at the server.


# RUNNING LOCALLY

You need Node.js 22.13 or later.  The pages expect the widget's files under `widget/` (the server and `serve.js` both serve the repository's `../widget` there, as the Pages workflow copies it).

With the server, storing letters in a SQLite file using the `node:sqlite` module built into Node (no database to install):

    npm install
    npm start

Then visit [http://localhost:3000](http://localhost:3000).  The environment settings are:

* **PORT** - the TCP port to run on *(defaults to `3000`)*

* **DATABASE_PATH** - the SQLite database file, created if it doesn't exist *(defaults to `blackhighlighter.db` in this directory)*

Without a server (nothing to install):

    node serve.js

Then visit [http://localhost:8000](http://localhost:8000).  Set `WIDGET_DIR` if the widget's files aren't at `../widget`.
