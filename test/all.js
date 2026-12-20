//
// test/all.js
// Copyright (C) 2009-2014 HostileFork.com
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
// common code between the client and server lives inside the widget's file.
// Loaded from Node, it skips the browser parts and just returns those.
//

var common = require('../widget/blackhighlighter-widget.js');

var blackhighlighter = require('../blackhighlighter.js');


// DATA FORMAT NOTES
//
// See http://blackhighlighter.hostilefork.com
// "PublicOne PublicTwo [HiddenOne] PublicThree [HiddenTwo] PublicFour"
//
// The client sends a commit of just the spans.  Each protected part is
// replaced by its length in characters and a hash (see reveals below):
//
// { "spans": [
//      "PublicOne PublicTwo ",
//      { "display_length": 9, "sha256": "Mpm0JwFJZ2LD-vWq2yJXDeMX8rk7awn4vWjwzLRQLjM~" },
//      " PublicThree ",
//      { "display_length": 9, "sha256": "q_MhBu6t2ccSkPxq_0ckOSD7CMmQr30DP8zDbSi_hkQ~" },
//      " PublicFour\n"
//  ] }
//
// The server adds a commit_date (an ISO 8601 string), and the commit_id
// is the SHA-256 hash of the canonical JSON of {commit_date, spans} (see
// canonicalJsonFromCommit()).  It's stored in the SQLite database's
// commits table under that commit_id.  Hashes are Base64 using the URL-safe
// alphabet, with `~` in place of `=` padding.
//
// We must be able to check that the server doesn't change the content
// of the commit out from under you.  Additionally, a client who *only*
// has been given a URL needs to be able to do this check.  Since the URL
// contains the commit_id, the client can recompute the hash of what the
// server sends back and compare.
//
// (Note: Because letters without redactions do not have reveal
// certificates, the only thing differentiating two unredacted letters
// is the commit_date.  Hence the client cannot know the actual URL
// until after the server has decided the commit time.)
//
// A reveal (or "protection", before it's revealed) has the hidden value
// and a random salt, and its sha256 is the hash of salt + value (as UTF-8):
//
// {
//     "value": "HiddenOne",
//     "salt": "84483aa391a502ded0baad464bb8e908",
//     "sha256": "Mpm0JwFJZ2LD-vWq2yJXDeMX8rk7awn4vWjwzLRQLjM~"
// }
//
// A certificate is Base64 of the JSON {commit_id, reveals: [...]}.  To
// reveal publicly, the client sends [{commit_id, reveal_array: [...]}],
// and the server checks each hash against the commit's placeholders before
// storing it in the reveals table with a reveal_date.
//
// (The values above are the test vectors used below.)


// using assert passed to the test function that just logs failures
exports['test that logs all failures'] = function(assert) {

    assert.equal(1 + 1, 2, 'sanity check: 1 + 1 != 2');

    var commit = {
        "spans": [
            "PublicOne PublicTwo ",
            {
                "display_length": 9,
                "sha256": "Mpm0JwFJZ2LD-vWq2yJXDeMX8rk7awn4vWjwzLRQLjM~"
            },
            " PublicThree ",
            {
                "display_length": 9,
                "sha256": "q_MhBu6t2ccSkPxq_0ckOSD7CMmQr30DP8zDbSi_hkQ~"
            },
            " PublicFour\n" 
        ],
        "commit_date" : "2014-07-28T15:04:57.172Z"
    };

    // REVIEW: this is the certificate; make certificate checking a test
    // that can be done independent of widget
    var certificate =
"ewogImNvbW1pdF9pZCI6ICJZRXFWSHJWVUR2ZzVvNmxyRnlqZzZpbWxsSlBySlBqcW45cnZGcDVr" +
"QXdnfiIsCiAicmV2ZWFscyI6IFsKICB7CiAgICJ2YWx1ZSI6ICJIaWRkZW5PbmUiLAogICAic2Fs" +
"dCI6ICI4NDQ4M2FhMzkxYTUwMmRlZDBiYWFkNDY0YmI4ZTkwOCIsCiAgICJzaGEyNTYiOiAiTXBt" +
"MEp3RkpaMkxELXZXcTJ5SlhEZU1YOHJrN2F3bjR2V2p3ekxSUUxqTX4iCiAgfSwKICB7CiAgICJ2" +
"YWx1ZSI6ICJIaWRkZW5Ud28iLAogICAic2FsdCI6ICI5OTI0NDM5ZDU0MzA0OTBhOGE0MzBjYzAz" +
"YjRkZDZiYiIsCiAgICJzaGEyNTYiOiAicV9NaEJ1NnQyY2NTa1B4cV8wY2tPU0Q3Q01tUXIzMERQ" +
"OHpEYlNpX2hrUX4iCiAgfQogXQp9";

/* END BLACKHIGHLIGHTER CERTIFICATE */

    assert.equal(
        common.commitIdFromCommit(commit),
        "YEqVHrVUDvg5o6lrFyjg6imllJPrJPjqn9rvFp5kAwg~",
        'commit ID invariance test'
    );

    // Each reveal must hash (salt + value) to the placeholder it fills, and
    // changing the hidden value must change the hash.  (Until 2026 the hash
    // read a nonexistent field, so any value "verified" against its salt.)

    var reveals = [{"value": "HiddenOne", "salt": "84483aa391a502ded0baad464bb8e908"}, {"value": "HiddenTwo", "salt": "9924439d5430490a8a430cc03b4dd6bb"}];

    assert.equal(
        common.hashOfReveal(reveals[0]), commit.spans[1].sha256,
        'reveal hash matches placeholder'
    );
    assert.equal(
        common.hashOfReveal(reveals[1]), commit.spans[3].sha256,
        'second reveal hash matches placeholder'
    );
    assert.notEqual(
        common.hashOfReveal({salt: reveals[0].salt, value: 'Forged'}),
        commit.spans[1].sha256,
        'tampered reveal value must not verify'
    );

    // Hashing must use UTF-8 bytes; characters above U+00FF used to be
    // truncated to their low byte, making these two collide.

    assert.notEqual(
        common.hashOfReveal({salt: 'x', value: '\u20AC'}),
        common.hashOfReveal({salt: 'x', value: '\u00AC'}),
        'non-Latin-1 characters hash distinctly'
    );
}


