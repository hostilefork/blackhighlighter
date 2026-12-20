//
// blackhighlighter-widget.js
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


////////////////////////////////////////////////////////////////////////////////


    //
    // MODULE PATTERN
    //
    // In a browser, loading this with a <script> tag defines the global
    // `Blackhighlighter` (the widget class, which also carries the shared
    // functions like Blackhighlighter.hashOfReveal).
    //
    // In Node.js, require() gives just the shared functions, which the
    // server uses for its hashing and validation.
    //

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    }
    else {
        root.Blackhighlighter = factory();
    }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {

    // http://stackoverflow.com/questions/1335851/
    // http://stackoverflow.com/questions/4462478/

    "use strict";

////////////////////////////////////////////////////////////////////////////////


    //
    // BASE64 ENCODE AND DECODE
    //
    // To reduce dependencies, we include this safe and suggested Base64
    // implementation directly into the file.  There are functions btoa() and
    // atob() in most major browsers, and a "polyfill" available:
    //
    //     https://github.com/davidchambers/Base64.js
    //
    // "it's best to use the native functions and polyfill rather than include
    // a library that introduces a new API."
    //
    //     http://stackoverflow.com/questions/246801/#comment34178292_247261
    //
    // However the mozilla docs emphasize there are some bugs ("issues") in
    // the standard anyway.  So given that it's very little code, having a
    // copy embedded gives browser compatibility and takes care of those bugs.
    //

    /*\
    |*|
    |*|  Base64 / binary data / UTF-8 strings utilities
    |*|
    |*|  https://developer.mozilla.org/en-US/docs/Web/JavaScript/Base64_encoding_and_decoding
    |*|
    \*/

    /* Array of bytes to base64 string decoding */

    function b64ToUint6 (nChr) {

      return nChr > 64 && nChr < 91 ?
          nChr - 65
        : nChr > 96 && nChr < 123 ?
          nChr - 71
        : nChr > 47 && nChr < 58 ?
          nChr + 4
        : nChr === 43 ?
          62
        : nChr === 47 ?
          63
        :
          0;

    }

    function base64DecToArr (sBase64, nBlocksSize) {

      var
        sB64Enc = sBase64.replace(/[^A-Za-z0-9\+\/]/g, ""), nInLen = sB64Enc.length,
        nOutLen = nBlocksSize ? Math.ceil((nInLen * 3 + 1 >> 2) / nBlocksSize) * nBlocksSize : nInLen * 3 + 1 >> 2, taBytes = new Uint8Array(nOutLen);

      for (var nMod3, nMod4, nUint24 = 0, nOutIdx = 0, nInIdx = 0; nInIdx < nInLen; nInIdx++) {
        nMod4 = nInIdx & 3;
        nUint24 |= b64ToUint6(sB64Enc.charCodeAt(nInIdx)) << 18 - 6 * nMod4;
        if (nMod4 === 3 || nInLen - nInIdx === 1) {
          for (nMod3 = 0; nMod3 < 3 && nOutIdx < nOutLen; nMod3++, nOutIdx++) {
            taBytes[nOutIdx] = nUint24 >>> (16 >>> nMod3 & 24) & 255;
          }
          nUint24 = 0;

        }
      }

      return taBytes;
    }

    /* Base64 string to array encoding */

    function uint6ToB64 (nUint6) {

      return nUint6 < 26 ?
          nUint6 + 65
        : nUint6 < 52 ?
          nUint6 + 71
        : nUint6 < 62 ?
          nUint6 - 4
        : nUint6 === 62 ?
          43
        : nUint6 === 63 ?
          47
        :
          65;

    }

    function base64EncArr (aBytes) {

      var nMod3 = 2, sB64Enc = "";

      for (var nLen = aBytes.length, nUint24 = 0, nIdx = 0; nIdx < nLen; nIdx++) {
        nMod3 = nIdx % 3;
        if (nIdx > 0 && (nIdx * 4 / 3) % 76 === 0) { sB64Enc += "\r\n"; }
        nUint24 |= aBytes[nIdx] << (16 >>> nMod3 & 24);
        if (nMod3 === 2 || aBytes.length - nIdx === 1) {
          sB64Enc += String.fromCharCode(uint6ToB64(nUint24 >>> 18 & 63), uint6ToB64(nUint24 >>> 12 & 63), uint6ToB64(nUint24 >>> 6 & 63), uint6ToB64(nUint24 & 63));
          nUint24 = 0;
        }
      }

      return sB64Enc.substr(0, sB64Enc.length - 2 + nMod3) + (nMod3 === 2 ? '' : nMod3 === 1 ? '=' : '==');

    }

    /* UTF-8 array to DOMString and vice versa */

    function UTF8ArrToStr (aBytes) {

      var sView = "";

      for (var nPart, nLen = aBytes.length, nIdx = 0; nIdx < nLen; nIdx++) {
        nPart = aBytes[nIdx];
        sView += String.fromCharCode(
          nPart > 251 && nPart < 254 && nIdx + 5 < nLen ? /* six bytes */
            /* (nPart - 252 << 32) is not possible in ECMAScript! So...: */
            (nPart - 252) * 1073741824 + (aBytes[++nIdx] - 128 << 24) + (aBytes[++nIdx] - 128 << 18) + (aBytes[++nIdx] - 128 << 12) + (aBytes[++nIdx] - 128 << 6) + aBytes[++nIdx] - 128
          : nPart > 247 && nPart < 252 && nIdx + 4 < nLen ? /* five bytes */
            (nPart - 248 << 24) + (aBytes[++nIdx] - 128 << 18) + (aBytes[++nIdx] - 128 << 12) + (aBytes[++nIdx] - 128 << 6) + aBytes[++nIdx] - 128
          : nPart > 239 && nPart < 248 && nIdx + 3 < nLen ? /* four bytes */
            (nPart - 240 << 18) + (aBytes[++nIdx] - 128 << 12) + (aBytes[++nIdx] - 128 << 6) + aBytes[++nIdx] - 128
          : nPart > 223 && nPart < 240 && nIdx + 2 < nLen ? /* three bytes */
            (nPart - 224 << 12) + (aBytes[++nIdx] - 128 << 6) + aBytes[++nIdx] - 128
          : nPart > 191 && nPart < 224 && nIdx + 1 < nLen ? /* two bytes */
            (nPart - 192 << 6) + aBytes[++nIdx] - 128
          : /* nPart < 127 ? */ /* one byte */
            nPart
        );
      }

      return sView;

    }

    function strToUTF8Arr (sDOMStr) {

      var aBytes, nChr, nStrLen = sDOMStr.length, nArrLen = 0;

      /* mapping... */

      for (var nMapIdx = 0; nMapIdx < nStrLen; nMapIdx++) {
        nChr = sDOMStr.charCodeAt(nMapIdx);
        nArrLen += nChr < 0x80 ? 1 : nChr < 0x800 ? 2 : nChr < 0x10000 ? 3 : nChr < 0x200000 ? 4 : nChr < 0x4000000 ? 5 : 6;
      }

      aBytes = new Uint8Array(nArrLen);

      /* transcription... */

      for (var nIdx = 0, nChrIdx = 0; nIdx < nArrLen; nChrIdx++) {
        nChr = sDOMStr.charCodeAt(nChrIdx);
        if (nChr < 128) {
          /* one byte */
          aBytes[nIdx++] = nChr;
        } else if (nChr < 0x800) {
          /* two bytes */
          aBytes[nIdx++] = 192 + (nChr >>> 6);
          aBytes[nIdx++] = 128 + (nChr & 63);
        } else if (nChr < 0x10000) {
          /* three bytes */
          aBytes[nIdx++] = 224 + (nChr >>> 12);
          aBytes[nIdx++] = 128 + (nChr >>> 6 & 63);
          aBytes[nIdx++] = 128 + (nChr & 63);
        } else if (nChr < 0x200000) {
          /* four bytes */
          aBytes[nIdx++] = 240 + (nChr >>> 18);
          aBytes[nIdx++] = 128 + (nChr >>> 12 & 63);
          aBytes[nIdx++] = 128 + (nChr >>> 6 & 63);
          aBytes[nIdx++] = 128 + (nChr & 63);
        } else if (nChr < 0x4000000) {
          /* five bytes */
          aBytes[nIdx++] = 248 + (nChr >>> 24);
          aBytes[nIdx++] = 128 + (nChr >>> 18 & 63);
          aBytes[nIdx++] = 128 + (nChr >>> 12 & 63);
          aBytes[nIdx++] = 128 + (nChr >>> 6 & 63);
          aBytes[nIdx++] = 128 + (nChr & 63);
        } else /* if (nChr <= 0x7fffffff) */ {
          /* six bytes */
          aBytes[nIdx++] = 252 + /* (nChr >>> 32) is not possible in ECMAScript! So...: */ (nChr / 1073741824);
          aBytes[nIdx++] = 128 + (nChr >>> 24 & 63);
          aBytes[nIdx++] = 128 + (nChr >>> 18 & 63);
          aBytes[nIdx++] = 128 + (nChr >>> 12 & 63);
          aBytes[nIdx++] = 128 + (nChr >>> 6 & 63);
          aBytes[nIdx++] = 128 + (nChr & 63);
        }
      }

      return aBytes;
    }


////////////////////////////////////////////////////////////////////////////////


    //
    // SHA256 DIGEST CALCULATION
    //
    // To reduce dependencies, we include this SHA256 implementation which
    // is... um... I guess it's okay.  It seems to agree with the Node.JS
    // crypto calculations anyway; and it's small.
    //

    /* A JavaScript implementation of the Secure Hash Algorithm, SHA-256
     * Version 0.3 Copyright Angel Marin 2003-2004 - http://anmar.eu.org/
     * Distributed under the BSD License
     * Some bits taken from Paul Johnston's SHA-1 implementation
     */
    var chrsz = 8;  /* bits per input character. 8 - ASCII; 16 - Unicode  */
    function safe_add (x, y) {
      var lsw = (x & 0xFFFF) + (y & 0xFFFF);
      var msw = (x >> 16) + (y >> 16) + (lsw >> 16);
      return (msw << 16) | (lsw & 0xFFFF);
    }
    function S (X, n) {return ( X >>> n ) | (X << (32 - n));}
    function R (X, n) {return ( X >>> n );}
    function Ch(x, y, z) {return ((x & y) ^ ((~x) & z));}
    function Maj(x, y, z) {return ((x & y) ^ (x & z) ^ (y & z));}
    function Sigma0256(x) {return (S(x, 2) ^ S(x, 13) ^ S(x, 22));}
    function Sigma1256(x) {return (S(x, 6) ^ S(x, 11) ^ S(x, 25));}
    function Gamma0256(x) {return (S(x, 7) ^ S(x, 18) ^ R(x, 3));}
    function Gamma1256(x) {return (S(x, 17) ^ S(x, 19) ^ R(x, 10));}
    function core_sha256 (m, l) {
        var K = new Array(0x428A2F98,0x71374491,0xB5C0FBCF,0xE9B5DBA5,0x3956C25B,0x59F111F1,0x923F82A4,0xAB1C5ED5,0xD807AA98,0x12835B01,0x243185BE,0x550C7DC3,0x72BE5D74,0x80DEB1FE,0x9BDC06A7,0xC19BF174,0xE49B69C1,0xEFBE4786,0xFC19DC6,0x240CA1CC,0x2DE92C6F,0x4A7484AA,0x5CB0A9DC,0x76F988DA,0x983E5152,0xA831C66D,0xB00327C8,0xBF597FC7,0xC6E00BF3,0xD5A79147,0x6CA6351,0x14292967,0x27B70A85,0x2E1B2138,0x4D2C6DFC,0x53380D13,0x650A7354,0x766A0ABB,0x81C2C92E,0x92722C85,0xA2BFE8A1,0xA81A664B,0xC24B8B70,0xC76C51A3,0xD192E819,0xD6990624,0xF40E3585,0x106AA070,0x19A4C116,0x1E376C08,0x2748774C,0x34B0BCB5,0x391C0CB3,0x4ED8AA4A,0x5B9CCA4F,0x682E6FF3,0x748F82EE,0x78A5636F,0x84C87814,0x8CC70208,0x90BEFFFA,0xA4506CEB,0xBEF9A3F7,0xC67178F2);
        var HASH = new Array(0x6A09E667, 0xBB67AE85, 0x3C6EF372, 0xA54FF53A, 0x510E527F, 0x9B05688C, 0x1F83D9AB, 0x5BE0CD19);
        var W = new Array(64);
        var a, b, c, d, e, f, g, h, i, j;
        var T1, T2;
        /* append padding */
        m[l >> 5] |= 0x80 << (24 - l % 32);
        m[((l + 64 >> 9) << 4) + 15] = l;
        for ( var i = 0; i<m.length; i+=16 ) {
            a = HASH[0]; b = HASH[1]; c = HASH[2]; d = HASH[3]; e = HASH[4]; f = HASH[5]; g = HASH[6]; h = HASH[7];
            for ( var j = 0; j<64; j++) {
                if (j < 16) W[j] = m[j + i];
                else W[j] = safe_add(safe_add(safe_add(Gamma1256(W[j - 2]), W[j - 7]), Gamma0256(W[j - 15])), W[j - 16]);
                T1 = safe_add(safe_add(safe_add(safe_add(h, Sigma1256(e)), Ch(e, f, g)), K[j]), W[j]);
                T2 = safe_add(Sigma0256(a), Maj(a, b, c));
                h = g; g = f; f = e; e = safe_add(d, T1); d = c; c = b; b = a; a = safe_add(T1, T2);
            }
            HASH[0] = safe_add(a, HASH[0]); HASH[1] = safe_add(b, HASH[1]); HASH[2] = safe_add(c, HASH[2]); HASH[3] = safe_add(d, HASH[3]); HASH[4] = safe_add(e, HASH[4]); HASH[5] = safe_add(f, HASH[5]); HASH[6] = safe_add(g, HASH[6]); HASH[7] = safe_add(h, HASH[7]);
        }
        return HASH;
    }
    function str2binb (str) {
      var bin = Array();
      var mask = (1 << chrsz) - 1;
      for(var i = 0; i < str.length * chrsz; i += chrsz)
        bin[i>>5] |= (str.charCodeAt(i / chrsz) & mask) << (24 - i%32);
      return bin;
    }
    function binb2hex (binarray) {
      var hexcase = 0; /* hex output format. 0 - lowercase; 1 - uppercase */
      var hex_tab = hexcase ? "0123456789ABCDEF" : "0123456789abcdef";
      var str = "";
      for (var i = 0; i < binarray.length * 4; i++) {
        str += hex_tab.charAt((binarray[i>>2] >> ((3 - i%4)*8+4)) & 0xF) + hex_tab.charAt((binarray[i>>2] >> ((3 - i%4)*8  )) & 0xF);
      }
      return str;
    }
    function hex_sha256(s){return binb2hex(core_sha256(str2binb(s),s.length * chrsz));}


////////////////////////////////////////////////////////////////////////////////


    //
    // BASE64 + SHA256
    //
    // The strange internal format used by the SHA256 calculation represents
    // the hash as an array of 8 integers.  We want to turn that into an
    // array of bytes so we can Base64 encode it.
    //
    // Also, the default encoding for Base64 is not safe to use in URLs.
    // This does the suggested substitutions:
    //
    //     '+' => '-'
    //     '/' => '_'
    //     '=' => '~'
    //
    // http://stackoverflow.com/a/5835352/211160
    //

    function intToByteArray(/*int*/num) {
        if ((num & 0xFFFFFFFF) != num) {
            throw Error("Integer out of range for intToByteArray");
        }
        // SHA-256 words are big-endian, so most significant byte first.  (This
        // was little-endian before, which gave a byte-swapped digest that no
        // standard SHA-256 tool would agree with.)

        var data = [];
        for (var i = 0; i < 4; i++) {
            data[i] = (num >>> ((3 - i) * 8)) & 0xff;
        }
        return data;
    }

    // The SHA-256 code above treats each JavaScript character as one byte
    // (chrsz = 8), so anything above U+00FF would get truncated to its low
    // byte...meaning e.g. "€" (U+20AC) and "¬" (U+00AC) hashed the same.
    // Encode the string as UTF-8 first, giving one character per byte.

    function utf8ByteString(s) {
        var bytes = new TextEncoder().encode(s);
        var out = '';
        for (var i = 0; i < bytes.length; i++) {
            out += String.fromCharCode(bytes[i]);
        }
        return out;
    }

    function urlencode_base64_sha256(str) {
        var s = utf8ByteString(str);
        var binb = core_sha256(str2binb(s),s.length * chrsz);
        var bytes = [];
        for (var i = 0; i < binb.length; i++) {
            // http://stackoverflow.com/a/1374131/211160
            bytes.push.apply(bytes, intToByteArray(binb[i]));
        }
        var str = base64EncArr(bytes);
        str = str.replace(/\+/g, '-');
        str = str.replace(/\//g, '_');
        str = str.replace(/=/g, '~');
        return str;
    }


////////////////////////////////////////////////////////////////////////////////


    //
    // HTML ESCAPING
    //
    // A native implementation that can be used in shared code between the
    // widget and the server.
    //
    // http://stackoverflow.com/a/12034334/211160
    //

    var entityMap = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': '&quot;',
        "'": '&#39;',
        "/": '&#x2F;'
    };

    function escapeHtmlNativeJS (string) {
        return String(string).replace(/[&<>"'\/]/g, function (s) {
            return entityMap[s];
        });
    }


////////////////////////////////////////////////////////////////////////////////


    // Better to use these constants than test against "magic numbers"
    //
    // http://safalra.com/web-design/javascript/dom-node-type-constants/
    //
    // http://en.wikipedia.org/wiki/Document_Object_Model

    var Node = {
        ELEMENT_NODE: 1,
        ATTRIBUTE_NODE: 2,
        TEXT_NODE: 3,
        CDATA_SECTION_NODE: 4,
        ENTITY_REFERENCE_NODE: 5,
        ENTITY_NODE: 6,
        PROCESSING_INSTRUCTION_NODE: 7,
        COMMENT_NODE: 8,
        DOCUMENT_NODE: 9,
        DOCUMENT_TYPE_NODE: 10,
        DOCUMENT_FRAGMENT_NODE: 11,
        NOTATION_NODE: 12
    };


////////////////////////////////////////////////////////////////////////////////


    //
    // CUSTOM ERRORS
    //
    // http://blog.hostilefork.com/error-handling-internal-badrequest-node/
    //
    // Note that `captureStackTrace` is V8 specific (Chrome, Node)
    // http://www.devthought.com/2011/12/22/a-string-is-not-an-error/
    //

    function ClientError (msg) {
        if (!(this instanceof ClientError)) {
            return new ClientError(msg);
        }

        Error.call(this);
        this.message = msg;
        
        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, ClientError);
        }
    };

    ClientError.prototype.__proto__ = Error.prototype;
    ClientError.prototype.name = 'ClientError';


    function TimestampError(serverDate, clientDate) {
        if (!(this instanceof TimestampError)) {
            return new TimestampError(serverDate, clientDate);
        }

        Error.call(this);
        this.serverDate = serverDate;
        this.clientDate = clientDate;

        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, TimestampError);
        }
    };

    TimestampError.prototype.__proto__ = Error.prototype;
    TimestampError.prototype.name = 'TimestampError';
    TimestampError.prototype.toString = function () {
        return 'TimestampError: Server signed data with timestamp '
            + this.serverDate.toUTCString()
            + " which is off by more than a minute from "
            + this.clientDate.toUTCString();
    }


    // http://stackoverflow.com/a/24876472/211160

    function MultipleError(errs) {
        if (!(this instanceof MultipleError)) {
            return new MultipleError(errs);
        }

        Error.call(this);
        this.errs = errs;

        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, MultipleError);
        }
    };

    MultipleError.prototype.__proto__ = Error.prototype;
    MultipleError.prototype.name = 'MultipleError';
    MultipleError.prototype.toString = function () {
        return 'MultipleError: [\n\t' + this.errs.join(',\n\t') + '\n]';
    }


