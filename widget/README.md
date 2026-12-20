### blackhighlighter widget

In 2009 the blackhighlighter system was somewhat monolithic, without any concept that you would be able to embed the widget onto sites other than blackhighlighter.com.  It was later roped off into a jQuery plugin providing "just the functionality" of giving the blackhighlighter behavior to a div on any page.  It is now plain JavaScript, with no dependencies.


### Dependencies

None.  Include the script and stylesheet, and the global `Blackhighlighter` is defined:

    <link rel="stylesheet" href="blackhighlighter-widget.css">
    <script src="blackhighlighter-widget.js"></script>

You can also `require()` the file in Node.js, if all you want is the common functions (hashing, the canonical form of commits, generating the HTML for a letter).  These don't touch the DOM, and are used by the blackhighlighter server.


### API

A widget is always created on an existing `div`:

    var bh = new Blackhighlighter(document.getElementById('myid'), {
        mode: 'compose',
        update: function (bh) { /* called when the content changes */ }
    });

There are four "modes" for a widget: `compose`, `protect`, `show`, and `reveal`.  The behaviors of these modes are laid out methodically in the sandbox demo.  The widget can switch modes in place:

    bh.setMode('protect');

To start a widget on an existing letter, pass `mode: 'show'` with the `commit` and any public `reveals` (as returned by the server's query).  The widget draws the letter itself.

Methods on a widget:

* `bh.mode` - the current mode
* `bh.getCommit()` - the commit (`null` in compose mode if there's no content)
* `bh.getProtections(includeMasked)` - protections, keyed by hash
* `bh.getReveals()` - public reveals, keyed by hash
* `bh.verify(reveals)` - check reveals from a certificate and show them (throws a `Blackhighlighter.ClientError` if they're invalid)
* `bh.commit(base_url, callback)` - post the commit to the server
* `bh.reveal(base_url, callback)` - publish the verified protections
* `bh.destroy()`

Functions on the class itself:

* `Blackhighlighter.encodeCertificate(commit_id, reveals)` and `Blackhighlighter.decodeCertificate(string)`
* `Blackhighlighter.makeCommitments(widgets, base_url, callback)` and `Blackhighlighter.revealSecrets(widgets, base_url, callback)` - commit or reveal several widgets together
* The shared functions, e.g. `Blackhighlighter.hashOfReveal()`, `Blackhighlighter.trimAllWhitespace()`, and the error types `ClientError` and `TimestampError`

Details are subject to change, and feedback is welcome.


### Minification

There is no automatic toolchain step for minification.  If someone expresses interest in this as a priority, I'll add it.

https://github.com/hostilefork/blackhighlighter/issues/40
