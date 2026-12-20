"use strict";

//
// app.js - the blackhighlighter demo, with a server
// Copyright (C) 2012-2026 HostileFork.com
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as
// published by the Free Software Foundation, either version 3 of the
// License, or (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU Affero General Public License for more details.
//
// You should have received a copy of the GNU Affero General Public License
// along with this program.  If not, see <http://www.gnu.org/licenses/>.
//
//   See http://blackhighlighter.hostilefork.com for documentation.
//

//
// The demo pages are static, and work without a server by keeping letters
// in the browser's localStorage (see public/config.js).  This serves the
// same pages, but answers for config.js with one that points the pages at
// this server, which stores letters in a SQLite database using the
// blackhighlighter package.
//
// (One key reason why blackhighlighter's functionality is a library--as
// opposed to a standalone server--is to let a single Node instance handle
// blackhighlighter requests as well as serve other HTML or static content.)
//

var path = require('node:path');

var express = require('express');
var blackhighlighter = require('blackhighlighter');

var port = process.env.PORT || 3000;

// Commits and reveals are kept in a SQLite database file (created if it
// does not exist).

var databasePath = process.env.DATABASE_PATH
    || path.join(__dirname, 'blackhighlighter.db');

blackhighlighter.configure({databasePath: databasePath});

var app = express();

app.use(express.urlencoded({extended: false}));


//
// JSON SERVICES
//
// Errors are reported as {error: message}, with a 400 status if the request
// was bad, or 500 if something went wrong on the server.
//

function sendResult(res) {
    return function (err, result) {
        if (err) {
            var isClientError = (err instanceof blackhighlighter.ClientError);
            if (!isClientError) {
                console.error(err);
            }
            res.status(isClientError ? 400 : 500).json({
                error: isClientError ? err.message : 'Internal server error'
            });
            return;
        }
        res.json(result);
    };
}

// The widget sends its arrays as JSON in form fields

function parseJsonField(value, name) {
    if (typeof value !== 'string') {
        throw blackhighlighter.ClientError('Missing ' + name);
    }
    try {
        return JSON.parse(value);
    }
    catch (err) {
        throw blackhighlighter.ClientError('Malformed JSON in ' + name);
    }
}

app.get('/query/', function (req, res) {
    var callback = sendResult(res);
    try {
        var commit_ids = parseJsonField(req.query.commit_ids, 'commit_ids');
        blackhighlighter.getCommitsWithReveals(commit_ids, callback);
    }
    catch (err) {
        callback(err);
    }
});

app.post('/commit/', function (req, res) {
    var callback = sendResult(res);
    try {
        var commit_array = parseJsonField(req.body.commit_array, 'commit_array');
        blackhighlighter.makeCommitments(commit_array, callback);
    }
    catch (err) {
        callback(err);
    }
});

app.post('/reveal/', function (req, res) {
    var callback = sendResult(res);
    try {
        var commit_id_with_reveals_array = parseJsonField(
            req.body.commit_id_with_reveals_array,
            'commit_id_with_reveals_array'
        );
        blackhighlighter.revealSecrets(commit_id_with_reveals_array, callback);
    }
    catch (err) {
        callback(err);
    }
});


//
// PAGES AND STATIC FILES
//

// Point the pages at this server instead of localStorage

app.get('/public/config.js', function (req, res) {
    res.type('text/javascript').send('var demoConfig = {server: "/"};\n');
});

// The original demo's letter links were /s/<commit_id> and /v/<commit_id>

app.get('/:which/:commit_id', function (req, res, next) {
    var which = req.params.which;
    if ((which !== 's' && which !== 'v')
        || !/^[0-9A-Za-z~_\-]+$/.test(req.params.commit_id)
    ) {
        return next();
    }
    res.redirect(301, '/read.html?' + which + '=' + req.params.commit_id);
});

app.use('/widget', express.static(blackhighlighter.pathForWidget()));

app.use('/public', express.static(path.join(__dirname, 'public')));

// Only the pages from this directory (it also has app.js, the database...)

['index.html', 'write.html', 'read.html', 'letters.html'].forEach(function (page) {
    app.get(page === 'index.html' ? ['/', '/index.html'] : '/' + page,
        function (req, res) {
            res.sendFile(path.join(__dirname, page));
        }
    );
});

app.get('/favicon.ico', function (req, res) {
    res.sendFile(path.join(__dirname, 'public', 'favicon.ico'));
});

app.listen(port, function () {
    console.log('Listening on port ' + port);
    console.log('Database is ' + databasePath);
});