////////////////////////////////////////////////////////////////////////////////


    //
    // EXPORTED API
    //
    // These are the functions shared between the browser and the server
    // (hashing, the canonical form of commits, generating the HTML for a
    // letter).  In Node.js, require() returns just this object.  In the
    // browser they are also available on the widget class, for instance as
    // Blackhighlighter.hashOfReveal().
    //
    // Since the server has no DOM:
    //
    //       **** THIS SECTION MUST NOT USE THE DOM (document, etc.) ****
    //

    var exports = {

        // Custom error classes

        'ClientError': ClientError,

        'TimestampError': TimestampError,

        'MultipleError': MultipleError,

        // API points, base_url should be passed in the constructor and not
        // repeated, see:
        //
        // https://github.com/hostilefork/blackhighlighter/issues/57
        // https://github.com/hostilefork/blackhighlighter/issues/55

        makeCommitUrl: function(base_url) {
            return base_url + 'commit/';
        },

        makeRevealUrl: function(base_url) {
            return base_url + 'reveal/';
        },


        //
        // UUID
        // http://en.wikipedia.org/wiki/UUID
        //

        generateRandomUUID: function() {
            // 128 bits of random data is the size of a Uuid.  This is used
            // as the salt for each protection, so it must be unguessable:
            // otherwise short secrets could be brute-forced from the hash.
            // Math.random() is not a cryptographic generator, so use the
            // Web Crypto one (available in browsers and in Node.js 19+).

            var words = new Uint16Array(8);
            globalThis.crypto.getRandomValues(words);
            var next = 0;

            function fourHex(count) {
                var ret = '';
                for (var index = 0; index < (count ? count : 1); index++) {
                    ret += (0x10000 + words[next++]).toString(16).substring(1);
                }
                return ret;
            }

            return (
                fourHex(2) + '-'
                + fourHex() + '-'
                + fourHex() + '-'
                + fourHex() + '-'
                + fourHex(3)
            );
        },

        stripHyphensFromUUID: function(uuid) {
            // standard Uuid format contains hyphens to improve readability
            // freebase and other systems that use Uuids in URLs don't have
            // the hyphens

            return uuid.replace(/-/g, '');
        },


        //
        // TYPE DETECTION
        //
        // REVIEW: Use better approaches?  Something like this?
        //  http://mattsnider.com/javascript/type-detection/
        //  http://mattsnider.com/core/type-detection-revisited/
        //

        isWhitespace: function(charToCheck) {
            // http://www.somacon.com/p355.php
            // added non-breaking space

            var whitespaceChars = ' \t\n\r\f\u00A0';
            return (whitespaceChars.indexOf(charToCheck) != -1);
        },

        //
        // JAVASCRIPT HELPERS
        //

        escapeNonBreakingSpacesInString: function(str) {
            // UNICODE \u00A0 is not escaped by JSON.stringify

            var nbspSplit = str.split('\u00A0');
            if (nbspSplit.length == 1) {
                return str;
            }

            var ret = nbspSplit[0];
            for (
                var nbspSplitIndex = 1;
                nbspSplitIndex < nbspSplit.length;
                nbspSplitIndex++
            ) {
                ret += '\\' + 'u00A0';
                ret += nbspSplit[nbspSplitIndex];
            }

            return ret;
        },

        // http://www.somacon.com/p355.php

        trimLeadingWhitespace: function(str) {
            var k = 0;
            while ((k < str.length) && this.isWhitespace(str.charAt(k))) {
                k++;
            }
            return str.substring(k, str.length);
        },

        trimTrailingWhitespace: function(str) {
            var j = str.length-1;
            while ((j >= 0) && this.isWhitespace(str.charAt(j))) {
                j--;
            }
            return str.substring(0, j + 1);
        },

        trimAllWhitespace: function(str) {
            return this.trimLeadingWhitespace(this.trimTrailingWhitespace(str));
        },


        // See ../test/all.js for notes on JSON format and tests

        canonicalJsonFromCommit: function(commit) {
            // There are some things to consider here regarding Unicode
            // Normalization and "Canonical JSON":
            // 
            // https://github.com/hostilefork/blackhighlighter/issues/56

            var result = '{"commit_date":';
            result += JSON.stringify(commit.commit_date);
            result += ',';

            var isFirstSpan = true;
            result += '"spans":[';
            for (var index = 0; index < commit.spans.length; index++) {
                var span = commit.spans[index];

                if (isFirstSpan) {
                    isFirstSpan = false;
                }
                else {
                    result += ',';
                }

                // Native test for string, no libraries
                // http://stackoverflow.com/a/9436948/211160

                if (typeof span == 'string' || span instanceof String) {
                    // We want to turn single quotes into \", etc.
                    // for our canonical representation

                    result += JSON.stringify(span);
                }
                else {
                    result += '["display_length":';
                    result += span.display_length.toString(10);
                    result += ',';
                    result += '"sha256":';
                    result += JSON.stringify(span.sha256);
                    result += ']';
                }
            }
            result += ']}';
            return result;
        },

        commitIdFromCommit: function(commit) {
            return urlencode_base64_sha256(this.canonicalJsonFromCommit(commit));
        },

        hashOfReveal: function(reveal) {
            // Protections and reveals keep the hidden text in `value`.  From
            // 2014 until this fix this read `reveal.contents` (undefined), so
            // the hash was of salt + "undefined" and didn't bind the text!

            return urlencode_base64_sha256(reveal.salt + reveal.value);
        },

        generateHtmlFromCommitAndReveals: function (commit, reveal_array) {
            // https://github.com/hostilefork/blackhighlighter/issues/53

            // u'\u00A0' is the non breaking space
            // ...it should be preserved in db strings via UTF8
            
            // REVIEW: for each one that has been unredacted make
            // a hovery bit so that you can get a tip on when it was made public?
            // how will auditing be done?

            // http://documentcloud.github.com/underscore/#groupBy

            var revealsByHash = {};
            for (var index = 0; index < reveal_array.length; index++) {
                var reveal = reveal_array[index];

                if (revealsByHash[reveal.sha256] != null)
                    throw Error("More than one reveal for the same hash.");

                revealsByHash[reveal.sha256] = reveal_array[index];
            }
                
            var result = '';

            // The commits and reveals contain just ordinary text as
            // JavaScript strings, so "a < b" is legal.  But what we're
            // making here needs to be raw HTML in the template, to get
            // the spans and divs and such for the redaction in the
            // blacked-out bits.  We have to escape the span using
            // native JavaScript in this set of common exports.

            for (var index = 0; index < commit.spans.length; index++) {
                var commitSpan = commit.spans[index];

                if (
                    typeof commitSpan == 'string'
                    || commitSpan instanceof String
                ) {
                    commitSpan = escapeHtmlNativeJS(commitSpan);

                    // Also, line breaks must be converted to br nodes

                    result += commitSpan.split('\n').join('<br />');
                }
                else {
                    if (revealsByHash[commitSpan.sha256]) {
                        var reveal = revealsByHash[commitSpan.sha256];
                        result += '<span class="placeholder revealed">'
                            + '<span class="placeholder-sha256">'
                            + escapeHtmlNativeJS(commitSpan.sha256)
                            + '</span>'
                            + escapeHtmlNativeJS(reveal.value)
                            + '</span>';
                    }
                    else {                
                        var display_length = parseInt(
                            commitSpan.display_length, 10
                        );

                        // http://stackoverflow.com/a/1877479/211160

                        var placeholderString = Array(
                            display_length + 1
                        ).join('?');
                        
                        // REVIEW: use hex digest as title for query, or do
                        // something more clever?  we could add a method onto
                        // the element or keep a sidestructure

                        var placeholder = 
                            '<span class="placeholder protected">'
                            + '<span class="placeholder-sha256">'
                            + escapeHtmlNativeJS(commitSpan.sha256)
                            + '</span>'
                            + placeholderString 
                            + '</span>';

                        result += placeholder;
                    }
                }
            }

            return result;
        }
    };

    // In Node.js there is no DOM, so all we want is the shared exports

    if (typeof document === 'undefined') {
        return exports;
    }


