const en = require('../../locales/en.json');
const onMac = require('../../locales/en.mac.json');

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

const withOwn = (base, own) => {
  const pick = (value, key) => {
    if (!has(own, key)) return value;
    return value && typeof value === 'object' ? withOwn(value, own[key]) : own[key];
  };
  return Array.isArray(base) ? base.map(pick) : Object.fromEntries(Object.entries(base).map(([key, value]) => [key, pick(value, key)]));
};

/* locales/en.mac.json holds only the texts that differ on a Mac, under the same keys; a list's items go by their number. */
const stringsFor = (platform = process.platform) => (platform === 'darwin' ? withOwn(en, onMac) : en);

module.exports = { strings: stringsFor(), stringsFor };
