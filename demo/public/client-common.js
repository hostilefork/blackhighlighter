//
// client-common.js - Common JavaScript helpers for in-browser code
// Copyright (C) 2009-2026 HostileFork.com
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

// Loaded with a plain <script> tag; defines the global `clientCommon`.

var clientCommon = (function () {

    "use strict";

    var api = {
        //
        // STORE
        //
        // Where commits and reveals are kept: a blackhighlighter server, or
        // (when there isn't one) this browser's localStorage.  See config.js
        //

        isLocal: !demoConfig.server,

        store: demoConfig.server
            ? Blackhighlighter.serverStore(demoConfig.server)
            : Blackhighlighter.localStore('blackhighlighter-demo'),

        //
        // LINKS
        //
        // These are URLs that get exposed to end users, and as they are
        // already very long (base64 encodings of sha256) we try to keep
        // them brief as possible.  read.html?s=xxxx opens a letter on the
        // "show" tab, and read.html?v=xxxx on the "verify" tab.  They aren't
        // intrinsic to the Blackhighlighter widget, but are specific to the
        // demonstration sandbox.
        //

        makeShowUrl: function(commit_id) {
            return new URL('read.html?s=' + commit_id, document.baseURI).href;
        },

        makeVerifyUrl: function(commit_id) {
            return new URL('read.html?v=' + commit_id, document.baseURI).href;
        },

        //
        // TABS
        //
        // Wires up a container holding <ul class="tabs"> of <a href="#id">
        // links, and a panel element for each id.  The first tab starts out
        // shown.  Returns an object for switching and enabling tabs.
        //
        // onBeforeActivate(newId) is called before a switch, and
        // onActivate(newId) after the new panel is visible.
        //

        makeTabs: function(container, onBeforeActivate, onActivate) {
            var links = Array.from(container.querySelectorAll('ul.tabs a'));
            var ids = links.map(function (a) {
                return a.getAttribute('href').slice(1);
            });
            var activeId = null;

            function show(id) {
                ids.forEach(function (other, index) {
                    var isActive = (other === id);
                    document.getElementById(other).hidden = !isActive;
                    links[index].parentNode.classList.toggle('active', isActive);
                    links[index].setAttribute('aria-selected', isActive);
                });
                activeId = id;
            }

            var tabs = {
                ids: ids,

                active: function () {
                    return activeId;
                },

                activate: function (id) {
                    if (ids.indexOf(id) < 0) {
                        throw Error('No tab with id ' + id);
                    }
                    if (id === activeId) {
                        return;
                    }
                    if (onBeforeActivate) onBeforeActivate(id);
                    show(id);
                    if (onActivate) onActivate(id);
                },

                enable: function (id, enabled) {
                    var li = links[ids.indexOf(id)].parentNode;
                    li.classList.toggle('disabled', !enabled);
                    li.firstElementChild.setAttribute('aria-disabled', !enabled);
                },

                isEnabled: function (id) {
                    var li = links[ids.indexOf(id)].parentNode;
                    return !li.classList.contains('disabled');
                },

                next: function () {
                    tabs.activate(ids[ids.indexOf(activeId) + 1]);
                },

                previous: function () {
                    tabs.activate(ids[ids.indexOf(activeId) - 1]);
                }
            };

            links.forEach(function (a, index) {
                a.setAttribute('role', 'tab');
                a.addEventListener('click', function (event) {
                    event.preventDefault();
                    if (tabs.isEnabled(ids[index])) {
                        tabs.activate(ids[index]);
                    }
                });
            });

            show(ids[0]);
            return tabs;
        },


        //
        // ERROR DISPLAY
        //
        // Each tab has a hidden .error-display box with an .error-display-msg
        //

        // The error box has its own "Error:" label, so for Error objects
        // just show the message

        notifyAlertOnTab: function(tabname, err) {
            var tab = document.getElementById('tabs-' + tabname);
            tab.querySelector('.error-display-msg').textContent =
                (err instanceof Error) ? err.message : String(err);
            tab.querySelector('.error-display').hidden = false;
        },

        clearAlertOnTab: function(tabname) {
            var tab = document.getElementById('tabs-' + tabname);
            tab.querySelector('.error-display').hidden = true;
        },


        //
        // SELECTIONS
        //

        highlightAllOfElement: function(elm) {
            var range = document.createRange();
            range.selectNodeContents(elm);
            var selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
        },


        //
        // LAYOUT
        //
        // We want some leading text before the boxes containing data, but we
        // want them to be the same height on every tab so the boxes don't
        // jump around when switching.  Measure each one (temporarily showing
        // hidden tab panels, invisibly) and give them all the tallest height,
        // as a minimum so that text added later can't overflow.  Call again
        // if the text changes.
        //

        equalizeLeadingSections: function() {
            var leads = Array.from(document.querySelectorAll(
                '#tabs > div.tabs-content div.leading-section'
            ));

            var maxHeight = 0;
            leads.forEach(function (lead) {
                var panel = lead.closest('.tabs-content');
                var wasHidden = panel.hidden;
                if (wasHidden) {
                    panel.style.visibility = 'hidden';
                    panel.style.position = 'absolute';
                    panel.style.width = panel.parentNode.clientWidth + 'px';
                    panel.hidden = false;
                }
                lead.style.minHeight = '0';
                maxHeight = Math.max(maxHeight, lead.offsetHeight);
                if (wasHidden) {
                    panel.hidden = true;
                    panel.style.visibility = '';
                    panel.style.position = '';
                    panel.style.width = '';
                }
            });

            leads.forEach(function (lead) {
                lead.style.minHeight = maxHeight + 'px';
            });
        },

        // Make a textarea grow to fit its contents (it must be visible)

        autoGrow: function(textarea) {
            function fit() {
                if (textarea.offsetParent === null) {
                    return;  // hidden, can't measure
                }
                textarea.style.height = 'auto';
                textarea.style.height = textarea.scrollHeight + 'px';
            }
            textarea.addEventListener('input', fit);
            return fit;
        },


        // The blackhighlighter.org demo wraps up the Base64 of the certificate
        // in a specific way to be even more "email friendly".  It is probably
        // not of general enough use to include in the widget itself.

        wrapCertificate: function(verifyUrl, keyCount, certificate) {
            var certString = '';
            certString += '/* BEGIN BLACKHIGHLIGHTER CERTIFICATE' + '\n';
            certString += ' * This contains ' + keyCount;
            if (keyCount > 1) {
                certString += ' protections';
            } else {
                certString += ' protection';
            }
            certString += '\n';
            certString += ' * To use this, visit:' + '\n';
            certString += ' *' + '\n';
            certString += ' * ' + verifyUrl + '\n';
            certString += ' */' + '\n';

            certString += certificate + '\n';
            certString += '/* END BLACKHIGHLIGHTER CERTIFICATE */';

            return certString;
        },


        // The user is allowed to type in or paste certificates.  For reasons
        // of readability and to give users the ability to easily extract
        // individual certificates, we accept a lot of non-JSON-parser stuff
        // (like comments and arrays without commas).  This function tries to
        // reform the pseudo-JSON into valid JSON.

        tidyInputForJsonParser: function(pseudoJson) {
            if (typeof pseudoJson !== 'string') {
                throw Error('Passed a non-string into tidyInputForJsonParser');
            }

            var tidyJson = '';

            // start by removing comments and whitespace
            var inputLength = pseudoJson.length;
            var index = 0;
            var whitespacePending = false;
            var skipNext = false;
            var last = null;
            // NOTE: Internet Explorer doesn't allow array subscript access
            // e.g. psuedoJson[0] (?)
            var current = (inputLength > 0) ? pseudoJson.charAt(0) : null;
            var next = undefined;
            function pushCharacter(ch) {
                if (ch == ' ' || ch == '\t' || ch == '\n') {
                    whitespacePending = true;
                } else {
                    if (whitespacePending && (tidyJson !== '')) {
                        tidyJson += ' ';
                        whitespacePending = false;
                    }
                    tidyJson += ch;
                }
            }
            function pushWhitespace() {
                // strip out all whitespace...though we could collapse it
                if (false) {
                    whitespacePending = true;
                }
            }
            function skipNextCharacter() {
                skipNext = true;
            }

            var topmostBraceCount = 0;
            var braceDepth = 0;
            var commaFound = undefined;

            var stringType = null;
            var commentType = null;
            while (current !== null) {
                next = (index == inputLength-1)
                    ? null
                    : pseudoJson.charAt(index+1);

                if (skipNext) {

                    skipNext = false;

                } else if (commentType !== null) {

                    switch (commentType) {
                        case '//':
                            if (current == '\n') {
                                commentType = null;
                            }
                            break;

                        case '/*':
                            if (current == '*' && next == '/') {
                                skipNextCharacter();
                                commentType = null;
                            }
                            break;

                        default:
                            throw Error('Unknown comment type');
                    }

                } else if (stringType !== null) {

                    if (current == '\n') {
                        throw Error('End of line in middle of quote context');
                    }

                    if (current == '\\') {
                        if (next == stringType) {
                            // it's an escaped quote marker, so it needs to go
                            // into the output stream... go ahead and write the
                            // escape and the quote end and then skip the quote
                            // end so we don't see it in our next iteration and
                            // think it's a real quote ending
                            pushCharacter(current);
                            pushCharacter(next);
                            skipNextCharacter();
                        } else {
                            pushCharacter(current);
                        }
                    } else if (current == stringType) {
                        pushCharacter(current);
                        stringType = null;
                    } else {
                        pushCharacter(current);
                    }

                } else {

                    // general handling if not (yet) in a quote or in a string
                    switch (current) {
                        case '{':
                            if (braceDepth === 0) {
                                if (topmostBraceCount > 0) {
                                    if (!commaFound) {
                                        pushCharacter(',');
                                        pushWhitespace();
                                    }
                                    commaFound = undefined;
                                }
                                topmostBraceCount++;
                            }
                            braceDepth++;
                            pushCharacter(current);
                            break;

                        case ',':
                            if (commaFound !== undefined) {
                                commaFound = true;
                            }
                            pushCharacter(current);
                            break;

                        case '}':
                            if (braceDepth === 0) {
                                throw 'Bad brace nesting in Json input';
                            } else {
                                braceDepth--;
                                if (braceDepth === 0) {
                                    commaFound = false;
                                }
                            }
                            pushCharacter(current);
                            break;

                        case '"':
                        case "'":
                            stringType = current;
                            pushCharacter(current);
                            break;

                        case '/':
                            if (next == '*') {
                                commentType = '/*';
                                skipNextCharacter();
                            } else if (next == '/') {
                                commentType = '//';
                                skipNextCharacter();
                            } else {
                                pushCharacter(current);
                            }
                            break;

                        case '\n':
                        case ' ':
                        case '\t':
                            pushWhitespace();
                            break;

                        default:
                            pushCharacter(current);
                            break;
                    }
                }
                last = current;
                current = next;
                index++;
            }

            // if we have something like "{foo},{bar}", then ensure it has
            // brackets e.g. "[{foo},{bar}]"

            if (topmostBraceCount > 1) {
                if (tidyJson[0] != '[') {
                    tidyJson = '[' + tidyJson;
                }
                if (tidyJson[tidyJson.length-1] != ']') {
                    tidyJson = tidyJson + ']';
                }
            }

            return tidyJson;
        },


        // Because all we did was add comments, our unwrapping of certificates
        // is really just a call to the tidyJson function.  That's by design
        // currently, but there's not any real reason why it couldn't add
        // more boilerplate that wasn't a comment.

        unwrapCertificate: function(wrapped) {
            var tidyRevealText = api.tidyInputForJsonParser(wrapped);

            if (!tidyRevealText) {
                throw Error("No certificates provided.");
            }

            return tidyRevealText;
        },
    };

    // Some wording differs depending on whether there's a server: elements
    // with class local-store-note (hidden by default) are shown without one,
    // and those with class server-store-note are hidden

    if (api.isLocal) {
        document.querySelectorAll('.local-store-note').forEach(function (el) {
            el.hidden = false;
        });
        document.querySelectorAll('.server-store-note').forEach(function (el) {
            el.hidden = true;
        });
    }

    return api;
})();
