/* Run from the project root, then minify the generated .local/home-v2-c/combined.css with Lightning CSS. */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../../..');
const web = path.join(root, 'wwwroot');
const sources = [
    "/css/home-v2/foundation.css",
    "/css/account.css",
    "/css/discovery.css",
    "/css/dialogs.css",
    "/css/opendesign-home.css",
    "/css/home-kickoff-stack.css",
    "/css/home-v2/tokens.css",
    "/css/home-v2/navbar.css",
    "/css/home-v2/intro.css",
    "/css/home-v2/sections.css",
    "/css/home-v2/finish.css",
    "/css/home-v2/shipping.css"
];
const combined = sources.map(source => {
    const relative = source.split('?')[0].replace(/^\//, '');
    const text = fs.readFileSync(path.join(web, relative), 'utf8');
    return text.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/g, (match, quote, url) => {
        if (/^(data:|https?:|#|\/)/.test(url)) return match;
        const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(relative), url));
        return 'url("/' + resolved + '")';
    });
}).join('\n');
const output = path.join(root, '.local/home-v2-c/combined.css');
fs.mkdirSync(path.dirname(output), {recursive:true});
fs.writeFileSync(output, combined);
console.log('Combined ' + sources.length + ' stylesheets in their original order.');
