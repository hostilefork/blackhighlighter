//
// letters.js - list of the letters stored in this browser (when no server)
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

    var byId = document.getElementById.bind(document);

    clientCommon.makeTabs(byId('tabs'));

    // With a server there's nothing stored in the browser to list (the
    // server-store-note paragraph says so)

    if (!clientCommon.isLocal) {
        return;
    }

    var store = clientCommon.store;
    var list = byId('letters-list');

    // A one-line preview of the public text: protected parts are shown as
    // blocks.  (CSS cuts long ones off with an ellipsis.)

    function previewOf(commit) {
        return commit.spans.map(function (span) {
            return (typeof span === 'string') ? span : '███';
        }).join('').replace(/\s+/g, ' ').trim();
    }

    function makeItem(result) {
        var commit = result.commit;

        var link = document.createElement('a');
        link.className = 'letter-preview';
        link.href = clientCommon.makeShowUrl(commit.commit_id);
        link.textContent = previewOf(commit) || '(empty)';
        link.title = link.textContent;

        var date = document.createElement('span');
        date.className = 'letter-date';
        date.textContent = new Date(commit.commit_date).toLocaleString();

        var remove = document.createElement('button');
        remove.textContent = 'Delete';
        remove.addEventListener('click', function () {
            store.remove(commit.commit_id);
            refresh();
        });

        var item = document.createElement('li');
        item.append(link, date, remove);
        return item;
    }

    function refresh() {
        var commit_ids = store.list();

        list.hidden = (commit_ids.length === 0);
        byId('letters-none').hidden = (commit_ids.length !== 0);

        if (commit_ids.length === 0) {
            list.replaceChildren();
            return;
        }

        store.query(commit_ids).then(
            function (results) {
                list.replaceChildren.apply(list, results.map(makeItem));
            },
            function (err) {
                clientCommon.notifyAlertOnTab('letters', err);
            }
        );
    }

    refresh();
})();