// Round trip through the server-side storage (in-memory SQLite database)

exports['test commit, read, and reveal on the server'] = function(assert) {

    blackhighlighter.configure({databasePath: ':memory:'});

    function call(fn, arg) {  // the API is callback-style, but synchronous
        var result;
        fn(arg, function (err, res) {
            if (err) throw err;
            result = res;
        });
        return result;
    }

    function callExpectingClientError(fn, arg, message) {
        var error = null;
        fn(arg, function (err) { error = err; });
        assert.ok(error instanceof blackhighlighter.ClientError, message);
    }

    var secret = {salt: 'a1b2c3', value: 'Secret \u20AC'};
    secret.sha256 = common.hashOfReveal(secret);

    var spans = [
        'Public ', {display_length: 8, sha256: secret.sha256}, ' text\n'
    ];

    var committed = call(blackhighlighter.makeCommitments, [{spans: spans}]);
    var commit_id = committed.commit_id_and_date_array[0].commit_id;
    var commit_date = committed.commit_id_and_date_array[0].commit_date;

    assert.equal(
        commit_id,
        common.commitIdFromCommit({commit_date: commit_date, spans: spans}),
        'server commit_id matches what the client would calculate'
    );

    var read = call(blackhighlighter.getCommitsWithReveals, [commit_id]);
    assert.deepEqual(read[0].commit.spans, spans, 'spans read back intact');
    assert.deepEqual(read[0].reveals, [], 'nothing revealed yet');

    callExpectingClientError(
        blackhighlighter.revealSecrets,
        [{commit_id: commit_id, reveal_array: [
            {salt: secret.salt, value: 'Forged', sha256: secret.sha256}
        ]}],
        'server rejects a reveal whose value does not match the hash'
    );

    callExpectingClientError(
        blackhighlighter.makeCommitments,
        [{spans: spans, extra: 'junk'}],
        'server rejects malformed commits with a ClientError'
    );

    call(blackhighlighter.revealSecrets,
        [{commit_id: commit_id, reveal_array: [secret]}]
    );

    read = call(blackhighlighter.getCommitsWithReveals, [commit_id]);
    assert.equal(read[0].reveals.length, 1, 'one reveal stored');
    assert.equal(read[0].reveals[0].value, secret.value, 'reveal value kept');

    callExpectingClientError(
        blackhighlighter.revealSecrets,
        [{commit_id: commit_id, reveal_array: [secret]}],
        'the same redaction cannot be revealed twice'
    );

    callExpectingClientError(
        blackhighlighter.getCommitsWithReveals,
        ['no-such-commit'],
        'reading an unknown commit_id is a ClientError'
    );
};


// Run with Node's built-in test runner (`node --test` or `npm test`).  The
// npm package named "test" that this used to rely on is now something else.

if (module == require.main) {
    var nodeTest = require('node:test');
    var assert = require('node:assert');

    Object.keys(exports).forEach(function (name) {
        nodeTest(name, function () {
            exports[name](assert);
        });
    });
}
