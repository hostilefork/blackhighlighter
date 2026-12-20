"use strict";

//
// blackhighlighter.js
// Black Highlighter main Node.JS **server-side** routines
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
// COMMON ROUTINES BETWEEN CLIENT AND SERVER
//
// In order to reduce the total number of files that clients need to use, the
// common code between the client and server lives inside the jquery widget.
// Loaded from Node, it skips the jQuery parts and just returns those.
//

var common = require('./jquery-blackhighlighter/jquery-blackhighlighter.js');

// http://blog.hostilefork.com/error-handling-internal-badrequest-node/

var ClientError = common.ClientError;

exports.ClientError = ClientError;


//
// DATABASE
//
// Uses SQLite as built into Node.js (node:sqlite, Node 22.13+), so there is
// nothing to install: the database is a single file.  Pass its path to
// configure({databasePath: ...}); the default is an in-memory database that
// is lost when the process exits.
//
// Commits are stored with their spans as JSON.  Reveals are keyed by the
// commit they belong to plus the hash of the placeholder they fill in.
//

var DatabaseSync = require('node:sqlite').DatabaseSync;

var configuration = {
    databasePath: ':memory:'
};

var db = null;

exports.configure = function (config) {
    configuration = Object.assign({}, configuration, config);
    if (db) {
        db.close();
        db = null;
    }
};

// The connection is only kept once the tables are known to exist.  The
// schema is created in one transaction, so if anything goes wrong (e.g. a
// locking error on a network or shared-folder filesystem, which SQLite
// warns is unreliable) nothing is half-created, and the next request
// simply tries again.

function getDatabase () {
    if (db) {
        return db;
    }

    var newDb = new DatabaseSync(configuration.databasePath);
    try {
        newDb.exec(`
            BEGIN;
            CREATE TABLE IF NOT EXISTS commits (
                commit_id TEXT PRIMARY KEY,
                commit_date TEXT NOT NULL,
                spans TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS reveals (
                commit_id TEXT NOT NULL REFERENCES commits(commit_id),
                sha256 TEXT NOT NULL,
                salt TEXT NOT NULL,
                value TEXT NOT NULL,
                reveal_date TEXT NOT NULL,
                PRIMARY KEY (commit_id, sha256)
            );
            COMMIT;
        `);
    }
    catch (err) {
        if (newDb.isTransaction) {
            newDb.exec('ROLLBACK');
        }
        newDb.close();
        throw err;
    }

    db = newDb;
    return db;
}

// Batches of commits or reveals succeed or fail as a whole
// (https://github.com/hostilefork/blackhighlighter/issues/51)

function inTransaction (fn) {
    var db = getDatabase();
    db.exec('BEGIN');
    try {
        var result = fn(db);
        db.exec('COMMIT');
        return result;
    }
    catch (err) {
        db.exec('ROLLBACK');
        throw err;
    }
}

// The exported functions keep their original Node-style callback interface,
// though the work is synchronous.  Errors (including ClientErrors from bad
// input) go to the callback rather than being thrown.

function callbackify (fn) {
    return function () {
        var args = Array.prototype.slice.call(arguments);
        var callback = args.pop();
        var result;
        try {
            result = fn.apply(null, args);
        }
        catch (err) {
            callback(err);
            return;
        }
        callback(null, result);
    };
}


//
// DIRECTORY FOR STATIC FILES JQUERY-BLACKHIGHLIGHTER
//

exports.pathForJqueryBlackhighlighter = function () {
    return __dirname + '/jquery-blackhighlighter';
};


//
// INPUT VALIDATION
//
// What else can we do when storing JSON from a potentially hostile/hacked
// client?  Be tedious.
//

function isPlainObject (x) {
    return x !== null && typeof x === 'object' && !Array.isArray(x);
}

function hasExactKeys (obj, keys) {
    return Object.keys(obj).sort().join() === keys.slice().sort().join();
}

function throwIfNotNonEmptyArray (x, name) {
    if (!Array.isArray(x) || !x.length) {
        throw ClientError(name + ' should be a non-empty array');
    }
}

function throwIfCommitIsMalformed (commit) {
    if (!isPlainObject(commit) || !hasExactKeys(commit, ['spans'])) {
        throw ClientError('commit should be an object with a .spans key, only');
    }

    throwIfNotNonEmptyArray(commit.spans, 'commit.spans');

    // Spans can be either strings or objects with 2 keys

    commit.spans.forEach(function (span) {
        if (typeof span === 'string') {
            return;
        }

        if (
            !isPlainObject(span)
            || !hasExactKeys(span, ['display_length', 'sha256'])
        ) {
            throw ClientError(
                'commit spans must be strings, or objects with only'
                + ' display_length and sha256'
            );
        }

        if (typeof span.display_length !== 'number') {
            throw ClientError('display_length must be a number');
        }

        if (typeof span.sha256 !== 'string') {
            throw ClientError('sha256 of span must be string');
        }
    });
}

