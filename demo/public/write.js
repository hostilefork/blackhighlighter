//
// write.js - blackhighlighter supplemental javascript for composing letters.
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

(function () {

    "use strict";

    var editor = document.getElementById('editor');
    var bh = null;  // the Blackhighlighter widget, created below

    var byId = document.getElementById.bind(document);

    var commitAccordion = byId('commit-json-accordion');
    var certificateDisplay = byId('json-protected');

    function highlightCertificateText() {
        clientCommon.highlightAllOfElement(certificateDisplay);
    }

    // Makes it easier to select certificate, but impossible to partially
    // select it.  Seems a good tradeoff.

    certificateDisplay.addEventListener('click', highlightCertificateText);

    // Bring tabs to life.  What happens on switching is in onTabSelect()

    var tabs = clientCommon.makeTabs(byId('tabs'), onTabSelect, onTabShown);

    // Disable tabs that we're not ready for

    tabs.enable('tabs-commit', false);

    window.addEventListener('resize', clientCommon.equalizeLeadingSections);
    clientCommon.equalizeLeadingSections();

    // For performance reasons, it isn't good to update the JSON preview of
    // the commit on every redact/unredact.  But if you have the JSON preview
    // open, you probably want to see it changing and are willing to pay for
    // the slower performance.  If it's closed you don't pay for it.

    function updateCommitPreviewIfNecessary() {
        if (!bh) {
            return;  // update hook fired during construction
        }

        var mode = bh.mode;
        var commit;

        if (mode === 'protect' && commitAccordion.open) {
            commit = bh.getCommit();
            byId('json-commit').textContent = JSON.stringify(commit, null, ' ');
        }

        if (mode === 'compose') {
            // not necessarily the best way to expose whether there is content
            // or not, but keeps us from having to make another API entry point

            commit = bh.getCommit();

            tabs.enable('tabs-protect', !!commit);
            document.querySelector('#tabs-compose button.next-step')
                .disabled = !commit;
        }
    }

    // We don't update the json commit during redactions for performance
    // reasons.  But if the user opens it, we do.

    commitAccordion.addEventListener('toggle', updateCommitPreviewIfNecessary);

    bh = new Blackhighlighter(editor, {
        mode: 'compose',
        update: updateCommitPreviewIfNecessary
    });
    editor.focus();

    // Currently the update hook fires on any textual update...

    updateCommitPreviewIfNecessary();

    window.addEventListener('beforeunload', function (event) {
        if (bh.mode === 'show' || bh.getCommit() !== null) {
            // After committing: make sure the certificates got saved.
            // Before committing: edits would be lost.  (Browsers show their
            // own generic wording for this prompt.)

            event.preventDefault();
            event.returnValue = '';
        }
    });

    function onTabShown(id) {
        if (id === 'tabs-compose') {
            editor.focus();
        }
        if (id === 'tabs-commit') {
            highlightCertificateText();
        }
    }

    function onTabSelect(id) {
        switch (id) {
            case 'tabs-compose':
                bh.setMode('compose');
                byId('compose-wrapper').append(editor);
                break;

            case 'tabs-protect':
                clientCommon.clearAlertOnTab('protect');
                bh.setMode('protect');
                updateCommitPreviewIfNecessary();
                byId('protect-wrapper').append(editor);
                break;

            case 'tabs-commit':
                certificateDisplay.textContent = '';

                // We don't clear the alert on the commit tab, because we only
                // switch to it one time in the workflow and we may have put
                // a warning up on it *prior* to showing it.

                if (bh.mode !== 'show') {
                    throw Error("Commit tab enabled but no commit made.");
                }

                var commit = bh.getCommit();
                var protections = Object.values(bh.getProtections());

                if (protections.length === 0) {
                    certificateDisplay.textContent =
                        "Note: No protections made, post is viewable in full.";
                }
                else {
                    certificateDisplay.textContent = clientCommon.wrapCertificate(
                        clientCommon.makeVerifyUrl(commit.commit_id),
                        protections.length,
                        Blackhighlighter.encodeCertificate(
                            commit.commit_id, protections
                        )
                    );
                }
                break;

            default:
                throw Error('no match for tab in write.js');
        }
    }

    // These can be used on anything, <a href="#"> or <button>...

    document.querySelectorAll('.previous-step').forEach(function (el) {
        el.addEventListener('click', function (event) {
            event.preventDefault();
            tabs.previous();
        });
    });

    document.querySelectorAll('.next-step').forEach(function (el) {
        el.addEventListener('click', function (event) {
            event.preventDefault();
            tabs.next();
        });
    });

    function finalizeCommitUI(err) {
        byId('progress-commit').hidden = true;

        if (err && !(err instanceof Blackhighlighter.TimestampError)) {
            // Since we didn't successfully commit the letter, bring
            // back the buttons

            byId('buttons-protect').hidden = false;
            commitAccordion.hidden = false;
            tabs.enable('tabs-compose', true);
            clientCommon.notifyAlertOnTab('protect', err);
            return;
        }

        // In the demo, we're not strict about timestamp skew... but as one
        // of the premises of blackhighlighter is that you are using this
        // to prove what-you-said-when, a bad timestamp hashed into the
        // commitment is an error worth noting.

        if (err) {
            clientCommon.notifyAlertOnTab('commit',
                'Although the commitment succeeded, the server signed the'
                + ' data using a timestamp of '
                + err.serverDate.toUTCString()
                + ", which is more than a minute off from your "
                + "machine's local time setting of "
                + err.clientDate.toUTCString()
                + ".  Don't pass on this URL unless that is acceptable!"
            );
        }

        var commit = bh.getCommit();
        var showUrl = clientCommon.makeShowUrl(commit.commit_id);

        var link = document.createElement('a');
        link.href = showUrl;
        link.target = '_blank';
        link.textContent = showUrl;
        byId('url-public').replaceChildren(link);

        tabs.enable('tabs-commit', true);
        tabs.activate('tabs-commit');
        tabs.enable('tabs-protect', false);
    }

    byId('commit-button').addEventListener('click', function () {
        if (bh.mode === 'show') {
            throw Error("Duplicate commit attempt detected.");
        }

        clientCommon.clearAlertOnTab('commit');

        // Hide the buttons so the user can't navigate away or click twice

        byId('buttons-protect').hidden = true;
        commitAccordion.hidden = true;
        byId('progress-commit').hidden = false;

        // don't allow tab switching back to compose or protect during the
        // request.  If request succeeds, we don't re-enable them because the
        // letter is readable at the post URL

        tabs.enable('tabs-compose', false);

        bh.commit(clientCommon.store, finalizeCommitUI);
    });
})();
