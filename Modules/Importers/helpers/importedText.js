const { LIMITS } = require('../../Tasks/helpers/cleanRichText');

const MAX_TEXT_LENGTH = 100000;
/* Each line becomes at most one block, so a task cut here can still be edited and saved. */
const MAX_TEXT_LINES = LIMITS.blocks;
const TEXT_CUT = 'TEXT_CUT';

const HALF_A_CHARACTER = /[\uD800-\uDBFF]$/;

const withinLength = (text) => (text.length > MAX_TEXT_LENGTH ? text.slice(0, MAX_TEXT_LENGTH).replace(HALF_A_CHARACTER, '') : text);

const withinLines = (text) => {
    let filled = 0;
    for (let start = 0; start < text.length;) {
        const next = text.indexOf('\n', start);
        const end = next === -1 ? text.length : next;
        if (text.slice(start, end).trim()) filled += 1;
        if (filled > MAX_TEXT_LINES) return text.slice(0, start).trimEnd();
        start = end + 1;
    }
    return text;
};

/* Cuts what is too long in each row and names those rows. A text the create path refuses would fail the whole import. */
const cutLongText = (rows) => rows.filter((row) => {
    let cut = false;
    const shorter = (text, limit) => {
        if (typeof text !== 'string') return text;
        const kept = limit(text);
        cut = cut || kept.length < text.length;
        return kept;
    };
    if (row.rawDescription) row.rawDescription = shorter(row.rawDescription, (text) => withinLines(withinLength(text)));
    if (Array.isArray(row.comments)) row.comments = row.comments.map((comment) => (comment ? { ...comment, text: shorter(comment.text, withinLength) } : comment));
    return cut;
}).map((row) => ({ TaskName: row.TaskName, reason: TEXT_CUT }));

module.exports = { MAX_TEXT_LENGTH, MAX_TEXT_LINES, cutLongText };