////////////////////////////////////////////////////////////////////////////////


    //
    // DOM HELPERS
    //

    var TEXT_NODE = 3;
    var ELEMENT_NODE = 1;

    function isTag (node, tag) {
        return !!node
            && node.nodeType === ELEMENT_NODE
            && node.tagName.toLowerCase() === tag;
    }

    function hasClass (node, cls) {
        return !!node
            && node.nodeType === ELEMENT_NODE
            && node.classList.contains(cls);
    }

    // Replace an element with its own contents

    function unwrap (element) {
        element.replaceWith.apply(element, Array.from(element.childNodes));
    }

    // Wrap a run of sibling nodes in a new <div>

    function wrapAllInDiv (nodes) {
        if (nodes.length === 0) {
            return;
        }
        var div = document.createElement('div');
        nodes[0].before(div);
        div.append.apply(div, nodes);
    }

    // Count of preceding siblings (including text nodes)

    function indexIncludingTextNodes (node) {
        var n = 0;
        while ((node = node.previousSibling)) {
            n++;
        }
        return n;
    }

    function placeholderHash (span) {
        var hashSpan = span.querySelector('span.placeholder-sha256');
        return hashSpan ? hashSpan.textContent : '';
    }

    function placeholderSpans (root) {
        return root.querySelectorAll('span.placeholder');
    }

    function deepClone (obj) {
        return JSON.parse(JSON.stringify(obj));
    }


////////////////////////////////////////////////////////////////////////////////


    //
    // INSTANCE INITIALIZATION
    //
    // While there is a DOM element in the tree representing the
    // contenteditable div, there is also a separate object representing the
    // properties of a blackhighlighter instance attached to that div:
    //
    //     var bh = new Blackhighlighter(div, {mode: 'compose'});
    //
    // The instance lasts until you call bh.destroy()
    //
    // Options are:
    //
    //     mode: 'compose' (the default), 'protect', or 'show'
    //     commit: the commit to show (required for, and only for, 'show')
    //     reveals: publicly revealed protections for the commit, if any
    //     update: function(bh) called whenever content or protections change
    //

    var registry = new WeakMap();  // div => Blackhighlighter instance

    var Blackhighlighter = function (div, opts) {
        if (!(this instanceof Blackhighlighter)) {
            throw ClientError("Use: new Blackhighlighter(div, options)");
        }

        if (registry.has(div)) {
            throw ClientError("That div already has a Blackhighlighter");
        }

        opts = Object.assign({
            mode: 'compose',
            commit: null,
            reveals: null,
            update: null
        }, opts);

        var instance = this;

        instance.div = div;
        registry.set(div, instance);

        div.classList.add("blackhighlighter");

        if (opts.mode === 'show') {
            if (!opts.commit) {
                throw ClientError("Starting a blackhighlighter in show mode requires a commit in the options");
            }
            instance.commit = opts.commit;
        }
        else {
            if (opts.commit) {
                throw ClientError("Can't start a compose/protect blackhighlighter with a commit");
            }

            if (opts.reveals) {
                throw ClientError("Can't start a compose/protect blackhighlighter with reveals");
            }
        }

        // Protections are local reveals in the show/reveal modes

        instance.protections = {};
        instance.reveals = {};

        instance._onUpdate = opts.update;

        // Listeners are bound once, so they can be removed again later

        instance._listeners = {
            input: instance.update.bind(instance),
            click: instance._clickListener.bind(instance),
            inkOn: instance._inkOnListener.bind(instance),
            inkOff: instance._inkOffListener.bind(instance)
        };

        // When the content of the text area is modified, we want to give
        // an update notification to clients of the widget.

        div.addEventListener('input', instance._listeners.input);

        // Clicks on placeholder spans (to protect, unprotect, or mask) are
        // all handled by one listener on the div.

        div.addEventListener('click', instance._listeners.click);

        // Set the mode (needs the commit/protections to update titles)

        instance.setMode(opts.mode, true);

        // In show mode, draw the letter.  Any public reveals are checked
        // against the commit's hashes, like any other certificate.

        if (opts.mode === 'show') {
            var seen = {};
            (opts.reveals || []).forEach(function (reveal) {
                if (reveal.sha256 in seen) {
                    throw ClientError("Duplicate reveal hash passed into blackhighlighter");
                }
                seen[reveal.sha256] = true;
            });

            instance.seeProtections(opts.reveals || [], true);
        }
    };


