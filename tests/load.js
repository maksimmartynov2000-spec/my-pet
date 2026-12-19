// Загружает ядро (src/js/10-core.js) в Node для тестов.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'js', '10-core.js'), 'utf8');
module.exports = vm.runInNewContext(src + '\nCore;', { Intl, Date, JSON, Math, Object, Array, Set, String, Number, isFinite }, { filename: '10-core.js' });
