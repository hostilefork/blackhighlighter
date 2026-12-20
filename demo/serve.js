//
// serve.js - serve the demo locally, laid out as it is when published
//
// The demo is plain static files.  When published (see the Pages workflow
// in the blackhighlighter repository), the widget's files are copied next to
// it under widget/.  This serves the same layout without copying anything:
//
//     node serve.js [port]
//
// The widget directory defaults to ../widget, and can be overridden with the
// WIDGET_DIR environment variable.
//

"use strict";

var http = require('node:http');
var fs = require('node:fs');
var path = require('node:path');

var port = Number(process.argv[2] || process.env.PORT || 8000);

var roots = {
    '/widget/': process.env.WIDGET_DIR || path.join(__dirname, '..', 'widget'),
    '/': __dirname
};

var types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.png': 'image/png',
    '.ico': 'image/x-icon'
};

http.createServer(function (req, res) {
    var urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (urlPath.endsWith('/')) {
        urlPath += 'index.html';
    }

    var prefix = Object.keys(roots).find(function (p) {
        return urlPath.startsWith(p);
    });
    var root = roots[prefix];
    var file = path.join(root, urlPath.slice(prefix.length));

    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)
        || !fs.statSync(file).isFile()
    ) {
        res.writeHead(404, {'Content-Type': 'text/plain'});
        res.end('Not found: ' + urlPath);
        return;
    }

    res.writeHead(200, {
        'Content-Type': types[path.extname(file)] || 'application/octet-stream'
    });
    fs.createReadStream(file).pipe(res);
}).listen(port, function () {
    console.log('Demo at http://localhost:' + port + '/');
});
