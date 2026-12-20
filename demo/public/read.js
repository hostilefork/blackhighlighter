//
// read.js - blackhighlighter supplemental javascript for reading/verifying letters.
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
    var bh = null;  // the Blackhighlighter widget, once the letter loads
    var commit_id = null;

    var byId = document.getElementById.bind(document);

    // The link is read.html?v=<commit_id> to start on the verify tab, or
    // read.html?s=<commit_id> to start on the show tab.  (Old-style /v/ and
    // /s/ links are redirected to these by the server.)

    var params = new URLSearchParams(document.location.search);
    var tabstate = params.has('v') ? 'verify' : 'show';
    commit_id = params.get('v') || params.get('s');

    var tabs = clientCommon.makeTabs(byId('tabs'), onTabSelect, onTabShown);

    // Until the letter has loaded there's nothing to show

    tabs.enable('tabs-show', false);
    tabs.enable('tabs-reveal', false);
    byId('verify-button').disabled = true;

    window.addEventListener('resize', clientCommon.equalizeLeadingSections);
    clientCommon.equalizeLeadingSections();

    var certificates = byId('certificates');
    var fitCertificates = clientCommon.autoGrow(certificates);

    function updateTabEnables() {
        if (!bh) {
            return;  // update hook fired during construction
        }

        tabs.enable('tabs-verify', true);
        tabs.enable('tabs-show', true);

        var protections = bh.getProtections();
        var haveProtections = Object.keys(protections).length > 0;

        tabs.enable('tabs-reveal', haveProtections);
        byId('buttons-show-before').hidden = haveProtections;
        byId('buttons-show-after').hidden = !haveProtections;
    }

    function onTabSelect(id) {
        switch (id) {
            case 'tabs-verify':
                clientCommon.clearAlertOnTab('verify');
                break;

            case 'tabs-show':
                document.querySelector('#tabs-show .textarea-wrapper')
                    .append(editor);
                bh.setMode('show');
                break;

            case 'tabs-reveal':
                clientCommon.clearAlertOnTab('reveal');
                document.querySelector('#tabs-reveal .textarea-wrapper')
                    .append(editor);
                bh.setMode('reveal');

                byId('json-reveal').textContent = JSON.stringify(
                    Object.values(bh.getProtections()), null, ' '
                );
                break;

            default:
                throw Error('no match for tab in read.js');
        }
    }

    function onTabShown(id) {
        if (id === 'tabs-verify') {
            fitCertificates();
            certificates.focus();
        }
    }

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

    byId('verify-button').addEventListener('click', function () {
        clientCommon.clearAlertOnTab('verify');

        var revealInput = certificates.value;

        if (Blackhighlighter.trimAllWhitespace(revealInput) === '') {
            // if they haven't typed anything into the box
            tabs.activate('tabs-show');
            return;
        }

        // Catch parsing errors and put them in an error message

        try {
            var certificate = Blackhighlighter.decodeCertificate(
                clientCommon.unwrapCertificate(revealInput)
            );

            if (certificate.commit_id !== commit_id) {
                throw Error(
                    "That certificate is for a different letter"
                    + " (or for a different version of this one)"
                );
            }

            bh.verify(certificate.reveals);
        }
        catch (err) {
            updateTabEnables();
            clientCommon.notifyAlertOnTab('verify', err);
            return;  // do not continue to next tab
        }

        updateTabEnables();
        certificates.value = '';
        tabs.activate('tabs-show');
    });

    byId('reveal-button').addEventListener('click', function () {
        tabs.enable('tabs-verify', false);
        tabs.enable('tabs-show', false);

        byId('progress-reveal').hidden = false;
        byId('buttons-reveal').hidden = true;
        byId('reveal-json-accordion').hidden = true;

        bh.reveal(clientCommon.store, function (err) {
            if (err) {
                clientCommon.notifyAlertOnTab('reveal', err);
                byId('buttons-reveal').hidden = false;
                byId('reveal-json-accordion').hidden = false;
                tabs.enable('tabs-verify', true);
                tabs.enable('tabs-show', true);

                // we only hide the progress bar in the error case, because
                // otherwise we want it to stick around until the
                // redirect has completed

                byId('progress-reveal').hidden = true;
                return;
            }

            // Go to the "show" page for this letter (reloading if that's
            // where we already are), which now includes the reveals

            var showUrl = clientCommon.makeShowUrl(commit_id);
            if (document.location.href === showUrl) {
                document.location.reload();
            }
            else {
                document.location.href = showUrl;
            }
        });
    });

    function showLoadError(err) {
        tabs.enable('tabs-show', false);
        tabs.enable('tabs-reveal', false);
        byId('buttons-verify').hidden = true;
        clientCommon.notifyAlertOnTab('verify', err);
    }

    if (!commit_id || !/^[0-9A-Za-z~_\-]+$/.test(commit_id)) {
        showLoadError(
            "This page needs a link to a letter, like the ones made on the"
            + " write page."
        );
        return;
    }

    // Fetch the commit and any public reveals, then start up the widget

    clientCommon.store.query([commit_id])
    .then(function (results) {
        var result = results[0];

        // In show mode the widget draws the letter, with the public reveals
        // filled in (after checking them against the commit)

        bh = new Blackhighlighter(editor, {
            mode: 'show',
            commit: result.commit,
            reveals: result.reveals,
            update: updateTabEnables
        });

        var date = new Date(result.commit.commit_date);
        byId('letter-date').textContent = isNaN(date)
            ? 'an unknown date'
            : date.toLocaleString();
        clientCommon.equalizeLeadingSections();  // the date may add a line

        updateTabEnables();
        byId('verify-button').disabled = false;

        if (tabstate === 'show') {
            tabs.activate('tabs-show');
        }
        else {
            // makeTabs() starts on the verify tab, but without the
            // switching hooks having run

            onTabSelect('tabs-verify');
            onTabShown('tabs-verify');
        }
    })
    .catch(function (err) {
        showLoadError('Could not load letter ' + commit_id + ': '
            + (err.message || err));
    });
})();