////////////////////////////////////////////////////////////////////////////////


    Blackhighlighter.prototype = {

        // Notify the client (if it asked) that things have changed: text has
        // been typed, or something was protected or unprotected.

        update: function() {
            if (this._onUpdate) {
                this._onUpdate.call(this.div, this);
            }
        },

        // Tears down the widget on the div

        destroy: function() {
            var div = this.div;

            clearInterval(this.blinkTimer);

            div.removeEventListener('input', this._listeners.input);
            div.removeEventListener('click', this._listeners.click);
            div.removeEventListener('mousedown', this._listeners.inkOn);
            div.removeEventListener('mouseup', this._listeners.inkOff);
            div.removeEventListener('mouseleave', this._listeners.inkOff);

            div.removeAttribute('contenteditable');
            div.classList.remove(
                'blackhighlighter',
                'blackhighlighter-' + this.mode,
                'blackhighlighter-ink'
            );

            registry.delete(div);
        },

        _clickListener: function(event) {
            var span = event.target.closest('span.placeholder');
            if (!span || !this.div.contains(span)) {
                return;
            }

            if (this.mode === 'protect') {
                if (span.classList.contains('protected')) {
                    this._clearUserSelection();
                    this._unprotectSpan(span);
                    this.update();
                }
                else if (span.classList.contains('suggested')) {
                    this._clearUserSelection();
                    this._takeSuggestion(span);
                    this.update();
                }
            }
            else if (
                (this.mode === 'show' || this.mode === 'reveal')
                && span.classList.contains('verified')
            ) {
                event.preventDefault();
                this._toggleMask(span);
            }
        },


////////////////////////////////////////////////////////////////////////////////


        //
        // MODE TRANSITIONS
        //

        //
        // Suggestions should be done with an API.
        // https://github.com/hostilefork/blackhighlighter/issues/60
        //

        _addSuggestionsRecursive: function(node) {

            var lastPushWasText = false;

            // re-interleave the splits and matches...which goes first depends
            // on whether the match was at the first position.

            function pushSuggestSpan(str) {
                var span = document.createElement('span');
                span.className = 'placeholder suggested';
                span.textContent = str;
                node.before(span);

                lastPushWasText = false;
            }

            function pushTextNode(str) {
                if (lastPushWasText) {
                    throw Error("Pushed two text nodes in a row, need normalization for that.");
                }
                if (str !== '') {
                    node.before(document.createTextNode(str));
                    lastPushWasText = true;
                }
            }

            // search all textnodes that aren't under protected spans

            switch (node.nodeType) {
                case TEXT_NODE:
                    var strData = node.data;

                    var regexEmail = /[0-9a-zA-Z]+@[0-9a-zA-Z]+[\.][0-9a-zA-Z]+[\.]?[0-9a-zA-Z]+/g;
                    var firstMatchPos = strData.search(regexEmail);

                    if (firstMatchPos == -1) {
                        // no matches, leave node alone

                        break;
                    }

                    var splitArray = strData.split(regexEmail);

                    // reset lastIndex so we find first match again

                    regexEmail.lastIndex = 0;

                    var matchArray = strData.match(regexEmail);

                    var matchIndex = 0;
                    var splitIndex = 0;

                    // the split array has an empty string at the start if
                    // the text begins with a match; prune it off.

                    if (splitArray[0] === '') {
                        splitIndex++;
                    }

                    while (
                        (matchIndex < matchArray.length)
                        && (splitIndex < splitArray.length)
                    ) {
                        if (firstMatchPos == 0) {
                            pushSuggestSpan(matchArray[matchIndex++]);
                            pushTextNode(splitArray[splitIndex++]);
                        }
                        else {
                            pushTextNode(splitArray[splitIndex++]);
                            pushSuggestSpan(matchArray[matchIndex++]);
                        }
                    }

                    if (firstMatchPos === 0) {
                        if (matchIndex < matchArray.length) {
                            pushSuggestSpan(matchArray[matchIndex++]);
                        }
                    }
                    else {
                        if (splitIndex < splitArray.length) {
                            pushTextNode(splitArray[splitIndex++]);
                        }
                    }

                    if (
                        (splitIndex != splitArray.length)
                        || (matchIndex != matchArray.length)
                    ) {
                        throw Error("Unreachable condition in regular expression matcher for addProtectSuggestions.");
                    }

                    node.remove();
                    break;

                case ELEMENT_NODE:
                    if (!isTag(node, 'span') || !hasClass(node, 'protected')) {
                        var child = node.firstChild;
                        while (child) {
                            var next = child.nextSibling;
                            this._addSuggestionsRecursive(child);
                            child = next;
                        }
                    }
                    break;

                default:
                    break;
            }
        },

        // IE did strange behaviors for the DOM element's normalize() function
        // such as wrapping text nodes in divs sometimes (?)  This
        // re-implementation is more explicit and avoids bugs with that.
        //
        // http://stackoverflow.com/a/22339405/211160

        _safeNormalize: function (element) {
            function collectTextNodes(textNode) {
                // while there are text siblings, concatenate into the first

                while (textNode.nextSibling) {
                    var next = textNode.nextSibling;
                    if (
                        next.nodeType == Node.TEXT_NODE
                        || next.nodeType == Node.CDATA_SECTION_NODE
                    ) {
                        textNode.nodeValue += next.nodeValue;
                        textNode.parentNode.removeChild(next);
                    }
                    else {
                        // Stop if not a text node

                        return;
                    }
                }
            }

            var node = element.firstChild;

            // Traverse siblings, call normalise for elements and
            // collectTextNodes for text nodes

            while (node && node.nextSibling) {
                if (node.nodeType == ELEMENT_NODE) {
                    this._safeNormalize(node);
                }
                else if (node.nodeType == TEXT_NODE) {
                    collectTextNodes(node);
                }
                node = node.nextSibling;
            }
        },

        _removeSuggestions: function() {
            var instance = this;
            this.div.querySelectorAll('span.suggested').forEach(function (span) {
                var parent = span.parentNode;
                unwrap(span);
                instance._safeNormalize(parent);
            });
        },

        _canonizeContent: function() {
            var instance = this;
            var div = this.div;

            // First canonize all the <p> tags for browsers that make them into
            // <div> instead. As you might expect, an easy thing to change is
            // hard; tags on elements can't change without disrupting content.
            //
            // Note we lose any attributes that may have been attached to the
            // paragraph.  As we're going for canon, that's not a bad thing in
            // this case...in fact we should probably strip *more* information!
            //
            // http://stackoverflow.com/a/1695200/211160

            div.querySelectorAll('p').forEach(function (oldP) {
                var newDiv = document.createElement('div');
                newDiv.append.apply(newDiv, Array.from(oldP.childNodes));
                oldP.replaceWith(newDiv);
            });

            // If there are no divs or br at all, then wrap the whole thing up
            // into one single div.

            if (!div.querySelector('div, br')) {
                wrapAllInDiv(Array.from(div.childNodes));
            }

            // Due to wacky behavior of the ::selection pseudoclass, a custom
            // selection color will not apply to any *empty space* that crosses
            // line breaks.  This looks ugly.  There are other reasons for
            // canonizing the input so there are only <div></div> sections
            // with no <br> (simplifies later processing), so it's worth
            // doing regardless of this quirk.

            // Hard to canonize any arbitrary input here, because you can't
            // (for instance) blindly transform all <div>foo</div> into foo<br>
            // So this is an attempt to "make it work".  Common pattern in the
            // contenteditable implementions looks to begin the container
            // with something not in a div, with things after that put into
            // divs...which causes a break similar to as if it was in a div.
            // So account for that one, at least.

            var contents = div.childNodes;
            if (
                (contents.length >= 2)
                && !isTag(contents[0], 'div')
                && isTag(contents[1], 'div')
            ) {
                wrapAllInDiv([contents[0]]);
            }

            // After that let's flatten, and hope for the best.  Flatten by
            // putting content before, break after, and remove.

            div.querySelectorAll('div').forEach(function (el) {
                el.after(document.createElement('br'));
                if (!(el.childNodes.length == 1 && isTag(el.firstChild, 'br'))) {
                    el.before.apply(el, Array.from(el.childNodes));
                }
                el.remove();
            });

            // Now we recover the structure adapting code from StackOverflow
            //
            // http://stackoverflow.com/q/18494385/211160

            var set = [];
            Array.from(div.childNodes).forEach(function (cur) {
                if (isTag(cur, 'br')) {
                    if (set.length > 0) {
                        wrapAllInDiv(set);
                        cur.remove();
                    }
                    else {
                        // An actual line break.  Wrap in a div so that we
                        // don't have content as a direct child of the
                        // contenteditble (causes ugly selection UI)

                        var hack = document.createElement('div');
                        hack.className = 'nbsp-spacing-hack';
                        hack.textContent = ' ';
                        cur.replaceWith(hack);
                    }
                    set = [];
                }
                else {
                    set.push(cur);
                }
            });
            wrapAllInDiv(set);

            // We want only text nodes or to preserve any protection spans.
            // There may be things other than these that made it into
            // the contenteditable, even with our pasting filter.  Example:
            // IE has a "feature" where it will always turn things that
            // look like hyperlinks or email addresses into anchors.
            //
            //   http://drupal.org/node/191644

            Array.from(div.childNodes).forEach(function (subDiv) {
                if (!isTag(subDiv, 'div')) {
                    throw Error("Canonization produced non-div toplevel elem");
                }

                // Only look at the non-text nodes...

                Array.from(subDiv.children).forEach(function (child) {
                    if (!isTag(child, 'span') && !hasClass(child, 'placeholder')) {
                        child.replaceWith(
                            document.createTextNode(child.textContent)
                        );
                    }
                });

                instance._safeNormalize(subDiv);
            });

            // Do text nodes need any processing in the canonization?
            // https://github.com/hostilefork/blackhighlighter/issues/61
        },

        _decanonizeContent: function() {
            var instance = this;

            // One simple way to decanonize is just to leave the first element
            // outside of a div, with all the successive elements keeping their
            // divs and wrapping actual breaks in divs.  This is what webkit
            // seems to do, and if it weren't for the selection stuff I'd have
            // left it be.
            //
            // If only custom selection color wasn't so fickle :-/

            Array.from(this.div.children).forEach(function (el, idx) {
                if (isTag(el, 'div') && hasClass(el, 'nbsp-spacing-hack')) {
                    el.replaceChildren(document.createElement('br'));
                    el.classList.remove('nbsp-spacing-hack');
                }
                if (isTag(el, 'div') && (idx == 0)) {
                    el.before.apply(el, Array.from(el.childNodes));
                    el.remove();
                }
                instance._safeNormalize(el);

                // Just leave it otherwise.
            });
        },

        setMode: function(newMode, initializing) {
            var div = this.div;
            var oldMode = undefined;

            if (!initializing) {
                oldMode = this.mode;
                if (oldMode == newMode) {
                    return;
                }

                switch (oldMode) {
                    case 'compose': {
                        div.setAttribute('contenteditable', 'false');
                        div.classList.remove('blackhighlighter-compose');
                        break;
                    }

                    case 'protect': {
                        div.classList.remove('blackhighlighter-protect');
                        div.removeEventListener('mousedown', this._listeners.inkOn);
                        div.removeEventListener('mouseup', this._listeners.inkOff);
                        div.removeEventListener('mouseleave', this._listeners.inkOff);

                        // Just in case it got stuck somehow :-/

                        div.classList.remove('blackhighlighter-ink');

                        this._removeSuggestions();
                        this._decanonizeContent();
                        break;
                    }

                    case 'show': {
                        div.classList.remove('blackhighlighter-show');
                        break;
                    }

                    case 'reveal': {
                        div.classList.remove('blackhighlighter-reveal');

                        clearInterval(this.blinkTimer);

                        div.querySelectorAll('.placeholder.verified.unmasked')
                            .forEach(function (span) {
                                span.style.backgroundColor = '';
                            });
                        break;
                    }

                    default:
                        throw Error("Invalid blackhighlighter mode found.");
                }
            }

            // Invariant: no classes we've added here should be applied
            // If we use this routine to cleanup, we may need to tolerate
            // a shutdown where we don't apply anything.  Content is
            // decanonized from our internal form to whatever the browser
            // likes best for non-blackhighlighter divs.

            switch (newMode) {
                case 'compose': {
                    if (!initializing && (oldMode !== 'protect')) {
                        throw ClientError("Can only go from protect to compose.");
                    }

                    div.setAttribute('contenteditable', 'true');
                    div.classList.add('blackhighlighter-compose');
                    break;
                }

                case 'protect': {
                    if (!initializing && (oldMode !== 'compose')) {
                        throw ClientError("Can only go from compose to protect.");
                    }

                    div.classList.add('blackhighlighter-protect');
                    this._canonizeContent();

                    // Selection changes are finalized by selected, or mouseup?
                    // What do we really want to capture here?

                    div.addEventListener('mousedown', this._listeners.inkOn);

                    // We have to track leaves, because mouseups get lost if
                    // you leave the area, even briefly.  Better solution?
                    //
                    // http://stackoverflow.com/a/12348816/211160

                    div.addEventListener('mouseup', this._listeners.inkOff);
                    div.addEventListener('mouseleave', this._listeners.inkOff);

                    this._addSuggestionsRecursive(div);
                    break;
                }

                case 'show':
                    // If we came from the old mode that was either a "compose"
                    // or a "protect", then we've just committed, and have to
                    // generate the HTML for the commit.  (When starting in
                    // show mode, the constructor draws it.)

                    if ((oldMode == 'compose') || (oldMode == 'protect')) {
                        div.innerHTML = exports.generateHtmlFromCommitAndReveals(
                            this.commit, []
                        );
                    }

                    div.classList.add('blackhighlighter-show');
                    break;

                case 'reveal':
                    if (oldMode !== 'show') {
                        throw ClientError("Can only go from show to reveal.");
                    }
                    div.classList.add('blackhighlighter-reveal');

                    // Blink the verified (and unmasked) protections red, as
                    // those are what will be revealed

                    var isRed = false;
                    this.blinkTimer = setInterval(function () {
                        div.querySelectorAll('.placeholder.verified.unmasked')
                            .forEach(function (span) {
                                span.style.backgroundColor =
                                    isRed ? '' : 'transparent';
                            });
                        isRed = !isRed;
                    }, 800);
                    break;

                default:
                    throw ClientError(
                        "Invalid mode passed to setMode: " + newMode
                    );
            }

            this.mode = newMode;

            this._updateSpanTitles(placeholderSpans(div));
        },


////////////////////////////////////////////////////////////////////////////////


        //
        // PROTECT MODE
        //

        // We seem to get empty text nodes for some reason, at least in Firefox
        //
        // REVIEW: Why are these showing up?  Is it this?
        //
        // http://markmail.org/message/uuoieaafwn6h6gxz
        // http://reference.sitepoint.com/javascript/Node/normalize

        _killEmptyTextNodesRecursivePreorder: function(node) {
            var instance = this;

            if (node.nodeType == TEXT_NODE && !node.data) {
                node.remove();
            }
            else {
                Array.from(node.childNodes).forEach(function (child) {
                    instance._killEmptyTextNodesRecursivePreorder(child);
                });
            }
        },

        _normalizeProtectionsInSubtree: function(elm) {
            var instance = this;

            // Normalize protected spans so that ones sitting adjacent to each
            // other are unified into a single protected span

            var deleteSpans = [];
            elm.querySelectorAll('span.protected').forEach(function (span) {
                var current = span.nextSibling;
                while (isTag(current, 'span') && hasClass(current, 'protected')) {
                    span.append.apply(span, Array.from(current.childNodes));
                    instance._safeNormalize(span);
                    deleteSpans.push(current);
                    current = current.nextSibling;
                }
            });
            deleteSpans.forEach(function (span) {
                span.remove();
            });
        },

        _unprotectSpan: function(span) {
            if (this.mode !== 'protect') {
                throw Error("Can't unprotect span outside of protect mode");
            }
            if (!hasClass(span, 'protected')) {
                throw Error("trying to unprotect a non-protected span");
            }

            var parent = span.parentNode;
            unwrap(span);

            // Merge all text nodes under the parent

            this._safeNormalize(parent);
            this._killEmptyTextNodesRecursivePreorder(parent);
        },

        _clearUserSelection: function() {
            window.getSelection().removeAllRanges();
        },

        _takeSuggestionNoNormalize: function(span) {
            // We do this during an enumeration, and normalizing would
            // disrupt the enumeration.

            if (this.mode !== 'protect') {
                throw Error("Can't take protect suggestion outside of protect mode");
            }
            if (!hasClass(span, 'suggested')) {
                throw Error("trying to take non-suggested span");
            }

            span.classList.remove('suggested');
            span.classList.add('protected');

            this._updateSpanTitles([span]);
        },

        _takeSuggestion: function(span) {
            var parent = span.parentNode;
            this._takeSuggestionNoNormalize(span);
            this._normalizeProtectionsInSubtree(parent);
        },

        _makeProtectedSpan: function(str) {
            if (!str) {
                throw Error("Empty string passed to _makeProtectedSpan");
            }
            var span = document.createElement('span');
            span.className = 'placeholder protected';
            span.textContent = str;
            this._updateSpanTitles([span]);
            return span;
        },

        _inkOnListener: function(event) {
            this.div.classList.add('blackhighlighter-ink');
        },

        _protectRangeIfApplicable: function(range) {
            var instance = this;

            var startContainer = range.startContainer;
            var endContainer = range.endContainer;

            // If the common ancestor of the selection is not inside the
            // blackhighlighter div, then some amount of the selection is
            // outside.  A decision needs to be made about how to handle this,
            // currently ignore.  See:
            //
            // https://github.com/hostilefork/blackhighlighter/issues/30

            if (!this.div.contains(range.commonAncestorContainer)) {
                return false;
            }

            // Though it may seem that you'd always be selecting the text node
            // in the span instead of the span itself, a selection can have
            // the span as the container.  Use the contents and hope for the
            // best.

            if (isTag(startContainer, 'span')) {
                if (startContainer.childNodes.length != 1) {
                    throw Error("Unexpected span length in selection.");
                }
                startContainer = startContainer.firstChild;
                if (startContainer.nodeType !== TEXT_NODE) {
                    throw Error("Unexpected span contents in selection.");
                }
            }

            if (isTag(endContainer, 'span')) {
                if (endContainer.childNodes.length != 1) {
                    throw Error("Unexpected span length in selection.");
                }
                endContainer = endContainer.firstChild;
                if (endContainer.nodeType !== TEXT_NODE) {
                    throw Error("Unexpected span contents in selection.");
                }
            }

            // SANITY CHECK!
            //
            // After normalization, the structure of the blackhighlighter
            // has been changed to where all selections should be within
            // sibling divs, or inside a span in one of those divs.
            //
            // Before we start making ANY changes, make sure this is the
            // case, and throw an error if not.
            //
            // Note: we allow a depth of one span.  Even if a mouse click
            // would generally be intercepted by a protected span to unprotect
            // first, they can still drag a selection into one and end it
            // there.  Same for the suggested spans.  Also, we don't know what
            // alternative UI or programmatic API might have been used to
            // make the selection... so if it's valid, we should accept it
            // even if it's not clear how the UI could have gotten that way.

            function containingDiv(node) {
                if (node.nodeType === TEXT_NODE) {
                    node = node.parentNode;
                    if (isTag(node, 'span')) {
                        node = node.parentNode;
                    }
                }
                return node;
            }

            var startDiv = containingDiv(startContainer);
            var endDiv = containingDiv(endContainer);

            // The normalization structure should mean that all the paragraphs
            // are in divs, and line breaks are done with our special class

            if (!isTag(startDiv, 'div')) {
                throw Error("Blackhiglighter sel doesn't start in a div");
            }

            if (!isTag(endDiv, 'div')) {
                throw Error("Blackhiglighter sel doesn't end in a div");
            }

            if (startDiv.parentNode !== endDiv.parentNode) {
                throw Error("Blackhighlighter start/end different parents");
            }

            if (startDiv.parentNode !== this.div) {
                throw Error("Selection isn't normalized inside container");
            }

            // Finally, we ensure we can enumerate safely in a forward
            // direction from the starting div through its later siblings and
            // hit the ending div (inclusive, as start may equal end)

            var foundEnd = false;
            for (var el = startDiv; el; el = el.nextElementSibling) {
                if (el === endDiv) {
                    foundEnd = true;
                    break;
                }
            }

            if (!foundEnd) {
                throw Error("Illegal enumeration in blackhighlighter area.");
            }

            function redactFn (el) {
                if (el.nodeType === TEXT_NODE) {
                    el.replaceWith(instance._makeProtectedSpan(el.nodeValue));
                }
                else if (isTag(el, 'span')) {
                    if (hasClass(el, 'protected')) {
                        // nothing
                    }
                    else if (hasClass(el, 'suggested')) {
                        instance._takeSuggestionNoNormalize(el);
                    }
                }
                else {
                    throw Error("Unknown element found in blackhighlighter.");
                }
            }


            // ACTUAL REDACTION WORK
            //
            // Now that we know the selection is good, we need to handle all
            // the cases.  To make the work easier, we transform things
            // into unmerged spans and text nodes and then normalize them at
            // the end of the operation.  I'm sure it could be done more
            // elegantly, but for now I'll go with obvious/correct.

            // First we clear the selection, because regardless of what we
            // do we don't want the visual XORing to happen.

            this._clearUserSelection();

            var startOffset = range.startOffset;
            var endOffset = range.endOffset;

            // First of all, it is technically possible to get selections
            // into the hack containers.  We don't redact these, although
            // for UI reasons it might be considered to help unredact
            // groups.  But for now just shift the start/end to skip them.

            if (hasClass(startContainer.parentNode, 'nbsp-spacing-hack')) {
                startContainer = startContainer.parentNode;
            }

            while (hasClass(startContainer, 'nbsp-spacing-hack')) {
                if (startContainer === endContainer) {
                    return false;
                }
                startContainer = startContainer.nextElementSibling;
                startOffset = 0;
                if (!startContainer) {
                    return false;
                }
            }

            if (hasClass(endContainer.parentNode, 'nbsp-spacing-hack')) {
                endContainer = endContainer.parentNode;
            }

            while (hasClass(endContainer, 'nbsp-spacing-hack')) {
                if (endContainer === startContainer) {
                    // Shouldn't happen, or we'd have hit it above!

                    throw Error("Internal error in nbsp-spacing-hack enumeration");
                }
                endContainer = endContainer.previousElementSibling;
                if (!endContainer) {
                    return false;
                }
                endOffset = endContainer.childNodes.length;
            }

            // Start with taking care of the case where the start and end are
            // text nodes, doing the substring and splicing work to make
            // protection spans.  We need to handle this specially because
            // if we try to handle the edges on their own we might disrupt
            // the start or end without recognizing them as being the same.

            var startParent = startContainer.parentNode;
            var endParent = endContainer.parentNode;

            if (
                startContainer === endContainer
                && startContainer.nodeType === TEXT_NODE
            ) {
                // Start and end in same text node; needs particular handling

                if (isTag(startParent, 'span')) {
                    if (hasClass(startParent, 'protected')) {
                        console.error("Note: redacting inside redaction");
                        return false;
                    }
                    else if (hasClass(startParent, 'suggested')) {
                        console.error("Note: redacting inside suggestion");
                        unwrap(startParent);
                    }
                    else {
                        throw Error("Unknown span selection in blackhighlighter");
                    }
                }

                var str = startContainer.nodeValue;
                var span = this._makeProtectedSpan(
                    str.substring(startOffset, endOffset)
                );

                var rest = document.createTextNode(str.substr(endOffset));
                startContainer.nodeValue = str.slice(0, startOffset);

                startContainer.after(span);
                span.after(rest);
            }
            else {

                // If start or end are in a text node otherwise, we handle them

                if (startContainer.nodeType === TEXT_NODE) {
                    if (
                        isTag(startParent, 'span')
                        && hasClass(startParent, 'protected')
                    ) {
                        // ignore it (you can't redact it more) but climb a
                        // level, to the protected span

                        startContainer = startParent;
                    }
                    else {
                        if (isTag(startParent, 'span')) {
                            if (hasClass(startParent, 'suggested')) {
                                unwrap(startParent);
                            }
                            else {
                                throw Error("Unknown span selection in blackhighlighter");
                            }
                        }

                        var startStr = startContainer.nodeValue;
                        var startSpan = this._makeProtectedSpan(
                            startStr.substr(startOffset)
                        );

                        startContainer.nodeValue = startStr.slice(0, startOffset);

                        startContainer.after(startSpan);

                        // As what's left of start container is now a text node
                        // we *don't* want to redact, use protected span for
                        // further indication of the start of the redaction

                        startContainer = startSpan;

                        // We added a sibling text node; this may disrupt the
                        // endOffset if it was counting one of those siblings

                        if (startContainer.parentNode === endContainer) {
                            endOffset++;
                        }
                    }
                    startOffset = indexIncludingTextNodes(startContainer);
                    startContainer = startContainer.parentNode;
                }

                if (endContainer.nodeType === TEXT_NODE) {
                    if (
                        isTag(endParent, 'span')
                        && hasClass(endParent, 'protected')
                    ) {
                        // ignore it (you can't redact it more) but climb a
                        // level, to the protected span

                        endContainer = endParent;
                    }
                    else {
                        if (isTag(endParent, 'span')) {
                            if (hasClass(endParent, 'suggested')) {
                                unwrap(endParent);
                            }
                            else {
                                throw Error("Unknown span selection in blackhighlighter");
                            }
                        }

                        var endStr = endContainer.nodeValue;
                        var endSpan = this._makeProtectedSpan(
                            endStr.slice(0, endOffset)
                        );
                        endContainer.nodeValue = endStr.substr(endOffset);
                        endContainer.before(endSpan);

                        // As what's left of end container is now a text node
                        // we *don't* want to redact, use protected span for
                        // further indication of the end of the redaction

                        endContainer = endSpan;
                    }

                    endOffset = indexIncludingTextNodes(endContainer);
                    endContainer = endContainer.parentNode;
                }

                // From this point on, the only text nodes we'll be processing
                // will be redacted in their entirety.  startContainer and
                // endContainer should be sibling divs, so let's just
                // check that to be sure.

                if (startContainer.parentNode !== endContainer.parentNode) {
                    throw Error("Assertion failed: startContainer != endContainer");
                }

                if (startContainer === endContainer) {
                    Array.from(startContainer.childNodes)
                        .slice(startOffset, endOffset)
                        .forEach(redactFn);
                }
                else {
                    // This is a div-spanning operation.  REVIEW: apply the
                    // redaction indicator to blank lines we cross in order
                    // to help with the unredaction of groups with
                    // continuity?

                    Array.from(startContainer.childNodes)
                        .slice(startOffset)
                        .forEach(redactFn);

                    Array.from(endContainer.childNodes)
                        .slice(0, endOffset)
                        .forEach(redactFn);

                    for (
                        var middle = startContainer.nextElementSibling;
                        middle && middle !== endContainer;
                        middle = middle.nextElementSibling
                    ) {
                        if (!hasClass(middle, 'nbsp-spacing-hack')) {
                            Array.from(middle.childNodes).forEach(redactFn);
                        }
                    }
                }
            }

            // Our selection can potentially have two partial ranges
            // Normalize the text nodes in each div so that if two Text nodes
            // are adjacent to each other they become one.  (Note: Review the
            // necessity of this given the new implementation technique)

            this.div.querySelectorAll('div').forEach(function (el) {
                instance._safeNormalize(el);
            });

            this._killEmptyTextNodesRecursivePreorder(this.div);
            this._normalizeProtectionsInSubtree(this.div);

            // we must unselect the selection, or the XORing will make it look
            // bad and not all blacked out
            // http://www.webreference.com/js/column12/selectionobject.html

            this._clearUserSelection();

            this.update();
            return true;
        },

        _inkOffListener: function(event) {
            this.div.classList.remove('blackhighlighter-ink');

            var sel = window.getSelection();

            for (var i = 0; i < sel.rangeCount; i++) {
                var range = sel.getRangeAt(i);

                if (range.collapsed) {
                    // Don't do anything, they're clicking in place,
                    // not selecting a range...the click handler will get it
                }
                else {
                    this._protectRangeIfApplicable(range);
                }
            }
        },


////////////////////////////////////////////////////////////////////////////////


        //
        // COMMIT AND PROTECTION GENERATION
        //

        generateCommitAndProtections: function() {

            var commit = {'spans': []};
            var protectionsByHash = {};

            if (this.mode === 'compose') {
                // The editor must be switched into canonical mode, and this
                // disrupts the DOM structure.  We return an answer of no
                // protections and just the raw text, for now.

                var text = this.div.textContent;
                if (!text) {
                    return {
                        commit: null,
                        protections: null
                    };
                }

                commit.spans.push(text);

                return {
                    commit: commit,
                    protections: protectionsByHash
                };
            }

            if (this.mode !== 'protect') {
                throw Error("generateCommitAndProtections called in bad mode");
            }

            function pushStringSpan(stringSpan) {
                if (typeof stringSpan !== 'string') {
                    throw Error('Pushing non-string as string span');
                }
                if (stringSpan.length === 0) {
                    throw Error('Pushing zero length string span');
                }

                var numSpans = commit.spans.length;

                if (
                    (numSpans > 0)
                    && (typeof commit.spans[numSpans-1] === 'string')
                ) {
                    commit.spans[numSpans-1] += stringSpan;
                }
                else {
                    commit.spans.push(stringSpan);
                }
            }

            Array.from(this.div.childNodes).forEach(function (subDiv) {
                if (!isTag(subDiv, 'div')) {
                    throw Error('Unknown DOM element found in canonized area');
                }

                if (hasClass(subDiv, 'nbsp-spacing-hack')) {
                    pushStringSpan('\n');
                    return;
                }

                Array.from(subDiv.childNodes).forEach(function (child) {
                    if (child.nodeType === TEXT_NODE) {
                        // REVIEW: JSON.stringify seems not to escape  .
                        // This is a problem because it looks just like a space
                        // to the user's clipboard, and so we lose it when the
                        // user copies and pastes.  This will apply to other
                        // invisible unicode characters too... but hopefully
                        // they're taken care of inside JSON.stringify (?)

                        pushStringSpan(child.data);
                        return;
                    }

                    if (!isTag(child, 'span')) {
                        throw Error('Non span or textnode in canonized div');
                    }

                    if (hasClass(child, 'protected')) {

                        // Each protected span adds a placeholder to the commit
                        // and a redaction to the reveal certificate

                        var content = child.textContent;
                        if (content.length === 0) {
                            throw Error("Zero length redaction found, illegal");
                        }

                        var protection = {
                            value: content,
                            salt: exports.stripHyphensFromUUID(
                                exports.generateRandomUUID()
                            )
                        };
                        protection.sha256 = exports.hashOfReveal(protection);
                        protectionsByHash[protection.sha256] = protection;

                        commit.spans.push({
                            display_length: content.length,
                            sha256: protection.sha256
                        });
                    }
                    else if (hasClass(child, 'suggested')) {
                        // Treat it identially to a text node.  Used to throw
                        // these out before calling generation, but it should
                        // now be safe to call generation at any time.

                        pushStringSpan(child.textContent);
                    }
                    else {
                        throw Error("Illegal span in canonized blackhighlighter area");
                    }
                });

                // Put a line break after every div

                pushStringSpan('\n');
            });

            // Check that process did not produce two sequential string spans
            // in the commit

            var lastWasString = false;
            commit.spans.forEach(function (spanToCheck) {
                if (typeof spanToCheck === 'string') {
                    if (lastWasString) {
                        throw Error("Two sequential string spans in commit");
                    }
                    lastWasString = true;
                }
                else {
                    lastWasString = false;
                }
            });

            // If commit is effectively empty, set the commit object to null

            if (commit.spans.length === 0) {
                commit = null;
            }
            else if (commit.spans.length === 1) {
                if (
                    (typeof commit.spans[0] === 'string')
                    && (exports.trimAllWhitespace(commit.spans[0]) === '')
                ) {
                    commit = null;
                }
            }

            return {
                commit: commit,
                protections: protectionsByHash
            };
        },


////////////////////////////////////////////////////////////////////////////////


        //
        // SHOW MODE
        //

        _toggleMask: function (span) {
            if (!isTag(span, 'span') || !hasClass(span, 'verified')) {
                throw Error("Bad element received by _toggleMask");
            }

            // We have separate classes because the :not css selector was not
            // implemented everywhere.

            span.classList.toggle('masked');
            span.classList.toggle('unmasked');

            this._updateSpanTitles([span]);
            this.update();
        },

        _updateSpanTitles: function (spans) {
            var instance = this;

            Array.from(spans).forEach(function (span) {
                var title;

                if (instance.mode === 'compose') {
                    title = '';
                }
                else if (instance.mode === 'protect') {
                    title = hasClass(span, 'suggested')
                        ? 'Suggested protection, click to accept'
                        : 'Protected content, click to unprotect';
                }
                else if (hasClass(span, 'revealed')) {
                    var reveal_date = new Date(
                        instance.reveals[placeholderHash(span)].reveal_date
                    );
                    title = 'Publicly revealed ' + reveal_date.toUTCString();
                }
                else if (hasClass(span, 'verified') && instance.mode !== 'reveal') {
                    title = hasClass(span, 'masked')
                        ? 'Verified locally, click to unmask'
                        : 'Verified locally, click to mask';
                }
                else if (
                    hasClass(span, 'verified')
                    && instance.mode === 'reveal'
                    && hasClass(span, 'unmasked')
                ) {
                    title = 'WARNING: Will be revealed publicly!';
                }
                else {
                    var commit_date = new Date(instance.commit.commit_date);
                    title = 'Redacted by author ' + commit_date.toUTCString();
                }

                span.setAttribute('title', title);
            });
        },

        // Regenerate the letter's HTML from the commit, filling in the text
        // of public reveals and locally verified protections.

        _refreshAllPlaceholders: function() {
            var instance = this;

            instance.div.innerHTML = exports.generateHtmlFromCommitAndReveals(
                instance.commit, Object.values(instance.reveals)
            );

            placeholderSpans(instance.div).forEach(function (span) {
                if (hasClass(span, 'revealed')) {
                    return;
                }

                var protection = instance.protections[placeholderHash(span)];
                if (!protection) {
                    return;
                }

                // Replace the ??? text, but not the hidden hash span

                var textNodes = Array.from(span.childNodes).filter(
                    function (node) { return node.nodeType === TEXT_NODE; }
                );
                if (textNodes.length !== 1) {
                    throw Error("Expected exactly one text node in placeholder");
                }
                textNodes[0].replaceWith(
                    document.createTextNode(protection.value)
                );

                span.classList.remove('protected');
                span.classList.add('verified', 'unmasked');
            });

            this._updateSpanTitles(placeholderSpans(instance.div));
        },

        getProtectionsClone: function(includeMasked) {
            var protectionsClone = deepClone(this.protections);

            if (!includeMasked) {
                this.div.querySelectorAll('span.verified.masked').forEach(
                    function (span) {
                        var sha256 = placeholderHash(span);
                        if (!protectionsClone[sha256]) {
                            throw Error("Masked protection span not in protections");
                        }
                        delete protectionsClone[sha256];
                    }
                );
            }

            return protectionsClone;
        },

        seeProtections: function(protectionArray, isFromServer) {
            var instance = this;

            protectionArray.forEach(function (protection) {
                var actualHash = exports.hashOfReveal(protection);
                if (actualHash != protection.sha256) {
                    throw ClientError(
                        'Invalid certificate: content hash is ' + actualHash
                        + ' while claimed hash is ' + protection.sha256
                    );
                }

                var numPlaceholdersForKey = instance.commit.spans.filter(
                    function (commitSpan) {
                        return commitSpan.sha256 == protection.sha256;
                    }
                ).length;

                // warn user if certificate is useless, need better UI

                if (numPlaceholdersForKey === 0) {
                    throw ClientError('Protection does not match any placeholders.');
                }

                if (numPlaceholdersForKey > 1) {
                    throw Error('Protection matches more than one placeholder.');
                }

                if (isFromServer) {
                    instance.reveals[protection.sha256] = protection;
                }
                else if (
                    !(protection.sha256 in instance.reveals)
                    && !(protection.sha256 in instance.protections)
                ) {
                    // (If it was already revealed publicly or verified
                    // locally, it's not an error, but maybe deserves a
                    // warning of some kind?)

                    instance.protections[protection.sha256] = protection;
                }
            });

            this._refreshAllPlaceholders();
        },

        unseeProtection: function(protectionKey) {

            if (!(protectionKey in this.protections)) {
                throw ClientError('Attempt to remove protection not in the local list.');
            }

            delete this.protections[protectionKey];

            this._refreshAllPlaceholders();
        },


////////////////////////////////////////////////////////////////////////////////


        //
        // PUBLIC API
        //

        // The commit: in show/reveal mode what was committed, otherwise
        // what would be committed if it were committed now (or null if
        // there's no content yet).

        getCommit: function() {
            if (this.mode === 'show' || this.mode === 'reveal') {
                return deepClone(this.commit);
            }
            return this.generateCommitAndProtections().commit;
        },

        // The protections, as an object keyed by hash.  In show/reveal mode
        // these are the ones verified locally with certificates; pass true
        // to include ones the user has masked.

        getProtections: function(includeMasked) {
            if (this.mode === 'show' || this.mode === 'reveal') {
                return this.getProtectionsClone(includeMasked);
            }
            return this.generateCommitAndProtections().protections;
        },

        // Publicly revealed protections, keyed by hash

        getReveals: function() {
            if (this.mode === 'show' || this.mode === 'reveal') {
                return deepClone(this.reveals);
            }

            // Nothing is revealed to the server if we're still editing

            return {};
        },

        // Check protections from a certificate against the commit, and show
        // them if they're valid.  Throws a ClientError if they're not.

        verify: function(protectionArray) {
            return this.seeProtections(protectionArray, false);
        },

        // Store this widget's commit; see makeCommitments()

        commit: function(store, callback) {
            Blackhighlighter.makeCommitments([this], store, callback);
        },

        // Publish this widget's (unmasked) verified protections; see
        // revealSecrets()

        reveal: function(store, callback) {
            Blackhighlighter.revealSecrets([this], store, callback);
        }
    };