function throwIfRevealIsMalformedOrLying (reveal) {
    if (
        !isPlainObject(reveal)
        || !hasExactKeys(reveal, ['salt', 'sha256', 'value'])
    ) {
        throw ClientError('reveal must be an object with salt, sha256, value');
    }

    ['salt', 'sha256', 'value'].forEach(function (key) {
        if (typeof reveal[key] !== 'string') {
            throw ClientError('reveal ' + key + ' should be a string');
        }
    });

    // Now make sure the reveal isn't lying about its contents hash

    var actualHash = common.hashOfReveal(reveal);

    if (actualHash !== reveal.sha256) {
        throw ClientError(
            'Actual redaction hash is ' + actualHash
            + ' while claimed hash is ' + reveal.sha256
        );
    }
}


//
// COMMITTING
//
// Result is {commit_id_and_date_array: [{commit_id, commit_date}, ...]} in
// the same order as the input, so the client can line them up and check
// that the commit_id matches what it calculates itself.
//

exports.makeCommitments = callbackify(function (commit_array) {
    var commit_date = new Date().toISOString();

    throwIfNotNonEmptyArray(commit_array, 'commit_array');
    commit_array.forEach(throwIfCommitIsMalformed);

    return inTransaction(function (db) {
        var insert = db.prepare(
            'INSERT INTO commits (commit_id, commit_date, spans)'
            + ' VALUES (?, ?, ?)'
        );

        var commit_id_and_date_array = commit_array.map(function (commit) {
            // The commit_id is the hash of the content plus the timestamp

            var commit_id = common.commitIdFromCommit({
                commit_date: commit_date,
                spans: commit.spans
            });

            insert.run(commit_id, commit_date, JSON.stringify(commit.spans));

            return {commit_id: commit_id, commit_date: commit_date};
        });

        return {commit_id_and_date_array: commit_id_and_date_array};
    });
});


//
// READING
//
// Result is [{commit: {...}, reveals: [...]}, ...] in the same order as the
// commit_id_array asked for.  If nothing is revealed, reveals is [].
//

exports.generateHtmlFromCommitAndReveals = function (commit, reveal_array) {
    return common.generateHtmlFromCommitAndReveals(commit, reveal_array);
};

exports.getCommitsWithReveals = callbackify(function (commit_id_array) {
    throwIfNotNonEmptyArray(commit_id_array, 'commit_id_array');

    var db = getDatabase();

    var selectCommit = db.prepare(
        'SELECT commit_id, commit_date, spans FROM commits WHERE commit_id = ?'
    );
    var selectReveals = db.prepare(
        'SELECT sha256, salt, value, reveal_date FROM reveals'
        + ' WHERE commit_id = ? ORDER BY sha256'
    );

    return commit_id_array.map(function (commit_id) {
        var row = selectCommit.get(commit_id);
        if (!row) {
            throw ClientError('Request for non-existent commit_id.');
        }

        return {
            commit: {
                commit_id: row.commit_id,
                commit_date: row.commit_date,
                spans: JSON.parse(row.spans)
            },
            reveals: selectReveals.all(commit_id).map(function (reveal) {
                return Object.assign({}, reveal);  // drop null prototype
            })
        };
    });
});


//
// REVEALING
//
// Takes [{commit_id, reveal_array: [{salt, sha256, value}, ...]}, ...].
// Each reveal must hash correctly, fill in a placeholder of that commit, and
// not already be revealed.  Result is {reveal_date}.
//

exports.revealSecrets = callbackify(function (commit_id_with_reveals_array) {
    var reveal_date = new Date().toISOString();

    throwIfNotNonEmptyArray(
        commit_id_with_reveals_array, 'commit_id_with_reveals_array'
    );

    commit_id_with_reveals_array.forEach(function (item) {
        if (
            !isPlainObject(item)
            || !hasExactKeys(item, ['commit_id', 'reveal_array'])
        ) {
            throw ClientError(
                'commit_id_with_reveals has extra or missing keys'
            );
        }

        if (typeof item.commit_id !== 'string') {
            throw ClientError('commit_id should be a string');
        }

        throwIfNotNonEmptyArray(item.reveal_array, 'reveal_array');
        item.reveal_array.forEach(throwIfRevealIsMalformedOrLying);
    });

    return inTransaction(function (db) {
        var selectSpans = db.prepare(
            'SELECT spans FROM commits WHERE commit_id = ?'
        );
        var selectExisting = db.prepare(
            'SELECT 1 FROM reveals WHERE commit_id = ? AND sha256 = ?'
        );
        var insert = db.prepare(
            'INSERT INTO reveals'
            + ' (commit_id, sha256, salt, value, reveal_date)'
            + ' VALUES (?, ?, ?, ?, ?)'
        );

        commit_id_with_reveals_array.forEach(function (item) {
            var row = selectSpans.get(item.commit_id);
            if (!row) {
                throw ClientError('No commit with id ' + item.commit_id);
            }

            var spans = JSON.parse(row.spans);

            item.reveal_array.forEach(function (reveal) {
                // Make sure the hash matches a placeholder in the commit
                // (string spans have no .sha256)

                var matched = spans.some(function (span) {
                    return span.sha256 === reveal.sha256;
                });
                if (!matched) {
                    throw ClientError(
                        'A reveal hash matched no span in commit.'
                    );
                }

                if (selectExisting.get(item.commit_id, reveal.sha256)) {
                    throw ClientError(
                        'Redaction ' + reveal.sha256 + ' was already published.'
                    );
                }

                insert.run(
                    item.commit_id, reveal.sha256, reveal.salt, reveal.value,
                    reveal_date
                );
            });
        });

        return {reveal_date: reveal_date};
    });
});