////////////////////////////////////////////////////////////////////////////////


    //
    // CERTIFICATES
    //
    // A certificate is Base64 of the JSON {commit_id, reveals}.  Encoding
    // and decoding don't involve a widget.
    //

    Blackhighlighter.encodeCertificate = function (commit_id, reveals) {
        if (typeof commit_id !== 'string') {
            throw ClientError("Certificate encode requires commit_id as string");
        }

        if (!Array.isArray(reveals)) {
            throw ClientError("Certificate encode requires an array of reveals");
        }

        var json = exports.escapeNonBreakingSpacesInString(
            JSON.stringify({commit_id: commit_id, reveals: reveals}, null, ' ')
        );

        // (base64EncArr puts in a line break every 76 characters)

        return base64EncArr(strToUTF8Arr(json));
    };

    Blackhighlighter.decodeCertificate = function (encoded) {
        if (typeof encoded !== 'string') {
            throw ClientError("Parameter to certificate decode must be string");
        }

        // We tolerate whitespace, due to the encoding throwing in newlines
        // (and all the other things that can happen between when we gave
        // the person a certificate and it wound up with the recipient)

        var bytes = base64DecToArr(encoded.replace(/\s/g, ""));
        return JSON.parse(UTF8ArrToStr(bytes));
    };


////////////////////////////////////////////////////////////////////////////////


    //
    // STORES
    //
    // Commits and reveals are kept in a "store", which has three methods
    // returning Promises (the same operations as the server's services):
    //
    //     commit(commit_array) -> {commit_id_and_date_array}
    //     reveal(commit_id_with_reveals_array) -> {reveal_date}
    //     query(commit_id_array) -> [{commit, reveals}, ...]
    //
    // Blackhighlighter.serverStore(base_url) talks to a blackhighlighter
    // server.  Blackhighlighter.localStore() keeps everything in the
    // browser's localStorage instead, doing the checks the server would.
    // (That means letters can only be read in the browser that wrote them.)
    //
    // Anywhere a store is expected, a base_url string can be given instead,
    // meaning serverStore(base_url).
    //

    // POST form fields, resolving to the JSON response.  Rejects with an
    // Error carrying the server's message if the request failed.

    function postForm (url, fields) {
        return fetch(url, {
            method: 'POST',
            body: new URLSearchParams(fields)
        })
        .then(
            function (response) {
                return response.json()
                    .catch(function () { return {}; })
                    .then(function (json) {
                        if (!response.ok) {
                            throw Error(
                                json.error
                                || ('Server error ' + response.status
                                    + ' from ' + url)
                            );
                        }
                        return json;
                    });
            },
            function () {
                throw Error(
                    'Could not reach ' + url
                    + ' --- check your network connection and try again.'
                );
            }
        );
    }

    Blackhighlighter.serverStore = function (base_url) {
        return {
            commit: function (commit_array) {
                return postForm(exports.makeCommitUrl(base_url), {
                    'commit_array': exports.escapeNonBreakingSpacesInString(
                        JSON.stringify(commit_array, null, ' ')
                    )
                });
            },

            // Sent as a JSON string (like commits) rather than form-encoding
            // the nested arrays, which servers parse lossily.

            reveal: function (commit_id_with_reveals_array) {
                return postForm(exports.makeRevealUrl(base_url), {
                    'commit_id_with_reveals_array': JSON.stringify(
                        commit_id_with_reveals_array
                    )
                });
            },

            query: function (commit_id_array) {
                var url = base_url + 'query/?commit_ids='
                    + encodeURIComponent(JSON.stringify(commit_id_array));

                return fetch(url).then(function (response) {
                    return response.json()
                        .catch(function () { return {}; })
                        .then(function (json) {
                            if (!response.ok) {
                                throw Error(json.error
                                    || ('Server error ' + response.status));
                            }
                            return json;
                        });
                });
            }
        };
    };

    // The localStorage data is {commits: {commit_id: {commit_date, spans}},
    // reveals: {commit_id: [{sha256, salt, value, reveal_date}, ...]}}

    Blackhighlighter.localStore = function (key) {
        key = key || 'blackhighlighter';

        function load() {
            var data = JSON.parse(localStorage.getItem(key) || 'null');
            return data || {commits: {}, reveals: {}};
        }

        function save(data) {
            localStorage.setItem(key, JSON.stringify(data));
        }

        // Promise.resolve().then() so that exceptions become rejections

        return {
            commit: function (commit_array) {
                return Promise.resolve().then(function () {
                    var commit_date = new Date().toISOString();
                    var data = load();

                    var commit_id_and_date_array = commit_array.map(
                        function (commit) {
                            var commit_id = exports.commitIdFromCommit({
                                commit_date: commit_date,
                                spans: commit.spans
                            });
                            data.commits[commit_id] = {
                                commit_date: commit_date,
                                spans: commit.spans
                            };
                            return {
                                commit_id: commit_id,
                                commit_date: commit_date
                            };
                        }
                    );

                    save(data);
                    return {commit_id_and_date_array: commit_id_and_date_array};
                });
            },

            reveal: function (commit_id_with_reveals_array) {
                return Promise.resolve().then(function () {
                    var reveal_date = new Date().toISOString();
                    var data = load();

                    commit_id_with_reveals_array.forEach(function (item) {
                        var commit = data.commits[item.commit_id];
                        if (!commit) {
                            throw ClientError(
                                'No commit with id ' + item.commit_id
                            );
                        }
                        var existing = data.reveals[item.commit_id] || [];

                        item.reveal_array.forEach(function (reveal) {
                            if (exports.hashOfReveal(reveal) !== reveal.sha256) {
                                throw ClientError(
                                    'Reveal does not match its hash '
                                    + reveal.sha256
                                );
                            }
                            var matched = commit.spans.some(function (span) {
                                return span.sha256 === reveal.sha256;
                            });
                            if (!matched) {
                                throw ClientError(
                                    'A reveal hash matched no span in commit.'
                                );
                            }
                            if (existing.some(function (old) {
                                return old.sha256 === reveal.sha256;
                            })) {
                                throw ClientError('Redaction ' + reveal.sha256
                                    + ' was already published.');
                            }
                            existing.push({
                                sha256: reveal.sha256,
                                salt: reveal.salt,
                                value: reveal.value,
                                reveal_date: reveal_date
                            });
                        });

                        data.reveals[item.commit_id] = existing;
                    });

                    save(data);
                    return {reveal_date: reveal_date};
                });
            },

            query: function (commit_id_array) {
                return Promise.resolve().then(function () {
                    var data = load();
                    return commit_id_array.map(function (commit_id) {
                        var commit = data.commits[commit_id];
                        if (!commit) {
                            throw ClientError(
                                'There is no letter ' + commit_id
                                + ' stored in this browser.'
                            );
                        }
                        return {
                            commit: {
                                commit_id: commit_id,
                                commit_date: commit.commit_date,
                                spans: commit.spans
                            },
                            reveals: data.reveals[commit_id] || []
                        };
                    });
                });
            },

            // Not a server operation: the ids of all stored commits, newest
            // first, so a page can list them

            list: function () {
                var commits = load().commits;
                return Object.keys(commits).sort(function (a, b) {
                    return commits[b].commit_date
                        .localeCompare(commits[a].commit_date);
                });
            },

            // Also not a server operation: delete a commit and its reveals

            remove: function (commit_id) {
                var data = load();
                delete data.commits[commit_id];
                delete data.reveals[commit_id];
                save(data);
            }
        };
    };

    function toStore(storeOrUrl) {
        return (typeof storeOrUrl === 'string')
            ? Blackhighlighter.serverStore(storeOrUrl)
            : storeOrUrl;
    }


    //
    // BATCH REVEAL AND COMMIT
    //
    // Revealing/committing is something that is not done in a "foreach" loop
    // with multiple network requests for all the widgets in the set.  So
    // this batches all those up into one request.
    //
    // These are thus functions that take an instanceArray, and not methods
    // directly on the widgets.  Review if widgets should know what server
    // they are from and hold that as a piece of state information:
    //
    // https://github.com/hostilefork/blackhighlighter/issues/55
    //

    // On success the widgets switch to show mode with their commit.
    // callback(err) gets null, or an error (a TimestampError if the
    // commit succeeded but the server's clock is off from ours).

    Blackhighlighter.makeCommitments = function (instanceArray, store, callback) {
        var clientDate = new Date();

        var commit_array = [];
        var protections_array = [];

        instanceArray.forEach(function (instance) {
            var commitAndProtections = instance.generateCommitAndProtections();

            commit_array.push(commitAndProtections.commit);
            protections_array.push(commitAndProtections.protections);
        });

        toStore(store).commit(commit_array)
        .then(function (result) {
            if (
                result.commit_id_and_date_array.length
                != commit_array.length
            ) {
                return Error(
                    'Server confirmed with an array of differing length.'
                );
            }

            var error_array = [];

            commit_array.forEach(function (commit, index) {
                var commit_id_and_date = result.commit_id_and_date_array[index];

                commit.commit_date = commit_id_and_date.commit_date;
                commit.commit_id = exports.commitIdFromCommit(commit);

                if (commit.commit_id != commit_id_and_date.commit_id) {
                    error_array.push(Error(
                        'Server gave back hash with signature '
                        + commit_id_and_date.commit_id
                        + ' but we calculated a signature of '
                        + commit.commit_id
                        + " (the server's copy of the post may be corrupt)"
                    ));
                }

                var serverDate = new Date(commit_id_and_date.commit_date);
                var deltaDate = Math.abs(serverDate - clientDate);
                if (deltaDate / 1000 > 60) {
                    error_array.push(TimestampError(serverDate, clientDate));
                }

                var instance = instanceArray[index];

                instance.commit = commit;
                instance.protections = protections_array[index];
                instance.setMode('show');
            });

            if (error_array.length == 0) {
                return null;
            }
            if (error_array.length == 1) {
                return error_array[0];
            }
            return MultipleError(error_array);
        })
        .then(callback, callback);
    };

    // Publish the (unmasked) verified protections of the widgets.
    // callback(err) gets null on success.

    Blackhighlighter.revealSecrets = function (instanceArray, store, callback) {
        var commit_id_with_reveals_array = instanceArray.map(function (instance) {
            // Only the protections that aren't on the server already, and
            // that are in a shown status

            return {
                'commit_id': instance.commit.commit_id,
                'reveal_array': Object.values(instance.getProtectionsClone(false))
            };
        });

        toStore(store).reveal(commit_id_with_reveals_array)
        .then(function () { return null; })
        .then(callback, callback);
    };


////////////////////////////////////////////////////////////////////////////////


    //
    // PASTING
    //
    // We want to stop pastes of arbitrary content into the contenteditable
    // div.  There were some suggestions like making invisible textareas
    // and pasting into them, and saving and restoring selections like:
    //
    // http://stackoverflow.com/questions/12027137/
    // http://stackoverflow.com/a/3323835/211160
    //
    // But I found this simpler solution seems to work well enough.
    //

    document.addEventListener('paste', function (event) {
        var instance = registry.get(document.activeElement);
        if (!instance) {
            return;
        }

        var pastedText = event.clipboardData.getData('text/plain');

        // Escape any HTML characters as we're moving from a text context
        // to raw contents of a div.  If the source was text, convert any
        // newlines into line break nodes so they show up.  Need to also
        // find any groups of more than one space character and turn them
        // into &nbsp; :-/  Doing that with this trick:
        //
        // http://stackoverflow.com/a/2373823/211160

        var newText = escapeHtmlNativeJS(pastedText);
        newText = newText.replace(/\n/g, "<br>");
        newText = newText.replace(/  /g, "&nbsp;&nbsp;");
        newText = newText.replace(/&nbsp; /g, "&nbsp;&nbsp;");

        document.execCommand('insertHTML', false, newText);

        // cancel the original paste

        event.preventDefault();

        instance.update();
    });


////////////////////////////////////////////////////////////////////////////////


    //
    // RETURN THE WIDGET CLASS
    //
    // The shared (non-DOM) exports are made available on it too, as
    // Blackhighlighter.hashOfReveal() etc.
    //

    Object.assign(Blackhighlighter, exports);

    return Blackhighlighter;
}));
